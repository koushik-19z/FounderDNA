// Public curve IDs are stable. Only reviewed credits are listed. Never infer authorship from an account.
window.createRankBoard = function ({panel, esc, external, clean, num, time}) {
  const $ = s => document.querySelector(s)
  const source = 'https://elliptic-rank.icarm.cloud/'
  const record = id => external(source+'curve/'+id, '#'+id+' ↗')
  const dujella = k => 'https://dujella.github.io/tors/rk'+k+'.html'
  const credits = new Map()
  function credit(ids, names, ai='') {
    ids.forEach(id=>credits.set(id,{names,ai}))
  }
  credit([11],['Noam Elkies'])
  credit([12,398],['Noam Elkies','Zev Klagsbrun'])
  credit([273,302,751],['Levent Alpöge','Ava Howell'],'Claude')
  credit([4239,6782],['Noam Elkies','Zev Klagsbrun','Samuel Li'])
  credit([6534],['Blair Butler','Lewis Combes','Shir Levav-Porat'],'Claude Code Opus 5.5')
  credit([8329,8351,8383,8503],['Francesco Naccarato'])
  credit([6743],[],'Claude')
  const milestones = [[28,'2006',11],[29,'2024',12],[30,'2026.08.20',273],[31,'2026.08.23',302],[32,'2026.10.15',4239]]
  const labels = {curves:'곡선', people:'발견자', teams:'발견 팀', ai:'AI 사용', history:'기록 연표'}
  const headings = {curves:'ICARM 랭크 하한',people:'발견자가 명시된 기록',teams:'공동 발견 기록',ai:'AI 사용 기록',history:'랭크 하한 연표'}
  const reported = '<span class="qr-reported" lang="en" title="ICARM 등재 · QTrace 자체 재검산 없음">reported</span>'
  const notes = {
    curves:'곡선 번호를 누르면 ICARM 등록 내역이 열립니다. 같은 하한은 공동 순위입니다.',
    people:'출처에서 발견자를 확인한 일부 사례입니다. 공동 발견은 각 사람에게 한 번씩 집계합니다.',
    teams:'출처를 검토한 일부 사례 중 발견자가 두 명 이상이고 명단이 같은 기록을 묶었습니다.',
    ai:'탐색이나 발견에 AI를 사용했다고 밝힌 일부 기록입니다. 사용 건수만으로 AI의 기여도나 성능을 판단할 수 없습니다.',
    history:'2006년과 2024년은 기록표의 연도, 2026년은 ICARM 등록일(UTC)입니다. 이 날짜로 최초 발견자를 판단할 수 없습니다. 예: ICARM #398(랭크 ≥ 30)에는 Elkies·Klagsbrun의 2025년 9월 발견으로 적혀 있습니다.'
  }
  let data, lastAttempt=0, pending=false, status='저장본', mode='curves', days=0, bound='', term='', page=0
  const offline=location.protocol==='file:', cache='qtrace:ranks:1', size=12
  const active=()=>$('#ranks').getAttribute('aria-current')==='page'
  const valid=d=>Number.isFinite(Date.parse(d?.at)) && Array.isArray(d.rows) && d.rows.length>=9000 &&
    d.rows.every(r=>Array.isArray(r)&&Number.isSafeInteger(r[0])&&Number.isSafeInteger(r[1])&&
      typeof r[2]==='string'&&typeof r[3]==='string')
  function sync(){
    if(!active())return
    $('#reload').disabled=pending
    $('#fresh').textContent='ICARM · '+(pending?'확인 중…':status)+' · '+time(data.at)
    $('#summary').textContent='유리수체 ℚ · ICARM 수록 곡선 '+num(data.rows.length)+'개'
  }
  async function refresh(manual=false){
    if(!data||offline||pending||(!manual&&Date.now()-lastAttempt<3600000))return
    pending=true
    lastAttempt=Date.now()
    sync()
    try{
      const res=await fetch('/api/qtrace/ranks',{signal:AbortSignal.timeout(36000)})
      if(!res.ok)throw Error()
      const next=await res.json()
      if(!valid(next)||Date.parse(next.at)<Date.parse(data.at))throw Error()
      const changed=next.at!==data.at
      data=next
      status=Date.now()-Date.parse(data.at)>7200000?'서버 저장본':'공개 자료'
      try{ localStorage.setItem(cache,JSON.stringify(next)) }catch{}
      if(active()&&changed){
        if(mode!=='history'&&$('#rank-search')===document.activeElement)renderList()
        else render()
      }
    }catch{
      status='연결 지연 · 저장본'
      lastAttempt=Date.now()-3300000
    }finally{pending=false;sync()}
  }
  let seed
  async function show(){
    if(!data){
      panel.textContent='랭크 기록을 불러오는 중입니다.'
      if(!seed){
        const bytes=Uint8Array.from(atob($('#rank-payload').textContent),c=>c.charCodeAt(0))
        seed=new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).json()
      }
      data=await seed
      if(!offline)try{
        const saved=JSON.parse(localStorage.getItem(cache))
        if(valid(saved)&&saved.at>data.at)data=saved
      }catch{}
    }
    if(!active())return
    sync();render();refresh()
  }
  function range(){
    const start=new Date(Date.parse(data.at)-(days-1)*86400000).toISOString().slice(0,10)
    return days?data.rows.filter(r=>r[2].slice(0,10)>=start&&r[2].slice(0,10)<=data.at.slice(0,10)):data.rows
  }
  function entries(){
    const rows=range()
    let items=[]
    if(mode==='curves'){
      items=rows.map(([id,rank,date,user])=>{
        const c=credits.get(id)
        return {id,rank,date,user,name:c?.names.join(' · ')||'',ai:c?.ai||''}
      })
    }else{
      const groups=new Map()
      for(const [id,rank,date] of rows){
        const c=credits.get(id)
        if(!c)continue
        const names=mode==='ai'?(c.ai?[c.ai]:[]):mode==='people'?c.names:
          c.names.length>1?[c.names.join(' · ')]:[]
        for(const name of names){
          if(!groups.has(name))groups.set(name,{rank,name,date,ids:[]})
          groups.get(name).ids.push(id)
        }
      }
      items=[...groups.values()].sort((a,b)=>b.rank-a.rank||b.ids.length-a.ids.length||a.name.localeCompare(b.name))
    }
    let place=0
    const query=clean(term)
    const exactId=/^#\d+$/.test(query)?Number(query.slice(1)):null
    return items.filter((row,i)=>{
      if(!i||items[i-1].rank!==row.rank)place=i+1
      row.place=place
      if(bound!==''&&row.rank!==Number(bound))return false
      if(exactId!==null)return (row.ids||[row.id]).includes(exactId)
      return !query||clean([row.name,row.user,row.ai,...(row.ids||[row.id]).map(id=>'#'+id)].join(' ')).includes(query)
    })
  }
  function saveRecords(){
    const rows=entries()
    if(mode!=='curves'||!rows.length)return
    const snapshot={
      format:'qtrace.icarm.lower-bounds.v1', source:source+'database.json',
      attribution:'ICARM · NSF DMS 2425401', feed_at:data.at, saved_at:new Date().toISOString(),
      scope:'Filtered ICARM records, one per rational isomorphism class. Bounds only. No independent QTrace verification.',
      count:rows.length,
      curves:rows.map(r=>({id:r.id,rank_lower_bound:r.rank,registered_at_utc:r.date,
        submitter:r.user,evidence:'reported',url:source+'curve/'+r.id}))
    }
    const link=document.createElement('a')
    link.href=URL.createObjectURL(new Blob([JSON.stringify(snapshot,null,2)],{type:'application/json'}))
    link.download='qtrace-icarm-'+data.at.slice(0,10)+'-'+rows.length+'.json'
    link.click()
    setTimeout(()=>URL.revokeObjectURL(link.href),30000)
  }
  function renderList(){
    if(mode==='history')return
    const results=entries(), n=results.length, last=Math.max(0,Math.ceil(n/size)-1)
    page=Math.min(page,last)
    const curve=mode==='curves'
    if(curve)$('#qr-save').disabled=n===0
    $('#qr-peak').textContent=n?'조회 결과 최고 하한 ≥ '+results[0].rank:'조회 결과 없음'
    const body=results.slice(page*size,(page+1)*size).map(r=>{
      const label=curve?record(r.id):esc(r.name)
      const tag=r.ai?'<span class="qr-ai">AI 사용 · '+esc(r.ai)+'</span>':''
      const meta=curve?esc(r.user):num(r.ids.length)+'건'
      const evidence=curve?r.date.slice(0,10).replaceAll('-','.'):r.ids.map(record).join(' ')
      return `<tr><td><span class="qr-place ${r.place===1?'qr-first':''}">${num(r.place)}</span></td>
        <td><strong>≥ ${r.rank}</strong></td>
        <td class="qr-name">${label}${curve?reported:''}${tag}<small>${meta} · ${evidence}</small></td>
        <td class="qr-desktop">${meta}</td><td class="qr-desktop">${evidence}</td></tr>`
    }).join('')
    $('#qr-total').textContent=num(n)+(curve?'개 곡선':mode==='people'?'명':mode==='teams'?'개 팀':'개 AI 명칭')
    $('#qr-results').innerHTML=body||'<tr><td class="qr-empty" colspan="5">조건에 맞는 공개 기록이 없습니다.</td></tr>'
    $('#qr-page').textContent=n?(num(page*size+1)+'–'+num(Math.min(n,(page+1)*size))+' / '+num(n)):'0 / 0'
    $('#qr-prev').disabled=page===0
    $('#qr-next').disabled=page>=last
  }
  function render(){
    const curve=mode==='curves'
    const tabs=Object.entries(labels).map(([k,label])=>`<button type="button" data-rank-view="${k}" aria-pressed="${mode===k}">${label}</button>`).join('')
    const board=`<div class="qr-tools">
      <input type="search" id="rank-search" aria-label="랭크 기록 검색" placeholder="${curve?'곡선 번호, 제출자, 발견자':'이름 또는 곡선 번호'}" value="${esc(term)}">
      <select id="qr-period" aria-label="UTC 등록 기간">${[0,7,30,90,365].map(d=>`<option value="${d}" ${days===d?'selected':''}>${d?'최근 '+d+'일':'전체 기간'}</option>`).join('')}</select>
      <select id="qr-bound" aria-label="등록된 하한"><option value="">모든 하한</option>${[...new Set(data.rows.map(r=>r[1]))].map(k=>`<option value="${k}" ${bound===String(k)?'selected':''}>하한 ${k}</option>`).join('')}</select>
      <span id="qr-total" role="status"></span>
      ${curve?'<button id="qr-save" title="모든 페이지의 조회 결과와 출처를 JSON으로 저장">JSON 저장 ↓</button>':''}</div>
      <table><thead><tr><th>순위</th><th>${curve?'랭크 하한':'최고 하한'}</th><th>${curve?'곡선 번호':labels[mode]}</th><th class="qr-desktop">${curve?'제출자':mode==='ai'?'사용 기록 수':'기록 수'}</th><th class="qr-desktop">${curve?'등록일 (UTC)':'근거 곡선'}</th></tr></thead><tbody id="qr-results"></tbody></table>
      <div class="qr-nav"><button id="qr-prev">← 이전</button><span id="qr-page"></span><button id="qr-next">다음 →</button></div>`
    const history=mode==='history'?`<div class="qr-line">${milestones.slice().reverse().map(([k,date,id])=>
      `<div><strong>≥ ${k}</strong><div><b>${esc(credits.get(id).names.join(' · '))}</b><br>${date.length===4?'기록 연도':'등록일(UTC)'} ${date} · ${record(id)}${reported} · ${external(dujella(k),'기록표 ↗')}</div></div>`).join('')}</div>`:''
    panel.innerHTML=`<section id="qr-board">
      <div class="qr-intro"><div><h2>${headings[mode]}</h2>
      <p>${notes[mode]}</p></div>
      ${mode==='history'?'':'<div class="qr-peak" id="qr-peak"></div>'}</div>
      <div class="qr-evidence">${reported} ICARM에 등재된 하한입니다. QTrace에서 독립성을 별도로 재검산하지 않았습니다. <a href="#method">검증 기준 ↗</a></div>
      <div class="qr-tabs">${tabs}</div>${mode==='history'?history:board}</section>
      <div class="qr-foot">${curve?'제출자와 발견자는 다를 수 있습니다.':mode==='history'?'역대 기록은 출처 검토 후 갱신합니다.':'출처를 검토한 일부 기록만 포함합니다.'} 하한은 정확한 랭크와 다를 수 있습니다.<br>
      ${external(source,'ICARM · NSF DMS 2425401')} · ${external('https://dujella.github.io/tors/rankhist.html','Dujella 기록표')} · <a href="#method">집계 기준</a></div>`
    for(const button of panel.querySelectorAll('[data-rank-view]')){
      button.onclick=()=>{
        mode=button.dataset.rankView;term='';bound='';days=0;page=0;render()
        panel.querySelector('[aria-pressed="true"]').focus({preventScroll:true})
      }
    }
    if(mode==='history')return
    if(curve)$('#qr-save').onclick=saveRecords
    $('#rank-search').oninput=e=>{term=e.target.value;page=0;renderList()}
    $('#qr-bound').onchange=e=>{bound=e.target.value;page=0;renderList()}
    $('#qr-period').onchange=e=>{days=Number(e.target.value);page=0;renderList()}
    $('#qr-prev').onclick=()=>{page--;renderList()}
    $('#qr-next').onclick=()=>{page++;renderList()}
    renderList()
  }
  return {show,refresh}
}
