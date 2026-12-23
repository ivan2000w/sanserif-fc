import {validStyle,defaultStyle} from './celebrations.js'
import {cleanCode,validCode,createRoom} from './room.js'
import {GuestMotion} from './guest.js'
import {commands,input,packet,packPlayers,neutral} from './multiplayer.js'
const $=id=>document.getElementById(id)
const mode=coop=>coop?'Ensemble contre l’IA':'Face-à-face'
const title=(text)=>'<div class="bar"><div><small>Sanserif FC &nbsp; / &nbsp; En ligne</small><h2>'+text+'</h2></div><button id="leave">Retour</button></div>'
const invite=()=>cleanCode(location.hash.slice(1))
const display=code=>code.match(/.{5}/g).join('-')
const link=code=>{
 const url=new URL(location.href)
 if(url.protocol==='https:')url.search='?net=4.2'
 url.hash=code
 return url.href
}
const oldInvite=()=>/^[A-HJ-NP-Z2-9]{10}$/.test(invite())
const ids=['J1','J2','J3','J4']

export function lobby({modal,home,play,getMatch,status,voice,refresh,stop,progress,clear}){
 let room=null,lastInput=0,lastFrame=0,serial=0,paused=false,guest,previous
 function leave(){
  room?.close();room=null;paused=false;serial++
  if(validCode(invite())||oldInvite())history.replaceState(null,'',location.href.split('#')[0])
  home()
 }
 function menu(note='',prefill=invite()){
  const suggested=validCode(prefill)?display(prefill):''
  modal(title('Jouer entre amis')+`
   <p>De 2 à 4 personnes, chacune sur son appareil. L’hôte lance la partie et garde son onglet actif.</p>
   <div class="roomChoices">
   <button id="versus"><small>01 &nbsp; / &nbsp; Duel</small><strong>Face-à-face</strong><span>1 contre 1, 2 contre 1 ou 2 contre 2. Les équipes se forment à tour de rôle.</span></button>
   <button id="coop"><small>02 &nbsp; / &nbsp; Coop</small><strong>Ensemble contre l’IA</strong><span>Jouez tous en bleu. Chacun contrôle un joueur différent de Sanserif.</span></button></div>
   <form id="joinForm"><label for="roomCode">Code d’invitation</label><div class="joinRow"><input id="roomCode" maxlength="512" value="${suggested}" placeholder="Code ou lien" spellcheck="false" autocomplete="off"><button id="join" class="go">Rejoindre</button></div></form>
   <p id="netStatus" role="status"></p><p class="mini">Connexion directe WebRTC (PeerJS) ou relais chiffré (itty.ws). En direct, les autres joueurs peuvent voir ton adresse IP. Partage le lien uniquement avec tes amis.</p>`,'online')
  $('leave').onclick=leave
  $('netStatus').textContent=note||(oldInvite()?'Ancienne invitation. Demande à l’hôte de créer un nouveau salon.':'')
  if(suggested||oldInvite()){
   $('join').textContent=note?'Réessayer':'Rejoindre'
   document.querySelector('.roomChoices').before($('joinForm'),$('netStatus'))
  }
  $('versus').onclick=()=>open(false)
  $('coop').onclick=()=>open(true)
  $('joinForm').onsubmit=e=>{
   e.preventDefault()
   const code=cleanCode($('roomCode').value)
   if(!validCode(code)){$('netStatus').textContent='Colle le nouveau lien ou les 20 caractères du code.';return}
   open(false,code)
  }
 }
 function open(coop,code){
  const current=++serial
  if(code&&invite()!==code)history.replaceState(null,'','#'+code)
  voice()
  modal(title('Connexion…')+'<p id="netStatus" role="status">'+(code?'Recherche de l’hôte en direct…':'Ouverture du salon…')+'</p>','online')
  $('leave').onclick=leave
  try{
   room=createRoom({code,coop,change:ready,status:msg=>{
    if(current===serial&&$('netStatus'))$('netStatus').textContent=msg
   },issue:msg=>{
    if(current!==serial)return
    const retry=code&&!room?.started
    room?.close();room=null;paused=false;serial++
    if(!retry&&(validCode(invite())||oldInvite()))history.replaceState(null,'',location.href.split('#')[0])
    home();menu(msg,retry?code:'')
   },message:(obj,seat)=>{if(current===serial)handle(obj,seat)}})
  }catch{leave();menu('Connexion indisponible. Essaie Chrome, Safari ou Firefox.',code)}
 }
 function ready(){
  const r=room
  if(!r||r.started)return
  modal(title(mode(r.coop))+`
    <div class="invitation"><small>Code du salon · ${r.relayed?'Relais chiffré':r.teams.length>1?'Direct':'En attente'}</small><strong id="code">${display(r.code)}</strong>
    <div class="joinRow"><input id="inviteUrl" aria-label="Lien du salon" readonly><button id="copy">Copier le lien</button></div></div>
    <div class="seats">${ids.map((id,i)=>'<div class="seat '+(r.seat===i?'mine':'')+'"><b>'+id+'</b>'+(i<r.teams.length?'<span>'+(r.teams[i]?'Rouges ←':'Bleus →')+'</span><em>'+(i===r.seat?'Toi':'Connecté')+(i===0?' · Hôte':'')+'</em>':'<em>Place libre</em>')+'</div>').join('')}</div>
    <p id="netStatus" role="status">${r.host?(r.teams.length>1?'Prêt à jouer. Tu peux aussi attendre d’autres amis.':'Envoie le lien à un ami puis attends sa connexion.'):'Connecté. L’hôte lance la partie.'}</p>
    ${r.host?'<button class="go" id="startNet" '+(r.teams.length<2?'disabled':'')+'>Lancer le match →</button>':''}`,'online')
  $('inviteUrl').value=link(r.code)
  $('leave').onclick=leave
  $('copy').onclick=async()=>{
   try{await navigator.clipboard.writeText(link(r.code));if($('copy'))$('copy').textContent='Lien copié ✓'}
   catch{$('inviteUrl')?.select();if($('netStatus'))$('netStatus').textContent='Copie le lien sélectionné.'}
  }
  if(r.host)$('startNet').onclick=()=>start()
 }
 function start(){
  const r=room
  if(!r.host||r.teams.length<2)return
  r.started=true;paused=false
  play(r.teams)
  const m=getMatch()
  r.broadcast({t:'start',celebrations:m.celebrations,seconds:m.opts.seconds,weather:m.opts.weather,ids:m.squad.map(q=>[q.id,q.no])})
  frame()
 }
 function frame(final=false){
  const m=getMatch()
  const data=packet(m),now=performance.now()
  data.ack=m.humans.map(h=>h.seq?[h.seq,Math.max(0,Math.round(now-h.seen))]:null)
  data.auto=m.humans.map(h=>+(!!h.p.block||m.travel?.target===h.p))
  if(final)data.final=true
  else if(room.compact)data.p=packPlayers(data.p)
  room.broadcast(data,final)
  lastFrame=now
 }
 function handle(obj,i){
  const r=room
  if(!r)return
  if(r.host){
   if(r.started&&!paused&&obj.t==='requestPause')return halt()
   if(!r.started||paused||obj.t!=='input')return
   const m=getMatch(),h=m.humans[i],data=input(obj.v)
   if(!h||!data)return
   Object.assign(h,data,{seen:performance.now(),seq:Number.isSafeInteger(obj.seq)?obj.seq:0})
   if(data.key)m.control(i,data.key,data.move,data.power)
   return
  }
  if(obj.t==='start'&&(!r.started||getMatch()?.over)){
   if(![45,90,180,300].includes(obj.seconds)||![0,1,2].includes(obj.weather)||
     !Array.isArray(obj.celebrations)||obj.celebrations.length!==32||!obj.celebrations.every(id=>validStyle(id)||id===2||id===4)||
     !Array.isArray(obj.ids)||obj.ids.length!==32||
     !obj.ids.every(pair=>Array.isArray(pair)&&pair.length===2&&Number.isInteger(pair[0])&&pair[0]>=0&&pair[0]<32&&Number.isInteger(pair[1])&&pair[1]>0&&pair[1]<=99)||
     new Set(obj.ids.map(q=>q[0])).size!==32)return
   r.started=true;paused=false
   guest=new GuestMotion();previous=null
   obj.celebrations=obj.celebrations.map((id,i)=>validStyle(id)?id:defaultStyle(i))
   play(r.teams,obj)
   getMatch().active=getMatch().humans[r.seat].p
   return
  }
  if(!r.started)return
  const m=getMatch()
  if(obj.t==='frame'&&guest.snapshot(m,obj,r.seat,performance.now())){lastFrame=performance.now();refresh()}
  if(obj.t==='event'&&['pass','shot','tackle','save','post','goal','throw','restart','clear','start','end'].includes(obj.kind))progress(obj.kind,obj.kind==='goal'&&Number.isFinite(obj.cue)&&obj.cue>0?obj.cue:0)
  if(obj.t==='pause'&&!paused){paused=true;stop()}
  if(obj.t==='resume'&&paused){paused=false;previous=null;clear();refresh(true)}
 }
 function halt(){
  if(!room?.started||paused)return
  if(!room.host){room.broadcast({t:"requestPause"});return}
  paused=true;clear()
  frame(true);room.broadcast({t:'pause'})
  stop()
 }
 function continueGame(){
  const m=getMatch()
  if(!room.host||!paused)return
  if(m.over)return start()
  if(m.interval)m.second()
  paused=false;clear();refresh(true);frame();room.broadcast({t:'resume'})
 }
 function send(key,move,run,press,power=.55){
  if(!room?.started||paused)return
  const m=getMatch()
  if(room.host){
   Object.assign(m.humans[0],{move,run,press})
   if(key)m.control(0,key,move,power)
  }else{
   const seq=guest.record(performance.now(),move,run,press)
   previous={move,run,press}
   room.broadcast({t:'input',seq,v:[...move,+run,+press,commands.indexOf(key),power]},!!key||!move[0]&&!move[1])
  }
  lastInput=performance.now()
 }
 function tick(t,dt,move,run,press){
  if(!room?.started||paused)return
  const m=getMatch(),now=performance.now()
  if(!room.host){
   // Send changes immediately and refresh held inputs at a lower rate.
   const changed=!previous||run!==previous.run||press!==previous.press||
    Math.hypot(move[0]-previous.move[0],move[1]-previous.move[1])>.025
   const edge=!previous||!move[0]&&!move[1]||!previous.move[0]&&!previous.move[1]
   if(now-lastInput>=100||changed&&(edge||now-lastInput>=25))
    send(null,move,run,press)
   guest.advance(m,now,move,run,press)
   return
  }
  send(null,move,run,press)
  for(let h of m.humans.slice(1))if(t-h.seen>700)Object.assign(h,neutral())
  const n=Math.ceil(dt*90)
  for(let j=0;j<n;j++)m.onlineUpdate(dt/n)
  if(m.interval||m.over)return halt()
  if(now-lastFrame>=39)frame()
 }
 function showPause(){
  const m=getMatch()
  const [a,b]=m.stats
  modal(title(m.over?'Fin du match':m.interval?'Mi-temps':'Pause')+
   '<h2>Sanserif FC &nbsp;'+a.goals+' − '+b.goals+'&nbsp; Les Rouges</h2>'+
   (m.interval?'<p class="ends">Changement de côté &nbsp; · &nbsp; ← Sanserif FC &nbsp; &nbsp; Les Rouges →</p>':'')+
   [['Tirs','shots'],['Passes réussies','passes'],['Ballons gagnés','steals']].map(([name,key])=>'<div class="line"><b>'+a[key]+'</b>'+name+'<b>'+b[key]+'</b></div>').join('')+
   (room.host?'<div class="actions"><button class="go" id="cont">'+(m.over?'Revanche':m.interval?'Deuxième mi-temps':'Reprendre')+'</button></div>':'<p>En attente de l’hôte…</p>'),'netpause')
  $('leave').textContent='Quitter le salon';$('leave').onclick=leave
  if(room.host)$('cont').onclick=continueGame
 }
 return {menu,leave,tick,send,halt,showPause,continueGame,get room(){return room},
  get playing(){return !!room?.started},
  get host(){return !!room?.host},get invited(){return validCode(invite())||oldInvite()},
  effect(kind,cue){if(room?.host&&room.started)room.broadcast({t:'event',kind,cue})}}
}
