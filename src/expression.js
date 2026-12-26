import {landmarks} from './landmarks.js'
import {Vector3,Vector4} from 'three'

const clamp=x=>Math.min(1,Math.max(0,x))
function ramp(x){x=clamp(x);return x*x*(3-2*x)}
// Components are blink, smile, effort and jaw opening. A second vector
// carries the gaze in millimetres, flushing and the individual brow lift.
export function faceState(id){
 return {pose:new Vector4(0,0,0,0),look:new Vector4(0,0,0,0),id}
}
export function expression(state,t,dt,p,ball,owner,goalTime,celebrating,preview){
 const {id,pose,look}=state,seed=id*1.831,cycle=3.25+.59*Math.sin(seed)
 const beat=(t+.48+id*1.385)%cycle
 const blink=ramp(beat/.068)*(1-ramp((beat-.076)/.117))
 const breath=.5+.5*Math.sin(t*4.4+seed)
 const running=clamp(Math.hypot(p.vx||0,p.vz||0)/8)
 const strike=clamp((p.windup||0)*1.3+(p.kick||0)*3)
 const happy=preview==='happy'?1:celebrating?ramp((goalTime-.04)/.58):0
 const focus=preview==='focus'?1:preview==='calm'?0:clamp(.64*running+strike+(p===owner ? .26 : 0))*(1-happy)
 // Breathing quickens with effort. Keep the mouth relaxed while scanning.
 const jaw=happy*(.58+.38*Math.sin(t*5+seed))+.08*breath+focus*(.12+.22*breath)
 const dx=ball.x-p.x,dz=ball.z-p.z
 const side=(dx*Math.cos(p.ang)-dz*Math.sin(p.ang))/Math.max(1,Math.hypot(dx,dz))
 const scanning=p===owner?1:.22
 const glance=Math.tanh(5*Math.sin(t*2.25+seed))*ramp(Math.sin(t*4.1+seed)+.34)
 const gaze=(p.preview||happy?0:side*1.48+scanning*glance*1.32)+.24*Math.tanh(4*Math.sin(t*1.38+seed))
 const up=(p.preview?0:Math.max(-1.4,Math.min(1.25,((ball.y||0)-1.3)*.84)))*(1-happy)+happy*.42
 const f=1-Math.exp(-Math.min(.1,Math.max(0,dt))*13)
 pose.x=blink
 pose.y+=(happy-pose.y)*f
 pose.z+=(focus-pose.z)*f
 pose.w+=(jaw-pose.w)*f
 look.x+=(gaze-look.x)*f
 look.y+=(up-look.y)*f
 look.z+=(Math.max(running,happy,focus)-look.z)*f*.28
 look.w+=((.7+.3*Math.sin(seed+t*3))*happy-focus-look.w)*f
}

