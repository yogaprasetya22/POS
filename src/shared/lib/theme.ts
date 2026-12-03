/** Warna utama aplikasi per toko. Hanya pilihan siap pakai, supaya teks tetap terbaca di atas warna. */
export const THEMES = {
  terakota: { label: 'Terakota', h: 40, c: 0.14, l: 0.55 },
  biru: { label: 'Biru', h: 264, c: 0.19 },
  tosca: { label: 'Tosca', h: 195, c: 0.12 },
  hijau: { label: 'Hijau', h: 150, c: 0.15 },
  oranye: { label: 'Oranye', h: 45, c: 0.17 },
  merah: { label: 'Merah', h: 25, c: 0.2 },
  pink: { label: 'Pink', h: 355, c: 0.19 },
  ungu: { label: 'Ungu', h: 300, c: 0.18 },
  coklat: { label: 'Coklat', h: 55, c: 0.09 },
} as const
export type ThemeKey = keyof typeof THEMES
export const THEME_KEYS = Object.keys(THEMES) as ThemeKey[]

/** Warna tombol utama (dipakai juga untuk contoh di pemilih warna). */
export const DEFAULT_THEME: ThemeKey = 'terakota'
export const swatch = (k: ThemeKey) => {
  const t: { h: number; c: number; l?: number } = THEMES[k]
  return `oklch(${t.l ?? 0.58} ${t.c} ${t.h})`
}

const KEY = 'pos_theme'

/**
 * Pasang warna ke variabel CSS; disimpan di browser supaya halaman berikutnya langsung berwarna benar.
 * `persist: false` untuk halaman publik (landing/masuk) agar warna toko tersimpan tidak tertimpa.
 */
export function applyTheme(k: string | null | undefined, opts: { persist?: boolean } = {}) {
  const key = (k && k in THEMES ? k : DEFAULT_THEME) as ThemeKey
  const s = document.documentElement.style
  const main = swatch(key)
  // Warna toko hanya jadi aksen (tombol utama, pilihan, fokus). Permukaan & teks tetap netral dari index.css.
  for (const v of ['--primary', '--ring', '--sidebar-primary', '--sidebar-ring', '--chart-1']) s.setProperty(v, main)
  for (const v of ['--secondary', '--accent', '--sidebar-accent', '--secondary-foreground', '--accent-foreground', '--sidebar-accent-foreground']) s.removeProperty(v)
  if (opts.persist === false) return
  try {
    localStorage.setItem(KEY, key)
  } catch {
    /* penyimpanan tidak tersedia */
  }
}

/** Dipanggil sekali saat aplikasi dibuka. */
export function applySavedTheme() {
  try {
    const k = localStorage.getItem(KEY)
    if (k) applyTheme(k)
  } catch {
    /* abaikan */
  }
}
