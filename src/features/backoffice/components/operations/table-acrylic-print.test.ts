import { describe, expect, it } from 'vitest'
import { buildAcrylicSheetHtml } from './table-acrylic-print'

describe('buildAcrylicSheetHtml', () => {
  const sample = [
    { label: 'T1', qrSvg: '<svg><rect/></svg>' },
    { label: 'T2', qrSvg: '<svg><rect/></svg>' },
    { label: 'T3', qrSvg: '<svg><rect/></svg>' },
    { label: 'T4', qrSvg: '<svg><rect/></svg>' },
    { label: 'T5', qrSvg: '<svg><rect/></svg>' },
    { label: 'T6', qrSvg: '<svg><rect/></svg>' },
    { label: 'VIP1', qrSvg: '<svg><rect/></svg>' },
  ]

  it('default memakai ukuran 10x5 cm (6 kartu per lembar A4 landscape) dengan tema dan NFC', () => {
    const html = buildAcrylicSheetHtml(sample, {
      storeName: 'Warkop & Kopi <Asli>',
      storeSlug: 'warkop-asli',
      theme: 'cream',
      showNfc: true,
      appName: 'Rasco',
    })
    expect(html).toContain('@page { size: A4 landscape; margin: 0; }')
    expect(html).toContain('width: 100mm;')
    expect(html).toContain('height: 50mm;')
    expect(html).toContain('class="theme-cream"')
    expect(html).toContain('Lembar 1/2')
    expect(html).toContain('Lembar 2/2')
    expect(html).toContain('MEJA T1')
    expect(html).toContain('MEJA VIP1')
    expect(html).toContain('Tap NFC')
    expect(html).toContain('Warkop &amp; Kopi &lt;Asli&gt;')
    expect(html).toContain('/s/warkop-asli?meja=VIP1')
  })

  it('mendukung ukuran A6 (4 kartu per lembar A4 portrait) dan menonaktifkan badge NFC', () => {
    const html = buildAcrylicSheetHtml(sample, {
      storeName: 'Kafe Malam',
      storeSlug: 'kafe-malam',
      theme: 'dark',
      size: 'a6',
      showNfc: false,
    })
    expect(html).toContain('@page { size: A4 portrait; margin: 0; }')
    expect(html).toContain('class="theme-dark"')
    expect(html).not.toContain('Tap NFC')
    expect(html).toContain('Scan QR pakai kamera HP')
  })
})
