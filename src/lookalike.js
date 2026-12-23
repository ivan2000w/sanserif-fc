import * as T from 'three'

// Close-up head for a player with a fitted likeness. The face reuses the
// player's record in heads.sfc and adds a painted skin texture, glossy eyes
// and curls grown from root points. Far views keep the light shared mesh.
const FACE=11813,EYES=[[11987,12770],[12944,13727]]
const {sin,cos,abs,PI,sqrt}=Math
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

// Each root holds a position, a direction and the depth of hair above it.
// Curls are small domed cards showing a painted clump, laid in layers from
// dark to light. Beard hairs are short bent ribbons along the jaw.
export function growHair(bytes){
 const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.length)
 const curls=view.getUint32(0,true),whiskers=view.getUint32(4,true)
 if(bytes.length!==8+(curls+whiskers)*10)throw Error('Coiffure incomplète')
 let seed=1305
 const random=()=>((seed=seed*16807%2147483647)/2147483647)
 const pos=[],nor=[],uv=[],color=[],index=[]
 const v=()=>new T.Vector3(),p=v(),n=v(),a=v(),b=v(),c=v(),q=v(),u=v(),w=v(),face=v(),down=new T.Vector3(0,-1,0)
 const point=(s,t,lit,warm)=>{
  pos.push(c.x,c.y,c.z);q.normalize();nor.push(q.x,q.y,q.z);uv.push(s,t)
  color.push(.205*lit*(1+.2*warm),.150*lit*(1+.06*warm),.122*lit)
 }
 for(let i=0;i<curls+whiskers;i++){
  const at=8+i*10,first=pos.length/3
  p.set(view.getInt16(at,true),view.getInt16(at+2,true),view.getInt16(at+4,true)).multiplyScalar(1e-5)
  n.set(view.getInt8(at+6),view.getInt8(at+7),view.getInt8(at+8)).normalize()
  const deep=view.getUint8(at+9)/8000,warm=random()
  a.crossVectors(n,down).normalize();b.crossVectors(a,n)
  if(i<curls){
   const layer=sqrt(random()),spin=random()*2*PI,size=.0085+random()*.006
   // Tilt the card so that curls also break the outline of the hair.
   const lean=(random()-.5)*2.1*layer
   u.copy(a).multiplyScalar(cos(spin)).addScaledVector(b,sin(spin))
   w.crossVectors(n,u)
   face.copy(n).multiplyScalar(cos(lean)).addScaledVector(w,sin(lean))
   w.crossVectors(face,u)
   const tile=random()*4|0,tx=(tile&1)/2,ty=(tile>>1)/2,rise=.0015+layer*Math.max(0,deep-.004)
   // Curls at the front fall over the hairline.
   const fall=p.z>.07&&p.y>.03?.008*layer:0
   const lit=(.28+.85*layer**1.6)*(.8+.4*random())
   for(let j=0;j<3;j++)for(let k=0;k<3;k++){
    const s=j-1,t=k-1,dome=.0045*(1-.5*(s*s+t*t))
    c.copy(p).addScaledVector(n,rise).addScaledVector(face,dome).addScaledVector(u,s*size).addScaledVector(w,t*size)
    c.y-=fall
    q.copy(n).addScaledVector(face,.35).addScaledVector(u,s*.45).addScaledVector(w,t*.45)
    point(tx+j/4,ty+k/4,lit,warm)
    if(j&&k){const m=first+j*3+k;index.push(m-4,m-1,m,m-4,m,m-3)}
   }
   // Every other clump lets a few loose ringlets escape its surface.
   if(layer>.45)for(let r=0;r<2;r++){
    const from=pos.length/3,turn=(random()<.5?-1:1)*(4+random()*6),coil=.0016+random()*.0028,start=random()*6.28
    const shift=(random()-.5)*size*1.5,run=.007+random()*.011,thin=.00016+random()*.00022
    for(let j=0;j<=9;j++){
     const t=j/9,h=start+turn*t
     c.copy(p).addScaledVector(n,rise+.0035+coil*sin(h)+.004*t).addScaledVector(u,shift+coil*cos(h)).addScaledVector(w,(t-.5)*run)
     c.y-=fall
     q.copy(n).addScaledVector(u,.4*cos(h))
     const x=c.clone(),normal=q.clone()
     for(const s of [-1,1]){
      c.copy(x).addScaledVector(w,s*thin).addScaledVector(n,s*thin);q.copy(normal)
      point(.25+s*.02,.25,lit*.8,warm)
     }
     if(j){const m=from+2*j;index.push(m-2,m-1,m,m-1,m+1,m)}
    }
   }
  }else{
   u.copy(b).multiplyScalar(.9).addScaledVector(a,(random()-.5)*.9).addScaledVector(n,.3).normalize()
   w.crossVectors(u,n).normalize()
   const size=.0007+random()*.0008,length=.0035+.004*random(),lit=.32+.4*random()
   for(let j=0;j<3;j++)for(const s of [-1,1]){
    const t=j/2
    c.copy(p).addScaledVector(u,t*length).addScaledVector(n,-.0011*t*t+.0002).addScaledVector(w,s*size*(1-.7*t))
    q.copy(n)
    point(.25+s*.02,.25+t*.03,lit,warm)
    if(j&&s>0){const m=first+2*j;index.push(m-2,m-1,m,m-1,m+1,m)}
   }
  }
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 g.setAttribute('normal',new T.Float32BufferAttribute(nor,3))
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 g.setAttribute('color',new T.Float32BufferAttribute(color,3))
 g.setIndex(index)
 return g
}

function picture(url,fallback){
 const map=new T.Texture(),mat=fallback
 map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
 const image=new Image()
 image.onload=()=>{map.image=image;map.needsUpdate=true;mat.map=map;mat.visible=true;mat.needsUpdate=true}
 image.src=url
 return mat
}

export function lookalike(mesh,shell,{skin,eye,strands,curls}){
 const head=new T.Group()
 const face=subset(mesh,0,FACE,wrap,true)
 const eyes=EYES.map(([from,to])=>{
  const {position}=mesh.attributes,box=new T.Box3(),v=new T.Vector3()
  for(let i=from;i<to;i++)box.expandByPoint(v.fromBufferAttribute(position,i))
  const m=box.getCenter(new T.Vector3())
  return subset(mesh,from,to,(x,y)=>[(x-m.x)/.026+.5,(y-m.y)/.026+.5])
 })
 const add=(g,m,shadow)=>{const o=new T.Mesh(g,m);o.castShadow=shadow;head.add(o)}
 add(face,picture(skin,new T.MeshStandardMaterial({roughness:.62,side:T.DoubleSide})),true)
 // The sculpted eyeballs face inwards.
 const glass=picture(eye,new T.MeshStandardMaterial({roughness:.16,side:T.BackSide}))
 for(const g of eyes)add(g,glass,false)
 // A dark underlayer closes the gaps between curls.
 const under=shell.clone(),at=under.attributes.position
 for(let i=0;i<at.count;i++){
  const y=at.getY(i),k=y>.09?.95:.9
  at.setXYZ(i,at.getX(i)*k,.018+(y-.018)*k,at.getZ(i)*k)
 }
 add(under,new T.MeshStandardMaterial({color:0x120d0b,roughness:1,side:T.DoubleSide}),false)
 // Hidden until the strand texture arrives, so no solid ribbons flash up.
 add(growHair(curls),picture(strands,new T.MeshStandardMaterial({vertexColors:true,roughness:.9,side:T.DoubleSide,alphaTest:.5,visible:false})),true)
 return head
}
