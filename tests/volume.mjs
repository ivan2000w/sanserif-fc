import assert from 'node:assert/strict'
import {readFileSync,readdirSync} from 'node:fs'
import {loudness,setLoudness,shown,slide,speakers} from '../src/volume.js'

const context=()=>({currentTime:0,destination:{},made:0,createGain(){this.made++;return {to:null,gain:{value:1,setTargetAtTime(v){this.value=v}},connect(n){this.to=n}}}})
{
 // The full volume is the sound the game always had, and mute is silence.
 assert.equal(loudness({sound:1,volume:100}),1);assert.equal(loudness({sound:0,volume:100}),0)
 for(let v=5;v<=100;v+=5)assert(loudness({sound:1,volume:v})>loudness({sound:1,volume:v-5}))
}
{
 // A level chosen before the first tap counts once there is sound.
 setLoudness(null,.25)
 const c=context(),out=speakers(c)
 assert.equal(out.gain.value,.25);assert.equal(out.to,c.destination)
 setLoudness(c,0);assert.equal(out.gain.value,0)
 assert.equal(speakers(c),out);assert.equal(c.made,1)
}
{
 // Zero on the slider mutes, and unmuting returns to the last level heard.
 const s={sound:1,volume:100}
 slide(s,40);assert.deepEqual(s,{sound:1,volume:40})
 slide(s,0);assert.deepEqual(s,{sound:0,volume:40});assert.equal(shown(s),0)
 slide(s,s.volume);assert.equal(shown(s),40)
 slide(s,130);assert.equal(s.volume,100);slide(s,-10);assert.equal(s.sound,0)
}
// No sound may go around the volume.
for(const f of readdirSync('./src').filter(f=>f.endsWith('.js')&&f!=='volume.js'))assert(!/\.destination\b/.test(readFileSync('./src/'+f,'utf8')),f)
console.log('Volume and mute: ok')
