(() => {
  const panel = document.querySelector('#explorer')
  const $ = selector => document.querySelector(selector)
  const kst = value => value.length <= 10 ? value : new Date(Date.parse(value)+32400000).toISOString().slice(0,19).replace('T',' ')
  const num = value => value.toLocaleString('ko-KR')
  const esc = value => String(value ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
  const external = (url,label) => /^https?:\/\//i.test(url || '') ? `<a href="${esc(url)}" target="_blank" rel="noreferrer">${esc(label)}</a>` : ''
  const memberLink = u => '#person/'+encodeURIComponent(u)

  const time = v => v ? kst(v)+(v.length>10?' KST':''):'확인 전'
  const pretty = v=>v.slice(0,10).replaceAll('-','.')
  const paperURL=p=>'https://arxiv.org/abs/'+p.id
  const repoURL=r=>'https://github.com/'+r.name
  const cacheKey='qtrace:elliptic:1', watchKey='qtrace:elliptic:stars'
  const read=(k,f)=>{try{return JSON.parse(localStorage.getItem(k))??f}catch{return f}}
  const save=(k,o)=>{try{localStorage.setItem(k,JSON.stringify(o))}catch{ $('#fresh').textContent+=' · 저장 공간 부족'}}
  const stars=new Set(read(watchKey,[]))
  const clean=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim()
  const topics=[['랭크·유리점',/ranks?\b|rational points?|mordell|integral points?/i],['꼬임점',/torsion|division field/i],['이소제니',/isogen/i],['L함수·BSD',/birch|swinnerton|\bbsd\b|L[ -]?functions?|shafarevich/i],['이와사와·셀머',/iwasawa|selmer|anticyclotomic/i],['갈루아 표현',/galois|representation/i],['유한체·환원',/finite field|reduction|frobenius|supersingular/i],['모듈러성',/modular/i],['복소곱셈',/complex multiplication|\bcm\b/i],['이차 꼬임',/twist/i]]
  const tags=p=>topics.filter(([,r])=>r.test(p.title)).map(([t])=>t)
  let archive,page=0,term='',mode='rank',topic='',year=2020,view='leaders',lastCheck=0,loaded,people,byName,byID,byPaper,end,cutoff
  const filters=new Map()
  const active=key=>stars.has(key)
  function star(key,name){
    return `<button class="fav" data-star="${esc(key)}" aria-pressed="${active(key)}" aria-label="${esc(name)} 관심 ${active(key)?'해제':'등록'}" title="관심 목록">${active(key)?'★':'☆'}</button>`
  }
  function authors(p){return p.authors.map(n=>`<a href="${memberLink(n)}">${esc(n)}</a>`).join(' · ')}
  function researchSummary(){
    return `연구자 ${num(people.length)}명   ·   공저 팀 ${num(teams.length)}개   ·   논문 ${num(archive.papers.length)}편   ·   GitHub ${num(archive.repos.length)}개`
  }
  function rebuild(){
    end=Number(archive.pa.slice(0,4))
    cutoff=new Date(Date.parse(archive.pa)-90*86400000).toISOString().slice(0,10)
    byID=new Map(archive.papers.map(p=>[p.id,p]));byPaper=new Map()
    for(const r of archive.repos)for(const id of r.links){
      if(!byPaper.has(id))byPaper.set(id,[])
      byPaper.get(id).push(r)
    }
    people=standings(2020);byName=new Map(people.map(s=>[s.name,s]))
    teams=standings(2020,'teams');mine=standings(2020,'myteams')
    byTeam=new Map([...teams,...mine].map(s=>[s.key,s]))
    if(view!=='ranks')$('#summary').textContent=researchSummary()
  }
  const teamStore='qtrace:elliptic:teams'
  const roster=read(teamStore,[])
  let teams,mine,byTeam
  const groupKey=authors=>JSON.stringify([...new Set(authors)].sort())
  const teamLink=id=>'#team/'+encodeURIComponent(id)
  const profile=s=>s.members?teamLink(s.key):memberLink(s.name)
  const watchId=s=>s.members?'t:'+s.key:'a:'+s.name
  const includesTeam=(members,p)=>members.filter(n=>p.authors.includes(n)).length>=2
  const rankLabel=s=>s.rank?s.rank+'위':'순위 없음'
  function standings(from,kind='leaders'){
    const all=new Map()
    function entry(key,name,members,custom=false){
      if(!all.has(key))all.set(key,{key,name,members,custom,papers:[],repos:new Set(),old:0,years:Array(end-from+1).fill(0),recent:''})
      return all.get(key)
    }
    if(kind==='myteams')for(const t of roster)entry(t.key,t.name,t.members,true)
    for(const p of archive.papers){
      const y=+p.date.slice(0,4)
      if(y<from)continue
      const names=[...new Set(p.authors)].sort()
      let matches
      if(kind==='teams'){
        if(names.length<2)continue
        matches=[entry(groupKey(names),names.join(' · '),names)]
      }else if(kind==='myteams'){
        matches=[...all.values()].filter(t=>includesTeam(t.members,p))
      }else matches=names.map(n=>entry(n,n))
      for(const a of matches){
        a.papers.push(p);a.years[y-from]++
        if(p.date<=cutoff)a.old++
        if(p.date>a.recent)a.recent=p.date
        for(const r of byPaper.get(p.id)||[])a.repos.add(r)
      }
    }
    const rows=[...all.values()].sort((a,b)=>b.papers.length-a.papers.length||b.recent.localeCompare(a.recent)||a.name.localeCompare(b.name,'en'))
    const counts=rows.map(a=>a.old).sort((a,b)=>b-a)
    rows.forEach((s,i)=>{
      s.rank=!s.papers.length?null:i&&s.papers.length===rows[i-1].papers.length?rows[i-1].rank:i+1
      s.before=s.old?counts.indexOf(s.old)+1:null
      s.delta=s.before?s.before-s.rank:null
      s.papers.sort((a,b)=>b.date.localeCompare(a.date))
    })
    return rows
  }
  function diff(s){return !s.rank?`—`:s.delta===null?'<span class="gain pill">신규</span>':!s.delta?'—':`<b class="${s.delta>0?'positive':'negative'}">${s.delta>0?'▲':'▼'} ${Math.abs(s.delta)}</b>`}
  function spark(s,from){
    const high=Math.max(1,...s.years),width=94/s.years.length
    const pts=s.years.map((v,i)=>[3+width*(i+.5),28-v*24/high])
    const label=s.years.map((n,i)=>`${from+i}년 ${n}편`).join(' · ')
    return `<svg class="spark" viewBox="0 0 100 32" role="img" aria-label="${label}"><title>${label}</title><polygon points="${pts[0][0]},30 ${pts.join(' ')} ${pts.at(-1)[0]},30" fill="#e1f4ed"/><polyline points="${pts.join(' ')}" fill="none" stroke="#008675" stroke-width="2"/>${pts.map(([x,y])=>`<circle cx="${x}" cy="${y}" r="2" fill="#008675"/>`).join('')}</svg>`
  }
  const options=(pairs,k)=>pairs.map(([v,t])=>`<option value="${esc(v)}" ${String(v)===String(k)?'selected':''}>${esc(t)}</option>`).join('')
  const years=()=>Array.from({length:end-2019},(_,i)=>[i+2020,i===0?'전체 기간':i+2020===end?end+'년':(i+2020)+'년부터'])
  const subject=()=>[['','전체 주제'],['code','GitHub 연결'],...topics.map(([t])=>[t,t])]
  const topicOk=p=>!topic||(topic==='code'?byPaper.has(p.id):tags(p).includes(topic))
  const searchHit=(...values)=>!term||clean(values.join(' ')).includes(clean(term))
  const matchPaper=p=>searchHit(p.title,p.id,...p.authors,...tags(p),...(byPaper.get(p.id)||[]).map(r=>r.name))
  function tools(title,placeholder,sort,subjects,allowYear=false){
    return `<div class="board-tools"><div><h2>${title} <em id="result-total"></em></h2><p class="hint" id="subtitle"></p></div>
    <div class="tools"><input type="search" id="people-search" aria-label="검색" value="${esc(term)}" placeholder="${placeholder}">
    ${subjects?`<select id="topic" aria-label="분류">${options(subjects,topic)}</select>`:''}
    ${allowYear?`<select id="year" aria-label="기간">${options(years(),year)}</select>`:''}
    ${sort?`<select aria-label="정렬" id="sort-period">${options(sort,mode)}</select>`:''}</div></div>`
  }
  const bottom=`<div class="board-bottom"><span id="range"></span><div><button id="rp" aria-label="이전 페이지">‹</button><select id="pnum" aria-label="페이지 선택"></select><button id="rn" aria-label="다음 페이지">›</button></div></div>`
  function bind(render){
    const input=$('#people-search')
    input.oninput=()=>{term=input.value;page=0;render()}
    if($('#sort-period'))$('#sort-period').onchange=e=>{mode=e.target.value;page=0;render()}
    if($('#year'))$('#year').onchange=e=>{year=+e.target.value;page=0;render()}
    if($('#topic'))$('#topic').onchange=e=>{topic=e.target.value;page=0;render()}
    const to=n=>{page=n;render();panel.scrollIntoView({block:'start'})}
    $('#rp').onclick=()=>to(page-1);$('#rn').onclick=()=>to(page+1)
    $('#pnum').onchange=e=>to(+e.target.value)
    render()
  }
  function paginate(list,size,unit){
    const pages=Math.max(1,Math.ceil(list.length/size))
    page=Math.max(0,Math.min(page,pages-1))
    $('#result-total').textContent=num(list.length)+unit
    $('#range').textContent=list.length?`${num(page*size+1)}–${num(Math.min(list.length,(page+1)*size))} / ${num(list.length)}`:'결과 없음'
    $('#pnum').innerHTML=options(Array.from({length:pages},(_,i)=>[i,(i+1)+' / '+pages]),page)
    $('#rp').disabled=!page;$('#rn').disabled=page+1===pages
    return list.slice(page*size,(page+1)*size)
  }
  function directory(){
    const group=view!=='leaders',custom=view==='myteams'
    const note=custom?'지정한 구성원 두 명 이상이 함께 쓴 논문을 한 번씩 셉니다. 외부 공저자도 포함할 수 있습니다.':group?'저자 구성이 같은 논문끼리 묶었습니다. 실제 연구실은 내 팀에 등록하세요.':'공동 저자마다 한 편씩 집계합니다.'
    const switcher=group?`<div class="team-controls"><a href="#teams" ${custom?'':'aria-current="page"'}>공저 팀 ${teams.length}</a><a href="#myteams" ${custom?'aria-current="page"':''}>내 팀 ${mine.length}</a><button class="primary" id="new-team">＋ 팀 만들기</button></div>`:''
    panel.innerHTML=`${switcher}<section class="standings">${tools(custom?'내 팀 순위':group?'공저 팀 순위':'연구자 순위',group?'팀 · 구성원 · 논문 · GitHub':'연구자 · 논문 · GitHub',[['rank','논문 수순'],['recent','최근 등록순'],['code','저장소 수순'],['gain','순위 상승순']],subject(),true)}
    <div class="wide"><table><thead><tr><th>순위</th><th>${group?'팀':'연구자'}</th><th>논문 수</th><th>연도별 추이</th><th>GitHub</th><th>최근 논문</th><th>90일 변동</th><th aria-label="관심 등록"></th></tr></thead><tbody id="research-list"></tbody></table></div>${bottom}</section>
    <div class="case-caption notes"><span>${note} GitHub는 논문에 연결된 저장소 수입니다. <a href="#method">집계 기준</a></span><button id="export-all">검색 결과 CSV 저장</button></div>`
    if(group)$('#new-team').onclick=()=>teamEditor()
    bind(listTeams)
    $('#export-all').onclick=download
  }
  function listTeams(){
    const rows=year===2020?({leaders:people,teams,myteams:mine})[view]:standings(year,view)
    loaded=rows.filter(s=>(!topic||s.papers.some(topicOk))&&searchHit(s.name,...(s.members||[]),...s.papers.flatMap(p=>[p.id,p.title]),...[...s.repos].map(r=>r.name)))
    if(mode==='recent')loaded.sort((a,b)=>b.recent.localeCompare(a.recent))
    if(mode==='code')loaded.sort((a,b)=>b.repos.size-a.repos.size)
    if(mode==='gain')loaded.sort((a,b)=>(b.delta??-Infinity)-(a.delta??-Infinity))
    $('#subtitle').textContent=year+'년부터 · '+(view==='teams'?'저자 전원이 같은 공동 논문 수':view==='myteams'?'구성원 두 명 이상이 함께 쓴 논문 수':'arXiv 최초 등록 편수')+' 기준 · 동수는 공동 순위'
    $('#research-list').innerHTML=paginate(loaded,15,view==='leaders'?'명':'팀').map(s=>`<tr data-${s.members?'team':'person'}="${esc(s.key)}">
      <td><span class="position pos-${s.rank}">${s.rank||'—'}</span></td><td><a class="team-name" href="${profile(s)}">${esc(s.name)}</a>${s.custom?`<small class="member-note">${esc(s.members.join(' · '))}</small>`:''}</td>
      <td>${s.papers.length}</td><td>${spark(s,year)}</td><td>${s.repos.size?`<a href="${profile(s)}/code">${s.repos.size}개</a>`:'—'}</td>
      <td>${s.recent?pretty(s.recent):'—'}</td><td>${diff(s)}</td><td>${star(watchId(s),s.name)}</td></tr>`).join('')||`<tr><td colspan="8" class="empty">${view==='myteams'&&!mine.length?'위의 팀 만들기에서 연구자를 두 명 이상 선택하세요.':'검색 결과가 없습니다.'}</td></tr>`
  }
  function download(){
    const csv=[['순위',...(view==='leaders'?['연구자']:['팀','구성원']),'논문 수','GitHub','최근 논문','90일 변동','시작 연도'],...loaded.map(s=>[s.rank||'',s.name,...(s.members?[s.members.join(' · ')]:[]),s.papers.length,s.repos.size,s.recent,s.rank?s.delta??'신규':'',year])]
    const a=document.createElement('a')
    a.href=URL.createObjectURL(new Blob(['\ufeff'+csv.map(row=>row.map(v=>'"'+(typeof v==='string'&&/^[=+\-@]/.test(v)?"'":'')+String(v).replaceAll('"','""')+'"').join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}))
    a.download='QTrace-'+view+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
  }


  function paperLine(p,kind='논문'){
    const codes=byPaper.get(p.id)||[]
    return `<div class="material"><div class="source-type">${kind}<small>v${p.v}</small></div><div><strong>${external(paperURL(p),p.title)}</strong>
    <p class="authors">${authors(p)}${p.authors.length>1&&view!=='team'?`　<a class="team-ref" href="${teamLink(groupKey(p.authors))}">공저 팀 보기</a>`:''}</p>
    ${p.id==='2603.04604'?'<p>v3에서 이전 버전의 주요 주장을 철회했습니다.</p>':''}
    <div class="links">${external(paperURL(p),'arXiv '+p.id)}${external('https://arxiv.org/pdf/'+p.id,'PDF')}${codes.map(r=>external(repoURL(r),r.name)).join('')}</div></div>
    <time>${pretty(kind==='개정'?p.update:p.date)} ${star('p:'+p.id,p.title)}${p.v>1&&kind!=='개정'?`<small>개정 ${pretty(p.update)}</small>`:''}</time></div>`
  }
  const linked=r=>r.links.map(id=>byID.get(id)).filter(Boolean)
  function repoLine(r,when=r.push){
    const ps=linked(r),people=[...new Set(ps.flatMap(p=>p.authors))]
    return `<div class="material"><div class="source-type">GitHub<small>★ ${num(r.stars)} · 포크 ${num(r.forks)}</small></div><div>
      <strong>${external(repoURL(r),r.name)}</strong>${r.archived?' · 보관됨':''}
      <p>${esc(r.description)}</p>${people.length?`<p class="authors">논문 저자　${people.map(n=>`<a href="${memberLink(n)}">${esc(n)}</a>`).join(' · ')}</p>`:'<p class="hint">공용 도구·데이터</p>'}
      <div class="links">${external(repoURL(r)+'/commits','커밋 내역')}${ps.map(p=>external(paperURL(p),'arXiv '+p.id)).join('')}</div>
      </div><time>${kst(when).slice(0,16)} ${star('r:'+r.name,r.name)}<small>푸시 · KST</small><small>${r.checked?'확인 '+kst(r.checked).slice(5,16):'초기 저장 자료'}</small></time></div>`
  }
  function teamPage(key,code){
    const s=byTeam.get(key)
    if(!s){panel.innerHTML='<p class="empty">이 브라우저에 없는 팀입니다. <a href="#teams">팀 순위</a></p>';return}
    const repos=[...s.repos].sort((a,b)=>b.push.localeCompare(a.push))
    const papers=`<section class="docs"><h2>공동 논문 ${s.papers.length}편</h2>${s.papers.map(p=>paperLine(p)).join('')||'<p class="hint">구성원 두 명 이상이 함께 쓴 논문이 아직 없습니다.</p>'}</section>`
    const git=`<section class="docs"><h2>관련 GitHub ${repos.length}개</h2><p class="hint">${repos.length?'공동 논문에 연결된 저장소입니다. 팀 소유 여부나 개인별 기여는 각 저장소에서 확인하세요.':'공동 논문에 연결된 저장소가 없습니다.'}</p>${repos.map(r=>repoLine(r)).join('')}</section>`
    panel.innerHTML=`<p class="crumb"><a href="#${s.custom?'myteams':'teams'}">${s.custom?'내 팀':'공저 팀'} 순위</a>　/　팀 상세</p>
    <section class="case-summary"><div class="heading"><h2>${esc(s.name)} ${star(watchId(s),s.name)}</h2>
    ${s.custom?'<button id="edit-team">팀 수정</button>':'<button id="copy-team">이 구성으로 내 팀 만들기</button>'}</div>
    <p>전체 기간 ${rankLabel(s)}　·　90일 변동 ${diff(s)}　·　공동 논문 ${s.papers.length}편　·　관련 저장소 ${repos.length}개${s.recent?'　·　최근 등록 '+pretty(s.recent):''}</p>
    <div class="years">${bars(s.years)}</div></section>
    <section class="docs"><h2>구성원 ${s.members.length}명</h2><p class="hint">${s.custom?'구성원 중 두 명 이상이 함께 쓴 논문을 집계합니다.':'전체 저자 구성이 같은 논문을 묶었습니다. 소속 기관이나 연구실을 뜻하지 않습니다.'}</p>
    <div class="people-grid roster">${s.members.map(n=>`<a href="${memberLink(n)}">${esc(n)} · ${s.papers.filter(p=>p.authors.includes(n)).length}편</a>`).join('')}</div></section>
    ${code?git+papers:papers+git}`
    $('#edit-team,#copy-team').onclick=()=>teamEditor(s)
  }
  function teamEditor(source){
    const edit=source?.custom
    const chosen=new Set(source?.members||[])
    const box=document.createElement('dialog')
    box.id='team-editor'
    box.setAttribute('aria-labelledby','editor-title')
    box.innerHTML=`<form>
      <div class="heading"><h2 id="editor-title">${edit?'팀 수정':'내 팀 만들기'}</h2><button type="button" id="cancel-team" aria-label="닫기">✕</button></div>
      <p class="hint">구성원 두 명 이상이 함께 쓴 논문을 추적합니다. 팀 정보는 이 브라우저에만 저장됩니다.</p>
      <label>팀 이름<input id="team-title" required maxlength="70" placeholder="연구실 또는 프로젝트 이름" value="${edit?esc(source.name):''}"></label>
      <label>구성원 검색<input type="search" id="find-member" placeholder="연구자 이름으로 검색"></label>
      <div id="selected-members"></div><div id="candidates"></div>
      <div class="editor-actions">${edit?'<button type="button" id="delete-team">팀 삭제</button>':''}<button id="save-team" class="primary" type="submit">팀 저장</button></div>
    </form>`
    document.body.append(box)
    box.onclose=()=>box.remove()
    const title=$('#team-title'),search=$('#find-member'),saveButton=$('#save-team')
    function valid(){
      saveButton.disabled=chosen.size<2||!title.value.trim()
      saveButton.textContent=chosen.size<2?'구성원 '+chosen.size+' / 2명 이상':'팀 저장 · '+chosen.size+'명'
    }
    function show(){
      const found=people.filter(s=>!chosen.has(s.name)&&clean(s.name).includes(clean(search.value)))
      $('#selected-members').innerHTML=[...chosen].map(n=>`<button type="button" data-remove="${esc(n)}">${esc(n)} ×</button>`).join('')
      $('#candidates').innerHTML=found.slice(0,25).map(s=>`<button type="button" data-add="${esc(s.name)}">${esc(s.name)} <span>${s.papers.length}편　＋</span></button>`).join('')||'<p class="hint">추가할 연구자가 없습니다.</p>'
      $('#candidates').scrollTop=0
      valid()
    }
    box.onclick=e=>{
      const b=e.target.closest('button')
      if(!b)return
      if(b.id==='cancel-team')return box.close()
      if(b.dataset.add){chosen.add(b.dataset.add);search.value='';search.focus();show()}
      if(b.dataset.remove){chosen.delete(b.dataset.remove);show()}
      if(b.id==='delete-team'&&confirm('이 브라우저에서 팀과 관심 등록을 삭제할까요?')){
        roster.splice(roster.findIndex(t=>t.key===source.key),1)
        stars.delete(watchId(source));finish('#myteams')
      }
    }
    function finish(hash){
      save(teamStore,roster);save(watchKey,[...stars]);box.close();rebuild()
      if(location.hash===hash)draw();else location.hash=hash
    }
    title.oninput=valid;search.oninput=show
    search.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();$('#candidates button')?.click()}}
    box.querySelector('form').onsubmit=e=>{
      e.preventDefault()
      if(saveButton.disabled)return
      const t={key:edit?source.key:'local-'+crypto.randomUUID(),name:title.value.trim(),members:[...chosen].sort()}
      if(edit)roster[roster.findIndex(v=>v.key===source.key)]=t
      else{roster.push(t);stars.add(watchId(t))}
      finish(teamLink(t.key))
    }
    show();box.showModal();title.focus()
  }
  function personPage(name,code){
    const s=byName.get(name)
    if(!s){panel.innerHTML='<p class="empty">등록된 연구자를 찾을 수 없습니다. <a href="#leaders">전체 순위</a></p>';return}
    const co=new Map()
    for(const p of s.papers)for(const n of p.authors)if(n!==name)co.set(n,(co.get(n)||0)+1)
    const repos=[...s.repos].sort((a,b)=>b.push.localeCompare(a.push))
    const articles=`<section class="docs"><h2>논문 ${s.papers.length}편</h2>${s.papers.map(p=>paperLine(p)).join('')}</section>`
    const git=`<section class="docs"><h2>관련 GitHub ${repos.length}개</h2><p class="hint">${repos.length?'논문에서 참조했거나 저장소가 명시한 관련 자료입니다. 저자 개인의 기여 내역은 각 커밋에서 확인하세요.':'현재 수록된 논문과 직접 연결을 확인한 저장소가 없습니다.'}</p>${repos.map(r=>repoLine(r)).join('')}</section>`
    panel.innerHTML=`<p class="crumb"><a href="#leaders">전체 순위</a>　/　${esc(name)}</p>
    <section class="case-summary"><div class="heading"><h2>${esc(name)} ${star('a:'+name,name)}</h2>${external('https://arxiv.org/search/?searchtype=author&query='+encodeURIComponent(name),'arXiv 저자 검색')}</div>
    <p>전체 기간 ${s.rank}위　·　논문 ${s.papers.length}편　·　관련 저장소 ${repos.length}개　·　최근 등록 ${pretty(s.recent)}</p>
    <div class="years">${bars(s.years)}</div></section>
    <section class="docs"><h2>공동 저자 ${co.size}명</h2><div class="people-grid">${[...co].sort((a,b)=>b[1]-a[1]).map(([n,c])=>`<a href="${memberLink(n)}">${esc(n)} · ${c}편</a>`).join('')||'단독 저자 논문만 있습니다.'}</div></section>
    ${teamMemberships(name)}
    ${code?git+articles:articles+git}`
  }
  function teamMemberships(name){
    const groups=[...mine,...teams].filter(s=>s.members.includes(name))
    return groups.length?`<section class="docs"><h2>참여 팀 ${groups.length}개</h2>${groups.map(teamRow).join('')}</section>`:''
  }
  function teamRow(s){
    return `<div class="jump"><a href="${profile(s)}"><small>${s.custom?'내 팀':'공저 팀'}</small> ${esc(s.name)}</a><span>${rankLabel(s)} · ${s.papers.length}편</span>${star(watchId(s),s.name)}</div>`
  }
  function bars(values){return values.map((n,i)=>`<div><b>${n}</b><i style="height:${Math.max(2,n*74/Math.max(1,...values))}px"></i>${2020+i}</div>`).join('')}
  function hours(){
    const years=Array.from({length:end-2019},(_,i)=>archive.papers.filter(p=>Number(p.date.slice(0,4))===2020+i))
    panel.innerHTML=`<section class="docs"><h2>연도별 타원곡선 논문</h2><p class="hint">arXiv 최초 등록일 기준입니다. ${end}년은 ${pretty(archive.pa)}까지 집계했습니다.</p><div class="years big">${bars(years.map(a=>a.length))}</div>
    <div class="wide"><table><thead><tr><th>연도</th><th>신규 논문</th><th>저자</th><th>관련 저장소</th></tr></thead><tbody>${years.map((ps,i)=>`<tr><td><a href="#library/${i+2020}">${i+2020}년</a></td><td>${ps.length}편</td><td>${new Set(ps.flatMap(p=>p.authors)).size}명</td><td>${new Set(ps.flatMap(p=>byPaper.get(p.id)||[])).size}개</td></tr>`).reverse().join('')}</tbody></table></div></section>
    <section class="docs"><h2>90일간 순위가 오른 연구자</h2><p class="hint">${pretty(cutoff)}까지의 누적 편수로 계산한 순위와 비교합니다. 신규 진입은 제외했습니다.</p>
    ${people.filter(s=>s.delta>0).sort((a,b)=>b.delta-a.delta).slice(0,20).map(s=>`<div class="jump"><a href="${memberLink(s.name)}">${esc(s.name)}</a><span>${s.before}위 → ${s.rank}위</span>${diff(s)}</div>`).join('')||'<p class="empty">변동 없음</p>'}</section>`
  }
  const matchRepo=r=>searchHit(r.name,r.description,...linked(r).flatMap(p=>[p.title,p.id,...p.authors]))
  const followed=p=>active('p:'+p.id)||p.authors.some(n=>active('a:'+n))||
    active('t:'+groupKey(p.authors))||mine.some(s=>active(watchId(s))&&includesTeam(s.members,p))
  function logs(watch){
    const rows=[]
    for(const p of archive.papers){
      if(!matchPaper(p)||(watch&&!followed(p)))continue
      rows.push({date:p.date,p,kind:'신규 논문'})
      if(p.v>1)rows.push({date:p.update,p,kind:'개정'})
    }
    for(const r of archive.repos){
      if(!matchRepo(r)||(watch&&!active('r:'+r.name)&&!linked(r).some(followed)))continue
      for(const date of new Set([r.push,...(r.history||[])]))rows.push({date,r,kind:'GitHub'})
    }
    return rows.filter(e=>watch||!topic||e.kind===topic).sort((a,b)=>b.date.localeCompare(a.date))
  }
  function library(exact){
    const git=view==='github',papers=view==='library',watch=view==='watch'
    const title=git?'GitHub 저장소':papers?'논문·자료':watch?'관심 목록':'활동 로그'
    const kinds=papers?subject():git?[['','전체 저장소'],['linked','논문 연결'],['general','공용 도구']]:watch?[['','저장 목록'],['feed','관심 활동']]:[['','전체 활동'],['신규 논문','신규 논문'],['개정','논문 개정'],['GitHub','GitHub 푸시']]
    const sorts=git?[['rank','최근 푸시순'],['stars','스타순']]:papers?[['rank','등록일순'],['update','최근 개정순']]:null
    panel.innerHTML=`<section class="shelf">${tools(title,'논문 · 저자 · 저장소',sorts,kinds,papers&&!exact)}<div id="materials"></div>${bottom}</section>`
    bind(()=>{
      let list,render
      if(papers){
        $('#subtitle').textContent=(exact?exact+'년 · ':'')+'제목과 저자, arXiv 번호로 검색할 수 있습니다.'
        list=archive.papers.filter(p=>(exact?+p.date.slice(0,4)===exact:+p.date.slice(0,4)>=year)&&topicOk(p)&&matchPaper(p))
        const field=mode==='update'?'update':'date'
        list.sort((a,b)=>b[field].localeCompare(a[field]));render=p=>paperLine(p)
      }else if(git){
        $('#subtitle').textContent='최근 푸시와 스타·포크 수를 추적합니다. 저장소의 활동은 저자 개인의 활동과 다를 수 있습니다.'
        list=archive.repos.filter(r=>matchRepo(r)&&(!topic||(topic==='linked'?r.links.length:!r.links.length)))
        list.sort((a,b)=>mode==='stars'?b.stars-a.stars:b.push.localeCompare(a.push));render=r=>repoLine(r)
      }else if(watch&&!topic){
        $('#subtitle').textContent='별을 누르면 이 브라우저에 저장됩니다. 관심 활동에서 관련 논문과 푸시를 모아 볼 수 있습니다.'
        list=[...[...teams,...mine].filter(s=>active(watchId(s))&&searchHit(s.name,...s.members)),...people.filter(s=>active('a:'+s.name)&&searchHit(s.name)),...archive.papers.filter(p=>active('p:'+p.id)&&matchPaper(p)),...archive.repos.filter(r=>active('r:'+r.name)&&matchRepo(r))]
        render=s=>s.members?teamRow(s):s.papers?`<div class="jump"><a href="${memberLink(s.name)}">${esc(s.name)}</a><span>${s.rank}위 · ${s.papers.length}편</span>${star('a:'+s.name,s.name)}</div>`:s.id?paperLine(s):repoLine(s)
      }else{
        $('#subtitle').textContent='논문 최초 등록과 마지막 개정, 저장소별 최근 푸시 및 이전에 관측한 푸시입니다.'
        list=logs(watch);render=e=>e.p?paperLine(e.p,e.kind):repoLine(e.r,e.date)
      }
      $('#materials').innerHTML=paginate(list,12,papers?'편':git?'개':'건').map(render).join('')||`<p class="empty">${watch&&!stars.size?'연구자, 팀, 논문, 저장소 옆의 별을 눌러 관심 목록에 추가하세요.':'조건에 맞는 기록이 없습니다.'}</p>`
    })
  }
  function docs(){
    panel.innerHTML=`<section class="docs method"><h2>집계 기준과 출처</h2>
    <h3>랭크 하한과 검증 범위</h3><p>예를 들어 ≥ 22는 랭크가 적어도 22라는 뜻입니다. 정확한 랭크는 더 높을 수 있습니다. ICARM이 점의 독립성을 검증하며 QTrace는 공개 자료의 형식과 점 개수를 검사합니다.</p>
    <dl class="qr-classes">
      <dt lang="en">reported</dt><dd>ICARM에 등재된 하한입니다. 현재 곡선 목록은 모두 이 등급입니다.</dd>
      <dt lang="en">verified</dt><dd>QTrace가 증거를 직접 재검산하고 그 결과를 확인한 경우에만 적용합니다.</dd>
      <dt lang="en">hypothesis</dt><dd>추가 검증이 필요한 가설입니다. 하한 집계에서 제외합니다.</dd>
    </dl>
    <h3>곡선과 기록의 출처</h3><p>유리수체 위 곡선은 ICARM 동형류별로 가장 높은 하한을 한 건씩 표시합니다. 기간은 자료 확인일을 포함한 UTC 등록일 기준입니다. 검색과 하한 필터를 적용해도 순위는 선택한 기간을 기준으로 유지합니다. 결과 저장에는 모든 페이지의 조회 결과와 출처가 포함됩니다. 좌표와 증명서는 포함되지 않습니다.</p>
    <p>제출자와 발견자는 다를 수 있습니다. 발견자·팀·AI 사용 정보는 출처를 검토한 일부 기록에만 표시합니다. AI 사용은 원문에 기재된 내용이며, 제품명만 확인된 기록과 모델까지 확인된 기록은 따로 셉니다. 연표는 최초 발견 시점이나 우선권을 확정하지 않습니다.</p>
    <div class="links">${external('https://elliptic-rank.icarm.cloud/','ICARM · NSF DMS 2425401')}${external('https://dujella.github.io/tors/rankhist.html','Dujella 역대 기록')}</div>
    <h3>논문 범위</h3><p>2020년부터 arXiv 정수론(math.NT) 또는 대수기하(math.AG)에 등록된 글 중 제목에 elliptic curve 또는 elliptic curves가 들어간 글을 수집합니다. 하이픈 표기도 포함합니다. 철회된 글은 제외하고 개정판은 같은 논문으로 묶습니다. 동료 심사를 마치지 않은 원고도 포함됩니다.</p>
    <h3>연구자 순위</h3><p>선택한 기간에 처음 등록된 논문을 공저자마다 한 편씩 셉니다. 동수는 공동 순위이며 최근 등록일, 이름 순으로 나열합니다. 주제 필터는 제목 키워드를 사용하며 검색과 함께 표시할 행만 줄입니다. 90일 변동은 ${pretty(cutoff)}까지의 순위를 당시 등록된 논문 수로 재계산한 값과 비교합니다. 저자명 표기를 기준으로 하므로 동명이인이나 표기 차이가 있을 수 있습니다. 연구의 질과 수상 가능성을 평가하지 않습니다.</p>
    <h3>팀 순위</h3><p>공저 팀은 두 명 이상인 논문의 저자명 전체가 같을 때 한 팀으로 묶습니다. 저자 순서는 무시하며, 연구실이나 소속을 추정하지 않습니다. 내 팀은 직접 지정한 연구자 중 두 명 이상이 함께 쓴 논문을 팀별로 한 번씩 셉니다. 외부 공저자도 허용합니다. 두 순위표는 따로 계산하며 공동 논문이 없는 팀은 순위를 매기지 않습니다. 팀을 만들면 관심 목록에 자동으로 추가됩니다. 직접 만든 팀과 관심 목록은 이 브라우저에만 저장됩니다.</p>
    <h3>GitHub 연결</h3><p>논문 본문·메타데이터나 저장소의 설명으로 확인한 연결만 표시합니다. 참고한 다른 연구자의 코드도 포함합니다. 연결이 없는 경우 대시로 표시합니다. 공개 저장소 ${archive.repos.length}개의 푸시 시각, 스타, 포크 수를 갱신하며 새 저장소 연결은 검토 후 추가합니다.</p>
    <h3>자료 확인 시각</h3><p>arXiv · ${time(archive.pa)}<br>GitHub · 각 저장소에서 마지막 확인 시각을 볼 수 있습니다. 초기 자료는 ${time(archive.seed.checked)} 기준입니다.</p>
    <p>해당 화면을 보는 동안 ICARM은 1시간마다, 논문과 GitHub 자료는 5분마다 갱신을 요청합니다. GitHub 응답은 최대 1시간 재사용하며 실패한 출처는 직전 자료를 유지합니다. 오프라인 파일은 수록 자료만 사용합니다.</p>
    <div class="links">${external('https://arxiv.org/list/math.NT/recent','arXiv 정수론')}${external('https://arxiv.org/list/math.AG/recent','arXiv 대수기하')}${external('https://docs.github.com/en/rest/repos/repos','GitHub API')}${external('https://github.com/whydumb/site','QTrace 원본')}</div></section>`
  }


  function readPapers(xml) {
    const feed=new DOMParser().parseFromString(xml,'application/xml')
    const rows=new Map()
    for(const entry of feed.querySelectorAll('entry')){
      const field=name=>entry.querySelector(name)?.textContent.trim().replace(/\s+/g,' ')||''
      const id=field('id').match(/abs\/(\d{4}\.\d{4,5})(?:v(\d+))?$/)
      const title=field('title'),date=field('published').slice(0,10),update=field('updated').slice(0,10)
      const authors=[...new Set([...entry.querySelectorAll('author name')].map(n=>n.textContent.normalize('NFC').trim().replace(/\s+/g,' ')).filter(Boolean))]
      const comment=entry.getElementsByTagNameNS('*','comment')[0]?.textContent||''
      if(!id||!authors.length||!title||!Date.parse(date)||!Date.parse(update))throw Error('Invalid entry')
      if(!/\belliptic[ -]curves?\b/i.test(title)||date<'2020-01-01'||(id[1]!=='2603.04604'&&/\b(withdrawn|retracted)\b/i.test(comment)))continue
      rows.set(id[1],{id:id[1],title,authors,date,update,v:Number(id[2]||1)})
    }
    if(rows.size<700)throw Error('Incomplete feed')
    return [...rows.values()]
  }
  let lastFailures=[], researchBusy=false
  function syncLabel(checked,failed=[]){
    lastFailures=failed
    if(view==='ranks')return
    $('#fresh').textContent=`${location.protocol==='file:'?'오프라인 자료':'5분마다 확인'} · ${time(checked)}${failed.length?' · '+failed.join(', ')+' 저장본 사용':''}`
  }
  async function refresh(manual=false){
    if(view==='ranks')return ranks.refresh(manual)
    const button=$('#reload')
    if(researchBusy||location.protocol==='file:')return
    researchBusy=true;button.disabled=true;lastCheck=Date.now()
    $('#fresh').textContent='arXiv와 GitHub 확인 중…'
    try{
      const response=await fetch('/api/qtrace/live',{signal:AbortSignal.timeout(35000)})
      if(!response.ok)throw Error()
      const {checked,sources}=await response.json()
      const failed=[]
      try{
        if(!sources.arXiv)throw Error()
        if(sources.arXiv.at>=archive.pa){
          archive.papers=readPapers(sources.arXiv.data)
          archive.pa=sources.arXiv.at
        }
      }catch{failed.push('arXiv')}
      let n=0
      for(const r of archive.repos){
        const row=sources.GitHub?.data?.find(x=>x.name===r.name)
        if(!row||!Number.isFinite(Date.parse(row.push)))continue
        n++
        if(r.checked&&r.checked>sources.GitHub.at)continue
        if(row.push>r.push)r.history=[...(r.history||[]),r.push].slice(-60)
        Object.assign(r,{push:row.push,stars:row.stars,forks:row.forks,archived:row.archived,checked:sources.GitHub.at})
      }
      if(n<archive.repos.length)failed.push('GitHub '+(archive.repos.length-n)+'개')
      archive.checked=checked
      rebuild();syncLabel(checked,failed);save(cacheKey,archive)
      if(view!=='ranks'&&(manual||!panel.contains(document.activeElement)))draw()
    }catch{lastFailures=['연결 지연'];if(view!=='ranks')$('#fresh').textContent='연결 지연 · 저장 자료 표시 · '+time(archive.checked||archive.seed.checked)}
    finally{researchBusy=false;if(view!=='ranks')button.disabled=false}
  }
  const ranks=window.createRankBoard({panel,esc,external,clean,num,time})
  function draw(){
    const [key,id,action]=location.hash.slice(1).split('/')
    const titles={ranks:'타원곡선 연구 아카이브',leaders:'연구자별 논문 수',person:'연구자 프로필',teams:'연구팀별 논문 수',myteams:'내 팀 논문 수',team:'연구팀 프로필',hours:'논문 추이와 순위 변동',library:'타원곡선 논문',github:'GitHub 저장소',logs:'연구 활동 로그',watch:'관심 목록',method:'집계 기준과 출처'}
    view=Object.hasOwn(titles,key)?key:'ranks'
    for(const a of document.querySelectorAll('#tabs a')){
      if(a.id===(view==='person'?'leaders':['team','myteams'].includes(view)?'teams':view))a.setAttribute('aria-current','page')
      else a.removeAttribute('aria-current')
    }
    $('h1').textContent=titles[view]
    document.title=titles[view]+' · QTrace'
    if(view==='ranks')return ranks.show()
    $('#reload').disabled=researchBusy
    $('#summary').textContent=researchSummary()
    if(researchBusy)$('#fresh').textContent='arXiv와 GitHub 확인 중…'
    else syncLabel(archive.checked||archive.seed.checked,lastFailures)
    if(view==='person'||view==='team'){
      let name='';try{name=decodeURIComponent(id)}catch{}
      if(view==='team')return teamPage(name,action==='code')
      return personPage(name,action==='code')
    }
    if(view==='hours')return hours()
    if(view==='method')return docs()
    if(['leaders','teams','myteams'].includes(view))return directory()
    library(view==='library'&&/^\d{4}$/.test(id)?Number(id):0)
  }
  function navigate(){
    filters.set(view,{term,mode,topic,year,page})
    const state=filters.get(location.hash.split('/')[0].slice(1))
    term=state?.term||'';mode=state?.mode||'rank';topic=state?.topic||'';year=state?.year||2020;page=state?.page||0
    if(/^#library\/\d{4}$/.test(location.hash)){term='';topic='';page=0}
    draw();window.scrollTo(0,0)
    if(view!=='ranks'&&Date.now()-lastCheck>=300000)refresh()
  }
  panel.addEventListener('click',e=>{
    const b=e.target.closest('[data-star]')
    if(b){
      const k=b.dataset.star
      if(stars.has(k))stars.delete(k);else stars.add(k)
      save(watchKey,[...stars])
      if(view==='watch')return draw()
      for(const el of panel.querySelectorAll('[data-star]'))if(el.dataset.star===k){
        el.textContent=active(k)?'★':'☆';el.setAttribute('aria-pressed',String(active(k)))
        el.setAttribute('aria-label',el.getAttribute('aria-label').replace(/(해제|등록)$/,active(k)?'해제':'등록'))
      }
      return
    }
    const row=e.target.closest('[data-person],[data-team]')
    if(row&&!e.target.closest('a,button'))location.hash=row.dataset.team?teamLink(row.dataset.team):memberLink(row.dataset.person)
  })
  async function start(){
    panel.textContent='공개 기록을 불러오는 중입니다.'
    const bytes=Uint8Array.from(atob($('#history-payload').textContent),c=>c.charCodeAt(0))
    archive=await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).json()
    archive.pa=archive.seed.checked
    if(location.protocol!=='file:'){
      const saved=read(cacheKey,null)
      if(saved?.seed?.checked===archive.seed.checked&&saved.papers?.length>700&&saved.repos?.length===archive.repos.length)archive=saved
    }
    rebuild();syncLabel(archive.checked||archive.seed.checked)
    window.addEventListener('hashchange',navigate)
    draw()
    if(location.protocol==='file:'){$('#reload').hidden=true;return}
    $('#reload').onclick=()=>refresh(true)
    const check=()=>{if(!document.hidden){if(view==='ranks')ranks.refresh(false);else if(Date.now()-lastCheck>=300000)refresh()}}
    document.addEventListener('visibilitychange',check)
    setInterval(check,15000);check()
  }
  start().catch(error=>{console.error(error);panel.textContent='저장된 자료를 열지 못했습니다. 새로고침해 주세요.'})
})()
