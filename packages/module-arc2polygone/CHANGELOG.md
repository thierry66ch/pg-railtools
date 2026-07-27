# Changelog — module Arc2Poly (ArcToPolygone)

Toutes les évolutions notables de ce module sont documentées ici. Versionnement
`majeur.mineur` indépendant de la base commune et des autres modules.

## 0.1 — en cours

### Phase 1 — moteur de calcul (fait)

- Moteur de discrétisation d'arc pour les trois types de support (§2 du CDC) :
  - type 1 (planches trapézoïdales, coupes radiales) : résolution de la contrainte de
    centrage par bissection sur `]0 ; π/8]` (= α ∈ ]0 ; 45°]) ;
  - type 2 (pavés rectangulaires) : solution analytique fermée, sans itération ;
  - type 3 (bordures à emboîtement, rotule B/2) : bissection, `Lm* = Lm + j`, rayon
    intérieur `Ri` par la formule de tangence (extremum radial hors joint).
- Découpage de l'arc complet : `n`, angle résiduel `βr`, corde résiduelle `cr`
  (α jamais recalé sur β/n).
- Neuf validations V1–V9, chaque erreur nommant le paramètre bloquant. V8 (α > 45°)
  est bloquante.
- Suite de tests (`node:test`) : cas T1–T5, les 4 invariants (dont l'anti-régression
  `Ri = Rm − B/2` du type 3) et 5 cas d'erreur — tous verts.

### Phase 2 — câblage package + portail (fait)

- Package `@railtools/module-arc2polygone` : manifest, icône, i18n fr (texte descriptif
  public repris du CDC §1.3), types (données projet + entrée bibliothèque figée), barrel.
- Intégration portail : registry, route `/modules/arc2polygone`, merge i18n,
  `transpilePackages`, dépendance workspace, `version.json` ajouté au `prebuild`.

### Phase 3 — interface de saisie + tableau (fait)

- Sélecteur de type (1/2/3) ; le formulaire s'adapte (champ `jeu` visible au type 3
  seulement, libellé Lm → « entraxe des rotules » au type 3).
- Calcul en direct branché sur le moteur ; reproduit T1/T2/T3 à l'affichage.
- Tableau de résultats à colonnes masquées selon le type (CDC §8.2), valeurs saisies en
  gras, longueurs au mm et angles au dixième de degré (CDC §8.1).
- Messages d'erreur nommant le paramètre bloquant et le sens de correction ; tableau
  masqué en cas d'entrée invalide.
- Message de découpage (arc couvert exactement / élément spécial à ajuster + βr, cr).
- Gestion de projets (ProjectManager + Enregistrer avec rafraîchissement de la liste),
  export/import d'environnement, exports PDF/Markdown (tableau) via `ExportButtons`.

### Phase 4 — dessin technique (fait)

- Tronçon de 3 éléments au contour réel selon le type : trapèzes (coupes radiales),
  rectangles (contact par l'angle intérieur, ouverture O), bordures en stade (rotule B/2,
  pivots).
- Les 4 rayons caractéristiques en trait d'axe aux couleurs imposées (Ra bleu, Rm rouge,
  Ri brun, Re vert), labellisés ; rayons-vecteurs O → joints ; cotation de l'angle α au
  centre.
- Annotations par type : angle de coupe/onglet (type 1), angle rentrant 180°−α (types 2
  et 3), ouverture O (type 2), cercle de rotule B/2 (type 3).
- Interrupteur « cotation des débords » (best-effort) : Ei min/max, Ee min/max.
- Sélecteur d'échelle de dessin + barre d'échelle graduée (bibliothèque commune) ; vue
  agrandie (lightbox) ; export PNG à l'échelle via `ExportButtons`.
- Dessin rendu côté client uniquement (évite un mismatch d'hydratation dû aux différences
  d'ULP sin/cos entre moteurs JS serveur/navigateur sur les coordonnées SVG).

### Phase 5 — bibliothèque de modèles de support (fait)

- Bibliothèque partagée entre projets (base commune `itemLibrary`, `kind = 'support'`) :
  créer, modifier, dupliquer, supprimer un modèle (nom, type, B, Lm, jeu, commentaire).
- Insertion dans un projet = **copie figée** (CDC §10.2) : les dimensions du support sont
  copiées ; seul le nom d'origine est conservé (informatif). Toute édition manuelle d'une
  dimension détache le projet du modèle.
- Export / import **JSON dédié** de la bibliothèque, indépendant des projets (CDC §10.3) ;
  import additif (les entrées reçoivent un nouvel id, sans écraser l'existant).
- Le panneau se rafraîchit après un import d'environnement (remount par `key`).

La base fonctionnelle de la v0.1 est complète (calcul, UI, dessin, bibliothèque, exports).

### Retours d'essais v0.1 (fait)

- **Dessin** : les rayons-vecteurs (et la cotation de α) sont désormais tronqués à ~2·Lm
  sous l'enveloppe au lieu d'aller jusqu'au centre O (à ~Ra), qui rendait la mise en page
  inexploitable. Dessin nettement plus compact.
- **Type 3** : représentation refaite conformément à l'attente — **un élément** (bar Lm×B,
  extrémité **convexe** d'un côté, **concave** de l'autre) **copié par rotation** de k·α
  autour de O ; la convexité de chaque élément s'emboîte dans la concavité du suivant
  (rotule). C'est le modèle d'origine du CDC, cohérent avec le calcul (Ri/Re/débords).
  Rotule = **anneau rouge fin** sans remplissage à chaque pivot. Les **traits d'axe** des 4
  rayons sont désormais au **premier plan** (au-dessus des éléments).
- **Exports PDF / Markdown** : les données de base (type, Ra, B, Lm, β, jeu) et les
  résultats sont désormais placés **avant** le dessin, avec un **saut de page avant le
  dessin**. Les données de base, auparavant absentes, sont incluses.
- Base commune : ajout d'un drapeau générique `pageBreakBeforeDrawing` sur `ResultData`
  (PDF + Markdown), consommé par `ExportButtons`.

### Gabarit de coupe 1:1 — type 1 (fait)

- Nouveau bouton (type 1 uniquement) : export PDF d'un **gabarit à l'échelle stricte 1:1**
  du trapèze complet, coté (Li, Lm, Le, B, angle de coupe), avec sélecteur de format
  (A4/A3, portrait/paysage).
- **Pavage automatique multi-pages** si le trapèze dépasse le format, avec **marques de
  raccord** aux coins et un **segment de contrôle de 100 mm** imprimé sur chaque page
  (vérification que l'imprimante n'a pas mis à l'échelle).
- Base commune : nouvelle fonction générique `exportTemplateToPdf` (`export/template.ts`)
  — rastérisation par tuile via un `viewBox` restreint, placement à 1:1, crop marks et
  segment de contrôle dessinés nativement en jsPDF.

Avec ça, la v0.1 couvre l'intégralité du cahier des charges Arc2Poly.
- Phase 5 : bibliothèque de modèles (copie figée) + exports PDF/Markdown/PNG.
- Ultérieur : gabarit de coupe 1:1 imprimable (type 1), pavage multi-pages.
