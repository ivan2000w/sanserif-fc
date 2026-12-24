import {faceSkin,hairLight} from './flesh.js'
import {growStrands} from './strands.js'
import * as T from 'three'

// Close-up head of a player, built from one file in tetes/. The file holds the
// sculpted face, painted skin with its own relief, the centre lines of the
// locks of hair, the roots of every short hair, and any headwear. No photo is
// used. Pitch views keep the light mesh of distance.sfc.
const FACE=11813,EYES=[[11987,12770],[12944,13727]]
const {sin,cos,abs,PI}=Math
const max0=x=>Math.max(0,x)
const ramp=(y,xs,ys)=>{
 let i=1
 while(i<xs.length-1&&y>xs[i])i++
 const t=Math.min(1,Math.max(0,(y-xs[i-1])/(xs[i]-xs[i-1])))
 return ys[i-1]+t*(ys[i]-ys[i-1])
}
// Atlas: the head is unrolled with most of the width given to the face. Both
// ears share one side-on patch in the right-hand strip.
const EDGE=.88
function around(x,z){
 const a=Math.atan2(x,z-.005),t=abs(a)/PI
 return EDGE*(.5+Math.sign(a)*(t<.4?t*.9:.36+(t-.4)*.14/.6))
}
const height=y=>ramp(y*1000,[-125,-112,50,120],[0,.03,.93,1])
const wrap=(x,y,z)=>[around(x,z),height(y)]
const earPatch=(x,y,z)=>[.885+(z*1000+14)/24*.11,(y*1000+50)/66*.22+.02]
const onEar=(x,y,z)=>abs(x)>.055&&z>-.01&&z<.007&&y>-.049&&y<.015

function subset(mesh,from,to,uvAt,skin){
 const {position,normal}=mesh.attributes,pos=[],nor=[],uv=[],index=[]
 const add=(i,at)=>{
  const p=[position.getX(i),position.getY(i),position.getZ(i)]
  pos.push(...p);nor.push(normal.getX(i),normal.getY(i),normal.getZ(i));uv.push(...at(...p))
  return pos.length/3-1
 }
 for(let i=from;i<to;i++)add(i,uvAt)
 const copies=[new Map(),new Map()],faces=mesh.index.array
 const copy=(k,which,at)=>{
  const seen=copies[which]
  if(!seen.has(k))seen.set(k,add(k,at))
  return seen.get(k)
 }
 for(let i=0;i<faces.length;i+=3){
  const t=[faces[i],faces[i+1],faces[i+2]]
  if(t.some(k=>k<from||k>=to))continue
  const middle=a=>t.reduce((s,k)=>s+a.call(position,k),0)/3
  if(skin&&onEar(middle(position.getX),middle(position.getY),middle(position.getZ))){
   index.push(...t.map(k=>copy(k,0,earPatch)));continue
  }
  // The seam runs down the back of the head.
  const us=t.map(k=>uv[(k-from)*2]),split=skin&&Math.max(...us)-Math.min(...us)>EDGE/2
  index.push(...t.map((k,j)=>split&&us[j]<EDGE/2?copy(k,1,(x,y)=>[EDGE-.002,height(y)]):k-from))
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 g.setAttribute('normal',new T.Float32BufferAttribute(nor,3))
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 g.setIndex(index)
 return g
}

// Read one file: a JSON header, then blocks that start on a multiple of four.
export function readPack(bytes){
 const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.length)
 const size=bytes.length>4?view.getUint32(0,true):Infinity
 if(size>bytes.length-4)throw Error('Tête incomplète')
 const info=JSON.parse(new TextDecoder().decode(bytes.subarray(4,4+size)))
 const block=name=>{
  const [from,length]=info.at[name],start=4+size+from
  if(start+length>bytes.length)throw Error('Tête incomplète')
  return bytes.subarray(start,start+length)
 }
 return {...info,block}
}
const points=(bytes,at,n,scale)=>{
 const v=new DataView(bytes.buffer,bytes.byteOffset+at,6*n),out=new Float32Array(3*n)
 for(let i=0;i<out.length;i++)out[i]=v.getInt16(2*i,true)*scale
 return out
}
const shorts=(bytes,at,n)=>{
 const v=new DataView(bytes.buffer,bytes.byteOffset+at,2*n),out=new Uint16Array(n)
 for(let i=0;i<n;i++)out[i]=v.getUint16(2*i,true)
 return out
}
const mesh=(position,index,color)=>{
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.BufferAttribute(position,3))
 if(color)g.setAttribute('color',new T.BufferAttribute(color,3))
 g.setIndex(new T.BufferAttribute(index,1));g.computeVertexNormals()
 return g
}
export const linear=rgb=>new T.Color().setRGB(...rgb.map(v=>v/255),T.SRGBColorSpace).toArray()

