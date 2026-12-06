import ReceiptPrinterEncoder from '@point-of-sale/receipt-printer-encoder'
import { registerPlugin } from '@capacitor/core'
import { PAYMENT_LABEL, type Order } from '@shared/types/contracts'
import { toPreview, type PreviewLine } from './print-preview'
import { loadLogo, logoAt, paperDots, type LogoPixels } from './receipt-logo'
import { rupiah, timeJakarta } from './utils'

/** Info toko untuk kepala/kaki struk. */
/** logo: data URL dari pengaturan toko; dicetak bila pikselnya sudah dimuat (loadLogo). */
export type ReceiptInfo = { wifi_name?: string; wifi_pass?: string; wifi_qr?: boolean; note?: string }
export type ReceiptStore = { name: string; address?: string; footer?: string; logo?: string; info?: ReceiptInfo }

const num = (key: string, fallback: number, min: number, max: number) => {
  try {
    const n = Number(localStorage.getItem(key))
    return Number.isFinite(n) && n >= min && n <= max && localStorage.getItem(key) !== null ? Math.round(n) : fallback
  } catch {
    return fallback
  }
}
const save = (key: string, n: number) => {
  try {
    localStorage.setItem(key, String(n))
  } catch {
    /* penyimpanan tidak tersedia */
  }
}

/** Kalibrasi per perangkat (disimpan di browser ini, bukan di server). */
/** Lebar baris yang didukung encoder ESC/POS. */
export const CHAR_WIDTHS = [32, 35, 42, 44, 48] as const
export const PRINTER_LIMITS = { baud: [1200, 921600], feed: [0, 12] } as const
export const BAUD_RATES = [9600, 19200, 38400, 57600, 115200] as const

/** Lebar kertas dalam karakter per baris: 32 = 58 mm, 48 = 80 mm (pilihan: 32, 35, 42, 44, 48). */
export const getPaperChars = () => {
  const n = num('pos_paper_chars', 32, 32, 48)
  return (CHAR_WIDTHS as readonly number[]).includes(n) ? n : 32
}
export const setPaperChars = (n: number) => save('pos_paper_chars', n)
/** Ukuran logo struk dalam persen dari ukuran unggahan (40–150). */
export const LOGO_SIZES = [{ pct: 60, label: 'Kecil' }, { pct: 100, label: 'Sedang' }, { pct: 150, label: 'Besar' }] as const
export const getLogoPct = () => num('pos_logo_pct', 100, 40, 150)
export const setLogoPct = (n: number) => save('pos_logo_pct', n)
export const getBaudRate = () => num('pos_printer_baud', 9600, ...PRINTER_LIMITS.baud)
export const setBaudRate = (n: number) => save('pos_printer_baud', n)
/** Baris kosong sebelum pisau memotong; naikkan jika potongan mengenai teks terakhir. */
export const getFeedBeforeCut = () => num('pos_printer_feed', 3, ...PRINTER_LIMITS.feed)
export const setFeedBeforeCut = (n: number) => save('pos_printer_feed', n)
/** Jarak antar baris dalam titik printer (bawaan printer ±30). Lebih kecil = struk lebih pendek, kertas lebih awet. */
export const LINE_SPACINGS = [{ dots: 22, label: 'Rapat' }, { dots: 26, label: 'Sedang' }, { dots: 30, label: 'Longgar' }] as const
export const getLineSpacing = () => num('pos_line_spacing', 22, 18, 40)
export const setLineSpacing = (n: number) => save('pos_line_spacing', n)

/** Gaya struk pelanggan (per perangkat). Semua memakai data yang sama, hanya tata letaknya beda. */
export const RECEIPT_TEMPLATES = [
  { id: 'klasik', label: 'Klasik', hint: 'Garis putus-putus, rapi, paling umum' },
  { id: 'modern', label: 'Modern', hint: 'Total besar di tengah, harga satuan' },
  { id: 'minimal', label: 'Minimal', hint: 'Tanpa garis, banyak ruang kosong' },
  { id: 'hemat', label: 'Hemat kertas', hint: 'Paling pendek, info dalam satu baris' },
  { id: 'antrean', label: 'Antrean besar', hint: 'Nomor antrean besar untuk dipanggil' },
  { id: 'faktur', label: 'Nota resmi', hint: 'Judul nota, nomor, cocok untuk reimburse' },
  { id: 'tebal', label: 'Tebal', hint: 'Huruf tebal, jelas di kertas pudar' },
  { id: 'sapaan', label: 'Sapaan', hint: 'Menyapa nama pembeli, terasa akrab' },
  { id: 'modern_gelap', label: 'Modern gelap', hint: 'Judul & total di blok hitam' },
  { id: 'modern_ringkas', label: 'Modern ringkas', hint: 'Gaya modern, lebih pendek' },
  { id: 'total_atas', label: 'Total di atas', hint: 'Jumlah bayar langsung terlihat' },
  { id: 'lunas', label: 'Stempel lunas', hint: 'Cap LUNAS besar di tengah' },
  { id: 'elegan', label: 'Elegan', hint: 'Nama berjarak, garis tipis' },
  { id: 'bistro', label: 'Bistro', hint: 'Rata tengah, garis ganda' },
  { id: 'kafe', label: 'Kafe', hint: 'Nomor pesanan di blok hitam' },
  { id: 'garis_tipis', label: 'Garis tipis', hint: 'Lega, satu garis pemisah' },
  { id: 'toko', label: 'Toko', hint: 'Harga satuan & jumlah barang' },
  { id: 'antrean_gelap', label: 'Antrean gelap', hint: 'Nomor antrean di blok hitam' },
  { id: 'garis_bawah', label: 'Judul bergaris', hint: 'Judul bagian bergaris bawah' },
  { id: 'mewah', label: 'Mewah', hint: 'Nama besar, total blok hitam' },
] as const
export type ReceiptTemplate = (typeof RECEIPT_TEMPLATES)[number]['id']
export const getReceiptTemplate = (): ReceiptTemplate => {
  try {
    const v = localStorage.getItem('pos_receipt_template')
    return RECEIPT_TEMPLATES.some((t) => t.id === v) ? (v as ReceiptTemplate) : 'klasik'
  } catch {
    return 'klasik'
  }
}
export const setReceiptTemplate = (t: ReceiptTemplate) => {
  try { localStorage.setItem('pos_receipt_template', t) } catch { /* penyimpanan tidak tersedia */ }
}

// --- ESC/POS lewat ReceiptPrinterEncoder (penerus esc-pos-encoder; MIT, teruji komunitas) ---
const where = (o: Order) => (o.order_type === 'DINE_IN' ? `Meja ${o.table_no}` : 'Bawa pulang')

function encoder(columns: number) {
  // autoFlush:false supaya hasil bisa dibaca sebagai byte (kirim ke printer) maupun baris (pratinjau)
  return new ReceiptPrinterEncoder({ columns, language: 'esc-pos', autoFlush: false, feedBeforeCut: getFeedBeforeCut(), errors: 'relaxed' })
}

