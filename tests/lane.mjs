import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Match} from '../src/match.js'
import {margin} from '../src/lane.js'
const squad=JSON.parse(readFileSync(new URL('../src/roster.json',import.meta.url)))
// A runner ahead, and optionally an opponent standing right in the way.
function scene(opts={},foe){
 const m=new Match(structuredClone(squad),{seconds:180,skill:1,fouls:0,loose:0,offside:0,air:0,shoulder:0,...opts},()=>{}),d=m.dir(0)
 m.dead=null;m.wait=false
 for(const p of m.p)Object.assign(p,{x:-d*45,z:p.side?30:-30,vx:0,vz:0})
 const a=m.teams[0][8],q=m.teams[0][9]
 Object.assign(a,{x:0,z:0});Object.assign(q,{x:d*13,z:1,vx:d*5})
 if(foe)Object.assign(m.teams[1][5],{x:d*foe[0],z:foe[1]})
 m.claim(a);m.active=a;m.follow();q.call=2;return {m,a,q,d}
}
const play=s=>{s.m.fire('pass',s.q,[s.d,0],true,.45);const {lead}=s.m.travel;let n=0
 while(!s.m.owner&&n++<240)s.m.update(1/60,[0,0],false,0);return {lead,owner:s.m.owner}}
{
 const open=play(scene()),same=play(scene({lane:0}))
 assert.deepEqual(open.lead,same.lead,'an open way stays as it was');assert(open.lead)
}
{
 const shut=scene({lane:0},[7,.6]),old=play(shut);assert.equal(old.owner?.side,1,'straight into the opponent')
 const s=scene({},[7,.6]),{lead,owner}=play(s);assert.equal(owner,s.q,'threaded past the opponent')
 assert(Math.abs(lead.z-old.lead.z)<=6.1&&s.d*lead.x>13,'still about where the runner is going')
}
{
 const {m,a,d}=scene({},[7,0]);assert(margin(m,a,{x:d*16,z:0},19)<0);assert(margin(m,a,{x:d*8,z:-14},19)>.5)
}
console.log('Verified through balls that find the open lane.')
