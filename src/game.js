import {atelier} from './atelier.js'
import {receiving} from './combinations.js'
import {goalCue,goalMusic,songControls} from './anthem.js'
import {targetFor} from './throwin.js'
import {strengths,gifts,give,offered} from './gifts.js'
import {wild} from './character.js'
import {styles,choose,choices,goalDelay} from './celebrations.js'
import {cheerFor,pickCheer,pages,freeRun,deaf} from './cheer.js'
import {gauge} from './power.js'
import {moveLabel} from './moves.js'
import {skills} from './skills.js'
import {shoots} from './roam.js'
import {thumbs} from './thumbs.js'
import {showPlayer} from './studio.js'
import {SharedMatch,neutral} from './multiplayer.js'
import {lobby} from './lobby.js'
import {controller as readPad,guideHTML} from './controls.js'
import ROSTERS from './roster.json'
const GSphotos=ROSTERS.map(p=>'portraits/'+p.id+'.webp')
import {setupPK,pick,advancePK} from './penalties.js'
import{Match}from'./match.js'
import {formations,standard,spotsOf,refit,readTactic,drawEleven} from './formations.js'
import{view}from'./scene.js'
import {rounds,rivals,levelIn,readCup,cupSettings,finalScore,scoreText,won,advance,matchFacts,topScorers,otherResults} from './cup.js'
import {Duo,devices,connected,halves} from './duo.js'
import {Reel,format,keep,possible} from './reel.js'
import {beyond,verdictText} from './offside.js'
import * as season from './league.js'
import {balance,grade,learn,readLevel} from './level.js'
import {clockText} from './clock.js'
import {Replay} from './replay.js'
import {Coach,keyName,coversPlayer} from './coach.js'
import {Film} from './film.js'
import {captainOf,scenes} from './ceremony.js'
import {lines,cards} from './lineup.js'
import {Contacts,contactSound,shaker} from './contact.js'
import {best} from './report.js'
import {COACH} from './bench.js'
import {tales} from './tales.js'
import {breathe,wind} from './wind.js'
import {heading,looseBall,firstOnLooseBall} from './feel.js'
import {atmosphere} from './atmosphere.js'
import {radar} from './radar.js'
import {loudness,setLoudness,shown,slide,soundRow,speakerIcon,speakers} from './volume.js'
const $=s=>document.getElementById(s),keys=new Set(),def=ROSTERS,opts={seconds:90,skill:0,zoom:1,weather:0,sound:1,volume:100,voice:1,replay:1,shake:1,walk:1,radar:1,helpMode:2}
let board=true;let roster=structuredClone(def),pics={},match,draw,state='home',before='home',last=0,joy=[0,0],sound,toast='',ttl=0,goal=false,sel=-1
// Two sides can be set up: the club squad, and the fairy-tale eleven for
// whoever captains it online.
const tactic={formation:standard}
let reds=readTactic()
const storageId='sfc-online-1',cupId='sfc-cup-1'
const replay=new Replay(),film=new Film()
// The whole walk-out once per visit, then only a look at the stadium.
let walked=false,closed=null,rested=null
const coachId='sfc-coach-1'
const coach=new Coach({
 read(){try{const list=JSON.parse(localStorage.getItem(coachId));return Array.isArray(list)?list:[]}catch{return []}},
 write(list){try{localStorage.setItem(coachId,JSON.stringify(list))}catch{}}
})
let cup=readCup(null),cupMatch=false
try{cup=readCup(localStorage.getItem(cupId))}catch{}
const levelId='sfc-level-1'
let level=readLevel(null)
try{level=readLevel(localStorage.getItem(levelId))}catch{}
const leagueId='sfc-league-1'
let league=season.readLeague(null),leagueMatch=false
try{league=season.readLeague(localStorage.getItem(leagueId))}catch{}
function saveLeague(){try{localStorage.setItem(leagueId,JSON.stringify(league))}catch{}}
function saveCup(){try{localStorage.setItem(cupId,JSON.stringify(cup))}catch{}}
try{
 const old=JSON.parse(localStorage.getItem(storageId)||'null')
 if(old){
 Object.assign(opts,old.opts)
 // Levels keep their name when their strength is retuned.
 opts.skill={.84:.88,1.16:1.2}[opts.skill]??opts.skill
 for(const [id,data] of Object.entries(old.pics||{}))if(/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(data))pics[id]=data
 const valid=new Set(),used=new Set(),group=[]
 for(let {id,no} of old.numbers||[]){
 if(!Number.isInteger(id)||!def[id]||valid.has(id))continue
 valid.add(id);if(!(Number.isInteger(no)&&no>0&&no<=99&&!used.has(no)))no=null
 if(no)used.add(no);group.push({...def[id],no})}
 for(let p of def)if(!valid.has(p.id))group.push({...p,no:null})
 for(let p of group)if(!p.no){let n=def[p.id].no;if(used.has(n)){n=1;while(used.has(n))n++}p.no=n;used.add(n)}
 roster=group
 tactic.formation=readTactic(old).formation;reds=readTactic(old.reds)
 }
}catch{}
function save(){try{localStorage.setItem(storageId,JSON.stringify({opts,pics,numbers:roster.map(({id,no})=>({id,no})),formation:tactic.formation,reds}))}catch{}summary()}
const talePhoto=t=>'portraits/'+t.key+'.webp'
function portrait(p){return pics[p.id]||GSphotos[p.id]}
// Warm the portrait cache before kick-off so a player switch doesn't show an empty badge.
const portraits=[...def.map(portrait),...tales.map(talePhoto)].map(src=>{
 const img=new Image()
 img.fetchPriority='low';img.src=src
 return img
})
let lastPlayer=-1,lastNo,lastPos,fromCard='home',filter='',orderMode='goals',tabScroll=0,scrollTop=0
// Centre X, eye line and visible width in the original 384px portraits.
const badgeCrops={1:[228,99,213],2:[185,109,206],3:[177,129,203],4:[206,103,177],
 5:[127,150,176],6:[171,145,222],7:[174,91,218],8:[155,115,181],9:[137,119,173],
 10:[215,85,180],13:[220,110,184]}
function badgePhoto(p,[x,y,width]){
 return '<img class="headshot" alt="" src="'+GSphotos[p.id]+'" style="--left:'+(50+(192-x)*100/width)+'%;--width:'+38400/width+'%;--up:'+(48-y*100/width)+'%">'
}
const taleFace=t=>'<img class="headshot" src="'+talePhoto(t)+'" alt="" style="--left:50%;--width:100%;--up:0%">'
function updatePanel(a){
 if(a.tale){
  $('control').innerHTML='<div class="badge">'+taleFace(a.tale)+'</div><div><strong><b>'+a.no+'</b>'+a.name+'</strong><div class="under">'+a.post.pos+' · '+match.rival.name.toUpperCase()+'</div></div>'
  return
 }
 const p=def[a.id],weiss=p.id===13
 // Crop the original club portrait around the face, including off-centre profiles.
 const crop=badgeCrops[p.id]
 const icon=crop&&!pics[p.id]?badgePhoto(p,crop):face(p)
 $('control').innerHTML='<div class="badge">'+icon+'</div><div><strong><b>'+a.no+'</b>'+(weiss?'Weiss':p.name)+'</strong><div class="under">'+a.post.pos+' · '+(wild(match)?strong(p.id,match.gifts):label(p.goals,'BUT','BUTS')+' · '+p.assists+' PD')+'</div></div>'}
function face(p){return '<img class="headshot" src="'+portrait(p)+'" alt="" style="--left:'+(p.id===26?'54':'50')+'%;--width:'+(p.id===26?210:p.id===30?132:142)+'%;--up:'+(p.id===30?-14:p.id===6?-7:p.id===19?-12:p.id===14?-6:p.id===11?-8:-2)+'%">'}

// 0 follows the player, see level.js.
const levels={0:'Automatique',.7:'Découverte',.88:'Détente',1:'Standard',1.2:'Intense'}
function summary(){$('setting').textContent='2 × '+opts.seconds+' s  ·  '+levels[opts.skill]+'  ·  '+['Jour','Soir','Pluie'][opts.weather]}
summary();welcome()

const anthem=goalMusic()
const stadium=atmosphere(()=>sound,opts,name=>$('app')?.dataset[name]||name+'.bin')
const contacts=new Contacts(),touchSound=contactSound(()=>sound,()=>!!opts.sound),shake=shaker(()=>!!opts.shake)
// Kicks, first touches, tackles and bounces, heard and felt.
function feelContacts(){
 for(const {kind,force,mine} of contacts.look(match)){touchSound[kind](force);if(mine)shake(kind,force)}
}
 function beep(f,to,t,gain){if(!sound||!opts.sound)return
 let osc=sound.createOscillator(),g=sound.createGain(),s=sound.currentTime;osc.frequency.value=f;osc.frequency.exponentialRampToValueAtTime(to,s+t);g.gain.value=gain;g.gain.exponentialRampToValueAtTime(.0001,s+t);osc.connect(g);g.connect(speakers(sound));osc.start(s);osc.stop(s+t)}
