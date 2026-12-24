// Adonis coaches from the touchline and every Sanserif player who is not in
// the eleven sits in the dugouts. Everything here follows the match state and
// never changes it, so guests in an online match see it too.
import * as T from 'three'
import {createBody} from './rig.js'
import {looks} from './looks.js'
import {printKit,homeShirt,badge} from './kit.js'
import {pose,animate,cadence} from './motion.js'
import {smooth} from './group.js'

export const COACH=21
// World positions. The dugouts stand in front of the far stand.
export const SEAT={top:.69,floor:.16,z:-38.2,edge:-36.8}
export const seats=[-1,1].flatMap(k=>Array.from({length:11},(_,n)=>({x:k*11+(n-5)*.82,i:n-5})))
// From the halfway line outwards, one bench and then the other.
const order=[...seats].sort((a,b)=>Math.abs(a.x)-Math.abs(b.x)||a.x-b.x)

// A coach picked for the eleven plays, and leaves the touchline.
export function staff(playing,roster){
 const on=new Set(playing)
 return {coach:!on.has(COACH),bench:roster.map(p=>p.id).filter(id=>id!==COACH&&!on.has(id))}
}

const {sin,cos,PI,abs,exp,hypot,atan2,acos,sqrt,max,min}=Math
const clamp=(v,a=0,b=1)=>max(a,min(b,v))
const near=(a,b)=>atan2(sin(b-a),cos(b-a))
const noise=n=>{const v=sin(n*127.1+3.7)*43758.5453;return v-Math.floor(v)}

const DOWN=new T.Vector3(0,-1,0),UPPER=.315,FORE=.259
const chest=new T.Matrix4(),aim=new T.Vector3(),pole=new T.Vector3(),elbow=new T.Vector3(),lower=new T.Quaternion()
// Put a wrist at a point given from the pelvis, or from the chest so that it
// moves with the shoulders. `out` is the way the elbow points.
export function reach(b,side,[x,y,z],out,onChest=false){
 const j=side<0?5:11
 aim.set(x,y,z)
 if(!onChest){
  for(const i of [0,1,2])b[i].updateMatrix()
  chest.copy(b[0].matrix).multiply(b[1].matrix).multiply(b[2].matrix)
  aim.applyMatrix4(chest.invert())
 }
 aim.sub(b[j].position)
 const d=clamp(aim.length(),.08,UPPER+FORE-.002),along=(d*d+UPPER*UPPER-FORE*FORE)/(2*d)
 aim.normalize()
 pole.set(...out);pole.addScaledVector(aim,-aim.dot(pole)).normalize()
 elbow.copy(aim).multiplyScalar(along).addScaledVector(pole,sqrt(max(0,UPPER*UPPER-along*along)))
 aim.multiplyScalar(d).sub(elbow).normalize()
 b[j].quaternion.setFromUnitVectors(DOWN,elbow.normalize())
 b[j+1].quaternion.setFromUnitVectors(DOWN,aim.applyQuaternion(lower.copy(b[j].quaternion).invert()))
 b[j+2].quaternion.identity()
}
const both=(b,point,out,onChest)=>{for(const s of [-1,1])reach(b,s,point(s),out(s),onChest)}

const arms={
 folded:b=>{
  both(b,s=>[-s*.055,-.035+s*.03,s>0?.215:.17],s=>[s,-.35,-.1],true)
  // Tuck each hand round the other arm.
  for(const s of [-1,1])b[s<0?7:13].rotation.set(0,0,s*.5)
 },
 hips:b=>both(b,s=>[s*.19,.07,.05],s=>[s,.1,-.55]),
 point:(b,t)=>{reach(b,-1,[-.27,.2+.03*sin(t*7),.52],[-.4,-1,0],true);reach(b,1,[.19,.07,.05],[1,.1,-.55])},
 shout:b=>both(b,s=>[s*.105,.215,.2],s=>[s*.45,-1,.1],true),
 clap:(b,t)=>{const o=.035+.1*abs(sin(t*9));both(b,s=>[s*o,.08,.33],s=>[s,-.6,-.1],true)},
 // Both hands push the team up the pitch.
 press:(b,t)=>{const k=.5+.5*sin(t*6);both(b,s=>[s*.2,.12+.06*k,.3+.19*k],s=>[s,-.7,-.1],true)},
 // The roar of the club portrait: elbows out, fists by the waist.
 roar:(b,t)=>{const k=.02*sin(t*24);both(b,s=>[s*.27,-.1+k,.25],s=>[s,-.1,-.55],true)},
 raised:(b,t)=>both(b,s=>[s*(.31+.05*sin(t*8+s)),.66,.05],s=>[s,.1,.2],true),
 head:b=>both(b,s=>[s*.1,.47,.04],s=>[s,.25,.35],true),
 thighs:b=>both(b,s=>[s*.17,.05,.24],s=>[s*.3,-.1,-1]),
 knees:b=>both(b,s=>[s*.035,.07,.47],s=>[s,-.8,.1])
}

