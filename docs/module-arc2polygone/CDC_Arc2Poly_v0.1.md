# RailTools — Module « Arc2Poly »
## Cahier des charges — v0.1

**Objet :** discrétisation d'un arc de voie circulaire en une suite d'éléments de support rectilignes (planches, pavés, bordures), avec calcul des angles, longueurs et enveloppes latérales.

**Statut :** spécification initiale — à valider avant développement.
**Langue de travail :** français (i18n obligatoire dès l'origine).

---

## 1. Périmètre

### 1.1 Ce que fait le module

Le modéliste connaît le rayon de l'axe de sa voie (Ra) et dispose d'éléments de support de dimensions fixes (largeur B, longueur Lm). Le module calcule comment ces éléments se disposent le long de l'arc pour que la voie soit géométriquement **centrée** sur le support, et fournit toutes les cotes nécessaires à la réalisation : angle d'ouverture par élément, angles de coupe ou de déviation, rayons caractéristiques, nombre de pièces, débords latéraux.

### 1.2 Ce que le module ne fait pas

- pas de dévers, pas de profil en long, pas de raccordement progressif (clothoïde) ;
- pas de calcul de tolérances de fabrication ni de retrait des matériaux ;
- pas de vérification de gabarit de véhicule (voir le module « enveloppe latérale ») ;
- pas de calcul de stabilité, de portance ou de drainage du support.

La géométrie est strictement plane et circulaire.

### 1.3 Texte descriptif public

> **Arc2Poly** — Poser une voie en courbe sur des supports rectilignes suppose de discrétiser l'arc en une suite de segments droits. Ce module calcule, pour trois familles de supports courantes (planches découpées en trapèze, pavés béton rectangulaires, bordures béton à emboîtement), l'angle d'ouverture de chaque élément, les angles de coupe ou de déviation, les rayons caractéristiques de l'ouvrage et les débords latéraux de part et d'autre de l'axe de voie. Le calcul impose que la voie soit centrée sur le support, c'est-à-dire que le débord minimal côté intérieur de la courbe soit égal au débord minimal côté extérieur.
>
> *Limites :* géométrie plane et circulaire uniquement, sans dévers ni raccordement progressif. Les résultats sont des cotes théoriques : ils n'intègrent ni tolérance de fabrication, ni retrait de matériau, ni jeu de pose autre que celui explicitement paramétré pour les bordures à emboîtement.

---

## 2. Modèle géométrique commun

### 2.1 Principe

Tous les éléments d'un même arc sont identiques et se déduisent l'un de l'autre par une **rotation d'angle α** autour du centre O de l'arc. α est donc simultanément :

- l'angle au centre sous-tendu par un élément ;
- l'angle de déviation d'un élément au suivant.

On pose systématiquement **u = α / 2**.

### 2.2 Les quatre rayons

| Symbole | Définition | Couleur de tracé |
|---|---|---|
| `Ra` | rayon de l'axe de la voie posée | bleu |
| `Rm` | rayon du cercle passant par les points de jonction à mi-largeur des éléments | rouge |
| `Ri` | rayon d'enveloppe intérieur du support | brun |
| `Re` | rayon d'enveloppe extérieur du support | vert |

**Définition retenue pour Ri et Re :** ce sont les **rayons d'enveloppe**, c'est-à-dire les extensions radiales minimale et maximale du contour du support :

```
Ri = Ra − Ei_min
Re = Ra + Ee_max
```

Pour les types 1 et 2 cette définition coïncide exactement avec le rayon des angles des éléments. Pour le type 3 elle ne coïncide pas : l'extremum radial intérieur est atteint aux points de tangence de la rotule, légèrement décalés du joint (cf. §5.4). Cette définition unifiée est celle qui garantit la cohérence de la contrainte de centrage sur les trois types.

### 2.3 Débords Ei et Ee

- `Ei(θ)` : distance **radiale** entre le cercle d'axe de voie (rayon Ra) et le bord du support côté intérieur de la courbe. `Ei = Ra − r_int(θ)`.
- `Ee(θ)` : distance **radiale** entre le cercle d'axe de voie et le bord du support côté extérieur. `Ee = r_ext(θ) − Ra`.

Les deux sont variables le long de l'arc :

- **Ei est minimal au voisinage des joints** et maximal à mi-longueur d'élément ;
- **Ee est minimal à mi-longueur d'élément** et maximal au voisinage des joints.

### 2.4 Contrainte de centrage (imposée, non optionnelle)

```
Ei_min = Ee_min
```

Cette contrainte détermine α de façon unique pour un triplet (Ra, B, Lm) donné. Elle implique que **Ra ≠ Rm** en général.

Conséquences vérifiables (utiles comme tests de non-régression) :

| Relation | Type 1 | Type 2 | Type 3 |
|---|---|---|---|
| `Ee_min + Ei_max = B` | exact | exact | exact |
| `Ee_max + Ei_min` | `= B / cos u` | `≈ B` (voir §4.4) | `< B` strictement |

La troisième colonne est le point le plus subtil de la spécification : la rotule du type 3 fait que l'extremum radial intérieur n'est pas mesuré selon la largeur B de l'élément, mais selon un rayon oblique. Cf. §5.4.

### 2.5 Domaine de validité

Le modèle polygonal perd son sens quand α devient grand. Un **seuil bloquant est fixé à α = 45°**.

---

## 3. Type 1 — Planches trapézoïdales, coupes radiales

### 3.1 Description

Planches de largeur constante B, découpées en biais aux deux extrémités de façon à former un trapèze. Les faces de coupe sont **radiales** (plans passant par O) : c'est la seule disposition qui assure un contact plein entre deux planches consécutives.

### 3.2 Données d'entrée

`Ra`, `B`, `Lm`, `β` (ouverture totale de l'arc).

### 3.3 Formulation

```
Rm = Lm / (2 · sin u)
Ri = Rm − B / (2 · cos u)
Re = Rm + B / (2 · cos u)
```

Noter que `Re − Ri = B / cos u`, et non `B` : l'épaisseur **radiale** du trapèze est légèrement supérieure à sa largeur physique.

Contrainte de centrage `2·Ra = Ri + Re·cos u`, soit après substitution l'équation en u :

```
f(u) = Lm · (1 + cos u) / (2 · sin u)  −  (B / 2) · (1 − cos u) / cos u  −  2·Ra  =  0
```

**Résolution :** `f` est strictement décroissante sur `]0 ; 45°]` (le premier terme vaut `(Lm/2)·cot(u/2)`, décroissant ; le second est `−(B/2)·(sec u − 1)`, décroissant). Une **bissection** sur cet intervalle converge donc toujours. Tolérance : `1e-10 rad`.

### 3.4 Sorties

```
α          = 2u                                    [degrés décimaux]
Rm, Ri, Re                                         [mm]
Li         = 2 · Ri · sin u                        [mm]
Lm         = 2 · Rm · sin u   (contrôle = donnée)  [mm]
Le         = 2 · Re · sin u                        [mm]
angle de coupe = u = α/2                           [degrés décimaux]

Ei_min = Ra − Ri                    (aux joints)
Ei_max = Ra − Ri · cos u            (à mi-longueur)
Ee_min = Re · cos u − Ra            (à mi-longueur)
Ee_max = Re − Ra                    (aux joints)
```

**Convention de l'angle de coupe :** c'est le **réglage de la scie à onglet**, soit l'écart angulaire par rapport à la coupe droite (perpendiculaire à la rive). Il vaut `α/2`. Une coupe droite correspondrait à un réglage de 0°.

---

## 4. Type 2 — Pavés rectangulaires, contact par l'angle intérieur

### 4.1 Description

Pavés béton rectangulaires `Lm × B`, posés bout à bout sans découpe. Ils ne peuvent se toucher que par **un seul angle**. Pour former une courbe, le contact se fait par les **angles intérieurs** ; une ouverture O s'ouvre côté extérieur.

### 4.2 Données d'entrée

`Ra`, `B`, `Lm`, `β`.

### 4.3 Formulation

Les angles intérieurs de deux pavés consécutifs sont confondus et situés sur le cercle de rayon Ri :

```
Ri = Lm / (2 · sin u)
```

Contrainte de centrage `2·Ra = Ri · (1 + cos u) + B`. Ce cas admet une **solution analytique fermée** :

```
α = 4 · arctan[ Lm / (2 · (2·Ra − B)) ]
```

Aucune itération n'est nécessaire pour ce type.

```
d_int = Ri · cos u                       (distance de O à la rive intérieure)
d_ext = Ri · cos u + B                   (distance de O à la rive extérieure)
Re    = √( (Lm/2)² + d_ext² )
Rm    = √( (Lm/2)² + (Ri·cos u + B/2)² )
```

**À noter :** dans ce type, `Rm > Ra` — le cercle des mi-largeurs passe à l'extérieur de l'axe de voie, contrairement aux types 1 et 3. Ce n'est pas une anomalie.

### 4.4 Sorties

```
α, Rm, Ri, Re
O = 2 · B · sin u                      (ouverture, mesurée sur la corde
                                        entre les deux angles extérieurs)
angle de déviation de la bordure intérieure = 180° − α   (angle rentrant)

Ei_min = Ra − Ri                       (aux joints)
Ei_max = Ra − Ri · cos u               (à mi-longueur)
Ee_min = d_ext − Ra                    (à mi-longueur)
Ee_max = Re − Ra                       (aux angles extérieurs)
```

`Li = Le = Lm` (pavé non découpé) — ces champs ne sont pas affichés pour ce type.

---

## 5. Type 3 — Bordures béton à emboîtement (rotule)

### 5.1 Description

Bordures `Lm × B` dont une extrémité est arrondie convexe (rayon B/2) et l'autre arrondie concave. La convexité de l'une s'emboîte dans la concavité de la suivante. Le pivot de l'articulation est le **centre commun des deux arrondis**, situé à mi-largeur.

### 5.2 Données d'entrée

`Ra`, `B`, `Lm`, `β`, `j` (jeu d'emboîtement, défaut = 0).

**Définition de Lm :** distance entre les **centres** des deux arrondis d'un même élément.

**Modèle du jeu :** le logement concave a pour rayon `B/2 + j`. Les éléments viennent en butée côté extérieur de la courbe, ce qui se traduit par un allongement de l'entraxe effectif :

```
Lm* = Lm + j
```

Toute la suite du calcul utilise `Lm*`. Avec `j = 0`, `Lm* = Lm` et le modèle est exact.

### 5.3 Formulation

```
Rm = Lm* / (2 · sin u)
```

Le contour du support se décrit ainsi :

- **côté intérieur** : segments de droite à distance `Rm·cos u − B/2` de O, raccordés aux joints par des arcs convexes de rayon B/2 centrés sur les pivots (rayon Rm) ;
- **côté extérieur** : idem, segments à distance `Rm·cos u + B/2`, raccordés par des arcs convexes de même rayon.

D'où les extrema radiaux :

```
r_int_min = Rm · cos u − B/2                              (à mi-longueur)
r_int_max = √( Rm² + B²/4 − Rm · B · cos u )              (aux tangences)
r_ext_min = Rm · cos u + B/2                              (à mi-longueur)
r_ext_max = Rm + B/2                                      (aux joints)
```

Contrainte de centrage `Ei_min = Ee_min` :

```
g(u) = (Rm·cos u + B/2) + √( Rm² + B²/4 − Rm·B·cos u )  −  2·Ra  =  0
```

**Résolution :** on montre que `g` est strictement décroissante tant que `2·Rm·cos u > B` (condition équivalente à `Ri > 0`, toujours vraie dans le domaine utile). **Bissection** sur `]0 ; 45°]`, tolérance `1e-10 rad`.

### 5.4 Le point délicat — pourquoi `Ee_max + Ei_min < B`

Aux joints, l'extremum radial du contour extérieur est bien atteint dans l'axe du pivot, à `Rm + B/2`. Mais côté intérieur, l'extremum radial **n'est pas** atteint au droit du joint (où le contour vaut `Rm − B/2`) : il est atteint aux **deux points de tangence** entre l'arc de rotule et les rives droites, situés de part et d'autre du joint.

Ces points sont plus éloignés de O, puisque `Rm² + B²/4 − Rm·B·cos u > (Rm − B/2)²` dès que `u > 0`. Autrement dit : au droit du joint, la largeur B n'est pas portée radialement, et la relation `Ee_max + Ei_min = B` cesse d'être exacte. L'écart croît en `Rm·B·(1 − cos u)`, négligeable aux faibles α mais atteignant plusieurs millimètres près du seuil de 45°.

**Position angulaire des tangences** (information, non affichée par défaut) : décalées de part et d'autre du joint de

```
δ = arcsin( (B/2) · sin u / Ri )
```

### 5.5 Sorties

```
α, Rm
Ri = r_int_max = √( Rm² + B²/4 − Rm·B·cos u )
Re = r_ext_max = Rm + B/2
angle de déviation de la bordure intérieure = 180° − α   (angle rentrant)

Ei_min = Ra − Ri
Ei_max = Ra − r_int_min
Ee_min = r_ext_min − Ra
Ee_max = Re − Ra
```

---

## 6. Découpage de l'arc complet

L'ouverture totale `β` est une donnée d'entrée. Une fois α déterminé :

```
n  = floor( β / α )                    nombre d'éléments entiers
βr = β − n · α                         angle résiduel
```

**Comportement retenu (option 1) :** α n'est **pas** recalé sur `β/n`. Le module affiche `n` et signale le reliquat sans le résoudre :

- si `βr < 0,01°` : afficher « arc couvert exactement par n éléments » ;
- sinon : afficher `n` éléments entiers, plus la mention **« élément spécial à ajuster »**, avec l'angle résiduel `βr` en degrés décimaux et la corde correspondante au rayon Rm : `cr = 2 · Rm · sin(βr / 2)`.

Le module ne dimensionne pas cet élément spécial ; c'est un point volontairement laissé au jugement du modéliste.

*Sortie chiffrée demandée : le nombre de pièces. Pas de développée totale ni de métré cumulé.*

---

## 7. Validations et messages d'erreur

Chaque contrôle en échec produit un message explicite **identifiant le paramètre bloquant**, et non un message générique.

| # | Condition d'erreur | Portée | Message |
|---|---|---|---|
| V1 | `Ra ≤ 0` ou `B ≤ 0` ou `Lm ≤ 0` | tous | paramètre non strictement positif |
| V2 | `β ≤ 0` ou `β > 360°` | tous | ouverture d'arc hors domaine |
| V3 | `j < 0` | type 3 | jeu négatif interdit |
| V4 | `Lm ≥ 2·Ra` | tous | corde supérieure au diamètre : arc impossible |
| V5 | `2·Ra − B ≤ 0` | type 2 | largeur d'élément incompatible avec le rayon |
| V6 | `Ri ≤ 0` après résolution | tous | l'élément recouvre le centre de l'arc |
| V7 | `2·Rm·cos u ≤ B` | type 3 | configuration de rotule dégénérée |
| V8 | `α > 45°` après résolution | tous | angle par élément trop ouvert : le modèle polygonal n'est plus pertinent (réduire Lm ou augmenter Ra) |
| V9 | non-convergence de la bissection | types 1 et 3 | échec de résolution numérique |

V8 est un blocage, pas un avertissement.

---

## 8. Sorties et précision

### 8.1 Affichage

- **Longueurs :** arrondi au **millimètre**.
- **Angles :** **degrés décimaux**, arrondi au dixième de degré (0,1°).
- Calcul interne en double précision, sans arrondi intermédiaire. L'arrondi est appliqué uniquement à l'affichage et à l'export.

### 8.2 Tableau de résultats

| Grandeur | Type 1 | Type 2 | Type 3 |
|---|---|---|---|
| α | ✓ | ✓ | ✓ |
| Ra (rappel) | ✓ | ✓ | ✓ |
| Rm, Ri, Re | ✓ | ✓ | ✓ |
| Li, Lm, Le | ✓ | — | — |
| angle de coupe (scie à onglet) | ✓ | — | — |
| angle rentrant (180° − α) | — | ✓ | ✓ |
| ouverture O | — | ✓ | — |
| Ei min / Ei max | ✓ | ✓ | ✓ |
| Ee min / Ee max | ✓ | ✓ | ✓ |
| nombre d'éléments n | ✓ | ✓ | ✓ |
| angle résiduel βr + corde cr | ✓ | ✓ | ✓ |

---

## 9. Dessin

### 9.1 Vue principale

Représentation d'un tronçon de **3 éléments** consécutifs :

- les 3 éléments dessinés selon leur contour réel (trapèze / rectangle / bordure à extrémités arrondies) ;
- les **4 rayons en trait d'axe fin** : Ra bleu, Rm rouge, Re vert, Ri brun ;
- les rayons vecteurs aux joints, en trait fin, jusqu'au centre O ;
- la cotation de l'angle α au centre ;
- selon le type : angle de coupe (type 1), angle rentrant et ouverture O (type 2), angle rentrant et rotule (type 3) ;
- **barre d'échelle graduée** (bibliothèque commune).

### 9.2 Cotation des débords

La cotation des quatre valeurs `Ei min`, `Ei max`, `Ee min`, `Ee max` est un **objectif souhaitable mais non bloquant** : à faible α et faible B/Ra, les quatre cotes se superposent et deviennent illisibles.

**Comportement retenu :** un interrupteur d'affichage « cotation des débords ». Quand il est actif, le module tente le placement ; si la détection de collision indique un chevauchement, les cotes sont reportées en dehors du dessin avec ligne de rappel. Les valeurs restent en toutes lettres dans le tableau de résultats, qui fait foi.

### 9.3 Gabarit de coupe imprimable (type 1 uniquement)

Génération d'un **gabarit à l'échelle 1:1** représentant un élément trapézoïdal complet (Li, Lm, Le, B, angle de coupe), destiné à être imprimé, découpé et reporté sur la planche.

- format d'export dédié, indépendant de l'export PNG illustratif ;
- respect strict de l'échelle 1:1 à l'impression ;
- **repère de contrôle dimensionnel** imprimé sur le gabarit (segment coté de 100 mm) permettant de vérifier que l'imprimante n'a pas appliqué de mise à l'échelle ;
- si l'élément dépasse le format de page, pavage automatique sur plusieurs pages avec marques de raccord.

### 9.4 Export

Export PNG haute qualité à **DPI configurable** (bibliothèque commune). Barre d'échelle incluse.

---

## 10. Bibliothèque de modèles

### 10.1 Structure

Bibliothèque **partagée entre tous les projets** du module.

Une entrée décrit un modèle de support :

```
{
  id          : identifiant interne
  nom         : libellé utilisateur
  type        : 1 | 2 | 3
  B           : largeur          [mm]
  Lm          : longueur médiane [mm]   (entraxe des rotules si type 3)
  jeu         : [mm]                    (type 3 uniquement, défaut 0)
  commentaire : texte libre, optionnel
}
```

### 10.2 Règle d'insertion

Conformément au principe établi sur le module « enveloppe latérale » : **l'insertion d'un modèle dans un projet en crée une copie figée**. Modifier ultérieurement l'entrée de bibliothèque n'affecte aucun projet existant. Le projet conserve trace du nom d'origine à titre informatif.

### 10.3 Opérations

Créer, dupliquer, modifier, supprimer une entrée. Export / import de la bibliothèque complète au format JSON, indépendamment de l'export des projets.

---

## 11. Conformité au scaffold RailTools

| Exigence | Application à Arc2Poly |
|---|---|
| i18n complet dès l'origine | oui — français langue de référence |
| Projets utilisateur nommés | oui — sauvegarde / chargement / export / import individuels |
| Export / import global de l'environnement | oui — distinct de l'export projet |
| Versionnement `major.minor` indépendant | oui, avec `CHANGELOG.md` propre au module |
| Numéro de build incrémenté systématiquement | oui |
| Texte descriptif public | oui — cf. §1.3 |
| Bibliothèque commune : export PNG à DPI configurable | consommée |
| Bibliothèque commune : barre d'échelle graduée | consommée |
| Bibliothèque commune : moteur de géométrie de voie | **non concerné** — Arc2Poly n'utilise que de la trigonométrie circulaire élémentaire, sans dépendance au moteur de géométrie |
| Monorepo pnpm, package dédié, portail Next.js | oui |

---

## 12. Checklist de conformité

À cocher en fin de développement.

**Calcul**

- [ ] Type 1 : bissection convergente sur tout le domaine admissible
- [ ] Type 1 : `Re − Ri = B / cos u` vérifié
- [ ] Type 2 : formule analytique, aucune itération
- [ ] Type 2 : `Rm > Ra` constaté et non traité comme une anomalie
- [ ] Type 3 : `Lm* = Lm + j` appliqué partout
- [ ] Type 3 : `Ri` calculé par la formule de tangence, pas par `Rm − B/2`
- [ ] Les 3 types : `Ei_min = Ee_min` vérifié à `1e-6 mm` près
- [ ] Les 3 types : `Ee_min + Ei_max = B` vérifié à `1e-6 mm` près
- [ ] Type 3 : `Ee_max + Ei_min < B` strictement, écart croissant avec α

**Découpage**

- [ ] `n = floor(β / α)`, α non recalé
- [ ] Angle résiduel et corde résiduelle affichés
- [ ] Cas `βr ≈ 0` correctement détecté

**Validations**

- [ ] Les 9 contrôles V1 à V9 implémentés
- [ ] Chaque message nomme le paramètre bloquant
- [ ] `α > 45°` bloque effectivement

**Sorties**

- [ ] Longueurs au mm, angles au dixième de degré
- [ ] Aucun arrondi intermédiaire dans la chaîne de calcul
- [ ] Tableau conforme au §8.2, colonnes non pertinentes masquées selon le type

**Dessin**

- [ ] 3 éléments, 4 rayons en trait d'axe aux couleurs spécifiées
- [ ] Barre d'échelle présente
- [ ] Interrupteur de cotation des débords
- [ ] Gabarit 1:1 type 1 avec repère de contrôle de 100 mm
- [ ] Pavage multi-pages si nécessaire
- [ ] Export PNG à DPI configurable

**Bibliothèque et scaffold**

- [ ] Bibliothèque partagée entre projets
- [ ] Copie figée à l'insertion
- [ ] Export / import JSON de la bibliothèque
- [ ] i18n, projets nommés, versionnement, CHANGELOG, build, texte public

---

## 13. Points laissés ouverts

1. **Dimensionnement de l'élément spécial** en fin d'arc : hors périmètre v1, à reconsidérer si l'usage le réclame.
2. **Comportement réel du jeu au sol** (type 3) : le modèle retenu suppose une butée côté extérieur de la courbe. À confronter à l'observation ; le cas échéant, une variante « butée intérieure » se traduirait par `Lm* = Lm − j`.
3. **Mode inverse** (Ra, B, n → Lm exact) : écarté pour la v1, mais pertinent pour le type 1 où l'utilisateur maîtrise la découpe. À reconsidérer en v0.2.
