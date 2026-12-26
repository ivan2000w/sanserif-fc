import {receiving} from './combinations.js'
import {stick} from './stick.js'
import {commands,neutral} from './multiplayer.js'
import {level} from './power.js'
import {cheerFor} from './cheer.js'

// Two players on one device. Each one has a seat: half of the keyboard, a
// controller, or half of a touch screen. The match is the online one, without
// a network.
const actions={pass:'Space',shot:'KeyX',through:'KeyC',lob:'KeyV',skill:'Skill'}
const wasd={KeyW:'up',KeyS:'down',KeyA:'left',KeyD:'right'},arrows={ArrowUp:'up',ArrowDown:'down',ArrowLeft:'left',ArrowRight:'right'}
export const keymaps={
 whole:{...wasd,...arrows,Space:'pass',KeyX:'shot',KeyC:'through',KeyV:'lob',KeyG:'skill',KeyE:'out',ShiftLeft:'sprint',ShiftRight:'sprint'},
 left:{...wasd,KeyF:'pass',KeyG:'shot',KeyT:'through',KeyR:'lob',KeyV:'skill',KeyE:'out',ShiftLeft:'sprint'},
 right:{...arrows,KeyK:'pass',KeyL:'shot',KeyI:'through',KeyO:'lob',KeyJ:'skill',KeyU:'out',ShiftRight:'sprint'}
}
const buttons={0:'pass',1:'shot',2:'lob',3:'through',4:'out',5:'page1',6:'skill',7:'sprint',11:'skill',12:'up',13:'down',14:'left',15:'right'}
const TAP=230

// Who plays with what: controllers first go to the second player.
export function devices(pads,touch){
 if(pads.length>1)return [{kind:'pad',pad:pads[0]},{kind:'pad',pad:pads[1]}]
 if(pads.length)return [touch?{kind:'touch'}:{kind:'keys',map:'whole'},{kind:'pad',pad:pads[0]}]
 return touch?[{kind:'touch'},{kind:'touch'}]:[{kind:'keys',map:'left'},{kind:'keys',map:'right'}]
}
export function connected(){
 try{return Array.from(navigator.getGamepads?.()||[]).filter(g=>g?.connected!==false&&g?.mapping==='standard')}catch{return []}
}

class Seat{
 constructor(index,device){this.index=index;this.device=device;this.clear()}
 clear(){
  if(this.charge)this.charge.player.windup=0
  this.held=new Set();this.stick=[0,0];this.edge=false;this.charge=null;this.ball=null;this.was=[];this.flicked=false
 }
 // Screen directions. The camera turns for a direct free kick only.
 aim(m){
  const on=k=>+this.held.has(k),x=on('right')-on('left')+this.stick[0],z=on('down')-on('up')+this.stick[1]
  return turn(m,x,z)
 }
 ready(m){return !m.delay&&!m.interval&&!m.over}
 press(m,action,now){
  if(this.held.has(action))return
  this.held.add(action)
  const key=actions[action]
  if(m.cheer?.on){
   // L1 and R1, or the dribble key, for the others.
   const style=cheerFor(key,+(this.held.has('page1')||this.held.has('skill'))+2*this.held.has('out'))
   if(style!==undefined)m.control(this.index,'Cheer',[0,0],.5,style)
   return
  }
  if(action==='out'){
   this.returnPlayer=receiving(m,m.humans[this.index].p)?m.humans[this.index].p:null
   this.nod=(this.owns(m)||this.returnPlayer)&&!this.charge?now:null
  }
  if(key)this.nod=null
  if(!key||!this.ready(m))return
  const p=m.humans[this.index].p,mine=m.owner===p
  if(m.throwIn){if(mine&&!m.throwIn.target&&key!=='Skill')this.charge={key,action,player:p,at:now};return}
  if(key==='Skill'&&mine&&p.grip){this.ball=null;this.send(m,'Skill');return}
  if(key==='Skill'){this.waiting=receiving(m,p)?p:null;this.ball=mine&&(p.slot||!m.wait)||this.waiting?now:null;return}
  if(mine||p.slot&&m.travel?.kind==='pass'&&m.travel.target===p){
   if(this.charge?.key==='KeyX'&&key==='Space'){this.drop();this.send(m,'Feint');return}
   if(!this.charge)this.charge={key,action,player:p,at:now}
  }else this.send(m,key)
 }
 release(m,action,now){
  this.held.delete(action)
  if(action==='out'){
   if(this.nod!==null&&now-this.nod<TAP){
    if(this.returnPlayer){if(receiving(m,this.returnPlayer))this.send(m,'Switch',.5,0,this.aim(m))}
    else if(this.owns(m))this.send(m,'Run')
   }
   this.nod=this.returnPlayer=null;return
  }
  if(action==='skill'){
   if(this.ball!==null&&now-this.ball<TAP){
    if(this.waiting){if(receiving(m,this.waiting)&&!this.charge)this.send(m,'Leave')}
    else if(this.owns(m))this.send(m,'Skill',.5,0,[0,0])
   }
   this.waiting=null
   this.ball=null;return
  }
  if(this.charge?.action!==action)return
  const {key,at}=this.charge,valid=this.valid(m)
  this.drop()
  if(valid)this.send(m,key,level(now-at))
 }
 flick(m,x,z){
  if(!this.owns(m)){if(this.ready(m)&&!m.throwIn)this.send(m,'Switch',.5,0,turn(m,x,z));return}
  const close=this.ball!==null&&this.held.has('skill');this.ball=null
  this.send(m,'Skill',.5,+close,turn(m,x,z))
 }
 owns(m){return this.ready(m)&&!m.throwIn&&m.owner===m.humans[this.index].p&&(!!m.owner.slot||!m.wait)}
 valid(m){return this.ready(m)&&(m.owner===this.charge.player||m.travel?.kind==='pass'&&m.travel.target===this.charge.player)&&m.humans[this.index].p===this.charge.player}
 drop(){this.charge.player.windup=0;this.charge=null}
 send(m,key,power,mod=0,aim=[0,0]){if(commands.includes(key))m.control(this.index,key,this.aim(m),power,mod,aim)}
 power(now){return this.charge?level(now-this.charge.at):0}
 step(m,now){
  const h=m.humans[this.index]
  if(this.charge){if(this.valid(m))this.charge.player.windup=this.power(now);else this.drop()}
  const shield=this.held.has('skill')&&(this.ball===null||now-this.ball>TAP)
  Object.assign(h,this.ready(m)||m.cheer?.on?{move:this.aim(m),run:this.edge||this.held.has('sprint'),press:shield?2:this.held.has('through')?1:0,out:this.held.has('out')}:neutral())
 }
}
function turn(m,x,z){
 const d=Math.max(1,Math.hypot(x,z)),dir=m.dir(m.active.side)
 return m.free?.direct?[-dir*z/d,dir*x/d]:[x/d,z/d]
}

