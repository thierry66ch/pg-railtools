# Cahier des charges — Module « Profil en long »

**Statut :** Draft v0.1 — annexe métier au scaffold standard
**Portée :** Ce document décrit exclusivement la logique métier du module. Il complète (et n'écrase pas) le cahier des charges du socle commun (portail + librairie commune) et le scaffold standardisé de la pile de développement.

---

## 1. Objet du module

Le module calcule un **tracé de profil en long** (raccordement vertical) reliant un tronçon de voie de départ **S** à un tronçon de voie d'arrivée **E**, en franchissant par-dessus un **obstacle** défini par trois points, à l'aide d'un nombre minimal de tronçons intermédiaires (0, 1 ou 2), chaque changement de pente étant adouci par un raccordement circulaire (« rayon vertical »).

## 2. Texte descriptif public (à afficher aux utilisateurs du module)

> **Profil en long — Franchissement d'obstacle**
> Ce module calcule le tracé altimétrique le plus simple permettant de relier deux tronçons de voie existants en franchissant un obstacle (pont, bâtiment, croisement, etc.), dans le respect des rayons verticaux et de la pente maximale admissibles. Le module détermine automatiquement le nombre de tronçons intermédiaires nécessaires (0, 1 ou 2) et, à défaut de solution respectant les contraintes saisies, indique le paramètre en cause.
>
> **Limites connues :**
> - Le module ne calcule pas plus de 2 tronçons intermédiaires ; au-delà, il renvoie une erreur.
> - Le raccordement vertical est modélisé par un arc de cercle (norme ferroviaire), pas par une parabole.
> - L'obstacle est modélisé comme une ligne brisée à 3 points ; les obstacles plus complexes ne sont pas pris en charge par cette version.

## 3. Conventions et unités

| Grandeur | Unité | Remarque |
|---|---|---|
| Distance cumulée (L) | mm | axe horizontal |
| Niveau (H) | mm | axe vertical |
| Pente (i) | ‰ (pour-mille) | positive si montante dans le sens L croissant |
| Rayon vertical (R) | mm | rayon de l'arc de cercle de raccordement |

**Convention de signe des sommets :**
- **Sommet convexe** : le tracé tourne vers le bas (bosse — changement de pente de + vers −, ou diminution algébrique de la pente).
- **Sommet concave** : le tracé tourne vers le haut (creux — augmentation algébrique de la pente).

## 4. Données d'entrée (spécifiques au module)

### 4.1 Tronçon de départ S
- Point **S** : (L_S, H_S)
- Pente **i_S** (‰), signée, orientation arbitraire (peut être nulle, positive ou négative)

### 4.2 Tronçon d'arrivée E
- Point **E** : (L_E, H_E), avec L_E > L_S
- Pente **i_E** (‰), signée

### 4.3 Obstacle
- Trois points **O1** (L1, H1), **O2** (L2, H2), **O3** (L3, H3), avec L1 < L2 < L3, tous compris strictement entre L_S et L_E
- La polyligne O1–O2–O3 n'a pas de contrainte de forme imposée (peut être convexe, concave, croissante, décroissante, etc.)

### 4.4 Paramètres utilisateur
- **R_min_convexe** (mm) : rayon minimal autorisé pour un sommet convexe
- **R_min_concave** (mm) : rayon minimal autorisé pour un sommet concave
- **R_max** (mm) : rayon maximal autorisé, commun à tous les sommets
- **i_max** (‰) : valeur absolue de pente maximale autorisée, applicable à **tous** les tronçons (S, E compris, et intermédiaires)
- **Marge de garde** (mm) : distance verticale minimale à respecter au-dessus de l'obstacle (ajoutée à H1, H2, H3 pour former l'enveloppe à ne pas franchir vers le bas)

## 5. Modèle géométrique

### 5.1 Raccordement vertical
Chaque changement de pente entre deux tronçons rectilignes est adouci par un **arc de cercle tangent** aux deux tronçons adjacents. Le rayon utilisé doit respecter :
- si le sommet est **convexe** : R ∈ [R_min_convexe, R_max]
- si le sommet est **concave** : R ∈ [R_min_concave, R_max]

### 5.2 Non-chevauchement des développées
Pour deux sommets verticaux consécutifs, la somme des demi-développées (tangentes) des deux arcs ne doit pas dépasser la distance horizontale séparant les deux sommets. Toute solution violant cette règle est invalide.

### 5.3 Enveloppe de l'obstacle
L'enveloppe à respecter est la polyligne O1–O2–O3 translatée verticalement de la marge de garde, **uniquement sur la plage L1 ≤ L ≤ L3**. Le tracé calculé (tronçons rectilignes et arcs compris) doit rester **au-dessus ou égal** à cette enveloppe sur toute cette plage. En dehors de la plage [L1, L3], l'obstacle n'impose aucune contrainte.

### 5.4 Bornes S / E
Le tracé complet, y compris les développées des raccordements verticaux aux extrémités, doit être contenu dans **[L_S, L_E]**. Aucun point du tracé calculé (tronçon droit ou arc) ne peut se situer à L < L_S ou L > L_E.

## 6. Algorithme de résolution

Résolution par nombre croissant de tronçons intermédiaires, arrêt au premier niveau qui admet une solution valide.

