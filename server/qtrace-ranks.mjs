// Compact public ICARM feed. The source owns the independence certificates.
export function summarizeRanks(db, minimum = 9000) {
  if (!Array.isArray(db?.curves) || db.count !== db.curves.length || db.count < minimum)
    throw Error('Incomplete ICARM response')
  const ids = new Set(), byKey = new Map()
  for (const row of db.curves) {
    const { id, curve_key: key, rank_lower_bound: rank, created_at: date, submitter, points } = row
    if (!Number.isSafeInteger(id) || id < 0 || ids.has(id) || typeof key !== 'string' || !key ||
        !Number.isSafeInteger(rank) || rank < 0 || !Array.isArray(points) || points.length !== rank ||
        typeof date !== 'string' || !/^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d$/.test(date) ||
        !Number.isFinite(Date.parse(date.replace(' ','T')+'Z')) || typeof submitter !== 'string')
      throw Error('Invalid ICARM record')
    ids.add(id)
    const prev = byKey.get(key)
    if (!prev || rank > prev[1] || (rank === prev[1] && date < prev[2]))
      byKey.set(key, [id, rank, date, submitter])
  }
  if (byKey.size < minimum) throw Error('Incomplete set of curves')
  return [...byKey.values()].sort((a,b) => b[1]-a[1] || a[2].localeCompare(b[2]) || a[0]-b[0])
}

let cached, pending
export async function rankFeed() {
  if (cached && Date.now() - Date.parse(cached.at) < 3600000) return cached
  if (!pending) {
    pending = (async () => {
      const res = await fetch('https://elliptic-rank.icarm.cloud/database.json', {
        headers: { 'User-Agent':'QTrace/1.0 (github.com/whydumb/FounderDNA)' },
        signal: AbortSignal.timeout(30000)
      })
      if (!res.ok) throw Error('ICARM unavailable')
      const rows = summarizeRanks(await res.json())
      cached = { at: new Date().toISOString(), rows }
      return cached
    })().finally(() => { pending = null })
  }
  return pending
}
