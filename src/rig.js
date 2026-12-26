import * as T from 'three'
import {clenched} from './fist.js'
import {clothOf,wearCloth} from './cloth.js'

// Body and kit from tools/body. The bare anatomy is the MakeHuman base mesh
// (CC0); the shirt and shorts are smooth solids drawn round it.
// Records carry four bone weights and the normals of the full-resolution
// folds, so a light mesh keeps the shading of the heavy one.
export function readRig(bytes){
 const data=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength)
 const n=data.getUint32(4,true),count=data.getUint32(8,true),nb=data.getUint32(12,true)
 if(data.getUint32(0,false)!==0x53464332||nb!==17||20+8*nb+n*24+count*2!==bytes.length)throw Error('Corps 3D incomplet')
 // The mesh was made with the arms held out by this angle. See createBody.
 const spread=data.getUint32(16,true)*.0001
 const joints=[],surface=new Uint8Array(n),shade=new Float32Array(n)
 let k=20
 for(let i=0;i<nb;i++,k+=8){
  const [x,y,z,parent]=[0,2,4,6].map(j=>data.getInt16(k+j,true))
  joints.push({parent,position:new T.Vector3(x*.001,y*.001,z*.001)})
 }
 const position=new Float32Array(3*n),normal=new Float32Array(3*n),uv=new Float32Array(2*n)
 const index=new Uint8Array(n*4),weight=new Float32Array(n*4)
 for(let i=0;i<n;i++,k+=24){
  for(let j=0;j<3;j++){
   position[3*i+j]=data.getInt16(k+j*2,true)*.0001
   normal[3*i+j]=data.getInt8(k+10+j)/127
  }
  uv[2*i]=data.getUint16(k+6,true)/65535;uv[2*i+1]=data.getUint16(k+8,true)/65535
  surface[i]=bytes[k+13]
  for(let j=0;j<4;j++){index[i*4+j]=bytes[k+14+j];weight[i*4+j]=bytes[k+18+j]/255}
  shade[i]=bytes[k+22]/160
 }
 const geometry=new T.BufferGeometry()
 for(const [name,values,size] of [['position',position,3],['normal',normal,3],['uv',uv,2],['skinIndex',index,4],['skinWeight',weight,4]]){
  geometry.setAttribute(name,new T.BufferAttribute(values,size))
 }
 geometry.setIndex(new T.BufferAttribute(Uint16Array.from({length:count},(_,i)=>data.getUint16(k+2*i,true)),1))
 return {geometry,joints,shade,surface,spread}
}
// Bodies bend and heads do not. With one shadow material for both, the
// renderer would set it up anew for every single body and head.
const skinDepth=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking})

// Each player owns its colours. The rest of the mesh is shared by the team.
function skin({geometry,shade,surface}){
 const g=new T.BufferGeometry()
 for(const key in geometry.attributes)g.setAttribute(key,geometry.attributes[key])
 g.setIndex(geometry.index)
 const color=new T.BufferAttribute(new Float32Array(surface.length*3),3)
 g.setAttribute('color',color)
 return {g,color,geometry,shade,surface}
}
// far is an optional light mesh on the same bones, for pitch-wide cameras.
export function createBody(rig,map,far){
 const {joints,spread}=rig,near=skin(rig),distant=far?skin(far):near
 const g=near.g
 // The TV mesh needs the same fabric IDs as the close-up mesh.
 for(const item of [near,distant])item.g.setAttribute('cloth',clothOf(item.geometry,item.surface))
 const kit={value:new T.Vector2()},motion={value:new T.Vector4(0,0,0,0)},flesh={value:0},material=wearCloth(new T.MeshStandardMaterial({map:map||null,roughness:.83,vertexColors:true,side:T.DoubleSide}),flesh,motion,kit)
 const body=new T.SkinnedMesh(g,material),bones=[]
 body.customDepthMaterial=skinDepth
 for(const {parent,position} of joints){
  const b=new T.Bone()
  b.position.copy(position)
  if(parent>=0)b.position.sub(joints[parent].position)
  ;(parent<0?body:bones[parent]).add(b)
  bones.push(b)
 }
 // Bind with the arms out as modelled, then let them hang. Shoulders bend
 // half as far to reach overhead, which keeps their volume.
 bones[5].rotation.z=-spread;bones[11].rotation.z=spread
 body.updateMatrixWorld(true)
 body.bind(new T.Skeleton(bones))
 bones[5].rotation.z=bones[11].rotation.z=0
 body.castShadow=true
 // Fixed conservative bounds avoid CPU skinning for visibility checks.
 body.boundingSphere=new T.Sphere(new T.Vector3(0,0,0),1.65)
 // `clothe` can give a vertex another colour slot, for long sleeves and trousers.
 function paint(colors,neckShade=0,clothe=null){
  kit.value.x=+(colors[9]===colors[1])
  const palette=colors.map(c=>new T.Color(c))
  for(const {color,geometry,shade,surface} of new Set([near,distant])){
   surface.forEach((slot,i)=>{
    const at=geometry.attributes.position
    const c=palette[clothe?clothe(slot,at.getX(i),at.getY(i)):slot]
    let q=shade[i]
    if(neckShade&&slot===1){
     // Soft occlusion where the neck meets the underside of the jaw.
     const y=geometry.attributes.position.getY(i)
     if(Math.abs(geometry.attributes.position.getX(i))<.12)q*=1-neckShade*T.MathUtils.smoothstep(y,.541,.62)
    }
    color.setXYZ(i,q*c.r,q*c.g,q*c.b)
   })
   color.needsUpdate=true
  }
 }
 // Widen the bare neck above the collar. The shared meshes are left untouched.
 let neckGirth=1
 const widened=(base,surface)=>{
  if(neckGirth===1)return base
  const position=base.clone()
  surface.forEach((slot,i)=>{
   const y=base.getY(i)
   if(slot!==1||y<.5||Math.abs(base.getX(i))>.1)return
   const k=1+(neckGirth-1)*T.MathUtils.smoothstep(y,.5,.57)
   position.setX(i,base.getX(i)*k);position.setZ(i,base.getZ(i)*k)
  })
  return position
 }
 // Fists are only worth it close up, and only once somebody makes one.
 const hands={}
 const handPosition=kind=>widened(rig.hands[kind].position,near.surface)
 function neck(girth=1){
  neckGirth=girth
  for(const {g,geometry,surface} of new Set([near,distant]))g.setAttribute('position',widened(geometry.attributes.position,surface))
  for(const kind in hands)hands[kind].setAttribute('position',handPosition(kind))
 }
 const detail=(wide,fist)=>{
  // Open hands, two fists, or a heart made of both.
  const kind=fist==='heart'?fist:'fist'
  if(fist&&!wide&&!hands[kind]){
   const points=(rig.hands??={})[kind]??=clenched(rig,kind),own=hands[kind]=new T.BufferGeometry()
   for(const key in g.attributes)own.setAttribute(key,points[key]||g.attributes[key])
   own.setAttribute('position',handPosition(kind))
   own.setIndex(g.index)
  }
  body.geometry=wide?distant.g:fist?hands[kind]:near.g
 }
 return {body,bones,paint,neck,detail,kit:kit.value,motion:motion.value,fine:on=>{flesh.value=+!!on}}
}
