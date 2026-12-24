const relevant=t=>/^(Open|Intermediate|Advanced)\b/i.test(t.tournamentLevelName)&&/\/202[5-7]$/.test(t.startDate)&&!/\b(ITF|UAT|Invitational|Trials|JTTL|SPEX)\b/i.test(t.tournamentName)
const getLevel=n=>/Intermediate/i.test(n)?'Intermediate':/Advanced/i.test(n)?'Advanced':'Open'
function discover(t){
 const name=t.tournamentName||'',tid=+t.tournamentId
 if(/\b(ITF|UAT|SPEX|Trials|Invitational)\b/i.test(name))return false
 if(catalog.has(tid))return true
 const year=name.match(/202[5-7]/)?.[0]
 if(!year||!tid||!/Intermediate|Advanced|Open|Pesta Sukan/i.test(name))return false
 const old=seasons.find(a=>a.legacy&&norm(a.tournamentName)===norm(name.replace(/ \(1\)$/,'')))
 if(old&&tour!==old.tournamentId)catalog.delete(old.tournamentId)
 const dates=(t.matches||[]).map(m=>Date.parse(m.matchDateTime?.split(',')[0])).filter(Number.isFinite).sort((a,b)=>a-b)
 if(dates.length&&new Date(dates[0]).getFullYear()<2025)return false
 if(!dates.length&&!old){catalog.set(tid,{tournamentId:tid,tournamentName:name,tournamentLevelName:getLevel(name),startDate:"01/01/"+year,endDate:"31/12/"+year,yearOnly:true,historical:true,events:[]});return true}
 const fmt=x=>new Date(x).toLocaleDateString('en-GB')
 catalog.set(tid,{...old,legacy:false,tournamentId:tid,tournamentLevelName:getLevel(name),tournamentName:name,startDate:old?.startDate||fmt(dates[0]),endDate:old?.endDate||fmt(dates.at(-1)),events:[],estimated:!old})
 return true
}
function drawState(t){return t.legacy?'History only':t.ready||t.tournamentId===335||savedDraws[t.tournamentId]?'Draw available':upNext(t)?'Draw pending':t.missing?'Draw unavailable':t.historical?'Historical listing':'Check draw'}
function markOption(o,t){const label=drawState(t);o.classList.toggle('muted',label!=='Draw available');o.dataset.base??=o.text;o.text=o.dataset.base+(label==='Draw available'?'':'  ·  '+label)}
function savedPoints(p){return +p.profileId===1000?{singlePoints:412.5,doublePoints:112.5,totalPoints:440.625,singleRanking:73,doubleRanking:192,wtnSinglePoints:23.8,rankingUpdate:'17 Dec 2026 · saved'}:null}
let localIndex
function buildIndex(){
 if(localIndex)return
 localIndex=new Map()
 for(const [tid,draws] of Object.entries({...savedDraws,335:Object.fromEntries(Object.entries(archive).map(([k,v])=>[k,v.bracket]))})){
 const t=catalog.get(+tid)
 if(!t)continue
 for(const [div,rounds] of Object.entries(draws)){
 const event=t.events?.find(a=>+a[0]===+div)?.[1]||archive[div]?.name||''
 if(!/single/i.test(event)||/double/i.test(event))continue
 for(const round of rounds)for(const m of round.games)for(let i=0;i<2;i++){
 const a=m.sides[i],b=m.sides[1-i]
 if(!a.name||!b.name||(!a.win&&!b.win)||/bye/i.test(a.note+b.note))continue
 const n=norm(a.name)
 if(!localIndex.has(n))localIndex.set(n,{displayName:a.name,profileId:n==='chia eu chow'?1000:-(localIndex.size+1-Number(localIndex.has('chia eu chow'))),local:true,rows:[]})
 const stamp=Date.parse(m.time)||Date.parse(dateKey(t.endDate)),note=a.note||b.note
 const mid='saved-'+tid+'-'+div+'-'+m.number
 roundIndex[mid]=round.title.replace('Round of ','');divisionIndex[mid]=+div
 localIndex.get(n).rows.push({id:mid,tid:+tid,stamp,date:m.time?.split(' ').slice(0,3).join(' ')||shortDate(t.endDate)+' '+t.endDate.slice(-4)+' · event end',win:a.win,opponent:b.name,tournament:t.tournamentName,admin:/no show|walkover|default/i.test(note),note,score:a.score.map((x,j)=>x+'–'+b.score[j]).join('  ')})
 }
 }
 }
}
function offlineNames(q){buildIndex();return [...localIndex.values()].filter(p=>norm(q).split(' ').every(w=>norm(p.displayName).includes(w))).slice(0,60)}
function localRows(p){buildIndex();return {partial:true,rows:(localIndex.get(norm(p.displayName))?.rows||[]).sort((a,b)=>b.stamp-a.stamp)}}
function shareButton(what){return '<button class="inlineShare" data-share>Share '+what+'</button>'}
function controls(recent,rs){
 const group=(label,key,options,choice)=>'<div class=seg role=group aria-label="'+label+'">'+options.map(([k,v])=>'<button data-'+key+'="'+k+'" aria-pressed="'+(k===choice)+'">'+v+'</button>').join('')+'</div>'
 const w=recent.filter(x=>x.win).length
 return '<div class=formline><h3>Singles '+(profileTab?'by tournament':'history')+'</h3>'+group('Results','mode',[[0,'All'],[1,'Played only']],+playedOnly)+group('Matches','last',[[10,'Last 10'],[20,'Last 20'],[0,'All']],historyLimit)+'</div><p class=caption>'+recent.length+' of '+rs.length+' · '+recordWL(recent)+(recent.length?' · '+Math.round(100*w/recent.length)+'% wins':'')+(playedOnly?' · Excludes walkovers, defaults and no-shows':' · Includes administrative results')+'</p>'
}
const yearOf=r=>new Date(r.stamp+28800000).getUTCFullYear()
function yearBreak(rows,i,all){
 const y=yearOf(rows[i])
 if(yearOf(rows[0])===yearOf(rows.at(-1))||i&&yearOf(rows[i-1])===y)return ''
 return '<div class="season y'+y+'"><strong>'+y+'</strong>'+recordWL(all.filter(r=>yearOf(r)===y))+'</div>'
}
function pointsPanel(d){
 const col=(label,points,rank)=>'<section><strong>'+label+'</strong><b>'+pointsText(points)+'</b><span>'+(rank?'Rank #'+esc(rank):'Rank unavailable')+'</span></section>'
 return '<h3>Current STA ranking points</h3><div class=points>'+col('Singles',d?.singlePoints,d?.singleRanking)+col('Doubles',d?.doublePoints,d?.doubleRanking||d?.doublesRanking)+'</div><p>Combined points · <b>'+pointsText(d?.totalPoints)+'</b></p><p class=caption>'+esc(d?.rankingUpdate||'STA ranking unavailable')+' · Combined points use STA’s weighting.</p>'
}
document.addEventListener('click',e=>{
 const b=e.target.closest('button')
 if(!b)return
 if(b.hasAttribute('data-share'))return $('shareUrl').click()
 if(b.dataset.last!=null||b.dataset.mode!=null){
 if(b.dataset.last!=null)historyLimit=+b.dataset.last
 else playedOnly=!!+b.dataset.mode
 try{localStorage.ddLast=historyLimit;localStorage.ddMode=playedOnly?'played':'all'}catch{}
 paintBio();remember()
 }
})

