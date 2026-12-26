// The sound and the feel of boot, ball and grass. What happened is read from
// the match picture by picture, so host, guests and solo hear the same.
import {SLIDE,TACKLE} from './acts.js'
import {speakers} from './volume.js'

const {hypot,min,max}=Math
const clamp=(v,a,b)=>max(a,min(b,v))

// Returns the contacts since the last look, each with a force from 0 to 1.
// `mine` is true when the player you control is part of it.
export class Contacts{
 constructor(){this.match=null}
 look(m,me=m.active){
  const b=m.b,o=m.owner,speed=hypot(b.vx,b.vz),list=[]
  const was=this.match===m&&!m.delay&&!this.still?this:null
  if(was){
   // A block or a parry changes the last player without a new kick.
   // Older guest snapshots can omit the flight type on a shot.
   const kind=m.travel?.kind
   if(!o&&(!kind||kind==='pass'||kind==='shot')&&(was.o||was.key!==m.travel?.p&&m.travel?.p)&&speed>4)
    list.push({kind:'kick',force:clamp((speed-9)/24,.1,1),mine:(m.travel?.p||was.o)===me})
   else if(o&&!was.o)list.push({kind:'touch',force:clamp((was.speed-6)/24,.05,1),mine:o===me})
   else if(o&&was.o&&o!==was.o)list.push({kind:'duel',force:.6,mine:o===me||was.o===me})
   // The ball comes down on the grass.
   if(!o&&was.vy<-1.6&&b.vy>=0)list.push({kind:'bounce',force:clamp(-was.vy/9,.1,1),mine:false})
   for(const p of m.p){
    const k=p.act?.k
    if(k===was.acts.get(p)||p.off||hypot(p.x-b.x,p.z-b.z)>14)continue
    if(k===SLIDE)list.push({kind:'slide',force:.8,mine:p===me})
    else if(k===TACKLE)list.push({kind:'reach',force:.4,mine:p===me})
   }
  }
  this.match=m;this.o=o;this.speed=speed;this.vy=b.vy;this.key=m.travel?.p;this.still=!!m.delay
  this.acts=new Map(m.p.map(p=>[p,p.act?.k]))
  return list
 }
}

export function contactSound(ctx,on){
 let bus,noise
 function ready(){
  const c=ctx()
  if(!c||!on()||c.state!=='running')return null
  if(!bus){
   bus=c.createGain();bus.gain.value=.9;bus.connect(speakers(c))
   noise=c.createBuffer(1,c.sampleRate,c.sampleRate)
   const a=noise.getChannelData(0)
   for(let i=0;i<a.length;i++)a[i]=Math.random()*2-1
  }
  return c
 }
 // A low knock: the ball giving way under the foot.
 function knock(from,to,time,gain){
  const c=ready();if(!c)return
  const s=c.currentTime,o=c.createOscillator(),g=c.createGain()
  o.frequency.setValueAtTime(from,s);o.frequency.exponentialRampToValueAtTime(to,s+time)
  g.gain.setValueAtTime(gain,s);g.gain.exponentialRampToValueAtTime(.0001,s+time)
  o.connect(g);g.connect(bus);o.start(s);o.stop(s+time)
 }
 // Leather, grass and net: short pieces of filtered noise.
 function brush(type,from,to,time,gain,rise=.004,q=.8,wait=0){
  const c=ready();if(!c)return
  const s=c.currentTime+wait,n=c.createBufferSource(),f=c.createBiquadFilter(),g=c.createGain()
  n.buffer=noise;n.loop=true
  f.type=type;f.Q.value=q;f.frequency.setValueAtTime(from,s);f.frequency.exponentialRampToValueAtTime(to,s+time)
  g.gain.setValueAtTime(.0001,s);g.gain.exponentialRampToValueAtTime(gain,s+rise);g.gain.exponentialRampToValueAtTime(.0001,s+time)
  n.connect(f);f.connect(g);g.connect(bus)
  n.start(s,Math.random()*.6);n.stop(s+time)
 }
 return {
  kick(v){knock(150+v*50,46,.09+v*.07,.16+v*.3);brush('bandpass',1900+v*900,700,.035+v*.03,.1+v*.3)},
  touch(v){knock(170,80,.06,.05+v*.12);brush('bandpass',1300,600,.03,.03+v*.09)},
  bounce(v){knock(120,58,.08,.04+v*.12);brush('lowpass',900,300,.05,.02+v*.05)},
  duel(v){knock(130,50,.1,.14*v);brush('bandpass',1100,420,.08,.2*v)},
  slide(v){brush('bandpass',2300,520,.62,.3*v,.06,.6)},
  reach(v){brush('bandpass',1500,600,.14,.18*v,.02)},
  save(){knock(135,52,.12,.24);brush('lowpass',1500,500,.07,.2)},
  net(){brush('highpass',2100,3600,.5,.24,.03,.5,.06);brush('bandpass',700,350,.3,.1,.02,.7,.04)}
 }
}

// Short shakes of a phone or a controller for your own contacts.
const shakes={kick:v=>v>.55?[24,.5]:[10,.2],duel:()=>[30,.55],slide:()=>[36,.45],post:()=>[60,.9],goal:()=>[220,.9]}
export function shaker(on){
 return (kind,force=1)=>{
  const pattern=shakes[kind]?.(force)
  if(!pattern||!on())return false
  const [time,weight]=pattern
  let done=false
  try{
   for(const pad of navigator.getGamepads?.()||[]){
    if(!pad?.vibrationActuator?.playEffect)continue
    pad.vibrationActuator.playEffect('dual-rumble',{duration:time*2,strongMagnitude:weight*.7,weakMagnitude:weight}).catch(()=>{})
    done=true
   }
   if(!done&&navigator.maxTouchPoints&&navigator.vibrate)done=navigator.vibrate(time)
  }catch{}
  return done
 }
}
