import {goalCue,defaultStart,excerpt} from '../src/anthem.js'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {SharedMatch,packet,receive,sides,input} from '../src/multiplayer.js'
const squad=JSON.parse(readFileSync('./src/roster.json'))
const allowed='id no name full role lock sheets starts goals assists clean mvp cards k'.split(' ')
assert.equal(squad.length,32)
assert.equal(new Set(squad.map(p=>p.no)).size,32)
for(const p of squad){
 assert(Object.keys(p).every(k=>allowed.includes(k)))
 assert(readFileSync('./assets/portraits/'+p.id+'.webp').length>2000)
}
const match=(co,n)=>new SharedMatch(squad,{seconds:45,skill:1},()=>{},sides(co,n))
for(const coop of [false,true])for(const n of [2,3,4]){
 const host=match(coop,n),guest=match(coop,n)
 assert.equal(host.humans[0].p,host.owner)
 const peer=host.humans[1]
 if(coop){
  const other=peer.p
  host.fire('pass',other)
  assert.equal(peer.p,other)
  host.claim(other)
  host.control(0,'KeyX',[1,0]);assert.equal(host.owner,other)
  host.control(1,'KeyX',[1,0]);assert.equal(host.stats[0].shots,1)
 }else{
  host.start(1);assert.equal(host.owner,peer.p)
  host.control(1,'KeyX',[-1,0]);assert.equal(host.stats[1].shots,1);assert(host.b.vx<0)
 }
 host.start(0)
 for(let i=0;i<24000&&!host.over;i++){
  if(host.interval)host.second()
  host.humans.forEach((h,j)=>{
   h.move=[h.side?-1:1,0];h.press=true
   if(h.p===host.owner&&(host.wait||i%125===0))host.control(j,Math.abs(h.p.x)>32&&h.p.slot?'KeyX':'Space',h.move)
   else if(i%240===0)host.control(j,'Space',h.move)
  })
  host.onlineUpdate(1/90)
  assert.equal(new Set(host.humans.map(h=>h.p)).size,n)
  if(i%15===0){
   assert(receive(guest,JSON.parse(JSON.stringify(packet(host))),n-1))
   assert.equal(guest.active.side,host.humans[n-1].side)
   assert.equal(guest.stats[0].goals,host.stats[0].goals)
   assert.equal(guest.stats[1].goals,host.stats[1].goals)
  }
 }
 assert(host.over);assert(!receive(guest,{},0))
 console.log(n,'players',coop?'co-op':'versus','completed')
}
assert.equal(input([NaN,1,1,1,1]),undefined)
console.log('Validated roster, human controls, team changes, full matches and snapshots.')

