// A championship of eight teams: seven match days, a table, and scorers.
// Only Sanserif's matches are played. The others are drawn from the season's
// seed, so they never change once a day is over. Saved in this browser.
import {rivals} from './cup.js'
const shape=(formation,cast)=>({formation,cast})
// Colours stay clear of the grass and of Sanserif's black shirts.
export const field={
 blancs:{...rivals.blancs,step:-.03,force:.95},
 oranges:{...rivals.oranges,step:.02,force:1.08},
 rouges:{...rivals.rouges,step:.07,force:1.25},
 turquoise:{name:'Les Turquoise',short:'TUR',shirt:0x1fc3c6,shorts:0xf0efe6,socks:0x1fc3c6,keeper:0xf2a03d,...shape('4-4-2',[0,1,3,2,4,7,5,6,9,10,8]),
  weather:0,star:'frog',boost:{leap:2.2,chip:1},step:-.09,force:.75,
  style:'Deux pointes et des ballons par-dessus. Garde un défenseur derrière.',starNote:'Il saute plus haut que tout le monde.'},
 jaunes:{name:'Les Jaunes',short:'JAU',shirt:0xf0c419,shorts:0x1d2b53,socks:0xf0c419,keeper:0x8a5cc4,ink:'#1b2130',...shape('4-2-3-1',[0,1,4,3,2,5,6,7,8,9,10]),
  weather:0,star:'hare',boost:{pace:1.17,cross:1},step:-.06,force:.85,
  style:'Tout passe par la vitesse du Lièvre sur le côté.',starNote:'Laisse-lui deux mètres et il est parti.'},
 violets:{name:'Les Violets',short:'VIO',shirt:0x8f55d0,shorts:0xf0efe6,socks:0x8f55d0,keeper:0x9ad14b,...shape('3-5-2',[0,3,4,2,5,7,6,8,1,9,10]),
  weather:1,star:'gingerbread',boost:{hold:2.3,dribble:.9,through:.8},step:0,force:.97,
  style:'Cinq au milieu : ils gardent le ballon et attendent la faille.',starNote:'Il ne perd presque jamais le ballon. Attaque-le à deux.'},
 roses:{name:'Les Roses',short:'ROS',shirt:0xef6fae,shorts:0x3a2140,socks:0xef6fae,keeper:0xe0592a,...shape('4-3-3',[0,1,4,3,2,5,6,8,7,9,10]),
  weather:2,star:'wolf',boost:{hunt:1.15,tackle:.35},step:.05,force:1.15,
  style:'Ils chassent en meute dès que tu as le ballon. Joue vite.',starNote:'Il ne lâche jamais le porteur du ballon.'}
}
export const US='sfc',days=7
export const nameOf=k=>k===US?'Sanserif FC':field[k].name
const others=Object.keys(field)
const roll=(...n)=>{
 let h=2166136261
 for(const v of n){h=Math.imul(h^v,16777619);h^=h>>>13}
 h=Math.imul(h^h>>>16,2246822507);h=Math.imul(h^h>>>13,3266489909)
 return ((h^h>>>16)>>>0)/4294967296
}
// The order of the opponents differs from season to season. The favourites
// never come on the first day.
export function order(seed){
 const list=[...others]
 for(let i=list.length-1;i>0;i--){const j=Math.floor(roll(seed,i,71)*(i+1));[list[i],list[j]]=[list[j],list[i]]}
 if(list[0]==='rouges'||list[0]==='roses'){const j=list.findIndex(k=>field[k].step<0);[list[0],list[j]]=[list[j],list[0]]}
 return list
}
// Everyone meets everyone once: one team stays, the others go round.
export function fixtures(seed,day){
 const list=order(seed),n=list.length,at=i=>list[(day+i+n)%n],games=[[US,at(0)]]
 for(let i=1;i<=n>>1;i++)games.push([at(i),at(-i)])
 return games
}
const goals=(rate,u)=>{let p=Math.exp(-rate),n=0,sum=p;while(u>sum&&n<6){n++;p*=rate/n;sum+=p}return n}
export function drawn(seed,day,a,b){
 const i=others.indexOf(a),j=others.indexOf(b),k=field[a].force/field[b].force
 return [goals(1.45*k,roll(seed,day,i,j,1)),goals(1.45/k,roll(seed,day,i,j,2))]
}
export const freshLeague=(titles=0,season=1,seed=Math.floor(Math.random()*9000)+1)=>({season,seed,titles,results:[],marks:{},bans:[]})
export const over=l=>l.results.length>=days
export const opponent=l=>over(l)?null:fixtures(l.seed,l.results.length)[0][1]
export function gamesOn(l,day){
 return fixtures(l.seed,day).map(([a,b],i)=>({a,b,score:i?drawn(l.seed,day,a,b):l.results[day].slice(0,2)}))
}
export function table(l){
 const rows=Object.fromEntries([US,...others].map(k=>[k,{key:k,played:0,won:0,drawn:0,lost:0,scored:0,against:0,points:0,form:[]}]))
 for(let day=0;day<l.results.length;day++)for(const {a,b,score:[x,y]} of gamesOn(l,day))for(const [k,f,g] of [[a,x,y],[b,y,x]]){
  const r=rows[k];r.played++;r.scored+=f;r.against+=g
  if(f>g){r.won++;r.points+=3;r.form.push('V')}else if(f===g){r.drawn++;r.points++;r.form.push('N')}else{r.lost++;r.form.push('D')}
 }
 return Object.values(rows).sort((a,b)=>b.points-a.points||(b.scored-b.against)-(a.scored-a.against)||b.scored-a.scored||(a.key===US?-1:b.key===US?1:others.indexOf(a.key)-others.indexOf(b.key)))
}
export const rank=l=>table(l).findIndex(r=>r.key===US)+1
// Our players by what they really did, and the star of every other team.
export function scorers(l){
 const list=Object.entries(l.marks).filter(([,m])=>m.goals).map(([id,m])=>({id:+id,goals:m.goals,assists:m.assists}))
 const stars={}
 l.results.forEach((r,day)=>gamesOn(l,day).forEach(({a,b,score},i)=>[[a,score[0]],[b,score[1]]].forEach(([k,n],side)=>{
  if(k===US)return
  let own=0
  if(!i)own=r[2]
  else for(let g=0;g<n;g++)if(roll(l.seed,day,others.indexOf(k),g,side,9)<.42)own++
  stars[k]=(stars[k]||0)+own
 })))
 for(const [k,n] of Object.entries(stars))if(n)list.push({team:k,star:field[k].star,goals:n,assists:0})
 return list.sort((a,b)=>b.goals-a.goals||b.assists-a.assists||(a.team?1:0)-(b.team?1:0))
}
// A little harder with every title.
export function leagueSettings(l,opts){
 const rival=field[opponent(l)]
 return {...opts,skill:opts.skill+rival.step+.02*Math.min(4,l.titles),rival,weather:rival.weather,tactics:[opts.tactics?.[0],{formation:rival.formation,cast:rival.cast}]}
}
export function record(l,m,star){
 const marks=structuredClone(l.marks),add=(id,k,n)=>{if(n)(marks[id]??={goals:0,assists:0,mvp:0})[k]+=n}
 let own=0
 for(const r of m.marks.values())if(!r.side){add(r.id,'goals',r.goals);add(r.id,'assists',r.assists)}
  else if(m.p.some(p=>p.side&&p.id===r.id&&p.tale?.key===m.rival.star))own+=r.goals
 if(star)add(star.id,'mvp',1)
 const next={...l,marks,bans:[...(m.sentOff||[])],results:[...l.results,[m.stats[0].goals,m.stats[1].goals,Math.min(own,m.stats[1].goals)]]}
 if(over(next)&&rank(next)===1)next.titles++
 return next
}
export const nextSeason=l=>freshLeague(l.titles,l.season+1)

// Never trust a stored season that could not have been produced by play.
const count=(n,max=999)=>Number.isInteger(n)&&n>=0&&n<=max
export function readLeague(text){
 try{
  const l=JSON.parse(text)
  if(!count(l.season)||!l.season||!count(l.seed,9999)||!count(l.titles)||!Array.isArray(l.results)||l.results.length>days||
   !l.results.every(r=>Array.isArray(r)&&r.length===3&&r.every(n=>count(n,99))&&r[2]<=r[1]))return freshLeague()
  const marks={}
  for(const [id,m] of Object.entries(l.marks||{}))if(count(+id,31)&&[m?.goals,m?.assists,m?.mvp].every(n=>count(n)))marks[+id]={goals:m.goals,assists:m.assists,mvp:m.mvp}
  return {season:l.season,seed:l.seed,titles:l.titles,results:l.results.map(r=>[...r]),marks,bans:Array.isArray(l.bans)?l.bans.filter(n=>typeof n==='number'&&count(n,31)):[]}
 }catch{return freshLeague()}
}