// All hair of one head as a single mesh with vertex colours. Sizes are known
// in advance, so the arrays are filled in place.
export function growHair(pack){
 const {locks,hairs,round}=pack,sweeps=pack.block('locks'),roots=pack.block('hairs')
 const sides=n=>n<8?6:n<12?10:12
 let vertices=0,corners=0
 for(const [n,k] of locks){const m=sides(k);vertices+=n*k*m;corners+=n*(k-1)*m*6}
 for(const n of hairs){vertices+=n*6;corners+=n*12}
 const pos=new Float32Array(vertices*3),nor=new Float32Array(vertices*3),color=new Float32Array(vertices*3)
 const index=new Uint32Array(corners)
 let count=0,corner=0,seed=1305
 const random=()=>((seed=seed*16807%2147483647)/2147483647)
 const vec=()=>new T.Vector3(),p=vec(),n=vec(),a=vec(),b=vec(),c=vec(),q=vec(),u=vec(),w=vec(),edge=vec()
 const vertex=(at,out,r,g,bl)=>{
  const i=3*count++
  pos[i]=at.x;pos[i+1]=at.y;pos[i+2]=at.z
  nor[i]=out.x;nor[i+1]=out.y;nor[i+2]=out.z
  color[i]=r;color[i+1]=g;color[i+2]=bl
 }
 const face=(x,y,z)=>{index[corner++]=x;index[corner++]=y;index[corner++]=z}
 const [base,tip,beard,brow]=[pack.hair,pack.tip,pack.beard,pack.brow].map(linear),ash=[.42,.41,.40]
 let view=new DataView(sweeps.buffer,sweeps.byteOffset,sweeps.length),at=0
 const read=()=>{
  p.set(view.getInt16(at,true),view.getInt16(at+2,true),view.getInt16(at+4,true)).multiplyScalar(1e-5)
  n.set(view.getInt8(at+6),view.getInt8(at+7),view.getInt8(at+8)).normalize()
  at+=10
  return view.getUint8(at-1)
 }
 // Sculpted locks: runs of points down the middle, holding the way out from
 // the head and half the width. A grooved, flattened tube is swept along each.
 for(const [lots,K] of locks){
  const around=sides(K),top=around<8?4:around<12?7:8
  const ring=[...Array(around)].map((_,k)=>{
   const h=k<top?-.15+k/(top-1)*(PI+.3):PI+.15+(k-top+1)/(around-top+1)*(PI-.3),groove=around>8&&k<top&&k%2===1
   const x=cos(h),y=sin(h),r=groove?.86:1
   return {x:x*r,y:y*r*(round?.95:.72),nx:x*(round?1:.72),ny:y,lit:(k<top?.35+.65*max0(y):.12)*(groove?.36:1.1)}
  })
  const line=[...Array(K)].map(()=>({p:vec(),n:vec(),size:0}))
  for(let i=0;i<lots;i++){
   for(const s of line){s.size=read()/20000;s.p.copy(p);s.n.copy(n)}
   const tone=1.9+1*random(),first=count,grey=random()<pack.grey?.55+.4*random():0
   line.forEach(({p:mid,n:out,size},j)=>{
    u.subVectors(line[Math.min(j+1,K-1)].p,line[Math.max(j-1,0)].p).normalize()
    a.crossVectors(u,out).normalize();b.crossVectors(a,u).normalize()
    const mix=max0((j/(K-1)-pack.tipFrom)/(1-pack.tipFrom)),rgb=base.map((v,k)=>(v+(tip[k]-v)*mix)*(1-grey)+ash[k]*grey)
    ring.forEach((s,k)=>{
     c.copy(mid).addScaledVector(a,s.x*size).addScaledVector(b,s.y*size)
     w.copy(a).multiplyScalar(s.nx).addScaledVector(b,s.ny).normalize()
     const lit=tone*s.lit*(j===0?.5:.8+.35*j/K)
     vertex(c,w,rgb[0]*lit,rgb[1]*lit,rgb[2]*lit)
     if(j){
      const m=first+(j-1)*around+k,m2=first+(j-1)*around+(k+1)%around
      face(m,m2,m+around);face(m2,m2+around,m+around)
     }
    })
   })
  }
 }
 // Beard, cropped sides, eyebrows and lashes: thin tapered hairs that bend back
 // towards the skin. Their edges lean apart, so they catch light like strands.
 const kinds=[{thin:.00020,vary:.00013,bend:.36,wave:.16,tint:beard},{thin:.00020,vary:.00010,bend:.3,wave:.08,tint:base},
  {thin:.00016,vary:.0001,bend:.24,wave:.05,tint:brow},{thin:.00013,vary:.00004,bend:-.35,wave:.02,tint:[.012,.009,.008]}]
 view=new DataView(roots.buffer,roots.byteOffset,roots.length);at=0
 hairs.forEach((total,kind)=>{
  const {thin,vary,bend,wave,tint}=kinds[kind]
  for(let i=0;i<total;i++){
   const length=read()/12000
   q.set(p.x,p.y*.35+.006,p.z-.01).normalize()
   edge.crossVectors(n,q).normalize()
   const width=thin+vary*random(),curl=(random()-.5)*2*wave,warm=kind===0&&random()<.22?1.9:1
   const lit=(kind<2?.55+.75*random():.6+.7*random())*warm,first=count
   for(let j=0;j<3;j++){
    const t=j/2
    c.copy(p).addScaledVector(n,t*length).addScaledVector(q,-bend*length*t*t).addScaledVector(edge,curl*length*sin(t*4))
    for(const s of [-1,1]){
     u.copy(c).addScaledVector(edge,width*(1-.8*t*t)*s);w.copy(q).addScaledVector(edge,.7*s).normalize()
     vertex(u,w,tint[0]*lit,tint[1]*lit,tint[2]*lit)
    }
    if(j){const m=first+2*j;face(m-2,m-1,m);face(m-1,m+1,m)}
   }
  }
 })
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.BufferAttribute(pos,3))
 g.setAttribute('normal',new T.BufferAttribute(nor,3))
 g.setAttribute('color',new T.BufferAttribute(color,3))
 g.setIndex(new T.BufferAttribute(index,1))
 return g
}

