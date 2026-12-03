export type AcrylicTheme = 'cream' | 'dark' | 'clean'
export type AcrylicSize = '10x5' | 'a6'

export interface AcrylicCardInput {
  label: string
  qrSvg: string
}

export interface AcrylicPrintOptions {
  storeName: string
  storeSlug: string
  theme: AcrylicTheme
  size?: AcrylicSize
  showNfc: boolean
  appName?: string
}

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)

const BRAND_MARK = `<svg width="12" height="12" viewBox="0 0 28 28" fill="none" aria-hidden="true"><rect width="28" height="28" rx="6" fill="#166534"/><path d="M9 7.5H15.2C17.8 7.5 19.5 9 19.5 11.4C19.5 13.7 17.8 15.2 15.2 15.2H11.5V20.5H9V7.5Z" fill="#FDFBF7"/><rect x="11.5" y="10" width="3.4" height="2.7" rx="0.8" fill="#166534"/><path d="M15.4 15.2L19.5 20.5H16.6L12.9 15.2H15.4Z" fill="#FDFBF7"/></svg>`

const NFC_ICON = `<svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 8.32a7.43 7.43 0 0 1 0 7.36"/><path d="M9.46 6.21a11.76 11.76 0 0 1 0 11.58"/><path d="M12.91 4.1a15.91 15.91 0 0 1 .01 15.8"/><path d="M16.37 2a20.16 20.16 0 0 1 0 20"/></svg>`

