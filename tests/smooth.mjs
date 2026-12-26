// What the hand and the eye notice: the stick, the first step, the camera and
// how the picture adapts to the machine.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {stick} from '../src/stick.js'
import {glide,follower} from '../src/follow.js'
import {pacer,levels,report} from '../src/pace.js'
import {Match} from '../src/match.js'
import {SharedMatch,packet,packPlayers} from '../src/multiplayer.js'
import {GuestMotion} from '../src/guest.js'
import {fly,low} from '../src/flight.js'
import {turnLimit} from '../src/feel.js'
const {hypot,atan2,abs,PI,sin,cos}=Math,squad=JSON.parse(readFileSync(new URL('../src/roster.json',import.meta.url)))
// Every direction of the stick arrives as it is, and speed starts from nothing
for(let a=0;a<2*PI;a+=.01)for(const r of [.2,.5,.95]){const [x,z]=stick(r*cos(a),r*sin(a));assert(abs(sin(atan2(z,x)-a))<1e-9)}
assert.deepEqual(stick(.09,-.1),[0,0]);assert(hypot(...stick(.15,0))<.02);assert.equal(hypot(...stick(0,-1)),1);assert(hypot(...stick(.72,.72))<=1+1e-9);assert.deepEqual(stick(undefined,NaN),[0,0])
// The steered player answers quickly, on the acceleration legs can show
function turn(from,to,run){
 const m=new Match(squad,{seconds:900,skill:1,fouls:0,offside:0},()=>{}),p=m.teams[0][9],dt=1/90,top=run?9.25:7.22;m.wait=false;m.bot=()=>{}
 const hold=()=>{m.active=p;m.manual=99;m.owner=m.teams[1][0];m.elapsed=9;m.delay=0}
 Object.assign(p,{x:0,z:0,ang:PI/2});for(let i=0;i<200;i++){hold();m.update(dt,from,run,false);p.x*=.97}
 const want=to.map(k=>k*top),gap=()=>hypot(want[0]-p.vx,want[1]-p.vz),first=gap();let time=0,most=0
 for(let i=1;i<200;i++){const v=[p.vx,p.vz];hold();m.update(dt,to,run,false);most=Math.max(most,hypot(p.vx-v[0],p.vz-v[1])/dt);if(gap()<first*.5){time=i*dt;break}}
 return {time,most}
}
for(const [name,from,to,run,limit] of [['start',[0,0],[1,0],false,.2],['turn at a jog',[1,0],[0,1],false,.25],['turn at a sprint',[1,0],[0,1],true,.31],['turn back',[1,0],[-1,0],false,.35]]){
 const {time,most}=turn(from,to,run);assert(time>0&&time<limit,name+' '+time);assert(most<=24.5,name+' '+most)}
// The camera follows without a jump in its speed, and arrives
{const g=glide(.3);let v=0,x=0;for(let i=0;i<120;i++){const y=g.to(10,1/60),w=(y-x)*60;assert(abs(w-v)<9);assert(y<=10.001);v=w;x=y}assert(abs(x-10)<.01)
 const a=glide(.3),b=glide(.3);for(let i=0;i<60;i++)a.to(5,1/60);for(let i=0;i<30;i++)b.to(5,1/30);assert(abs(a.at-b.at)<1e-6,'same at any picture rate')
 const f=follower(),p={x:3,z:2,vx:0,vz:0},cut=f.move(f.open(p,null,p,.016,true),.016,true);assert(abs(cut[0]-3)<1e-9)}
// Fewer pixels when that helps, the sharp picture back when it does not
{const run=(p,cost,seconds)=>{for(let t=0;t<seconds;){const dt=cost(p.scale);p.frame(dt);t+=dt}return p.level}
 assert.equal(run(pacer(),()=>1/60,60),0);assert.equal(run(pacer(),()=>1/120,60),0)
 assert.equal(run(pacer(),()=>1/30,60),0,'held at 30 by the browser')
 const gpu=s=>Math.max(1/60,.03*s*s);const p=pacer();const at=run(p,gpu,20);assert(at>=1&&at<=2)
 let changes=0;for(let t=0;t<200;){const dt=gpu(p.scale);changes+=p.frame(dt);t+=dt}assert(changes<=3,'no back and forth '+changes)
 const slow=pacer();assert.equal(run(slow,s=>.05*s*s,40),levels.length-1)
 assert.match(report(p.seen),/^\d+ images par seconde/);assert.equal(report(pacer().seen),'')}
