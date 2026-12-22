import {celebrate,choices} from './celebrations.js'
import {looks} from './looks.js'
import {heads} from './head.js'
import {pose,stride,cadence} from './motion.js'
import {shirtGeometry,printKit} from './kit.js'
import * as T from 'three'
const TAU=Math.PI*2
// Each ring lists height above the local pivot, width, depth and optional forward offset.
function form(rings,n=12){
 const xyz=[],idx=[]
 for(let [y,w,d,z=0] of rings){
 let j=xyz.length/3
 for(let k=0;k<n;k++){
 let a=TAU*k/n,u=j+k,v=j+(k+1)%n
 xyz.push(w*Math.sin(a),y,d*Math.cos(a)+z)
 if(j)idx.push(u-n,v-n,u,v-n,v,u)
 }}
 let g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));g.setIndex(idx);g.computeVertexNormals();return g
}
export function buildTeam({make,scene,tex,flat,dark,people,roster,images}){
 let shapes=[
 null,null,null,
 new T.SphereGeometry(1,10,7),
 form([[-.28,.107,.115],[-.262,.115,.122],[-.12,.125,.129],[.044,.104,.117],[.065,.018,.01]]),
 form([[-.475,.051,.058],[-.408,.064,.069],[-.296,.085,.092],[-.127,.101,.097],[0,.04,.051]]),
 form([[-.433,.039,.044],[-.32,.044,.05],[-.175,.067,.078,-.018],[-.104,.064,.067],[-.06,.057,.061],[-.04,.053,.059]]),
 form([[-.211,.061,.068],[-.18,.072,.077],[-.039,.081,.08],[.015,.065,.07],[.041,.04,.04],[.05,0,0]]),
 form([[-.31,.036,.037],[-.245,.043,.044],[-.116,.057,.061],[-.015,.045,.049],[.012,.015,.02]]),
 form([[-.068,0,0],[-.064,.061,.138,.069],[-.024,.064,.143,.063],[.007,.058,.116,.035],[.052,.048,.059],[.061,0,0]]),
 new T.CylinderGeometry(1,1,1,12)
 ]
 let mat=new T.MeshStandardMaterial({roughness:.78})
 const pools=shapes.map(g=>{if(!g)return null;let b=new T.InstancedMesh(g,mat,people.length*(g===shapes[3]?26:10));b.frustumCulled=false;b.castShadow=true;b.instanceMatrix.setUsage(T.DynamicDrawUsage);scene.add(b);return b})
 const dummy=new T.Object3D(),color=new T.Color()
 const crest=document.querySelector('img.crest'),newHead=heads(images),jersey=shirtGeometry()
 const vs=people.map(()=>{
  let map=tex(1024,512,()=>{})
  let top=make(jersey,new T.MeshStandardMaterial({map,roughness:.86}),0,0,0)
  top.castShadow=true
  return {map,top,shadow:flat(.85,.59,.012,dark)}
 })
 let clock=0
 function draw(p,i,show,dt,ball,owner,age,style,afterGoal){
  const v=vs[i]
  v.top.visible=v.shadow.visible=show
  if(v.head)v.head.visible=show
  if(!show)return
  const {ang,x,z,side,id,no}=p,club=!side||!!p.club,k=club?id:(i*3)%32
  let look=looks[k],{skin,height:ht,width}=look
  const shirt=!p.slot?(side?0xf9b421:0x037e76):side?0xc82137:0x142442
  const identity=[k,club,no,shirt,!!crest?.naturalWidth].join('-')
  if(v.key!==identity){
   v.key=identity
   if(v.head)scene.remove(v.head)
   v.head=newHead(look,club);scene.add(v.head)
   printKit(v.map.image.getContext('2d'),shirt,club&&roster[k],no,crest)
   v.map.needsUpdate=true
  }
  const trim=side?0xfff3d6:0xf2f4f8,shorts=p.slot&&side?0xefeee6:shirt,socks=p.slot&&side?0xb9182a:shirt
  const boots=[0xff8629,0xfaf2db,0x151824,0x49c5af,0xff4753,0xe0fa62][k%6]
  // Keep the match frozen at the goal line, but let runners coast to a stop.
  let player=p
  if(afterGoal&&age<0&&p.slot){
   const slowed=Math.exp(-afterGoal*4.5),drift=(1-slowed)/4.5
   player={...p,vx:p.vx*slowed,vz:p.vz*slowed,phase:p.phase+drift*cadence(Math.hypot(p.vx,p.vz)),
    kick:Math.max(0,p.kick-afterGoal*2.85),slide:Math.max(0,p.slide-afterGoal)}
  }
  const m=pose(player,v,dt,clock,ball,p===owner)
  if(age>=0)celebrate(m,style,age)
  const {hip,lean,twist,bank,run,slide,dive,impact,ready,gaze}=m
  const root=new T.Matrix4().makeRotationY(ang)
  const lateral=m.shift||0,forward=age>=0&&style===0&&!p.preview?age*2.9:0
  const carry=afterGoal&&p.slot?(1-Math.exp(-Math.min(afterGoal,.65)*4.5))/4.5:0
  const px=x+carry*p.vx+lateral*Math.cos(ang)+forward*Math.sin(ang),pz=z+carry*p.vz-lateral*Math.sin(ang)+forward*Math.cos(ang)
  root.setPosition(px,hip*ht+(p.lift||0)+(m.jump||0),pz)
  root.scale(new T.Vector3(1,ht,1))
  root.multiply(new T.Matrix4().makeRotationZ(dive*1.39))
  const torso=root.clone().multiply(new T.Matrix4().makeRotationZ(bank))
    .multiply(new T.Matrix4().makeRotationX(lean)).multiply(new T.Matrix4().makeRotationY(twist))
  function set(obj,frame,l,y,f,rx=0,rz=0,w=1,h=1,d=1,ry=0){
   dummy.position.set(l,y,f);dummy.rotation.set(rx,ry,rz,'YZX');dummy.scale.set(w,h,d);dummy.updateMatrix()
   dummy.matrix.premultiply(frame)
   obj.matrixAutoUpdate=false;obj.matrix.copy(dummy.matrix);obj.matrixWorldNeedsUpdate=true
  }
  function piece(j,frame,l,y,f,c,rx=0,rz=0,w=1,h=1,d=1){
   set(dummy,frame,l,y,f,rx,rz,w,h,d)
   const b=pools[j]
   b.setMatrixAt(b.count,dummy.matrix);b.setColorAt(b.count++,color.set(c))
  }
  set(v.top,torso,0,0,0,0,0,width,1,width)
  piece(10,torso,0,.56,.004,skin,-.09,0,.063,.162,.064)
  piece(10,torso,0,.543,0,trim,0,0,.094,.024,.085)
  piece(10,torso,0,.551,0,shirt,0,0,.083,.012,.077)
  set(v.head,torso,0,.704,.019,-lean*.76+.045+m.breath*.019+(m.headTilt||0),-bank*.54,1.055,1.035,1.055,gaze-.65*twist)
  for(let s of [-1,1]){
   const {upper,lower,boot,wave}=stride(m,s)
   const l=s*(.096+.027*ready),ky=-.43*Math.cos(upper),kf=-.43*Math.sin(upper)
   const ay=ky-.43*Math.cos(lower),af=kf-.43*Math.sin(lower)
   piece(4,root,l,0,0,shorts,upper,0,1.02,1,1)
   piece(5,root,l,0,0,skin,upper)
   piece(3,root,l,ky,kf,skin,0,0,.061,.067,.065)
   piece(6,root,l,ky,kf,socks,lower)
   piece(10,root,l,ky-.086*Math.cos(lower),kf-.086*Math.sin(lower),trim,lower,0,.066,.016,.069)
   piece(10,root,l,ky-.111*Math.cos(lower),kf-.111*Math.sin(lower),trim,lower,0,.066,.006,.072)
   piece(9,root,l,ay,af,boots,boot)
   piece(3,root,l,ay-.052*Math.cos(boot)-.068*Math.sin(boot),af+.068*Math.cos(boot)-.052*Math.sin(boot),0x171b25,boot,0,.062,.016,.141)
   for(let j=0;j<3;j++){
    const t=.066+.023*j
    piece(3,root,l,ay+.016*Math.cos(boot)-t*Math.sin(boot),af+t*Math.cos(boot)+.016*Math.sin(boot),trim,boot+.27,0,.039,.006,.006)
   }
   // Rotate the whole arm around the shoulder, then the forearm around the elbow.
   const arm=torso.clone().multiply(new T.Matrix4().makeTranslation(.197*s*width,.451,0))
   let swing=.21+wave*(.32+.53*run)+s*impact*.4-.4*ready
   let spread=s*(.197+.11*run+impact*.75+m.windup*.54+Math.abs(dive)*1.98+ready*.4+slide*.81)-bank
   let bend=-.35-run*1.04-.29*ready-.16*wave,inward=-s*(.22+run*.23)
   if(m.arm)[spread,swing,bend,inward]=m.arm(s)
   arm.multiply(new T.Matrix4().makeRotationZ(spread)).multiply(new T.Matrix4().makeRotationX(swing))
   piece(7,arm,0,0,0,shirt,0,0,1.04,1,1.04)
   piece(10,arm,0,-.19,0,trim,0,0,.076,.021,.082)
   piece(8,arm,0,0,0,skin,0,0,1.22,1,1.21)
   piece(3,arm,0,-.3,0,skin,0,0,.048,.054,.05)
   const fore=arm.multiply(new T.Matrix4().makeTranslation(0,-.30,0))
     .multiply(new T.Matrix4().makeRotationX(bend))
     .multiply(new T.Matrix4().makeRotationZ(inward))
   piece(8,fore,0,0,0,skin,0,0,1,.89,1)
   piece(3,fore,0,-.303,.008,p.slot?skin:trim,-.17,0,p.slot?.03:.058,.052,.044)
   for(let finger=0;finger<4;finger++){
    piece(3,fore,-s*.009,-.35+.004*Math.abs(finger-1),.042-finger*.019,p.slot?skin:trim,-.13,-.22*s,.012,.035-.003*Math.abs(finger-1),.011)
   }
   piece(3,fore,-s*.024,-.292,.043,p.slot?skin:trim,-.28,0,.018,.037,.02)
  }
  v.shadow.position.set(px,.012,pz)
 }
 return (team,duel,dt,ball,owner,hero,elapsed,styles=choices,afterGoal=0)=>{
  clock+=Math.min(dt,.1)
  pools.forEach(m=>{if(m)m.count=0})
  team.forEach((p,i)=>draw(p,i,hero?p===hero||Math.hypot(p.x-hero.x,p.z-hero.z)>3.8:!duel||p===duel.kicker||p===duel.keeper,dt,ball,owner,p===hero?elapsed:-1,styles[p.id],afterGoal))
  pools.forEach(m=>{if(!m)return;m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true})
 }
}
