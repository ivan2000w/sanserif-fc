// Short lessons during the first solo matches. Each one appears when it can
// be used, and goes away once it has been done or read for long enough.
const names={
 keys:{stick:'Flèches ou ZQSD',sprint:'Maj',pass:'Espace',shot:'X',through:'C',lob:'V',skill:'G',press:'C',out:'E',change:'Espace',tackle:'X'},
 touch:{stick:'Le pouce gauche',sprint:'Le bord du cercle',pass:'Passe',shot:'Tir',through:'Appel',lob:'Lob',skill:'Dribble',press:'Presse',out:'Gardien',change:'Changer',tackle:'Tacle'},
 ps:{stick:'Stick gauche',sprint:'R2',pass:'✕',shot:'○',through:'△',lob:'□',skill:'Stick droit',press:'△',out:'L1',change:'✕',tackle:'○'},
 xbox:{stick:'Stick gauche',sprint:'RT',pass:'A',shot:'B',through:'Y',lob:'X',skill:'Stick droit',press:'Y',out:'LB',change:'A',tackle:'B'}
}
const rim=m=>52.5-m.active.x*m.dir(m.active.side)
const foes=(m,r)=>m.teams[1-m.active.side].some(q=>!q.off&&Math.hypot(q.x-m.active.x,q.z-m.active.z)<r)
// when: the moment it helps. key: what the text tells to use. done: proof.
export const lessons=[
 {id:'move',when:s=>s.ball,key:'stick',text:'pour courir vers le but adverse',done:s=>s.moved>2.4},
 {id:'shot',when:s=>s.ball&&rim(s.m)<24&&Math.abs(s.m.active.z)<20,key:'shot',text:'pour tirer. Vise un côté et maintiens pour la force',done:s=>s.used.KeyX},
 {id:'pass',when:s=>s.ball&&rim(s.m)>=20,key:'pass',text:'pour passer. Vise un coéquipier : son nom s’affiche',done:s=>s.used.Space>1},
 {id:'tackle',when:s=>!s.ball&&s.close<3.2,key:'tackle',text:'pour tacler, quand tu es tout près',done:s=>s.tried.KeyX},
 {id:'switch',when:s=>!s.ball&&s.close>9,key:'change',text:'pour prendre le défenseur marqué d’un triangle blanc',done:s=>s.tried.Space},
 {id:'press',when:s=>!s.ball&&s.close>4,key:'press',text:'maintenu pour courir sur le porteur du ballon',done:s=>s.pressed>.8},
 {id:'keeper',when:s=>s.hold,key:'stick',text:'pour sortir avec ton gardien. Hors de la surface, il joue au pied',done:s=>s.carried>1},
 {id:'out',when:s=>!s.ball&&s.m.owner?.side===1-s.m.active.side&&s.m.owner.slot>0&&52.5+s.m.owner.x*s.m.dir(s.m.active.side)<30,key:'out',text:'maintenu pour faire sortir ton gardien sur le ballon',done:s=>s.outed>.5},
 {id:'sprint',when:s=>s.ball&&!foes(s.m,6),key:'sprint',text:'pour sprinter dans l’espace libre. La barre sous ton joueur montre son souffle',done:s=>s.sprinted>1},
 {id:'header',when:s=>!s.ball&&!s.m.owner&&s.m.travel?.land&&s.m.b.y>2&&Math.hypot(s.m.active.x-s.m.travel.land.x,s.m.active.z-s.m.travel.land.z)<8,key:'shot',text:'juste avant que le ballon arrive, pour sauter de la tête',done:s=>s.leapt},
 {id:'through',when:s=>s.ball&&s.m.teams[0].some(q=>q.call===2),key:'through',text:'pour lancer le coureur entouré de vert sur la mini-carte',done:s=>s.used.KeyC},
 {id:'call',when:s=>s.ball&&!s.touch&&!foes(s.m,4)&&rim(s.m)>26&&!s.m.teams[0].some(q=>q.call===2),key:'out',text:'un appui bref envoie un coéquipier vers le but. Joue ensuite en profondeur',done:s=>s.used.Run},
 {id:'point',when:s=>s.pad&&!s.ball&&s.close>6,key:'skill',text:'vers un coéquipier pour le diriger',done:s=>s.tried.Switch},
 {id:'skill',when:s=>s.ball&&foes(s.m,3.4),key:'skill',text:'pour dribbler le défenseur devant toi',done:s=>s.used.Skill}
]
const attack=new Set(['move','shot','pass','sprint','through','skill','keeper','call'])
const reading=9,pause=1.6
const header=lessons.find(l=>l.id==='header')
// Positions are projected at head height. Include the label above and shirt below.
export function coversPlayer(box,point){
 if(!point)return false
 const [x,y]=point
 return x>=box.left-56&&x<=box.right+56&&y>=box.top-65&&y<=box.bottom+38
}
export class Coach{
 constructor(store){this.store=store;this.seen=new Set(store.read());this.reset()}
 reset(){
  this.state={ball:false,moved:0,sprinted:0,pressed:0,carried:0,outed:0,close:99,used:{},tried:{}}
  this.current=null;this.shown=new Map();this.wait=.4;this.praise=0;this.away=0
 }
 get finished(){return lessons.every(l=>this.seen.has(l.id))}
 restart(){this.seen.clear();this.store.write([]);this.reset()}
 press(key,ball){if(key==='KeyX'&&!ball&&this.state.m?.travel?.land)this.state.leapt=true;const row=this.state[ball?'used':'tried'];row[key]=(row[key]||0)+1}
 learn(l){this.seen.add(l.id);this.store.write([...this.seen])}
 // Returns {key, text, done} to show, or null.
 tick(m,dt,{move,run,press,out,pad=false,touch=false}){
  if(this.finished&&!this.praise)return null
  const s=this.state
  s.pad=pad;s.touch=touch;s.m=m;s.hold=m.owner===m.active&&!m.active.slot;s.ball=m.owner===m.active&&m.active.slot>0
  s.close=m.owner?.side===1?Math.hypot(m.owner.x-m.active.x,m.owner.z-m.active.z):s.hold?3.5:5
  const stopped=m.delay||m.wait||m.throwIn||m.free||m.corner
  const live=!stopped&&m.owner
  // Restart instructions and live tips should never occupy the same space.
  if(stopped){
   this.current=null;this.praise=0;this.wait=.4;this.away=0
   return null
  }
  if(live&&move.some(Boolean)){s.moved+=dt;if(run)s.sprinted+=dt}
  if(live&&press&&!s.ball)s.pressed+=dt
  if(live&&s.hold&&move.some(Boolean))s.carried+=dt
  if(live&&out)s.outed+=dt
  if(this.praise>0){
   this.praise-=dt
   if(this.praise>0)return {...this.current,done:true}
   this.praise=0;this.current=null;this.wait=pause
  }
  // Things done unprompted need no lesson.
  for(const l of lessons)if(!this.seen.has(l.id)&&l.done(s)){
   this.learn(l)
   if(this.current?.id===l.id&&(this.shown.get(l.id)||0)>.5){this.praise=1.1;return {...this.current,done:true}}
  }
  if(this.current&&this.seen.has(this.current.id))this.current=null
  // A reachable cross is only in the air for a second. Interrupt ordinary
  // advice, and clear the heading cue immediately on landing or possession.
  if(!this.seen.has(header.id)&&header.when(s)){
   this.current=header
   const time=(this.shown.get(header.id)||0)+dt
   this.shown.set(header.id,time)
   if(time>=reading)this.learn(header)
   return this.current
  }
  if(this.current===header){this.current=null;this.wait=pause}
  if(!live){
   // A pass in the air is a short wait. Anything longer ends the lesson.
   this.away=(this.away||0)+dt
   if(this.away>.7&&!m.wait)this.current=null
   return this.current
  }
  if(this.current){
   const l=lessons.find(q=>q.id===this.current.id),time=(this.shown.get(l.id)||0)+dt
   this.shown.set(l.id,time)
   if(time>reading)this.learn(l)
   // Leave a moment to read before a lesson that no longer fits goes away.
   this.away=l.when(s)?0:(this.away||0)+dt
   // The buttons change with the ball, so a lesson never outlives it.
   if(attack.has(l.id)!==(m.owner.side===m.active.side))this.away=9
   if(time>reading||this.away>1.5){this.current=null;this.wait=pause}
   return this.current
  }
  if((this.wait-=dt)>0)return null
  const next=lessons.find(l=>!this.seen.has(l.id)&&l.when(s))
  if(next){this.current={id:next.id,key:next.key,text:next.text};this.away=0}
  return this.current
 }
}
export const keyName=(device,key)=>(names[device]||names.keys)[key]
