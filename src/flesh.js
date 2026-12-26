// Skin and hair that answer to light like the real thing.
import {decor,plain} from './decor.js'
import * as T from 'three'
const pores={value:plain(128,128,128,255)}
let asked=false
export function skinRelief(){
 if(!asked){asked=true;decor('peau',t=>{t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=4;pores.value=t})}
 return pores
}
const eachSun=body=>`
#if NUM_DIR_LIGHTS>0
 vec3 sunDir,sunLight;
 #pragma unroll_loop_start
 for(int i=0;i<NUM_DIR_LIGHTS;i++){
  sunDir=directionalLights[i].direction;sunLight=directionalLights[i].color;
  ${body}
 }
 #pragma unroll_loop_end
#endif
#include <lights_fragment_end>`
// Grass throws green light on everything. On a head that reads as grey-brown, so
// the light from around is made neutral and a little stronger there.
export const fill=(on='1.')=>`
{
 vec3 around=reflectedLight.indirectDiffuse/max(diffuseColor.rgb,vec3(.001));
 float level=clamp(dot(around,vec3(.3,.4,.3)),0.,1.25);
 reflectedLight.indirectDiffuse=mix(reflectedLight.indirectDiffuse,level*vec3(1.33,1.29,1.27)*diffuseColor.rgb,${on});
}`
// Light enters skin and comes out a little further on, redder: the edge of a
// shadow glows and is never hard. `on` says how much of it is skin.
export const scatter=(on,shine='smoothstep(.01,.12,diffuseColor.g)')=>eachSun(`{
  float d=dot(normal,sunDir);
  vec3 soft=max(vec3(0.),(vec3(d)+vec3(.36,.18,.12))/vec3(1.36,1.18,1.12))-max(0.,d);
  float edge=1.-pow(1.-abs(dot(normal,normalize(vViewPosition))),3.);
  reflectedLight.directDiffuse+=${on}*soft*sunLight*diffuseColor.rgb*RECIPROCAL_PI*(.55+.45*edge);
  vec3 h=normalize(sunDir+normalize(vViewPosition));float nh=max(0.,dot(normal,h));
  reflectedLight.directSpecular+=${on}*${shine}*sunLight*max(0.,d)*(.035*pow(nh,14.)+.03*pow(nh,60.));
 }`)+fill(on)
