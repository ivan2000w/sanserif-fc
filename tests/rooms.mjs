import {SharedMatch,sides,commands} from '../src/multiplayer.js'
import squad from '../src/roster.json' with {type:'json'}
import assert from 'node:assert/strict'
import {setTimeout as delay} from 'node:timers/promises'
import {sessionKeys,seal,unseal} from '../src/relay.js'
import {cleanCode,validCode,createRoom} from '../src/room.js'

const code='ABCDE23456ABCDE23456'
assert.equal(cleanCode('https://example.com/game/#abcde-23456-ABCDE-23456'),code)
assert(validCode(code))
assert(!validCode('ABCDE23456'))
assert(!validCode(code.replace('A','0')))
const a=await sessionKeys(code),b=await sessionKeys('B'+code.slice(1))
assert.notEqual(a.direct,a.channel)
assert.notEqual(a.channel,b.channel)
const sample={t:'frame',clock:[1,18,0,0,0,0,0]}
const body=await seal(a.key,sample)
assert.deepEqual(await unseal((await sessionKeys(code)).key,body),sample)
await assert.rejects(unseal(b.key,body))
await assert.rejects(unseal(a.key,'!'))

// The public relay is never contacted by npm test. Mimic a broadcast service
// with no WebRTC, including echo, duplicate packets and unrelated events.
const sockets=new Set(),original=globalThis.WebSocket
class TestSocket{
 constructor(url){
  this.url=url;this.bufferedAmount=0;this.readyState=0
  sockets.add(this)
  setImmediate(()=>{if(sockets.has(this)){this.readyState=1;this.onopen()}})
 }
 send(text){
  const message=JSON.parse(text)
  for(const s of sockets)if(s.url===this.url){
   for(const payload of ['junk',message,message])s.onmessage({data:JSON.stringify({message:payload})})
  }
 }
 close(){this.readyState=3;sockets.delete(this);this.onclose?.()}
}
async function until(condition){
 for(let n=0;n<400;n++){if(condition())return;await delay(5)}
 assert.fail('Room did not reach expected state')
}
globalThis.WebSocket=TestSocket
const rooms=[]
try{
 for(const coop of [false,true]){
  const errors=[],events=[]
  function join(code){
   const r=createRoom({code,coop:code?!coop:coop,change(){},issue:msg=>errors.push(msg),
    message:(obj,seat)=>events.push([r.seat,obj.t,seat])})
   rooms.push(r);return r
  }
  const host=join()
  await until(()=>host.ready)
  assert(validCode(host.code))
  assert([...sockets].every(s=>!s.url.includes(host.code)))
  const guests=Array.from({length:3},()=>join(host.code))
  await until(()=>guests.every(g=>g.ready&&g.teams.length===4))
  assert.deepEqual(host.teams,coop?[0,0,0,0]:[0,1,0,1])
  assert.deepEqual(guests.map(g=>g.seat).sort(),[1,2,3])
  assert(host.relayed)
  guests[1].close()
  await until(()=>host.peers.length===2&&guests[0].teams.length===3&&guests[2].teams.length===3)
  const replacement=join(host.code)
  await until(()=>replacement.ready)
  assert.equal(replacement.seat,3)
  host.started=true
  const late=join(host.code)
  await until(()=>errors.length>0)
  assert(!late.ready)
  assert.match(errors.shift(),/complet/)
  assert.equal(host.peers.length,3)
  host.broadcast({t:'start'})
  host.broadcast(sample)
  replacement.broadcast({t:'input',v:[1,0,1,0,-1,.55]})
  await until(()=>events.length>=7)
  for(let i=1;i<=3;i++){
   assert.deepEqual(events.filter(e=>e[0]===i),[[i,'start',0],[i,'frame',0]])
  }
  assert.deepEqual(events.filter(e=>e[0]===0),[[0,'input',3]])
  assert.deepEqual(errors,[])
  // A seat is kept for a player who drops out, and the others keep theirs.
  const lost=[],returned=[]
  const h=createRoom({coop,change(){},issue:m=>errors.push(m),message:(obj,seat)=>events.push([0,obj.t,seat]),
   away:s=>lost.push(s),back:s=>returned.push(s)})
  rooms.push(h);await until(()=>h.ready)
  const enter=token=>{const r=createRoom({code:h.code,token,change(){},issue(){},message(){}});rooms.push(r);return r}
  const first=enter('one');await until(()=>first.ready)
  const second=enter('two');await until(()=>second.ready)
  h.started=true;first.close()
  await until(()=>lost.length===1);assert.deepEqual(lost,[1])
  events.length=0;second.broadcast({t:'input',v:[1,0,1,0,-1,.55]})
  await until(()=>events.length===1);assert.equal(events[0][2],2)
  const again=enter('one');await until(()=>again.ready&&returned.length===1)
  assert.equal(again.seat,1);assert.deepEqual(returned,[1]);assert.equal(again.teams.length,3)
  events.length=0;again.broadcast({t:'input',v:[0,1,1,0,-1,.55]})
  await until(()=>events.length===1);assert.equal(events[0][2],1)
  // A reload can arrive before the host notices the old connection died.
  const reload=enter('two');await until(()=>reload.ready&&returned.length===2)
  assert.equal(reload.seat,2);assert.equal(h.peers.length,2)
  h.close();host.close()
  await until(()=>sockets.size===0)
 }
}finally{
 for(const room of rooms)room.close()
 globalThis.WebSocket=original
}
console.log('Encrypted relay, four seats, rejoining, ordered snapshots and guest controls passed.')

