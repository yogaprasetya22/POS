-- Penarikan dana tidak lagi langsung "selesai" tanpa transfer sungguhan.
-- Alur: toko mengajukan (PENDING, saldo dicadangkan) -> admin Rasco mentransfer lalu mengonfirmasi (COMPLETED)
-- atau menolak (REJECTED, saldo kembali). Berlaku sampai pencairan otomatis (Midtrans Iris) aktif.
create or replace function request_withdrawal(
  p_amount int,
  p_bank_name text,
  p_account_number text,
  p_account_holder text,
  p_note text default '',
  p_save_bank boolean default true
) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare
  sid uuid := my_store();
  v_store record;
  v_gross int := 0;
  v_fee_mdr int := 0;
  v_tax int := 0;
  v_net_received int := 0;
  v_withdrawn int := 0;
  v_available int := 0;
  v_bank text := btrim(coalesce(p_bank_name, ''));
  v_acc_num text := btrim(coalesce(p_account_number, ''));
  v_acc_name text := btrim(coalesce(p_account_holder, ''));
  v_ref text;
  v_wid uuid;
  v_payout_fee int := 0;
  v_net_transfer int;
begin
  if not is_manager() then raise exception 'forbidden'; end if;
  if p_amount is null or p_amount < 10000 then
    raise exception 'Minimal penarikan dana adalah Rp10.000';
  end if;
  if v_bank = '' then raise exception 'Nama bank tujuan belum dipilih'; end if;
  if v_acc_num = '' then raise exception 'Nomor rekening tujuan belum diisi'; end if;
  if v_acc_name = '' then raise exception 'Nama pemilik rekening belum diisi'; end if;

  -- Kunci store untuk mencegah race condition penarikan ganda bersamaan
  select bank_name, account_number, account_holder,
         midtrans_qris_mdr, midtrans_tax_rate, midtrans_payout_fee, midtrans_auto_payout
    into v_store
    from stores where id = sid for update;

  v_payout_fee := coalesce(v_store.midtrans_payout_fee, 5000);

  -- Hitung saldo bersih Midtrans yang benar-benar settled
  select
    coalesce(sum(total), 0)::int,
    coalesce(sum(case when midtrans_fee > 0 then midtrans_fee else round(total * (coalesce(v_store.midtrans_qris_mdr, 0.7) / 100.0))::int end), 0)::int,
    coalesce(sum(case when midtrans_tax > 0 then midtrans_tax else round(round(total * (coalesce(v_store.midtrans_qris_mdr, 0.7) / 100.0))::int * (coalesce(v_store.midtrans_tax_rate, 11.0) / 100.0))::int end), 0)::int
  into v_gross, v_fee_mdr, v_tax
  from orders
  where store_id = sid
    and paid_at is not null
    and status in ('IN_KITCHEN', 'READY', 'COMPLETED')
    and payment_method = 'MIDTRANS'
    and midtrans_transaction_id is not null
    and coalesce(midtrans_status, 'settlement') in ('settlement', 'capture');

  v_net_received := greatest(0, v_gross - v_fee_mdr - v_tax);

  select coalesce(sum(amount), 0)::int into v_withdrawn
    from withdrawals
   where store_id = sid
     and channel = 'MIDTRANS'
     and status in ('COMPLETED', 'PROCESSING', 'PENDING');

  v_available := greatest(0, v_net_received - v_withdrawn);

  if p_amount > v_available then
    raise exception 'Saldo bersih Midtrans tidak mencukupi. Saldo tersedia saat ini: Rp%', to_char(v_available, 'FM999,999,999');
  end if;

  -- Jika ditarik semua dan ada fee payout, pastikan dana bersih mencukupi
  v_net_transfer := greatest(0, p_amount - v_payout_fee);
  v_ref := 'WD-' || to_char(now() at time zone 'Asia/Jakarta', 'YYYYMMDD') || '-' || upper(substring(replace(gen_random_uuid()::text, '-', ''), 1, 6));

  insert into withdrawals (
    store_id, amount, fee, net_amount, channel,
    bank_name, account_number, account_holder,
    status, reference_no, note, created_by
  ) values (
    sid, p_amount, v_payout_fee, v_net_transfer, 'MIDTRANS',
    v_bank, v_acc_num, v_acc_name,
    'PENDING', v_ref, left(coalesce(p_note, ''), 200), auth.uid()
  ) returning id into v_wid;

  if coalesce(p_save_bank, true) then
    update stores set
      bank_name = v_bank,
      account_number = v_acc_num,
      account_holder = v_acc_name
    where id = sid;
  end if;

  perform audit(sid, 'finance.withdrawal', 'withdrawal', v_wid, jsonb_build_object(
    'amount', p_amount,
    'payout_fee', v_payout_fee,
    'net_transfer', v_net_transfer,
    'reference_no', v_ref,
    'bank', v_bank,
    'account_number', v_acc_num,
    'account_holder', v_acc_name
  ));

  return jsonb_build_object(
    'id', v_wid,
    'reference_no', v_ref,
    'amount', p_amount,
    'fee', v_payout_fee,
    'net_amount', v_net_transfer,
    'bank_name', v_bank,
    'account_number', v_acc_num,
    'account_holder', v_acc_name,
    'status', 'PENDING',
    'remaining_balance', v_available - p_amount,
    'message', 'Penarikan diajukan. Dana ditransfer ke rekening setelah dicek tim Rasco.'
  );