// Mute and volume act at once, on every sound and in every menu.
function applySound(){
 const value=shown(opts),label=opts.sound?'Couper le son':'Remettre le son'
 setLoudness(sound,loudness(opts))
 document.querySelectorAll('.reel video').forEach(v=>{v.volume=loudness(opts);v.muted=!opts.sound})
 document.querySelectorAll('.speaker').forEach(b=>{b.classList.toggle('off',!opts.sound);b.title=label+' (M)';b.setAttribute('aria-label',label)})
 if($('volume')){$('volume').value=value;$('volume').style.setProperty('--at',value+'%');$('volumeNow').textContent=opts.sound?value+' %':'Coupé'}
}
function changeSound(value,done=true){
 const was=opts.sound
 slide(opts,value);applySound()
 if(was&&!opts.sound)stadium.mute()
 else if(!was&&opts.sound)stadium.wake()
 if(!done)return
 save()
 // The match is silent behind a menu, so let the new level be heard.
 if(opts.sound&&state!=='game'){unlock();beep(880,660,.14,.16)}
}
function toggleSound(){
 changeSound(opts.sound?0:opts.volume)
 if(state==='game'&&!(goal&&ttl>0)){toast=opts.sound?'Son activé':'Son coupé';ttl=1.4;goal=false}
}
function bindSound(){
 bind('mute',toggleSound)
 $('volume').oninput=e=>changeSound(+e.target.value,false)
 $('volume').onchange=e=>changeSound(+e.target.value)
 applySound()
}
function fx(type,msg,cue=type==='goal'?goalCue(match):0){
 online.effect(type,cue)
 if(msg){toast=msg;goal=type==='goal';if(goal&&cue&&match.last?.side===0){toast='<img class="goalpic" src="'+portrait(def[match.last.id])+'"><b>'+msg+'</b><em>'+label(def[match.last.id].goals,'but','buts')+' en saison · Golden Squad</em>'}else if(goal&&!cue&&match.last?.tale)toast='<img class="goalpic" src="'+talePhoto(match.last.tale)+'"><b>'+msg+'</b>';ttl=goal?(match.delay||goalDelay)+(match.cheer?freeRun:0):1.65}
 stadium.effect(type,cue)
 if(type==='goal'||type==='post')shake(type)
 if(!opts.sound)return
 if(type==='goal')touchSound.net()
 // The boot and the ball make their own sound, see feelContacts.
 if(type==='added'||type==='tackle'||(type==='shot'||type==='pass')&&!match?.pk)return
 if(type==='block'){touchSound.kick(.55);return}
 if(type==='save'){touchSound.save();return}
 if(type==='skill')beep(150,70,.09,.1)
 else if(type==='goal'&&cue)anthem.play(sound,cue)
 else if(type==='post')beep(620,410,.32,.2)
 else if(type==='shot'||type==='pass')touchSound.kick(.8)
 else {beep(3090,2770,.33,.032);beep(3160,2850,.35,.024)}
}
function modal(html,mode){state=mode;$('modal').className=mode;resetKeys();$('cover').hidden=false;$('modal').innerHTML=html;$('modal').scrollTop=0}
function bind(id,fn){$(id).onclick=fn}
// What to do at a restart, with the button to use on this device.
function prompt(m,a){
 const button=(ps,xbox,touch,key)=>controller?playstation?ps:xbox:navigator.maxTouchPoints?touch:key
 const pass=button('✕','A','Passe','Espace'),shot=button('○','B','Tir','X'),lob=button('□','X','Lob','V')
 // A guest is not told the name of the restart, only what kind it is.
 const name=m.restartName||(m.corner?'Corner':m.free?m.free.penalty?'Penalty':'Coup franc':m.owner?.slot===0?'Relance du gardien':'')
 if(online.playing&&a!==m.owner){
  const who=m.humans.findIndex(h=>h.p===m.owner)+1
  return (name||'Coup d’envoi')+(who?' · J'+who:'')
 }
 if(m.corner)return 'Corner · Maintiens '+lob+' pour centrer, puis '+shot+' pour reprendre'
 if(m.free?.direct)return name+(a!==m.owner?' · '+(m.owner.side?m.rival.name.slice(4):'Sanserif'):' · Vise, maintiens '+shot+' puis relâche')
 if(name)return name+' · Vise et maintiens '+pass
 return 'Coup d’envoi · Vise un partenaire, puis '+pass
}
// Someone who has never played sees the solo match first, with friends after.
function welcome(){
 // The cup leads the start screen and says where the player stands in it.
 const {name,rival}=rounds[cup.round]
 $('cupNext').textContent=name+' contre '+rivals[rival].name+(cup.titles?'  ·  ★ '+label(cup.titles,'coupe gagnée','coupes gagnées'):'')
 $('play').textContent=coach.seen.size?'Match solo':'Premier match'
}
function home(){duo=null;document.body.classList.remove('duo');labels.forEach(el=>el.hidden=true);film.stop();captions();document.body.classList.remove('celebrate','cheer','replay');replay.clear();$("netRole").hidden=true;anthem.stop();stadium.leave();state='home';$('hud').hidden=true;$('home').hidden=false;$('cover').hidden=true;match=null;welcome();summary()}
function close(){if(before==='home')home();else pause()}
const helpModes=['Masquée','Raccourcis seuls','Conseils et raccourcis']
function guide(){
 modal(guideHTML,'guide');bind('back',close)
 const select=$('matchHelp')
 helpModes.forEach((name,i)=>select.add(new Option(name,i)))
 select.value=opts.helpMode
 select.onchange=()=>{opts.helpMode=+select.value;save();coach.reset()}
 bind('lessons',()=>{opts.helpMode=2;select.value=2;save();coach.restart();$('lessons').textContent='Les conseils reviendront dans ton prochain match solo.';$('lessons').disabled=true})
}
function setup(){let html='<small>Avant le match</small><h2>Réglages</h2>'
 for(let [id,name,choices] of [['seconds','Durée d’une mi-temps',{45:'45 secondes',90:'90 secondes',180:'3 minutes',300:'5 minutes'}],['skill','Difficulté',levels],['zoom','Caméra',{.55:'Bord de terrain · B',.8:'Proche',1:'Télévision',1.3:'Tactique',2:'Au ras du terrain'}],['weather','Ambiance',{0:'Après-midi',1:'Soirée',2:'Nuit sous la pluie'}],['helpMode','Aide en match',helpModes],['radar','Mini-carte',{1:'Normale',2:'Grande',0:'Masquée'}],['replay','Ralenti des buts',{1:'Activé',0:'Désactivé'}],['walk','Entrée des équipes',{1:'Activée',0:'Coupée'}],['voice','Commentaires',{1:'Activés',0:'Coupés'}],['shake','Vibrations',{1:'Activées',0:'Coupées'}]]){
 html+='<label class="line">'+name+'<select id="'+id+'">'+Object.entries(choices).map(([v,l])=>'<option value="'+v+'" '+(+v===opts[id]?'selected':'')+'>'+l+'</option>').join('')+'</select></label>'}
 modal(html+soundRow()+songControls+'<div class="actions"><button id="keep" class="go">Enregistrer</button></div><small class="credit">Tête d’Ivan Weiss d’après un modèle créé avec Meshy, CC BY 4.0</small>','setup')
 bindSound()
 bind('chooseSong',()=>$('songFile').click())
 const commitMusic=anthem.configure($('modal'),()=>{unlock();return sound})
 $('listen').addEventListener('click',()=>{if(!opts.sound)changeSound(opts.volume,false)})
 bind('keep',async()=>{
  const task=commitMusic()
  if(task&&(await task)===false)return
  if(state!=='setup')return
 for(const i of Object.keys(opts))if($(i)?.matches('select'))opts[i]=+$(i).value
 save();close()})
}
const roleName={GB:'Gardien',DG:'Arrière gauche',DD:'Arrière droit',DC:'Défenseur central',MC:'Milieu central',MOC:'Milieu offensif',MDC:'Milieu défensif',AG:'Ailier gauche',AD:'Ailier droit',BU:'Attaquant'}
const groupOf=p=>p.role==='GB'?'GB':p.role[0]==='D'?'DEF':p.role[0]==='M'?'MIL':'ATT'
const known=p=>p.lock||p.no!==def[p.id].no
const num=p=>p.no+(known(p)?'':'*')
const avatar=p=>'<div class="avatar">'+face(p)+'</div>'
const strong=(id,list=gifts)=>list[id].map(k=>strengths[k].name).join(' · ')
const statsLabel=p=>p.goals+' B · '+p.assists+' PD'
const restore=()=>{sel=-1;match?.lineup();save();close()}
// Hoisted: the start screen needs it before this line has run.
function label(q,sg,pl){return q+' '+(+q>1?pl:sg)}
bind('profiles',()=>{before='home';fromCard='home';filter='';orderMode='goals';profile(10)})
function backFromCard(){if(fromCard==='roster')showRoster();else close()}
function profile(id){
 const p=roster.find(u=>u.id===id),index=roster.indexOf(p)
 const ordered=roster.filter(t=>!filter||groupOf(t)===filter).sort((a,b)=>b[orderMode]-a[orderMode]||a.k-b.k)
 const row=t=>'<button class="choice '+(t.id===id?'current':'')+'" data-id="'+t.id+'">'+avatar(t)+'<div><strong>'+t.full+'</strong><small>'+t.role+' &nbsp; · &nbsp; '+statsLabel(t)+'</small></div><b>'+t[orderMode]+'</b></button>'
 let options=[['goals','Buts'],['assists','Passes décisives'],['starts','Titularisations'],['clean','Clean sheets'],['mvp','Homme du match']]
 let left='<div class="listHead"><select aria-label="Trier les joueurs" id="sort">'+options.map(([k,v])=>'<option value="'+k+'" '+(k===orderMode?'selected':'')+'>'+v+'</option>').join('')+'</select><select aria-label="Filtrer par poste" id="filter">'+[['','Tous'],['GB','GB'],['DEF','Déf.'],['MIL','Mil.'],['ATT','Att.']].map(([k,v])=>'<option value="'+k+'" '+(k===filter?'selected':'')+'>'+v+'</option>').join('')+'</select></div><div class="players">'+ordered.map(row).join('')+'</div>'
 const metrics=[['Sur la feuille',p.sheets],['Titularisations',p.starts],['Buts',p.goals],['Passes décisives',p.assists],['Clean sheets',p.clean],['Homme du match',p.mvp]]
 let mast='<div class="mast"><img src="'+portrait(p)+'" alt="'+p.full+'"><div class="bio"><small>'+roleName[p.role]+(id===COACH?' &nbsp; · &nbsp; Coach':'')+'</small><h2>'+p.full+'</h2><div class="number">N° '+num(p)+' &nbsp; · &nbsp; '+p.role+'</div></div></div>'
 let card='<div class="studioMast">'+mast+'<button id="view3d">Voir en 3D ↗</button></div>'+'<div class="slot"><span>Jeu &nbsp; · &nbsp; N° '+num(p)+' &nbsp; · &nbsp; '+(index<11?'Titulaire '+spotsOf(tactic.formation)[index].pos:id===COACH?'Coach au bord du terrain':'Sur le banc')+'</span><button id="choose">'+(sel>=0&&sel!==index?'Permuter':index<11?'Changer de poste':'Placer dans le onze')+'</button></div>'
 card+='<div class="metrics">'+metrics.map(([l,v])=>'<div><strong>'+v+'</strong><br>'+l+'</div>').join('')+'</div>'
 card+='<div class="gifts"><small>Ses deux points forts</small>'+gifts[id].map((k,i)=>'<label><select data-gift="'+i+'" aria-label="Point fort '+(i+1)+'">'+offered(id).map(o=>'<option value="'+o+'" '+(o===k?'selected':'')+'>'+strengths[o].name+'</option>').join('')+'</select><span>'+strengths[k].note+'</span></label>').join('')+'</div>'
 card+='<p class="mini">Cartons jaunes &nbsp; '+p.cards.split('/')[0]+' &nbsp; · &nbsp; Cartons rouges &nbsp; '+p.cards.split('/')[1]+'</p>'
 let note='Les matchs simulés ne modifient pas les statistiques de saison.'
 if(!known(p))note+=' * Numéro de jeu provisoire.'
 card+='<div class="source">'+note+'</div>'
 modal('<div class="bar"><div><small>Sanserif FC &nbsp; / &nbsp; Golden Squad</small><h2>Saison 2026–27</h2></div><button id="back">Retour</button></div><div class="split"><section>'+left+'</section><article>'+card+'</article></div>','profile')
 document.querySelectorAll('[data-id]').forEach(b=>b.onclick=()=>profile(+b.dataset.id))
 const current=document.querySelector('.current'),container=document.querySelector('.players')
 container.scrollTop=Math.max(0,current.offsetTop-container.clientHeight*.45);container.scrollLeft=Math.max(0,current.offsetLeft-container.clientWidth*.35)
 $('filter').onchange=e=>{filter=e.target.value;profile(!filter||groupOf(p)===filter?id:def.find(t=>groupOf(t)===filter).id)}
 document.querySelectorAll('[data-gift]').forEach(s=>s.onchange=()=>{give(id,+s.dataset.gift,s.value);const top=document.querySelector('.split article').scrollTop,all=$('modal').scrollTop;profile(id);document.querySelector('.split article').scrollTop=top;$('modal').scrollTop=all})
 $('sort').onchange=e=>{orderMode=e.target.value;profile(id)}
 bind('view3d',()=>showStudio(id))
 bind('back',backFromCard)
 bind('choose',()=>{if(sel>=0&&sel!==index){swap(index)}else sel=index;board=true;showRoster()})
}
function showAtelier(id){
 modal('','atelierMode')
 state='studio'
 atelier($('modal'),def,id,i=>GSphotos[i],showStudio)
}
function showStudio(id){
 const player=roster.find(q=>q.id===id)
 modal('<div class="bar"><div><small>Sanserif FC &nbsp; / &nbsp; N° '+num(player)+' · '+player.role+'</small><h2>'+player.full+'</h2></div><button id="editFace">Atelier 3D</button><button id="back">Retour</button></div>'+
 '<div class="preview"><div id="model"></div><img class="sourcePhoto" alt="Portrait du club" src="'+GSphotos[id]+'"><div class="dragNote">↔ &nbsp; Fais glisser pour tourner</div></div>'+
 '<div class="poseControls"><button id="prev" aria-label="Joueur précédent">←</button><button data-pose="0" aria-pressed="true">Visage</button><button data-pose="1" aria-pressed="false">Maillot</button><button data-pose="4" aria-pressed="false">Corps</button><button data-pose="2" aria-pressed="false">Course</button><button id="next" aria-label="Joueur suivant">→</button></div>'+
 '<div class="choiceBar"><label for="celebration">Célébration</label><select id="celebration">'+[...styles].map(([k,name])=>'<option value="'+k+'" '+(choices[id]===k?'selected':'')+'>'+name+'</option>').join('')+'</select><button data-pose="3" aria-pressed="false">Aperçu</button></div><div id="saved" role="status">Le choix de l’hôte s’applique en ligne.</div>','studio')
 $('celebration').onchange=()=>{
  $('saved').textContent=choose(id,+$('celebration').value)?'Enregistré sur cet appareil pour '+player.name+'.':'Choix valable pour cette session.'
  document.querySelector('[data-pose="3"]').click()
 }
 bind('back',()=>profile(id))
 bind('editFace',()=>showAtelier(id))
 const changePlayer=delta=>{
  const pose=document.querySelector('[data-pose][aria-pressed=true]')?.dataset.pose
  showStudio((id+delta+32)%32)
  if(pose)document.querySelector('[data-pose="'+pose+'"]').click()
 }
 bind('prev',()=>changePlayer(-1));bind('next',()=>changePlayer(1))
 showPlayer($('model'),player,def)
}
// `prep` is set when a match comes next.
let prep=null,base=null
const squadSide=()=>!prep?.side
// A player sent off in the cup misses the next round.
const banned=p=>!!prep?.bans?.includes(p.id)
function enforceBans(){
 if(!prep?.bans?.length)return
 const names=[]
 for(let i=0;i<11;i++)if(banned(roster[i])){
  const free=roster.map((p,j)=>j).slice(11).filter(j=>!banned(roster[j]))
  const j=free.find(j=>roster[j].role===roster[i].role)??free.find(j=>groupOf(roster[j])===groupOf(roster[i]))??free[0]
  names.push(roster[i].name+' est suspendu. '+roster[j].name+' prend sa place.')
  ;[roster[i],roster[j]]=[roster[j],roster[i]];sel=-1;base=null
 }
 if(names.length)prep.banNote=names.join(' ')
}
const shapeOf=()=>squadSide()?tactic.formation:reds.formation
const starters=()=>squadSide()?roster.slice(0,11).map(p=>p.id):reds.cast
function setStarters(ids){
 if(!squadSide()){reds.cast=[...ids];return}
 const old=roster.slice(0,11)
 roster.splice(0,11,...ids.map(id=>old.find(p=>p.id===id)))
}
function lineupChanged(){
 save();prep?.changed?.()
 if(match&&!online.playing){match.shape(0,tactic.formation);match.lineup();lastPlayer=-1}
}
// Browsing formations always starts from the last eleven chosen by hand, so
// coming back to a formation brings back the same places.
function setFormation(key){
 base??={formation:shapeOf(),ids:starters().slice()}
 setStarters(refit(base.formation,key).map(slot=>base.ids[slot]))
 if(squadSide())tactic.formation=key;else reds.formation=key
 sel=-1;lineupChanged()
}
function swap(i){
 if(sel<0)sel=i
 else if(sel===i)sel=-1
 else{
  const list=squadSide()?roster:reds.cast
  ;[list[i],list[sel]]=[list[sel],list[i]];sel=-1;base=null;lineupChanged()
 }
}
function prepare(next){prep=next;enforceBans();sel=-1;base=null;board=true;filter='';showRoster()}
// A new eleven for every match, in the formation chosen last. Suspended players
// stay out, and the coach stays on the touchline unless somebody picks him.
function drawTeam(bans=[]){
 const team=drawEleven(tactic.formation,roster,[COACH,...bans])
 roster.splice(0,roster.length,...team,...roster.filter(p=>!team.includes(p)));sel=-1;base=null
 lineupChanged()
}
// Before a solo or cup match: the eleven is drawn, so one press starts.
function beforeMatch(inCup=false){
 drawTeam(inCup==='league'?league.bans:inCup?cup.bans:[])
 if(inCup==='league'){
  prepare({side:0,bans:league.bans,title:'Championnat &nbsp; / &nbsp; '+dayName(league.results.length)+' contre '+season.field[season.opponent(league)].name,cta:'Coup d’envoi',
   go:()=>play(false,null,null,'league'),back:showLeague})
  return
 }
 prepare({side:0,bans:inCup?cup.bans:[],title:inCup?'Coupe &nbsp; / &nbsp; '+rounds[cup.round].name+' contre '+rivals[rounds[cup.round].rival].name:'Avant le match',cta:'Coup d’envoi',
  go:()=>play(false,null,null,inCup),back:inCup?showCup:home})
}
function dots(key){
 return '<svg viewBox="0 0 40 44" aria-hidden="true">'+spotsOf(key).map(({board:[x,y]})=>'<circle cx="'+(3+x*.34)+'" cy="'+(1+y*.43)+'" r="2.5"/>').join('')+'</svg>'
}
function showRoster(){
 enforceBans()
 if(state==='roster'){tabScroll=$('reserve')?.scrollTop||0;scrollTop=$('modal').scrollTop}
 if(!['roster','profile'].includes(state)){tabScroll=0;scrollTop=0}
 const ours=squadSide(),key=shapeOf(),spots=spotsOf(key),focus=document.activeElement?.dataset
 function row(p,i){
 return '<div class="poolrow '+(sel===i?'chosen':'')+'"><button class="inspect" aria-label="Fiche de '+p.full+'" data-profile="'+i+'">'+avatar(p)+'</button><button class="select" data-s="'+i+'"><div><strong>'+p.full+'</strong><small>'+(banned(p)?'Suspendu':(spots[i]?.pos||p.role)+' · '+strong(p.id))+'</small></div><b>'+num(p)+'</b></button>'+(board?'<button title="Fiche de saison" data-profile="'+i+'">›</button>':'<input aria-label="Numéro de '+p.name+'" maxlength="2" inputmode="numeric" value="'+p.no+'" data-n="'+i+'"><button data-photo="'+i+'" title="Personnaliser la photo">+</button>')+'</div>'
 }
 const people=ours?roster.slice(0,11).map(p=>({name:p.name,full:p.full,face:avatar(p)})):reds.cast.map(n=>({name:tales[n].short||tales[n].name,full:tales[n].name,face:'<div class="avatar">'+taleFace(tales[n])+'</div>'}))
 let field='<div class="formation"><svg viewBox="0 0 400 440" preserveAspectRatio="none"><g fill="none" stroke="white" opacity=".5" stroke-width="1.4"><path d="M1 1H399V439H1ZM1 220H399M95 1V72H305V1M95 439V368H305V439M152 1V27H248V1M152 439V413H248V439"/><circle cx="200" cy="220" r="48"/></g></svg>'+people.map((p,i)=>'<button class="guy '+(sel===i?'on':'')+'" aria-pressed="'+(sel===i)+'" aria-label="'+p.full+', '+spots[i].pos+'" style="left:'+spots[i].board[0]+'%;top:'+spots[i].board[1]+'%" data-s="'+i+'">'+p.face+'<em>'+spots[i].pos+'</em><span>'+p.name+'</span></button>').join('')+'</div>'
 const curr=sel<0?null:ours?roster[sel]:tales[reds.cast[sel]]
 const prompt=prep?.banNote&&!curr?prep.banNote:curr?(curr.full||curr.name)+' · '+(ours?'Touche le joueur à échanger, sur le terrain ou en réserve.':'Touche le joueur à échanger.'):
  ours?(prep&&!prep.changed?'Onze tiré au sort. ':'')+'Touche deux joueurs pour les échanger, titulaires ou en réserve.':'Touche deux personnages pour échanger leurs places.'
 const chips='<div class="shapes" role="group" aria-label="Formation">'+Object.keys(formations).map(k=>'<button data-shape="'+k+'" aria-pressed="'+(k===key)+'">'+dots(k)+k+'</button>').join('')+'</div><div class="shapeNote"><p>'+formations[key].note+'</p>'+(prep?(ours?'<button id="shuffle">Autre tirage</button>':'')+'<button id="reset">Compo initiale</button>':'')+'</div>'
 const tools=ours&&!prep?'<div class="toolbar"><button id="toggle">'+(board?'Numéros et photos':'Voir le terrain')+'</button><button id="openCard">Fiche '+(curr?'· '+curr.name:'de saison')+'</button><button id="reset">Compo initiale</button></div>':''
 const rows=ours?roster.map(row):[]
 const pool=ours?'<div><small>Réserve &nbsp; / &nbsp; 21 joueurs</small><div class="pool" id="reserve">'+rows.slice(11).join('')+'</div></div>':''
 const note=prep?'':'<p class="mini">'+(board?'Les postes du onze correspondent à la composition. Les fiches indiquent le poste habituel et les chiffres de la saison.':'Numéros provisoires en jaune. Tous les numéros sont modifiables. Le bouton + remplace le portrait sur cet appareil.')+'</p>'
 modal('<div class="bar"><div><small>'+(prep?prep.title:key+' &nbsp; / &nbsp; 32 joueurs')+'</small><h2>'+(prep?'Compo':'Effectif')+'</h2></div><div class="barButtons"><button id="back">'+(prep?'Retour':'Terminé')+'</button>'+(prep?'<button id="contTop" class="go">'+prep.cta+'</button>':'')+'</div></div>'+chips+tools+'<p id="prompt" role="status">'+prompt+'</p><div class="rostergrid '+(ours?'':'alone')+'"><div>'+(board||!ours?field:'<div class="pool">'+rows.slice(0,11).join('')+'</div>')+'</div>'+pool+'</div>'+note+(prep?'<div class="actions"><button id="cont" class="go">'+prep.cta+' <i>→</i></button></div>':'')+'<input type="file" id="photo" accept="image/*" hidden>','roster')
 if(ours)$('reserve').scrollTop=tabScroll
 $('modal').scrollTop=scrollTop
 const strip=document.querySelector('.shapes'),chip=strip.querySelector('[aria-pressed=true]')
 strip.scrollLeft=chip.offsetLeft-(strip.clientWidth-chip.offsetWidth)/2
 // Each change redraws the screen. Keyboard focus stays on the same item.
 const again=focus?.s!==undefined?'.rostergrid [data-s="'+focus.s+'"]':focus?.shape?'[data-shape="'+focus.shape+'"]':prep?'#cont':''
 if(again)document.querySelector(again)?.focus({preventScroll:true})
 let open=i=>{tabScroll=$('reserve').scrollTop;scrollTop=$('modal').scrollTop;fromCard='roster';filter='';profile(roster[i].id)}
 bind('back',prep?prep.back:restore)
 $('modal').classList.toggle('prep',!!prep)
 if(prep){bind('cont',prep.go);bind('contTop',prep.go)}
 if($('toggle'))bind('toggle',()=>{board=!board;showRoster()})
 if($('openCard'))bind('openCard',()=>open(sel>=0?sel:10))
 if($('shuffle'))bind('shuffle',()=>{drawTeam(prep.bans);showRoster()})
 bind('reset',()=>{
  if(ours){roster.splice(0,roster.length,...structuredClone(def));tactic.formation=standard}else reds=readTactic()
  sel=-1;base=null;lineupChanged();showRoster()
 })
 document.querySelectorAll('[data-shape]').forEach(b=>b.onclick=()=>{setFormation(b.dataset.shape);showRoster()})
 document.querySelectorAll('[data-profile]').forEach(b=>b.onclick=()=>open(+b.dataset.profile))
 document.querySelectorAll('[data-s]').forEach(b=>b.onclick=()=>{swap(+b.dataset.s);showRoster()})
 document.querySelectorAll('[data-n]').forEach(el=>{const p=roster[+el.dataset.n];if(!known(p))el.className='temp';el.onchange=()=>{let no=+el.value
 if(no>0&&no<=99&&Number.isInteger(no)&&!roster.some(o=>o!==p&&o.no===no)){p.no=no;save();el.classList.remove('temp');match?.lineup()}
 else{$('prompt').textContent='Choisis un numéro libre entre 1 et 99.';el.value=p.no}}})
 document.querySelectorAll('[data-photo]').forEach(b=>b.onclick=()=>{let id=roster[+b.dataset.photo].id;let el=$('photo');el.onchange=async()=>{if(!el.files[0])return
 try{const im=await createImageBitmap(el.files[0]),cv=document.createElement('canvas');cv.width=cv.height=220;let sz=Math.min(im.width,im.height);cv.getContext('2d').drawImage(im,(im.width-sz)/2,(im.height-sz)/2,sz,sz,0,0,220,220);pics[id]=cv.toDataURL('image/jpeg',.85);save();showRoster()}catch{$('prompt').textContent='Essaie une photo JPEG ou PNG.'}}
 el.click()})
}

