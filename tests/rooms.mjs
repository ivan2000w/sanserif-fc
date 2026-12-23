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
