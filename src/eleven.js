import {bootShade} from './bootShade.js'
import {expression} from './expression.js'
import distance from './distance.sfc'
import faces from './faces.sfc'
import brown from './eye-0.webp'
import hazel from './eye-1.webp'
import blue from './eye-2.webp'
import green from './eye-3.webp'
import bodyData from './body.sfc'
import farBody from './body-far.sfc'
import {readRig,createBody} from './rig.js'
import {celebrate,choices,KNEE_SLIDE,kneesAt} from './celebrations.js'
import {looks} from './looks.js'
import {heads,readDistant} from './head.js'
import {react,around,embrace} from './group.js'
import {KNEES,ARMS,CUP} from './acts.js'
import {LIFT,PRIZE} from './ceremony.js'
import {medal} from './podium.js'
import {isParty,rolling,BOWLING,SELFIE,SHIRT,FRIEND} from './parties.js'
import {holding} from './stunts.js'
import {jersey,printVest} from './jersey.js'
import {pose,animate} from './motion.js'
import {arrival} from './gloves.js'
import {runUp} from './deadball.js'
import {COACH} from './bench.js'
import {striker} from './boot.js'
import {perform,rejoices,setRest,readBones,writeBones,palms,emptyPose} from './acting.js'
import {printKit,homeShirt,keeperShirt,lime,homeSocks,keeperTrim,PLAIN,RIVAL,HOME,KEEPER} from './kit.js'
import {rivals} from './cup.js'
import {taleHead} from './taleHeads.js'
import * as T from 'three'