// The whole result in one screen: score, cup progress, man of the match.
// Offer the automatic difficulty after a clear result. The player decides.
function advise(gap){
 if(!opts.skill||match.humans?.length>1||Math.abs(gap)<2)return null
 return gap>0?'Belle maîtrise. Envie d’un adversaire qui progresse avec toi ?':'Match difficile. L’adversaire peut s’adapter à ton niveau.'
}
// The automatic level moves once per match, after the last whistle.
function relevel(){
 if(match.follows&&!match.learned){
  const was=grade(level);level=learn(level,match);match.learned=[was,grade(level)]
  try{localStorage.setItem(levelId,JSON.stringify(level))}catch{}
 }
 if(!match.learned)return ''
 const [was,now]=match.learned
 return '<div class="advice"><span>'+(now>was?'L’adversaire sera un peu plus fort au prochain match.':now<was?'L’adversaire sera un peu plus doux au prochain match.':'L’adversaire reste à ton niveau.')+'</span><b>Niveau '+now+' / 10'+(now>was?' ↑':now<was?' ↓':'')+'</b></div>'
}
// Two players on this device. The seats follow what is plugged in.
let duo=null,pair=null
const keyList=t=>t.split(',').map(q=>{const [k,name]=q.split(' ');return '<span><kbd>'+k+'</kbd> '+name+'</span>'}).join(' ')
const seatText=(d,i)=>d.kind==='pad'?['Manette '+(connected().length>1?i+1:''),'Mêmes boutons qu’en solo']:
 d.kind==='touch'?[(i?'Moitié droite':'Moitié gauche')+' de l’écran','Pouce gauche pour courir, pouce droit pour jouer']:
 d.map==='whole'?['Clavier','Mêmes touches qu’en solo']:
 d.map==='left'?['Clavier, à gauche',keyList('ZQSD courir,Maj sprint,F passe,G tir,R lob,T profondeur,V dribble,E gardien')]:
 ['Clavier, à droite',keyList('←↑↓→ courir,Maj sprint,K passe,L tir,O lob,I profondeur,J dribble,U gardien')]
