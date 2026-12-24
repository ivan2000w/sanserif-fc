// Close-up head of a player marked fine. Its file holds a face of its own,
// shaped after the real player, with painted skin, the middle lines of all
// curls and the root of every short hair. No photo is used.
import {faceSkin,fill,hairLight} from './flesh.js'
import {growHair,linear,paint,worn} from './lookalike.js'
import * as T from 'three'
const {PI,cos,sin}=Math,UNIT=5e-6
const solid=(bytes,[count,corners],uvs)=>{
 const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.length),g=new T.BufferGeometry()
 const pos=Float32Array.from({length:3*count},(_,i)=>v.getInt16(2*i,true)*UNIT)
 let at=6*count
 g.setAttribute('position',new T.BufferAttribute(pos,3))
 if(uvs){
  g.setAttribute('uv',new T.BufferAttribute(Float32Array.from({length:2*count},(_,i)=>v.getUint16(at+2*i,true)/65535),2))
  at+=4*count
 }
 g.setIndex(new T.BufferAttribute(Uint16Array.from({length:corners},(_,i)=>v.getUint16(at+2*i,true)),1))
 return g
}
// The painted picture has seams: corners in the same place share one normal.
function smooth(g){
 g.computeVertexNormals()
 const {position,normal}=g.attributes,sums=new Map(),key=i=>position.getX(i)+' '+position.getY(i)+' '+position.getZ(i)
 for(let i=0;i<position.count;i++){
  const k=key(i),s=sums.get(k)||[0,0,0]
  s[0]+=normal.getX(i);s[1]+=normal.getY(i);s[2]+=normal.getZ(i);sums.set(k,s)
 }
 for(let i=0;i<position.count;i++){const s=sums.get(key(i)),l=Math.hypot(...s)||1;normal.setXYZ(i,s[0]/l,s[1]/l,s[2]/l)}
 return g
}

