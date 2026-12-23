import {build} from 'esbuild'
import fs from 'node:fs'
import {createHash} from 'node:crypto'
import {bakeHeads} from './distance.mjs'
bakeHeads()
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
await build({entryPoints:['src/game.js'],bundle:true,loader:{'.sfc':'binary','.webp':'dataurl'},outfile:'docs/app.js',minify:true,target:'es2020',legalComments:'eof'})

const html=fs.readFileSync('src/index.html','utf8').replace(/app\.(?:css|js)"/g,ref=>{
 const file=ref.slice(0,-1)
 const version=createHash('sha256').update(fs.readFileSync('docs/'+file)).digest('hex').slice(0,12)
 return file+'?v='+version+'"'
})
fs.writeFileSync('docs/index.html',html)