/** Susun HTML siap cetak A4 (10x5 cm 6/lembar landscape atau A6 4/lembar portrait) sesuai desain Rasco. */
export function buildAcrylicSheetHtml(cards: AcrylicCardInput[], opts: AcrylicPrintOptions): string {
  const outlet = opts.storeName.trim() || 'Outlet Anda'
  const slug = opts.storeSlug.trim() || 'demo'
  const brand = opts.appName?.trim() || 'Rasco'
  const size: AcrylicSize = opts.size ?? '10x5'
  const perPage = size === '10x5' ? 6 : 4
  const chunks: AcrylicCardInput[][] = []
  for (let i = 0; i < cards.length; i += perPage) chunks.push(cards.slice(i, i + perPage))

  const sheets =
    size === '10x5'
      ? chunks
          .map(
            (group, idx) => `
    <section class="sheet landscape-10x5">
      <div class="sheet-head">
        <span><strong>Akrilik QR Meja · ${esc(outlet)}</strong> (Ukuran persis Lebar 10 cm × Tinggi 5 cm · potong di garis putus-putus)</span>
        <span>Lembar ${idx + 1}/${chunks.length}</span>
      </div>
      <div class="grid-10x5">
        ${group
          .map(
            (card) => `
          <article class="card-10x5">
            <div class="c10-left">
              <div class="c10-top">
                <div>
                  <div class="c10-kicker">Menu Digital</div>
                  <div class="c10-outlet">${esc(outlet)}</div>
                </div>
                ${opts.showNfc ? `<div class="nfc-badge">${NFC_ICON} Tap NFC</div>` : ''}
              </div>
              <div class="c10-mid">
                <h2 class="c10-heading">Pesan dari<br />meja Anda</h2>
                <div class="c10-pill">MEJA ${esc(card.label)}</div>
              </div>
              <div class="c10-steps">
                1. ${opts.showNfc ? 'Scan QR / Tap NFC' : 'Scan QR pakai HP'} · 2. Pilih menu<br />
                3. Bayar QRIS manual / di kasir
              </div>
              <div class="c10-foot">
                <span class="card-foot-brand">${BRAND_MARK} ${esc(brand)}</span>
                <span class="pay-note">Tanpa install app</span>
              </div>
            </div>
            <div class="c10-right">
              <div class="c10-qr-wrap">${card.qrSvg}</div>
              <div class="c10-qr-cap">/s/${esc(slug)}?meja=${esc(card.label)}</div>
            </div>
          </article>
        `,
          )
          .join('')}
      </div>
    </section>
  `,
          )
          .join('')
      : chunks
          .map(
            (group, idx) => `
    <section class="sheet portrait-a6">
      <div class="sheet-head">
        <span><strong>Akrilik QR Meja · ${esc(outlet)}</strong> (Sisipan A6 / 91 × 132 mm · potong di garis putus-putus)</span>
        <span>Lembar ${idx + 1}/${chunks.length}</span>
      </div>
      <div class="acrylic-grid">
        ${group
          .map(
            (card) => `
          <article class="acrylic-card">
            <div class="card-top">
              <div>
                <div class="card-kicker">Menu Digital</div>
                <div class="outlet-name">${esc(outlet)}</div>
              </div>
              ${opts.showNfc ? `<div class="nfc-badge">${NFC_ICON} Tap NFC</div>` : ''}
            </div>
            <h2 class="card-heading">Pesan dari meja<br />tanpa antre</h2>
            <div class="table-pill">MEJA ${esc(card.label)}</div>
            <div class="qr-wrap">${card.qrSvg}</div>
            <div class="qr-caption">/s/${esc(slug)}?meja=${esc(card.label)}</div>
            <div class="steps-row">
              <div class="step-item"><span class="step-num">1</span><span>${opts.showNfc ? 'Scan QR atau Tap NFC HP' : 'Scan QR pakai kamera HP'}</span></div>
              <div class="step-item"><span class="step-num">2</span><span>Pilih menu &amp; catatan rasa</span></div>
              <div class="step-item"><span class="step-num">3</span><span>Bayar QRIS / di kasir</span></div>
            </div>
            <div class="card-foot">
              <span class="card-foot-brand">${BRAND_MARK} ${esc(brand)}</span>
              <span class="pay-note">Tanpa install aplikasi</span>
            </div>
          </article>
        `,
          )
          .join('')}
      </div>
    </section>
  `,
          )
          .join('')

  const pageSize = size === '10x5' ? 'A4 landscape' : 'A4 portrait'

  return `<!doctype html>
<html lang="id">
<head>
  <meta charset="utf-8" />
  <title>Akrilik QR Meja — ${esc(outlet)}</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Instrument+Sans:wght@400;500;600;700&family=Instrument+Serif:wght@400&family=JetBrains+Mono:wght@500;600&display=swap" rel="stylesheet" />
  <style>
    @page { size: ${pageSize}; margin: 0; }
    *, *::before, *::after { box-sizing: border-box; }
    html, body {
      margin: 0;
      padding: 0;
      background: #fff;
      font-family: 'Instrument Sans', 'Plus Jakarta Sans', system-ui, -apple-system, sans-serif;
      color: #1F1B16;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .sheet {
      display: flex;
      flex-direction: column;
      background: #fff;
      page-break-after: always;
      overflow: hidden;
    }
    .sheet.landscape-10x5 { width: 297mm; height: 210mm; padding: 13mm 24mm 11mm; }
    .sheet.portrait-a6 { width: 210mm; height: 297mm; padding: 11mm 11mm 10mm; }
    .sheet:last-of-type { page-break-after: auto; }
    .sheet-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding-bottom: 6px;
      margin-bottom: 10px;
      border-bottom: 1px dashed rgba(31, 27, 22, 0.2);
      font-size: 10px;
      color: #7B7266;
      flex: none;
    }
    .sheet-head strong { color: #1F1B16; font-weight: 600; }

    /* 10x5 cm */
    .grid-10x5 {
      display: grid;
      grid-template-columns: repeat(2, 100mm);
      grid-template-rows: repeat(3, 50mm);
      justify-content: space-between;
      align-content: space-between;
      flex: 1;
    }
    .card-10x5 {
      position: relative;
      width: 100mm;
      height: 50mm;
      border-radius: 3.5mm;
      padding: 3.4mm 3.8mm;
      display: grid;
      grid-template-columns: 1fr 37mm;
      gap: 3.5mm;
      align-items: center;
      border: 0.4mm dashed rgba(31, 27, 22, 0.32);
      overflow: hidden;
    }
    .card-10x5::before {
      content: "";
      position: absolute;
      inset: 1.5mm;
      border-radius: 2.3mm;
      pointer-events: none;
    }
    .c10-left {
      display: flex;
      flex-direction: column;
      height: 100%;
      justify-content: space-between;
      position: relative;
      z-index: 1;
      min-width: 0;
    }
    .c10-top { display: flex; align-items: flex-start; justify-content: space-between; gap: 4px; }
    .c10-kicker {
      font-family: 'JetBrains Mono', ui-monospace, monospace;
      font-size: 6.8px;
      font-weight: 600;
      letter-spacing: 0.06em;
      text-transform: uppercase;
    }
    .c10-outlet {
      font-size: 8.8px;
      font-weight: 700;
      line-height: 1.15;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      max-width: 37mm;
    }
    .c10-mid { display: flex; align-items: center; justify-content: space-between; gap: 6px; margin: 1mm 0; }
    .c10-heading {
      font-family: 'Instrument Serif', Georgia, serif;
      font-size: 16.5px;
      line-height: 1.02;
      margin: 0;
      font-weight: 400;
    }
    .c10-pill {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      padding: 3px 9px;
      border-radius: 999px;
      font-family: 'JetBrains Mono', ui-monospace, monospace;
      font-size: 10.5px;
      font-weight: 600;
      letter-spacing: 0.04em;
      white-space: nowrap;
      flex: none;
    }
    .c10-steps { font-size: 7.4px; line-height: 1.28; font-weight: 500; opacity: 0.9; }
    .c10-foot {
      padding-top: 1.8mm;
      border-top: 1px solid;
      display: flex;
      align-items: center;
      justify-content: space-between;
      font-size: 7px;
      gap: 4px;
    }
    .c10-right {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 1.3mm;
      position: relative;
      z-index: 1;
    }
    .c10-qr-wrap {
      width: 35.5mm;
      height: 35.5mm;
      padding: 2mm;
      border-radius: 2.8mm;
      border: 1.2px solid;
      display: grid;
      place-items: center;
      background: #fff;
    }
    .c10-qr-wrap svg { width: 100%; height: 100%; display: block; }
    .c10-qr-cap {
      font-family: 'JetBrains Mono', ui-monospace, monospace;
      font-size: 6.8px;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      max-width: 37mm;
    }

    /* A6 */
    .acrylic-grid {
      display: grid;
      grid-template-columns: repeat(2, 91mm);
      grid-template-rows: repeat(2, 132mm);
      justify-content: space-between;
      align-content: space-between;
      flex: 1;
    }
    .acrylic-card {
      position: relative;
      width: 91mm;
      height: 132mm;
      border-radius: 6mm;
      padding: 6.5mm 6mm 5.5mm;
      display: flex;
      flex-direction: column;
      align-items: center;
      text-align: center;
      border: 0.4mm dashed rgba(31, 27, 22, 0.28);
      overflow: hidden;
    }
    .acrylic-card::before {
      content: "";
      position: absolute;
      inset: 2.2mm;
      border-radius: 4.2mm;
      pointer-events: none;
    }

    /* Themes */
    .theme-cream .card-10x5, .theme-cream .acrylic-card { background: #FDFBF7; color: #1F1B16; }
    .theme-cream .card-10x5::before, .theme-cream .acrylic-card::before { border: 0.35mm solid rgba(22, 101, 52, 0.22); }
    .theme-cream .c10-kicker, .theme-cream .card-kicker { color: #166534; }
    .theme-cream .c10-pill, .theme-cream .table-pill { background: #166534; color: #FDFBF7; }
    .theme-cream .nfc-badge { background: #E9F3EC; color: #14532D; border-color: rgba(22, 101, 52, 0.25); }
    .theme-cream .c10-qr-wrap, .theme-cream .qr-wrap { background: #FFFFFF; border-color: rgba(31, 27, 22, 0.16); }
    .theme-cream .c10-qr-cap, .theme-cream .qr-caption { color: #5E554A; }
    .theme-cream .step-num { background: #1F1B16; color: #FDFBF7; }
    .theme-cream .c10-foot, .theme-cream .card-foot { border-top-color: rgba(31, 27, 22, 0.12); color: #5E554A; }

    .theme-dark .card-10x5, .theme-dark .acrylic-card { background: #181512; color: #FDFBF7; }
    .theme-dark .card-10x5::before, .theme-dark .acrylic-card::before { border: 0.35mm solid rgba(229, 193, 123, 0.38); }
    .theme-dark .c10-kicker, .theme-dark .card-kicker { color: #E5C17B; }
    .theme-dark .c10-outlet, .theme-dark .outlet-name { color: #FDFBF7; }
    .theme-dark .c10-pill, .theme-dark .table-pill { background: #E5C17B; color: #181512; }
    .theme-dark .nfc-badge { background: rgba(229, 193, 123, 0.14); color: #F4DDB0; border-color: rgba(229, 193, 123, 0.32); }
    .theme-dark .c10-qr-wrap, .theme-dark .qr-wrap { background: #FFFFFF; border-color: #E5C17B; }
    .theme-dark .c10-qr-cap, .theme-dark .qr-caption { color: #D2C9BC; }
    .theme-dark .c10-steps, .theme-dark .step-item { color: #E8E1D5; }
    .theme-dark .step-num { background: #E5C17B; color: #181512; }
    .theme-dark .c10-foot, .theme-dark .card-foot { border-top-color: rgba(253, 251, 247, 0.14); color: #A99F92; }

    .theme-clean .card-10x5, .theme-clean .acrylic-card { background: #FFFFFF; color: #111827; }
    .theme-clean .card-10x5::before, .theme-clean .acrylic-card::before { border: 0.35mm solid rgba(17, 24, 39, 0.16); }
    .theme-clean .c10-kicker, .theme-clean .card-kicker { color: #166534; }
    .theme-clean .c10-pill, .theme-clean .table-pill { background: #111827; color: #FFFFFF; }
    .theme-clean .nfc-badge { background: #F3F4F6; color: #111827; border-color: #D1D5DB; }
    .theme-clean .c10-qr-wrap, .theme-clean .qr-wrap { background: #FFFFFF; border-color: #111827; }
    .theme-clean .c10-qr-cap, .theme-clean .qr-caption { color: #6B7280; }
    .theme-clean .step-num { background: #166534; color: #FFFFFF; }
    .theme-clean .c10-foot, .theme-clean .card-foot { border-top-color: #E5E7EB; color: #6B7280; }

    .card-top {
      width: 100%;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 4px;
      margin-bottom: 3.5mm;
      text-align: left;
      position: relative;
      z-index: 1;
    }
    .outlet-name { font-size: 10.5px; font-weight: 700; letter-spacing: -0.01em; line-height: 1.1; }
    .card-kicker {
      font-family: 'JetBrains Mono', ui-monospace, monospace;
      font-size: 8.5px;
      font-weight: 600;
      letter-spacing: 0.06em;
      text-transform: uppercase;
    }
    .nfc-badge {
      display: inline-flex;
      align-items: center;
      gap: 3.5px;
      padding: 2px 6px;
      border-radius: 999px;
      border: 1px solid transparent;
      font-size: 7.5px;
      font-weight: 600;
      white-space: nowrap;
      flex: none;
    }
    .card-heading {
      font-family: 'Instrument Serif', Georgia, serif;
      font-size: 23px;
      line-height: 1.05;
      margin: 0 0 2.5mm;
      font-weight: 400;
      position: relative;
      z-index: 1;
    }
    .table-pill {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      padding: 3.5px 14px;
      border-radius: 999px;
      font-family: 'JetBrains Mono', ui-monospace, monospace;
      font-size: 13px;
      font-weight: 600;
      letter-spacing: 0.05em;
      margin-bottom: 4mm;
      position: relative;
      z-index: 1;
    }
    .qr-wrap {
      width: 46mm;
      height: 46mm;
      padding: 3mm;
      border-radius: 4mm;
      border: 1.5px solid;
      display: grid;
      place-items: center;
      box-shadow: 0 4px 12px rgba(0, 0, 0, 0.06);
      position: relative;
      z-index: 1;
    }
    .qr-wrap svg { width: 100%; height: 100%; display: block; }
    .qr-caption {
      margin-top: 2.5mm;
      font-family: 'JetBrains Mono', ui-monospace, monospace;
      font-size: 8px;
      color: #7B7266;
      position: relative;
      z-index: 1;
    }
    .steps-row {
      width: 100%;
      margin-top: 4mm;
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 4px;
      position: relative;
      z-index: 1;
    }
    .step-item {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 3px;
      font-size: 8.5px;
      line-height: 1.25;
      font-weight: 500;
    }
    .step-num {
      width: 15px;
      height: 15px;
      border-radius: 50%;
      display: grid;
      place-items: center;
      font-family: 'JetBrains Mono', ui-monospace, monospace;
      font-size: 8.5px;
      font-weight: 600;
    }
    .card-foot {
      margin-top: auto;
      width: 100%;
      padding-top: 2.5mm;
      border-top: 1px solid;
      display: flex;
      align-items: center;
      justify-content: space-between;
      font-size: 8px;
      position: relative;
      z-index: 1;
    }
    .card-foot-brand { display: inline-flex; align-items: center; gap: 4px; font-weight: 600; }
    .pay-note { font-family: 'JetBrains Mono', ui-monospace, monospace; font-size: 7px; }
  </style>
</head>
<body class="theme-${opts.theme}">
  ${sheets}
</body>
</html>`
}

