// The ball at the feet. Every touch sends it rolling freely in a straight
// line; the next one comes when the feet get there, in step with the stride,
// or at once when the player wants to go another way and can reach it.
import {stepRate} from './motion.js'
import {low,rolling} from './flight.js'
const {hypot,atan2,sin,cos,PI,min,max,abs,sign,round}=Math
const wrap=a=>atan2(sin(a),cos(a))
// The point of the stride where a foot is at the ball, and how near it is then.
const contact=2.647,near=.55,reach=1.1,legs=17
const slows=v=>v>0?1.6*rolling(v):0

// Takes over a ball that is still on its way, with the speed it has.
export const take=(b,p)=>({p,vx:b.vx||0,vz:b.vz||0,vy:min(0,b.vy||0),t:0,T:0,coming:true})

// Where the player will be: legs take a while to change a body's speed.
function coast(p,t){
 const x=(p.wx??p.vx)-p.vx,z=(p.wz??p.vz)-p.vz,gain=x*p.vx+z*p.vz>=0,time=max(.08,hypot(x,z)/(gain?.7*legs:legs)),k=t<time?t*t/2/time:t-time/2
 return {x:p.x+p.vx*t+x*k,z:p.z+p.vz*t+z*k}
}
function wanted(p){
 const x=.35*p.vx+.65*(p.wx??p.vx),z=.35*p.vz+.65*(p.wz??p.vz)
 return hypot(x,z)>.9?atan2(x,z):p.ang
}
// The next touch: which half turn of the stride, and with which foot (1 left,
// -1 right). The drawing brings that boot to the ball.
const foot=half=>half%2?1:-1
function spot(p,t,way,far,half){
 const at=coast(p,t),side=.1*foot(half)
 return {x:at.x+sin(way)*far+cos(way)*side,z:at.z+cos(way)*far-sin(way)*side}
}
function touch(b,c,p){
 const v=max(hypot(p.vx,p.vz),.8*hypot(p.wx||0,p.wz||0)),rate=stepRate(p,v,true)
 let way=wanted(p),far=near+.6*(p.heavy||0),T,timed=false
 if(p.out&&p.out.t<.2){way=atan2(p.out.x,p.out.z);far+=.65*p.out.far}
 const at=atan2(b.x-p.x,b.z-p.z),turn=wrap(way-at)
 if(abs(turn)>2.1&&hypot(b.x-p.x,b.z-p.z)>.3){
  // Right round: first past the side of the body.
  way=at+sign(turn)*1.45;far=.5;T=.15
 }else if(v<1||p.shield)T=.2
 else{
  // Fewer, longer touches at speed.
  const step=PI/rate,n=v<3?1:v<6.2?2:v<8?3:4
  T=(((contact-p.phase)%PI+PI)%PI)/rate
  if(T<step*.5)T+=step
  T+=step*(abs(turn)>.5?0:n-1)
  // Coming round at speed takes longer than a step.
  for(const need=.75*hypot((p.wx??p.vx)-p.vx,(p.wz??p.vz)-p.vz)/legs;T<need;)T+=step
  timed=true
 }
 const half=round((p.phase+rate*T-contact)/PI),to=spot(p,T,way,far,half),x=to.x-b.x,z=to.z-b.z,d=hypot(x,z)
 c.t=0;c.T=T;c.coming=false;c.far=far;c.half=timed?half:undefined;c.foot=half
 // Every touch moves on, also a small one between two strides.
 p.tap={half:p.tap?.half===half?half+2:half,side:foot(half)}
 if(d<.07&&v<1){c.vx=c.vz=0;return}
 const s=(d+slows(d/T)*T*T/2)/T
 c.vx=x/d*s;c.vz=z/d*s
}
export function carry(b,c,p,dt){
 c.t+=dt
 const x=b.x-p.x,z=b.z-p.z,gap=hypot(x,z)
 if(c.coming){
  // It has to get to the player first, or past the stretched leg.
  const vx=c.vx-p.vx,vz=c.vz-p.vz
  if(gap<.62||x*vx+z*vz>=0||c.t>.3)touch(b,c,p)
 }else if(gap>reach){
  // Out of reach: it rolls until the player is there, and a little towards them.
  const k=min(1,12*dt*min(1,(gap-reach)/.35));c.vx+=(p.vx-2.5*x/gap-c.vx)*k;c.vz+=(p.vz-2.5*z/gap-c.vz)*k
 }else if(c.half===undefined?c.t>=c.T:p.phase>=contact+c.half*PI||c.t>c.T*1.5+.1)touch(b,c,p)
 else if(c.t>.05){
  const left=max(0,c.T-c.t),v=hypot(c.vx,c.vz),d=max(0,v-slows(v)*left/2)*left,to=spot(p,left,wanted(p),c.far,c.foot)
  // A slow bend waits for the next stride, a sharp turn does not.
  if(hypot(b.x+(v?c.vx/v*d:0)-to.x,b.z+(v?c.vz/v*d:0)-to.z)>(c.t<.12?.8:c.t<.26?.62:.42)){
   const side=x*cos(p.ang)-z*sin(p.ang)>0?1:-1
   touch(b,c,p);p.tap={...p.tap,now:side}
  }
 }
 const v=hypot(c.vx,c.vz),k=v?max(0,v-slows(v)*dt)/v:0
 c.vx*=k;c.vz*=k
 b.x+=c.vx*dt;b.z+=c.vz*dt
 c.vy-=9.81*dt;b.y+=c.vy*dt
 if(b.y<low){b.y=low;c.vy=c.vy<-1.5&&c.coming?-.4*c.vy:0}
 // Not through the legs, and never out of the player's keeping.
 const X=b.x-p.x,Z=b.z-p.z,D=hypot(X,Z)||.01,keep=max(.3,min(1.75,D))
 if(keep!==D&&!c.coming){b.x=p.x+X/D*keep;b.z=p.z+Z/D*keep}
}
