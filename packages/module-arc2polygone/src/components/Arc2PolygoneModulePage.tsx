'use client';

import { useEffect, useRef, useState, type ReactNode, type Ref } from 'react';
import { useTranslations } from 'next-intl';
import {
  AngleCote,
  DEFAULT_COTE_OFFSET_MM,
  DEFAULT_DRAWING_SCALE,
  DrawingLightbox,
  DrawingScaleSelector,
  EnvironmentTransfer,
  ExportButtons,
  LengthCote,
  NumberInput,
  ProjectManager,
  ResultPageLayout,
  ScaleBar,
  exportTemplateToPdf,
  getPreferredDrawingScale,
  lineStyleToSvgProps,
  suggestDimensionSizing,
  updateProject,
  type DrawingScale,
  type PdfPageFormat,
  type Point,
  type Project,
  type ResultData,
} from '@railtools/commun';
import versionInfo from '../../version.json';
import { computeArc2Poly, type SupportType } from '../calc/arc2poly';
import { buildArc2PolyDrawing, RADIUS_COLORS, type Arc2PolyDrawing } from '../drawing/geometry';
import { Arc2PolyLibraryPanel } from './Arc2PolyLibraryPanel';
import type { Arc2PolyLibraryEntry, Arc2PolyModelOrigin, Arc2PolyProjectData } from '../types';

const MODULE_ID = 'arc2polygone';

const DEFAULT_RA_MM = 2000;
const DEFAULT_B_MM = 200;
const DEFAULT_LM_MM = 400;
const DEFAULT_BETA_DEG = 90;
const DEFAULT_J_MM = 0;

/** Rayon (mm de dessin) des petits arcs de cotation d'angle (rentrant, coupe). */
const SMALL_ANGLE_RADIUS_MM = 12;

/** Arrondit puis évite l'artefact "-0.000" (zéro négatif issu d'une imprécision flottante). */
function formatFixed(value: number, decimals: number): string {
  const fixed = value.toFixed(decimals);
  return fixed.startsWith('-') && Number(fixed) === 0 ? fixed.slice(1) : fixed;
}

/** Longueurs : arrondi au millimètre (CDC §8.1). */
function formatLen(mm: number): string {
  return formatFixed(mm, 0);
}

/** Angles : degrés décimaux au dixième de degré (CDC §8.1). */
function formatAng(deg: number): string {
  return formatFixed(deg, 1);
}

/** Angle normalisé dans [0 ; 2π[. */
function norm(a: number): number {
  const x = a % (2 * Math.PI);
  return x < 0 ? x + 2 * Math.PI : x;
}

/**
 * Ordonne deux directions autour d'un sommet pour qu'`AngleCote` (qui balaie start → end
 * en sens croissant) trace le petit secteur (< π), pas son complément.
 */
function shortAngle(vertex: Point, pa: Point, pb: Point): { start: number; end: number } {
  const a = Math.atan2(pa.y - vertex.y, pa.x - vertex.x);
  const b = Math.atan2(pb.y - vertex.y, pb.x - vertex.x);
  return norm(b - a) <= Math.PI ? { start: a, end: b } : { start: b, end: a };
}

/** Une ligne du tableau de résultats (grandeur → valeur). `given` = valeur saisie (gras). */
interface ResultRow {
  labelKey: string;
  value: string;
  given: boolean;
}

const DASH_THIN = { kind: 'dashedShort', color: '#8a8a8a', widthMm: 0.2 } as const;

