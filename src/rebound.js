import {hands} from './roam.js'
import {ballRadius} from './throwin.js'
import {endFlight} from './first-touch.js'
// Loose balls around goal: parries, the woodwork and first-time finishes.
import {begin,doing,HEADER} from './acts.js'
import {missed} from './pause.js'
const range=(v,a,b)=>Math.max(a,Math.min(b,v))
const post=3.66
const {abs,hypot,sign,min,max,sqrt}=Math

function loose(m,kind,p){
 endFlight(m)
 m.travel={kind,p,age:0,target:null,through:false,lead:null,land:null}
 m.setup=null
}
// Sweep the ball against the three cylinders. A fast shot can travel
// farther than the diameter of the post in a single physics step.
function woodwork(b,x0,y0,z0,dt,until=1){
 if(max(abs(x0),abs(b.x))<52.31||min(z0,b.z)>3.84||max(z0,b.z)<-3.84||min(y0,b.y)>2.62)return
 const end=sign(x0||b.x)*52.5,dx=b.x-x0,dy=b.y-y0,dz=b.z-z0
 let hit=null
 function pole(bar,center){
  const x=x0-end,r=(bar?y0:z0)-center,v=bar?dy:dz
  const a=dx*dx+v*v,k=x*dx+r*v,c=x*x+r*r-.18**2
  if(a<1e-10||k>=0||k*k<a*c)return
  const t=max(0,(-k-sqrt(k*k-a*c))/a)
  if(t>until||hit&&t>=hit.t)return
  if(bar?abs(z0+dz*t)>3.66:y0+dy*t>2.44)return
  const length=hypot(x+dx*t,r+v*t)||1
  hit={t,nx:(x+dx*t)/length,n:(r+v*t)/length,bar}
 }
 pole(false,-3.66);pole(false,3.66);pole(true,2.44)
 if(!hit)return
 const {t,nx,n,bar}=hit,ny=bar?n:0,nz=bar?0:n
 const impulse=1.74*(b.vx*nx+b.vy*ny+b.vz*nz)
 b.vx-=impulse*nx;b.vy-=impulse*ny;b.vz-=impulse*nz
 const remaining=dt*(1-t)
 const at={x:x0+dx*t,y:y0+dy*t,z:z0+dz*t,part:bar?'bar':'post'}
 b.x=at.x+b.vx*remaining+.002*nx
 b.y=max(.205,at.y+b.vy*remaining+.002*ny)
 b.z=at.z+b.vz*remaining+.002*nz
 return at
}

export function rebound(m,x0,z0,y0=m.b.y,dt=0,until=1){
 if(m.travel?.kind==='throw')return false
 const at=woodwork(m.b,x0,y0,z0,dt,until)
 if(!at)return false
 loose(m,'rebound',m.last)
 m.travel.frame=at.part
 m.fx('post',at.part==='post'?'Sur le poteau !':'Sur la barre !')
 return at
}
// Gloves absorb pace and take spin off the shot. Scale a direction vector,
// never divide the speed by a distance to the post or bar.
function redirect(b,x,y,z,pace){
 const scale=pace===undefined?1:pace/(hypot(x,y,z)||1)
 b.vx=x*scale;b.vy=y*scale;b.vz=z*scale
 b.sx=(b.sx||0)*.24;b.sy=(b.sy||0)*.24;b.sz=(b.sz||0)*.24
}

