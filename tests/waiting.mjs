// Habits of standing players: never near the ball, never sudden, different for
// everyone, and gone the moment somebody sets off.
import assert from 'node:assert/strict'
import {habit,wait,PLAIN,HIPS,LOOK,CALL,KNEES} from '../src/waiting.js'
const seen=new Set();let busy=0,n=0,same=0
for(let id=0;id<34;id++){
 let last=habit(id,0,40)
 for(let t=0;t<120;t+=1/60){
  const h=habit(id,t,40);n++;seen.add(h.k);if(h.w>.5)busy++
  assert(h.w>=0&&h.w<=1);assert(Math.abs(h.w-(h.k===last.k||h.w<.05||last.w<.05?last.w:h.w))<.13,'eases in and out');last=h
  assert.equal(habit(id,t,10).k,PLAIN);assert.notEqual(habit(id,t,20).k,KNEES)
  same+=habit((id+1)%34,t,40).k===h.k&&h.w>.5
 }
}
assert.deepEqual([...seen].sort(),[PLAIN,HIPS,LOOK,CALL,KNEES]);assert(busy/n>.2&&busy/n<.5,`busy ${busy/n}`);assert(same/busy<.6)
// Setting off drops it within a fifth of a second.
const o={},by={crouch(){},hands(){},turn(){},setArm(){},arm(){},solve(){},at:()=>({clone(){return this}}),P:Array.from({length:17},()=>({x:0,y:0,z:0}))}
let id=0,t=0;while(!(habit(id,t,40).w>=1))t+=1/60
for(let i=0;i<60;i++)wait(by,{},o,{rest:1,far:40,clock:t,dt:1/60,id,jump:false})
assert(o.waits.w>.99);for(let i=0;i<12;i++)wait(by,{},o,{rest:0,far:40,clock:t,dt:1/60,id,jump:false});assert.equal(o.waits.w,0)
console.log(`Standing players do something ${Math.round(100*busy/n)} % of the time.`)
