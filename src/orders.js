// What the person playing tells the team: who to take over next, by pointing at
// him, and who should start a run.
const {hypot,min,max}=Math
const far=(a,b)=>hypot(a.x-b.x,a.z-b.z)
// Between two players in that direction the nearer one, unless he is much less
// in line with the stick.
export function pointed(m,from,[ux,uz],taken=()=>false){
 const push=hypot(ux,uz)
 if(!push)return null
 let best=null,least=Infinity
 for(const q of m.teams[from.side]){
  if(q===from||!q.slot||q.off||taken(q))continue
  const d=far(q,from)||1,cos=((q.x-from.x)*ux+(q.z-from.z)*uz)/(d*push)
  if(cos<.5)continue
  const cost=d*(1+3*(1-cos))+(q.block>.3?6:0)
  if(cost<least){least=cost;best=q}
 }
 return best
}
export const runTime=3.4
// The team-mate who has most to gain from a run, those in the direction of the
// stick first. Asking again sends another one.
export function sendRun(m,o,aim,taken=()=>false){
 const dir=m.dir(o.side),push=hypot(...aim),team=m.teams[o.side]
 const line=max(0,o.x*dir,m.teams[1-o.side].filter(q=>!q.off).map(q=>q.x*dir).sort((a,b)=>b-a)[1]??0)
 let best=null,most=-Infinity
 for(const q of team){
  if(q===o||!q.slot||q.off||q.block>.1||taken(q)||q.sent?.until>m.elapsed)continue
  const d=far(q,o)||1,ahead=(q.x-o.x)*dir,gain=min(14,line-q.x*dir)
  if(d>38||ahead<-14||q.post.pos==='DC')continue
  const cos=push?((q.x-o.x)*aim[0]+(q.z-o.z)*aim[1])/(d*push):.5
  const score=cos*16+min(8,ahead)*.7-Math.abs(d-15)*.35+min(4,gain)+(q.post.line-2)*3
  if(score>most){most=score;best=q}
 }
 if(!best)return null
 for(const q of team)if(q!==best)delete q.sent
 best.sent={until:m.elapsed+runTime}
 // Plan and show it at once.
 if(m.support)m.support.until=0
 m.nextCall=0
 return best
}
export const sentBy=(m,o)=>m.teams[o.side].find(q=>q!==o&&q.sent?.until>m.elapsed)
