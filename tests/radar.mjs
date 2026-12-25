// The mini map: where everyone is, and who gets the ball next.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Match} from '../src/match.js'
import {heading} from '../src/feel.js'
import {chart,marks} from '../src/radar.js'
const squad=JSON.parse(readFileSync(new URL('../src/roster.json',import.meta.url)))
const m=new Match(squad,{seconds:600,skill:1},()=>{})

// Up, down, left and right mean the same on the map as on the stick.
const near=(a,b)=>a.forEach((v,i)=>assert(Math.abs(v-b[i])<1e-9,a+' '+b))
const flat=chart(300);near(flat.at(0,0),[150,flat.h/2])
assert(flat.at(10,0)[0]>150&&flat.at(0,10)[1]>flat.h/2)
for(const dir of [1,-1]){const up=chart(160,true,dir);assert(up.h>up.w)
 assert(up.at(dir*10,0)[1]<up.h/2,'forwards is up');assert(up.at(0,dir*10)[0]>80)}
for(const c of [flat,chart(160,true)])for(const x of [-52.5,52.5])for(const z of [-34,34]){const [a,b]=c.at(x,z);assert(a>0&&b>0&&a<c.w&&b<c.h)}

// Everyone who is on the pitch, numbers for your own side only.
const a=m.active,to=m.teams[0].find(p=>p!==a),gone=m.teams[1][4]
let list=marks(m,to);assert.equal(list.length,22);assert.equal(list.at(-1).p,a);assert.equal(list.at(-2).p,to)
assert(list.every(q=>(q.no===null)===(q.p.side===1)))
gone.off=true;list=marks(m,null);assert.equal(list.length,21);assert(!list.some(q=>q.p===gone));gone.off=false

// The name shown is the one who gets it, also with the stick half way.
let same=0
for(let i=0;i<48;i++){
 const g=new Match(squad,{seconds:600,skill:[.7,1][i%2],offside:0},()=>{}),p=g.teams[0][5+i%6],t=i/48*Math.PI*2,stick=[Math.cos(t)*.45,Math.sin(t)*.45]
 g.wait=false;g.elapsed=5;g.active=g.owner=p;g.b.x=p.x;g.b.z=p.z
 const shown=g.receiver(p,'Space',heading(stick));g.action('Space',stick,.5)
 assert.equal(g.travel.target,shown);same++
}
console.log('Mini map checks passed',same)
