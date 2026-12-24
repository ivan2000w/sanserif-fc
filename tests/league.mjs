import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Match} from '../src/match.js'
import {formations} from '../src/formations.js'
import {tales} from '../src/tales.js'
import {traits} from '../src/character.js'
import {field,US,days,order,fixtures,table,rank,scorers,opponent,over,gamesOn,leagueSettings,record,nextSeason,readLeague,freshLeague,drawn} from '../src/league.js'
const squad=JSON.parse(readFileSync(new URL('../src/roster.json',import.meta.url)))
// Every team can be fielded, and its star plays.
for(const [k,t] of Object.entries(field)){
 assert(formations[t.formation],k);assert.deepEqual([...t.cast].sort((a,b)=>a-b),[...Array(11).keys()],k)
 assert(tales.some(x=>x.key===t.star)&&traits[t.star],k);assert(/^Les /.test(t.name)&&t.short.length===3&&t.style&&t.starNote)
 for(const c of ['shirt','shorts','socks','keeper'])assert(Number.isInteger(t[c]),k+c)
}
assert.equal(new Set(Object.values(field).map(t=>t.short)).size,7)
// Over a season everyone meets everyone exactly once.
for(let seed=1;seed<60;seed++){
 const met=new Set()
 for(let day=0;day<days;day++){
  const games=fixtures(seed,day);assert.equal(games.length,4);assert.equal(new Set(games.flat()).size,8);assert.equal(games[0][0],US)
  for(const g of games){const k=[...g].sort().join();assert(!met.has(k));met.add(k)}
 }
 assert.equal(met.size,28);assert(field[order(seed)[0]].step<.05)
}
assert.deepEqual(drawn(5,2,'turquoise','roses'),drawn(5,2,'turquoise','roses'))
{
 let strong=0,weak=0,total=0
 for(let s=1;s<900;s++){const [a,b]=drawn(s,3,'rouges','turquoise');strong+=a>b;weak+=a<b;total+=a+b}
 assert(strong>weak*2);assert(total/899>2.2&&total/899<4.2,'goals '+total/899)
}
// A whole season, with the bookkeeping of real matches.
{
 let l=freshLeague(0,1,42)
 for(let day=0;day<days;day++){
  const set=leagueSettings(l,{seconds:45,skill:.84}),m=new Match(squad,set,()=>{})
  assert.equal(m.rival.name,field[opponent(l)].name);assert.equal(m.shapes[1],field[opponent(l)].formation)
  const p=m.teams[0][9];for(let i=0;i<2;i++)m.mark(p,'goals');m.mark(m.teams[0][8],'assists')
  const star=m.p.find(q=>q.tale?.key===m.rival.star);assert(star);m.mark(star,'goals')
  m.stats[0].goals=2;m.stats[1].goals=1;m.sentOff=day===2?[4]:[]
  const before=JSON.stringify(l),after=record(l,m,{id:p.id});assert.equal(JSON.stringify(l),before);l=after
  assert.deepEqual(l.bans,day===2?[4]:[]);assert.deepEqual(readLeague(JSON.stringify(l)),l)
  const t=table(l);assert.equal(t.length,8);assert(t.every(r=>r.played===day+1&&r.form.length===day+1))
  assert.equal(t.reduce((n,r)=>n+r.scored-r.against,0),0);assert.equal(gamesOn(l,day)[0].score.join(),'2,1')
 }
 assert(over(l)&&opponent(l)===null);assert.equal(table(l)[0].key,US);assert.equal(l.titles,1)
 const top=scorers(l),me=top.find(s=>s.id===squad[9].id);assert.equal(me.goals,14);assert.equal(top[0],me);assert(top.filter(s=>s.team).length>=5)
 const next=nextSeason(l);assert.equal(next.season,2);assert.equal(next.titles,1);assert.equal(next.results.length,0)
 assert(leagueSettings(next,{skill:1}).skill>leagueSettings({...next,titles:0},{skill:1}).skill)
}
// Losing everything puts us at the foot of the table.
{const l={...freshLeague(0,1,8),results:Array.from({length:7},()=>[0,4,1])};assert.equal(rank(l),8)}
for(const bad of [null,'','{}','[]','{"season":1,"seed":3,"titles":0,"results":[[1]]}','{"season":1,"seed":3,"titles":0,"results":[[0,1,2]]}'])assert.equal(readLeague(bad).results.length,0)
assert.deepEqual(readLeague('{"season":1,"seed":3,"titles":0,"results":[],"marks":{"99":{"goals":1,"assists":0,"mvp":0}},"bans":["x",3]}').marks,{})
console.log('league ok')
