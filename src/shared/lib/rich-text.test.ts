// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { isHtml, normalizeRich, plainToHtml, richToPlain, sanitizeRich } from './rich-text'

describe('rich-text', () => {
  it('teks lama tetap tampil sebagai paragraf', () => {
    expect(isHtml('Nasi goreng enak')).toBe(false)
    expect(plainToHtml('Baris satu\nbaris dua\n\nParagraf dua')).toBe('<p>Baris satu<br>baris dua</p><p>Paragraf dua</p>')
  })
  it('skrip dan atribut berbahaya dibuang', () => {
    const out = sanitizeRich('<p onclick="x()">Hai<script>alert(1)</script> <a href="javascript:alert(1)">klik</a> <img src=x onerror=alert(1)></p>')
    expect(out).not.toMatch(/script|onclick|onerror|javascript:|<img/i)
    expect(out).toContain('Hai')
  })
  it('tanpa DOM yang didukung, HTML tidak pernah lolos mentah', async () => {
    const DOMPurify = (await import('dompurify')).default
    const orig = DOMPurify.isSupported
    Object.defineProperty(DOMPurify, 'isSupported', { value: false, configurable: true })
    const out = sanitizeRich('<p>Hai<script>alert(1)</script></p>')
    Object.defineProperty(DOMPurify, 'isSupported', { value: orig, configurable: true })
    expect(out).not.toContain('<script>')
  })
  it('format yang diizinkan tetap ada, tautan dibuka di tab baru', () => {
    const out = sanitizeRich('<p><strong>Pedas</strong> <a href="https://contoh.id">info</a></p><ul><li>Telur</li></ul>')
    expect(out).toContain('<strong>Pedas</strong>')
    expect(out).toContain('<ul><li>Telur</li></ul>')
    expect(out).toContain('target="_blank"')
  })
  it('teks polos untuk kartu, pencarian dan hitungan huruf', () => {
    expect(richToPlain('<p><strong>Nasi</strong> &amp; telur</p><ul><li>Pedas</li></ul>')).toBe('Nasi & telur\nPedas')
    expect(normalizeRich('<p></p>')).toBe('')
  })
})
