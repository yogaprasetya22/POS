-- Deskripsi menu kini berformat (HTML dari editor: tebal, miring, daftar). Tag ikut terhitung panjang,
-- jadi batas database dinaikkan; batas teks yang terlihat tetap 300 huruf di aplikasi.
alter table products drop constraint if exists products_description_check;
alter table products add constraint products_description_check check (length(description) <= 3000);