// Strands shine in bands across the hair, one white and one in its own colour,
// and let some light through from behind.
// `ribbons` are split into fine hairs that end one after the other. Further
// away there are fewer, thicker ones, so a lock never turns into a solid strip.
const split=`
if(vCard.x<1.5){
 float x=vCard.x*.5+.5,dx=fwidth(x),level=clamp(log2(max(dx*20.,1.)),0.,2.),n=8./exp2(floor(level));
 vec2 fine=hairs(x,dx,n),wide=hairs(x,dx,n*.5),h=mix(fine,wide,fract(level));
 float solid=smoothstep(.45,.9,dx*2.);
 diffuseColor.a=mix(h.x,1.-.6*vCard.y*vCard.y,solid);
 diffuseColor.rgb*=mix(h.y,.95,solid);
}
`
const hairs=`
vec2 hairs(float x,float dx,float n){
 float a=x*n+.55*sin(vCard.y*8.+vCard.z*50.),i=floor(a),h=fract(sin(i*12.9898+vCard.z*78.233+n)*43758.5453),side=abs(fract(a)-.5);
 float thick=mix(.52,.17,vCard.y*vCard.y)*(.7+.5*h)*step(vCard.y,.55+.5*h);
 return vec2(clamp((thick-side)/max(dx*n,.05)+.5,0.,1.),(.5+.85*h)*(1.12-.7*side));
}
`
export function hairLight(material,gloss=1,ribbons=false){
 material.onBeforeCompile=shader=>{
  if(ribbons)shader.vertexShader='attribute vec3 card;varying vec3 vCard;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvCard=card;')
  if(ribbons)shader.fragmentShader='varying vec3 vCard;\n'+hairs+shader.fragmentShader
  shader.vertexShader='attribute vec3 along;varying vec3 vAlong;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvAlong=normalize(normalMatrix*along);')
  shader.fragmentShader='varying vec3 vAlong;\n'+shader.fragmentShader
   .replace('#include <alphatest_fragment>',(ribbons?split:'')+'#include <alphatest_fragment>')
   .replace('#include <normal_fragment_begin>','vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;float faceDirection=1.;')
   .replace('#include <lights_fragment_end>',eachSun(`{
   vec3 eye=normalize(vViewPosition),h=normalize(sunDir+eye),t=normalize(vAlong);
   float d=dot(normal,sunDir),wrap=max(0.,(d+.35)/1.35)-max(0.,d);
   float a=dot(normalize(t+normal*.10),h),b=dot(normalize(t-normal*.16),h);
   float one=pow(sqrt(max(0.,1.-a*a)),90.),two=pow(sqrt(max(0.,1.-b*b)),22.);
   float facing=smoothstep(-.1,.45,d);
   reflectedLight.directDiffuse+=wrap*.7*sunLight*diffuseColor.rgb*RECIPROCAL_PI;
   reflectedLight.directSpecular+=${gloss.toFixed(2)}*facing*sunLight*(.016*one+two*(.003+.3*diffuseColor.rgb));
   reflectedLight.directDiffuse+=sunLight*diffuseColor.rgb*.25*pow(max(0.,dot(-sunDir,eye)),4.);
  }`)+fill())
 }
 material.customProgramCacheKey=()=>'hair'+gloss.toFixed(2)+ribbons
 return material
}
// Skin of the head: pores, softer light, a drier forehead and shinier nose.
// `bare` is the green of the player's plain skin. Where the paint is much darker
// there is beard, and hair does not shine like skin.
// Features are anchored in the undeformed head. Keep the fine relief out of
// the beard, warm the cheeks during effort and vary oil across the T-zone.
const complexion=`
vec3 skinP=vRest*1000.;
float skinX=abs(skinP.x), skinY=skinP.y;
// Soften painted beard shadow as well as the individual shortened hairs.
if(trim>0.){
 float beard=(1.-smoothstep(-56.,-32.,skinY))*smoothstep(-20.,49.,skinP.z);
 float away=1.-smoothstep(0.,1.,(skinY+82.)/12.)*(1.-smoothstep(16.,25.,skinX));
 float tint=trim*beard*away*(1.-smoothstep(.23,.7,diffuseColor.g/bare));
 diffuseColor.rgb=mix(diffuseColor.rgb,bare*vec3(1.38,.72,.51),tint);
}
float mask=smoothstep(22.,75.,skinP.z)*smoothstep(.35,.9,diffuseColor.g/bare);
vec2 cheekUV=(vec2(skinX,skinY)-vec2(45.,-24.))/vec2(23.,20.);
float blush=exp(-dot(cheekUV,cheekUV))*mask;
float nose=(1.-smoothstep(8.,24.,skinX))*smoothstep(-47.,-23.,skinY)*(1.-smoothstep(15.,39.,skinY))*mask;
float browOil=smoothstep(18.,46.,skinY)*(1.-smoothstep(55.,86.,skinY))*mask;
vec2 socketUV=(vec2(skinX,skinY)-uLid.xy)/vec2(21.,13.);
float socket=exp(-dot(socketUV,socketUV))*mask;
vec2 lipUV=(vec2(skinX,skinY)-vec2(0.,uMouth.x))/vec2(uMouth.z,7.+.5*uMouth.y);
float lip=(1.-smoothstep(.52,1.28,length(lipUV)))*mask;
vec2 flow=vRest.xy+vec2(vRest.z*.42,-vRest.z*.31);
float mottling=texture2D(pores,flow*4.6).g-.5;
float detail=texture2D(pores,flow*22.7).r-.5;
// Use each sculpt's measurements for the tear trough, brow ridge and lips.
// Fade fine markings before they turn into a single dark pixel.
float pixels=length(fwidth(skinP));
float nearFace=1.-smoothstep(1.7,6.8,pixels);
float eyeOffset=skinX-uLid.x;
float eyeY=skinY-uLid.y;
float orbit=exp(-eyeOffset*eyeOffset*.005);
float lidBand=eyeY-uLid.z*.59+.016*eyeOffset*eyeOffset;
float lidShadow=orbit*exp(-lidBand*lidBand*.093);
float trough=orbit*exp(-pow(abs(eyeY+7.3-.011*eyeOffset*eyeOffset)*.26,2.));
float philtrum=exp(-skinX*skinX*.052)*exp(-abs(skinY-uMouth.x-11.)*.18);
float underLip=exp(-skinX*skinX*.004)*exp(-abs(skinY-uMouth.x+10.)*.3);
float upperLip=lip*smoothstep(-1.6,2.1,skinY-uMouth.x);
float ear=smoothstep(66.,81.,skinX)*(1.-smoothstep(23.,52.,abs(skinY+14.)));
float chin=(1.-smoothstep(-107.,-73.,skinY))*smoothstep(15.,65.,skinP.z);
vec3 naturalShade=vec3(1.)-vec3(.84,.94,1.)*(.24*chin+mask*(.095*trough+.19*lidShadow+.095*underLip+.075*philtrum)*(.45+.55*nearFace));
diffuseColor.rgb*=naturalShade*mix(vec3(1.),vec3(1.07,.88,.84),ear);
diffuseColor.rgb*=mix(vec3(1.),vec3(.89,.78,.81),upperLip);
float sweat=mask*max(browOil,max(blush*.52,nose))*uGaze.z*nearFace;
float beads=smoothstep(.54,.75,texture2D(pores,flow*11.4).g)*sweat;
vec3 warmth=vec3(.094,-.046,-.042);
diffuseColor.rgb*=1.+warmth*(blush*(.54+.61*uGaze.z)+.48*nose+.55*lip)
 +mask*(mottling*vec3(.17,.085,.065)+detail*.135)
 -socket*vec3(.17,.20,.21);
// Shallow folds from the nostril to the corner of the mouth during a smile.
float lineX=skinX-(24.-.51*(skinY+36.)+.86*sin(skinY*.12));
float fold=exp(-lineX*lineX*.13)*smoothstep(-75.,-54.,skinY)*(1.-smoothstep(-43.,-29.,skinY));
diffuseColor.rgb*=1.-mask*fold*(.024+.092*uMood.y);
float creases=abs(skinY+12.+.009*(skinX-31.)*(skinX-31.));
diffuseColor.rgb*=1.-(.045+.085*uMood.y)*exp(-creases*creases*.52)*smoothstep(12.,23.,skinX)*(1.-smoothstep(38.,58.,skinX))*mask;
`
export function faceSkin(material,bare=.05,trim=0){
 material.onBeforeCompile=shader=>{
  shader.uniforms.pores=skinRelief();shader.uniforms.bare={value:bare};shader.uniforms.trim={value:trim}
  shader.vertexShader='varying vec3 vRest,vRestNormal;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvRest=position;vRestNormal=normal;')
  shader.fragmentShader=shader.fragmentShader.replace('void main() {','uniform float bare,trim;\n'+poreCode+'void main() {')
   .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\n'+complexion+`
   float shine=smoothstep(.4,.85,diffuseColor.g/bare);
   float oil=clamp(.52*nose+.35*browOil+.36*lip+.12*uGaze.z+.16*detail,0.,1.);
   roughnessFactor=mix(.93,clamp(.69-.29*oil+.085*mottling-.1*sweat-.16*beads,.31,.8),shine);
   `)
   .replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\nporous(normal,diffuseColor.rgb,shine*(.68+.32*blush)*nearFace,38.,vec2(1.,0.));')
   .replace('#include <lights_fragment_end>',scatter('1.','shine*(.27+.62*oil+.42*beads)*smoothstep(.005,.07,diffuseColor.g)'))
 }
 material.customProgramCacheKey=()=>'face'
 return material
}
export const poreCode=`uniform sampler2D pores;varying vec3 vRest,vRestNormal;
vec2 overSkin(vec3 p,vec3 n){return n.x>n.y&&n.x>n.z?p.zy:n.y>n.z?p.xz:p.xy;}
void porous(inout vec3 normal,inout vec3 colour,float amount,float scale,vec2 which){
 vec3 n=abs(vRestNormal);
 vec2 q=overSkin(vRest,n)*scale,x=dFdx(q),y=dFdy(q);
 float h=dot(texture2D(pores,q).rg,which);
 vec2 slope=.00042*amount*vec2(dot(textureGrad(pores,q+x,x,y).rg,which)-h,dot(textureGrad(pores,q+y,x,y).rg,which)-h);
 vec3 px=dFdx(-vViewPosition),py=dFdy(-vViewPosition),r1=cross(py,normal),r2=cross(normal,px);
 float det=dot(px,r1);
 normal=normalize(abs(det)*normal-sign(det)*(slope.x*r1+slope.y*r2));
 colour*=1.+amount*.32*(h-.5);
}
`
