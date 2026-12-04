-- Halaman pembeli berubah langsung saat katalog diubah (tanpa refresh).
-- Sinyal kosong "catalog" ke topik store:<store_id>; pembeli lalu memuat ulang data publik yang memang boleh dibaca.
-- Perubahan is_available/portions TIDAK memicu sinyal ini (sudah dikirim trg_broadcast_product, dan terjadi tiap penjualan).
create or replace function trg_broadcast_catalog() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  sid uuid := case when tg_table_name = 'stores' then coalesce(new.id, old.id) else coalesce(new.store_id, old.store_id) end;
begin
  perform realtime.send('{}'::jsonb, 'catalog', 'store:' || sid, false);
  return null;
end $$;

create trigger products_catalog_ins_del after insert or delete on products for each row execute function trg_broadcast_catalog();
create trigger products_catalog_upd after update on products for each row
  when ((old.name, old.price, old.description, old.image_url, old.images, old.video_url, old.category_id, old.modifiers, old.is_featured, old.sort, old.sku)
        is distinct from (new.name, new.price, new.description, new.image_url, new.images, new.video_url, new.category_id, new.modifiers, new.is_featured, new.sort, new.sku))
  execute function trg_broadcast_catalog();

create trigger categories_catalog after insert or update or delete on categories for each row execute function trg_broadcast_catalog();
create trigger promotions_catalog after insert or update or delete on promotions for each row execute function trg_broadcast_catalog();

create trigger stores_catalog after update on stores for each row
  when ((old.name, old.tagline, old.logo_url, old.theme, old.buyer_template, old.is_active, old.wa_number)
        is distinct from (new.name, new.tagline, new.logo_url, new.theme, new.buyer_template, new.is_active, new.wa_number))
  execute function trg_broadcast_catalog();
