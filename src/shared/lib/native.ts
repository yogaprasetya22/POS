import { Capacitor } from '@capacitor/core'

export function isNativeAndroid(): boolean {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android'
}

export async function initNativeApp(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return
  try {
    const { StatusBar, Style } = await import('@capacitor/status-bar')
    await StatusBar.setOverlaysWebView({ overlay: false })
    await StatusBar.setStyle({ style: Style.Light })
    await StatusBar.setBackgroundColor({ color: '#faf9f7' })
  } catch {
    // Abaikan jika plugin tidak tersedia di versi webview tertentu
  }
}

/**
 * Dengarkan perubahan status jaringan (mendukung browser & Capacitor Android).
 */
export function subscribeNetworkChange(onChange: (connected: boolean) => void): () => void {
  const on = () => onChange(true)
  const off = () => onChange(false)
  if (typeof window !== 'undefined') {
    window.addEventListener('online', on)
    window.addEventListener('offline', off)
  }

  let removeCapListener: (() => Promise<void>) | null = null
  if (Capacitor.isNativePlatform()) {
    void import('@capacitor/network').then(async ({ Network }) => {
      try {
        const current = await Network.getStatus()
        onChange(current.connected)
        const handle = await Network.addListener('networkStatusChange', (s) => onChange(s.connected))
        removeCapListener = () => handle.remove()
      } catch {
        // Fallback ke event browser saja
      }
    })
  }

  return () => {
    if (typeof window !== 'undefined') {
      window.removeEventListener('online', on)
      window.removeEventListener('offline', off)
    }
    if (removeCapListener) void removeCapListener()
  }
}
