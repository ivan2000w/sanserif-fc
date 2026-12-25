import {goalDelay} from './celebrations.js'
import {speakers} from './volume.js'

// The restart goes to the team that conceded, even after a change of ends
// or an own goal. During a shoot-out, the shooter is given by the turn.
export function goalCue(m){
 if(m.pk)return m.pk.turn%2===0?1.7:0
 if(m.restart?.type!=='goal')return 0
 return m.restart?.side===1?Math.min(m.delay,goalDelay):0
}

// Keep only the selected excerpt in this browser. No audio is sent to peers.
function storage(value){
 return new Promise((resolve,reject)=>{
  const open=indexedDB.open('sfc-goal-music',1)
  open.onupgradeneeded=()=>open.result.createObjectStore('clips')
  open.onerror=()=>reject(open.error)
  open.onsuccess=()=>{
   const db=open.result,tx=db.transaction('clips',value===undefined?'readonly':'readwrite')
   const store=tx.objectStore('clips')
   const req=value===undefined?store.get('goal'):value===null?store.delete('goal'):store.put(value,'goal')
   tx.oncomplete=()=>{db.close();resolve(req.result)}
   tx.onabort=()=>{db.close();reject(tx.error)}
  }
 })
}

export function defaultStart(name,duration){
 const title=name.normalize('NFD').replace(/[\u0300-\u036f]/g,'')
 return duration>26&&/(?:^|[^a-z])pile(?:[^a-z]|$)/i.test(title)?19.5:0
}

export function excerpt(buffer,at,name){
 const rate=buffer.sampleRate,start=Math.round(at*rate)
 const length=Math.min(buffer.length-start,Math.floor(goalDelay*rate))
 if(!Number.isFinite(start)||start<0||length<rate*.2)throw Error('Choisis un début avant la fin du morceau.')
 const channels=Array.from({length:Math.min(buffer.numberOfChannels,2)},(_,i)=>buffer.getChannelData(i).slice(start,start+length))
 return {name,rate,channels,at}
}

export function playClip(ctx,clip,limit){
 if(!ctx||!clip||!(limit>0))return
 const {channels,rate}=clip
 const buffer=ctx.createBuffer(channels.length,channels[0].length,rate)
 channels.forEach((data,i)=>buffer.copyToChannel(data,i))
 const duration=Math.min(buffer.duration,limit,goalDelay)
 const start=ctx.currentTime,end=start+duration
 const source=ctx.createBufferSource(),level=ctx.createGain()
 source.buffer=buffer
 level.gain.setValueAtTime(0,start)
 level.gain.linearRampToValueAtTime(.45,start+Math.min(.045,duration*.1))
 level.gain.setValueAtTime(.45,end-Math.min(.48,duration*.35))
 level.gain.linearRampToValueAtTime(0,end)
 source.connect(level);level.connect(speakers(ctx))
 source.onended=()=>{source.disconnect();level.disconnect()}
 source.start(start,0,duration)
 return source
}

export function goalMusic(){
 let saved=null,playing=null
 const ready=storage().then(data=>{saved=data||null}).catch(()=>{})
 function stop(){
  playing?.stop()
  playing=null
 }
 function play(ctx,limit,clip=saved){
  stop()
  playing=playClip(ctx,clip,limit)
 }
 function configure(el,unlock){
  const find=id=>el.querySelector('#'+id)
  const status=find('clipStatus'),choose=find('songFile'),at=find('cueTime')
  const preview=find('listen'),remove=find('removeSong'),keep=find('keep')
  let file=null,selection=null,dirty=false,version=0
  function update(){
   status.textContent=selection?selection.name+' · '+(selection.channels[0].length/selection.rate).toFixed(2).replace('.',',')+' s à partir de '+selection.at+' s':'Aucun extrait sélectionné'
   preview.disabled=remove.disabled=!selection
   at.disabled=!file
  }
  update()
  ready.then(()=>{if(!dirty){selection=saved;at.value=saved?.at??0;update()}})
  choose.onchange=async()=>{
   const song=choose.files[0]
   if(!song)return
   const id=++version
   stop();keep.disabled=preview.disabled=remove.disabled=at.disabled=true
   status.textContent='Lecture du fichier…'
   try{
    const ctx=unlock()
    const decoded=await ctx.decodeAudioData(await song.arrayBuffer())
    if(id!==version)return
    const clip=excerpt(decoded,defaultStart(song.name,decoded.duration),song.name)
    file=decoded;selection=clip;dirty=true
    at.value=clip.at;at.max=Math.max(0,decoded.duration-.2).toFixed(2)
    update()
   }catch{
    update();status.textContent='Fichier illisible. Essaie un MP3 ou un WAV.'
   }finally{if(id===version){keep.disabled=false;choose.value=''}}
  }
  at.oninput=()=>{
   stop()
   try{
    selection=excerpt(file,at.valueAsNumber,selection.name)
    keep.disabled=false;preview.disabled=false;update()
   }catch(e){status.textContent=e.message;preview.disabled=keep.disabled=true}
  }
  preview.onclick=()=>play(unlock(),goalDelay,selection)
  remove.onclick=()=>{stop();file=selection=null;dirty=true;at.value=0;keep.disabled=false;update()}
  return ()=>{
   stop()
   if(!dirty)return
   keep.disabled=true
   const value=selection
   return ready.then(async()=>{
    saved=value
    try{await storage(saved)}catch{
    status.textContent='Stockage indisponible. Le choix vaut pour cette session.'
    keep.disabled=false;dirty=false
    return false
    }
   })
  }
 }
 return {play,stop,configure,get chosen(){return !!saved}}
}

export const songControls=`<section class="goalMusic">
 <strong>Musique de but · Sanserif FC</strong>
 <p><a href="https://www.youtube.com/watch?v=jodJzaVZfj8&amp;t=19s" target="_blank" rel="noopener noreferrer">Pilé · Mauvais Djo ↗</a> &nbsp; Refrain vers 19,5 s dans le clip officiel. Choisis ton fichier et ajuste le départ à l’oreille. Seul l’extrait de 6,45 s maximum reste sur cet appareil.</p>
 <div class="songRow"><button id="chooseSong">Choisir un fichier</button>
 <input type="file" accept="audio/*" id="songFile" hidden>
 <label>Début (s) <input type="number" id="cueTime" min="0" step="0.1" value="0"></label>
 <button id="listen">Écouter</button><button id="removeSong">Retirer</button></div>
 <p id="clipStatus" role="status"></p>
 </section>`
