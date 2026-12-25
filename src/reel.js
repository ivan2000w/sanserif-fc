// A goal as a short upright video, made on this device. The goal is replayed
// on the pitch behind the menu while the pictures are drawn into one canvas
// with the names and the score, and recorded with the sound of the crowd.
import {Replay,shown} from './replay.js'
import {goalDelay,soloLead} from './celebrations.js'

export const W=720,H=1280
const outro=1.9,intro=.35,party=4.4
const people=['id','no','name','off','card','tale','cast']

// Keep what is needed to show a goal again after the match.
export function keep(m,frames){
 const side=1-m.restart.side,p=m.last
 return {frames,side,last:p,restart:{type:'goal',side:m.restart.side},half:m.half,b:{...m.b},minute:m.minute(),
  score:m.stats.map(s=>s.goals),name:p.tale?.name||p.name,helper:m.log.at(-1)?.[3],id:p.side?null:p.id,ownGoal:p.side!==side,cheer:shown(m.cheer),
  who:m.p.map(q=>Object.fromEntries(people.map(k=>[k,q[k]]))),rival:m.rival}
}

// Safari and recent Chrome write MP4, which every chat app plays.
const formats=['video/mp4;codecs=avc1.4d0028,mp4a.40.2','video/mp4;codecs=avc1.42E01F,mp4a.40.2','video/mp4','video/webm;codecs=vp9,opus','video/webm;codecs=vp8,opus','video/webm']
export const format=()=>formats.find(f=>globalThis.MediaRecorder?.isTypeSupported(f))
export const possible=()=>!!format()&&!!HTMLCanvasElement.prototype.captureStream