### Étape 1 — Tentative à 0 tronçon intermédiaire
Le sommet unique est géométriquement fixé : intersection des droites portées par (S, i_S) et (E, i_E). Seul le rayon du raccordement est à déterminer :
- si le sommet est **concave** : retenir le rayon **le plus doux possible** (le plus grand valide, ≤ R_max) tant que la solution reste valide (survol obstacle, non-intrusion S/E)
- si le sommet est **convexe** : retenir le rayon **minimal** (R_min_convexe), sous réserve de validité

Si valide → solution retenue, fin.
Si invalide → passer à l'étape 2.

### Étape 2 — Tentative à 1 tronçon intermédiaire
Un tronçon intermédiaire de pente **i_int** et de position libre est inséré entre S et E, créant deux sommets (S↔int et int↔E). Recherche parmi les solutions valides (rayons dans les bornes convexe/concave selon le type de chaque sommet, survol de l'obstacle avec marge, non-chevauchement des développées, non-intrusion avant S / après E, |i_int| ≤ i_max) de celle qui **minimise la pente maximale en valeur absolue** parmi les tronçons intermédiaires (ici un seul, donc minimise |i_int|).
L'optimum correspond typiquement à une **tangence exacte** du tracé (tronçon droit ou un des deux arcs) avec l'enveloppe de l'obstacle.

Si une solution valide existe → la retenir, fin.
Si aucune solution valide → passer à l'étape 3.

### Étape 3 — Tentative à 2 tronçons intermédiaires
Deux tronçons intermédiaires de pentes **i_int1** et **i_int2** et de positions libres sont insérés, créant trois sommets. Le raccordement à l'obstacle n'est pas contraint à un point particulier (position libre). Recherche de la solution valide qui **minimise la pente maximale en valeur absolue** parmi {i_int1, i_int2}.

Si une solution valide existe → la retenir, fin.
Si aucune solution valide → **erreur** (voir §7).

## 7. Gestion des erreurs

Si aucune solution valide n'existe même à 2 tronçons intermédiaires, le module doit renvoyer une **erreur explicite identifiant le ou les paramètres bloquants**, par exemple :
- rayon minimal (convexe ou concave) incompatible avec l'espace disponible à un sommet donné
- pente maximale insuffisante pour franchir l'obstacle dans l'espace disponible
- chevauchement des développées entre deux sommets consécutifs
- tracé (ou son développement) débordant avant S ou après E
- impossibilité de respecter la marge de garde au droit de O1, O2 ou O3

Le message d'erreur doit désigner explicitement la contrainte en cause et, si possible, le sommet ou le segment concerné, pour permettre à l'utilisateur d'ajuster ses paramètres en connaissance de cause.

## 8. Cas particuliers à gérer explicitement

- i_S = i_E (tronçons S et E parallèles)
- i_S = 0 et/ou i_E = 0 (palier)
- i_S et i_E de même signe ou de signes opposés
- Orientation quelconque du dessin (les tronçons S/E peuvent monter, descendre, ou être horizontaux, dans n'importe quel sens)

## 9. Sorties du module *(proposition — à valider)*

Cette section reste ouverte à discussion ; structure proposée à titre de point de départ :

- **Liste des tronçons** : pour chaque tronçon droit, L_début, H_début, L_fin, H_fin, pente (‰)
- **Liste des sommets** : L du sommet théorique (intersection avant adoucissement), type (convexe/concave), rayon retenu, longueur de la tangente/développée, coordonnées des points de raccordement (début et fin d'arc)
- **Nombre de tronçons intermédiaires utilisés** (0, 1 ou 2)
- **Statut** : succès / erreur, avec message de diagnostic le cas échéant
- Représentation graphique du profil (à définir : SVG inline, export image, etc.)
- Export/import structuré (JSON) pour la gestion de projets nommés (§10)

## 10. Gestion des projets utilisateur (spécifique au module)

Conformément à la règle du socle commun distinguant projet nommé (module) et export/import global (environnement) :
- **Données propres au projet du module** : S (L, H, i_S), E (L, H, i_E), obstacle (O1, O2, O3), R_min_convexe, R_min_concave, R_max, i_max, marge de garde, et le résultat du dernier calcul valide.
- Ces données sont sauvegardables, chargeables, exportables et importables individuellement, indépendamment de l'export/import global de l'environnement.

## 11. Récapitulatif des contraintes de validité (checklist de conformité)

Une solution n'est valide que si **toutes** les conditions suivantes sont vérifiées simultanément :

- [ ] Rayon de chaque sommet convexe ∈ [R_min_convexe, R_max]
- [ ] Rayon de chaque sommet concave ∈ [R_min_concave, R_max]
- [ ] |pente| ≤ i_max pour tous les tronçons (S, E, intermédiaires)
- [ ] Non-chevauchement des développées entre sommets consécutifs
- [ ] Tracé (tronçons + arcs) entièrement contenu dans [L_S, L_E]
- [ ] Tracé au-dessus (ou égal à) l'enveloppe obstacle + marge de garde, sur [L1, L3]
- [ ] Nombre de tronçons intermédiaires minimal (0 avant 1 avant 2)
- [ ] À nombre de tronçons égal, pente maximale (valeur absolue) minimisée parmi les tronçons intermédiaires

## 12. Versioning

- Ce document suit un versionnage indépendant **major.minor**, avec numéro de build incrémenté à chaque révision.
- Un `CHANGELOG.md` dédié au module trace les évolutions fonctionnelles.
- Version actuelle du document : **0.1** (draft de travail, issu des échanges de clarification).

---

## Annexe — Points restés ouverts

- **§9 (Sorties)** : structure définitive des données de sortie et du rendu graphique, à discuter ultérieurement.
