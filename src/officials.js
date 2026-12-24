// The referee and two assistants. Like the bench, they only follow the state
// of the match and never change it, so guests in an online match see them too.
import * as T from 'three'
import {createBody} from './rig.js'
import {reach} from './bench.js'
import {cadence} from './motion.js'
import {taleHead} from './taleHeads.js'
import {line} from './offside.js'

const {sin,cos,abs,exp,hypot,atan2,sign,min,max}=Math
const clamp=(v,a=0,b=1)=>max(a,min(b,v))
const near=(a,b)=>atan2(sin(b-a),cos(b-a))
const owls=[{key:'owl'},{key:'owlet'},{key:'owlet'}]
// Light yellow, or pale blue against the yellow team.
const shirts={plain:0xd9f04a,other:0x86cdf2}

// Where the referee wants to be: behind play, on the far side of the ball, so
// that nobody on screen is hidden.
export function post(m,b){
 const pk=m.pk
 if(pk)return [45,-8]
 if(m.restart?.type==='goal')return [0,-7]
 const f=m.free
 if(f?.penalty)return [f.end*44,-9]
 if(f?.direct){
  const l=hypot(f.end*52.5-b.x,b.z)||1,ux=(f.end*52.5-b.x)/l,uz=-b.z/l,k=b.z>0?1:-1
  return [b.x+ux*6+k*uz*6.5,b.z+uz*6-k*ux*f.end*6.5*f.end]
 }
 const side=(m.owner||m.last)?.side??0,x=b.x-m.dir(side)*6
 return [clamp(x,-46,46),b.z<-19?b.z+10:b.z-9.5]
}
// The assistant follows the offside line of the half in front of them.
export function lineOf(m,b,end){
 const side=m.dir(0)===end?0:1
 return end*clamp(line(m,side,b.x),7,51.5)
}

