import {stick} from './stick.js'
import {tales} from './tales.js'
import {traits} from './character.js'
// [action, keyboard, PlayStation, Xbox]
const groups=[
 ['Se déplacer',[
  ['Se déplacer et viser','Flèches · ZQSD / WASD','Stick gauche','Stick gauche'],
  ['Sprinter','Maj','R2','RT'],
  ['Changer de caméra','F','Create / Share','View'],
  ['Bord de terrain / TV','B','Réglages · Caméra','Réglages · Caméra'],
  ['Pause','Échap','Options','Menu'],
  ['Couper ou remettre le son','M','Pause, puis □','Pause, puis X'],
  ['Régler le volume','Menu pause ou Réglages','Pause, puis ← →','Pause, puis ← →']]],
 ['Passes et centres',[
  ['Orienter la course du passeur','Pendant la passe, direction + E bref','Stick droit','Stick droit'],
  ['Laisser filer le ballon','G bref à la réception','L2 bref','LT bref'],
  ['Passe au sol','Espace','✕','A'],
  ['Passe tendue','R + Espace','R1 + ✕','RB + A'],
  ['Une-deux','E + Espace','L1 + ✕','LB + A'],
  ['Passe en profondeur','C','△','Y'],
  ['Profondeur tendue','R + C','R1 + △','RB + Y'],
  ['Profondeur lobée','E + C','L1 + △','LB + Y'],
  ['Envoyer un coéquipier en profondeur','E, un appui bref','L1, un appui bref','LB, un appui bref'],
  ['Lob, ou centre depuis l’aile','V','□','X'],
  ['Lob ou centre tendu','R + V','R1 + □','RB + X'],
  ['Centre au sol','E + V','L1 + □','LB + X']]],
 ['Tirs',[
  ['Frappe','X','○','B'],
  ['Frappe enroulée','R + X','R1 + ○','RB + B'],
  ['Ballon piqué','E + X','L1 + ○','LB + B'],
  ['Frappe rasante','R + E + X','L1 + R1 + ○','LB + RB + B'],
  ['Reprise de volée ou tête','X avant le ballon','○ avant le ballon','B avant le ballon'],
  ['Feinte de frappe','X puis Espace','○ puis ✕','B puis A']]],
 ['Dribbles',[
  ['Passement de jambes','G','R3','RS'],
  ['Crochet : roulé de semelle, ou élastico en course','G + côté','Stick droit, côté','Stick droit, côté'],
  ['Râteau','G + arrière','Stick droit, arrière','Stick droit, arrière'],
  ['Coup du sombrero','G + avant','Stick droit, avant','Stick droit, avant'],
  ['Contrôle orienté','Direction avant de recevoir','Direction avant de recevoir','Direction avant de recevoir'],
  ['Protéger le ballon','G maintenu','L2 maintenu','LT maintenu'],
  ['Roulette','En protégeant : côté','L2 + stick droit, côté','LT + stick droit, côté'],
  ['Petit pont','En protégeant : avant','L2 + stick droit, avant','LT + stick droit, avant']]],
 ['Après un but, pendant la course du buteur',[
  ['Choisir une célébration','Espace · X · V · C','✕ · ○ · □ · △','A · B · X · Y'],
  ['D’autres célébrations','R, E ou les deux maintenus','R1, L1 ou les deux maintenus','RB, LB ou les deux maintenus'],
  ['Diriger le buteur','Flèches · ZQSD / WASD','Stick gauche','Stick gauche'],
  ['Célébration de sa fiche','Aucune touche','Aucune touche','Aucune touche']]],
 ['Défense',[
  ['Changer de joueur','Espace','✕','A'],
  ['Choisir le joueur par sa direction','Aucune touche','Stick droit','Stick droit'],
  ['Tacler debout','X','○','B'],
  ['Duel aérien : saute juste avant le ballon','X','○','B'],
  ['Épaule contre épaule : cours à côté du porteur','Pousse vers lui','Pousse vers lui','Pousse vers lui'],
  ['Tacle glissé','V','□','X'],
  ['Presser','C maintenu','△ maintenu','Y maintenu'],
  ['Contenir : recule face au porteur','G maintenu','L2 maintenu','LT maintenu'],
  ['Faire sortir ton gardien sur le ballon','E maintenu','L1 maintenu','LB maintenu']]],
 ['Gardien avec le ballon',[
  ['Marcher, et sortir de la surface','Flèches · ZQSD / WASD','Stick gauche','Stick gauche'],
  ['Relance courte','Espace','✕','A'],
  ['Dégagement','V','□','X'],
  ['Poser le ballon au pied','G','L2','LT']]]
]
const table=([title,rows])=>'<h3>'+title+'</h3><div class="keyGrid"><strong>Action</strong><strong>Clavier</strong><strong>PS4 / PS5</strong><strong>Xbox</strong>'+
 rows.flatMap(row=>row.map((s,i)=>i?'<kbd>'+s+'</kbd>':'<span>'+s+'</span>')).join('')+'</div>'
