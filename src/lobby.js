import {validStyle,defaultStyle} from './celebrations.js'
import {readGifts} from './gifts.js'
import {participant} from './relay.js'
import {cleanCode,validCode,createRoom} from './room.js'
import {GuestMotion} from './guest.js'
import {readTactic} from './formations.js'
import {commands,packet,packPlayers,neutral} from './multiplayer.js'
const $=id=>document.getElementById(id)
const mode=coop=>coop?'Ensemble contre l’IA':'Face-à-face'
const title=(text)=>'<div class="bar"><div><small>Sanserif FC &nbsp; / &nbsp; En ligne</small><h2>'+text+'</h2></div><button id="leave">Retour</button></div>'
const invite=()=>cleanCode(location.hash.slice(1))
const display=code=>code.match(/.{5}/g).join('-')
const link=code=>{
 const url=new URL(location.href)
 if(url.protocol==='https:')url.search='?net=5.0'
 url.hash=code
 return url.href
}
const oldInvite=()=>/^[A-HJ-NP-Z2-9]{10}$/.test(invite())
// Kept for this tab, so a reload or a lost connection gets the same seat back.
function seatToken(code){
 const key='sfc-seat-'+code
 try{
  let token=sessionStorage.getItem(key)
  if(!token)sessionStorage.setItem(key,token=participant())
  return token
 }catch{return participant()}
}
const ids=['J1','J2','J3','J4']