export class Duo{
 constructor(list){this.seats=list.map((d,i)=>new Seat(i,d));this.lost=false}
 clear(){for(const s of this.seats)s.clear()}
 key(m,code,on,now=performance.now()){
  for(const s of this.seats){
   const action=s.device.kind==='keys'&&keymaps[s.device.map][code]
   if(!action)continue
   if(on)s.press(m,action,now)
   else if(!Object.entries(keymaps[s.device.map]).some(([k,a])=>a===action&&k!==code&&this.codes?.has(k)))s.release(m,action,now)
  }
  this.codes??=new Set();on?this.codes.add(code):this.codes.delete(code)
 }
 pads(m,now=performance.now(),list=connected()){
  this.lost=this.menu=false
  for(const s of this.seats){
   if(s.device.kind!=='pad')continue
   const pad=list.find(g=>g.index===s.device.pad.index)
   if(!pad){this.lost=true;s.clear();continue}
   // The first controller opens the menu through the usual path.
   const menu=!!pad.buttons[9]?.pressed
   if(menu&&!s.was.menu&&pad.index!==list[0].index)this.menu=true
   s.was.menu=menu
   s.stick=stick(pad.axes[0],pad.axes[1])
   for(const [i,action] of Object.entries(buttons)){
    const on=!!pad.buttons[i]?.pressed
    if(on&&!s.was[i])s.press(m,action,now)
    else if(!on&&s.was[i])s.release(m,action,now)
    s.was[i]=on
   }
   const x=pad.axes[2]||0,z=pad.axes[3]||0,push=Math.hypot(x,z)
   if(push>.62&&!s.flicked){s.flicked=true;s.flick(m,x,z)}else if(push<.35)s.flicked=false
  }
 }
 // Whoever takes a kick or throw gets the camera and the aiming marks.
 step(m,now=performance.now()){
  const taker=m.free||m.corner||m.throwIn?m.humans.findIndex(h=>h.p===m.owner):-1
  m.view=Math.max(0,taker);m.active=m.local
  for(const s of this.seats)s.step(m,now)
 }
}

// The two halves of a touch screen. A stick appears under each left thumb.
export function halves(root,duo,getMatch){
 root.replaceChildren()
 for(const s of duo.seats){
  if(s.device.kind!=='touch')continue
  const half=document.createElement('div');half.className='half j'+(s.index+1)+(duo.seats.some(q=>q.device.kind!=='touch')?' alone':'')
  half.innerHTML='<div class="area"></div><div class="ring"><i></i></div><div class="keys"><button data-a="lob">Lob</button><button data-a="shot">Tir</button><button data-a="pass">Passe</button></div>'
  root.append(half)
  const area=half.firstChild,ring=half.children[1],nub=ring.firstChild
  let from=null
  const steer=e=>{
   const x=e.clientX-from[0],z=e.clientY-from[1],d=Math.hypot(x,z),reach=ring.offsetWidth/2,full=Math.max(d,reach)
   s.stick=d<9?[0,0]:[x/full,z/full];s.edge=d>reach*.86
   ring.classList.toggle('sprint',s.edge)
   const k=Math.min(1,d/reach)*reach*.6/(d||1)
   nub.style.transform='translate('+x*k+'px,'+z*k+'px)'
  }
  area.onpointerdown=e=>{
   if(from)return
   e.preventDefault();area.setPointerCapture(e.pointerId)
   ring.style.translate=''
   const r=ring.getBoundingClientRect()
   ring.style.translate=(e.clientX-r.left-r.width/2)+'px '+(e.clientY-r.top-r.height/2)+'px'
   from=[e.clientX,e.clientY];steer(e)
  }
  area.onpointermove=e=>{if(from&&area.hasPointerCapture(e.pointerId))steer(e)}
  area.onlostpointercapture=()=>{from=null;s.stick=[0,0];s.edge=false;ring.classList.remove('sprint');ring.style.translate='';nub.style.transform=''}
  const keys=[...half.querySelectorAll('button')]
  s.name=ours=>['Lob','Tir','Passe'].forEach((t,i)=>{const text=ours?t:['Glissé','Tacle','Changer'][i];if(keys[i].textContent!==text)keys[i].textContent=text})
  for(const b of keys){
   b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);const m=getMatch();if(m)s.press(m,b.dataset.a,performance.now())}
   b.onlostpointercapture=()=>{const m=getMatch();if(m)s.release(m,b.dataset.a,performance.now())}
  }
 }
}