// Replay a sprint, a full reversal and a stop against a local reference.
// Host inputs are delayed and return frames vary in arrival time.
for(const hz of [30,60,120])for(const coop of [true,false])for(const carrying of [false,true]){
 const make=()=>new SharedMatch(squad,{seconds:180,skill:1},()=>{},[0,coop?0:1])
 const host=make(),guest=make(),ref=make(),motion=new GuestMotion()
 for(const m of [host,guest,ref]){
  m.wait=false;m.elapsed=4;m.dead=null;m.owner=m.teams[0][3]
  const h=m.humans[1];h.p=m.teams[h.side][8]
  Object.assign(h.p,{x:0,z:0,ang:0,vx:0,vz:0})
  if(carrying){m.claim(h.p);m.roll=null;m.follow()}
 }
 const directions=[[1,0],[0,1],[-1,0],[1,0],[0,-1],[0,0]]
 const up=[],down=[],sub=Math.ceil(90/hz),dt=1/hz/sub
 let seen=-1,error=0,heading=0
 for(let i=0;i<hz*directions.length;i++){
  const now=i*(1000/hz),move=directions[Math.floor(i/hz)]
  if(i%Math.ceil(hz/20)===0||i%hz===0)
   up.push({at:now+55,seq:motion.record(now,move,true,0),v:[...move,1,0,-1,.5]})
  while(up[0]?.at<=now)host.remoteInput(1,up.shift(),now)
  Object.assign(ref.humans[1],{move,run:true})
  for(const m of [host,ref])for(let j=0;j<sub;j++){
   m.humanStep(m.humans[1].p,m.humans[1],dt)
   if(carrying)m.follow(dt)
  }
  if(i%Math.ceil(hz/30)===0){
   const frame=packet(host),h=host.humans[1]
   frame.ack=[null,h.seq?[h.seq,now-h.seen]:null]
   if(!coop)frame.p=packPlayers(frame.p)
   down.push({at:now+55+16*(1+sin(i*13)),frame,i})
  }
  const {x,z,ang}=guest.active
  while(down[0]?.at<=now){
   const item=down.shift()
   if(item.i>seen){assert(motion.snapshot(guest,item.frame,1,now));seen=item.i}
  }
  motion.advance(guest,now,move,true,0)
  if(i<hz)continue
  const a=guest.active,r=ref.humans[1].p
  assert(abs(atan2(sin(a.ang-ang),cos(a.ang-ang)))*hz<=turnLimit+1e-5,'rotation within a running turn')
  assert(hypot(a.x-x,a.z-z)*hz<12,'no jump during correction')
  if(carrying)assert(guest.owner===a&&hypot(guest.b.x-a.x,guest.b.z-a.z)<1.76)
  error+=hypot(r.x-a.x,r.z-a.z)
  heading+=abs(atan2(sin(a.ang-r.ang),cos(a.ang-r.ang)))
 }
 const count=hz*(directions.length-1)
 assert(error/count<.05&&heading/count<.09,'guest follows local changes of direction')
}
// The guest sees the ball bounce, bend and slow down between frames. No
// local ruling, score or possession change can be produced by prediction.
for(const hz of [30,60,90,120])for(const wet of [0,1])for(const spin of [-45,45])for(const mode of ['bounce','curve','roll']){
 const make=()=>new SharedMatch(squad,{seconds:180,skill:1,weather:wet?2:0},()=>{},[0,1])
 const host=make(),guest=make(),motion=new GuestMotion()
 Object.assign(host,{wait:false,dead:null,owner:null,last:host.teams[0][8]})
 host.travel={kind:'pass',p:host.last,age:.3}
 const b=host.b
 Object.assign(b,{x:0,z:4,y:mode==='bounce'?.51:mode==='roll'?low:2.2,vx:22,vy:mode==='bounce'?-10:mode==='roll'?0:8,vz:-6,sx:spin/2,sy:spin,sz:-spin})
 const frame=packet(host)
 frame.p=packPlayers(frame.p)
 assert(motion.snapshot(guest,frame,1,0))
 assert.equal(guest.b.sy,spin)
 const sub=Math.ceil(90/hz)
 for(let i=1;i*1000/hz<=95;i++){
  for(let j=0;j<sub;j++)fly(b,1/hz/sub)
  motion.advance(guest,i*1000/hz,[0,0],false,0)
  assert(guest.b.y>=low&&hypot(guest.b.x-b.x,guest.b.y-b.y,guest.b.z-b.z)<.002,'follow the host arc')
  assert(!guest.owner&&!guest.delay&&guest.elapsed===host.elapsed)
 }
 motion.advance(guest,100,[0,0],false,0)
 const stopped={...guest.b}
 for(const at of [120,220])motion.advance(guest,at,[0,0],false,0)
 assert.deepEqual(guest.b,stopped,'freeze the forecast in an outage')
 for(const spin of [[0,1],[0,NaN,0],[0,2000,0]])assert(!motion.snapshot(guest,{...frame,spin},1,225))
 assert.deepEqual(guest.b,stopped)
 // A new strike has reversed the direction since the last snapshot.
 const fresh=packet(host)
 delete fresh.spin
 fresh.b[3]=-15
 assert(motion.snapshot(guest,fresh,1,230))
 assert.equal(guest.b.x,fresh.b[0])
 assert.equal(guest.b.sy,0,'old hosts do not leave stale spin')
 host.claim(host.teams[0][7]);host.follow()
 assert(motion.snapshot(guest,packet(host),1,260))
 assert(guest.owner===guest.teams[0][7]&&!motion.flight)
}
console.log('smooth ok')
