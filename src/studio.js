import {closeTime,choices,real,SURPRISE} from './celebrations.js'
import {isParty,partyLoop} from './parties.js'
import * as T from 'three'
import {buildTeam,newHead} from './eleven.js'
import {cadence} from './motion.js'
import {looks} from './looks.js'

// Each player opens on the angle of the club portrait.
export const portraitAngles=[-.77,.85,.08,-.41,.43,-.85,-.43,-.78,-.62,-.85,.31,-.23,-.18,.59,.46,-.03,
 -.38,.4,.57,-.85,-.48,.47,-.01,-.81,.24,.08,-.62,.21,.06,.17,.35,.49]
let studio
function makeStudio(roster){
 const ren=new T.WebGLRenderer({antialias:true,alpha:true})
 ren.setClearColor(0,0);ren.setPixelRatio(Math.min(2,devicePixelRatio))
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(29,1,.02,15)
 const light=(x,y,z,color,power)=>{
  const l=new T.DirectionalLight(color,power);l.position.set(x,y,z);scene.add(l)
 }
 scene.add(new T.HemisphereLight(0xfff5ef,0x8c99b2,1.05))
 light(-3,3,4,0xffefd9,2.35);light(3,1,-3,0xc4dcff,1.05);light(-3,2,-4,0xffdfb0,1.4)
 light(2,.7,5,0xe4edff,.63)
 const make=(g,m)=>{let obj=new T.Mesh(g,m);scene.add(obj);return obj}
 const tex=(w,h,fn)=>{
  let cv=document.createElement('canvas');cv.width=w;cv.height=h;fn(cv.getContext('2d'))
  let map=new T.CanvasTexture(cv);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;return map
 }
 const dark=new T.MeshBasicMaterial({visible:false})
 const p={preview:true,side:0,x:0,z:0,kick:0,dive:0,slide:0,ang:0,phase:0,vx:0,vz:0}
 const draw=buildTeam({make,tex,dark,people:[p],scene,flat:()=>new T.Object3D(),roster})
 return {ren,cam,draw,scene,p}
}
export function showPlayer(el,player,roster,control){
 try{studio??=makeStudio(roster)}catch{
  el.textContent='Aperçu 3D indisponible. Active WebGL dans ton navigateur.';return
 }
 const {ren,cam,draw,scene,p}=studio
 const canvas=ren.domElement
 el.append(canvas)
 const ht=looks[player.id].height
 Object.assign(p,{id:player.id,no:player.no,slot:player.role==='GB'?0:1,phase:0})
 const portraitAngle=portraitAngles[player.id]
 let angle=portraitAngle,previous,last=0,action=0,elapsed=0
 function turn(d){angle+=d}
 if(!control){
 el.onpointerdown=e=>{el.setPointerCapture(e.pointerId);previous=e.clientX}
 el.onpointermove=e=>{if(el.hasPointerCapture(e.pointerId)){turn((e.clientX-previous)*.014);previous=e.clientX}}
 el.closest('.studio').querySelectorAll('[data-pose]').forEach(btn=>btn.onclick=()=>{
  action=+btn.dataset.pose;elapsed=0
  el.closest('.studio').querySelectorAll('[data-pose]').forEach(b=>b.setAttribute('aria-pressed',String(b===btn)))
  angle=action===1?Math.PI:action===2?1.02:action===0?portraitAngle:.08
 })
 }
 function frame(t){
  if(!el.isConnected)return
  requestAnimationFrame(frame)
  if(t-last<32)return
  let dt=Math.min(.064,(t-last)/1000);last=t;elapsed+=dt
  const w=el.clientWidth,h=el.clientHeight
  if(!w||!h)return
  if(canvas.style.width!==w+'px'||canvas.style.height!==h+'px'){
   ren.setSize(w,h);cam.aspect=w/h;cam.updateProjectionMatrix()
  }
  if(control){action=control.pose;angle=control.yaw}
  const running=action===2,full=running||action===3||action===4
  p.expression=control?.expression||undefined
  p.ang=angle+(control?0:.068*Math.sin(.92*elapsed))
  const speed=running?7.7:0
  p.vx=speed*Math.sin(p.ang);p.vz=speed*Math.cos(p.ang);p.phase+=dt*cadence(speed)
  cam.position.set(0,(full?1.09:1.64)*ht,(full?Math.max(action===3?5.18:4.02,2.46/cam.aspect):Math.max(.86,.89/cam.aspect))*ht)
  cam.lookAt(0,(full?(action===3?1.13:.93):1.635)*ht,0)
  if(control){
   const look=(full?.94:1.627)*ht,pitch=control.pitch
   const distance=(full?Math.max(4.2,2.5/cam.aspect):Math.max(.90,.66/cam.aspect))*ht/control.zoom
   cam.position.set(0,look+distance*Math.sin(pitch),distance*Math.cos(pitch))
   cam.lookAt(0,look,0)
  }
  // A surprise shows them all, one after the other.
  const chosen=choices[player.id],style=chosen===SURPRISE?real[Math.floor(elapsed/partyLoop)%real.length]:chosen
  draw([p],null,dt,{x:Math.sin(p.ang),z:Math.cos(p.ang)},null,action===3?p:null,elapsed%(isParty(style)||chosen===SURPRISE?partyLoop:closeTime),{[player.id]:style})
  ren.render(scene,cam)
  if(control&&newHead.ready(player.id))control.ready?.(canvas)
 }
 requestAnimationFrame(frame)
}
