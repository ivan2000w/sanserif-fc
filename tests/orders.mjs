import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Match} from '../src/match.js'
import {SharedMatch,input,commands} from '../src/multiplayer.js'
const squad=JSON.parse(readFileSync('./src/roster.json')),opts={seconds:180,skill:1,fouls:0}
const open=m=>{m.dead=null;m.wait=false;m.guard=0;m.elapsed=9;return m}
{
 // The right stick takes over the player it points at, never one behind.
 const m=open(new Match(structuredClone(squad),opts,()=>{})),o=m.teams[1][10];m.claim(o);m.active=m.teams[0][6]
 Object.assign(m.active,{x:0,z:0});m.teams[0].forEach((p,i)=>{if(p!==m.active)Object.assign(p,{x:-30-i,z:0})})
 const right=m.teams[0][7],up=m.teams[0][3];Object.assign(right,{x:12,z:2});Object.assign(up,{x:1,z:-14})
 m.action('Switch',[0,0],.5,0,[1,0]);assert.equal(m.active,right)
 m.active=m.teams[0][6];m.action('Switch',[0,0],.5,0,[0,-1]);assert.equal(m.active,up)
 m.action('Switch',[0,0],.5,0,[0,-1]);assert.equal(m.active,up,'nobody further up')
 m.update(1/60,[0,0]);assert.equal(m.active,up)
 // Not with the ball: there the stick dribbles.
 m.claim(right);m.action('Switch',[0,0],.5,0,[-1,0]);assert.equal(m.active,right)
}
{
 // A run on request: he goes, gains ground, and stays onside.
 let went=0,total=0
 for(let g=0;g<40;g++){
  const m=open(new Match(structuredClone(squad),{...opts,loose:0},()=>{})),d=m.dir(0),o=m.teams[0][8];m.claim(o);m.active=o
  Object.assign(o,{x:0,z:g%2?8:-8})
  m.teams[1].forEach(q=>q.block=0)
  m.action('Run',[d,0],.5);const p=m.teams[0].find(q=>q.sent);assert(p&&p!==o&&p.slot)
  const from=p.x*d
  for(let i=0;i<110&&m.owner===o;i++){m.guard=1;m.update(1/60,[0,0])}
  total++;if(p.x*d>from+4||m.support?.runs.some(r=>r.p===p&&Math.abs(r.x-p.x)<3))went++
  if(m.owner===o){m.action('KeyC',[0,0],.45);assert.equal(m.travel?.target,p,'the ball goes to the runner');assert(!m.ahead?.some(q=>q.p===p&&Math.abs(q.x-q.line)>1.5))}
 }
 assert(went>=total*.85,went+' of '+total+' runs')
}
{
 // Among friends nobody takes over a friend's player.
 const m=open(new SharedMatch(structuredClone(squad),opts,()=>{},[0,0,1]));m.claim(m.teams[1][10])
 const [a,b]=m.humans
 m.teams[0].forEach((p,i)=>Object.assign(p,{x:-30-i,z:0}));Object.assign(a.p,{x:0,z:0});Object.assign(b.p,{x:9,z:0});const q=m.teams[0].find(p=>p.slot&&p!==a.p&&p!==b.p);Object.assign(q,{x:14,z:1})
 m.control(0,'Switch',[0,0],.5,0,[1,0]);assert.equal(a.p,q);assert.notEqual(b.p,q)
 assert.equal(input([0,0,0,0,commands.indexOf('Switch'),.5,0,1,0]).key,'Switch')
}
{
 // A winger near the goal line finds three team-mates on their way into the box.
 let filled=0
 for(const z of [-26,26]){
  const m=open(new Match(structuredClone(squad),{...opts,loose:0},()=>{})),d=m.dir(0),[o]=[m.teams[0][7]]
  m.teams[0].forEach((p,i)=>{if(p.slot&&p.post.line>1)Object.assign(p,{x:d*(22+i%3),z:(i-7)*5})})
  Object.assign(o,{x:d*40,z});m.claim(o);m.active=o
  for(let i=0;i<170&&m.owner===o;i++){m.guard=1;m.update(1/60,[0,0])}
  filled+=m.teams[0].filter(p=>p!==o&&p.x*d>36&&Math.abs(p.z)<20).length
 }
 assert(filled>=5,filled+' in the box for two crosses')
}
console.log('Verified picking a player with the right stick and sending a team-mate on a run.')