export class Reel{
 // field: the 3D canvas. frame(w,h) sizes it, frame() gives it back.
 constructor(clip,match,{draw,sound,crest,face,label}){
  Object.assign(this,{clip,match,draw,sound,crest,face,label})
  this.canvas=document.createElement('canvas');this.canvas.width=W;this.canvas.height=H
  this.c=this.canvas.getContext('2d',{alpha:false})
  this.t=0;this.end=null;this.state='ready'
  const r=this.replay=new Replay();this.parties=!clip.ownGoal&&(!clip.last.side||clip.last.cheers);r.load(clip,this.parties);this.joy=0
  this.total=r.passes.reduce((n,p)=>n+Math.min(p.last,r.span)/p.rate+p.after,0)+(this.parties?party:0)+outro
 }
 get progress(){return Math.min(1,this.t/this.total)}
 start(){
  const stream=this.canvas.captureStream(30)
  for(const track of this.sound.open()?.getAudioTracks()||[])stream.addTrack(track)
  const type=format(),chunks=[]
  this.recorder=new MediaRecorder(stream,{mimeType:type,videoBitsPerSecond:5e6,audioBitsPerSecond:128000})
  this.recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)}
  this.done=new Promise((ok,fail)=>{
   this.recorder.onstop=()=>{
    if(this.state!=='saved')return ok(null)
    const kind=type.split(';')[0]
    ok(new File(chunks,'but-'+slug(this.clip.name)+'.'+(kind.endsWith('mp4')?'mp4':'webm'),{type:kind}))
   }
   this.recorder.onerror=e=>fail(e.error||e)
  })
  this.draw.frame(W,H)
  this.state='running'
  this.step(0);this.recorder.start(500)
 }
 step(dt){
  if(this.state!=='running')return
  dt=Math.min(dt,.1);this.t+=dt
  if(this.replay.playing){
   this.game(dt)
   if(this.replay.scored&&!this.cheered){this.cheered=true;this.sound.goal(this.clip)}
   this.overlay()
   if(!this.replay.playing&&!this.parties)this.close()
  }else if(this.end===null){
   this.game(dt);this.overlay();this.joy+=dt
   if(this.joy>party)this.close()
  }else{
   this.end+=dt;this.card(Math.min(1,this.end/.4))
   if(this.end>outro)this.finish('saved')
  }
 }
 close(){this.end=0;this.still=copy(this.canvas)}
 // The players of that moment, even after a substitution or a red card.
 game(dt){
  const {clip,match:m}=this,now=m.p.map(q=>Object.fromEntries(people.map(k=>[k,q[k]])))
  const ball={...m.b}
  const scene=Object.create(m,Object.fromEntries(Object.entries({last:clip.last,restart:clip.restart,cheer:clip.cheer,half:clip.half,delay:1,
   over:false,interval:false,closing:false,corner:null,free:null,throwIn:null,throwAim:null,travel:null,wait:false,shot:null,film:null,owner:null,pk:null}).map(([k,value])=>[k,{value,writable:true,configurable:true}])))
  try{
   m.p.forEach((q,i)=>Object.assign(q,clip.who[i]));Object.assign(m.b,clip.b)
   const shoot=(s,scorer,fresh)=>{this.draw(s.b,scorer,fresh?2:dt,2,this.label,s);this.c.drawImage(this.draw.canvas,0,0,W,H)}
   if(this.replay.playing)this.replay.step(scene,dt,shoot)
   else this.replay.hold(scene,()=>{Object.assign(scene,{delay:goalDelay-soloLead-this.joy});shoot(scene,clip.last,!this.joy)})
  }finally{m.p.forEach((q,i)=>Object.assign(q,now[i]));Object.assign(m.b,ball)}
 }
 shade(y0,y1,a){const g=this.c.createLinearGradient(0,y0,0,y1);g.addColorStop(0,'rgba(5,13,30,'+a+')');g.addColorStop(1,'rgba(5,13,30,0)');this.c.fillStyle=g;this.c.fillRect(0,Math.min(y0,y1),W,Math.abs(y1-y0))}
 text(s,x,y,size,{weight=900,color='#fff',align='left',max=W-88,italic=false,spacing='0px'}={}){
  const c=this.c;c.textAlign=align;c.textBaseline='alphabetic';c.fillStyle=color
  if('letterSpacing' in c)c.letterSpacing=spacing
  const set=n=>c.font=(italic?'italic ':'')+weight+' '+n+'px Arial, sans-serif'
  set(size);while(size>20&&c.measureText(s).width>max)set(--size)
  c.fillText(s,x,y)
 }
 board(y,k=1){
  const {score,rival}=this.clip,c=this.c
  c.fillStyle='rgba(7,18,40,.86)';box(c,44,y,W-88,92*k,14);c.fill()
  c.drawImage(this.crest,60,y+14,64,64)
  this.text('SANSERIF FC',138,y+57,28,{max:180})
  this.text(rival.name.toUpperCase(),W-66,y+57,28,{align:'right',max:180})
  c.fillStyle='#f3d489';box(c,W/2-32,y+14,120,64,10);c.fill()
  this.text(score[0]+' − '+score[1],W/2+28,y+59,38,{align:'center',color:'#0c1830',max:112})
 }
 overlay(){
  const {clip}=this,s=Math.min(1,Math.max(0,(this.t-intro)/.45)),slide=(1-(1-(1-s)**3))*-W
  this.shade(0,210,.75);this.shade(H,H-430,.9)
  this.board(52)
  const x=52+slide
  this.c.fillStyle='#f3d489';this.c.fillRect(x-8,H-262,6,170)
  this.text(clip.ownGoal?'CONTRE SON CAMP':'BUT !',x+18,H-214,54,{italic:true,color:'#f3d489'})
  this.text(clip.name,x+18,H-142,68)
  this.text(clip.minute+'′'+(clip.helper?'  ·  passe de '+clip.helper:''),x+18,H-96,30,{weight:400,color:'#dbe6f7'})
 }
 card(a){
  const c=this.c,{clip}=this
  c.globalAlpha=1;c.drawImage(this.still,0,0)
  c.globalAlpha=a
  const g=c.createLinearGradient(0,0,0,H);g.addColorStop(0,'#13294d');g.addColorStop(1,'#070e20');c.fillStyle=g;c.fillRect(0,0,W,H)
  c.drawImage(this.crest,W/2-130,250,260,260)
  this.text('SANSERIF FC',W/2,600,46,{align:'center'})
  this.text(clip.score[0]+' − '+clip.score[1],W/2,770,150,{align:'center',color:'#f3d489'})
  this.text(clip.rival.name,W/2,850,42,{align:'center'})
  c.fillStyle='#f3d489';c.fillRect(W/2-40,900,80,4)
  this.text(clip.name+'  '+clip.minute+'′',W/2,966,36,{align:'center',weight:400,color:'#dbe6f7'})
  c.globalAlpha=1
 }
 finish(state){
  if(this.state!=='running')return
  this.state=state
  this.draw.frame();this.sound.close()
  if(this.recorder.state!=='inactive')this.recorder.stop()
 }
 cancel(){this.finish('stopped')}
}
function copy(from){const c=document.createElement('canvas');c.width=W;c.height=H;c.getContext('2d').drawImage(from,0,0);return c}
function box(c,x,y,w,h,r){c.beginPath();c.roundRect?c.roundRect(x,y,w,h,r):c.rect(x,y,w,h)}
export const slug=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')||'sanserif'
