// Knitted jersey cloth and soft folds for the kits, seen only from near.
import {decor,plain} from './decor.js'
import * as T from 'three'
const knit={value:plain(128,128,128,255)}
let asked=false
function fetchKnit(){
 if(asked)return
 asked=true
 decor('maille',t=>{t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=8;knit.value=t})
}
// How much of the cloth each colour slot of the body has: shirt, shorts, socks.
// Below zero is the polish of the boots and their soles.
const amount={2:1,3:.75,4:.55,6:-1,7:-1}
export function clothOf(geometry,surface){
 return geometry.userData.cloth??=new T.BufferAttribute(Float32Array.from(surface,(s,i)=>amount[s]||0),1)
}
export function wearCloth(material){
 fetchKnit()
 material.onBeforeCompile=shader=>{
  shader.uniforms.knit=knit
  shader.vertexShader='attribute float cloth;varying float vCloth;varying vec3 vRest,vRestNormal;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvCloth=cloth;vRest=position;vRestNormal=normal;')
  // The relief is laid on the body at rest, so it moves with the cloth.
  shader.fragmentShader=`uniform sampler2D knit;varying float vCloth;varying vec3 vRest,vRestNormal;
  vec2 onCloth(vec3 p,vec3 n){return n.x>n.y&&n.x>n.z?p.zy:n.y>n.z?p.xz:p.xy;}
  // Folds that fan out from the armpits and hang towards the hem.
  float folds(vec3 p){
   float side=abs(p.x),down=p.y;
   float a=sin(side*34.+down*21.+2.2*sin(down*9.+p.z*7.)+p.z*11.);
   float b=sin(side*19.-down*37.+1.9*sin(side*13.+down*6.)-p.z*17.);
   float c=sin(p.x*47.+1.6*sin(down*8.+p.z*5.)+p.z*39.);
   return a*a*a*.45+b*b*b*.35+c*.3;
  }
  `+shader.fragmentShader.replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
  if(vCloth>.01){
   vec3 rn=abs(vRestNormal),dx=dFdx(vRest),dy=dFdy(vRest);
   float h0=folds(vRest);
   vec2 slope=.0042*vec2(folds(vRest+dx)-h0,folds(vRest+dy)-h0);
   vec2 q=onCloth(vRest,rn)*KNIT,qx=onCloth(vRest+dx,rn)*KNIT,qy=onCloth(vRest+dy,rn)*KNIT;
   vec2 gx=dFdx(q),gy=dFdy(q);
   float k0=textureGrad(knit,q,gx,gy).r;
   slope+=.0011*vec2(textureGrad(knit,qx,gx,gy).r-k0,textureGrad(knit,qy,gx,gy).r-k0);
   slope*=vCloth*faceDirection;
   vec3 px=dFdx(-vViewPosition),py=dFdy(-vViewPosition),r1=cross(py,normal),r2=cross(normal,px);
   float det=dot(px,r1);
   normal=normalize(abs(det)*normal-sign(det)*(slope.x*r1+slope.y*r2));
   diffuseColor.rgb*=1.+vCloth*(.5*(k0-.5));
  }`).replaceAll('KNIT','4.6')
   .replace('#include <roughnessmap_fragment>','float roughnessFactor=vCloth<-.5?.34:roughness-.16*max(vCloth,0.);')
 }
 return material
}
