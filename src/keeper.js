// When a goalkeeper leaves the line. The idea comes from Gameplay Football by
// Bastiaan Konings Schuiling (public domain): come out against an attacker no
// defender can reach any more, on the line from the ball to the middle of the
// goal, but not when a team-mate of his waits free for the square ball.
import {ease,meet} from './feel.js'
import {claims} from './aerial.js'
const {hypot,abs,min,max,sign}=Math
const clamp=(v,a,b)=>max(a,min(b,v))
const far=(p,x,z)=>hypot(p.x-x,p.z-z)
const post=3.66

// Where the ray that halves the angle between the posts meets the goal line.
export function middle(x,z){
 const near=hypot(x,post-z),other=hypot(x,-post-z)
 return (post*other-post*near)/(near+other)
}
// 0 stay, 1 come all the way.
export function rush(m,k){
 const o=m.owner
 if(!o||o.side===k.side||!o.slot||m.free||m.corner||m.wait)return 0
 const dir=m.dir(k.side),x=52.5+o.x*dir+o.vx*dir*.3,z=o.z+o.vz*.3,d=hypot(x,z)
 if(d>27||d<2||abs(z)>x*1.9+4)return 0
 // Where he could shoot from, and who of ours gets there first.
 const go=max(0,d-15)*.8,sx=x*(1-go/d),sz=z*(1-go/d),own=52.5*-dir
 const help=(px,pz)=>min(...m.teams[k.side].filter(q=>q.slot&&!q.off&&!(q.block>.3)).map(q=>far(q,own+px*dir+0,pz)-(52.5+q.x*dir<px-.5?1.4:0)))
 if(help(sx,sz)<go+2.2)return 0
 // The other danger: a free man closer to the goal, or level.
 let risk=0
 for(const q of m.teams[1-k.side]){
  if(q===o||!q.slot||q.off)continue
  const qx=52.5+q.x*dir,qd=hypot(qx,q.z)
  if(qd<min(22,d+3)&&help(qx,q.z)>2.5)risk=max(risk,clamp((d+6-qd)/6,0,1))
 }
 return 1-.75*risk
}
// A ball behind the defence that he reaches before any opponent.
export function sweeps(m,k){
 const {b,travel:t}=m,dir=m.dir(k.side)
 if(m.owner||!t||t.kind==='shot'||t.kind==='throw'||b.y>2||m.corner||t.kind==='pass'&&t.p.side===k.side)return null
 const at=meet(m,k,6.4),x=52.5+at.x*dir
 if(x>21||abs(at.z)>18.5||x<.4)return null
 const mine=max(0,far(k,at.x,at.z)-1.1)/6.2+.12
 for(const q of m.teams[1-k.side])if(q.slot&&!q.off&&!(q.block>.4)&&max(0,far(q,at.x,at.z)-.9)/8<mine)return null
 return at
}
// His own side calls him out, with the button held: straight at the ball, as
// far as it takes. Never for a shot that is already on its way.
function called(m,k){
 const {owner:o,travel:t,b}=m
 if(!m.out?.[k.side]||m.free||m.corner||m.dead||m.throwIn||(o?o.side===k.side||!o.slot:!t||t.kind==='shot'||t.kind==='throw'&&!t.entered||t.kind==='pass'&&t.p.side===k.side))return null
 const lead=o?min(.45,far(k,b.x,b.z)*.05):0,at=o?{x:b.x+o.vx*lead,z:b.z+o.vz*lead}:meet(m,k,7),dir=m.dir(k.side)
 return {x:dir*(clamp(52.5+at.x*dir,.6,40)-52.5),z:at.z,speed:7.9}
}
// The place to go to this moment, or null for the usual spot on the line.
export function comeOut(m,k){
 const cross=claims(m,k),sent=!cross&&called(m,k)
 if(sent){k.brave=1;return sent}
 const ball=cross||sweeps(m,k)
 if(ball)return {x:ball.x,z:ball.z,speed:cross?.speed||6.9}
 // Beginners meet goalkeepers who think twice.
 const late=k.side?ease(m)*.5:0
 const want=rush(m,k)
 k.brave=want?min(1,(k.brave||0)+.03):max(0,(k.brave||0)-.02)
 if(!want||k.brave<.15+late)return null
 const {b}=m,dir=m.dir(k.side),x=52.5+b.x*dir,gz=middle(x,b.z),d=hypot(x,b.z-gz)||1
 // Come far enough to cover the goal and stay on his feet. Only a ball that
 // gets away from the attacker, or one very close to goal, is worth diving at.
 const gap=d<4.2||(m.owner.heavy||0)>.3?.6:clamp(d*.45,3.3,9)
 const out=clamp(d-gap,1.5,1.5+max(0,d-gap-1.5)*want)*(1-late*.4)
 return {x:-dir*52.5+dir*x*out/d,z:gz+(b.z-gz)*out/d,speed:6.4}
}
// Seconds until he has read a shot and sets off for where it is going.
export const reacts=(m,k)=>.24+(k.side?.3*ease(m):0)
// How much of a full stretch he manages in the time since the shot. From close
// by the ball is past him before the arms are out, from far he has time to dive.
export const stretch=t=>t.kind==='shot'?clamp(.55+2.3*(t.age-.06),.55,1)+clamp((t.age-.35)*1.1,0,.28):1
// The ball at the feet of an attacker: he has to get down to it.
export const smother=(m,k,o)=>far(k,m.b.x,m.b.z)<(hypot(o.vx,o.vz)>5?.8:1)&&far(k,o.x,o.z)<1.69
// How far in front of the ball he stands on its way to goal, 0 to 1.
export function between(m,k,b,x,z){
 const dx=x-b.x,dz=z-b.z,r=((k.x-b.x)*dx+(k.z-b.z)*dz)/(dx*dx+dz*dz||1)
 return r>.12&&r<.86&&far(k,b.x+dx*r,b.z+dz*r)<3?r:0
}
