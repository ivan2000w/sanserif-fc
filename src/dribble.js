// The ball at the feet. Every touch sends it rolling freely in a straight
// line; the next one comes when the feet get there, in step with the stride,
// or at once when the player wants to go another way and can reach it.
import {stepRate} from './motion.js'
import {low,rolling} from './flight.js'
const {hypot,atan2,sin,cos,PI,min,max,abs,sign,round,ceil,exp}=Math
const wrap=a=>atan2(sin(a),cos(a))
// The point of the stride where a foot is at the ball, and how near it is then.
const contact=2.647,near=.55,reach=1.1,legs=17
export const trapReach=.62
const slows=v=>v>0?1.6*rolling(v):0

// Takes over a ball that is still on its way, with the speed it has.
export const take=(b,p)=>({p,vx:b.vx||0,vz:b.vz||0,vy:min(0,b.vy||0),t:0,T:0,coming:true})

// Where the player will be after t, in a bend of `turn` radians a second: legs
// take a while to change a body's speed.
function coast(p,t,turn){
 let {x,z,vx,vz}=p,ox=p.wx??p.vx,oz=p.wz??p.vz
 const n=max(1,ceil(t/.05)),dt=t/n,c=cos(turn*dt),s=sin(turn*dt)
 for(let i=0;i<n;i++){
  [ox,oz]=[ox*c+oz*s,oz*c-ox*s]
  const X=ox-vx,Z=oz-vz,k=min(1,(X*vx+Z*vz>0?.7:1)*legs*dt/(hypot(X,Z)||1))
  x+=(vx+X*k/2)*dt;z+=(vz+Z*k/2)*dt;vx+=X*k;vz+=Z*k
 }
 return {x,z}
}
// How fast the wanted direction is turning. A flick to another one is no bend.
function bend(c,p,dt){
 const x=p.wx??0,z=p.wz??0
 if(!(dt>0))return
 const a=hypot(x,z)>1.5?atan2(x,z):null,by=a===null||c.way==null?0:wrap(a-c.way)
 c.way=a
 c.turn=abs(by)>.35?0:(c.turn||0)+(max(-4,min(4,by/dt))-(c.turn||0))*(1-exp(-dt/.12))
}
function wanted(p){
 const x=.35*p.vx+.65*(p.wx??p.vx),z=.35*p.vz+.65*(p.wz??p.vz)
 return hypot(x,z)>.9?atan2(x,z):p.ang
}
// The next touch: which half turn of the stride, and with which foot (1 left,
// -1 right). The drawing brings that boot to the ball.
const foot=half=>half%2?1:-1
function spot(p,t,way,far,half,turn=0){
 const at=coast(p,t,turn),side=.1*foot(half)
 return {x:at.x+sin(way)*far+cos(way)*side,z:at.z+cos(way)*far-sin(way)*side}
}
function touch(b,c,p,soft){
 const v=max(hypot(p.vx,p.vz),.8*hypot(p.wx||0,p.wz||0)),rate=stepRate(p,v,true)
 let way=wanted(p),far=near+.6*(p.heavy||0),T,timed=false
 if(p.out&&p.out.t<.2){way=atan2(p.out.x,p.out.z);far+=p.out.far}
 const at=atan2(b.x-p.x,b.z-p.z),turn=wrap(way-at)
 if(abs(turn)>2.1&&hypot(b.x-p.x,b.z-p.z)>.3){
  // Right round: first past the side of the body.
  way=at+sign(turn)*1.45;far=.5;T=soft?.25:.15
 }else if(v<1||p.shield)T=.2
 else{
  // Fewer, longer touches at speed.
  const step=PI/rate,n=min(abs(c.turn||0)>.5?abs(c.turn)>1.6?1:2:4,v<3?1:v<6.2?2:v<8?3:4)
  T=(((contact-p.phase)%PI+PI)%PI)/rate
  if(T<step*.5)T+=step
  T+=step*(abs(turn)>.5?0:n-1)
  // Coming round at speed takes longer than a step. A sharp turn needs the
  // ball again before that.
  if(abs(turn)<1)for(const need=.75*hypot((p.wx??p.vx)-p.vx,(p.wz??p.vz)-p.vz)/legs;T<need;)T+=step
  // A pass is killed with a soft touch, not hammered on to the next step.
  if(soft)for(let i=0;i<3;i++){
   const to=spot(p,T,way,far,round((p.phase+rate*T-contact)/PI),c.turn)
   if(hypot(to.x-b.x,to.z-b.z)<(v*1.25+1.8)*T)break
   T+=step
  }
  timed=true
 }
 const half=round((p.phase+rate*T-contact)/PI),to=spot(p,T,way+(timed?(c.turn||0)*T:0),far,half,c.turn),x=to.x-b.x,z=to.z-b.z,d=hypot(x,z)
 c.t=0;c.T=T;c.coming=false;c.far=far;c.half=timed?half:undefined;c.foot=half
 // Every touch moves on, also a small one between two strides.
 p.tap={half:p.tap?.half===half?half+2:half,side:foot(half)}
 if(d<1e-7||d<.07&&v<1){c.vx=c.vz=0;return}
 const s=(d+slows(d/T)*T*T/2)/T
 c.vx=x/d*s;c.vz=z/d*s
}
// The player has already moved for this step. Sweep the incoming ball
// against the moving boot, so a driven pass cannot skip the trapping foot.
function trap(b,c,p,dt){
 const vx=c.vx-p.vx,vz=c.vz-p.vz
 const x=b.x-p.x+p.vx*dt,z=b.z-p.z+p.vz*dt
 const approach=x*vx+z*vz,sq=vx*vx+vz*vz,offset=x*x+z*z-trapReach**2
 let time=0
 if(offset>0&&approach<0&&c.t<=.3){
  const disc=approach*approach-sq*offset
  // A pass across the toes is controlled at its closest approach.
  time=(-approach-Math.sqrt(max(0,disc)))/sq
  if(time>dt)return dt
 }
 const left=dt-time
 // Evaluate the touch relative to the receiver at the instant of contact.
 b.x+=c.vx*time+p.vx*left;b.z+=c.vz*time+p.vz*left
 touch(b,c,p,true)
 b.x-=p.vx*left;b.z-=p.vz*left
 return left
}
export function carry(b,c,p,dt){
 c.t+=dt;bend(c,p,dt)
 const x=b.x-p.x,z=b.z-p.z,gap=hypot(x,z)
 let roll=dt
 if(c.coming){
  roll=trap(b,c,p,dt)
 }else if(gap>reach){
  // Out of reach: drawn gently to the place in front of the player.
  const to=spot(p,.3,wanted(p)+(c.turn||0)*.3,near,c.foot,c.turn),k=min(1,20*dt*min(1,(gap-reach)/.25))
  c.vx+=((to.x-b.x)/.3-c.vx)*k;c.vz+=((to.z-b.z)/.3-c.vz)*k
 }else if(c.t>.18&&gap<.95&&abs(z*sin(wanted(p))-x*cos(wanted(p)))>.45){
  // Drifting off to the side of the run: brought back with the nearer foot.
  const side=x*cos(p.ang)-z*sin(p.ang)>0?1:-1
  touch(b,c,p);p.tap={...p.tap,now:side}
 }else if(c.half===undefined?c.t>=c.T:p.phase>=contact+c.half*PI||c.t>c.T*1.5+.1)touch(b,c,p)
 else if(c.t>.05&&gap<.85){
  const left=max(0,c.T-c.t),v=hypot(c.vx,c.vz),d=max(0,v-slows(v)*left/2)*left,to=spot(p,left,wanted(p)+(c.turn||0)*left,c.far,c.foot,c.turn)
  // A slow bend waits for the next stride, a sharp turn does not.
  if(hypot(b.x+(v?c.vx/v*d:0)-to.x,b.z+(v?c.vz/v*d:0)-to.z)>(c.t<.12||v>.75*hypot(p.wx||0,p.wz||0)&&v>3&&abs(wrap(wanted(p)-atan2(c.vx,c.vz)))<.3?.8:c.t<.26?.62:.42)){
   const side=x*cos(p.ang)-z*sin(p.ang)>0?1:-1
   touch(b,c,p);p.tap={...p.tap,now:side}
  }
 }
 const v=hypot(c.vx,c.vz),k=v?max(0,v-slows(v)*roll)/v:0
 c.vx*=k;c.vz*=k
 b.x+=c.vx*roll;b.z+=c.vz*roll
 c.vy-=9.81*dt;b.y+=c.vy*dt
 if(b.y<low){b.y=low;c.vy=c.vy<-1.5&&c.coming?-.4*c.vy:0}
 // Not through the legs, and never out of the player's keeping.
 const X=b.x-p.x,Z=b.z-p.z,D=hypot(X,Z)||.01,keep=max(.3,min(1.75,D))
 if(keep!==D&&!c.coming){b.x=p.x+X/D*keep;b.z=p.z+Z/D*keep}
}
