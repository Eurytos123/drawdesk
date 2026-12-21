const $=id=>document.getElementById(id),esc=x=>String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;'),norm=x=>String(x).toLowerCase().trim().replace(/\s+/g,' '),key=x=>norm(x).split(' / ').sort().join('|')
const icons={dates:'M3 5h18v16H3zM3 10h18M7 3v4m10-4v4',place:'M20 10Q20 15 12 22Q4 15 4 10a8 8 0 1 1 16 0M15 10a3 3 0 1 1-6 0a3 3 0 1 1 6 0',refresh:'M21 4v6h-6M21 10a9 9 0 1 0-2 8',search:'M17 10a7 7 0 1 1-14 0a7 7 0 1 1 14 0M15 15l6 6',time:'M21 12a9 9 0 1 1-18 0a9 9 0 1 1 18 0M12 7v5l4 2',user:'M16 8a4 4 0 1 1-8 0a4 4 0 1 1 8 0M4 21q0-7 8-7t8 7',exportBtn:'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5'}
const icon=k=>'<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="'+icons[k]+'"/></svg>'
for(let i of ['dates','place','refresh','exportBtn'])$(i).insertAdjacentHTML('afterbegin',icon(i))
finder.before(document.createRange().createContextualFragment(icon('search')))
query.before(document.createRange().createContextualFragment(icon('search')))
const yearSel=$('season'),picker=$('tournament')
const catalog=new Map(seasons.filter(relevant).map(t=>[t.tournamentId,t]))
let tour=335,id=26,selected='',matches=false,version=0
let cache={},entry={},status={},events={}
const current=()=>catalog.get(tour),venue=()=>current().venue||'See STA listing'
const rows=()=>entry[id]||[],rounds=()=>cache[id]||[],same=n=>key(n)===key(selected),pts=x=>x==null?'—':x.toLocaleString('en',{minimumFractionDigits:2,maximumFractionDigits:2})
const source=()=>current().slug?'https://www-new.singtennis.org.sg/tournaments/'+encodeURIComponent(current().slug)+'?type=drawResult':'https://www-new.singtennis.org.sg/tournaments/?type=All'
const category=t=>t.tournamentLevelName.split(/[ /]/)[0]
const dateKey=d=>d.split('/').reverse().join('-')
function shortDate(d){let [day,m,y]=d.split('/');return +day+' '+'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ')[+m-1]}
function choices(prefer){
 const all=[...catalog.values()].filter(t=>(!activePlayer||activePlayer.records.has(t.tournamentId))&&t.startDate.endsWith(yearSel.value)&&(!level.value||category(t)===level.value)).sort((a,b)=>dateKey(b.startDate).localeCompare(dateKey(a.startDate))||b.tournamentId-a.tournamentId)
 if(activePlayer){
 note.textContent=all.length+' tournament'+(all.length===1?'':'s')+' · '+[...new Set(all.map(t=>playerStatus(t)))].map(k=>all.filter(t=>playerStatus(t)===k).length+' '+k.toLowerCase()).join(' · ')+(activePlayer.partial?' · Incomplete STA history. Refresh to retry.':'')
 }
 picker.replaceChildren()
 for(let t of all)picker.add(new Option((activePlayer?playerStatus(t)+' · ':'')+(t.yearOnly?t.startDate.slice(-4):shortDate(t.startDate))+' · '+t.tournamentName,t.tournamentId))
 for(const o of picker.options)markOption(o,catalog.get(+o.value))
 $('coverage').textContent=''
 $('total').textContent='('+all.length+')'
 if(!all.length)picker.add(new Option('No matching tournaments',''))
 if(all.some(t=>t.tournamentId===prefer))picker.value=prefer
}
function options(prefer){
 let pairs=current().events||[]
 events=Object.fromEntries(pairs)
 eventSel.replaceChildren()
 for(let [k,name] of pairs)eventSel.add(new Option(name,k))
 id=events[prefer]?+prefer:pairs.find(([k])=>[26,114,119].includes(k))?.[0]||pairs[0]?.[0]||0
 eventSel.disabled=query.disabled=!id
 if(!id)eventSel.add(new Option('No divisions listed',0))
 eventSel.value=id
}
function banner(){
 let t=current()
 document.querySelector('.banner .tag').textContent=category(t).toUpperCase()+' · '+t.startDate.slice(-4)
 document.querySelector('.banner h1').textContent=t.tournamentName
 dates.innerHTML=(t.estimated?"Match dates · ":"")+icon('dates')+esc(shortDate(t.startDate)+' – '+shortDate(t.endDate)+' '+t.endDate.slice(-4))
 if(t.yearOnly)dates.textContent=t.startDate.slice(-4)+' · Exact dates unavailable'
 place.innerHTML=icon('place')+esc(venue())
 picker.title=t.tournamentName
 let link=document.querySelector('header a')
 link.href=source()
 link.textContent=t.slug?'STA website':'STA calendar'
}
function switchTour(prefer){
 if(!picker.value){displayTournament(false);remember();return}displayTournament(true)
 selected="";matches=false;mobileRound=0
 autoFocusPlayer=!!activePlayer
 tour=+picker.value;picker.classList.toggle("muted",drawState(current())!=="Draw available")
 cache={};entry={};status={}
 if(tour===335)for(let k of order){cache[k]=archive[k].bracket;entry[k]=archive[k].players}
 if(tour===401)snapshot.forEach((r,i)=>entry[114+i]=r)
 for(let [k,bracket] of Object.entries(savedDraws[tour]||{})){
 cache[k]=bracket
 entry[k]=[...new Set(bracket.flatMap(r=>r.games.flatMap(m=>m.sides.map(s=>s.name))).filter(Boolean))].map(p=>[p,null])
 }
 if(current().legacy){options();banner();remember();version++;layout.hidden=true;document.querySelector('.divisionFilters').hidden=true;refresh.disabled=false;sync.textContent='';$('coverage').textContent='Verified in player history · Full draw unavailable. Search a player for individual results.';return}
 options(prefer??preferredEvent(current().events||[]));banner();remember();return load()
}
async function calendar(){
 try{
 let groups=await api('GetTournamentList',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({entryStatus:'All',progressStatus:'All',type:'All',tournamentName:'',tournamentFromDate:null,tournamentToDate:null,pageNumber:1,pageSize:999})})
 for(let t of groups.flatMap(g=>g.tournamentResps)){
 if(!relevant(t))continue
 catalog.set(t.tournamentId,{...catalog.get(t.tournamentId),...t})
 }
 if(page==='home')home();else if(page==='events'&&!picker.disabled){choices(tour);banner()}
 $('calendarNote').textContent=''
 }catch{$('calendarNote').textContent='Using saved tournament list · Refresh to retry'}
}
const api=async (path,init={})=>{let res=await fetch('https://api.singtennis.org.sg/web-api/Tournament/'+path,{...init,cache:'no-store',credentials:'omit',signal:AbortSignal.timeout(12000)});let j=await res.json();if(j.status!=='Success'||!Array.isArray(j.data))throw Error();return j.data}
function convert(data){return data.map(r=>({title:/^\d+$/.test(r.roundOf)?'Round of '+r.roundOf:r.roundOf,games:r.matches.map(m=>({number:m.matchNumber,time:m.matchTime,sides:[0,1].map(i=>{let p=m.players[i]||{},code=m['side'+(i+1)+'Status'];return {name:p.details?.map(x=>x.name.trim().replace(/\s+/g,' ')).join(' / ')||'',note:({0:'Pending qualifier',2:'Walkover',3:'No show',4:'Bye',5:'Retired',6:'Defaulted'})[code]||'',win:p.isWinner,seed:p.seed,score:(p.results||[]).map(x=>x.score+(x.tiebreakerScore>0&&!x.isWin?'('+x.tiebreakerScore+')':''))}})}))}))}
async function load(){
 const n=++version,t=current()
 sync.textContent='Checking STA…';refresh.disabled=true
 query.value='';layout.classList.remove('searching')
 focusEntry()
 render()
 if(t.slug&&!t.venue){
 fetch('https://api.singtennis.org.sg/web-api/Tournament/GetTournamentInfoBySlug',{credentials:'omit',method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({slug:t.slug})}).then(r=>r.json()).then(j=>{if(j.data?.venue&&n===version){current().venue=j.data.venue;banner();render()}}).catch(()=>{})
 }
 try{
 let divisions=await api('GetTournamentEventLinkedList?id='+tour)
 if(n!==version)return
 if(divisions.length){current().events=divisions.filter(e=>tour!==36||/Open/.test(e.name)).map(e=>[e.id,e.name.trim().replace(/\s+/g,' ')]);options(id)}
 }catch{if(n!==version)return;if(!id){refresh.disabled=false;sync.textContent='Could not load divisions';render();return}}
 if(!id){refresh.disabled=false;sync.textContent='Calendar listing only';render();return}
 let k=id,arg='?id='+tour+'&eventId='+k
 let [a,b]=await Promise.allSettled([api('GetTournamentParticipantList'+arg),api('GeTournamentDrawDetails'+arg)])
 if(n!==version)return
 try{
 if(a.value?.length||!rows().length&&a.value)entry[k]=a.value.map(x=>[x.profiles.map(p=>p.player.trim().replace(/\s+/g,' ')).join(' / '),x.points])
 if(b.value?.length||!rounds().length&&b.value)cache[k]=convert(b.value).filter(r=>r.games.length)
 for(let r of rounds())for(let m of r.games)for(let s of m.sides)if(s.name&&!rows().some(([p])=>key(p)===key(s.name))){entry[k]??=[];entry[k].push([s.name,null])}
 status[k]=a.value&&b.value?'Updated '+new Date().toLocaleTimeString('en-SG',{timeZone:'Asia/Singapore',hour:'2-digit',minute:'2-digit'})+' SGT':'Partial update · check STA'
 }catch{status[k]='Update failed · check STA'}
 if(!b.value?.length&&rounds().length)status[k]='Saved draw · check STA'
 if(!a.value&&!b.value)status[k]=rows().length?'Saved data · refresh failed':'STA unavailable · retry'
 if(rounds().length)t.ready=true
 if(b.value&&!rounds().length&&!t.ready)t.missing=true
 if(picker.selectedOptions[0])markOption(picker.selectedOptions[0],t)
 picker.classList.toggle('muted',drawState(t)!=='Draw available')
 sync.textContent=status[k];refresh.disabled=false
 focusEntry()
 render()
}
function emptyText(){
 if(refresh.disabled)return 'Checking STA for entries and draws…'
 if(!id)return sync.textContent==='Calendar listing only'?'STA lists this tournament without divisions or draws.':'Could not load divisions. Try Refresh.'
 if(!status[id]?.startsWith('Updated'))return 'Could not verify the draw. Try Refresh or check STA.'
 return 'STA has no draw available for this division.'
}
function choose(p){autoFocusPlayer=false;mobileRound=0;selected=p;remember();query.value='';layout.classList.remove('searching');render();if(innerWidth<=850)$('profile').scrollIntoView({block:'nearest'})}
function roster(center=false){
let words=norm(query.value).split(' ');list.replaceChildren()
entries.textContent=(events[id]||'').includes('Doubles')?'Pairs':'Players'
rows().forEach(([p,v],i)=>{if(!words.every(w=>norm(p).includes(w)))return
let b=document.createElement('button');b.className='entry'+(same(p)?' active':'');b.innerHTML='<small>'+(i+1)+'</small><span>'+esc(p)+'</span><small>'+pts(v)+'</small>';b.onclick=()=>choose(p);let row=document.createElement('div');row.className='rosterLine';row.append(b);let link=document.createElement('button');link.className='openPlayer';link.setAttribute('aria-label','View profile for '+p);link.title='View profile';link.innerHTML=icon('user');link.onclick=()=>openNames(p);row.append(link);list.append(row)})
count.textContent=list.childElementCount
if(!list.childElementCount)list.innerHTML='<div class=pad>'+ (query.value?'No matching entries':refresh.disabled?'Loading entries…':'No entries listed')+'</div>'
if(center&&list.querySelector('.active')){let b=list.querySelector('.active');list.scrollTop+=b.getBoundingClientRect().top-list.getBoundingClientRect().top-list.clientHeight*.35}
}
function games(){return rounds().flatMap(r=>r.games.map(m=>({...m,round:r.title,me:m.sides.find(s=>same(s.name)),opp:m.sides.find(s=>!same(s.name))})).filter(m=>m.me&&selected))}
function result(m){let detail= m.me.score.map((x,i)=>{let y=m.opp.score[i]??'';return x.split('(')[0]+'–'+y.split('(')[0]+((x+y).match(/\(\d+\)/)?.[0]||'')}).join(' ');return [detail,m.me.note||m.opp.note].filter(Boolean).join(' · ')||'No score'}
function render(){
treeBtn.disabled=!rounds().length;
roster(true)
profile.hidden=!selected&&!activePlayer;layout.classList.toggle('noDraw',!rounds().length&&!selected);playerBtn.disabled=matchBtn.disabled=!selected
let mine=games(),m=mine.find(x=>!x.sides.some(s=>s.win)&&x.opp.note!=='Bye')||mine.at(-1),v=rows().find(([p])=>same(p))?.[1],ready=rounds().length>0,initials=selected.split(' / ')[0].split(' ').filter((x,i,a)=>!i||i===a.length-1).map(x=>x[0]).join('')
let fact=(i,label,value)=>'<div><small>'+icon(i)+label+'</small><b>'+(label==='Opponent'&&m?.opp.name?nameLinks(value):esc(value))+'</b></div>'
profile.innerHTML='<div class=name><div class=avatar>'+esc(initials)+'</div><div><h2>'+nameLinks(selected)+'</h2><small>'+esc(events[id])+(v!=null?' &nbsp; · &nbsp; '+pts(v)+' entry pts':'')+'</small></div></div><div class=facts>'+fact('user','Opponent',m?.opp.name||m?.opp.note||'Pending draw')+fact('time','Match time (SGT)',m?.time||'To be announced')+fact('place','Tournament venue',venue())+'</div>'+
(!ready?'':!m?'<div class=info>No matching draw entry. Check the qualifying event or STA listing.</div>':'<div class=info>'+esc(m.round+' · '+m.number+' · '+result(m))+'</div>')
treeBtn.className=!matches?'on':'';matchBtn.className=matches===true?'on':'';playerBtn.className=matches==='profile'?'on':''
exportBtn.innerHTML=icon('exportBtn')+(ready?'Export CSV':'Entry CSV')
exportBtn.style.display=matches==='profile'||!rows().length?'none':''
if(activePlayer&&autoFocusPlayer&&!selected){
 let types=activePlayer.records.get(tour)
 profile.innerHTML='<h2>'+personLink(activePlayer.p.displayName)+'</h2><p class=sub>'+esc([...types.keys()].map(k=>({Single:'Singles',Double:'Doubles',Mixed:'Mixed doubles'})[k]).join(' · '))+' recorded at this tournament. '+(refresh.disabled?'Checking entries…':'No matching entry in this division. Check the other events or qualifiers.')+'</p>'
}else if(!rows().length&&!ready){profile.innerHTML='<h2>'+esc(events[id]||'Tournament information')+'</h2><p class=sub>'+esc(venue())+'</p>'}

if(!ready){view.innerHTML='<div class=empty>'+esc(emptyText())+(!id?'<p><a style="margin:16px auto 0;width:fit-content" target=_blank rel=noopener href="'+esc(source())+'">Open STA listing →</a></p>':'')+'</div>';return}
if(matches){view.innerHTML=mine.map(x=>'<div class=line><small>'+esc(x.round+' · '+x.number+' · '+(x.time||'Time pending')+' SGT')+'</small><b>'+esc(x.opp.note==='Bye'?'Bye':x.me.win?'Won':x.opp.win?'Lost':'Scheduled')+'</b> · '+(x.opp.name?nameLinks(x.opp.name):esc(x.opp.note||'Opponent pending'))+' &nbsp; '+esc(result(x))+'<small>'+esc(venue())+'</small></div>').join('')||'<div class=empty><h3>No matches listed yet</h3><p class=sub>Match times and set scores will appear here when available.</p><a style="display:inline-flex;margin-top:18px" target=_blank href="'+source().split('?')[0]+'?type=schedule">STA schedule</a></div>';return}
if(compact.matches){roundView();return}
let d=rounds(),height=(events[id]||'').includes('Doubles')?195:132
let route=[],pos=-1
d.forEach((r,i)=>{
let actual=r.games.findIndex(g=>g.sides.some(s=>selected&&same(s.name)))
pos=actual>=0?actual:pos>=0?Math.floor(pos/2):-1
let game=r.games[pos]
if(actual<0&&game&&(game.sides.some(s=>s.win)||game.sides.every(s=>s.name)))pos=-1
route.push(pos)
if(game?.sides.some(s=>s.win&&!same(s.name)))pos=-1
})
view.innerHTML=(ready?'<div class="flex jumps">'+d.map((r,i)=>'<button data-round="'+i+'">'+esc(r.title)+'</button>').join('')+'</div>':'')+'<div class=foot><span class=dot></span>'+esc(selected||'Draw')+' · Singapore time · Dashed outline indicates a possible match'+'</div><div class=scroll><div class=tree>'+d.map((r,i)=>'<div class=col><div class=round>'+esc(r.title)+'</div>'+r.games.map((x,j)=>{
let h=height*d[0].games.length/r.games.length,hot=x.sides.some(s=>selected&&same(s.name))
return '<div class=slot style="height:'+h+'px"><div class="pair '+(hot?'hot':route[i]===j?'possible':'')+'">'+(i?'<i class=lead></i>':'')+(i<d.length-1?'<i class="wire '+(j%2?'bottom':'')+'" style="height:'+(h/2+1)+'px"></i>':'')+(ready?'<div class=stamp>'+esc([x.number,x.time].filter(Boolean).join(' · '))+'</div>':'')+x.sides.map(s=>'<button '+(ready&&s.name?'data-p="'+esc(s.name)+'"':'disabled')+' class="side '+(selected&&same(s.name)?'sel ':'')+(s.win?'win':'')+'"><span>'+esc((s.seed?'['+s.seed+'] ':'')+(s.name||(!s.note?'TBD':''))+(s.note?' '+s.note:'')+(s.win?' ✓':''))+'</span><span class=score>'+esc(s.score.join('  '))+'</span></button>').join('')+'</div></div>'}).join('')+'</div>').join('')+'</div></div>'
view.querySelectorAll('[data-p]').forEach(b=>b.onclick=()=>openNames(b.dataset.p))
let sc=view.querySelector('.scroll'),el=sc.querySelector('.hot');view.querySelectorAll('[data-round]').forEach(b=>b.onclick=()=>{
mobileRound=+b.dataset.round;remember();let col=sc.querySelectorAll('.col')[+b.dataset.round],target=col.querySelector('.hot,.possible')||col.querySelector('.pair')
if(target){sc.scrollLeft+=col.getBoundingClientRect().left-sc.getBoundingClientRect().left-22;sc.scrollTop+=target.getBoundingClientRect().top-sc.getBoundingClientRect().top-76}
})
if(el)sc.scrollTop=el.getBoundingClientRect().top-sc.getBoundingClientRect().top-120
}
query.oninput=()=>{layout.classList.toggle('searching',!!query.value);roster()}
query.onkeydown=e=>{if(e.key==='Enter')list.querySelector('button')?.click()}
eventSel.onchange=()=>{selected='';mobileRound=0;matches=false;autoFocusPlayer=!!activePlayer;id=+eventSel.value;remember();load()}
yearSel.onchange=level.onchange=()=>{if(activePlayer)applyPlayerFilters();else{choices();switchTour()}}
picker.onchange=()=>switchTour()
playerBtn.onclick=()=>openNames(selected)
treeBtn.onclick=()=>{matches=false;render();remember()};matchBtn.onclick=()=>{matches=true;render();remember()}
exportBtn.onclick=()=>{
let data=rounds().length?[['Event','Round','Match','Time SGT','Tournament venue','Side A','Side B','Sets A','Sets B','Winner','Status A','Status B'],...rounds().flatMap(r=>r.games.map(m=>[events[id],r.title,m.number,m.time,venue(),...m.sides.map(s=>s.name),...m.sides.map(s=>s.score.join(' ')),m.sides.find(s=>s.win)?.name,...m.sides.map(s=>s.note)]))]:[['Event','Entry','Points'],...rows().map(a=>[events[id],...a])]
let a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\ufeff'+data.map(r=>r.map(x=>'"'+String(x??'').replace(/^[=+@-]/,"'$&").replaceAll('"','""')+'"').join(',')).join('\r\n')],{type:'text/csv'}));a.download='STA-'+tour+'-'+id+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)}
