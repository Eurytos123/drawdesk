// STA directory identities are keyed by profile ID, independent of tournament entry IDs.
const finder=document.getElementById('finder'),hits=document.getElementById('hits'),chip=document.getElementById('chip'),note=document.getElementById('filterNote')
const rankingCache=new Map()
let observer,activePlayer=null,searchSeq=0,filterSeq=0,debounce,autoFocusPlayer=false
const paramsFor=p=>({profileId:String(p.profileId),token:p.token})
const pointsText=n=>n==null?'—':Number(n).toLocaleString('en-SG',{maximumFractionDigits:3})
function rankings(p){
 let key=p.profileId
 if(!rankingCache.has(key))rankingCache.set(key,(p.local?Promise.resolve(null):playerData('GetPlayerDetails',paramsFor(p))).then(d=>d||savedPoints(p)).catch(()=>{rankingCache.delete(key);return savedPoints(p)}))
 return rankingCache.get(key)
}
function dismiss(){
 observer?.disconnect();clearTimeout(debounce);searchSeq++;hits.hidden=true;hits.replaceChildren()
}
function searchDirectory(){
 dismiss()
 const q=finder.value.trim(),seq=searchSeq
 if(q.length<2)return
 hits.hidden=false;hits.textContent='Searching STA…'
 debounce=setTimeout(async()=>{
 try{
 let people=await searchNames(q)
 if(seq!==searchSeq)return
 if(!people.length&&q.includes(' ')){
 let words=norm(q).split(' ').sort((a,b)=>b.length-a.length)
 people=(await playerData('FindPlayer',{searchKey:words[0]})).filter(p=>words.every(w=>norm(p.displayName).includes(w)))
 }
 if(seq!==searchSeq)return
 hits.replaceChildren()
 if(!people.length){hits.textContent='No matching STA players. Try a surname.';return}
 people.sort((a,b)=>Number(norm(b.displayName)===norm(q))-Number(norm(a.displayName)===norm(q)))
 const buttons=people.map(p=>{
 let b=document.createElement('button')
 b.innerHTML='<span><b>'+esc(p.displayName)+'</b><small>STA '+esc(p.profileId)+' · '+esc(p.nationalityName||'')+'</small></span><strong>Checking points…</strong>'
 b.onclick=()=>{dismiss();finder.value='';if(intent==='compare')compareWith(p);else if(intent==='save')saveMine(p);else if(p.local||page!=='events')openBio(p);else selectPerson(p)}
 hits.append(b);return b
 })
 // Only fetch points for results that come into view.
 observer=new IntersectionObserver(entries=>{
 for(const e of entries)if(e.isIntersecting){
 observer.unobserve(e.target)
 if(seq!==searchSeq)continue
 let p=people[buttons.indexOf(e.target)]
 rankings(p).then(d=>{if(seq===searchSeq)e.target.querySelector('strong').textContent=d?.singlePoints==null?'Points unavailable':pointsText(d.singlePoints)+' singles pts'})
 }
 },{root:hits})
 buttons.forEach(b=>observer.observe(b))
 }catch{if(seq===searchSeq)hits.textContent='STA search unavailable. Please try again.'}
 },350)
}
finder.oninput=searchDirectory
finder.onkeydown=e=>{
 if(e.key==='Escape')dismiss()
 if(['ArrowDown','Enter'].includes(e.key)){e.preventDefault();let first=hits.querySelector('button');if(first)e.key==='Enter'?first.click():first.focus()}
}
hits.onkeydown=e=>{
 if(e.key==='Escape'){dismiss();finder.focus()}
 if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();(e.key==='ArrowUp'?e.target.previousElementSibling||finder:e.target.nextElementSibling)?.focus()}
}
document.addEventListener('click',e=>{if(!e.target.closest('#lookupBar'))dismiss()})
function played(m){
 return /^(win|lose|loss|won|lost)$/i.test(m.status)&&![m.side1Status,m.side2Status].some(code=>[2,3,4,6].includes(+code))
}
async function tournamentsFor(p,eventType){
 const out=new Map(),seen=new Set()
 for(let pageNumber=1;;pageNumber++){
 let page=await playerData('GetPlayerTournamentMatchesList',{...paramsFor(p),eventType,fromDate:'2024-12-31T16:00:00.000Z',toDate:new Date(Math.min(Date.now(),Date.parse('2027-12-31T15:59:59Z'))).toISOString(),pageNumber,pageSize:10})
 let before=seen.size
 for(let t of page.filter(discover))for(let m of t.matches||[]){
 seen.add(m.matchId)
 if(!played(m))continue
 let i=+t.tournamentId
 if(!out.has(i))out.set(i,[])
 out.get(i).push(m)
 }
 if(page.length<10||pageNumber>=40||seen.size===before&&before>0)break
 }
 return {eventType,out}
}
function displayTournament(show){
 for(let el of [document.querySelector('.banner'),document.querySelector('.divisionFilters'),layout])el.hidden=!show
 picker.disabled=!show
 if(!show){version++;refresh.disabled=false;sync.textContent='';document.querySelector('header a').href='https://www-new.singtennis.org.sg/tournaments/?type=All'}
}
function applyPlayerFilters(prefer){
 choices(prefer)
 displayTournament(!!picker.value)
 if(picker.value)return switchTour()
 else note.textContent=activePlayer.partial?'Some STA records are unavailable. Refresh to retry.':'No matching tournaments. Try all years and categories or clear the player.'
}
async function selectPerson(p,prefer){
 activePlayer=null;intent="filter";showPage("events");note.hidden=chip.hidden=false;displayTournament(false);picker.replaceChildren();picker.add(new Option('Checking STA…',''));document.getElementById("total").textContent="";document.getElementById("seeProfile").hidden=true
 dismiss();finder.value=''
 const seq=++filterSeq
 document.getElementById('clearFilter').hidden=false
 chip.textContent=p.displayName+' · Checking STA…';note.textContent='Looking up singles, doubles and mixed doubles…'
 rankings(p).then(d=>{
 if(seq!==filterSeq)return
 chip.innerHTML='<b>'+esc(p.displayName)+'</b> '+(d?'<strong>'+pointsText(d.singlePoints)+' singles pts</strong> · '+pointsText(d.doublePoints)+' doubles · '+pointsText(d.totalPoints)+' total':'· Points unavailable')+'<small>STA '+esc(p.profileId)+(d?.rankingUpdate?' · Updated '+esc(d.rankingUpdate.split(',')[0]):'')+'</small>'
 })
 const [results,upcoming]=await Promise.all([Promise.allSettled(['Single','Double','Mixed'].map(type=>tournamentsFor(p,type))),registrations(p)])
 if(seq!==filterSeq||page!=="events")return
 const records=new Map()
 for(let r of results)if(r.value)for(let [i,ms] of r.value.out){
 if(!records.has(i))records.set(i,new Map())
 records.get(i).set(r.value.eventType,ms)
 }
 for(let [i,item] of upcoming.entries)if(!records.has(i))records.set(i,new Map([[item.type,[]]]));else upcoming.entries.delete(i)
 document.getElementById('seeProfile').hidden=false
 activePlayer={p,records,upcoming,partial:upcoming.partial||results.some(r=>r.status==='rejected')}
 yearSel.value=level.value=''
 await applyPlayerFilters(prefer);remember()
}
function clearPerson(){
 goHome()
}
document.getElementById('clearFilter').onclick=clearPerson
function preferredEvent(pairs){
 if(!activePlayer)return
 if(activePlayer.upcoming.entries.has(tour))return activePlayer.upcoming.entries.get(tour).id
 const {p,records}=activePlayer,types=records.get(tour)
 if(!types)return
 const divisions=(types.get('Single')||[]).map(m=>divisionIndex[m.matchId]).filter(k=>pairs.some(([id])=>id===k))
 if(divisions.length)return divisions.find(k=>!/(?:\(Q\)|\(PQ\))/i.test(pairs.find(([i])=>i===k)[1]))||divisions[0]
 const female=/^f/i.test(p.gender)
 for(let type of types.keys()){
 const candidates=pairs.filter(([k,n])=>type==='Mixed'?/mixed/i.test(n):!(/mixed/i.test(n))&&(/ladies|women/i.test(n)===female)&&n.toLowerCase().includes(type.toLowerCase()))
 const main=candidates.find(([k,n])=>!/[0-9]+\+|\(Q\)/i.test(n))
 if(main||candidates.length)return (main||candidates[0])[0]
 }
}
function focusEntry(){
 if(activePlayer&&autoFocusPlayer){
 const name=norm(activePlayer.p.displayName)
 const row=rows().find(([s])=>s.split(' / ').some(n=>norm(n)===name))
 selected=row?.[0]||''
 }else if(!rows().some(([p])=>same(p)))selected=''
}
