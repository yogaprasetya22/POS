-- Dukungan sinkronisasi pesanan offline yang idempotent (client_order_id).
alter table orders add column if not exists client_order_id uuid;
create unique index if not exists orders_store_client_id_uidx
  on orders (store_id, client_order_id) where client_order_id is not null;

-- Kode antrean untuk tanggal bisnis tertentu (menghindari bentrok saat transaksi offline kemarin disinkronkan hari ini).
create or replace function next_queue_code_for_day(p_store uuid, p_day date) returns text
language plpgsql volatile security definer set search_path = public as $$
declare seq int;
begin
  insert into daily_counters as dc (store_id, day, n) values (p_store, p_day, 1)
    on conflict (store_id, day) do update set n = dc.n + 1
    returning dc.n into seq;
  return 'A-' || case when seq < 1000 then lpad(seq::text, 3, '0') else seq::text end;
end $$;

-- Hitung item untuk sinkronisasi offline: tetap pakai harga & modifier dari database,
-- tetapi tidak menggagalkan transaksi jika menu dinonaktifkan / stok habis setelah terjual offline.
create or replace function price_lines_offline(p_store uuid, p_lines jsonb, out items jsonb, out total int)
language plpgsql stable security definer set search_path = public as $$
declare
  l jsonb; c jsonb; opt jsonb; choices jsonb;
  p products; qty int; unit int;
begin
  items := '[]'; total := 0;
  if jsonb_typeof(p_lines) is distinct from 'array' or jsonb_array_length(p_lines) not between 1 and 50 then
    raise exception 'invalid lines';
  end if;
  for l in select value from jsonb_array_elements(p_lines) loop
    select * into p from products where id = (l->>'product_id')::uuid and store_id = p_store;
    if not found then
      raise exception 'Menu tidak ditemukan: %', l->>'product_id';
    end if;
    qty := (l->>'qty')::int;
    if qty is null or qty not between 1 and 99 then raise exception 'invalid qty'; end if;

    unit := p.price; choices := '[]';
    for c in select value from jsonb_array_elements(coalesce(l->'choices', '[]')) loop
      select o.value into opt
        from jsonb_array_elements(p.modifiers) grp, jsonb_array_elements(grp.value->'options') o
        where grp.value->>'name' = c->>'group' and o.value->>'name' = c->>'option';
      if opt is not null then
        unit := unit + (opt->>'price')::int;
        choices := choices || jsonb_build_object('group', c->>'group', 'option', c->>'option', 'price', (opt->>'price')::int);
      else
        choices := choices || jsonb_build_object('group', c->>'group', 'option', c->>'option', 'price', 0);
      end if;
    end loop;

    items := items || jsonb_build_object(
      'product_id', p.id, 'name', p.name, 'qty', qty, 'unit_price', unit,
      'choices', choices, 'note', left(coalesce(l->>'note', ''), 200), 'subtotal', unit * qty);
    total := total + unit * qty;
  end loop;
end $$;

-- Sinkronkan satu transaksi yang dibuat di perangkat saat offline.
-- Idempotent berdasarkan (p_store_id, p_client_order_id).
create or replace function sync_offline_order(
  p_client_order_id uuid,
  p_store_id uuid,
  p_customer_name text,
  p_order_type order_type,
  p_table_no text,
  p_lines jsonb,
  p_promo_code text default null,
  p_member_id uuid default null,
  p_redeem_points int default 0,
  p_pay_method payment_method default null,
  p_cash_received int default null,
  p_created_at timestamptz default now(),
  p_paid_at timestamptz default null
) returns orders
language plpgsql volatile security definer set search_path = public as $$
declare
  s stores; existing orders; o orders; priced record; c jsonb;
  sh uuid; tbl text; norm text := upper(btrim(coalesce(p_promo_code, '')));
  ts timestamptz := coalesce(p_created_at, now());
  bday date := (ts at time zone 'Asia/Jakarta')::date;
  it jsonb; rc record; q numeric;
