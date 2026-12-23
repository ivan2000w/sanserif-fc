import {throwArms} from './throwPose.js'
import outfield from './outfield.sfc'
import distance from './distance.sfc'
import weiss from './weiss.sfc'
import weissHair from './weiss-hair.sfc'
import weissSkin from './weiss-skin.webp'
import eye from './eye.webp'
import weissRelief from './weiss-relief.webp'
import meshes from './heads.sfc'
import bodyData from './body.sfc'
import farBody from './body-far.sfc'
import {readRig,createBody} from './rig.js'
import {celebrate,choices} from './celebrations.js'
import {looks} from './looks.js'
import {heads,readDetails} from './head.js'
import {coast,embrace} from './group.js'
import {pose,stride} from './motion.js'
import {printKit,homeShirt} from './kit.js'
import {rivals} from './cup.js'
import {taleHead} from './taleHeads.js'
import * as T from 'three'

const rig=readRig(bodyData),farRig=readRig(farBody),details=readDetails(outfield,weiss),distant=readDetails(distance)
// Players rebuilt from their portrait. Others keep the painted sculpts.
const likenesses={13:{skin:weissSkin,relief:weissRelief,hair:weissHair,eye,neck:1.14}}
const boots=[0xff8629,0xfaf2db,0x151824,0x49c5af,0xff4753,0xe0fa62]
function animate(b,m){
 const {a,gait,lean,twist,bank,run,slide,dive,impact,ready,gaze}=m
 const cycle=Math.sin(a+.21)*gait
 const pelvis=cycle*(.034+.032*run),tilt=.031*Math.cos(a)*gait
 const breath=m.breath*.007
 // Pelvis counter-rotates under the ribcage. Share flexion over the spine
 // instead of tilting the torso as one rigid shell around the belt.
 b[0].rotation.set(0,pelvis,tilt,'ZXY')
 b[1].rotation.set(lean*.61,(twist-pelvis)*.47,bank*.58-tilt*.7,'ZXY')
 b[2].rotation.set(lean*.53+breath,(twist-pelvis)*.53,bank*.54-tilt*.3,'ZXY')
 b[3].rotation.set(-lean*.4+.03,gaze*.43-twist*.31,-bank*.27,'YXZ')
 b[4].rotation.set(-lean*.48+.015+(m.headTilt||0),gaze*.57-twist*.34,-bank*.32,'YXZ')
 for(const side of [-1,1]){
  const j=side<0?5:11
  const {upper,lower,boot,wave}=stride(m,side)
  const plant=(.038+.092*ready)*(1-gait)+.012*gait
  const cross=side*(plant+.14*slide-.064*gait*(1-slide))-tilt
  b[j+3].rotation.set(upper,-pelvis*.74+side*(.07+.1*ready),cross,'YZX')
  b[j+4].rotation.set(lower-upper,0,-cross*.24)
  b[j+5].rotation.set(boot-lower,side*.036,-cross*.76,'XZY')
  // Relax wrists and tuck the elbows when sprinting. The kicking arm
  // moves back while the opposite arm opens to balance the strike.
  let swing=.14+wave*(.31+.42*run)-.024*m.sprint+side*impact*.46-.47*ready
  let spread=side*(.179+.085*run+impact*.67+m.windup*.49+Math.abs(dive)*1.94+ready*.41+slide*.84)-bank*.68
  let bend=-.22-run*1.13-.35*ready+.085*wave
  let inward=-side*(.075+run*.19)
  if(m.signal&&side===1){
   spread+=(1.35+.10*Math.sin(m.wave)-spread)*m.signal
   swing+=(-.45-swing)*m.signal
   bend+=(-1.44+.15*Math.sin(m.wave)-bend)*m.signal
   inward+=(-.12-inward)*m.signal
  }
  if(m.arm)[spread,swing,bend,inward]=m.arm(side)
  if(m.hug)[spread,swing,bend,inward]=m.hug(side,[spread,swing,bend,inward])
  b[j].rotation.set(swing,-side*(.04+.13*run),spread,'ZXY')
  b[j+1].rotation.set(bend,0,inward,'XYZ')
  b[j+2].rotation.set(-.025+wave*.039,side*(-.18-.24*run),side*.04,'YXZ')
 }
}