export function officials({scene,tex,flat,dark,rig,farRig,perform,writeBones,small}){
 const map=tex(8,8,(c,w,h)=>{c.fillStyle='#fff';c.fillRect(0,0,w,h)})
 const solid=c=>new T.MeshLambertMaterial({color:c,side:T.DoubleSide})
 const figures=(small?owls.slice(0,1):owls).map((tale,i)=>{
  const model=createBody(rig,map,farRig),{body,bones}=model
  body.scale.set(i?.95:.98,i?.96:1,i?.95:.99);body.visible=false;scene.add(body);model.neck(1)
  const v={...model,tale,i,id:40+i,seed:.3+i*.21,shadow:flat(.85,.59,.012,dark),stored:bones.map(b=>b.quaternion.clone()),
   p:{x:0,z:i?i===1?-35.1:35.1:-9,ang:0,vx:0,vz:0,phase:i,id:40+i,slot:1,side:0,kick:0,slide:0,dive:0}}
  // Held in the right hand: cards for the referee, a flag for the others.
  const prop=new T.Group()
  if(i){
   const stick=new T.Mesh(new T.CylinderGeometry(.012,.012,.62,5),solid(0x2a2320)),cloth=new T.Mesh(new T.PlaneGeometry(.36,.3),solid(0xff5a1f))
   stick.position.y=-.36;cloth.position.set(0,-.53,.18);cloth.rotation.y=Math.PI/2;prop.add(stick,cloth)
  }else{
   const card=new T.Mesh(new T.BoxGeometry(.012,.17,.12),solid(0xffd21f));card.position.y=-.14;prop.add(card);v.card=card;prop.visible=false
  }
  bones[13].add(prop);v.prop=prop
  return v
 })
 let clock=0,verdict=null,age=9,shirt=null
 function dress(v,wide,colour){
  if(v.wide===wide&&v.shirt===colour)return
  if(v.shirt!==colour)v.paint([colour,0x9c7748,colour,0x16181f,0x16181f,0x16181f,0x14161c,0x171b25,0xf2f2ee,0x9c7748,0x16181f],.4)
  if(v.wide!==wide){
   v.detail(wide)
   if(v.head)v.bones[4].remove(v.head)
   v.head=taleHead(v.tale,wide);v.bones[4].add(v.head);v.head.position.set(0,.086,.005)
  }
  v.wide=wide;v.shirt=colour
 }
 // A direction on the pitch seen from the body.
 const local=(p,x,z)=>[x*cos(p.ang)-z*sin(p.ang),x*sin(p.ang)+z*cos(p.ang)]
 function point(v,x,z,up=.27){
  const [lx,lz]=local(v.p,x,z),s=lx<0?-1:1
  reach(v.bones,s,[lx*.55+s*.12,up,lz*.55],[s*.3,-1,-.1],true)
 }
 // The recorded way of standing looks over a shoulder. A referee looks at play.
 const up=new T.Vector3(0,1,0),q=new T.Quaternion(),parent=new T.Quaternion(),turned=new T.Quaternion(),nose=new T.Vector3()
 function watch(v){
  const b=v.bones
  parent.identity()
  for(let i=0;i<5;i++){
   if(i>2){
    q.copy(parent)
    for(let j=i;j<5;j++)q.multiply(b[j].quaternion)
    nose.set(0,0,1).applyQuaternion(q)
    turned.setFromAxisAngle(up,-atan2(nose.x,nose.z)*(i<4?.5:1))
    q.copy(parent).invert().multiply(turned).multiply(parent)
    b[i].quaternion.premultiply(q)
   }
   parent.multiply(b[i].quaternion)
  }
 }
 const lift=v=>reach(v.bones,1,[.2,.8,.06],[1,.1,.2],true)
 function run(v,x,z,top,people,b,dt,cut){
  const p=v.p
  if(cut){p.x=x;p.z=z;p.vx=p.vz=0}
  let dx=x-p.x,dz=z-p.z,d=hypot(dx,dz)
  v.going=d>(v.going?.5:2.2)
  let speed=v.going?clamp(d*1.15,.9,top):0,vx=d?dx/d*speed:0,vz=d?dz/d*speed:0
  // Out of the way of the ball and of anyone running through.
  if(!v.i)for(const [q,r,k] of [[b,4,5],...people.filter(q=>!q.off).map(q=>[q,1.5,5])]){
   const ax=p.x-q.x,az=p.z-q.z,a=hypot(ax,az)||1
   if(a<r){vx+=ax/a*k*(1-a/r)*2;vz+=az/a*k*(1-a/r)*2}
  }
  const ease=1-exp(-dt*5)
  p.vx+=(vx-p.vx)*ease;p.vz+=(vz-p.vz)*ease;p.x+=p.vx*dt;p.z+=p.vz*dt
  const pace=hypot(p.vx,p.vz)
  p.phase+=dt*cadence(pace)
  const face=pace>2.2?atan2(p.vx,p.vz):atan2(b.x-p.x,b.z-p.z)
  p.ang+=near(p.ang,face)*(cut?1:1-exp(-dt*6))
  return pace
 }
 function act(v,m,b,goal){
  const j=verdict,dir=j?m.dir(j.side):0
  v.prop.visible=!!v.i
  if(v.i){
   const mine=sign(b.x||1)===(v.i===1?1:-1),throwing=j?.kind==='throw'&&(v.i===1)===(b.z<0)
   if(j&&age<2.4&&j.kind==='offside'&&mine)lift(v)
   else if(throwing&&age<2)point(v,dir,0,.5)
   else reach(v.bones,1,[.25,-.34,.12],[1,0,-.3],true)
   return
  }
  if(!j)return
  const {kind,card}=j
  if(age<.55&&kind!=='clear'&&kind!=='throw'){reach(v.bones,1,[.025,.235,.25],[1,-.6,-.1],true);return}
  if(card&&age<1.95){v.prop.visible=true;v.card.material.color.set(card===2?0xe3202c:0xffd21f);lift(v);return}
  if(age>(kind==='goal'?2.6:3.2))return
  if(kind==='offside')lift(v)
  else if(kind==='goal')point(v,-v.p.x,-v.p.z)
  else if(kind==='penalty')point(v,dir*41.5-v.p.x,-v.p.z,.1)
  else if(kind==='corner')point(v,b.x-v.p.x,b.z-v.p.z,.1)
  else point(v,dir,0)
 }
 const frustum=new T.Frustum(),matrix=new T.Matrix4(),ball=new T.Sphere(new T.Vector3(),1.8)
 return (people,m,b,dt,goal,cam)=>{
  const step=min(dt,.1),cut=dt>.25||dt===0
  clock+=step;age+=step
  if((m.verdict||null)!==verdict){verdict=m.verdict||null;age=0}
  // The walk-out, team pictures and celebrations keep their own cast.
  const hidden=!!m.film
  frustum.setFromProjectionMatrix(matrix.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse))
  const colour=m.rival?.shirt===0xf0c419||m.rival?.short==='JAU'?shirts.other:shirts.plain
  for(const v of figures){
   const p=v.p
   let x,z,top
   if(!v.i){
    ;[x,z]=post(m,b)
    top=m.wait&&!m.free?4.5:7.8
    const called=verdict&&m.delay>0&&['foul','penalty','offside'].includes(verdict.kind)
    if(called){const d=hypot(p.x-b.x,p.z-b.z)||1;x=b.x+(p.x-b.x)/d*4.6;z=b.z+(p.z-b.z)/d*4.6}
   }else{
    const end=v.i===1?1:-1
    x=m.pk?end*51:lineOf(m,b,end);z=-end*35.1;top=7.8
    if(abs(b.z-z)<7&&abs(b.x-x)<3)x=clamp(abs(x)+3,7,51.5)*end
    if(people.some(q=>!q.off&&hypot(q.x-p.x,q.z-z)<1.6))z-=end*1.1
   }
   run(v,x,z,top,people,b,step,cut||v.away)
   v.away=hidden
   ball.center.set(p.x,1,p.z)
   const show=!hidden&&frustum.intersectsSphere(ball)
   const fresh=show&&!v.body.visible
   v.body.visible=v.shadow.visible=show
   if(!show)continue
   dress(v,cam.position.distanceTo(ball.center)>(v.wide?12:15),colour)
   const size=[v.body.scale.x,v.body.scale.y,v.body.scale.z],s=perform(p,v,step,clock,b,true,size,{calm:true})
   writeBones(v.bones,s);watch(v)
   act(v,m,b,goal)
   const k=fresh||cut?1:1-exp(-step*12)
   v.bones.forEach((bone,i)=>{
    if(k<1&&i>4&&i<14&&!(i>7&&i<11))bone.quaternion.copy(v.stored[i].slerp(bone.quaternion,k))
    else v.stored[i].copy(bone.quaternion)
   })
   const c=cos(p.ang),n=sin(p.ang),rx=s.root[0]*size[0],rz=s.root[2]*size[2]
   v.body.position.set(p.x+rx*c+rz*n,s.root[1]*size[1],p.z-rx*n+rz*c);v.body.rotation.set(0,p.ang,0)
   v.shadow.position.set(p.x,.013,p.z)
  }
 }
}
