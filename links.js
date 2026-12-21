// Only public STA names, IDs and view selections go into shared URLs.
let opponentProfile=null,restoring=false,routeSeq=0
function address(){
 const q=new URLSearchParams()
 let path='/'
 if(page==='info')return location.hash
 if(page==='bio'&&person&&intent!=='save'){
  path='/player/'+person.profileId
  q.set('name',person.displayName)
  if(profileTab)q.set('tab',profileTab===1?'tournaments':profileTab===3?'points':'compare')
  q.set('played',playedOnly?'1':'0');q.set('limit',historyLimit)
  if(profileTab===2&&opponentProfile){
   q.set('vs',opponentProfile.profileId)
   q.set('opponent',opponentProfile.displayName)
  }
  if(profileTab===1){
   const opened=[...bioBox.querySelectorAll('details')].flatMap((x,i)=>x.open?[i]:[])
   if(opened.length)q.set('open',opened.join(','))
  }
 }else if(page==='events'&&picker.value){
  path='/tournament/'+tour+'/'+id
  if(yearSel.value)q.set('year',yearSel.value)
  if(level.value)q.set('category',level.value)
  if(activePlayer){q.set('player',activePlayer.p.profileId);q.set('name',activePlayer.p.displayName)}
  if(selected)q.set('entry',selected)
  if(matches)q.set('view','matches')
  if(mobileRound)q.set('round',mobileRound+1)
 }else if(page==='events'&&activePlayer){
  path='/entries/'+activePlayer.p.profileId;q.set('name',activePlayer.p.displayName)
 }
 return '#'+path+(q.size?'?'+q:'')
}
function remember(){
 if(restoring)return
 const url=address()
 if(location.hash!==url)history.pushState({drawdesk:true},'',url)
}
async function identify(name,id){
 if(id<0){const local=offlineNames(name).find(x=>x.profileId===id);if(local)return local}
 if(!name||name.length>150||!Number.isSafeInteger(id)||id<1)throw Error()
 let people=await searchNames(name)
 if(!people.some(p=>+p.profileId===id))people=await searchNames(name.split(/\s+/).sort((a,b)=>b.length-a.length)[0])
 const found=people.find(p=>+p.profileId===id)||offlineNames(name).find(p=>p.profileId===id)
 if(!found)throw Error()
 return found
}
async function restoreAddress(){
 const tick=++routeSeq,valid=()=>tick===routeSeq
 restoring=true
 const [path,params]=location.hash.slice(1).split('?'),q=new URLSearchParams(params)
 const [,kind,key,division]=path.split('/')
 resetFilter();stack=[];opponentProfile=null
 try{
 if(['about','play','feedback'].includes(kind)){info(kind);return}
 if(kind==='privacy'){privacy();return}
 if(!kind){goHome();return}
 showPage('bio');bioBox.innerHTML='<div class="box pad">Opening shared view…</div>'
 if(kind==='player'){
  const p=await identify(q.get('name'),+key)
  if(!valid())return
  playedOnly=q.get('played')!=='0';historyLimit=['0','10','20'].includes(q.get('limit'))?+q.get('limit'):10
  await openBio(p,false)
  if(!valid()||!profileData)return
  profileTab=q.get('tab')==='points'?3:q.get('tab')==='compare'?2:q.get('tab')==='tournaments'?1:0
  paintBio()
  if(profileTab===1)for(let i of (q.get('open')||'').split(',').filter(Boolean)){
   const item=bioBox.querySelectorAll('details')[+i]
   if(item)item.open=true
  }
  if(profileTab===2&&q.has('vs')){
   const other=await identify(q.get('opponent'),+q.get('vs'))
   if(valid())await compareWith(other)
  }
 }else if(kind==='entries'){
  const p=await identify(q.get('name'),+key)
  if(valid())await selectPerson(p)
 }else if(kind==='tournament'){
  if(!catalog.has(+key)&&q.has('name')){const p=await identify(q.get('name'),+q.get('player'));await singles(p)}
  if(!catalog.has(+key))await calendar()
  if(!valid())return
  const t=catalog.get(+key)
  if(!t)throw Error()
  if(q.has('player')){
   const p=await identify(q.get('name'),+q.get('player'))
   if(!valid())return
   await selectPerson(p,+key)
   if(!valid())return
   if(!activePlayer?.records.has(+key))resetFilter()
  }
  if(!valid())return
  if(page!=='events')showPage('events')
  yearSel.value=q.get('year')===t.startDate.slice(-4)?q.get('year'):''
  level.value=q.get('category')===category(t)?category(t):''
  displayTournament(true);choices(+key)
  await switchTour(+division)
  if(!valid())return
  const target=rows().find(([n])=>keyMatch(n,q.get('entry')))
  if(target){selected=target[0];autoFocusPlayer=false}
  matches=!!selected&&q.get('view')==='matches'
  mobileRound=Math.max(0,Math.min(rounds().length-1,parseInt(q.get('round'),10)-1||0))
  render()
  if(!compact.matches&&mobileRound&&!matches)view.querySelectorAll('[data-round]')[mobileRound]?.click()
 }else throw Error()
 }catch{
  if(valid()){showPage('bio');person=null;bioBox.innerHTML='<section class="box pad"><h2>Could not open this link</h2><p>Check the address or retry when STA is available.</p><button id=retryLink>Retry</button></section>';$('retryLink').onclick=restoreAddress}
 }finally{if(valid())restoring=false}
}
const keyMatch=(a,b)=>!!b&&key(a)===key(b)
window.addEventListener('hashchange',restoreAddress)
document.addEventListener('click',e=>{
 if(restoring&&e.isTrusted&&e.target.closest('button:not(.linkAction)')){
  restoring=false;routeSeq++;filterSeq++;screenSeq++;version++
 }
},true)
bioBox.addEventListener('toggle',e=>{if(e.target.tagName==='DETAILS'&&page==='bio')remember()},true)
function sharedUrl(){
 return new URL(restoring?location.hash:address(),location.href).href
}
$('copyUrl').onclick=async()=>{
 let url=sharedUrl()
 try{await navigator.clipboard.writeText(url);$('copyUrl').textContent='Copied ✓';setTimeout(()=>$('copyUrl').textContent='Copy link',2000)}
 catch{prompt('Copy this Drawdesk link',url)}
}
$('shareUrl').onclick=async()=>{
 let url=sharedUrl()
 if(!navigator.share){await $("copyUrl").onclick();const b=document.querySelector(".inlineShare");if(b){const old=b.textContent;b.textContent="Link copied";setTimeout(()=>b.textContent=old,1700)}return}
 if(navigator.share)try{await navigator.share({title:'Drawdesk',url});return}catch(e){if(e.name==='AbortError')return}
 window.open('https://wa.me/?text='+encodeURIComponent(url),'_blank','noopener,noreferrer')
}
restoreAddress();calendar()
if(!compact.matches){for(const b of [$('copyUrl'),$('shareUrl')])$('nav').append(b)}
compact.addEventListener('change',()=>{for(const b of [$('copyUrl'),$('shareUrl')])(compact.matches?document.querySelector('.sharing'):$('nav')).append(b)})
