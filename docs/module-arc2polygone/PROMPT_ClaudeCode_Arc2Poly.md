# Prompt Claude Code — Module RailTools « Arc2Poly »

---

## Documents de référence — à lire intégralement avant toute écriture de code

Lis ces quatre documents dans cet ordre. Ils font autorité ; le présent prompt ne fait que les instancier pour ce module.

1. **`scaffold-module.md`** — gabarit standard d'un module RailTools. Structure du package, arborescence, conventions de nommage, i18n, gestion des projets nommés, versionnement `major.minor`, `CHANGELOG.md`, numérotation des builds, texte descriptif public. **Aucun écart au gabarit n'est admis** sans justification explicite remontée avant implémentation.

2. **`integration.md`** — intégration au monorepo et au portail : déclaration du package dans les workspaces pnpm, enregistrement dans le portail Next.js, consommation de la bibliothèque commune, build et déploiement Vercel.

3. **`pieges-a-eviter.md`** — erreurs récurrentes constatées sur les modules précédents. **À relire avant de coder chaque partie**, pas seulement au démarrage.

4. **`CDC_Arc2Poly_v0.1.md`** — cahier des charges métier du présent module. C'est la source unique de vérité pour la géométrie, les formules, les validations, les sorties et le dessin.

**Règle de préséance en cas de contradiction :** `pieges-a-eviter.md` > `scaffold-module.md` > `integration.md` > `CDC_Arc2Poly_v0.1.md` > le présent prompt. Si tu détectes une contradiction, **arrête-toi et signale-la** au lieu de trancher seul.

---

## 1. Objectif

Développer le module **Arc2Poly** : discrétisation d'un arc de voie circulaire en une suite d'éléments de support rectilignes, pour trois familles de supports (planches trapézoïdales, pavés rectangulaires, bordures à emboîtement).

