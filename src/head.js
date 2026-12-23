import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {detailing} from './hair.js'
import {lookalike} from './lookalike.js'

// Blender export. All 32 sculpts use the same triangle order. Each includes
// the orbital sockets, eyes, brows, lips and vertex-painted skin. No photo UVs.
function readMesh(bytes,id){
 const {buffer,byteOffset}=bytes
 const [vertices,count]=new Uint32Array(buffer,byteOffset,2)
 const start=8+2*count+9*vertices*id
 if(start+vertices*9>bytes.length)throw Error('Modèle incomplet')
 const positions=new Int16Array(buffer.slice(byteOffset+start,byteOffset+start+6*vertices))
 const colors=bytes.subarray(start+6*vertices,start+9*vertices)
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.BufferAttribute(Float32Array.from(positions,x=>x*.0001),3))
 g.setAttribute('color',new T.BufferAttribute(Float32Array.from(colors,x=>(x/255)**2),3))
 g.setIndex(new T.BufferAttribute(new Uint16Array(buffer,byteOffset+8,count),1))
 g.computeVertexNormals()
 return g
}
// One indexed Blender mesh per player. Keep records aligned and decode
// only the models actually needed by a match or the dressing room.
export function readDetails(bytes,weiss){
 const details=new Map(weiss?[[13,weiss]]:[])
 const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.length)
 let offset=0
 while(offset<bytes.length){
  if(offset+12>bytes.length)throw Error('Détails incomplets')
  const id=view.getUint32(offset,true),n=view.getUint32(offset+4,true),count=view.getUint32(offset+8,true)
  const end=offset+12+count*2+n*9
  if(!n||!count||count%3||n>65535||end>bytes.length||details.has(id)||id>31)throw Error('Détails invalides')
  details.set(id,bytes.subarray(offset+4,end))
  offset=Math.ceil(end/4)*4
 }
 return details
}
export function headGeometry(f,bytes,details){
 const g=readMesh(bytes,f.id)
 const detail=details.get(f.id)
 const cut=detail?readMesh(detail,0):detailing(f)
 return cut?mergeGeometries([g,cut]):g
}
export function heads(bytes,details,distant,likenesses={}){
 const cache=new Map(),mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.77,side:T.DoubleSide})
 return (f,wide=false)=>{
  const key=f.id+(wide?32:0)
  if(!cache.has(key)){
   if(!wide&&likenesses[f.id]){
    cache.set(key,lookalike(readMesh(bytes,f.id),readMesh(details.get(f.id),0),likenesses[f.id]))
    return cache.get(key).clone()
   }
   const g=wide?readMesh(distant.get(f.id),0):headGeometry(f,bytes,details)
   const head=new T.Mesh(g,mat)
   head.castShadow=true
   cache.set(key,head)
  }
  return cache.get(key).clone()
 }
}