/** Mulai struk: reset printer lalu atur jarak antar baris (ESC 3 n, satuan titik) supaya struk lebih pendek & hemat kertas. */
function start(columns: number) {
  return encoder(columns).initialize().raw([0x1b, 0x33, getLineSpacing()])
}

/** Dua kolom: label di kiri (boleh membungkus), nilai rata kanan. */
function rows(e: ReceiptPrinterEncoder, columns: number, data: [string, string][]) {
  e.table([{ width: 'auto', overflow: 'wrap' }, { width: columns >= 48 ? 14 : 12, align: 'right' }], data)
}

const dash = (e: ReceiptPrinterEncoder, columns: number) => e.line('-'.repeat(columns))

function moneyRows(order: Order): [string, string][] {
  const money: [string, string][] = [['Subtotal', rupiah(order.subtotal || order.total + order.discount_amount)]]
  if (order.discount_amount > 0) money.push([order.promo_name || 'Diskon', '-' + rupiah(order.discount_amount)])
  if (order.voucher_discount > 0) money.push(['Voucher', '-' + rupiah(order.voucher_discount)])
  if (order.points_discount > 0) money.push([`Poin (${order.points_redeemed})`, '-' + rupiah(order.points_discount)])
  if (order.service_amount > 0) money.push(['Service', rupiah(order.service_amount)])
  if (order.tax_amount > 0) money.push(['Pajak', rupiah(order.tax_amount)])
  if (order.rounding_amount !== 0) money.push(['Pembulatan', (order.rounding_amount < 0 ? '-' : '') + rupiah(Math.abs(order.rounding_amount))])
  return money
}
function payRows(order: Order): [string, string][] {
  const pay: [string, string][] = []
  if (order.payment_method) pay.push(['Bayar', PAYMENT_LABEL[order.payment_method]])
  if (order.payment_method === 'CASH' && order.cash_received != null) {
    pay.push(['Tunai', rupiah(order.cash_received)], ['Kembali', rupiah(order.cash_received - order.total)])
  }
  return pay
}
const head = (e: ReceiptPrinterEncoder, store: ReceiptStore, columns: number, big = false) => {
  const logo = logoAt(store.logo, getLogoPct(), columns)
  if (logo) e.align('center').image(logo, logo.width, logo.height, 'threshold')
  e.align('center').bold(true)
  if (big && store.name.length * 2 <= columns) e.size(2).line(store.name).size(1)
  else e.line(store.name)
  e.bold(false)
  if (store.address) e.line(store.address)
  e.align('left')
}
const items = (e: ReceiptPrinterEncoder, columns: number, order: Order, unitPrice: boolean) => {
  for (const i of order.items) {
    if (unitPrice) {
      e.line(i.name)
      rows(e, columns, [[`  ${i.qty} x ${rupiah(i.unit_price)}`, rupiah(i.subtotal)]])
    } else rows(e, columns, [[`${i.qty}x ${i.name}`, rupiah(i.subtotal)]])
    if (i.choices.length) e.line('  ' + i.choices.map((c) => c.option).join(', '))
  }
}
const dateTime = (o: Order) => `${o.business_day}${o.paid_at ? ' ' + timeJakarta(o.paid_at) : ''}`

function buildModern(order: Order, store: ReceiptStore, columns: number) {
  const e = start(columns)
  head(e, store, columns, true)
  e.line('='.repeat(columns))
  rows(e, columns, [['No. ' + order.queue_code, where(order)], [order.customer_name, order.paid_at ? timeJakarta(order.paid_at) : '']])
  e.line(order.business_day)
  e.line('='.repeat(columns))
  items(e, columns, order, true)
  dash(e, columns)
  rows(e, columns, moneyRows(order))
  e.line('='.repeat(columns))
  e.align('center').line('TOTAL').bold(true).size(2).line(rupiah(order.total)).size(1).bold(false).align('left')
  e.line('='.repeat(columns))
  const pay = payRows(order)
  if (pay.length) rows(e, columns, pay)
  if (order.points_earned > 0) e.line(`Poin didapat: +${order.points_earned}`)
  extras(e, columns, store)
  e.line(' ').align('center').line(store.footer || 'Terima kasih!')
  return e.cut('partial')
}

function buildMinimal(order: Order, store: ReceiptStore, columns: number) {
  const e = start(columns)
  head(e, store, columns)
  e.line(' ').align('center').line(`${order.queue_code} · ${where(order)}`).line(dateTime(order)).align('left').line(' ')
  items(e, columns, order, false)
  e.line(' ')
  rows(e, columns, moneyRows(order))
  e.bold(true)
  rows(e, columns, [['Total', rupiah(order.total)]])
  e.bold(false)
  const pay = payRows(order)
  if (pay.length) rows(e, columns, pay)
  if (order.points_earned > 0) e.line(`Poin didapat: +${order.points_earned}`)
  extras(e, columns, store)
  e.line(' ').align('center').line(store.footer || 'Terima kasih!')
  return e.cut('partial')
}

function buildHemat(order: Order, store: ReceiptStore, columns: number) {
  const e = start(columns)
  const logo = logoAt(store.logo, Math.min(getLogoPct(), 60), columns)
  if (logo) e.align('center').image(logo, logo.width, logo.height, 'threshold')
  e.align('center').bold(true).line(store.name).bold(false).align('left')
  e.line(`${order.queue_code} ${order.customer_name} · ${where(order)}`.slice(0, columns))
  e.line(dateTime(order))
  dash(e, columns)
  items(e, columns, order, false)
  dash(e, columns)
  const money = moneyRows(order)
  if (money.length > 1) rows(e, columns, money)
  e.bold(true)
  rows(e, columns, [['TOTAL', rupiah(order.total)]])
  e.bold(false)
  const pay = payRows(order)
  if (pay.length) rows(e, columns, pay)
  extras(e, columns, store)
  e.align('center').line(store.footer || 'Terima kasih!')
  return e.cut('partial')
}

function buildAntrean(order: Order, store: ReceiptStore, columns: number) {
  const e = start(columns)
  head(e, store, columns)
  dash(e, columns)
  e.align('center').line('Nomor antrean').bold(true).size(2).line(order.queue_code).size(1).bold(false)
  e.line(`${order.customer_name} · ${where(order)}`).line(dateTime(order)).align('left')
  dash(e, columns)
  items(e, columns, order, false)
  dash(e, columns)
  rows(e, columns, moneyRows(order))
  e.bold(true)
  rows(e, columns, [['TOTAL', rupiah(order.total)]])
  e.bold(false)
  const pay = payRows(order)
  if (pay.length) rows(e, columns, pay)
  if (order.points_earned > 0) e.line(`Poin didapat: +${order.points_earned}`)
  dash(e, columns)
  extras(e, columns, store)
  e.align('center').line('Tunggu nomor Anda dipanggil').line(store.footer || 'Terima kasih!')
  return e.cut('partial')
}

