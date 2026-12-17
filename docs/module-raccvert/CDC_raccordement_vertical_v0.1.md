# Cahier des charges métier — Module **Raccordement Vertical**

### RailTools — Profil en long / Raccordement vertical

**Version :** 0.1  
**Date :** 2026-07-16  
**Statut :** Prêt pour Claude Code

---

## 1. Objet et périmètre

Le module **Raccordement Vertical** calcule le raccordement en profil en long de deux tronçons de voie de pentes i₀ et iₙ (en ‰) par un arc de cercle de rayon R, et matérialise cet arc par une polyligne de segments plats de voie.

Il couvre tous les cas géométriques : sommet convexe (dos d'âne), creux concave, et versants (raccordement de deux pentes de même sens).

---

## 2. Vocabulaire et conventions

| Symbole  | Définition                                                           |
| -------- | -------------------------------------------------------------------- |
| i₀       | Pente du tronçon amont en ‰, signée (+ = montant, − = descendant)    |
| iₙ       | Pente du tronçon aval en ‰, signée                                   |
| ΔI       | Variation angulaire totale = iₙ − i₀ en ‰ (≈ rad × 1000)             |
| V        | Sommet théorique = intersection des deux droites de pente            |
| K_V, H_V | Coordonnées horizontale et verticale de V (mm modèle)                |
| TC       | Point de tangence amont = début de courbe                            |
| CT       | Point de tangence aval = fin de courbe                               |
| T        | Longueur de tangente (distance horizontale V–TC = V–CT)              |
| R        | Rayon de l'arc théorique (mm, signé : R > 0 concave, R < 0 convexe)  |
| f        | Flèche verticale au droit de V (distance verticale entre V et l'arc) |
| P        | Point remarquable sur l'arc (voir §5.4)                              |
| n        | Nombre de segments plats                                             |
| L        | Longueur horizontale uniforme d'un segment plat                      |
| Δi       | Différence de pente entre deux segments consécutifs (‰)              |
| R_int    | Rayon de l'arc interne (tangent aux milieux des segments)            |

**Toutes les cotes sont en millimètres modèle réduit.**  
**Les pentes sont en pour-mille (‰), sans décimales en affichage.**

---

## 3. Cas géométriques

| Cas | i₀  | iₙ  | ΔI  | Forme             | Point remarquable P                 |
| --- | --- | --- | --- | ----------------- | ----------------------------------- |
| A   | +   | −   | < 0 | Dos d'âne convexe | Sommet (pente = 0), distinct de V   |
| B   | −   | +   | > 0 | Creux concave     | Fond (pente = 0), distinct de V     |
| C   | +   | +   | < 0 | Versant convexe   | Projection verticale de V sur l'arc |
| D   | +   | +   | > 0 | Versant concave   | Projection verticale de V sur l'arc |
| E   | −   | −   | < 0 | Versant convexe   | Projection verticale de V sur l'arc |
| F   | −   | −   | > 0 | Versant concave   | Projection verticale de V sur l'arc |

> **Règle :** si ΔI = 0, les deux tronçons sont parallèles → erreur, raccordement impossible.

---

## 4. Formules fondamentales

L'hypothèse des petits angles est retenue (|ΔI| en ‰ ≪ 1000). Toutes les longueurs sont horizontales.

### 4.1 Relations arc ↔ T ↔ f ↔ R

```
ΔI_rad = ΔI / 1000          (conversion ‰ → rad)

T   = |R| · |ΔI_rad| / 2    (longueur de tangente)
f   = T² / (2·|R|)           (flèche verticale, toujours positive)
    = |R| · ΔI_rad² / 8

Inversement :
  R depuis T  : |R| = 2T / |ΔI_rad|
  R depuis f  : |R| = T² / (2f)  avec T = √(2·f·|R|) → |R| = 2f / ΔI_rad²  ×  (à itérer ou formule directe)
              : |R| = 8f / ΔI_rad²
  T depuis f  : T = √(2·f·|R|)   (une fois R connu)
```

Récapitulatif des trois formes directes (entrée → calcul de R) :

| Entrée connue | Formule de R            |
| ------------- | ----------------------- |
| R donné       | — (direct)              |
| f donné       | \|R\| = 8f / ΔI_rad²    |
| T donné       | \|R\| = 2T / \|ΔI_rad\| |

Le signe de R est déterminé par le signe de ΔI : R = −\|R\| si ΔI < 0 (convexe), R = +\|R\| si ΔI > 0 (concave).

### 4.2 Coordonnées des points clés

```
K_TC = K_V − T
H_TC = H_V − i₀/1000 · (−T)  =  H_V + i₀ · T / 1000

K_CT = K_V + T
H_CT = H_V + iₙ · T / 1000     (avec signe)
```

> Vérification : H_TC et H_CT doivent satisfaire H_TC − H_CT = (i₀ − iₙ)/1000 · 2T = −ΔI_rad · 2T (cohérence).

### 4.3 Point remarquable P

**Cas A et B** (pentes de signes opposés) : P est le point de pente nulle sur l'arc.

```
K_P = K_V − i₀ / (ΔI_rad) · ... 
```

Plus précisément, en paramétrant l'arc par la distance horizontale x depuis TC :

```
i(x) = i₀ + ΔI_rad · x / (2T) · 1000   [pente en ‰ au point x depuis TC]
i(x) = 0  →  x_P = − i₀ · 2T / (ΔI_rad · 1000)   =  i₀ · 2T / (ΔI · ... )
```

Forme simplifiée :

```
x_P = |i₀| / |ΔI| · 2T     (distance horizontale depuis TC)
K_P = K_TC + x_P
H_P = H_TC + i₀/1000 · x_P  −  x_P² / (2·|R|) · signe_courbure
```

Avec signe_courbure = +1 si concave (creux), −1 si convexe (dos d'âne).

**Cas C, D, E, F** (pentes de même sens) : P est la projection verticale de V sur l'arc.

```
K_P = K_V
H_P = H_V − f · signe(ΔI)     [l'arc est en dessous de V si convexe, au-dessus si concave]
i_P = (i₀ + iₙ) / 2           [pente au droit de V = moyenne des deux pentes]
```

### 4.4 Segments plats

Les segments sont répartis **uniformément en longueur horizontale** sur la totalité 2T.

```
L = 2T / n                        (longueur de chaque segment)
Δi_eff = ΔI / n                  (différence de pente entre segments consécutifs, en ‰)
```

Numérotation des segments k = 1 … n :

```
K_début(k) = K_TC + (k−1) · L
K_fin(k)   = K_TC + k · L
x_milieu(k) = K_TC + (k − 0.5) · L

pente_k = i₀ + (k − 0.5) · Δi_eff          (pente en ‰ du segment k)

H_milieu(k) sur l'arc : H_arc(x) = H_TC + i₀/1000 · x − x² / (2R) · (ΔI_rad/(2T)) · x
```

Formule de l'arc (parabole approchée sous hypothèse petits angles) :

```
H_arc(x) = H_TC + i₀/1000 · x + ΔI_rad/(4T) · x²  · signe(ΔI)
          = H_TC + i₀/1000 · x + x²/(4T) · ΔI/1000
```

Les extrémités des segments (inscrits) sont sur cet arc. Le H de chaque extrémité :

```
H_k_début = H_arc(K_début(k) − K_TC)
H_k_fin   = H_arc(K_fin(k) − K_TC)
```

### 4.5 Rayon interne R_int

R_int est le rayon de l'arc tangent aux milieux de chaque segment.

```
|R_int| = |R| − L² / (8f_segment)
```

Sous approximation petits angles, en utilisant la sagitta d'un segment de longueur L sur l'arc de rayon R :

```
sagitta_segment = L² / (8·|R|)

|R_int| = |R| − sagitta_segment · ...
```

Formule exacte : l'arc interne est tangent au milieu de chaque segment, donc il est décalé vers le centre de courbure d'une distance égale à la sagitta du demi-segment :

```
|R_int| = |R| − L²/(8·|R|)     (premier ordre)
```

> Note : R_int et R sont de même signe.

---

## 5. Modes de calcul

### 5.1 Entrées communes (tous modes)

| Champ | Type             | Description          |
| ----- | ---------------- | -------------------- |
| i₀    | Nombre signé (‰) | Pente tronçon amont  |
| iₙ    | Nombre signé (‰) | Pente tronçon aval   |
| K_V   | Nombre (mm)      | Abscisse du sommet V |
| H_V   | Nombre (mm)      | Altitude du sommet V |

### 5.2 Approche 1 — Arc défini, segments déduits

**Onglet Approche 1**

#### Partie 1 — Définition de l'arc

L'utilisateur choisit **une** des trois entrées :

| Option | Entrée          | Calcul                                      |
| ------ | --------------- | ------------------------------------------- |
| 1a     | R (mm, signé)   | T = \|R\|·\|ΔI_rad\|/2 ; f = T²/(2\|R\|)    |
| 1b     | f (mm, positif) | \|R\| = 8f/ΔI_rad² ; T = \|R\|·\|ΔI_rad\|/2 |
| 1c     | T (mm, positif) | \|R\| = 2T/\|ΔI_rad\| ; f = T²/(2\|R\|)     |

Résultats Partie 1 : R, T, f, K_TC, H_TC, K_CT, H_CT, K_P, H_P, i_P.

#### Partie 2 — Matérialisation par segments

L'utilisateur choisit **une** des deux options :

| Option | Entrée       | Calcul                                           |
| ------ | ------------ | ------------------------------------------------ |
| 2a     | Δi cible (‰) | n = ⌈\|ΔI\| / \|Δi\|⌉ ; L = 2T/n ; Δi_eff = ΔI/n |
| 2b     | L (mm)       | n = ⌈2T / L⌉ ; L_eff = 2T/n ; Δi_eff = ΔI/n      |

> En option 2b, la longueur saisie est arrondie pour que n segments couvrent exactement 2T : L_eff = 2T/n.

Résultats Partie 2 : n, L_eff, Δi_eff, R_int.

### 5.3 Approche 2 — Segments imposés, arc déduit

**Onglet Approche 2**

L'utilisateur choisit **une** des deux options :

| Option | Entrées          | Calcul                               |
| ------ | ---------------- | ------------------------------------ |
| 2a     | n (entier)       | L = 2T_déduite/n … (voir ci-dessous) |
| 2b     | L (mm) et Δi (‰) | n = ⌈\|ΔI\| / \|Δi\|⌉ ; 2T = n·L     |

En approche 2, K_V et H_V sont fixes. La longueur de tangente T est déduite de la matérialisation :

- **Option 2a** : l'utilisateur saisit n et L → 2T = n·L → T connu → R et f calculés par les formules §4.1.
- **Option 2b** : l'utilisateur saisit L et Δi → n = ⌈|ΔI|/|Δi|⌉ → Δi_eff = ΔI/n → 2T = n·L → T connu → R et f calculés.

Dans les deux cas, K_TC = K_V − T, K_CT = K_V + T, puis H_TC et H_CT par les formules §4.2.

Si n est impair, le segment central est centré sur K_V.

Résultats : R, f, T, R_int, n, L, Δi_eff, puis K_TC, H_TC, K_CT, H_CT, K_P, H_P, i_P.

### 5.4 Règles communes aux deux approches

- Si ΔI = 0 → message d'erreur : « Les deux pentes sont identiques, raccordement impossible. »
- Si l'entrée conduit à R = 0 ou T = 0 → message d'erreur adapté.
- Tous les calculs sont déclenchés **en temps réel** à chaque modification d'un champ.
- Tant que les entrées sont incomplètes ou invalides, la zone résultats affiche un état vide sans message d'erreur intempestif.

---

## 6. Sorties numériques

### 6.1 Caractéristiques du raccordement

| Grandeur | Unité | Description                                  |
| -------- | ----- | -------------------------------------------- |
| ΔI       | ‰     | Variation de pente totale (calculée)         |
| R        | mm    | Rayon de l'arc théorique (signé)             |
| R_int    | mm    | Rayon de l'arc interne                       |
| T        | mm    | Longueur de tangente théorique               |
| f        | mm    | Flèche verticale                             |
| n        | —     | Nombre de segments plats                     |
| L_eff    | mm    | Longueur effective des segments              |
| Δi_eff   | ‰     | Différence de pente effective entre segments |

### 6.2 Tableau des points clés (arc théorique)

Ce tableau présente les points définis par la géométrie de l'arc théorique. TC et CT sont les points de tangence exacts de l'arc.

| Point                            | K (mm) | H (mm) | i avant (‰) | i après (‰) |
| -------------------------------- | ------ | ------ | ----------- | ----------- |
| TC — début de courbe (théorique) | K_TC   | H_TC   | i₀          | i₀ + Δi_eff |
| V — sommet théorique             | K_V    | H_V    | —           | —           |
| P — point remarquable            | K_P    | H_P    | i_P         | i_P         |
| CT — fin de courbe (théorique)   | K_CT   | H_CT   | iₙ − Δi_eff | iₙ          |

> V est l'intersection des deux droites de pente, non situé sur l'arc — affiché à titre informatif, sans pente.  
> Pour P en cas A/B, i avant = i après = 0 ‰.  
> Pour P en cas C–F, i avant = i après = (i₀ + iₙ)/2 ‰.

### 6.3 Tableau des sommets de la polyligne rouge (segments matérialisés)

Ce tableau présente les n+1 joints de la polyligne des segments plats, incluant les TC et CT matérialisés. Ces points sont situés sur l'arc théorique (segments inscrits), mais TC_mat et CT_mat peuvent ne pas coïncider avec TC et CT théoriques — notamment en approche 2 où 2T_mat = n·L peut différer de 2T théorique.

| Point                    | K (mm)   | H (mm)          | i avant (‰) | i après (‰) |
| ------------------------ | -------- | --------------- | ----------- | ----------- |
| TC_mat — début segment 1 | K_TC_mat | H_arc(K_TC_mat) | i₀          | pente_1     |
| Joint 1/2                | K_j1     | H_arc(K_j1)     | pente_1     | pente_2     |
| …                        | …        | …               | …           | …           |
| Joint (n−1)/n            | K_j(n−1) | H_arc(K_j(n−1)) | pente_(n−1) | pente_n     |
| CT_mat — fin segment n   | K_CT_mat | H_arc(K_CT_mat) | pente_n     | iₙ          |

> K_TC_mat = K_V − n·L_eff/2 ; K_CT_mat = K_V + n·L_eff/2.  
> Si n est impair, le segment central est centré sur K_V.  
> pente_k = i₀ + (k − 0,5) · Δi_eff (pente du segment k).  
> H des joints calculé par trigonométrie exacte sur l'arc de rayon R centré en C.

### 6.4 Précision d'affichage

| Grandeur                            | Précision                    |
| ----------------------------------- | ---------------------------- |
| Longueurs (K, H, T, f, L, R, R_int) | mm, 1 décimale si nécessaire |
| Pentes                              | ‰, entier (sans décimale)    |
| n                                   | Entier                       |

---

## 7. Dessin à l'échelle

### 7.1 Paramètres d'échelle

| Paramètre             | Valeurs                           | Description                        |
| --------------------- | --------------------------------- | ---------------------------------- |
| Échelle horizontale   | Saisie libre (ex. 1:50, 1:100, …) | 1 mm dessin = N mm modèle          |
| Déformation verticale | ×1, ×2, ×5, ×10                   | Facteur d'amplification de l'axe H |

L'échelle verticale effective = échelle horizontale / facteur déformation.

Exemple : échelle H 1:100, déformation ×10 → échelle V 1:10.

Affichage dans le dessin : « Éch. H : 1/100 — Éch. V : 1/10 »

### 7.2 Étendue du dessin

| Zone                     | Longueur horizontale |
| ------------------------ | -------------------- |
| Tronçon amont (avant TC) | T                    |
| Raccordement TC → CT     | 2T                   |
| Tronçon aval (après CT)  | T                    |
| **Total**                | **4T**               |

### 7.3 Ligne d'horizon

- H_min = min(H_TC, H_CT, H_P) sur le dessin.
- Valeur proposée = arrondi inférieur au 100 mm de H_min (ex. H_min = 1 234 mm → proposition = 1 200 mm).
- La valeur est pré-remplie dans un champ de saisie modifiable par l'utilisateur.
- La ligne d'horizon est tracée en trait fin horizontal sur toute la largeur du dessin.

### 7.4 Éléments graphiques (ordre de tracé, du bas vers le haut)

| Ordre | Élément                                   | Style                                                                                                                  |
| ----- | ----------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| 1     | Ligne d'horizon                           | Trait fin, couleur neutre                                                                                              |
| 2     | Graduation verticale déformée             | Axe gradué à gauche, valeurs H réelles en mm                                                                           |
| 3     | Graduation horizontale                    | Axe gradué en bas, valeurs K réelles en mm                                                                             |
| 4     | Prolongement tronçon amont (K_V−2T → TC)  | Trait fin                                                                                                              |
| 5     | Prolongement tronçon aval (CT → K_V+2T)   | Trait fin                                                                                                              |
| 6     | Arc théorique TC → CT                     | Trait moyen, tracé par échantillonnage (≥ 200 points), couleur principale                                              |
| 7     | Segments plats rouges (polyligne TC → CT) | Trait moyen, rouge, **au-dessus en z** de l'arc (tracé après lui)                                                      |
| 8     | Points clés                               | Point légèrement plus grand que le trait moyen de l'arc théorique, en noir, avec l'étiquette contenant le nom du point |

> Les éléments 4 et 5 représentent les droites de pente i₀ et iₙ prolongées au-delà de TC et CT jusqu'aux bords du dessin.  
> L'arc est tracé par trigonométrie circulaire exacte : le centre de courbure C est situé à la verticale du milieu de l'arc (K_V, H_V ± |R|), et chaque point de l'arc est obtenu par rotation angulaire depuis C. L'arc est échantillonné en ≥ 200 points régulièrement répartis en angle, reliés en polyligne, avec transformation d'échelle appliquée.  
> « Au-dessus en z » signifie tracé après l'arc dans l'ordre de rendu (pas de surimpression de l'encre de l'arc sur les segments).

### 7.5 Déformation d'échelle

Transformation de coordonnées modèle → dessin :

```
x_dessin = (K − K_origine) / echelle_H
y_dessin = (H − H_horizon) / echelle_H · facteur_deformation
```

où K_origine = K_V − 2T et H_horizon = valeur de la ligne d'horizon saisie.

### 7.6 Export

Formats disponibles :

| Format   | Contenu                                                                        | Primitive                   |
| -------- | ------------------------------------------------------------------------------ | --------------------------- |
| PNG      | Dessin haute résolution, DPI configurable                                      | Primitive commune RailTools |
| SVG      | Dessin vectoriel                                                               | Primitive commune RailTools |
| Markdown | Tableau des points clés + tableau polyligne + caractéristiques du raccordement | Primitive commune RailTools |
| PDF      | Idem Markdown, mise en page imprimable                                         | Primitive commune RailTools |

---

## 8. Architecture du module

### 8.1 Conventions RailTools

- Le module suit le **scaffold standard RailTools** (monorepo pnpm, package indépendant, Next.js/React).
- Interface en **français**, architecture i18n dès la mise en place.
- **Sauvegarde de projets** : nom, ensemble des entrées (mode, valeurs), résultats. Save/load/export/import individuels conformes au standard RailTools.
- Versioning indépendant avec CHANGELOG.md, version initiale 0.1.0.

### 8.2 Organisation de l'interface

```
┌─────────────────────────────────────────┐
│  Entrées communes : i₀, iₙ, K_V, H_V   │
├──────────────────┬──────────────────────┤
│  Onglet          │  Onglet              │
│  Approche 1      │  Approche 2          │
│  (arc → segs)    │  (segs → arc)        │
├──────────────────┴──────────────────────┤
│  Zone résultats communs                 │
│  • Caractéristiques du raccordement     │
│  • Tableau des points clés              │
├─────────────────────────────────────────┤
│  Dessin à l'échelle                     │
│  • Paramètres (échelle H, déf. V,       │
│    ligne d'horizon)                     │
│  • Canvas/SVG                           │
│  • Export PNG / SVG                     │
└─────────────────────────────────────────┘
```

> La décision technique sur l'implémentation des onglets (tabs, accordéon, ou autre) est laissée à Claude Code selon les conventions de la pile RailTools existante.

### 8.3 Calcul en temps réel

Tous les résultats sont recalculés à chaque événement `onChange` sur les champs d'entrée. Aucun bouton « Calculer » n'est nécessaire.

### 8.4 Primitives communes identifiées

| Primitive                                     | Usage dans ce module            |
| --------------------------------------------- | ------------------------------- |
| Export PNG haute résolution                   | Export du dessin                |
| Barre d'échelle graduée horizontale           | Graduation K                    |
| *(nouveau)* Barre d'échelle graduée verticale | Graduation H déformée           |
| *(nouveau)* Dessin avec échelle déformée      | Transformation x/y avec facteur |

Les deux nouvelles primitives sont candidates à intégration dans la bibliothèque commune RailTools.

---

## 9. Texte descriptif public du module

> **Sommet Vertical** — Ce module calcule le raccordement en profil en long de deux tronçons de voie de pentes différentes par un arc de cercle. À partir des pentes des deux tronçons et des coordonnées du sommet théorique, il détermine les caractéristiques géométriques du raccordement (rayon, flèche, longueur de tangente) et la matérialisation pratique par des segments plats de voie. Il produit un tableau des points clés (début et fin de courbe, point haut ou bas) et un dessin à l'échelle avec déformation verticale configurable.
> 
> **Limites :** calcul en profil en long uniquement (2D vertical). Hypothèse des petits angles (pentes ≪ 100 %). Arc circulaire uniquement. Pas de prise en compte du devers, des tolérances de pose, ni des règles de construction spécifiques à un réseau ou un écartement donné.

---

## 10. Liste de conformité (checklist Claude Code)

- [ ] Entrées communes : i₀, iₙ, K_V, H_V avec validation (ΔI ≠ 0)
- [ ] Onglet Approche 1 : sélecteur entrée arc (R / f / T) + sélecteur segments (Δi / L)
- [ ] Onglet Approche 2 : sélecteur segments (n / L+Δi)
- [ ] Calcul temps réel sur tous les champs
- [ ] Détection et affichage des 6 cas géométriques (A à F)
- [ ] Calcul de R, T, f, R_int, n, L_eff, Δi_eff
- [ ] Coordonnées et pentes de TC, V, P, CT
- [ ] Calcul du point remarquable P (cas A/B vs C–F)
- [ ] Tableau des points clés (arc théorique) : TC théorique, V, P, CT théorique avec i avant/après
- [ ] Tableau séparé des sommets de la polyligne rouge : TC_mat, n−1 joints, CT_mat avec K, H, i avant/après
- [ ] Dessin : transformation d'échelle avec déformation verticale
- [ ] Dessin : ligne d'horizon avec valeur pré-remplie modifiable
- [ ] Dessin : tronçons amont/aval sur longueur T de part et d'autre
- [ ] Dessin : arc théorique par échantillonnage (≥ 200 points)
- [ ] Dessin : segments rouges tracés après l'arc (z-order supérieur)
- [ ] Dessin : graduation H (verticale, valeurs réelles, échelle déformée)
- [ ] Dessin : graduation K (horizontale, valeurs réelles)
- [ ] Dessin : affichage des deux valeurs d'échelle
- [ ] Export PNG haute résolution
- [ ] Export SVG
- [ ] Export Markdown (tableaux + caractéristiques)
- [ ] Export PDF (mise en page imprimable)
- [ ] Sauvegarde/chargement de projets (standard RailTools)
- [ ] Architecture i18n (français par défaut)
- [ ] Versioning 0.1.0 + CHANGELOG.md
- [ ] Texte descriptif public intégré
