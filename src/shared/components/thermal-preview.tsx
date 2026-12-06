import { useEffect, useState } from 'react'
import QRCode from 'qrcode'
import type { PreviewLine } from '@shared/lib/print-preview'
import { getLogoPct } from '@shared/lib/print'
import { logoAt, logoUrlAt, paperDots } from '@shared/lib/receipt-logo'

/**
 * Kertas thermal tiruan. Isinya dibaca dari perintah ESC/POS yang sama dengan yang dikirim ke printer,
 * jadi yang tampil di sini adalah isi cetakan sebenarnya (kolom, rata, tebal, ukuran, dan karakter yang didukung).
 */
export function ThermalPaper({ lines, chars, logo, logoPct = getLogoPct() }: { lines: PreviewLine[]; chars: number; logo?: string; logoPct?: number }) {
  // lebar logo di pratinjau = lebar cetak sebenarnya dibanding lebar kertas
  const px = logoAt(logo, logoPct, chars)
  const logoWidth = px ? `${(px.width / paperDots(chars)) * 100}%` : '70%'
  return (
    <div role="img" aria-label="Pratinjau cetakan printer thermal" className="mx-auto w-fit max-w-full overflow-x-auto rounded-sm bg-white px-4 py-3 sm:py-5 text-black shadow-md ring-1 ring-black/10">
      <div className="font-mono text-[11px] leading-[1.45]" style={{ width: `${chars}ch` }}>
        {lines.map((l, i) =>
          l.kind === 'cut' ? null : l.kind === 'text' ? (
            <div key={i} className={`whitespace-pre ${l.underline ? 'underline' : ''}`} style={{ fontWeight: l.bold ? 700 : 400, fontSize: l.scale > 1 ? `${l.scale * 11}px` : undefined, lineHeight: l.scale > 1 ? 1.2 : undefined }}>
              {l.invert ? <span className="bg-black text-white">{l.text}</span> : l.text || ' '}
            </div>
          ) : l.kind === 'image' && logo ? (
            <img key={i} src={logoUrlAt(logo, logoPct, chars) ?? logo} alt="Logo toko" style={{ width: logoWidth }} className="mx-auto mb-2 transition-[width] duration-300 [image-rendering:pixelated]" />
          ) : l.kind === 'qrcode' && l.value ? (
            <QrImg key={i} value={l.value} />
          ) : (
            <div key={i} className="my-2 grid h-16 place-items-center border border-dashed border-black/50 text-[10px] text-black/60">
              {l.kind === 'qrcode' ? 'QR code' : 'Barcode'}
            </div>
          ),
        )}
      </div>
    </div>
  )
}

function QrImg({ value }: { value: string }) {
  const [src, setSrc] = useState('')
  useEffect(() => {
    void QRCode.toDataURL(value, { margin: 0, width: 160 }).then(setSrc)
  }, [value])
  return src ? <img src={src} alt="QR" className="mx-auto my-1 w-[40%] [image-rendering:pixelated]" /> : <div className="mx-auto my-1 aspect-square w-[40%] bg-black/5" />
}
