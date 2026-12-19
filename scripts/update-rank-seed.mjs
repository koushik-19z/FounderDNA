// Refresh the offline ICARM seed embedded in public/qtrace.html.
// Usage: node scripts/update-rank-seed.mjs [database.json]
// Without a file, the live ICARM feed is fetched. With a file, its mtime is the feed time.
import { readFileSync, statSync, writeFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { rankFeed, summarizeRanks } from '../server/qtrace-ranks.mjs'

const root = new URL('..', import.meta.url)
const pagePath = new URL('public/qtrace.html', root)
const readmePath = new URL('README.md', root)
const stamp = date => date.toISOString().replace(/\.\d+Z$/, 'Z')

const file = process.argv[2]
const feed = file
  ? { at: stamp(statSync(file).mtime), rows: summarizeRanks(JSON.parse(readFileSync(file, 'utf8'))) }
  : { ...(await rankFeed()) }
feed.at = stamp(new Date(feed.at))

const page = readFileSync(pagePath, 'utf8')
const pattern = /(<script type="application\/octet-stream" id="rank-payload">)([^<]+)(<\/script>)/
const current = page.match(pattern)
if (!current) throw Error('rank-payload not found in public/qtrace.html')
const payload = gzipSync(JSON.stringify(feed), { level: 9 }).toString('base64')
writeFileSync(pagePath, page.replace(pattern, (_, open, __, close) => open + payload + close))

const day = feed.at.slice(0, 10)
const readme = readFileSync(readmePath, 'utf8')
writeFileSync(readmePath, readme.replace(/embedded \d{4}-\d\d-\d\d fallback/, `embedded ${day} fallback`))

console.log(`rank seed: ${feed.rows.length} curves at ${feed.at}`)
