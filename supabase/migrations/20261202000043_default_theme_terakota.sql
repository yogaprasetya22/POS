-- Warna bawaan Rasco jadi terakota. Toko yang sudah ada tetap memakai warna tersimpannya.
alter table stores drop constraint if exists stores_theme_check;
alter table stores add constraint stores_theme_check
  check (theme in ('terakota', 'biru', 'hijau', 'oranye', 'merah', 'ungu', 'coklat', 'tosca', 'pink'));
alter table stores alter column theme set default 'terakota';
alter table platform_settings alter column landing_theme set default 'terakota';

create or replace function save_store_branding(p_logo text, p_theme text) returns void
language plpgsql volatile security definer set search_path = public as $$
begin
  if my_role() is distinct from 'owner' then raise exception 'forbidden'; end if;
  if coalesce(p_logo, '') <> '' and p_logo not like 'data:image/png;base64,%' then
    raise exception 'Logo harus berupa gambar. Pilih file PNG atau JPG.';
  end if;
  update stores set logo = coalesce(p_logo, ''), theme = coalesce(p_theme, 'terakota') where id = my_store();
  perform audit(my_store(), 'store.branding', 'store', my_store(), jsonb_build_object('theme', p_theme, 'logo', coalesce(p_logo, '') <> ''));
end $$;
revoke all on function save_store_branding(text, text) from public, anon;
grant execute on function save_store_branding(text, text) to authenticated;

create or replace function set_landing_theme(p_theme text) returns void
language plpgsql volatile security definer set search_path = public as $$
begin
  if not is_super() then raise exception 'Hanya super admin yang bisa mengubah warna landing page'; end if;
  if p_theme not in ('terakota', 'biru', 'tosca', 'hijau', 'oranye', 'merah', 'pink', 'ungu', 'coklat') then
    raise exception 'Warna tidak dikenal';
  end if;
  update platform_settings set landing_theme = p_theme, updated_at = now() where id = 1;
end $$;
revoke execute on function set_landing_theme(text) from public, anon;
grant execute on function set_landing_theme(text) to authenticated;

-- Halaman publik milik platform ikut warna bawaan baru bila masih bawaan lama.
update platform_settings set landing_theme = 'terakota' where landing_theme = 'biru';
