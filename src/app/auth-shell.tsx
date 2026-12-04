import { Capacitor } from '@capacitor/core'
import { useLandingTheme } from '@shared/lib/landing-theme'
import { ArrowLeft } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { PosLogo } from '@shared/components/pos-logo'

const APP_NAME = import.meta.env.VITE_APP_NAME || 'Rasco'

const LINES = [
  ['Kasir & laci kas', '1'],
  ['Pesan lewat QR meja', '1'],
  ['Layar dapur', '1'],
  ['Stok dari resep', '1'],
] as const

/** Struk thermal yang dirender kode: ciri Rasco di halaman masuk/daftar (desktop). */
function ReceiptCard() {
  return (
    <div className="w-[320px] bg-[#fdfbf7] px-4 sm:px-6 pt-6 pb-8 font-mono text-[13px] leading-6 text-[#1c1a17] shadow-[0_8px_24px_rgba(28,26,23,0.10)] [clip-path:polygon(0_0,100%_0,100%_calc(100%-8px),95%_100%,90%_calc(100%-8px),85%_100%,80%_calc(100%-8px),75%_100%,70%_calc(100%-8px),65%_100%,60%_calc(100%-8px),55%_100%,50%_calc(100%-8px),45%_100%,40%_calc(100%-8px),35%_100%,30%_calc(100%-8px),25%_100%,20%_calc(100%-8px),15%_100%,10%_calc(100%-8px),5%_100%,0_calc(100%-8px))]">
      <p className="text-center font-medium">{APP_NAME.toUpperCase()}</p>
      <p className="text-center text-[#6b645b]">kasir · dapur · stok</p>
      <p className="my-3 border-t border-dashed border-[#1c1a17]/30" />
      {LINES.map(([item, v]) => (
        <p key={item} className="flex justify-between gap-3">
          <span>{item}</span>
          <span className="text-[#6b645b]">{v}</span>
        </p>
      ))}
      <p className="my-3 border-t border-dashed border-[#1c1a17]/30" />
      <p className="flex justify-between font-medium">
        <span>Uji coba</span>
        <span>14 hari</span>
      </p>
      <p className="flex justify-between">
        <span>Komisi transaksi</span>
        <span>0%</span>
      </p>
      <p className="mt-4 text-center text-[#6b645b]">terima kasih</p>
    </div>
  )
}

/** Bingkai halaman masuk/daftar. HP: satu kolom, formulir langsung terlihat. Desktop: formulir + struk. */
export function AuthShell({ children }: { children: ReactNode }) {
  useLandingTheme()
  const isNative = Capacitor.isNativePlatform()
  return (
    <div className="grid min-h-dvh bg-background lg:grid-cols-[1fr_1fr]">
      <div className="flex flex-col">
        <header className="flex h-14 items-center justify-between px-4 sm:h-16 sm:px-8">
          {isNative ? (
            <PosLogo size="sm" />
          ) : (
            <Link to="/" aria-label={`${APP_NAME}, beranda`}>
              <PosLogo size="sm" />
            </Link>
          )}
          {!isNative && (
            <Link to="/" className="inline-flex h-10 items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground">
              <ArrowLeft className="size-4" aria-hidden /> Beranda
            </Link>
          )}
        </header>
        <main className="flex flex-1 justify-center px-4 pt-8 pb-12 sm:items-center sm:px-8 sm:pt-0">
          <div className="w-full max-w-sm">{children}</div>
        </main>
      </div>

      <aside className="hidden items-center justify-center border-l bg-muted lg:flex">
        <ReceiptCard />
      </aside>
    </div>
  )
}

/** Kolom isian dengan label terlihat (placeholder saja mudah hilang saat mengetik di HP). */
export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="grid gap-1.5 text-sm">
      <span className="text-muted-foreground">{label}</span>
      {children}
    </label>
  )
}
