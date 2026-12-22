import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {detailing} from './hair.js'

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
export function headGeometry(f,bytes,weiss){
 const g=readMesh(bytes,f.id)
 const cut=f.id===13&&weiss?readMesh(weiss,0):detailing(f)
 return cut?mergeGeometries([g,cut]):g
}
export function heads(bytes,weiss){
 const cache=new Map(),mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.77,side:T.DoubleSide})
 return f=>{
  if(!cache.has(f.id)){
   const head=new T.Mesh(headGeometry(f,bytes,weiss),mat)
   head.castShadow=true
   cache.set(f.id,head)
  }
  return cache.get(f.id).clone()
 }
}
