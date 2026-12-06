drop function if exists save_receipt_info(jsonb);
alter table stores drop column if exists receipt_info;
