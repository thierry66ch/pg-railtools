/**
 * Export d'un gabarit imprimable à l'échelle STRICTE 1:1 (1 unité SVG = 1 mm papier), avec
 * pavage automatique multi-pages si le dessin dépasse le format de page, marques de raccord
 * (crop marks) aux coins, et un segment de contrôle dimensionnel imprimé sur chaque page
 * (permet à l'utilisateur de vérifier que son pilote d'impression n'a pas mis à l'échelle).
 *
 * Contrairement à l'export PDF illustratif (`export/pdf.ts`), aucune mise à l'échelle n'est
 * appliquée : le dessin est reproduit exactement à sa taille réelle, quitte à s'étaler sur
 * plusieurs feuilles.
 */

import { blobToDataUrl } from '../transfer/files';
import { getSvgMmSize, svgToPngBlob } from './png';
import type { PdfPageFormat } from './pdf';

export interface TemplateExportOptions {
  filename: string;
  /** Format de page (défaut : a4-portrait). */
  format?: PdfPageFormat;
  /** Marge de page (mm), défaut 8. */
  marginMm?: number;
  /** Longueur du segment de contrôle dimensionnel (mm), défaut 100. 0 pour le masquer. */
  controlSegmentMm?: number;
  /** Titre imprimé en tête de chaque page. */
  title?: string;
  /** Libellé du segment de contrôle (défaut : « … mm — vérifier l'échelle d'impression »). */
  controlLabel?: string;
  /** Libellé « Ligne {r} / Colonne {c} sur {rows}×{cols} » — fonction i18n optionnelle. */
  tileLabel?: (row: number, col: number, rows: number, cols: number) => string;
}

function parseFormat(pageFormat: PdfPageFormat): {
  format: 'a4' | 'a3';
  orientation: 'landscape' | 'portrait';
} {
  const [format, orientation] = pageFormat.split('-') as ['a4' | 'a3', 'landscape' | 'portrait'];
  return { format, orientation };
}

/** Petites équerres de raccord (crop marks) aux quatre coins d'un rectangle. */
function drawCropMarks(
  pdf: import('jspdf').jsPDF,
  x: number,
  y: number,
  w: number,
  h: number,
  len = 4,
): void {
  pdf.setDrawColor(0);
  pdf.setLineWidth(0.15);
  const corners: Array<[number, number, number, number]> = [
    [x, y, 1, 1], // haut-gauche
    [x + w, y, -1, 1], // haut-droite
    [x, y + h, 1, -1], // bas-gauche
    [x + w, y + h, -1, -1], // bas-droite
  ];
  for (const [cx, cy, sx, sy] of corners) {
    pdf.line(cx - sx * len, cy, cx, cy);
    pdf.line(cx, cy - sy * len, cx, cy);
  }
}

export async function exportTemplateToPdf(
  svg: SVGSVGElement,
  options: TemplateExportOptions,
): Promise<void> {
  const { jsPDF } = await import('jspdf');
  const { format, orientation } = parseFormat(options.format ?? 'a4-portrait');
  const marginMm = options.marginMm ?? 8;
  const controlSegmentMm = options.controlSegmentMm ?? 100;

  const vb = getSvgMmSize(svg); // { x, y, width, height } en mm réels (1:1)
  if (vb.width <= 0 || vb.height <= 0) {
    throw new Error('Gabarit : dimensions du dessin indéterminées.');
  }

  const pdf = new jsPDF({ unit: 'mm', format, orientation });
  const pageW = pdf.internal.pageSize.getWidth();
  const pageH = pdf.internal.pageSize.getHeight();

  const headerH = 7;
  const controlH = controlSegmentMm > 0 ? 16 : 0;
  const imgX = marginMm;
  const imgY = marginMm + headerH;
  const printW = pageW - 2 * marginMm;
  const printH = pageH - imgY - marginMm - controlH;
  if (printW <= 20 || printH <= 20) {
    throw new Error('Gabarit : format de page trop petit pour la marge demandée.');
  }

  const cols = Math.max(1, Math.ceil(vb.width / printW));
  const rows = Math.max(1, Math.ceil(vb.height / printH));

  let firstPage = true;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (!firstPage) pdf.addPage();
      firstPage = false;

      const tileX = vb.x + c * printW;
      const tileY = vb.y + r * printH;
      const tileW = Math.min(printW, vb.x + vb.width - tileX);
      const tileH = Math.min(printH, vb.y + vb.height - tileY);

      // Rastérisation de la sous-région (tuile) via un clone au viewBox restreint.
      const clone = svg.cloneNode(true) as SVGSVGElement;
      clone.setAttribute('viewBox', `${tileX} ${tileY} ${tileW} ${tileH}`);
      clone.setAttribute('width', `${tileW}`);
      clone.setAttribute('height', `${tileH}`);
      const blob = await svgToPngBlob(clone, 8);
      const dataUrl = await blobToDataUrl(blob);
      pdf.addImage(dataUrl, 'PNG', imgX, imgY, tileW, tileH); // 1:1 strict

      drawCropMarks(pdf, imgX, imgY, tileW, tileH);

      // En-tête : titre + repérage de la tuile.
      pdf.setTextColor(0);
      pdf.setFontSize(9);
      const tileText =
        rows * cols > 1
          ? options.tileLabel
            ? options.tileLabel(r + 1, c + 1, rows, cols)
            : `Ligne ${r + 1} / Colonne ${c + 1} sur ${rows}×${cols}`
          : '';
      const header = [options.title, tileText].filter(Boolean).join('  —  ');
      if (header) pdf.text(header, marginMm, marginMm + 3);

      // Segment de contrôle dimensionnel (à la taille réelle : 1 mm PDF = 1 mm).
      if (controlSegmentMm > 0) {
        const cy = imgY + printH + 8;
        pdf.setDrawColor(0);
        pdf.setLineWidth(0.3);
        pdf.line(marginMm, cy, marginMm + controlSegmentMm, cy);
        pdf.line(marginMm, cy - 2, marginMm, cy + 2);
        pdf.line(marginMm + controlSegmentMm, cy - 2, marginMm + controlSegmentMm, cy + 2);
        pdf.setFontSize(8);
        pdf.text(
          options.controlLabel ?? `${controlSegmentMm} mm — vérifier l'échelle d'impression (100 %)`,
          marginMm,
          cy + 6,
        );
      }
    }
  }

  pdf.save(options.filename);
}