// Reload before the old socket times out. The new connection starts sending
// movement from sequence 1, regardless of how long the first session lasted.
for(const coop of [false,true]){
 const m=new SharedMatch(squad,{seconds:90,skill:1},()=>{},sides(coop,4))
 const h=m.humans[1],p=h.p
 const make=(seq,key,x=1)=>({g:h.g,seq,v:[x,0,1,0,commands.indexOf(key),.72]})
 m.wait=false;m.dead=null;h.g=1
 m.remoteInput(1,make(480),1200)
 assert.equal(h.seq,480);assert(h.run)
 const old=make(481,'KeyX')
 m.setAway(1,false);h.g++
 assert.equal(h.p,p);assert(!h.run&&!h.seq)
 m.remoteInput(1,make(1,null,-1),1210)
 m.remoteInput(1,old,1215)
 assert.equal(h.seq,1);assert.deepEqual(h.move,[-1,0])
 assert.equal(new Set(m.humans.map(s=>s.p)).size,4)
 // A fast position overtakes the reliable button. Keep the new direction,
 // execute the button once, and drop any older button that arrives later.
 m.claim(p);m.follow()
 const play=make(2,'Space');play.charged=m.p.indexOf(p)
 const actions=[],control=m.control.bind(m)
 m.control=(...args)=>{actions.push(args[1]);control(...args)}
 m.remoteInput(1,make(3,null,-1),1220)
 m.remoteInput(1,play,1230)
 m.remoteInput(1,play,1240)
 m.remoteInput(1,make(1,'KeyV'),1250)
 assert.deepEqual(actions,['Space'])
 assert.equal(m.travel.kind,'pass')
 assert.equal(h.seq,3);assert.deepEqual(h.move,[-1,0]);assert.equal(h.seen,1220)
 // A charge for the old receiver must not switch, tackle or shoot after a turnover.
 const before=h.p
 m.claim(m.teams[1-h.side][5])
 for(const [k,key] of ['KeyV','Space','KeyX'].entries()){
  m.remoteInput(1,{...make(k+4,key),charged:m.p.indexOf(before)},1260+k)
 }
 assert.deepEqual(actions,['Space'])
 assert.equal(h.p,before)
 m.claim(h.p)
 m.remoteInput(1,{...make(7,'KeyX'),charged:m.p.indexOf(m.teams[h.side][0])},1270)
 assert.deepEqual(actions,['Space'])
 // A real disconnect also clears pending one-touch actions. Lost seats
 // cannot steer the replacement AI while waiting to reconnect.
 const receiver=h.p
 m.owner=null;m.travel={p:m.teams[h.side][1],kind:'pass',target:receiver,age:.1}
 m.remoteInput(1,{...make(8,'KeyX'),charged:m.p.indexOf(receiver)},1280)
 assert.equal(receiver.volley.power,.72)
 m.setAway(1,true)
 m.remoteInput(1,make(9,'Space'),1290)
 assert(!receiver.volley&&!h.run&&h.away)
 assert.deepEqual(actions,['Space','KeyX'])
 m.setAway(1,false);h.g++
 m.remoteInput(1,make(1),1300)
 assert.equal(h.seq,1);assert(h.run)
}
console.log('Fast reload, reordered buttons, charged actions, absence and co-op controls passed.')
