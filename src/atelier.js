import {showPlayer,openAngles} from './studio.js'
import {newHead} from './eleven.js'
import {features,geometryFeatures,shape,storeShape,preset,refined} from './sculpt.js'

// Tilt of the camera in each player's opening view.
const tilts=[.15,0,-.06,0,-.05,.14,.12,-.06,-.06,.11,-.18,0,.03,-.14,.12,.02,0,-.15,-.14,.08,.12,.12,.01,.07,.01,.03,0,-.06,-.13,.09,0,-.21]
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
 <div class="gl3"><div class="ref3"><img draggable="false" alt="Photo du club"><span>PHOTO DU CLUB</span></div><div class="viewport3"></div><div class="loading3">Chargement du modèle…</div></div>
 <div class="mood3"><span>Expression</span><button data-mood="auto" aria-pressed="true">Auto</button><button data-mood="focus">Concentration</button><button data-mood="happy">Joie</button></div>
 <div class="cam3"><div><button data-angle="open">Portrait</button><button data-angle="face">Face</button><button data-angle="profil">Profil</button><button data-angle="corps">Corps</button><button data-angle="course">Course</button></div>
 <div><button data-out aria-label="Dézoomer">−</button><button data-reset title="Recentrer">100 %</button><button data-in aria-label="Zoomer">+</button></div></div>
 </section>
 <aside class="tools3"><div class="number3"><b>Visage</b></div>
 <div class="parameters3">${features.map(([k,s])=>'<label>'+s+'<output>0</output><input type="range" min="-100" max="100" step="1" value="0" data-k="'+k+'"></label>').join('')}</div>
 <button data-original>Voir le modèle initial</button>
 <div class="bottom3"><button data-undo>Annuler</button><button data-clear>Réinitialiser</button></div>
 <div class="status3" role="status">Réglages locaux par joueur</div></aside>
 </div>`
 const status=find('.status3'),select=find('select'),nav=find('nav'),search=find('[type=search]')
 const ctrl={pose:0,yaw:0,pitch:0,zoom:1}
 const sliders=[...el.querySelectorAll('input[type=range]')]
 let player,angle='open',initial=false,history=[],raf=0,blocked
 const byId=id=>roster.find(q=>q.id===id)
 const settings=()=>shape(player.id)
 const draw=()=>{
  cancelAnimationFrame(raf)
  raf=requestAnimationFrame(()=>newHead.adjust(player.id,initial?(refined(player.id)?preset(player.id):{}):settings(),initial))
 }
 function original(on){
  initial=on
  find('[data-original]').setAttribute('aria-pressed',on)
  find('[data-original]').textContent=on?'Revenir aux réglages':'Voir le modèle initial'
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
  angle=key
  ctrl.pose=key==='course'?2:key==='corps'?4:0
  ctrl.yaw=key==='open'?(player.id===13?.77:openAngles[player.id]):key==='profil'?Math.PI/2:key==='course'?.97:0
  ctrl.pitch=key==='open'?tilts[player.id]:0;zoom(1)
  el.querySelectorAll('[data-angle]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.angle===key))
 }
 function choose(id){
  if(!byId(id))return
  if(player)newHead.adjust(player.id,settings())
  player=byId(id);history=[];initial=false;select.value=id
  find('h2').textContent=player.full
  find('[data-role]').textContent='N° '+player.no+'   /   '+player.role
  find('.ref3 img').src=photo(id)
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
