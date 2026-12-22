// The service broadcasts to everyone on a channel. Keep the invite in the
// URL fragment, and derive independent discovery names and an AES-GCM key.
const encode=new TextEncoder(),decode=new TextDecoder()
const hex=bytes=>Array.from(new Uint8Array(bytes),n=>n.toString(16).padStart(2,'0')).join('')
export const participant=()=>hex(crypto.getRandomValues(new Uint8Array(12)))
export async function sessionKeys(code){
 const material=await crypto.subtle.importKey('raw',encode.encode(code),'HKDF',false,['deriveBits','deriveKey'])
 const params=purpose=>({name:'HKDF',hash:'SHA-256',salt:encode.encode('sanserif-fc-4'),info:encode.encode(purpose)})
 const name=async label=>'sfc4-'+hex(await crypto.subtle.deriveBits(params(label),material,128))
 const key=await crypto.subtle.deriveKey(params('game'),material,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])
 return {direct:await name('peer'),channel:await name('relay'),key}
}

export async function seal(key,data){
 const iv=crypto.getRandomValues(new Uint8Array(12))
 const bytes=await crypto.subtle.encrypt({name:'AES-GCM',iv},key,encode.encode(JSON.stringify(data)))
 return btoa(String.fromCharCode(...iv,...new Uint8Array(bytes)))
}
export async function unseal(key,payload){
 if(typeof payload!=='string'||payload.length>16000)throw Error('Message invalide')
 const bytes=Uint8Array.from(atob(payload),c=>c.charCodeAt(0))
 const clear=await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes.subarray(0,12)},key,bytes.subarray(12))
 return JSON.parse(decode.decode(clear))
}

export function connectRelay({channel,key},self,{open,receive,lost}){
 const ws=new WebSocket('wss://itty.ws/c/'+channel)
 const seen=new Map()
 let outgoing=Promise.resolve(),incoming=Promise.resolve(),seq=0,closing=false,queued=0
 ws.onopen=()=>{if(!closing)open()}
 ws.onclose=()=>{if(!closing)lost()}
 ws.onmessage=e=>{
  if(closing||typeof e.data!=='string'||e.data.length>17000)return
  // Await in order so a snapshot can never overtake the start message.
  incoming=incoming.then(async()=>{
   const {message}=JSON.parse(e.data)
   if(typeof message!=='string')return
   const [from,to,n,obj]=await unseal(key,message)
   if(closing||from===self||!(to===self||to==='all'&&self!=='host'))return
   if(self==='host'?!/^[0-9a-f]{24}$/.test(from):from!=='host')return
   if(!Number.isSafeInteger(n)||n<=(seen.get(from)||0)||!obj||typeof obj.t!=='string')return
   if(seen.size>64&&!seen.has(from))return
   seen.set(from,n)
   receive(from,obj)
  }).catch(()=>{}) // Ignore unauthenticated, malformed or unrelated traffic.
 }
 function send(to,obj,replaceable=false){
  if(closing||ws.readyState!==1||replaceable&&(ws.bufferedAmount>24000||queued>2))return
  const item=[self,to,++seq,obj]
  queued++
  outgoing=outgoing.then(async()=>{
   const payload=await seal(key,item)
   if(ws.readyState===1)ws.send(JSON.stringify(payload))
  }).catch(()=>ws.close()).finally(()=>queued--)
 }
 return {send,close(){
  if(closing)return
  closing=true
  outgoing.finally(()=>ws.close())
 }}
}