function privacy(){
 showPage('info');bioBox.hidden=false;person=null
 bioBox.innerHTML='<div class=contact><a href="#/">Home</a><section class="box meet"><h2>Privacy</h2><p>Drawdesk displays public STA tennis records. Live searches send your query to STA. Saved player selections and display preferences stay in this browser.</p><p>Shared links can include player names, STA IDs and tournament selections. Check the link before sharing.</p><p>GitHub Pages hosts the draws. The Let’s play and Feedback forms save your submission in a private log for the Drawdesk owner. Only include contact details you want to share with the owner. No account sign-in is required. To measure site use, Drawdesk records page loads and a random browser identifier saved locally; this allows the owner to estimate unique browsers without identifying people. The analytics record contains no name, email, IP address, search terms or visited page URL. Global Privacy Control and Do Not Track are respected.</p><label><input type="checkbox" id="ddAnalyticsOptOut"> Exclude this browser from future visitor analytics</label><p id="ddAnalyticsPrivacyStatus" role="status"></p></section></div>'
 const opt=document.getElementById("ddAnalyticsOptOut"),privacyStatus=document.getElementById("ddAnalyticsPrivacyStatus"),analytics=window.DrawdeskAnalytics
 if(opt&&privacyStatus){
  opt.checked=!analytics||analytics.privacySignal()||analytics.optedOut();opt.disabled=!analytics||analytics.privacySignal()
  privacyStatus.textContent=opt.disabled?"Analytics is disabled by your browser or unavailable.":"This setting applies to future page loads in this browser. Past anonymous counts remain."
  opt.addEventListener("change",()=>{if(!analytics.setOptOut(opt.checked)){opt.checked=analytics.optedOut();privacyStatus.textContent="Could not save this setting. Enable Do Not Track or Global Privacy Control to prevent tracking."}else privacyStatus.textContent=opt.checked?"Future visits from this browser will not be counted.":"Analytics will resume on your next page load."})
 }
}

