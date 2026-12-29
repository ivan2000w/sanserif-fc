// A three-round solo cup. Progress stays in this browser.
// Each rival has its own shape, line-up, weather and star. `cast` lists the
// characters of tales.js by position, `boost` raises the star's traits.
export const rivals={
 rouges:{name:'Les Rouges',short:'ROU',shirt:0xc82137,shorts:0xefeee6,socks:0xb9182a,keeper:0xf9b421,
  formation:'3-4-3',cast:[0,2,3,4,1,5,6,7,8,9,10],weather:2,star:'santa',boost:{pace:1.04,shield:.3,range:22,leap:2.05},
  style:'Trois attaquants et un déluge de centres, de nuit sous la pluie.',starNote:'Il frappe de loin et gagne ses duels dans la surface.'},
 blancs:{name:'Les Blancs',short:'BLA',shirt:0xe9ebee,shorts:0x23262f,socks:0xe9ebee,keeper:0xf9b421,ink:'#1b2130',
  formation:'5-3-2',cast:[0,1,3,2,4,7,6,5,8,9,10],weather:0,star:'tortoise',boost:{pace:1.02,tackle:.45},
  style:'Cinq derrière, puis la contre-attaque. Change d’aile pour ouvrir le mur.',starNote:'Elle a trouvé des jambes. Son tacle va encore plus loin.'},
 oranges:{name:'Les Orange',short:'ORA',shirt:0xef6a1a,shorts:0x23262f,socks:0xef6a1a,keeper:0x8fd14f,
  formation:'4-3-3',cast:[0,9,3,4,2,5,6,8,1,7,10],weather:1,star:'cat',boost:{pace:1.12,dribble:1,through:.7,range:21},
  style:'Deux ailiers lancés à toute vitesse. Ferme les couloirs.',starNote:'Il dribble à chaque ballon, puis centre ou frappe.'}
}
// `step` is how far a round lies from the difficulty in the settings, `climb`
// how much more that is on the easier ones, where a step is felt less.
export const rounds=[
 {name:'Quart de finale',rival:'blancs',step:-.1,climb:.2},
 {name:'Demi-finale',rival:'oranges',step:0,climb:.25},
 {name:'Finale',rival:'rouges',step:.1,climb:.4}
]
// The level of the opponent in a round, from the difficulty chosen or earned.
export const levelIn=(round,skill)=>{
 const {step,climb}=rounds[round]
 return Math.round(1000*Math.min(1.3,Math.max(.64+.06*round,skill+step+climb*(1-skill))))/1000
}
// The other ties. Their winner is always the next rival, only scores vary.
const ties=[
 [['Les Orange','Les Verts'],['Les Rouges','Les Jaunes'],['Les Violets','Les Noirs']],
 [['Les Rouges','Les Violets']],
 []
]
export function otherResults(cup){
 return ties.slice(0,cup.round).flatMap((list,round)=>list.map(([a,b],i)=>{
  const n=(cup.seed*7919+round*131+i*977)%997,lost=n%3
  return {round,text:a+' '+(lost+1+n%2)+' − '+lost+' '+b}
 }))
}
const fresh=(titles=0,seed=Math.floor(Math.random()*900))=>({round:0,results:[],titles,seed,scorers:{},bans:[]})
const count=n=>Number.isInteger(n)&&n>=0&&n<1000
const player=n=>Number.isInteger(+n)&&+n>=0&&+n<32

// Never trust a stored cup that could not have been produced by play.
export function readCup(text){
 try{
  const c=JSON.parse(text),titles=count(c?.titles)?c.titles:0
  const valid=Array.isArray(c?.results)&&c.results.length===c.round&&c.round<rounds.length&&
   c.results.every(r=>[r?.goals,r?.pens].every((v,i)=>i===1&&v===null||Array.isArray(v)&&v.length===2&&v.every(count)))
  if(!valid)return fresh(titles)
  // A cup saved before these fields existed goes on without them.
  const scorers=Object.fromEntries(Object.entries(c.scorers||{}).filter(([id,n])=>player(id)&&count(n)&&n))
  return {round:c.round,results:c.results.map(({goals,pens})=>({goals,pens})),titles,seed:count(c.seed)?c.seed:0,scorers,
   bans:Array.isArray(c.bans)?c.bans.filter(n=>typeof n==='number'&&player(n)):[]}
 }catch{return fresh()}
}
export const topScorers=cup=>Object.entries(cup.scorers).map(([id,goals])=>({id:+id,goals})).sort((a,b)=>b.goals-a.goals)
// Goals by player and the players sent off, who miss the next round.
export function matchFacts(m){
 return {scorers:[...m.marks].filter(([id,r])=>id<32&&r.goals).map(([id,r])=>[id,r.goals]),bans:m.sentOff||[]}
}
// Harder each round. The match itself leans only half as much towards an even
// score as elsewhere, so that a final stays a final.
export function cupSettings(cup,opts){
 const rival=rivals[rounds[cup.round].rival]
 return {...opts,skill:levelIn(cup.round,opts.skill),lean:.5,rival,weather:rival.weather,tactics:[opts.tactics?.[0],{formation:rival.formation,cast:rival.cast}]}
}
// Goals in play, then the shoot-out separately when there was one.
export function finalScore(m){
 const now=m.stats.map(s=>s.goals)
 return m.regular?{goals:m.regular,pens:now}:{goals:now,pens:null}
}
export function won(score){
 const [a,b]=score.pens||score.goals
 return a>b
}
export function scoreText({goals,pens}){
 return goals.join(' − ')+(pens?' (t.a.b. '+pens.join(' − ')+')':'')
}
export function advance(cup,score,facts={scorers:[],bans:[]}){
 const scorers={...cup.scorers}
 for(const [id,n] of facts.scorers)scorers[id]=(scorers[id]||0)+n
 if(!won(score))return {cup:fresh(cup.titles),state:'out',scorers}
 const results=[...cup.results,score]
 if(results.length===rounds.length)return {cup:fresh(cup.titles+1),state:'champion',scorers}
 return {cup:{...cup,round:cup.round+1,results,scorers,bans:[...facts.bans]},state:'through',scorers}
}
