import { useLandingTheme } from '@shared/lib/landing-theme'
import {
  ArrowRight,
  Boxes,
  Check,
  ChefHat,
  ChevronDown,
  ChevronRight,
  Download,
  ClipboardList,
  Coins,
  Gift,
  Globe,
  Headphones,
  Image as ImageIcon,
  Lock,
  MessageSquare,
  MessagesSquare,
  Pause,
  Play,
  QrCode,
  Receipt,
  RotateCcw,
  ShieldCheck,
  Smartphone,
  Store,
  UserCog,
  Users,
  Video,
  Volume2,
  VolumeX,
  Wallet,
} from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { Reveal } from '@shared/components/reveal'
import { PosLogo } from '@shared/components/pos-logo'
import { buttonVariants } from '@shared/components/ui/button'
import { fetchStores } from '@shared/lib/api'
import { landingMedia } from './landing-media'

const APP_NAME = import.meta.env.VITE_APP_NAME || 'Rasco'
// APK Android terbaru dari GitHub Releases (aset bernama rasco-pos.apk di rilis terakhir)
const APK_URL = 'https://github.com/yogaprasetya22/POS/releases/latest/download/rasco-pos.apk'
// Kontak penjualan & bantuan: 0896-9999-1215
const WA_NUMBER = '6289699991215'
const WA_DISPLAY = '0896-9999-1215'
const WA_SALES_LINK = `https://wa.me/${WA_NUMBER}?text=Halo%20Admin%2C%20saya%20tertarik%20konsultasi%20sewa%20Rasco%20untuk%20restoran%2Fkafe%20saya.`

const QUICK = [
  { icon: Smartphone, text: 'Bisa pakai HP, tablet, atau laptop yang ada' },
  { icon: Coins, text: '0% komisi, omzet masuk utuh ke rekening Anda' },
  { icon: Receipt, text: 'Cetak struk 58/80mm dan tiket dapur otomatis' },
  { icon: MessagesSquare, text: 'Tanya omzet dan sisa stok lewat chat AI' },
]