// A strong off-centre shot carries further off the glove than a soft spill.
export function parry(m,keeper){
 const b=m.b,speed=hypot(b.vx,b.vz)
 if(!hands(m,keeper,b)||abs(b.x)>52.5+ballRadius||speed<1||Math.random()>range((speed-17)/17,.06,.45))return false
 const end=sign(b.x),wide=sign(b.z-keeper.z)||sign(b.vz)||(Math.random()<.5?-1:1)
 const left=52.5-abs(b.x),reach=min(1,abs(b.z-keeper.z))
 const pace=min(19,hypot(speed,b.vy)*(.43+.16*reach))
 if(left>.26&&Math.random()<.55){
  // Guide it well outside the upright, including when already past the post.
  const across=max(1.6,1.5*(post+1-wide*b.z))
  redirect(b,end*left,.11*hypot(left,across),wide*across,pace)
 }else{
  redirect(b,-end*(2+Math.random()*5),1.5+Math.random()*2,wide*(8+Math.random()*6),pace)
 }
 m.last=keeper;loose(m,'parry',keeper)
 m.fx('save','Repoussé par le gardien !')
 return true
}
// High shot near the keeper. When there is no room to lift it over the bar,
// turn it back onto the pitch rather than adding energy to the shot.
export function tip(m){
 const {b,travel:t}=m,end=sign(b.vx)
 if(t?.kind!=='shot'||t.age<.25||b.y<1.9||b.y>2.62||abs(b.vx)<1||abs(b.x)>52.5+ballRadius)return false
 const k=m.teams[1-t.p.side][0],flight=(k.x-b.x)/b.vx
 if(k.off||k.block>.1||!hands(m,k,b)||sign(k.x)!==end||flight<-.01||flight>.03||abs(b.z+b.vz*flight-k.z)>.5)return false
 const left=52.5-abs(b.x),speed=hypot(b.vx,b.vy,b.vz),pace=.76*speed
 const vx=.45*abs(b.vx),vz=.5*b.vz,time=left/vx
 const lift=left>.35?max(2,(2.85-b.y)/time+4.905*time):0
 const over=left>.35&&hypot(vx,lift,vz)<=pace
 if(over)redirect(b,end*vx,lift,vz)
 else redirect(b,-end,1.25,(sign(b.z-k.z)||sign(b.vz)||1)*.85,pace*.7)
 m.last=k;loose(m,'parry',k);m.mark(k,'saves');missed(t.p)
 m.fx('save',over?'Claquée au-dessus de la barre !':'Repoussé par le gardien !')
 return true
}
// Shoot pressed before the ball arrives: strike it at first touch.
export function firstTime(m,p,move,power,mod){
 const t=m.travel
 if(m.owner||!t||!p.slot||p.block>0)return false
 const goal=Math.hypot(52.5*m.dir(p.side)-p.x,p.z),gap=Math.hypot(m.b.x-p.x,m.b.z-p.z)
 const mine=t.target===p&&t.p.side===p.side||(t.kind==='parry'||t.kind==='rebound')&&gap<7
 if(!mine||goal>30&&power===undefined)return false
 delete p.next
 p.volley={flight:t.token??={},power,mod,until:m.elapsed+Math.max(1.7,t.land&&t.target===p?2.6-t.age:0),move:[...move]}
 return true
}
export function finish(m,p,height){
 const v=p.volley
 delete p.volley
 if(!v||v.until<m.elapsed||m.owner!==p)return
 const header=height>1.25,q=header?.1:v.power??.55
 const foe=Math.min(...m.teams[1-p.side].map(f=>Math.hypot(f.x-p.x,f.z-p.z)))
 if(v.mod&&!header)m.play(p,'KeyX',v.move,q,v.mod)
 else m.fire('shot',null,v.move,false,q)
 // Start from the height of the contact and still arrive under the bar.
 const b=m.b,flight=Math.max(.1,m.travel.flight||0)
 b.vy-=(height-b.y)/flight;b.y=height
 if(header&&!doing(p,HEADER)){begin(p,HEADER);p.act.t=.3}
 // A header, or any finish with a marker close by, is much harder to place.
 const spread=(header?4.2:1.6)+(foe<1.8?3.6:0)+(v.untold?2:0)
 b.vz+=(Math.random()-.5)*2*spread/flight
 b.vy+=Math.random()*(header?1.5:.9)*(foe<1.8?1.5:1)/flight
}
