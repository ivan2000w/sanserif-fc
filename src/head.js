import {bindFace,fitExpression} from './expression.js'
import {shape,reshape} from './sculpt.js'
import {fill} from './flesh.js'
import * as T from 'three'
import {lookalike,readPack} from './lookalike.js'

// Light heads for pitch views, one indexed mesh per player, in one file.
export function readMesh(bytes){
 const {buffer,byteOffset}=bytes
 const view=new DataView(buffer,byteOffset,bytes.length)
 const vertices=view.getUint32(0,true),count=view.getUint32(4,true),start=8+2*count
 if(start+vertices*9>bytes.length)throw Error('Modèle incomplet')
 const positions=new Float32Array(3*vertices),index=new Uint16Array(count)
 for(let i=0;i<count;i++)index[i]=view.getUint16(8+2*i,true)
 for(let i=0;i<positions.length;i++)positions[i]=view.getInt16(start+2*i,true)*.0001
 const colors=bytes.subarray(start+6*vertices,start+9*vertices)
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.BufferAttribute(positions,3))
 g.setAttribute('color',new T.BufferAttribute(Float32Array.from(colors,x=>(x/255)**2),3))
 g.setIndex(new T.BufferAttribute(index,1))
 g.computeVertexNormals()
 return g
}
export function readDistant(bytes){
 const all=new Map(),view=new DataView(bytes.buffer,bytes.byteOffset,bytes.length)
 let offset=0
 while(offset<bytes.length){
  if(offset+12>bytes.length)throw Error('Têtes incomplètes')
  const id=view.getUint32(offset,true),n=view.getUint32(offset+4,true),count=view.getUint32(offset+8,true)
  const end=offset+12+count*2+n*9
  if(!n||!count||count%3||n>65535||end>bytes.length||all.has(id)||id>31)throw Error('Têtes invalides')
  all.set(id,bytes.subarray(offset+4,end))
  offset=Math.ceil(end/4)*4
 }
 return all
}

// A close-up head is its own file, fetched the first time that player is seen
// from near. Until it is ready, and if it never arrives, the light head stands in.
const version=typeof HEADS==='undefined'?'':'?v='+HEADS
export const fetchHead=id=>fetch('tetes/'+id+'.bin'+version).then(r=>{
 if(!r.ok)throw Error('Tête '+r.status)
 return r.arrayBuffer()
}).then(b=>new Uint8Array(b))

export function heads(faces,distant,load=fetchHead){
 const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.77,side:T.DoubleSide})
 // Same light on the skin as in close-ups.
 mat.onBeforeCompile=s=>{
  s.vertexShader='varying vec3 vHead;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvHead=position*1000.;')
  s.fragmentShader='varying vec3 vHead;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   float front=smoothstep(24.,72.,vHead.z);
   vec2 socket=(vec2(abs(vHead.x),vHead.y)-vec2(31.,2.))/vec2(16.,10.);
   float shade=front*(.2*exp(-dot(socket,socket))+.21*(1.-smoothstep(-104.,-76.,vHead.y)));
   // A subpixel triangle at an MSAA edge can extrapolate vertex
   // colours past black. Bound them before the ambient-light division.
   diffuseColor.rgb=clamp(diffuseColor.rgb,0.,1.)*vec3(1.,.974,.953)*(1.-shade);`)
   .replace('#include <lights_fragment_end>','#include <lights_fragment_end>'+fill())
 }

 const light=new Map(),near=new Map()
 const far=id=>{
  if(!light.has(id)){const g=readMesh(distant.get(id));reshape(g,shape(id),id);light.set(id,g)}
  const head=new T.Mesh(light.get(id),mat)
  head.castShadow=true
  return head
 }
 // Heads are built one after the other, so that a group arriving in close-up
 // does not hold up a single frame.
 let queue=Promise.resolve()
 function request(id){
  const entry={id,waiting:new Set(),model:null}
  near.set(id,entry)
  const file=load(id)
  file.catch(()=>{})
  queue=queue.then(()=>file).then(bytes=>{
   const model=lookalike(faces,readPack(bytes))
   return model.userData.painted.then(()=>model)
  }).then(model=>{
   entry.model=model;newHead.adjust(id,shape(id))
   for(const group of entry.waiting)show(group,entry)
   entry.waiting.clear()
   return new Promise(done=>setTimeout(done,16))
  }).catch(()=>{entry.failed=Date.now()})
  return entry
 }
 const show=(group,entry)=>{
  const full=entry.model.clone()
  full.traverse(o=>{if(o.isMesh&&o.name!=='hair')o.receiveShadow=true})
  group.clear();group.add(full);bindFace(group,entry.id)
 }
 function newHead(f,wide=false){
  if(wide)return far(f.id)
  let entry=near.get(f.id)
  // Try again after a while if the file could not be fetched.
  if(!entry||entry.failed&&Date.now()-entry.failed>20000)entry=request(f.id)
  const group=new T.Group()
  if(entry.model)show(group,entry)
  else{group.add(far(f.id));entry.waiting.add(group)}
  return group
 }
 // Fetch the files ahead of time, for instance for the starting eleven.
 newHead.adjust=(id,values,previous=false)=>{
  const fit=previous?undefined:id
  near.get(id)?.model?.traverse(o=>{
   if(!o.isMesh)return
   fitExpression(o.material,values)
   reshape(o.geometry,values,fit)
  })
  if(light.has(id))reshape(light.get(id),values,fit)
 }
 newHead.ready=id=>!!near.get(id)?.model
 newHead.prepare=ids=>ids.forEach(id=>near.has(id)||request(id))
 return newHead
}