const SHOWCASE_TABS = [
  {
    id: 'kasir',
    label: 'Kasir',
    tag: 'Kasir dan pembayaran',
    title: 'Kasir cepat dengan kontrol laci kas anti-tekor',
    text: 'Pesanan makan di tempat atau bungkus, split bill, cetak struk thermal, dan tutup shift dengan hitungan modal awal vs setoran yang rapi.',
    points: [
      'Pemisahan otomatis modal kembalian di laci vs uang setoran owner',
      'Pembayaran lengkap: tunai, QRIS dinamis, dan kartu debit/kredit',
      'Cari menu cepat berdasarkan nama, kategori, atau status stok',
      'Hapus item (void) dan diskon manual terkunci PIN supervisor',
    ],
    img: '/landing/kasir.webp',
    video: landingMedia('/landing/video-kasir.webm'),
    alt: 'Antarmuka layar kasir dengan keranjang dan katalog menu',
  },
  {
    id: 'qr',
    label: 'Pesan QR meja',
    tag: 'Menu QR meja',
    title: 'Pelanggan pesan dari meja, antrean kasir berkurang',
    text: 'Tamu memindai stiker QR di meja pakai kamera HP, memilih menu beserta catatan rasa, dan pesanan langsung masuk ke dapur tanpa unduh aplikasi.',
    points: [
      'Buka langsung di browser HP tamu tanpa perlu download aplikasi',
      'Stok otomatis sinkron: menu yang habis tidak bisa dipesan',
      'Nomor antrean dan ringkasan pesanan muncul di HP pelanggan',
      'Mengurangi antrean di meja kasir saat jam makan siang dan malam',
    ],
    img: '/landing/pelanggan.webp',
    video: landingMedia('/landing/video-qr.webm'),
    alt: 'Tampilan menu pelanggan responsif di layar smartphone',
    phone: true,
  },
  {
    id: 'dapur',
    label: 'Layar dapur',
    tag: 'Monitor dapur (KDS)',
    title: 'Pesanan masuk ke koki tanpa nota kertas hilang',
    text: 'Pesanan lunas seketika tampil di monitor dapur lengkap dengan penanda waktu. Koki tahu persis urutan mana yang harus dimasak lebih dulu.',
    points: [
      'Tiket terurut otomatis sesuai jam masuk pesanan ke kasir',
      'Penanda warna visual jika ada masakan yang melebihi estimasi waktu',
      'Koki cukup ketuk tombol saat masakan siap diantar pramusaji',
      'Menghilangkan masalah salah baca tulisan tangan atau nota tercecer',
    ],
    img: '/landing/dapur.webp',
    video: landingMedia('/landing/video-dapur.webm'),
    alt: 'Layar monitor dapur KDS dengan antrean tiket memasak',
  },
  {
    id: 'laporan',
    label: 'Ringkasan hari ini',
    tag: 'Dashboard pemilik',
    title: 'Pantau omzet dan laba bersih dari HP di mana saja',
    text: 'Owner bisa cek omzet hari ini, menu terlaris, dan riwayat tutup kasir langsung dari HP tanpa harus standby seharian di outlet.',
    points: [
      'Rekap otomatis omzet kotor, omzet bersih, diskon, dan pajak PB1',
      'Laporan laba kotor dan margin keuntungan tiap item menu',
      'Unduh rekapan penjualan harian dan bulanan ke format Excel / CSV',
      'Catatan selisih kas tiap kasir membuka dan menutup shift',
    ],
    img: '/landing/dashboard.webp',
    video: landingMedia('/landing/video-dashboard.webm'),
    alt: 'Dashboard analitik penjualan dan grafik laba kotor',
  },
  {
    id: 'stok',
    label: 'Stok & resep',
    tag: 'Stok bahan otomatis',
    title: 'Stok bahan baku terpotong otomatis saat menu laku',
    text: 'Cukup masukkan resep menu sekali. Setiap porsi makanan atau minuman yang dibayar kasir otomatis memotong takaran bahan baku di gudang.',
    points: [
      'Peringatan otomatis saat persediaan bahan baku mulai menipis',
      'Kasir langsung tahu sisa porsi yang bisa dibuat hari ini',
      'Pencatatan bahan masuk belanjaan, bahan basi/rusak, dan stok opname',
      'Mencegah kecurangan atau kebocoran bahan baku dapur',
    ],
    img: '/landing/stok.webp',
    video: landingMedia('/landing/video-stok.webm'),
    alt: 'Manajemen resep dan bahan baku stok inventori',
  },
  {
    id: 'antrean',
    label: 'Antrean',
    tag: 'Papan antrean',
    title: 'Semua pesanan terlihat, tidak ada tamu yang terlupa',
    text: 'Pesanan dari kasir dan dari QR meja masuk ke satu papan: menunggu bayar, sedang disiapkan, dan siap diambil.',
    points: [
      'Ketuk satu kolom untuk menyaring pesanan',
      'Pesanan yang lewat 5 menit ditandai otomatis',
      'Terima bayar atau batalkan langsung dari papan',
      'Tampilan papan atau daftar, sesuai kebiasaan tim',
    ],
    img: '/landing/antrean.webp',
    video: landingMedia('/landing/video-antrean.webm'),
    alt: 'Papan antrean pesanan dengan kolom menunggu bayar, disiapkan, dan siap diambil',
  },
  {
    id: 'meja',
    label: 'Meja & QR',
    tag: 'Meja dan kode QR',
    title: 'Satu QR untuk tiap meja, siap dicetak',
    text: 'Atur meja dan area duduk, lalu cetak QR akrilik. Tamu memindai, dan pesanan tercatat lengkap dengan nomor mejanya.',
    points: [
      'Nomor meja dan area bebas diatur',
      'Cetak akrilik A4 dengan beberapa ukuran',
      'Pilihan warna: krem, hitam emas, putih bersih',
      'Meja bisa dinonaktifkan tanpa menghapus QR-nya',
    ],
    img: '/landing/meja.webp',
    video: landingMedia('/landing/video-meja.webm'),
    alt: 'Daftar meja dengan kode QR dan pilihan cetak akrilik',
  },
  {
    id: 'menu',
    label: 'Kelola menu',
    tag: 'Katalog menu',
    title: 'Menu, harga, dan foto diatur dari satu tempat',
    text: 'Tambah menu lengkap dengan foto, varian, dan resep bahan. Tandai menu andalan atau yang sedang habis, dan perubahan langsung tampil di kasir dan menu QR.',
    points: [
      'Kategori menu bebas diatur',
      'Varian dan tambahan dengan harga sendiri',
      'Tanda andalan dan stok habis sekali ketuk',
      'Resep bahan untuk memotong stok otomatis',
    ],
    img: '/landing/menu.webp',
    video: landingMedia('/landing/video-menu.webm'),
    alt: 'Katalog menu dengan foto, harga, dan kategori',
  },
  {
    id: 'promo',
    label: 'Promo',
    tag: 'Potongan harga',
    title: 'Promo untuk jam sepi, terpotong otomatis',
    text: 'Buat diskon persen, potongan rupiah, atau beli dua gratis satu. Atur masa berlaku dan menu yang ikut.',
    points: [
      'Diskon persen, potongan rupiah, atau beli X gratis Y',
      'Berlaku untuk menu tertentu atau satu kategori',
      'Tanggal mulai dan selesai diatur otomatis',
      'Terpotong sendiri di kasir dan di menu QR meja',
    ],
    img: '/landing/promo.webp',
    video: landingMedia('/landing/video-promo.webm'),
    alt: 'Daftar promo dan formulir membuat promo baru',
  },
  {
    id: 'member',
    label: 'Member & poin',
    tag: 'Pelanggan tetap',
    title: 'Pelanggan tetap kumpulkan poin dari nomor HP',
    text: 'Daftarkan pelanggan cukup dengan nomor HP. Setiap belanja menambah poin yang bisa ditukar potongan, dan pelanggan bisa melihat poinnya sendiri.',
    points: [
      'Daftar member hanya dengan nomor HP',
      'Nilai poin dan penukarannya bisa diatur',
      'QR member untuk menghubungkan HP pelanggan',
      'Kode voucher untuk promo khusus member',
    ],
    img: '/landing/member.webp',
    video: landingMedia('/landing/video-member.webm'),
    alt: 'Daftar member dengan poin dan QR member',
  },
  {
    id: 'pembelian',
    label: 'Pembelian',
    tag: 'Belanja bahan',
    title: 'Belanja ke pemasok tercatat, stok ikut bertambah',
    text: 'Catat belanja bahan langsung atau lewat daftar belanja. Saat barang datang, stok bahan bertambah sendiri, dan utang ke pemasok tidak terlupa.',
    points: [
      'Daftar belanja, terima barang, lalu bayar',
      'Utang ke pemasok terlihat jelas',
      'Riwayat pembelian lengkap dengan harga',
      'Kontak pemasok bisa langsung di-WhatsApp',
    ],
    img: '/landing/pembelian.webp',
    video: landingMedia('/landing/video-pembelian.webm'),
    alt: 'Halaman pembelian bahan dengan tab daftar belanja, utang, riwayat, dan pemasok',
  },
  {
    id: 'keuangan',
    label: 'Keuangan',
    tag: 'Keuangan dan penarikan',
    title: 'Laba, isi laci, dan saldo QRIS dalam satu halaman',
    text: 'Lihat laba bersih, laba kotor, dan uang di laci kasir. Saldo QRIS tersinkron otomatis dan bisa ditarik ke rekening toko.',
    points: [
      'Laba bersih dan laba kotor hari ini',
      'Isi laci kasir dan saldo QRIS terpisah',
      'Potongan biaya QRIS dihitung otomatis',
      'Riwayat penarikan ke rekening toko',
    ],
    img: '/landing/keuangan.webp',
    video: landingMedia('/landing/video-keuangan.webm'),
    alt: 'Halaman keuangan dengan laba, saldo laci, dan saldo QRIS',
  },
  {
    id: 'laporan-lengkap',
    label: 'Laporan lengkap',
    tag: 'Laporan penjualan',
    title: 'Penjualan per hari sampai per bulan, siap diunduh',
    text: 'Bandingkan penjualan dengan periode sebelumnya, lihat setiap transaksi, dan cari tahu menu mana yang paling untung.',
    points: [
      'Hari ini, 7 hari, 30 hari, bulan ini, atau tanggal pilihan',
      'Perbandingan dengan periode sebelumnya',
      'Untung per menu dari harga jual dan HPP',
      'Unduh ringkasan dan transaksi untuk pembukuan',
    ],
    img: '/landing/laporan.webp',
    video: landingMedia('/landing/video-laporan.webm'),
    alt: 'Laporan penjualan dengan grafik dan perbandingan periode',
  },
  {
    id: 'shift',
    label: 'Catatan shift',
    tag: 'Laci kasir',
    title: 'Setiap shift tercatat, selisih laci langsung ketahuan',
    text: 'Siapa yang buka kasir, berapa modal awalnya, dan berapa setorannya saat tutup. Setiap pembatalan dan buka laci juga tersimpan.',
    points: [
      'Riwayat shift dengan modal awal dan setoran',
      'Selisih uang laci per kasir',
      'Catatan tindakan: void, batal, dan buka laci',
      'Unduh catatan shift untuk diperiksa',
    ],
    img: '/landing/shift.webp',
    video: landingMedia('/landing/video-shift.webm'),
    alt: 'Riwayat shift kasir dengan selisih uang laci',
  },
  {
    id: 'tim',
    label: 'Karyawan',
    tag: 'Tim dan hak akses',
    title: 'Setiap karyawan punya PIN dan tugasnya sendiri',
    text: 'Tambahkan kasir, dapur, pelayan, atau manager. Masing-masing hanya melihat menu yang sesuai tugasnya.',
    points: [
      'Peran owner, manager, kasir, dapur, dan pelayan',
      'Masuk cepat dengan PIN 4 digit',
      'Pemilik bisa mengatur ulang PIN dengan sekali ketuk',
      'Kasir tidak bisa melihat laba atau HPP',
    ],
    img: '/landing/tim.webp',
    video: landingMedia('/landing/video-tim.webm'),
    alt: 'Daftar karyawan dengan peran dan tombol atur ulang PIN',
  },
  {
    id: 'bahasa',
    label: 'Bahasa',
    tag: 'Bahasa dan pesan',
    title: 'Indonesia, santai ala Jaksel, atau English',
    text: 'Pilih bahasa aplikasi sesuai suasana tempatmu. Kalimat peringatan di layar ikut menyesuaikan dan bisa diubah sendiri.',
    points: [
      'Tiga gaya bahasa siap pakai',
      'Kalimat peringatan bisa ditulis ulang',
      'Tiap staf bisa memilih bahasanya sendiri',
      'Ramah untuk tamu wisatawan',
    ],
    img: '/landing/bahasa.webp',
    video: landingMedia('/landing/video-bahasa.webm'),
    alt: 'Pilihan bahasa aplikasi dan contoh kalimat peringatan',
  },
]

/** Fitur dikelompokkan supaya pilihan tetap ringkas di layar HP. */
const SHOWCASE_GROUPS: { id: string; label: string; items: string[] }[] = [
  { id: 'jualan', label: 'Jualan', items: ['kasir', 'qr', 'antrean', 'meja'] },
  { id: 'dapur', label: 'Dapur', items: ['dapur'] },
  { id: 'menu', label: 'Menu & pelanggan', items: ['menu', 'promo', 'member'] },
  { id: 'stok', label: 'Stok & belanja', items: ['stok', 'pembelian'] },
  { id: 'uang', label: 'Uang & laporan', items: ['laporan', 'laporan-lengkap', 'keuangan', 'shift'] },
  { id: 'tim', label: 'Tim & toko', items: ['tim', 'bahasa'] },
]