export function lobby({modal,home,play,getMatch,status,voice,refresh,stop,progress,clear,tactic=()=>readTactic(),compose=()=>{},notify=()=>{},clips={row:()=>'',bind(){}}}){
 let room=null,lastInput=0,lastFrame=0,serial=0,paused=false,guest,previous,lastSent=0,lastSeen=0,epoch=0,again=null,lock=null
 let composing=false,rivalTactic=null
 // The first person on each side picks its formation and line-up.
 const captain=()=>!!room&&room.teams.indexOf(room.teams[room.seat])===room.seat
 function shareTactic(){
  if(room&&!room.host&&captain()&&room.teams[room.seat])room.broadcast({t:'tactic',...tactic(1)},true)
 }
 function choose(done){
  composing=true
  compose(room.teams[room.seat],shareTactic,()=>{composing=false;done()})
 }
 const composeButton=()=>captain()?'<button id="compo"><span>Compo <b>'+tactic(room.teams[room.seat]).formation+'</b></span><em>Modifier ›</em></button>':''
 // Keep phones awake during a match. Browsers release the lock when hidden.
 async function awake(){
  if(!room?.started||document.hidden||lock&&!lock.released)return
  try{lock=await navigator.wakeLock?.request('screen')}catch{}
 }
 document.addEventListener('visibilitychange',awake)
 function leave(){
  composing=false;again=null;lock?.release?.().catch(()=>{});lock=null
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
 function arrive(){
  const code=invite()
  if(validCode(code))open(false,code);else menu()
 }
 function open(coop,code){
  const current=++serial
  composing=false;rivalTactic=null
  if(code&&invite()!==code)history.replaceState(null,'','#'+code)
  voice()
  modal(title(again?'Reconnexion…':'Connexion…')+'<p id="netStatus" role="status">'+(again?'Connexion perdue. Ta place est gardée, l’IA joue pour toi.':code?'Recherche de l’hôte en direct…':'Ouverture du salon…')+'</p>','online')
  $('leave').onclick=leave
  try{
   room=createRoom({code,coop,token:code?seatToken(code):'',change:ready,away:seat=>presence(seat,true),back:seat=>presence(seat,false),status:msg=>{
    if(current===serial&&$('netStatus'))$('netStatus').textContent=msg
   },issue:(msg,lost)=>{
    if(current!==serial)return
    composing=false
    if(code&&lost&&!again)again={until:Date.now()+90000}
    if(code&&again&&Date.now()<again.until){
     room=null;paused=false;const turn=++serial
     modal(title('Reconnexion…')+'<p id="netStatus" role="status">Connexion perdue. Ta place est gardée, l’IA joue pour toi.</p>','online')
     $('leave').onclick=leave
     setTimeout(()=>{if(turn===serial)open(false,code)},lost?300:1500)
     return
    }
    again=null
    const retry=code&&!room?.started
    room?.close();room=null;paused=false;serial++
    if(!retry&&(validCode(invite())||oldInvite()))history.replaceState(null,'',location.href.split('#')[0])
    home();menu(msg,retry?code:'')
   },message:(obj,seat)=>{if(current===serial)handle(obj,seat)}})
  }catch{leave();menu('Connexion indisponible. Essaie Chrome, Safari ou Firefox.',code)}
 }
 function ready(){
  const r=room
  if(!r||r.started||again)return
  shareTactic()
  // Someone joining must not close the line-up screen.
  if(composing)return
  modal(title(mode(r.coop))+`
    <div class="invitation"><small>Code du salon · ${r.relayed?'Relais chiffré':r.teams.length>1?'Direct':'En attente'}</small><strong id="code">${display(r.code)}</strong>
    <div class="joinRow"><input id="inviteUrl" aria-label="Lien du salon" readonly><button id="copy">Copier le lien</button></div>${r.host&&navigator.share?'<button id="share" class="go">Inviter un ami <i>→</i></button>':''}</div>
    <div class="seats">${ids.map((id,i)=>'<div class="seat '+(r.seat===i?'mine':'')+'"><b>'+id+'</b>'+(i<r.teams.length?'<span>'+(r.teams[i]?'Rouges ←':'Bleus →')+'</span><em>'+(i===r.seat?'Toi':'Connecté')+(i===0?' · Hôte':'')+'</em>':'<em>Place libre</em>')+'</div>').join('')}</div>
    ${composeButton()}
    <p id="netStatus" role="status">${r.host?(r.teams.length>1?'Prêt à jouer. Tu peux aussi attendre d’autres amis.':'Envoie le lien à un ami. Il l’ouvre et rejoint le salon tout seul.'):'Connecté. L’hôte lance la partie.'}</p>
    ${r.host?'<button class="go" id="startNet" '+(r.teams.length<2?'disabled':'')+'>Lancer le match →</button>':''}`,'online')
  $('inviteUrl').value=link(r.code)
  if($('compo'))$('compo').onclick=()=>choose(ready)
  $('leave').onclick=leave
  if($('share'))$('share').onclick=()=>navigator.share({title:'Sanserif FC',text:'Rejoins-moi pour un match sur Sanserif FC !',url:link(r.code)}).catch(()=>{})
  $('copy').onclick=async()=>{
   try{await navigator.clipboard.writeText(link(r.code));if($('copy'))$('copy').textContent='Lien copié ✓'}
   catch{$('inviteUrl')?.select();if($('netStatus'))$('netStatus').textContent='Copie le lien sélectionné.'}
  }
  if(r.host)$('startNet').onclick=()=>start()
 }
 function kickoff(m){
  return {t:'start',n:lastSent,g:epoch,tactics:[{formation:m.shapes[0]},{formation:m.shapes[1],cast:m.cast}],celebrations:m.celebrations,gifts:m.gifts,seconds:m.opts.seconds,weather:m.opts.weather,ids:m.squad.map(q=>[q.id,q.no])}
 }
 function presence(seat,gone){
  const m=getMatch()
  if(!room?.host||!room.started||!m?.humans?.[seat])return
  m.setAway(seat,gone)
  if(paused)showConnections()
  notify(gone?ids[seat]+' est déconnecté · L’IA prend le relais':ids[seat]+' est de retour')
  if(!gone){
   m.humans[seat].g=++epoch
   room.sendTo(seat,kickoff(m));frame(true)
   if(paused)room.sendTo(seat,{t:'pause'})
  }
  room.broadcast({t:'away',v:m.humans.map(h=>+!!h.away)})
 }
 function start(){
  const r=room
  if(!r.host||r.teams.length<2)return
  r.started=true;paused=false
  const gone=getMatch()?.humans?.map(h=>!!h.away)||[]
  composing=false
  play(r.teams,null,r.teams.includes(1)?rivalTactic:null)
  const m=getMatch();epoch++
  m.humans.forEach((h,i)=>{h.g=epoch;if(r.replayed&&gone[i])m.setAway(i,true)})
  r.replayed=true
  r.broadcast(kickoff(m));awake()
  frame()
 }
 function frame(final=false){
  const m=getMatch()
  const data=packet(m),now=performance.now()
  data.ack=m.humans.map(h=>h.seq?[h.seq,Math.max(0,Math.round(now-h.seen))]:null)
  data.auto=m.humans.map(h=>+(!!h.p.block||m.travel?.target===h.p))
  data.n=++lastSent
  if(final)data.final=true
  else if(room.compact)data.p=packPlayers(data.p)
  room.broadcast(data,final)
  lastFrame=now
 }
 function handle(obj,i){
  const r=room
  if(!r)return
  if(r.host){
   if(obj.t==='tactic'){if(r.teams[i]&&r.teams.indexOf(1)===i)rivalTactic=readTactic(obj);return}
   if(r.started&&!paused&&obj.t==='requestPause')return halt()
   if(!r.started||paused||obj.t!=='input')return
   getMatch().remoteInput(i,obj,performance.now())
   return
  }
  if(obj.t==='start'&&(!r.started||getMatch()?.over)){
   if(![45,90,180,300].includes(obj.seconds)||![0,1,2].includes(obj.weather)||
     !Array.isArray(obj.celebrations)||obj.celebrations.length!==32||!obj.celebrations.every(id=>validStyle(id)||id===2||id===4)||
     !Array.isArray(obj.ids)||obj.ids.length!==32||
     !obj.ids.every(pair=>Array.isArray(pair)&&pair.length===2&&Number.isInteger(pair[0])&&pair[0]>=0&&pair[0]<32&&Number.isInteger(pair[1])&&pair[1]>0&&pair[1]<=99)||
     new Set(obj.ids.map(q=>q[0])).size!==32)return
   // An older host sends no formations: both sides then use the usual one.
   obj.tactics=[0,1].map(side=>readTactic(obj.tactics?.[side]))
   composing=false;r.started=true;paused=false;again=null;epoch=obj.g;lastSeen=Number.isSafeInteger(obj.n)?obj.n:0;awake()
   guest=new GuestMotion();previous=null
   obj.celebrations=obj.celebrations.map((id,i)=>validStyle(id)?id:defaultStyle(i))
   obj.gifts=readGifts(obj.gifts)
   play(r.teams,obj)
   getMatch().active=getMatch().humans[r.seat].p
   return
  }
  if(!r.started)return
  const m=getMatch()
  if(obj.t==='away'&&Array.isArray(obj.v)){
   m.humans.forEach((h,i)=>{
    if(!!h.away!==!!obj.v[i]&&i!==r.seat)notify(ids[i]+(obj.v[i]?' est déconnecté · L’IA prend le relais':' est de retour'))
    h.away=!!obj.v[i]
   })
   if(paused)showConnections()
  }
  if(obj.t==='frame'&&obj.n!==undefined){if(!(obj.n>lastSeen))return;lastSeen=obj.n}
  if(obj.t==='frame'&&guest.snapshot(m,obj,r.seat,performance.now())){lastFrame=performance.now();refresh()}
  if(obj.t==='event'&&['pass','shot','tackle','save','block','post','goal','throw','restart','clear','foul','added','start','end'].includes(obj.kind))progress(obj.kind,['goal','foul','added'].includes(obj.kind)&&Number.isFinite(obj.cue)&&obj.cue>0?obj.cue:0)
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
 function send(key,move,run,press,power=.55,mod=0,aim=[0,0],player){
  if(!room?.started||paused)return
  const m=getMatch()
  if(room.host){
   Object.assign(m.humans[0],{move,run,press:press&3,out:!!(press&4)})
   if(key)m.control(0,key,move,power,mod,aim)
  }else{
   const seq=guest.record(performance.now(),move,run,press)
   previous={move,run,press}
   const charged=player?m.p.indexOf(player):undefined
   room.broadcast({t:'input',seq,g:epoch,charged,throwing:player&&!!m.throwIn,v:[...move,+run,+press,commands.indexOf(key),power,...(mod||aim[0]||aim[1]?[mod,...aim]:[])]},!!key||!move[0]&&!move[1])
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
   if(now-lastInput>=(room.fast?48:100)||changed&&(edge||now-lastInput>=25))
    send(null,move,run,press)
   guest.advance(m,now,move,run,press)
   return
  }
  send(null,move,run,press)
  for(let h of m.humans.slice(1))if(t-h.seen>700)Object.assign(h,neutral())
  const n=Math.ceil(dt*90)
  for(let j=0;j<n;j++)m.onlineUpdate(dt/n)
  if(m.interval||m.over)return halt()
  if(now-lastFrame>=(room.relayed?39:30))frame()
 }
 function showConnections(){
  const el=$('netPresence')
  if(!el)return
  const seats=getMatch().humans
  const missing=seats.flatMap((h,i)=>h.away?[ids[i]]:[])
  el.textContent=(seats.length-missing.length)+'/'+seats.length+' en ligne'+
   (missing.length?' · L’IA remplace '+missing.join(' et '):'')
 }
 function showPause(){
  const m=getMatch()
  const [a,b]=m.stats
  modal(title(m.over?'Fin du match':m.interval?'Mi-temps':'Pause')+
   '<h2>Sanserif FC &nbsp;'+a.goals+' − '+b.goals+'&nbsp; Les Rouges</h2>'+
   (m.interval?'<p class="ends">Changement de côté &nbsp; · &nbsp; ← Sanserif FC &nbsp; &nbsp; Les Rouges →</p>':'')+
   [['Tirs','shots'],['Passes réussies','passes'],['Ballons gagnés','steals']].map(([name,key])=>'<div class="line"><b>'+a[key]+'</b>'+name+'<b>'+b[key]+'</b></div>').join('')+
   '<p id="netPresence" role="status"></p>'+
   (m.over?clips.row()+composeButton():'')+
   (room.host?'<div class="actions"><button class="go" id="cont">'+(m.over?'Revanche':m.interval?'Deuxième mi-temps':'Reprendre')+'</button></div>':'<p>'+(m.over?'En attente de l’hôte…':'L’hôte peut reprendre le match.')+'</p>'),'netpause')
  showConnections()
  if(m.over)clips.bind()
  $('leave').textContent='Quitter le salon';$('leave').onclick=leave
  if(room.host)$('cont').onclick=continueGame
  if($('compo'))$('compo').onclick=()=>choose(showPause)
 }
 return {menu,arrive,leave,tick,send,halt,showPause,continueGame,get room(){return room},
  get playing(){return !!room?.started},
  get host(){return !!room?.host},get invited(){return validCode(invite())||oldInvite()},
  effect(kind,cue){if(room?.host&&room.started)room.broadcast({t:'event',kind,cue})}}
}
