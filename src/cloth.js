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
const amount={0:1,2:1,3:.75,4:.55,6:-1,7:-1}
export function clothOf(geometry,surface){
 return geometry.userData.cloth??=new T.BufferAttribute(Float32Array.from(Array.from(surface).flatMap(s=>[amount[s]||0,+(s===1),s])),3)
}
// flesh.value is 1 for a player whose skin is drawn in full detail.
export function wearCloth(material,flesh,motion,kit){
 fetchKnit()
 material.onBeforeCompile=shader=>{
  shader.uniforms.kit=kit;shader.uniforms.motion=motion;shader.uniforms.knit=knit;shader.uniforms.pores=skinRelief();shader.uniforms.flesh=flesh
  shader.vertexShader=`attribute vec3 cloth;
  uniform vec2 kit;uniform float flesh;
  uniform vec4 motion;
  varying float vCloth,vSkin,vPanel;
  varying vec3 vRest,vRestNormal;
  `+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
   vCloth=cloth.x;vSkin=(cloth.y+kit.x*float(cloth.z==9.))*flesh;vPanel=cloth.z;vRest=position;vRestNormal=normal;
   // The jersey stretches between the shoulders and waist as the spine
   // rotates. Pin the neckline, side seams and waistband to the skeleton.
   if(cloth.z<.5){
    float edge=1.-smoothstep(.133,.207,abs(position.x));
    float belly=smoothstep(-.07,.028,position.y)*(1.-smoothstep(.41,.52,position.y));
    float slack=sin(position.y*47.+position.x*26.+motion.x+motion.z*5.);
    float chest=exp(-pow(abs(position.y-.376)*13.,2.));
    float waist=exp(-pow(abs(position.y-.118)*11.,2.));
    transformed.z+=edge*belly*(.006*chest+.004*max(0.,motion.y)*slack+.003*motion.w)*normal.z;
    transformed.x+=belly*position.x*(.046*chest-.051*waist);
   }else if(abs(cloth.z-1.)<.1){
    float x=abs(position.x);
    float calf=exp(-pow(abs(position.y+.49)*17.,2.))*(1.-smoothstep(.15,.24,x));
    float thigh=exp(-pow(abs(position.y+.34)*15.,2.))*(1.-smoothstep(.15,.24,x));
    float elbow=smoothstep(.32,.41,x)*(1.-smoothstep(.48,.54,x));
    transformed+=normal*(.004*calf+.005*thigh+.003*elbow);
   }
  `)
  // The relief is laid on the body at rest, so it moves with the cloth.
  shader.fragmentShader=shader.fragmentShader.replace('void main() {',poreCode+`uniform sampler2D knit;uniform vec4 motion;uniform vec2 kit;varying float vCloth,vSkin,vPanel;
  vec2 onCloth(vec3 p,vec3 n){return n.x>n.y&&n.x>n.z?p.zy:n.y>n.z?p.xz:p.xy;}
  // Folds that fan out from the armpits and hang towards the hem.
  float folds(vec3 p){
   float side=abs(p.x),down=p.y+motion.z*p.x*.15;
   float bunch=sin(p.y*73.+p.x*16.+motion.x*.7+sin(p.x*21.))*exp(-abs(p.y-.04)*10.);
   float a=sin(side*34.+down*21.+2.2*sin(down*9.+p.z*7.)+p.z*11.);
   float b=sin(side*19.-down*37.+1.9*sin(side*13.+down*6.)-p.z*17.);
   float c=sin(p.x*47.+1.6*sin(down*8.+p.z*5.)+p.z*39.);
   return bunch*.48+a*a*a*.45+b*b*b*.35+c*.3;
  }
  void main() {`).replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
  if(vCloth>.01){
   float side=abs(vRest.x),at=vRest.y;
   vec3 gold=vec3(.77,.53,.19);
   float seam=0.;
   if(vPanel<.5){
    // Underarm vents, twin overlocked seams and raised heat transfer.
    float seamD=abs(vRest.z+.005)-.041;
    float vent=(1.-smoothstep(.0,.006,seamD))*smoothstep(.105,.16,side);
    seam=(1.-smoothstep(.001,.004,abs(seamD)))*smoothstep(.105,.16,side);
    diffuseColor.rgb*=1.-.28*vent;
    float ink=smoothstep(.27,.71,diffuseColor.g);
    roughnessFactor-=.22*ink;
    float edge=clamp(fwidth(ink),0.,1.);
    diffuseColor.rgb*=1.+.09*edge;
   }else if(abs(vPanel-3.)<.1){
    seam=(1.-smoothstep(.006,.012,abs(vRest.z+.003)))*smoothstep(.13,.165,side);
    // The leg number reuses the shirt print, so substitutions and edited
    // squad numbers agree with the back of the jersey.
    vec2 mark=vec2((vRest.x+.105)/.10,(at+.24)/.106);
    if(abs(kit.y-1.)<.1&&vRest.z>.05&&max(abs(mark.x),abs(mark.y))<.5){
     vec3 ink=texture2D(map,vec2(.75,.525)+mark*vec2(.245,.462)).rgb;
     diffuseColor.rgb=mix(diffuseColor.rgb,ink,smoothstep(.14,.52,ink.g));
    }
    // Sanserif has the badge on the left leg instead, low and to the side.
    vec2 spot=(vRest.xy-vec2(.128,-.268))/vec2(-.058,.058);
    if(abs(kit.y-2.)<.1&&vRest.z>.0&&length(spot)<.5)
     diffuseColor.rgb=texture2D(map,vec2(.5,1.-478./512.)+vec2(-spot.x,spot.y)*vec2(58./1024.,58./512.)).rgb;
   }else if(abs(vPanel-4.)<.1){
    float band=abs(abs(at+.57)-.009);
    seam=1.-smoothstep(.002,.005,band);
    float rib=sin(atan(vRest.z,side-.104)*41.);
    diffuseColor.rgb*=1.+.065*rib*(1.-smoothstep(.001,.005,fwidth(vRest.y)));
   }
   diffuseColor.rgb=mix(diffuseColor.rgb,gold,.81*seam*step(abs(kit.y-1.),.1));
   // Lime shoulders on the goalkeeper of Sanserif, down to the elbow.
   if(kit.y>2.5&&abs(vPanel-2.)<.1){
    float stripe=(1.-smoothstep(.019,.0205,abs(vRest.z-.004)))*step(.0,vRestNormal.y)*step(.355,at)*step(.2,side);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.456,.855,.168),stripe);
   }
   if(vPanel<.5){
    float neck=length(vec2(vRest.x,vRest.y-.555));
    float underarm=length(vec2(abs(vRest.x)-.164,vRest.y-.356));
    diffuseColor.rgb*=1.-.42*exp(-neck*14.)-.36*exp(-underarm*27.);
   }else if(abs(vPanel-3.)<.1){
    diffuseColor.rgb*=1.-.47*smoothstep(-.13,-.068,at);
   }
  }
  if(vCloth>.01&&motion.y>=0.){
   vec3 rn=abs(vRestNormal),dx=dFdx(vRest),dy=dFdy(vRest);
   float h0=folds(vRest);
   vec2 slope=.0042*vec2(folds(vRest+dx)-h0,folds(vRest+dy)-h0);
   vec2 q=onCloth(vRest,rn)*KNIT,qx=onCloth(vRest+dx,rn)*KNIT,qy=onCloth(vRest+dy,rn)*KNIT;
   vec2 gx=dFdx(q),gy=dFdy(q);
   float k0=textureGrad(knit,q,gx,gy).r;
   float fine=kit.y>1.5?.4:1.;
   slope+=.0011*fine*vec2(textureGrad(knit,qx,gx,gy).r-k0,textureGrad(knit,qy,gx,gy).r-k0);
   slope*=vCloth*faceDirection;
   vec3 px=dFdx(-vViewPosition),py=dFdy(-vViewPosition),r1=cross(py,normal),r2=cross(normal,px);
   float det=dot(px,r1);
   normal=normalize(abs(det)*normal-sign(det)*(slope.x*r1+slope.y*r2));
   diffuseColor.rgb*=1.+vCloth*(.5*fine*(k0-.5));
  }else if(vSkin>.5&&motion.y>=0.){
   porous(normal,diffuseColor.rgb,1.05,24.,vec2(.35,.65));
   // Warmer hands, elbows and knees; uneven tone along the arm and leg.
   float patchy=sin(vRest.x*23.+4.*sin(vRest.y*11.))*sin(vRest.y*17.+3.*sin(vRest.z*19.));
   float hand=smoothstep(.44,.54,abs(vRest.x));
   float knee=exp(-abs(vRest.y+.433)*33.);
   float cuff=min(abs(vRest.y+.335),abs(vRest.y+.523));
   diffuseColor.rgb*=(1.-.19*exp(-cuff*102.))*mix(vec3(1.),vec3(1.03,.91,.85),knee);
   diffuseColor.rgb*=mix(vec3(1.),vec3(1.01,.93,.89),.28*patchy+.48*hand);
  }`).replace('#include <lights_fragment_end>',scatter('step(.5,vSkin)')+`
    float fres=pow(1.-abs(clamp(dot(normal,normalize(vViewPosition)),-1.,1.)),3.);
    reflectedLight.indirectSpecular+=fres*max(vCloth,0.)*vec3(.014,.021,.03);
    if(vCloth>.0)reflectedLight.indirectDiffuse*=.88;
    if(vSkin>.5){
     reflectedLight.indirectDiffuse*=.84;
     reflectedLight.directSpecular*=.68;
    }
   `).replaceAll('KNIT','4.6')
   .replace('#include <roughnessmap_fragment>','float roughnessFactor=vCloth<-.5?.34:roughness-.16*max(vCloth,0.);')
 }
 return material
}
