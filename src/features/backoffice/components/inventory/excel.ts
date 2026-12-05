import type { Product } from '@shared/types/contracts'
import type { Barcode, Ingredient, Recipe } from './data'

/*
 * Template & import Excel untuk Stok bahan. exceljs (besar) hanya dimuat saat tombol Excel dipakai.
 * Baris yang kolom pertamanya diawali "Contoh" dilewati saat import.
 */

const BAHAN = 'Bahan'
const RESEP = 'Resep'
const BAHAN_COLS = ['Nama bahan', 'Satuan pakai (gram, ml, pcs)', 'Stok minimum (peringatan jika kurang)', 'Harga beli per 1 satuan pakai (Rp)', 'Satuan belanja (kg, liter, dus)', 'Isi 1 satuan belanja (dalam satuan pakai)', 'Barcode (boleh kosong)', 'Stok awal (hanya bahan baru)', 'Stok sekarang (jangan diisi)', 'Lokasi / rak (boleh kosong)'] as const
const RESEP_COLS = ['Nama menu', 'Nama bahan', 'Takaran untuk 1 porsi', 'Satuan (terisi otomatis)'] as const

const loadExcel = async () => (await import('exceljs')).default

/** Unduh template berisi data toko saat ini, siap diedit lalu di-import kembali. */
export async function downloadTemplate(storeName: string, items: Ingredient[], recipes: Recipe[], barcodes: Barcode[], products: Product[], format: 'xlsx' | 'csv' = 'xlsx') {
  if (format === 'csv') return downloadCsv(items, recipes, barcodes, products)
  const ExcelJS = await loadExcel()
  const wb = new ExcelJS.Workbook()
  wb.creator = storeName

  const help = wb.addWorksheet('Petunjuk', { views: [{ showGridLines: false }] })
  help.columns = [{ width: 4 }, { width: 30 }, { width: 14 }, { width: 62 }, { width: 28 }]
  const fill = (argb: string) => ({ type: 'pattern' as const, pattern: 'solid' as const, fgColor: { argb } })
  const line = (cells: (string | null)[], o: { bold?: boolean; size?: number; bg?: string; color?: string; height?: number } = {}) => {
    const r = help.addRow(cells)
    r.height = o.height ?? 20
    r.eachCell({ includeEmpty: true }, (c) => {
      c.alignment = { vertical: 'middle', wrapText: true }
      c.font = { bold: o.bold, size: o.size, color: { argb: o.color ?? 'FF1F2430' } }
      if (o.bg) c.fill = fill(o.bg)
    })
    return r
  }
  const merge = (r: import('exceljs').Row, to = 5) => help.mergeCells(r.number, 1, r.number, to)
  const title = line(['Template Stok Bahan & Resep'], { bold: true, size: 18, bg: 'FF2F5FD6', color: 'FFFFFFFF', height: 36 })
  merge(title)
  merge(line(['Isi file ini di Excel / Google Sheets, simpan, lalu unggah lewat tombol "Import Excel". Semua yang perlu dipilih sudah disediakan dropdown.'], { height: 32 }))
  line([''])
  const step = (n: string, t: string, body: string[]) => {
    merge(line([n, t], { bold: true, size: 13, bg: 'FFE8EEFC', color: 'FF2F5FD6', height: 26 }))
    for (const b of body) merge(line(['', `•  ${b}`], { height: 22 }))
    line([''])
  }
  step('1', 'Isi sheet "Bahan" — daftar bahan toko Anda', [
    'Satu baris = satu bahan. Bahan baru ditulis di baris kosong paling bawah.',
    'Kolom Satuan pakai dan Satuan belanja: klik selnya, lalu pilih dari daftar.',
    'Baris abu-abu berawalan "Contoh" hanya contoh dan dilewati. Boleh dihapus.',
  ])
  step('2', 'Isi sheet "Resep" — bahan apa saja di tiap menu', [
    'Satu baris = satu bahan dalam satu menu. Menu dan bahan dipilih dari dropdown.',
    'Takaran untuk 1 porsi memakai satuan bahan tersebut. Kolom satuan terisi sendiri.',
  ])
  step('3', 'Simpan dan import', [
    'Buka Stok bahan → Import Excel → pilih file ini.',
    'Anda melihat pratinjau dulu. Tidak ada yang tersimpan sebelum menekan Simpan.',
  ])
  merge(line(['', 'Arti setiap kolom di sheet "Bahan"'], { bold: true, size: 13, bg: 'FFE8EEFC', color: 'FF2F5FD6', height: 26 }), 5)
  line(['', 'Kolom', 'Wajib?', 'Isi dengan', 'Contoh'], { bold: true, bg: 'FFF3F4F8' })
  const rows: [string, string, string, string][] = [
    ['Nama bahan', 'Ya', 'Nama bahan, tidak boleh kembar.', 'Gula pasir'],
    ['Satuan pakai', 'Ya (bahan baru)', 'Satuan pemakaian di resep. Pilih dari dropdown. Bahan lama tidak bisa diganti satuannya.', 'gram'],
    ['Stok minimum', 'Tidak', 'Jika stok kurang dari angka ini, muncul peringatan "Hampir habis".', '1000'],
    ['Harga beli per 1 satuan pakai (Rp)', 'Tidak', 'Harga beli per 1 satuan pakai. Dipakai menghitung modal per porsi.', '17  (Rp 17 per gram)'],
    ['Satuan belanja', 'Tidak', 'Satuan saat belanja, jika berbeda dari satuan pakai.', 'kg'],
    ['Isi 1 satuan belanja', 'Tidak', 'Berapa satuan pakai dalam 1 satuan belanja.', '1000  (1 kg = 1000 gram)'],
    ['Barcode', 'Tidak', 'Kode barcode kemasan. Lebih dari satu dipisah koma.', '8991234567890'],
    ['Stok awal', 'Tidak', 'Hanya untuk bahan BARU. Stok bahan lama diubah lewat Barang masuk atau Hitung stok.', '5000'],
    ['Stok sekarang', '—', 'Hanya informasi dari aplikasi. Tidak ikut diimpor.', '(terisi otomatis)'],
    ['Lokasi / rak', 'Tidak', 'Tempat bahan disimpan, untuk mengelompokkan daftar stok dan lembar hitung stok. Kosong = lokasi tidak diubah.', 'Gudang'],
  ]
  for (const [k, w, i, e] of rows) {
    const r = line(['', k, w, i, e], { height: 34 })
    r.getCell(2).font = { bold: true }
  }
  line([''])
  merge(line(['', 'Penting'], { bold: true, size: 13, bg: 'FFFFF4DB', color: 'FF8A5A00', height: 26 }))
  for (const t of [
    'Bahan atau resep yang tidak ada di file ini TIDAK dihapus dari aplikasi.',
    'Jangan ubah nama sheet dan urutan kolom. Sheet "Daftar" menyimpan pilihan dropdown.',
    'Angka ditulis polos, tanpa "Rp" atau titik ribuan. Contoh: 15000.',
    'Jika ada baris yang salah, pratinjau menunjukkan baris dan alasannya. Perbaiki lalu unggah ulang.',
  ]) merge(line(['', `•  ${t}`], { height: 24 }))

  const header = (ws: import('exceljs').Worksheet) => {
    const r = ws.getRow(1)
    r.font = { bold: true, color: { argb: 'FFFFFFFF' } }
    r.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF2F5FD6' } }
    r.height = 22
    ws.views = [{ state: 'frozen', ySplit: 1 }]
  }
  const example = (ws: import('exceljs').Worksheet, values: (string | number)[]) => {
    const r = ws.addRow(values)
    r.font = { italic: true, color: { argb: 'FF8A8F9C' } }
    r.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF3F4F8' } }
  }

  const bahan = wb.addWorksheet(BAHAN)
  bahan.columns = BAHAN_COLS.map((h, i) => ({ header: h, width: [24, 10, 15, 20, 13, 18, 30, 28, 24, 22][i] }))
  bahan.getColumn(7).numFmt = '@' // barcode sebagai teks, supaya angka panjang tidak berubah
  header(bahan)
  example(bahan, ['Contoh: Gula pasir', 'gram', 1000, 17, 'kg', 1000, '8991234567890', 5000, '', 'Gudang'])
  for (const i of items.filter((x) => x.is_active)) {
    bahan.addRow([i.name, i.unit, i.min_stock, i.cost, i.purchase_unit, i.purchase_factor, barcodes.filter((b) => b.ingredient_id === i.id).map((b) => b.code).join(', '), '', i.stock, i.location])
  }

  const resep = wb.addWorksheet(RESEP)
  resep.columns = RESEP_COLS.map((h, i) => ({ header: h, width: [26, 24, 18, 18][i] }))
  header(resep)
  example(resep, ['Contoh: Nasi Goreng', 'Telur', 1, 'pcs'])
  const pName = new Map(products.map((p) => [p.id, p.name]))
  const iById = new Map(items.map((i) => [i.id, i]))
  for (const r of [...recipes].sort((a, b) => (pName.get(a.product_id) ?? '').localeCompare(pName.get(b.product_id) ?? ''))) {
    const i = iById.get(r.ingredient_id)
    if (pName.get(r.product_id) && i) resep.addRow([pName.get(r.product_id), i.name, r.qty, i.unit])
  }

  // Daftar pilihan untuk dropdown
  const units = [...new Set(['gram', 'kg', 'ml', 'liter', 'pcs', 'butir', 'lembar', 'bungkus', 'sachet', 'botol', 'kaleng', 'pack', 'dus', 'ikat', ...items.flatMap((i) => [i.unit, i.purchase_unit ?? ''])].filter(Boolean))]
  const menus = [...new Set(products.map((p) => p.name))].sort((a, b) => a.localeCompare(b))
  const lists = wb.addWorksheet('Daftar')
  lists.columns = [{ header: 'Satuan', width: 16 }, { header: 'Menu', width: 32 }]
  units.forEach((u, k) => (lists.getCell(k + 2, 1).value = u))
  menus.forEach((m, k) => (lists.getCell(k + 2, 2).value = m))
  lists.getRow(1).font = { bold: true }
  const uRange = `Daftar!$A$2:$A$${units.length + 1}`
  const mRange = `Daftar!$B$2:$B$${Math.max(menus.length + 1, 2)}`
  const LAST = 500
  type Sheet = import('exceljs').Worksheet
  const pick = (ws: Sheet, col: number, formula: string, strict: boolean, title: string, msg: string) => {
    for (let r = 2; r <= LAST; r++) {
      ws.getCell(r, col).dataValidation = { type: 'list', allowBlank: true, formulae: [formula], showErrorMessage: true, errorStyle: strict ? 'stop' : 'warning', errorTitle: title, error: msg }
    }
  }
  const onlyNumber = (ws: Sheet, col: number, label: string) => {
    for (let r = 2; r <= LAST; r++) {
      ws.getCell(r, col).dataValidation = { type: 'decimal', operator: 'greaterThanOrEqual', allowBlank: true, formulae: [0], showErrorMessage: true, errorStyle: 'stop', errorTitle: label, error: 'Isi angka saja (0 atau lebih), tanpa huruf.' }
    }
  }
  pick(bahan, 2, uRange, false, 'Satuan pakai', 'Satuan ini belum ada di daftar. Tetap dipakai?')
  pick(bahan, 5, uRange, false, 'Satuan belanja', 'Satuan ini belum ada di daftar. Tetap dipakai?')
  ;[3, 4, 6, 8].forEach((c, k) => onlyNumber(bahan, c, ['Stok minimum', 'Harga beli', 'Isi 1 satuan belanja', 'Stok awal'][k]))
  pick(resep, 1, mRange, true, 'Nama menu', 'Pilih menu dari daftar. Nama harus sama dengan menu di aplikasi.')
  pick(resep, 2, `Bahan!$A$2:$A$${LAST}`, true, 'Nama bahan', 'Pilih bahan dari daftar. Bahan baru? Tambahkan dulu di sheet Bahan.')
  onlyNumber(resep, 3, 'Takaran untuk 1 porsi')
  // satuan resep terisi otomatis dari bahan
  for (let r = 2; r <= LAST; r++) {
    const c = resep.getCell(r, 4)
    if (c.value === null || c.value === undefined || c.value === '') c.value = { formula: `IF(B${r}="","",IFERROR(VLOOKUP(B${r},Bahan!$A:$B,2,FALSE),""))`, result: '' }
    c.font = { color: { argb: 'FF8A8F9C' } }
  }

  const buf = await wb.xlsx.writeBuffer()
  const url = URL.createObjectURL(new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }))
  const a = document.createElement('a')
  a.href = url
  a.download = `template-inventory-${new Date().toISOString().slice(0, 10)}.xlsx`
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

