// QTrace public feeds. Only query the repositories in the embedded snapshot.
const repositoriesToTrack = [
  "AndrewVSutherland/EndECNF",
  "AndrewVSutherland/Magma",
  "AndrewVSutherland/ell-adic-galois-images",
  "BarinderBanwait/rank2sha",
  "DhamakedarDarsh/Mathematica-Code-and-worked-out-notebooks-for-Elliptic-Curves",
  "F-Najman/quintic-torsion",
  "F-Najman/sextic_torsion",
  "IgnasiSanchez/SymplecticCriteria",
  "JohnCremona/ecdata",
  "JohnCremona/eclib",
  "LMFDB/lmfdb",
  "MichaelStollBayreuth/Verification",
  "Nicswansonwaterloo/MaxFrobeniusConj",
  "NikolaAdzaga/TorsionRegularTriples",
  "Rakvi6893/Adelic-indices-of-elliptic-curves-with-isogeny",
  "alreadydone/mathlib",
  "BarinderBanwait/ml_rnt",
  "BarinderBanwait/quadratic_kenku_solver",
  "christellevincent/WISDE",
  "cocoxhuang/ants_xvii",
  "davidzywina/Modular",
  "davidzywina/OpenImage",
  "elliptic-curve-data/ec-data-S6",
  "gkorpal/minimal-gross",
  "isogeny-primes/quadratic-torsion",
  "jjmnewton/modularity-iqf",
  "joshabox/quarticpoints",
  "kfinnerty19/MWSieve",
  "nt-lib/mdmagma",
  "lean-forward/class-group-and-mordell-equation",
  "marin-varivoda/torsion_inf",
  "maylejacobj/CoprimeReduction",
  "maylejacobj/SmallestSurjectivePrime",
  "nt-lib/quartic-torsion",
  "rouseja/ModCrvToEC",
  "seewoo5/ML-Weierstrass"
];
async function request(url) {
  const response = await fetch(url, {
    headers: { "User-Agent": "QTrace/1.0 (github.com/whydumb/site)" },
    signal: AbortSignal.timeout(16000),
    cache: "no-store"
  });
  if (!response.ok) {
    const e = new Error(String(response.status));
    e.rateLimited = response.status === 429 || response.headers.get('x-ratelimit-remaining') === '0';
    throw e;
  }
  return response;
}
async function papers() {
  const day=new Date().toISOString().slice(0,10).replaceAll('-','')
  const query='(cat:math.NT OR cat:math.AG) AND (ti:"elliptic curves" OR ti:"elliptic curve") AND submittedDate:[202001010000 TO '+day+'2359]'
  const params=new URLSearchParams({search_query:query,sortBy:"submittedDate",sortOrder:"descending",max_results:"1500"})
  const xml=await (await request('https://export.arxiv.org/api/query?'+params)).text()
  const count=Number(xml.match(/<opensearch:totalResults>(\d+)/)?.[1])
  if(!count||count<700||(xml.match(/<entry>/g)||[]).length!==count)throw Error('Incomplete arXiv feed')
  // Strip abstracts and unrelated fields before sending metadata to the client.
  return xml.replace(/<summary>[\s\S]*?<\/summary>/g,'').replace(/<link [^>]+\/>/g,'')
}
async function repositories(names){
  const pending=names.slice(),rows=[]
  const deadline=Date.now()+12000
  async function load(){
    while(pending.length && Date.now()<deadline){
      const name=pending.shift()
      try{
        const response=await request('https://api.github.com/repos/'+name)
        const r=await response.json()
        if(r.full_name===name && Number.isFinite(Date.parse(r.pushed_at))&& Number.isInteger(r.stargazers_count)){
          rows.push({name,push:r.pushed_at,stars:r.stargazers_count,forks:r.forks_count,archived:r.archived})
        }
      }catch(e){if(e.rateLimited)pending.length=0}
    }
  }
  await Promise.all(Array.from({length:5},load))
  if(!rows.length)throw Error('GitHub unavailable')
  return rows
}
const recent=new Map()
async function cached(key,seconds,load){
  const now=Date.now(),entry=recent.get(key)
  if(entry&&entry.until>now)return entry.promise
  const promise=load().then(data=>({at:new Date().toISOString(),data})).catch(()=>{const entry=recent.get(key);if(entry)entry.until=Date.now()+240000;return null})
  recent.set(key,{until:now+seconds*1000,promise})
  return promise
}
export async function live(){
  const [arXiv,GitHub]=await Promise.all([cached('arXiv',300,papers),cached('GitHub',3600,()=>repositories(repositoriesToTrack))])
  return Response.json({checked:new Date().toISOString(),sources:{arXiv,GitHub}},{
    headers:{'Cache-Control':'public, max-age=240, s-maxage=240, stale-while-revalidate=45'}
  })
}
