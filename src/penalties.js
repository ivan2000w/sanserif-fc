import {strength} from './power.js'
import {begin,tick,SHOT,DIVE,REGRET} from './acts.js'
import {habit} from './pause.js'
// Five rounds, followed by paired sudden death attempts.
export function setupPK(m){
 // A shoot-out after a draw keeps the score of the match itself.
 m.regular=m.over?m.stats.map(s=>s.goals):null
 if(m.regular)m.stats.forEach(s=>s.goals=0)
 Object.assign(m,{over:false,interval:false,delay:0,restart:null,throwIn:null,corner:null,travel:null})
 m.pk={turn:0,scores:[[],[]],stage:'aim'}
 place(m)
}
// Striker first, keeper last. A player sent off does not take one.
const order=(team,n)=>{const list=[...team].reverse().filter(p=>!p.off);return list[n%list.length]}
function place(m){
 let d=m.pk,side=d.turn%2
 for(const p of m.p){delete p.skill;delete p.act}
 d.stage='aim';d.felt=false;d.net=0;d.time=0;d.kicker=order(m.teams[side],Math.floor(d.turn/2));d.keeper=m.teams[1-side][0]
 m.active=side?d.keeper:d.kicker;m.owner=null;m.last=d.kicker;m.wait=false;m.dead=null
 Object.assign(d.kicker,{x:38.9,z:-.79,ang:1.30,vx:0,vz:0,kick:0,dive:0})
 Object.assign(d.keeper,{x:52.1,z:0,ang:-Math.PI/2,vx:0,vz:0,lift:0,dive:0,kick:0})
 Object.assign(m.b,{x:41.5,z:0,y:.205,vx:0,vz:0,vy:0})
}
export function pick(m,dir,high,power){
 let d=m.pk;if(d.stage!=='aim')return
 let ai=Math.floor(Math.random()*3)-1
 d.aim=d.turn%2?ai:dir;d.jump=d.turn%2?dir:ai;d.high=d.turn%2?Math.random()<.45:high
 d.stage='run';d.time=0;d.target=d.aim*(2.35+Math.random()*.84)+(Math.random()-.5)*.36
 const q=d.turn%2?.55:strength(power)
 d.flight=11/(17+17*q)
 d.height=(d.high?1.66:.4)+.53*q
}
export function advancePK(m,dt){
 let d=m.pk,b=m.b,s=d.kicker,k=d.keeper,side=d.turn%2
 if(d.stage==='aim')return
 tick(s,dt);tick(k,dt)
 d.time+=dt
 if(d.stage==='run'){
 let t=Math.min(1,d.time/.62);s.x=38.9+2.07*t;s.z=-.79+.67*t;s.vx=3.4;s.phase+=dt*10;s.ang=1.3+t*.22
 if(t>=1){d.time=0;d.stage='kick';s.vx=0;s.kick=1;begin(s,SHOT);if(d.jump)begin(k,DIVE,d.jump,+d.high);b.vx=11/d.flight;b.vz=d.target/d.flight;m.fx('shot')}
 return
 }
 s.kick=Math.max(0,s.kick-2.25*dt)
 let t=Math.min(1,d.time/d.flight)
 k.dive=-d.jump*Math.sin(Math.min(1,d.time/.44)*1.48);k.z=d.jump*Math.min(1,d.time/.44)*1.72;k.lift=d.high?Math.abs(k.dive)*.82:0
 if(d.stage==='kick'){
 b.x=41.5+t*11;b.z=t*d.target;b.y=.2+(d.height-.2)*t+.88*t*(1-t)
 if(t<1)return
 let save=d.aim===d.jump&&(!d.aim||Math.abs(d.target)<(d.high?2.84:3.06)+1.75*(d.flight-.44))
 d.win=!save;d.scores[side].push(!save);m.stats[side].shots++
 if(!save)m.stats[side].goals++
 d.stage='result';d.msg=save?'Arrêt !':side?'But des '+m.rival.name.slice(4)+' · '+s.name:'But de '+s.name+' !'
 m.fx(save?'save':'goal')
 }else{
 let u=d.time-d.flight
 if(d.win)d.net=u
 if(u>.35&&!d.felt){d.felt=true;begin(s,REGRET,1,d.win?3:habit(s))}
 b.x=52.5+(d.win?1.72:-3.5)*Math.min(1,u*6);b.y=Math.max(.2,d.height-4.91*u*u)
 if(u>1.7){
 d.turn++
 let [a,c]=m.stats.map(v=>v.goals),[l,r]=d.scores.map(v=>v.length)
 if((d.turn<=10&&(a>c+5-r||c>a+5-l))||(d.turn>=10&&d.turn%2===0&&a!==c)){m.over=true;return}
 place(m)
 }
 }
}
