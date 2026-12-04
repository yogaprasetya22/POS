import { Capacitor, CapacitorHttp } from '@capacitor/core'

/**
 * Resolves `/api/...` paths. On web/Vercel (default), `VITE_API_BASE_URL` is empty so relative paths
 * stay same-origin. On native wrappers (Capacitor Android), set `VITE_API_BASE_URL` to your deployed backend URL.
 */
export function resolveApiUrl(path: string, baseUrl: string | undefined = import.meta.env.VITE_API_BASE_URL): string {
  const base = String(baseUrl ?? '').trim().replace(/\/+$/, '')
  if (!base || /^https?:\/\//i.test(path)) return path
  return `${base}${path.startsWith('/') ? '' : '/'}${path}`
}

export const apiUrl = (path: string): string => resolveApiUrl(path)

/**
 * Fetch yang ramah Android Capacitor: pada platform native memakai `CapacitorHttp` (lapisan HTTP Java native)
 * sehingga bebas blokir CORS WebView/preflight saat memanggil backend Vercel atau aset lintas origin.
 */
export async function appFetch(path: string, init?: RequestInit): Promise<Response> {
  const url = apiUrl(path)
  if (!Capacitor.isNativePlatform() || !/^https?:\/\//i.test(url)) {
    return fetch(url, init)
  }

  const headers: Record<string, string> = {}
  if (init?.headers) {
    if (init.headers instanceof Headers) {
      init.headers.forEach((v, k) => {
        headers[k] = v
      })
    } else if (Array.isArray(init.headers)) {
      for (const [k, v] of init.headers) headers[k] = v
    } else {
      Object.assign(headers, init.headers)
    }
  }

  let data: unknown = undefined
  if (typeof init?.body === 'string') {
    const ct = Object.entries(headers).find(([k]) => k.toLowerCase() === 'content-type')?.[1] ?? ''
    if (ct.includes('application/json')) {
      try {
        data = JSON.parse(init.body)
      } catch {
        data = init.body
      }
    } else {
      data = init.body
    }
  } else if (init?.body !== undefined) {
    data = init.body
  }

  const res = await CapacitorHttp.request({
    url,
    method: init?.method ?? 'GET',
    headers,
    data,
    connectTimeout: 15_000,
    readTimeout: 25_000,
  })

  const rawText = typeof res.data === 'string' ? res.data : JSON.stringify(res.data ?? null)
  return {
    ok: res.status >= 200 && res.status < 300,
    status: res.status,
    headers: new Headers(res.headers),
    json: async () => (typeof res.data === 'string' ? JSON.parse(res.data) : res.data),
    text: async () => rawText,
  } as Response
}
