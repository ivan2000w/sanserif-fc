// Automatic difficulty: follows results, stays in range, leaves close matches alone.
import assert from 'node:assert/strict'
import {LOW,HIGH,START,balance,freshLevel,grade,learn,readLevel} from '../src/level.js'

const match=(a,b,skill=.9,sa=5,sb=5)=>({opts:{skill},stats:[{goals:a,shots:sa},{goals:b,shots:sb}]})
const run=(m,seconds)=>{for(let i=0;i<seconds*90;i++)balance(m,1/90);return m.opts.skill}

assert.equal(run(match(1,0),60),.9);assert.equal(run(match(2,2),60),.9)
assert(run(match(3,0),60)>.98);assert(run(match(0,3),60)<.82)
assert(Math.abs(run(match(3,0),1)-.92)<.001,'the change is gradual')
// Back to normal once the match is close again.
const m=match(3,0);run(m,60);m.stats[1].goals=2;assert(Math.abs(run(m,60)-.9)<1e-9)

const old={at:.9,games:9}
assert(learn(old,match(3,0)).at>.9);assert(learn(old,match(0,2)).at<.9);assert.equal(learn(old,match(1,1)).at,.9)
assert(learn({at:.9,games:0},match(3,0)).at>learn(old,match(3,0)).at,'first matches count more')
let up=freshLevel(),down=freshLevel()
for(let i=0;i<60;i++){up=learn(up,match(6,0,up.at));down=learn(down,match(0,6,down.at))}
assert.equal(up.at,HIGH);assert.equal(down.at,LOW);assert.equal(grade(up),10);assert.equal(grade(down),1)
// The lean during a match doesn't leak into the next one.
const late=match(2,0);late.level=.9;late.opts.skill=1.05;assert.equal(learn(old,late).at,learn(old,match(2,0)).at)

for(const bad of [null,'','{','{"at":"x","games":1}','{"at":1,"games":-2}'])assert.equal(readLevel(bad).at,START)
assert.equal(readLevel('{"at":9,"games":3}').at,HIGH);assert.deepEqual(readLevel(JSON.stringify(old)),old)
console.log('level ok')