const SETTINGS_FEATURES = [
  {
    icon: Receipt,
    badge: 'Struk thermal',
    title: 'Format struk dan logo outlet',
    text: 'Sesuaikan cetakan struk kasir dan tiket dapur. Pasang logo toko, nama cabang, alamat, catatan footer, serta ukuran kertas 58mm atau 80mm.',
    points: [
      'Logo hitam-putih otomatis disesuaikan untuk hasil print kontras tinggi',
      'Pesan terima kasih & promo akun Instagram di bagian bawah struk',
      'Printer thermal ESC/POS: Bluetooth di Android (lewat RawBT) atau USB di laptop',
      'Cetak tiket dapur otomatis begitu pesanan lunas',
    ],
  },
  {
    icon: Coins,
    badge: 'Pajak dan layanan',
    title: 'Pajak PB1 (10%) dan service charge',
    text: 'Hitung kewajiban pajak restoran dan biaya layanan tanpa hitung manual. Nilai pajak dan servis terpisah rapi di laporan bulanan.',
    points: [
      'Tarif PB1 dan service charge bisa diatur sesuai peraturan daerah',
      'Pilihan harga menu inklusif (sudah nett) atau ditambah di nota',
      'Pembulatan total akhir otomatis ke Rp100 atau Rp500 terdekat',
      'Rekap setoran pajak daerah siap unduh per bulan',
    ],
  },
  {
    icon: QrCode,
    badge: 'Meja dan QR',
    title: 'Atur meja dan cetak QR meja',
    text: 'Bagi area tempat duduk (indoor, outdoor, lantai 2) dan cetak kode QR meja sekali klik tanpa repot buat manual.',
    points: [
      'Bebas atur nomor meja, kapasitas kursi, dan pembagian area ruangan',
      'Unduh lembar PDF kode QR tajam siap cetak untuk akrilik meja',
      'Tamu langsung diarahkan ke nomor meja tanpa risiko salah antar',
      'Fleksibel: tamu bisa bayar langsung atau bayar di kasir setelah makan',
    ],
  },
  {
    icon: UserCog,
    badge: 'Keamanan kas',
    title: 'Hak akses staf dan kunci PIN',
    text: 'Batasi wewenang antara Owner, Kasir, dan Koki dapur agar uang kasir aman dan terhindar dari manipulasi nota.',
    points: [
      'Login kilat tiap kru cukup menggunakan PIN 4 digit',
      'Batalkan nota (void), refund, dan edit pesanan butuh PIN supervisor',
      'Staf kasir tidak bisa mengintip laba bersih atau HPP bahan rahasia',
      'Setiap pembukaan laci kas dan pembatalan transaksi tercatat di log',
    ],
  },
  {
    icon: Gift,
    badge: 'Diskon dan promo',
    title: 'Voucher, diskon persen, dan bundling',
    text: 'Bikin promo untuk jam-jam sepi: potongan nominal, diskon persentase, paket bundling hemat, atau kupon voucher belanja.',
    points: [
      'Atur masa berlaku promo dengan tanggal mulai dan selesai otomatis',
      'Atur syarat minimal belanja atau khusus kategori menu tertentu',
      'Kupon voucher dengan batas maksimal jumlah penukaran',
      'Promo langsung terpotong otomatis di kasir dan menu QR meja',
    ],
  },
  {
    icon: Users,
    badge: 'Member toko',
    title: 'Program member dan poin belanja',
    text: 'Bangun pelanggan tetap toko Anda. Simpan nomor WhatsApp pelanggan dan berikan poin setiap kali mereka jajan.',
    points: [
      'Daftar member dalam 5 detik hanya dengan nomor HP pembeli',
      'Tentukan nilai poin (misal tiap belanja Rp10.000 dapat 1 poin Rp100)',
      'Poin bisa langsung dipotongkan untuk belanja berikutnya',
      'Pantau riwayat pelanggan yang paling sering datang ke outlet',
    ],
  },
  {
    icon: ChefHat,
    badge: 'Alur dapur',
    title: 'Pesanan langsung ke layar dapur',
    text: 'Pesanan yang sudah lunas langsung tampil di layar dapur, berurutan sesuai jam masuk, lengkap dengan nomor meja.',
    points: [
      'Daftar masak gabungan: berapa porsi tiap menu yang harus dibuat',
      'Bunyi notifikasi saat ada pesanan baru masuk',
      'Tiket bisa dicetak otomatis atau dicetak ulang',
      'Koki menandai siap, status ikut berubah di antrean dan HP pembeli',
    ],
  },
  {
    icon: Globe,
    badge: 'Pilihan bahasa',
    title: 'Bahasa Indonesia, Jaksel, dan English',
    text: 'Sesuaikan bahasa kasir dan menu tamu dengan konsep resto Anda: kafe santai kekinian, warkop akrab, atau resto turis.',
    points: [
      'Tersedia 3 bahasa: Indonesia baku, santai (Jaksel), dan English',
      'Kalimat sapaan kasir dan nota mengikuti gaya bahasa yang dipilih',
      'Tiap staf bisa memilih bahasa sendiri di layar perangkat masing-masing',
      'Tampilan ramah wisatawan asing tanpa perlu terjemahan manual',
    ],
  },
]

const FEATURES = [
  { icon: Receipt, title: 'Kasir cepat dan praktis', text: 'Makan di tempat atau bungkus, bayar belakangan, pisah tagihan (split bill), dan gabung meja dalam hitungan detik.' },
  { icon: ChefHat, title: 'Layar dapur (KDS)', text: 'Pesanan lunas seketika tampil di monitor dapur koki dengan hitungan waktu masak dan opsi cetak tiket.' },
  { icon: Wallet, title: 'Hitung laci kasir anti-tekor', text: 'Serah terima shift tercatat. Modal awal laci terpisah dari omzet, selisih uang langsung ketahuan.' },
  { icon: Gift, title: 'Member, poin, dan promo', text: 'Kumpulkan nomor WhatsApp pembeli untuk program poin loyalitas dan berikan diskon otomatis.' },
  { icon: QrCode, title: 'Semua metode pembayaran', text: 'Mendukung tunai uang pas/pecahan cepat, QRIS dinamis, kartu debit/kredit, dan transfer bank.' },
  { icon: ClipboardList, title: 'Pajak PB1 dan service charge', text: 'Hitungan pajak resto 10% dan servis otomatis tercatat di struk dan rekap bulanan.' },
  { icon: UserCog, title: 'Kunci akses PIN karyawan', text: 'Owner, Kasir, dan Koki memiliki wewenang berbeda. Hapus item nota terkunci PIN supervisor.' },
  { icon: Boxes, title: 'Stock opname per rak', text: 'Ratusan bahan dikelompokkan per lokasi. Hitung lewat HP, atau cetak lembar hitung lalu unggah hasilnya.' },
  { icon: MessagesSquare, title: 'Tanya data lewat chat AI', text: 'Tanyakan omzet hari ini, menu paling laku, atau stok bahan yang menipis langsung lewat chat.' },
]

const COMPARISON = [
  {
    feature: 'Biaya awal',
    legacy: 'Beli lisensi putus jutaan rupiah + sewa server sendiri',
    pos: 'Sewa bulanan terjangkau, tanpa modal beli lisensi jutaan',
  },
  {
    feature: 'Potongan komisi',
    legacy: 'Dipotong 1–2,5% dari total omzet transaksi Anda',
    pos: '0% komisi, seluruh uang penjualan masuk ke rekening Anda',
  },
  {
    feature: 'Perangkat keras',
    legacy: 'Wajib beli mesin kasir proprietary khusus mereka',
    pos: 'Bebas pakai HP Android, iPhone, iPad, atau laptop Anda',
  },
  {
    feature: 'Printer thermal dan laci',
    legacy: 'Wajib beli printer khusus dengan konektor spesifik',
    pos: 'Cocok untuk semua printer Bluetooth thermal 58mm & 80mm',
  },
  {
    feature: 'Pembaruan fitur',
    legacy: 'Bayar biaya upgrade mahal atau panggil teknisi ke toko',
    pos: 'Update cloud otomatis gratis selama masa sewa aktif',
  },
  {
    feature: 'Kontrak',
    legacy: 'Terkunci kontrak tahunan dan denda berhenti',
    pos: 'Bisa berhenti sewa kapan saja tanpa biaya penalti',
  },
]

