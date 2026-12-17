# Cahier des charges — Module « Emprise latérale de véhicule »

**Statut :** Draft v0.1 — annexe métier au scaffold standard
**Portage depuis :** prototype `simulation-emprise-wagon.html` (calcul et rendu validés, à restructurer selon l'architecture RailTools)

---

## 1. Objet et limites du module

**But (texte public, portail + en-tête module) :**
Calcule et visualise l'emprise latérale balayée par un véhicule ferroviaire (caisse guidée par deux essieux/bogies) le long d'un tracé composé de droites et de courbes, afin de vérifier les dégagements nécessaires en courbe.

**Limites explicites :**

- Tracé plan uniquement (pas de dévers, pas de profil en long).
- Véhicule modélisé par un rectangle à extrémités chanfreinées (pas de forme de caisse arbitraire, pas de bogies articulés multiples).
- Guidage simplifié par deux points (essieu/bogie arrière et avant) centrés sur l'axe de la voie — pas de modélisation de l'écartement interne des essieux d'un bogie.

## 2. Fonctions communes utilisées et candidates à la base commune

Déjà couvertes par `packages/commun` (à vérifier/compléter lors de l'implémentation) :

- gestion de projets (créer/ouvrir/renommer/dupliquer/supprimer, export/import individuel et en vrac) ;
- i18n ;
- thème/design du portail.

**Candidats identifiés à ajouter à la base commune** (fonctions génériques présentes dans le prototype, réutilisables par d'autres modules) :

- **Export PNG haute qualité paramétrable** : le prototype exporte en 200 dpi fixe ; à généraliser en fonction commune avec DPI paramétrable (300/600 dpi), fond transparent en option, mise en page (marges, titre, légende).
- **Échelle graduée de dessin (scale bar)** : primitive commune, indépendante du module, paramétrée par la longueur réelle représentée et l'échelle px/mm courante.
- *(à signaler, non tranché)* : le moteur géométrique « position sur tracé polyligne droites+courbes en abscisse curviligne » (`pointOnTrackAtS` / `computeTrack` du prototype) pourrait être un candidat commun s'il est utile à d'autres modules (ex. piquetage) ; à évaluer au moment de l'implémentation plutôt qu'à figer ici.

## 3. Données communes vs propres au module

| Donnée                                            | Portée                                                             |
| ------------------------------------------------- | ------------------------------------------------------------------ |
| Bibliothèque d'éléments de voie (droits, courbes) | Propre au module, partagée entre tous les projets **de ce module** |
| Bibliothèque de véhicules                         | Propre au module, partagée entre tous les projets **de ce module** |
| Projets (tracé + véhicule + réglages d'affichage) | Propres à chaque projet, indépendants entre eux                    |
| Préférences globales (langue, unité d'affichage)  | Communes (API commune)                                             |

## 4. Modèle géométrique du véhicule

Toutes les dimensions sont exprimées en **millimètres**.

**Paramètres :**

- `longueurCaisse` (L)
- `largeurCaisseMax` (Wmax) — largeur constante de la partie centrale
- `largeurCaisseExtremite` (Wend) — largeur aux extrémités (AVG/AVD/ARG/ARD)
- `angleBiaisExtremite` (θ) — angle du chanfrein, mesuré **par rapport à l'axe longitudinal** de la caisse (θ = 0° ⇔ bord parallèle à l'axe ⇔ Wend = Wmax, pas de chanfrein)
- `empattementEssieuxBogies` (E) — distance entre point de guidage arrière et avant (essieu ou pivot de bogie, terminologie générique)

**Points caractéristiques (calcul d'emprise, inchangés dans leur rôle) :**

- `MG`, `MD` : au centre longitudinal (along = 0), à ± Wmax/2 — ne dépendent que de la largeur max.
- `AVG`, `AVD`, `ARG`, `ARD` : aux extrémités longitudinales (along = ± L/2), à ± Wend/2 — ne dépendent que de la largeur d'extrémité.

Ces 6 points sont les seuls à être suivis le long du tracé pour le calcul de l'emprise ; **l'angle de biais n'intervient dans aucun calcul d'emprise**, uniquement dans le tracé graphique du contour de la caisse.

**Géométrie du chanfrein (usage graphique uniquement) :**
Longueur du chanfrein le long de l'axe :

```
Ltaper = (Wmax − Wend) / (2 · tan(θ))
```

- Cas particulier θ = 0° : chanfrein nul, Wend doit alors être égal à Wmax (sinon incohérence à signaler).
- Cas particulier θ = 90° : chanfrein de longueur nulle (coupe perpendiculaire franche, transition immédiate de Wmax à Wend).

**Contour de dessin de la caisse** (octogone, rectangle à coins tronqués), dans l'ordre :
`transition-arrière-gauche(along=−(L/2−Ltaper), lat=+Wmax/2)` → `ARG` → `ARD` → `transition-arrière-droite` → `transition-avant-droite` → `AVD` → `AVG` → `transition-avant-gauche` → *(fermeture)*.

**Validations bloquantes :**

- `Wend > Wmax` → erreur (le chanfrein est censé réduire le déport aux extrémités, pas l'augmenter).
- `Ltaper > L/2` → **erreur bloquante** (configuration géométriquement invalide : le chanfrein empièterait au-delà du centre de la caisse).
- `E > L` → erreur (empattement ne peut pas dépasser la longueur de caisse), reprise de la règle existante.

## 5. Bibliothèques indépendantes des projets

### 5.1 Bibliothèque d'éléments de voie

- Un élément = **nom** + **type** (droit ou courbe) + paramètres intrinsèques : `longueur` (droit) ou `rayon` + `angle` (courbe).
- La **direction** (gauche/droite) n'est **pas** stockée dans l'élément biblio : elle est définie uniquement au niveau du segment de tracé, lors de la construction du projet.
- Un segment de tracé peut être inséré :
  - **soit par référence à un élément de la bibliothèque**, avec possibilité de modifier ses valeurs après insertion — dans ce cas, **la copie est figée dès l'insertion** : toute modification ultérieure de l'élément en bibliothèque n'affecte pas les segments déjà insérés dans un projet ;
  - **soit en saisie libre**, sans lien avec la bibliothèque (comme dans le prototype actuel).

### 5.2 Bibliothèque de véhicules

- Un véhicule = **nom** + l'ensemble des caractéristiques géométriques du §4 (L, Wmax, Wend, θ, E).
- Un véhicule inséré dans un projet peut être modifié librement dans le projet, sans répercussion sur la bibliothèque.

## 6. Tracé

- Nombre de segments : **1 à 10** (au lieu de 5).
- Chaque segment : droit ou courbe (avec direction gauche/droite propre au segment), saisi librement ou hérité d'un élément biblio (copie figée, §5.1).
- **Réordonnancement** : chaque segment de la liste peut être monté/descendu d'une position (boutons ↑/↓, désactivés en butée de liste).
- **Pas de calcul le long de l'axe** : paramètre utilisateur (au lieu de la valeur fixe de 1 cm du prototype), valeurs proposées **5 / 10 / 20 / 50 mm**, valeur par défaut à définir en implémentation.

## 7. Algorithme de calcul de l'emprise

Reprise du modèle du prototype, adapté aux mm et aux nouvelles largeurs :

- Position sur le tracé paramétrée par abscisse curviligne `s` (droites et arcs).
- Point de guidage arrière à `s`, point de guidage avant à `s + E` (sur l'axe voie).
- Orientation de la caisse = direction de la **corde** guidage-arrière → guidage-avant (jamais la tangente au tracé) — comportement inchangé, confirmé.
- Les 6 points caractéristiques (§4) sont calculés à chaque pas et forment les polylignes d'emprise gauche/centre/droite.
- Les « frames » de contrôle ponctuelles aux franchissements de segments (existantes dans le prototype) sont **supprimées** : remplacées fonctionnellement par l'animation (§8).

## 8. Animation

- Progression automatique pas à pas le long du tracé, avec commandes : **lecture automatique**, **stop**, **reculer d'un pas**, **avancer d'un pas**.
- L'incrément d'animation utilise **le même pas que le pas de calcul** (§6) — pas d'incrément d'animation indépendant, le curseur de positionnement rapide compense le risque de lenteur sur un pas fin.
- **Curseur de positionnement rapide** : se cale sur l'abscisse curviligne `s` du point de guidage **arrière**.
- Affichage pendant l'animation : silhouette de la caisse (contour octogonal, §4) à la position courante.

## 9. Représentation graphique

- Dessin du tracé (axe voie), des 6 polylignes d'emprise colorées (AVG/AVD/MG/MD/ARG/ARD), de la silhouette animée de la caisse.
- Légende, tableau de paramètres, échelle graduée (candidate commune, §2).
- Toutes dimensions affichées en mm.

## 10. Gestion de projets

Un projet du module contient :

- le tracé (liste ordonnée de segments, avec ou sans lien figé vers un élément biblio) ;
- le véhicule sélectionné (copie modifiable, indépendante de la bibliothèque) ;
- les réglages d'affichage (pas de calcul, marge de dessin, options d'affichage).

Sauvegarde/chargement/export/import individuel du projet, indépendamment de l'export/import en vrac de l'environnement du module (bibliothèques + config + tous projets) — conforme au mécanisme commun.

## 11. Export

- Export PNG haute qualité (DPI paramétrable, cf. §2 fonction commune candidate).
- Export Markdown / PDF des paramètres (à confirmer si requis pour ce module, cf. checklist commune).

## 12. Checklist de conformité avant livraison

- [ ] Utilisation des fonctions communes (pas de réimplémentation d'export PNG / échelle graduée si celles-ci sont bien montées en commun).
- [ ] Texte descriptif public (but + limites, §1) présent et traduisible.
- [ ] Distinction données communes / propres (§3) respectée dans le code.
- [ ] Gestion de projets fonctionnelle (créer, ouvrir, renommer, dupliquer, supprimer).
- [ ] Export/import individuel d'un projet fonctionnel.
- [ ] Export/import en vrac de l'environnement du module fonctionnel.
- [ ] Bibliothèques d'éléments de voie et de véhicules fonctionnelles (CRUD, copie figée à l'insertion).
- [ ] Réordonnancement des segments de tracé fonctionnel.
- [ ] Toutes les dimensions saisies et affichées en mm.
- [ ] Tous les textes traduisibles.
- [ ] Animation complète (lecture auto, stop, pas avant/arrière, curseur rapide) fonctionnelle et fluide au pas de calcul le plus fin (5 mm).
- [ ] Validations bloquantes du chanfrein (Wend > Wmax, Ltaper > L/2, E > L) opérationnelles avec message identifiant le paramètre en cause.
- [ ] Numéro de version (majeur.mineur) et build affichés, `CHANGELOG.md` à jour.
- [ ] Intégration navigation portail (page d'accueil, texte descriptif, version).
- [ ] Design cohérent avec le reste du portail.
- [ ] Responsive testé (ordinateur et tablette).

## 13. Points restés ouverts

- Valeur par défaut du pas de calcul (parmi 5/10/20/50 mm) — à trancher en implémentation ou lors des tests utilisateur.
- Statut définitif du moteur géométrique de tracé (`pointOnTrackAtS`/`computeTrack`) comme fonction commune ou propre au module — à réévaluer si un futur module en a besoin.
