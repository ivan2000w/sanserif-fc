// The ball moves like a real football: over grass, through the air and at the feet.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Match} from '../src/match.js'
import {SharedMatch} from '../src/multiplayer.js'
import {fly,aim,push,spin,drop,later} from '../src/flight.js'
const {hypot,abs,round,max}=Math,dt=1/90
const ball=o=>({x:0,y:.205,z:0,vx:0,vy:0,vz:0,sx:0,sy:0,sz:0,...o})
const go=(b,t)=>{const n=round(t*90);for(let i=0;i<n;i++)fly(b,t/n);return b}
// A fall from 2 m comes back 0.6 to 1 m, and a ball from the test ramp rolls
// 4 to 10 m: the marks for an excellent pitch.
{const b=ball({y:2.205});let top=0,up=false;for(let i=0;i<120;i++){const v=b.vy;fly(b,dt);if(v<0&&b.vy>0&&up)break;up||=b.vy>0;if(up)top=max(top,b.y-.205)}assert(top>.6&&top<1,'rebound '+top)
 const r=ball({vx:3.43,sz:-3.43/.11});for(let i=0;i<900;i++)fly(r,dt);assert(r.x>4&&r.x<10,'ramp '+r.x);assert(r.vx<.01,'it comes to rest')}
// Struck to a place, it gets there in the time asked for, with any spin
for(const [to,t,back,side] of [[{x:20,y:1.5,z:3},.7,6,0],[{x:25,y:1.8,z:-3},1,0,60],[{x:40,y:.205,z:5},1.8,12,0],[{x:18,y:2,z:-9},1.2,-5,22]]){
 const b=ball();spin(b,to.x,to.z,back,side);aim(b,to,t);const v=hypot(b.vx,b.vy,b.vz),q=later({...b},t/2);go(b,t)
 assert(hypot(b.x-to.x,b.z-to.z)<.35&&abs(b.y-to.y)<.25,JSON.stringify([to,b]));assert(hypot(b.vx,b.vy,b.vz)<v,'air slows it down')
 if(side===60)assert(abs(q.z-to.z*q.x/to.x)>.5,'it bends')}