end $$;

alter table withdrawals add column if not exists confirmed_by uuid references auth.users(id);
alter table withdrawals add column if not exists admin_note text not null default '' check (length(admin_note) <= 200);

-- Daftar penarikan yang menunggu transfer, semua toko (hanya super admin)
create or replace function list_pending_withdrawals() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_super() then raise exception 'forbidden'; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', w.id, 'store', s.name, 'amount', w.amount, 'fee', w.fee, 'net_amount', w.net_amount,
      'bank_name', w.bank_name, 'account_number', w.account_number, 'account_holder', w.account_holder,
      'reference_no', w.reference_no, 'note', w.note, 'created_at', w.created_at
    ) order by w.created_at)
    from withdrawals w join stores s on s.id = w.store_id
    where w.status in ('PENDING', 'PROCESSING')
  ), '[]'::jsonb);
end $$;

-- Konfirmasi sudah ditransfer (bukti/nomor transfer bank boleh dicatat)
create or replace function confirm_withdrawal(p_id uuid, p_note text default '') returns void
language plpgsql volatile security definer set search_path = public as $$
declare w withdrawals;
begin
  if not is_super() then raise exception 'forbidden'; end if;
  update withdrawals set status = 'COMPLETED', processed_at = now(), confirmed_by = auth.uid(), admin_note = left(coalesce(p_note, ''), 200)
   where id = p_id and status in ('PENDING', 'PROCESSING') returning * into w;
  if not found then raise exception 'Penarikan tidak ditemukan atau sudah diproses'; end if;
  perform audit(w.store_id, 'finance.withdrawal_confirmed', 'withdrawal', w.id, jsonb_build_object('note', p_note));
end $$;

-- Tolak: saldo kembali tersedia karena REJECTED tidak dihitung sebagai dana keluar
create or replace function reject_withdrawal(p_id uuid, p_reason text) returns void
language plpgsql volatile security definer set search_path = public as $$
declare w withdrawals;
begin
  if not is_super() then raise exception 'forbidden'; end if;
  if btrim(coalesce(p_reason, '')) = '' then raise exception 'Alasan penolakan wajib diisi'; end if;
  update withdrawals set status = 'REJECTED', processed_at = now(), confirmed_by = auth.uid(), admin_note = left(p_reason, 200)
   where id = p_id and status in ('PENDING', 'PROCESSING') returning * into w;
  if not found then raise exception 'Penarikan tidak ditemukan atau sudah diproses'; end if;
  perform audit(w.store_id, 'finance.withdrawal_rejected', 'withdrawal', w.id, jsonb_build_object('reason', p_reason));
end $$;

-- Riwayat penarikan untuk toko menyertakan catatan admin (bukti transfer / alasan ditolak)
create or replace function get_withdrawals(p_limit int default 50) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  sid uuid := my_store();
  res jsonb;
begin
  if not is_manager() then raise exception 'forbidden'; end if;

  select coalesce(jsonb_agg(jsonb_build_object(
    'id', w.id,
    'reference_no', w.reference_no,
    'amount', w.amount,
    'fee', w.fee,
    'net_amount', w.net_amount,
    'channel', w.channel,
    'bank_name', w.bank_name,
    'account_number', w.account_number,
    'account_holder', w.account_holder,
    'status', w.status,
    'admin_note', w.admin_note,
    'note', w.note,
    'created_at', w.created_at,
    'processed_at', w.processed_at
  ) order by w.created_at desc), '[]'::jsonb)
  into res
  from (
    select * from withdrawals
     where store_id = sid
     order by created_at desc
     limit coalesce(p_limit, 50)
  ) w;

  return res;
end $$;

-- 6. Fungsi simpan rekening bank toko

revoke all on function list_pending_withdrawals() from public, anon;
revoke all on function confirm_withdrawal(uuid, text) from public, anon;
revoke all on function reject_withdrawal(uuid, text) from public, anon;
grant execute on function list_pending_withdrawals() to authenticated;
grant execute on function confirm_withdrawal(uuid, text) to authenticated;
grant execute on function reject_withdrawal(uuid, text) to authenticated;
