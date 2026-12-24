// Knitted jersey cloth and soft folds for the kits, seen only from near.
import {decor,plain} from './decor.js'
import {poreCode,scatter,skinRelief} from './flesh.js'
import * as T from 'three'
const knit={value:plain(128,128,128,255)}
let asked=false
function fetchKnit(){
 if(asked)return
 asked=true
 decor('maille',t=>{t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=8;knit.value=t})
}
// How much of the cloth each colour slot of the body has: shirt, shorts, socks.
// Below zero is the polish of the boots and their soles. A second number is
// one on bare skin.
const amount={2:1,3:.75,4:.55,6:-1,7:-1}
export function clothOf(geometry,surface){
 return geometry.userData.cloth??=new T.BufferAttribute(Float32Array.from(Array.from(surface).flatMap(s=>[amount[s]||0,+(s===1)])),2)
}
// flesh.value is 1 for a player whose skin is drawn in full detail.
export function wearCloth(material,flesh){
 fetchKnit()
 material.onBeforeCompile=shader=>{
  shader.uniforms.knit=knit;shader.uniforms.pores=skinRelief();shader.uniforms.flesh=flesh
  shader.vertexShader='attribute vec2 cloth;uniform float flesh;varying float vCloth,vSkin;varying vec3 vRest,vRestNormal;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvCloth=cloth.x;vSkin=cloth.y*flesh;vRest=position;vRestNormal=normal;')
  // The relief is laid on the body at rest, so it moves with the cloth.
  shader.fragmentShader=shader.fragmentShader.replace('void main() {',poreCode+`uniform sampler2D knit;varying float vCloth,vSkin;
  vec2 onCloth(vec3 p,vec3 n){return n.x>n.y&&n.x>n.z?p.zy:n.y>n.z?p.xz:p.xy;}
  // Folds that fan out from the armpits and hang towards the hem.
  float folds(vec3 p){
   float side=abs(p.x),down=p.y;
   float a=sin(side*34.+down*21.+2.2*sin(down*9.+p.z*7.)+p.z*11.);
   float b=sin(side*19.-down*37.+1.9*sin(side*13.+down*6.)-p.z*17.);
   float c=sin(p.x*47.+1.6*sin(down*8.+p.z*5.)+p.z*39.);
   return a*a*a*.45+b*b*b*.35+c*.3;
  }
  void main() {`).replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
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
  }else if(vSkin>.5){
   porous(normal,diffuseColor.rgb,1.6,24.,vec2(.35,.65));
   // Warmer hands, elbows and knees; uneven tone along the arm and leg.
   float patchy=sin(vRest.x*23.+4.*sin(vRest.y*11.))*sin(vRest.y*17.+3.*sin(vRest.z*19.));
   float hand=smoothstep(.62,.74,abs(vRest.x));
   diffuseColor.rgb*=mix(vec3(1.),vec3(1.03,.9,.87),.35*patchy+.65*hand);
  }`).replace('#include <lights_fragment_end>',scatter('step(.5,vSkin)')).replaceAll('KNIT','4.6')
   .replace('#include <roughnessmap_fragment>','float roughnessFactor=vCloth<-.5?.34:roughness-.16*max(vCloth,0.);')
 }
 return material
}