// Fill a material slot once its image has been decoded.
function paint(mat,slot,source){
 if(typeof Image==='undefined')return
 const map=new T.Texture(),image=new Image()
 if(slot==='map')map.colorSpace=T.SRGBColorSpace
 map.anisotropy=4
 const url=typeof source==='string'?source:URL.createObjectURL(new Blob([source],{type:'image/webp'}))
 image.onload=()=>{
  map.image=image;map.needsUpdate=true;mat[slot]=map;mat.needsUpdate=true
  if(url!==source)URL.revokeObjectURL(url)
 }
 image.src=url
}
const glasses=[]

// `faces` lists the triangles every head shares, `irises` the eye pictures.
export function lookalike({faces,irises},pack){
 const head=new T.Group(),raw=pack.block('face')
 const whole=mesh(points(raw,0,raw.length/6,.0001),shorts(faces,0,faces.length/2))
 const face=subset(whole,0,FACE,wrap,true)
 const eyes=EYES.map(([from,to])=>{
  const {position}=whole.attributes,box=new T.Box3(),v=new T.Vector3()
  for(let i=from;i<to;i++)box.expandByPoint(v.fromBufferAttribute(position,i))
  const m=box.getCenter(new T.Vector3())
  return subset(whole,from,to,(x,y)=>[(x-m.x)/.026+.5,(y-m.y)/.026+.5])
 })
 whole.dispose()
 const add=(g,m,shadow,name='')=>{const o=new T.Mesh(g,m);o.castShadow=shadow;o.name=name;head.add(o)}
 const flesh=new T.MeshStandardMaterial({color:0xffffff,roughness:.56,bumpScale:1.4,side:T.DoubleSide})
 // Brings the painted face to the tone of the neck and arms.
 if(pack.painted){const to=linear(pack.skin),from=linear(pack.painted);flesh.color.setRGB(...to.map((v,i)=>v/from[i]))}
 // Players marked fine have hair of strands and skin that light enters.
 if(pack.fine){flesh.roughness=.6;faceSkin(flesh)}
 paint(flesh,'map',pack.block('skin'));paint(flesh,'bumpMap',pack.block('relief'))
 add(face,flesh,true)
 // The sculpted eyeballs face inwards.
 if(!glasses[pack.eye]){
  glasses[pack.eye]=new T.MeshStandardMaterial({roughness:.16,side:T.BackSide})
  paint(glasses[pack.eye],'map',irises[pack.eye])
 }
 for(const g of eyes)add(g,glasses[pack.eye],false)
 // A dark underlayer closes the gaps between locks.
 const [n,count]=pack.shell
 if(n){
  const bytes=pack.block('shell'),under=mesh(points(bytes,2*count,n,.0001),shorts(bytes,0,count))
  add(under,new T.MeshStandardMaterial({color:new T.Color().setRGB(...linear(pack.hair).map(v=>v*.42)),roughness:1,side:T.DoubleSide}),false,'hair')
 }
 // Tightly coiled hair scatters light, so it gets no shine at all.
 const strands={vertexColors:true,side:T.DoubleSide}
 if(pack.fine)add(growStrands(pack),hairLight(new T.MeshStandardMaterial({...strands,roughness:.9}),pack.gloss>.9?.25:1),true,'hair')
 else add(growHair(pack),pack.gloss>.9?new T.MeshLambertMaterial(strands):new T.MeshStandardMaterial({...strands,roughness:pack.gloss}),true,'hair')
 const [m,corners]=pack.extra
 if(m){
  const bytes=pack.block('extra'),tones=bytes.subarray(2*corners+6*m,2*corners+9*m)
  const worn=mesh(points(bytes,2*corners,m,1e-5),shorts(bytes,0,corners),Float32Array.from(tones,v=>(v/255)**2.2))
  add(worn,new T.MeshStandardMaterial({vertexColors:true,roughness:.8,side:T.DoubleSide}),true)
 }
 return head
}
