import { supabase } from '@shared/lib/supabase'

/** Menu contoh per jenis usaha: owner baru tinggal ubah harga/nama, tidak mengetik dari nol. */
export type StarterKind = 'warkop' | 'kafe' | 'resto' | 'bakso'

type Item = [name: string, price: number, description?: string]

export const STARTER_MENUS: Record<StarterKind, { label: string; hint: string; menu: Record<string, Item[]> }> = {
  warkop: {
    label: 'Warkop',
    hint: 'Kopi, mi instan, gorengan',
    menu: {
      Minuman: [
        [
          'Kopi Hitam',
          5000,
          '<p>Seduhan kopi tubruk sangrai gelap dengan aroma pekat dan rasa pahit yang bersih.</p><ul><li>Diseduh air panas mendidih saat dipesan</li><li>Cocok dinikmati tanpa gula atau sedikit gula</li></ul>',
        ],
        [
          'Kopi Susu',
          7000,
          '<p>Racikan kopi hitam pekat berpadu kental manis yang creamy dan legit.</p><ul><li>Tersedia hangat atau dingin sesuai selera</li><li>Pas menemani gorengan dan obrolan santai</li></ul>',
        ],
        [
          'Teh Manis',
          4000,
          '<p>Teh seduh hangat beraroma melati dengan rasa manis yang pas dan menenangkan.</p><ul><li>Menggunakan daun teh pilihan diseduh segar</li><li>Cocok untuk sarapan atau santai malam</li></ul>',
        ],
        [
          'Es Teh Manis',
          5000,
          '<p>Teh melati seduh segar disajikan dingin dengan es batu kristal melimpah.</p><ul><li>Manis seimbang, tidak bikin enek</li><li>Minuman pelepas dahaga pendamping semua makanan</li></ul>',
        ],
        [
          'Es Jeruk',
          6000,
          '<p>Perasan jeruk segar asli disajikan dingin dengan rasa asam manis menyegarkan.</p><ul><li>Diperas langsung dari buah jeruk pilihan</li><li>Segar diminum siang hari atau bersama gorengan</li></ul>',
        ],
        [
          'Susu Jahe',
          8000,
          '<p>Wedang jahe bakar hangat berpadu susu kental manis yang lembut di tenggorokan.</p><ul><li>Jahe digeprek langsung untuk rasa hangat alami</li><li>Cocok diminum malam hari atau saat cuaca dingin</li></ul>',
        ],
      ],
      Makanan: [
        [
          'Indomie Rebus',
          10000,
          '<p>Mi instan kuah panas gurih dengan sawi hijau segar dan taburan bawang goreng.</p><ul><li>Dimasak matang pas, kuah hangat mengenyangkan</li><li>Bisa tambah telur atau cabai rawit sesuai selera</li></ul>',
        ],
        [
          'Indomie Goreng',
          10000,
          '<p>Mi instan goreng klasik berbumbu gurih manis dengan sawi hijau dan bawang goreng renyah.</p><ul><li>Diaduk rata hangat-hangat saat disajikan</li><li>Nikmat disantap kapan saja</li></ul>',
        ],
        [
          'Indomie Telur',
          13000,
          '<p>Porsi lengkap mi instan favorit dengan tambahan telur ayam segar dan sayuran hijau.</p><ul><li>Pilih versi kuah hangat atau goreng bumbu klasik</li><li>Taburan bawang goreng menambah aroma gurih</li></ul>',
        ],
        [
          'Nasi Telur',
          12000,
          '<p>Nasi putih pulen hangat disajikan dengan telur dadar atau ceplok gurih dan sambal.</p><ul><li>Telur digoreng dadakan dengan pinggiran renyah</li><li>Menu praktis, hangat, dan mengenyangkan</li></ul>',
        ],
        [
          'Roti Bakar',
          12000,
          '<p>Roti tawar tebal dipanggang mentega hingga keemasan dengan isian manis favorit.</p><ul><li>Bagian luar renyah gurih, dalam tetap lembut</li><li>Dipotong rapi untuk dinikmati sendiri atau berdua</li></ul>',
        ],
      ],
      Camilan: [
        [
          'Gorengan (per biji)',
          2000,
          '<p>Aneka gorengan hangat renyah (bakwan, tahu isi, atau tempe mendoan) digoreng berkala.</p><ul><li>Disajikan dengan cabai rawit hijau segar</li><li>Renyah di luar dan gurih di dalam</li></ul>',
        ],
        [
          'Pisang Goreng',
          8000,
          '<p>Pisang kepok matang manis dibalut tepung tipis renyah dan digoreng keemasan.</p><ul><li>Manis alami pisang matang tanpa pemanis tambahan</li><li>Paling pas dipadukan dengan kopi hitam hangat</li></ul>',
        ],
        [
          'Kacang Rebus',
          7000,
          '<p>Kacang tanah kulit direbus dengan garam hingga empuk dan gurih meresap.</p><ul><li>Disajikan hangat dalam porsi pas untuk ngemil</li><li>Camilan ringan klasik teman nongkrong</li></ul>',
        ],
      ],
    },
  },
  kafe: {
    label: 'Kafe',
    hint: 'Kopi susu, non-kopi, camilan',
    menu: {
      Kopi: [
        [
          'Americano',
          20000,
          '<p>Double shot espresso arabika diseduh air panas atau dingin untuk karakter kopi yang bersih.</p><ul><li>Aroma roasted nutty dengan aftertaste ringan</li><li>Tanpa gula dan susu, rendah kalori</li></ul>',
        ],
        [
          'Cafe Latte',
          25000,
          '<p>Perpaduan double espresso dengan susu segar steamed yang halus dan creamy.</p><ul><li>Seimbang antara pahit kopi dan manis alami susu</li><li>Nikmat disajikan panas maupun dingin</li></ul>',
        ],
        [
          'Cappuccino',
          25000,
          '<p>Espresso pekat berpadu susu hangat dan lapisan microfoam tebal yang lembut.</p><ul><li>Karakter kopi lebih terasa dibanding latte</li><li>Taburan cokelat tipis di atas foam</li></ul>',
        ],
        [
          'Es Kopi Susu Gula Aren',
          22000,
          '<p>Signature kopi susu dingin dengan espresso arabika, susu creamy, dan gula aren asli.</p><ul><li>Manis legit karamel alami dari gula aren</li><li>Menu favorit sepanjang hari</li></ul>',
        ],
        [
          'Espresso',
          18000,
          '<p>Ekstraksi kopi arabika murni bertekanan tinggi dengan crema keemasan tebal.</p><ul><li>Rasa pekat, intens, dan aromatik</li><li>Disajikan dalam porsi single atau double shot</li></ul>',
        ],
      ],
      'Non Kopi': [
        [
          'Matcha Latte',
          27000,
          '<p>Bubuk matcha hijau pilihan dikocok halus lalu dipadukan dengan susu segar creamy.</p><ul><li>Rasa teh hijau earthy seimbang dengan manis lembut</li><li>Tersedia versi panas maupun es</li></ul>',
        ],
        [
          'Chocolate',
          25000,
          '<p>Minuman cokelat pekat dari kakao pilihan dan susu segar dengan tekstur velvety.</p><ul><li>Rasa cokelat kaya tanpa rasa pahit berlebihan</li><li>Cocok untuk anak-anak maupun pencinta cokelat</li></ul>',
        ],
        [
          'Lemon Tea',
          18000,
          '<p>Teh seduh pilihan berpadu perasan air lemon segar dengan rasa asam manis menyegarkan.</p><ul><li>Menggunakan irisan lemon asli yang harum</li><li>Ringan dan menyegarkan setelah makan</li></ul>',
        ],
        [
          'Red Velvet',
          27000,
          '<p>Minuman creamy rasa red velvet khas dengan sentuhan kakao lembut dan aroma vanila.</p><ul><li>Tekstur halus dan manis seimbang</li><li>Tampil cantik disajikan dingin dengan es</li></ul>',
        ],
      ],
      Camilan: [
        [
          'Kentang Goreng',
          20000,
          '<p>Kentang shoestring digoreng garing keemasan dengan bumbu gurih ringan di bagian luar.</p><ul><li>Tetap empuk di dalam dan renyah saat disajikan</li><li>Dilengkapi saus sambal dan tomat atau keju</li></ul>',
        ],
        [
          'Croissant',
          22000,
          '<p>Pastry berlapis mentega Prancis yang dipanggang hingga renyah flaky dan harum.</p><ul><li>Lapisan luar renyah, bagian dalam berongga lembut</li><li>Cocok disandingkan dengan kopi panas</li></ul>',
        ],
        [
          'Pisang Bakar Keju',
          22000,
          '<p>Pisang manis matang dipanggang mentega lalu diberi taburan keju parut dan susu kental manis.</p><ul><li>Aroma karamel panggang berpadu gurihnya keju</li><li>Porsi pas untuk camilan sore</li></ul>',
        ],
        [
          'Dimsum (4 pcs)',
          25000,
          '<p>Empat potong dimsum ayam udang kukus hangat dengan kulit tipis dan isian padat juicy.</p><ul><li>Disajikan hangat dengan saus chili oil atau sambal asam manis</li><li>Cocok untuk berbagi</li></ul>',
        ],
      ],
    },
  },
  resto: {
    label: 'Restoran',
    hint: 'Nasi, lauk, minuman',
    menu: {
      Makanan: [
        [
          'Nasi Goreng Spesial',
          25000,
          '<p>Nasi goreng wajan panas bumbu rempah dengan suwiran ayam, orak-arik telur, dan sayuran.</p><ul><li>Disajikan bersama acar segar dan kerupuk renyah</li><li>Tersedia pilihan tingkat kepedasan</li></ul>',
        ],
        [
          'Mie Goreng',
          23000,
          '<p>Mi telur kenyal ditumis dengan kecap manis, ayam suwir, kol, sawi, dan bawang goreng.</p><ul><li>Aroma smokey tumisan kecap yang gurih</li><li>Lengkap dengan acar timun segar</li></ul>',
        ],
        [
          'Ayam Bakar + Nasi',
          30000,
          '<p>Potongan ayam ungkep bumbu rempah dibakar dengan olesan kecap madu hingga karamelisasi.</p><ul><li>Disajikan dengan nasi putih hangat, lalapan, dan sambal terasi</li><li>Daging empuk dan bumbu meresap</li></ul>',
        ],
        [
          'Ayam Geprek + Nasi',
          22000,
          '<p>Ayam goreng tepung krispi digeprek bersama sambal bawang ulek segar yang pedas nendang.</p><ul><li>Sudah termasuk nasi putih hangat dan lalapan timun</li><li>Kulit renyah berpadu sambal pedas gurih</li></ul>',
        ],
        [
          'Soto Ayam',
          20000,
          '<p>Kuah kaldu ayam kuning hangat kaya rempah kunyit dan serai dengan suwiran daging ayam.</p><ul><li>Isian soun, kol, telur rebus, koya, dan bawang goreng</li><li>Disajikan dengan jeruk nipis dan sambal</li></ul>',
        ],
        [
          'Capcay',
          25000,
          '<p>Tumisan aneka sayuran segar seperti brokoli, wortel, kembang kol, dan sawi dengan bakso ayam.</p><ul><li>Kuah kental gurih bawang putih yang ringan</li><li>Tersedia pilihan kuah atau goreng</li></ul>',
        ],
      ],
      Tambahan: [
        [
          'Nasi Putih',
          5000,
          '<p>Nasi putih pulen dimasak dari beras pilihan dan disajikan mengepul hangat.</p><ul><li>Porsi pas sebagai pendamping lauk bakar atau berkuah</li></ul>',
        ],
        [
          'Telur Dadar',
          6000,
          '<p>Telur ayam dikocok bersama irisan daun bawang lalu digoreng hangat hingga pinggiran renyah.</p><ul><li>Lauk pendamping sederhana yang gurih</li></ul>',
        ],
        [
          'Kerupuk',
          3000,
          '<p>Kerupuk goreng renyah gurih dalam kemasan terpisah agar tetap garing saat disantap.</p><ul><li>Pelengkap wajib untuk nasi goreng, soto, dan mi</li></ul>',
        ],
      ],
      Minuman: [
        [
          'Es Teh Manis',
          6000,
          '<p>Teh seduh wangi melati disajikan dingin dengan es batu kristal dan rasa manis seimbang.</p><ul><li>Minuman segar pendamping hidangan gurih dan pedas</li></ul>',
        ],
        [
          'Es Jeruk',
          8000,
          '<p>Perasan jeruk manis segar disajikan dingin tanpa rasa pahit kulit jeruk.</p><ul><li>Kaya vitamin C, segar untuk meredakan pedas</li></ul>',
        ],
        [
          'Jus Alpukat',
          15000,
          '<p>Alpukat mentega matang diblender halus dengan susu dan sentuhan cokelat kental.</p><ul><li>Tekstur kental creamy dan mengenyangkan</li><li>Dibuat segar saat dipesan</li></ul>',
        ],
        [
          'Air Mineral',
          5000,
          '<p>Air mineral botol higienis tersegel dalam pilihan suhu ruang atau dingin.</p><ul><li>Praktis dan menyegarkan untuk menemani setiap santapan</li></ul>',
        ],
      ],
    },
  },
  bakso: {
    label: 'Bakso & Mi Ayam',
    hint: 'Bakso, mi ayam, es',
    menu: {
      Makanan: [
        [
          'Bakso Urat',
          18000,
          '<p>Bakso daging sapi bertekstur urat kenyal dalam kuah kaldu tulang sapi yang bening dan gurih.</p><ul><li>Lengkap dengan mi kuning, bihun, sawi, dan taburan seledri</li><li>Bawang goreng renyah menambah aroma kaldu</li></ul>',
        ],
        [
          'Bakso Halus',
          15000,
          '<p>Bakso daging sapi giling halus bertekstur lembut dengan kuah kaldu sapi hangat.</p><ul><li>Disajikan bersama mi, bihun, tahu, dan sayuran hijau</li><li>Cocok untuk segala usia</li></ul>',
        ],
        [
          'Mi Ayam',
          15000,
          '<p>Mi telur kenyal berlumur minyak bawang gurih dengan topping ayam kecap berbumbu rempah.</p><ul><li>Dilengkapi sawi hijau rebus dan semangkuk kuah kaldu terpisah</li><li>Aroma bawang putih harum menggugah selera</li></ul>',
        ],
        [
          'Mi Ayam Bakso',
          20000,
          '<p>Paduan lengkap mi ayam kecap gurih dengan tambahan bakso daging sapi kenyal.</p><ul><li>Disajikan bersama pangsit, sawi segar, dan kuah kaldu sapi</li><li>Porsi mantap dan mengenyangkan</li></ul>',
        ],
        [
          'Bakso Beranak',
          25000,
          '<p>Bakso sapi ukuran jumbo berisi bakso kecil dan telur puyuh di dalamnya dalam kuah kaldu panas.</p><ul><li>Lengkap dengan mi, bihun, tetelan, dan sawi hijau</li><li>Porsi spesial untuk pencinta bakso</li></ul>',
        ],
      ],
      Tambahan: [
        [
          'Pangsit Goreng',
          3000,
          '<p>Lembaran kulit pangsit gurih digoreng kering hingga renyah keemasan.</p><ul><li>Nikmat dicelup ke kuah bakso atau dimakan langsung</li></ul>',
        ],
        [
          'Ceker',
          5000,
          '<p>Ceker ayam dimasak bumbu kecap rempah hingga empuk dan mudah lepas dari tulangnya.</p><ul><li>Tambahan favorit untuk mi ayam maupun bakso</li></ul>',
        ],
        [
          'Tahu Bakso',
          4000,
          '<p>Tahu lembut berisikan adonan daging sapi bakso yang padat dan gurih.</p><ul><li>Disajikan hangat menyerap kuah kaldu</li></ul>',
        ],
      ],
      Minuman: [
        [
          'Es Teh Manis',
          5000,
          '<p>Teh melati seduh segar disajikan dingin dengan es batu untuk menetralkan rasa pedas sambal.</p><ul><li>Manis pas dan menyegarkan</li></ul>',
        ],
        [
          'Es Jeruk',
          6000,
          '<p>Perasan jeruk segar dingin bercita rasa asam manis alami.</p><ul><li>Cocok diminum setelah menikmati semangkuk bakso panas</li></ul>',
        ],
        [
          'Teh Hangat',
          4000,
          '<p>Teh seduh hangat beraroma melati dengan rasa manis ringan yang nyaman di perut.</p><ul><li>Pas dinikmati saat hujan atau malam hari</li></ul>',
        ],
      ],
    },
  },
}