for(const [d,t] of [[8,.6],[20,1.3]]){const b=ball();push(b,{x:d,z:0},t);const v=b.vx;go(b,t);assert(abs(b.x-d)<.3);assert(b.vx<v&&abs(b.vx+.11*b.sz)<1.5,'it has begun to roll')}
assert.equal(drop(ball({vx:9,vy:3}),2),null)
// Running with the ball: few touches, and a straight line between them
const squad=JSON.parse(readFileSync(new URL('../src/roster.json',import.meta.url)))
for(const [name,plan,most,often] of [['jog',[[3,[1,0],0]],.95,3],['sprint',[[4,[1,0],1]],1.2,2.5],['turn',[[1.5,[1,0],0],[1.5,[0,1],0]],1.25,4],['back',[[2,[1,0],1],[2,[-1,0],1]],1.6,4],['bend',[[5,t=>[Math.cos(t*1.3),Math.sin(t*1.3)],0]],1.2,6]]){
 const m=new Match(squad,{seconds:900,skill:1,fouls:0,offside:0},()=>{}),p=m.teams[0][9];m.bot=()=>{};for(const q of m.p){q.x=-45;q.z=q.side?-30:30}
 Object.assign(p,{x:0,z:0,ang:Math.PI/2});m.wait=false;m.claim(p);m.follow();let was,wv,time=0,touches=0,bent=0,gap=0,taps=new Set()
 for(const [s,to,run] of plan)for(let i=0;i<s/dt;i++){time+=dt;m.active=p;m.manual=99;m.elapsed=9;m.update(dt,typeof to==='function'?to(i*dt):to,!!run,false);assert.equal(m.owner,p)
  if(time<.6){was=null;continue}
  taps.add(p.tap.half);gap=max(gap,hypot(m.b.x-p.x,m.b.z-p.z))
  const b=[m.b.x,m.b.z],v=was&&[(b[0]-was[0])/dt,(b[1]-was[1])/dt]
  if(v&&wv){const a=hypot(v[0]-wv[0],v[1]-wv[1])/dt;if(a>40)touches++;else if(abs(v[0]*wv[1]-v[1]*wv[0])>.01*hypot(...v)*hypot(...wv)&&hypot(...v)>1)bent++}
  wv=v;was=b}
 console.log(name,'touches a second',(touches/(time-.6)).toFixed(1),'furthest',gap.toFixed(2),'m')
 assert(gap<most,name+' keeps it close: '+gap);assert(touches/(time-.6)<often&&touches>2,name+' touches: '+touches);assert(taps.size>2);assert(bent<time*90*.06,name+': it does not turn on its own '+bent)
}
// In a long bend the ball stays in front, whatever the pace and the bend
for(const run of [false,true])for(const w of [.8,1.2,2,3]){
 const m=new Match(squad,{seconds:9000,skill:1,fouls:0,offside:0},()=>{}),p=m.teams[0][9];m.bot=()=>{};for(const q of m.p){q.x=-45;q.z=q.side?-30:30}
 Object.assign(p,{x:0,z:-9/w});m.wait=false;m.claim(p);m.follow();let least=9,most=0,since=0,longest=0,last
 for(let t=0;t<8;t+=1/60){m.active=p;m.manual=99;m.elapsed=9;m.guard=9;m.update(1/60,[Math.cos(t*w),Math.sin(t*w)],run,false);assert.equal(m.owner,p)
  if(t<1)continue;const x=m.b.x-p.x,z=m.b.z-p.z;least=Math.min(least,x*Math.sin(p.ang)+z*Math.cos(p.ang));most=max(most,hypot(x,z));since+=1/60;if(p.tap!==last){last=p.tap;longest=max(longest,since);since=0}}
 assert(least>.2&&most<1.2&&longest<.9,`bend ${w} ${run}: ${least} ${most} ${longest}`)
}
{
 // A hard pass is killed near the feet, whichever way the player runs and wants to go.
 const {take,carry}=await import('../src/dribble.js'),{stepRate}=await import('../src/motion.js'),hot=[]
 for(let k=0;k<24;k++)for(const turn of [-1.9,-1.4,0,1.4,1.9])for(const run of [-1.5,0,1.5]){
  const p={x:0,z:0,vx:4*Math.sin(turn+run),vz:4*Math.cos(turn+run),wx:4.4*Math.sin(turn),wz:4.4*Math.cos(turn),ang:0,phase:k*Math.PI/12}
  const b={x:.1,y:.11,z:1.5,vx:0,vy:0,vz:-14+p.vz},c=take(b,p),d=1/60
  for(let i=0;i<20&&c.coming;i++){
   p.vx+=(p.wx-p.vx)*.15;p.vz+=(p.wz-p.vz)*.15;p.x+=p.vx*d;p.z+=p.vz*d;p.phase+=stepRate(p,Math.hypot(p.vx,p.vz),true)*d
   carry(b,c,p,d)
  }
  hot.push(Math.hypot(c.vx,c.vz)>7.5)
 }
 const share=hot.filter(Boolean).length/hot.length
 assert(share<.2,`the first touch is soft (${(share*100).toFixed(0)}% too hard)`)
}
// A sprinting receiver turns across a driven pass. Vary the arrival within
// the step, including a trap in the same step as the change of possession.
for(const Type of [Match,SharedMatch])for(const half of [1,2])for(const hz of [30,60,90,120,180])for(const speed of [31,36])for(const offset of [0,.092,.184,.322]){
 const m=new Type(squad,{seconds:90,skill:1,fouls:0,offside:0},()=>{},[0,1])
 m.half=half;m.wait=false;m.dead=null;m.elapsed=5
 const d=m.dir(0),p=m.teams[0][9]
 for(const q of m.p)Object.assign(q,{x:-30*d,z:24,vx:0,vz:0})
 Object.assign(p,{x:0,z:0,ang:-d*Math.PI/2,vx:-d*6.6,vz:0})
 m.active=p;m.owner=null;m.last=m.teams[0][6]
 if(m.humans)Object.assign(m.humans[0],{p,move:[0,1],run:true})
 Object.assign(m.b,{x:d*(-3-offset),z:0,y:.205,vx:d*speed,vy:0,vz:0})
 m.travel={kind:'pass',p:m.last,age:.5,target:p}
 let controlled=false
 for(let j=0;j<hz*.35;j++){
  if(m.humans)m.onlineUpdate(1/hz)
  else m.update(1/hz,[0,1],true,false)
  if(m.owner!==p)continue
  const gap=hypot(m.b.x-p.x,m.b.z-p.z)
  assert(gap>=.2999&&gap<1.76,'ball at feet '+gap)
  if(!controlled&&!m.roll?.coming){
   controlled=true
   assert((m.b.x-p.x)*d<0,'trap on the arriving side')
  }
 }
 assert(controlled&&m.owner===p,'controlled and retained')
}
console.log('roll ok')
