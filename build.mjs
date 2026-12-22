import {build} from 'esbuild'
import fs from 'node:fs'
fs.mkdirSync('docs',{recursive:true})
for(const file of ['index.html','app.css']) fs.copyFileSync('src/'+file,'docs/'+file)
fs.cpSync('assets','docs',{recursive:true})
fs.writeFileSync('docs/.nojekyll','')
const licenses=['three','peerjs','eventemitter3','peerjs-js-binarypack','webrtc-adapter','sdp','@msgpack/msgpack']
fs.writeFileSync('docs/NOTICE.txt',licenses.map(mod=>{
 const dir='node_modules/'+mod
 const file=fs.readdirSync(dir).find(s=>/^licen[cs]e(\.\w+)?$/i.test(s))
 if(!file)throw Error('Missing license: '+mod)
 return mod+'\n'+fs.readFileSync(dir+'/'+file,'utf8')
}).join('\n\n'))
await build({entryPoints:['src/game.js'],bundle:true,outfile:'docs/app.js',minify:true,target:'es2020',legalComments:'eof'})