const RENTAL_STEPS = [
  { step: '01', title: 'Daftar akun dan toko', text: 'Isi nama toko dan nomor WhatsApp Anda dalam 1 menit. Langsung aktif dengan masa uji coba gratis 14 hari penuh.' },
  { step: '02', title: 'Atur menu dan cetak QR meja', text: 'Masukkan menu, harga, dan resep bahan baku. Cetak kode QR meja untuk diletakkan di meja makan tamu.' },
  { step: '03', title: 'Buka shift dan mulai jualan', text: 'Buka aplikasi kasir di tablet atau HP, terima pembayaran tunai/QRIS, dan pantau pesanan terkirim ke dapur.' },
]

const RENTAL_FAQ = [
  {
    q: 'Bagaimana skema sewa sistem POS ini?',
    a: 'Sistem POS disewakan dengan biaya langganan flat per bulan atau per tahun tanpa ikatan kontrak jangka panjang. Anda mendapatkan akses penuh ke software kasir, pemesanan QR meja, layar dapur (KDS), dashboard manajemen stok, server cloud berkecepatan tinggi, dan pembaruan fitur gratis berkala.',
  },
  {
    q: 'Apakah saya harus membeli perangkat kasir khusus dari Anda?',
    a: 'Tidak sama sekali. Sistem kami berbasis web modern (PWA) yang fleksibel. Anda dapat menggunakan perangkat yang sudah Anda miliki: HP Android, iPhone, iPad, tablet, laptop, atau komputer kasir Windows. Anda bebas berhemat modal hingga belasan juta rupiah.',
  },
  {
    q: 'Apakah benar omzet saya 0% komisi tanpa potongan?',
    a: 'Benar 100%. Kami tidak memotong 1 rupiah pun dari nilai transaksi Anda. Seluruh hasil penjualan tunai, QRIS, maupun kartu EDC masuk utuh ke rekening bank restoran Anda. Anda hanya membayar biaya sewa software flat bulanan sesuai paket yang dipilih.',
  },
  {
    q: 'Printer apa saja yang didukung untuk mencetak struk?',
    a: 'Sistem mendukung semua printer thermal standar yang beredar di pasaran, ukuran 58mm maupun 80mm yang kompatibel ESC/POS. Di HP/tablet Android lewat Bluetooth dengan aplikasi gratis RawBT, dan di laptop lewat USB memakai Chrome atau Edge.',
  },
  {
    q: 'Bisakah saya mencoba dulu sebelum membayar biaya sewa?',
    a: 'Bisa. Kami memberikan masa uji coba gratis selama 14 hari dengan akses fitur lengkap. Tanpa perlu kartu kredit dan tanpa komitmen. Anda bisa mencoba langsung di outlet Anda untuk merasakan kemudahannya.',
  },
  {
    q: 'Bagaimana jika saya ingin membuka cabang restoran baru?',
    a: 'Setiap cabang didaftarkan sebagai toko tersendiri dengan biaya outlet tambahan, memakai server yang sama. Menu dan bahan bisa dipindahkan lewat file Excel (unduh template lalu impor). Laporan gabungan beberapa cabang dalam satu layar belum tersedia.',
  },
  {
    q: 'Seberapa aman data resep rahasia dan laporan omzet toko saya?',
    a: 'Data Anda dijamin aman dengan isolasi multi-tenant di database Supabase enterprise. Akses API MCP juga dilindungi token keamanan terenkripsi dan role-based access control, sehingga staf kasir tidak bisa mengintip data laba bersih atau HPP resep rahasia toko.',
  },
  {
    q: 'Apa itu fitur tanya data lewat AI pada paket sewa?',
    a: 'Fitur ini memungkinkan owner menanyakan pertanyaan analitik seputar toko langsung lewat chat AI (seperti: "Berapa omzet dan menu terlaris minggu ini?", "Bahan baku apa yang menipis?", "Apakah ada kasir yang shift-nya tekor?"). AI akan menarik data valid dan menyajikan analisis instan dalam hitungan detik.',
  },
  {
    q: 'Bagaimana jika saya atau kasir saya butuh bantuan saat operasional toko?',
    a: 'Kami menyediakan dokumentasi panduan video interaktif per peran (kasir, dapur, owner) serta layanan bantuan teknis via WhatsApp yang siap mendampingi tim toko Anda.',
  },
  {
    q: 'Apakah saya bisa mengatur sendiri format struk, logo, dan tarif pajak restoran saya?',
    a: 'Bisa dan sangat mudah. Melalui menu Pengaturan Toko, Anda dapat mengunggah logo monokrom untuk struk kasir, memasukkan alamat dan kontak outlet, mengatur persentase pajak PB1 (10%) atau service charge (inklusif/eksklusif), serta memilih ukuran kertas printer 58mm atau 80mm tanpa perlu bantuan teknisi.',
  },
  {
    q: 'Bagaimana cara mengatur hak akses staf agar kasir tidak sembarangan void atau beri diskon?',
    a: 'Sistem dilengkapi Role-Based Access Control (Owner, Manager, Kasir, Dapur, Waiter) dan proteksi PIN supervisor. Tindakan sensitif seperti void pesanan, refund, ubah harga, buka laci kas tunai manual, atau diskon manual terkunci dan wajib memasukkan PIN otorisasi manajer/owner.',
  },
]

type StoreLink = { slug: string; name: string }

function BrowserFrame({ children }: { children: ReactNode }) {
  return (
    <div className="w-full overflow-hidden rounded-xl border bg-card shadow-[0_8px_24px_rgba(28,26,23,0.08)]">
      <div className="flex items-center gap-2 border-b bg-muted px-3 py-2">
        <span className="flex gap-1.5" aria-hidden>
          <span className="size-2.5 rounded-full bg-foreground/15" />
          <span className="size-2.5 rounded-full bg-foreground/15" />
          <span className="size-2.5 rounded-full bg-foreground/15" />
        </span>
        <span className="truncate font-mono text-xs text-muted-foreground">pos.restonusantara.app</span>
      </div>
      {children}
    </div>
  )
}

function PhoneFrame({ children }: { children: ReactNode }) {
  return (
    <div className="relative mx-auto w-[260px] max-w-full overflow-hidden rounded-[2.25rem] border-8 border-neutral-900 bg-neutral-900 shadow-[0_8px_24px_rgba(28,26,23,0.12)] sm:w-[300px]">
      <div className="flex h-6 w-full items-center justify-center bg-neutral-900">
        <span className="h-3 w-16 rounded-full bg-neutral-800" />
      </div>
      <div className="relative w-full overflow-hidden bg-background">{children}</div>
      <div className="flex h-4 w-full items-center justify-center bg-neutral-900">
        <span className="h-1 w-20 rounded-full bg-neutral-700" />
      </div>
    </div>
  )
}

