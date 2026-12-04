-- Lengkapi deskripsi detail berformat untuk seluruh menu demo (warkop-nusantara & bakso-mas-joko).
update products p set description = d.txt
from (values
  -- Toko: warkop-nusantara
  ('warkop-nusantara', 'Nasi Goreng Spesial', '<p>Nasi goreng wajan panas bumbu rempah gurih dengan suwiran ayam, telur orak-arik, dan sayuran segar.</p><ul><li>Dilengkapi acar timun dan bawang goreng renyah</li><li>Bisa atur level pedas serta tambah telur ceplok atau kerupuk</li></ul>'),
  ('warkop-nusantara', 'Cafe Latte', '<p>Double espresso arabika berpadu susu segar bertekstur lembut dan creamy dengan rasa seimbang.</p><ul><li>Pilih penyajian es atau panas serta tingkat gula sesuai selera</li><li>Tersedia tambahan extra shot kopi atau oat milk</li></ul>'),
  ('warkop-nusantara', 'Kentang Goreng', '<p>Kentang shoestring digoreng keemasan hingga renyah di luar dan tetap lembut empuk di dalam.</p><ul><li>Disajikan hangat dengan bumbu gurih ringan</li><li>Bisa tambah saus keju leleh atau mayones</li></ul>'),
  ('warkop-nusantara', 'Mie Goreng Jawa', '<p>Mi telur kenyal dimasak dengan kecap manis khas Jawa, suwiran ayam, telur, dan sawi hijau segar.</p><ul><li>Aroma smokey bumbu bawang dan kemiri yang gurih</li><li>Tersedia pilihan tidak pedas atau pedas</li></ul>'),
  ('warkop-nusantara', 'Es Teh Lemon', '<p>Teh seduh segar berpadu perasan air lemon asli dengan keseimbangan rasa manis dan asam menyegarkan.</p><ul><li>Disajikan dingin dengan irisan lemon segar</li><li>Bisa pilih tingkat gula normal atau less sugar</li></ul>'),
  ('warkop-nusantara', 'Donat Glaze', '<p>Donat kentang empuk mengembang dengan lapisan glaze gula tipis manis yang meleleh di mulut.</p><ul><li>Digoreng dan dilapisi segar setiap pagi</li><li>Pas untuk teman kopi panas atau camilan sore</li></ul>'),
  ('warkop-nusantara', 'Ramen Telur Udang', '<p>Mi ramen kenyal dalam kuah kaldu gurih hangat bersama udang kupas segar dan telur rebus setengah matang.</p><ul><li>Dilengkapi irisan daun bawang, nori, dan wijen sangrai</li><li>Disajikan panas dalam mangkuk porsi mengenyangkan</li></ul>'),
  ('warkop-nusantara', 'Cookies Coklat', '<p>Soft-baked cookies renyah di tepi dan lembut di tengah dengan potongan dark chocolate leleh.</p><ul><li>Aroma mentega panggang dan cokelat pekat</li><li>Cocok disandingkan dengan latte atau dinikmati langsung</li></ul>'),
  ('warkop-nusantara', 'Mie Kuah Ayam', '<p>Mi telur lembut dalam kuah kaldu ayam gurih bening bersama ayam suwir, sawi hijau, dan daun bawang.</p><ul><li>Taburan bawang goreng harum menambah cita rasa</li><li>Hangat, ringan, dan mengenyangkan</li></ul>'),
  ('warkop-nusantara', 'Chocolate Parfait', '<p>Hidangan penutup berlapis mousse cokelat pekat, krim lembut, dan remahan biskuit renyah dalam gelas.</p><ul><li>Disajikan dingin dengan rasa manis cokelat yang seimbang</li><li>Tekstur berlapis lembut dan renyah di tiap sendokan</li></ul>'),
  ('warkop-nusantara', 'Iga Bakar Madu', '<p>Iga sapi pilihan dimasak lambat hingga empuk lalu dibakar dengan olesan saus madu kecap berkaramel.</p><ul><li>Bumbu meresap hingga ke tulang dengan aroma panggang smokey</li><li>Nikmat disantap hangat bersama nasi putih</li></ul>'),
  ('warkop-nusantara', 'Burger Sapi Keju', '<p>Roti bun panggang empuk berisi patty daging sapi panggang juicy, keju leleh, selada, dan tomat segar.</p><ul><li>Dilengkapi saus burger spesial yang gurih creamy</li><li>Bisa tambah extra keju atau double patty</li></ul>'),
  ('warkop-nusantara', 'Pizza Personal', '<p>Adonan pizza tipis renyah dipanggang panas dengan saus tomat herba, topping gurih, dan keju mozzarella leleh.</p><ul><li>Ukuran pas untuk dinikmati satu orang</li><li>Disajikan hangat langsung dari oven</li></ul>'),
  ('warkop-nusantara', 'Penne Bolognese', '<p>Pasta penne dimasak al dente berbalut saus daging sapi cincang dan tomat Italia yang dimasak perlahan.</p><ul><li>Harum basil dan oregano dengan taburan keju parut</li><li>Porsi mengenyangkan dan kaya rasa</li></ul>'),
  ('warkop-nusantara', 'Rice Bowl Salmon', '<p>Nasi hangat pulen dengan potongan salmon panggang berbumbu teriyaki, tumis sayuran segar, dan wijen.</p><ul><li>Daging salmon lembut dengan kulit sedikit garing</li><li>Menu praktis, bernutrisi, dan seimbang</li></ul>'),

  -- Toko: bakso-mas-joko
  ('bakso-mas-joko', 'Bakso Urat Spesial', '<p>Bakso daging sapi urat berukuran besar yang kenyal berdaging dalam kuah kaldu tulang sapi bening panas.</p><ul><li>Lengkap dengan mi kuning, bihun, sawi hijau, dan seledri</li><li>Bisa tambah bakso urat ekstra atau pangsit goreng</li></ul>'),
  ('bakso-mas-joko', 'Mie Goreng Bakso', '<p>Mi telur kenyal ditumis wajan panas dengan kecap manis, irisan bakso sapi, telur, dan sayuran segar.</p><ul><li>Bumbu bawang kecap meresap dengan taburan bawang goreng</li><li>Disajikan hangat dalam porsi mengenyangkan</li></ul>'),
  ('bakso-mas-joko', 'Nasi Goreng Kampung', '<p>Nasi goreng rumahan beraroma terasi dan bawang merah dengan telur, suwiran ayam, serta irisan bakso.</p><ul><li>Dilengkapi kerupuk renyah dan acar timun segar</li><li>Cita rasa gurih klasik yang akrab di lidah</li></ul>'),
  ('bakso-mas-joko', 'Kentang Goreng', '<p>Kentang goreng potongan renyah di luar dan empuk di dalam dengan taburan garam gurih pas.</p><ul><li>Digoreng dadakan saat dipesan agar tetap hangat</li><li>Cocok untuk camilan santai atau pelengkap makan</li></ul>'),
  ('bakso-mas-joko', 'Es Teh Manis', '<p>Teh melati seduh segar disajikan dingin dengan es batu melimpah dan tingkat kemanisan yang pas.</p><ul><li>Menyegarkan tenggorokan setelah makan bakso panas</li><li>Dibuat baru setiap hari</li></ul>'),
  ('bakso-mas-joko', 'Kopi Susu', '<p>Seduhan kopi hitam pekat berpadu susu kental manis yang creamy dengan aroma kopi panggang yang kuat.</p><ul><li>Tersedia hangat maupun dingin</li><li>Teman pas untuk nongkrong atau istirahat</li></ul>')
) as d(slug, name, txt)
join stores s on s.slug = d.slug
where p.store_id = s.id and p.name = d.name;
