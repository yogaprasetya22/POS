// Dibuat otomatis oleh scripts/landing-media-to-drive.js. Jangan diedit manual.
export const LANDING_MEDIA: Record<string, { id: string; url: string }> = {
  "/landing/video-stok.webm": {
    "id": "1VKgm6G4w3oQR0_rqVG7WnWjWbjOc2HM7",
    "url": "/api/media?id=1VKgm6G4w3oQR0_rqVG7WnWjWbjOc2HM7"
  },
  "/landing/video-dashboard.webm": {
    "id": "1wbw43HomcVi88rg3jFSsJG1edceOw0Hx",
    "url": "/api/media?id=1wbw43HomcVi88rg3jFSsJG1edceOw0Hx"
  },
  "/landing/video-dapur.webm": {
    "id": "1AKhwLhyqeGZxKVqFF5QNnXsxmM3_Z0qf",
    "url": "/api/media?id=1AKhwLhyqeGZxKVqFF5QNnXsxmM3_Z0qf"
  },
  "/landing/video-qr.webm": {
    "id": "1djflWXdCWbtYKqy5Q-TwBHrLjitBaIxL",
    "url": "/api/media?id=1djflWXdCWbtYKqy5Q-TwBHrLjitBaIxL"
  },
  "/landing/video-pengaturan.webm": {
    "id": "1o_zidMtKPIwlGoEoxmUTZ5eTVTpoMWqi",
    "url": "/api/media?id=1o_zidMtKPIwlGoEoxmUTZ5eTVTpoMWqi"
  },
  "/landing/video-kasir.webm": {
    "id": "1ZWGVTvl9ilTJzmnb4eVyVYdAMLudPQ6h",
    "url": "/api/media?id=1ZWGVTvl9ilTJzmnb4eVyVYdAMLudPQ6h"
  },
  "/landing/audio/stok.mp3": {
    "id": "1OQ0LyMlL5yTvHa9g4WqdGUzXZClKbWDa",
    "url": "/api/media?id=1OQ0LyMlL5yTvHa9g4WqdGUzXZClKbWDa"
  },
  "/landing/audio/qr.mp3": {
    "id": "1Pff8kqpFYy4KqcAu8t-dvnR3v2pFPJd3",
    "url": "/api/media?id=1Pff8kqpFYy4KqcAu8t-dvnR3v2pFPJd3"
  },
  "/landing/audio/dapur.mp3": {
    "id": "1KZ_7HuS0-l7sakh3_OhhZNHKF7JcjAMj",
    "url": "/api/media?id=1KZ_7HuS0-l7sakh3_OhhZNHKF7JcjAMj"
  },
  "/landing/audio/dashboard.mp3": {
    "id": "1g-0-XBPHpyZS1ldAoT4ZKkyMRTCgz_tH",
    "url": "/api/media?id=1g-0-XBPHpyZS1ldAoT4ZKkyMRTCgz_tH"
  },
  "/landing/audio/kasir.mp3": {
    "id": "1pfWSLRX47eCEUzDKeBgmnihNUcDnX8aQ",
    "url": "/api/media?id=1pfWSLRX47eCEUzDKeBgmnihNUcDnX8aQ"
  },
  "/landing/audio/pengaturan.mp3": {
    "id": "1aD950F3qDAELifAA2AAEVzrfrEpLVOoi",
    "url": "/api/media?id=1aD950F3qDAELifAA2AAEVzrfrEpLVOoi"
  }
} as const

/**
 * Video landing disajikan langsung dari CDN Vercel (public/landing), bukan lewat /api/media:
 * perantara Drive membuat tiap potongan video menunggu ±1,5–2 detik. Manifest Drive di atas hanya cadangan.
 */
export const landingMedia = (path: string) => path
