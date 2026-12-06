/*
 * Logo struk. Saat diunggah, gambar diperkecil dan diubah jadi hitam-putih (printer thermal hanya bisa hitam),
 * lalu disimpan sebagai PNG kecil. Saat mencetak, pikselnya dibaca dari cache supaya pencetakan tetap sinkron.
 */

const MAX_W = 256 // titik; muat di kertas 58 mm (384 titik) dan 80 mm
const MAX_H = 128

export type LogoPixels = { width: number; height: number; data: Uint8ClampedArray }

const round8 = (n: number) => Math.max(8, Math.round(n / 8) * 8)

/** File gambar → data URL PNG hitam-putih siap cetak. */
export async function prepareLogo(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) throw new Error('Pilih file gambar (PNG atau JPG).')
  const bmp = await createImageBitmap(file)
  const scale = Math.min(MAX_W / bmp.width, MAX_H / bmp.height, 1)
  const w = round8(bmp.width * scale)
  const h = round8(bmp.height * scale)
  const cv = document.createElement('canvas')
  cv.width = w
  cv.height = h
  const ctx = cv.getContext('2d')!
  ctx.fillStyle = '#fff' // latar transparan jadi putih, bukan hitam
  ctx.fillRect(0, 0, w, h)
  ctx.drawImage(bmp, 0, 0, w, h)
  const img = ctx.getImageData(0, 0, w, h)
  // Floyd–Steinberg: gradasi tetap terlihat sebagai titik-titik
  const g = new Float32Array(w * h)
  for (let i = 0; i < w * h; i++) g[i] = 0.299 * img.data[i * 4] + 0.587 * img.data[i * 4 + 1] + 0.114 * img.data[i * 4 + 2]
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x
      const v = g[i] < 128 ? 0 : 255
      const err = g[i] - v
      g[i] = v
      if (x + 1 < w) g[i + 1] += (err * 7) / 16
      if (y + 1 < h) {
        if (x > 0) g[i + w - 1] += (err * 3) / 16
        g[i + w] += (err * 5) / 16
        if (x + 1 < w) g[i + w + 1] += err / 16
      }
    }
  }
  for (let i = 0; i < w * h; i++) {
    img.data.fill(g[i], i * 4, i * 4 + 3)
    img.data[i * 4 + 3] = 255
  }
  ctx.putImageData(img, 0, 0)
  return cv.toDataURL('image/png')
}

const cache = new Map<string, LogoPixels>()
const pending = new Map<string, Promise<LogoPixels | null>>()

/** Muat piksel logo ke cache (panggil saat pengaturan toko dibaca). */
export function loadLogo(src: string | null | undefined): Promise<LogoPixels | null> {
  if (!src) return Promise.resolve(null)
  const hit = cache.get(src)
  if (hit) return Promise.resolve(hit)
  if (!pending.has(src)) {
    pending.set(
      src,
      new Promise((resolve) => {
        const im = new Image()
        im.onload = () => {
          const cv = document.createElement('canvas')
          cv.width = im.width
          cv.height = im.height
          const ctx = cv.getContext('2d')!
          ctx.drawImage(im, 0, 0)
          const d = ctx.getImageData(0, 0, im.width, im.height)
          const px = { width: d.width, height: d.height, data: d.data }
          cache.set(src, px)
          resolve(px)
        }
        im.onerror = () => resolve(null)
        im.src = src
      }),
    )
  }
  return pending.get(src)!
}

/** Piksel logo bila sudah dimuat; null bila belum (struk dicetak tanpa logo). */
export const logoPixels = (src: string | null | undefined) => (src ? (cache.get(src) ?? null) : null)

/** Titik printer per baris: 58 mm = 384, 80 mm = 576. */
export const paperDots = (chars: number) => (chars >= 48 ? 576 : 384)

const scaled = new Map<string, LogoPixels>()
/**
 * Logo dengan ukuran sesuai pilihan (persen dari ukuran unggahan). Diperbesar/kecil per titik (nearest neighbor)
 * supaya pola titik hitam-putih tetap tajam; lebar dibulatkan ke kelipatan 8 dan tidak melebihi kertas.
 */