const tail = (e: ReceiptPrinterEncoder, columns: number, order: Order, label = 'TOTAL') => {
  rows(e, columns, moneyRows(order))
  e.bold(true)
  rows(e, columns, [[label, rupiah(order.total)]])
  e.bold(false)
  const pay = payRows(order)
  if (pay.length) rows(e, columns, pay)
  if (order.points_earned > 0) e.line(`Poin didapat: +${order.points_earned}`)
}

function buildFaktur(order: Order, store: ReceiptStore, columns: number) {
  const e = start(columns)
  head(e, store, columns)
  e.line(' ').align('center').bold(true).line('NOTA PEMBAYARAN').bold(false).align('left')
  dash(e, columns)
  rows(e, columns, [['No. nota', order.id.slice(0, 8).toUpperCase()], ['Antrean', order.queue_code], ['Pelanggan', order.customer_name], ['Tempat', where(order)], ['Waktu', dateTime(order)]])
  dash(e, columns)
  items(e, columns, order, true)
  dash(e, columns)
  tail(e, columns, order, 'TOTAL DIBAYAR')
  dash(e, columns)
  extras(e, columns, store)
  e.align('center').line('Simpan nota ini sebagai').line('bukti pembayaran yang sah.').line(store.footer || 'Terima kasih!')
  return e.cut('partial')
}

function buildTebal(order: Order, store: ReceiptStore, columns: number) {
  const e = start(columns)
  head(e, store, columns, true)
  e.bold(true)
  e.line('#'.repeat(columns))
  rows(e, columns, [[order.queue_code, where(order)]])
  e.line(dateTime(order))
  e.line('#'.repeat(columns))
  items(e, columns, order, false)
  e.line('#'.repeat(columns))
  e.bold(false)
  tail(e, columns, order)
  e.bold(true).line('#'.repeat(columns)).bold(false)
  extras(e, columns, store)
  e.align('center').bold(true).line(store.footer || 'Terima kasih!').bold(false)
  return e.cut('partial')
}

function buildSapaan(order: Order, store: ReceiptStore, columns: number) {
  const e = start(columns)
  head(e, store, columns)
  e.line(' ').bold(true).line(`Halo, ${order.customer_name}!`.slice(0, columns)).bold(false)
  e.line('Ini pesananmu hari ini:')
  e.line(`${order.queue_code} · ${where(order)} · ${dateTime(order)}`.slice(0, columns))
  dash(e, columns)
  items(e, columns, order, false)
  dash(e, columns)
  tail(e, columns, order, 'Yang kamu bayar')
  extras(e, columns, store)
  e.line(' ').align('center').line(store.footer || 'Terima kasih, sampai jumpa lagi!')
  return e.cut('partial')
}