function creator(){return '<section class="box meet"><div class=ce>CE</div><h2>Hi, I&#39;m CE</h2><p>I’m an avid tournament enthusiast and play in STA events whenever time allows. My singles WTN is 23.8 (December 2026).</p><p>I built Drawdesk so we can spend less time looking for draws, match times and results, and more time on court.</p><div class=actions><a href="#/player/1000?name=Chia+Eu+Chow">My STA profile</a><a href="#/feedback">Send feedback</a><a class=play href="#/play">Play with me</a></div></section>'}
async function info(kind){
 showPage('info');bioBox.hidden=false;person=null
 const renderPage=x=>bioBox.innerHTML='<div class=contact><a href="#/">Home</a>'+x+'</div>'
 if(kind==='about'){renderPage(creator());return}
 const play=kind==='play'
 const field=(label,key,hint,req=false)=>'<label>'+label+'<input maxlength=125 name="'+key+'" placeholder="'+hint+'" '+(req?'required':'')+'></label>'
 renderPage('<form class="box meet" method="post"><h2>'+(play?'Play with me':'Send feedback')+'</h2><p>'+(play?'Tell me when and where you’d like to hit. I’ll get in touch if our schedules line up.':'Found a result that looks off or have an idea for Drawdesk? Send me a note.')+'</p><input name=website hidden tabindex=-1 autocomplete=off>'+(play?field('Name','name','Your name',true)+field('Email or WhatsApp','contact','How can I reach you?',true)+field('Preferred courts (optional)','courts','e.g. Kallang')+field('Availability (optional)','availability','e.g. Saturday mornings')+field('WTN or playing level (optional)','level','Singles or doubles level'):'<label>Topic<select name=topic><option>Suggestion</option><option>Incorrect result</option><option>Bug</option><option>Other</option></select></label>'+field('Email (optional)','contact','For a reply'))+'<label>Message<textarea name=message rows=5 maxlength=1600 required></textarea></label><p>Your message goes to my private Drawdesk inbox. <a href="#/privacy">Privacy</a></p><button type=submit>'+(play?'Send invitation':'Send feedback')+'</button><p role=status></p></form>')
 const form=bioBox.querySelector('form'),requestId=crypto.randomUUID()
 const endpoint='https://drawdesk-inbox.genuinepatio.chatgpt.site'
 const contact=form.elements.namedItem('contact')
 if(!play)contact.type='email'
 form.onsubmit=async e=>{
  e.preventDefault()
  const button=form.querySelector('button'),status=form.querySelector('[role=status]')
  if(button.disabled)return
  const data=Object.fromEntries(new FormData(form))
  if(!data.message.trim()||play&&(!data.name.trim()||!data.contact.trim())){
   status.textContent='Please complete the required fields.';return
  }
  button.disabled=true;status.textContent='Saving…'
  try{
   const response=await fetch(endpoint+'/api/submit',{method:'POST',credentials:'omit',headers:{'Content-Type':'application/json'},body:JSON.stringify({...data,kind:play?'Play':'Feedback',id:requestId}),signal:AbortSignal.timeout(15000)})
   if(response.status===400){status.textContent='Please check the required fields and enter a valid email or WhatsApp number.';return}
   if(response.status===429){status.textContent='Please wait a minute and try again.';return}
   if(!response.ok||!(await response.json()).saved)throw Error()
   form.innerHTML='<h2>Thank you!</h2><p>Your '+(play?'invitation':'feedback')+' was saved in my private Drawdesk inbox.</p><a href="#/">Back to Drawdesk</a>'
  }catch{
   status.innerHTML='Could not confirm your submission. Retry here or <a rel="noreferrer" href="'+endpoint+'/'+kind+'">open the separate form</a>.'
  }finally{button.disabled=false}
 }
}
