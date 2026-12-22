import Peer from 'peerjs'
import {sides} from './multiplayer.js'

const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
export const validCode=s=>typeof s==='string'&&s.length===10&&[...s].every(c=>alphabet.includes(c))
const makeCode=()=>Array.from(crypto.getRandomValues(new Uint8Array(10)),n=>alphabet[n%32]).join('')
const name=code=>'sanserif-v1-'+code.toLowerCase()
export const cleanCode=s=>s.toUpperCase().replace(/[\s-]/g,'')
export function createRoom({code,coop=false,change,issue,message}){
 const host=!code
 code=code||makeCode()
 const peers=[]
 const room={code,host,coop,seat:host?0:-1,teams:[0],started:false,ready:false,peers}
 const peer=host?new Peer(name(code)):new Peer()
 let closed=false,timeout=setTimeout(()=>fail('Connexion impossible. Vérifie le code ou essaie un autre réseau.'),22000)
 function send(c,obj,skip=false){
  if(c.open&&(!skip||c.dataChannel.bufferedAmount<30000))c.send(obj)
 }
 room.broadcast=(obj,force=false)=>peers.forEach(c=>send(c,obj,!force&&(obj.t==='frame'||obj.t==='input'&&obj.v?.[4]===-1)))
 room.close=()=>{
  if(closed)return
  closed=true;clearTimeout(timeout);clearInterval(pulse)
  for(let c of peers)c.close()
  peer.destroy()
 }
 function fail(msg){
  if(closed)return
  room.close();issue(msg)
 }
 function list(){
  room.teams=sides(coop,1+peers.length)
  peers.forEach((c,i)=>send(c,{t:'seats',seat:i+1,n:peers.length+1,coop}))
  change()
 }
 function attach(c){
  if(closed){c.close();return}
  if(host&&(peers.length>=3||room.started)){
   send(c,{t:'full'});setTimeout(()=>c.close(),350);return
  }
  peers.push(c)
  c.lastSeen=Date.now()
  if(host)list()
  c.on('data',obj=>{
   if(closed||!obj||typeof obj.t!=='string'||!peers.includes(c))return
   c.lastSeen=Date.now()
   if(obj.t==='ping')return
   if(!host&&obj.t==='full')return fail('Salon complet ou match déjà lancé.')
   if(!host&&obj.t==='seats'&&!room.started){
    if(!Number.isInteger(obj.n)||obj.n<2||obj.n>4||!Number.isInteger(obj.seat)||obj.seat<1||obj.seat>=obj.n)return
    room.seat=obj.seat;room.coop=!!obj.coop;room.teams=sides(room.coop,obj.n)
    room.ready=true;clearTimeout(timeout);change();return
   }
   if(room.ready)message(obj,host?peers.indexOf(c)+1:0)
  })
  const gone=()=>{
   if(closed||!peers.includes(c))return
   peers.splice(peers.indexOf(c),1)
   if(!room.started&&host)list()
   else fail('Connexion interrompue. Créez un nouveau salon pour rejouer.')
  }
  c.on('close',gone);c.on('error',gone)
 }
 const pulse=setInterval(()=>{
  if(peers.some(c=>Date.now()-c.lastSeen>30000))return fail('Un joueur ne répond plus. Vérifie la connexion.')
  room.broadcast({t:'ping'})
 },4000)
 peer.on('open',()=>{
  if(closed||room.ready)return
  if(host){clearTimeout(timeout);room.ready=true;change();return}
  const c=peer.connect(name(code),{reliable:true,serialization:'json'})
  c.on('open',()=>attach(c))
  c.on('error',()=>fail('Impossible de rejoindre ce salon.'))
 })
 peer.on('connection',c=>{
  if(!host){c.close();return}
  c.on('open',()=>attach(c))
 })
 peer.on('error',e=>{
  if(closed||room.started&&peers.length&&['network','server-error','socket-error','socket-closed'].includes(e.type))return
  if(host&&room.ready&&e.type==='peer-unavailable')return
  fail(e.type==='peer-unavailable'?'Salon introuvable. Vérifie le code et laisse la page de l’hôte ouverte.':'Connexion indisponible. Réessaie depuis un autre réseau.')
 })
 peer.on('disconnected',()=>{if(!closed&&!room.started)fail('Connexion au salon perdue. Réessaie.')})
 return room
}
