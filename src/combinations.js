import {cancelStrike} from './first-touch.js'
// Two decisions while a pass is moving. All outcomes are resolved by the
// match host. The receiver can never steer another human's player.
import {later} from './flight.js'
const {hypot,abs,min,max}=Math
const limit=(x,r)=>max(-r,min(r,x))
export const receiving=(m,p)=>!m.owner&&!!p?.slot&&!p.off&&m.travel?.kind==='pass'&&m.travel.target===p

export function directReturn(m,p,aim){
 if(!receiving(m,p))return false
 const runner=m.travel.p,d=hypot(...aim)
 if(!runner.slot||runner.off||runner===p||runner.side!==p.side||d<.28||m.humans&&m.own(runner))return false
 const x=limit(runner.x+aim[0]*14/d,50.7),z=limit(runner.z+aim[1]*14/d,32.8)
 if(hypot(x-runner.x,z-runner.z)<1.5)return false
 runner.go=m.elapsed+2.25
 runner.returnRun={x,z,at:m.elapsed}
 m.pressPlan=null
 return true
}

// Step to the open side of a grounded pass, keeping the real ball moving.
// A late command does not make the receiver transparent.
export function leave(m,p,aim){
 if(!receiving(m,p)||p.block>0||m.travel.land||m.travel.leave)return false
 const {b,travel:t}=m,v=hypot(b.vx,b.vz)
 if(v<4||b.y>.48||abs(b.vy)>2)return false
 const x=b.vx/v,z=b.vz/v,dx=p.x-b.x,dz=p.z-b.z
 const ahead=dx*x+dz*z,across=dz*x-dx*z
 if(ahead<max(1.9,v*.21)||abs(across)>2.6||ahead>25)return false
 const side=aim[1]*x-aim[0]*z
 const space=s=>{
  const X=p.x-z*s,Z=p.z+x*s
  if(abs(X)>51.9||abs(Z)>33.5)return -50
  const gap=min(4,...m.p.filter(q=>q!==p&&!q.off).map(q=>hypot(q.x-X,q.z-Z)))
  return gap+s*(across+side*2)
 }
 const u=space(1),w=space(-1)
 if(max(u,w)<-10)return false
 t.leave={x,z,side:u>=w?1:-1,until:m.elapsed+1.75}
 delete p.next;cancelStrike(p)
 return true
}

export function bypass(m,p,dt){
 const {b,travel:t}=m,k=t?.leave
 if(!k||t.target!==p)return false
 const dx=p.x-b.x,dz=p.z-b.z,d=dx*k.x+dz*k.z
 if(d<-.55||m.elapsed>k.until||hypot(b.vx,b.vz)<2){
  delete t.leave
  // If another team-mate is in the lane, let them meet the pass.
  // Otherwise the original receiver runs onto it from the side.
  if(d<-.55){
   const at=later(b,.4)
   const q=m.teams[p.side].filter(q=>q!==p&&q!==t.p&&!q.off&&q.slot&&q.block<=0&&
    (q.x-b.x)*k.x+(q.z-b.z)*k.z>0&&abs((q.z-b.z)*k.x-(q.x-b.x)*k.z)<2.6)
    .sort((a,b)=>hypot(a.x-at.x,a.z-at.z)-hypot(b.x-at.x,b.z-at.z))[0]
   if(q&&hypot(q.x-at.x,q.z-at.z)<6){
    t.target=q
    if(m.humans)m.assign()
    else m.active=q
   }
  }
  return false
 }
 const gap=k.side*1.05-(dz*k.x-dx*k.z)
 const lateral=limit(gap*9,6.8),along=d>2?.55:3.5
 const vx=k.x*along-k.z*lateral,vz=k.z*along+k.x*lateral
 m.move(p,vx,vz,hypot(vx,vz),dt)
 return true
}
