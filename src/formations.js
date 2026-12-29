// Formations. Slot 0 is the goalkeeper and slot 10 always a striker; the
// others run from the left back to the last forward. Metres are measured
// from the centre spot, attacking towards +x, with the left wing at -z.
// line    1 defence, 2 midfield, 3 attack
// drop    metres in front of the defensive line without the ball
// anchor  how far up the pitch the player holds with the ball
// push    least distance ahead of the ball in attack, for advanced players
// board   place on the line-up screen, in percent
const at=(pos,x,z,line,drop,anchor,push,left,top)=>({pos,x,z,line,drop,anchor,push,board:[left,top]})
const none=undefined
const GB=at('GB',-49,0,0,0,0,none,50,90)
const back4=[at('DG',-30,-23,1,2,-23,none,13,71),at('DC',-34,-8,1,0,-30,none,37,71),at('DC',-34,8,1,0,-30,none,63,71),at('DD',-30,23,1,2,-23,none,87,71)]
const back3=[at('DC',-33,-14,1,0,-28,none,22,71),at('DC',-35,0,1,-1,-31,none,50,71),at('DC',-33,14,1,0,-28,none,78,71)]
const BU=at('BU',12,0,3,25,18,12,50,11)
const pair=[at('BU',8,-12,3,19,12,6,34,12),at('BU',12,9,3,25,18,12,66,12)]
// lead: who friends control first online. second: next to the kick-off taker.
// duty: who does the job of each 4-2-3-1 slot at a corner.
export const formations={
 '4-2-3-1':{note:'Équilibré. Un meneur de jeu derrière l’attaquant.',lead:[10,8,9,7],second:8,duty:[0,1,2,3,4,5,6,7,8,9,10],
  spots:[GB,...back4,at('MDC',-16,-8,2,9,-7,none,33,52),at('MDC',-16,8,2,9,-7,none,67,52),
   at('AG',1,-22,3,18,8,5,14,32),at('MOC',3,0,3,18,9,5,50,32),at('AD',1,22,3,18,8,5,86,32),BU]},
 '4-3-3':{note:'Offensif. Deux ailiers hauts et trois milieux.',lead:[10,9,8,7],second:7,duty:[0,1,2,3,4,5,6,8,7,9,10],
  spots:[GB,...back4,at('MDC',-17,0,2,7,-12,none,50,56),at('MC',-6,-11,2,13,0,0,29,43),at('MC',-6,11,2,13,0,0,71,43),
   at('AG',5,-25,3,20,13,8,14,21),at('AD',5,25,3,20,13,8,86,21),BU]},
 '4-4-2':{note:'Direct. Deux attaquants et deux lignes de quatre.',lead:[10,9,8,7],second:9,duty:[0,1,2,3,4,6,7,5,9,8,10],
  spots:[GB,...back4,at('MG',-7,-24,2,12,8,5,13,42),at('MC',-13,-8,2,10,-3,none,37,45),at('MC',-13,8,2,10,-3,none,63,45),
   at('MD',-7,24,2,12,8,5,87,42),...pair]},
 '3-5-2':{note:'Le milieu en nombre. Les pistons font tout le couloir.',lead:[10,9,7,6],second:9,duty:[0,2,1,3,4,5,8,6,9,7,10],
  spots:[GB,...back3,at('PG',-13,-27,2,5,5,3,12,46),at('MDC',-17,0,2,7,-11,none,50,50),at('MC',-5,-10,2,14,2,1,33,37),
   at('MC',-5,10,2,14,2,1,67,37),at('PD',-13,27,2,5,5,3,88,46),...pair]},
 '3-4-3':{note:'Très offensif. Trois devant, peu de monde derrière.',lead:[10,9,8,7],second:8,duty:[0,2,1,3,4,5,6,8,7,9,10],
  spots:[GB,...back3,at('PG',-10,-26,2,11,4,1,12,46),at('MC',-12,-9,2,12,0,0,37,49),at('MC',-12,9,2,12,0,0,63,49),
   at('PD',-10,26,2,11,4,1,88,46),at('AG',6,-22,3,21,14,8,18,20),at('AD',6,22,3,21,14,8,82,20),BU]},
 '5-3-2':{note:'Défensif. Cinq derrière, puis la contre-attaque.',lead:[10,9,8,6],second:9,duty:[0,1,2,3,5,7,6,4,9,8,10],
  spots:[GB,at('DG',-28,-27,1,2,-8,0,11,65),at('DC',-33,-13,1,0,-31,none,30,72),at('DC',-35,0,1,-1,-33,none,50,72),
   at('DC',-33,13,1,0,-31,none,70,72),at('DD',-28,27,1,2,-8,0,89,65),at('MC',-11,-11,2,9,0,0,24,44),
   at('MDC',-17,0,2,7,-12,none,50,49),at('MC',-11,11,2,9,0,0,76,44),...pair]}
}
export const standard='4-2-3-1'
export const validFormation=key=>typeof key==='string'&&Object.hasOwn(formations,key)
export const spotsOf=key=>formations[validFormation(key)?key:standard].spots
const eleven=[...Array(11).keys()]
export const plainCast=()=>[...eleven]
export const validCast=list=>Array.isArray(list)&&list.length===11&&new Set(list).size===11&&list.every(n=>eleven.includes(n))
// Never trust a choice read from storage or received from another device.
export function readTactic(data){
 return {formation:validFormation(data?.formation)?data.formation:standard,cast:validCast(data?.cast)?[...data.cast]:plainCast()}
}
// Moves everyone as little as possible into another formation. Entry i is
// the old slot of the player who takes slot i.
export function refit(from,to){
 const a=spotsOf(from),b=spotsOf(to),full=1<<10
 const cost=Array(full).fill(Infinity),pick=Array(full)
 cost[0]=0
 for(let mask=0;mask<full;mask++){
  let n=0
  for(let k=mask;k;k&=k-1)n++
  if(n===10)break
  for(let j=0;j<10;j++)if(!(mask&1<<j)){
   const p=a[j+1],q=b[n+1],c=cost[mask]+(p.x-q.x)**2+(p.z-q.z)**2,next=mask|1<<j
   if(c<cost[next]-1e-9){cost[next]=c;pick[next]=j}
  }
 }
 const order=[0]
 for(let mask=full-1,n=10;n;n--){const j=pick[mask];order[n]=j+1;mask^=1<<j}
 return order
}
// Who may be drawn for a place: usual position first, then the nearest ones.
const suited={GB:['GB'],DG:['DG','DD'],DC:['DC','DD'],DD:['DD','DG'],MDC:['MDC MC','MOC'],MC:['MC MDC','MOC'],MOC:['MOC','MC'],
 AG:['AG','AD'],AD:['AD','AG'],MG:['AG DG','MC'],MD:['AD DD','MC'],PG:['DG AG','DD'],PD:['DD AD','DG'],BU:['BU','AD AG']}
// A random eleven in which everybody plays where they are at home. `out` are
// the ids nobody may pick. Entry i is the player for slot i.
export function drawEleven(key,squad,out=[],random=Math.random){
 const spots=spotsOf(key),free=squad.filter(p=>!out.includes(p.id)),team=Array(11)
 const take=(slot,fits)=>{
  const list=free.filter(fits)
  if(!list.length)return
  team[slot]=list[Math.floor(random()*list.length)];free.splice(free.indexOf(team[slot]),1)
 }
 // Usual positions are filled everywhere before anyone moves over.
 for(let tier=0;tier<2;tier++)spots.forEach(({pos},i)=>{
  const roles=suited[pos][tier]?.split(' ')
  if(!team[i]&&roles)take(i,p=>roles.includes(p.role))
 })
 for(let i=0;i<11;i++)if(!team[i])take(i,p=>!i===(p.role==='GB'))
 for(let i=0;i<11;i++)if(!team[i])take(i,()=>true)
 return team
}
