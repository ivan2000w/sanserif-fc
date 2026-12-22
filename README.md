# Sanserif FC · Jour de match

[Jouer en ligne](https://ivan2000w.github.io/sanserif-fc/)

Le jeu est en français. Choisis **Entre amis**, puis **Face-à-face** ou **Ensemble contre l’IA**. Partage le lien du salon avec un à trois amis. Chaque personne ouvre le lien sur son appareil et appuie sur **Rejoindre**. L’hôte lance la partie et doit rester connecté. Son onze de départ joue en bleu. Les rouges attaquent vers la gauche en vue TV.

Les salons utilisent WebRTC et le service de mise en relation de PeerJS. Garde le code entre amis. Les participants peuvent voir les adresses IP de leurs pairs. Certains réseaux empêchent les connexions directes. Si une personne quitte le match, recréez un salon.

## Commandes

| Action | Clavier | PlayStation | Xbox |
|---|---|---|---|
| Déplacement et visée | Flèches ou ZQSD / WASD | Stick gauche | Stick gauche |
| Passe / changement | Espace | Croix | A |
| Frappe / tacle | X | Rond | B |
| Lob / tacle glissé | V | Carré | X |
| Profondeur / pressing | C | Triangle | Y |
| Sprint | Maj | R2 | RT |
| Caméra | F | R1 | RB |
| Pause | Échap | Options | Menu |

Connecte une manette compatible en USB ou en Bluetooth, ouvre **Commandes** et teste les boutons. Sur mobile, préfère le mode paysage. Le match solo et les tirs au but se jouent sans salon.

## Mise à jour

Utiliser Node.js 22 ou supérieur. Modifier les fichiers dans `src/` et les portraits dans `assets/portraits/`. Le fichier `src/roster.json` contient les seuls champs sportifs publics. Ne pas ajouter de feuilles de présence ni d’exports internes.

```sh
npm ci
npm test
npm run build
```

Vérifier le résultat dans `docs/`. Les changements de source et le dossier généré doivent être enregistrés ensemble sur la branche `main`. GitHub Pages publie `main/docs`. Les dépendances et leurs licences sont listées dans `docs/NOTICE.txt`.

Les statistiques proviennent de Golden Squad pour la saison 2026–27. Les numéros suivis d’un astérisque sont provisoires. Les matchs joués ne modifient pas les chiffres de la saison.
