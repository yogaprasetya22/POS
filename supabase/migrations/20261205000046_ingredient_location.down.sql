drop index if exists ingredients_store_location_idx;
revoke insert (location), update (location) on ingredients from authenticated;
alter table ingredients drop column if exists location;