import {Box3,Vector3} from 'three'
import {heads,readDistant} from '../src/head.js'
import {growHair,lookalike,readPack} from '../src/lookalike.js'
import {looks} from '../src/looks.js'
import {cadence,pose,stride} from '../src/motion.js'
import {level} from '../src/power.js'
import {setupPK,pick,advancePK} from '../src/penalties.js'
import {Match} from '../src/match.js'
assert.equal(looks.length,squad.length)
assert.equal(squad[13].full,'Ivan Weiss')
assert.equal(squad[13].no,5)
// Every player has a complete head file. Everything in it is finite, stays
// around the head and keeps to the triangle budget.
const faces=readFileSync('src/faces.sfc'),shared={faces,irises:[]},packs=looks.map(l=>readFileSync('assets/tetes/'+l.id+'.bin'))
for(const look of looks){
 const pack=readPack(packs[look.id]);assert.equal(pack.id,look.id);assert.equal(!!pack.fine,look.fine)
 const head=lookalike(shared,pack),box=new Box3().setFromObject(head)
 let triangles=0
 head.traverse(o=>{
  if(!o.isMesh)return
  const {index,attributes}=o.geometry
  triangles+=index.count/3
  assert(index.array.every(k=>k<attributes.position.count))
  for(const a of Object.values(attributes))assert(a.array.every(Number.isFinite))
 })
 assert(triangles>30000&&triangles<190000,look.id+': '+triangles)
 assert(box.min.x>-.15&&box.max.x<.15&&box.min.z>-.18&&box.max.z<.19&&box.min.y>-.2&&box.max.y<.17,look.id+' '+JSON.stringify(box))
}
assert.throws(()=>readPack(packs[13].subarray(0,3)))
assert.throws(()=>growHair(readPack(packs[13].subarray(0,9000))))
{
 // The light head shows first, the detailed one replaces it, and a missing
 // file leaves the light one in place.
 const distant=readDistant(readFileSync('src/distance.sfc'))
 const getHead=heads(shared,distant,id=>id===3?Promise.reject(Error('404')):Promise.resolve(packs[id]))
 assert.equal(distant.size,32)
 assert.throws(()=>readDistant(readFileSync('src/distance.sfc').subarray(0,23)))
 for(const look of looks){
  const g=getHead(look,true).geometry
  assert(g.index.count>0&&g.index.count<15000,look.id+' far '+g.index.count)
  assert(g.index.array.every(i=>i<g.attributes.position.count))
  g.computeBoundingBox()
  assert(g.boundingBox.min.y<-.08&&g.boundingBox.max.y>.085)
 }
 const weiss=getHead(looks[13]),missing=getHead(looks[3])
 assert.equal(weiss.children.length,1);assert(weiss.children[0].isMesh)
 while(!getHead.ready(13))await new Promise(r=>setTimeout(r,5))
 assert(weiss.children[0].isGroup);assert(getHead(looks[13]).children[0].isGroup)
 await new Promise(r=>setTimeout(r,50));assert(missing.children[0].isMesh)
}
for(let v of [0,.2,1,4,7,9.25]){
 const memory={},player={id:3,vx:v,vz:0,ang:1,x:0,z:0,kick:0,slot:2}
 for(let i=0;i<180;i++){
  player.phase=i*cadence(v)/60
  const sample=pose(player,memory,1/60,i/60,{x:2,z:1},false)
  for(let sign of [-1,1]){
   const leg=stride(sample,sign)
   assert(Object.values(leg).every(Number.isFinite))
   assert(leg.lower>=leg.upper)
   const ankle=sample.hip-.43*(Math.cos(leg.upper)+Math.cos(leg.lower))
   assert(ankle>.069)
  }
 }
}
assert.equal(level(-10),0);assert.equal(level(425),.5);assert.equal(level(1500),1)
assert.equal(input([0,0,1,0,2,1.1]),undefined)
assert.equal(input([0,0,1,0,2,.37]).power,.37)
function attempt(key,power,online){
 let m=online?match(false,2):new Match(squad,{seconds:90,skill:1},()=>{})
 if(online){m.start(1);m.control(1,key,[-1,0],power)}
 else m.action(key,[1,0],power)
 assert(!m.owner)
 return Math.hypot(m.b.vx,m.b.vz)
}
for(const online of [false,true])for(const key of ['KeyX','Space','KeyV','KeyC']){
 assert(attempt(key,1,online)>attempt(key,0,online))
}
function penalty(power){
 const m=match(false,2)
 setupPK(m);pick(m,-1,true,power)
 for(let i=0;i<64;i++)advancePK(m,.01)
 assert.equal(m.pk.stage,'kick')
 return m.b.vx
}
assert(penalty(1)>penalty(0))
console.log('32 head meshes, foot placement, solo and guest shot/pass power and penalties passed.')

import {celebrate,styles,validStyle,closeTime,choices} from '../src/celebrations.js'
assert(choices.length===32&&choices.every(validStyle))
assert.deepEqual([...styles.keys()],[0,1,3,5,6,7,8,9,10,11,12,13,15,16,17,18,19,14])
for(const removed of [2,4])assert(!validStyle(removed))
for(const style of styles.keys()){
 for(let i=0;i<130;i++){
  let sample=pose({id:2,vx:0,vz:0,phase:0,slot:2,ang:0,kick:0,x:1,z:0},{},1/48,0,{x:2,z:0},false)
  celebrate(sample,style,closeTime*i/130)
  for(const sign of [-1,1]){
   assert(sample.arm(sign).every(Number.isFinite))
   assert(Object.values(stride(sample,sign)).every(Number.isFinite))
  }
  assert(sample.jump>=0&&sample.jump<.5)
 }
}
for(const team of [0,1])for(const half of [1,2]){
 const m=match(false,2),copy=match(false,2)
 if(half===2)m.second()
 assert.equal(m.owner.side,half-1)
 const dir=half===1?(team?-1:1):(team?1:-1)
 assert.equal(m.dir(team),dir)
 assert.equal(Math.sign(m.teams[team][0].x),-dir)
 assert(receive(copy,packet(m),1))
 assert.equal(copy.dir(team),dir)
 m.start(team)
 m.control(team,'KeyX',[dir,0],.7)
 assert.equal(Math.sign(m.b.vx),dir)
 const cross=(z,last)=>{
  m.owner=null;m.last=m.teams[last][10]
  m.travel={age:0,p:m.last,kind:'shot'}
  Object.assign(m.b,{x:dir*52.62,y:.33,z,vx:0,vy:0,vz:0})
  m.ball(.01)
 }
 cross(0,team)
 assert.equal(goalCue(m)>0,team===0)
 assert.equal(m.stats[team].goals,1)
 assert.equal(m.restart.side,1-team)
 m.resumePlay()
 assert.equal(m.owner.side,1-team)
 cross(5,team)
 assert.equal(m.restart.type,'clear')
 assert.equal(m.restart.side,1-team)
 cross(6,1-team)
 assert.equal(m.restart.type,'restart')
 assert.equal(m.restart.side,team)
 cross(0,1-team)
 assert.equal(goalCue(m)>0,team===0)
 assert.equal(m.stats[team].goals,2)
 assert.equal(m.log.at(-1)[2],'C.S.C.')
}
console.log('Celebration poses and both halves checked for direction, goalkeepers, goals, own goals, corners and goal kicks.')

