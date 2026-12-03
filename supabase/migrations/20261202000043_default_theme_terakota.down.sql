update platform_settings set landing_theme = 'biru' where landing_theme = 'terakota';
update stores set theme = 'biru' where theme = 'terakota';
alter table stores alter column theme set default 'biru';
alter table platform_settings alter column landing_theme set default 'biru';
alter table stores drop constraint if exists stores_theme_check;
alter table stores add constraint stores_theme_check
  check (theme in ('biru', 'hijau', 'oranye', 'merah', 'ungu', 'coklat', 'tosca', 'pink'));