/** Isi kategori + menu contoh ke toko. Kategori yang namanya sudah ada dipakai ulang. */
export async function seedStarterMenu(storeId: string, kind: StarterKind): Promise<{ error: { message: string } | null }> {
  const { menu } = STARTER_MENUS[kind]
  const { data: existing, error: e1 } = await supabase.from('categories').select('id,name,sort').eq('store_id', storeId)
  if (e1) return { error: e1 }
  const byName = new Map((existing ?? []).map((c) => [c.name.toLowerCase(), c.id as string]))
  const missing = Object.keys(menu).filter((n) => !byName.has(n.toLowerCase()))
  if (missing.length) {
    const base = existing?.length ?? 0
    const { data: made, error: e2 } = await supabase
      .from('categories')
      .insert(missing.map((name, i) => ({ store_id: storeId, name, sort: base + i })))
      .select('id,name')
    if (e2) return { error: e2 }
    for (const c of made ?? []) byName.set(c.name.toLowerCase(), c.id)
  }
  let sort = 0
  const rows = Object.entries(menu).flatMap(([cat, items]) =>
    items.map(([name, price, description = '']) => ({ store_id: storeId, name, price, description, category_id: byName.get(cat.toLowerCase()) ?? null, sort: sort++ })),
  )
  const { error } = await supabase.from('products').insert(rows)
  return { error }
}