import {goalGroup,embrace} from '../src/group.js'
import {isParty} from '../src/parties.js'
import {goalDelay} from '../src/celebrations.js'
// The bigger ones have their own places, see parties.mjs.
for(const team of [0,1])for(const style of [...styles.keys()].filter(k=>!isParty(k))){
 const m=match(false,2),guest=match(false,2),players=m.teams[team],hero=players[10]
 const dir=m.dir(team)
 Object.assign(hero,{ang:dir*.83,x:dir*37,z:0,vx:.3,vz:.5})
 for(const [i,[x,z]] of [[29,1],[26,-8],[20,12],[10,-11]].entries()){
  Object.assign(players[9-i],{x:dir*x,z,vx:5*dir,vz:.2})
 }
 m.last=hero;m.stop('But',1-team,0,0,'goal')
 assert.equal(m.delay,goalDelay)
 const before=packet(m)
 assert(receive(guest,before,1))
 let previous
 for(let frame=0;frame<=300;frame++){
  const t=goalDelay*frame/300
  const group=goalGroup(m.p,hero,t,style)
  assert.deepEqual([...group.keys()].map(p=>p.slot),[10,9,8,7,6])
  for(const [p,q] of group){
   assert.equal(p.side,team)
   const last=previous?.get(p)||p
   const distance=Math.hypot(last.x-q.x,last.z-q.z)
   assert(distance<=(previous?11*goalDelay/300:0))
   const poseNow=pose(q,{},1/48,t,m.b,false)
   embrace(poseNow,q,t)
   for(const s of [-1,1]){
    if(poseNow.hug){
     const arm=poseNow.hug(s,[0,0,0,0])
     assert(arm.every(Number.isFinite))
     assert(Math.abs(arm[0])<=Math.PI/2)
    }
    assert(Object.values(stride(poseNow,s)).every(Number.isFinite))
   }
  }
  previous=group
 }
 const end=[...previous.values()]
 const remote=[...goalGroup(guest.p,guest.last,goalDelay,style).values()]
 for(const [i,q] of end.entries()){
  assert.equal(q.join,1)
  assert(Math.hypot(q.x-remote[i].x,q.z-remote[i].z)<.01)
  for(const other of end.slice(0,i))assert(Math.hypot(q.x-other.x,q.z-other.z)>.54)
 }
 assert.deepEqual(packet(m),before)
 m.update(goalDelay+.01,[0,0],false,false)
 assert.equal(m.owner.side,1-team)
}
console.log('Both squads and all active celebrations checked for approach speed, spacing, guest agreement and restart.')

import {createHash} from 'node:crypto'
const sculpts=new Set()
for(const bytes of packs)sculpts.add(createHash('sha256').update(readPack(bytes).block('face')).digest('hex'))
assert.equal(sculpts.size,32)
console.log('Verified 32 distinct head shapes, their files, hair and light versions.')

