// Breath. Nobody sprints for a whole match: a sprint empties the lungs in
// about eight seconds, jogging fills them slowly, standing still faster.
// Out of breath a player still runs, only without the top speed.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v))
const fast=8
export const wind=p=>p.wind??1
export function breathe(p,dt){
 const v=Math.hypot(p.vx,p.vz)
 p.wind=clamp(wind(p)+dt*(v>fast?-.11*Math.min(1.3,v-fast):.05+.1*(1-v/fast)),0,1)
}
// What is left of the speed he wants. Only running flat out suffers.
export const spent=(p,speed)=>speed>7.6?Math.max(7.6,speed*(1-.09*clamp((.35-wind(p))/.35,0,1))):speed
export const rest=(ps,k=1)=>{for(const p of ps)p.wind=clamp(wind(p)+k,0,1)}
