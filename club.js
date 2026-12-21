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
 if(n==="unnamed player")continue
 if(!localIndex.has(n))localIndex.set(n,{displayName:a.name,profileId:-(localIndex.size+1),local:true,rows:[]})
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
 bioBox.innerHTML='<div class=contact><a href="#/">Home</a><section class="box meet"><h2>Privacy</h2><p>Drawdesk displays public STA tennis records. Live searches send your query to STA. Saved player selections and display preferences stay in this browser.</p><p>Shared links can include player names, STA IDs and tournament selections. Check the link before sharing.</p><p>GitHub Pages hosts the draws. The Let’s play and Feedback forms open separately and save your submission in a private log for the Drawdesk owner. Only include contact details you want to share with the owner. There is no account sign-in or visitor analytics in Drawdesk.</p></section></div>'
}