import {readRig,createBody} from '../src/rig.js'
const bodyBytes=readFileSync('src/body.sfc')
assert.throws(()=>readRig(bodyBytes.subarray(0,-1)))
const rig=readRig(bodyBytes)
const {body,bones}=createBody(rig,null)
assert.equal(bones.length,17)
const {position,normal,skinIndex,skinWeight}=body.geometry.attributes
assert(body.geometry.index.array.every(i=>i<position.count))
assert(normal.array.every(Number.isFinite))
assert(rig.surface.every(slot=>slot<=10))
const farRig=readRig(readFileSync('src/body-far.sfc'))
assert(farRig.surface.length*3<rig.surface.length)
assert.deepEqual(farRig.joints,rig.joints)
const blends=new Set()
for(let i=0;i<position.count;i++){
 const used=[0,1,2,3].map(j=>[skinIndex.getComponent(i,j),skinWeight.getComponent(i,j)])
 assert(used.every(([bone])=>bone<bones.length))
 assert(Math.abs(used.reduce((sum,[,w])=>sum+w,0)-1)<1e-6)
 const main=used.filter(([,w])=>w>.05).map(([bone])=>bone).sort((a,b)=>a-b)
 main.forEach((a,j)=>main.slice(j+1).forEach(b=>blends.add(a+'-'+b)))
}
for(const pair of ['0-1','1-2','2-5','2-11','5-6','11-12','8-9','14-15'])assert(blends.has(pair),pair)
const vertex=new Vector3(),original=new Vector3()
// The mesh is modelled with the arms held out, and hangs them in the game.
bones[5].rotation.z=-rig.spread;bones[11].rotation.z=rig.spread
for(const angle of [0,1.4]){
 bones[9].rotation.x=angle
 bones[6].rotation.x=-angle
 body.updateMatrixWorld(true)
 body.skeleton.update()
 let moved=0
 for(let i=0;i<position.count;i++){
  original.fromBufferAttribute(position,i)
  body.applyBoneTransform(i,vertex.copy(original))
  const change=original.distanceTo(vertex)
  assert(Number.isFinite(change))
  if(angle===0)assert(change<1e-6)
  if(change>.05)moved++
 }
 if(angle)assert(moved>500)
}
// The print is flat cloth: a round badge has to stay round on the chest and on
// the back, and the middle of the shirt may not squeeze a letter.
for(const mesh of [rig,farRig]){
 const {position:at,uv}=mesh.geometry.attributes,index=mesh.geometry.index.array,ratios=[[],[]]
 for(let t=0;t<index.length;t+=3){
  const [a,b,c]=index.slice(t,t+3)
  if([a,b,c].some(i=>mesh.surface[i]||Math.abs(at.getX(i))>.13||at.getY(i)<0||at.getY(i)>.45))continue
  const p=[a,b,c].map(i=>new Vector3().fromBufferAttribute(at,i)),q=[a,b,c].map(i=>[uv.getX(i)*1024,uv.getY(i)*512])
  const e=p[1].clone().sub(p[0]),f=p[2].clone().sub(p[0]),u=[q[1][0]-q[0][0],q[2][0]-q[0][0]],v=[q[1][1]-q[0][1],q[2][1]-q[0][1]],d=u[0]*v[1]-u[1]*v[0]
  if(Math.abs(d)<1e-6)continue
  const wide=e.clone().multiplyScalar(v[1]/d).addScaledVector(f,-v[0]/d).length(),high=e.clone().multiplyScalar(-u[1]/d).addScaledVector(f,u[0]/d).length()
  ratios[+(q[0][0]>512)].push([high/wide,(p[0].x+p[1].x+p[2].x)/3])
 }
 for(const side of ratios){
  const middle=list=>list.map(([r])=>r).sort((a,b)=>a-b)[list.length>>1]
  assert(side.length>40)
  const all=middle(side),centre=middle(side.filter(([,x])=>Math.abs(x)<.02))
  console.log('Shirt print, height to width: '+all.toFixed(2)+', in the middle '+centre.toFixed(2)+'.')
  assert(all>.85&&all<1.15,'print '+all);assert(centre>.8&&centre<1.2,'middle '+centre)
 }
}
// No edge of the kit may stretch far in a sprint, a slide or with the arms up:
// that is what a torn shirt or a web under the arm looks like.
for(const mesh of [rig,farRig]){
 const model=createBody(mesh),{position:at}=model.body.geometry.attributes,edges=model.body.geometry.index.array
 for(const [name,set] of Object.entries({
  knees:b=>{b[8].rotation.x=-1.25;b[14].rotation.x=.55},
  arms:b=>{b[5].rotation.z=-2.4;b[11].rotation.z=2.4}
 })){
  model.bones.forEach(b=>b.rotation.set(0,0,0));set(model.bones)
  model.body.updateMatrixWorld(true);model.body.skeleton.update()
  const posed=Array.from({length:at.count},(_,i)=>model.body.applyBoneTransform(i,new Vector3().fromBufferAttribute(at,i)))
  let worst=0
  for(let t=0;t<edges.length;t+=3)for(let e=0;e<3;e++){
   const i=edges[t+e],j=edges[t+(e+1)%3]
   worst=Math.max(worst,posed[i].distanceTo(posed[j])-new Vector3().fromBufferAttribute(at,i).distanceTo(new Vector3().fromBufferAttribute(at,j)))
  }
  console.log((mesh===rig?'Close':'Distant')+' body, '+name+' up: longest stretch '+(worst*100).toFixed(1)+' cm.')
  assert(worst<.12,name+' '+worst)
 }
}
const {bowl,outside,FRONT}=await import('../src/bowl.js')
assert(outside(0,0)<0&&outside(FRONT[0]+20,0)>0)
{
 // Sweep all four stands without a browser: no gaps in the numbers, no fan
 // on the pitch and no fan above the roof.
 const seats=[],bare={wrapS:0,offset:{}}
 const build=bowl({tex:()=>({...bare}),dusk:{value:0},maps:{boards:{...bare},ribbon:{...bare}},
  crowd:{section:(g,place)=>({add:([x,y,z])=>seats.push(place(new Vector3(x,y,z))),finish(){}})}})
 for(let r=0;r<4;r++)build(r).group.traverse(m=>{
  if(!m.geometry)return
  for(const a of Object.values(m.geometry.attributes))assert(a.array.every(Number.isFinite))
 })
 assert(seats.length>15000)
 assert(seats.every(p=>outside(p.x,p.z,0)>1.5&&p.y<24))
 const quarter=seats.filter(p=>p.x>0&&p.z>0).length
 for(const [a,b] of [[1,-1],[-1,1],[-1,-1]])assert(Math.abs(seats.filter(p=>p.x*a>0&&p.z*b>0).length-quarter)<250)
 console.log('Verified a closed stadium with '+seats.length+' seats.')
}
console.log('Verified Blender rig, rest pose, joint blends and limb deformation.')

