-- Info tambahan di struk (WiFi + QR sambung WiFi, catatan bebas seperti IG/WA/promo). Diatur owner.
alter table stores add column if not exists receipt_info jsonb not null default '{}'::jsonb
  check (jsonb_typeof(receipt_info) = 'object' and octet_length(receipt_info::text) <= 1200);

create or replace function save_receipt_info(p_info jsonb) returns void
language plpgsql volatile security definer set search_path = public as $$
begin
  if my_role() is distinct from 'owner' then raise exception 'forbidden'; end if;
  update stores set receipt_info = jsonb_build_object(
      'wifi_name', left(coalesce(p_info->>'wifi_name', ''), 32),
      'wifi_pass', left(coalesce(p_info->>'wifi_pass', ''), 63),
      'wifi_qr', coalesce((p_info->>'wifi_qr')::boolean, false),
      'note', left(coalesce(p_info->>'note', ''), 300))
    where id = my_store();
end $$;
revoke all on function save_receipt_info(jsonb) from public, anon;
grant execute on function save_receipt_info(jsonb) to authenticated;