// Hip and knee for a foot flat on the dugout floor, `forward` of the hip.
function legs(b,ht,forward,open){
 const h=(SEAT.top+.1-SEAT.floor)/ht-.071
 for(const s of [-1,1]){
  const j=s<0?8:14,f=forward+s*.03,bend=acos(min(1,hypot(f,h)/.86)),angle=atan2(-f,h)
  b[j].rotation.set(angle-bend,s*open,0,'YXZ')
  b[j+1].rotation.set(2*bend,0,0)
  b[j+2].rotation.set(-angle-bend,0,0)
 }
}
function sit(b,v,ht,clock,yaw,mood){
 const breath=sin(clock*2.1+v.seed*9)*.012,style=mood==='tense'?1:mood==='low'?1:v.style
 const lean=[.08,.62,-.09][style]+(mood==='tense'?-.12:0)+breath
 b[0].rotation.set(-.06,0,0)
 b[1].rotation.set(lean*.55,yaw*.08,0)
 b[2].rotation.set(lean*.45,yaw*.14,0)
 b[3].rotation.set(-lean*.3+(mood==='low'?.3:0),yaw*.36,0,'YXZ')
 b[4].rotation.set(-lean*.45+(mood==='low'?.3:0),yaw*.42,.04*sin(clock*.7+v.seed*7),'YXZ')
 legs(b,ht,[.35,.3,.42][style],.12+.2*v.seed)
 if(mood==='low'&&v.seed>.6)arms.head(b)
 else if(mood==='clap')arms.clap(b,clock+v.seed)
 else arms[['thighs','knees','folded'][style]](b)
}

// Straight black trousers on a copy of the shared body: from the hip down the
// shorts, thighs and socks are brought onto one tapering tube round each leg,
// so no hem or sock top shows. Rows: height, middle of the leg (x, z), radius.
const leg=[[-.16,.089,.02,.094],[-.3,.089,.016,.088],[-.4,.093,-.002,.082],[-.5,.106,-.026,.076],[-.65,.106,-.018,.07],[-.9,.104,-.006,.066]]
function tube(y){
 const i=max(1,leg.findIndex(r=>r[0]<=y)),a=leg[i-1],b=leg[i],t=(a[0]-y)/(a[0]-b[0])
 return [1,2,3].map(k=>a[k]+(b[k]-a[k])*t)
}
export function trousers(rig){
 const geometry=rig.geometry.clone(),at=geometry.attributes.position
 rig.surface.forEach((slot,i)=>{
  const y=at.getY(i)
  if(![1,3,4,5].includes(slot)||y>-.16||y<-.9||abs(at.getX(i))>.24)return
  const [mx,mz,wide]=tube(y),cx=Math.sign(at.getX(i))*mx,x=at.getX(i)-cx,z=at.getZ(i)-mz,r=hypot(x,z)||1
  // What lies under the shorts stays under them.
  const to=slot===3?r+(wide-r)*smooth((-.16-y)/.1):wide-.008*smooth((y+.36)/.04),k=to/r
  at.setX(i,cx+x*k);at.setZ(i,mz+z*k)
 })
 geometry.computeVertexNormals()
 return {...rig,geometry}
}

