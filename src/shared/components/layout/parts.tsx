import { KeyRound, Lock, LogOut, MonitorSmartphone, RefreshCw, WifiOff } from 'lucide-react'
import { BindDeviceDialog } from '@shared/components/bind-device-dialog'
import { getDevice, lockDevice } from '@shared/lib/device-binding'
import { MyProfileDialog } from '@shared/components/switch-user'
import { forgetAccount } from '@shared/lib/device-accounts'
import { discardOfflineOrder, retryOfflineOrder, useOfflineQueue } from '@shared/lib/offline-queue'
import { useAssetSyncStatus } from '@shared/lib/asset-cache'
import { subscribeNetworkChange } from '@shared/lib/native'
import { LanguageMenu } from './language-menu'
import { useEffect, useState } from 'react'
import { Avatar, AvatarFallback } from '@shared/components/ui/avatar'
import { Button } from '@shared/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@shared/components/ui/dropdown-menu'
import { displayName, type Staff } from '@shared/lib/auth'
import { planDaysLeft } from '@shared/lib/store-config'
import { supabase } from '@shared/lib/supabase'
import { ROLE_LABEL, type StoreConfig } from '@shared/types/contracts'

export const roleLabel = (s: Staff) => (s.role ? ROLE_LABEL[s.role] : 'Super Admin')

export function useOnline() {
  const [online, setOnline] = useState(() => (typeof navigator === 'undefined' ? true : navigator.onLine !== false))
  useEffect(() => subscribeNetworkChange(setOnline), [])
  return online
}

