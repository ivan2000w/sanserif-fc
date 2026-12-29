import {build} from 'esbuild'
import fs from 'node:fs'
import {createHash} from 'node:crypto'
fs.mkdirSync('docs',{recursive:true})
fs.copyFileSync('src/app.css','docs/app.css')
fs.cpSync('assets','docs',{recursive:true})
fs.writeFileSync('docs/.nojekyll','')
const licenses=['three','peerjs','eventemitter3','peerjs-js-binarypack','webrtc-adapter','sdp','@msgpack/msgpack']
fs.writeFileSync('docs/NOTICE.txt',licenses.map(mod=>{
 const dir='node_modules/'+mod
 const file=fs.readdirSync(dir).find(s=>/^licen[cs]e(\.\w+)?$/i.test(s))
 if(!file)throw Error('Missing license: '+mod)
 return mod+'\n'+fs.readFileSync(dir+'/'+file,'utf8')
}).join('\n\n'))
fs.appendFileSync('docs/NOTICE.txt','\n\nPlayer bodies and crowd (src/body.sfc, src/body-far.sfc, crowd.webp)\nMade from the MakeHuman base mesh, CC0 1.0 Universal\nhttps://static.makehumancommunity.org/\n')
fs.appendFileSync('docs/NOTICE.txt','\n\nIvan Weiss head (tetes/13.bin)\nSculpted after pictures of a model made with Meshy (https://www.meshy.ai), CC BY 4.0\nhttps://creativecommons.org/licenses/by/4.0/\nChanges: redrawn from scratch, without the hand and clothes.\n')
fs.appendFileSync('docs/NOTICE.txt','\n\n'+fs.readFileSync('tools/graphics/NOTICE.txt','utf8'))
fs.appendFileSync('docs/NOTICE.txt','\n\n'+fs.readFileSync('tools/motion/NOTICE.txt','utf8'))
fs.appendFileSync('docs/NOTICE.txt','\n\n'+fs.readFileSync('tools/commentary/NOTICE.txt','utf8'))
fs.appendFileSync('docs/NOTICE.txt','\n\nGoalkeeper behaviour (src/keeper.js)\nIdea from Gameplay Football by Bastiaan Konings Schuiling, public domain. No code was copied.\n')
fs.appendFileSync('docs/NOTICE.txt','\n\nShirt lettering (src/kit.js)\nOutlines from TeX Gyre Heros Bold, GUST Font License\nhttps://www.gust.org.pl/projects/e-foundry/licenses\n')
// Head files are cached for as long as their content stays the same.
const tetes=createHash('sha256')
for(let i=0;i<32;i++)tetes.update(fs.readFileSync('docs/tetes/'+i+'.bin'))
const HEADS=JSON.stringify(tetes.digest('hex').slice(0,12))
await build({define:{HEADS},entryPoints:['src/game.js'],bundle:true,loader:{'.sfc':'binary','.webp':'dataurl'},outfile:'docs/app.js',minify:true,target:'es2020',legalComments:'eof'})

const html=fs.readFileSync('src/index.html','utf8').replace(/(?:app\.(?:css|js)|(?:foule|voix)\.bin)"/g,ref=>{
 const file=ref.slice(0,-1)
 const version=createHash('sha256').update(fs.readFileSync('docs/'+file)).digest('hex').slice(0,12)
 return file+'?v='+version+'"'
})
fs.writeFileSync('docs/index.html',html)
