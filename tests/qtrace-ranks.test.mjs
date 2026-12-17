import { expect, test } from 'vitest'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { summarizeRanks } from '../server/qtrace-ranks.mjs'

function sample(id, key, rank) {
  return { id, curve_key:key, rank_lower_bound:rank, points:Array(rank).fill([]),
    created_at:'2026-10-15 17:27:56', submitter:'example' }
}
test('deduplicates rational isomorphism classes and keeps the stronger bound', () => {
  const curves = [sample(0,'a',0),sample(12,'b',2),sample(7,'b',3),sample(1,'c',3)]
  expect(summarizeRanks({count:4,curves},1).map(r=>r[0])).toEqual([1,7,0])
})
test('rejects truncated feeds, duplicate IDs and inconsistent witness counts', () => {
  const row = sample(1,'a',2)
  expect(()=>summarizeRanks({count:1,curves:[row]})).toThrow()
  expect(()=>summarizeRanks({count:2,curves:[row]},1)).toThrow()
  expect(()=>summarizeRanks({count:2,curves:[row,row]},1)).toThrow()
  expect(()=>summarizeRanks({count:1,curves:[{...row,points:[]}]},1)).toThrow()
})
test('offline seed is readable, unique and sorted by certified lower bound', () => {
  const html = readFileSync('public/qtrace.html','utf8')
  const packed = html.match(/id="rank-payload">([^<]+)/)[1]
  const { rows } = JSON.parse(gunzipSync(Buffer.from(packed,'base64')))
  expect(rows.length).toBeGreaterThanOrEqual(9059)
  expect(new Set(rows.map(r=>r[0])).size).toBe(rows.length)
  expect(rows.every((r,i)=>!i || rows[i-1][1]>=r[1])).toBe(true)
  expect(rows.find(r=>r[0]===4239)[1]).toBeGreaterThanOrEqual(32)
})
