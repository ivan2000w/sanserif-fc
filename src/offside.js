// Offside. Positions are judged when a pass is played, the flag goes up when
// one of those players touches the ball, and play restarts with a free kick
// where they stood. The two positions are kept, to prove it in a replay.
import {begin,REGRET} from './acts.js'
import {ease} from './feel.js'
// Clear of the line by more than a foot, so that every call can be seen.
export const margin=.3
// How long the whistle holds play. Online the match cannot stop for the
// replay, so the pause makes room for it.
export const offsideDelay=2.4,onlineDelay=6.6
const live=m=>m.opts.offside!==0&&!m.pk

// How far a team may go, in metres towards the goal it attacks: the halfway
// line, the ball or the second last opponent, whichever is deepest.
export function limit(m,side,ball=m.b.x){
 const dir=m.dir(side)
 let first=null,second=null
 for(const q of m.teams[1-side]){
  if(q.off)continue
  if(!first||q.x*dir>first.x*dir){second=first;first=q}else if(!second||q.x*dir>second.x*dir)second=q
 }
 const deep=second?second.x*dir:0,at=Math.max(0,ball*dir,deep)
 return {at,by:at===deep?second:null,mark:at===deep?'player':at>0?'ball':'half'}
}
export const line=(m,side,ball)=>limit(m,side,ball).at
export const beyond=(m,q,by=margin)=>live(m)&&q.x*m.dir(q.side)>line(m,q.side)+by
// A goal kick stays exempt for as long as it takes to choose a pass.
export const exemptRestart=(m,p)=>m.corner?.p===p||m.dead?.kind==='goal'&&m.dead.p===p
// Called as the ball leaves the foot. Throws, corners and goal kicks are free.
export function judgePass(m,p,exempt){
 m.ahead=null
 if(!live(m)||exempt)return
 const {at,by,mark}=limit(m,p.side),dir=m.dir(p.side)
 const list=m.teams[p.side].filter(q=>q!==p&&!q.off&&q.x*dir>at+margin).map(q=>({p:q,from:p,x:q.x,z:q.z,line:at*dir,by,mark,dir}))
 if(list.length)m.ahead=list
}
// The next touch decides: theirs is offside, anyone else's clears it.
export function touched(m,p){
 const spot=m.ahead?.find(q=>q.p===p)
 m.ahead=null
 if(spot)m.flagged=spot
}
export function flag(m){
 const f=m.flagged
 m.flagged=null
 if(!f||m.delay||m.interval||m.over)return
 const {p,x,z}=f,side=1-p.side
 delete p.skill;p.grip=false
 m.owner=null;m.travel=null;m.last=p
 m.b.vx=m.b.vz=m.b.vy=0
 m.proof=f
 // The same for guests, as numbers.
 m.evidence=[m.p.indexOf(p),m.p.indexOf(f.from),f.by?m.p.indexOf(f.by):-1,x,z,f.line,['player','ball','half'].indexOf(f.mark)].map(v=>Math.round(v*100)/100)
 m.stop('Hors-jeu de '+p.name,side,Math.max(-51,Math.min(51,x)),Math.max(-33,Math.min(33,z)),'foul',6)
 m.delay=m.live?onlineDelay:offsideDelay
 m.verdict={kind:'offside',side,card:0}
 if(p.slot)begin(p,REGRET,1,2)
}
// The deepest runner plays on the shoulder of the last defender, now a step
// behind, now a step ahead: the pass has to be timed. Less so on easy levels.
const running=(m,p)=>p.call===2||m.support?.runs.some(r=>r.p===p&&r.role===2)
const lean=(m,p)=>(1.25-1.4*ease(m)*(1-p.side))*Math.sin(m.elapsed*1.7+p.slot*2.1)-.15
// Computer players see most of it, but misjudge a teammate on the move.
export const spotted=(m,q)=>beyond(m,q,running(m,q)?.95:.1)
// Attackers without the ball stay level with the last defender until the
// pass for them is on its way.
export function hold(m,p,x){
 if(!p.slot||m.throwIn||m.owner===p||m.travel?.target===p||!live(m))return x
 const o=m.owner||m.travel?.p
 if(!o||o.side!==p.side)return x
 const dir=m.dir(p.side)
 if(x*dir<=0)return x
 const at=line(m,p.side)
 if(running(m,p)&&x*dir>at-3)return dir*Math.min(50,at+lean(m,p))
 return x*dir>at-.6?dir*(at-.6):x
}
// What the replay says: who, by how much, and compared with whom.
export function verdictText({p,x,line,by,mark}){
 const gap=Math.abs(x-line)
 return {who:p.name,gap:gap.toFixed(2).replace('.',',')+' m',than:mark==='player'?by.name:mark==='ball'?'le ballon':'la ligne médiane'}
}
