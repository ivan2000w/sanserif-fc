import * as T from 'three'
import {outside} from './bowl.js'

// Supporters modelled and posed in 3D (tools/crowd), drawn as sprites: 24
// people with six poses each. The vertex shader picks the pose, so thousands
// of fans can sit, clap and jump without any work per frame here.
const COLUMNS=18,ROWS=8,TALL=2.123,WIDE=1.2
const HOME=[0,1,2,3,4,5,6,7,8,9,10,12,13,22],OTHERS=[14,15,16,17],AWAY=[18,19,20,21]
// Fetched with the page rather than at kick-off.
const sheet=typeof Image==='undefined'?null:Object.assign(new Image(),{src:'crowd.webp'})
const sun=new T.Vector3(39,57,23).normalize()

export function supporters({rand,time,mood,dusk}){
 const map=new T.Texture()
 map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
 const material=new T.MeshBasicMaterial({map,alphaTest:.3,alphaToCoverage:true,side:T.DoubleSide})
 material.visible=false
 sheet.decode().then(()=>{map.image=sheet;map.needsUpdate=true;material.visible=true}).catch(()=>console.warn('Public indisponible'))
 material.onBeforeCompile=s=>{
  s.uniforms.seconds=time;for(const k in mood)s.uniforms[k]=mood[k];s.uniforms.dusk=dusk
  s.vertexShader=`uniform float seconds,focus,dusk;uniform vec2 joys,ups,clapping,lows;
attribute vec4 seat;attribute vec4 fan;attribute vec2 lit;varying float vLit;varying float vHigh;
`+s.vertexShader.replace('#include <uv_vertex>',`
  // fan: person, mirrored, own rhythm, how readily they stand (2 more for a visitor)
  bool visits=fan.w>1.5;
  vec2 side=visits?vec2(0.,1.):vec2(1.,0.);
  float cheer=dot(joys,side),low=dot(lows,side);
  float beat=seconds*(1.7+fan.z*.9)+fan.z*37.;
  float mood=sin(seconds*.21+seat.x*.05+seat.z*.04)*.5+.5;
  bool joy=cheer>.12+fan.z*.55;
  // Those nearest to the play get up first, in their own time.
  float off=abs((modelMatrix*vec4(seat.xyz,1.)).x-focus);
  float rise=dot(ups,side)*mix(1.15,.6,smoothstep(8.,75.,off));
  float slow=fract(fan.z*5.7);
  bool singer=fan.w-(visits?2.:0.)>.8;
  bool risen=rise>.1+slow*.85;
  bool stands=(singer&&low<.35+slow*.5)||risen;
  float flick=step(.5,fract(beat));
  float claps=low>.3?0.:max(step(.82,fract(fan.z*7.3+mood*.35+seconds*.017)),step(slow*.9+.1,dot(clapping,side)));
  float poseId=joy?4.+flick:stands?(claps>.5?2.+flick:3.):claps*flick;
  float cell=fan.x*6.+poseId;
  vec2 corner=vec2(fan.y>.5?1.-uv.x:uv.x,uv.y);
  vMapUv=(vec2(mod(cell,${COLUMNS}.),${ROWS-1}.-floor(cell/${COLUMNS}.))+corner*.985+.0075)/vec2(${COLUMNS}.,${ROWS}.);
  vLit=mix(lit.x,lit.y,dusk);vHigh=uv.y;`)
  .replace('#include <begin_vertex>',`
  // Turn part of the way to the camera, so side-on stands stay full.
  vec3 look=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz-seat.xyz;
  vec2 facing=normalize(vec2(sin(seat.w),cos(seat.w))+.9*normalize(look.xz));
  float size=.95+.1*fract(fan.z*13.7);
  vec3 transformed=seat.xyz+vec3(facing.y,0.,-facing.x)*position.x*${WIDE}*size;
  transformed.y+=position.y*${TALL}*size;
  transformed.x+=position.y*.035*sin(seconds*1.3+fan.z*40.);
  if(joy)transformed.y+=cheer*.24*abs(sin(beat*3.1416));`)
  s.fragmentShader='varying float vLit;varying float vHigh;\n'+s.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\n// Rows shade each other: legs sit in the dark, heads catch the light.\ndiffuseColor.rgb=pow(diffuseColor.rgb,vec3(1.22))*vLit*mix(.38,1.,smoothstep(.05,.5,vHigh));')
 }
 const quad=new T.PlaneGeometry(1,1).translate(0,.5,0)
 return {section(group,place,r,tier){
  const seat=[],fan=[],lit=[],p=new T.Vector3()
  return {add([x,y,z],turn,u,row,half){
   if(rand()<.03)return
   // Visitors fill one corner. The end behind the left goal stands and sings.
   const visitors=r===3&&u>half,kop=r===1&&!tier
   const list=visitors?(rand()<.86?AWAY:OTHERS):rand()<(kop?.98:.86)?HOME:OTHERS
   seat.push(x+(rand()-.5)*.09,y,z,turn)
   fan.push(list[Math.floor(rand()*list.length)],Math.round(rand()),rand(),(rand()<(kop||visitors?.93:.07)?.9:.1)+(visitors?2:0))
   place(p.set(x,y+1,z))
   const k=(25-p.y)/sun.y,open=Math.min(1,Math.max(0,.5-outside(p.x+sun.x*k,p.z+sun.z*k)/2.4))
   const deep=Math.min(1,Math.max(0,outside(p.x,p.z,0)/32)),own=.9+rand()*.2
   lit.push((.58-.2*deep+.3*open)*own,(.66-.27*deep)*own)
  },finish(){
   const g=new T.InstancedBufferGeometry()
   g.index=quad.index
   for(const k of ['position','uv'])g.setAttribute(k,quad.attributes[k])
   g.setAttribute('seat',new T.InstancedBufferAttribute(new Float32Array(seat),4))
   g.setAttribute('fan',new T.InstancedBufferAttribute(new Float32Array(fan),4))
   g.setAttribute('lit',new T.InstancedBufferAttribute(new Float32Array(lit),2))
   g.instanceCount=seat.length/4
   const box=new T.Box3().setFromArray(seat.filter((_,i)=>i%4<3))
   g.boundingSphere=box.getBoundingSphere(new T.Sphere());g.boundingSphere.radius+=3
   group.add(new T.Mesh(g,material))
  }}
 }}
}