/** Info tambahan toko (WiFi + QR sambung, catatan bebas). Dicetak sebelum pesan kaki di semua gaya. */
export const wifiQr = (name: string, pass: string) => {
  const q = (v: string) => v.replace(/([\;,:"])/g, '\\$1')
  return `WIFI:T:${pass ? 'WPA' : 'nopass'};S:${q(name)};P:${q(pass)};;`
}
function extras(e: ReceiptPrinterEncoder, columns: number, store: ReceiptStore) {
  const i = store.info
  if (!i) return
  const name = i.wifi_name?.trim()
  const note = i.note?.trim()
  if (!name && !note) return
  e.align('center').line(' ')
  if (name) {
    e.bold(true).line('WiFi').bold(false).line(name.slice(0, columns))
    if (i.wifi_pass) e.line(`Sandi: ${i.wifi_pass}`.slice(0, columns))
    if (i.wifi_qr) e.qrcode(wifiQr(name, i.wifi_pass ?? ''), { size: columns >= 48 ? 6 : 5 }).line('Pindai untuk sambung WiFi')
  }
  if (note) {
    if (name) e.line(' ')
    for (const l of note.split('\n')) e.line(l.trim() || ' ')
  }
  e.line(' ').align('left')
}

/** Blok hitam selebar kertas (teks terbalik), kiri + kanan opsional. */
const bar = (e: ReceiptPrinterEncoder, columns: number, left: string, right = '') => {
  const space = Math.max(1, columns - 2 - left.length - right.length)
  e.align('left').invert(true).bold(true).line((' ' + left + ' '.repeat(space) + right + ' ').slice(0, columns)).bold(false).invert(false)
}
const centerBar = (e: ReceiptPrinterEncoder, columns: number, text: string) => {
  const pad = Math.max(0, columns - text.length)
  e.align('left').invert(true).bold(true).line((' '.repeat(Math.floor(pad / 2)) + text + ' '.repeat(Math.ceil(pad / 2))).slice(0, columns)).bold(false).invert(false)
}
const spaced = (t: string, columns: number) => (t.length * 2 - 1 <= columns ? t.toUpperCase().split('').join(' ') : t.toUpperCase())
const itemCount = (o: Order) => o.items.reduce((n, i) => n + i.qty, 0)

function buildModernGelap(order: Order, store: ReceiptStore, columns: number) {
  const e = start(columns)
  const logo = logoAt(store.logo, getLogoPct(), columns)
  if (logo) e.align('center').image(logo, logo.width, logo.height, 'threshold')
  centerBar(e, columns, store.name)
  e.align('center')
  if (store.address) e.line(store.address)
  e.line(' ').align('left')
  rows(e, columns, [['No. ' + order.queue_code, where(order)], [order.customer_name, dateTime(order)]])
  dash(e, columns)
  items(e, columns, order, true)
  dash(e, columns)
  rows(e, columns, moneyRows(order))
  e.line(' ')
  bar(e, columns, 'TOTAL', rupiah(order.total))
  e.line(' ')
  const pay = payRows(order)
  if (pay.length) rows(e, columns, pay)
  if (order.points_earned > 0) e.line(`Poin didapat: +${order.points_earned}`)
  extras(e, columns, store)
  e.align('center').line(store.footer || 'Terima kasih!')
  return e.cut('partial')
}

function buildModernRingkas(order: Order, store: ReceiptStore, columns: number) {
  const e = start(columns)
  head(e, store, columns, true)
  e.line('='.repeat(columns))
  rows(e, columns, [[order.queue_code + ' · ' + where(order), dateTime(order)]])
  e.line('='.repeat(columns))
  items(e, columns, order, false)
  dash(e, columns)
  const money = moneyRows(order)
  if (money.length > 1) rows(e, columns, money)
  e.bold(true).size(2)
  e.align('center').line(rupiah(order.total))
  e.size(1).bold(false).align('left')
  const pay = payRows(order)
  if (pay.length) rows(e, columns, pay)
  extras(e, columns, store)
  e.align('center').line(store.footer || 'Terima kasih!')
  return e.cut('partial')
}

function buildTotalAtas(order: Order, store: ReceiptStore, columns: number) {
  const e = start(columns)
  head(e, store, columns)
  e.line(' ').align('center').bold(true).size(2).line(rupiah(order.total)).size(1).bold(false)
  e.line(order.payment_method ? `Dibayar ${PAYMENT_LABEL[order.payment_method]}` : 'Belum dibayar').line(dateTime(order)).line(' ').align('left')
  dash(e, columns)
  rows(e, columns, [['No. ' + order.queue_code, where(order)]])
  dash(e, columns)
  items(e, columns, order, false)
  dash(e, columns)
  rows(e, columns, moneyRows(order))
  e.bold(true)
  rows(e, columns, [['Total', rupiah(order.total)]])
  e.bold(false)
  if (order.payment_method === 'CASH' && order.cash_received != null) rows(e, columns, [['Tunai', rupiah(order.cash_received)], ['Kembali', rupiah(order.cash_received - order.total)]])
  extras(e, columns, store)
  e.align('center').line(store.footer || 'Terima kasih!')
  return e.cut('partial')
}

function buildLunas(order: Order, store: ReceiptStore, columns: number) {
  const e = start(columns)
  head(e, store, columns, true)
  e.line('='.repeat(columns))
  rows(e, columns, [['No. ' + order.queue_code, where(order)], [order.customer_name, dateTime(order)]])
  e.line('='.repeat(columns))
  items(e, columns, order, true)
  dash(e, columns)
  tail(e, columns, order)
  e.line(' ')
  if (order.payment_method) {
    e.align('center').line('+' + '-'.repeat(12) + '+')
    e.bold(true).size(2).line('LUNAS').size(1).bold(false)
    e.line('+' + '-'.repeat(12) + '+').align('left')
  }
  extras(e, columns, store)
  e.align('center').line(store.footer || 'Terima kasih!')
  return e.cut('partial')
}

function buildElegan(order: Order, store: ReceiptStore, columns: number) {
  const e = start(columns)
  const logo = logoAt(store.logo, getLogoPct(), columns)
  if (logo) e.align('center').image(logo, logo.width, logo.height, 'threshold')
  e.align('center').line(' ').bold(true).line(spaced(store.name, columns)).bold(false)
  if (store.address) e.line(store.address)
  e.line('_'.repeat(Math.min(12, columns))).line(' ')
  e.line(`${order.queue_code}  ·  ${where(order)}`).line(dateTime(order)).line(' ').align('left')
  items(e, columns, order, false)
  e.align('center').line('_'.repeat(Math.min(12, columns))).line(' ').align('left')
  tail(e, columns, order, 'Total')
  extras(e, columns, store)
  e.align('center').line(' ').line(spaced('terima kasih', columns))
  if (store.footer) e.line(store.footer)
  return e.cut('partial')
}

function buildBistro(order: Order, store: ReceiptStore, columns: number) {
  const e = start(columns)
  head(e, store, columns, true)
  e.align('center').line('='.repeat(columns)).line(`Pesanan ${order.queue_code} · ${where(order)}`).line(dateTime(order)).line('='.repeat(columns))
  for (const i of order.items) {
    e.bold(true).line(`${i.qty} ${i.name}`).bold(false).line(rupiah(i.subtotal))
    if (i.choices.length) e.line(i.choices.map((c) => c.option).join(', '))
  }
  e.line('-'.repeat(columns)).align('left')
  tail(e, columns, order)
  e.align('center').line('='.repeat(columns))
  extras(e, columns, store)
  e.align('center').line(store.footer || 'Terima kasih!')
  return e.cut('partial')
}

function buildKafe(order: Order, store: ReceiptStore, columns: number) {
  const e = start(columns)
  head(e, store, columns)
  e.line(' ')
  bar(e, columns, 'Pesanan ' + order.queue_code, where(order))
  e.line(`${order.customer_name} · ${dateTime(order)}`.slice(0, columns)).line(' ')
  items(e, columns, order, false)
  dash(e, columns)
  tail(e, columns, order)
  extras(e, columns, store)
  e.align('center').line(store.footer || 'Terima kasih, sampai jumpa lagi!')
  return e.cut('partial')
}

function buildGarisTipis(order: Order, store: ReceiptStore, columns: number) {
  const e = start(columns)
  head(e, store, columns)
  e.line(' ')
  rows(e, columns, [[order.queue_code, dateTime(order)], [order.customer_name, where(order)]])
  e.line(' ')
  items(e, columns, order, true)
  e.line(' ').line('_'.repeat(columns)).line(' ')
  tail(e, columns, order, 'Total')
  extras(e, columns, store)
  e.align('center').line(' ').line(store.footer || 'Terima kasih!')
  return e.cut('partial')
}

function buildToko(order: Order, store: ReceiptStore, columns: number) {
  const e = start(columns)
  head(e, store, columns)
  dash(e, columns)
  rows(e, columns, [['No. ' + order.queue_code, dateTime(order)], ['Pelanggan', order.customer_name]])
  dash(e, columns)
  items(e, columns, order, true)
  dash(e, columns)
  rows(e, columns, [[`Jumlah barang`, `${itemCount(order)} pcs`]])
  dash(e, columns)
  tail(e, columns, order)
  dash(e, columns)
  extras(e, columns, store)
  e.align('center').line('Barang yang sudah dibeli').line('tidak dapat ditukar.').line(store.footer || 'Terima kasih!')
  return e.cut('partial')
}

function buildAntreanGelap(order: Order, store: ReceiptStore, columns: number) {
  const e = start(columns)
  head(e, store, columns)
  e.line(' ')
  centerBar(e, columns, 'NOMOR ANTREAN')
  e.align('center').bold(true).size(2).line(order.queue_code).size(1).bold(false)
  e.line(`${order.customer_name} · ${where(order)}`).line(dateTime(order)).line(' ').align('left')
  items(e, columns, order, false)
  dash(e, columns)
  tail(e, columns, order)
  extras(e, columns, store)
  e.align('center').line('Tunggu nomor Anda dipanggil').line(store.footer || 'Terima kasih!')
  return e.cut('partial')
}

function buildGarisBawah(order: Order, store: ReceiptStore, columns: number) {
  const e = start(columns)
  head(e, store, columns, true)
  const title = (t: string) => e.line(' ').bold(true).underline(true).line(t).underline(false).bold(false)
  title('Pesanan')
  rows(e, columns, [[order.queue_code, where(order)], [order.customer_name, dateTime(order)]])
  title('Rincian')
  items(e, columns, order, true)
  title('Pembayaran')
  tail(e, columns, order)
  extras(e, columns, store)
  e.align('center').line(' ').line(store.footer || 'Terima kasih!')
  return e.cut('partial')
}

function buildMewah(order: Order, store: ReceiptStore, columns: number) {
  const e = start(columns)
  const logo = logoAt(store.logo, getLogoPct(), columns)
  if (logo) e.align('center').image(logo, logo.width, logo.height, 'threshold')
  e.align('center').line('='.repeat(columns)).bold(true)
  if (store.name.length * 2 <= columns) e.size(2).line(store.name).size(1)
  else e.line(store.name)
  e.bold(false)
  if (store.address) e.line(store.address)
  e.line('='.repeat(columns)).line(' ').align('left')
  rows(e, columns, [['No. ' + order.queue_code, where(order)], [order.customer_name, dateTime(order)]])
  e.line(' ')
  items(e, columns, order, true)
  e.line(' ')
  rows(e, columns, moneyRows(order))
  e.line(' ')
  bar(e, columns, 'TOTAL', rupiah(order.total))
  e.line(' ')
  const pay = payRows(order)
  if (pay.length) rows(e, columns, pay)
  if (order.points_earned > 0) e.line(`Poin didapat: +${order.points_earned}`)
  extras(e, columns, store)
  e.align('center').line('='.repeat(columns)).line(store.footer || 'Terima kasih!').line('='.repeat(columns))
  return e.cut('partial')
}

const BUILDERS: Partial<Record<ReceiptTemplate, (o: Order, s: ReceiptStore, c: number) => ReceiptPrinterEncoder>> = {
  modern_gelap: buildModernGelap, modern_ringkas: buildModernRingkas, total_atas: buildTotalAtas, lunas: buildLunas,
  elegan: buildElegan, bistro: buildBistro, kafe: buildKafe, garis_tipis: buildGarisTipis, toko: buildToko,
  antrean_gelap: buildAntreanGelap, garis_bawah: buildGarisBawah, mewah: buildMewah,
}

function buildReceipt(order: Order, store: ReceiptStore, columns: number, template: ReceiptTemplate = getReceiptTemplate()) {
  const b = BUILDERS[template]
  if (b) return b(order, store, columns)
  if (template === 'faktur') return buildFaktur(order, store, columns)
  if (template === 'tebal') return buildTebal(order, store, columns)
  if (template === 'sapaan') return buildSapaan(order, store, columns)
  if (template === 'modern') return buildModern(order, store, columns)
  if (template === 'minimal') return buildMinimal(order, store, columns)
  if (template === 'hemat') return buildHemat(order, store, columns)
  if (template === 'antrean') return buildAntrean(order, store, columns)
  const e = start(columns)
  const logo = logoAt(store.logo, getLogoPct(), columns)
  if (logo) e.align('center').image(logo, logo.width, logo.height, 'threshold')
  e.align('center').bold(true).line(store.name).bold(false)
  if (store.address) e.line(store.address)
  e.align('left')
  dash(e, columns)
  rows(e, columns, [
    ['Antrean', order.queue_code],
    ['Nama', order.customer_name],
    ['Meja', where(order)],
    ['Tanggal', order.business_day],
    ...(order.paid_at ? ([['Jam', timeJakarta(order.paid_at)]] as [string, string][]) : []),
  ])
  dash(e, columns)
  for (const i of order.items) {
    rows(e, columns, [[`${i.qty}x ${i.name}`, rupiah(i.subtotal)]])
    if (i.choices.length) e.line('  ' + i.choices.map((c) => c.option).join(', '))
  }
  dash(e, columns)
  const money: [string, string][] = [['Subtotal', rupiah(order.subtotal || order.total + order.discount_amount)]]
  if (order.discount_amount > 0) money.push([order.promo_name || 'Diskon', '-' + rupiah(order.discount_amount)])
  if (order.voucher_discount > 0) money.push(['Voucher', '-' + rupiah(order.voucher_discount)])
  if (order.points_discount > 0) money.push([`Poin (${order.points_redeemed})`, '-' + rupiah(order.points_discount)])
  if (order.service_amount > 0) money.push(['Service', rupiah(order.service_amount)])
  if (order.tax_amount > 0) money.push(['Pajak', rupiah(order.tax_amount)])
  if (order.rounding_amount !== 0) money.push(['Pembulatan', (order.rounding_amount < 0 ? '-' : '') + rupiah(Math.abs(order.rounding_amount))])
  rows(e, columns, money)
  e.bold(true)
  rows(e, columns, [['TOTAL', rupiah(order.total)]])
  e.bold(false)
  const pay: [string, string][] = []
  if (order.payment_method) pay.push(['Bayar', PAYMENT_LABEL[order.payment_method]])
  if (order.payment_method === 'CASH' && order.cash_received != null) {
    pay.push(['Tunai', rupiah(order.cash_received)], ['Kembali', rupiah(order.cash_received - order.total)])
  }
  if (pay.length) rows(e, columns, pay)
  if (order.points_earned > 0) e.line(`Poin didapat: +${order.points_earned}`)
  dash(e, columns)
  extras(e, columns, store)
  e.align('center').line(store.footer || 'Terima kasih!')
  return e.cut('partial')
}

function buildKitchenTicket(order: Order, columns: number) {
  const e = start(columns)
  e.align('center').bold(true).size(2).line(order.queue_code).size(1).bold(false)
  e.line(where(order)).line(order.customer_name)
  e.align('left')
  dash(e, columns)
  for (const i of order.items) {
    e.bold(true).line(`${i.qty}x ${i.name}`).bold(false)
    if (i.choices.length) e.line('  ' + i.choices.map((c) => c.option).join(', '))
    if (i.note) e.line('  Catatan: ' + i.note)
  }
  dash(e, columns)
  if (order.paid_at) e.line(timeJakarta(order.paid_at))
  return e.cut('partial')
}

/** Lembar uji kalibrasi: penggaris lebar, rata kanan, gaya huruf, aksen, dan pemotong. */
function buildTestPage(columns: number, store?: ReceiptStore) {
  const e = start(columns)
  if (store) {
    const logo = logoAt(store.logo, getLogoPct(), columns)
    if (logo) e.align('center').image(logo, logo.width, logo.height, 'threshold')
    e.align('center').bold(true).line(store.name).bold(false)
    if (store.address) e.line(store.address)
    e.align('left')
    dash(e, columns)
  }
  const ruler = (n: number) => Array.from({ length: n }, (_, i) => ((i + 1) % 10 === 0 ? String(((i + 1) / 10) % 10) : '.')).join('')
  e.align('center').bold(true).line('CETAK TES PRINTER').bold(false)
  e.line(`${columns} karakter per baris`).align('left')
  e.line(ruler(columns))
  e.line('1234567890'.repeat(5).slice(0, columns))
  e.line('Jika dua baris di atas utuh,').line('lebar kertas sudah cocok.')
  dash(e, columns)
  rows(e, columns, [['Kopi Susu', 'Rp18.000'], ['Total', 'Rp1.234.500']])
  e.bold(true).line('Teks tebal').bold(false)
  e.size(2).line('BESAR').size(1)
  e.line('Aksen: Café Ñandú é ü')
  dash(e, columns)
  e.align('center').line('Potong di bawah garis ini')
  return e.cut('partial')
}
/** Pilihan lebar untuk cek berpanduan: kasir memilih baris terpanjang yang masih utuh dalam satu baris. */
export const WIDTH_CHOICES = [{ key: 'A', chars: 32 }, { key: 'B', chars: 42 }, { key: 'C', chars: 48 }] as const
export const widthLine = (key: string, n: number) => (key + ' ' + '1234567890'.repeat(5)).slice(0, n - 1) + '|'

/** Lembar cek lebar: tiap baris berlabel, panjangnya pas 32/42/48 karakter. Dibuat selebar 48 agar tidak dibungkus encoder. */
function buildWidthTest() {
  const e = start(48)
  e.align('left').bold(true).line('CEK LEBAR KERTAS').bold(false)
  e.line('Pilih huruf baris terpanjang').line('yang masih utuh dalam 1 baris.').line(' ')
  for (const c of WIDTH_CHOICES) e.line(widthLine(c.key, c.chars)).line(' ')
  return e.cut('partial')
}
export const escposWidthTest = () => buildWidthTest().encode()

export const escposTestPage = (width: number = getPaperChars(), store?: ReceiptStore) => buildTestPage(width, store).encode()
export const previewTestPage = (width: number = getPaperChars(), store?: ReceiptStore) => toPreview(buildTestPage(width, store).encode('lines'))

/** Byte ESC/POS siap kirim ke printer. */
export const escposReceipt = (order: Order, store: ReceiptStore, width: number = getPaperChars(), template?: ReceiptTemplate) => buildReceipt(order, store, width, template).encode()
export const escposKitchenTicket = (order: Order, width: number = getPaperChars()) => buildKitchenTicket(order, width).encode()

/** Pratinjau dari isi perintah yang sama persis dengan yang dikirim ke printer (dibangun ulang, bukan tiruan terpisah). */
export const previewReceipt = (order: Order, store: ReceiptStore, width: number = getPaperChars(), template?: ReceiptTemplate) => toPreview(buildReceipt(order, store, width, template).encode('lines'))
export const previewKitchenTicket = (order: Order, width: number = getPaperChars()) => toPreview(buildKitchenTicket(order, width).encode('lines'))

// --- Pengiriman ke printer ---
type SerialPortLike = { forget?(): Promise<void>; open(o: { baudRate: number }): Promise<void>; close(): Promise<void>; writable: WritableStream<Uint8Array> | null; readable?: ReadableStream<Uint8Array> | null }
type SerialLike = { getPorts(): Promise<SerialPortLike[]>; requestPort(): Promise<SerialPortLike> }

export type PrintResult = { ok: true; via: 'serial' | 'rawbt' | 'bluetooth' } | { ok: false; error: string }

export function hasWebSerialSupport(): boolean {
  return typeof navigator !== 'undefined' && Boolean((navigator as unknown as { serial?: SerialLike }).serial)
}

export function isAndroidDevice(): boolean {
  return typeof navigator !== 'undefined' && /android/i.test(navigator.userAgent)
}

export function isCapacitorNative(): boolean {
  return typeof window !== 'undefined' && Boolean((window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor?.isNativePlatform?.())
}

// Satu antrean tulis: dua cetakan beruntun (struk + tiket dapur) tidak saling berebut port.
let serialQueue: Promise<unknown> = Promise.resolve()
const openPorts = new Set<SerialPortLike>()
if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', () => { for (const p of openPorts) void p.close().catch(() => undefined) })
}
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))

async function openPort(port: SerialPortLike) {
  // port masih terbuka dari cetakan sebelumnya (tab ini) → pakai langsung
  if (port.writable) return
  try {
    await port.open({ baudRate: getBaudRate() })
  } catch (e) {
    if (e instanceof Error && e.name === 'InvalidStateError') return // sudah terbuka
    // Bluetooth (rfcomm) butuh waktu menyambung ulang setelah ditutup: tutup paksa sisa sambungan, lalu coba beberapa kali
    let last: unknown = e
    for (const ms of [600, 1200, 2500]) {
      try { await port.close() } catch { /* memang belum terbuka */ }
      await wait(ms)
      try {
        await port.open({ baudRate: getBaudRate() })
        return
      } catch (err) {
        last = err
      }
    }
    throw last
  }
}

/** Kirim per potongan kecil: printer murah dengan buffer kecil sering membuang data (logo) bila dikirim sekaligus. */
function writeSerial(port: SerialPortLike, data: Uint8Array) {
  const job = serialQueue.then(async () => {
    await openPort(port)
    const w = port.writable!.getWriter()
    try {
      for (let i = 0; i < data.length; i += 512) {
        await w.write(data.slice(i, i + 512))
        if (data.length > 2048) await wait(15)
      }
      await w.ready
    } catch (err) {
      // sambungan putus di tengah jalan: tutup supaya cetakan berikutnya membuka ulang dari awal
      w.releaseLock()
      openPorts.delete(port)
      try { await port.close() } catch { /* sudah tertutup */ }
      throw err
    }
    w.releaseLock()
    // Sengaja TIDAK ditutup: printer Bluetooth sering gagal dibuka ulang dalam hitungan detik setelah ditutup.
    // Port tetap terbuka selama halaman ini hidup dan dilepas saat halaman ditutup.
    openPorts.add(port)
  })
  serialQueue = job.catch(() => undefined)
  return job
}

/** Pesan galat Web Serial dalam bahasa sehari-hari beserta langkah perbaikannya. */
export function serialError(e: unknown): string {
  const name = e instanceof Error ? e.name : ''
  const msg = e instanceof Error ? e.message : String(e)
  if (name === 'NotFoundError' || /No port selected/i.test(msg)) return 'Pemilihan printer dibatalkan. Tekan lagi lalu pilih printer di daftar.'
  if (name === 'SecurityError') return 'Browser memblokir akses printer. Buka lewat https atau localhost, dan izinkan akses perangkat.'
  if (name === 'NetworkError' || /Failed to open/i.test(msg))
    return 'Printer tidak bisa dibuka. Cek dulu: Bluetooth laptop/HP menyala dan printer menyala. Penyebab lain: (1) printer dipakai tab/aplikasi lain (tutup tab Rasco lain, RawBT, atau aplikasi printer), (2) printer Bluetooth masih tersambung ke HP/perangkat lain (putuskan dulu, printer Bluetooth hanya bisa satu sambungan), atau printer mati/kabel longgar (nyalakan ulang printer), (3) masih gagal: tekan "Lupakan printer" lalu pasangkan ulang.'
  if (/disconnected|device has been lost/i.test(msg)) return 'Printer terputus saat mencetak. Periksa kabel, lalu cetak ulang.'
  return msg || 'Printer serial gagal'
}

// --- Aplikasi Android (APK): Bluetooth bawaan lewat plugin native RascoPrinter, tanpa RawBT ---
type BtDevice = { name: string; address: string; printer: boolean }
const NativePrinter = registerPlugin<{
  listPaired(): Promise<{ devices: BtDevice[] }>
  print(o: { address: string; data: string }): Promise<void>
  disconnect(): Promise<void>
}>('RascoPrinter')
export type BtPrinter = { name: string; address: string }
/** Peran printer: kasir (struk) dan dapur (tiket dapur). Dapur kosong = pakai printer kasir. */
export type PrinterRole = 'kasir' | 'dapur'
const btKey = (role: PrinterRole) => (role === 'kasir' ? 'pos_bt_printer' : 'pos_bt_printer_dapur')
export const getBtPrinter = (role: PrinterRole = 'kasir', exact = false): BtPrinter | null => {
  try {
    const own = JSON.parse(localStorage.getItem(btKey(role)) || 'null')
    return own ?? (exact || role === 'kasir' ? null : getBtPrinter('kasir'))
  } catch { return null }
}
export const setBtPrinter = (p: BtPrinter | null, role: PrinterRole = 'kasir') => {
  try { if (p) localStorage.setItem(btKey(role), JSON.stringify(p)); else localStorage.removeItem(btKey(role)) } catch { /* penyimpanan tidak tersedia */ }
}
/** Daftar perangkat Bluetooth yang sudah di-pair di HP (printer di atas). */
export async function listBtPrinters(): Promise<BtDevice[]> {
  const { devices } = await NativePrinter.listPaired()
  return [...devices].sort((a, b) => Number(b.printer) - Number(a.printer) || a.name.localeCompare(b.name))
}
const toBase64 = (data: Uint8Array) => {
  let bin = ''
  for (let i = 0; i < data.length; i += 0x8000) bin += String.fromCharCode(...data.subarray(i, i + 0x8000))
  return btoa(bin)
}
let btQueue: Promise<unknown> = Promise.resolve()
async function sendNative(data: Uint8Array, role: PrinterRole): Promise<PrintResult> {
  const p = getBtPrinter(role)
  if (!p) return { ok: false, error: `Printer ${role} belum dipilih. Buka Pengaturan → Struk → Printer, lalu pilih printer.` }
  const job = btQueue.then(() => NativePrinter.print({ address: p.address, data: toBase64(data) }))
  btQueue = job.catch(() => undefined)
  try {
    await job
    return { ok: true, via: 'bluetooth' }
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : 'Printer Bluetooth gagal' }
  }
}

