import * as T from 'three'
import {STAGE} from './ceremony.js'
// The podium, the cup, medals, confetti and sparks of the ceremony. Nothing is
// built before a cup is won, and no light is added, because another number of
// lights would make the browser prepare every material again.
const {sin,cos,PI,random,min,max,hypot,exp}=Math
const NAVY=0x10264f,GOLD=0xe2b85f

// Polished gold under any sky: the shine is painted, as on a ball.
let shine=null
function gold(tex){
 return shine??=new T.MeshMatcapMaterial({matcap:tex(256,256,(c,w)=>{
  const g=c.createLinearGradient(0,0,0,w)
  for(const [at,col] of [[0,'#fff8d8'],[.2,'#ffe08a'],[.42,'#e9ac34'],[.5,'#6d4210'],[.56,'#a86c1c'],[.74,'#f3c050'],[.9,'#b87a22'],[1,'#5a350c']])g.addColorStop(at,col)
  c.fillStyle=g;c.fillRect(0,0,w,w)
  c.filter='blur(7px)';c.fillStyle='#fffdf0';c.beginPath();c.ellipse(88,62,36,19,-.6,0,7);c.fill()
  c.fillStyle='#fff3c4cc';c.beginPath();c.ellipse(203,150,9,44,.25,0,7);c.fill()
  c.fillStyle='#2b437a88';c.beginPath();c.ellipse(46,150,10,40,-.2,0,7);c.fill()
 })})
}
// Where the hands take it: this far out and above its foot.
export const GRIP={x:.2,y:.3,low:.13}
export function trophy(tex){
 const g=new T.Group(),metal=gold(tex),seg=48
 const add=(geo,mat,x=0,y=0,z=0)=>{const m=new T.Mesh(geo,mat);m.position.set(x,y,z);m.castShadow=true;g.add(m);return m}
 const turned=points=>new T.LatheGeometry(new T.SplineCurve(points.map(p=>new T.Vector2(...p))).getPoints(70),seg)
 add(new T.CylinderGeometry(.092,.1,.07,seg),new T.MeshStandardMaterial({color:0x14213f,roughness:.28,metalness:.2}),0,.035)
 add(new T.CylinderGeometry(.094,.094,.012,seg),metal,0,.073)
 // Foot, stem and knot, then the bowl with its lip.
 add(turned([[.084,.078],[.074,.09],[.036,.112],[.024,.15],[.034,.172],[.024,.192],[.03,.21]]),metal)
 const bowl=add(turned([[.028,.208],[.075,.23],[.115,.28],[.132,.35],[.128,.43],[.121,.49],[.13,.545],[.146,.562]]),metal)
 bowl.material.side=T.DoubleSide
 add(new T.TorusGeometry(.145,.0065,10,seg),metal,0,.562).rotation.x=PI/2
 add(new T.TorusGeometry(.133,.0045,8,seg),metal,0,.345).rotation.x=PI/2
 for(const s of [-1,1]){
  const curve=new T.CatmullRomCurve3([[.1,.26],[.165,.255],[.212,.32],[.226,.42],[.205,.515],[.165,.54],[.126,.505]].map(([x,y])=>new T.Vector3(s*x,y,0)))
  add(new T.TubeGeometry(curve,40,.0105,10),metal)
 }
 // The crest on the front, and ribbons in the colours of the club.
 const crest=document.querySelector('img.crest')
 const badge=new T.MeshLambertMaterial({map:tex(256,256,c=>{
  c.fillStyle='#0f2450';c.beginPath();c.arc(128,128,126,0,7);c.fill()
  if(crest?.naturalWidth){c.save();c.beginPath();c.arc(128,128,112,0,7);c.clip();c.drawImage(crest,14,14,228,228);c.restore()}
  else{c.fillStyle='#fff';c.font='900 96px Arial';c.textAlign='center';c.fillText('SFC',128,162)}
  c.strokeStyle='#f0c868';c.lineWidth=12;c.beginPath();c.arc(128,128,120,0,7);c.stroke()
 })})
 add(new T.CircleGeometry(.056,40),badge,0,.425,.1305).rotation.x=.04
 const silk=[0x1d4a94,0xf4f4f4].map(color=>new T.MeshLambertMaterial({color,side:T.DoubleSide}))
 g.ribbons=[-1,1].flatMap(s=>silk.map((mat,i)=>{
  const geo=new T.PlaneGeometry(.026,.27,1,10);geo.translate(0,-.135,0)
  const m=add(geo,mat,s*(.217+.012*i),.4,.012-.022*i);m.rotation.y=.35*s*(i?1:-1);m.rest=geo.attributes.position.array.slice();m.phase=s+i*1.6
  return m
 }))
 g.wave=clock=>{for(const {geometry:{attributes:{position:p}},rest,phase} of g.ribbons){
  for(let i=0;i<p.count;i++){const y=rest[i*3+1];p.array[i*3]=rest[i*3]+y*.14*sin(clock*3+y*13+phase);p.array[i*3+2]=y*.2*sin(clock*2.3+y*17+phase*2)}
  p.needsUpdate=true}}
 return g
}
// A medal for bone 2, the chest.
let discs=null
export function medal(tex){
 discs??={metal:gold(tex),band:new T.MeshLambertMaterial({color:0x1d4a94,side:T.DoubleSide}),plate:new T.CylinderGeometry(.03,.03,.007,28).rotateX(PI/2),
  strip:[-1,1].map(s=>{
   // From beside the neck down over the chest.
   const path=new T.CatmullRomCurve3([[.068,.17,.02],[.074,.15,.075],[.058,.08,.128],[.03,0,.146],[.004,-.07,.147]].map(([x,y,z])=>new T.Vector3(s*x,y,z))),pts=path.getPoints(18),v=[],ix=[]
   pts.forEach((p,i)=>{v.push(p.x-.0085,p.y,p.z,p.x+.0085,p.y+.002*s,p.z);if(i)ix.push(i*2-2,i*2-1,i*2,i*2-1,i*2+1,i*2)})
   const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(v,3));geo.setIndex(ix);geo.computeVertexNormals();return geo
  })}
 const g=new T.Group();for(const s of discs.strip)g.add(new T.Mesh(s,discs.band))
 const plate=new T.Mesh(discs.plate,discs.metal);plate.position.set(0,-.1,.15);g.add(plate)
 return g
}

