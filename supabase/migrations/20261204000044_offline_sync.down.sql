drop function if exists sync_offline_order(uuid, uuid, text, order_type, text, jsonb, text, uuid, int, payment_method, int, timestamptz, timestamptz);
drop function if exists price_lines_offline(uuid, jsonb);
drop function if exists next_queue_code_for_day(uuid, date);
drop index if exists orders_store_client_id_uidx;
alter table orders drop column if exists client_order_id;
