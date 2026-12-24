import {linear} from './lookalike.js'
import * as T from 'three'
const {PI,cos,sin}=Math,max0=x=>Math.max(0,x)
// All hair of one head as a single mesh with vertex colours. Sizes are known
// in advance, so the arrays are filled in place.
// MOST is what all the hair of one head may cost, in triangles.
const TUBE=4,MOST=155000
export function growStrands(pack){
 const {locks,hairs,round}=pack,sweeps=pack.block('locks'),roots=pack.block('hairs')
 const total=locks.reduce((s,[n])=>s+n,0)
 // Every lock is a bundle of loose strands over a slim dark core.
 // Heads with very many short locks get simpler ones, and fewer strands in
 // each are drawn a little wider.
 const STEPS=total>1000?4:7,left=MOST-4*hairs.reduce((s,n)=>s+n,0)-total*(STEPS-1)*2*TUBE
 const strands=Math.max(3,Math.min(33,Math.floor(left/Math.max(1,total)/(STEPS-1)/2))),fuller=Math.min(1.6,Math.sqrt(33/strands))
 let vertices=0,corners=0
 for(const [n] of locks){vertices+=n*STEPS*(TUBE+2*strands);corners+=n*(STEPS-1)*6*(TUBE+strands)}
 for(const n of hairs){vertices+=n*6;corners+=n*12}
 const pos=new Float32Array(vertices*3),nor=new Float32Array(vertices*3),color=new Float32Array(vertices*3),along=new Float32Array(vertices*3)
 const index=new Uint32Array(corners)
 let count=0,corner=0,seed=1305
 const random=()=>((seed=seed*16807%2147483647)/2147483647)
 const vec=()=>new T.Vector3(),p=vec(),n=vec(),a=vec(),b=vec(),c=vec(),q=vec(),u=vec(),w=vec(),edge=vec(),middle=new T.Vector3(0,.02,-.01)
 const vertex=(at,out,way,r,g,bl)=>{
  const i=3*count++
  pos[i]=at.x;pos[i+1]=at.y;pos[i+2]=at.z
  nor[i]=out.x;nor[i+1]=out.y;nor[i+2]=out.z
  along[i]=way.x;along[i+1]=way.y;along[i+2]=way.z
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
 // the head and half the width.
 for(const [lots,K] of locks){
  const line=[...Array(K)].map(()=>({p:vec(),n:vec(),size:0}))
  const frame=[...Array(STEPS)].map(()=>({p:vec(),n:vec(),a:vec(),b:vec(),u:vec(),size:0}))
  for(let i=0;i<lots;i++){
   for(const s of line){s.size=read()/20000;s.p.copy(p);s.n.copy(n)}
   frame.forEach((f,j)=>{
    const t=j/(STEPS-1)*(K-1),k=Math.min(K-2,Math.floor(t)),m=t-k
    f.p.lerpVectors(line[k].p,line[k+1].p,m);f.n.lerpVectors(line[k].n,line[k+1].n,m).normalize();f.size=line[k].size+(line[k+1].size-line[k].size)*m
   })
   frame.forEach((f,j)=>{
    f.u.subVectors(frame[Math.min(j+1,STEPS-1)].p,frame[Math.max(j-1,0)].p).normalize()
    f.a.crossVectors(f.u,f.n).normalize();f.b.crossVectors(f.a,f.u).normalize()
   })
   const tone=1.05+.45*random(),grey=random()<pack.grey?.55+.4*random():0
   const widest=Math.max(...frame.map(f=>f.size))
   const shade=(j,lit)=>{
    const mix=max0((j/(STEPS-1)-pack.tipFrom)/(1-pack.tipFrom))
    return base.map((v,k)=>((v+(tip[k]-v)*mix)*(1-grey)+ash[k]*grey)*lit)
   }
   let first=count
   frame.forEach((f,j)=>{
    const rgb=shade(j,.42)
    for(let k=0;k<TUBE;k++){
     const h=k/TUBE*2*PI,x=cos(h)*.62,y=sin(h)*.45
     c.copy(f.p).addScaledVector(f.a,x*f.size).addScaledVector(f.b,y*f.size)
     w.copy(f.a).multiplyScalar(x).addScaledVector(f.b,y).normalize()
     vertex(c,w,f.u,...rgb)
     if(j){const m=first+(j-1)*TUBE+k,m2=first+(j-1)*TUBE+(k+1)%TUBE;face(m,m2,m+TUBE);face(m2,m2+TUBE,m+TUBE)}
    }
   })
   const spin=random()*6.28,turns=(random()<.5?-1:1)*(1.4+random()*1.6)
   for(let k=0;k<strands;k++){
    // Its place in the bundle, some way out and most often on the outside.
    const h=random()*2*PI,r=Math.sqrt(random()),x0=cos(h)*r,y0=sin(h)*r
    const loose=random()<.12?1.5+random():1,wide=(.00022+.00026*random())*(widest>.004?1.25:1)*fuller,lit=tone*(.62+.55*random()),end=.72+.28*random()
    first=count
    for(let j=0;j<STEPS;j++){
     const t=j/(STEPS-1),s=t*end*(STEPS-1),i0=Math.min(STEPS-2,Math.floor(s)),m=s-i0,f=frame[i0],g=frame[i0+1]
     const size=(f.size+(g.size-f.size)*m)*.35+widest*.75*Math.min(1,t*3+.35)*(1-.45*t)
     const curl=spin+turns*t*3.1,wob=.34*Math.min(1,t*2.5)
     const x=(x0*loose+wob*cos(curl)+(random()-.5)*.16)*size,y=(y0*loose*.8+wob*sin(curl)+(random()-.5)*.16)*size
     c.lerpVectors(f.p,g.p,m).addScaledVector(f.a,x).addScaledVector(f.b,y)
     // Lit as part of the whole head of hair, and a little as its own lock.
     w.copy(c).sub(middle).normalize().multiplyScalar(.75).addScaledVector(f.b,.45+.5*y0).addScaledVector(f.a,.55*x0).normalize()
     const deep=.5+.5*Math.min(1,max0(y0*.5+.62)),rgb=shade(j,lit*deep*(j?1:.6))
     const half=wide*(1-.65*t*t)
     q.crossVectors(f.u,w).normalize()
     for(const e of [-1,1]){u.copy(c).addScaledVector(q,half*e);vertex(u,w,f.u,...rgb)}
     if(j){const m=first+2*j;face(m-2,m-1,m);face(m-1,m+1,m)}
    }
   }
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
   const width=thin+vary*random(),curl=(random()-.5)*2*wave,warm=kind===0&&random()<.15?1.6:1
   const lit=(kind<2?.55+.75*random():.6+.7*random())*warm,first=count
   for(let j=0;j<3;j++){
    const t=j/2
    c.copy(p).addScaledVector(n,t*length).addScaledVector(q,-bend*length*t*t).addScaledVector(edge,curl*length*sin(t*4))
    b.copy(n).addScaledVector(q,-2*bend*t).normalize()
    for(const s of [-1,1]){
     u.copy(c).addScaledVector(edge,width*(1-.8*t*t)*s);w.copy(q).addScaledVector(edge,.45*s).normalize()
     vertex(u,w,b,tint[0]*lit,tint[1]*lit,tint[2]*lit)
    }
    if(j){const m=first+2*j;face(m-2,m-1,m);face(m-1,m+1,m)}
   }
  }
 })
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.BufferAttribute(pos,3))
 g.setAttribute('normal',new T.BufferAttribute(nor,3))
 g.setAttribute('color',new T.BufferAttribute(color,3))
 g.setAttribute('along',new T.BufferAttribute(along,3))
 g.setIndex(new T.BufferAttribute(index,1))
 return g
}