const card=(title,text)=>'<div><strong>'+title+'</strong><span>'+text+'</span></div>'
const cards=list=>'<div class="touchGrid">'+list.map(q=>card(...q)).join('')+'</div>'
const tricks=`<p class="mini"><b>Quand dribbler</b> · Attends que le défenseur se jette, puis lance ton geste. Un défenseur déjà lancé se fait prendre plus souvent. Le même geste répété marche de moins en moins, et un deuxième défenseur peut couvrir. Avant et côté se comprennent par rapport à la course de ton joueur.</p>
 <p class="mini"><b>Quel tir choisir</b> · Enroulée : la plus précise pour viser un coin. Rasante : au ras du sol, dans la surface. Piquée : quand le gardien sort. De loin, une frappe chargée à fond part vite mais passe souvent à côté ou au-dessus.</p>`
export const guideHTML=`
 <div class="bar"><div><small>Sanserif FC</small><h2>Commandes</h2></div><button id="back">Retour</button></div>
 <label class="line">Aide en match<select id="matchHelp"></select></label>
 <button id="lessons" class="lessons">Revoir les conseils pendant le match</button>
 <div class="touchGuide"><p>Le triangle doré indique ton joueur. Les boutons changent selon que ton équipe attaque ou défend.</p>
 <h3>Les bases</h3>`+cards([
 ['Pouce gauche','Pose-le n’importe où à gauche pour te déplacer et viser. Pousse jusqu’au bord du cercle pour sprinter.'],
 ['Passe · Tir · Lob · Appel','Maintiens plus longtemps pour plus de force, puis relâche.'],
 ['Glisse le pouce','Garde le bouton enfoncé et glisse hors du bouton pour changer de geste. Les choix s’affichent autour, puis relâche.'],
 ['Son','Le haut-parleur en haut à droite coupe ou remet le son. Le volume se règle dans la pause et dans les Réglages.'],
 ['Après un but','Touche la célébration de ton choix pendant que le buteur court.'],
 ['En défense','Changer de joueur, tacle debout, tacle glissé, sprint. Maintiens Presse pour aller chercher le ballon, et Gardien pour le faire sortir de son but.'],
 ['Ton gardien','Quand il a le ballon, dirige-le avec le pouce gauche. Au pied pose le ballon. Hors de la surface il joue comme les autres, sans les mains.']
 ])+'<h3>Passes et centres</h3>'+cards([
 ['Passe','← Tendue : plus rapide. ↑ Une-deux : le passeur part en profondeur.'],
 ['Appel','Passe devant un coureur. ← Tendue. ↑ Lobée, par-dessus la défense.'],
 ['Lob','Depuis l’aile, c’est un centre. ← Centre tendu. ↑ Centre au sol.']
 ])+'<h3>Tirs</h3>'+cards([
 ['Tir','← Enroulée, dans le coin. ↑ Piquée, par-dessus le gardien. ↓ Rasante. → Feinte de frappe.'],
 ['Volée et tête','Appuie sur Tir avant l’arrivée du ballon.']
 ])+'<h3>Dribbles</h3>'+cards([
 ['Dribble, un appui','Passement de jambes.'],
 ['Dribble, puis glisse','Sur le côté : crochet ou élastico. En arrière : râteau. Vers l’avant : coup du sombrero.'],
 ['Dribble maintenu','Protège le ballon avec le corps. Glisse ensuite sur le côté pour une roulette, vers l’avant pour un petit pont.']
 ])+tricks+`<h3>Touche</h3><p class="mini">Vise, puis choisis Courte ou Longue.</p>
 <h3>Passe à l’avance</h3><p class="mini">Maintiens la passe ou le tir pendant que le ballon arrive. Relâche avant la réception pour jouer en une touche avec la puissance choisie.</p>
 <h3>Fautes</h3><p class="mini">Un tacle glissé par derrière est presque toujours sifflé. Au coup franc, vise un côté et maintiens Tir. Glisse à gauche pour contourner le mur, vers le haut pour passer au-dessus. Deux cartons jaunes font un rouge.</p>
 <h3>Hors-jeu</h3><p class="mini">Le nom du receveur passe au rouge s’il est trop avancé : attends qu’il revienne, ou joue vers un autre. Chaque hors-jeu sifflé est revu au ralenti, avec les deux lignes.</p>
 <p class="mini">Le jeu marche dans les deux sens. Le mode paysage montre plus de terrain. Pour jouer en plein écran sur iPhone, ouvre le menu Partager de Safari puis « Sur l’écran d’accueil ».</p></div>
 <div class="keyGuide">
 <p>Le triangle doré indique ton joueur. Une touche fait le geste simple. Ajoute <b>R</b> (R1, RB) pour la version tendue ou enroulée, <b>E</b> (L1, LB) pour la version lobée ou piquée. Tu peux l’ajouter pendant que tu charges : le nom du geste s’affiche sur la jauge.</p>
 <p><b>Puissance</b> · Maintiens puis relâche pour passer ou tirer. La jauge atteint 100 % en 0,85 s. Un appui bref suffit pour une passe courte.</p>`+groups.map(table).join('')+tricks+`
 <p><b>Dribbles au clavier</b> · Garde G enfoncé et appuie sur une nouvelle direction. Le geste part tout de suite.</p>
 <p><b>Après la passe</b> · Pendant le trajet du ballon, indique au passeur où courir avec le stick droit ou une direction et un appui bref sur E. Si un ami contrôle le passeur, il choisit sa course.</p>
 <p><b>Laisser filer</b> · Sur une passe au sol, donne une impulsion sur G, L2 ou LT assez tôt pour t’écarter. Un joueur placé derrière toi peut reprendre le ballon. Sinon, poursuis ta course. Sur écran tactile, touche Filer pour laisser passer le ballon ou glisse depuis ce bouton pour orienter la course du passeur.</p>
 <p><b>Conduite</b> · Incline légèrement le stick pour garder le ballon près du pied. Relâche le sprint avant de tourner. Les frappes peuvent dévier sur un joueur ou le cadre du but.</p>
 <p><b>Touche</b> · Vise avec les flèches ou le stick. Maintiens puis relâche la passe (Espace, ✕ ou A) pour servir le joueur proche. Au-delà de 73 %, la touche devient longue. Utilise le lob (V, □ ou X) pour jouer long.</p>
 <p><b>Fautes</b> · Un tacle glissé par derrière est presque toujours sifflé. À portée de but, vise un côté et dose le tir (X, ○ ou B), avec R pour contourner le mur ou E pour passer au-dessus. Une faute dans la surface donne un penalty. Deux cartons jaunes font un rouge.</p>
 <p><b>Hors-jeu</b> · Le nom du receveur passe au rouge s’il est trop avancé : attends qu’il revienne, ou joue vers un autre. Chaque hors-jeu sifflé est revu au ralenti, avec les deux lignes. Pas de hors-jeu sur une touche, un corner ou une relance du gardien.</p>
 <p><b>En une touche</b> · Dose la passe ou la frappe pendant le trajet du ballon. Relâche avant le contrôle. Une interception annule le geste. Une étiquette verte montre qui recevra ta passe. En défense, le triangle blanc montre le joueur que tu vas prendre.</p>
 <p><b>Mini-carte</b> · Toi en jaune, ton équipe en ronds numérotés, l’adversaire en carrés. La ligne pointillée et le nom montrent qui recevra ta passe : change de direction pour choisir quelqu’un d’autre. Taille dans les Réglages.</p>
 <p><b>Appels de balle</b> · Repère la main levée et le cercle vert sur la mini-carte. Sans viser, joue court (Espace, ✕ ou A) ou en profondeur (C, △ ou Y) pour servir le coéquipier qui fait cet appel. Pour choisir un autre joueur, vise dans sa direction. Tu peux aussi demander l’appel toi-même : un appui bref sur E (L1, LB) envoie un coéquipier vers le but, de préférence dans la direction où tu cours. Attends qu’il parte, puis joue en profondeur.</p>
 <p><b>Corner et reprise</b> · Au corner, le lob (V, □ ou X) envoie un centre dans la surface. Appuie sur le tir (X, ○ ou B) avant l’arrivée du ballon pour reprendre de la tête ou de volée. Le même geste marche sur une passe ou un ballon repoussé.</p>
 <div class="pairbox"><small id="padInfo">Manette · en attente</small><p>Branche la manette en USB ou associe-la en Bluetooth dans les réglages de ton appareil. Sur PS4, manette éteinte, maintiens SHARE + PS jusqu’au clignotement puis sélectionne Wireless Controller. Reviens ici et appuie sur une touche pour tester.</p>
 <div id="testpad" aria-live="polite"></div></div>
 <p class="mini">En vue TV, les bleus attaquent à droite en première mi-temps, puis à gauche après la pause. Les rouges font l’inverse. En vue terrain, attaque vers le haut. Pour viser un tir, oriente ton déplacement vers le côté choisi.</p>
 <p class="mini">Tirs au but en solo · Sélectionne une cible à l’écran ou vise et valide avec Espace, ✕ ou A. Sans direction, tu vises le centre. Le gardien choisit gauche, centre ou droite.</p>
 <p class="mini">En ligne · Le numéro J1, J2, J3 ou J4 indique qui contrôle chaque joueur. Quand ton coéquipier a le ballon, démarque-toi. Espace change de joueur sans prendre celui d’un ami. Le gardien se place tout seul et se dirige quand il a le ballon. Pas de hors-jeu.</p></div>
 <h3>Le onze des contes</h3><p class="mini">Contre l’ordinateur, chaque adversaire a sa façon de jouer.</p>
 <div class="castGrid">${tales.map(t=>'<div><img alt="" src="portraits/'+t.key+'.webp"><div><strong>'+t.name+'</strong><span>'+traits[t.key].note+'</span></div></div>').join('')}</div>`

