
## QTrace research leaderboard

Open QTrace at `/qtrace/` from the public footer. The existing Founder DNA
homepage and Vercel project root stay in place. The leaderboard uses
[whydumb/site](https://github.com/whydumb/site/tree/c6deb82dfda320f17bbc0fbca3a83c1f57642dd6)
as its base. The portable snapshot and external script live in
`public/qtrace.html` and `public/qtrace.js`. No additional environment variables are required.

Run `npm ci`, `npm run build`, then `npm run server`. Open
`http://localhost:8080/qtrace/#teams` or `/qtrace/#leaders`.
Vercel uses the existing root build and the Express function for
`GET /api/qtrace/live`. The client checks public arXiv metadata and the
curated GitHub list every five minutes while visible. Unavailable sources
fall back to stored data. Keep the allowlist in `server/qtrace.mjs`
in sync with the embedded repository catalog when updating the snapshot.

An automatic team is the complete unordered set of coauthors on a paper.
Custom teams count papers shared by at least two selected researchers.
The page is public on a public deployment. Custom teams and watchlists
are browser-local and are never submitted to the API.

### Rank lower bounds

The default QTrace view (`/qtrace/#ranks`) shows elliptic curves over Q.
`GET /api/qtrace/ranks` reads the public ICARM database, keeps the highest
certified lower bound per rational isomorphism key and returns compact
[id, lower bound, UTC registration timestamp, submitter] rows. Tied records
share a place. Periods use UTC registration days ending on the feed date.
Search and lower-bound filters preserve places within the selected period.

The board checks the feed hourly while visible, with a browser cache and
an embedded 2026-12-19 fallback. Run `npm run update:ranks` to refresh that
fallback and this date from the live feed. ICARM verifies independence. A lower bound
is not an exact rank. Discoverer, team, AI and milestone entries are a
reviewed subset in `public/qtrace-ranks.js`. Check the linked curve comments
and [Dujella's record history](https://dujella.github.io/tors/rankhist.html)
before extending them. Submitter names alone are insufficient for attribution.

This research made use of the [Elliptic Curve Rank Leaderboard](https://elliptic-rank.icarm.cloud/),
maintained by the Institute for Computer-Aided Reasoning in Mathematics
(ICARM) under NSF Grant DMS 2425401.