assert.equal(goalCue({pk:{turn:0}}),1.7)
assert.equal(goalCue({pk:{turn:1}}),0)
assert.equal(goalCue({restart:{type:'restart',side:1}}),0)
assert.equal(defaultStart('Pilé - Mauvais Djo.mp3',165),19.5)
assert.equal(defaultStart('Pile.mp3',6),0)
assert.equal(defaultStart('Un autre titre.mp3',165),0)
const samples=Float32Array.from({length:30000},(_,i)=>i)
const fakeSong={sampleRate:1000,length:samples.length,numberOfChannels:1,getChannelData:()=>samples}
const clip=excerpt(fakeSong,19.5,'Pilé')
assert.equal(clip.channels[0].length,6450)
assert.equal(clip.channels[0][0],19500)
assert.equal(excerpt(fakeSong,29,'End').channels[0].length,1000)
assert.throws(()=>excerpt(fakeSong,32,'Invalid'))
console.log('Goal music verified for both teams, own goals, both halves, penalties and local clip selection.')

import {challenge} from '../src/defence.js'
// Straight from the kick-off spot, as if the ball had come back there.
const solo=()=>{const m=new Match(squad,{seconds:90,skill:1,fouls:0},()=>{});m.dead=null;return m}
let outlets=0
// One path can slip through by chance, so many are run: hardly any gets near
// the penalty area.
{let deep=0
 for(let g=0;g<200;g++){
  const m=solo(),d=m.dir(0),angle=(g%2?1:-1)*(.4+.7*Math.random()),cut=.8+2*Math.random();m.opts.loose=0
  for(let i=0;i<450&&m.owner?.side===0&&!m.delay;i++){const a=i/90<cut?angle:0;m.update(1/90,[d*Math.cos(a),d*Math.sin(a)],true,false)}
  if(m.owner?.side!==1||m.b.x*d>=35)deep++
 }
 assert(deep<=8,'solo runs that got through: '+deep+' of 200')}
