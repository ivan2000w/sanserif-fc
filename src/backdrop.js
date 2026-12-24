import * as T from 'three'
import {rivals} from './cup.js'
// The wall and floor behind the presented line-up, in the colours of the team.
// It shares the lights of the stadium, because another number of lights would
// make the browser prepare every material again.
const W=1536,H=864
const css=(c,k,a=1)=>'rgba('+[16,8,0].map(s=>{const v=c>>s&255;return Math.round(k<1?v*k:v+(255-v)*(k-1))}).join()+','+a+')'
function paint(c,colour,accent,crest,word){
 const g=c.createRadialGradient(W/2,H*.46,40,W/2,H*.46,W*.62)
 g.addColorStop(0,css(colour,1.16));g.addColorStop(.45,css(colour,.78));g.addColorStop(1,css(colour,.26))
 c.fillStyle=g;c.fillRect(0,0,W,H)
 // Broad ribbons that cross behind the players.
 const band=(x,w,fill)=>{c.fillStyle=fill;c.beginPath();c.moveTo(x,H);c.lineTo(x+w,H);c.lineTo(x+w+H*.55,0);c.lineTo(x+H*.55,0);c.fill()}
 for(const flip of [0,1]){
  c.save();if(flip){c.translate(W,0);c.scale(-1,1)}
  band(-40,130,css(accent,1,.9));band(110,26,css(accent,1.5,.75));band(160,190,css(colour,1.3,.34));band(-330,240,css(colour,.55,.8))
  c.restore()
 }
 c.save();c.globalAlpha=.2
 if(crest?.naturalWidth){c.beginPath();c.arc(W/2,H*.55,226,0,7);c.clip();c.drawImage(crest,W/2-230,H*.55-230,460,460)}
 else{c.fillStyle='#fff';c.textAlign='center';c.textBaseline='middle';c.font='900 360px Arial';c.fillText(word,W/2,H*.4)}
 c.restore()
 // The foot of the wall takes the colour of the floor.
 const f=c.createLinearGradient(0,H*.62,0,H);f.addColorStop(0,css(colour,.3,0));f.addColorStop(1,css(colour,.3))
 c.fillStyle=f;c.fillRect(0,H*.6,W,H*.4)
}
export function backdrop({scene,tex,hemi,sun}){
 const group=new T.Group(),walls=new Map();group.visible=false;scene.add(group)
 const wall=new T.Mesh(new T.PlaneGeometry(10.7,6),new T.MeshBasicMaterial({fog:false}))
 wall.position.set(0,2.6,-3.4)
 const floor=new T.Mesh(new T.PlaneGeometry(40,50),new T.MeshLambertMaterial({fog:false}))
 floor.rotation.x=-Math.PI/2;floor.position.z=21.6;floor.receiveShadow=true
 const beam=tex(256,64,c=>{const g=c.createLinearGradient(0,0,256,0);g.addColorStop(0,'#fff0');g.addColorStop(.5,'#ffffff');g.addColorStop(1,'#fff0');c.fillStyle=g;c.fillRect(0,0,256,64)})
 const light=new T.MeshBasicMaterial({map:beam,transparent:true,opacity:.13,blending:T.AdditiveBlending,depthWrite:false,fog:false})
 const beams=[-1,1].map(k=>{const b=new T.Mesh(new T.PlaneGeometry(1.5,11),light);b.position.set(0,2.4,-3.3);b.rotation.z=-k*.5;return b})
 group.add(wall,floor,...beams)
 let clock=0
 // Draws one picture with only the players in front of the wall.
 return (ren,cam,side,rival,players,dt)=>{
  const key=side?rival.name:'home'
  if(!walls.has(key)){
   const crest=side?null:document.querySelector('img.crest'),colour=!side?0x1d4a94:rival.shirt===rivals.blancs.shirt?0x5c6f94:rival.shirt
   walls.set(key,{map:tex(W,H,c=>paint(c,colour,side?0xf5ead2:0xe2b85f,crest,rival.short)),floor:new T.Color(colour).multiplyScalar(.16)})
  }
  const look=walls.get(key);if(!wall.material.map!==!look.map)wall.material.needsUpdate=true
  wall.material.map=look.map;floor.material.color.copy(look.floor)
  // An upright picture shows more height than the wall has.
  const tall=cam.aspect<1?1.75:1;wall.scale.set(tall,tall,1);wall.position.y=2.6*tall-.4*(tall-1)
  clock+=Math.min(dt,.1);beams.forEach((b,i)=>b.position.x=(i?-1:1)*(((clock*.75+i*3.1)%9)-4.5))
  const hidden=scene.children.filter(o=>o.visible&&o!==group&&!o.isLight&&!players.has(o))
  const s=sun.shadow.camera,was=[hemi.intensity,sun.intensity,sun.position.clone(),sun.target.position.clone(),s.left,hemi.color.clone(),sun.color.clone(),scene.background]
  const reach=k=>{s.left=s.bottom=-k;s.right=s.top=k;s.updateProjectionMatrix()}
  for(const o of hidden)o.visible=false
  group.visible=true;scene.background=look.floor
  hemi.intensity=1.25;sun.intensity=2.9;hemi.color.set(0xeef3ff);sun.color.set(0xfff1dc)
  sun.target.position.set(0,1,0);sun.position.set(-19,25,34);reach(4.5)
  try{ren.render(scene,cam)}finally{
   for(const o of hidden)o.visible=true
   group.visible=false
   hemi.intensity=was[0];sun.intensity=was[1];sun.position.copy(was[2]);sun.target.position.copy(was[3]);reach(-was[4]);hemi.color.copy(was[5]);sun.color.copy(was[6]);scene.background=was[7]
  }
 }
}
