/**
 * Rate limiter O(1) berkapasitas terbatas (LRU) agar lonjakan 15.000+ IP unik
 * tidak menyebabkan scan Map O(N^2) atau kebocoran memori di instance serverless.
 */
export function createRateLimiter({ windowMs = 60_000, maxKeys = 5000 } = {}) {
  const hits = new Map()

  function check(key, max, now = Date.now()) {
    let list = hits.get(key)
    if (list) {
      let firstValid = 0
      while (firstValid < list.length && now - list[firstValid] >= windowMs) firstValid++
      if (firstValid > 0) list = list.slice(firstValid)
      hits.delete(key)
    } else {
      list = []
      while (hits.size >= maxKeys) {
        const oldestKey = hits.keys().next().value
        if (oldestKey === undefined) break
        hits.delete(oldestKey)
      }
    }
    list.push(now)
    hits.set(key, list)
    return list.length > max
  }

  check.size = () => hits.size
  check.clear = () => hits.clear()
  return check
}
