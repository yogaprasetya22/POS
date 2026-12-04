import DOMPurify from 'dompurify'
import { marked } from 'marked'

/** Format yang boleh dipakai di deskripsi menu. Selain ini dibuang sebelum ditampilkan (aman dari skrip titipan). */
const ALLOWED_TAGS = ['p', 'br', 'strong', 'b', 'em', 'i', 'u', 's', 'del', 'ul', 'ol', 'li', 'a']
const ALLOWED_ATTR = ['href', 'target', 'rel']

/** Deskripsi lama berupa teks biasa; yang baru berupa HTML dari editor. */
export const isHtml = (s: string) => /<\/?(p|br|strong|b|em|i|u|s|ul|ol|li|a)\b/i.test(s)

const escape = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

/** Teks biasa → HTML paragraf (baris baru tetap dipertahankan). */
export function plainToHtml(text: string) {
  if (!text.trim()) return ''
  return text
    .split(/\n{2,}/)
    .map((para) => `<p>${escape(para).replace(/\n/g, '<br>')}</p>`)
    .join('')
}

/** HTML aman untuk ditampilkan. Tautan selalu dibuka di tab baru tanpa akses balik ke halaman. */
export function sanitizeRich(value: string) {
  // Tanpa DOM yang didukung, DOMPurify mengembalikan input apa adanya: jangan pernah tampilkan HTML mentah
  if (!DOMPurify.isSupported) return plainToHtml(richToPlain(value))
  const html = isHtml(value) ? value : plainToHtml(value)
  const clean = DOMPurify.sanitize(html, { ALLOWED_TAGS, ALLOWED_ATTR, ALLOWED_URI_REGEXP: /^(https?:|mailto:|tel:)/i })
  return clean.replace(/<a /g, '<a target="_blank" rel="noopener noreferrer nofollow" ')
}

/** Teks polos untuk kartu menu, pencarian, dan hitungan karakter. */
export function richToPlain(value: string) {
  if (!isHtml(value)) return value
  return value
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|li)>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

/** Editor kosong menghasilkan "<p></p>"; simpan sebagai string kosong. */
export const normalizeRich = (html: string) => (richToPlain(html).trim() ? html : '')

/** Teks yang tampak seperti Markdown: **tebal**, _miring_, daftar "- " / "1. ", judul "#", atau [tautan](url). */
export function looksLikeMarkdown(text: string) {
  return /(\*\*[^*\n]+\*\*|__[^_\n]+__|(^|\s)\*[^*\s][^*\n]*\*|(^|\s)_[^_\s][^_\n]*_|~~[^~\n]+~~|^\s{0,3}#{1,6}\s|^\s*[-*+]\s+\S|^\s*\d+[.)]\s+\S|\[[^\]]+\]\([^)]+\))/m.test(text)
}

/** Markdown → HTML aman (format yang tidak diizinkan, mis. judul atau gambar, menjadi teks biasa). */
export function markdownToHtml(md: string) {
  const html = marked.parse(md, { async: false, gfm: true, breaks: true }) as string
  return sanitizeRich(html)
}
