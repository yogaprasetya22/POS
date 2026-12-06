# Audit kemudahan pakai Rasco dari sudut pandang manajer kafe/warkop

Tanggal uji: 5 Desember 2026
Diuji di: HP (lebar 390px) dan tablet kasir (1024×768), akun owner toko contoh *Warung Kopi Nusantara*
Cakupan: kasir, laci & shift, menu, promo, member, stok, resep, hitung stok (SO), pembelian, keuangan, laporan, antrean, dapur, pengaturan toko, karyawan, halaman pembeli, landing page

> Catatan uji: formulir hanya dibuka dan dicoba sampai pratinjau, tidak ada yang disimpan. Tidak ada error di halaman selama uji.
> Belum bisa diuji: printer asli + RawBT, QRIS production, banyak perangkat bersamaan, APK di HP sungguhan.

---

## Ringkasan

Fiturnya sudah lengkap untuk kafe kecil sampai menengah, dan alur pembeli lewat QR meja sudah mulus dari pesan sampai dapur. Yang perlu dikerjakan:

1. Beberapa celah di operasional nyata: bahan stok tidak bisa dihapus/diarsipkan, hitungan SO hilang kalau halaman ter-refresh, meja terkunci untuk pembeli kedua, penarikan dana tanpa transfer sungguhan.
2. Ekspor laporan berupa CSV dengan pemisah koma, yang di Excel berbahasa Indonesia kemungkinan terbuka menumpuk dalam satu kolom. Banyak halaman belum bisa diekspor sama sekali.
3. Stock opname belum mendukung cara manual (cetak lembar hitung → hitung di kertas → input).
4. Beberapa klaim di landing page belum ada di aplikasi.
5. Beberapa tampilan masih membingungkan orang awam.

---

## 🔴 Prioritas 1: perlu segera

| # | Temuan | Dampak | Usulan |
|---|---|---|---|
| 1 | **Bahan stok tidak bisa dihapus atau diarsipkan.** Kolom `is_active` ada di database, tapi tidak ada tombolnya. | Bahan salah ketik atau tidak dipakai lagi menumpuk di Stok, Hitung stok, dan Nilai stok. | Tombol **Arsipkan bahan** di form Ubah (bukan hapus permanen, karena riwayat dan resep lama memakainya). Peringatan bila masih dipakai resep ("dipakai di 3 menu"). Filter **Arsip** untuk memulihkan. |
| 2 | **Hitungan SO hilang kalau halaman ter-refresh** (diuji di HP dan tablet). | SO 30–100 bahan bisa makan 30–60 menit. HP terkunci, aplikasi pindah, atau sinyal putus = mengulang dari awal. | Simpan draf hitungan otomatis di perangkat (per toko), tampilkan "Lanjutkan hitungan tadi (12 bahan)". |
| 3 | **Ekspor CSV memakai koma.** Excel dengan pengaturan Indonesia memakai titik koma, jadi isinya kemungkinan menumpuk di satu kolom. | Owner/akuntan tidak bisa langsung pakai file laporan. | Ganti ke **Excel asli (.xlsx)** memakai `exceljs` yang sudah terpasang: angka sebagai angka, format Rupiah, kolom selebar isinya, header tebal, beberapa sheet. |
| 4 | **Meja dikunci 5 menit saat ada pesanan belum dibayar** (*"Meja ini sedang menunggu pembayaran"*). | Teman satu meja yang mau pesan dan bayar sendiri-sendiri tertolak. Sangat umum di warkop. | Kunci per HP pembeli, atau izinkan beberapa pesanan per meja dengan nama berbeda. |
| 5 | **Penarikan dana langsung "selesai" tanpa transfer sungguhan.** | Catatan aplikasi bisa beda dengan uang sebenarnya. | Status **Menunggu → Sudah ditransfer** yang dikonfirmasi admin, sampai Midtrans Iris aktif. |
| 6 | **Klaim landing page yang belum ada:** pisah tiket minuman ke bar dan makanan ke dapur, printer LAN/Ethernet, laci kas terbuka otomatis, banyak outlet dalam satu akun, tanya data lewat chat AI di dalam aplikasi. | Pembeli kecewa; Midtrans juga meninjau isi website. | Rapikan klaimnya dulu, lalu jadwalkan pembuatannya. |
| 7 | **Shift lupa ditutup berhari-hari** (saat uji: lewat 27 jam 52 menit). | Laporan laci per hari tercampur, selisih susah dilacak. | Tutup otomatis dengan status "perlu dicek", atau pengingat WhatsApp ke owner. |

