import * as T from 'three'

// Sanserif-Corps.blend. Joint anchors and skin weights come from the same
// Blender armature in both the dressing room and the match renderer.
export function readRig(bytes){
 const data=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength)
 const n=data.getUint32(4,true),count=data.getUint32(8,true),nb=data.getUint32(12,true)
 if(data.getUint32(0,false)!==0x53464342||nb!==17||16+8*nb+n*16+count*2!==bytes.length)throw Error('Corps 3D incomplet')
 const joints=[],surface=new Uint8Array(n),shade=new Float32Array(n)
 let k=16
 for(let i=0;i<nb;i++,k+=8){
  const [x,y,z,parent]=[0,2,4,6].map(j=>data.getInt16(k+j,true))
  joints.push({parent,position:new T.Vector3(x*.001,y*.001,z*.001)})
 }
 const position=new Float32Array(3*n),uv=new Float32Array(2*n)
 const index=new Uint16Array(n*4),weight=new Float32Array(n*4)
 for(let i=0;i<n;i++,k+=16){
  for(let j=0;j<3;j++)position[3*i+j]=data.getInt16(k+j*2,true)*.0001
  surface[i]=bytes[k+13];shade[i]=bytes[k+14]/160
  // The unprinted parts use the neutral white corner of the cloth atlas.
  uv[2*i]=surface[i]?.008:data.getUint16(k+6,true)/65535
  uv[2*i+1]=surface[i]?.986:data.getUint16(k+8,true)/65535
  index[i*4]=bytes[k+10];index[i*4+1]=bytes[k+11]
  weight[i*4]=bytes[k+12]/255;weight[i*4+1]=1-weight[i*4]
 }
 const geometry=new T.BufferGeometry()
 for(const [name,values,size] of [['position',position,3],['uv',uv,2],['skinIndex',index,4],['skinWeight',weight,4]]){
  geometry.setAttribute(name,new T.BufferAttribute(values,size))
 }
 geometry.setIndex(new T.BufferAttribute(new Uint16Array(bytes.buffer,k+bytes.byteOffset,count),1))
 geometry.computeVertexNormals()
 return {geometry,joints,shade,surface}
}

export function createBody(rig,map){
 const {geometry,joints,shade,surface}=rig
 const g=new T.BufferGeometry()
 for(const key in geometry.attributes)g.setAttribute(key,geometry.attributes[key])
 g.setIndex(geometry.index)
 const color=new T.BufferAttribute(new Float32Array(surface.length*3),3)
 g.setAttribute('color',color)
 const material=new T.MeshStandardMaterial({map,roughness:.83,vertexColors:true,side:T.DoubleSide})
 const body=new T.SkinnedMesh(g,material),bones=[]
 for(const {parent,position} of joints){
  const b=new T.Bone()
  b.position.copy(position)
  if(parent>=0)b.position.sub(joints[parent].position)
  ;(parent<0?body:bones[parent]).add(b)
  bones.push(b)
 }
 body.bind(new T.Skeleton(bones))
 body.castShadow=true
 // Fixed conservative bounds avoid CPU skinning for visibility checks.
 body.boundingSphere=new T.Sphere(new T.Vector3(0,0,0),1.65)
 function paint(colors,neckShade=0){
  const palette=colors.map(c=>new T.Color(c))
  surface.forEach((slot,i)=>{
   const c=palette[slot]
   let q=shade[i]
   if(neckShade&&slot===1){
    // Soft occlusion where the neck meets the underside of the jaw.
    const y=geometry.attributes.position.getY(i)
    q*=1-neckShade*T.MathUtils.smoothstep(y,.541,.62)
   }
   color.setXYZ(i,q*c.r,q*c.g,q*c.b)
  })
  color.needsUpdate=true
 }
 // Widen the bare neck above the collar. The shared mesh is left untouched.
 function neck(girth=1){
  if(girth===1){g.setAttribute('position',geometry.attributes.position);return}
  const position=geometry.attributes.position.clone()
  surface.forEach((slot,i)=>{
   const y=position.getY(i)
   if(slot!==1||y<.5||Math.abs(position.getX(i))>.1)return
   const k=1+(girth-1)*T.MathUtils.smoothstep(y,.5,.57)
   position.setX(i,position.getX(i)*k);position.setZ(i,position.getZ(i)*k)
  })
  g.setAttribute('position',position)
 }
 return {body,bones,paint,neck}
}
