import {matchBall} from './matchBall.js'
import {cinema} from './cinema.js'
import {parvis} from './parvis.js'
import {turning} from './turning.js'
import {pacer,report} from './pace.js'
import {follower} from './follow.js'
import {goalGroup,smooth} from './group.js'
import {BENCH,LENS} from './parties.js'
import {goalDelay,soloLead,styleFor} from './celebrations.js'
import {stadium} from './arena.js'
import {buildTeam,rig,farRig,newHead,neckline,boots} from './eleven.js'
import {deadBall} from './deadball.js'
import {touchline} from './bench.js'
import {officials} from './officials.js'
import {perform,writeBones} from './acting.js'
import {reflections} from './reflections.js'
import {backdrop} from './backdrop.js'
import {podium} from './podium.js'
import * as T from 'three'
const PI=Math.PI,clamp=(v,a,b)=>Math.min(b,Math.max(a,v))
export function view(root,people,roster){
 // Phones get smaller ground and shadow textures: less memory, same picture
 // at their size.
 const small=matchMedia('(pointer:coarse)').matches&&Math.min(screen.width,screen.height)<600
 const ren=new T.WebGLRenderer({antialias:true,alpha:false,powerPreference:'high-performance'})
 const scene=new T.Scene(), cam=new T.PerspectiveCamera(39,1,.15,180)
 root.replaceChildren(ren.domElement);scene.background=new T.Color(0x304961)
 // Reduce only the 3D drawing buffer when pictures come late, see pace.js.
 // HUD and control hit areas always stay at native CSS resolution.
 const pace=pacer(),lens=follower()
 // A video asks for a picture of its own size, then gives the screen back.
 let fixed=null
 function resize(){if(fixed)return;ren.setPixelRatio(pace.scale*Math.min(1.55,devicePixelRatio,1800/innerWidth));ren.setSize(innerWidth,innerHeight);cam.aspect=innerWidth/innerHeight;cam.fov=cam.aspect<1?52:31;cam.updateProjectionMatrix()}
 resize();window.addEventListener('resize',resize)
 let seed=8;function rand(){seed=seed*16807%2147483647;return seed/2147483647}
 const hemi=new T.HemisphereLight(0xfffaff,0xb8baac,2.0),sun=new T.DirectionalLight(0xfff3d6,2.15)
 scene.add(hemi,sun,sun.target)
 ren.shadowMap.enabled=true;ren.shadowMap.type=T.PCFShadowMap;sun.castShadow=true
 sun.shadow.mapSize.set(small?1024:2048,small?1024:2048);Object.assign(sun.shadow.camera,{left:-40,right:40,bottom:-40,top:40,near:1,far:175});sun.shadow.bias=-.00024;sun.shadow.normalBias=.025
 const basic=(c,m=null)=>new T.MeshBasicMaterial({color:c,map:m,side:T.DoubleSide,forceSinglePass:true})
 const lit=c=>new T.MeshLambertMaterial({color:c})
 function make(geo,mat,x,y,z,group=scene){let m=new T.Mesh(geo,mat);group.add(m);m.position.set(x,y,z);return m}
 function box(x,y,z,w,h,d,mat,g){return make(new T.BoxGeometry(w,h,d),mat,x,y,z,g)}
 function tex(w,h,f){let a=document.createElement("canvas");a.width=w;a.height=h;let c=a.getContext('2d');f(c,w,h);let m=new T.CanvasTexture(a);m.colorSpace=T.SRGBColorSpace;m.anisotropy=4;return m}
 function flat(w,d,y,mat,x=0,z=0){let n=make(new T.PlaneGeometry(w,d),mat,x,y,z);n.rotation.x=-PI/2;return n}
 const grass=tex(small?1792:3584,small?1184:2368,(c,w,h)=>{
 const unit=w/112
 c.fillStyle='#407942';c.fillRect(0,0,w,h)
 for(let j=-2;j<19;j++){c.fillStyle=j%2?'#387237':'#4c843c';c.fillRect((3.5+j*6.5625)*unit,0,6.6*unit,h)}
 for(let i=0;i<4;i++){
 let k=2**(i+3),q=document.createElement('canvas');q.width=k*2;q.height=k;let t=q.getContext('2d')
 for(let x=0;x<k*2;x++)for(let y=0;y<k;y++){t.fillStyle=rand()<.53?'#1c4624':'#bce397';t.fillRect(x,y,1,1)}
 c.globalAlpha=.045;c.drawImage(q,0,0,w,h);c.globalAlpha=1}
 for(let n=0;n<(small?5000:20000);n++){let x=rand()*w,y=rand()*h;c.fillStyle=rand()<.5?'#274f2024':'#e4e99e19';c.fillRect(x,y,rand()*2,rand()*7)}
 // The mower doubles back, leaving a narrow overlap between passes.
 for(let i=0;i<=16;i++){
  const x=(3.5+i*6.5625)*unit
  c.fillStyle='#122b231c';c.fillRect(x-.12*unit,0,.115*unit,h)
  c.fillStyle='#d3dc9e14';c.fillRect(x,0,.12*unit,h)
 }
 // Build up wear where players pivot most, especially between the posts.
 // A local seed keeps the environment independent of the player animations.
 let state=209
 const rnd=()=>((state=state*16807%2147483647)/2147483647)
 c.save();c.translate(w/2,h/2);c.scale(unit,unit)
 for(const end of [-1,1]){
  for(const [x,rx,rz,density] of [[51.3,1.9,4.2,2400],[41.5,1.8,2.2,460],[0,7,7,620],[35,11,17,1030]]){
   for(let i=0;i<density;i++){
    const X=end*(x+rx*(rnd()-rnd())),Z=rz*(rnd()-rnd())
    c.fillStyle=rnd()<.43?'#9a753f50':'#85944748'
    c.fillRect(X,Z,.05+rnd()*.19,.033+rnd()*.06)
   }
  }
 }
 for(let i=0;i<5200;i++){
  c.fillStyle=i%2?'#0a301d44':'#a6b55a40'
  c.fillRect(rnd()*107-53.5,rnd()*69-34.5,.035+rnd()*.158,.025+rnd()*.05)
 }
 c.restore()
 let a=c.getImageData(0,0,w,h)
 for(let i=0;i<a.data.length;i+=4){let k=(rand()-.5)*16;for(let q=0;q<3;q++)a.data[i+q]+=k}
 c.putImageData(a,0,0);c.translate(w/2,h/2);c.scale(unit,unit);c.strokeStyle='#efffe5';c.fillStyle='#f4ffe9';c.lineWidth=.125
 function line(x,z,X,Z){c.beginPath();c.moveTo(x,z);c.lineTo(X,Z);c.stroke()}
 function arc(x,z,r,start=0,end=PI*2,fill=false){c.beginPath();c.arc(x,z,r,start,end);fill?c.fill():c.stroke()}
 c.strokeRect(-52.5,-34,105,68);line(0,-34,0,34);arc(0,0,9.15);arc(0,0,.21,0,PI*2,true)
 for(let i=0;i<2;i++){c.rotate(PI);c.strokeRect(-52.5,-20.16,16.5,40.32);c.strokeRect(-52.5,-9.16,5.5,18.32);arc(-41.5,0,.19,0,PI*2,true);arc(-41.5,0,9.15,-.926,.926);arc(-52.5,34,1,-PI/2,0);arc(-52.5,-34,1,0,PI/2)}
 })
 const lighting=stadium({scene,make,box,tex,basic,lit,rand,flat,grass,hemi,sun,small,reflect:small?null:reflections(ren,scene)})
 const white=lit(0xf9ffff),nets=[]
 const nettex=tex(128,128,(c,w,h)=>{c.strokeStyle='#ffffffd4';c.lineWidth=7;c.strokeRect(0,0,w,h)})
 nettex.wrapS=nettex.wrapT=T.RepeatWrapping;nettex.repeat.set(52,17)
 const net=basic(0xffffff,nettex);net.transparent=true;net.depthWrite=false
 for(let side of [-1,1]){let x=side*52.5
 for(let z of [-3.66,3.66]){box(x,1.22,z,.14,2.44,.14,white);box(x+side,2.44,z,2,.065,.065,white);box(x+side*2,1.22,z,.06,2.44,.06,white);let e=net.clone();e.map=nettex.clone();e.map.repeat.set(10,12);make(new T.PlaneGeometry(2,2.44),e,x+side,1.22,z)}
 box(x,2.44,0,.14,.14,7.44,white);let mesh=make(new T.PlaneGeometry(7.32,2.44,44,16),net,x+side*2,1.22,0);mesh.rotation.y=PI/2;nets.push([side,mesh.geometry.attributes.position])
 flat(2,7.32,2.44,net,x+side)
 for(let k of [-34,34]){box(x,.7,k,.055,1.4,.055,white);box(x+side*.22,1.28,k,.44,.29,.045,basic(0xffdf52))}}
 const circle=tex(64,64,(c,w,h)=>{let a=c.createRadialGradient(32,32,5,32,32,32);a.addColorStop(0,'#01182aaf');a.addColorStop(1,'#05112500');c.fillStyle=a;c.fillRect(0,0,w,h)})
 const dark=basic(0x061120,circle);dark.transparent=true;dark.depthWrite=false
 const orb=matchBall(),turn=turning(orb),shadow=flat(.74,.54,.019,dark)
 scene.add(orb)
 const before=new Set(scene.children)
 const squad=buildTeam({make,scene,tex,flat,dark,people,roster})
 const players=new Set(scene.children.filter(o=>!before.has(o))),present=backdrop({scene,tex,hemi,sun})
 // Fetch the detailed heads of the starting eleven before the first close-up.
 if(!small)setTimeout(()=>newHead.prepare(people.filter(p=>!p.side&&!p.tale).map(p=>p.id)),2500)
 const referees=officials({scene,tex,flat,dark,rig,farRig,perform,writeBones,small})
 const bench=touchline({scene,tex,flat,dark,roster,rig,farRig,newHead,neckline,boots,small,perform,writeBones})
 const gala=podium({scene,tex,small})
 const target=make(new T.RingGeometry(.76,.84,48),basic(0xffee94),0,.026,0);target.rotation.x=-PI/2
 let pull=0,chase=null,netActive=false,near=0,setPiece=0,skipped=0
 let cache=null,cacheW=0,cacheH=0;let cx=0,cz=0,project=new T.Vector3(),oldDuel=null
 const finish=cinema(ren,small)
 let approach
 function render(b,active,dt,zoom,labels,m){
 if(m.film?.street!==undefined){
  approach??=parvis(ren,small)
  approach.draw(m.film,cam.aspect,finish)
  return [0,0]
 }
 if(approach){approach.dispose();approach=null}
 const pk=m.pk,weather=m.opts.weather||0,goal=m.restart?.type==='goal'
 let still=!m.throwIn&&weather!==2&&(m.wait||pk?.stage==='aim')
 if(!still&&!document.hidden&&dt>0&&dt<.1){
  if(pace.frame(dt))resize()
 }
 // While the game waits for a restart, thirty pictures a second are enough.
 // The time of the skipped ones counts, or everyone would move in slow motion.
 if(dt<1)dt=Math.min(dt+skipped,.1)
 let key=still?[Math.floor(performance.now()/33),active.id,m.half,m.elapsed,active.windup>0,pk?.turn,weather,zoom].join(','):null
 if(dt<1&&key&&cache===key&&cacheW===innerWidth&&cacheH===innerHeight){skipped=dt;return [(1+project.x)*innerWidth/2,(1-project.y)*innerHeight/2]}
 skipped=0;cache=key;cacheW=innerWidth;cacheH=innerHeight
 const scorer=goal&&(!m.last.side||m.last.cheers)&&m.attackingSide(b.x)===m.last.side?m.last:null
 const free=goal&&m.cheer?.on,time=goal?(scorer?goalDelay:3.25)-m.delay:0,elapsed=time-soloLead,since=time+(goal&&m.cheer?.ran||0)
 const hero=elapsed>=0?scorer:null
 const style=scorer?styleFor(m,scorer):null,group=scorer&&!free?goalGroup(people,scorer,time,style):null
 let pulse=pk?pk.net||0:m.closing?0:since
 let contact=Math.min(1,pulse*9),wobble=pulse?Math.sin((pulse-.06)*14)*Math.exp(-pulse*3.2):0
 if(pulse||netActive)for(let [side,v] of nets){
 for(let i=0;i<v.count;i++){
 let u=v.getX(i),y=v.getY(i)
 v.setZ(i,side===Math.sign(b.x)&&pulse?side*wobble*Math.cos(Math.PI*u/7.32)*Math.cos(Math.PI*y/2.44)*1.25*Math.exp(-((u+b.z)**2)*.4):0)
 }v.needsUpdate=true}
 netActive=!!pulse
 const radius=(zoom===2||zoom===.55||pk) ? .115 : .139
 orb.scale.setScalar(radius/.15)
 orb.position.set(b.x+(goal&&!m.closing?Math.sign(b.x)*1.73*contact:0),Math.max(radius,b.y-(m.throwIn?0:.205-radius)-(goal?pulse*pulse*4:0)),b.z)
 shadow.position.set(orb.position.x,.019,b.z);shadow.scale.setScalar(.71+Math.min(1,b.y)*.16)
 let land=m.travel?.land;target.visible=!!land&&!m.owner&&!m.delay&&b.vy> -11
 if(land){target.position.set(land.x,.025,land.z);target.scale.setScalar(1+b.y*.28)}
 if(m.throwAim){target.visible=true;target.position.set(m.throwAim.x,.025,m.throwAim.z);target.scale.setScalar(1)}
 if(!goal||m.shot)chase=null
 let mix=dt>1||still||render.celebration||render.chase||render.replayed||render.free!==!!m.free||m.corner&&!render.corner||render.half!==m.half||m.elapsed<.03?1:1-Math.exp(-5.8*dt)
 let q=zoom*clamp(1.67/cam.aspect,1,1.55),narrow=cam.aspect<1
 const view=hero&&group.get(hero).view
 if(view){
  // The bigger celebrations bring their own view of the whole scene.
  const r=view.r*Math.max(1,1.35/cam.aspect)
  cx=view.x;cz=view.z;cam.fov=narrow?40:34
  cam.position.set(cx+r*Math.sin(view.ang),view.y,cz+r*Math.cos(view.ang));cam.lookAt(cx,view.look,cz)
 }else if(hero){
  const lead=group.get(hero)
  const wide=smooth((elapsed-.92)/1.42),finish=smooth((elapsed-3.16)/2.38)
  const theta=hero.ang-.55+.91*smooth(elapsed/3.6)-.51*finish
  const r=(3.03+4.44*wide-3.32*finish)*Math.max(1,1.26/cam.aspect)
  cx=lead.x;cz=lead.z
  cam.fov=narrow?38:34
  cam.position.set(cx+r*Math.sin(theta),1.21+1.43*wide-1.27*finish,cz+r*Math.cos(theta))
  cam.lookAt(cx,1.44-.49*wide+.37*finish,cz)
 }else if(goal&&m.cheer&&since>.4&&!m.shot){
  // Beside the scorer, always from the same side, so the stick keeps its
  // directions. The run goes on for a moment after the choice.
  const {p}=m.cheer,on=group?.get(p)||p,u=1-Math.exp(-9*dt)
  chase=chase?.p===p&&dt<1?{p,x:chase.x+(on.x-chase.x)*u,z:chase.z+(on.z-chase.z)*u}:{p,x:on.x,z:on.z}
  cx=chase.x;cz=chase.z;cam.fov=narrow?46:36
  cam.position.set(cx-Math.sign(b.x)*1.6,1.95,cz+(narrow?9.5:7.4));cam.lookAt(cx,1.12,cz)
 }else if(m.film){
  const {at,to,fov}=m.film
  cx=to[0];cz=to[2];cam.fov=fov;cam.position.set(...at);cam.lookAt(...to)
 }else if(m.free?.direct&&!m.owner?.kick&&m.free.p===m.owner){
  // From behind the kicker, over the wall and towards the goal.
  const f=m.free,l=Math.hypot(f.end*52.5-b.x,b.z)||1,ux=(f.end*52.5-b.x)/l,uz=-b.z/l,back=narrow?9.6:8
  cx=b.x+ux*8;cz=b.z+uz*8
  cam.fov=narrow?54:36
  cam.position.set(b.x-ux*back-uz*1.7,3,b.z-uz*back+ux*1.7)
  cam.lookAt(b.x+ux*11,.75,b.z+uz*11)
 }else if(m.shot){
  replayCamera(m.shot,b,narrow)
 }else if(pk){
 cam.fov=narrow?49:24;cam.position.set(narrow?25:30.9,2.14,-.42)
 cam.lookAt(52.5,-.26,0);cx=46;cz=0
 }else{
 // A corner shows the kicker and the whole penalty area until the ball drops.
 const corner=m.corner&&zoom!==2&&(!m.corner.taken||m.travel?.age<1.1&&!m.owner)?Math.sign(m.corner.p.x):0
 const open=lens.open(b,m.owner,active,dt,mix===1)
 ;[cx,cz]=lens.move(corner?[corner*(narrow?43:44),Math.sign(m.corner.p.z)*(m.corner.p.z>0?narrow?15:19:8)]:open,dt,mix===1)
 setPiece+=((corner?1:0)-setPiece)*mix
 if(zoom===.55){
  // Touchline tracking shot. Lead the carrier slightly, but widen on aerial
  // balls, fast passes and dead balls to keep the receiver in the frame.
  const fast=Math.hypot(b.vx||0,b.vz||0)
  const room=corner||m.throwIn?1:clamp(Math.max((fast-9)/13,(b.y-.7)*.44),0,1)
  pull+=(room-pull)*(mix===1?1:1-Math.exp(-dt*(room>pull?8:2.6)))
  const back=(narrow?11:6.4)+pull*6.1
  const x=clamp(cx,b.x-1.72,b.x+1.72),z=clamp(cz,b.z-1.15,b.z+1.15)
  cam.fov=narrow?52:37+pull*4
  cam.position.set(x-clamp(x*.078,-3.2,3.2),2.05+pull*3.6+(narrow?1.7:0),z+back)
  cam.lookAt(x,.87+clamp((b.y-.4)*.53,0,4.4),z-.25)
 }else if(zoom===2){
 cam.fov=narrow?64:48
 let dir=m.dir(active.side);cam.position.set(cx-dir*(narrow?10.5:6.6),cx*dir< -37?5:2.75,cz-dir*1.53)
 cam.lookAt(cx+dir*5,.94,cz+dir*.53)
 }else{
 cam.fov=narrow?50:26.4
 // Close enough to know the players. Move in further as play nears a goal.
 near+=(smooth((Math.abs(b.x)-26)/17)-near)*(mix===1?1:1-Math.exp(-1.6*dt))
 const k=q*((small?.7:.77)*(1-.14*near)+setPiece*(narrow?.2:.3))
 // Upright screens look down more, so the pitch fills them and not the stands.
 if(narrow){cam.position.set(cx*.8,28*k,cz*.9+34*k);cam.lookAt(cx,.8,cz+3.4)}
 else{cam.position.set(cx*.69+cx*.06*near,17.6*k,cz*.88+45.4*k);cam.lookAt(cx,.82,cz-.4)}}
 }
 const held=squad(people,pk,dt,b,m.owner,hero,elapsed,m.celebrations,time,group,cam.position,m.rival,goal?{side:m.attackingSide(b.x),scorer:scorer||m.last,ran:m.cheer?.ran,chase:!hero&&chase}:null,goal||m.shot?null:deadBall(m),style)
 // A blocked shot has already left the boot. Never drag the rebound
 // back along the pre-contact flight to finish the striking animation.
 if(held?.shift&&!m.travel?.part&&!m.travel?.frame){const {x,y,z}=held.shift;orb.position.x+=x;orb.position.y=Math.max(radius,orb.position.y+y);orb.position.z+=z;shadow.position.x+=x;shadow.position.z+=z}
 else if(held&&!held.shift){orb.position.set(held.x,held.y,held.z);shadow.position.set(held.x,.019,held.z)}
 turn(b,radius,dt)
 gala(m.gala,squad.grasp,dt,cam)
 // An upright video stays closer to the scorer.
 lines(m.shot)
 cam.zoom=fixed&&hero&&!view?1.35:1
 cam.updateProjectionMatrix();cam.updateMatrixWorld()
 // Phones fetch a detailed head only when it is needed, here before the run to the camera.
 if(small&&group&&style===LENS)newHead.prepare([...group.keys()].filter(p=>!p.tale).map(p=>p.id))
 const come=group&&style===BENCH&&elapsed>0?group.get(hero||scorer):null
 bench(people,m,b,dt,goal?since:-1,cam,come&&{x:come.x,z:come.z,t:come.party.t,caught:come.party.caught})
 referees(people,m,b,dt,goal?since:-1,cam)
 // Use the same shadow texels on a smaller patch when the boots fill the shot.
 const span=cam.position.y<4.8?16:40
 if(sun.shadow.camera.right!==span){
  Object.assign(sun.shadow.camera,{left:-span,right:span,top:span,bottom:-span})
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.normalBias=span===16?.009:.022
 }
 sun.target.position.set(cx,0,cz);sun.position.set(cx+39,weather?47:57,cz+23)
 lighting(cam,weather,dt,zoom===2&&!pk,m.dir(active.side)<0,!!hero||!!m.shot||!!m.film,m,goal&&!m.closing,b,goal,pace.level<2)
 if(m.film?.set>=0)present(ren,cam,m.film.set,m.rival,players,dt)
 else finish(scene,cam,weather,fixed?0:pace.level,undefined,cam.position.y<5)
 render.half=m.half;render.celebration=!!hero;render.chase=!!chase;render.replayed=!!m.shot||!!m.film;render.free=!!m.free;render.corner=!!m.corner
 project.set(active.x,2.13,active.z).project(cam);if(project.z>1)project.y=5
 return [(1+project.x)*innerWidth/2,(1-project.y)*innerHeight/2]
 }
 // Replays keep the striker, the ball and the goal in one picture: first from
 // behind the strike, then from behind the net.
 // Offside: seen along the line itself, so that nothing hides who is ahead.
 const stripes=[0x36a3ff,0xff3b30].map(c=>{
  const mat=new T.MeshBasicMaterial({color:c,transparent:true,depthWrite:false}),g=new T.Group()
  const ground=new T.Mesh(new T.PlaneGeometry(.13,68),mat);ground.rotation.x=-PI/2;ground.position.y=.03
  const wall=new T.Mesh(new T.PlaneGeometry(68,2.1),new T.MeshBasicMaterial({color:c,transparent:true,depthWrite:false,side:T.DoubleSide}));wall.rotation.y=PI/2;wall.position.y=1.05
  g.add(ground,wall);g.visible=false;scene.add(g);return g
 })
 function lines(shot){
  const on=shot?.view==='line'
  stripes.forEach((g,i)=>{
   const k=on?i?shot.compare:shot.show:0
   g.visible=k>0
   if(!k)return
   g.position.x=i?shot.to:shot.x
   // Drawn from the far side towards the camera.
   g.scale.z=k;g.position.z=-34*(1-k)
   g.children[0].material.opacity=.95;g.children[1].material.opacity=.16
  })
 }
 function replayCamera(shot,b,narrow){
  const {view,from,end}=shot
  if(view==='line'){
   cam.fov=narrow?46:30
   cx=(shot.x+shot.to)/2;cz=shot.z
   
   const near=1-smooth(shot.show*.4+shot.compare*.6)*.45
   cam.position.set(cx,1+10.5*near,cz+23*near);cam.lookAt(cx,.9,cz)
   return
  }
  const mouth=end*52.5,bx=b.x*end>53.6?end*53.6:b.x
  if(view==='net'){
   cam.fov=narrow?58:38
   cam.position.set(end*56.9,2.75,from.z>0?-3.1:3.1)
   cx=bx+(from.x-bx)*.35;cz=b.z+(from.z-b.z)*.35
   cam.lookAt(cx,1.1+Math.min(b.y,4)*.3,cz)
   return
  }
  const dx=from.x-mouth,dz=from.z,d=Math.hypot(dx,dz)||1,nx=dx/d,nz=dz/d
  // Stay behind a long run-up as well.
  const back=Math.max(9,(b.x-from.x)*nx+(b.z-from.z)*nz+8)
  const limit=(v,k)=>clamp(v,-k,k)
  const x=limit(from.x+nx*back-nz*1.8,56),z=limit(from.z+nz*back+nx*1.8,36)
  cam.fov=narrow?56:36
  cam.position.set(x,2.9,z)
  cx=bx+(mouth-bx)*.3;cz=b.z*.7
  cam.lookAt(cx,1+Math.min(b.y,5)*.35,cz)
 }
 const marker=new T.Vector3()
 render.project=p=>{
 if(render.celebration||render.chase||render.replayed)return
 marker.set(p.x,2.06,p.z).project(cam)
 if(Math.abs(marker.x)>.98||Math.abs(marker.y)>.95||marker.z>1)return
 return [(marker.x+1)*innerWidth/2,(1-marker.y)*innerHeight/2]
 }
 render.players=ps=>people=ps
 render.canvas=ren.domElement
 // For the pause menu: how evenly it ran, how many pixels, on which chip.
 render.pace=()=>{
  const gl=ren.getContext(),info=gl.getExtension('WEBGL_debug_renderer_info'),chip=info?String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)):''
  const said=report(pace.seen)
  return said&&said+' · '+gl.drawingBufferWidth+' × '+gl.drawingBufferHeight+(chip?' · '+(chip.match(/Apple M\d+[^,)]*|Intel[^,)]*|AMD[^,)]*|Radeon[^,)]*|SwiftShader/)?.[0]||chip.slice(0,40)):'')
 }
 render.frame=(w,h)=>{
  fixed=w?[w,h]:null;cache=null
  if(!w)return resize()
  ren.setPixelRatio(1);ren.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix()
 }
 return render
}