// Sprint past the first chaser and cut down either flank. A second
// defender should cover the run before it reaches the penalty area.
for(const half of [1,2])for(const n of [1,2,3,4])for(const [angle,cut] of [[.74,1.12],[-.84,2.46]]){
 const m=n===1?solo():match(true,n)
 m.opts.fouls=m.opts.loose=0
 if(half===2){m.second();m.start(0)}
 m.dead=null
 const dir=m.dir(0),markers=new Set()
 for(let i=0;i<450&&m.owner?.side===0&&!m.delay;i++){
  const a=i/90<cut?angle:0,move=[dir*Math.cos(a),dir*Math.sin(a)]
  if(n===1)m.update(1/90,move,true,false)
  else{
   Object.assign(m.humans[0],{move,run:true})
   m.onlineUpdate(1/90)
  }
  if(m.pressPlan){
   const {first,second}=m.pressPlan
   assert(first&&second&&first!==second)
   markers.add(first)
  }
 }
 assert(markers.size>1,'covering player takes over the chase')
 assert.equal(m.stats[1].steals,1)
 assert(m.owner.side===1)
 assert(m.counterTime>2)
 const winner=m.owner
 for(let i=0;i<135&&m.owner===winner;i++){
  if(n===1)m.update(1/90,[0,0],false,true)
  else m.onlineUpdate(1/90)
 }
 // He looks for the way out at once. Now and then the presser is on him first,
 // or he runs clear of a shoulder duel with the ball.
 if(m.travel){assert.equal(m.travel.kind,'pass');assert.equal(m.travel.p,winner);outlets++}
 m.start(0)
 assert.equal(m.counterTime,0)
}
assert(outlets>=11,'a pass after winning the ball: '+outlets+' of 16')
{
 const m=solo(),defender=m.teams[1][5]
 m.follow()
 Object.assign(defender,{x:m.owner.x-.9,z:m.owner.z,ang:Math.PI/2})
 assert.equal(challenge(m,defender),false,'no tackle through a shielding player')
 assert.equal(defender.kick,0)
 Object.assign(defender,{x:m.owner.x+1.8,ang:-Math.PI/2})
 assert.equal(challenge(m,defender),false)
 assert(defender.kick>0)
 m.owner.z+=2
 m.follow()
 m.elapsed+=.15
 assert.equal(challenge(m,defender),false)
 assert(defender.block>0,'a missed tackle takes time to recover from')
 m.fire('pass',m.teams[0][8])
 m.claim(m.teams[1][4])
 assert(m.counterTime>2,'intercepting a pass triggers a counter-press')
 m.stop('Touche',0,5,34,'throw')
 m.resumePlay()
 assert.equal(m.counterTime,0)
}
console.log('Verified covering runs, regains, outlets, shielding and counter-pressing in both halves.')

// Use a short pass to draw pressure, then play the runner into space.
// Repeat after changing ends, and with a guest controlling the other team.
for(const half of [1,2])for(const side of [0,1]){
 const m=side?match(false,2):solo(),guest=side&&match(false,2)
 if(half===2)m.second()
 m.start(side);m.dead=null
 const dir=m.dir(side)
 let runner,startX,first=65
 for(let i=0;i<340;i++){
  // The team-mate who shows short may need a moment longer.
  if(i===first&&i<95&&!m.p.some(p=>p.call===1))first++
  if(i===first||i===170){
   const short=m.p.find(p=>p.call===1)
   assert(short&&short.side===side&&short!==m.owner)
   assert.equal(m.passTarget(m.owner,[0,0]),short)
   if(i===170){
    runner=m.p.find(p=>p.call===2)
    assert(runner&&runner!==short)
    startX=runner.x
    assert((runner.x-m.owner.x)*dir>3)
    assert.equal(m.passTarget(m.owner,[0,0],true),runner)
    if(guest){
     const frame=packet(m)
     assert(receive(guest,frame,1))
     assert.deepEqual(guest.p.map(p=>p.call),m.p.map(p=>p.call))
     assert(!receive(guest,{...frame,calls:[-1,22]},1))
    }
   }
   const key=runner?'KeyC':'Space'
   if(side)m.control(1,key,[0,0],.49)
   else m.action(key,[0,0],.49)
   assert.equal(m.travel.target,runner||short)
   assert(!m.p.some(p=>p.call))
  }
  const move=i<first||i>=105&&i<170?[-dir*.707,dir*.707]:[0,0]
  if(side){m.humans[1].move=move;m.onlineUpdate(1/90)}
  else m.update(1/90,move,false,false)
 }
 assert.equal(m.stats[side].passes,2)
 assert.equal(m.owner,runner)
 assert((runner.x-startX)*dir>2)
}
for(const n of [2,3,4]){
 const m=match(true,n)
 m.humans[0].move=[1,0]
 m.dead=null
 // Two runners most of the time; a change of runner may take a moment.
 let pair=0
 for(let i=0;i<80;i++){m.onlineUpdate(1/90);pair+=m.support.runs.length>=2}
 assert(pair>50,'two runners '+pair+' of 80')
 assert(m.support.runs.every(run=>!m.own(run.p)))
 assert(!m.humans.some(h=>h.p.call))
 assert(m.p.filter(p=>p.call).length<=2)
 m.claim(m.teams[1][7])
 assert(!m.p.some(p=>p.call))
}
console.log('Verified short and deep calls, completed passes, run direction, guest signals and co-op control.')

