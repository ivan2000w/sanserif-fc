// A three-round solo cup. Progress stays in this browser.
export const rivals={
 rouges:{name:'Les Rouges',short:'ROU',shirt:0xc82137,shorts:0xefeee6,socks:0xb9182a,keeper:0xf9b421},
 blancs:{name:'Les Blancs',short:'BLA',shirt:0xe9ebee,shorts:0x23262f,socks:0xe9ebee,keeper:0xf9b421,ink:'#1b2130'},
 oranges:{name:'Les Orange',short:'ORA',shirt:0xef6a1a,shorts:0x23262f,socks:0xef6a1a,keeper:0x8fd14f}
}
export const rounds=[
 {name:'Quart de finale',rival:'blancs',step:-.1},
 {name:'Demi-finale',rival:'oranges',step:0},
 {name:'Finale',rival:'rouges',step:.1}
]
const fresh=(titles=0)=>({round:0,results:[],titles})
const count=n=>Number.isInteger(n)&&n>=0&&n<1000

// Never trust a stored cup that could not have been produced by play.
export function readCup(text){
 try{
  const c=JSON.parse(text),titles=count(c?.titles)?c.titles:0
  const valid=Array.isArray(c?.results)&&c.results.length===c.round&&c.round<rounds.length&&
   c.results.every(r=>[r?.goals,r?.pens].every((v,i)=>i===1&&v===null||Array.isArray(v)&&v.length===2&&v.every(count)))
  return valid?{round:c.round,results:c.results.map(({goals,pens})=>({goals,pens})),titles}:fresh(titles)
 }catch{return fresh()}
}
// Harder each round, around the difficulty chosen in the settings.
export function cupSettings(cup,opts){
 const {step,rival}=rounds[cup.round]
 return {...opts,skill:opts.skill+step,rival:rivals[rival]}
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
export function advance(cup,score){
 if(!won(score))return {cup:fresh(cup.titles),state:'out'}
 const results=[...cup.results,score]
 if(results.length===rounds.length)return {cup:fresh(cup.titles+1),state:'champion'}
 return {cup:{...cup,round:cup.round+1,results},state:'through'}
}