const CSV_SEP = ';' // Excel versi Indonesia memakai titik koma; parser di bawah menerima koma juga
const csvCell = (v: string | number) => {
  const t = String(v)
  return /[;,"\n\r]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t
}
const csvText = (rows: (string | number)[][]) => '﻿' + rows.map((r) => r.map(csvCell).join(CSV_SEP)).join('\r\n') + '\r\n'

function saveFile(name: string, content: BlobPart, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }))
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/** CSV tidak punya sheet: dua file (bahan & resep), dikenali dari judul kolom pertama saat import. */
function downloadCsv(items: Ingredient[], recipes: Recipe[], barcodes: Barcode[], products: Product[]) {
  const day = new Date().toISOString().slice(0, 10)
  const bahan: (string | number)[][] = [[...BAHAN_COLS], ['Contoh: Gula pasir', 'gram', 1000, 17, 'kg', 1000, '8991234567890', 5000, '', 'Gudang']]
  for (const i of items.filter((x) => x.is_active)) {
    bahan.push([i.name, i.unit, i.min_stock, i.cost, i.purchase_unit ?? '', i.purchase_factor ?? '', barcodes.filter((b) => b.ingredient_id === i.id).map((b) => b.code).join(', '), '', i.stock, i.location])
  }
  const pName = new Map(products.map((p) => [p.id, p.name]))
  const iById = new Map(items.map((i) => [i.id, i]))
  const resep: (string | number)[][] = [[...RESEP_COLS], ['Contoh: Nasi Goreng', 'Telur', 1, 'pcs']]
  for (const r of [...recipes].sort((a, b) => (pName.get(a.product_id) ?? '').localeCompare(pName.get(b.product_id) ?? ''))) {
    const i = iById.get(r.ingredient_id)
    if (pName.get(r.product_id) && i) resep.push([pName.get(r.product_id)!, i.name, r.qty, i.unit])
  }
  saveFile(`bahan-${day}.csv`, csvText(bahan), 'text/csv;charset=utf-8')
  setTimeout(() => saveFile(`resep-${day}.csv`, csvText(resep), 'text/csv;charset=utf-8'), 400)
}