// Curls are ribbons that wind around their middle line. The shader splits each
// one into fine hairs. Beard, brows and lashes are single thin hairs.
// `groups` lists [curls, width, ribbons per curl, thinning] in the order of the
// file. Less thinning keeps the ends of long hair full.
export function growCurls(pack){
 const [lots,K,wisps]=pack.guides,{hairs}=pack,shade=pack.shade??.3,groups=pack.groups||[[lots-wisps,1,4],[wisps,.55,4]],lines=pack.block('guides'),roots=pack.block('hairs')
 const short=hairs.reduce((s,n)=>s+n,0),ribbons=groups.reduce((s,[n,,m])=>s+n*m,0),vertices=ribbons*K*2+short*6
 const pos=new Float32Array(3*vertices),nor=new Float32Array(3*vertices),color=new Float32Array(3*vertices),along=new Float32Array(3*vertices),card=new Float32Array(3*vertices)
 const index=new Uint32Array(ribbons*(K-1)*6+short*12)
 let count=0,corner=0,seed=1305
 const random=()=>((seed=seed*16807%2147483647)/2147483647)
 const vec=()=>new T.Vector3(),c=vec(),a=vec(),w=vec(),d=vec(),u=vec(),middle=new T.Vector3(0,.012,-.004)
 const vertex=(p,n,way,[r,g,b],lit,x,t,s)=>{
  const i=3*count++
  p.toArray(pos,i);n.toArray(nor,i);way.toArray(along,i)
  color[i]=r*lit;color[i+1]=g*lit;color[i+2]=b*lit;card[i]=x;card[i+1]=t;card[i+2]=s
 }
 const strip=(first,j)=>{const m=first+2*j;index.set([m-2,m-1,m,m-1,m+1,m],corner);corner+=6}
 const [base,tip,beard,brow]=[pack.hair,pack.tip,pack.beard,pack.brow].map(linear)
 let view=new DataView(lines.buffer,lines.byteOffset,lines.length)
 const line=[...Array(K)].map(()=>({p:vec(),n:vec(),u:vec()}))
 let i=0
 for(const [n,thin,RIBBONS,thinning=1] of groups)for(const last=i+n;i<last;i++){
  line.forEach(({p,n},j)=>{
   const at=9*(i*K+j)
   p.set(view.getInt16(at,true),view.getInt16(at+2,true),view.getInt16(at+4,true)).multiplyScalar(UNIT)
   n.set(view.getInt8(at+6),view.getInt8(at+7),view.getInt8(at+8)).normalize()
  })
  line.forEach((l,j)=>l.u.subVectors(line[Math.min(j+1,K-1)].p,line[Math.max(j-1,0)].p).normalize())
  const tone=.87+.26*random()
  for(let k=0;k<RIBBONS;k++){
   const first=count,own=random(),half=(.0014+.0009*random())*thin,aside=((k-(RIBBONS-1)/2)*.0019+(random()-.5)*.0016)*thin,off=(random()-.5)*.0036*thin,end=1-.22*random()
   for(let j=0;j<K;j++){
    const t=j/(K-1),s=t*end*(K-1),m=Math.min(K-2,Math.floor(s)),f=s-m,l=line[m],l2=line[m+1]
    c.lerpVectors(l.p,l2.p,f);d.lerpVectors(l.n,l2.n,f).normalize();u.lerpVectors(l.u,l2.u,f).normalize()
    a.crossVectors(u,d).normalize()
    c.addScaledVector(a,aside*Math.min(1,.3+t*2)).addScaledVector(d,off)
    // Lit as part of the whole head of hair, and a little as its own curl.
    w.copy(c).sub(middle).normalize()
    const outer=d.dot(w),deep=(shade+(1-shade)*Math.min(1,t*1.5))*(.72+.28*outer)
    w.addScaledVector(d,.55).normalize()
    const rgb=base.map((v,q)=>v+(tip[q]-v)*t*t*.8),wide=half*(.75+.45*sin(PI*Math.min(1,t*1.1)))
    for(const e of [-1,1]){d.copy(c).addScaledVector(a,wide*e);vertex(d,w,u,rgb,tone*deep,e,t*thinning,own)}
    if(j)strip(first,j)
   }
  }
 }
 const kinds=[{thin:.00013,vary:.00007,bend:.32,wave:.20,tint:beard},{thin:.00014,vary:.00006,bend:.3,wave:.30,tint:base},
  {thin:.00013,vary:.00006,bend:.18,wave:.05,tint:brow},{thin:.00010,vary:.00003,bend:-.55,wave:.02,tint:[.010,.007,.006]}]
 view=new DataView(roots.buffer,roots.byteOffset,roots.length)
 let at=0
 const root=vec(),way=vec(),out=vec()
 hairs.forEach((total,kind)=>{
  const {thin,vary,bend,wave,tint}=kinds[kind]
  for(let i=0;i<total;i++,at+=10){
   root.set(view.getInt16(at,true),view.getInt16(at+2,true),view.getInt16(at+4,true)).multiplyScalar(UNIT)
   way.set(view.getInt8(at+6),view.getInt8(at+7),view.getInt8(at+8)).normalize()
   const length=view.getUint8(at+9)*1e-4,first=count
   out.copy(root).sub(middle).normalize();a.crossVectors(way,out).normalize()
   if(kind===3)out.set(0,-1,0)
   const width=thin+vary*random(),curl=(random()-.5)*2*wave,lit=.6+.75*random()
   for(let j=0;j<3;j++){
    const t=j/2
    c.copy(root).addScaledVector(way,t*length).addScaledVector(out,-bend*length*t*t).addScaledVector(a,curl*length*sin(t*4))
    u.copy(way).addScaledVector(out,-2*bend*t).normalize()
    for(const e of [-1,1]){d.copy(c).addScaledVector(a,width*(1-.75*t*t)*e);w.copy(kind===3?way:out).addScaledVector(a,.45*e).normalize();vertex(d,w,u,tint,lit,2,t,0)}
    if(j)strip(first,j)
   }
  }
 })
 const g=new T.BufferGeometry()
 for(const [name,data] of Object.entries({position:pos,normal:nor,color,along,card}))g.setAttribute(name,new T.BufferAttribute(data,3))
 g.setIndex(new T.BufferAttribute(index,1))
 return g
}

