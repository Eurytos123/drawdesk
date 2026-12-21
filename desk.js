const compact=matchMedia('(max-width:850px)'),homeBox=$('homePage'),bioBox=$('bio')
let page='home',intent='filter',mobileRound=0,screenSeq=0,profileTab=0,person=null,stack=[],myself=null
const historyCache=new Map(),regCache=new Map()
try{myself=JSON.parse(localStorage.getItem('drawdesk.me'))}catch{}
const today=()=>new Date(Date.now()+28800000).toISOString().slice(0,10)
const upNext=t=>dateKey(t.endDate)>=today()
const isLive=t=>upNext(t)&&dateKey(t.startDate)<=today()
const isOpen=t=>t.entryOpen&&dateKey(t.deadline||t.startDate)>=today()
const playerStatus=t=>activePlayer.upcoming.entries.get(t.tournamentId)?.status||'Played'
function showPage(next){
 if(next!=='events')filterSeq++
 page=next;screenSeq++;intent='filter';dismiss()
 homeBox.hidden=next!=='home';bioBox.hidden=next!=='bio';$('browserPage').hidden=next!=='events'
 document.querySelectorAll('#nav button').forEach(b=>b.classList.toggle('current',b.dataset.page===(next==='bio'?'mine':next)))
 for(let el of [chip,note,$('clearFilter'),$('seeProfile')])el.hidden=next!=='events'||!activePlayer
 $('lookupBar').hidden=false
 refresh.hidden=next==='info';$('lookupBar').hidden=next==='info';document.querySelector('.sharing').hidden=next==='info'
 finder.placeholder='Enter a player’s name';finder.value=''
 if(next!=="events"){
  version++;refresh.disabled=false;sync.textContent=''
  let link=document.querySelector('header a');link.href='https://www-new.singtennis.org.sg/tournaments/?type=All';link.textContent='STA calendar'
 }
 window.scrollTo(0,0)

}
function resetFilter(){
 filterSeq++;activePlayer=null;autoFocusPlayer=false;dismiss();finder.value='';chip.textContent=note.textContent='';selected='';matches=false
 $('clearFilter').hidden=$('seeProfile').hidden=true
}
function goHome(){
 stack=[];resetFilter();showPage('home');home();remember()
}
function browse(i,k){
 stack=[];resetFilter();showPage('events');yearSel.value=level.value=''
 const tournaments=[...catalog.values()].sort((a,b)=>dateKey(a.startDate).localeCompare(dateKey(b.startDate)))
 let preferred=tournaments.find(isOpen)||tournaments.find(isLive)||tournaments.find(upNext)
 displayTournament(true);choices(i??preferred?.tournamentId);switchTour(k)
}
function home(){
 const ordered=[...catalog.values()].filter(t=>!t.yearOnly&&!t.estimated).sort((a,b)=>dateKey(a.startDate).localeCompare(dateKey(b.startDate)))
 const ongoing=ordered.filter(isLive),open=ordered.filter(t=>isOpen(t)&&!isLive(t)),up=ordered.filter(t=>upNext(t)&&!isOpen(t)&&!isLive(t)),past=ordered.filter(t=>!upNext(t)).reverse()
 let focus=ongoing[0]||open[0]||up[0]||past[0]
 const card=t=>'<button class="fixture '+(drawState(t)==='Draw available'?'':'pending')+'" data-tour="'+t.tournamentId+'"><span class=dateTile>'+shortDate(t.startDate).split(' ').join('<br>')+'</span><span><small>'+'<em class="'+category(t)+'">'+esc(category(t))+'</em>'+' · '+t.startDate.slice(-4)+'</small><b>'+esc(t.tournamentName)+'</b><small>'+esc(t.venue||'Venue pending')+' · '+drawState(t)+'</small></span></button>'
 const block=(title,items)=>'<section class="box schedule"><h2>'+title+'</h2>'+(items.length?items.map(card).join(''):'<p>No tournaments listed right now.</p>')+'</section>'
 homeBox.innerHTML='<section class="hero">'+document.querySelector('.banner .court').outerHTML.replaceAll('fade','homeFade').replaceAll('ball','homeBall').replaceAll('blur','homeBlur')+'<div><span class=tag>'+(isLive(focus)?'ONGOING':isOpen(focus)?'REGISTRATION OPEN':upNext(focus)?'UP NEXT':'RECENT RESULT')+'</span><h1>'+esc(focus.tournamentName)+'</h1><p>'+shortDate(focus.startDate)+' – '+shortDate(focus.endDate)+' '+focus.endDate.slice(-4)+' · '+esc(focus.venue||'Venue pending')+'</p>'+(isOpen(focus)?'<p>Entry deadline '+shortDate(focus.deadline)+'</p>':'')+'<button data-tour="'+focus.tournamentId+'">View tournament</button></div></section><div id=personal></div><div class=homeGrid><div>'+(ongoing.length?block('Ongoing',ongoing):'')+block('Registration open',open)+block('Recent results',past.slice(0,4))+'</div><div>'+block('Upcoming',up.slice(0,4))+'<section class="box meet"><h2>Get in touch</h2><p>Invite the creator of Drawdesk for a hit or share a suggestion.</p><div class="actions"><a class="play" href="https://drawdesk-inbox.genuinepatio.chatgpt.site/play" rel="noreferrer">Let’s play</a><a href="https://drawdesk-inbox.genuinepatio.chatgpt.site/feedback" rel="noreferrer">Feedback</a></div></section></div></div>'
 if(myself){
 let target=$('personal')
 target.innerHTML='<p>Checking entries for '+esc(myself.displayName)+'…</p>'
 registrations(myself).then(r=>{
 target.innerHTML='<h3>My upcoming matches</h3>' + ([...r.entries].map(([i,v])=>'<button class=fixture data-personal="'+i+'">'+esc(catalog.get(i).tournamentName)+' · '+esc(v.schedule||v.status)+' →</button>').join('')||'<p>No upcoming matches found in published lists.</p>')+(r.partial?'<small>Some lists could not be checked.</small>':'')
 })
 }else $('personal').innerHTML='<button data-page=mine>Set my profile to see upcoming matches</button>'
}
async function searchNames(q){
 let keys=[q]
 if(/\bdarr?yl\b/i.test(q))keys.push(q.replace(/\bdarr?yl\b/i,/\bdarryl\b/i.test(q)?'Daryl':'Darryl'))
 const data=await Promise.allSettled(keys.map(searchKey=>playerData('FindPlayer',{searchKey})))
 if(data.every(x=>!x.value))return offlineNames(q)
 return [...new Map(data.flatMap(r=>r.value||[]).map(p=>[p.profileId,p])).values()]
}
async function checkEntries(t){
 let divisions=t.events
 if(!divisions?.length)divisions=(await api('GetTournamentEventLinkedList?id='+t.tournamentId)).map(e=>[e.id,e.name])
 const results=[]
 let partial=false
 for(let n=0;n<divisions.length;n+=4)await Promise.all(divisions.slice(n,n+4).map(async ([id,name])=>{
 let arg='?id='+t.tournamentId+'&eventId='+id
 let [a,b]=await Promise.allSettled([api('GetTournamentParticipantList'+arg),api('GeTournamentDrawDetails'+arg)])
 if(!a.value||!b.value)partial=true
 let names=new Set((a.value||[]).flatMap(x=>x.profiles.map(p=>norm(p.player))))
 let games=convert(b.value||[]).flatMap(r=>r.games)
 results.push({id,name,names,games})
 }))
 return {results,partial}
}
async function registrations(p){
 let entries=new Map(),partial=false
 const name=norm(p.displayName)
 await Promise.all([...catalog.values()].filter(t=>upNext(t)&&(isOpen(t)||isLive(t)||dateKey(t.deadline||t.startDate)<=today()||Date.parse(dateKey(t.startDate))-Date.now()<30*86400000)).map(async t=>{
 try{
 const i=t.tournamentId
 if(!regCache.has(i))regCache.set(i,checkEntries(t))
 let data=await regCache.get(i)
 partial||=data.partial
 for(let d of data.results.sort((a,b)=>a.id-b.id)){
 let games=d.games.filter(m=>m.sides.some(s=>s.name.split(' / ').some(n=>norm(n)===name)))
 if(!games.length&&!d.names.has(name))continue
 let future=games.find(m=>!m.sides.some(s=>s.win||s.note==='Bye')&&m.time)
 let status=games.length?'Drawn':'Registered'
 let item={id:d.id,status,type:/mixed/i.test(d.name)?'Mixed':/double/i.test(d.name)?'Double':'Single',schedule:future?d.name+' · '+future.time+' SGT':''}
 if(!entries.has(i)||future||(!entries.get(i).schedule&&status==='Drawn'))entries.set(i,item)
 }
 }catch{partial=true}
 }))
 return {entries,partial}
}
function roundView(){
 const all=rounds()
 mobileRound=Math.min(mobileRound,all.length-1)
 let r=all[mobileRound]
 view.innerHTML='<div class=roundNav><button id=prevRound aria-label="Previous round" '+(!mobileRound?'disabled':'')+'>‹</button><select id=roundPick aria-label="Draw round">'+all.map((x,i)=>'<option value="'+i+'">'+esc(x.title)+'</option>').join('')+'</select><button id=nextRound aria-label="Next round" '+(mobileRound===all.length-1?'disabled':'')+'>›</button></div><div class=roundCards>'+r.games.map(m=>'<div class="pair '+(selected&&m.sides.some(s=>same(s.name))?'hot':'')+'"><div class=stamp>'+esc([m.number,m.time].filter(Boolean).join(' · '))+'</div>'+m.sides.map(s=>'<button '+(s.name?'data-person="'+esc(s.name)+'"':'disabled')+' class="side '+(s.win?'win ':'')+(selected&&same(s.name)?'sel':'')+'"><span>'+esc([s.seed?'['+s.seed+']':'',s.name||(!s.note?'TBD':''),s.note,s.win?'✓':''].filter(Boolean).join(' '))+'</span><span class=score>'+esc(s.score.join('  '))+'</span></button>').join('')+'</div>').join('')+'</div>'
 $('roundPick').value=mobileRound
 $('roundPick').onchange=e=>{mobileRound=+e.target.value;roundView();remember()}
 $('prevRound').onclick=()=>{mobileRound--;roundView();remember()}
 $('nextRound').onclick=()=>{mobileRound++;roundView();remember()}
 let box=view.querySelector('.roundCards'),hot=box.querySelector('.hot')
 if(hot)box.scrollTop=hot.getBoundingClientRect().top-box.getBoundingClientRect().top-12
}
compact.onchange=()=>{if(page==='events'&&rounds().length&&!matches)render()}
function personLink(n){if(n==='Unnamed player')return esc(n);return '<button class=personLink data-person="'+esc(n)+'">'+esc(n)+'</button>'}
function nameLinks(n){return n.split(' / ').map(personLink).join(' / ')}
function saveMine(p){
 try{
 myself={displayName:p.displayName,profileId:p.profileId}
 localStorage.setItem('drawdesk.me',JSON.stringify(myself))
 }catch{alert('This browser cannot save your profile.')}
 openBio(p,false)
}
function chooseMine(){
 showPage('bio');person=null;intent='save';finder.placeholder='Search for your STA name'
 bioBox.innerHTML='<div class="box pad"><h2>Set my profile</h2><p>Choose your name in the search above. Your STA name and ID will be saved on this browser only.</p></div>'
 finder.focus()
}
async function resolvePerson(name,id,action){
 let tick=screenSeq
 try{
 let found=await searchNames(name)
 if(!found.some(x=>norm(x.displayName)===norm(name))&&name.includes(' ')){
 let more=await searchNames(norm(name).split(' ').sort((a,b)=>b.length-a.length)[0])
 found=more.filter(x=>norm(x.displayName)===norm(name)).concat(found)
 }
 if(tick!==screenSeq)return
 let exact=found.filter(x=>norm(x.displayName)===norm(name)),p=id?found.find(x=>x.profileId===id):exact.length===1?exact[0]:null
 if(p){action(p);return}
 bioBox.innerHTML=backButton()+'<div class="box pad"><h2>'+esc(name)+'</h2><p>'+(found.length?'Choose the matching STA profile.':'No exact STA profile found. Try the player search above.')+'</p><div id=identities></div></div>'
 for(let option of found){
 let b=document.createElement('button');b.textContent=option.displayName+' · STA '+option.profileId+' · '+(option.nationalityName||'');b.onclick=()=>action(option);$('identities').append(b)
 }
 }catch{if(tick===screenSeq)bioBox.innerHTML=backButton()+'<p>Could not reach the STA directory. Try searching again.</p>'}
}
function saveScreen(){
 stack.push({page,person,profileData,profileTab,scroll:window.scrollY,html:bioBox.innerHTML})
}
function backButton(){return '<button class=back id=backBio>← '+(stack.length||history.state?.drawdesk?'Back':'Home')+'</button>'}
function backBio(){
 if(history.state?.drawdesk){history.back();return}
 let last=stack.pop()
 if(!last)return goHome()
 if(last.page==='bio'&&last.person&&last.profileData){
 person=last.person;profileData=last.profileData;profileTab=last.profileTab;showPage('bio');bioBox.innerHTML=last.html;intent=profileTab===2?"compare":"filter"
 }else if(last.page==='events'){
 showPage('events');displayTournament(!!picker.value);banner();if(picker.value)load()
 }else goHome()
 requestAnimationFrame(()=>window.scrollTo(0,last.scroll))
}
function openNames(n){
 saveScreen();showPage('bio')
 bioBox.innerHTML=backButton()+'<p>Finding '+esc(n)+'…</p>'
 if(n.includes(' / ')){
 bioBox.innerHTML=backButton()+'<div class="box pad"><h2>Choose a player</h2>'+nameLinks(n)+'</div>';return
 }
 if(activePlayer&&norm(n)===norm(activePlayer.p.displayName))return openBio(activePlayer.p,false)
 resolvePerson(n,null,p=>openBio(p,false))
}
async function loadSingles(p){
 const now=Date.now(),rows=new Map()
 let partial=false
 try{
 if(p.local)throw Error()
 for(let pageNumber=1;;pageNumber++){
 let data=await playerData('GetPlayerTournamentMatchesList',{...paramsFor(p),eventType:'Single',fromDate:'2024-12-31T16:00:00.000Z',toDate:new Date(now).toISOString(),pageNumber,pageSize:10})
 let before=rows.size
 for(let t of data.filter(discover))for(let r of parseSingles([t],p.displayName,now))rows.set(r.id,{...r,tid:+t.tournamentId})
 if(data.length<10)break
 if(pageNumber>=40||before&&rows.size===before&&data.every(t=>t.matches?.some(m=>rows.has(m.matchId)))){partial=true;break}
 }
 }catch{partial=true}
 if(partial&&!rows.size)return localRows(p)
 return {partial,rows:[...rows.values()].sort((a,b)=>b.stamp-a.stamp||b.id-a.id)}
}
function singles(p){
 if(!historyCache.has(p.profileId))historyCache.set(p.profileId,loadSingles(p))
 return historyCache.get(p.profileId)
}
const recordWL=rs=>rs.filter(r=>r.win).length+'W · '+rs.filter(r=>!r.win).length+'L'
function resultsHtml(rs){
 return rs.map(r=>'<div class=record><span class="badge '+(r.win?'':'loss')+'">'+(r.win?'W':'L')+'</span><span class=when>'+esc(r.date)+'</span><div>'+personLink(r.opponent)+'<small>'+esc(r.tournament)+'</small></div><div class=score>'+esc([r.score,r.note].filter(Boolean).join(' · ')||'No score')+'</div></div>').join('')||'<p>No recorded matches.</p>'
}
function finish(rs){
 let last=[...rs].sort((a,b)=>b.stamp-a.stamp||a.id-b.id)[0],round=roundIndex[last.id]
 if(!round)return [0,recordWL(rs)]
 const division=divisionIndex[last.id],name=catalog.get(last.tid)?.events?.find(([k])=>k===division)?.[1]||''
 if(/\(P?Q\)/i.test(name))return [1,'Qualifying · '+(isNaN(+round)?round:'Round of '+round)]
 if(round==='Final')return last.win?[100,'Champion']:[99,'Runner-up']
 if(round==='Semifinal')return [98,'Semifinal']
 if(round==='Quarterfinal')return [97,'Quarterfinal']
 return [90-Math.log2(+round||512),'Round of '+round]
}
function groupResults(rows){
 const groups=new Map()
 for(let r of rows){
 let key=r.tid+'-'+(divisionIndex[r.id]||'')
 if(!groups.has(key))groups.set(key,[])
 groups.get(key).push(r)
 }
 return [...groups.values()]
}
let profileData=null
async function openBio(p,push=true){
 if(push)saveScreen()
 showPage('bio');person=p;profileTab=0;profileData=null;opponentProfile=null;remember()
 let tick=screenSeq
 bioBox.innerHTML=backButton()+'<div class="box pad"><h2>'+esc(p.displayName)+'</h2><p>Loading STA results…</p></div>'
 const [d,h]=await Promise.all([rankings(p),singles(p)])
 if(tick!==screenSeq)return
 profileData={d,h};paintBio()
}
function paintBio(){

 const {d,h}=profileData,p=person,rs=h.rows.filter(r=>!playedOnly||!r.admin),played=h.rows.filter(r=>!r.admin),recent=rs.slice(0,historyLimit||undefined),groups=groupResults(recent)
 const best=groupResults(h.rows).filter(g=>g.some(r=>!r.admin)).sort((a,b)=>finish(b)[0]-finish(a)[0])[0]
 const metric=(label,val)=>'<div><small>'+label+'</small><b>'+esc(val)+'</b></div>'
 const wtn=v=>+v>0?(Math.trunc((Number(v)+1e-8)*10)/10).toFixed(1):'—'
 let html=backButton()+shareButton('profile')+'<section class="box history"><div class="row"><div><h2>'+esc(p.displayName)+'</h2><small>'+(p.profileId<0?'Draw archive':'STA '+esc(p.profileId))+' · '+esc(d?.rankingUpdate?.split(',')[0]||'Update unavailable')+'</small></div><button id=setMine>'+(myself?.profileId===p.profileId?'Change my profile':'Set as my profile')+'</button></div><div class=metrics>'+metric('Singles points',pointsText(d?.singlePoints))+metric('Singles rank',d?.singleRanking?'#'+d.singleRanking:'—')+metric('Singles WTN',wtn(d?.wtnSinglePoints))+metric('Doubles WTN',wtn(d?.wtnDoublePoints))+'</div><div class="tabs profileTabs">'+['Overview','Tournaments','Head-to-head','Tournament points'].map((n,i)=>'<button data-tab="'+i+'" class="'+(i===profileTab?'on':'')+'">'+n+'</button>').join('')+'</div>'
 if(h.partial&&profileTab!==3)html+='<p>STA history is incomplete. Refresh to retry.</p>'
 if(profileTab===0){
 html+='<div class=summary><div><small>Recorded singles · played</small><strong class=smallnum>'+recordWL(played)+'</strong></div><div><small>Last '+Math.min(10,recent.length)+' · newest first</small><div class=recent>'+recent.slice(0,10).map(r=>'<span class="badge '+(r.win?'':'loss')+'">'+(r.win?'W':'L')+'</span>').join('')+'</div></div></div>'
 if(best&&finish(best)[0])html+='<div class=info>Best verified singles finish<br><b>'+finish(best)[1]+'</b> · '+esc(best[0].tournament)+'</div>'
 }
 if(profileTab===3)html+=pointsPanel(d)
 else if(profileTab!==2){
 html+=controls(recent,rs)
 html+=profileTab?'<button id=filterBio>View draws and registrations</button><p>Rounds are shown where verified against STA draws. Expand a tournament for match results.</p>'+(groups.map((g,i)=>yearBreak(groups.map(a=>a[0]),i,recent)+'<details><summary>'+esc(g[0].tournament)+'<small>'+esc(catalog.get(g[0].tid)?.events?.find(([k])=>k===divisionIndex[g[0].id])?.[1]||'Singles')+' · '+(finish(g)[0]?finish(g)[1]+' · ':'')+recordWL(g)+'</small></summary>'+resultsHtml(g)+'</details>').join('')||'<p>No tournaments found.</p>'):recent.map((r,i)=>yearBreak(recent,i,recent)+resultsHtml([r])).join("")
 }else html+='<div id=duel><h3>Compare singles records</h3><p>Use the player search above to choose an opponent. Only played matches count.</p></div>'
 bioBox.innerHTML=html+'</section>'
 intent=profileTab===2?'compare':'filter'
 finder.placeholder=profileTab===2?'Search for an opponent':'Enter a player’s name'
}
async function compareWith(other){
 if(other.profileId===person.profileId){$('duel').textContent='Choose a different player.';return}
 opponentProfile=other;remember();let seq=++screenSeq
 $('duel').textContent='Comparing singles records…'
 let h=await singles(other)
 if(seq!==screenSeq||!$('duel'))return
 let a=profileData.h.rows.filter(r=>!r.admin),b=h.rows.filter(r=>!r.admin),ids=new Set(b.map(r=>r.id)),direct=a.filter(r=>ids.has(r.id))
 let shared=[...new Set(a.map(r=>norm(r.opponent)))].filter(n=>n!=='opponent unlisted'&&b.some(r=>norm(r.opponent)===n))
 $('duel').innerHTML='<h3>'+esc(person.displayName)+' vs '+personLink(other.displayName)+'</h3><p>Played singles · '+esc(person.displayName)+'’s perspective</p>'+(h.partial?'<p>Incomplete opponent history.</p>':'')+'<div class=info>'+recordWL(direct)+'</div>'+resultsHtml(direct)+'<h3>Common opponents ('+shared.length+')</h3><p>Matched by name. Records follow the player order above.</p>'+shared.map(n=>'<div class=common>'+personLink(a.find(r=>norm(r.opponent)===n).opponent)+'<span>'+recordWL(a.filter(r=>norm(r.opponent)===n))+'</span><span>'+recordWL(b.filter(r=>norm(r.opponent)===n))+'</span></div>').join('')
}
function navigate(dest){
 if(dest==='home')goHome()
 if(dest==='events')browse()
 if(dest==='search'){if(page!=='events')goHome();intent='filter';finder.placeholder='Enter a player’s name';finder.focus();finder.scrollIntoView({block:'center'})}
 if(dest==='mine'){
 stack=[]
 if(!myself)return chooseMine()
 showPage('bio');bioBox.innerHTML='<p>Opening your STA profile…</p>'
 resolvePerson(myself.displayName,myself.profileId,p=>openBio(p,false))
 }
}
document.addEventListener('click',e=>{
 let b=e.target.closest('button')
 if(!b)return
 if(b.dataset.page)return navigate(b.dataset.page)
 if(b.dataset.tour)return browse(+b.dataset.tour)
 if(b.dataset.personal)return resolvePerson(myself.displayName,myself.profileId,p=>selectPerson(p,+b.dataset.personal))
 if(b.dataset.person)return openNames(b.dataset.person)
 if(b.dataset.tab!=null){
  screenSeq++;profileTab=+b.dataset.tab;opponentProfile=null;paintBio();remember()
  if(profileTab===2)finder.focus()
 }
 if(b.id==='playedToggle'){playedOnly=!playedOnly;paintBio();remember()}
 if(b.id==='setMine'){if(myself?.profileId===person.profileId)chooseMine();else saveMine(person)}
 if(b.id==='filterBio'){stack=[];selectPerson(person)}
 if(b.id==='backBio')backBio()
})
$('brand').onclick=goHome
$('brand').onkeydown=e=>{if(e.key==='Enter')goHome()}
$('seeProfile').onclick=()=>openBio(activePlayer.p)
refresh.onclick=async()=>{
 let tick=screenSeq
 historyCache.clear();rankingCache.clear();regCache.clear()
 if(page==='bio')return person&&intent!=='save'?openBio(person,false):chooseMine()
 refresh.disabled=true;await calendar()
 if(tick!==screenSeq)return
 refresh.disabled=false
 if(page==='home')return home()
 if(activePlayer)return selectPerson(activePlayer.p,tour)
 if(picker.disabled)return goHome()
 if(!current().legacy)load()
}