---

## 📋 Stock opname (SO): HP dan tablet

### Yang sudah bagus
- **Hitung buta**: angka stok catatan baru muncul di pratinjau, jadi penghitung tidak terpengaruh. Ini praktik SO yang benar.
- **Pratinjau hasil** sebelum disimpan: selisih per bahan dalam satuan dan Rupiah, plus total selisih.
- Bahan yang dikosongkan tidak diubah, jadi SO bisa per rak.
- Keyboard angka muncul otomatis (`inputmode=decimal`), dan ada scan barcode (scanner atau kamera).
- Di tablet tampil 2 kolom dan nyaman. Di HP 1 kolom dan bisa dipakai.

### Yang kurang
| # | Temuan | Usulan |
|---|---|---|
| SO-1 | Hitungan hilang saat refresh (lihat Prioritas 1 #2). | Draf otomatis. |
| SO-2 | **Belum ada lembar hitung untuk dicetak.** Banyak warkop masih SO di kertas sambil keliling rak, terutama kalau yang menghitung bukan pemegang HP. | Tombol **Cetak lembar hitung** (A4/PDF): nama bahan, satuan, kolom kosong "jumlah di rak", kolom paraf, tanggal, nama penghitung. Opsional "tampilkan stok catatan" untuk SO terbuka. Urut sesuai lokasi/rak. |
| SO-3 | **Belum bisa input hasil hitungan kertas sekaligus.** Mengetik satu per satu di HP lama untuk 50+ bahan. | **Unduh lembar hitung (.xlsx)** → diisi di Excel/kertas → **Unggah hasil hitung**, lalu masuk pratinjau yang sama (selisih + Rupiah) sebelum disimpan. Beda dengan Import bahan yang sekarang. |
| SO-4 | **Satuan hitung memakai satuan resep** (gram/ml). Contoh: Beras 21.000 gram. Orang di gudang menghitung karung, bukan gram. | Kolom hitung dua bagian: **kemasan + sisa**, misalnya "2 karung + 3.500 gram". Data `purchase_unit`/`purchase_factor` sudah ada. |
| SO-5 | **Tidak ada pengelompokan lokasi** (gudang, kulkas, bar, dapur). Daftar urut abjad saja. | Tambah field **Lokasi/rak** pada bahan, lalu SO dan lembar cetak dikelompokkan per lokasi. |
| SO-6 | **Hasil SO tidak bisa diekspor.** Riwayat hanya bisa dilihat di layar. | **Unduh hasil SO (.xlsx/PDF)**: tanggal, penghitung, bahan, catatan vs dihitung, selisih, nilai Rupiah, dan catatan. Untuk arsip dan tanda tangan owner. |
| SO-7 | Belum ada **SO sebagian per kategori/lokasi dengan status "sudah dihitung"** selama proses. | Penanda centang per bahan, dan progres "18 dari 33 bahan". |

---

## 📊 Laporan & ekspor Excel

### Ekspor yang ada sekarang
| Halaman | Ekspor | Format |
|---|---|---|
| Laporan → Ringkasan | ✅ Unduh ringkasan | CSV (pemisah koma) |
| Laporan → Transaksi | ✅ Unduh transaksi (maks. 5.000 baris) | CSV (pemisah koma) |
| Shift & laci | ✅ Unduh catatan shift | CSV (pemisah koma) |
| Stok bahan | ✅ Unduh template (data bahan + resep saat ini) | Excel .xlsx |

### Belum bisa diekspor
| Halaman | Kenapa dibutuhkan manajer |
|---|---|
| Laporan → **Untung per menu** | Menentukan harga dan menu yang dipertahankan. |
| **Riwayat stok** (masuk, terbuang, opname, terpakai) | Mencocokkan pemakaian bahan dan kebocoran. |
| **Hasil stock opname** | Arsip bulanan dan tanda tangan. |
| **Pembelian** (daftar belanja, utang pemasok, riwayat) | Rekap belanja dan pembayaran ke pemasok. |
| **Keuangan** (laba, potongan QRIS, riwayat penarikan) | Pembukuan dan rekonsiliasi rekening. |
| **Member** (nomor HP, poin, kunjungan) | Promo WhatsApp ke pelanggan setia. |
| **Rekap pajak PB1 bulanan** | Laporan pajak daerah (diklaim di landing page). |
| **Daftar menu & harga** | Cetak daftar harga, cek massal. |

### Usulan
1. **Satu tombol "Unduh Excel" di setiap halaman yang berisi tabel**, format **.xlsx** (bukan CSV): angka tetap angka, format Rupiah, judul toko dan periode di baris atas.
2. **Laporan bulanan dalam satu file Excel** dengan beberapa sheet: Ringkasan, Per hari, Transaksi, Per menu & untung, Per cara bayar, Per kasir, Pajak & service, Pengeluaran.
3. **Cetak / PDF** untuk laporan harian tutup toko (untuk ditandatangani dan ditempel).
4. Batas 5.000 transaksi: beri tahu jelas bila terpotong, atau pecah per bulan.
5. Nama "**Tanpa kasir**" di Per kasir membingungkan. Ganti jadi "**Pesanan QR (bayar online)**".

---

## 🟠 Prioritas 2: lebih mudah untuk orang awam

| # | Temuan | Usulan |
|---|---|---|
| 8 | **Rincian shift** terlalu teknis (istilah akuntansi, simbol + − =, email berulang). | Jawaban di atas ("Uang kurang Rp2.000"), hitungan bahasa sehari-hari, rincian dilipat. |
| 9 | Lencana **"+>999%"** di Hari Ini. | "19× kemarin", atau sembunyikan bila pembanding terlalu kecil. |
| 10 | Karyawan tanpa nama tampil sebagai **"Isi nama panggilan"** dengan gaya seperti nama asli. | Pakai email sebagai nama sementara + tanda "belum ada nama". Wajibkan nama saat menambah staf. |
| 11 | **Kasir di tablet hanya 2 kolom menu.** | 3–4 kolom di tablet, panel pesanan lebih ramping. |
| 12 | **Antrean punya 3 baris filter.** | Satu baris filter utama, sisanya di tombol "Saring". |
| 13 | Kartu angka di Laporan terpotong ("Rata-rata per…", "disko…"). | Label lebih pendek / boleh dua baris. |
| 14 | Tombol dapur **"Cetak otomatis mati"**: status atau tombol? | Sakelar berlabel "Cetak tiket otomatis". |
| 15 | Banner **"Mengunduh aset offline di latar belakang (0/1 gambar)…"** muncul di halaman admin HP. | Sembunyikan, atau tampilkan hanya bila gagal. |
| 16 | Nomor WhatsApp toko contoh masih `6281234567890`. | Ganti nomor asli (tampil ke pembeli). |
| 17 | Data contoh berisi nama pesanan "w", "aw", "yo". | Bersihkan sebelum demo atau video. |

---

## 🟡 Prioritas 3: fitur yang biasa dicari pemilik kafe/warkop

| Fitur | Alasan |
|---|---|
| **Bayar campuran** (sebagian tunai + sebagian QRIS) | Sering: saldo QRIS kurang, sisanya tunai. Sekarang belum bisa. |
| **Denah meja dengan status** (kosong / terisi / menunggu bayar) | Pelayan dan kasir langsung tahu meja yang belum bayar. |
| **Pesanan ojol** (GoFood, GrabFood, ShopeeFood) dengan harga sendiri | Pendapatan ojol dipisah karena ada komisi. |
| **Laporan harian otomatis ke WhatsApp owner** saat tutup toko | Omzet, selisih laci, stok menipis tanpa buka aplikasi. |
| **Daftar belanja otomatis dari stok menipis** | Tinggal satu tombol dari data yang sudah ada. |
| **Absensi karyawan** (masuk/pulang pakai PIN) | Banyak warkop menggaji harian. |
| **Cetak di iPhone/iPad** | Sekarang hanya Android (RawBT) atau Chrome di laptop. |
| Tip, reservasi meja | Opsional untuk kafe lebih besar. |

---

## ✅ Yang sudah bagus

- Alur pembeli QR meja → keranjang → QRIS → lunas → antrean → dapur: mulus, teruji end-to-end.
- Halaman pembeli berubah langsung saat menu diubah (±2,5 detik).
- Stok lengkap: barang masuk dengan barcode, bahan terbuang, hitung stok buta dengan pratinjau Rupiah, satuan beli (1 kg = 1.000 gram), resep per menu.
- Promo (beli X gratis Y, diskon %, potongan Rp) dan member dengan poin: formnya jelas.
- Refund pesanan lunas memakai PIN supervisor; hak akses per peran dijelaskan di halaman Karyawan.
- Keuangan memisahkan uang laci, saldo QRIS, dan potongan biaya Midtrans.
- Tampilan HP sudah ringkas (kasir pakai drawer pesanan, menu 3 kolom).

---

## Urutan pengerjaan yang disarankan

1. Arsip bahan stok (#1).
2. Draf otomatis SO (#2 / SO-1).
3. Ekspor Excel .xlsx untuk Laporan + Shift (#3), lalu tombol Unduh Excel di halaman lain.
4. Cetak lembar hitung + unggah hasil hitung SO (SO-2, SO-3).
5. Rapikan klaim landing page (#6).
6. Kunci meja per HP (#4).
7. Rincian shift & lencana persen (#8, #9).
8. Bayar campuran.

---

## Uji skala: ratusan sampai ribuan bahan baku

Diuji dengan **1.500 bahan tiruan** (disuntikkan ke halaman, tidak ditulis ke database) di HP dan tablet.

| | Sebelum | Sesudah |
|---|---|---|
| Bahan yang tampil | 1.000 (500 hilang diam-diam, batas 1.000 baris Supabase) | 1.500 (semua) |
| Halaman hitung stok di HP | 1.000 kolom, tinggi 63.830px | per lokasi, bertahap 40 bahan, tinggi 3.886px |
| Hitungan SO setelah refresh | hilang | tersimpan (draf otomatis) |
| Mengetik satu angka | 90–213 ms | ±30 ms |
| Memilih bahan di resep/barang masuk/pembelian | daftar dropdown ribuan baris | ketik untuk mencari |

---

## Status pengerjaan (5 Desember 2026)

### ✅ Selesai
| Temuan | Commit |
|---|---|
| #1 Arsip/pulihkan bahan (satu-satu & banyak sekaligus), peringatan bila masih dipakai resep | `6323590` |
| Bahan >1.000 hilang (dimuat per 1.000 baris) | `6323590` |
| Lokasi/rak bahan + saring per lokasi + pindah lokasi massal + kolom Lokasi di template impor | `6323590` |
| Urutkan stok (perhatian, nama, menipis, nilai), pilih banyak | `6323590` |
| Pemilih bahan dengan pencarian (resep, barang masuk, pembelian, barcode, riwayat) | `6323590` |
| #2 / SO-1 Draf SO otomatis | `6323590` |
| SO-2 Cetak lembar hitung (A4, per lokasi, kolom paraf) | `6323590` |
| SO-3 Unduh/unggah lembar hitung Excel → pratinjau selisih | `6323590` |
| SO-4 Input kemasan + sisa | `6323590` |
| SO-5 Pengelompokan lokasi; SO-6 Unduh hasil SO; SO-7 progres & "belum dihitung saja" | `6323590` |
| #3 Ekspor Excel .xlsx asli: laporan (6 sheet termasuk untung per menu), transaksi, shift, stok, riwayat stok, hasil SO, member, menu, pembelian | `6323590`, `ddf8aab` |
| "Tanpa kasir" → "Pesanan QR (bayar online)"; peringatan bila transaksi >5.000 terpotong | `6323590` |
| #4 Satu meja boleh banyak pesanan (nama berbeda) | `1567ab1` |
| #5 Penarikan dana: status Menunggu transfer → konfirmasi/tolak oleh super admin | `1567ab1` |
| #6 Klaim landing page disesuaikan dengan fitur yang ada | `ddf8aab` |
| #8 Rincian shift: jawaban di atas, bahasa sehari-hari, rincian dilipat | `ddf8aab` |
| #9 Lencana "19×" pengganti "+>999%" | `ddf8aab` |
| #10 Karyawan tanpa nama ditandai jelas | `ddf8aab` |
| #11 Kasir tablet lebih banyak kolom | `ddf8aab` |
| #12 Filter antrean dilipat ke tombol "Saring" | `ddf8aab` |
| #14 Sakelar "Cetak tiket otomatis" | `ddf8aab` |
| #15 Banner unduh aset offline disembunyikan | `ddf8aab` |
| #13 Label kartu Laporan: boleh 2 baris, label dipendekkan | (commit ini) |

### ⏳ Belum dikerjakan
| Temuan | Alasan |
|---|---|
| #7 Shift lupa ditutup berhari-hari (tutup otomatis / pengingat WA) | Menyentuh uang laci; perlu keputusan aturan (jam berapa, siapa yang dihitung) |

| #16–17 Nomor WA & data contoh toko demo | Data, bukan kode: ganti dari Pengaturan / bersihkan data demo |
| Bayar campuran (tunai + QRIS) | Perubahan besar di alur pembayaran & laporan |
| Prioritas 3 (denah meja, ojol, laporan WA harian, daftar belanja otomatis, absensi, cetak iPhone) | Fitur baru, perlu dirancang terpisah |
