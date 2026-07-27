'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { IconButton } from './IconButton';
import { IconFilePdf, IconFileSvg, IconFileText, IconImage } from './icons';
import { exportElementToPdfFile, type PdfPageFormat } from '../export/pdf';
import { exportResultToMarkdownFile } from '../export/markdown';
import { exportSvgToPngFile, svgMarkupToPngDataUrl } from '../export/png';
import { exportSvgToSvgFile } from '../export/svg';
import type { ResultData } from '../export/types';

const APP_NAME = 'RailTools';
const LOGO_URL = '/icon.svg';
const PDF_PAGE_FORMATS: { value: PdfPageFormat; label: string }[] = [
  { value: 'a4-landscape', label: 'A4 paysage' },
  { value: 'a4-portrait', label: 'A4 portrait' },
  { value: 'a3-landscape', label: 'A3 paysage' },
  { value: 'a3-portrait', label: 'A3 portrait' },
];

async function getLogoDataUrl(): Promise<string | undefined> {
  try {
    const response = await fetch(LOGO_URL);
    if (!response.ok) return undefined;
    const svgMarkup = await response.text();
    return await svgMarkupToPngDataUrl(svgMarkup, 128);
  } catch {
    return undefined;
  }
}

export interface ExportButtonsProps {
  /** Nom de fichier sans extension, ex. "rayon-courbure-resultat". */
  filenameBase: string;
  /** Données structurées du résultat, pour les exports PDF/Markdown. */
  resultData: ResultData;
  /** Élément SVG du dessin, si le module en produit un (active le bouton PNG). */
  getSvgElement?: () => SVGSVGElement | null;
  /** Nom du projet actif, ex. pour le cartouche PDF et l'en-tête Markdown. */
  projectName?: string;
}

export function ExportButtons({
  filenameBase,
  resultData,
  getSvgElement,
  projectName,
}: ExportButtonsProps) {
  const t = useTranslations('common');
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [isExportingPng, setIsExportingPng] = useState(false);
  const [isExportingSvg, setIsExportingSvg] = useState(false);
  const [isExportingMarkdown, setIsExportingMarkdown] = useState(false);
  const [pdfFormat, setPdfFormat] = useState<PdfPageFormat>('a4-landscape');

  async function handlePdf() {
    setIsExportingPdf(true);
    try {
      const logoDataUrl = await getLogoDataUrl();
      await exportElementToPdfFile(`${filenameBase}.pdf`, {
        format: pdfFormat,
        description: resultData.description,
        summaryTable: resultData.summaryTable,
        tableIntro: resultData.tableIntro,
        table: resultData.table,
        pageBreakBeforeTable: resultData.pageBreakBeforeTable,
        pageBreakBeforeDrawing: resultData.pageBreakBeforeDrawing,
        svg: getSvgElement?.() ?? undefined,
        cartouche: {
          appName: APP_NAME,
          moduleName: resultData.title,
          projectName,
          logoDataUrl,
        },
      });
    } finally {
      setIsExportingPdf(false);
    }
  }

  async function handleMarkdown() {
    const svg = getSvgElement?.() ?? undefined;
    setIsExportingMarkdown(true);
    try {
      await exportResultToMarkdownFile(resultData, `${filenameBase}.md`, { svg, projectName });
    } finally {
      setIsExportingMarkdown(false);
    }
  }

  async function handlePng() {
    const svg = getSvgElement?.();
    if (!svg) return;
    setIsExportingPng(true);
    try {
      await exportSvgToPngFile(svg, `${filenameBase}.png`);
    } finally {
      setIsExportingPng(false);
    }
  }

  function handleSvg() {
    const svg = getSvgElement?.();
    if (!svg) return;
    setIsExportingSvg(true);
    try {
      exportSvgToSvgFile(svg, filenameBase, t('export.svgSizeLabel'));
    } finally {
      setIsExportingSvg(false);
    }
  }

  return (
    <div className="rt-toolbar" style={{ alignItems: 'flex-end' }}>
      <label className="rt-field">
        <span>{t('export.pdfFormat')}</span>
        <select
          className="rt-select"
          value={pdfFormat}
          onChange={(event) => setPdfFormat(event.target.value as PdfPageFormat)}
        >
          {PDF_PAGE_FORMATS.map(({ value, label }) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </label>
      <IconButton
        label={t('actions.exportPdf')}
        icon={<IconFilePdf />}
        onClick={() => void handlePdf()}
        disabled={isExportingPdf}
      />
      <IconButton
        label={t('actions.exportMarkdown')}
        icon={<IconFileText />}
        onClick={() => void handleMarkdown()}
        disabled={isExportingMarkdown}
      />
      {getSvgElement && (
        <IconButton
          label={t('actions.exportPng')}
          icon={<IconImage />}
          onClick={() => void handlePng()}
          disabled={isExportingPng}
        />
      )}
      {getSvgElement && (
        <IconButton
          label={t('actions.exportSvg')}
          icon={<IconFileSvg />}
          onClick={handleSvg}
          disabled={isExportingSvg}
        />
      )}
    </div>
  );
}
