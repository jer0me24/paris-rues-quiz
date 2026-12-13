# Paris – Dans quel arrondissement ? 🗼

Petit jeu web en français : un nom de voie parisienne s'affiche, et il faut trouver dans quel arrondissement (1er à 20e) elle se trouve.

▶️ **Jouer : https://jer0me24.github.io/paris-rues-quiz/**

## Règles

- Une partie compte **10 ou 20 questions**, sans répétition.
- On répond en cliquant sur l'un des 20 boutons, disposés pour rappeler la carte des arrondissements de Paris (ou au clavier : taper le numéro, puis Entrée).
- Si une voie traverse plusieurs arrondissements, **chacun d'eux est accepté**, et la correction les affiche tous.
- Le score et la série de bonnes réponses en cours sont affichés pendant la partie.
- À la fin : score final, meilleure série, « Nouveau record » le cas échéant, et récapitulatif des réponses.
- Le **meilleur score** de chaque mode (difficulté × nombre de questions) est conservé dans le navigateur (`localStorage`).

### Difficulté

- **Facile** : voies « connues », c'est-à-dire les avenues, boulevards et quais, ainsi que toute voie d'au moins 1 000 m (669 voies).
- **Difficile** : toutes les voies de Paris (6 162 voies).

## Technique

Site statique en HTML / CSS / JavaScript, sans étape de construction ni dépendance externe.
Les données sont intégrées dans `data/rues.json` : le jeu n'appelle aucune API pendant la partie.

| Fichier | Rôle |
| --- | --- |
| `index.html` | Page du jeu |
| `style.css` | Mise en forme (adaptée au mobile) |
| `logic.js` | Logique du jeu (tirage, correction, score, série) |
| `app.js` | Interface |
| `data/rues.json` | Liste des voies et de leurs arrondissements |
| `tools/build_data.py` | Construit `data/rues.json` à partir de l'export Open Data |
| `tools/test_logic.js` | Tests de la logique et des données |

### Données

Source : **Paris Open Data** – jeu de données [« Dénominations des emprises des voies actuelles »](https://opendata.paris.fr/explore/dataset/denominations-emprises-voies-actuelles/) (`denominations-emprises-voies-actuelles`), champs `typo_min` (dénomination complète) et `arrdt` (arrondissement(s)).

Traitements effectués (`tools/build_data.py`), à partir des 6 626 enregistrements :

- suppression des 442 voies au nom provisoire codé (ex. « voie AA/13 »), dont le nom indique lui-même l'arrondissement ;
- suppression des 19 voies situées uniquement « Hors Paris » (bois de Boulogne/Vincennes, communes limitrophes) ; pour les voies à cheval, « Hors Paris » est ignoré ;
- fusion des 3 homonymes situés dans des arrondissements différents (ex. « Avenue des Tilleuls », 12e et 16e) : leurs arrondissements sont réunis ;
- majuscule initiale ajoutée au nom affiché.

Résultat : **6 162 voies**, dont 251 s'étendent sur plusieurs arrondissements.

Pour régénérer les données :

```bash
curl -o tools/raw_denominations.json \
  'https://opendata.paris.fr/api/explore/v2.1/catalog/datasets/denominations-emprises-voies-actuelles/exports/json'
python3 tools/build_data.py
node tools/test_logic.js
```

Pour jouer en local : `python3 -m http.server 8000` puis ouvrir http://localhost:8000/.

## Licence

Les données sont © Ville de Paris, diffusées sous licence [Open Database License (ODbL)](https://opendatacommons.org/licenses/odbl/1-0/).
Le fichier `data/rues.json` est une base dérivée, également sous ODbL.