// Older clients still speak JSON. Updated guests can interpolate compact
// poses and predict their own movement without simulating goal decisions.
import {GuestMotion} from '../src/guest.js'
import {packPlayers} from '../src/multiplayer.js'
for(const coop of [true,false]){
 const h=match(coop,2),g=match(coop,2),motion=new GuestMotion()
 const guest=h.humans[1].p
 h.wait=false
 h.owner.vx=4
 guest.phase=70
 const data=packet(h)
 const compressed={...data,p:packPlayers(data.p)}
 assert.equal(typeof compressed.p,'string')
 assert(JSON.stringify(compressed).length<JSON.stringify(data).length)
 assert(!receive(g,{...data,p:'bad frame'},1))
 assert(receive(g,compressed,1))
 g.p.forEach((p,i)=>{
  for(const k of ['x','z'])assert(Math.abs(p[k]-h.p[i][k])<.006)
  for(const k of ['ang','phase'])assert(Math.abs(Math.sin(p[k])-Math.sin(h.p[i][k]))<.002)
 })
 const seq=motion.record(0,[0,0],false,false)
 compressed.ack=[null,[seq,0]]
 assert(motion.snapshot(g,compressed,1,150))
 assert(motion.snapshot(g,compressed,1,200))
 const z=g.active.z,ball=g.b.x
 motion.record(201,[0,-1],false,false)
 motion.advance(g,217,[0,-1],false,false)
 assert(g.active.z<z)
 assert(guest.z===z)
 assert.notEqual(g.b.x,ball)
 assert(motion.snapshot(g,compressed,1,248))
 motion.advance(g,265,[0,-1],false,false)
 assert(g.active.z<z-.02)
 const stopped=g.active.z
 motion.advance(g,600,[0,-1],false,false)
 assert.equal(g.active.z,stopped)
 h.humans[1].p=h.teams[h.humans[1].side][6]
 assert(motion.snapshot(g,packet(h),1,720))
 assert.equal(g.active.slot,6)
 assert.equal(g.active.x,h.humans[1].p.x)
 h.interval=true
 const final=packet(h)
 final.final=true
 assert(motion.snapshot(g,final,1,760))
 motion.advance(g,780,[1,0],true,false)
 assert.deepEqual(packet(g),packet(h))
 h.second()
 assert(motion.snapshot(g,packet(h),1,790))
 assert.deepEqual(packet(g),packet(h))
}
console.log('Distant heads, guest movement, late frames, switches, stoppages and half-time sync passed.')