/** Media Viewer: Berpindah mulus antara Video Demo Aktual & Tangkapan Layar HD */
function ShowcaseMedia({
  videoSrc,
  imgSrc,
  alt,
  phone = false,
  mode = 'video',
}: {
  videoSrc: string
  imgSrc: string
  alt: string
  phone?: boolean
  mode: 'video' | 'image'
}) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const [isPlaying, setIsPlaying] = useState(false)
  const [isMuted, setIsMuted] = useState(false)
  const [ready, setReady] = useState(false)
  const [ended, setEnded] = useState(false)
  // Suara menyala sebagai bawaan. Browser menolak video bersuara sebelum pengunjung menyentuh halaman:
  // saat itu video tetap diputar tanpa suara, lalu suara menyala pada sentuhan/ketukan pertama.
  const userMuted = useRef(false)
  const unmuteArmed = useRef<(() => void) | null>(null)
  useEffect(() => () => unmuteArmed.current?.(), [])

  const start = (v: HTMLVideoElement) => {
    v.muted = userMuted.current
    v.play().catch((err: DOMException) => {
      if (err.name !== 'NotAllowedError' || v.muted) return
      v.muted = true
      v.play().catch(() => {})
      if (unmuteArmed.current) return
      const onFirstTouch = (e: Event) => {
        // ketukan pada tombol suara sudah diurus tombol itu sendiri
        if ((e.target as Element | null)?.closest?.('[data-sound-toggle]')) return
        off()
        if (!userMuted.current && videoRef.current) videoRef.current.muted = false
      }
      const off = () => {
        for (const t of ['pointerdown', 'keydown'] as const) window.removeEventListener(t, onFirstTouch, true)
        unmuteArmed.current = null
      }
      for (const t of ['pointerdown', 'keydown'] as const) window.addEventListener(t, onFirstTouch, true)
      unmuteArmed.current = off
    })
  }
  // Video hanya berputar saat terlihat di layar (≥ separuh). Jeda dari pengunjung dihormati sampai ia menekan Putar lagi.
  const visible = useRef(false)
  const userPaused = useRef(false)

  useEffect(() => {
    setReady(false)
    setEnded(false)
    userPaused.current = false // tab baru: mulai otomatis lagi
  }, [videoSrc])

  useEffect(() => {
    const v = videoRef.current
    if (!v) return
    if (mode !== 'video') {
      v.pause()
      return
    }
    v.currentTime = 0
    if (visible.current && !userPaused.current) start(v)
  }, [mode, videoSrc])

  useEffect(() => {
    const v = videoRef.current
    if (!v || mode !== 'video' || typeof IntersectionObserver === 'undefined') return
    const io = new IntersectionObserver(
      ([e]) => {
        visible.current = e.isIntersecting && e.intersectionRatio >= 0.5
        if (visible.current && !userPaused.current) start(v)
        else if (!visible.current) v.pause()
      },
      { threshold: [0, 0.5] },
    )
    io.observe(v)
    return () => io.disconnect()
    // elemen video berganti saat pindah antara bingkai HP dan browser, dan sumbernya berganti tiap fitur
  }, [mode, videoSrc, phone])

  const togglePlay = () => {
    const v = videoRef.current
    if (!v) return
    if (v.paused) {
      if (v.ended) v.currentTime = 0
      setEnded(false)
      userPaused.current = false
      start(v)
    } else {
      userPaused.current = true
      v.pause()
    }
  }

  const toggleMute = () => {
    const v = videoRef.current
    if (!v) return
    userMuted.current = !v.muted
    v.muted = userMuted.current
    unmuteArmed.current?.()
  }

  const controls = (
    <>
      <button
        type="button"
        data-sound-toggle
        onClick={toggleMute}
        aria-label={isMuted ? 'Bunyikan audio narasi' : 'Bisukan suara'}
        className="flex h-8 items-center gap-1.5 rounded-md border bg-background/95 px-3 text-xs font-medium text-foreground shadow-sm transition-[background-color,transform] active:scale-[0.97] hover:bg-muted"
      >
        {isMuted ? (
          <>
            <VolumeX className="size-3.5 text-muted-foreground" />
            <span>Suara mati</span>
          </>
        ) : (
          <>
            <Volume2 className="size-3.5" />
            <span>Bersuara</span>
          </>
        )}
      </button>
      <button
        type="button"
        onClick={togglePlay}
        aria-label={isPlaying ? 'Jeda video' : ended ? 'Putar ulang video' : 'Putar video'}
        className="flex h-8 items-center gap-1.5 rounded-md border bg-background/95 px-3 text-xs font-medium text-foreground shadow-sm transition-[background-color,transform] active:scale-[0.97] hover:bg-muted"
      >
        {isPlaying ? (
          <>
            <Pause className="size-3.5 fill-current" /> Jeda
          </>
        ) : (
          <>
            <Play className="size-3.5 fill-current" /> {ended ? 'Putar ulang' : 'Putar'}
          </>
        )}
      </button>
    </>
  )

  const content = (
    <div className="relative bg-muted">
      {mode === 'video' ? (
        <div className="relative">
          <video
            ref={videoRef}
            src={videoSrc}
            poster={imgSrc}
            preload="metadata"
            onCanPlay={() => setReady(true)}
            onWaiting={() => setReady(false)}
            onPlaying={() => setReady(true)}
            onPlay={() => setIsPlaying(true)}
            onPause={() => setIsPlaying(false)}
            onEnded={() => {
              userPaused.current = true // selesai: tidak diputar otomatis lagi saat digulir
              setEnded(true)
            }}
            onVolumeChange={(e) => setIsMuted(e.currentTarget.muted)}
            playsInline
            className={`block w-full ${
              phone
                ? 'aspect-[390/844] object-contain bg-background'
                : 'aspect-[16/10] object-cover object-top bg-background'
            }`}
          />
          {ended && (
            <button type="button" onClick={togglePlay} className="absolute inset-0 z-10 grid place-items-center bg-background/40 transition-colors hover:bg-background/30">
              <span className="flex h-11 items-center gap-2 rounded-lg border bg-background px-4 text-sm font-medium shadow-sm">
                <RotateCcw className="size-4" aria-hidden /> Putar ulang
              </span>
            </button>
          )}
          {isPlaying && !ready && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-background/30">
              <span className="flex items-center gap-2 rounded-md bg-background/95 px-3 py-1.5 text-xs text-muted-foreground shadow-sm">
                <span className="size-3.5 animate-spin rounded-full border-2 border-foreground/15 border-t-foreground/60" /> Memuat video…
              </span>
            </div>
          )}
          {!phone && (
            <div className="absolute bottom-3 right-3 z-10 flex items-center gap-2">
              {controls}
            </div>
          )}
        </div>
      ) : (
        <img
          src={imgSrc}
          alt={alt}
          width={phone ? 390 : 1280}
          height={phone ? 844 : 800}
          loading="lazy"
          className={`block w-full ${
            phone
              ? 'aspect-[390/844] object-contain bg-background'
              : 'aspect-[16/10] object-cover object-top bg-background'
          }`}
        />
      )}
    </div>
  )

  if (phone) {
    return (
      <div className="flex flex-col items-center">
        <PhoneFrame>{content}</PhoneFrame>
        {mode === 'video' && (
          <div className="mt-3 flex items-center justify-center gap-2">
            {controls}
          </div>
        )}
      </div>
    )
  }

  return <BrowserFrame>{content}</BrowserFrame>
}

/** Judul bagian: rata kiri di HP, ringkas, tanpa label pil di atasnya. */
function SectionHead({ title, text, center = false }: { title: string; text?: string; center?: boolean }) {
  return (
    <div className={`max-w-2xl ${center ? 'sm:mx-auto sm:text-center' : ''}`}>
      <h2 className="text-[1.625rem] font-medium leading-tight tracking-[-0.01em] sm:text-4xl">{title}</h2>
      {text && <p className="mt-3 text-base leading-relaxed text-muted-foreground">{text}</p>}
    </div>
  )
}

/** Pilihan video atau foto untuk pratinjau layar. */
function MediaToggle({ value, onChange }: { value: 'video' | 'image'; onChange: (v: 'video' | 'image') => void }) {
  const opt = (v: 'video' | 'image', Icon: typeof Video, label: string) => (
    <button
      type="button"
      aria-pressed={value === v}
      onClick={() => onChange(v)}
      className={`flex h-8 items-center gap-1.5 rounded-md px-3 text-xs transition-colors ${
        value === v ? 'bg-card font-medium text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'
      }`}
    >
      <Icon className="size-3.5" aria-hidden /> {label}
    </button>
  )
  return (
    <div className="flex rounded-lg bg-muted p-0.5">
      {opt('video', Video, 'Video')}
      {opt('image', ImageIcon, 'Foto')}
    </div>
  )
}

const WA_BUTTON = buttonVariants({ variant: 'outline', size: 'lg', className: 'h-12 w-full px-6 text-base sm:w-auto' })
const MAIN_BUTTON = buttonVariants({ size: 'lg', className: 'h-12 w-full px-6 text-base sm:w-auto' })

