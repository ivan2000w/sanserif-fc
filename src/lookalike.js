import * as T from 'three'

// Close-up head for a player with a fitted likeness. The face reuses the
// player's sculpt in heads.sfc and adds painted skin with its own relief, glossy
// eyes, and hair grown strand by strand from root points. No photo is used. Far views keep the light shared mesh.
const FACE=11813,EYES=[[11987,12770],[12944,13727]]
const {sin,cos,abs,PI,sqrt}=Math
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

// Every hair is its own piece of geometry. A root holds a position, a
// direction and a size: the depth of hair above it for the curls on the head,
// the length for beard, eyebrows and lashes.
export function growHair(bytes){
 const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.length)
 const counts=[0,4,8,12].map(k=>view.getUint32(k,true)),total=counts.reduce((a,b)=>a+b)
 if(bytes.length!==16+total*10)throw Error('Coiffure incomplète')
 let seed=1305
 const random=()=>((seed=seed*16807%2147483647)/2147483647)
 const pos=[],nor=[],color=[],index=[]
 const v=()=>new T.Vector3(),p=v(),n=v(),a=v(),b=v(),c=v(),q=v(),u=v(),w=v(),edge=v(),down=new T.Vector3(0,-1,0)
 // One cross-section of a flat, tapering hair. Its two edges carry normals
 // that lean apart, so it catches the light like a round strand.
 const section=(width,first,rgb)=>{
  for(const s of [-1,1]){
   pos.push(c.x+edge.x*width*s,c.y+edge.y*width*s,c.z+edge.z*width*s)
   w.copy(q).addScaledVector(edge,.7*s).normalize();nor.push(w.x,w.y,w.z)
   color.push(...rgb)
  }
  if(!first){const m=pos.length/3-2;index.push(m-2,m-1,m,m-1,m+1,m)}
 }
 let at=16
 const read=()=>{
  p.set(view.getInt16(at,true),view.getInt16(at+2,true),view.getInt16(at+4,true)).multiplyScalar(1e-5)
  n.set(view.getInt8(at+6),view.getInt8(at+7),view.getInt8(at+8)).normalize()
  at+=10
  return view.getUint8(at-1)
 }
 // Curls: each root grows a lock of ringlets that wind together.
 for(let i=0;i<counts[0];i++){
  const deep=read()/8000,layer=sqrt(random()),spin=random()*2*PI
  a.crossVectors(n,down).normalize();b.crossVectors(a,n)
  u.copy(a).multiplyScalar(cos(spin)).addScaledVector(b,sin(spin)*.7+.5).normalize()
  const side=v().crossVectors(n,u).normalize()
  const coil=.0034+random()*.0024,turns=(random()<.5?-1:1)*(4.5+random()*3.5),start=random()*2*PI
  const run=.011+random()*.011,rise=.001+layer*Math.max(0,deep-.003),warm=random()
  // Curls at the front fall over the hairline.
  const fall=p.z>.07&&p.y>.03?.008*layer:0
  for(let r=0;r<4;r++){
   const shift=(random()-.5)*.0040,out=(random()-.5)*.0036,phase=start+(random()-.5)*.8,wide=coil*(.8+.5*random())
   const thick=.00034+random()*.00042,lit=(.30+.85*layer**1.5)*(.65+.7*random())
   for(let j=0;j<=7;j++){
    const t=j/7,h=phase+turns*t
    c.copy(p).addScaledVector(n,rise+out+wide*sin(h)).addScaledVector(side,shift+wide*cos(h)).addScaledVector(u,(t-.4)*run)
    c.y-=fall+.003*t*t
    q.copy(n).multiplyScalar(.75).addScaledVector(n,.45*sin(h)).addScaledVector(side,.45*cos(h)).normalize()
    edge.copy(u).addScaledVector(side,.35*sin(h)).normalize()
    const k=lit*(.75+.45*max0(sin(h)))
    section(thick*(j===7?.25:1-.35*t),!j,[(.050+.018*warm)*k,(.033+.006*warm)*k,.0245*k])
   }
  }
 }
 // Beard, eyebrows, lashes: tapered hairs that bend back towards the skin.
 const kinds=[,{thin:.00022,vary:.00014,bend:.36,wave:.16},{thin:.00016,vary:.0001,bend:.24,wave:.05},{thin:.00013,vary:.00004,bend:-.35,wave:.02}]
 for(let kind=1;kind<4;kind++){
  const {thin,vary,bend,wave}=kinds[kind]
  for(let i=0;i<counts[kind];i++){
   const length=read()/25000
   // Away from the middle of the head.
   q.set(p.x,p.y*.35+.006,p.z-.01).normalize()
   edge.crossVectors(n,q).normalize()
   const width=thin+vary*random(),curl=(random()-.5)*2*wave,warm=kind===1&&random()<.22?1:0
   const lit=kind===1?.25+.55*random():.3+.35*random(),out=q.clone()
   const rgb=[(.026+.050*warm)*lit,(.0165+.017*warm)*lit,(.0125+.006*warm)*lit]
   for(let j=0;j<3;j++){
    const t=j/2
    c.copy(p).addScaledVector(n,t*length).addScaledVector(out,-bend*length*t*t).addScaledVector(edge,curl*length*sin(t*4))
    section(width*(1-.8*t*t),!j,rgb)
   }
  }
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 g.setAttribute('normal',new T.Float32BufferAttribute(nor,3))
 g.setAttribute('color',new T.Float32BufferAttribute(color,3))
 g.setIndex(index)
 return g
}

