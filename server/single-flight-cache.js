/**
 * Cache in-memory berkapasitas terbatas (LRU) + Single-Flight deduplication + Stale-While-Revalidate.
 * Mencegah cache stampede saat 15.000+ pembeli mengakses katalog secara bersamaan.
 */
export function createSingleFlightCache({
  freshTtlMs = 60_000,
  staleTtlMs = 300_000,
  negativeTtlMs = 10_000,
  maxEntries = 500,
} = {}) {
  const store = new Map()
  const inflight = new Map()

  function setBounded(key, entry) {
    if (store.has(key)) store.delete(key)
    while (store.size >= maxEntries) {
      const oldest = store.keys().next().value
      if (oldest === undefined) break
      store.delete(oldest)
    }
    store.set(key, entry)
  }

  function runLoader(key, loader) {
    const existing = inflight.get(key)
    if (existing) return existing
    const p = Promise.resolve()
      .then(loader)
      .then((res) => {
        if (res && res.cacheable !== false) {
          setBounded(key, { at: Date.now(), status: res.status ?? 200, payload: res.payload, negative: Boolean(res.negative) })
        }
        return res
      })
      .finally(() => {
        inflight.delete(key)
      })
    inflight.set(key, p)
    return p
  }

  async function getOrLoad(key, loader, now = Date.now()) {
    const cached = store.get(key)
    if (cached) {
      const age = now - cached.at
      const ttl = cached.negative ? negativeTtlMs : freshTtlMs
      if (age < ttl) {
        // Touch untuk LRU
        store.delete(key)
        store.set(key, cached)
        return { status: cached.status, payload: cached.payload, cacheState: 'HIT' }
      }
      if (!cached.negative && age < staleTtlMs) {
        void runLoader(key, loader).catch(() => {})
        return { status: cached.status, payload: cached.payload, cacheState: 'STALE' }
      }
    }
    const res = await runLoader(key, loader)
    return { status: res.status ?? 200, payload: res.payload, cacheState: 'MISS' }
  }

  return {
    getOrLoad,
    clear: () => {
      store.clear()
      inflight.clear()
    },
    size: () => store.size,
  }
}
