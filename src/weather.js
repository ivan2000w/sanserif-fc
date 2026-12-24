// Sky, wet grass and raindrops hitting the pitch.
import {decor} from './decor.js'
import * as T from 'three'

// A dome painted once per kind of weather, and only when it is first needed.
export function skies({scene,tex,rand}){
 const paint=[
  c=>{
   tint(c,['#3f82c4','#5f9dd3','#94c0e2','#cfe0ea'])
   for(let i=0;i<26;i++)cloud(c,rand()*2048,120+rand()*250,70+rand()*150,'#ffffff',.05+rand()*.05)
  },
  c=>{
   // Late dusk behind the roof, stars above it.
   tint(c,['#050d1f','#0a1833','#1b2c50','#4a4560'])
   for(let i=0;i<420;i++){c.globalAlpha=.15+rand()*.6;c.fillStyle='#e8f0ff';const r=.5+rand()*.9;c.fillRect(rand()*2048,rand()*300,r,r)}
   c.globalAlpha=1
  },
  c=>{
   tint(c,['#0b131f','#121d2c','#1d2a3a','#2c3a49'])
   for(let i=0;i<60;i++)cloud(c,rand()*2048,30+rand()*420,130+rand()*220,rand()<.5?'#2f3e50':'#0a111b',.06+rand()*.07)
  }
 ]
 function tint(c,colours){
  const g=c.createLinearGradient(0,0,0,512)
  colours.forEach((v,i)=>g.addColorStop([0,.4,.72,1][i],v));c.fillStyle=g;c.fillRect(0,0,2048,512)
 }
 function cloud(c,x,y,size,colour,alpha){
  c.globalAlpha=alpha
  for(let i=0;i<9;i++){
   const r=size*(.25+rand()*.4),u=x+(rand()-.5)*size*2.3,v=y+(rand()-.5)*size*.35
   // Drawn on both sides of the seam at the back of the dome.
   for(const k of [-2048,0,2048]){
    const g=c.createRadialGradient(u+k,v,0,u+k,v,r);g.addColorStop(0,colour);g.addColorStop(1,colour+'00')
    c.fillStyle=g;c.save();c.translate(0,v*.55);c.scale(1,.45);c.fillRect(u+k-r,v-r,2*r,2*r);c.restore()
   }
  }
  c.globalAlpha=1
 }
 const maps=[],mat=new T.MeshBasicMaterial({side:T.BackSide,fog:false,depthWrite:false})
 const dome=new T.Mesh(new T.SphereGeometry(170,32,12,0,Math.PI*2,0,Math.PI*.53),mat)
 dome.renderOrder=-10;dome.frustumCulled=false;scene.add(dome)
 let shown
 return {
  show(k){
   shown=k
   if(!maps[k]){
    maps[k]=tex(2048,512,paint[k])
    // A real sky takes over as soon as it has arrived.
    decor('ciel-'+k,t=>{
     t.colorSpace=T.SRGBColorSpace;t.wrapS=T.RepeatWrapping;maps[k].dispose();maps[k]=t
     if(shown===k){mat.map=t;mat.needsUpdate=true}
    })
   }
   mat.map=maps[k];mat.needsUpdate=true
  },
  follow(cam){dome.position.set(cam.position.x,0,cam.position.z)}
 }
}

// Wet grass mirrors the floodlights most where one looks along it, with
// darker and brighter patches where the water stands.
export const wetTurf=source=>'uniform float wet;\n'+source.replace('#include <opaque_fragment>',`
 if(wet>0.){
  vec2 q=vMapUv*vec2(112.,74.);
  float pool=.5+.5*sin(q.x*.31+2.1*sin(q.y*.17))*sin(q.y*.43+1.7*sin(q.x*.13));
  float graze=pow(1.-clamp(dot(normalize(vViewPosition),normal),0.,1.),2.6);
  float grain=.55+.9*texture2D(blades,vMapUv*vec2(50.9,33.6)).g;
  outgoingLight=outgoingLight*(1.-.13*pool)+vec3(.46,.54,.58)*graze*grain*(.03+.13*pool);
 }
#include <opaque_fragment>`)

// Little crowns of water, each at a new spot every few pictures. A camera down
// at pitch level gets its own shower, or the drops would be too far apart to see.
export function splashes({scene,tex,rand}){
 const ahead=new T.Vector3();let low=false
 const count=700,at=new Float32Array(count*3),drop=()=>low?[ahead.x+(rand()-.5)*17,.035,ahead.z+(rand()-.5)*17]:[rand()*108-54,.035,rand()*72-36]
 for(let i=0;i<count;i++)at.set(drop(),i*3)
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.BufferAttribute(at,3))
 const map=tex(32,32,c=>{
  c.strokeStyle='#ffffff';c.lineWidth=2.5;c.beginPath();c.ellipse(16,21,11,4.5,0,0,Math.PI*2);c.stroke()
  c.lineWidth=2;for(const [x,y] of [[-6,-9],[0,-13],[6,-9]]){c.beginPath();c.moveTo(16+x*.6,19);c.lineTo(16+x,19+y);c.stroke()}
 })
 const points=new T.Points(geo,new T.PointsMaterial({map,size:.24,color:0xd8eaf5,transparent:true,opacity:.5,depthWrite:false}))
 points.frustumCulled=false;points.visible=false;scene.add(points)
 const W=22,H=11,near=new Float32Array(900*6)
 for(let i=0;i<near.length;i+=6){const x=(rand()-.5)*W,y=rand()*H,z=(rand()-.5)*W;near.set([x,y,z,x-.03,y+.34,z],i)}
 const shower=new T.LineSegments(new T.BufferGeometry(),new T.LineBasicMaterial({color:0xdceaf4,transparent:true,opacity:.3,depthWrite:false}))
 shower.geometry.setAttribute('position',new T.BufferAttribute(near,3))
 shower.frustumCulled=false;shower.visible=false;scene.add(shower)
 let next=0,due=0
 return {
  show(on){points.visible=on;shower.visible=false},
  tick(dt,cam){
   low=shower.visible=cam.position.y<7
   if(low){
    cam.getWorldDirection(ahead).setY(0).normalize().multiplyScalar(9).add(cam.position)
    shower.position.set(ahead.x,0,ahead.z)
    for(let j=1;j<near.length;j+=6){near[j]-=13*Math.min(.1,dt);if(near[j]<0)near[j]+=H;near[j+3]=near[j]+.34}
    shower.geometry.attributes.position.needsUpdate=true
   }
   due+=Math.min(.1,dt)*count/.11
   for(;due>=1;due--){at.set(drop(),next*3);next=(next+1)%count}
   geo.attributes.position.needsUpdate=true
  }
 }
}
