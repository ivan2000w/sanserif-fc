import {clubViews,postLink} from '../src/clubAngles.js'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {lookalike,readPack} from '../src/lookalike.js'
import {readDistant,readMesh} from '../src/head.js'
import {shape,storeShape,reshape,features,preset} from '../src/sculpt.js'
const settings=Object.fromEntries(features.map(([k],i)=>[k,i%2?100:-100]))
const far=readDistant(readFileSync('src/distance.sfc'))
const faces=readFileSync('src/faces.sfc')
storeShape(13,{eyes:111,hair:NaN})
assert.equal(shape(13).eyes,100)
assert.equal(shape(13).hair,0)
assert.deepEqual(shape(14),preset(14))
for(let id=0;id<32;id++){
 const model=lookalike({faces,irises:[]},readPack(new Uint8Array(readFileSync('assets/tetes/'+id+'.bin'))))
 const pitch=readMesh(far.get(id)),view=clubViews[id]
 if(id===16)assert.equal(postLink(id),null)
 else if(view)assert.match(postLink(id),/^https:\/\/www\.instagram\.com\/fcsanserif\/p\//)
 for(const mesh of [pitch,...model.children.map(p=>p.geometry)]){
  const points=mesh.attributes.position.array,base=points.slice()
  reshape(mesh,settings)
  assert(points.every(Number.isFinite))
  const edited=points.slice()
  if(mesh===model.children[0].geometry)assert(points.some((x,i)=>x!==base[i]))
  if(mesh.attributes.irisPoint)assert.deepEqual(mesh.attributes.irisPoint.array,base)
  reshape(mesh,settings)
  assert.deepEqual(points,edited)
  reshape(mesh,settings,id)
  assert(points.every(Number.isFinite))
  if(mesh===pitch||mesh===model.children[0].geometry){
   assert.equal(points.some((x,i)=>x!==edited[i]),!!view,'club reference '+id)
  }
  if(mesh.userData.plaits)assert(mesh.drawRange.count>0)
  if(mesh.userData.ringStart)assert.equal(mesh.drawRange.start,2838)
  reshape(mesh,settings)
  assert.deepEqual(points,edited)
  if(mesh.userData.plaits)assert.equal(mesh.drawRange.count,0)
  if(mesh.userData.ringStart)assert.equal(mesh.drawRange.start,0)
  reshape(mesh,{})
  assert.deepEqual(points,base)
 }
}
console.log('32 players · reversible pitch and close-up edits, no drift')
