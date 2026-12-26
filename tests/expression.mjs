import assert from 'node:assert/strict'
import {Group,Mesh,MeshStandardMaterial,ShaderLib} from 'three'
import {faceState,expression,bindFace,animateMaterial,fitExpression} from '../src/expression.js'
import {faceSkin} from '../src/flesh.js'
import {clubViews,postLink} from '../src/clubAngles.js'
import {landmarks} from '../src/landmarks.js'
assert.equal(landmarks.length,32)
for(const [id,row] of landmarks.entries()){
 assert.equal(row.length,11)
 assert(row.every(Number.isFinite))
 const [y,opening,width,corner,mid,gap,outer,slit,x,cy,height]=row
 assert(y<-40&&y>-100&&corner<-40&&mid<-40&&outer<-40)
 assert([opening,gap,slit].every(v=>v>=0&&v<30)&&width>17&&width<42)
 assert(x>24&&x<38&&Math.abs(cy)<5&&height>=4&&height<13)
 for(const [eye,teeth] of [[true,false],[false,true],[false,false]]){
  const s={...ShaderLib.standard,uniforms:{}}
  animateMaterial(new MeshStandardMaterial(),eye,teeth,id).onBeforeCompile(s)
  assert.deepEqual(s.uniforms.uLid.value.toArray(),row.slice(8))
  assert.deepEqual(s.uniforms.uMouth.value.toArray(),row.slice(0,4))
  assert.deepEqual(s.uniforms.uRim.value.toArray(),row.slice(4,8))
  assert.equal(s.vertexShader.includes('transformed=articulate(position)'),!eye&&!teeth)
 }
}
const p={x:2,z:3,ang:0,vx:5,vz:1,windup:.57},ball={x:6,z:4,y:.2}
const original=JSON.stringify({p,ball})
for(let id=0;id<32;id++){
 const s=faceState(id)
 let peaks=0
 for(let i=0;i<540;i++){
  const t=i/60
  expression(s,t,1/60,p,ball,p,0,false)
  assert(s.pose.toArray().every(x=>Number.isFinite(x)&&x>=0&&x<=1))
  assert(s.look.toArray().every(Number.isFinite))
  if(s.pose.x>.95)peaks++
 }
 assert(peaks>=2&&peaks<45)
 assert(s.pose.z>.95&&s.pose.y===0)
 assert(s.look.x>0&&s.look.y<0)
 for(let i=0;i<60;i++)expression(s,9+i/60,1/60,p,ball,null,i/60,true)
 assert(s.pose.y>.98&&s.pose.z<.01)
 for(let i=0;i<80;i++)expression(s,10+i/60,1/60,p,ball,null,0,false,'calm')
 assert(s.pose.y<.001&&s.pose.z<.001)
}
assert.equal(JSON.stringify({p,ball}),original)
const m=animateMaterial(faceSkin(new MeshStandardMaterial()))
const a=new Group();a.add(new Mesh(undefined,m));const b=a.clone()
bindFace(a,13);bindFace(b,13)
a.userData.expression.pose.y=.9
const shader={...ShaderLib.standard,uniforms:{}}
m.onBeforeCompile(shader)
fitExpression(m,{lids:-500,pupil:50,corners:100})
assert.deepEqual(shader.uniforms.uTune.value.toArray(),[-1.45,.875,3.8,0])
fitExpression(m,{})
assert.deepEqual(shader.uniforms.uTune.value.toArray(),[0,0,0,0])
assert(shader.fragmentShader.includes('float mottling'))
assert(shader.vertexShader.includes('transformed=articulate(position)'))
a.children[0].onBeforeRender();assert.equal(shader.uniforms.uMood.value.y,.9)
b.children[0].onBeforeRender();assert.equal(shader.uniforms.uMood.value.y,0)
assert(Object.keys(clubViews).length>=19)
assert(postLink(26).endsWith('C_7-BZkNxOQ/?img_index=6'))
assert(postLink(28).endsWith('DCPgiAnNLuY/?img_index=6'))
console.log('32 players · independent expressions, eye movement, goal response, recovery and references verified')