Le module respecte le scaffold RailTools, consomme la bibliothèque commune (export PNG à DPI configurable, barre d'échelle graduée) et **n'utilise pas** le moteur de géométrie de voie de la bibliothèque commune — la trigonométrie nécessaire est élémentaire et locale au module.

---

## 2. Formules — à recopier telles quelles

Notation : `u = α/2`. Toutes les longueurs en mm, tous les angles en radians dans le calcul, convertis en degrés décimaux à l'affichage seulement.

### 2.1 Type 1 — planches trapézoïdales, coupes radiales

```
Rm = Lm / (2 · sin u)
Ri = Rm − B / (2 · cos u)
Re = Rm + B / (2 · cos u)
Li = 2 · Ri · sin u
Le = 2 · Re · sin u
angle de coupe (réglage scie à onglet) = u
```

Équation de centrage à résoudre en `u` :

```
f(u) = Lm · (1 + cos u) / (2 · sin u) − (B/2) · (1 − cos u) / cos u − 2·Ra
```

`f` est **strictement décroissante** sur `]0 ; π/4]`. Résolution par **bissection** sur cet intervalle, tolérance `1e-10 rad`, 200 itérations maximum. Si `f(π/4) > 0`, il n'existe pas de solution avec `α ≤ 45°` → erreur V8.

Débords :

```
Ei_min = Ra − Ri
Ei_max = Ra − Ri · cos u
Ee_min = Re · cos u − Ra
Ee_max = Re − Ra
```

### 2.2 Type 2 — pavés rectangulaires, contact par l'angle intérieur

**Solution analytique fermée — ne pas itérer.**

```
u  = 2 · arctan[ Lm / (2 · (2·Ra − B)) ]
α  = 2u

Ri    = Lm / (2 · sin u)
d_int = Ri · cos u
d_ext = d_int + B
Re    = √( (Lm/2)² + d_ext² )
Rm    = √( (Lm/2)² + (d_int + B/2)² )

O = 2 · B · sin u                      (ouverture, mesurée sur la corde)
angle rentrant = π − α
```

Débords :

```
Ei_min = Ra − Ri
Ei_max = Ra − d_int
Ee_min = d_ext − Ra
Ee_max = Re − Ra
```

**Attention :** dans ce type `Rm > Ra`. C'est correct, ne pas « corriger ».

### 2.3 Type 3 — bordures à emboîtement (rotule de rayon B/2)

`Lm` est l'**entraxe des centres de rotule**. Jeu `j` (défaut 0) modélisé comme allongement de l'entraxe effectif :

```
Lm* = Lm + j
Rm  = Lm* / (2 · sin u)
```

Équation de centrage à résoudre en `u` :

```
g(u) = (Rm·cos u + B/2) + √( Rm² + B²/4 − Rm·B·cos u ) − 2·Ra
```

`g` est **strictement décroissante** tant que `2·Rm·cos u > B`. Bissection sur `]0 ; π/4]`, mêmes paramètres qu'au type 1.

```
Ri = √( Rm² + B²/4 − Rm·B·cos u )      ← formule de tangence, PAS Rm − B/2
Re = Rm + B/2
angle rentrant = π − α
```

Débords :

```
Ei_min = Ra − Ri
Ei_max = Ra − (Rm·cos u − B/2)
Ee_min = (Rm·cos u + B/2) − Ra
Ee_max = Re − Ra
```

**Point le plus facile à rater du module :** l'extremum radial intérieur du type 3 n'est **pas** au droit du joint. Il est atteint aux deux points de tangence entre l'arc de rotule et les rives droites, décalés de `δ = arcsin[ (B/2)·sin u / Ri ]` de part et d'autre du joint. Utiliser `Rm − B/2` comme rayon intérieur est une erreur qui casse la contrainte de centrage. Cf. §5.4 du CDC.

### 2.4 Découpage de l'arc — commun aux trois types

```
n  = floor( β / α )
βr = β − n · α
cr = 2 · Rm · sin( βr / 2 )
```

`α` n'est **jamais** recalé sur `β/n`. Si `βr < 0,01°`, afficher « arc couvert exactement par n éléments » ; sinon afficher `n`, puis la mention « élément spécial à ajuster » avec `βr` et `cr`. Le module ne dimensionne pas cet élément.

---

## 3. Validations

Implémenter les neuf contrôles V1 à V9 du §7 du CDC. Chaque message d'erreur doit **nommer le paramètre bloquant** et, quand c'est possible, indiquer le sens de correction (« réduire Lm ou augmenter Ra »). Pas de message générique.

`α > 45°` (V8) est un **blocage**, pas un avertissement.

---

## 4. Cas de test numériques

Ces valeurs sont calculées en double précision. Tolérance de comparaison : `1e-3 mm` sur les longueurs, `1e-4 °` sur les angles.

### T1 — Type 1, Ra = 2000, B = 200, Lm = 400, β = 90°

```
α       = 11,4482 °
Rm      = 2005,250    Ri = 1904,749    Re = 2105,751
Li      = 379,952     Lm = 400,000     Le = 420,048
coupe   = 5,7241 °
Ei min  = 95,251      Ei max = 104,749
Ee min  = 95,251      Ee max = 105,751
n = 7    βr = 9,8627 °    cr = 344,750
```

### T2 — Type 2, Ra = 2000, B = 200, Lm = 400, β = 90°

```
α        = 12,0512 °
Rm       = 2004,738   Ri = 1905,263    Re = 2104,263
O        = 41,989
rentrant = 167,9488 °
Ei min   = 94,737     Ei max = 105,263
Ee min   = 94,737     Ee max = 104,263
n = 7    βr = 5,6419 °    cr = 197,328
```

Vérifier explicitement `Rm > Ra` sur ce cas.

### T3 — Type 3, Ra = 2000, B = 200, Lm = 400, j = 0, β = 90°

```
α        = 11,4511 °
Rm       = 2004,738   Ri = 1905,263    Re = 2104,738
rentrant = 168,5489 °
Ei min   = 94,737     Ei max = 105,263
Ee min   = 94,737     Ee max = 104,738
n = 7    βr = 9,8422 °    cr = 343,947
```

### T4 — Type 3 avec jeu, Ra = 2000, B = 200, Lm = 400, j = 5, β = 90°

```
α        = 11,5941 °
Rm       = 2004,857   Ri = 1905,396    Re = 2104,857
rentrant = 168,4059 °
Ei min   = 94,604     Ei max = 105,396
Ee min   = 94,604     Ee max = 104,857
n = 7    βr = 8,8416 °    cr = 309,073
```

### T5 — Type 1, courbure serrée, Ra = 1000, B = 150, Lm = 500, β = 60°

```
α       = 28,4666 °
Rm      = 1016,794    Ri = 939,419     Re = 1094,169
Li      = 461,951     Lm = 500,000     Le = 538,049
coupe   = 14,2333 °
Ei min  = 60,581      Ei max = 89,419
Ee min  = 60,581      Ee max = 94,169
n = 2    βr = 3,0668 °    cr = 54,418
```

### Invariants à tester sur les cinq cas

```
Ei_min = Ee_min                        à 1e-9 mm près   (contrainte de centrage)
Ee_min + Ei_max = B                    à 1e-9 mm près   (les trois types)
Ee_max + Ei_min = B / cos u            type 1   → T1 : 201,002254   T5 : 154,750436
Ee_max + Ei_min < B  strictement       type 3   → T3 : 199,474997   T4 : 199,461824
```

Ce dernier invariant est le test de non-régression qui détecte l'erreur `Ri = Rm − B/2` décrite en §2.3.

### Cas d'erreur à couvrir

| Entrées | Attendu |
|---|---|
| `Lm = 4500, Ra = 2000` | V4 — corde supérieure au diamètre |
| type 2, `Ra = 100, B = 200` | V5 — largeur incompatible avec le rayon |
| `Ra = 500, B = 200, Lm = 400` | V8 — α au-delà de 45° (blocage) |
| type 3, `j = −1` | V3 — jeu négatif |
| `β = 400` | V2 — ouverture hors domaine |

---

## 5. Interface et sorties

- Sélecteur de type (1 / 2 / 3) ; le formulaire d'entrée s'adapte (le champ `jeu` n'apparaît qu'au type 3).
- Tableau de résultats conforme au §8.2 du CDC : **les colonnes non pertinentes pour le type sélectionné sont masquées**, pas affichées vides ou à zéro.
- Longueurs arrondies au **mm**, angles au **dixième de degré**, en degrés décimaux. Aucun arrondi intermédiaire dans la chaîne de calcul — l'arrondi n'intervient qu'à l'affichage et à l'export.

---

## 6. Dessin

### 6.1 Vue principale

Tronçon de **3 éléments** consécutifs, contour réel selon le type (trapèze / rectangle / bordure à extrémités arrondies).

Les quatre rayons en **trait d'axe fin** aux couleurs imposées :

| Rayon | Couleur |
|---|---|
| Ra | bleu |
| Rm | rouge |
| Ri | brun |
| Re | vert |

Plus : rayons vecteurs aux joints en trait fin jusqu'au centre, cotation de l'angle α, et selon le type l'angle de coupe (1), l'angle rentrant et l'ouverture O (2), l'angle rentrant et la rotule (3).

**Barre d'échelle graduée** issue de la bibliothèque commune, obligatoire.

### 6.2 Cotation des débords

Interrupteur d'affichage « cotation des débords ». Quand il est actif, tenter le placement des quatre cotes `Ei min`, `Ei max`, `Ee min`, `Ee max` ; en cas de collision détectée, reporter les cotes hors du dessin avec ligne de rappel. Ce n'est pas bloquant : le tableau de résultats fait foi.

### 6.3 Gabarit de coupe 1:1 — type 1 uniquement

Export dédié, distinct de l'export PNG illustratif. Contraintes :

- échelle **strictement 1:1** à l'impression ;
- **repère de contrôle dimensionnel** imprimé : un segment coté de 100 mm permettant à l'utilisateur de vérifier que son pilote d'impression n'a pas appliqué de mise à l'échelle ;
- si l'élément dépasse le format de page, pavage automatique multi-pages avec marques de raccord.

### 6.4 Export

Export PNG haute qualité, **DPI configurable**, via la bibliothèque commune. Barre d'échelle incluse dans l'export.

---

## 7. Bibliothèque de modèles

Bibliothèque **partagée entre tous les projets** du module.

```
{
  id          : string        identifiant interne
  nom         : string        libellé utilisateur
  type        : 1 | 2 | 3
  B           : number        mm
  Lm          : number        mm  (entraxe des rotules si type 3)
  jeu         : number        mm  (type 3 uniquement, défaut 0)
  commentaire : string        optionnel
}
```

**Règle d'insertion — identique au module « enveloppe latérale » :** insérer un modèle dans un projet en crée une **copie figée**. Modifier ensuite l'entrée de bibliothèque n'affecte aucun projet existant. Le projet conserve le nom d'origine à titre informatif seulement.

Opérations : créer, dupliquer, modifier, supprimer. Export / import JSON de la bibliothèque complète, **indépendant** de l'export des projets.

---

## 8. Texte descriptif public

À reprendre tel quel depuis le §1.3 du CDC, sans reformulation.

---

## 9. Livrables

1. Le package du module, conforme au scaffold et intégré au monorepo selon `integration.md`.
2. `CHANGELOG.md` du module initialisé en `0.1.0`.
3. Suite de tests couvrant les cinq cas T1–T5, les quatre invariants et les cinq cas d'erreur.
4. La checklist de conformité du §12 du CDC, renseignée.

---

## 10. Avant de commencer

Relis `pieges-a-eviter.md`. Si un point du présent prompt contredit l'un des quatre documents de référence, **signale-le et attends** — ne tranche pas seul.