begin
  if p_client_order_id is null then raise exception 'client_order_id wajib diisi'; end if;
  if not role_in(array['owner', 'manager', 'cashier', 'waiter']::staff_role[]) then raise exception 'forbidden'; end if;
  if my_store() is distinct from p_store_id then raise exception 'forbidden'; end if;

  select * into s from stores where id = p_store_id;
  if not found then raise exception 'Toko tidak ditemukan'; end if;
  if not s.is_active then raise exception 'Toko sedang tutup'; end if;

  -- Idempotent: jika sudah pernah disinkronkan sebelumnya, kembalikan baris yang ada tanpa duplikasi
  select * into existing from orders where store_id = p_store_id and client_order_id = p_client_order_id;
  if found then
    return existing;
  end if;

  if p_pay_method is not null then
    if not role_in(array['owner', 'manager', 'cashier']::staff_role[]) then raise exception 'forbidden'; end if;
    if p_pay_method not in ('CASH', 'QRIS_STATIC', 'EDC_CARD') then
      raise exception 'Metode pembayaran tidak valid untuk sinkronisasi offline';
    end if;
    -- Gunakan shift terbuka milik kasir, atau shift terakhir kasir / toko jika shift sudah ditutup sebelum sync selesai
    select id into sh from shifts where store_id = p_store_id and opened_by = auth.uid() and closed_at is null limit 1;
    if sh is null then
      select id into sh from shifts where store_id = p_store_id and opened_by = auth.uid() order by opened_at desc limit 1;
    end if;
    if sh is null then
      select id into sh from shifts where store_id = p_store_id and closed_at is null order by opened_at desc limit 1;
    end if;
  end if;

  p_customer_name := left(coalesce(nullif(btrim(p_customer_name), ''), 'Pelanggan'), 40);
  tbl := btrim(coalesce(p_table_no, ''));
  if p_order_type = 'DINE_IN' and tbl = '' then raise exception 'table required'; end if;

  select * into priced from price_lines_offline(p_store_id, p_lines);
  c := compute_from_items(p_store_id, priced.items, p_promo_code, p_member_id, p_redeem_points);

  if p_pay_method = 'CASH' and coalesce(p_cash_received, 0) < (c->>'total')::int then
    raise exception 'Uang tunai kurang dari total transaksi';
  end if;

  insert into orders (
    id, store_id, client_order_id, queue_code, business_day, customer_name, order_type, table_no, items,
    subtotal, discount_amount, promo_name, promo_code, voucher_id, voucher_discount,
    member_id, points_redeemed, points_discount, points_earned,
    service_amount, tax_amount, rounding_amount, total,
    status, payment_method, cash_received, shift_id, paid_by, created_by, created_at, paid_at
  ) values (
    p_client_order_id, p_store_id, p_client_order_id, next_queue_code_for_day(p_store_id, bday), bday,
    p_customer_name, p_order_type, case when p_order_type = 'DINE_IN' then left(tbl, 10) end, c->'items',
    (c->>'subtotal')::int, (c->>'promo_discount')::int, c->>'promo_name',
    case when norm <> '' then norm end, (c->>'voucher_id')::uuid, (c->>'voucher_discount')::int,
    (c->>'member_id')::uuid, (c->>'points_redeemed')::int, (c->>'points_discount')::int, (c->>'points_earned')::int,
    (c->>'service')::int, (c->>'tax')::int, (c->>'rounding')::int, (c->>'total')::int,
    case when p_pay_method is not null then 'IN_KITCHEN'::order_status else 'UNPAID'::order_status end,
    p_pay_method, case when p_pay_method = 'CASH' then p_cash_received end,
    sh, case when p_pay_method is not null then auth.uid() end, auth.uid(),
    ts, case when p_pay_method is not null then coalesce(p_paid_at, ts) end
  )
  returning * into o;

  if p_pay_method is not null then
    if o.voucher_id is not null then
      update vouchers set redeemed_at = o.paid_at, redeemed_order_id = o.id
        where id = o.voucher_id and redeemed_at is null;
    end if;

    if o.member_id is not null then
      update members set
          points = greatest(0, points - o.points_redeemed) + o.points_earned,
          visits = visits + 1,
          total_spent = total_spent + o.total
        where id = o.member_id;
      if o.points_redeemed > 0 then
        insert into point_ledger (store_id, member_id, order_id, delta, reason, user_id)
          values (o.store_id, o.member_id, o.id, -o.points_redeemed, 'REDEEM', auth.uid());
      end if;
      if o.points_earned > 0 then
        insert into point_ledger (store_id, member_id, order_id, delta, reason, user_id)
          values (o.store_id, o.member_id, o.id, o.points_earned, 'EARN', auth.uid());
      end if;
    end if;

    for it in select value from jsonb_array_elements(o.items) loop
      for rc in select ingredient_id, qty from recipes where product_id = (it->>'product_id')::uuid loop
        q := rc.qty * (it->>'qty')::int;
        update ingredients set stock = stock - q where id = rc.ingredient_id;
        insert into stock_movements (store_id, ingredient_id, delta, reason, order_id, user_id)
          values (o.store_id, rc.ingredient_id, -q, 'SALE', o.id, auth.uid());
      end loop;
    end loop;

    perform audit(o.store_id, 'order.sync_offline', 'order', o.id,
      jsonb_build_object('queue', o.queue_code, 'total', o.total, 'method', p_pay_method, 'offline_created_at', ts));
  end if;

  return o;
end $$;

revoke all on function next_queue_code_for_day(uuid, date) from public, anon, authenticated;
revoke all on function price_lines_offline(uuid, jsonb) from public, anon, authenticated;
revoke all on function sync_offline_order(uuid, uuid, text, order_type, text, jsonb, text, uuid, int, payment_method, int, timestamptz, timestamptz) from public, anon;
grant execute on function sync_offline_order(uuid, uuid, text, order_type, text, jsonb, text, uuid, int, payment_method, int, timestamptz, timestamptz) to authenticated;
