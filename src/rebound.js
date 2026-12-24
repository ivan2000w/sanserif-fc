// Loose balls around goal: parries, the woodwork and first-time finishes.
import {begin,doing,HEADER} from './acts.js'
import {missed} from './pause.js'
const range=(v,a,b)=>Math.max(a,Math.min(b,v))
const post=3.66,bar=2.44,touch=.18

function loose(m,kind,p){
 m.travel={kind,p,age:0,target:null,through:false,lead:null,land:null}
 m.setup=null
}
// The frame of the goal, tested where the ball crosses the line this tick.
export function rebound(m,x0,z0){
 const b=m.b
 if(Math.abs(x0)>=52.5||Math.abs(b.x)<52.5||m.travel?.kind==='throw')return false
 const end=Math.sign(b.x),k=(52.5-Math.abs(x0))/Math.abs(b.x-x0),z=z0+(b.z-z0)*k
 const side=Math.abs(z)-post
 const upright=Math.abs(side)<touch&&b.y<bar+touch
 const across=!upright&&side<0&&Math.abs(b.y-bar)<touch
 if(!upright&&!across)return false
 b.x=end*52.28;b.z=z
 b.vx*=-(.38+Math.random()*.2)
 if(upright)b.vz=Math.sign(z)*Math.sign(side||1)*(1.5+Math.random()*4)
 else b.vy=b.y>bar?2.2:-2.5
 loose(m,'rebound',m.last)
 m.fx('post',upright?'Sur le poteau !':'Sur la barre !')
 return true
}
// Hard shots are pushed away, either behind for a corner or back into play.
export function parry(m,keeper){
 const b=m.b,speed=Math.hypot(b.vx,b.vz)
 if(Math.random()>range((speed-17)/17,.06,.45))return false
 const end=Math.sign(b.x),wide=Math.sign(b.z-keeper.z)||(Math.random()<.5?-1:1)
 const left=52.6-Math.abs(b.x)
 if(left>.15&&Math.random()<.55){
  // Reach the line outside the post, never inside it.
  b.vz=wide*15
  b.vx=end*left/(1.5*(post+1-wide*b.z)/15)
  b.vy=1.5
 }else{
  b.vx=-end*(2+Math.random()*5);b.vz=wide*(8+Math.random()*6);b.vy=1.5+Math.random()*2
 }
 m.last=keeper;loose(m,'parry',keeper)
 m.fx('save','Repoussé par le gardien !')
 return true
}
// Straight at him but too high to hold: over the bar with the fingertips. He
// needs the time to get his arms up.
export function tip(m){
 const {b,travel:t}=m,end=Math.sign(b.vx)
 if(t?.kind!=='shot'||t.age<.25||b.y<1.9||b.y>2.62)return false
 const k=m.teams[1-t.p.side][0],flight=(k.x-b.x)/b.vx
 if(k.off||k.block>.1||Math.sign(k.x)!==end||flight<-.01||flight>.03||Math.abs(b.z+b.vz*flight-k.z)>.5)return false
 const left=Math.max(.1,52.5-Math.abs(b.x))
 b.vx=end*Math.max(4,Math.abs(b.vx)*.45);b.vz*=.5
 const time=left/Math.abs(b.vx)
 // High enough to clear the bar when it gets to the line.
 b.vy=Math.max(2,(2.75-b.y)/time+4.905*time)
 m.last=k;loose(m,'parry',k);m.mark(k,'saves');missed(t.p)
 m.fx('save','Claquée au-dessus de la barre !')
 return true
}
// Shoot pressed before the ball arrives: strike it at first touch.
export function firstTime(m,p,move){
 const t=m.travel
 if(m.owner||!t||!p.slot||p.block>0)return false
 const goal=Math.hypot(52.5*m.dir(p.side)-p.x,p.z),gap=Math.hypot(m.b.x-p.x,m.b.z-p.z)
 const mine=t.target===p&&t.p.side===p.side||(t.kind==='parry'||t.kind==='rebound')&&gap<7
 if(!mine||goal>30)return false
 p.volley={until:m.elapsed+Math.max(1.7,t.land&&t.target===p?2.6-t.age:0),move:[...move]}
 return true
}
export function finish(m,p,height){
 const v=p.volley
 delete p.volley
 if(!v||v.until<m.elapsed||m.owner!==p)return
 const header=height>1.25,q=header?.1:.55
 const foe=Math.min(...m.teams[1-p.side].map(f=>Math.hypot(f.x-p.x,f.z-p.z)))
 m.fire('shot',null,v.move,false,q)
 // Start from the height of the contact and still arrive under the bar.
 const b=m.b,flight=Math.max(.1,(52.5-Math.abs(b.x))/Math.max(1,Math.abs(b.vx)))
 b.vy-=(height-b.y)/flight;b.y=height
 if(header&&!doing(p,HEADER)){begin(p,HEADER);p.act.t=.3}
 // A header, or any finish with a marker close by, is much harder to place.
 const spread=(header?3.2:1.6)+(foe<1.8?3:0)
 b.vz+=(Math.random()-.5)*2*spread/flight
 b.vy+=Math.random()*(header?1.5:.9)*(foe<1.8?1.5:1)/flight
}