/** Kirim byte ESC/POS: Web Serial (Chrome/Edge desktop & Android) lalu RawBT (Android). Safari/iPad tidak mendukung keduanya. */
/** Setelah pembayaran: cetak otomatis struk (printer kasir) dan/atau tiket (printer dapur). Per perangkat. */
export const getAfterPay = () => {
  try { return { struk: localStorage.getItem('pos_after_pay_struk') !== '0', dapur: localStorage.getItem('pos_after_pay_dapur') !== '0' } } catch { return { struk: true, dapur: true } }
}
export const setAfterPay = (k: 'struk' | 'dapur', v: boolean) => {
  try { localStorage.setItem(`pos_after_pay_${k}`, v ? '1' : '0') } catch { /* penyimpanan tidak tersedia */ }
}
export const hasSerialPort = async (role: PrinterRole) => {
  const serial = (navigator as unknown as { serial?: SerialLike }).serial
  if (!serial) return false
  try { return localStorage.getItem(`pos_serial_port_${role}`) !== null && (await serial.getPorts()).length > 0 } catch { return false }
}

// Web Serial: port per peran disimpan sebagai urutan di getPorts() (stabil di perangkat yang sama)
const portKey = (role: PrinterRole) => `pos_serial_port_${role}`
async function portFor(serial: SerialLike, role: PrinterRole): Promise<SerialPortLike | undefined> {
  const ports = await serial.getPorts()
  const idx = (r: PrinterRole) => { try { const v = localStorage.getItem(portKey(r)); return v === null ? -1 : Number(v) } catch { return -1 } }
  return ports[idx(role)] ?? (role === 'dapur' ? ports[idx('kasir')] : undefined) ?? ports[0]
}
/** Pilih port Web Serial untuk satu peran (wajib dari klik). */
export async function choosePrinterPort(role: PrinterRole): Promise<PrintResult> {
  const serial = (navigator as unknown as { serial?: SerialLike }).serial
  if (!serial) return { ok: false, error: 'Browser ini tidak mendukung Web Serial. Pakai Chrome/Edge.' }
  try {
    const port = await serial.requestPort()
    const i = (await serial.getPorts()).indexOf(port)
    try { localStorage.setItem(portKey(role), String(Math.max(0, i))) } catch { /* penyimpanan tidak tersedia */ }
    return { ok: true, via: 'serial' }
  } catch (e) {
    return { ok: false, error: serialError(e) }
  }
}

