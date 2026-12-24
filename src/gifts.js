// What each Sanserif player does better than the others: two strengths each,
// so every line-up has the same number. First chosen from position and season
// figures. Anyone can change them on the player's card; the host's count online.
export const strengths={
 vite:{name:'Rapide',note:'Court plus vite que les autres.',pace:1.055},
 frappe:{name:'Frappe lourde',note:'Ses tirs partent plus fort.',shot:1.09},
 finition:{name:'Finisseur',note:'Le gardien couvre moins de but devant lui, près de la surface.',finish:.13},
 passe:{name:'Bon passeur',note:'Ses passes sont plus dures à couper.',thread:.84},
 dribble:{name:'Dribbleur',note:'Ses gestes trompent plus souvent le défenseur.',fool:.15},
 roc:{name:'Costaud',note:'Il faut le serrer de près pour lui prendre le ballon.',shield:.2},
 tacle:{name:'Bon tacleur',note:'Va chercher le ballon de plus loin.',tackle:.17},
 tete:{name:'Jeu de tête',note:'Prend les ballons hauts.',leap:1.85},
 reflexe:{name:'Réflexes',note:'Couvre plus de but sur les tirs.',reflex:.07}
}
const keeperOnly=new Set(['reflexe'])
const first=['reflexe passe','vite passe','tacle tete','passe dribble','tacle vite','dribble roc','passe tacle','vite dribble',
 'roc vite','finition dribble','finition vite','roc passe','passe vite','vite tacle','dribble vite','tacle roc',
 'reflexe tete','tacle frappe','finition passe','frappe passe','dribble passe','passe frappe','tete frappe','frappe roc',
 'vite dribble','frappe dribble','tete roc','vite roc','tacle roc','passe tete','tacle vite','dribble tacle'].map(s=>s.split(' '))
export const usual=id=>[...first[id]]
export const validGifts=(list,id)=>Array.isArray(list)&&list.length===2&&list[0]!==list[1]&&list.every(k=>typeof k==='string'&&Object.hasOwn(strengths,k))&&
 (id===undefined||offered(id).includes(list[0])&&offered(id).includes(list[1]))
// A goalkeeper's gloves are of no use further up the pitch, and the reverse.
const keeper=id=>first[id][0]==='reflexe'
export const offered=id=>Object.keys(strengths).filter(k=>keeper(id)?['reflexe','passe','tete','vite'].includes(k):!keeperOnly.has(k))
const key='sfc-gifts-1'
export const gifts=first.map(list=>[...list])
try{
 const stored=JSON.parse(localStorage.getItem(key)||'{}')
 for(const [id,list] of Object.entries(stored))if(gifts[id]&&validGifts(list,+id))gifts[id]=list
}catch{}
// Two different strengths: picking the other one swaps them.
export function give(id,place,k){
 const list=[...gifts[id]]
 if(list[1-place]===k)list[1-place]=list[place]
 list[place]=k
 if(!validGifts(list,id))return false
 gifts[id]=list
 try{
  localStorage.setItem(key,JSON.stringify(Object.fromEntries(gifts.map((g,i)=>[i,g]).filter(([i,g])=>g.join()!==first[i].join()))))
  return true
 }catch{return false}
}
export const readGifts=list=>Array.from({length:32},(_,id)=>validGifts(list?.[id],id)?[...list[id]]:usual(id))
const built=new Map()
export function gifted(plain,list){
 const k=list.join()
 if(!built.has(k))built.set(k,Object.assign({...plain},...list.map(g=>strengths[g]),{name:undefined,note:undefined}))
 return built.get(k)
}