import {crossing,targetFor} from '../src/throwin.js'
assert(crossing(52,34,{x:52.72,z:34.34}).touch)
assert(!crossing(52.5,33.5,{x:52.8,z:34.27}).touch)
for(const sign of [-1,1])for(const side of [0,1])for(const half of [1,2]){
 const m=match(false,2),guest=match(false,2)
 if(half===2)m.second()
 m.wait=false;m.last=m.teams[1-side][8];m.owner=null
 m.travel={kind:'pass',age:1,p:m.last}
 Object.assign(m.b,{x:0,y:2.8,z:sign*34.09,vx:1,vy:0,vz:sign})
 m.ball(.01)
 assert(!m.delay)
 m.ball(.03)
 assert.equal(m.restart.type,'throw')
 assert.equal(m.restart.side,side)
 assert(Math.abs(m.restart.x-.02)<1e-5)
 assert.equal(m.restart.z,sign*34)
 Object.assign(m.last,{x:0,z:sign*33.8})
 m.onlineUpdate(m.delay+.01)
 const p=m.owner
 assert.equal(m.humans[side].p,p)
 const frozen=[p.x,p.z,m.elapsed]
 m.humans[side].move=[1,0]
 for(let i=0;i<95;i++)m.onlineUpdate(.01)
 assert.deepEqual([p.x,p.z,m.elapsed],frozen)
 assert(m.wait&&m.b.y>1.7&&Math.abs(p.z)>34)
 assert(m.teams[1-side].every(q=>Math.hypot(q.x-p.x,q.z-sign*34)>=2))
 assert.equal(m.throwIn.options.length,2)
 assert(receive(guest,packet(m),side))
 const long=sign>0
 const dest=targetFor(guest,[0,0],long)
 assert.equal(dest.call,long?2:1)
 m.control(1-side,'Space',[0,0],.4)
 assert(!m.throwIn.target)
 m.control(side,long?'KeyV':'Space',[0,0],.4)
 assert.equal(m.throwIn.target.id,dest.id)
 for(let i=0;i<15;i++)m.onlineUpdate(.01)
 assert(p.throwPhase>0&&p.throwPhase<1)
 assert(receive(guest,packet(m),side))
 assert.equal(guest.owner.throwPhase,p.throwPhase)
 for(let i=0;i<24;i++)m.onlineUpdate(.01)
 assert(!m.wait&&!m.owner&&!m.throwIn&&m.b.vz*sign<0)
 assert.equal(m.travel.kind,'throw')
 assert.equal(m.travel.p,p)
 assert(receive(guest,packet(m),side)&&!guest.throwIn)
 for(let i=0;i<180&&!m.owner&&!m.delay;i++)m.onlineUpdate(.01)
 assert(m.owner&&m.owner!==p)
}
for(const side of [0,1]){
 const m=solo()
 m.stop('Touche',side,5,-34,'throw')
 m.update(1.2,[0,0],false,false)
 const p=m.owner
 if(!side)m.action('Space',[0,0],.5)
 for(let i=0;i<(side?145:40);i++)m.update(.01,[0,0],false,false)
 assert.equal(m.travel.kind,'throw')
 assert.equal(m.travel.p,p)
 assert(!m.owner&&!m.wait)
 Object.assign(m.b,{x:52.62,y:.86,z:.2})
 m.outOfPlay(52.59,.2)
 assert.equal(m.stats[0].goals,0)
 assert.equal(m.restart.type,side?'restart':'clear')
}
{
 const m=solo()
 m.wait=false
 Object.assign(m.owner,{x:1,z:33.86,ang:0})
 Object.assign(m.b,{x:1,z:34})
 m.ball(.01)
 assert.equal(m.restart.type,'throw')
 assert.equal(m.restart.side,1)
}
console.log('Sidelines, both halves, solo, AI, guest throw-ins, receiving and direct-goal exclusions passed.')

// Everyone in the squad is somewhere: on the pitch, on the bench, or coaching.
{
 const {staff,seats,COACH,trousers,thin}=await import('../src/bench.js')
 assert.equal(squad[COACH].full,'Adonis Karpowicz')
 const match=new Match(squad,{seconds:45,skill:1},()=>{}),ids=()=>match.p.filter(p=>!p.side).map(p=>p.id)
 let crew=staff(ids(),squad)
 assert(crew.coach);assert.equal(crew.bench.length,20)
 assert.equal(new Set([...ids(),...crew.bench,COACH]).size,32)
 // Picked for the eleven, he plays and nobody is on the touchline twice.
 const swapped=[...squad];[swapped[8],swapped[COACH]]=[swapped[COACH],swapped[8]]
 match.squad=swapped;match.lineup()
 crew=staff(ids(),squad)
 assert(!crew.coach&&!crew.bench.includes(COACH)&&crew.bench.includes(8))
 assert.equal(crew.bench.length,21);assert(seats.length>=21)
 for(const mesh of [rig,farRig]){
  const cut=trousers(mesh)
  assert.notEqual(cut.geometry,mesh.geometry)
  assert(cut.geometry.attributes.position.array.every(Number.isFinite))
 }
 const light=thin(farRig.geometry,.045,farRig.surface),full=farRig.geometry.index
 assert(light.count<full.count*.6&&light.count>1000)
 assert(light.array.every(i=>i<farRig.surface.length))
 console.log('Coach on the touchline, twenty on the bench, and both swap correctly.')
}