export function LandingPage() {
  useLandingTheme()
  const [activeTab, setActiveTab] = useState('kasir')
  const [mediaMode, setMediaMode] = useState<'video' | 'image'>('video')
  const [settingsMediaMode, setSettingsMediaMode] = useState<'video' | 'image'>('video')
  const [demoStores, setDemoStores] = useState<StoreLink[]>([])
  // Tombol daftar yang menempel di bawah layar HP, muncul setelah tombol hero lewat dari layar
  const heroCta = useRef<HTMLDivElement>(null)
  const [showBar, setShowBar] = useState(false)

  useEffect(() => {
    fetchStores()
      .then((stores) => {
        if (Array.isArray(stores) && stores.length > 0) {
          setDemoStores(stores)
        }
      })
      .catch(() => {})
  }, [])

  useEffect(() => {
    const el = heroCta.current
    if (!el || typeof IntersectionObserver === 'undefined') return
    const io = new IntersectionObserver(([e]) => setShowBar(!e.isIntersecting && e.boundingClientRect.top < 0))
    io.observe(el)
    return () => io.disconnect()
  }, [])

  const currentShowcase = SHOWCASE_TABS.find((t) => t.id === activeTab) || SHOWCASE_TABS[0]
  const group = SHOWCASE_GROUPS.find((g) => g.items.includes(currentShowcase.id)) ?? SHOWCASE_GROUPS[0]

  return (
    <div className="min-h-screen overflow-x-clip bg-background font-sans text-foreground selection:bg-primary/20">
      <header className="sticky top-0 z-40 border-b bg-background/95">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 px-4 sm:h-16">
          <Link to="/" className="flex items-center" aria-label={`${APP_NAME}, beranda`}>
            <PosLogo size="sm" />
          </Link>

          <nav className="hidden items-center gap-7 text-sm text-muted-foreground md:flex" aria-label="Menu navigasi">
            <a href="#fitur" className="transition-colors hover:text-foreground">Fitur</a>
            <a href="#pengaturan" className="transition-colors hover:text-foreground">Pengaturan toko</a>
            <a href="#komparasi" className="transition-colors hover:text-foreground">Sewa vs beli</a>
            <a href="#faq" className="transition-colors hover:text-foreground">Tanya jawab</a>
          </nav>

          <div className="flex items-center gap-1 sm:gap-2">
            <Link to="/login" className="inline-flex h-9 items-center rounded-md px-3 text-sm text-muted-foreground transition-colors hover:text-foreground">
              Masuk
            </Link>
            <Link to="/register" className={buttonVariants({ size: 'sm', className: 'h-9 px-3 text-sm' })}>
              Coba gratis
            </Link>
          </div>
        </div>
      </header>

      <main>
        {/* Hero */}
        <section className="px-4 pt-10 pb-12 sm:pt-20 sm:pb-20">
          <div className="mx-auto grid max-w-6xl items-center gap-12 lg:grid-cols-[minmax(0,1fr)_320px]">
            <div>
            <Reveal delay={0.05}>
              <h1 className="text-[2.25rem] font-medium leading-[1.08] tracking-[-0.02em] sm:text-6xl sm:tracking-[-0.03em] lg:text-[64px]">
                Kasir cepat, dapur rapi, laporan jelas.{' '}
                <span className="text-muted-foreground">Tanpa modal mesin kasir jutaan.</span>
              </h1>
            </Reveal>

            <Reveal delay={0.1}>
              <p className="mt-5 max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
                Satu sistem untuk kasir, pesan mandiri lewat QR meja, layar dapur, dan resep bahan baku. Sewa bulanan, pakai HP atau tablet yang sudah ada, tanpa ikatan kontrak.
              </p>
            </Reveal>

            <Reveal delay={0.15}>
              <div ref={heroCta} className="mt-8 flex flex-col gap-3 sm:flex-row">
                <Link to="/register" className={MAIN_BUTTON}>
                  Coba gratis 14 hari
                  <ArrowRight className="size-4" aria-hidden />
                </Link>
                <a href={WA_SALES_LINK} target="_blank" rel="noreferrer" className={WA_BUTTON}>
                  <MessageSquare className="size-4 text-muted-foreground" aria-hidden />
                  Konsultasi lewat WhatsApp
                </a>
              </div>
              <p className="mt-4 text-sm text-muted-foreground">
                <span className="whitespace-nowrap">Pakai perangkat sendiri</span> <span aria-hidden>·</span>{' '}
                <span className="whitespace-nowrap">Tanpa denda berhenti</span> <span aria-hidden>·</span>{' '}
                <span className="whitespace-nowrap">Siap dalam 5 menit</span>
              </p>
              <a href={APK_URL} className="mt-3 inline-flex h-10 items-center gap-2 text-sm font-medium text-foreground underline-offset-4 hover:underline">
                <Smartphone className="size-4 text-muted-foreground" aria-hidden />
                Unduh aplikasi Android (APK)
              </a>
            </Reveal>
            </div>
            {/* Desktop: menu QR yang dilihat pelanggan di HP-nya. Di HP, pratinjau produk langsung di bawah hero. */}
            <Reveal delay={0.2} className="hidden lg:block">
              <PhoneFrame>
                <img src="/landing/pelanggan.webp" alt="Menu QR meja yang dibuka pelanggan di HP" width={390} height={844} className="block aspect-[390/844] w-full bg-background object-contain" />
              </PhoneFrame>
            </Reveal>
          </div>
        </section>

        {/* Pratinjau produk per layar */}
        <section id="fitur" className="scroll-mt-16 px-4 pb-16 sm:pb-24">
          <Reveal delay={0.2} className="mx-auto max-w-6xl">
            <SectionHead
              title={`${SHOWCASE_TABS.length} fitur, satu aplikasi`}
              text="Pilih bagian usaha yang ingin dilihat. Setiap fitur punya video singkat dari aplikasi aslinya."
            />
            {/* Baris 1: kelompok fitur */}
            <div className="-mx-4 mt-6 overflow-x-auto px-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              <div role="tablist" aria-label="Kelompok fitur" className="flex w-max gap-1 border-b">
                {SHOWCASE_GROUPS.map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    role="tab"
                    aria-selected={group.id === g.id}
                    onClick={() => setActiveTab(g.items[0])}
                    className={`-mb-px h-11 shrink-0 border-b-2 px-3 text-sm transition-colors ${
                      group.id === g.id ? 'border-primary font-medium text-foreground' : 'border-transparent text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    {g.label}
                  </button>
                ))}
              </div>
            </div>
            {/* Baris 2: fitur di dalam kelompok */}
            {group.items.length > 1 && (
              <div className="-mx-4 mt-3 overflow-x-auto px-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                <div aria-label="Fitur" className="flex w-max gap-2">
                  {group.items.map((id) => {
                    const t = SHOWCASE_TABS.find((x) => x.id === id)!
                    return (
                      <button
                        key={id}
                        type="button"
                        aria-pressed={activeTab === id}
                        onClick={() => setActiveTab(id)}
                        className={`h-9 shrink-0 rounded-lg border px-3 text-sm transition-colors ${
                          activeTab === id ? 'border-foreground bg-foreground text-background' : 'bg-card text-muted-foreground hover:text-foreground'
                        }`}
                      >
                        {t.label}
                      </button>
                    )
                  })}
                </div>
              </div>
            )}

            <div className="mt-6 grid items-center gap-8 lg:grid-cols-12 lg:gap-12">
              <div className="lg:order-2 lg:col-span-7">
                <div className="mb-3 flex items-center justify-between gap-3">
                  <span className="text-sm text-muted-foreground">Pratinjau layar</span>
                  <MediaToggle value={mediaMode} onChange={setMediaMode} />
                </div>
                <ShowcaseMedia
                  videoSrc={currentShowcase.video}
                  imgSrc={currentShowcase.img}
                  alt={currentShowcase.alt}
                  phone={currentShowcase.phone}
                  mode={mediaMode}
                />
              </div>

              <div className="lg:order-1 lg:col-span-5">
                <p className="text-sm text-primary">{currentShowcase.tag}</p>
                <h2 className="mt-2 text-2xl font-medium leading-tight sm:text-3xl">{currentShowcase.title}</h2>
                <p className="mt-3 text-base leading-relaxed text-muted-foreground">{currentShowcase.text}</p>
                <ul className="mt-5 space-y-3">
                  {currentShowcase.points.map((pt) => (
                    <li key={pt} className="flex items-start gap-3 text-sm leading-relaxed">
                      <Check className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
                      <span>{pt}</span>
                    </li>
                  ))}
                </ul>
                <a href={WA_SALES_LINK} target="_blank" rel="noreferrer" className="mt-6 inline-flex h-10 items-center gap-1 text-sm font-medium text-primary hover:underline">
                  Tanyakan fitur ini untuk usaha Anda
                  <ChevronRight className="size-4" aria-hidden />
                </a>
              </div>
            </div>
          </Reveal>
        </section>

        {/* Ringkasan singkat */}
        <section className="border-y bg-card px-4 py-6">
          <ul className="mx-auto grid max-w-6xl gap-x-8 gap-y-4 sm:grid-cols-2 lg:grid-cols-4">
            {QUICK.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-center gap-3 text-sm">
                <Icon className="size-[18px] shrink-0 text-muted-foreground" strokeWidth={1.5} aria-hidden />
                <span>{text}</span>
              </li>
            ))}
          </ul>
        </section>

        {/* Sewa vs beli */}
        <section id="komparasi" className="mx-auto max-w-6xl scroll-mt-16 px-4 py-16 sm:py-24">
          <SectionHead
            title="Kenapa sewa lebih untung dibanding beli mesin kasir"
            text="Bandingkan modal awal, potongan komisi transaksi, dan kebebasan memakai perangkat yang sudah Anda miliki."
          />

          {/* HP: satu daftar ringkas */}
          <ul className="mt-8 divide-y rounded-xl border bg-card sm:hidden">
            {COMPARISON.map(({ feature, legacy, pos }) => (
              <li key={feature} className="p-4">
                <p className="text-xs text-muted-foreground">{feature}</p>
                <p className="mt-1 flex items-start gap-2 text-sm font-medium">
                  <Check className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
                  <span>{pos}</span>
                </p>
                <p className="mt-1 pl-6 text-sm text-muted-foreground">Biasanya: {legacy.charAt(0).toLowerCase() + legacy.slice(1)}</p>
              </li>
            ))}
          </ul>

          {/* Tablet & desktop: tabel */}
          <div className="mt-10 hidden overflow-hidden rounded-xl border bg-card sm:block">
            <table className="w-full text-left text-sm">
              <thead className="border-b bg-muted text-muted-foreground">
                <tr>
                  <th scope="col" className="px-5 py-3 font-normal">Perbandingan</th>
                  <th scope="col" className="px-5 py-3 font-normal">Kasir konvensional / beli putus</th>
                  <th scope="col" className="px-5 py-3 font-medium text-foreground">Sewa {APP_NAME}</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {COMPARISON.map(({ feature, legacy, pos }) => (
                  <tr key={feature}>
                    <td className="px-5 py-4 text-muted-foreground">{feature}</td>
                    <td className="px-5 py-4 text-muted-foreground">{legacy}</td>
                    <td className="px-5 py-4">
                      <span className="flex items-start gap-2">
                        <Check className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
                        {pos}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Pengaturan toko */}
        <section id="pengaturan" className="scroll-mt-16 border-t bg-card py-16 sm:py-24">
          <div className="mx-auto max-w-6xl px-4">
            <SectionHead
              title="Semua pengaturan outlet bisa Anda atur sendiri"
              text="Format struk thermal, pajak PB1, meja dan QR, tugas kasir dan koki, sampai poin member, langsung dari dashboard tanpa panggil teknisi."
            />

            <div className="mt-8 max-w-4xl">
              <div className="mb-3 flex items-center justify-between gap-3">
                <span className="text-sm text-muted-foreground">Layar pengaturan</span>
                <MediaToggle value={settingsMediaMode} onChange={setSettingsMediaMode} />
              </div>
              <ShowcaseMedia
                videoSrc={landingMedia('/landing/video-pengaturan.webm')}
                imgSrc="/landing/pengaturan.webp"
                alt="Layar pengaturan toko: struk thermal, pajak PB1, dan meja"
                mode={settingsMediaMode}
              />
            </div>
          </div>

          {/* HP: geser ke samping. Tablet & desktop: grid */}
          <div className="mx-auto mt-10 max-w-6xl">
            <p className="mb-3 px-4 text-sm text-muted-foreground sm:hidden">Geser untuk melihat {SETTINGS_FEATURES.length} pengaturan</p>
            <ul className="flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-px-4 px-4 pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:grid sm:snap-none sm:grid-cols-2 sm:gap-4 sm:overflow-visible lg:grid-cols-4">
              {SETTINGS_FEATURES.map(({ icon: Icon, badge, title, text, points }) => (
                <li key={title} className="flex w-[84%] shrink-0 snap-start flex-col rounded-xl border bg-background p-5 sm:w-auto">
                  <p className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Icon className="size-4" strokeWidth={1.5} aria-hidden /> {badge}
                  </p>
                  <h3 className="mt-3 text-base font-medium">{title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{text}</p>
                  <ul className="mt-4 space-y-2 border-t pt-4">
                    {points.map((pt) => (
                      <li key={pt} className="flex items-start gap-2 text-sm leading-snug">
                        <Check className="mt-0.5 size-3.5 shrink-0 text-primary" aria-hidden />
                        <span>{pt}</span>
                      </li>
                    ))}
                  </ul>
                </li>
              ))}
            </ul>
          </div>

          <div className="mx-auto mt-8 max-w-6xl px-4">
            <div className="flex flex-col gap-4 rounded-xl border bg-background p-5 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h3 className="text-base font-medium">Butuh bantuan menyiapkan toko?</h3>
                <p className="mt-1 text-sm text-muted-foreground">Kami bantu siapkan menu, logo struk, dan denah meja saat awal pemakaian.</p>
              </div>
              <a href={WA_SALES_LINK} target="_blank" rel="noreferrer" className={buttonVariants({ variant: 'outline', className: 'h-11 w-full shrink-0 sm:w-auto' })}>
                <MessageSquare className="size-4 text-muted-foreground" aria-hidden />
                Tanya lewat WhatsApp
              </a>
            </div>
          </div>
        </section>

        {/* Fitur operasional */}
        <section className="border-t px-4 py-16 sm:py-24">
          <div className="mx-auto max-w-6xl">
            <SectionHead
              title="Dibuat untuk kafe dan rumah makan"
              text="Kebutuhan harian yang nyata: laci kasir anti-tekor, tiket dapur otomatis, resep bahan baku, dan laporan laba bersih."
            />
            <ul className="mt-8 grid divide-y rounded-xl border bg-card sm:grid-cols-2 sm:divide-y-0 sm:gap-px sm:overflow-hidden sm:bg-border lg:grid-cols-3">
              {FEATURES.map(({ icon: Icon, title, text }) => (
                <li key={title} className="flex gap-4 p-4 sm:bg-card sm:p-6">
                  <Icon className="mt-0.5 size-5 shrink-0 text-muted-foreground" strokeWidth={1.5} aria-hidden />
                  <div>
                    <h3 className="text-base font-medium">{title}</h3>
                    <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{text}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Cara mulai */}
        <section className="border-t bg-card px-4 py-16 sm:py-24">
          <div className="mx-auto max-w-6xl">
            <SectionHead title="Mulai dalam 3 langkah" text="Tanpa instalasi rumit atau teknisi datang. Semua berjalan di browser perangkat Anda." />
            <ol className="mt-8 grid gap-6 md:grid-cols-3 md:gap-8">
              {RENTAL_STEPS.map(({ step, title, text }) => (
                <li key={step} className="flex gap-4 md:block">
                  <span className="font-mono text-sm text-primary tabular-nums">{step}</span>
                  <div className="md:mt-3 md:border-t md:pt-4">
                    <h3 className="text-base font-medium">{title}</h3>
                    <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{text}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* Keamanan data */}
        <section id="keamanan" className="border-t px-4 py-16 sm:py-24">
          <div className="mx-auto max-w-6xl">
            <SectionHead
              title="Resep dan laporan keuangan Anda aman"
              text="Data transaksi dan stok terpisah per toko. Kasir tidak bisa melihat laba bersih atau HPP resep Anda."
            />
            <ul className="mt-8 grid gap-6 sm:grid-cols-3">
              {[
                { icon: Lock, title: 'Data terpisah per outlet', text: 'Dengan Supabase Row-Level Security, staf atau toko lain tidak bisa membuka resep atau laba toko Anda.' },
                { icon: ShieldCheck, title: 'PIN supervisor', text: 'Hapus item (void) dan diskon manual terkunci PIN supervisor untuk mencegah kecurangan kasir.' },
                { icon: Headphones, title: 'Jejak shift kasir', text: 'Setiap buka laci, serah terima uang, dan selisih kas tercatat permanen di log audit toko.' },
              ].map(({ icon: Icon, title, text }) => (
                <li key={title} className="flex gap-4 sm:block">
                  <Icon className="mt-0.5 size-5 shrink-0 text-muted-foreground" strokeWidth={1.5} aria-hidden />
                  <div className="sm:mt-3">
                    <h3 className="text-base font-medium">{title}</h3>
                    <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{text}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Toko contoh */}
        {demoStores.length > 0 && (
          <section className="border-t bg-card px-4 py-12 sm:py-16">
            <div className="mx-auto max-w-6xl">
              <h2 className="text-xl font-medium">Coba pesan di toko contoh</h2>
              <p className="mt-1 text-sm text-muted-foreground">Rasakan cara pelanggan memesan lewat QR meja, tanpa daftar.</p>
              <ul className="mt-5 grid gap-2 sm:flex sm:flex-wrap">
                {demoStores.map((st) => (
                  <li key={st.slug}>
                    <Link
                      to={`/s/${st.slug}`}
                      className="flex h-12 items-center gap-3 rounded-lg border bg-background px-4 text-sm transition-colors hover:bg-muted"
                    >
                      <Store className="size-4 text-muted-foreground" strokeWidth={1.5} aria-hidden />
                      <span className="flex-1">{st.name}</span>
                      <ArrowRight className="size-4 text-muted-foreground" aria-hidden />
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </section>
        )}

        {/* Tanya jawab */}
        <section id="faq" className="scroll-mt-16 border-t px-4 py-16 sm:py-24">
          <div className="mx-auto max-w-3xl">
            <SectionHead title={`Tanya jawab sewa ${APP_NAME}`} text="Biaya sewa, perangkat, keamanan data, dan bantuan teknis." />
            <div className="mt-8 divide-y rounded-xl border bg-card">
              {RENTAL_FAQ.map(({ q, a }, i) => (
                <details key={i} className="group px-4 sm:px-5">
                  <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 py-3 text-base font-medium [&::-webkit-details-marker]:hidden">
                    <span>{q}</span>
                    <ChevronDown className="size-4 shrink-0 text-muted-foreground transition-transform duration-200 group-open:rotate-180" aria-hidden />
                  </summary>
                  <p className="pb-4 text-sm leading-relaxed text-muted-foreground">{a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* Ajakan akhir */}
        <section className="border-t bg-card px-4 py-16 sm:py-24">
          <div className="mx-auto max-w-6xl">
            <h2 className="max-w-2xl text-[1.75rem] font-medium leading-tight tracking-[-0.01em] sm:text-5xl">Rapikan kasir dan dapur Anda mulai hari ini</h2>
            <p className="mt-4 max-w-xl text-base leading-relaxed text-muted-foreground">
              Coba gratis 14 hari langsung di outlet Anda. Tanpa kartu kredit, tanpa kontrak mengikat, berhenti kapan saja.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link to="/register" className={MAIN_BUTTON}>
                Coba gratis 14 hari
                <ArrowRight className="size-4" aria-hidden />
              </Link>
              <a href={WA_SALES_LINK} target="_blank" rel="noreferrer" className={WA_BUTTON}>
                <MessageSquare className="size-4 text-muted-foreground" aria-hidden />
                Tanya lewat WhatsApp
              </a>
            </div>
            {/* Aplikasi Android untuk tablet/HP kasir */}
            <div className="mt-10 flex flex-col gap-4 rounded-xl border bg-background p-5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-3">
                <Smartphone className="mt-0.5 size-5 shrink-0 text-muted-foreground" strokeWidth={1.5} aria-hidden />
                <div>
                  <h3 className="text-base font-medium">Aplikasi Android untuk HP dan tablet kasir</h3>
                  <p className="mt-1 text-sm text-muted-foreground">Gratis, ±6 MB, untuk Android 5.1 ke atas. Bisa juga dipakai langsung dari browser tanpa instal.</p>
                </div>
              </div>
              <a href={APK_URL} className={buttonVariants({ variant: 'outline', className: 'h-11 w-full shrink-0 sm:w-auto' })}>
                <Download className="size-4" aria-hidden />
                Unduh APK
              </a>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t px-4 pt-8 pb-28 text-sm text-muted-foreground sm:pb-10">
        <div className="mx-auto flex max-w-6xl flex-col gap-6 md:flex-row md:items-center md:justify-between">
          <div>
            <PosLogo size="sm" />
            <p className="mt-2 text-sm">Sewa kasir dan layar dapur untuk kafe dan resto, tanpa komisi</p>
            <a href={WA_SALES_LINK} target="_blank" rel="noreferrer" className="mt-3 inline-flex h-10 items-center gap-2 text-sm text-foreground hover:underline">
              <MessageSquare className="size-4 text-muted-foreground" aria-hidden />
              WhatsApp <span className="font-mono tabular-nums">{WA_DISPLAY}</span>
            </a>
          </div>
          <nav aria-label="Tautan bawah" className="grid grid-cols-2 gap-x-6 gap-y-1 sm:flex sm:flex-wrap">
            <a href="#fitur" className="py-2 hover:text-foreground">Fitur</a>
            <a href="#pengaturan" className="py-2 hover:text-foreground">Pengaturan</a>
            <a href="#komparasi" className="py-2 hover:text-foreground">Sewa vs beli</a>
            <a href="#faq" className="py-2 hover:text-foreground">Tanya jawab</a>
            <Link to="/privasi" className="py-2 hover:text-foreground">Kebijakan privasi</Link>
            <Link to="/syarat" className="py-2 hover:text-foreground">Ketentuan layanan</Link>
            <a href={APK_URL} className="py-2 hover:text-foreground">Aplikasi Android</a>
          </nav>
          <p className="text-xs">© {new Date().getFullYear()} {APP_NAME}</p>
        </div>
      </footer>

      {/* HP: tombol daftar menempel di bawah setelah hero lewat */}
      <div
        aria-hidden={!showBar}
        className={`fixed inset-x-0 bottom-0 z-40 border-t bg-background/95 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] transition-[transform,opacity] duration-300 sm:hidden ${
          showBar ? 'translate-y-0 opacity-100' : 'pointer-events-none translate-y-full opacity-0'
        }`}
      >
        <div className="flex gap-2">
          <Link to="/register" tabIndex={showBar ? 0 : -1} className={buttonVariants({ className: 'h-12 flex-1 text-base' })}>
            Coba gratis 14 hari
          </Link>
          <a
            href={WA_SALES_LINK}
            target="_blank"
            rel="noreferrer"
            tabIndex={showBar ? 0 : -1}
            aria-label="Konsultasi lewat WhatsApp"
            className={buttonVariants({ variant: 'outline', className: 'size-12 px-0' })}
          >
            <MessageSquare className="size-5 text-muted-foreground" aria-hidden />
          </a>
        </div>
      </div>
    </div>
  )
}
