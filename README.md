# Sanserif FC · Jour de match

[Jouer en ligne](https://ivan2000w.github.io/sanserif-fc/)

Le jeu est en français. Choisis **Entre amis**, puis **Face-à-face** ou **Ensemble contre l’IA**. Partage le lien du salon avec un à trois amis. Chaque personne ouvre le lien sur son appareil et rejoint le salon automatiquement. L’hôte lance la partie et doit rester connecté. Son onze de départ joue en bleu. En vue TV, Sanserif attaque à droite en première mi-temps, puis à gauche en seconde. Les rouges engagent après la pause. En caméra terrain, les deux camps attaquent vers le haut.

Crée un nouveau salon pour cette version. Dans **Entre amis**, tu peux coller le lien complet ou le code de 20 caractères. Si la connexion échoue, le bouton **Réessayer** conserve l’invitation. L’hôte garde la page ouverte au premier plan. Si une personne perd la connexion pendant un match, l’IA joue à sa place. Le jeu se reconnecte seul pendant 90 secondes. Rouvrir le lien permet aussi de reprendre sa place.

Le jeu essaie une liaison directe par WebRTC via PeerJS. Si elle tarde, il essaie aussi le relais [itty.ws](https://ittysockets.com/). Les deux modes peuvent coexister dans un même salon. Les réseaux stricts passent par les serveurs TURN de PeerJS, sans déchiffrement. En direct, les positions passent par un canal sans retransmission : un paquet perdu ne fige plus l’image. Le temps de réponse s’affiche en haut à gauche. Le relais peut ajouter de la latence. Les échanges du relais sont chiffrés dans le navigateur avec une clé dérivée du code du salon. Les photos restent sur les appareils. Garde le lien et le code entre amis. En connexion directe, les joueurs peuvent voir leurs adresses IP respectives.

## Visages et expressions

Dans [l’Atelier 3D](https://ivan2000w.github.io/sanserif-fc/#atelier-5), sélectionne un joueur, puis **Comparer**. Fais glisser le modèle pour le tourner. Passe de **Concentration** à **Joie** pour vérifier les yeux et le sourire en mouvement. Modifie l’ouverture des yeux, la hauteur du regard et les coins de la bouche. Les changements restent sur ton appareil. **Exporter les réglages** permet de les reprendre dans un autre navigateur.

## Aide en match

Dans **Réglages** ou **Pause → Commandes**, choisis **Conseils et raccourcis**, **Raccourcis seuls** ou **Masquée**. Le choix reste sur ton appareil. Le score et la jauge de puissance restent visibles. En solo, le conseil pour une tête apparaît à l’approche d’un ballon aérien à portée. La mini-carte devient transparente si elle couvre ton joueur ou le destinataire indiqué.

## Jeu en une touche

Pour doser une remise ou une reprise, maintiens la commande pendant le trajet du ballon et relâche avant la réception. Pour orienter la course du passeur, donne un coup de stick droit ou choisis une direction et appuie brièvement sur **E**. Sur une passe au sol, une impulsion sur **G**, **L2** ou **LT** permet au receveur de s’écarter pour laisser passer le ballon. Anticipe le geste, une passe trop proche peut toucher ton joueur.

## Pressing et récupération

À la perte du ballon, les joueurs proches tentent de le récupérer pendant quelques secondes. Un joueur attaque le porteur, un autre couvre l’intérieur et un troisième peut couper une ligne de passe. Si tu élimines le premier défenseur, surveille celui qui vient en couverture. Une remise rapide ou un changement d’aile peut libérer un coéquipier.

Dans **Réglages → Difficulté**, choisis **Découverte** pour apprendre (c’est le niveau de départ), **Détente** pour avoir plus de temps sur le ballon, **Standard** pour une pression intermédiaire ou **Intense** pour des interventions plus rapides.

## Appels de balle

Les coéquipiers contrôlés par le jeu proposent une solution courte, cherchent un angle de passe de l’autre côté du porteur ou partent en profondeur. Regarde qui lève le bras. La mini-carte entoure les joueurs disponibles en vert et relie le porteur au joueur qui recevra la passe. Sa taille se règle dans les Réglages.

| Action | Clavier | PlayStation | Xbox |
| --- | --- | --- | --- |
| Passe courte | Espace | ✕ | A |
| Passe en profondeur | C | △ | Y |

Relâche la touche sans direction pour servir le joueur qui fait l’appel correspondant. Pour choisir une autre solution, vise avec le stick ou les touches de direction. Dose la passe selon la distance. Un adversaire peut encore couper la trajectoire.

## Prise en main

Pendant les premiers matchs solo, de courts conseils apparaissent au moment où ils servent, puis disparaissent une fois le geste fait. **Commandes** permet de les revoir. Une étiquette verte montre qui recevra la passe, un triangle blanc le défenseur que tu vas prendre. Une passe demandée avant de recevoir le ballon part en une touche. Après un match à sens unique, le jeu propose un autre niveau. Le code est dans `src/coach.js` et `src/feel.js`.

## Coupe, corners et ralenti

**Coupe** enchaîne un quart de finale, une demi-finale et une finale en solo, contre Les Blancs, Les Orange puis Les Rouges. La difficulté monte à chaque tour à partir de celle des réglages. Un match nul se décide aux tirs au but. Une défaite ramène au premier tour. La progression reste dans ce navigateur.

Le gardien peut repousser une frappe puissante et le ballon peut toucher les montants. Au corner, le lob envoie un centre dans la surface. Appuie sur la touche de tir avant l’arrivée du ballon pour reprendre de la tête ou de volée.

Tous les buts sont revus au ralenti, derrière la frappe puis, pour ceux de Sanserif, derrière le filet. En ligne, le ralenti passe pendant la fin de la célébration, sans retarder le match. Une touche passe le ralenti, et **Réglages → Ralenti des buts** le désactive.

Chaque adversaire de la coupe a sa formation, sa météo, son style et une star qui joue au-dessus de son niveau. L’écran **Coupe** les présente, avec les autres résultats et les buteurs. Un joueur expulsé manque le tour suivant. Tout est réglé dans `src/cup.js`.

Une finale gagnée, aussi aux tirs au but, se termine par la remise du trophée : haie d’honneur des adversaires, podium, coupe soulevée sous les confettis, puis photo d’équipe. Ivan soulève la coupe s’il est dans le onze, sinon l’homme de la finale, puis un coéquipier a son tour. Une touche passe la scène, et **Revoir la cérémonie** la rejoue depuis l’écran de fin. Le code est dans `src/ceremony.js` (places, caméras, gestes) et `src/podium.js` (podium, coupe, confettis).

## Fautes, cartons et temps additionnel

Un tacle par derrière est souvent sifflé, un tacle glissé presque toujours. Le coup franc à portée de but se joue derrière le ballon, face au mur. Une faute dans la surface donne un penalty. Deux cartons jaunes font un rouge, et l’équipe finit à dix. Il n’y a pas de hors-jeu. Les règles sont dans `src/fouls.js`.

Chaque mi-temps a une à quatre minutes de temps additionnel, selon les buts et les fautes. L’arbitre laisse finir une attaque dangereuse avant de siffler (`src/clock.js`).

## Formation et composition

Avant chaque match, un onze est tiré au sort dans l’effectif, chacun à son poste ou tout près. **Autre tirage** en propose un nouveau. En ligne, l’hôte garde son dernier onze. L’écran **Compo** propose aussi six formations : 4-2-3-1, 4-3-3, 4-4-2, 3-5-2, 3-4-3 et 5-3-2. Touche deux joueurs pour les échanger, sur le terrain ou avec la réserve. Les 32 joueurs peuvent jouer à tous les postes. La formation reste enregistrée, le onze change au match suivant. Pendant un match solo, **Pause → Effectif** permet aussi de changer de formation et de joueurs.

En ligne, l’hôte compose Sanserif et le premier joueur rouge compose le onze des contes, dans le salon ou avant la revanche.

La formation change les places sans ballon, les appels, les couvertures, les corners et l’engagement. Les réglages de chaque poste sont dans `src/formations.js`. L’IA joue en 4-2-3-1.

## Le onze des contes

L’équipe adverse aligne toujours Papa Ours, Le Lièvre, La Tortue, Humpty Dumpty, Petit Cochon, Grand Méchant Loup, Pain d’Épice, Chat Botté, Prince Grenouille, Chantecler et Père Noël, en solo, en coupe et en ligne. Les noms et numéros sont dans `src/tales.js`, les têtes dans `src/taleHeads.js`.

Contre l’ordinateur, chaque personnage a sa façon de jouer, décrite dans **Commandes** et réglée dans `src/character.js` : Le Lièvre court plus vite, Humpty Dumpty tombe quand il rate son tacle, Chat Botté dribble puis centre, Prince Grenouille lobe la défense. Si un ami dirige l’équipe adverse, tout le monde court à la même vitesse.

## Le coach et le banc

Adonis dirige l’équipe depuis la ligne de touche, en pull noir avec son brassard orange. Il suit le ballon, donne des consignes et fête les buts. Les autres joueurs de Sanserif qui ne sont pas dans le onze sont assis sur les bancs de gauche, avec leur visage. À droite, sept nains en maillot de l’adversaire et leur coach, une sorcière, vivent le match de leur côté. Ils se lèvent et sortent du banc quand Sanserif marque. Un changement dans **Effectif** se voit aussi sur le banc. Si tu places Adonis dans le onze, il joue et quitte la ligne de touche. Le code est dans `src/bench.js`.

Le public suit aussi le match : il se lève sur une occasion, applaudit un tir manqué de peu et saute de joie, mais seulement dans le camp qui marque. Le code est dans `src/mood.js` et `src/crowd.js`.

## Commentaires et ambiance

Un commentateur suit le match en français : occasions, arrêts, buts, séances de tirs au but et fins de match serrées. Il connaît les 32 joueurs et le onze des contes. Le public monte quand Sanserif approche du but, gronde, applaudit, tape des mains au corner et chante quand le jeu se calme. Après un but de Sanserif, le speaker lance le prénom du buteur et la tribune répond avec son nom, trois fois.

Le bouton **Commentaires** du menu pause coupe la voix. **Réglages → Commentaires** fait la même chose avant le match, et **Son du jeu** règle le volume ou coupe tout. Le haut-parleur en haut à droite et la touche **M** coupent aussi le son à tout moment. À la manette, dans le menu pause, □ (ou X) coupe le son et les flèches gauche et droite règlent le volume. Le choix reste enregistré. Les sons se chargent au premier match, après l’affichage du jeu. En ligne, chaque appareil garde son propre choix. Les coups dans le ballon, les tacles et les filets ont leur propre son. **Réglages → Vibrations** coupe les vibrations du téléphone ou de la manette.

La voix est inventée et les phrases sont originales. Les bruits de foule sont des enregistrements du domaine public. Les sources, les licences et la méthode pour ajouter une phrase sont dans [tools/commentary](tools/commentary/README.md).

## Musique de but

Dans [Réglages](https://ivan2000w.github.io/sanserif-fc/#musique), choisis un fichier audio local, règle le début du refrain en secondes, puis clique sur **Écouter** et **Enregistrer**. Pour un morceau nommé « Pilé », le jeu propose 19,5 secondes. Ajuste ce repère selon ta version. Seul l’extrait reste dans ce navigateur. **Retirer** puis **Enregistrer** le supprime.

La musique accompagne les buts de Sanserif pendant la célébration, jusqu’à 6,45 secondes. Elle suit aussi les tirs au but réussis, avec une durée réduite. En ligne, chaque participant choisit son extrait sur son appareil. Couper le son du jeu désactive la musique de but.

## Modèles 3D

Ouvre [le vestiaire 3D](https://ivan2000w.github.io/sanserif-fc/#joueurs) ou sélectionne **Fiches 26–27 → Voir en 3D**. Fais glisser pour tourner. Les flèches passent d’un joueur à l’autre. Les vues **Visage**, **Maillot**, [**Corps**](https://ivan2000w.github.io/sanserif-fc/#corps) et **Course** utilisent les mêmes modèles que le terrain. La touche **F** passe à la caméra au ras du terrain.

Dans **Célébration**, choisis une animation pour chaque joueur. **Aperçu** permet de la revoir. Le choix est enregistré dans ce navigateur. En ligne, les 32 choix de l’hôte sont partagés au coup d’envoi. En match 3D, le buteur commence par son geste personnel. Ses quatre coéquipiers de champ les plus proches le rejoignent en courant. La caméra recule pour cadrer le groupe. Les buts contre son camp ne déclenchent pas de célébration du buteur.

Les 32 visages sont des modèles 3D sculptés à partir du maillage anatomique [Human Base Meshes de Blender Studio](https://www.blender.org/download/demo-files/) (CC0). Les portraits Golden Squad servent de références de mesure : aucune photo n’est projetée sur le joueur. Les parties cachées sur le portrait, comme l’autre profil ou l’arrière du crâne, restent des estimations. Les expressions sont fixes. Pour ouvrir directement un joueur, utilise son numéro de maillot initial, par exemple [Ivan, n° 5](https://ivan2000w.github.io/sanserif-fc/#visage-5). Le vestiaire s’ouvre sous l’angle du portrait et permet de tourner le modèle.

### Joueurs refaits

Chaque portrait est mesuré avec 468 points du visage (MediaPipe). Ces mesures donnent la forme de la tête, puis une fiche par joueur règle la ligne des cheveux, la coupe, la barbe, les sourcils, le teint, le sourire et les accessoires. Pour Ivan Weiss (n° 5), deux images d’un buste créé avec Meshy (CC BY 4.0, crédité dans les réglages et `NOTICE.txt`) servent aussi de référence.

Une tête détaillée est un fichier `assets/tetes/<id>.bin` d’environ 370 Ko, chargé la première fois que le joueur est vu de près. Il contient la sculpture, la peau peinte et son relief, les mèches, la barbe et les accessoires. `src/lookalike.js` le lit et construit les cheveux. En attendant, et de loin, le jeu montre la tête légère de `src/distance.sfc`.

Les joueurs partagent un corps 3D articulé, avec un squelette de 17 os. L’anatomie vient du maillage [MakeHuman](https://static.makehumancommunity.org/) (CC0). Le maillot est drapé par une simulation de tissu dans Blender, puis le short, les chaussettes et les chaussures sont ajoutés. La taille et la carrure varient selon les joueurs et restent approximatives. Les coudes, poignets, genoux et chevilles se plient pendant les courses, les frappes et les célébrations. `src/body.sfc` sert aux gros plans et `src/body-far.sfc` aux vues larges. Les scripts sont dans `tools/models/`.

Le stade est fermé : deux étages, quatre angles remplis, loges et toit continu, construits dans `src/bowl.js`. Les 25 000 places accueillent 24 supporters modélisés en 3D, avec six poses chacun. Ils s’assoient, applaudissent et sautent sur les buts. Les visiteurs occupent un angle en rouge. Les écrans affichent le score. La vue 3D nécessite WebGL. Le jeu conserve une vue 2D de secours.

## Commandes

Avec le ballon, maintiens puis relâche pour doser. La puissance augmente jusqu’à 100 % en 0,85 seconde. Un appui bref donne une passe plus douce. La charge augmente la vitesse des tirs et des passes, la portée des lobs et l’avance des passes en profondeur. Pour un penalty, maintiens la cible ou le bouton puis relâche. En défense, les commandes restent immédiates.


| Action | Clavier | PlayStation | Xbox |
|---|---|---|---|
| Déplacement et visée | Flèches ou ZQSD / WASD | Stick gauche | Stick gauche |
| Passe / changement | Espace | Croix | A |
| Frappe / tacle | X | Rond | B |
| Lob ou centre / tacle glissé | V | Carré | X |
| Profondeur / pressing | C | Triangle | Y |
| Version tendue ou enroulée | R en plus | R1 en plus | RB en plus |
| Version lobée, piquée ou une-deux | E en plus | L1 en plus | LB en plus |
| Frappe rasante | R + E + X | L1 + R1 + Rond | LB + RB + B |
| Feinte de frappe | X puis Espace | Rond puis Croix | B puis A |
| Passement de jambes | G | R3 | RS |
| Autres dribbles | G + direction | Stick droit | Stick droit |
| Protéger le ballon / contenir | G maintenu | L2 | LT |
| Faire sortir ton gardien, sans le ballon | E maintenu | L1 maintenu | LB maintenu |
| Sprint | Maj | R2 | RT |
| Caméra | F | Create / Share | View |
| Pause | Échap | Options | Menu |

Les gestes sont décrits dans **Commandes**. Les variantes de passe et de tir sont dans `src/moves.js`, les dribbles dans `src/skills.js`. Sur mobile, garde un bouton enfoncé et glisse le pouce pour changer de geste. Le bouton **Dribble** remplace **Sprint** quand tu as le ballon, et **Gardien** quand tu défends.

Le gardien se dirige comme les autres quand il a le ballon : il peut marcher, poser le ballon (G, L2 ou LT) et quitter sa surface, où il n’a plus droit aux mains. Au coup d’envoi, il faut passer ou tirer, et le tireur attend qu’un autre touche le ballon. Le code est dans `src/roam.js`.

Connecte une manette compatible en USB ou en Bluetooth, ouvre **Commandes** et teste les boutons. Sur mobile, pose le pouce gauche n’importe où à gauche pour te déplacer, et pousse jusqu’au bord du cercle pour sprinter. Le jeu marche dans les deux sens, et le mode paysage montre plus de terrain. Sur iPhone, **Partager → Sur l’écran d’accueil** ouvre le jeu en plein écran. Le match solo et les tirs au but se jouent sans salon.

## Mise à jour

Utiliser Node.js 22 ou supérieur. Modifier les fichiers dans `src/` et les portraits dans `assets/portraits/`. Le fichier `src/roster.json` contient les seuls champs sportifs publics. Ne pas ajouter de feuilles de présence ni d’exports internes.

```sh
npm ci
npm test
npm run build
```

Vérifier le résultat dans `docs/`. Les changements de source et le dossier généré doivent être enregistrés ensemble sur la branche `main`. GitHub Pages publie `main/docs`. Les dépendances et leurs licences sont listées dans `docs/NOTICE.txt`.

Les statistiques proviennent de Golden Squad pour la saison 2026–27. Les numéros suivis d’un astérisque sont provisoires. Les matchs joués ne modifient pas les chiffres de la saison.

## Le jeu avec le ballon

Les joueurs de l’ordinateur comparent plusieurs fois par seconde un tir, chaque passe et sept directions de course (`src/decide.js`). Un tir ou une passe forte peut rebondir sur une jambe (`src/deflect.js`). Le gardien sort devant un attaquant seul et ramasse les ballons derrière la défense (`src/keeper.js`) : un ballon piqué passe au-dessus de lui.

Un ballon haut se dispute : les défenseurs vont au point de chute, le gardien sort sur les centres proches du but, et celui qui saute au bon moment gagne le duel (`src/aerial.js`). Un sprint vide le souffle en huit secondes environ, trottiner ou s’arrêter le rend (`src/wind.js`).

La direction tenue à la réception oriente le premier contrôle, plus loin en sprintant (`src/touch.js`). Un défenseur à hauteur du porteur joue l’épaule : force, souffle, demi-pas d’avance et direction du stick décident en une demi-seconde (`src/shoulder.js`).

## Fluidité

Le stick gauche a une zone morte ronde (`src/stick.js`). Le joueur dirigé répond plus vite que les autres, sans dépasser 24 m/s² (`drive` dans `src/feel.js`). La caméra glisse vers l’action sans à-coup (`src/follow.js`). Si les images arrivent en retard, la 3D perd des pixels, et les retrouve quand cela n’aide pas (`src/pace.js`). Le menu Pause affiche la fluidité mesurée.
