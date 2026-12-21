let playedOnly=true,historyLimit=10
try{playedOnly=localStorage.ddMode!=='all';historyLimit=[10,20,0].includes(+localStorage.ddLast)?+localStorage.ddLast:10}catch{}
async function playerData(method,body){
 const response=await fetch('https://api.singtennis.org.sg/web-api/Player/'+method,{method:'POST',headers:{'Content-Type':'application/json'},credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(8500),body:JSON.stringify(body)})
 if(!response.ok)throw Error()
 const j=await response.json()
 if(j.status!=='Success'||j.data==null)throw Error()
 return j.data
}
function parseSingles(tournaments,player,now){
 let found=[]
 for(let t of tournaments)for(let m of t.matches||[]){
  if(!/^(win|lose|loss|won|lost)$/i.test(m.status)||m.players?.length!==2)continue
  let date=m.matchDateTime?.split(',')[0],time=m.matchDateTime?.match(/(\d{1,2}):(\d\d)\s*(AM|PM)?/i)
  const event=catalog.get(+t.tournamentId)
  const fallback=!date||!Number.isFinite(Date.parse(date))||new Date(date).getFullYear()<2022
  if(fallback&&event?.yearOnly)date='1 Jan '+event.endDate.slice(-4);else if(fallback&&event)date=shortDate(event.endDate)+' '+event.endDate.slice(-4)
  if(!date)continue
  let hour=+(time?.[1]||0)
  if(hour<12&&time?.[3]==='PM')hour+=12
  if(hour===12&&time?.[3]==='AM')hour=0
  const stamp=Date.parse(date+' 00:00:00 GMT+0800')+(hour*60+Number(time?.[2]||0))*60000
  if(!Number.isFinite(stamp)||stamp>now)continue
  const win=/^w/i.test(m.status)
  let me=m.players.find(p=>p.lstPlayers?.some(z=>norm(z.name)===norm(player)))
  if(!me&&m.players.filter(p=>p.isWinner).length===1)me=m.players.find(p=>!!p.isWinner===win)
  if(!me)continue
  let opp=m.players.find(p=>p!==me),codes=[m.side1Status,m.side2Status]
  if(codes.includes(4))continue
  let opponent=opp.lstPlayers?.[0]?.name?.trim().replace(/\s+/g,' ')||''
  if(/^(bye|no show|walkover|defaulted|retired)$/i.test(opponent))opponent=''
  const note=codes.includes(5)?'Retirement':codes.includes(2)?'Walkover':codes.includes(3)?'No show':codes.includes(6)?'Default':''
  let score=(me.results||[]).map((x,i)=>{
    let y=opp.results?.[i]
    if(y?.score==null||x.score==null)return ''
    let loser=+x.score<+y.score?x:y
    return x.score+'–'+y.score+(loser.tiebreakerScore>0?'('+loser.tiebreakerScore+')':'')
  }).filter(Boolean).join('  ')
  found.push({id:m.matchId,date:fallback&&event?.yearOnly?event.endDate.slice(-4)+' · date unavailable':fallback?date+' · event end':date,stamp,win,opponent:opponent||'Opponent unlisted',score,note,admin:codes.some(x=>[2,3,6].includes(x)),tournament:t.tournamentName})
 }
 return found
}