// Fill a material slot once its image has been decoded.
function paint(mat,slot,url){
 const map=new T.Texture(),image=new Image()
 if(slot==='map')map.colorSpace=T.SRGBColorSpace
 map.anisotropy=4
 image.onload=()=>{map.image=image;map.needsUpdate=true;mat[slot]=map;mat.needsUpdate=true}
 image.src=url
}

export function lookalike(mesh,shell,{skin,relief,eye,hair}){
 const head=new T.Group()
 const face=subset(mesh,0,FACE,wrap,true)
 const eyes=EYES.map(([from,to])=>{
  const {position}=mesh.attributes,box=new T.Box3(),v=new T.Vector3()
  for(let i=from;i<to;i++)box.expandByPoint(v.fromBufferAttribute(position,i))
  const m=box.getCenter(new T.Vector3())
  return subset(mesh,from,to,(x,y)=>[(x-m.x)/.026+.5,(y-m.y)/.026+.5])
 })
 const add=(g,m,shadow,name='')=>{const o=new T.Mesh(g,m);o.castShadow=shadow;o.name=name;head.add(o)}
 const flesh=new T.MeshStandardMaterial({color:0xffffff,roughness:.56,bumpScale:1.4,side:T.DoubleSide})
 paint(flesh,'map',skin);paint(flesh,'bumpMap',relief)
 add(face,flesh,true)
 // The sculpted eyeballs face inwards.
 const glass=new T.MeshStandardMaterial({roughness:.16,side:T.BackSide})
 paint(glass,'map',eye)
 for(const g of eyes)add(g,glass,false)
 // A dark underlayer closes the gaps between curls.
 const under=shell.clone(),at=under.attributes.position
 for(let i=0;i<at.count;i++){
  const y=at.getY(i),k=y>.09?.86:.84
  at.setXYZ(i,at.getX(i)*k,.018+(y-.018)*k,at.getZ(i)*k)
 }
 add(under,new T.MeshStandardMaterial({color:0x120d0b,roughness:1,side:T.DoubleSide}),false,'hair')
 add(growHair(hair),new T.MeshStandardMaterial({vertexColors:true,roughness:.52,side:T.DoubleSide}),true,'hair')
 return head
}