// Local displacements in mm. Eyelids travel over the cornea. The lips
// relax from each player's sculpted smile independently of the teeth.
const uniforms='uniform vec4 uMood,uGaze,uMouth,uRim,uTune;uniform vec3 uLid;'
const muscles=uniforms+`
vec3 articulate(vec3 rest){
 vec3 p=rest*1000.;
 float x=abs(p.x),y=p.y,z=p.z;
 if(z<25.||y>55.||x>85.)return rest;
 float front=smoothstep(26.,69.,z);
 float shut=uMood.x,smile=uMood.y,focus=uMood.z;
 float cheek=smoothstep(-70.,-31.,y)*(1.-smoothstep(-25.,1.,y))*smoothstep(13.,39.,x)*(1.-smoothstep(56.,80.,x));
 float brow=smoothstep(6.,18.,y)*(1.-smoothstep(24.,45.,y))*(1.-smoothstep(40.,68.,x));
 vec3 d=vec3(0.);
 d.y+=(smile*(.75+uGaze.w)-2.15*focus*(1.-smoothstep(15.,48.,x)))*brow;
 d.x-=sign(p.x)*brow*focus*.8;
 float h=y-uLid.y;
 float eye=(1.-smoothstep(6.,16.,abs(x-uLid.x)))*(1.-smoothstep(5.5,14.,abs(h)));
 float upper=smoothstep(-2.,2.,h);
 float widen=max(0.,8.4-uLid.z)*.39+uTune.x;
 float open=(upper*2.-1.)*(widen-.45*smile-.13*focus);
 d.y+=eye*mix(open+upper*uGaze.y*.32,-h-uLid.z*.23,shut);
 d.z+=eye*(shut*2.5+.17*widen);
 d.y+=cheek*smile*1.8;
 d.z+=cheek*smile*1.5;
 if(y<-26.&&x<uMouth.z+22.){
  float t=min(1.,x/uMouth.z);
  vec2 line=mix(uMouth.xy,uRim.xy,min(t*2.,1.));
  line=mix(line,uRim.zw,clamp((t-.5)/.34,0.,1.));
  line=mix(line,vec2(uMouth.w,0.),clamp((t-.84)/.16,0.,1.));
  float dy=y-line.x;
  float band=(1.-smoothstep(uMouth.z,uMouth.z+21.,x))*
    (1.-smoothstep(3.+.5*line.y,23.+.5*line.y,abs(dy)));
  float edge=clamp(dy/max(.8,.5*line.y),-1.,1.);
  float stay=.035+.025*focus+.45*smile+.15*uMood.w;
  float closeBy=.5*line.y*(1.-stay);
  float curve=line.x-uMouth.x;
  float corners=t*t*(smile*2.4-.45*focus+uTune.z);
  float relax=curve*(.72-.29*smile);
  float wide=max(0.,uMouth.z-26.);
  d.y+=band*(corners-relax-edge*closeBy+.36*smile);
  d.x+=band*sign(p.x)*t*(1.6*smile-.62*focus-wide*(.54-.18*smile));
  d.z+=band*(.13*closeBy-.8*t*smile);
 }
 float chin=(1.-smoothstep(-38.,-4.,y-uMouth.x))*smoothstep(-155.,-113.,y);
 d.y-=chin*uMood.w*2.3;
 d.z-=chin*uMood.w*.7;
 return rest+d*front*.001;
}`
const bindings=new WeakMap()
export function animateMaterial(material,eye=false,teeth=false,id=13){
 const build=material.onBeforeCompile,key=material.customProgramCacheKey()
 const state=faceState(id),points=landmarks[id]
 state.tune=new Vector4(0,0,0,0)
 bindings.set(material,state)
 material.onBeforeCompile=function(shader,renderer){
  build.call(this,shader,renderer)
  shader.uniforms.uTune={value:state.tune}
  shader.uniforms.uMood={value:state.pose}
  shader.uniforms.uGaze={value:state.look}
  shader.uniforms.uMouth={value:new Vector4().fromArray(points)}
  shader.uniforms.uRim={value:new Vector4().fromArray(points,4)}
  shader.uniforms.uLid={value:new Vector3().fromArray(points,8)}
  const change=eye?
    'transformed.z-=.003*uMood.x;':
    teeth?'transformed.y-=.00065*uMood.w;transformed.z-=(.0025+.005*smoothstep(.012,.027,abs(position.x)))*(1.-.7*uMood.y);':
    'transformed=articulate(position);'
  shader.vertexShader=muscles+'\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n'+change)
  shader.fragmentShader=uniforms+'\n'+shader.fragmentShader
 }
 material.customProgramCacheKey=()=>key+'-living-'+Number(eye)+'-'+Number(teeth)
 return material
}
// Clones of the same player share the fitting, but keep separate animations.
export function fitExpression(material,values){
 const state=bindings.get(material)
 if(!state)return
 const mm=k=>Number.isFinite(values?.[k])?Math.max(-1,Math.min(1,values[k]/100)):0
 state.tune.set(mm('lids')*1.45,mm('pupil')*1.75,mm('corners')*3.8,0)
}
export function bindFace(group,id){
 const state=faceState(id)
 group.traverse(o=>{
  const dest=bindings.get(o.material)
  if(dest)o.onBeforeRender=()=>{dest.pose.copy(state.pose);dest.look.copy(state.look)}
 })
 group.userData.expression=state
}