/**
 * Cara cetak logo (per perangkat). Printer thermal "melebarkan" titik hitam karena panas, sehingga detail putih kecil
 * di area hitam (titik, garis tipis) tertutup. "detail": tipiskan hitam 1 titik di tepi putih; "invert": balik warna.
 */
export const LOGO_MODES = [
  { id: 'asli', label: 'Asli' },
  { id: 'detail', label: 'Perjelas detail' },
  { id: 'invert', label: 'Balik warna' },
] as const
export type LogoMode = (typeof LOGO_MODES)[number]['id']
export const getLogoMode = (): LogoMode => {
  try {
    const v = localStorage.getItem('pos_logo_mode')
    return LOGO_MODES.some((m) => m.id === v) ? (v as LogoMode) : 'asli'
  } catch {
    return 'asli'
  }
}
export const setLogoMode = (m: LogoMode) => {
  try { localStorage.setItem('pos_logo_mode', m) } catch { /* penyimpanan tidak tersedia */ }
}

function applyMode(px: LogoPixels, mode: LogoMode): LogoPixels {
  if (mode === 'asli') return px
  const { width: w, height: h } = px
  const dark = (d: Uint8ClampedArray, x: number, y: number) => d[(y * w + x) * 4] < 128
  const out = new Uint8ClampedArray(px.data)
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4
      let black = dark(px.data, x, y)
      if (mode === 'invert') black = !black
      else if (black) {
        // titik hitam yang bersebelahan dengan putih dijadikan putih → lubang putih kecil membesar & tetap terlihat
        const nearWhite = (x > 0 && !dark(px.data, x - 1, y)) || (x + 1 < w && !dark(px.data, x + 1, y)) || (y > 0 && !dark(px.data, x, y - 1)) || (y + 1 < h && !dark(px.data, x, y + 1))
        if (nearWhite) black = false
      }
      const v = black ? 0 : 255
      out[i] = out[i + 1] = out[i + 2] = v
      out[i + 3] = 255
    }
  }
  return { width: w, height: h, data: out }
}

export function logoAt(src: string | null | undefined, pct: number, chars: number, mode: LogoMode = getLogoMode()): LogoPixels | null {
  const key0 = `${mode}|${pct}|${chars}|${src}`
  const done = moded.get(key0)
  if (done) return done
  const raw = scaledLogo(src, pct, chars)
  if (!raw) return null
  const px = applyMode(raw, mode)
  moded.set(key0, px)
  return px
}
const moded = new Map<string, LogoPixels>()

/** Data URL dari logo yang benar-benar dicetak (untuk pratinjau). */
const urls = new Map<LogoPixels, string>()
export function logoUrlAt(src: string | null | undefined, pct: number, chars: number): string | null {
  const px = logoAt(src, pct, chars)
  if (!px || typeof document === 'undefined') return null
  const hit = urls.get(px)
  if (hit) return hit
  const cv = document.createElement('canvas')
  cv.width = px.width
  cv.height = px.height
  cv.getContext('2d')!.putImageData(new ImageData(new Uint8ClampedArray(px.data), px.width, px.height), 0, 0)
  const url = cv.toDataURL('image/png')
  urls.set(px, url)
  return url
}

function scaledLogo(src: string | null | undefined, pct: number, chars: number): LogoPixels | null {
  const base = logoPixels(src)
  if (!base || !src) return null
  const w = Math.min(paperDots(chars), round8(base.width * (pct / 100)))
  const h = Math.max(8, Math.round((base.height * w) / base.width))
  if (w === base.width && h === base.height) return base
  const key = `${w}x${h}|${src}`
  const hit = scaled.get(key)
  if (hit) return hit
  const data = new Uint8ClampedArray(w * h * 4)
  for (let y = 0; y < h; y++) {
    const sy = Math.min(base.height - 1, Math.floor((y * base.height) / h))
    for (let x = 0; x < w; x++) {
      const sx = Math.min(base.width - 1, Math.floor((x * base.width) / w))
      const si = (sy * base.width + sx) * 4
      const di = (y * w + x) * 4
      data[di] = base.data[si]; data[di + 1] = base.data[si + 1]; data[di + 2] = base.data[si + 2]; data[di + 3] = 255
    }
  }
  const px = { width: w, height: h, data }
  scaled.set(key, px)
  return px
}
