// Two players on one device: seats, keys, controllers, a whole match.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {SharedMatch} from '../src/multiplayer.js'
import {Duo,devices,keymaps} from '../src/duo.js'

const squad=JSON.parse(readFileSync(new URL('../src/roster.json',import.meta.url)))
const make=teams=>new SharedMatch(squad,{seconds:45,skill:.8,fouls:0},()=>{},teams)
const pad=index=>({index,axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false}))})

// Seats
const kinds=(p,t)=>devices(p,t).map(d=>d.map||d.kind)
assert.deepEqual(kinds([],false),['left','right']);assert.deepEqual(kinds([],true),['touch','touch'])
assert.deepEqual(kinds([pad(0)],false),['whole','pad']);assert.deepEqual(kinds([pad(0),pad(3)],true),['pad','pad'])
for(const k of Object.keys(keymaps.left))assert(!(k in keymaps.right),'no key belongs to both')

// Each half of the keyboard moves its own player
{const m=make([0,1]),d=new Duo(devices([],false))
 d.key(m,'KeyD',true,0);d.key(m,'ArrowUp',true,0);d.key(m,'ShiftRight',true,0);d.step(m,0)
 assert.deepEqual(m.humans[0].move,[1,0]);assert.deepEqual(m.humans[1].move,[0,-1]);assert(m.humans[1].run&&!m.humans[0].run)
 d.key(m,'KeyD',false,9);d.step(m,9);assert.deepEqual(m.humans[0].move,[0,0])
 // The kick-off belongs to the first player: the other one can't take it.
 const p=m.owner;assert.equal(m.humans[0].p,p)
 d.key(m,'KeyK',true,10);d.key(m,'KeyK',false,200);assert.equal(m.owner,p)
 d.key(m,'KeyF',true,10);d.step(m,300);assert(p.windup>.2);d.key(m,'KeyF',false,400);assert.equal(m.owner,null);assert.equal(p.windup,0)}

// Hold for power, shoot then pass for a fake, a tap for a dribble
{const m=make([0,1]),d=new Duo(devices([],false)),seen=[],control=m.control;m.wait=false
 m.control=function(...a){seen.push(a)}
 d.key(m,'KeyG',true,0);d.key(m,'KeyG',false,850);assert.deepEqual([seen[0][0],seen[0][1],seen[0][3]],[0,'KeyX',1])
 d.key(m,'KeyG',true,1000);d.key(m,'KeyF',true,1100);assert.equal(seen[1][1],'Feint');d.key(m,'KeyG',false,1200);d.key(m,'KeyF',false,1200);assert.equal(seen.length,2)
 d.key(m,'KeyV',true,2000);d.key(m,'KeyV',false,2100);assert.equal(seen[2][1],'Skill')
 d.key(m,'KeyV',true,3000);d.step(m,3400);assert.equal(m.humans[0].press,2);d.key(m,'KeyV',false,3500);assert.equal(seen.length,3)
 d.key(m,'KeyL',true,4000);assert.deepEqual(seen[3].slice(0,2),[1,'KeyX'],'a tackle is immediate')}

// Controllers, one unplugged
{const m=make([0,0]),a=pad(0),b=pad(2),d=new Duo(devices([a,b],false))
 b.axes[0]=-1;b.buttons[7].pressed=true;d.pads(m,0,[a,b]);d.step(m,0);assert.deepEqual(m.humans[1].move,[-1,0]);assert(m.humans[1].run);assert(!d.lost)
 b.buttons[9].pressed=true;d.pads(m,1,[a,b]);assert(d.menu);d.pads(m,2,[a,b]);assert(!d.menu)
 d.pads(m,3,[a]);assert(d.lost);d.step(m,3);assert.deepEqual(m.humans[1].move,[0,0])}

// Whole matches, both ways, driven from the keyboard
for(const teams of [[0,1],[0,0]]){
 const m=make(teams),d=new Duo(devices([],false));let t=0,n=0;const touched=[0,0]
 const K=[['KeyD','KeyA','KeyS','KeyW','KeyF','KeyG'],['ArrowRight','ArrowLeft','ArrowDown','ArrowUp','KeyK','KeyL']],on=new Set()
 while(!m.over&&n++<90*600){
  if(m.interval){d.clear();m.second();continue}
  t+=1000/90
  if(n%18===0)for(const i of [0,1]){
   const h=m.humans[i],p=h.p,mine=m.owner===p,dir=m.dir(h.side),goal=52.5*dir-p.x,x=mine?dir:m.b.x-p.x,z=mine?-p.z/20:m.b.z-p.z
   if(mine)touched[i]++
   const want=new Set([x>.5&&K[i][0],x<-.5&&K[i][1],z>.5&&K[i][2],z<-.5&&K[i][3],n%36===0&&(mine&&Math.abs(goal)<20?K[i][5]:mine?K[i][4]:Math.abs(x)+Math.abs(z)<2&&K[i][5])].filter(Boolean))
   for(const k of K[i])if(want.has(k)!==on.has(k)){d.key(m,k,want.has(k),t);want.has(k)?on.add(k):on.delete(k)}
  }
  d.step(m,t);m.onlineUpdate(1/90);m.active=m.local
  assert(m.humans[0].p!==m.humans[1].p,'never the same player')
  assert(m.p.every(p=>Number.isFinite(p.x+p.z)))
 }
 assert(m.over);assert(touched[0]>5&&touched[1]>5,'both get the ball '+touched)
}
console.log('duo ok')
