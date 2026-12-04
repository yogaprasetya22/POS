import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  clearAssetMemoryCacheForTest,
  collectCatalogAssetUrls,
  syncStoreAssetsAsync,
} from './asset-cache'

describe('asset-cache (async offline asset downloader)', () => {
  beforeEach(() => {
    clearAssetMemoryCacheForTest()
  })

  it('collects deduplicated store logos, product images, and gallery images', () => {
    const urls = collectCatalogAssetUrls({
      store: { logo_url: 'https://cdn.example.com/logo.png' },
      config: { logo_url: 'https://cdn.example.com/logo.png' },
      products: [
        {
          image_url: 'https://images.unsplash.com/photo-1',
          images: ['https://images.unsplash.com/photo-1', 'https://cdn.example.com/extra.jpg', 'data:image/png;base64,abc'],
        },
        {
          image_url: null,
          images: [],
        },
      ],
    })

    expect(urls).toEqual([
      'https://cdn.example.com/logo.png',
      'https://images.unsplash.com/photo-1',
      'https://cdn.example.com/extra.jpg',
    ])
  })

  it('downloads missing assets concurrently and skips already-cached URLs on subsequent syncs', async () => {
    const blob = new Blob(['img-bytes'], { type: 'image/webp' })
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      blob: async () => blob,
    })
    global.fetch = fetchMock

    const urls = [
      'https://cdn.example.com/a.webp',
      'https://cdn.example.com/b.webp',
      'https://images.unsplash.com/photo-2',
    ]

    const first = await syncStoreAssetsAsync(urls)
    expect(first).toEqual({ total: 3, cached: 3, downloading: false })
    expect(fetchMock).toHaveBeenCalledTimes(3)
    // Unsplash URL diunduh dengan ukuran optimal 400px
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining('w=400'),
      expect.objectContaining({ referrerPolicy: 'no-referrer' }),
    )

    // Panggilan kedua: semua sudah ada di cache lokal -> 0 network request!
    fetchMock.mockClear()
    const second = await syncStoreAssetsAsync(urls)
    expect(second).toEqual({ total: 3, cached: 3, downloading: false })
    expect(fetchMock).toHaveBeenCalledTimes(0)
  })
})
