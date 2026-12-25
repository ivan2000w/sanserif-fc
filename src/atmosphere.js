// Crowd and commentary playback. Two small sound packs are fetched after the
// first tap, never before kick-off is possible. Each clip is decoded when it
// is needed, which keeps the memory use low on phones.
// Pack: uint32 header length, JSON {name:[offset,bytes,seconds]}, then MP3 data.
import {Commentator} from './commentary.js'
import {speakers} from './volume.js'

export function readPack(buffer){
 const size=new DataView(buffer).getUint32(0,true),base=4+size
 const index=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,4,size)))
 return {has:name=>Object.hasOwn(index,name),names:Object.keys(index),
  bytes:name=>buffer.slice(base+index[name][0],base+index[name][0]+index[name][1])}
}
const loops=18
const cues={
 roar:{clip:'roar',gain:.95,max:1},cheer:{clip:'cheer',gain:.6},ooh:{clip:'ooh',gain:.7},groan:{clip:'groan',gain:.6},
 applause:{clip:'cheer',gain:.55},clap:{clip:'clap',gain:.5},chant:{clip:'chant',gain:.6,gap:18},song:{clip:'song',gain:.75},swell:{clip:'swell',gain:.5,gap:3}
}
// ctx() gives the page's audio context, or nothing before the first tap.
export function atmosphere(ctx,settings,url=name=>name+'.bin'){
 let bus=null,out,tape=null,crowdBus,voiceBus,bed,packs={},live=false,playing=[],speech=null,pulse=0,beat=0,mood=.2,last={},heard={}
 const decoded=new Map()
 function setup(){
  const c=ctx()
  if(!c||bus)return !!bus
  bus=c.createDynamicsCompressor();bus.threshold.value=-10;bus.ratio.value=5
  // Loud moments keep some headroom, also with goal music on top.
  out=c.createGain();out.gain.value=.68;bus.connect(out);out.connect(speakers(c))
  crowdBus=c.createGain();crowdBus.connect(bus)
  voiceBus=c.createGain();voiceBus.gain.value=1.1;voiceBus.connect(bus)
  // A light noise bed until the recorded crowd has arrived, or without network.
  const noise=c.createBuffer(2,c.sampleRate*5,c.sampleRate)
  for(let i=0;i<2;i++){
   const a=noise.getChannelData(i)
   for(let j=0,b=0;j<a.length;j++){b=b*.88+(Math.random()-.5)*.24;a[j]=b*(.82+Math.sin(j*6.283/a.length*4+i)*.18)}
  }
  const filter=c.createBiquadFilter()
  filter.type='bandpass';filter.frequency.value=630;filter.Q.value=.66
  bed=c.createGain();bed.gain.value=0;bed.connect(crowdBus)
  filter.connect(bed)
  bed.source=loop(noise,filter);bed.scale=.17
  return true
 }
 function loop(buffer,to,from=0,end=0){
  const source=ctx().createBufferSource()
  source.buffer=buffer;source.loop=true
  if(end){source.loopStart=from;source.loopEnd=end}
  source.connect(to);source.start(0,from)
  return source
 }
 function load(name){
  packs[name]??=fetch(url(name)).then(r=>{if(!r.ok)throw Error(r.status);return r.arrayBuffer()}).then(b=>packs[name].pack=readPack(b))
   .catch(()=>{setTimeout(()=>delete packs[name],15000)})
  return packs[name]
 }
 const pack=name=>packs[name]?.pack
 function clip(from,name){
  const id=from+name
  let sound=decoded.get(id)
  decoded.delete(id)
  sound??=ctx().decodeAudioData(pack(from).bytes(name))
  decoded.set(id,sound)
  if(decoded.size>16)decoded.delete(decoded.keys().next().value)
  return sound
 }
 async function recordedBed(){
  if(!pack('foule')||bed.recorded)return
  bed.recorded=true
  try{
   const buffer=await clip('foule','bed')
   const old=bed.source
   // The file starts and ends with the same audio, so MP3 padding cannot click.
   bed.source=loop(buffer,bed,.2,.2+loops);old.stop();bed.scale=1.9
   decoded.delete('foulebed')
   level()
  }catch{bed.recorded=false}
 }
 const on=()=>settings.sound&&live&&ctx()?.state==='running'
 function level(){
  if(bed)bed.gain.setTargetAtTime(settings.sound&&live?bed.scale*(.4+.6*mood):0,ctx().currentTime,.35)
 }
 const crowd={
  mood(value){if(Math.abs(value-mood)>.03){mood=value;level()}},
  pulse(rate){pulse=rate},
  async cue(name){
   const c=ctx(),{clip:file,gain,max,gap}=cues[name]
   if(!on()||!pack('foule'))return
   const now=c.currentTime
   if(now-(last[file]??-99)<(gap??1.5))return
   // A roar covers whatever the crowd was doing, and nobody sings on through a chance.
   if(max)fade(playing,.25)
   else if(['ooh','groan','swell','cheer'].includes(file))fade(playing.filter(p=>p.file==='chant'||p.file==='song'),.7)
   if(name==='chant'&&(chanting||playing.length))return
   last[file]=now
   // Never the same recording twice in a row.
   const all=pack('foule').names.filter(n=>n.replace(/\d+$/,'')===file),fresh=all.filter(n=>n!==heard[file]),options=fresh.length?fresh:all
   heard[file]=options[Math.floor(Math.random()*options.length)]
   try{
    const buffer=await clip('foule',heard[file])
    if(!on()||c.currentTime-now>.7)return
    const source=c.createBufferSource(),out=c.createGain()
    source.buffer=buffer;source.playbackRate.value=.97+Math.random()*.06;out.gain.value=gain
    source.connect(out);out.connect(crowdBus);source.start()
    const item={source,out,file}
    playing.push(item)
    source.onended=()=>{out.disconnect();playing=playing.filter(p=>p!==item)}
   }catch{}
  }
 }
 // The speaker calls the scorer and the stand shouts back, then it sings the
 // club's song. Resolves when the last shout is over, or at once if stopped.
 let chanting=null
 crowd.echo=async(name,times=2)=>{
  chanting?.stop()
  if(!name||!on()||!pack('foule')?.has(name))return
  const mine=chanting={items:[],stop(){if(chanting===mine)chanting=null;fade(mine.items,.2)}}
  const play=(buffer,gain,rate)=>{
   const c=ctx(),source=c.createBufferSource(),out=c.createGain(),item={source,out}
   source.buffer=buffer;source.playbackRate.value=rate;out.gain.value=gain
   source.connect(out);out.connect(crowdBus);mine.items.push(item);source.start()
   source.onended=()=>{out.disconnect();mine.items=mine.items.filter(x=>x!==item)}
  }
  const wait=seconds=>new Promise(done=>setTimeout(done,seconds*1000))
  try{
   const call=await clip('foule',name)
   for(let i=0;i<times&&chanting===mine&&on();i++){
    // The last answer is the longest.
    const answer=await clip('foule','hey'+(i===times-1?2:i%2))
    if(chanting!==mine)return
    play(call,.8+i*.1,1+i*.015)
    // The echo of the call runs on under the answer.
    await wait(call.duration-1.2)
    if(chanting!==mine||!on())return
    play(answer,.8+i*.15,.98+Math.random()*.04)
    await wait(i===times-1?1.6:1.15)
   }
  }catch{}
  if(chanting===mine){chanting=null;if(on())crowd.cue('song')}
 }
 function fade(list,time){
  const now=ctx()?.currentTime
  for(const {source,out} of list){
   out.gain.cancelScheduledValues(now);out.gain.setTargetAtTime(0,now,time/3)
   try{source.stop(now+time)}catch{}
  }
 }
 // Lower the crowd a little under the voice.
 const duck=down=>crowdBus?.gain.setTargetAtTime(down?.75:1,ctx().currentTime,down?.06:.3)
 function silence(){
  if(!speech)return
  if(speech.item)fade([speech.item],.07)
  speech=null;duck(false)
 }
 const voice={
  get busy(){return !!speech},
  has:key=>!!pack('voix')?.has(key),
  count(kind){let n=0;while(voice.has(kind+n))n++;return n},
  say(keys,priority){
   if(!on()||!settings.voice||!pack('voix'))return false
   if(speech&&priority<=speech.priority)return false
   silence()
   const mine=speech={priority,item:null}
   duck(true)
   ;(async()=>{
    for(const [i,key] of keys.entries()){
     // Once the main news is out, play can take over again.
     if(i>1)mine.priority=Math.min(priority,2)
     if(typeof key==='function'){duck(false);await key();if(speech!==mine)return;duck(true);continue}
     if(!voice.has(key))continue
     const buffer=await clip('voix',key)
     if(speech!==mine)return
     const c=ctx(),source=c.createBufferSource(),out=c.createGain()
     source.buffer=buffer;source.connect(out);out.connect(voiceBus)
     mine.item={source,out}
     await new Promise(done=>{source.onended=done;source.start()})
     out.disconnect()
     if(speech!==mine)return
    }
   })().catch(()=>{}).finally(()=>{if(speech===mine){speech=null;duck(false)}})
   return true
  }
 }
 const announcer=new Commentator(voice,crowd)
 // A soft heartbeat for penalties and tight finishes.
 function heart(dt){
  if(!pulse||!on())return
  beat-=dt
  if(beat>0)return
  beat=.92/pulse
  const c=ctx()
  for(const [at,gain] of [[0,.5],[.17,.34]]){
   const osc=c.createOscillator(),out=c.createGain(),t=c.currentTime+at
   osc.frequency.setValueAtTime(72,t);osc.frequency.exponentialRampToValueAtTime(42,t+.13)
   out.gain.setValueAtTime(0,t);out.gain.linearRampToValueAtTime(gain,t+.012);out.gain.exponentialRampToValueAtTime(.001,t+.17)
   osc.connect(out);out.connect(crowdBus);osc.start(t);osc.stop(t+.19)
   osc.onended=()=>out.disconnect()
  }
 }
 return {
  // Fetch what the settings ask for. Muted players download nothing.
  prepare(){
   if(!settings.sound)return
   load('foule')
   if(settings.voice)load('voix')
  },
  async begin(match,context){
   if(!setup())return
   announcer.stop();silence();chanting?.stop();fade(playing,.1);live=true;mood=.3;level()
   const token=this.token={}
   this.prepare()
   await Promise.race([Promise.all([packs.foule,packs.voix]),new Promise(r=>setTimeout(r,2500))])
   if(this.token===token)announcer.begin(match,context)
  },
  effect:(kind,code)=>announcer.effect(kind,code),
  replay:()=>announcer.replay(),
  // The stand during the trophy ceremony. `music` leaves room for the goal music.
  ceremony(moment,music=false){
   crowd.mood({honours:.6,cup:.35,burst:1,share:.9,photo:.8}[moment]??mood)
   if(moment==='honours')crowd.cue('applause')
   else if(moment==='cup')crowd.cue('swell')
   else if(moment==='burst'){
    crowd.cue('roar')
    const token=this.token;if(!music)setTimeout(()=>{if(this.token===token&&on())crowd.cue('song')},2600)
   }else if(moment==='share')crowd.cue('cheer')
   else if(moment==='photo')crowd.cue('chant')
  },
  // The crowd for a goal video, and its sound for the recorder. The player's
  // own goal music stays out of it.
  reel:{
   open(){
    if(!settings.sound||!setup())return null
    silence();live=true;mood=.6;level();recordedBed()
    tape=ctx().createMediaStreamDestination();out.connect(tape)
    return tape.stream
   },
   goal({side,id,ownGoal}){last={};crowd.cue('roar');if(!side&&!ownGoal&&id!==null)setTimeout(()=>{if(tape)crowd.echo('nom'+id,2)},1500)},
   close(){if(tape)try{out.disconnect(tape)}catch{};tape=null;live=false;level();chanting?.stop();fade(playing,.3)}
  },
  tick(dt){
   if(!bus)return
   recordedBed();announcer.tick(dt);heart(dt)
  },
  resume(){if(setup()){silence();live=true;this.prepare();level()}},
  // Pausing cuts everything, except the last words at half-time and full time.
  pause(ending){
   if(!bus)return
   pulse=0
   if(ending){mood=.12;level();return}
   live=false;level();silence();chanting?.stop();fade(playing,.2)
  },
  leave(){this.token=null;announcer.stop();this.pause(false)},
  mute(){silence()},
  // Sound switched on in the middle of a match: fetch what was skipped.
  wake(){if(live&&setup()){this.prepare();level()}},
  get voiceReady(){return !!pack('voix')}
 }
}