export function podium({scene,tex,small}){
 let set=null
 function build(){
  const group=new T.Group();group.position.set(STAGE.x,0,STAGE.z);scene.add(group)
  const lit=(color,extra)=>new T.MeshLambertMaterial({color,...extra}),metal=gold(tex)
  const box=(w,h,d,mat,x,y,z)=>{const m=new T.Mesh(new T.BoxGeometry(w,h,d),mat);m.position.set(x,y,z);m.castShadow=m.receiveShadow=true;group.add(m);return m}
  const words=(w,h,text,size,back='#10264f')=>tex(w,h,(c)=>{
   const g=c.createLinearGradient(0,0,0,h);g.addColorStop(0,'#1c4188');g.addColorStop(1,back);c.fillStyle=g;c.fillRect(0,0,w,h)
   c.fillStyle='#e2b85f';c.fillRect(0,0,w,h*.05);c.fillRect(0,h*.95,w,h*.05)
   c.textAlign='center';c.textBaseline='middle';c.fillStyle='#fff6da';c.font='900 '+size+'px Arial';c.fillText(text,w/2,h*(h<200?.42:.53),w*.94)
  })
  const {floor}=STAGE,carpet=lit(0x1b3d7e),side=lit(NAVY)
  box(7.4,floor,2.7,[side,side,carpet,side,lit(0xffffff,{map:words(2048,122,'★  CHAMPIONS  ★  SANSERIF FC  ★  CHAMPIONS  ★',70)}),side],0,floor/2,0)
  box(7.44,.03,.05,metal,0,floor-.012,1.35)
  box(7.9,.1,.42,side,0,.05,1.55);box(7.94,.02,.44,metal,0,.1,1.55)
  // The arch behind, slim enough to leave the view of the stand.
  for(const s of [-1,1]){box(.34,3.7,.34,side,s*3.5,1.85,-1.45);for(const y of [.03,3.66])box(.42,.06,.42,metal,s*3.5,y,-1.45)}
  box(7.34,.86,.36,[side,side,side,side,lit(0xffffff,{map:words(2048,250,'VAINQUEUR DE LA COUPE',150)}),side],0,4.05,-1.45)
  // The stand for the cup.
  const stand=new T.Group();group.add(stand)
  const post=new T.Mesh(new T.CylinderGeometry(.17,.21,STAGE.stand-.03,40),side),top=new T.Mesh(new T.CylinderGeometry(.2,.2,.03,40),metal)
  post.position.set(0,floor+STAGE.stand/2-.015,1.06);top.position.set(0,floor+STAGE.stand-.015,1.06);post.castShadow=top.castShadow=true;stand.add(post,top)
  const cup=trophy(tex);scene.add(cup)
  // Confetti: thrown up by two cannons, then fluttering down.
  const n=small?420:1300,paper=new T.InstancedMesh(new T.PlaneGeometry(.055,.034),new T.MeshBasicMaterial({side:T.DoubleSide}),n)
  paper.frustumCulled=false;scene.add(paper)
  const colours=[0x2f6fd6,0xffffff,0xf2c14e,0x97d7ff,0xffe08a].map(c=>new T.Color(c)),bits=[]
  for(let i=0;i<n;i++){bits.push({p:new T.Vector3(),v:new T.Vector3(),axis:new T.Vector3(random()-.5,random()-.5,random()-.5).normalize(),spin:4+random()*9,a:random()*7,wait:0});paper.setColorAt(i,colours[i%5])}
  // Sparks from the corners of the podium and rockets over the roof.
  const m=small?420:1100,sparks=new T.BufferGeometry(),at=new Float32Array(m*3),tint=new Float32Array(m*3)
  sparks.setAttribute('position',new T.BufferAttribute(at,3));sparks.setAttribute('color',new T.BufferAttribute(tint,3))
  const dot=tex(32,32,c=>{const g=c.createRadialGradient(16,16,0,16,16,16);g.addColorStop(0,'#fff');g.addColorStop(.3,'#fffc');g.addColorStop(1,'#fff0');c.fillStyle=g;c.fillRect(0,0,32,32)})
  const glow=size=>new T.PointsMaterial({map:dot,size,vertexColors:true,blending:T.AdditiveBlending,transparent:true,depthWrite:false,fog:false})
  const fire=new T.Points(sparks,glow(.17));fire.frustumCulled=false;scene.add(fire)
  const seeds=Array.from({length:m},(_,i)=>({x:[-3.5,3.5,-2.9,2.9][i%4],z:[-1.1,-1.1,1.62,1.62][i%4],p:random(),life:.55+random()*.45,vx:(random()-.5)*1.1,vz:(random()-.5)*1.1,vy:5.4+random()*3.8}))
  const r=small?420:1200,rocket=new T.BufferGeometry(),high=new Float32Array(r*3),hue=new Float32Array(r*3)
  rocket.setAttribute('position',new T.BufferAttribute(high,3));rocket.setAttribute('color',new T.BufferAttribute(hue,3))
  const sky=new T.Points(rocket,glow(1.05));sky.frustumCulled=false;scene.add(sky)
  const stars=Array.from({length:r},(_,i)=>{const u=random()*2-1,f=random()*2*PI,w=Math.sqrt(1-u*u),v=8+random()*3;return {shell:i%6,x:w*cos(f)*v,y:u*v,z:w*sin(f)*v}})
  const shells=[[-13,17,-33,.3],[12,20,-36,.8],[-2,24,-38,1.5],[19,17,-31,2.2],[-19,21,-34,2.9],[5,19,-36,3.6]]
  set={group,stand,cup,paper,bits,fire,seeds,sky,stars,shells}
 }
 const parts=()=>[set.group,set.cup,set.paper,set.fire,set.sky]
 let was=null,clock=0,fired=false
 const mat=new T.Matrix4(),turn=new T.Quaternion(),one=new T.Vector3(1,1,1),x=new T.Vector3(),y=new T.Vector3(),z=new T.Vector3(),up=new T.Vector3(0,1,0)
 function throwUp(b,i,again){
  const s=i%2?1:-1
  if(again){b.p.set(STAGE.x+(random()-.5)*13,7+random()*3,STAGE.z+(random()-.5)*9+1);b.v.set(0,-1,0);b.wait=0}
  else{b.p.set(STAGE.x+s*4.4,.5,STAGE.z+1.2);const f=6+random()*9;b.v.set(-s*f*(.2+random()*.45),f*(.8+random()*.45),(random()-.35)*5);b.wait=random()*.35}
 }
 // Everything already in the air, for scenes that begin in the middle of it.
 const scatter=()=>set.bits.forEach((b,i)=>{throwUp(b,i,true);b.p.y=random()*9})
 function flutter(dt,eye){
  const {bits,paper}=set
  bits.forEach((b,i)=>{
   if(b.wait>0){b.wait-=dt;paper.setMatrixAt(i,mat.makeScale(0,0,0));return}
   const drag=exp(-2.1*dt)
   b.v.x=b.v.x*drag+sin(clock*1.7+i)*.9*dt;b.v.z=b.v.z*drag+cos(clock*1.3+i*2)*.9*dt;b.v.y=(b.v.y+2.9)*drag-2.9
   if(b.p.y>.03){b.p.addScaledVector(b.v,dt);b.a+=b.spin*dt}else{b.p.y=.025;if(random()<dt*.22)throwUp(b,i,true)}
   // On the podium, not through it.
   const on=Math.abs(b.p.x-STAGE.x)<3.7&&Math.abs(b.p.z-STAGE.z)<1.35?STAGE.floor+.02:.025
   if(b.p.y<on)b.p.y=on
   turn.setFromAxisAngle(b.axis,b.a);if(b.p.y<=on+.005)turn.setFromAxisAngle(x.set(1,0,0),PI/2)
   // Not a sheet of paper right in front of the lens.
   paper.setMatrixAt(i,b.p.distanceToSquared(eye)<2?mat.makeScale(0,0,0):mat.compose(b.p,turn,one))
  })
  paper.instanceMatrix.needsUpdate=true
 }
 function fountains(k){
  const {fire,seeds}=set,p=fire.geometry.attributes.position,c=fire.geometry.attributes.color
  seeds.forEach((s,i)=>{
   const t=((clock/s.life+s.p)%1)*s.life,f=(1-t/s.life)*k
   p.setXYZ(i,STAGE.x+s.x+s.vx*t,.3+s.vy*t-4.9*t*t,STAGE.z+s.z+s.vz*t);c.setXYZ(i,f,f*(.42+.32*f),f*f*.35)
  })
  p.needsUpdate=c.needsUpdate=true
 }
 const shellHues=[[1,.8,.35],[.4,.65,1],[1,1,1],[.45,.75,1],[1,.7,.25],[1,.95,.75]]
 function rockets(t){
  const {sky,stars,shells}=set,p=sky.geometry.attributes.position,c=sky.geometry.attributes.color
  stars.forEach((s,i)=>{
   const [X,Y,Z,from]=shells[s.shell],u=(t-from)%4.2,d=(1-exp(-1.9*max(0,u)))/1.9,f=t<from?0:max(0,1-u/2.1)**1.4*(u>1?.6+.4*sin(i*7+u*40):1),h=shellHues[s.shell]
   p.setXYZ(i,X+s.x*d,Y+s.y*d-1.1*max(0,u)**2,Z+s.z*d);c.setXYZ(i,h[0]*f,h[1]*f,h[2]*f)
  })
  p.needsUpdate=c.needsUpdate=true
 }
 // `gala` comes from ceremony.js, `grasp` says where the palms of whoever
 // holds the cup are and which way the player looks.
 return (gala,grasp,dt,cam)=>{
  if(!gala){if(set&&was!==null){parts().forEach(o=>o.visible=false);was=null}return}
  if(!set)build()
  // Built during the last picture of the match, shown with the first scene.
  if(!gala.name){parts().forEach(o=>o.visible=false);was='';return}
  dt=min(dt,.1);clock+=dt
  const {name,t,burst,cup:at,fire}=gala,{group,stand,cup,paper,fire:jets,sky}=set
  if(was!==name){
   was=name;fired=false
   if(name==='share'||name==='photo'){scatter();fired=true}
  }
  group.visible=name!=='honours';stand.visible=name==='cup'
  cup.visible=!!(at||grasp)
  if(at){cup.position.set(at.x,at.y,at.z);cup.rotation.set(0,0,0)}
  else if(grasp){
   const {right,left,ang,up:k}=grasp
   x.copy(left).sub(right).normalize();z.set(sin(ang),0,cos(ang))
   // Overhead it leans back a little and the hands take it lower down.
   y.crossVectors(z,x).normalize();z.crossVectors(x,y);cup.quaternion.setFromRotationMatrix(mat.makeBasis(x,y,z))
   cup.quaternion.multiply(turn.setFromAxisAngle(one.set(1,0,0),-.12*k));one.set(1,1,1)
   cup.position.copy(left).add(right).multiplyScalar(.5).addScaledVector(y,-(GRIP.y+(GRIP.low-GRIP.y)*k))
  }
  cup.wave(clock)
  if(burst>=0&&!fired){fired=true;set.bits.forEach((b,i)=>throwUp(b,i,false))}
  paper.visible=fired;if(fired)flutter(dt,cam.position)
  jets.visible=sky.visible=fire&&(burst>=0||name==='photo')
  if(jets.visible){fountains(name==='photo'?.75:min(1,burst*4)*(1-.6*min(1,max(0,burst-3.6))));rockets(name==='lift'?burst:t+1.2)}
 }
}
