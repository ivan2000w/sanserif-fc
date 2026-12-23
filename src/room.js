import Peer from 'peerjs'
import {sides} from './multiplayer.js'
import {participant,sessionKeys,connectRelay} from './relay.js'

const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
export const validCode=s=>typeof s==='string'&&s.length===20&&[...s].every(c=>alphabet.includes(c))
const makeCode=()=>Array.from(crypto.getRandomValues(new Uint8Array(20)),n=>alphabet[n%32]).join('')
export const cleanCode=s=>s.split('#').pop().toUpperCase().replace(/[\s-]/g,'')
// TURN lets strict home and mobile networks keep a low-latency UDP path.
const iceServers=[{urls:'stun:stun.l.google.com:19302'},
 {urls:['turn:eu-0.turn.peerjs.com:3478','turn:us-0.turn.peerjs.com:3478'],username:'peerjs',credential:'peerjsp'}]
const transient=obj=>obj.t==='frame'||obj.t==='input'&&obj.v?.[4]===-1

// `token` identifies one player across reconnections, unlike the relay id.
export function createRoom({code,coop=false,token='',change,issue,message,status=()=>{},away=()=>{},back=()=>{}}){
 const host=!code,self=host?'host':participant(),peers=[],vacant=new Map()
 code=code||makeCode()
 const room={code,host,coop,seat:host?0:-1,teams:[0],started:false,ready:false,peers,
  get compact(){return host&&peers.every(p=>p.compact)},
  get fast(){return peers.length>0&&peers.every(p=>p.fast?.readyState==='open')},
  get rtt(){return Math.max(0,...peers.map(p=>p.rtt||0))},
  get relayed(){return peers.some(p=>p.relay)}}
 let peer,relay,keys,fallback,retry,hello,closed=false,relayReady=false,chosen=''
 const timeout=setTimeout(()=>fail(host?'Impossible d’ouvrir le salon. Réessaie.':
  'Aucune réponse de l’hôte. Vérifie qu’il garde le salon ouvert, puis réessaie avec le même lien.'),25000)
 function send(p,obj,skip=false){
  if(p.relay)relay?.send(p.id,obj,skip)
  else if(skip&&p.fast?.readyState==='open'){
   // Late positions are useless: drop them instead of delaying newer ones.
   if(p.fast.bufferedAmount<5000)try{p.fast.send(JSON.stringify(obj))}catch{}
  }
  else if(p.c.open&&(!skip||p.c.dataChannel.bufferedAmount<5000))p.c.send(obj)
 }
 room.broadcast=(obj,force=false)=>{
  const skip=!force&&transient(obj)
  for(const p of peers)if(!p.relay)send(p,obj,skip)
  // One shared snapshot even when three guests need the relay.
  if(room.relayed)relay?.send(host?'all':'host',obj,skip)
 }
 room.sendTo=(seat,obj)=>{const p=peers.find(q=>q.seat===seat);if(p)send(p,obj)}
 room.close=()=>{
  if(closed)return
  closed=true;clearTimeout(timeout);clearInterval(pulse);clearTimeout(fallback);clearTimeout(retry);clearInterval(hello)
  room.broadcast({t:'leave'})
  relay?.close()
  peer?.destroy()
 }
 function fail(msg,lost=false){
  if(closed)return
  room.close();issue(msg,lost)
 }
 function ready(){
  if(closed||room.ready)return
  clearTimeout(timeout);clearInterval(hello);room.ready=true;change()
 }
 function seat(p){send(p,{t:'seats',seat:p.seat,n:room.teams.length,coop,fast:1})}
 function list(){
  room.teams=sides(coop,1+peers.length)
  peers.forEach((p,i)=>{p.seat=i+1;seat(p)})
  change()
 }
 function gone(p,left=false){
  if(closed||!peers.includes(p))return
  peers.splice(peers.indexOf(p),1)
  if(!room.started&&host)list()
  else if(host){vacant.set(p.seat,p.token);p.c?.close();away(p.seat)}
  else if(left)fail('L’hôte a fermé le salon.')
  else fail('Connexion perdue avec l’hôte.',true)
 }
 function attach(p){
  if(closed)return
  // The same player coming back replaces a connection that died quietly.
  const old=host&&p.token&&peers.find(q=>q.token===p.token)
  if(old){peers.splice(peers.indexOf(old),1);old.c?.close();if(room.started)vacant.set(old.seat,old.token)}
  if(host&&room.started&&vacant.size){
   p.seat=[...vacant].find(([,t])=>t&&t===p.token)?.[0]??vacant.keys().next().value
   vacant.delete(p.seat);p.lastSeen=Date.now();peers.push(p)
   seat(p);back(p.seat);return
  }
  if(host&&(peers.length>=3||room.started)){
   send(p,{t:'full'});if(p.c)setTimeout(()=>p.c.close(),400);return
  }
  peers.push(p)
  p.lastSeen=Date.now()
  if(host)list()
 }
 function receive(p,obj){
  if(closed||!obj||typeof obj.t!=='string'||!peers.includes(p))return
  p.lastSeen=Date.now()
  if(obj.t==='leave')return gone(p,true)
  if(obj.t==='ping'){if(Number.isFinite(obj.at))send(p,{t:'pong',at:obj.at});return}
  if(obj.t==='pong'){if(Number.isFinite(obj.at))p.rtt=Math.max(1,Math.min(9999,Math.round(performance.now()-obj.at)));return}
  if(!host&&obj.t==='full')return fail('Salon complet ou match déjà lancé.')
  if(!host&&obj.t==='seats'&&!room.started){
   if(!Number.isInteger(obj.n)||obj.n<2||obj.n>4||!Number.isInteger(obj.seat)||obj.seat<1||obj.seat>=obj.n)return
   if(obj.fast)openFast(p)
   room.seat=obj.seat;room.coop=!!obj.coop;room.teams=sides(room.coop,obj.n)
   if(room.ready)change();else ready()
   return
  }
  if(room.ready)message(obj,host?p.seat:0)
 }
 const pulse=setInterval(()=>{
  for(const p of [...peers])if(Date.now()-p.lastSeen>(room.started?10000:30000))gone(p)
  if(!closed)room.broadcast({t:'ping',at:performance.now()})
 },2000)

 // Unordered, never retransmitted, on the same encrypted connection. One
 // lost packet then costs one position update, not a visible freeze.
 function openFast(p){
  const pc=p.c?.peerConnection
  if(!pc||p.fast)return
  try{
   const ch=pc.createDataChannel('fast',{negotiated:true,id:100,ordered:false,maxRetransmits:0})
   p.fast=ch
   ch.onmessage=e=>{
    if(typeof e.data!=='string'||e.data.length>16000)return
    try{const obj=JSON.parse(e.data);if(obj&&transient(obj))receive(p,obj)}catch{}
   }
  }catch{}
 }

 // A guest commits to exactly one path. Opening a WebRTC channel alone
 // never allocates a seat, so late ICE successes cannot create ghost players.
 function direct(c){
  const p={c,relay:false}
  c.on('data',obj=>{
   if(host&&obj?.t==='join'&&!peers.includes(p)){
    p.compact=obj.compact>=1;p.token=typeof obj.token==='string'?obj.token.slice(0,40):''
    if(obj.compact>=2)openFast(p)
    attach(p)
   }
   else receive(p,obj)
  })
  c.on('open',()=>{
   if(host)return
   if(closed||chosen)return c.close()
   chosen='direct';clearTimeout(fallback);clearInterval(hello);relay?.close()
   attach(p);send(p,{t:'join',compact:2,token})
  })
  const lost=()=>{
   if(!host&&!chosen)startRelay()
   else gone(p)
  }
  c.on('error',lost);c.on('close',lost)
 }
 function viaRelay(id,obj){
  if(closed)return
  if(host&&obj.t==='knock')return relay.send(id,{t:'welcome'})
  if(!host&&obj.t==='welcome'&&!chosen){
   chosen='relay';clearInterval(hello);peer?.destroy()
   attach({id,relay:true})
   relay.send(id,{t:'join',compact:2,token})
   return
  }
  const p=peers.find(q=>q.relay&&q.id===id)
  if(host&&obj.t==='join'){
   if(!p)attach({id,relay:true,compact:obj.compact>=1,token:typeof obj.token==='string'?obj.token.slice(0,40):''})
   else if(!room.started)list()
  }else if(p)receive(p,obj)
 }
 function startRelay(){
  if(closed||relay||chosen==='direct'||!keys)return
  if(!host)status('Essai via le relais chiffré…')
  const lost=()=>{
   relay=null;relayReady=false;clearInterval(hello)
   if(closed||chosen==='direct')return
   if(!host&&room.relayed)return fail('Relais déconnecté. Rejoins le salon.',room.started)
   for(const p of peers.filter(q=>q.relay))gone(p)
   if(host||!room.started)retry=setTimeout(startRelay,2500)
  }
  try{
   relay=connectRelay(keys,self,{receive:viaRelay,lost,open(){
    relayReady=true
    if(host)return ready()
    const knock=()=>relay.send('host',{t:'knock'})
    knock();hello=setInterval(knock,1800)
   }})
  }catch{lost()}
 }
 function startDirect(){
  if(typeof RTCPeerConnection==='undefined')return startRelay()
  const opts={config:{iceServers}}
  try{
   peer=host?new Peer(keys.direct,opts):new Peer(opts)
   peer.on('open',()=>{
    if(closed||chosen)return
    if(host)return ready()
    try{direct(peer.connect(keys.direct,{reliable:true,serialization:'json'}))}
    catch{startRelay()}
   })
   peer.on('connection',c=>{if(host)direct(c);else c.close()})
   peer.on('error',()=>{if(!host&&!chosen)startRelay()})
   peer.on('disconnected',()=>{
    if(closed||chosen)return
    if(!host)return startRelay()
    if(!relayReady&&!peers.length)status('Reconnexion du salon…')
    setTimeout(()=>{if(!closed&&peer.disconnected&&!peer.destroyed)peer.reconnect()},1800)
   })
  }catch{startRelay()}
 }
 sessionKeys(code).then(result=>{
  if(closed)return
  keys=result
  if(host)startRelay()
  else fallback=setTimeout(startRelay,4500)
  startDirect()
 }).catch(()=>fail('Connexion sécurisée indisponible. Ouvre le lien HTTPS dans Chrome, Safari ou Firefox.'))
 return room
}
