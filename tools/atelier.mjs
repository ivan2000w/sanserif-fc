// Run from the repository root. One offline HTML file for the entire squad.
import fs from 'node:fs'
import {build} from 'esbuild'
const read=f=>fs.readFileSync(f,'utf8')
const data=(f,type)=>'data:'+type+';base64,'+fs.readFileSync('docs/'+f).toString('base64')
const photos={maille:data('decor/maille.webp','image/webp'),peau:data('decor/peau.webp','image/webp')}
const roster=JSON.parse(read('src/roster.json'))
for(const {id} of roster){
 photos[id]=data('portraits/'+id+'.webp','image/webp')
 photos['head'+id]=data('tetes/'+id+'.bin','application/octet-stream')
}
const bundle=await build({
 stdin:{contents:"import {atelier} from './src/atelier.js';import roster from './src/roster.json'; atelier(document.querySelector('#workbench'),roster,13,id=>photos[id])",resolveDir:process.cwd()},
 bundle:true,write:false,loader:{'.sfc':'binary','.webp':'dataurl'},minify:true,target:'es2020',
 plugins:[{name:'embedded',setup(b){
  b.onLoad({filter:/\/(decor|head)\.js$/},({path})=>({contents:read(path)
   .replace("'decor/'+name+'.webp'","photos[name]").replace("'tetes/'+id+'.bin'+version","photos['head'+id]")}))
 }}]
})
const css=read('src/app.css').split('/* Atelier 3D */')[1]
if(!css)throw Error('Missing studio CSS')
const js='const photos='+JSON.stringify(photos)+';window.addEventListener("load",()=>{'+bundle.outputFiles[0].text+'\n})'
fs.writeFileSync(process.argv[2]||'Sanserif-Atelier-3D.html',`<!doctype html>
<html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Sanserif FC · Atelier 3D</title><style>body{background:#080f1e;margin:0}${css}</style>
<body><img hidden class="crest" src="${data('crest.png','image/png')}" alt="">
<main id="workbench"></main><script>${js.replace(/<\/script/gi,'<\\/script')}</script>
<template id="licences">${read('docs/NOTICE.txt').replaceAll('&','&amp;').replaceAll('<','&lt;')}</template></body></html>`)
