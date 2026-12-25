// Closes the small holes that cloth.py leaves in the sides of the shirt, where
// the cut for the sleeve also takes a bite out of the body. Adds triangles
// between the vertices that are there; nothing else changes.
//   node tools/models/close.mjs src/body.sfc src/body-far.sfc
import {readFileSync,writeFileSync} from 'node:fs'
import * as T from 'three'
import {readRig} from '../../src/rig.js'
for(const file of process.argv.slice(2)){
 const old=readFileSync(file),{geometry:g,surface}=readRig(new Uint8Array(old)),P=g.attributes.position,U=g.attributes.uv,I=g.index
 const key=k=>[P.getX(k),P.getY(k),P.getZ(k)].map(x=>x.toFixed(4)).join(),at=k=>k.split(',').map(Number)
 // Every edge of the shirt that belongs to one triangle only, turned round.
 const seen=new Map(),twins=new Map()
 for(let i=0;i<I.count;i+=3){
  const v=[0,1,2].map(j=>I.getX(i+j)),k=v.map(key)
  if(surface[v[0]]||new Set(k).size<3)continue
  v.forEach((x,j)=>(twins.get(k[j])||twins.set(k[j],new Set()).get(k[j])).add(x))
  for(const [a,b] of [[0,1],[1,2],[2,0]]){const e=[k[a],k[b]].sort().join('|');seen.set(e,seen.has(e)?null:[k[b],k[a]])}
 }
 const next=new Map([...seen.values()].filter(e=>e&&e.every(k=>{const [x,y]=at(k);return Math.abs(x)>.165&&Math.abs(x)<.176&&y>.09&&y<.24})))
 const more=[],middle=.022;let holes=0
 while(next.size){
  const start=next.keys().next().value,ring=[];let k=start
  while(next.has(k)){ring.push(k);const n=next.get(k);next.delete(k);k=n}
  if(k!==start)throw Error('open ring in '+file)
  holes++
  // Front and back have a print of their own, so the filling has a seam too.
  for(const front of [true,false]){
   const part=ring.filter(q=>front?at(q)[2]>=middle-.0002:at(q)[2]<=middle+.0002)
   if(part.length<3)continue
   const ids=part.map(q=>[...twins.get(q)].find(v=>front===(U.getX(v)<.5)))
   if(ids.includes(undefined))throw Error('no vertex for the seam in '+file)
   const flat=part.map(q=>new T.Vector2(at(q)[2],at(q)[1])),out=Math.sign(at(part[0])[0])
   for(const t of T.ShapeUtils.triangulateShape(flat,[])){
    const [a,b,c]=t.map(j=>new T.Vector3(...at(part[j]))),n=b.sub(a).cross(c.sub(a))
    if(Math.abs(n.x)<1e-9)continue
    const [p,q,r]=t.map(j=>ids[j]);more.push(...(n.x*out>0?[p,q,r]:[p,r,q]))
   }
  }
 }
 const bytes=Buffer.alloc(old.length+2*more.length);old.copy(bytes)
 bytes.writeUInt32LE(I.count+more.length,8);more.forEach((v,i)=>bytes.writeUInt16LE(v,old.length+2*i))
 writeFileSync(file,bytes);console.log(file,holes,'holes closed with',more.length/3,'triangles')
}
