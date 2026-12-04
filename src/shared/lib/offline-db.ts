const DB_NAME = 'rasco-pos-offline'
const DB_VERSION = 2
const KV_STORE = 'kv'
const OUTBOX_STORE = 'outbox'
const ASSETS_STORE = 'assets'

export type CachedAssetRecord = {
  url: string
  blob: Blob
  mime: string
  updatedAt: number
}

function openDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null)
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION)
      req.onupgradeneeded = () => {
        const db = req.result
        if (!db.objectStoreNames.contains(KV_STORE)) db.createObjectStore(KV_STORE)
        if (!db.objectStoreNames.contains(OUTBOX_STORE)) {
          const outbox = db.createObjectStore(OUTBOX_STORE, { keyPath: 'id' })
          outbox.createIndex('createdAt', 'createdAt')
        }
        if (!db.objectStoreNames.contains(ASSETS_STORE)) {
          db.createObjectStore(ASSETS_STORE, { keyPath: 'url' })
        }
      }
      req.onsuccess = () => resolve(req.result)
      req.onerror = () => resolve(null)
    } catch {
      resolve(null)
    }
  })
}

export async function idbGet<T>(key: string): Promise<T | null> {
  const db = await openDb()
  if (!db) return null
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(KV_STORE, 'readonly')
      const req = tx.objectStore(KV_STORE).get(key)
      req.onsuccess = () => resolve((req.result as T | undefined) ?? null)
      req.onerror = () => resolve(null)
    } catch {
      resolve(null)
    }
  })
}

export async function idbSet<T>(key: string, value: T): Promise<void> {
  const db = await openDb()
  if (!db) return
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(KV_STORE, 'readwrite')
      tx.objectStore(KV_STORE).put(value, key)
      tx.oncomplete = () => resolve()
      tx.onerror = () => resolve()
    } catch {
      resolve()
    }
  })
}

export async function idbDel(key: string): Promise<void> {
  const db = await openDb()
  if (!db) return
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(KV_STORE, 'readwrite')
      tx.objectStore(KV_STORE).delete(key)
      tx.oncomplete = () => resolve()
      tx.onerror = () => resolve()
    } catch {
      resolve()
    }
  })
}

export async function outboxList<T>(): Promise<T[]> {
  const db = await openDb()
  if (!db) return []
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(OUTBOX_STORE, 'readonly')
      const req = tx.objectStore(OUTBOX_STORE).index('createdAt').getAll()
      req.onsuccess = () => resolve((req.result as T[] | undefined) ?? [])
      req.onerror = () => resolve([])
    } catch {
      resolve([])
    }
  })
}

export async function outboxPut<T extends { id: string }>(item: T): Promise<void> {
  const db = await openDb()
  if (!db) return
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(OUTBOX_STORE, 'readwrite')
      tx.objectStore(OUTBOX_STORE).put(item)
      tx.oncomplete = () => resolve()
      tx.onerror = () => resolve()
    } catch {
      resolve()
    }
  })
}

export async function outboxDelete(id: string): Promise<void> {
  const db = await openDb()
  if (!db) return
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(OUTBOX_STORE, 'readwrite')
      tx.objectStore(OUTBOX_STORE).delete(id)
      tx.oncomplete = () => resolve()
      tx.onerror = () => resolve()
    } catch {
      resolve()
    }
  })
}

export async function assetGet(url: string): Promise<CachedAssetRecord | null> {
  const db = await openDb()
  if (!db) return null
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(ASSETS_STORE, 'readonly')
      const req = tx.objectStore(ASSETS_STORE).get(url)
      req.onsuccess = () => resolve((req.result as CachedAssetRecord | undefined) ?? null)
      req.onerror = () => resolve(null)
    } catch {
      resolve(null)
    }
  })
}

export async function assetPut(record: CachedAssetRecord): Promise<void> {
  const db = await openDb()
  if (!db) return
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(ASSETS_STORE, 'readwrite')
      tx.objectStore(ASSETS_STORE).put(record)
      tx.oncomplete = () => resolve()
      tx.onerror = () => resolve()
    } catch {
      resolve()
    }
  })
}

export async function assetKeys(): Promise<string[]> {
  const db = await openDb()
  if (!db) return []
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(ASSETS_STORE, 'readonly')
      const req = tx.objectStore(ASSETS_STORE).getAllKeys()
      req.onsuccess = () => resolve(((req.result as string[] | undefined) ?? []).map(String))
      req.onerror = () => resolve([])
    } catch {
      resolve([])
    }
  })
}

export function readLocalJson<T>(key: string): T | null {
  if (typeof localStorage === 'undefined') return null
  try {
    const raw = localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : null
  } catch {
    return null
  }
}

export function writeLocalJson(key: string, value: unknown): void {
  if (typeof localStorage === 'undefined') return
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // Abaikan jika quota penuh
  }
}