function seatCards(){
 return devices(connected(),touching).map((d,i)=>{const [name,text]=seatText(d,i);return '<div class="seat j'+(i+1)+'"><b>J'+(i+1)+'</b><div><strong>'+name+'</strong><p>'+text+'</p></div></div>'}).join('')
}
function showDuo(){
 before='home';if(match)home()
 prep=null
 modal('<div class="bar"><div><small>Même écran</small><h2>À deux ici</h2></div><button id="back">Retour</button></div><div id="seats">'+seatCards()+'</div>'+
  '<p class="mini">'+(touching?'Tourne l’appareil en mode paysage. ':'')+'Branche une ou deux manettes et appuie sur un bouton : la répartition change toute seule.</p>'+
  '<div class="roomChoices"><button id="face"><small>01 &nbsp; / &nbsp; Duel</small><strong>Face à face</strong><span>J1 joue Sanserif, J2 joue Les Rouges.</span></button>'+
  '<button id="together"><small>02 &nbsp; / &nbsp; Coop</small><strong>Ensemble</strong><span>Vous jouez tous les deux pour Sanserif, contre l’ordinateur.</span></button></div>','duo')
 bind('back',home);bind('face',()=>duoTeams([0,1]));bind('together',()=>duoTeams([0,0]))
}
function seat(){
 duo=new Duo(devices(connected(),touching))
 halves($('halves'),duo,()=>state==='game'&&!film.playing&&!replay.playing?match:null)
}
function duoTeams(teams){
 pair=teams;drawTeam()
 const versus=teams[1]===1,go=()=>play(false,teams,null,'duo',{formation:reds.formation,cast:[...reds.cast]})
 const second=()=>prepare({side:1,title:'J2 &nbsp; / &nbsp; Les Rouges',cta:'Coup d’envoi',go,back:first})
 const first=()=>prepare({side:0,bans:[],title:(versus?'J1':'À deux')+' &nbsp; / &nbsp; Sanserif FC',cta:versus?'Au tour de J2':'Coup d’envoi',go:versus?second:go,back:showDuo})
 first()
}
// Once per match, before the ceremony, so that a closed page loses no cup.
function recordCup(){
 if(match.recorded)return
 const score=finalScore(match)
 match.road=[...cup.results,score];match.round=cup.round
 match.recorded=advance(cup,score,matchFacts(match));cup=match.recorded.cup;saveCup()
}
function fullTime(){
 const score=finalScore(match),[a,b]=score.goals,draw=!score.pens&&a===b
 const wasCup=cupMatch,round=cup.round
 if(leagueMatch&&!match.recorded){league=season.record(league,match,best(match));match.recorded={state:'league',league};saveLeague()}
 let note='',next='Rejouer',go=match.pk&&!match.regular?()=>play(true):()=>beforeMatch()
 if(wasCup){
  if(draw){note='Match nul. La place se joue aux tirs au but.';next='Tirs au but';go=shootout}
  else{
   recordCup()
   const {state}=match.recorded
   note={out:'Éliminé en '+rounds[match.round].name.toLowerCase()+'. La coupe recommence au premier tour.',
    through:'Qualifié ! Prochain tour : '+rounds[cup.round].name.toLowerCase()+' contre '+rivals[rounds[cup.round].rival].name+'.',
    champion:'Sanserif FC remporte la coupe !'}[state]
   if(state==='through'&&cup.bans.length)note+=' '+cup.bans.map(id=>def[id].name).join(', ')+(cup.bans.length>1?' seront suspendus.':' sera suspendu.')
   if(state==='champion')note+=scorerLine(match.recorded.scorers,' Meilleur buteur : ')
   next=state==='through'?'Tour suivant':'Voir la coupe';go=state==='through'?()=>beforeMatch(true):showCup
  }
 }
 if(leagueMatch){
  const l=match.recorded.league,at=season.rank(l),place=at===1?'Premier':at+'ᵉ'
  note=season.over(l)?at===1?'Sanserif FC est champion !':'Saison terminée à la '+at+'ᵉ place.':(draw?'Un point.':a>b?'Trois points !':'Pas de point cette fois.')+' '+place+' du championnat.'
  if(l.bans.length)note+=' '+l.bans.map(id=>def[id].name).join(', ')+(l.bans.length>1?' seront suspendus.':' sera suspendu.')
  next='Voir le classement';go=showLeague
 }
 const verdict=draw?'Match nul':duo&&pair[1]?(a>b?'J1 gagne !':'J2 gagne !'):(score.pens?score.pens[0]>score.pens[1]:a>b)?'Victoire !':'Défaite'
 const star=best(match),man=star&&def[star.id]
 let html='<small>'+(wasCup?'Coupe &nbsp; / &nbsp; '+rounds[match.round??round].name:leagueMatch?'Championnat &nbsp; / &nbsp; '+dayName(match.recorded.league.results.length-1):'Fin du match')+'</small><h2 class="verdict">'+verdict+'</h2>'+
  (match.recorded?.state==='champion'||leagueMatch&&season.over(match.recorded.league)&&season.rank(match.recorded.league)===1?trophy:'')+
  '<div class="final"><span>Sanserif FC</span><b>'+score.goals.join(' − ')+'</b><span>'+match.rival.name+'</span></div>'+
  (score.pens?'<p class="pens">Tirs au but : '+score.pens.join(' − ')+'</p>':'')+(note?'<p class="note">'+note+'</p>':'')
 if(man)html+='<div class="star">'+avatar(man)+'<div><small>Homme du match</small><strong>'+man.full+'</strong><span>'+star.text+'</span></div></div>'
 if(duo){next='Revanche';go=()=>duoTeams(pair)}
 const move=wasCup||leagueMatch||match.pk?null:advise(a-b)
 if(move)html+='<div class="advice"><span>'+move+'</span><button id="level">Passer en automatique</button></div>'
 html+=relevel()
 html+=statLines()+goalLines()+clipRow()+'<div class="actions"><button id="cont" class="go">'+next+'</button>'+
  (draw&&!wasCup&&!leagueMatch&&!duo?'<button id="decide">Tirs au but</button>':'')+(crowned()?'<button id="again">Revoir la cérémonie</button>':'')+'<button id="quit">Accueil</button></div>'
 modal(html,'pause')
 if(move)bind('level',()=>{opts.skill=0;save();$('level').textContent='C’est noté';$('level').disabled=true})
 if($('again'))bind('again',()=>{resume();crown(true)})
 bindClips(fullTime);bind('quit',home);bind('cont',go);if($('decide'))bind('decide',shootout)
}
function statLines(){
 const [a,b]=match.stats,total=a.time+b.time,pos=total?Math.round(a.time*100/total):50
 if(match.pk&&!match.regular)return ''
 const taken=i=>match.pk?match.pk.scores[i].length:0
 return [[pos+' %','Possession',100-pos+' %'],[a.shots-taken(0),'Tirs',b.shots-taken(1)],[a.passes+'/'+a.tries,'Passes réussies',b.passes+'/'+b.tries],[a.steals,'Ballons gagnés au duel',b.steals],[match.fouls[0],'Fautes',match.fouls[1]]]
  .map(([u,t,v])=>'<div class="line"><b>'+u+'</b><span>'+t+'</span><b>'+v+'</b></div>').join('')
}
// Every goal is kept until the next match, to be shared as a video.
function keepGoal(){const c=keep(match,replay.frames.slice());c.short=c.name.split(' ')[0];if(c.id!==null&&def[c.id])c.name=def[c.id].full;(match.clips??=[]).push(c);if(match.clips.length>12)match.clips.shift()}
let reel=null
const clipRow=()=>match?.clips?.length&&draw?.frame&&possible()?'<div class="clips"><span>Partager un but</span>'+match.clips.map((c,i)=>'<button data-clip="'+i+'">▶ &nbsp;'+c.minute+'′ '+c.short+'</button>').join('')+'</div>':''
function bindClips(back){document.querySelectorAll('[data-clip]').forEach(b=>b.onclick=()=>showClip(match.clips[+b.dataset.clip],back))}
const crestImage=Object.assign(new Image(),{src:'crest.png'})
// Records the video, shows it, then offers the phone's share sheet or a file.
async function showClip(clip,back){
 reel?.cancel();unlock()
 modal('<div class="bar"><div><small>'+clip.minute+'′ &nbsp; '+clip.name+'</small><h2>Vidéo du but</h2></div><button id="back">Retour</button></div><div class="reel"><div id="reelView"></div><div><p id="reelNote" role="status">Le stade rejoue le but. La vidéo est prête dans quelques secondes.</p><div class="meter"><i></i></div><div class="actions" id="reelActions"></div></div></div>','clip')
 let link=null
 bind('back',()=>{reel?.cancel();reel=null;if(link)URL.revokeObjectURL(link);back()})
 const mine=reel=new Reel(clip,match,{draw,sound:stadium.reel,crest:crestImage,label:labels})
 $('reelView').append(mine.canvas)
 let file=null
 try{await crestImage.decode();if(reel!==mine)return;mine.start();file=await mine.done}catch(e){console.warn(e);mine.cancel()}
 if(reel!==mine||state!=='clip')return
 const note=$('reelNote')
 $('modal').querySelector('.meter').hidden=true
 if(!file?.size){note.textContent='La vidéo n’a pas pu être créée sur cet appareil.';return}
 link=URL.createObjectURL(file)
 const video=Object.assign(document.createElement('video'),{src:link,controls:true,loop:true,playsInline:true})
 $('reelView').replaceChildren(video);applySound();video.play().catch(()=>{})
 const share=!!navigator.canShare?.({files:[file]})
 note.textContent=(share?'Prête à envoyer dans le chat de l’équipe.':'Télécharge-la, puis envoie-la dans le chat de l’équipe.')+(/avc1/.test(format())?'':' Ce navigateur crée un format que certains téléphones ne lisent pas.')
 $('reelActions').innerHTML=(share?'<button id="send" class="go">Partager</button>':'')+'<a id="saveClip" class="button'+(share?'':' go')+'" href="'+link+'" download="'+file.name+'">Télécharger</a>'
 if(share)bind('send',()=>navigator.share({files:[file],title:'But de '+clip.name}).catch(()=>{}))
}
function goalLines(){
 return match.log.length?'<p class="mini">'+match.log.map(([s,m,n,h])=>m+'′ '+n+(s?' ('+match.rival.name.slice(4)+')':h?' (passe de '+h+')':'')).join(' &nbsp; · &nbsp; ')+'</p>':''
}
const talkLabel=()=>'Commentaires : '+(opts.voice?'oui':'non')
function shootout(){
 unlock();closed=null;setupPK(match);duelLayout();$('home').hidden=true;$('hud').hidden=false;ttl=0;goal=false;resume();stadium.begin(match);paint(2)
}
const trophy='<div class="trophy" aria-hidden="true"><svg viewBox="0 0 120 120"><g fill="none" stroke="#f2c14e" stroke-width="7"><path d="M34 26H16c0 24 8 34 24 36M86 26h18c0 24-8 34-24 36"/></g><path fill="#f7d774" d="M32 14h56v28c0 22-12 34-28 34S32 64 32 42Z"/><path fill="#fff3c0" d="M40 20h8v24c0 10 3 17 8 22-10-3-16-12-16-26Z"/><path fill="#e0a92f" d="M54 74h12v16H54ZM40 90h40v8H40Z"/><path fill="#8a5a1c" d="M34 98h52v10H34Z"/></svg>'+Array.from({length:22},(_,i)=>'<i style="left:'+(i*37%100)+'%;animation-delay:'+(i*13%20)/10+'s;background:'+['#f7d774','#97d7ff','#fff','#1b4567'][i%4]+'"></i>').join('')+'</div>'
function scorerLine(scorers,before=''){
 const list=topScorers({scorers}).slice(0,before?1:3)
 return list.length?before+list.map(({id,goals})=>def[id].name+' ('+label(goals,'but','buts')+')').join(' · ')+(before?'.':''):''
}
const dayName=i=>(i?i+1+'ᵉ':'1ʳᵉ')+' journée'
const dot=k=>'<i class="dot" style="background:#'+(k===season.US?0x15264d:season.field[k].shirt).toString(16).padStart(6,'0')+'"></i>'
// The championship on one page: table, next opponent, scorers.
function showLeague(){
 before='home';if(match)home()
 prep=null
 const l=league,done=season.over(l),day=l.results.length,rows=season.table(l),at=season.rank(l)
 const standings='<table class="table"><thead><tr><th></th><th>Équipe</th><th>J</th><th>Diff.</th><th>Pts</th><th class="form">Forme</th></tr></thead><tbody>'+rows.map((r,i)=>
  '<tr class="'+(r.key===season.US?'us':'')+'"><td>'+(i+1)+'</td><td>'+dot(r.key)+season.nameOf(r.key)+'</td><td>'+r.played+'</td><td>'+(r.scored-r.against>0?'+':'')+(r.scored-r.against)+'</td><td><b>'+r.points+'</b></td><td class="form">'+r.form.slice(-5).map(f=>'<span class="'+f+'">'+f+'</span>').join('')+'</td></tr>').join('')+'</tbody></table>'
 let next=''
 if(!done){
  const t=season.field[season.opponent(l)],star=tales.find(x=>x.key===t.star)
  next='<div class="round now"><i style="background:#'+t.shirt.toString(16).padStart(6,'0')+'"></i><div><small>'+dayName(day)+' sur '+season.days+'</small><strong>'+t.name+'</strong></div><b>À jouer</b><div class="scout"><p>'+t.formation+' · '+t.style+'</p><div><div class="avatar">'+taleFace(star)+'</div><p><small>La star</small><strong>'+star.name+'</strong>'+t.starNote+'</p></div></div></div>'
 }else next=(at===1?trophy:'')+'<p class="note">'+(at===1?'Champion ! Le trophée est à Sanserif FC.':'Saison terminée à la '+at+'ᵉ place.')+'</p>'
 const top=season.scorers(l).slice(0,6)
 const list=top.length?'<h3>Meilleurs buteurs</h3><ol class="tops">'+top.map(s=>'<li class="'+(s.team?'':'us')+'"><div class="avatar">'+(s.team?taleFace(tales.find(x=>x.key===s.star)):face(def[s.id]))+'</div><span><strong>'+(s.team?tales.find(x=>x.key===s.star).name:def[s.id].full)+'</strong>'+season.nameOf(s.team||season.US)+'</span><b>'+s.goals+'</b></li>').join('')+'</ol>':''
 const last=day?'<h3>'+dayName(day-1)+'</h3><p class="mini days">'+season.gamesOn(l,day-1).map(g=>season.nameOf(g.a)+' <b>'+g.score.join(' − ')+'</b> '+season.nameOf(g.b)).join('<br>')+'</p>':''
 const bans=l.bans.length&&!done?'<p class="mini">Suspendu pour ce match : '+l.bans.map(id=>def[id].name).join(', ')+'</p>':''
 modal('<div class="bar"><div><small>Saison '+l.season+(l.titles?' &nbsp; ★ '+label(l.titles,'titre','titres'):'')+'</small><h2>Championnat</h2></div><button id="back">Retour</button></div><div class="leagueGrid"><section>'+next+bans+standings+'</section><section>'+(list||'<h3>Meilleurs buteurs</h3><p class="mini">Les premiers buts sont à venir. Chaque but de tes joueurs compte ici.</p>')+last+'</section></div>'+
  '<div class="actions"><button id="cont" class="go">'+(done?'Nouvelle saison':'Jouer : '+dayName(day).toLowerCase())+' <i>→</i></button></div>','league')
 bind('back',home)
 bind('cont',()=>{if(done){league=season.nextSeason(league);saveLeague();showLeague()}else beforeMatch('league')})
}
// How strong an opponent is, from 1 to 10.
const force=n=>'<span class="force" title="Niveau '+n+' sur 10"><span>'+Array.from({length:10},(_,i)=>'<i'+(i<n?' class="on"':'')+'></i>').join('')+'</span>Niveau '+n+'/10</span>'
function showCup(){
 before='home';if(match)home()
 prep=null
 const row=(r,i)=>{
  const done=cup.results[i],now=i===cup.round,rival=rivals[r.rival],star=tales.find(t=>t.key===rival.star)
  const about=now?'<div class="scout"><p>'+rival.formation+' · '+rival.style+'</p><div><div class="avatar">'+taleFace(star)+'</div><p><small>La star</small><strong>'+star.name+'</strong>'+rival.starNote+'</p></div></div>':''
  const others=otherResults(cup).filter(o=>o.round===i).map(o=>o.text).join(' &nbsp; · &nbsp; ')
  return '<div class="round '+(now?'now':done?'done':'')+'"><i style="background:#'+rivals[r.rival].shirt.toString(16).padStart(6,'0')+'"></i><div><small>'+r.name+'</small><strong>'+rivals[r.rival].name+'</strong>'+(done?'':force(grade({at:levelIn(i,opts.skill||level.at)})))+'</div><b>'+(done?scoreText(done):now?'À jouer':'—')+'</b>'+about+(others?'<p class="others">'+others+'</p>':'')+'</div>'
 }
 modal('<div class="bar"><div><small>Trois tours &nbsp; / &nbsp; Match nul : tirs au but</small><h2>Coupe</h2></div><button id="back">Retour</button></div>'+rounds.map(row).join('')+
  (topScorers(cup).length?'<p class="mini">Buteurs de Sanserif : '+scorerLine(cup.scorers)+'</p>':'')+
  (cup.bans.length?'<p class="mini">Suspendu pour ce match : '+cup.bans.map(id=>def[id].name).join(', ')+'</p>':'')+
  '<p class="mini">L’adversaire est plus fort à chaque tour, à partir de la difficulté de tes réglages ('+levels[opts.skill].toLowerCase()+'). Une défaite et la coupe recommence.'+(cup.titles?' &nbsp; ★ '+label(cup.titles,'coupe gagnée','coupes gagnées'):'')+'</p>'+
  '<div class="actions"><button id="cont" class="go">Jouer : '+rounds[cup.round].name.toLowerCase()+' <i>→</i></button></div>','cup')
 bind('back',home);bind('cont',()=>beforeMatch(true))
}
// How evenly the game has run on this machine, to read out or to send.
function smoothness(){const said=draw?.pace?.();return said?'<p class="mini" id="pace">Fluidité : '+said+'</p>':''}
function pause(){if(online.playing){online.halt();return}hush()
 if(!match)return
 if(film.playing&&film.kind!=='open'){film.stop();captions()}
 sel=-1;before='pause'
 if(match.over)return fullTime()
 const [a,b]=match.stats
 const title=match.pk?'Tirs au but':match.interval?'Mi-temps':'Pause'
 let msg='<small>'+title+(match.pk?'':' &nbsp; / &nbsp; '+match.minute()+'′')+'</small><h2>Sanserif FC &nbsp;'+a.goals+' − '+b.goals+'&nbsp; '+match.rival.name+'</h2>'
 if(match.pk){
  msg+='<p>Séance en pause</p>'
  for(let i=0;i<2;i++)msg+='<div class="line">'+(i?match.rival.short:'SFC')+' &nbsp; '+match.pk.scores[i].map(ok=>ok?'●':'×').join(' &nbsp; ')+'</div>'
 }else msg+=statLines()
 if(match.interval)msg+='<p class="ends">Changement de côté &nbsp; · &nbsp; ← Sanserif FC &nbsp; &nbsp; '+match.rival.name+' →</p>'
 msg+=goalLines()+clipRow()
 modal(msg+soundRow(controller?playstation?'□ · ← →':'X · ← →':'')+'<div class="actions"><button id="cont" class="go">'+(match.interval?'Deuxième mi-temps':'Reprendre')+'</button>'+(match.pk?'':'<button id="sub">Effectif</button><button id="look">Fiches 26–27</button><button id="help">Commandes</button>')+'<button id="talk">'+talkLabel()+'</button><button id="quit">Accueil</button></div>'+smoothness(),'pause')
 if(!match.pk){bind('look',()=>{fromCard='pause';profile(match.active.id)});bind('sub',()=>{prep=null;base=null;sel=-1;showRoster()});bind('help',guide)}
 bind('talk',()=>{opts.voice=+!opts.voice;save();if(!opts.voice)stadium.mute();$('talk').textContent=talkLabel()})
 bindSound();bindClips(pause);bind('quit',home);bind('cont',()=>{if(match.interval){match.second();fx('start',opts.zoom===2?'2ᵉ mi-temps · Changement de côté · Attaque ↑':'2ᵉ mi-temps · Sanserif attaque vers la gauche ←')}resume()})
}
// The last words and the applause go on over the half-time and full-time screens.
function hush(){anthem.stop();stadium.pause(!!match&&(match.interval||match.over))}
// A controller that was unplugged frees its seat for the next device.
function resume(){if(duo?.lost)seat();stadium.resume();lastPlayer=-1;resetKeys();state='game';$('cover').hidden=true;last=performance.now();document.activeElement.blur()}
function unlock(){try{sound??=new AudioContext();sound.resume().catch(()=>{})}catch{}}
function duelLayout(){
 document.body.classList.toggle('pk',!!match.pk)
 $('aim').hidden=!match.pk
 for(const id of ['map','tips','pointer'])$(id).hidden=!!match.pk
 $('kicklog').hidden=!match.pk
 if(match.pk)$('netRole').hidden=true
}
function play(pk=false,teams=null,config=null,inCup=false,rivalTactic=null){
 coach.reset();$('coach').hidden=true
 prep=null;cupMatch=inCup===true;leagueMatch=inCup==='league';replay.clear()
 try{sound??=new AudioContext();sound.resume().catch(()=>{})}catch{}
 const selection=config?config.ids.map(([id,no])=>({...def[id],no})):roster
 // Online, the host sends both formations with the kick-off.
 const tactics=config?config.tactics:[{...tactic},rivalTactic]
 const skill=opts.skill||level.at,settings=config?{...opts,skill,weather:config.weather,seconds:config.seconds,tactics}:{...opts,skill,tactics}
 match=teams?new SharedMatch(selection,settings,fx,teams):new Match(roster,cupMatch?cupSettings(cup,settings):leagueMatch?season.leagueSettings(league,settings):settings,fx)
 match.picks=match.sets=true
 duo=null;if(inCup==='duo')seat()
 document.body.classList.toggle('duo',!!duo);document.body.classList.toggle('coop',!!duo&&!pair[1])
 match.live=!!teams&&!duo
 match.follows=!opts.skill&&!teams&&!pk
 $('rival').textContent=match.rival.short
 if(config){match.celebrations=config.celebrations;match.gifts=config.gifts}
 if(teams)match.active=match.humans[duo?0:online.room.seat].p
 $('netRole').hidden=!teams
 if(!teams||duo)labels.forEach(el=>{el.hidden=true;el.textContent=''})
 if(pk===true)setupPK(match)
 duelLayout()
 if(!draw){try{draw=view($('field'),match.p,def)}catch(e){console.warn(e);draw=flatView()}}
 draw.players?.(match.p)
 $('home').hidden=true;$('hud').hidden=false;before='pause';ttl=0;goal=false;resume()
 stadium.begin(match,{round:cupMatch?cup.round:null})
 if(opts.walk&&(!teams||duo)&&pk!==true&&!matchMedia('(prefers-reduced-motion:reduce)').matches){film.open(match,!walked||!!inCup&&!duo);walked=true;captions();return}
 paint(2);beep(1990,1640,.35,.035)
}
// Words over the scenes before and after the match.
function captions(){
 const el=$('film'),name=film.playing?film.name:''
 if(el.dataset.shot===name)return
 el.dataset.shot=name;el.hidden=!name
 document.body.classList.toggle('film',!!name)
 if(!name)return
 const skip='<em>'+(navigator.maxTouchPoints?'Touche l’écran':'Appuie sur une touche')+' pour passer</em>'
 const title=cupMatch?'Coupe &nbsp; / &nbsp; '+rounds[cup.round].name:leagueMatch?'Championnat &nbsp; / &nbsp; '+dayName(league.results.length):'Match amical &nbsp; / &nbsp; Saison 26–27'
 const [a,b]=match.stats
 el.innerHTML=(name==='street'?'':name==='stadium'?'<div class="title"><small>'+title+'</small><strong>Sanserif FC</strong><i>contre</i><strong>'+match.rival.name+'</strong></div>'
  :name==='tunnel'?'<div class="title low"><small>'+title+'</small><strong>L’entrée des équipes</strong></div>'
  :lines[name]?lineCaption(name)
  :scenes[name]?galaCaption(name)
  :'<div class="title low"><small>'+(name==='half'?'Mi-temps':'Coup de sifflet final')+'</small><strong>Sanserif FC &nbsp;'+a.goals+' − '+b.goals+'&nbsp; '+match.rival.name+'</strong></div>')+skip
}
// The names under the presented players, in the colours of their team.
function lineCaption(name){
 const {title,side=0}=lines[name],cast=cards(match,name,innerWidth/innerHeight),team=side?match.rival.name:'Sanserif FC'
 const late=c=>'animation-delay:'+c.at.toFixed(2)+'s'
 const head='<i class="wipe'+(side?' away':'')+'" style="--rival:#'+match.rival.shirt.toString(16).padStart(6,'0')+'"></i><div class="lines'+(side?' away':'')+'"><small>'+team+' &nbsp; · &nbsp; '+match.shapes[side]+'</small>'+(title?'<strong>'+title+'</strong>':'')+'</div>'
 if(side)return head+'<div class="names">'+cast.map(({p})=>p).sort((a,b)=>a.slot-b.slot).map(p=>'<span><b>'+p.no+'</b>'+p.name+'</span>').join('')+'</div>'
 if(cast.length===1){const [c]=cast;return head+'<div class="solo" style="'+late(c)+'"><b>'+c.p.no+'</b><span>'+(def[c.p.id]?.full||c.p.name)+'</span></div>'}
 return head+cast.map(c=>'<div class="mark" style="left:'+c.left.toFixed(1)+'%;'+late(c)+'"><b>'+c.p.no+'</b><span>'+c.p.name+'<small>'+c.p.post.pos+'</small></span></div>').join('')
}
// Words over the trophy ceremony.
function galaCaption(name){
 const {second,captain}=film.who,low=(small,strong)=>'<div class="title low"><small>'+small+'</small><strong>'+strong+'</strong></div>'
 if(name==='honours')return low('Coupe &nbsp; / &nbsp; Finale','Haie d’honneur pour les champions')
 if(name==='cup')return low('Le trophée','À toi, '+(def[captain.id]?.full||captain.name))
 if(name==='share')return low(best(match)?.id===second.id?'Homme de la finale':'À son tour',def[second.id]?.full||second.name)
 if(name==='lift')return '<div class="champions" style="animation-delay:'+(scenes.lift.at+.15)+'s"><small>Vainqueur de la coupe</small><strong>Champions !</strong></div>'
 const road=match.road||[]
 return '<i class="flash"></i><div class="road"><small>Sanserif FC &nbsp; · &nbsp; '+label(cup.titles,'coupe gagnée','coupes gagnées')+'</small>'+road.map((r,i)=>'<span><b>'+rounds[i].name+'</b>'+rivals[rounds[i].rival].name+'<em>'+scoreText(r)+'</em></span>').join('')+'</div>'
}
function skipFilm(){if(!film.playing)return false;film.stop();endFilm();return true}
function endFilm(){
 captions()
 if(match.over||match.interval)return pause()
 resetKeys();paint(2);beep(1990,1640,.35,.035)
}
function breather(){rested=match;film.rest(match);captions()}
// The last picture of a match. Without a winner of ours it stays sober.
const crowned=()=>cupMatch&&!!match?.over&&(match.recorded?match.recorded.state==='champion':cup.round===rounds.length-1&&won(finalScore(match)))
// The cup is won: podium, trophy and team picture. After a shoot-out, or when
// it is watched again, it starts at once.
function crown(again=false){
 closed=match;recordCup()
 const star=best(match),field=match.teams[0].filter(p=>!p.off),captain=captainOf(match),of=id=>field.find(p=>p.id===id&&p!==captain)
 const second=of(star?.id)||topScorers({scorers:match.recorded.scorers}).map(s=>of(s.id)).find(Boolean)
 film.crown(match,field.find(p=>p.slot&&p.id===star?.id)||field.at(-1),second,again||!!match.pk);moment='';captions()
}
let moment=''
// Sounds that belong to a scene of the ceremony, each once.
function applaud(){
 if(film.kind!=='crown'||!scenes[film.name])return
 const now=film.name==='lift'?film.clock>=scenes.lift.at?'burst':'':film.name
 if(!now||now===moment)return
 moment=now;stadium.ceremony(now,anthem.chosen)
 if(now==='burst'){shake('goal');if(opts.sound)anthem.play(sound,goalDelay)}
}
function finale(){
 closed=match
 const [a,b]=match.stats,star=best(match),field=match.teams[0].filter(p=>p.slot&&!p.off)
 const hero=field.find(p=>p.id===star?.id)||field.at(-1)
 film.close(match,a.goals>b.goals,hero);captions()
}
function playFilm(dt){
 $('pointer').hidden=$('receiver').hidden=$('coach').hidden=true
 const going=film.step(match,dt,innerWidth/innerHeight,(scene,ball,active,fresh)=>draw(ball,active,fresh?2:dt,1,labels,scene))
 document.body.classList.toggle('celebrate',going&&!!draw.celebration)
 if(going){captions();applaud()}else endFilm()
}
const meter=gauge($('power'))
function resetKeys(){duo?.clear();meter.cancel();keys.clear();letGo();touch.clear();ball=null;returnPlayer=null;nod=null;latched=0}
const down=(...ks)=>ks.some(k=>keys.has(k))
let axes=[0,0],was=[],flicked=false,controller=false,playstation=false
 for(let el of document.querySelectorAll('#aim button')){
  const key='target'+el.dataset.dir+el.dataset.high
  el.onpointerdown=e=>{
   e.preventDefault()
   if(!match?.pk||state!=='game'||match.pk.stage!=='aim')return
   el.setPointerCapture(e.pointerId)
   const target=[+el.dataset.dir,el.dataset.high==='1']
   if(match.pk.turn%2)pick(match,...target)
   else meter.start(key,'Penalty',match,target)
  }
  el.onpointerup=()=>release(key)
  el.onpointercancel=el.onlostpointercapture=()=>meter.abort(key)
 }
 function pollPad(){
 const pad=readPad(),on=pad.pressed
 axes=pad.axes
 const push=Math.hypot(...pad.flick)
 if(push>.62&&!flicked){flicked=true;if(state==='game'&&!duo)flickStick(world(...pad.flick))}
 else if(push<.35)flicked=false
 controller=!!pad.id;playstation=pad.ps
 for(let [i,key] of [[0,'Space'],[1,'KeyX'],[2,'KeyV'],[3,'KeyC'],[7,'ShiftRight'],[9,'Escape'],[8,'KeyF'],[4,'KeyE'],[5,'KeyR'],[6,'KeyG'],[11,'Skill']]){
 if(on(i)&&!was[i]){
 if(key==='Escape'){if(state==='netpause'&&online.host)online.continueGame();else if(state==='game')pause();else if(state==='pause'&&!match.over&&!match.interval)resume()}
 else if(state==='game'){if(!skipFilm())hit(key)}
 else if(i===0&&state==='home')$('cup').click()
 else if(i===0&&state==='netpause'&&online.host)online.continueGame()
 else if(i===0&&state==='online'&&$('startNet')&&!$('startNet').disabled)$('startNet').click()
 else if(i===0&&(state==='pause'||state==='cup'||state==='roster'&&prep))$('cont').click()
 else if(i===2&&state==='pause'&&$('volume'))toggleSound()
 }else if(!on(i)&&was[i]){if(controller)release(key);else{keys.delete(key);meter.abort(key)}}
 was[i]=on(i)
 }
 // The arrows of the controller set the volume in the pause menu.
 for(const [i,step] of [[14,-10],[15,10]]){
  if(on(i)&&!was[i]&&state==='pause'&&$('volume'))changeSound(shown(opts)+step)
  was[i]=on(i)
 }
 }
 function move(){
 let x=+down('ArrowRight','KeyD')-down('ArrowLeft','KeyA')+joy[0]+axes[0],z=+down('ArrowDown','KeyS')-down('ArrowUp','KeyW')+joy[1]+axes[1]
 return world(x,z)
}
// Screen directions to pitch directions, for the camera in use.
function world(x,z){
 // Keep how far a stick is pushed, for walking. Keys always run.
 const d=Math.max(1,Math.hypot(x,z)),dir=match.dir(match.active.side)
 return (opts.zoom===2||match.free?.direct)&&!match.pk&&!match.cheer?[-dir*z/d,dir*x/d]:[x/d,z/d]
}
// R1 or R picks the first variation, L1 or E the second, both the third.
const pads=()=>+down('KeyR')+2*down('KeyE')
const chosen=key=>touch.mod(key)||pads()||latched
let latched=0
// The dribble button: a tap is a stepover, a direction picks the move, and
// holding it shields the ball.
const steps={ArrowRight:[1,0],KeyD:[1,0],ArrowLeft:[-1,0],KeyA:[-1,0],ArrowDown:[0,1],KeyS:[0,1],ArrowUp:[0,-1],KeyW:[0,-1]}
let ball=null
// When the finger or key moved, even if a slow frame handled it late.
const stamp=()=>window.event?.timeStamp||performance.now()
const carrying=()=>!!match&&!match.pk&&!match.throwIn&&!match.delay&&match.owner===match.active&&(!!match.active.slot||!match.wait)
// Holding this without the ball sends the own goalkeeper out.
const awaiting=()=>!!match&&!match.pk&&!match.delay&&!match.throwIn&&receiving(match,match.active)
const guarding=()=>!!match&&!match.pk&&(match.owner||match.last)?.side!==match.active.side
const shielding=()=>down('KeyG')&&(!carrying()||!!ball&&performance.now()-ball.at>230)
const pressing=()=>(shielding()?2:down('KeyC')?1:0)+(down('KeyE')&&guarding()?4:0)
// The right stick dribbles with the ball. Without it, it points at the player to
// take over.
function flickStick(aim){
 if(carrying())return dribble(aim)
 if(match.delay||match.interval||match.over||match.pk||match.throwIn||replay.playing)return
 execute('Switch',.5,0,aim)
}
// A tap on L1 or E alone sends a team-mate on a run.
let nod=null,returnPlayer=null
function dribble(aim){
 if(state!=='game'||!carrying())return
 const close=down('KeyG')&&!!ball&&stamp()-ball.at>300
 if(ball)ball.used=true
 execute('Skill',.5,+close,aim)
}
function hit(k){
 if(replay.playing){replay.stop();return}
 if(duo&&state==='game')return
 keys.add(k)
 if(k==='KeyB'&&state==='game'&&!match.pk&&!match.cheer?.on){
  opts.zoom=opts.zoom===.55?1:.55;ttl=1.3;goal=false
  toast=opts.zoom===.55?'Bord de terrain · B pour revenir':'Caméra TV'
  return
 }
 if(k==='KeyF'&&state==='game'&&!match.pk){opts.zoom=opts.zoom===2?1:2;ttl=1.5;goal=false;toast=opts.zoom===2?'Caméra terrain · ↑ pour attaquer':match.dir(match.active.side)<0?'Caméra TV · ← pour attaquer':'Caméra TV · → pour attaquer';return}
 if(state==='game'&&match.cheer?.on){const style=cheerFor(k,pads()||cheerPage);if(style!==undefined)celebrateWith(style);return}
 if(state!=='game'||match.delay||match.interval||match.over)return
 if(match.pk){
  if(match.pk.stage==='aim'&&['Space','KeyX','Enter'].includes(k)){
   if(match.pk.turn%2)pick(match,Math.sign(move()[0]),move()[1]<-.3)
   else meter.start(k,'Penalty',match)
  }
  return
 }
 returnPlayer=k==='KeyE'&&awaiting()&&!meter.key?match.active:null
 nod=k==='KeyE'&&(carrying()||returnPlayer)&&!meter.key?stamp():null
 const label={Space:'Passe',KeyX:shoots(match,match.active)?'Frappe':'Relance',KeyC:'Profondeur',KeyV:'Lob'}[k]
 if(!match.throwIn){
  if(k==='KeyG'&&carrying()&&match.active.grip)return execute('Skill',.5)
  if(k==='KeyG'){ball=carrying()||awaiting()?{at:stamp(),used:false,waiting:awaiting()?match.active:null}:null;return}
  if(k==='Skill')return dribble([0,0])
  if(steps[k]&&down('KeyG'))return dribble(world(...steps[k]))
  // Shoot, then pass: a fake shot.
  if(k==='Space'&&meter.key==='KeyX'&&match.active.slot){meter.cancel();return execute('Feint')}
 }
 if(!label)return
 if(match.throwIn){
  if(match.active===match.owner&&!match.throwIn.target)meter.start(k,k==='Space'?'Touche':'Touche longue',match)
  return
 }
 if(match.owner===match.active||match.active.slot&&match.travel?.kind==='pass'&&match.travel.target===match.active){latched=pads();meter.start(k,label,match)}
 else execute(k)
}
// The celebration of this goal, picked while the scorer runs.
let cheerPage=0
const cheering=()=>!!match?.cheer&&(online.playing?match.humans[online.room.seat].side:duo?match.cheer.p.side:0)===match.cheer.p.side
function celebrateWith(style){
 if(!cheering())return
 if(online.playing)online.send('Cheer',move(),false,false,.55,style)
 else pickCheer(match,style)
}
function cheerCard(m){
 const el=$('cheer'),c=m.cheer,picked=!!c&&!c.on&&c.style!==null
 el.hidden=!c||!(c.on&&c.ran>=deaf)&&!picked||!!draw.celebration||!cheering()
 document.body.classList.toggle('cheer',!!c&&!draw.celebration)
 if(!c){cheerPage=0;return}
 if(el.hidden)return
 const device=controller?playstation?'ps':'xbox':touching?'touch':'keys',ps=device==='ps'
 const held=pads()||cheerPage,page=picked?Math.max(0,pages.findIndex(q=>q.includes(c.style))):held
 // Two people on one keyboard each have their own keys: they read the place.
 const plain=touching&&!controller||!!duo&&!controller
 const html=pages[page].map((style,i)=>'<button data-style="'+style+'"'+(style===c.style?' class="on"':'')+'>'+(plain?'':'<kbd>'+keyName(device,['pass','shot','lob','through'][i])+'</kbd>')+'<span>'+styles.get(style)+'</span></button>').join('')
 const four=el.children[1],more=el.children[2]
 if(four.now!==html){four.now=html;four.innerHTML=html}
 const text=plain?'D’autres ›':'<kbd>'+(ps?'R1':device==='xbox'?'RB':'R')+'</kbd><kbd>'+(ps?'L1':device==='xbox'?'LB':'E')+'</kbd> maintenu : d’autres'
 if(more.now!==text){more.now=text;more.innerHTML=text}
 el.lastElementChild.firstChild.style.transform='scaleX('+(picked?0:1-c.ran/freeRun).toFixed(3)+')'
}
$('cheer').addEventListener('pointerdown',e=>{
 const b=e.target.closest('button');if(!b)return
 e.preventDefault();e.stopPropagation()
 if(b.dataset.style)celebrateWith(+b.dataset.style);else cheerPage=(cheerPage+1)%pages.length
})
function execute(k,q,mod=0,aim=[0,0],player){
 if(opts.helpMode===2&&!online.playing&&!match.pk)coach.press(k,match.owner===match.active)
 if(online.playing)online.send(k,move(),sprinting(),pressing(),q,mod,aim,player)
 else match.action(k,move(),q,mod,aim)
}
function release(key){
 keys.delete(key)
 if(state!=='game')return
 if(key==='KeyE'&&nod!==null){
  if(stamp()-nod<260&&!meter.key){
   if(returnPlayer){if(awaiting()&&match.active===returnPlayer)execute('Switch',.5,0,move())}
   else if(carrying())execute('Run')
  }
  returnPlayer=null
  nod=null;return
 }
 if(key==='KeyG'){
  const tap=ball&&!ball.used&&stamp()-ball.at<230
  if(tap&&ball.waiting){if(awaiting()&&match.active===ball.waiting&&!meter.key)execute('Leave')}
  else if(tap)dribble([0,0])
  ball=null;return
 }
 const mod=match.pk||match.throwIn?0:chosen(key)
 const shot=meter.release(key,match)
 if(!shot)return
 if(match.pk)pick(match,...(shot.target||[Math.sign(move()[0]),move()[1]<-.3]),shot.q)
 else if(mod===4)execute('Feint')
 else execute(key,shot.q,mod,undefined,shot.player)
}
window.addEventListener('keydown',e=>{
 if(e.repeat)return
 // By letter, not by place: M sits elsewhere on a French keyboard.
 if(e.key?.toLowerCase()==='m'&&!e.metaKey&&!e.ctrlKey&&!e.altKey&&!e.target.matches?.('input:not([type=range]),textarea,select')){toggleSound();return}
 if(e.code==='Escape'){if(state==='studio')return $('back').click();if(state==='online')return online.leave();if(state==='netpause'){if(online.host)online.continueGame();return}if(state==='profile'){return backFromCard()}if(state==='roster'&&prep)return prep.back();if(state==='game'){if(replay.playing)replay.stop();else pause()}else if(state==='pause'&&!match.interval&&!match.over)resume();else if(state!=='pause'&&state!=='home'){match?.lineup();close()}return}
 if(state==='game'){e.preventDefault();if(skipFilm()&&!/^(Arrow|Key[WASDZQ]$)/.test(e.code))return;if(duo&&!replay.playing){duo.key(match,e.code,true);return}hit(e.code)}
})
window.addEventListener('keyup',e=>{if(duo&&state==='game')duo.key(match,e.code,false);release(e.code)})
window.addEventListener('blur',()=>{resetKeys();if(state==='game'){if(online.playing)online.send(null,[0,0],false,false);else pause()}})
document.addEventListener('visibilitychange',()=>{if(document.hidden&&state==='game'){if(online.playing)online.halt();else pause()}})
const touch=thumbs($('pad'),$('petals'),{
 // The sprint button dribbles while you have the ball; the stick still sprints.
 key:key=>key!=='ShiftLeft'||!match?key:carrying()||awaiting()?'KeyG':guarding()?'KeyE':key,
 // Variations exist only for the player on the ball.
 slides:key=>key==='KeyG'?'skill':['Space','KeyX','KeyC','KeyV'].includes(key)&&carrying()&&(key==='KeyX'?'shot':'pass'),
 name:(key,mod)=>mod===4?'Feinte':moveLabel(match,match.active,key,mod),
 hit,release,skill:(x,z)=>{
  if(awaiting()&&ball?.waiting){ball.used=true;execute('Switch',.5,0,world(x,z))}
  else dribble(world(x,z))
 },
 abort:key=>{meter.abort(key);keys.delete(key);if(key==='KeyG')ball=null}
})
// The stick appears under the thumb, anywhere on the left of the screen.
// Reaching its edge sprints, so the other thumb stays free to pass and shoot.
const stick=$('stick'),zone=$('stickZone')
let origin=null,edge=false
function steer(e){
 const x=e.clientX-origin[0],z=e.clientY-origin[1],d=Math.hypot(x,z),reach=origin[2]
 const full=Math.max(d,reach)
 joy=d<9?[0,0]:[x/full,z/full]
 edge=d>reach*(edge?.72:.86)
 stick.classList.toggle('sprint',edge)
 const k=Math.min(1,d/reach)*34/(d||1)
 $('nub').style.transform='translate('+x*k+'px,'+z*k+'px)'
}
function letGo(){joy=[0,0];edge=false;origin=null;stick.classList.remove('sprint');stick.style.translate='';$('nub').style.transform=''}
zone.onpointerdown=e=>{
 if(replay.playing){replay.stop();return}
 if(origin)return
 e.preventDefault();zone.setPointerCapture(e.pointerId)
 const r=stick.getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height/2,half=r.width/2
 // Keep the whole ring on screen when the thumb lands near an edge.
 const x=Math.max(half+4,Math.min(innerWidth-half-4,e.clientX)),y=Math.max(half+4,Math.min(innerHeight-half-4,e.clientY))
 stick.style.translate=(x-cx)+'px '+(y-cy)+'px'
 origin=[x,y,half];steer(e)
}
zone.onpointermove=e=>{if(origin&&zone.hasPointerCapture(e.pointerId))steer(e)}
zone.onlostpointercapture=letGo
const sprinting=()=>edge||down('ShiftLeft','ShiftRight')
if(document.fullscreenEnabled&&matchMedia('(pointer:coarse)').matches){
 $('full').hidden=false
 $('full').onclick=()=>{const p=document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen({navigationUI:'hide'});p?.catch?.(()=>{})}
}
bind('two',showDuo);bind('play',()=>{before='home';beforeMatch()});bind('cup',showCup);bind('league',showLeague);$('field').addEventListener('pointerdown',()=>{if(replay.playing)replay.stop();skipFilm()});bind('penalty',()=>{drawTeam();play(true)});bind('options',()=>{before='home';setup()});bind('roster',()=>{before='home';prep=null;base=null;sel=-1;showRoster()});bind('guide',()=>{before='home';guide()});bind('pause',pause)
$('sound').innerHTML=speakerIcon;bind('sound',()=>{unlock();toggleSound();$('sound').blur()});applySound()
function flatView(){
 let cv=document.createElement('canvas'),c=cv.getContext('2d');$('field').replaceChildren(cv)
 function render(b,a,dt,zoom){
 const w=innerWidth,h=innerHeight,turn=zoom===2&&!match.pk,dir=match.dir(a.side)
 if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h}
 const s=turn?Math.min(h/112,w/77):Math.min(w/112,h/77)
 const X=x=>(turn?h:w)/2+s*x,Z=z=>(turn?w:h)/2+s*z
 render.project=p=>turn?[w/2+dir*s*p.z,h/2-dir*s*p.x-16]:[X(p.x),Z(p.z)-16]
 c.fillStyle='#13302f';c.fillRect(0,0,w,h)
 if(turn){c.translate(w/2,h/2);c.rotate(-dir*Math.PI/2);c.translate(-h/2,-w/2)}
 for(let i=0;i<20;i++){c.fillStyle=i%2?'#378954':'#35804b';c.fillRect(X(-52.5+i*5.25),Z(-34),5.25*s+1,68*s)}
 c.strokeStyle='#fff';c.strokeRect(X(-52.5),Z(-34),105*s,68*s);c.strokeRect(X(0),Z(-34),.01,68*s)
 function dot(x,y,r,col){c.beginPath();c.arc(X(x),Z(y),r,0,Math.PI*2);c.fillStyle=col;c.fill();c.stroke()}
 dot(0,0,9.15*s,'transparent')
 for(let k of [-1,1]){c.strokeRect(X(k*52.5),Z(-20),-16.5*s*k,40*s);c.strokeRect(X(k*52.5),Z(-3.66),2*s*k,7.32*s)}
 if(turn)c.resetTransform()
 for(let p of match.p){let [x,y]=render.project(p);y+=16
 c.beginPath();c.arc(x,y,Math.max(7,s*.96),0,Math.PI*2);c.fillStyle=p===a?'#ffd578':p.side?'#d33246':'#102345';c.fill();c.stroke()
 c.font='bold 10px Arial';c.fillStyle=p===a?'#071223':'#fff';c.textAlign='center';c.fillText(p.no,x,y+3)}
 let [x,y]=render.project(b)
 c.beginPath();c.arc(x,y+16,4,0,Math.PI*2);c.fillStyle='#fff';c.fill()
 return render.project(a)}
 return render
}
const labels=Array.from({length:11},()=>{let a=document.createElement('div');a.className='mate';$('hud').prepend(a);return a})
const plan=radar($('map'))
let covers=null,looked=0,mapLayout='',fadeFor=0
function mini(dt,to){
 const el=$('map'),upright=opts.zoom===2&&!duo
 el.classList.toggle('sideline',opts.zoom===.55);el.classList.toggle('up',upright);el.classList.toggle('big',opts.radar===2);el.classList.toggle('none',!opts.radar)
 if(!opts.radar)return
 plan.draw(match,{to,upright,dt})
 // Let a pass target or a defender show through the map as well.
 const layout=innerWidth+' '+innerHeight+' '+opts.zoom+' '+upright+' '+opts.radar
 if(!covers||layout!==mapLayout||(looked-=dt)<0){
  looked=.5;mapLayout=layout;covers=el.getBoundingClientRect()
 }
 if(!duo&&(coversPlayer(covers,activeMarker)||coversPlayer(covers,targetMarker)))fadeFor=.25
 else fadeFor=Math.max(0,fadeFor-dt)
 el.classList.toggle('thin',fadeFor>0)
}
function paintReplay(dt){
 document.body.classList.add('replay');document.body.classList.remove('cheer');$('cheer').hidden=true
 replay.step(match,dt,(scene,scorer,fresh)=>draw(match.b,scorer,fresh?2:dt,2,labels,scene))
 $('pointer').hidden=true
 if(replay.proof){
  const {who,gap,than}=verdictText(replay.proof),frozen=replay.frozen
  $('notice').className='var'
  put('notice','<div class="proof"><b>Hors-jeu</b><p>'+(frozen?'<i class="att"></i>'+who+' <strong>'+gap+'</strong> '+(/^la /.test(than)?'au-delà de ':'devant ')+'<i class="def"></i>'+than:'Au départ du ballon…')+'</p></div>')
  return
 }
 $('notice').className='';put('notice','<span>◀◀ &nbsp; Ralenti &nbsp; · &nbsp; '+(navigator.maxTouchPoints?'Touche l’écran':'Appuie sur une touche')+' pour passer</span>')
}
// Who gets the ball next: the mate a pass would reach now, for the button held
// or else for the short pass, and then whoever it is on its way to.
const passKeys=['Space','KeyC','KeyV']
function nextUp(m,a){
 if(duo||m.delay||m.pk)return null
 if(m.throwIn)return m.owner===a?m.throwIn.target||m.throwAim:null
 const t=m.travel
 if(!m.owner)return t?.target?.side===a.side&&t.target!==a?t.target:null
 if(m.owner!==a||meter.key==='KeyX'&&a.slot)return null
 const key=passKeys.includes(meter.key)?meter.key:'Space'
 // The same direction as the kick itself, however far the stick is pushed.
 return m.receiver(a,key,heading(move()),chosen(key),meter.key===key?a.windup:undefined)||null
}
// Above the pitch: that mate, or which defender the Change button would pick.
let targetMarker,activeMarker
function mark(m,a,up){
 const el=$('receiver'),to=m.owner===a&&!m.throwIn?up:null,next=!to&&m.owner&&m.owner.side!==a.side&&!m.delay&&m.relief()
 const pos=(to||next)&&draw.project?.(to||next)
 targetMarker=pos
 el.hidden=!pos
 if(!pos)return
 // Red while a pass to them would be offside, quiet until a button is held.
 el.className=to?(beyond(m,to)?'to ahead':'to')+(passKeys.includes(meter.key)?'':' soft'):'next'
 const name=to?to.tale?.short||to.name:''
 if(el.textContent!==name)el.textContent=name
 el.style.transform='translate('+pos[0]+'px,'+pos[1]+'px) translate(-50%,-135%)'
}
// Measure once per message or viewport change, never once per player per frame.
let coachBounds,coachLayout,coachHold=0
function teach(dt){
 const el=$('coach'),tip=opts.helpMode!==2||online.playing||duo||match.pk?null:coach.tick(match,dt,{move:move(),run:sprinting(),press:pressing()&3,out:pressing()>3,pad:controller,touch:touching&&!controller})
 if(!tip||ttl>0||draw.celebration){
  if(!el.hidden)el.hidden=true
  coachBounds=null;coachHold=0
  return
 }
 const device=controller?playstation?'ps':'xbox':touching?'touch':'keys'
 el.classList.toggle('done',!!tip.done)
 const html='<kbd>'+(tip.done?'✓':keyName(device,tip.key))+'</kbd><span>'+(tip.done?'C’est ça !':tip.text)+'</span>'
 const layout=innerWidth+' '+innerHeight+' '+mapLayout+' '+html
 if(!coachBounds||layout!==coachLayout){
  el.hidden=false
  el.innerHTML=html
  coachLayout=layout
  coachBounds=el.getBoundingClientRect()
 }
 if(coversPlayer(coachBounds,activeMarker)||coversPlayer(coachBounds,targetMarker))coachHold=.24
 else coachHold=Math.max(0,coachHold-dt)
 const blocked=coachHold>0
 if(el.hidden!==blocked)el.hidden=blocked
}
const touching=matchMedia('(pointer:coarse)').matches
let memo={}
function put(id,s){if(memo[id]!==s){$(id).innerHTML=s;memo[id]=s}}
const duoWho=m=>{const i=m.humans.findIndex(h=>h.p===m.owner);return i<0?'':' · à J'+(i+1)}
const duoPrompt=m=>(m.restartName||(m.corner?'Corner':m.free?m.free.penalty?'Penalty':'Coup franc':m.owner?.slot===0?'Relance du gardien':'Coup d’envoi'))+duoWho(m)
function paint(dt){
 let m=match,a=m.active
 document.body.classList.remove('replay')
 m.throwAim=m.throwIn&&m.owner===a?(m.throwIn.target||targetFor(m,duo?m.humans[m.view||0].move:move(),down('KeyX','KeyC','KeyV')||a.windup>.73)):null
 activeMarker=draw(m.b,a,dt,duo&&opts.zoom===2?1:opts.zoom,labels,m)
 const [x,y]=activeMarker
 document.body.classList.toggle('celebrate',!!draw.celebration)
 cheerCard(m)
 if(goal&&m.delay&&!m.cheer?.on)ttl=Math.min(ttl,m.delay)
 let ptr=$('pointer');ptr.style.left=x+'px';ptr.style.top=y+'px';ptr.hidden=!!duo||draw.celebration||!!m.delay&&goal
 put('pointer','');
 if(!online.playing&&!m.pk){
  $('netRole').hidden=false
  put('netRole',(m.half===1?'1ʳᵉ':'2ᵉ')+' mi-temps · SFC '+(opts.zoom===2&&!duo?'↑':m.dir(0)>0?'→':'←'))
 }
 if(duo)labels.forEach((el,i)=>{
  const h=m.humans[i],s=duo.seats[i],pos=h&&!m.delay&&draw.project?.(h.p)
  el.hidden=!pos
  if(h)s.name?.((m.owner||m.last)?.side===h.side)
  if(!pos)return
  // Someone outside the picture keeps a label on its edge.
  const x=Math.max(20,Math.min(innerWidth-20,pos[0])),y=Math.max(96,Math.min(innerHeight-20,pos[1]))
  el.style.transform='translate('+x+'px,'+y+'px) translate(-50%,-100%)'
  el.style.background=i?h.side?'#a12035':'#8c5a10':'#1b4567'
  const html='J'+(i+1)+'<i style="width:'+Math.round(s.power(performance.now())*100)+'%"></i>'
  if(el.innerHTML!==html)el.innerHTML=html
 })
 if(online.playing){
 let r=online.room
 put('netRole','J'+(r.seat+1)+' · '+(a.side?'Rouges':'Bleus')+' '+(opts.zoom===2?'↑':m.dir(a.side)<0?'←':'→')+(r.rtt?' · '+r.rtt+' ms':''))
 labels.forEach((el,i)=>{
  let h=m.humans[i],pos=h&&!h.away&&i!==r.seat&&draw.project?.(h.p)
  el.hidden=!pos
  if(pos){el.style.transform='translate('+pos[0]+'px,'+pos[1]+'px) translate(-50%,-100%)';el.textContent='J'+(i+1);el.style.background=h.side?'#a12035':'#1b4567'}
 })
 }
 if(lastPlayer!==a.id||lastNo!==a.no||lastPos!==a.post){lastPlayer=a.id;lastNo=a.no;lastPos=a.post;updatePanel(a);$('control').insertAdjacentHTML('beforeend','<i id="breath" title="Souffle"><i></i></i>')}
 const air=Math.round(wind(a)*50)/50,lungs=$('breath');if(lungs.air!==air){lungs.air=air;lungs.firstChild.style.transform='scaleX('+air+')';lungs.classList.toggle('low',air<.35)}
 put('time',clockText(m));put('tally',m.stats[0].goals+' − '+m.stats[1].goals)
 if(m.pk){
 let d=m.pk,defending=d.turn%2===1
 ptr.hidden=true
 put('time','TAB')
 put('kicklog',d.scores.map((row,i)=>'<div>'+(i?m.rival.short:'SFC')+'  '+row.slice(-8).map(q=>q?'<b>●</b>':'<i>×</i>').join(' ')+Array(Math.max(0,5-row.length)).fill(' ○').join('')+'</div>').join(''))
 put('notice',d.stage==='aim'?'<span>'+(defending?'Gardien · Choisis où plonger':'Tir de '+a.name+' · Vise et maintiens pour doser')+'</span>':d.stage==='result'?'<span>'+d.msg+'</span>':'')
 $('aim').hidden=d.stage!=='aim';$('aim').classList.toggle('defend',defending)
 $('notice').className=''
 return}
 const act=m.owner===a&&a.skill?skills[a.skill.kind].name:a.shield?'Protection de balle':''
 $('trick').hidden=!act;if(act)put('trick',act)
 const loose=!m.delay&&!m.wait&&looseBall(m)
 const off=loose||(m.owner||m.last)?.side!==a.side
 const up=nextUp(m,a)
 if(!duo)mark(m,a,up)
 const taking=m.throwIn&&m.owner===a
 $('pad').classList.toggle('throwing',!!taking)
 const passKey=controller?(playstation?'✕':'A'):navigator.maxTouchPoints?'Courte':'Espace'
 const longKey=controller?(playstation?'□':'X'):navigator.maxTouchPoints?'Longue':'V'
 const throwHelp='Vise · Maintiens puis relâche<br>'+passKey+' &nbsp; Courte &nbsp; · &nbsp; '+longKey+' &nbsp; Longue'
 const pressKey=controller?(playstation?'△':'Y'):navigator.maxTouchPoints?'Presse':'C'
 const looseTip=loose?'Ballon libre · Maintiens '+pressKey+' pour le récupérer'+(firstOnLooseBall(m,a)?'<br>'+pressKey+' bref · Passe en profondeur':''):''
 const receiveTip=controller?'Stick droit · Orienter le passeur<br>'+(playstation?'L2':'LT')+' bref · Laisser filer':'Direction + E bref · Orienter le passeur<br>G bref · Laisser filer'
 if($('tips').hidden!==(opts.helpMode===0))$('tips').hidden=opts.helpMode===0
 if(opts.helpMode!==0)put('tips',taking?throwHelp:loose?looseTip:receiving(m,a)?receiveTip:controller?off?playstation?'✕ Changer · ○ Tacle · □ Glissé<br>△ Presse · L2 Contenir · R2 Sprint<br>Stick droit &nbsp; Choisir le joueur · L1 maintenu &nbsp; Gardien':'A &nbsp; Changer &nbsp; · &nbsp; B &nbsp; Tacle &nbsp; · &nbsp; X &nbsp; Glissé<br>Y &nbsp; Presse &nbsp; · &nbsp; LT &nbsp; Contenir &nbsp; · &nbsp; RT &nbsp; Sprint<br>Stick droit &nbsp; Choisir le joueur · LB maintenu &nbsp; Gardien':a===m.owner&&a.grip?playstation?'Stick &nbsp; Marcher avec le ballon<br>✕ Relance courte · □ Dégagement<br>L2 &nbsp; Poser le ballon au pied':'Stick &nbsp; Marcher avec le ballon<br>A &nbsp; Relance courte &nbsp; · &nbsp; X &nbsp; Dégagement<br>LT &nbsp; Poser le ballon au pied':playstation?'✕ Passe · ○ Tir · L1 Lancer un appel<br>□ Lob · △ Profondeur · R2 Sprint<br>R1 Enroulé, tendu · L1 Piqué, lobé · Stick droit Dribbles':'A &nbsp; Passe &nbsp; · &nbsp; B &nbsp; Tir &nbsp; · &nbsp; LB Lancer un appel<br>X &nbsp; Lob &nbsp; · &nbsp; Y &nbsp; Profondeur &nbsp; · &nbsp; RT &nbsp; Sprint<br>RB Enroulé, tendu · LB Piqué, lobé · Stick droit Dribbles':off?'Espace &nbsp; Changer &nbsp; · &nbsp; C &nbsp; Presser<br>V &nbsp; Glisser &nbsp; · &nbsp; X &nbsp; Tacler &nbsp; · &nbsp; Maj &nbsp; Sprint<br>G &nbsp; Contenir &nbsp; · &nbsp; E maintenu &nbsp; Faire sortir le gardien':a===m.owner&&a.grip?'Flèches &nbsp; Marcher avec le ballon<br>Espace &nbsp; Relance courte &nbsp; · &nbsp; V &nbsp; Dégagement<br>G &nbsp; Poser le ballon au pied':'Espace &nbsp; Passe &nbsp; · &nbsp; C &nbsp; Profondeur &nbsp; · &nbsp; E &nbsp; Appel<br>V &nbsp; Lob &nbsp; · &nbsp; X &nbsp; Tir &nbsp; · &nbsp; Maj &nbsp; Sprint<br>+ R &nbsp; Enroulé, tendu &nbsp; · &nbsp; + E &nbsp; Piqué, lobé<br>G &nbsp; Dribble &nbsp; · &nbsp; G + direction')
 let buttons=$('pad').children;(taking?['Longue','Sprint','Courte','Appel','Lob']:[off?'Tacle':'Tir',receiving(m,a)?'Filer':m.owner===a&&carrying()?a.grip?'Au pied':'Dribble':off?'Gardien':'Sprint',off?'Changer':'Passe',off?'Presse':'Appel',off?'Glissé':'Lob']).forEach((t,i)=>{if(buttons[i].textContent!==t)buttons[i].textContent=t})
 let txt=ttl>0?toast:m.wait?duo?duoPrompt(m):prompt(m,a):''
 if(m.throwIn){
  const side=m.owner.side?m.rival.name.slice(4):'Sanserif'
  txt=duo?'Touche · '+side+duoWho(m):taking?'Touche · Vise et relâche '+passKey+' ou '+longKey:'Touche · '+side+(a.side===m.owner.side?' · Démarque-toi':' · Marque un adversaire')
 }
 $('notice').className=goal&&ttl>0?'goal':'';put('notice',txt?'<span>'+txt+'</span>':'');mini(dt,up)
}
const online=lobby({modal,home,play:(teams,config,rivalTactic)=>play(false,teams,config,false,rivalTactic),
 tactic:side=>side?reds:tactic,
 compose:(side,changed,done)=>prepare({side,title:side?'Les Rouges &nbsp; / &nbsp; En ligne':'Sanserif FC &nbsp; / &nbsp; En ligne',cta:'C’est prêt',changed,go:done,back:done}),getMatch:()=>match,voice:unlock,
 refresh:cont=>{if(cont)resume()},
 clips:{row:clipRow,bind:()=>bindClips(online.showPause)},
 stop:()=>{stadium.tick(0);hush();paint(0);online.showPause()},
 progress:(kind,cue)=>fx(kind,({goal:'But !',throw:'Touche',restart:'Remise en jeu',post:'Sur le montant !',save:'Arrêt du gardien',clear:'Six mètres',foul:['Faute !','Faute ! · Carton jaune','Faute ! · Carton rouge','Penalty !','Penalty ! · Carton jaune','Penalty ! · Carton rouge','Hors-jeu !'][cue],added:'Temps additionnel : '+cue+' min'})[kind],cue),
 notify:msg=>{toast=msg;ttl=2.6;goal=false},
 clear:()=>{resetKeys();match?.humans?.forEach(h=>Object.assign(h,neutral()))}
})
bind('online',()=>online.menu())
bind('padState',()=>{before='home';guide()})
window.addEventListener('hashchange',()=>{
 if(!online.room&&online.invited&&(state==='home'||state==='online'))online.arrive()
})
// A friend's link starts connecting at once. Sound needs one tap or key first.
for(const type of ['pointerdown','keydown'])window.addEventListener(type,()=>{if(online.room||sound&&sound.state!=='running')unlock()},{capture:true,passive:true})
if(online.invited)online.arrive()
else if(location.hash==='#musique'){before='home';setup()}
else if(/^#atelier(-[0-9]+)?$/.test(location.hash)){
 fromCard='home';before='home'
 showAtelier(def.find(p=>p.no===Number(location.hash.slice(9)))?.id??13)
}
else if(location.hash==='#joueurs'||/^#visage-\d+$/.test(location.hash)){
 fromCard='home';before='home'
 showStudio(def.find(p=>p.no===Number(location.hash.slice(8)))?.id??2)
}
else if(location.hash==='#corps'){fromCard='home';before='home';showStudio(10);document.querySelector('[data-pose="4"]').click()}
function tick(t){
 pollPad()
 if(reel?.state==='running'){const dt=Math.max(0,(t-last)/1000);last=t;if(state==='clip'&&!document.hidden){reel.step(dt);const bar=$('modal').querySelector('.meter i');if(bar)bar.style.width=reel.progress*100+'%'}else{reel.cancel();if(state==='clip'){$('reelNote').textContent='Vidéo interrompue. Reviens en arrière pour recommencer.'}}}
 if(duo&&state==='game'&&!film.playing&&!replay.playing){duo.pads(match);if(duo.lost||duo.menu)pause()}
 if(state==='duo'){const html=seatCards(),el=$('seats');if(el.dataset.now!==html){el.dataset.now=html;el.innerHTML=html}}
 if(state==='game'&&film.playing){const dt=Math.max(0,Math.min(.095,(t-last)/1000));last=t;stadium.tick(dt);playFilm(dt);requestAnimationFrame(tick);return}
 if(state==='game'){meter.update(match);if(meter.key&&!match.pk&&!match.throwIn){const mod=chosen(meter.key);meter.rename(mod===4?'Feinte de frappe':moveLabel(match,match.active,meter.key,mod))}let dt=Math.max(0,Math.min(.095,(t-last)/1000));last=t;ttl-=dt;let n=Math.ceil(dt*90)
 if(!online.playing&&!match.pk){
  if(replay.challenged(match))replay.prove(match)
  if(replay.ready(match)){replay.start(match);keepGoal();if(!opts.replay)replay.stop()}
  if(replay.playing&&!replay.clock&&!replay.pass){if(!replay.proof&&!match.attackingSide(match.b.x))stadium.replay();ttl=0;goal=false}
  if(replay.playing){stadium.tick(dt);paintReplay(dt);requestAnimationFrame(tick);return}
 }
 if(online.playing){
  online.tick(t,dt,move(),sprinting(),pressing())
  if(!online.host&&state==='game')for(const p of match.p)breathe(p,dt)
  // The match itself never waits for a replay online.
  if(replay.playing&&(state!=='game'||!replay.proof&&match.restart?.type!=='goal'||replay.proof&&!match.delay))replay.stop()
  if(state==='game'){
   if(replay.challenged(match))replay.prove(match,true)
   if(replay.ready(match,true)){replay.start(match,true);keepGoal();if(!opts.replay)replay.stop()}
   if(replay.playing&&!replay.clock&&!replay.pass){if(!replay.proof&&!match.attackingSide(match.b.x))stadium.replay();ttl=0;goal=false}
   if(replay.playing){stadium.tick(dt);paintReplay(dt);requestAnimationFrame(tick);return}
   replay.record(match,t/1000)
  }
 }
 else for(let i=0;i<n;i++)if(match.pk)advancePK(match,dt/n);else if(duo){duo.step(match);match.onlineUpdate(dt/n);match.active=match.local}else{if(match.follows)balance(match,dt/n);match.update(dt/n,move(),sprinting(),pressing())}
 if(!online.playing&&!match.pk)replay.record(match)
 if(!match.pk)feelContacts()
 stadium.tick(dt);paint(dt);teach(dt);if(!online.playing&&(match.interval||match.over)){if(crowned()&&closed!==match&&!matchMedia('(prefers-reduced-motion:reduce)').matches)crown();else if(match.over&&!match.pk&&opts.walk&&closed!==match)finale();else if(match.interval&&opts.walk&&rested!==match)breather();else pause()}}
 requestAnimationFrame(tick)}
requestAnimationFrame(tick)

document.body.classList.remove('loading')