export async function sendToPrinter(data: Uint8Array, opts: { auto?: boolean; role?: PrinterRole } = {}): Promise<PrintResult> {
  const role = opts.role ?? 'kasir'
  if (isCapacitorNative()) return sendNative(data, role)
  const serial = (navigator as unknown as { serial?: SerialLike }).serial
  if (serial) {
    try {
      const granted = await portFor(serial, role)
      // mode otomatis tanpa klik pengguna: hanya boleh memakai printer yang sudah dipasangkan
      if (!granted && opts.auto) return { ok: false, error: 'Printer belum dipasangkan. Tekan "Pasangkan printer" sekali.' }
      const port = granted ?? (await serial.requestPort())
      await writeSerial(port, data)
      return { ok: true, via: 'serial' }
    } catch (e) {
      return { ok: false, error: serialError(e) }
    }
  }
  if (opts.auto) return { ok: false, error: 'Cetak otomatis butuh Chrome/Edge (Web Serial). Browser ini tidak mendukung.' }
  if (isAndroidDevice()) {
    let bin = ''
    data.forEach((b) => (bin += String.fromCharCode(b)))
    const uri = `rawbt:base64,${btoa(bin)}`
    const a = document.createElement('a')
    a.href = uri
    a.style.display = 'none'
    document.body.appendChild(a)
    a.click()
    a.remove()
    return { ok: true, via: 'rawbt' }
  }
  return { ok: false, error: 'Browser ini tidak mendukung printer thermal langsung. Gunakan Chrome/Edge atau Android + RawBT, atau tombol Cetak.' }
}

