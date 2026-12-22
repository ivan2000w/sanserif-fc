// Build a second mesh per player for pitch views. Weld nearby samples of
// the original sculpt, including vertex colours, hair and accessories.
import {readFileSync,writeFileSync} from 'node:fs'
import {headGeometry,readDetails} from './src/head.js'
import {looks} from './src/looks.js'

function reduce(mesh,id){
 const {position,color}=mesh.attributes
 const cells=new Map(),remap=[],points=[],triangles=[],seen=new Set()
 for(let i=0;i<position.count;i++){
  const x=position.getX(i),y=position.getY(i),z=position.getZ(i)
  const key=[x,y,z].map(v=>Math.round(v/.016)).join(',')
  if(!cells.has(key)){
   cells.set(key,points.length)
   points.push([0,0,0,0,0,0,0])
  }
  const q=remap[i]=cells.get(key),v=points[q]
  v[0]+=x;v[1]+=y;v[2]+=z
  v[3]+=color.getX(i);v[4]+=color.getY(i);v[5]+=color.getZ(i);v[6]++
 }
 const faces=mesh.index.array
 for(let i=0;i<faces.length;i+=3){
  const a=remap[faces[i]],b=remap[faces[i+1]],c=remap[faces[i+2]]
  if(a===b||a===c||b===c)continue
  const key=[a,b,c].sort((x,y)=>x-y).join(',')
  if(!seen.has(key)){triangles.push(a,b,c);seen.add(key)}
 }
 const n=points.length,offset=12+2*triangles.length
 const record=Buffer.alloc(Math.ceil((offset+9*n)/4)*4)
 record.writeUInt32LE(id);record.writeUInt32LE(n,4);record.writeUInt32LE(triangles.length,8)
 triangles.forEach((v,i)=>record.writeUInt16LE(v,12+i*2))
 points.forEach((v,i)=>{
  for(let j=0;j<3;j++){
   record.writeInt16LE(Math.round(10000*v[j]/v[6]),offset+6*i+2*j)
   record[offset+6*n+3*i+j]=Math.round(255*Math.sqrt(Math.min(1,v[3+j]/v[6])))
  }
 })
 return record
}
const data=readFileSync('src/heads.sfc')
const detail=readDetails(readFileSync('src/outfield.sfc'),readFileSync('src/weiss.sfc'))
export function bakeHeads(){
 const records=looks.map(look=>reduce(headGeometry(look,data,detail),look.id))
 writeFileSync('src/distance.sfc',Buffer.concat(records))
}
