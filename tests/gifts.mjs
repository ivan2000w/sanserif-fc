import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Match} from '../src/match.js'
import {SharedMatch,sides} from '../src/multiplayer.js'
import {GuestMotion} from '../src/guest.js'
import {trait,plain,pace} from '../src/character.js'
import {strengths,gifts,give,offered,usual,validGifts,readGifts} from '../src/gifts.js'
const squad=JSON.parse(readFileSync(new URL('../src/roster.json',import.meta.url))),dt=1/90
const fresh=()=>new Match(squad,{seconds:90,skill:1,fouls:0},()=>{})
const none=Array.from({length:32},()=>null)
const with_=(m,p,...list)=>{m.gifts=[...none];m.gifts[p.id]=list;return p}

// Two different strengths for each of the 32, and every strength is somebody's.
assert.equal(gifts.length,32)
gifts.forEach((g,id)=>assert(validGifts(g,id),'player '+id))
assert.deepEqual([...new Set(gifts.flat())].sort(),Object.keys(strengths).sort())
for(const p of squad)assert.equal(gifts[p.id].includes('reflexe'),p.role==='GB')

// Changing one: no duplicates, nothing a keeper cannot use, bad data ignored.
{
 const id=10,[a,b]=gifts[id]
 give(id,0,b);assert.deepEqual(gifts[id],[b,a]);give(id,0,a);assert.deepEqual(gifts[id],[a,b])
 give(id,1,'reflexe');assert.deepEqual(gifts[id],[a,b]);assert(!offered(0).includes('frappe'))
 assert.deepEqual(readGifts(null),squad.map((_,i)=>usual(i)))
 const odd=readGifts([['vite','vite'],['constructor','vite'],'x',{},['vite','roc']])
 assert.deepEqual(odd[0],usual(0));assert.deepEqual(odd[1],usual(1));assert.deepEqual(odd[4],['vite','roc'])
}
// Fast means fast, under the player's own control as well as the computer's.
for(const own of [true,false]){
 const run=gift=>{
  const m=fresh(),p=with_(m,m.teams[0][9],gift,'tete');m.wait=false
  Object.assign(p,{x:-30,z:0,vx:0,vz:0});let t=0
  while(p.x<10&&t<20){own?m.move(p,1,0,9.25*pace(m,p),dt):m.walk(p,60,0,8,dt);t+=dt}
  return t
 }
 const gain=1-run('vite')/run('passe');assert(gain>.03&&gain<.07,'gain '+gain)
}
// A heavy shot is faster and still goes where it was aimed.
{
 const at=gift=>{
  const m=fresh(),p=with_(m,m.teams[0][9],gift,'tete')
  Object.assign(p,{x:35,z:4,vx:0,vz:0,ang:Math.PI/2});m.claim(p);m.follow();m.fire('shot',null,[0,1],false,.6)
  const v=Math.hypot(m.b.vx,m.b.vz),b={...m.b};let y=b.y,vy=b.vy,x=b.x,z=b.z
  const curl=m.travel.curl;let vz=b.vz,age=0
  while(x<52.5){age+=dt;if(age<m.travel.flight)vz+=curl*dt;x+=b.vx*dt;z+=vz*dt;y+=vy*dt;vy-=9.81*dt;if(y<.2){y=.2;vy=0}}
  return {v,z,y}
 }
 // Every shot has its own spread, so compare the average of many.
 const mean=gift=>{const n=600,sum={v:0,z:0,y:0};for(let i=0;i<n;i++)for(const [k,v] of Object.entries(at(gift)))sum[k]+=v/n;return sum}
 const a=mean('passe'),b=mean('frappe')
 assert(b.v>a.v*1.05);assert(Math.abs(a.z-b.z)<.3,'aim '+a.z+' '+b.z);assert(Math.abs(b.y-a.y)<.2,'height '+a.y+' '+b.y)
}
// Reach of a keeper, by finisher and by reflexes.
{
 const m=fresh(),p=m.teams[0][9],k=m.teams[0][0],t={kind:'shot',pace:26,p,near:true}
 m.gifts=[...none];const usualReach=m.reach(t,m.teams[1][0])
 m.gifts[p.id]=['finition','vite'];assert(m.reach(t,m.teams[1][0])<usualReach)
 assert.equal(m.reach({...t,near:false},m.teams[1][0]),usualReach)
 m.gifts[k.id]=['reflexe','passe'];assert(m.reach({...t,near:false},k)>usualReach)
}
// Equal for everyone when a friend plays the visitors; kept against the computer.
{
 const duel=new SharedMatch(squad,{seconds:45,skill:1},()=>{},sides(false,2)),coop=new SharedMatch(squad,{seconds:45,skill:1},()=>{},sides(true,2))
 for(const p of duel.p)assert.equal(trait(duel,p),plain)
 assert(coop.teams[0].some(p=>pace(coop,p)>1));assert(new GuestMotion())
}
console.log('gifts ok')
