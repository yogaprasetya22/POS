drop trigger if exists products_catalog_ins_del on products;
drop trigger if exists products_catalog_upd on products;
drop trigger if exists categories_catalog on categories;
drop trigger if exists promotions_catalog on promotions;
drop trigger if exists stores_catalog on stores;
drop function if exists trg_broadcast_catalog();