export function buildTeam({scene,tex,flat,dark,people,roster}){
 const crest=document.querySelector('img.crest'),newHead=heads(meshes,details,distant,likenesses)
 const vs=people.map(()=>{
  const map=tex(1024,512,()=>{})
  const model=createBody(rig,map,farRig)
  scene.add(model.body)
  return {...model,map,shadow:flat(.85,.59,.012,dark)}
 })
 let clock=0,colours=rivals.rouges
 function draw(p,i,show,dt,ball,owner,age,style,afterGoal,track,camera){
  const v=vs[i],{body,bones}=v
  body.visible=v.shadow.visible=show
  if(!show)return
  const player=track||(afterGoal&&p.slot?coast(p,afterGoal):p)
  const {ang,x,z,side,id:k,no,tale}=player
  const look=tale||looks[k],{skin,height:ht,width}=look
  const shirt=!p.slot?(side?colours.keeper:0x037e76):side?colours.shirt:homeShirt
  const identity=[k,tale?.key,no,shirt,!!crest?.naturalWidth].join('-')
  // Use the same full sculpt in close-ups, with hysteresis near the switch.
  const wide=!!camera&&Math.hypot(camera.x-x,camera.y-1.6,camera.z-z)>(v.wide?12:15)
  const build=.96+(width-1)*.8
  if(v.key!==identity||v.wide!==wide){
   v.wide=wide;v.detail(wide)
   if(v.head)bones[4].remove(v.head)
   v.head=tale?taleHead(tale,wide):newHead(look,wide);bones[4].add(v.head)
   v.head.position.set(0,.086,.005)
   v.head.scale.set(.99/build,.993,.99)
  }
  if(v.key!==identity){
   v.key=identity
   const likeness=!tale&&likenesses[k]
   body.scale.set(build,ht,.986+.61*(width-1))
   const trim=side?0xfff3d6:0xf2f4f8
   v.paint([0xffffff,skin,shirt,p.slot&&side?colours.shorts:shirt,p.slot&&side?colours.socks:shirt,
    trim,boots[k%6],0x171b25,0xdebd75,p.slot?skin:trim,k%6===1?0x263545:trim],likeness?.1:tale||details.has(k)?.56:0)
   v.neck(likeness?.neck)
   printKit(v.map.image.getContext('2d'),shirt,!tale&&roster[k],no,crest,colours,tale)
   v.map.needsUpdate=true
  }
  const m=pose(player,v,dt,clock,ball,p===owner,p)
  const calling=!!(p.call&&owner&&p.side===owner.side&&p!==owner&&!afterGoal)
  v.signal=(v.signal||0)+(+calling-(v.signal||0))*(1-Math.exp(-dt*13))
  m.signal=afterGoal||p===owner?0:v.signal
  m.wave=clock*11+p.slot
  if(p.preview&&!m.gait)m.headTilt=k===13 ? -.155 : -.092
  if(age>=0){
   celebrate(m,style,age)
   if(track&&style===0){
    m.speed=track.airSpeed;m.gait=Math.min(1,m.speed/1.2)
    m.run=m.speed/6.6;m.a=track.airPhase;m.hip=.9-.027*m.gait*Math.cos(m.a*2)
   }
  }
  if(track)embrace(m,track,afterGoal)
  const throwing=player.throwPhase
  if(throwing!==undefined&&throwing<=1){
   Object.assign(m,{hip:.911,windup:0,kick:0,impact:0,shift:0,breath:0,lean:0,twist:0,bank:0,gaze:0,headTilt:-.06})
  }
  const lateral=m.shift||0
  const px=x+lateral*Math.cos(ang),pz=z-lateral*Math.sin(ang)
  body.position.set(px,m.hip*ht+(p.lift||0)+(m.jump||0),pz)
  body.rotation.set(0,ang,m.dive*1.39,'YXZ')
  animate(bones,m)
  if(throwing!==undefined)throwArms(bones,throwing)
  v.shadow.position.set(px,.012,pz)
 }
 return (team,duel,dt,ball,owner,hero,elapsed,styles=choices,afterGoal=0,group=null,camera=null,rival=rivals.rouges)=>{
  colours=rival
  clock+=Math.min(dt,.1)
  team.forEach((p,i)=>{
   const track=group?.get(p),center=group?.get(hero)
   const visible=center?track||Math.hypot(p.x-center.x,p.z-center.z)>3.8:!duel||p===duel.kicker||p===duel.keeper
   draw(p,i,!!visible,dt,ball,owner,p===hero?elapsed:-1,styles[p.id],afterGoal,track,camera)
  })
 }
}
