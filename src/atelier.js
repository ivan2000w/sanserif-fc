import {clubViews,postLink} from './clubAngles.js'
import {showPlayer,portraitAngles} from './studio.js'
import {newHead} from './eleven.js'
import {features,geometryFeatures,shape,storeShape,preset} from './sculpt.js'

// Centre of each head in a 185 × 222 contain-fit reference, aligned at the top.
// The last value tilts the studio camera to the corresponding portrait angle.
const framing=[
 [82,52,.15],[100,45,0],[90,55,-.06],[84,57,0],[85,51,-.05],[65,56,.14],[88,59,.12],[93,49,-.06],
 [84,54,-.06],[77,53,.11],[96,44,-.18],[91,55,0],[84,57,.03],[101,53,-.14],[94,51,.12],[82,52,.02],
 [84,58,0],[86,43,-.15],[100,52,-.14],[82,54,.08],[86,47,.12],[96,55,.12],[86,41,.01],[80,56,.07],
 [99,51,.01],[87,45,.03],[98,41,0],[83,55,-.06],[89,48,-.13],[87,53,.09],[98,53,0],[89,56,-.21]
]
const limit=(x,a,b)=>Math.max(a,Math.min(b,x))
const safe=s=>String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()
export function atelier(root,roster,first,photo,close){
 const el=document.createElement('div')
 el.className='atelier3'
 root.replaceChildren(el)
 const find=q=>el.querySelector(q)
 const opts=roster.map(p=>'<option value="'+p.id+'">'+p.no+' · '+p.full+'</option>').join('')
 el.innerHTML=`
 <header><div class="club3"><img alt="" src="${document.querySelector('img.crest').src}"><div><small>SANSERIF FC</small><b>Atelier 3D</b></div></div>
 <div class="files3"><button data-load>Importer</button><button data-save>Exporter les réglages ↓</button>
 <input type="file" hidden accept="application/json,.json">${close?'<button id="back">Retour</button>':''}</div></header>
 <div class="space3">
 <aside class="cast3"><div class="number3"><b>Effectif</b><small>${roster.length}</small></div>
 <input type="search" placeholder="Nom ou numéro" aria-label="Chercher un joueur">
 <nav aria-label="Joueurs"></nav></aside>
 <section class="stage3">
 <div class="title3"><div><small data-role></small><h2></h2></div><div><button data-prev aria-label="Précédent">←</button> <button data-next aria-label="Suivant">→</button></div></div>
 <select class="pick3" aria-label="Effectif">${opts}</select>
 <div class="gl3"><div class="ref3"><div class="crop3"><img draggable="false" alt="Photo du club"></div><span>PHOTO DU CLUB</span><button data-crop>Zoom photo ×1</button></div><div class="viewport3"></div><div class="loading3">Chargement du modèle…</div></div>
 <div class="mood3"><span>Expression</span><button data-mood="auto" aria-pressed="true">Auto</button><button data-mood="focus">Concentration</button><button data-mood="happy">Joie</button></div>
 <div class="angle3" hidden><button data-angle="club">Angle Instagram</button><span></span><a target="_blank" rel="noopener noreferrer">Voir la photo ↗</a></div>
 <div class="cam3"><div><button data-angle="photo">Portrait</button><button data-angle="face">Face</button><button data-angle="profil">Profil</button><button data-angle="corps">Corps</button><button data-angle="course">Course</button></div>
 <div><button data-out aria-label="Dézoomer">−</button><button data-reset title="Recentrer">100 %</button><button data-in aria-label="Zoomer">+</button></div></div>
 </section>
 <aside class="tools3"><div class="number3"><b>Sculpture</b><button data-compare>Comparer</button></div>
 <div class="parameters3">${features.map(([k,s])=>'<label>'+s+'<output>0</output><input type="range" min="-100" max="100" step="1" value="0" data-k="'+k+'"></label>').join('')}</div>
 <button data-original>Voir le modèle initial</button>
 <div class="bottom3"><button data-undo>Annuler</button><button data-clear>Réinitialiser</button></div>
 <div class="status3" role="status">Réglages locaux par joueur</div></aside>
 </div>`
 const status=find('.status3'),select=find('select'),stage=find('.stage3'),nav=find('nav'),search=find('[type=search]')
 const ctrl={pose:0,yaw:0,pitch:0,zoom:1}
 const crop=find('.crop3'),reference=find('.ref3 img'),magnify=find('[data-crop]')
 let scale=1,dx=0,dy=0,anchor
 function framePhoto(n,x=0,y=0){
  scale=n
  const width=crop.clientWidth*(n-1)/2,height=crop.clientHeight*(n-1)/2
  dx=limit(x,-width,width);dy=limit(y,-height,height)
  reference.style.transform='translate('+dx+'px,'+dy+'px) scale('+n+')'
  magnify.textContent='Zoom photo ×'+n
 }
 function align(n){
  if(!stage.classList.contains('pair3')||n===1)return framePhoto(1)
  const [x,y]=framing[player.id],r=reference.naturalWidth/reference.naturalHeight
  if(!r)return
  const unit=Math.min(crop.clientWidth/r,crop.clientHeight)/Math.min(185/r,222)
  framePhoto(n,(92.5-x)*unit*n,(Math.min(185/r,222)/2-y)*unit*n)
 }
 reference.onload=()=>align(2)
 magnify.onclick=()=>align(scale===3?1:scale+1)
 crop.onpointerdown=e=>{crop.setPointerCapture(e.pointerId);anchor=[e.clientX-dx,e.clientY-dy]}
 crop.onpointermove=e=>{if(anchor&&crop.hasPointerCapture(e.pointerId))framePhoto(scale,e.clientX-anchor[0],e.clientY-anchor[1])}
 const sliders=[...el.querySelectorAll('input[type=range]')]
 let player,angle='photo',initial=false,history=[],raf=0,blocked
 const byId=id=>roster.find(q=>q.id===id)
 const settings=()=>shape(player.id)
 const draw=()=>{
  cancelAnimationFrame(raf)
  raf=requestAnimationFrame(()=>newHead.adjust(player.id,initial?(clubViews[player.id]?preset(player.id):{}):settings(),initial))
 }
 function original(on){
  initial=on
  find('[data-original]').setAttribute('aria-pressed',on)
  find('[data-original]').textContent=on?'Revenir aux réglages':clubViews[player.id]?'Voir la version précédente':'Voir le modèle initial'
  draw()
 }
 function sync(){
  const values=settings()
  for(const r of sliders){r.value=values[r.dataset.k];r.previousElementSibling.textContent=(r.value>0?'+':'')+r.value}
  find('[data-undo]').disabled=!history.length
 }
 function save(v){
  const saved=storeShape(player.id,v)
  original(false);sync()
  status.textContent=saved?'Enregistré sur cet appareil':'En mémoire · Pense à exporter'
 }
 function zoom(n){
  ctrl.zoom=limit(n,.62,1.9)
  find('[data-reset]').textContent=Math.round(ctrl.zoom*100)+' %'
 }
 function camera(key){
  const view=clubViews[player.id]
  if(key==='club'&&!view)key='photo'
  angle=key
  ctrl.pose=key==='course'?2:key==='corps'?4:0
  ctrl.yaw=key==='photo'?(player.id===13?.77:portraitAngles[player.id]):key==='profil'?Math.PI/2:key==='course'?.97:0
  ctrl.pitch=key==='photo'?framing[player.id][2]:0;zoom(1)
  if(key==='club'){ctrl.yaw=view[2];ctrl.pitch=view[3]}
  el.querySelectorAll('[data-angle]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.angle===key))
 }
 function choose(id){
  if(!byId(id))return
  if(player)newHead.adjust(player.id,settings())
  player=byId(id);history=[];initial=false;select.value=id
  const credit=find('.angle3'),ref=clubViews[id]
  credit.hidden=!ref
  if(ref){
   find('.angle3 span').textContent=ref[4]
   const link=find('.angle3 a')
   link.textContent='Photo '+ref[1]+' ↗'
   link.hidden=!ref[0]
   if(ref[0])link.href=postLink(id)
   else link.removeAttribute('href')
   link.setAttribute('aria-label','Photo '+ref[1]+' de '+player.full+' sur Instagram')
  }else find('.angle3 a').removeAttribute('href')
  find('h2').textContent=player.full
  find('[data-role]').textContent='N° '+player.no+'   /   '+player.role
  framePhoto(1);reference.src=photo(id)
  let chosen
  for(const b of nav.children){const active=Number(b.dataset.id)===id;b.setAttribute('aria-current',active);if(active)chosen=b}
  if(chosen)nav.scrollTop=chosen.offsetTop-(nav.clientHeight-chosen.offsetHeight)/2
  const box=document.createElement('div'),loading=find('.loading3')
  find('.viewport3').replaceChildren(box)
  loading.hidden=false;loading.textContent='Chargement du modèle…'
  clearTimeout(blocked)
  blocked=setTimeout(()=>{if(box.isConnected&&!loading.hidden)loading.textContent='Détails indisponibles · Sélectionne à nouveau le joueur'},12000)
  ctrl.ready=()=>{loading.hidden=true;ctrl.ready=null;clearTimeout(blocked);draw()}
  original(false);sync();camera(angle);status.textContent='Réglages locaux par joueur'
  showPlayer(box,player,roster,ctrl)
 }
 function list(){
  const query=safe(search.value.trim()).replace(/^#/,'')
  nav.replaceChildren()
  for(const p of roster){
   if(query&&!safe(p.full+' '+p.no).includes(query))continue
   const b=document.createElement('button');b.dataset.id=p.id
   b.setAttribute('aria-current',p===player)
   b.innerHTML='<img alt="" src="'+photo(p.id)+'"><span>'+p.name+'</span><small>'+p.no+'</small>'
   b.onclick=()=>choose(p.id);nav.append(b)
  }
  if(!nav.children.length)nav.textContent='Aucun joueur'
 }
 search.oninput=list;select.onchange=()=>choose(+select.value)
 find('[data-next]').onclick=()=>choose((player.id+1)%roster.length)
 find('[data-prev]').onclick=()=>choose((player.id+roster.length-1)%roster.length)
 for(const r of sliders){
  let before
  r.oninput=()=>{if(!before){before=settings();history.push(before);if(history.length>60)history.shift()}save({...settings(),[r.dataset.k]:+r.value})}
  r.onchange=()=>before=null
 }
 find('[data-clear]').onclick=()=>{history.push(settings());save(preset(player.id))}
 find('[data-undo]').onclick=()=>{if(history.length)save(history.pop())}
 find('[data-original]').onclick=()=>original(!initial)
 find('[data-compare]').onclick=e=>{
  const pair=stage.classList.toggle('pair3')
  e.currentTarget.setAttribute('aria-pressed',pair)
  align(pair?2:1)
 }
 for(const b of el.querySelectorAll('[data-mood]'))b.onclick=()=>{
  ctrl.expression=b.dataset.mood
  el.querySelectorAll('[data-mood]').forEach(btn=>btn.setAttribute('aria-pressed',btn===b))
 }
 for(const b of el.querySelectorAll('[data-angle]'))b.onclick=()=>camera(b.dataset.angle)
 find('[data-reset]').onclick=()=>camera(angle)
 find('[data-in]').onclick=()=>zoom(ctrl.zoom+.12)
 find('[data-out]').onclick=()=>zoom(ctrl.zoom-.12)
 const view=find('.viewport3')
 view.onwheel=e=>{e.preventDefault();zoom(ctrl.zoom*Math.exp(-e.deltaY*.001)) }
 let start
 view.onpointerdown=e=>{view.setPointerCapture(e.pointerId);start=[e.clientX,e.clientY,ctrl.yaw,ctrl.pitch]}
 view.onpointermove=e=>{
  if(!start||!view.hasPointerCapture(e.pointerId))return
  ctrl.yaw=start[2]+(e.clientX-start[0])*.011;ctrl.pitch=limit(start[3]+(e.clientY-start[1])*.007,-.5,.5)
 }
 view.ondblclick=()=>camera(angle)
 find('[data-save]').onclick=()=>{
  const data={format:'sanserif-2',players:roster.map(p=>shape(p.id))}
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'}))
  a.download='Sanserif-Visages.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)
 }
 const file=find('[type=file]')
 find('[data-load]').onclick=()=>file.click()
 file.onchange=async()=>{
  if(!file.files[0])return
  try{
   if(file.files[0].size>100000)throw Error()
   const data=JSON.parse(await file.files[0].text())
   const fields=data?.format==='sanserif-1'?geometryFeatures:features
   if(!['sanserif-1','sanserif-2'].includes(data?.format)||!Array.isArray(data.players)||data.players.length!==roster.length||
    !data.players.every(v=>fields.every(([k])=>Number.isInteger(v?.[k])&&Math.abs(v[k])<=100)))throw Error()
   if(!confirm('Remplacer les réglages locaux des 32 joueurs par ceux du fichier ?'))return
   for(const [i,v] of data.players.entries()){storeShape(i,v);newHead.adjust(i,v)}
   choose(player.id);status.textContent='32 réglages importés'
  }catch{status.textContent='Fichier de réglages non valide'}
  finally{file.value=''}
 }
 if(close)find('#back').onclick=()=>{clearTimeout(blocked);cancelAnimationFrame(raf);newHead.adjust(player.id,settings());close(player.id)}
 list();choose(first)
}