/** Baca CSV (pemisah ; , atau tab, tanda kutip ganda, BOM). */
function parseCsv(raw: string): string[][] {
  const src = raw.replace(/^﻿/, '')
  const head = src.split(/\r?\n/, 1)[0] ?? ''
  const sep = [';', '\t', ','].sort((a, b) => head.split(b).length - head.split(a).length)[0]
  const rows: string[][] = []
  let row: string[] = []
  let cell = ''
  let quoted = false
  for (let k = 0; k < src.length; k++) {
    const ch = src[k]
    if (quoted) {
      if (ch === '"' && src[k + 1] === '"') { cell += '"'; k++ }
      else if (ch === '"') quoted = false
      else cell += ch
    } else if (ch === '"') quoted = true
    else if (ch === sep) { row.push(cell); cell = '' }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && src[k + 1] === '\n') k++
      row.push(cell); cell = ''
      rows.push(row); row = []
    } else cell += ch
  }
  if (cell || row.length) { row.push(cell); rows.push(row) }
  return rows
}

export type ImportIngredient ={ name: string; unit: string; min_stock: number | null; cost: number | null; purchase_unit: string | null; purchase_factor: number | null; barcodes: string[]; initial_stock: number; location: string }
export type ImportRecipe = { product: string; ingredient: string; qty: number }
export type ImportIssue = { sheet: string; row: number; message: string }
export type ImportResult = { ingredients: ImportIngredient[]; recipes: ImportRecipe[]; issues: ImportIssue[]; isNew: (name: string) => boolean }