export function Clock() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 30_000)
    return () => clearInterval(t)
  }, [])
  return (
    <span className="hidden whitespace-nowrap text-sm text-muted-foreground lg:block">
      {now.toLocaleString('id-ID', { timeZone: 'Asia/Jakarta', weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
    </span>
  )
}

/** Banner offline, antrean sync perangkat, dan masa langganan; dipasang di bawah header kedua layout. */
export function StatusBanners({ staff, config }: { staff: Staff; config: StoreConfig | null }) {
  const online = useOnline()
  const daysLeft = planDaysLeft(config)
  const { entries, syncing, pendingCount, failedCount, syncNow } = useOfflineQueue(staff.role ? staff.storeId : null)
  const assetSync = useAssetSyncStatus()
  const firstFailed = entries.find((e) => e.status === 'failed')

  return (
    <>
      {/* Unduhan foto untuk mode offline berjalan diam-diam; banner hanya bila selesai tapi ada yang belum tersimpan */}
      {online && !assetSync.downloading && assetSync.total > 0 && assetSync.cached < assetSync.total ? (
        <p role="status" className="bg-muted px-4 py-1.5 text-center text-xs text-muted-foreground print:hidden">
          {assetSync.total - assetSync.cached} foto belum tersimpan untuk mode offline. Akan dicoba lagi otomatis.
        </p>
      ) : null}
      {!online && (
        <p role="status" className="flex flex-wrap items-center justify-center gap-2 bg-amber-100 px-4 py-2 text-center text-sm text-amber-950 print:hidden dark:bg-amber-500/20 dark:text-amber-100">
          <WifiOff className="size-4 shrink-0" aria-hidden />
          <span>
            Tidak ada internet. Kasir tetap bisa mencatat pesanan &amp; bayar (Tunai / EDC / QRIS statis); data akan otomatis tersinkronkan saat online.
          </span>
        </p>
      )}
      {(pendingCount > 0 || failedCount > 0) && (
        <div
          role="status"
          className={`flex flex-wrap items-center justify-center gap-2 px-4 py-2 text-center text-sm print:hidden ${
            failedCount > 0
              ? 'bg-destructive/15 text-destructive'
              : 'bg-sky-100 text-sky-950 dark:bg-sky-500/20 dark:text-sky-100'
          }`}
        >
          <span>
            {syncing
              ? `Menyinkronkan ${pendingCount} transaksi offline ke server...`
              : failedCount > 0
                ? `${failedCount} transaksi offline gagal sync${firstFailed?.lastError ? `: ${firstFailed.lastError}` : ''}${pendingCount > 0 ? ` (${pendingCount} menunggu)` : ''}`
                : `${pendingCount} transaksi tersimpan offline di perangkat, menunggu internet untuk sync.`}
          </span>
          {online && !syncing && (
            <>
              {pendingCount > 0 && (
                <Button size="sm" variant="outline" className="h-7 gap-1 px-2.5 text-xs" onClick={() => void syncNow()}>
                  <RefreshCw className="size-3.5" aria-hidden /> Sync sekarang
                </Button>
              )}
              {firstFailed && (
                <>
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-7 px-2.5 text-xs"
                    onClick={async () => {
                      await retryOfflineOrder(firstFailed.id)
                      void syncNow()
                    }}
                  >
                    Coba lagi
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-7 px-2 text-xs text-destructive hover:text-destructive"
                    onClick={() => void discardOfflineOrder(firstFailed.id)}
                  >
                    Hapus
                  </Button>
                </>
              )}
            </>
          )}
        </div>
      )}
      {daysLeft !== null && daysLeft <= 7 && staff.role && (
        <p role="status" className={`px-4 py-2 text-center text-sm print:hidden ${daysLeft < 0 ? 'bg-destructive text-white' : 'bg-primary/10'}`}>
          {daysLeft < 0
            ? 'Langganan toko sudah berakhir. Pesanan dan pembayaran baru ditolak sampai diperpanjang.'
            : `Masa ${config?.plan === 'trial' ? 'uji coba' : 'langganan'} tersisa ${daysLeft} hari.`}
        </p>
      )}
    </>
  )
}

export function AccountMenu({ staff }: { staff: Staff }) {
  const [dialog, setDialog] = useState<'bind' | 'me' | null>(null)
  const who = displayName(staff)
  // Perangkat kasir terikat: ganti orang = kunci layar -> layar PIN (perangkat tetap terikat)
  const bound = Boolean(getDevice()) && Boolean(staff.role)
  return (
    <>
    {bound && (
      <Button variant="outline" className="h-10 gap-1.5 px-3" onClick={() => void lockDevice()} title="Kunci layar. Kasir berikutnya masuk dengan PIN.">
        <Lock className="size-4" /> <span className="hidden sm:inline">Kunci / Ganti kasir</span>
      </Button>
    )}
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button variant="ghost" className="h-auto gap-2 rounded-lg py-1 pr-3 pl-1" aria-label="Menu akun" />}>
        <Avatar className="size-8">
          <AvatarFallback className="bg-accent text-sm font-semibold text-accent-foreground">{(who[0] ?? '?').toUpperCase()}</AvatarFallback>
        </Avatar>
        <span className="hidden text-left leading-tight sm:block">
          <span className="block max-w-36 truncate text-sm font-medium">{who}</span>
          <span className="block text-xs font-normal text-muted-foreground">{roleLabel(staff)}</span>
        </span>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuGroup>
          <DropdownMenuLabel>
            <span className="block truncate text-sm font-medium text-foreground">{who}</span>
            {staff.name && <span className="block truncate">{staff.email}</span>}
            <span className="block">{staff.storeName ?? 'Super Admin'} · {roleLabel(staff)}</span>
          </DropdownMenuLabel>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        {staff.role && (
          <>
            {bound ? (
              <DropdownMenuItem className="min-h-11 text-base" onClick={() => void lockDevice()}>
                <Lock /> Kunci layar / Ganti kasir
              </DropdownMenuItem>
            ) : (staff.role === 'owner' || staff.role === 'manager') ? (
              <DropdownMenuItem className="min-h-11 text-base" onClick={() => setDialog('bind')}>
                <MonitorSmartphone /> Jadikan perangkat kasir
              </DropdownMenuItem>
            ) : null}
            <DropdownMenuItem className="min-h-11 text-base" onClick={() => setDialog('me')}>
              <KeyRound /> Nama & PIN saya
            </DropdownMenuItem>
          </>
        )}
        <LanguageMenu />
        <DropdownMenuItem
          className="min-h-11 text-destructive focus:text-destructive"
          onClick={() => {
            if (bound) return void lockDevice() // perangkat kasir: keluar = kunci, binding tetap
            // keluar penuh: akun ini juga dilupakan dari daftar "Ganti orang" di perangkat ini
            forgetAccount(staff.userId)
            void supabase.auth.signOut()
          }}
        >
          <LogOut /> {bound ? 'Keluar (kunci layar)' : 'Keluar'}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
    {dialog === 'bind' && <BindDeviceDialog onClose={() => setDialog(null)} />}
    <MyProfileDialog open={dialog === 'me'} onOpenChange={(v) => setDialog(v ? 'me' : null)} staff={staff} />
    </>
  )
}