/** Pasangkan printer sekali (wajib dari klik). Setelahnya cetak otomatis jalan tanpa dialog. */
export async function pairPrinter(): Promise<PrintResult> {
  if (isCapacitorNative()) return getBtPrinter('dapur') ? { ok: true, via: 'bluetooth' } : { ok: false, error: 'Pilih printer di Pengaturan → Struk → Printer Bluetooth.' }
  const serial = (navigator as unknown as { serial?: SerialLike }).serial
  if (!serial) return { ok: false, error: 'Browser ini tidak mendukung Web Serial. Pakai Chrome/Edge di komputer atau Android.' }
  try {
    await serial.requestPort()
    return { ok: true, via: 'serial' }
  } catch (e) {
    return { ok: false, error: serialError(e) }
  }
}

/**
 * Coba baca nama model printer USB (perintah ESC/POS GS I 67). Hanya printer yang sudah dipasangkan, tanpa dialog.
 * Nama mengandung "80" → 48 karakter, "58" → 32. Banyak printer murah tidak menjawab: hasilnya null, pakai cek berpanduan.
 */
export async function detectPaperChars(): Promise<{ chars: number; model: string } | null> {
  const serial = (navigator as unknown as { serial?: SerialLike }).serial
  const port = serial && (await serial.getPorts())[0]
  if (!port) return null
  try {
    await openPort(port)
    const w = port.writable!.getWriter()
    await w.write(new Uint8Array([0x1d, 0x49, 0x43]))
    w.releaseLock()
    const r = port.readable?.getReader()
    let model = ''
    if (r) {
      const timer = setTimeout(() => void r.cancel(), 800)
      try {
        for (;;) {
          const { value, done } = await r.read()
          if (done || !value) break
          model += String.fromCharCode(...value)
          if (value.includes(0)) break
        }
      } catch { /* tidak menjawab */ }
      clearTimeout(timer)
      r.releaseLock()
    }
    openPorts.add(port) // biarkan terbuka untuk cetakan berikutnya
    model = model.replace(/[^\x20-\x7e]/g, '').replace(/^_/, '').trim()
    if (/80/.test(model)) return { chars: 48, model }
    if (/58/.test(model)) return { chars: 32, model }
    return null
  } catch {
    try { await port.close() } catch { /* sudah tertutup */ }
    return null
  }
}

