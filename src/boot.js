// The moment a ball is struck. In the match it leaves at once, so that a
// button answers without delay. Here it is drawn at the foot until the boot
// gets there, and then catches up with the real ball in flight. The body comes
// round to the new direction instead of facing it in one picture. Uses only
// what guests and replays know: positions and `act`.
import {SHOT,PASS,ROLL} from './acts.js'

const {sin,cos,atan2,hypot,abs,max,min,exp,sign}=Math
const clamp=(v,a=0,b=1)=>max(a,min(b,v))
const ease=t=>{t=clamp(t);return t*t*(3-2*t)}
const near=(a,b)=>atan2(sin(b-a),cos(b-a))
// Seconds from the start of the swing to the ball.
export const reach=[]
reach[SHOT]=.115;reach[PASS]=.11;reach[ROLL]=.1
// Spread over the flight, or the ball would shoot away and then seem to brake.
const catching=.5

export function striker(){
 // One strike per player: a one-two has two in the air. The ball belongs to
 // the latest, `live`.
 const hits=new Map(),was=new Map()
 let live=null,shift=null,last=null
 function begin(p,v,a){
  // Late news from the host: the boot is already there.
  const behind=v.behind||0,wait=min(.2,behind*.15),speed=hypot(p.vx,p.vz),from=v.shown??p.ang,turn=near(from,p.ang)
  // With the leg that is ready, or the inside of the far foot.
  const side=v.cocked||(a.k===PASS&&abs(turn)>.45&&abs(turn)<2.4?-sign(turn):a.s)
  return {k:a.k,side,first:a.t,t:a.t,wait,behind,at:reach[a.k]+wait,x:last.x-p.x,y:last.y,z:last.z-p.z,way:p.ang,
   to:max(clamp(speed/3),clamp((hypot(last.x-p.x,last.z-p.z)-.6)/.15),clamp((abs(turn)-1.2)/.8),last.y>.45?.7:0),off:near(p.ang,from),spin:9+6*clamp(abs(turn)-1.1)+(a.k===SHOT?5:0),ang:p.ang,gone:false,on:true}
 }
 return {
  // Before anyone is drawn. `views` remember the drawn angle (`shown`), the
  // leg drawn back (`cocked`) and the run-up still to go (`behind`).
  // Returns how far the drawn ball is from the real one, or null.
  update(team,views,ball,dt,owner){
   const cut=!last||dt>.25||hypot(ball.x-last.rx,ball.z-last.rz)>6
   if(cut){hits.clear();live=shift=null}
   for(let i=0;i<team.length;i++){
    const p=team[i],a=p.act,kick=a&&reach[a.k]!==undefined&&!p.off,before=was.get(p)
    if(kick&&!cut&&a.t<.2&&(before===undefined||a.t<before-.06)&&hypot(last.x-p.x,last.z-p.z)<2.4){
     hits.set(p,live=begin(p,views[i],a));live.rx=ball.x;live.rz=ball.z
    }
    if(kick)was.set(p,a.t);else was.delete(p)
    const hit=hits.get(p)
    if(!hit)continue
    hit.on=!!kick&&a.k===hit.k&&a.t>=hit.t-.06
    // News from the host can set the clock back a little.
    hit.step=hit.on?max(0,a.t-hit.t):dt;hit.t+=hit.step
    // Quick, but no quicker than a body can spin round.
    const off=near(p.ang,hit.ang+hit.off),gone=off-off*exp(-hit.step*hit.spin*min(1.15,.35+hit.t/.07)),most=22*hit.step
    hit.off=off-clamp(gone,-most,most);hit.ang=p.ang
    if(hit===live)carry(p,hit,ball,dt,owner)
    if(hit.t>hit.at+.6&&hit!==live)hits.delete(p)
   }
   last={x:ball.x+(shift?.x||0),y:ball.y+(shift?.y||0),z:ball.z+(shift?.z||0),rx:ball.x,rz:ball.z}
   return shift
  },
  // How to draw player p, given where: the same movement, in step with the ball.
  body(q,p){
   const hit=hits.get(p)
   if(!hit)return q
   q={...q,ang:p.ang+hit.off}
   const t=hit.t-hit.wait
   if(hit.on)if(t<0)delete q.act;else q.act={...p.act,t,s:hit.side}
   return q
  },
  // For the striking leg: seconds since contact, where the ball was and where it goes.
  swing(p){const hit=hits.get(p);return hit?.on&&hit.place&&hit.k!==ROLL?{t:hit.t-hit.at,...hit.place,way:hit.way,side:hit.side,pass:hit.k===PASS}:null},
  // The run-up ends at the ball.
  behind(p){const hit=hits.get(p);return hit?.behind?hit.behind*(1-clamp(hit.t/hit.at)):null},
  carried:p=>live===hits.get(p)&&!!live&&!live.gone&&live.k===ROLL
 }
 function carry(p,hit,ball,dt,owner){
  if(!hit.gone&&hypot(ball.x-hit.rx,ball.z-hit.rz)>.3)hit.way=atan2(ball.x-hit.rx,ball.z-hit.rz)
  if(!hit.gone&&(hit.t<hit.at||!hit.place)){
   // Carried along to the spot where the foot will meet it.
   const u=ease((hit.t-hit.first)/max(.02,hit.at-hit.first)),f=p.ang+hit.off,k=hit.to*u
   const X=hit.side*.13*cos(f)+.46*sin(f),Z=-hit.side*.13*sin(f)+.46*cos(f)
   hit.place={x:p.x+hit.x+(X-hit.x)*k,y:hit.k===ROLL?hit.y:hit.y+(min(hit.y,.95)-hit.y)*k,z:p.z+hit.z+(Z-hit.z)*k}
   shift={x:hit.place.x-ball.x,y:hit.place.y-ball.y,z:hit.place.z-ball.z}
   return
  }
  if(!hit.gone){hit.gone=true;hit.lag=shift||{x:0,y:0,z:0};hit.span=catching+hit.wait*.6;hit.left=1}
  const usual=max(0,hit.left-hit.step/hit.span)
  if(!owner&&hit.on){
   hit.left=usual
   const x=ball.x+hit.lag.x*usual-last.x,z=ball.z+hit.lag.z*usual-last.z
   if(dt)hit.pace=hypot(x,z)/dt
  }else{
   // Somebody has it already, but the drawn ball is still on its way: it comes
   // in at the speed it has, without a spurt over the last metre.
   const most=max(7,hit.pace||0)*dt,off=k=>hypot(ball.x+hit.lag.x*k-last.x,ball.z+hit.lag.z*k-last.z)
   let k=hit.left
   for(let i=0;i<8&&k>0&&off(max(0,k-hit.left/8))<=most;i++)k=max(0,k-hit.left/8)
   hit.left=k<1e-3?0:min(k,max(0,hit.left-dt/.6))
  }
  const k=hit.left
  shift=hit.left?{x:hit.lag.x*k,y:hit.lag.y*k,z:hit.lag.z*k}:null
  if(!shift)live=null
 }
}