export const rig=readRig(bodyData),farRig=readRig(farBody)
setRest(rig.joints)
const posed=emptyPose(),hands=new T.Vector3(),right=new T.Vector3(),left=new T.Vector3()
export const newHead=heads({faces,irises:[brown,hazel,blue,green]},readDistant(distance))
// Shading under the jaw and neck width that suit a player's head.
export const neckline=(id,tale)=>tale?{shade:.56,girth:1}:{shade:.1,girth:looks[id].neck}
export const boots=[0xff8629,0xfaf2db,0x151824,0x49c5af,0xff4753,0xe0fa62]
export function buildTeam({scene,tex,flat,dark,people,roster}){
 const crest=document.querySelector('img.crest')
 const vs=people.map(()=>{
  const map=tex(1024,512,()=>{})
  const model=createBody(rig,map,farRig)
  model.kit.y=1
  scene.add(model.body)
  return {...model,map,shadow:flat(.85,.59,.012,dark)}
 })
 let cloth=null,friend=null
 const boot=striker(),contactShadows=bootShade(scene,people.length)
 let clock=0,colours=rivals.rouges,held=null
 // How close the nearest opponent runs beside the player on the ball, from
 // -1 on the right to 1 on the left, and the same seen by the opponent.
 // How fast the ball really went since the last picture, also in a replay.
 let drift=null,before=null,last=null,pace=0,catching=null
 function follow(ball,dt){
  const q=before&&dt>0&&dt<.1?{x:(ball.x-before.x)/dt,y:(ball.y-before.y)/dt,z:(ball.z-before.z)/dt}:null
  drift=q&&Math.hypot(q.x,q.y,q.z)<60?q:null
 }
 let duel=0,duelBack=0,rubbing=null,touching=0
 const beside=(p,q)=>{
  const dx=q.x-p.x,dz=q.z-p.z,d=Math.hypot(dx,dz)||1,side=(dx*Math.cos(p.ang)-dz*Math.sin(p.ang))/d
  return Math.max(0,Math.min(1,(1.35-d)/.4))*(Math.abs(side)>.5?side:0)
 }
 function contact(team,owner){
  duel=duelBack=0;rubbing=null
  // Only bodies that touch lean on each other, see shoulder.js.
  const [a,b]=team.filter(p=>p.lean)
  touching=a&&b?Math.max(0,Math.min(1,(1.2-Math.hypot(a.x-b.x,a.z-b.z))/.35)):0
  if(!owner?.slot)return
  let best=1.35
  for(const q of team){
   const d=q.side===owner.side||!q.slot||q.off?9:Math.hypot(q.x-owner.x,q.z-owner.z)
   if(d<best&&Math.cos(q.ang-owner.ang)>.6){best=d;rubbing=q}
  }
  if(rubbing){duel=beside(owner,rubbing);duelBack=beside(rubbing,owner)}
 }
 // Who is about to meet a ball that belongs to nobody, and when.
 let meeting=null,meetIn=0,holder=null,having=0
 function expect(team,ball,owner,dt){
  meeting=null
  // A pass belongs to its receiver a little before it gets there.
  if(owner!==holder){holder=owner;having=0}else having+=dt
  if(owner?.slot&&!owner.act&&drift&&having<.35){
   const x=ball.x-owner.x,z=ball.z-owner.z,d=Math.hypot(x,z)||1,closing=-(x*(drift.x-owner.vx)+z*(drift.z-owner.vz))/d,t=Math.max(0,d-.62)/closing
   if(closing>2.5&&d>.66&&t<.34){meeting=owner;meetIn=t}
  }
  const speed=Math.hypot(ball.vx||0,ball.vz||0)
  if(owner||speed<4)return
  meetIn=.34
  for(const p of team){
   if(!p.slot||p.act||p.off)continue
   const x=p.x-ball.x,z=p.z-ball.z,t=(x*ball.vx+z*ball.vz)/speed/speed
   if(t<=0||t>=meetIn)continue
   const y=ball.y+ball.vy*t-4.905*t*t
   if(Math.hypot(x-ball.vx*t,z-ball.vz*t)<1.1&&y<1.2){meeting=p;meetIn=t}
  }
 }
 // The team-mate whose shirt is shown: somebody who isn't playing.
 function absent(p){
  const on=new Set(people.map(q=>q.side?-1:q.id)),free=roster.filter(q=>!on.has(q.id)&&q.role!=='GB'&&q.id!==COACH&&q.id!==p.id)
  return free[(p.id*7+3)%free.length]||roster[p.id]
 }
 function draw(p,i,show,dt,ball,owner,age,style,afterGoal,track,camera,scored,dead){
  const v=vs[i],{body,bones}=v
  body.visible=v.shadow.visible=show
  if(!show)return
  let player=track||(afterGoal&&scored?react(p,afterGoal,scored):boot.body(runUp(v,p,dead,dt,boot.behind(p)),p))
  // Nobody faces another way from one picture to the next: a header or a sudden
  // start turns the body as fast as a kick does, no faster.
  if(!track&&!afterGoal&&!p.preview&&dt>0&&dt<.1&&v.shown!==undefined&&Math.hypot(player.x-v.atX,player.z-v.atZ)<1){
   const by=Math.atan2(Math.sin(player.ang-v.shown),Math.cos(player.ang-v.shown)),most=22*dt
   if(Math.abs(by)>most+.001)player={...player,ang:v.shown+Math.sign(by)*most}
  }
  const {ang,x,z,side,id:k,no,tale}=player
  v.shown=ang;v.atX=x;v.atZ=z
  const look=tale||looks[k],{skin,height:ht,width}=look
  const shirt=!p.slot?(side?colours.keeper:keeperShirt):side?colours.shirt:homeShirt
  // Whoever shows their own shirt wears a white one underneath.
  const flag=track?.party||(age>=0&&p.preview?{style,t:age,role:0}:null),holds=flag&&!flag.role&&(flag.style===SHIRT||flag.style===FRIEND)&&(!track||track.party.on),vest=holds&&flag.style===SHIRT
  const identity=[k,tale?.key,no,shirt,!!crest?.naturalWidth,vest].join('-')
  // Use the same full sculpt in close-ups, with hysteresis near the switch.
  const metres=camera?Math.hypot(camera.x-x,camera.y-1.6,camera.z-z):0
  const wide=metres>(v.wide?12:15)
  const simple=wide&&metres>(v.drawn?18:21)&&p!==owner
  const effort=Math.min(1,Math.hypot(p.vx||0,p.vz||0)/8)
  body.receiveShadow=!wide
  v.motion.set((p.phase||0)*2,simple?-1:effort,Math.sin((p.phase||0)*2)*effort,Math.sin(clock*(3.2+effort*2.6)+k))
  const build=.96+(width-1)*.8
  if(v.key!==identity||v.wide!==wide){
   v.wide=wide
   if(v.head)bones[4].remove(v.head)
   v.head=tale?taleHead(tale,wide):newHead(look,wide);bones[4].add(v.head)
   v.head.position.set(0,.086,.005)
   v.head.scale.set(.99/build,.993,.99)
   v.head.traverse(o=>{if(o.isMesh&&o.name!=='hair')o.receiveShadow=!wide})
  }
  if(v.key!==identity){
   v.key=identity
   const throat=neckline(k,tale)
   v.size=[build,ht,.986+.61*(width-1)]
   body.scale.set(...v.size)
   const own=!side&&!vest,trim=side?0xfff3d6:own&&!p.slot?lime:0xf2f4f8
   v.kit.y=side?RIVAL:vest?PLAIN:p.slot?HOME:KEEPER
   v.paint([0xffffff,skin,vest?0xe8ebef:shirt,p.slot&&side?colours.shorts:shirt,p.slot&&side?colours.socks:shirt,
    trim,boots[k%6],0x171b25,0xdebd75,p.slot?skin:trim,k%6===1?0x263545:trim],throat.shade,own?p.slot?homeSocks:keeperTrim:null)
   v.neck(throat.girth);v.fine(look.fine)
   if(vest)printVest(v.map.image.getContext('2d'))
   else printKit(v.map.image.getContext('2d'),shirt,!tale&&roster[k],no,crest,colours,tale)
   v.map.needsUpdate=true
  }
  const face=v.head.userData.expression
  if(face&&!wide){
   const joy=age>=0||!!track||!!scored&&scored.side===side
   expression(face,clock,dt,player,ball,p===owner?player:owner,Math.max(age,afterGoal),joy,p.expression)
  }
  const m=pose(player,v,dt,clock,ball,p===owner,p)
  let planned=0
  const calling=!!(p.call&&owner&&p.side===owner.side&&p!==owner&&!afterGoal)
  v.signal=(v.signal||0)+(+calling-(v.signal||0))*(1-Math.exp(-dt*13))
  m.signal=afterGoal||p===owner?0:v.signal
  m.wave=clock*11+p.slot
  if(p.preview&&!m.gait)m.headTilt=k===13 ? -.155 : -.092
  if(p.preview&&age<0)delete player.act
  if(age>=0){
   celebrate(m,style,age)
   planned=1
   if(style===KNEE_SLIDE){planned=0;if(age>=kneesAt&&age<kneesAt+2.2)player.act={k:KNEES,t:age-kneesAt,s:1,h:0};else if(player.act?.k===KNEES)delete player.act}
   if(track&&style===0){
    // Arms out like wings, on the legs of a real run.
    planned=0
    player.vx=track.airSpeed*Math.sin(ang);player.vz=track.airSpeed*Math.cos(ang);player.phase=track.airPhase
   }
  }
  const joy=track?.party||(age>=0&&rejoices(style)?{style,t:age}:null)
  if(joy)planned=0
  const wings=age>=0&&!planned&&style===0&&m.arm
  if(track){embrace(m,track,afterGoal);planned=Math.max(planned,track.join||0)}
  if(p.preview&&!m.gait&&!player.act&&!joy)planned=1
  const thrown=player.throwPhase
  // Celebrations and hugs are drawn by motion.js. All the rest
  // comes from acting.js, and the two are blended where they meet.
  if(planned){animate(bones,m);readBones(bones,posed,m.hip,m.shift||0)}
  const s=perform(player,v,dt,clock,ball,p===owner,v.size,{signal:m.signal,wave:m.wave,arms:wings,joy,ready:track||afterGoal?null:v.ready,other:posed,otherWeight:planned,calm:player.act?.k===ARMS||player.act?.k===CUP,
   coming:!p.slot&&!owner&&!p.off&&drift?arrival(p,ball,drift):null,still:!!track,thrown,strike:track||afterGoal&&scored?null:boot.swing(p),touching,meets:p===meeting?1-meetIn/.34:0,rub:afterGoal?0:p===owner?duel:p===rubbing?duelBack:0})
  writeBones(bones,s)
  v.cocked=p.windup>.05&&!p.act?v.acting.leg:0
  if(v.fist!==s.fist||simple!==v.drawn){v.fist=s.fist;v.drawn=simple;v.detail(simple,v.fist)}
  const c=Math.cos(ang),n=Math.sin(ang),rx=s.root[0]*v.size[0],rz=s.root[2]*v.size[2]
  const px=x+rx*c+rz*n,pz=z-rx*n+rz*c
  // On the podium the grass is a little higher.
  const floor=p.raised||0
  body.position.set(px,floor+s.root[1]*ht+(p.act?0:p.lift||0)+(m.jump||0),pz)
  body.rotation.set(0,ang,0)
  if(p.grip&&p===owner||boot.carried(p)){
   // The ball a goalkeeper holds is drawn in the hands.
   const [w,h,d]=v.size;palms(s,hands)
   held={x:x+hands.x*w*c+hands.z*d*n,y:hands.y*h,z:z-hands.x*w*n+hands.z*d*c}
   // The last stretch into the gloves is flown, not skipped.
   if(p.grip){
    if(catching?.p!==p){
     const gap=last?Math.hypot(last.x-held.x,last.y-held.y,last.z-held.z):9
     catching={p,from:last,t:0,time:gap<2.4?Math.max(.03,Math.min(.14,gap/Math.max(9,pace))):0}
    }else catching.t+=dt
    const k=catching.time?Math.min(1,(catching.t+dt)/catching.time):1
    if(k<1)for(const a of ['x','y','z'])held[a]=catching.from[a]+(held[a]-catching.from[a])*k
   }
  }
  if(joy?.style===BOWLING&&!joy.role&&track){
   // The ball: in the right hand, then on its way to the pins.
   const z1=rolling(joy.t)
   if(z1===null){const [w,h,d]=v.size,q=palms(s,hands,[7]);held={x:x+q.x*w*c+q.z*d*n,y:q.y*h,z:z-q.x*w*n+q.z*d*c}}
   else held={x,y:.143,z:z+z1,roll:true}
  }
  if(holds){
   cloth??=jersey(scene,tex)
   const who=flag.style===FRIEND?friend??=absent(p):null
   cloth.print(roster[who?.id??k],who?.no??no,crest)
   const [w,h,d]=v.size,world=(q,out)=>out.set(x+q.x*w*c+q.z*d*n,q.y*h,z-q.x*w*n+q.z*d*c)
   world(palms(s,hands,[7]),right);world(palms(s,hands,[13]),left)
   cloth.hold(right,left,ang,holding(flag.t),clock)
  }
  const phone=joy?.style===SELFIE&&!joy.role&&joy.t>-.4
  if(phone&&!v.phone){v.phone=new T.Mesh(new T.BoxGeometry(.076,.15,.01),new T.MeshStandardMaterial({color:0x11151d,roughness:.35}));bones[7].add(v.phone);v.phone.position.set(.02,-.12,.03)}
  if(v.phone)v.phone.visible=!!phone
  v.shadow.position.set(px,.012+floor,pz)
  if(metres<48){
   contactShadows.plant(bones[10],floor)
   contactShadows.plant(bones[16],floor)
  }
  if(p.medal&&!v.medal){v.medal=medal(tex);bones[2].add(v.medal)}
  if(v.medal)v.medal.visible=!!p.medal
  if(player.act?.k===CUP&&(player.act.h===LIFT||player.act.h===PRIZE)){
   const [w,h,d]=v.size,world=(q,out)=>out.set(x+q.x*w*c+q.z*d*n,floor+q.y*h,z-q.x*w*n+q.z*d*c)
   world(palms(s,hands,[7]),right);world(palms(s,hands,[13]),left)
   squad.grasp={right,left,ang,up:player.act.h===LIFT?Math.min(1,Math.max(0,(player.act.at+.08)/.42)):0}
  }
 }
 const squad=(team,shootout,dt,ball,owner,hero,elapsed,styles=choices,afterGoal=0,group=null,camera=null,rival=rivals.rouges,scored=null,dead=null,style=null)=>{
  colours=rival;held=null;squad.grasp=null
  if(cloth)cloth.group.visible=false
  if(!group)friend=null
  clock+=Math.min(dt,.1)
  const shift=boot.update(team,vs,ball,dt,owner)
  contact(team,owner)
  follow(ball,dt)
  expect(team,ball,shootout?ball:owner,dt)
  if(scored&&!group)scored={...scored,spots:around(team,scored)}
  if(shift)ball={...ball,x:ball.x+shift.x,y:ball.y+shift.y,z:ball.z+shift.z}
  contactShadows.begin()
  team.forEach((p,i)=>{
   const track=group?.get(p),center=group?.get(hero)
   const visible=center?track||Math.hypot(p.x-(center.view||center).x,p.z-(center.view||center).z)>(center.view?8:3.8):!shootout||p===shootout.kicker||p===shootout.keeper
   // Nobody walks between the camera and the scorer who runs free.
   const c=scored?.chase,blocks=c&&p!==c.p&&p.z>c.z+1.3&&Math.abs(p.x-c.x)<4.6
   draw(p,i,!!visible&&!blocks,dt,ball,owner,p===hero?elapsed:-1,p===hero?style??styles[p.id]:1,afterGoal,track,camera,scored,dead)
  })
  contactShadows.end()
  if(!owner?.grip)catching=null
  if(drift&&!owner)pace=Math.hypot(drift.x,drift.y,drift.z)
  before={x:ball.x,y:ball.y,z:ball.z};last=held||before
  return held||(shift?{shift}:null)
 }
 return squad
}