// The same vertices with fewer triangles, for figures a few dozen pixels high.
export function thin(geometry,cell,groups){
 const at=geometry.attributes.position,first=new Map(),list=[]
 const keep=Array.from({length:at.count},(_,i)=>{
  const key=[at.getX(i),at.getY(i),at.getZ(i)].map(v=>Math.round(v/cell)).join()+','+(groups?.[i]??0)
  if(!first.has(key))first.set(key,i)
  return first.get(key)
 })
 const index=geometry.index.array
 for(let i=0;i<index.length;i+=3){
  const [a,b,c]=[keep[index[i]],keep[index[i+1]],keep[index[i+2]]]
  if(a!==b&&b!==c&&a!==c)list.push(a,b,c)
 }
 return new T.BufferAttribute(new Uint16Array(list),1)
}
function withIndex(geometry,index){
 const g=new T.BufferGeometry()
 for(const key in geometry.attributes)g.setAttribute(key,geometry.attributes[key])
 g.setIndex(index)
 return g
}

export function touchline({scene,tex,flat,dark,roster,rig,farRig,newHead,neckline,boots,small,perform,writeBones}){
 const crest=document.querySelector('img.crest')
 const map=()=>tex(small?512:1024,small?256:512,()=>{})
 const kits={player:{map:map(),shirt:homeShirt},keeper:{map:map(),shirt:0x037e76},coach:{map:map(),shirt:0x16171a}}
 let printed=null
 // One print for the bench: names and numbers face the seat backs.
 function print(){
  const ready=!!crest?.naturalWidth
  if(printed===ready)return
  printed=ready
  for(const {map,shirt} of Object.values(kits)){
   const c=map.image.getContext('2d')
   c.setTransform(small?.5:1,0,0,small?.5:1,0,0)
   if(shirt===kits.coach.shirt){
    c.fillStyle='#16171a';c.fillRect(0,0,1024,512)
    // Ribbed knit, with the club crest on the chest.
    for(let x=0;x<1024;x+=6){c.fillStyle='#ffffff0b';c.fillRect(x,0,2,512)}
    c.fillStyle='#ffffff';c.fillRect(0,0,18,16)
    badge(c,crest)
    c.textAlign='center';c.font='bold 74px Arial';c.fillStyle='#f4f4f0'
    c.fillText('COACH',768,190,290)
   }else printKit(c,shirt,{id:0,name:'',full:''},'',crest)
   map.needsUpdate=true
  }
 }
 const figures=new Map(),sparse=thin(farRig.geometry,.045,farRig.surface)
 function figure(id){
  if(figures.has(id))return figures.get(id)
  const coach=id===COACH,look=looks[id],kit=coach?kits.coach:roster[id].role==='GB'?kits.keeper:kits.player
  const model=coach?createBody(trousers(rig),kit.map,trousers(farRig)):createBody(rig,kit.map,farRig),{body,bones}=model
  const build=.96+(look.width-1)*.8,trim=0xf2f4f8,skin=look.skin
  body.scale.set(build,look.height,.986+.61*(look.width-1))
  body.castShadow=coach
  if(coach){
   // Black jumper and trousers, and the orange armband on the left forearm.
   const spread=rig.spread,black=kit.shirt
   model.paint([0xffffff,skin,black,0x1b1c20,0x1b1c20,black,0x24262b,0xe9e9e6,0xf0532d,skin,0xe9e9e6],.56,(slot,x,y)=>{
    if(slot===1&&!(abs(x)<.125&&y>.47)){
     const along=(abs(x)-.197)*sin(spread)-(y-.481)*cos(spread)
     return x>.2&&along>.4&&along<.5?8:2
    }
    return slot===5&&y<-.4?3:slot
   })
  }else{
   const throat=neckline(id)
   model.paint([0xffffff,skin,kit.shirt,kit.shirt,kit.shirt,trim,boots[id%6],0x171b25,0xdebd75,kit===kits.keeper?trim:skin,id%6===1?0x263545:trim],throat.shade)
   model.neck(throat.girth)
  }
  const v={...model,id,look,seed:noise(id),style:0,shadow:flat(.85,.59,.012,dark),stored:bones.map(b=>b.quaternion.clone())}
  scene.add(body);body.visible=false
  let light=null
  v.dress=(wide,far)=>{
   if(v.wide===wide&&v.far===far)return
   v.wide=wide;v.far=far;v.detail(wide)
   if(v.head)bones[4].remove(v.head)
   v.head=newHead(look,wide)
   if(far){
    light??=[withIndex(body.geometry,sparse),withIndex(v.head.geometry,thin(v.head.geometry,.034))]
    body.geometry=light[0];v.head.geometry=light[1]
   }
   v.head.castShadow=coach;bones[4].add(v.head)
   v.head.position.set(0,.086,.005);v.head.scale.set(.99/build,.993,.99)
  }
  figures.set(id,v)
  return v
 }
 // Ease every joint from the last frame, so gestures flow into each other.
 function settle(v,k){
  v.bones.forEach((b,i)=>{
   const leg=i===0||i>7&&i<11||i>13
   if(k<1&&!(leg&&v.walking))b.quaternion.copy(v.stored[i].slerp(b.quaternion,k))
   else v.stored[i].copy(b.quaternion)
  })
 }
 function place(v,x,y,z,ang,floor){
  v.body.position.set(x,y,z);v.body.rotation.set(0,ang,0)
  v.shadow.position.set(x,floor+.013,z)
 }
 const frustum=new T.Frustum(),matrix=new T.Matrix4(),ball=new T.Sphere(new T.Vector3(),1.8)
 function seen(v,x,z,cam,limit){
  ball.center.set(x,1,z)
  const show=frustum.intersectsSphere(ball)
  v.fresh=show&&!v.body.visible;v.body.visible=v.shadow.visible=show
  if(show){
   const d=cam.position.distanceTo(ball.center)
   v.dress(d>(v.wide?limit:limit*1.25),d>(v.far?24:28))
  }
  return show
 }

 const boss={x:0,z:-35.5,ang:0,vx:0,vz:0,phase:0,id:COACH,slot:1,side:0,kick:0,slide:0,dive:0,going:false}
 let clock=0,mode='',crew
 // What the coach does with his hands, from what is happening on the pitch.
 function gesture(m,b){
  const ours=(m.owner||m.last)?.side===0,depth=b.x*m.dir(0),turn=Math.floor(clock/3.4),r=noise(turn)
  if(m.wait||m.throwIn)return r<.5?'point':'shout'
  if(ours)return depth>24?(r<.6?'press':'shout'):r<.35?'point':r<.6?'clap':r<.8?'folded':'hips'
  return depth<-20?(r<.6?'shout':'point'):r<.4?'folded':r<.7?'hips':'press'
 }
 function coach(v,people,m,b,dt,goal,scored,cam,k){
  let speed=0,z=-35.5,want=boss.x
  if(goal>=0){boss.going=false;if(scored&&goal>1.9)want=clamp(b.x*.05,-3,3)}
  else{
   want=clamp(b.x*.2,-5,5)+.5*sin(clock*.23)
   // Room for a throw-in or a winger on the line.
   if(people.some(p=>abs(p.x-boss.x)<2.2&&p.z<-32.4))z=-36.3
   if(abs(want-boss.x)>1.7)boss.going=true
   if(abs(want-boss.x)<.2)boss.going=false
   if(boss.going)speed=clamp(abs(want-boss.x)*1.4,.5,1.7)*Math.sign(want-boss.x)
  }
  boss.vx+=(speed-boss.vx)*(1-exp(-dt*5));boss.x+=boss.vx*dt
  if(k===1&&goal<0){boss.x=want;boss.vx=0;boss.going=false}
  boss.z+=(z-boss.z)*(k===1?1:1-exp(-dt*2.2))
  const pace=abs(boss.vx),walking=pace>.35
  boss.phase+=dt*cadence(pace)
  const face=walking?Math.sign(boss.vx)*1.25:clamp(atan2(b.x-boss.x,b.z-boss.z),-1.1,1.1)
  boss.ang+=near(boss.ang,face)*(k===1?1:1-exp(-dt*5))
  if(!seen(v,boss.x,boss.z,cam,12))return
  // The same steps and foot work as the players.
  const p={lean:0,headTilt:0},size=[v.body.scale.x,v.body.scale.y,v.body.scale.z],s=perform(boss,v,dt,clock,b,true,size,{calm:true})
  writeBones(v.bones,s)
  let lift=0
  if(goal>=0&&scored){
   const roar=goal<1.9
   p.lean=roar?-.13+.03*sin(goal*25):.02;p.headTilt=roar?-.2:-.12
   if(!roar&&goal<4.6)lift=.3*abs(sin(goal*6.3))
  }else if(goal>=0){p.lean=.12+.1*smooth(goal);p.headTilt=.14*smooth(goal-.6)}
  // Knees give on the way up and down.
  if(lift)for(const j of [8,14]){v.bones[j].rotateX(-1.1*lift);v.bones[j+1].rotateX(2*lift);v.bones[j+2].rotateX(.9*lift)}
  v.bones[1].rotateX(p.lean*.55);v.bones[2].rotateX(p.lean*.45);v.bones[4].rotateX(p.headTilt)
  const act=goal>=0?(scored?(goal<1.9?'roar':goal<4.6?'raised':'clap'):goal<2.3?'head':'hips'):walking?'':gesture(m,b)
  if(act)arms[act](v.bones,clock)
  v.walking=true
  settle(v,v.fresh?1:k===1?1:1-exp(-dt*(goal>=0?13:7)))
  const c=cos(boss.ang),n=sin(boss.ang),rx=s.root[0]*size[0],rz=s.root[2]*size[2]
  place(v,boss.x+rx*c+rz*n,s.root[1]*size[1]+lift,boss.z-rx*n+rz*c,boss.ang,0)
 }
 function substitute(v,seat,m,b,dt,goal,scored,cam,k){
  const {look,seed}=v,ht=look.height
  v.style=(seat.i+(seat.x>0?5:7))*2%7%3
  let x=seat.x,z=SEAT.z,up=0,out=0,t=0
  if(goal>=0&&scored){
   t=goal-.08-.42*seed;up=smooth(t/.45);out=smooth((t-.3)/1.05)
   z+=(1.75+.35*noise(v.id+80))*out;x-=.35*Math.sign(x)*out
  }
  if(!seen(v,x,z,cam,small?5:7))return
  const yaw=clamp(atan2(b.x-x,b.z-z),-1.15,1.15),floor=z>SEAT.edge?0:SEAT.floor
  let y=SEAT.top+.1
  v.walking=false
  if(up>.02){
   const moving=out>0&&out<1,jump=out>=1?.34*abs(sin(t*(5.6+seed)+seed*3)):0
   const p=pose({x,z,vx:0,vz:moving?1.9:0,ang:0,phase:out*7+seed,id:v.id,slot:1},v,dt,clock,b,false)
   p.lean+=.5*up*(1-up)*2
   animate(v.bones,p)
   const cheer=noise(v.id+Math.floor(max(0,t-1.3)/1.5)*7)
   arms[cheer<.62||t<1.4?'raised':cheer<.85?'clap':'roar'](v.bones,clock+seed*4)
   const drop=clamp((z-SEAT.edge+.25)/.5)
   y+=(p.hip*ht+SEAT.floor*(1-drop)-y)*up+jump
  }else{
   const depth=b.x*m.dir(0),ours=(m.owner||m.last)?.side===0
   const mood=goal>=0?(goal>.25+seed*.5?'low':''):m.travel?.kind==='shot'||ours&&depth>30?'tense':ours&&noise(v.id+Math.floor(clock/4+seed))>.88?'clap':''
   sit(v.bones,v,ht,clock,yaw,mood)
  }
  settle(v,v.fresh||k===1?1:1-exp(-dt*(goal>=0?11:5)))
  place(v,x,y,z,yaw*.12*(1-out),floor)
  // Seated shadows only matter up close.
  v.shadow.visible=out>0||!v.wide
 }
 let last=''
 return (people,m,b,dt,goal,cam)=>{
  print()
  const playing=people.filter(p=>!p.side).map(p=>p.id),key=playing.join()
  if(key!==last){
   last=key
   for(const v of figures.values())v.body.visible=v.shadow.visible=false
   crew=staff(playing,roster)
  }
  const step=min(dt,.1),scored=goal>=0&&m.attackingSide(b.x)===0
  const now=goal<0?'':scored?'joy':'pain'
  // Start afresh when the picture cuts: kick-off, replay, a long gap.
  const k=dt>.25||dt===0||mode==='joy'&&now!=='joy'?1:0
  mode=now;clock+=step
  frustum.setFromProjectionMatrix(matrix.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse))
  if(crew.coach)coach(figure(COACH),people,m,b,step,goal,scored,cam,k)
  crew.bench.forEach((id,i)=>substitute(figure(id),order[i],m,b,step,goal,scored,cam,k))
 }
}
