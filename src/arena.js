import {scoreboards,flags} from './stands.js'
import {supporters} from './crowd.js'
import {bowl,FRONT,CORNER} from './bowl.js'
import {feelings} from './mood.js'
import {seats,shelters,SEAT} from './bench.js'
import {skies,splashes,wetTurf} from './weather.js'
import {decor,plain} from './decor.js'
import {blades as upright} from './blades.js'
import * as T from 'three'
export function stadium({scene,make,box,tex,basic,lit,rand,flat,grass,hemi,sun,small,reflect}){
 const night=[],shade=[],stands=[]
 const turf=new T.MeshLambertMaterial({map:grass}),wet={value:0}
 const sky=skies({scene,tex,rand}),splash=splashes({scene,tex,rand})
 // Scanned lawn over the painted pitch: 2.2 m of real blades, laid twice (once on phones) at
 // different sizes and angles so that no pattern shows. Mipmaps calm it in TV view.
 const lawn={value:plain(128,128,128,255)}
 decor('herbe',t=>{t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=small?1:4;lawn.value=t})
 turf.onBeforeCompile=shader=>{
  shader.uniforms.blades=lawn;shader.uniforms.wet=wet;shader.uniforms.dusk=dusk
  shader.fragmentShader='uniform sampler2D blades;uniform float dusk;\n'+wetTurf(shader.fragmentShader).replace('#include <map_fragment>',
   `#include <map_fragment>
   // Soft overlapping pools below the two long banks of lights.
   vec2 metres=abs(vMapUv-.5)*vec2(112.,74.);
   vec2 off=vec2(mod(metres.x,19.)-9.5,metres.y-12.);
   float pools=exp(-dot(off,off)*.006);
   float edge=smoothstep(23.,37.,metres.y)+.45*smoothstep(40.,56.,metres.x);
   diffuseColor.rgb*=mix(vec3(1.),vec3(.93,1.,1.08)*(.94+.28*pools-.28*edge),dusk);
   // Directional sheen along the alternating cut and gentle variations in
   // blade colour. Keep the texture stable as the TV camera moves.
   vec2 pitchXY=vMapUv*vec2(112.,74.);
   float direction=sin((pitchXY.x-3.5)*3.14159/6.5625);
   float rake=sin(pitchXY.y*2.087+.2*sin(pitchXY.x*.65));
   float field=sin(pitchXY.y*.81+2.*cos(pitchXY.x*.275))*sin(pitchXY.x*.76);
   float graze=1.-abs(dot(normalize(vViewPosition),normalize(vNormal)));
   diffuseColor.rgb*=1.+.022*rake+.047*field+.09*direction*graze;
   vec2 lawnAt=vMapUv*vec2(50.9,33.6);
   float clump=texture2D(blades,lawnAt*.105).r-.5;
   diffuseColor.rgb*=vec3(1.+clump*.31,1.+clump*.26,1.+clump*.19);
   diffuseColor.rgb+=vec3(.017,.026,.012)*graze*graze;
   diffuseColor.rgb*=mix(vec3(1.),texture2D(blades,lawnAt).rgb*2.,.94);
   ${small?'':'diffuseColor.rgb*=mix(vec3(1.),texture2D(blades,mat2(.8,-.6,.6,.8)*lawnAt*.31).rgb*2.,.45);'}`)
 }
 const pitch=flat(112,74,0,turf);pitch.receiveShadow=true
 flat(240,200,-.055,lit(0x324344))
 const standing=small?null:upright({scene,ground:turf,rand})
 // The roof opening, thrown on to the grass by the afternoon sun.
 const fieldShade=tex(1024,680,(c,w,h)=>{
  const drop=25/57,x=-39*drop,z=-23*drop
  c.translate(w/2,h/2);c.scale(w/112,h/74)
  c.filter='blur(3px)'
  c.fillStyle='#12263f58';c.beginPath();c.rect(-60,-41,120,82)
  c.roundRect(x-FRONT[0]-4,z-FRONT[1]-4,2*FRONT[0]+8,2*FRONT[1]+8,CORNER+4)
  c.fill('evenodd')
 })
 const sh=basic(0xffffff,fieldShade);sh.transparent=true;sh.depthWrite=false
 shade.push(flat(112,74,.007,sh))
 const ribbon=tex(4096,128,(c,w,h)=>{
  c.fillStyle='#0e1d3c';c.fillRect(0,0,w,h);c.textAlign='center'
  const words=['SANSERIF FC','✦  2022  ✦','ALLEZ LES BLEUS','✦  BRUXELLES  ✦']
  words.forEach((s,i)=>{c.font='900 '+(i%2?58:76)+'px Arial';c.fillStyle=i%2?'#edce84':'white';c.fillText(s,(i+.5)*w/4,i%2?84:91)})
  c.fillStyle='#e6bf70';c.fillRect(0,0,w,6);c.fillRect(0,h-6,w,6)
 })
 const boards=tex(4096,96,(c,w,h)=>{
  const names=['SANSERIF FC','★  BRUXELLES','SFC  /  2022','ALLEZ LES BLEUS','SANSERIF FC','◆   GOLDEN SQUAD','SFC   FOOTBALL','BRUXELLES']
  c.font='900 58px Arial';c.textAlign='center'
  names.forEach((s,i)=>{c.fillStyle=['#092046','#e7c475','#087b94','#f4f4f4','#12294d','#502fad','#e6b95e','#144f9d'][i];c.fillRect(i*512,0,512,96);c.fillStyle=[1,3,6].includes(i)?'#17233a':'white';c.fillText(s,i*512+256,69,470)})
  for(let y=0;y<96;y+=4){c.fillStyle='#0613281f';c.fillRect(0,y,w,1)}
 })
 ribbon.wrapS=boards.wrapS=T.RepeatWrapping
 const seconds={value:0},dusk={value:0}
 const feel=feelings(),mood={joys:{value:new T.Vector2()},ups:{value:new T.Vector2()},clapping:{value:new T.Vector2()},lows:{value:new T.Vector2()},focus:{value:0}}
 const crowd=supporters({rand,time:seconds,mood,dusk})
 const build=bowl({tex,dusk,crowd,maps:{boards,ribbon}})
 const updateScreens=scoreboards(scene,tex,basic,make,box),banners=flags(tex)
 const halo=tex(128,128,c=>{
  const g=c.createRadialGradient(64,64,0,64,64,64)
  g.addColorStop(0,'#f7ffff');g.addColorStop(.12,'#e6f8ffcc');g.addColorStop(.36,'#abdeff30');g.addColorStop(1,'#85baff00')
  c.fillStyle=g;c.fillRect(0,0,128,128)
 })
 const glow=new T.PointsMaterial({map:halo,size:7,blending:T.AdditiveBlending,transparent:true,depthWrite:false,fog:false})
 glow.color.multiplyScalar(3.2)
 let rim
 for(let r=0;r<4;r++){
  const s=build(r,r===2?'middle':'all'),g=s.group
  // The near stand opens in the middle for the camera and keeps its corners.
  if(r===2){rim=s.rim();scene.add(rim,build(r,'ends').group)}
  scene.add(g);stands.push(g)
  const lamps=new T.BufferGeometry();lamps.setAttribute('position',new T.Float32BufferAttribute(s.lamps,3))
  const lights=new T.Points(lamps,glow);g.add(lights);night.push(lights)
  const props=s.body(),NAVY=0x142a55,GOLD=0xe2b85f,DARK=0x2b323b,WHITE=0xeceff0
  banners.add(g,s,props)
  // Safety rail, cable channels and pitch-facing housings. The extra
  // geometry is merged into each stand's existing vertex buffers.
  props.box(0,1.78,-1.41,2*s.half,.043,.06,0x6e7b88)
  props.box(0,2.62,-1.44,2*s.half,.057,.048,0x94a6b6)
  for(let i=-s.half;i<=s.half;i+=1.5){
   props.box(i,2.29,-1.44,.043,.69,.048,0x738593)
   props.box(i,1.35,-1.37,.044,.56,.055,0x142137)
  }
  for(let i=-s.half+2;i<s.half;i+=5.8){
   props.box(i,1.185,-.29,.64,.13,.31,0x0e192c)
   for(const offset of [-.18,0,.18])props.box(i+offset,1.205,-.122,.14,.053,.045,0xbddfff,0,{glow:.22,late:3.6})
  }
  if(!r)for(const {x} of shelters){
   // Dugouts: a clear canopy over a row of padded seats.
   props.box(x,.08,1.25,9.6,.16,1.9,0x8a9096);props.box(x,1.05,.4,9.6,2,.08,0xb9c4d0)
   for(let i=0;i<5;i++)props.box(x,2.02+.13*Math.sin(i*.75),0.5+i*.36,9.6,.05,.4,0xa9c3d4,0,{glow:.25})
   for(let j=-5;j<=5;j++){
    props.beam([x+j*.94,2.05,.42],[x+j*.94,2.13,1.35],.055,DARK)
    props.beam([x+j*.94,2.13,1.35],[x+j*.94,2.04,2.11],.055,DARK)
   }
   props.box(x,2.045,2.13,9.6,.13,.085,NAVY)
   props.box(x,1.99,2.18,9.6,.035,.028,GOLD,0,{late:1.4})
   props.box(x,1.78,.48,9.48,.21,.06,NAVY)
   for(const e of [-4.8,4.8])props.box(x+e,1.05,1.15,.07,2,1.6,0x9fb8c8,0,{glow:.2})
  }
  if(!r)for(const {x,i,side} of seats){
   const pad=!(i%3)?GOLD:side?0xb23a45:0x4a72b8
   props.box(x,SEAT.top-.07,.88,.66,.14,.6,pad);props.box(x,1.02,.58,.66,.86,.13,pad)
  }
  // Photographers' stools and broadcast cameras along the boards.
  for(const u of [-.8,r?-.45:-.55,.45,.8]){
   const x=u*s.half
   for(const k of [-1,1])props.beam([x,1.2,.62],[x+.3*k,.02,.9],.05,DARK)
   props.beam([x,1.2,.62],[x,.02,.25],.05,DARK)
   props.box(x,1.36,.62,.34,.34,.62,DARK);props.box(x,1.38,1.02,.2,.2,.24,0x0c0f13);props.box(x+.21,1.5,.6,.05,.24,.4,WHITE)
  }
  g.add(props.mesh(s.plain))
 }
  const fog=new T.FogExp2(0xb4cee0,.0038);scene.fog=fog
 const droplets=new Float32Array(2500*6)
 for(let i=0;i<droplets.length;i+=6){let x=rand()*110-55,y=rand()*35,z=rand()*80-40;droplets.set([x,y,z,x-.04,y+.39,z],i)}
 let lines=new T.BufferGeometry();lines.setAttribute('position',new T.BufferAttribute(droplets,3))
 let rain=new T.LineSegments(lines,new T.LineBasicMaterial({color:0xe0f5ff,transparent:true,depthWrite:false,opacity:.41}));scene.add(rain)
 let current=-1
 return (cam,weather,dt,chase,side,close,m,goal,ball,roar,quick)=>{
 updateScreens(m,goal,cam)
 dusk.value=weather?1:0
 banners.time.value+=Math.min(dt,.1)*(goal?5.3:3.2)
 seconds.value+=Math.min(dt,.1)
 // Boards hold a message, then slide to the next one.
 const turn=seconds.value/9,step=Math.min(1,(turn%1)*9)
 boards.offset.x=(Math.floor(turn)+step*step*(3-2*step))/8%1
 ribbon.offset.x=seconds.value*.006%1
 const f=feel(m,ball,dt,roar)
 mood.joys.value.set(...f.joy);mood.ups.value.set(...f.up);mood.clapping.value.set(...f.clap);mood.lows.value.set(...f.low);mood.focus.value=f.focus
 // Hide the stand between the television camera and the pitch.
 stands[2].visible=chase;stands[1].visible=!chase||!!side;stands[3].visible=!chase||!side
 if(close)stands.forEach(s=>s.visible=true)
 rim.visible=!stands[2].visible
 if(current!==weather){
 current=weather;night.forEach(glow=>glow.visible=!!weather);rain.visible=weather===2
 shade.forEach(m=>m.visible=!weather)
 scene.background.set(weather?0x081426:0x9ec3e0);fog.color.copy(scene.background);fog.density=weather===2?.007:weather?.0049:.0046
 hemi.color.set(weather?0xe2ebfa:0xeef5ff);hemi.groundColor.set(weather?0x8f9f8c:0x9dab84);hemi.intensity=weather?1.39:1.42
 sun.color.set(weather?0xf6f6ff:0xfff0cf);sun.intensity=weather?2.14:2.71
 turf.color.set(weather===2?0xb9cdb6:weather?0xdde6c8:0xffffff)
  wet.value=weather===2?1:0;splash.show(weather===2);sky.show(weather);reflect?.(weather)
 }
 sky.follow(cam);standing?.(cam,quick,dt,ball,m.owner||m.active)
 if(rain.visible){
 splash.tick(dt,cam)
 let delta=17*Math.min(.1,dt)
 for(let j=1;j<droplets.length;j+=6){droplets[j]-=delta;if(droplets[j]<0)droplets[j]+=35;droplets[j+3]=droplets[j]+.38}
 lines.attributes.position.needsUpdate=true
 }
 }
}