export function Arc2PolygoneModulePage() {
  const t = useTranslations('moduleArc2Polygone');
  const tCommon = useTranslations('common');

  const [type, setType] = useState<SupportType>(1);
  const [Ra, setRa] = useState(DEFAULT_RA_MM);
  const [B, setB] = useState(DEFAULT_B_MM);
  const [Lm, setLm] = useState(DEFAULT_LM_MM);
  const [beta, setBeta] = useState(DEFAULT_BETA_DEG);
  const [j, setJ] = useState(DEFAULT_J_MM);
  const [showOverhangCotes, setShowOverhangCotes] = useState(false);
  const [modelOrigin, setModelOrigin] = useState<Arc2PolyModelOrigin | undefined>();
  const [drawingScale, setDrawingScale] = useState<DrawingScale>(DEFAULT_DRAWING_SCALE);
  const [gabaritFormat, setGabaritFormat] = useState<PdfPageFormat>('a4-portrait');
  const [activeProjectId, setActiveProjectId] = useState<string | undefined>();
  const [activeProjectName, setActiveProjectName] = useState<string | undefined>();
  const [projectListVersion, setProjectListVersion] = useState(0);
  // Le dessin est rendu uniquement après montage : ses coordonnées dérivent de sin/cos
  // pleine précision, qui peuvent différer d'un ULP entre le moteur JS du serveur (SSR) et
  // celui du navigateur, ce qui provoquerait un mismatch d'hydratation sur les points SVG.
  const [mounted, setMounted] = useState(false);
  const svgRef = useRef<SVGSVGElement>(null);
  const gabaritRef = useRef<SVGSVGElement>(null);

  useEffect(() => {
    setMounted(true);
    if (!activeProjectId) void getPreferredDrawingScale().then(setDrawingScale);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const outcome = computeArc2Poly({ type, Ra, B, Lm, beta, j: type === 3 ? j : undefined });

  // Tableau à colonnes masquées selon le type (CDC §8.2).
  let rows: ResultRow[] = [];
  let drawing: Arc2PolyDrawing | undefined;
  if (outcome.ok) {
    const r = outcome.result;
    rows = [
      { labelKey: 'alpha', value: formatAng(r.alphaDeg), given: false },
      { labelKey: 'Ra', value: formatLen(Ra), given: true },
      { labelKey: 'Rm', value: formatLen(r.Rm), given: false },
      { labelKey: 'Ri', value: formatLen(r.Ri), given: false },
      { labelKey: 'Re', value: formatLen(r.Re), given: false },
    ];
    if (type === 1) {
      rows.push(
        { labelKey: 'Li', value: formatLen(r.Li ?? 0), given: false },
        { labelKey: 'Lm', value: formatLen(Lm), given: true },
        { labelKey: 'Le', value: formatLen(r.Le ?? 0), given: false },
        { labelKey: 'coupe', value: formatAng(r.coupeDeg ?? 0), given: false },
      );
    }
    if (type === 2) {
      rows.push({ labelKey: 'O', value: formatLen(r.O ?? 0), given: false });
    }
    if (type === 2 || type === 3) {
      rows.push({ labelKey: 'rentrant', value: formatAng(r.rentrantDeg ?? 0), given: false });
    }
    rows.push(
      { labelKey: 'EiMin', value: formatLen(r.EiMin), given: false },
      { labelKey: 'EiMax', value: formatLen(r.EiMax), given: false },
      { labelKey: 'EeMin', value: formatLen(r.EeMin), given: false },
      { labelKey: 'EeMax', value: formatLen(r.EeMax), given: false },
      { labelKey: 'n', value: String(r.n), given: false },
    );
    drawing = buildArc2PolyDrawing(type, r, Ra, B, Lm, drawingScale, showOverhangCotes);
  }

  const overhangValue: Record<'EiMin' | 'EiMax' | 'EeMin' | 'EeMax', number> = outcome.ok
    ? {
        EiMin: outcome.result.EiMin,
        EiMax: outcome.result.EiMax,
        EeMin: outcome.result.EeMin,
        EeMax: outcome.result.EeMax,
      }
    : { EiMin: 0, EiMax: 0, EeMin: 0, EeMax: 0 };

  const residualNote = outcome.ok
    ? outcome.result.exactlyCovered
      ? t('result.exactlyCovered', { n: outcome.result.n })
      : t('result.specialElement', {
          betar: formatAng(outcome.result.betaResidualDeg),
          chord: formatLen(outcome.result.residualChord),
        })
    : undefined;

  // Export : données de base (saisies, en gras) PUIS résultats calculés, le tout AVANT le
  // dessin, avec un saut de page avant le dessin (retour utilisateur). Les valeurs saisies
  // déjà présentes en base (Ra, et Lm au type 1) sont exclues des résultats pour ne pas
  // dupliquer.
  const baseDataRows: Array<[string, string]> = [
    [t('type.label'), t(`type.t${type}Short`)],
    [t('form.Ra'), formatLen(Ra)],
    [t('form.B'), formatLen(B)],
    [type === 3 ? t('form.LmRotule') : t('form.Lm'), formatLen(Lm)],
    [t('form.beta'), formatAng(beta)],
    ...(type === 3 ? [[t('form.j'), formatLen(j)] as [string, string]] : []),
  ];
  const resultRowsForExport = rows.filter((row) => !row.given);
  const resultData: ResultData | undefined = outcome.ok
    ? {
        title: t('title'),
        drawingAlt: t('title'),
        summaryTable: {
          headers: [t('result.designation'), t('result.value')],
          rows: [...baseDataRows, ...resultRowsForExport.map((row) => [t(`result.${row.labelKey}`), row.value])],
          boldCells: [
            ...baseDataRows.map(() => [false, true]),
            ...resultRowsForExport.map(() => [false, false]),
          ],
        },
        pageBreakBeforeDrawing: true,
        notes: residualNote ? [residualNote] : undefined,
      }
    : undefined;

  function createDefaultData(): Arc2PolyProjectData {
    return { type, Ra, B, Lm, beta, j, modelOrigin, drawingScale, showOverhangCotes };
  }

  function handleOpen(project: Project<Arc2PolyProjectData>) {
    const d = project.data;
    setType(d.type);
    setRa(d.Ra);
    setB(d.B);
    setLm(d.Lm);
    setBeta(d.beta);
    setJ(d.j);
    setModelOrigin(d.modelOrigin);
    setShowOverhangCotes(d.showOverhangCotes);
    setDrawingScale(d.drawingScale);
    setActiveProjectId(project.id);
    setActiveProjectName(project.name);
  }

  /**
   * Insertion d'un modèle de bibliothèque : COPIE FIGÉE (CDC §10.2). Les dimensions du
   * support (type, B, Lm, jeu) sont copiées dans le projet ; Ra/β/échelle restent propres
   * au projet. Seul le nom d'origine est conservé, à titre informatif.
   */
  function handleUseModel(entry: Arc2PolyLibraryEntry) {
    setType(entry.type);
    setB(entry.B);
    setLm(entry.Lm);
    setJ(entry.jeu);
    setModelOrigin({ id: entry.id, name: entry.name });
  }

  async function handleGabarit() {
    if (!gabaritRef.current) return;
    await exportTemplateToPdf(gabaritRef.current, {
      filename: `arc2poly-gabarit-t1-ra${Math.round(Ra)}.pdf`,
      format: gabaritFormat,
      title: t('gabarit.title'),
      controlLabel: t('gabarit.controlLabel'),
      tileLabel: (r, c, rows, cols) => t('gabarit.tile', { r, c, rows, cols }),
    });
  }

  /** Toute édition manuelle d'une dimension de support détache le projet du modèle inséré. */
  const editSupport = <T,>(setter: (v: T) => void) => (v: T) => {
    setter(v);
    setModelOrigin(undefined);
  };

  async function handleSave() {
    if (!activeProjectId) return;
    await updateProject<Arc2PolyProjectData>(MODULE_ID, activeProjectId, createDefaultData());
    setProjectListVersion((v) => v + 1);
  }

  function renderDrawing(g: Arc2PolyDrawing, ref?: Ref<SVGSVGElement>): ReactNode {
    const sizing = suggestDimensionSizing();
    const rentrantArc = g.rentrant ? shortAngle(g.rentrant.vertex, g.rentrant.a, g.rentrant.b) : undefined;
    const cutArc = g.cut ? shortAngle(g.cut.vertex, g.cut.square, g.cut.radial) : undefined;
    return (
      <svg
        ref={ref}
        viewBox={`${g.viewBox.minX} ${g.viewBox.minY} ${g.viewBox.width} ${g.viewBox.height}`}
        width="100%"
        style={{ maxWidth: 620, height: 'auto', background: 'transparent' }}
      >
        {/* Rayons-vecteurs O → joints (trait fin). */}
        {g.jointRays.map((ray, i) => (
          <line
            key={`ray${i}`}
            x1={ray.from.x}
            y1={ray.from.y}
            x2={ray.to.x}
            y2={ray.to.y}
            {...lineStyleToSvgProps({ kind: 'solid', color: '#9aa4ad', widthMm: 0.2 })}
          />
        ))}

        {/* Contours réels des éléments (type 3 : élément convexe/concave copié par rotation). */}
        {g.elementPaths.map((d, i) => (
          <path key={`el${i}`} d={d} fill="#dbe7f3" fillOpacity={0.85} stroke="#33536e" strokeWidth={0.4} />
        ))}

        {/* Type 3 : rotule = anneau rouge fin (sans remplissage) + point central, à chaque pivot. */}
        {g.pinRadiusMm !== undefined &&
          g.pivots.map((p, i) => (
            <g key={`pin${i}`}>
              <circle
                cx={p.x}
                cy={p.y}
                r={g.pinRadiusMm}
                fill="none"
                {...lineStyleToSvgProps({ kind: 'dashedShort', color: RADIUS_COLORS.Rm, widthMm: 0.18 })}
              />
              <circle cx={p.x} cy={p.y} r={0.7} fill={RADIUS_COLORS.Rm} />
            </g>
          ))}
        {g.rotuleLabel && g.pinRadiusMm !== undefined && (
          <text
            x={g.rotuleLabel.x}
            y={g.rotuleLabel.y - g.pinRadiusMm - sizing.gapMm}
            fontSize={sizing.textSizeMm}
            fill="#333333"
            fontFamily="Arial, Helvetica, sans-serif"
            textAnchor="middle"
            dominantBaseline="text-after-edge"
          >
            {t('drawing.rotule')}
          </text>
        )}

        {/* Cotation de l'angle α au centre. */}
        <AngleCote
          center={g.alphaArc.center}
          startAngleRad={g.alphaArc.startAngleRad}
          endAngleRad={g.alphaArc.endAngleRad}
          radiusMm={g.alphaArc.radiusMm}
          label={outcome.ok ? `α = ${formatAng(outcome.result.alphaDeg)}°` : ''}
          sizing={sizing}
        />

        {/* Angle rentrant (types 2 et 3). */}
        {g.rentrant && rentrantArc && (
          <>
            <line
              x1={g.rentrant.vertex.x}
              y1={g.rentrant.vertex.y}
              x2={g.rentrant.a.x}
              y2={g.rentrant.a.y}
              {...lineStyleToSvgProps(DASH_THIN)}
            />
            <line
              x1={g.rentrant.vertex.x}
              y1={g.rentrant.vertex.y}
              x2={g.rentrant.b.x}
              y2={g.rentrant.b.y}
              {...lineStyleToSvgProps(DASH_THIN)}
            />
            <AngleCote
              center={g.rentrant.vertex}
              startAngleRad={rentrantArc.start}
              endAngleRad={rentrantArc.end}
              radiusMm={SMALL_ANGLE_RADIUS_MM}
              label={outcome.ok ? `${formatAng(outcome.result.rentrantDeg ?? 0)}°` : ''}
              sizing={sizing}
            />
          </>
        )}

        {/* Ouverture O (type 2). */}
        {g.opening && (
          <LengthCote
            from={g.opening.from}
            to={g.opening.to}
            offsetMm={DEFAULT_COTE_OFFSET_MM}
            label={`O ${formatLen(outcome.ok ? (outcome.result.O ?? 0) : 0)}`}
            sizing={sizing}
          />
        )}

        {/* Angle de coupe / onglet (type 1) : référence coupe droite + coupe radiale. */}
        {g.cut && cutArc && (
          <>
            <line
              x1={g.cut.vertex.x}
              y1={g.cut.vertex.y}
              x2={g.cut.square.x}
              y2={g.cut.square.y}
              {...lineStyleToSvgProps(DASH_THIN)}
            />
            <AngleCote
              center={g.cut.vertex}
              startAngleRad={cutArc.start}
              endAngleRad={cutArc.end}
              radiusMm={SMALL_ANGLE_RADIUS_MM}
              label={outcome.ok ? `${formatAng(outcome.result.coupeDeg ?? 0)}°` : ''}
              sizing={sizing}
            />
          </>
        )}

        {/* Cotes de débord (best-effort). */}
        {g.overhangs.map((o, i) => (
          <LengthCote
            key={`ovh${i}`}
            from={o.from}
            to={o.to}
            offsetMm={i % 2 === 0 ? DEFAULT_COTE_OFFSET_MM : -DEFAULT_COTE_OFFSET_MM}
            label={`${t(`drawing.${o.key}`)} ${formatLen(overhangValue[o.key])}`}
            sizing={sizing}
          />
        ))}

        {/* Les 4 rayons caractéristiques en trait d'axe, aux couleurs imposées — au PREMIER PLAN. */}
        {g.radiusArcs.map((arc) => (
          <g key={arc.name}>
            <polyline
              points={arc.points}
              fill="none"
              {...lineStyleToSvgProps({ kind: 'centerline', color: arc.color, widthMm: 0.25 })}
            />
            <text
              x={arc.labelPoint.x + 2}
              y={arc.labelPoint.y + (arc.name === 'Ra' ? sizing.textSizeMm : arc.name === 'Rm' ? -sizing.textSizeMm * 0.35 : 0)}
              fontSize={sizing.textSizeMm}
              fill={arc.color}
              fontFamily="Arial, Helvetica, sans-serif"
              dominantBaseline="middle"
            >
              {arc.name}
            </text>
          </g>
        ))}

        <ScaleBar
          resolved={g.resolvedScale}
          x={0}
          y={g.drawingHeight + 14}
          unitCaption={tCommon('drawing.cotesInUnit', { unit: 'mm' })}
        />
      </svg>
    );
  }

  /**
   * Gabarit de coupe type 1 à l'échelle 1:1 : le trapèze complet (Li, Lm, Le, B, angle de
   * coupe), coté, dans un SVG caché (1 unité = 1 mm réel) que `exportTemplateToPdf` pave et
   * imprime sans mise à l'échelle.
   */
  function renderGabarit(Li: number, Le: number, coupeDeg: number): ReactNode {
    const sizing = suggestDimensionSizing();
    const hLe = Le / 2;
    const hLi = Li / 2;
    const hLm = Lm / 2;
    const TL: Point = { x: -hLe, y: 0 };
    const TR: Point = { x: hLe, y: 0 };
    const BR: Point = { x: hLi, y: B };
    const BL: Point = { x: -hLi, y: B };
    const M = 24;
    const vb = { x: -hLe - M, y: -M, w: Le + 2 * M, h: B + 2 * M };
    // Angle de coupe (onglet) au coin TR : entre une coupe droite (verticale, référence) et
    // la coupe radiale réelle (arête TR→BR).
    const refLen = Math.min(B * 0.5, 40);
    const square: Point = { x: TR.x, y: TR.y + refLen };
    const cutLen = Math.hypot(BR.x - TR.x, BR.y - TR.y) || 1;
    const cut: Point = { x: TR.x + ((BR.x - TR.x) / cutLen) * refLen, y: TR.y + ((BR.y - TR.y) / cutLen) * refLen };
    const cutArc = shortAngle(TR, square, cut);
    return (
      <svg
        ref={gabaritRef}
        viewBox={`${vb.x} ${vb.y} ${vb.w} ${vb.h}`}
        width={vb.w}
        height={vb.h}
        xmlns="http://www.w3.org/2000/svg"
      >
        <rect x={vb.x} y={vb.y} width={vb.w} height={vb.h} fill="#ffffff" />
        {/* Contour du trapèze (traits de coupe). */}
        <path
          d={`M ${TL.x} ${TL.y} L ${TR.x} ${TR.y} L ${BR.x} ${BR.y} L ${BL.x} ${BL.y} Z`}
          fill="none"
          stroke="#111111"
          strokeWidth={0.4}
        />
        {/* Médiane Lm (trait d'axe). */}
        <line
          x1={-hLm}
          y1={B / 2}
          x2={hLm}
          y2={B / 2}
          {...lineStyleToSvgProps({ kind: 'centerline', color: '#888888', widthMm: 0.25 })}
        />
        {/* Coupe droite de référence (verticale pointillée) au coin TR. */}
        <line
          x1={TR.x}
          y1={TR.y}
          x2={square.x}
          y2={square.y}
          {...lineStyleToSvgProps({ kind: 'dashedShort', color: '#888888', widthMm: 0.2 })}
        />
        <LengthCote from={TL} to={TR} offsetMm={-12} label={`Le ${formatLen(Le)}`} sizing={sizing} />
        <LengthCote from={BL} to={BR} offsetMm={12} label={`Li ${formatLen(Li)}`} sizing={sizing} />
        <LengthCote from={{ x: -hLe, y: 0 }} to={{ x: -hLe, y: B }} offsetMm={-10} label={`B ${formatLen(B)}`} sizing={sizing} />
        <LengthCote from={{ x: -hLm, y: B / 2 }} to={{ x: hLm, y: B / 2 }} offsetMm={-6} label={`Lm ${formatLen(Lm)}`} sizing={sizing} />
        <AngleCote
          center={TR}
          startAngleRad={cutArc.start}
          endAngleRad={cutArc.end}
          radiusMm={Math.min(B * 0.3, 16)}
          label={t('gabarit.cutAngle', { v: formatAng(coupeDeg) })}
          sizing={sizing}
        />
      </svg>
    );
  }

  return (
    <ResultPageLayout title={t('title')} description={t('description')} version={versionInfo}>
      <div className="rt-toolbar">
        <label className="rt-field">
          <span>{t('type.label')}</span>
          <select
            className="rt-select"
            value={type}
            onChange={(event) => editSupport(setType)(Number(event.target.value) as SupportType)}
          >
            <option value={1}>{t('type.t1')}</option>
            <option value={2}>{t('type.t2')}</option>
            <option value={3}>{t('type.t3')}</option>
          </select>
        </label>
      </div>

      <div className="rt-toolbar">
        <label className="rt-field">
          <span>{t('form.Ra')}</span>
          <NumberInput value={Ra} onChange={setRa} />
        </label>
        <label className="rt-field">
          <span>{t('form.B')}</span>
          <NumberInput value={B} onChange={editSupport(setB)} />
        </label>
        <label className="rt-field">
          <span>{type === 3 ? t('form.LmRotule') : t('form.Lm')}</span>
          <NumberInput value={Lm} onChange={editSupport(setLm)} />
        </label>
        <label className="rt-field">
          <span>{t('form.beta')}</span>
          <NumberInput value={beta} onChange={setBeta} />
        </label>
        {type === 3 && (
          <label className="rt-field">
            <span>{t('form.j')}</span>
            <NumberInput value={j} onChange={editSupport(setJ)} />
          </label>
        )}
        {activeProjectId && (
          <button type="button" className="rt-button" onClick={() => void handleSave()}>
            {tCommon('actions.save')}
          </button>
        )}
      </div>

      {modelOrigin && (
        <p style={{ margin: 0, color: 'var(--rt-color-text-muted)' }}>{t('library.usedModel', { name: modelOrigin.name })}</p>
      )}

      {!outcome.ok && (
        <p className="rt-error">
          {outcome.error.code === 'V1'
            ? t('errors.V1', { param: outcome.error.param })
            : t(`errors.${outcome.error.code}`)}
        </p>
      )}

      {outcome.ok && (
        <>
          <table>
            <caption>{t('result.title')}</caption>
            <thead>
              <tr>
                <th>{t('result.designation')}</th>
                <th>{t('result.value')}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.labelKey}>
                  <td>{t(`result.${row.labelKey}`)}</td>
                  <td style={row.given ? { fontWeight: 700 } : undefined}>{row.value}</td>
                </tr>
              ))}
            </tbody>
          </table>

          {residualNote && <p style={{ margin: 0, color: 'var(--rt-color-text-muted)' }}>{residualNote}</p>}

          {drawing && mounted && (
            <>
              <div className="rt-check-group">
                <DrawingScaleSelector
                  value={drawingScale}
                  onChange={setDrawingScale}
                  className="rt-field rt-field--inline"
                />
                <label className="rt-field rt-field--check">
                  <span>{t('form.showOverhangCotes')}</span>
                  <input
                    type="checkbox"
                    checked={showOverhangCotes}
                    onChange={(event) => setShowOverhangCotes(event.target.checked)}
                  />
                </label>
                <DrawingLightbox
                  label={tCommon('drawing.enlarge')}
                  closeLabel={tCommon('actions.close')}
                  zoomInLabel={tCommon('drawing.zoomIn')}
                  zoomOutLabel={tCommon('drawing.zoomOut')}
                  resetLabel={tCommon('drawing.resetZoom')}
                >
                  {renderDrawing(drawing)}
                </DrawingLightbox>
              </div>

              {renderDrawing(drawing, svgRef)}
            </>
          )}

          {resultData && (
            <ExportButtons
              filenameBase={`arc2poly-t${type}-ra${Math.round(Ra)}`}
              resultData={resultData}
              getSvgElement={() => svgRef.current}
              projectName={activeProjectName}
            />
          )}

          {/* Gabarit de coupe 1:1 — type 1 uniquement. */}
          {type === 1 && (
            <div className="rt-toolbar" style={{ flexWrap: 'wrap' }}>
              <label className="rt-field rt-field--inline">
                <span>{t('gabarit.format')}</span>
                <select
                  className="rt-select"
                  value={gabaritFormat}
                  onChange={(e) => setGabaritFormat(e.target.value as PdfPageFormat)}
                >
                  <option value="a4-portrait">A4 portrait</option>
                  <option value="a4-landscape">A4 paysage</option>
                  <option value="a3-portrait">A3 portrait</option>
                  <option value="a3-landscape">A3 paysage</option>
                </select>
              </label>
              <button type="button" className="rt-button" onClick={() => void handleGabarit()}>
                {t('gabarit.button')}
              </button>
              <p style={{ margin: 0, flexBasis: '100%', color: 'var(--rt-color-text-muted)' }}>{t('gabarit.hint')}</p>
            </div>
          )}

          {/* SVG caché du gabarit (1 unité = 1 mm réel), source de l'export pavé 1:1. */}
          <div aria-hidden style={{ position: 'absolute', left: -99999, top: 0, width: 0, height: 0, overflow: 'hidden' }}>
            {type === 1 && renderGabarit(outcome.result.Li ?? 0, outcome.result.Le ?? 0, outcome.result.coupeDeg ?? 0)}
          </div>
        </>
      )}

      <Arc2PolyLibraryPanel key={`lib${projectListVersion}`} onUseInProject={handleUseModel} />

      <ProjectManager<Arc2PolyProjectData>
        key={projectListVersion}
        moduleId={MODULE_ID}
        activeProjectId={activeProjectId}
        createDefaultData={createDefaultData}
        onOpen={handleOpen}
      />

      <EnvironmentTransfer moduleId={MODULE_ID} onImported={() => setProjectListVersion((v) => v + 1)} />
    </ResultPageLayout>
  );
}
