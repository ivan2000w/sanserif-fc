import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as T from 'three'
import {createBody,readRig} from '../src/rig.js'
import {matchBall} from '../src/matchBall.js'
import {bootShade} from '../src/bootShade.js'
import {blades} from '../src/blades.js'

const rig=name=>readRig(readFileSync(new URL('../src/'+name+'.sfc',import.meta.url)))
const near=rig('body'),far=rig('body-far')
const a=createBody(near,new T.Texture(),far),b=createBody(near,new T.Texture(),far)
for(const wide of [false,true,false]){
 a.detail(wide)
 const {surface}=wide?far:near
 const data=a.body.geometry.attributes.cloth
 assert.equal(data.count,surface.length)
 for(const [i,panel] of surface.entries()){
  assert.equal(data.getZ(i),panel)
  if(panel===0||panel===2)assert.equal(data.getX(i),1)
  if(panel===1)assert.equal(data.getY(i),1)
 }
}
a.motion.set(1,1,1,1)
assert.equal(b.motion.length(),0,'players can move independently')
const tones=Array(11).fill(0xad7656)
a.paint(tones);assert.equal(a.kit.x,1)
tones[9]=0xffffff
a.paint(tones);assert.equal(a.kit.x,0,'do not colour gloves like bare hands')
const scene=new T.Scene(),foot=new T.Bone(),ao=bootShade(scene,1)
foot.position.set(4,.077,1)
ao.begin();ao.plant(foot,0);ao.end()
assert.equal(scene.children[0].count,1)
foot.position.y=.47
ao.begin();ao.plant(foot,0);ao.end()
assert.equal(scene.children[0].visible,false,'no contact shadow for a foot in the air')
const camera=new T.PerspectiveCamera(),ball=matchBall()
assert.equal(ball.children.length,0)
assert(ball.material.map.image.data.length>0)
assert.equal(ball.material.map.image.width,ball.material.bumpMap.image.width)
const patch=blades({scene,ground:new T.MeshLambertMaterial(),rand:()=>.5})
const mesh=scene.children.at(-1),standing={x:0,z:1}
camera.position.y=2
patch(camera,true,.01,ball.position,standing)
const full=mesh.geometry.instanceCount
assert(mesh.visible)
patch(camera,false,.01,ball.position,standing)
assert.equal(mesh.geometry.instanceCount,full/2)
camera.position.y=14
patch(camera,true,.01,ball.position,standing)
assert(!mesh.visible)
console.log('Kit IDs on both meshes, glove colours, planted feet, ball relief and grass detail passed.')
