/**
 * Ekspor tabel ke Excel asli (.xlsx). Dipakai semua tombol "Unduh Excel".
 * CSV dengan koma sering terbuka menumpuk di satu kolom pada Excel berbahasa Indonesia; .xlsx tidak bermasalah,
 * angka tetap angka (bisa dijumlah), dan Rupiah terformat. exceljs (besar) hanya dimuat saat tombol ditekan.
 */
export type Col = { header: string; width?: number; kind?: 'text' | 'number' | 'rupiah' | 'qty' | 'percent' }
export type Sheet = { name: string; title?: string; subtitle?: string; columns: Col[]; rows: (string | number | null | undefined)[][] }

const FMT: Record<NonNullable<Col['kind']>, string | undefined> = {
  text: undefined,
  number: '#,##0',
  qty: '#,##0.###',
  rupiah: '"Rp"#,##0;-"Rp"#,##0',
  percent: '0.0"%"',
}

/** Nama sheet Excel maks. 31 karakter dan tanpa karakter khusus. */
const sheetName = (s: string) => s.replace(/[\\/?*[\]:]/g, ' ').slice(0, 31) || 'Sheet'

export async function buildXlsx(sheets: Sheet[]): Promise<ArrayBuffer> {
  const ExcelJS = (await import('exceljs')).default
  const wb = new ExcelJS.Workbook()
  wb.creator = 'Rasco'
  wb.created = new Date()
  for (const sh of sheets) {
    const ws = wb.addWorksheet(sheetName(sh.name))
    let r = 1
    if (sh.title) {
      ws.getCell(r, 1).value = sh.title
      ws.getCell(r, 1).font = { bold: true, size: 13 }
      r++
    }
    if (sh.subtitle) {
      ws.getCell(r, 1).value = sh.subtitle
      ws.getCell(r, 1).font = { color: { argb: 'FF6B645B' } }
      r++
    }
    if (sh.title || sh.subtitle) r++
    const headerRow = r
    sh.columns.forEach((c, i) => {
      const cell = ws.getCell(headerRow, i + 1)
      cell.value = c.header
      cell.font = { bold: true }
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF2F0EC' } }
      cell.border = { bottom: { style: 'thin', color: { argb: 'FFD9D4CC' } } }
    })
    sh.rows.forEach((row, ri) => {
      row.forEach((v, ci) => {
        const cell = ws.getCell(headerRow + 1 + ri, ci + 1)
        cell.value = v === undefined || v === null ? '' : v
        const fmt = FMT[sh.columns[ci]?.kind ?? 'text']
        if (fmt && typeof v === 'number') cell.numFmt = fmt
      })
    })
    // lebar kolom: dari isi terpanjang (dibatasi), kecuali ditentukan
    sh.columns.forEach((c, i) => {
      const longest = Math.max(c.header.length, ...sh.rows.slice(0, 500).map((row) => String(row[i] ?? '').length))
      ws.getColumn(i + 1).width = c.width ?? Math.min(Math.max(longest + 2, 8), 48)
    })
    ws.views = [{ state: 'frozen', ySplit: headerRow }]
    ws.autoFilter = { from: { row: headerRow, column: 1 }, to: { row: headerRow, column: sh.columns.length } }
  }
  return (await wb.xlsx.writeBuffer()) as ArrayBuffer
}

export function saveBlob(name: string, data: BlobPart, type: string) {
  const url = URL.createObjectURL(new Blob([data], { type }))
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1500)
}

/** Unduh satu atau beberapa sheet sebagai file .xlsx. */
export async function downloadXlsx(fileName: string, sheets: Sheet[]) {
  const buf = await buildXlsx(sheets)
  saveBlob(fileName.endsWith('.xlsx') ? fileName : `${fileName}.xlsx`, buf, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
}

/** Tanggal pendek Indonesia untuk judul file/sheet. */
export const todayStamp = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Jakarta' })