/** Lupakan printer yang dipasangkan (mis. ganti printer Bluetooth atau sambungan macet), lalu pasangkan ulang. */
export async function forgetPrinter(): Promise<boolean> {
  const serial = (navigator as unknown as { serial?: SerialLike }).serial
  if (!serial) return false
  for (const p of await serial.getPorts()) {
    openPorts.delete(p)
    try { await p.close() } catch { /* belum terbuka */ }
    try { await p.forget?.() } catch { /* browser lama */ }
  }
  return true
}

export const hasPairedPrinter = async () => {
  if (isCapacitorNative()) return !!getBtPrinter('dapur')
  const serial = (navigator as unknown as { serial?: SerialLike }).serial
  return !!serial && (await serial.getPorts()).length > 0
}

// --- Cetak lewat browser (printer biasa / simpan PDF) ---

/** Lebar kertas fisik (mm) untuk jumlah karakter per baris: 32 → 58 mm, 42+ → 80 mm. */
export const paperMm = (chars: number) => (chars >= 42 ? 80 : 58)

const esc = (s: string) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]!)

/** HTML struk selebar kertas thermal, dari baris pratinjau yang sama dengan yang dikirim ke printer. */
export function receiptHtml(lines: PreviewLine[], chars: number, logo?: { src: string; widthPct: number }) {
  const mm = paperMm(chars)
  const inner = mm - 6 // sisa margin cetak kiri+kanan printer thermal
  // huruf monospace ~0,6em per karakter: ukuran huruf agar `chars` karakter pas selebar area cetak
  const font = (inner / chars / 0.6).toFixed(2)
  const body = lines
    .filter((l) => l.kind === 'text' || (l.kind === 'image' && logo))
    .map((l) => l.kind === 'image' ? `<img src="${logo!.src}" alt="" style="display:block;margin:0 auto 1.5mm;width:${logo!.widthPct}%;image-rendering:pixelated">` : `<div style="${l.bold ? 'font-weight:700;' : ''}${l.scale > 1 ? `font-size:${l.scale}em;line-height:1.2;` : ''}">${esc(l.text) || '&nbsp;'}</div>`)
    .join('')
  return `<!doctype html><html><head><meta charset="utf-8"><title>Struk</title><style>
@page { size: ${mm}mm auto; margin: 0; }
html, body { margin: 0; padding: 0; background: #fff; color: #000; }
body { width: ${mm}mm; padding: 3mm; box-sizing: border-box; font: ${font}mm/1.35 ui-monospace, 'Courier New', monospace; white-space: pre; overflow: hidden; }
</style></head><body>${body}</body></html>`
}

/** Cetak struk lewat dialog cetak browser, ukuran kertas sudah 58/80 mm (tanpa ikut mencetak isi layar). */
export async function printReceiptInBrowser(order: Order, store: ReceiptStore, chars: number = getPaperChars()) {
  if (isCapacitorNative()) {
    window.print()
    return
  }
  // logo sama persis dengan yang dikirim ke printer: piksel hitam-putih yang sama, lebar sebanding lebar kertas
  await loadLogo(store.logo)
  const px = logoAt(store.logo, getLogoPct(), chars)
  const logo = px ? { src: pixelsToUrl(px), widthPct: (px.width / paperDots(chars)) * 100 } : undefined
  const frame = document.createElement('iframe')
  frame.setAttribute('aria-hidden', 'true')
  frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden'
  document.body.appendChild(frame)
  const doc = frame.contentDocument!
  doc.open()
  doc.write(receiptHtml(previewReceipt(order, store, chars), chars, logo))
  doc.close()
  // tunggu logo termuat dulu supaya tinggi struk terukur benar
  await Promise.all([...doc.images].map((im) => (im.complete ? null : new Promise((r) => (im.onload = im.onerror = r)))))
  // Chrome mengabaikan tinggi "auto": ukur tinggi struk lalu tetapkan ukuran kertas persis (1 lembar, tanpa sisa kosong)
  const mm = paperMm(chars)
  const heightMm = Math.ceil((doc.body.scrollHeight * 25.4) / 96) + 2
  const page = doc.createElement('style')
  page.textContent = `@page { size: ${mm}mm ${heightMm}mm; margin: 0; }`
  doc.head.appendChild(page)
  const done = () => setTimeout(() => frame.remove(), 1000)
  frame.contentWindow!.onafterprint = done
  setTimeout(() => {
    frame.contentWindow!.focus()
    frame.contentWindow!.print()
    done()
  }, 50)
}

function pixelsToUrl(px: LogoPixels) {
  const cv = document.createElement('canvas')
  cv.width = px.width
  cv.height = px.height
  cv.getContext('2d')!.putImageData(new ImageData(new Uint8ClampedArray(px.data), px.width, px.height), 0, 0)
  return cv.toDataURL('image/png')
}