/** Isi sel sebagai teks (exceljs bisa memberi angka, rich text, atau hasil rumus). */
const text = (v: unknown): string => {
  if (v === null || v === undefined) return ''
  if (typeof v === 'object') {
    const o = v as { text?: string; result?: unknown; richText?: { text: string }[] }
    if (o.richText) return o.richText.map((t) => t.text).join('').trim()
    if (o.result !== undefined) return text(o.result)
    if (o.text !== undefined) return String(o.text).trim()
  }
  if (typeof v === 'number') return Number.isInteger(v) ? v.toFixed(0) : String(v)
  return String(v).trim()
}
/** Angka dari sel; menerima "1.000,5" (format Indonesia) dan "1000.5". Kosong = null. */
const num = (v: unknown): number | null => {
  if (typeof v === 'number') return v
  const t = text(v).replace(/\s|rp/gi, '')
  if (!t) return null
  const normal = t.includes(',') ? t.replace(/\./g, '').replace(',', '.') : t
  const n = Number(normal)
  return Number.isFinite(n) ? n : NaN
}

/** Baca file Excel dan periksa setiap baris. Tidak menyimpan apa pun. */
export async function parseWorkbook(files: File[], items: Ingredient[], products: Product[]): Promise<ImportResult> {
  const issues: ImportIssue[] = []
  const existing = new Map(items.map((i) => [i.name.toLowerCase(), i]))
  const ingredients: ImportIngredient[] = []
  const recipes: ImportRecipe[] = []

  // Excel (.xlsx) atau CSV (bahan.csv + resep.csv) → baris seragam: nomor baris + nilai per kolom (mulai dari 1)
  type Row = { n: number; get: (c: number) => unknown }
  let bahanRows: Row[] | undefined
  let resepRows: Row[] | undefined
  for (const file of files) {
    if (/\.csv$/i.test(file.name) || file.type === 'text/csv') {
      const rows = parseCsv(await file.text())
      const first = (rows[0]?.[0] ?? '').trim().toLowerCase()
      const list = rows.map((cells, k): Row => ({ n: k + 1, get: (c) => cells[c - 1] })).slice(1)
      if (first === 'nama bahan') bahanRows = list
      else if (first === 'nama menu') resepRows = list
      else issues.push({ sheet: file.name, row: 1, message: 'File CSV ini bukan template. Pakai file dari tombol "Unduh template" (CSV).' })
    } else {
      const ExcelJS = await loadExcel()
      const wb = new ExcelJS.Workbook()
      await wb.xlsx.load(await file.arrayBuffer())
      const grab = (name: string) => {
        const ws = wb.getWorksheet(name)
        if (!ws) return undefined
        const out: Row[] = []
        ws.eachRow((row, n) => {
          if (n > 1) out.push({ n, get: (c) => row.getCell(c).value })
        })
        return out
      }
      bahanRows = grab(BAHAN) ?? bahanRows
      resepRows = grab(RESEP) ?? resepRows
    }
  }
  if (!bahanRows && !resepRows) {
    if (issues.length === 0) issues.push({ sheet: '-', row: 0, message: 'Sheet "Bahan" dan "Resep" tidak ditemukan. Pakai template dari tombol "Unduh template".' })
    return { ingredients, recipes, issues, isNew: () => false }
  }

  const seen = new Set<string>()
  bahanRows?.forEach((row) => {
    const n = row.n
    const name = text(row.get(1))
    if (!name || /^contoh/i.test(name)) return
    const key = name.toLowerCase()
    const add = (message: string) => issues.push({ sheet: BAHAN, row: n, message })
    if (seen.has(key)) return add(`"${name}" ditulis lebih dari sekali. Hapus salah satu barisnya.`)
    seen.add(key)
    const unit = text(row.get(2))
    const old = existing.get(key)
    if (!old && !unit) return add(`Satuan "${name}" belum diisi. Isi gram, ml, atau pcs.`)
    if (old && unit && unit.toLowerCase() !== old.unit.toLowerCase()) return add(`Satuan "${name}" di file (${unit}) beda dengan di aplikasi (${old.unit}). Kembalikan ke "${old.unit}".`)
    const nums = [3, 4, 6, 8].map((c) => num(row.get(c)))
    const labels = ['Stok minimum', 'Harga beli', 'Isi 1 satuan belanja', 'Stok awal']
    for (let k = 0; k < nums.length; k++) {
      if (Number.isNaN(nums[k])) return add(`${labels[k]} "${name}" bukan angka. Isi angka saja, mis. 1000.`)
      if ((nums[k] ?? 0) < 0) return add(`${labels[k]} "${name}" tidak boleh minus.`)
    }
    if (nums[2] === 0) return add(`Isi 1 satuan belanja "${name}" tidak boleh 0. Kosongkan atau isi mis. 1000.`)
    const pu = text(row.get(5))
    ingredients.push({
      name,
      unit: unit || old?.unit || '',
      min_stock: nums[0],
      cost: nums[1],
      purchase_unit: pu || (old ? null : ''),
      purchase_factor: nums[2],
      barcodes: text(row.get(7)).split(/[,;\n]/).map((s) => s.trim()).filter(Boolean),
      initial_stock: old ? 0 : nums[3] ?? 0,
      location: text(row.get(10)).slice(0, 40),
    })
  })

  const productNames = new Map(products.map((p) => [p.name.toLowerCase(), p.name]))
  const known = (name: string) => existing.has(name.toLowerCase()) || seen.has(name.toLowerCase())
  resepRows?.forEach((row) => {
    const n = row.n
    const product = text(row.get(1))
    if (!product || /^contoh/i.test(product)) return
    const ingredient = text(row.get(2))
    const qty = num(row.get(3))
    const add = (message: string) => issues.push({ sheet: RESEP, row: n, message })
    if (!productNames.has(product.toLowerCase())) return add(`Menu "${product}" tidak ada di aplikasi. Samakan dengan nama menu di halaman Menu.`)
    if (!ingredient) return add(`Nama bahan untuk "${product}" belum diisi.`)
    if (!known(ingredient)) return add(`Bahan "${ingredient}" belum ada. Tambahkan dulu di sheet Bahan.`)
    if (qty === null || Number.isNaN(qty) || qty <= 0) return add(`Takaran ${ingredient} untuk ${product} harus angka lebih dari 0.`)
    recipes.push({ product: productNames.get(product.toLowerCase())!, ingredient, qty })
  })

  return { ingredients, recipes, issues, isNew: (name) => !existing.has(name.toLowerCase()) }
}