export function controller(){
 let pad
 try{pad=Array.from(navigator.getGamepads?.()||[]).find(g=>g?.connected!==false&&g?.mapping==='standard')}catch{}
 const pressed=i=>!!pad?.buttons[i]?.pressed
 const [sx,sz]=stick(pad?.axes[0],pad?.axes[1])
 const x=pressed(14)||pressed(15)?+pressed(15)-pressed(14):sx
 const z=pressed(12)||pressed(13)?+pressed(13)-pressed(12):sz
 const ps=!!pad&&/sony|054c|dualshock|dualsense|wireless controller|playstation/i.test(pad.id)
 const id=pad?(ps?'PlayStation':'Manette standard'):''
 // Right stick: one skill per flick, back to the centre before the next.
 const flick=[pad?.axes[2]||0,pad?.axes[3]||0]
 const actions=ps?['✕','○','□','△','L1','R1','L2','R2','Create','Options','R3']:['A','B','X','Y','LB','RB','LT','RT','View','Menu','RS']
 let held=[0,1,2,3,4,5,6,7,8,9,11].map((key,i)=>pressed(key)?actions[i]:'').filter(Boolean)
 if(Math.hypot(...flick)>.5)held.push('Stick droit')
 if(x||z)held.push([x<0?'←':x>0?'→':'',z<0?'↑':z>0?'↓':''].join(''))
 const set=(el,s)=>{const t=document.getElementById(el);if(t&&t.textContent!==s)t.textContent=s}
 document.getElementById('padState')?.classList.toggle('on',!!id)
 set('padState',id?id+' connectée':'Connecter une manette')
 set('padInfo',id?id+' connectée':'Manette · en attente')
 set('testpad',held.length?'Entrée détectée   '+held.join('  +  '):id?'Prête · essaie le stick ou un bouton':'Compatible avec les manettes standard reconnues par ton navigateur.')
 return {axes:[x,z],flick,pressed,id,ps}
}
