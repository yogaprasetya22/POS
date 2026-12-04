# Panduan Build Aplikasi Android (Rasco POS)

Project ini sudah terintegrasi dengan **Capacitor Android** (`android/`) dan **Offline-First Sync**.

## 1. Terapkan Migrasi Database (Sekali Saja)
Sebelum memakai fitur sync transaksi offline di production/staging:
```bash
make migrate
```
Pastikan migrasi `20261204000044_offline_sync.sql` sudah berstatus applied.

## 2. Konfigurasi URL Backend untuk APK
Aplikasi Android berjalan dari origin lokal (`https://localhost`), jadi semua panggilan `/api/*` perlu diarahkan ke URL deployment server (mis. Vercel).

Tambahkan di `.env` atau saat menjalankan build:
```bash
VITE_API_BASE_URL=https://domain-pos-anda.vercel.app bun run cap:sync
```

## 3. Build File `.apk`
Ada 3 cara:
1. **Via Android Studio (Lokal):**
   ```bash
   bun run cap:open
   ```
   Lalu pilih **Build → Build Bundle(s) / APK(s) → Build APK(s)**.
2. **Via CLI (jika Android SDK terpasang):**
   ```bash
   cd android && ./gradlew assembleDebug
   ```
   Output APK ada di `android/app/build/outputs/apk/debug/app-debug.apk`.
3. **Via GitHub Actions (Otomatis di Cloud):**
   Workflow `.github/workflows/android-apk.yml` bisa dijalankan manual lewat tab **Actions → Build Android APK → Run workflow** untuk mengunduh artifact `.apk`.

## 4. Printer Thermal di Android
* Aplikasi mengirim perintah ESC/POS ke **RawBT** (`rawbt:base64,...`).
* Pasang aplikasi **RawBT Print Service** di HP/tablet Android dan pasangkan printer Bluetooth/USB di dalam RawBT sebelum mencetak dari kasir.
