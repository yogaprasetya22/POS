-- Lokasi/rak bahan (mis. Gudang, Kulkas, Bar) supaya ratusan bahan mudah dikelompokkan saat dikelola dan saat stock opname.
alter table ingredients add column if not exists location text not null default '' check (length(location) <= 40);
grant insert (location) on ingredients to authenticated;
grant update (location) on ingredients to authenticated;
create index if not exists ingredients_store_location_idx on ingredients (store_id, location);
