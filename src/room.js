import Peer from 'peerjs'
import {sides} from './multiplayer.js'
import {participant,sessionKeys,connectRelay} from './relay.js'

const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
export const validCode=s=>typeof s==='string'&&s.length===20&&[...s].every(c=>alphabet.includes(c))
const makeCode=()=>Array.from(crypto.getRandomValues(new Uint8Array(20)),n=>alphabet[n%32]).join('')
export const cleanCode=s=>s.split('#').pop().toUpperCase().replace(/[\s-]/g,'')
const transient=obj=>obj.t==='frame'||obj.t==='input'&&obj.v?.[4]===-1

export function createRoom({code,coop=false,change,issue,message,status=()=>{}}){
 const host=!code,self=host?'host':participant(),peers=[]
 code=code||makeCode()
 const room={code,host,coop,seat:host?0:-1,teams:[0],started:false,ready:false,peers,
  get compact(){return host&&peers.every(p=>p.compact)},
  get relayed(){return peers.some(p=>p.relay)}}
 let peer,relay,keys,fallback,retry,hello,closed=false,relayReady=false,chosen=''
 const timeout=setTimeout(()=>fail(host?'Impossible d’ouvrir le salon. Réessaie.':
  'Aucune réponse de l’hôte. Vérifie qu’il garde le salon ouvert, puis réessaie avec le même lien.'),25000)
 function send(p,obj,skip=false){
  if(p.relay)relay?.send(p.id,obj,skip)
  else if(p.c.open&&(!skip||p.c.dataChannel.bufferedAmount<5000))p.c.send(obj)
 }
 room.broadcast=(obj,force=false)=>{
  const skip=!force&&transient(obj)
  for(const p of peers)if(!p.relay)send(p,obj,skip)
  // One shared snapshot even when three guests need the relay.
  if(room.relayed)relay?.send(host?'all':'host',obj,skip)
 }
 room.close=()=>{
  if(closed)return
  closed=true;clearTimeout(timeout);clearInterval(pulse);clearTimeout(fallback);clearTimeout(retry);clearInterval(hello)
  room.broadcast({t:'leave'})
  relay?.close()
  peer?.destroy()
 }
 function fail(msg){
  if(closed)return
  room.close();issue(msg)
 }
 function ready(){
  if(closed||room.ready)return
  clearTimeout(timeout);clearInterval(hello);room.ready=true;change()
 }
 function list(){
  room.teams=sides(coop,1+peers.length)
  peers.forEach((p,i)=>send(p,{t:'seats',seat:i+1,n:peers.length+1,coop}))
  change()
 }
 function gone(p){
  if(closed||!peers.includes(p))return
  peers.splice(peers.indexOf(p),1)
  if(!room.started&&host)list()
  else fail('Un joueur a quitté la partie. Créez un nouveau salon pour rejouer.')
 }
 function attach(p){
  if(closed)return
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
  if(obj.t==='leave')return gone(p)
  if(obj.t==='ping')return
  if(!host&&obj.t==='full')return fail('Salon complet ou match déjà lancé.')
  if(!host&&obj.t==='seats'&&!room.started){
   if(!Number.isInteger(obj.n)||obj.n<2||obj.n>4||!Number.isInteger(obj.seat)||obj.seat<1||obj.seat>=obj.n)return
   room.seat=obj.seat;room.coop=!!obj.coop;room.teams=sides(room.coop,obj.n)
   if(room.ready)change();else ready()
   return
  }
  if(room.ready)message(obj,host?peers.indexOf(p)+1:0)
 }
 const pulse=setInterval(()=>{
  for(const p of [...peers])if(Date.now()-p.lastSeen>30000)gone(p)
  if(!closed)room.broadcast({t:'ping'})
 },4000)

 // A guest commits to exactly one path. Opening a WebRTC channel alone
 // never allocates a seat, so late ICE successes cannot create ghost players.
 function direct(c){
  const p={c,relay:false}
  c.on('data',obj=>{
   if(host&&obj?.t==='join'&&!peers.includes(p)){p.compact=obj.compact===1;attach(p)}
   else receive(p,obj)
  })
  c.on('open',()=>{
   if(host)return
   if(closed||chosen)return c.close()
   chosen='direct';clearTimeout(fallback);clearInterval(hello);relay?.close()
   attach(p);send(p,{t:'join',compact:1})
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
   relay.send(id,{t:'join',compact:1})
   return
  }
  const p=peers.find(q=>q.relay&&q.id===id)
  if(host&&obj.t==='join'){
   if(!p)attach({id,relay:true,compact:obj.compact===1})
   else if(!room.started)list()
  }else if(p)receive(p,obj)
 }
 function startRelay(){
  if(closed||relay||chosen==='direct'||!keys)return
  if(!host)status('Essai via le relais chiffré…')
  const lost=()=>{
   relay=null;relayReady=false;clearInterval(hello)
   if(closed||chosen==='direct')return
   if(room.relayed)return fail('Relais déconnecté. Rejoins le salon si le match n’a pas commencé.')
   if(!room.started)retry=setTimeout(startRelay,2500)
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
  const opts={config:{iceServers:[{urls:'stun:stun.l.google.com:19302'}]}}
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
    if(closed||chosen||room.started)return
    if(!host)return startRelay()
    if(!relayReady&&!peers.length)status('Reconnexion du salon…')
    setTimeout(()=>{if(!closed&&!room.started&&peer.disconnected&&!peer.destroyed)peer.reconnect()},1800)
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
