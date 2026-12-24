// The first touch. Whoever holds a direction while the ball arrives takes it
// that way: a step into space, or past a defender who comes too close. The
// harder the ball and the sharper the turn, the less exact it is.
import {trait} from './character.js'
import {ease} from './feel.js'
const {hypot,atan2,sin,cos,max,min,PI,abs}=Math
const clamp=(v,a,b)=>max(a,min(b,v))
const wrap=a=>atan2(sin(a),cos(a))
const lasting=.75

// The way a computer player takes it: towards goal, away from who is near.
function wish(m,p){
 const dir=m.dir(p.side)
 let x=dir,z=-p.z*.012,near=5
 for(const q of m.teams[1-p.side]){
  const dx=p.x-q.x,dz=p.z-q.z,d=hypot(dx,dz)||1
  if(q.off||d>near)continue
  near=d;const k=(5-d)/5*2.4;x=dir*.7+dx/d*k;z=-p.z*.012+dz/d*k
 }
 return {move:[x,z],long:near>4.5}
}
export function takeOn(m,p,[vx,vz],height){
 for(const q of m.p)delete q.out
 if(!p.slot||m.owner!==p||m.corner||m.free||p.act?.k===4)return
 const own=m.humans?m.own(p):p===m.active&&!p.side?{move:m.aimed||[0,0],run:m.sprints,press:m.presses}:null
 if(own?.press===2)return
 const want=own?{move:own.move,long:own.run}:wish(m,p),push=hypot(...want.move)
 if(push<.3)return
 const pace=hypot(vx,vz),way=atan2(...want.move)
 // 0 along with the ball, 1 straight back where it came from.
 const turn=pace>3?abs(wrap(way-atan2(vx,vz)))/PI:0
 const hard=clamp((pace-11)/20,0,1)*(.45+.55*turn)+(height>.7?.3:0)
 const skill=clamp(1-trait(m,p).fool*2,.5,1),loose=hard*skill*(own&&!p.side?1-.3*ease(m):1)
 const a=way+(Math.random()-.5)*1.5*loose
 p.out={x:sin(a),z:cos(a),t:0,far:(want.long?.95:.5)*min(1,push)*(1+loose*.7*Math.random())}
 p.heavy=(p.heavy||0)*.4
}
// How far out of the normal stride the ball is, and it comes back as he
// catches up with it.
export function carried(p){
 const o=p.out
 return o?o.far*sin(PI*min(1,o.t/lasting)**.8):0
}
export function age(p,dt){if(p.out&&(p.out.t+=dt)>=lasting)delete p.out}
// He knew where he was going before the ball came.
export const sharp=p=>p.out&&p.out.t<.4?1.55:1