/** Cetak lembar akrilik QR meja ukuran A4 lewat iframe tersembunyi (tanpa terganggu aturan cetak struk 58mm). */
export async function printAcrylicTableSheet(
  labels: string[],
  linkOf: (label: string) => string,
  opts: AcrylicPrintOptions,
): Promise<void> {
  const { default: QRCode } = await import('qrcode')
  const cards: AcrylicCardInput[] = await Promise.all(
    labels.map(async (label) => ({
      label,
      qrSvg: await QRCode.toString(linkOf(label), {
        type: 'svg',
        margin: 1,
        errorCorrectionLevel: 'M',
      }),
    })),
  )

  const frame = document.createElement('iframe')
  frame.setAttribute('aria-hidden', 'true')
  frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden'
  document.body.appendChild(frame)
  const doc = frame.contentDocument!
  doc.open()
  doc.write(buildAcrylicSheetHtml(cards, opts))
  doc.close()

  try {
    await doc.fonts?.ready
  } catch {
    /* abaikan bila fonts API tidak tersedia */
  }

  const done = () => setTimeout(() => frame.remove(), 1000)
  frame.contentWindow!.onafterprint = done
  setTimeout(() => {
    frame.contentWindow!.focus()
    frame.contentWindow!.print()
    setTimeout(() => frame.remove(), 60_000)
  }, 150)
}
