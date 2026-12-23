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
import {pose,animate} from './motion.js'
import {printKit,homeShirt} from './kit.js'
import {rivals} from './cup.js'
import {taleHead} from './taleHeads.js'
import * as T from 'three'

export const rig=readRig(bodyData),farRig=readRig(farBody)
const details=readDetails(outfield,weiss),distant=readDetails(distance)
// Players rebuilt from their portrait. Others keep the painted sculpts.
const likenesses={13:{skin:weissSkin,relief:weissRelief,hair:weissHair,eye,neck:1.14}}
export const newHead=heads(meshes,details,distant,likenesses)
// Shading under the jaw and neck width that suit a player's head.
export const neckline=(id,tale)=>likenesses[id]&&!tale?{shade:.1,girth:likenesses[id].neck}:{shade:tale||details.has(id)?.56:0,girth:1}
export const boots=[0xff8629,0xfaf2db,0x151824,0x49c5af,0xff4753,0xe0fa62]
export function buildTeam({scene,tex,flat,dark,people,roster}){
 const crest=document.querySelector('img.crest')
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
   const throat=neckline(k,tale)
   body.scale.set(build,ht,.986+.61*(width-1))
   const trim=side?0xfff3d6:0xf2f4f8
   v.paint([0xffffff,skin,shirt,p.slot&&side?colours.shorts:shirt,p.slot&&side?colours.socks:shirt,
    trim,boots[k%6],0x171b25,0xdebd75,p.slot?skin:trim,k%6===1?0x263545:trim],throat.shade)
   v.neck(throat.girth)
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