// Eyes drawn by the graphics card: white with a trace of pink, a dark ring,
// the fibres of the iris and the pupil, under a clear wet front.
const BROWN=[[.075,.032,.014],[.022,.009,.005]]
function eyeMaterial(iris,tone=BROWN){
 const material=new T.MeshStandardMaterial({roughness:.08,side:T.DoubleSide})
 material.onBeforeCompile=shader=>{
  shader.uniforms.iris={value:new T.Vector3(...iris)}
  shader.uniforms.tones={value:tone.map(c=>new T.Vector3(...c))}
  shader.vertexShader='varying vec3 vSpot;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvSpot=position;')
  shader.fragmentShader=`varying vec3 vSpot;uniform vec3 iris;uniform vec3 tones[2];\n`+shader.fragmentShader.replace('#include <color_fragment>',`
   vec2 q=(vSpot.xy-vec2(sign(vSpot.x)*iris.x,iris.y))*1000.;float r=length(q),turn=atan(q.y,q.x);
   vec3 white=mix(vec3(.62,.56,.53),vec3(.46,.27,.22),smoothstep(8.,14.,abs(q.x)));
   float fibres=.5+.5*sin(turn*37.+3.*sin(turn*11.)+r*1.3);
   vec3 ring=mix(tones[0],tones[1],smoothstep(2.2,5.9,r))*(.7+.6*fibres);
   vec3 tone=mix(ring,vec3(.006,.004,.003),1.-smoothstep(1.7,2.1,r));
   tone=mix(tone,white,smoothstep(5.7,6.4,r));
   // The upper lid and its lashes shade the ball.
   tone*=mix(1.,.45,smoothstep(1.8,5.8,q.y))*mix(1.,.8,smoothstep(3.,6.,-q.y));
   diffuseColor.rgb=tone;`).replace('#include <lights_fragment_end>','#include <lights_fragment_end>'+fill()).replace('#include <opaque_fragment>',`
   // The bright sky mirrored in the wet front: a small light above the pupil.
   outgoingLight+=.8*smoothstep(.95,.35,length((q-vec2(1.1,1.5))*vec2(1.,.8)));
   #include <opaque_fragment>`)
 }
 material.customProgramCacheKey=()=>'eye'
 return material
}

export function portrait(pack){
 const head=new T.Group(),add=(g,m,shadow,name='')=>{const o=new T.Mesh(g,m);o.castShadow=shadow;o.name=name;head.add(o)}
 const flesh=faceSkin(new T.MeshStandardMaterial({roughness:.6,bumpScale:1.6,side:T.DoubleSide}),pack.bare)
 head.userData.painted=Promise.all([paint(flesh,'map',pack.block('skin')),paint(flesh,'bumpMap',pack.block('relief'))])
 add(smooth(solid(pack.block('face'),pack.face,true)),flesh,true)
 add(smooth(solid(pack.block('eyes'),pack.eyes)),eyeMaterial(pack.iris,pack.tone),false)
 add(growCurls(pack),hairLight(new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.9,alphaTest:.4,alphaToCoverage:true}),.9,true),true,'hair')
 // Twisted locs are ropes, with thin hairs of the groups above around them.
 if(pack.locks)add(growHair({...pack,hairs:[]}),new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.85}),true,'hair')
 if(pack.extra)add(worn(pack,'extra'),new T.MeshStandardMaterial({vertexColors:true,roughness:.8,side:T.DoubleSide}),true)
 if(pack.teeth){
  const m=new T.MeshStandardMaterial({vertexColors:true,roughness:.3,side:T.DoubleSide})
  // the back of the mouth is dark and dull, only the teeth shine
  m.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(1.,.3,smoothstep(.12,.4,vColor.g));').replace('#include <lights_fragment_end>','#include <lights_fragment_end>'+fill())}
  add(worn(pack,'teeth'),m,false)
 }
 return head
}
