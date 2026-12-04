alter table products drop constraint if exists products_description_check;
alter table products add constraint products_description_check check (length(description) <= 300) not valid;
