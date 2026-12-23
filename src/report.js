// Man of the match, from what each Sanserif player did in this match only.
const weight={goals:3,assists:2,saves:.7,steals:.35,shots:.25,passes:.07}
const words=[['goals','but','buts'],['assists','passe décisive','passes décisives'],['saves','arrêt','arrêts'],
 ['steals','ballon gagné','ballons gagnés'],['passes','passe réussie','passes réussies']]
export const rating=row=>Object.entries(weight).reduce((n,[k,w])=>n+w*row[k],0)
export function best(m){
 const row=[...m.marks.values()].filter(r=>!r.side).sort((a,b)=>rating(b)-rating(a))[0]
 if(!row||!rating(row))return null
 const text=words.filter(([k])=>row[k]).slice(0,3).map(([k,one,many])=>row[k]+' '+(row[k]>1?many:one)).join(' · ')
 return {...row,text}
}
