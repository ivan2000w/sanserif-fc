import {part} from './parts.js'
import {flags,scoreboards,rigging} from './stands.js'
import {terraces} from './crowd.js'
import * as T from 'three'
export function stadium({scene,make,box,tex,basic,lit,rand,flat,grass,hemi,sun}){
 const pi=Math.PI,night=[],shade=[],stands=[]
 const turf=new T.MeshLambertMaterial({map:grass})
 // A repeating detail layer keeps the turf sharp up close. Mipmaps filter it in TV view.
 const blades=tex(512,512,c=>{
  c.fillStyle='#c5c5c5';c.fillRect(0,0,512,512)
  for(let i=0;i<43000;i++){
   const x=rand()*512,y=rand()*512
   c.strokeStyle=rand()<.5?'#ffffff94':'#24242452'
   c.beginPath();c.moveTo(x,y);c.lineTo(x+rand()*4-2,y-2-rand()*6);c.stroke()
  }
 })
 blades.wrapS=blades.wrapT=T.RepeatWrapping
 turf.onBeforeCompile=shader=>{
  shader.uniforms.blades={value:blades}
  shader.fragmentShader='uniform sampler2D blades;\n'+shader.fragmentShader.replace('#include <map_fragment>',
   '#include <map_fragment>\ndiffuseColor.rgb*=0.75+0.5*texture2D(blades,vMapUv*vec2(33.,22.)).r;')
 }
 const pitch=flat(112,74,0,turf);pitch.receiveShadow=true
 flat(240,200,-.055,lit(0x324344))
 const fieldShade=tex(2048,1360,(c,w,h)=>{
 c.translate(w/2,h/2);c.scale(w/112,h/74)
 c.fillStyle='#152b408e';c.beginPath()
 c.moveTo(-60,18);c.lineTo(-37,31);c.lineTo(42,25);c.lineTo(39,19);c.lineTo(47,18);c.lineTo(42,-36);c.lineTo(60,-40);c.lineTo(60,45);c.lineTo(-60,45);c.fill()
 c.strokeStyle='#0f263790'
 for(let n of [-1,1]){c.save();c.translate(n*18,34);c.transform(1,-.22,.72,1,0,0);c.fillRect(-4,-13,8,3.6);c.fillRect(4.15,-13,1.1,3.6);c.fillRect(-1.5,-9.4,3,.45)
 c.lineWidth=.22;c.strokeRect(-.95,-9,1.9,22);for(let y=-9;y<12;y+=1.5){c.beginPath();c.moveTo(-1,y);c.lineTo(1,y+1.5);c.lineTo(-1,y+1.5);c.stroke()}c.restore()}
 })
 let sh=basic(0xffffff,fieldShade);sh.transparent=true;sh.depthWrite=false
 shade.push(flat(112,74,.007,sh))
 const navy=lit(0x112342),concrete=lit(0x797d82),gold=lit(0xeac272),steel=lit(0x343940),white=lit(0xe2e4de)
 const toptex=tex(4096,128,(c,w,h)=>{
 c.fillStyle='#10223f';c.fillRect(0,0,w,h);c.textAlign='center';c.font='900 68px Arial'
 for(let j=0;j<5;j++){c.fillStyle=j%2?'#edce84':'white';c.fillText(j%2?'✦   2 0 2 2   ✦':'S A N S E R I F   F C',(j+.5)*w/5,88)}
 c.fillStyle='#e6bf70';c.fillRect(0,118,w,7)})
 const ads=tex(4096,96,(c,w,h)=>{
 let names=['SANSERIF FC','★  BRUXELLES','SFC  /  2022','ALLEZ LES BLEUS','SANSERIF FC','◆   GOLDEN SQUAD','SFC   FOOTBALL','BRUXELLES']
 c.font='900 48px Arial';c.textAlign='center'
 names.forEach((s,i)=>{c.fillStyle=['#092046','#e7c475','#087b94','#fcfcfc','#12294d','#502fad','#e6b95e','#144f9d'][i];c.fillRect(i*512,0,512,96);c.fillStyle=[1,3,6].includes(i)?'#17233a':'white';c.fillText(s,i*512+256,66,462)})
 for(let y=0;y<96;y+=4){c.fillStyle='#06132833';c.fillRect(0,y,w,1)}})
 const supporters={value:0},cheer={value:0}
 const stand=terraces(tex,rand,supporters,cheer)
 const updateScreens=scoreboards(scene,tex,basic,make,box),banners=flags(tex)
 const roof=part('roof'),arch=part('arch')
 const roofing=lit(0x202f49);roofing.side=T.DoubleSide
 const steelwork=lit(0x94a2ae);steelwork.side=T.DoubleSide
 const lens=basic(0xfff9de)
 for(let r=0;r<4;r++){
 let g=new T.Group();scene.add(g);g.rotation.y=r*pi/2
 let len=r%2?80:118,dist=r%2?58:39;g.translateZ(-dist);stands.push(g)
 const block=(x,y,z,w,h,d,m)=>box(x,y,z,w,h,d,m,g)
 const banner=(x,y,z,w,h,map)=>make(new T.PlaneGeometry(w,h),basic(0xffffff,map),x,y,z,g)
 block(0,.58,.1,len,1.16,.24,steel);banner(0,.61,.235,len,1.03,ads)
 block(0,1.04,-2,len,2.1,1,navy);block(0,2.1,-1.49,len,.08,.1,gold)
 rigging(g,len,steel)
 make(arch,steelwork,0,0,0,g).scale.x=len/118
 make(roof,roofing,0,0,0,g).scale.x=len/118
 banners.add(g,len,block,steel)
 let people=stand(g,len)
 for(let tier=0;tier<2;tier++){
 let count=tier?12:16,base=tier?12.7:2.15,back=tier?16:2.5
 for(let j=0;j<count;j++){
 let y=base+j*.47,z=-back-j*.76
 block(0,y-.28,z,len,.54,.83,concrete)
 people.row(y,z,j)
 block(0,y-.26,z+.419,len,.428,.015,steel)
 for(let k=0;k<len/.56;k+=26)block(.56*k+.57-len/2,y-.21,z+.44,1.57,.405,.02,concrete)
 }
 for(let k=0;k<len/.56-17;k+=52){
 let x=.56*(k+13.5)-len/2
 block(x,base+6.32,-back-10,3.18,2.95,.37,navy)
 block(x,base+7.72,-back-10,3.4,.17,.42,gold)
 }
  for(let k=0;k<len/.56;k+=26)block(.56*k+.52-len/2,base+count*.235+.37,-back-count*.38,.055,.068,count*.895,gold).rotation.x=.55
 }
 people.finish()
  block(0,11,-14.8,len,2.95,2.4,navy);block(0,10.6,-13.48,len,1,.12,steel)
 for(let x=-len/2;x<=len/2;x+=4){
 block(x,10.57,-13.34,.12,1.26,.18,white)
 if(x%8===0||r%2===0){block(x,15.4,-25,.33,13,.35,steel);block(x,20,-18,.11,.12,17,steel).rotation.x=-.16}
 }
 banner(0,11.93,-13.29,len,1.54,toptex);block(0,21.32,-9,len,.26,.3,gold)
 for(let x=-len/2;x<len/2;x+=3)block(x,21,-9,.96,.17,.33,lens)
 for(let x=-len/2+5;x<len/2;x+=16){block(x,1.8,-1.5,.042,1.5,.042,white);block(x,1.9,-1.4,4,.67,.1,navy)}
 if(!r)for(let k of [-1,1]){
 let x=k*10
 block(x,1,-.96,10,2,.15,steel);block(x,2.2,-.2,10,.16,2,navy)
 for(let i=-4;i<=4;i++)block(x+i,.95,-.42,.74,.97,.6,i%3?navy:gold)
 for(let i of [-5,5])block(x+i,1.1,.53,.075,2.15,.075,white)
 }
 for(let x=-len*.42;x<len*.48;x+=len*.21){
 for(let k of [-1,1])block(x+.23*k,.59,1.04,.05,1.19,.05,steel).rotation.z=k*.36
 block(x,1.29,1.04,.6,.34,.62,navy);block(x,1.31,1.4,.28,.24,.25,steel)
 }
 }

 const halo=tex(128,128,c=>{
 let g=c.createRadialGradient(64,64,0,64,64,64)
 g.addColorStop(0,"#f7fffffa");g.addColorStop(.23,"#cef1ff88");g.addColorStop(.5,"#abdeff28");g.addColorStop(1,"#85baff00")
 c.fillStyle=g;c.fillRect(0,0,128,128)
 })
 const bulbs=tex(512,192,c=>{
 c.fillStyle='#253443';c.fillRect(0,0,512,192)
 for(let k=0;k<8;k++)for(let j=0;j<3;j++){c.fillStyle='#a7b8d3';c.fillRect(k*64+2,j*64+2,60,60);c.fillStyle='#ffffff';c.beginPath();c.arc(k*64+32,j*64+32,27,0,Math.PI*2);c.fill()}
 })
 for(let x of [-64,64])for(let z of [-42,42]){
 let frame=new T.Group();scene.add(frame);frame.position.set(x,0,z);frame.rotation.y=Math.atan2(-x,-z)
 for(let sign of [-1,1])box(sign*.68,12,0,.17,24,.22,steel,frame)
 for(let j=0;j<13;j++)box(0,j*1.85+.9,0,.12,2.36,.11,steel,frame).rotation.z=j%2?.66:-.66
 box(0,24.5,0,8.45,3.4,.41,steel,frame).rotation.x=.42
 make(new T.PlaneGeometry(8,3.05),basic(0xffffff,bulbs),0,24.35,.26,frame).rotation.x=.42
 let glow=new T.Sprite(new T.SpriteMaterial({map:halo,blending:T.AdditiveBlending,transparent:true,depthWrite:false}))
 glow.position.set(0,24.4,1.24);glow.scale.set(24,15,1);frame.add(glow);night.push(glow)
 }
  const fog=new T.FogExp2(0xb4cee0,.0038);scene.fog=fog
 const droplets=new Float32Array(2500*6)
 for(let i=0;i<droplets.length;i+=6){let x=rand()*110-55,y=rand()*35,z=rand()*80-40;droplets.set([x,y,z,x-.04,y+.39,z],i)}
 let lines=new T.BufferGeometry();lines.setAttribute('position',new T.BufferAttribute(droplets,3))
 let rain=new T.LineSegments(lines,new T.LineBasicMaterial({color:0xe0f5ff,transparent:true,depthWrite:false,opacity:.41}));scene.add(rain)
 let current=-1
 return (cam,weather,dt,chase,side,close,m,goal)=>{
 updateScreens(m,goal,cam)
 banners.time.value+=Math.min(dt,.1)*(goal?5.3:3.2)
 supporters.value+=Math.min(dt,.1)
 cheer.value+=((goal?1:0)-cheer.value)*(1-Math.exp(-7*dt))
 // Hide the stand between the television camera and the pitch.
 stands[2].visible=chase;stands[1].visible=chase?!!side:cam.position.x<9;stands[3].visible=chase?!side:cam.position.x> -9
 if(close)stands.forEach(s=>s.visible=true)
 if(current!==weather){
 current=weather;night.forEach(glow=>glow.visible=!!weather);rain.visible=weather===2
 shade.forEach(m=>m.visible=!weather)
 scene.background.set(weather?0x081426:0x9ec3e0);fog.color.copy(scene.background);fog.density=weather?.005:.0038
 hemi.color.set(weather?0xe0eeff:0xfffffc);hemi.intensity=weather?1.54:1.84
 sun.color.set(weather?0xe0ecff:0xfff7dc);sun.intensity=weather?1.92:2.31
 turf.color.set(weather===2?0x93c7d1:weather?0xaddad5:0xffffff)
 }
 if(rain.visible){
 let delta=17*Math.min(.1,dt)
 for(let j=1;j<droplets.length;j+=6){droplets[j]-=delta;if(droplets[j]<0)droplets[j]+=35;droplets[j+3]=droplets[j]+.38}
 lines.attributes.position.needsUpdate=true
 }
 }
}
