import {tales} from './tales.js'
import {traits} from './character.js'
const rows=[
 ['Se déplacer et viser','Flèches · ZQSD / WASD','Stick gauche','Stick gauche'],
 ['Sprinter','Maj','R2','RT'],
 ['Passer / changer de joueur','Espace','✕ Croix','A'],
 ['Tirer / tacler debout','X','○ Rond','B'],
 ['Passe lobée / tacle glissé','V','□ Carré','X'],
 ['Passe en profondeur / presser','C','△ Triangle','Y'],
 ['Changer de caméra','F','R1','RB'],
 ['Pause','Échap','Options','Menu']
]
export const guideHTML=`
 <div class="bar"><div><small>Sanserif FC</small><h2>Commandes</h2></div><button id="back">Retour</button></div>
 <div class="touchGuide"><p>Le triangle doré indique ton joueur. Les boutons changent selon que ton équipe attaque ou défend.</p>
 <div class="touchGrid">
 <div><strong>Pouce gauche</strong><span>Pose-le n’importe où à gauche pour te déplacer et viser. Pousse jusqu’au bord du cercle pour sprinter.</span></div>
 <div><strong>Passe · Changer</strong><span>Maintiens puis relâche pour doser la passe. En défense, change de joueur.</span></div>
 <div><strong>Tir · Tacle</strong><span>Maintiens plus longtemps pour frapper fort. Appuie avant l’arrivée du ballon pour reprendre de volée ou de la tête.</span></div>
 <div><strong>Lob · Glissé</strong><span>Ballon par-dessus la défense, ou centre au corner. En défense, tacle glissé.</span></div>
 <div><strong>Appel · Presse</strong><span>Passe en profondeur vers un coureur. En défense, maintiens pour presser.</span></div>
 <div><strong>Touche</strong><span>Vise, puis choisis Courte ou Longue.</span></div>
 </div><p class="mini">Le jeu marche dans les deux sens. Le mode paysage montre plus de terrain. Pour jouer en plein écran sur iPhone, ouvre le menu Partager de Safari puis « Sur l’écran d’accueil ».</p></div>
 <div class="keyGuide">
 <p>Le triangle doré indique ton joueur. La première action s’applique en attaque, la seconde en défense. Maintiens la touche pour presser ou sprinter.</p><p><b>Puissance</b> · Maintiens puis relâche pour passer ou tirer. La jauge atteint 100 % en 0,85 s. Un appui bref suffit pour une passe courte. Charge davantage pour frapper fort, allonger un lob ou lancer un appel en profondeur. Même principe sur manette, écran tactile et penalty.</p>
 <p><b>Touche</b> · Vise avec les flèches ou le stick. Maintiens puis relâche la passe (Espace, ✕ ou A) pour servir le joueur proche. Au-delà de 73 %, la touche devient longue. Utilise le lob (V, □ ou X) pour jouer long. Sur mobile, utilise Courte ou Longue.</p>
 <p><b>Appels de balle</b> · Repère la main levée et le cercle vert sur le radar. Sans viser, joue court (Espace, ✕ ou A) ou en profondeur (C, △ ou Y) pour servir le coéquipier qui fait cet appel. Pour choisir un autre joueur, vise dans sa direction.</p>
 <p><b>Corner et reprise</b> · Au corner, le lob (V, □ ou X) envoie un centre dans la surface. Appuie sur le tir (X, ○ ou B) avant l’arrivée du ballon pour reprendre de la tête ou de volée. Le même geste marche sur une passe ou un ballon repoussé.</p>
 <div class="keyGrid"><strong>Action</strong><strong>Clavier</strong><strong>PS4 / PS5</strong><strong>Xbox</strong>${rows.flatMap(row=>row.map((s,i)=>i?'<kbd>'+s+'</kbd>':'<span>'+s+'</span>')).join('')}</div>
 <div class="pairbox"><small id="padInfo">Manette · en attente</small><p>Branche la manette en USB ou associe-la en Bluetooth dans les réglages de ton appareil. Sur PS4, manette éteinte, maintiens SHARE + PS jusqu’au clignotement puis sélectionne Wireless Controller. Reviens ici et appuie sur une touche pour tester.</p>
 <div id="testpad" aria-live="polite"></div></div>
 <p class="mini">Sur écran tactile, joue en paysage avec le joystick et les boutons. En vue TV, les bleus attaquent à droite en première mi-temps, puis à gauche après la pause. Les rouges font l’inverse. En vue terrain, attaque vers le haut. Pour viser un tir, oriente ton déplacement vers le côté choisi.</p>
 <p class="mini">Tirs au but en solo · Sélectionne une cible à l’écran ou vise et valide avec Espace, ✕ ou A. Sans direction, tu vises le centre. Le gardien choisit gauche, centre ou droite.</p>
 <p class="mini">En ligne · Le numéro J1, J2, J3 ou J4 indique qui contrôle chaque joueur. Quand ton coéquipier a le ballon, démarque-toi. Espace change de joueur sans prendre celui d’un ami. Les gardiens se placent automatiquement. Règles simplifiées sans fautes ni hors-jeu.</p></div>
 <h3>Le onze des contes</h3><p class="mini">Contre l’ordinateur, chaque adversaire a sa façon de jouer.</p>
 <div class="castGrid">${tales.map(t=>'<div><img alt="" src="portraits/'+t.key+'.webp"><div><strong>'+t.name+'</strong><span>'+traits[t.key].note+'</span></div></div>').join('')}</div>`

export function controller(){
 let pad
 try{pad=Array.from(navigator.getGamepads?.()||[]).find(g=>g?.connected!==false&&g?.mapping==='standard')}catch{}
 const pressed=i=>!!pad?.buttons[i]?.pressed
 const axis=i=>Math.abs(pad?.axes[i]||0)>.19?pad.axes[i]:0
 const x=pressed(14)||pressed(15)?+pressed(15)-pressed(14):axis(0)
 const z=pressed(12)||pressed(13)?+pressed(13)-pressed(12):axis(1)
 const ps=!!pad&&/sony|054c|dualshock|dualsense|wireless controller|playstation/i.test(pad.id)
 const id=pad?(ps?'PlayStation':'Manette standard'):''
 const actions=ps?['✕','○','□','△','R1','R2','Options']:['A','B','X','Y','RB','RT','Menu']
 let held=[0,1,2,3,5,7,9].map((key,i)=>pressed(key)?actions[i]:'').filter(Boolean)
 if(x||z)held.push([x<0?'←':x>0?'→':'',z<0?'↑':z>0?'↓':''].join(''))
 const set=(el,s)=>{const t=document.getElementById(el);if(t&&t.textContent!==s)t.textContent=s}
 document.getElementById('padState')?.classList.toggle('on',!!id)
 set('padState',id?id+' connectée':'Connecter une manette')
 set('padInfo',id?id+' connectée':'Manette · en attente')
 set('testpad',held.length?'Entrée détectée   '+held.join('  +  '):id?'Prête · essaie le stick ou un bouton':'Compatible avec les manettes standard reconnues par ton navigateur.')
 return {axes:[x,z],pressed,id,ps}
}
