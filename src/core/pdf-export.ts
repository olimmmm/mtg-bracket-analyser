import { jsPDF } from 'jspdf';
import { BRACKET_GHOST_ANCHORS, BRACKET_METADATA } from '../config/bracket-guidelines.ts';
import {
  AXIS_MAX,
  computeDivergingAxis,
  deriveBandLabel,
  formatQualitativeRange,
  getBracketAnchor,
  scoreToPercent,
  spanToQualitativeLabel,
} from './scale.ts';
import type { BracketAnalysisReport } from './types.ts';

/**
 * Normalizes Unicode punctuation to WinAnsi-safe ASCII for standard PDF fonts
 * so exported PDFs never render garbled glyphs.
 */
export function pdfSafeText(input: string): string {
  return input
    .replace(/→/g, ' -> ')
    .replace(/—/g, ' - ')
    .replace(/–/g, '-')
    .replace(/≠/g, '!=')
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/·/g, ' | ')
    .replace(/…/g, '...')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const n = Number.parseInt(clean, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function buildBracketReportPdf(
  report: BracketAnalysisReport,
  cubePngDataUrl?: string | null
): jsPDF {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'letter' });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const margin = 48;
  const bottomMargin = 56;
  const contentW = pageW - margin * 2;
  let y = margin;

  const INK: [number, number, number] = [24, 26, 31];
  const MUTED: [number, number, number] = [88, 93, 104];
  const BRASS: [number, number, number] = [156, 114, 43];
  const BORDER: [number, number, number] = [220, 215, 206];
  const SURFACE: [number, number, number] = [249, 248, 245];
  const CREAM: [number, number, number] = [249, 245, 236];
  const VELOCITY: [number, number, number] = [196, 90, 33];
  const RELIABILITY: [number, number, number] = [36, 122, 103];
  const RUDENESS: [number, number, number] = [179, 58, 58];

  const ensureSpace = (needed: number) => {
    if (y + needed > pageH - bottomMargin) {
      doc.addPage();
      y = margin;
    }
  };

  const drawSectionHeader = (kicker: string, title: string) => {
    if (y > margin + 6) {
      y += 14;
    }
    ensureSpace(64);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(...BRASS);
    doc.text(pdfSafeText(kicker.toUpperCase()), margin, y);
    y += 16;

    doc.setFont('times', 'bold');
    doc.setFontSize(15.5);
    doc.setTextColor(...INK);
    doc.text(pdfSafeText(title), margin, y);
    y += 8;

    doc.setDrawColor(...BORDER);
    doc.setLineWidth(0.75);
    doc.line(margin, y, pageW - margin, y);
    y += 18;
  };

  const drawWrappedText = (
    text: string,
    x: number,
    maxW: number,
    opts?: { fontSize?: number; bold?: boolean; color?: [number, number, number]; lineH?: number }
  ): number => {
    const fontSize = opts?.fontSize ?? 9.6;
    const lineH = opts?.lineH ?? Math.round(fontSize * 1.6 * 10) / 10;
    doc.setFont('helvetica', opts?.bold ? 'bold' : 'normal');
    doc.setFontSize(fontSize);
    doc.setTextColor(...(opts?.color ?? INK));
    const lines = doc.splitTextToSize(pdfSafeText(text), maxW) as string[];
    for (const line of lines) {
      ensureSpace(lineH + 6);
      doc.text(line, x, y);
      y += lineH;
    }
    return lines.length * lineH;
  };

  const drawRangeBar = (
    x: number,
    barY: number,
    w: number,
    typical: number,
    ceiling: number,
    rgb: [number, number, number]
  ) => {
    const h = 6.5;
    doc.setFillColor(231, 227, 219);
    doc.roundedRect(x, barY, w, h, 3.2, 3.2, 'F');

    const leftPct = scoreToPercent(typical) / 100;
    const rightPct = Math.max(leftPct, scoreToPercent(ceiling) / 100);
    const fillX = x + leftPct * w;
    const fillW = Math.max(4, (rightPct - leftPct) * w);

    doc.setFillColor(...rgb);
    doc.roundedRect(fillX, barY, fillW, h, 3.2, 3.2, 'F');

    // Typical dot
    doc.setFillColor(...rgb);
    doc.setDrawColor(255, 255, 255);
    doc.setLineWidth(1.3);
    doc.circle(fillX, barY + h / 2, 4.4, 'FD');

    // Ceiling diamond
    const cx = x + rightPct * w;
    const cy = barY + h / 2;
    doc.setFillColor(38, 40, 46);
    doc.triangle(cx, cy - 4.4, cx + 4.4, cy, cx, cy + 4.4, 'F');
    doc.triangle(cx, cy - 4.4, cx - 4.4, cy, cx, cy + 4.4, 'F');
  };

  // =========================================================================
  // 1. VERDICT HEADER CARD
  // =========================================================================
  const { verdict, commanders, colorIdentity, rule0ColorIdentity, rulesSummary, coordinates } = report;
  const meta = BRACKET_METADATA[verdict.officialBracket];
  const bracketRgb = hexToRgb(meta.color);
  const bandText = deriveBandLabel({
    officialBracket: verdict.officialBracket,
    typicalBracket: verdict.typicalBracket,
    ceilingBracket: verdict.ceilingBracket,
    bandLabel: verdict.bandLabel,
    typical: coordinates.typical,
    ceiling: coordinates.ceiling,
    hardFloor: rulesSummary.hardFloor,
  });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(...BRASS);
  const ciText =
    rule0ColorIdentity && rule0ColorIdentity.length > 0
      ? `${rule0ColorIdentity.join(' / ')} (Rule-0)`
      : colorIdentity.length > 0
      ? colorIdentity.join(' / ')
      : 'Colorless';
  doc.text(pdfSafeText(`COMMANDER BRACKET REPORT  |  DEC 14, 2026 RULES  |  ${ciText}`), margin, y);
  y += 22;

  const boxW = 192;
  const leftW = contentW - boxW - 22;
  const topBlockY = y;

  doc.setFont('times', 'bold');
  doc.setFontSize(22);
  doc.setTextColor(...INK);
  const titleLines = doc.splitTextToSize(pdfSafeText(report.deckName), leftW) as string[];
  for (const line of titleLines) {
    doc.text(line, margin, y);
    y += 26;
  }

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(...MUTED);
  const cmdStr =
    commanders.length > 0
      ? `Commander${commanders.length > 1 ? 's' : ''}: ${commanders.map((c) => c.name).join(' // ')}`
      : 'Commander unspecified';
  const cmdLines = doc.splitTextToSize(pdfSafeText(cmdStr), leftW) as string[];
  for (const line of cmdLines) {
    doc.text(line, margin, y);
    y += 15;
  }

  y += 8;
  drawWrappedText(verdict.tldr, margin, leftW, { fontSize: 10, color: INK, lineH: 16 });

  // Right-side verdict box
  const boxX = margin + leftW + 22;
  const boxH = 96;
  doc.setFillColor(...SURFACE);
  doc.setDrawColor(...BORDER);
  doc.setLineWidth(0.9);
  doc.roundedRect(boxX, topBlockY - 14, boxW, boxH, 6, 6, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(...MUTED);
  doc.text('OFFICIAL BRACKET', boxX + 12, topBlockY + 2);

  doc.setFont('times', 'bold');
  doc.setFontSize(30);
  doc.setTextColor(...bracketRgb);
  doc.text(String(verdict.officialBracket), boxX + 12, topBlockY + 32);

  doc.setFont('times', 'bold');
  doc.setFontSize(14);
  doc.text(pdfSafeText(verdict.officialBracketName), boxX + 36, topBlockY + 24);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.2);
  doc.setTextColor(...MUTED);
  doc.text(pdfSafeText(meta.expectedSetupTurns), boxX + 36, topBlockY + 36);

  doc.setDrawColor(...BORDER);
  doc.line(boxX + 12, topBlockY + 47, boxX + boxW - 12, topBlockY + 47);

  const kvItems: Array<[string, string]> = [
    ['Band', bandText],
    ['Rules Floor', rulesSummary.hardFloor === 2 ? 'B1-2' : `B${rulesSummary.hardFloor}`],
    [
      'Game Changers',
      `${rulesSummary.totalGameChangerCount}${rulesSummary.permanentFastManaCount > 0 ? ` (${rulesSummary.permanentFastManaCount} fast)` : ''}`,
    ],
  ];

  const kvInnerW = boxW - 24;
  const kvColW = kvInnerW / 3;
  kvItems.forEach(([k, v], idx) => {
    const kx = boxX + 12 + idx * kvColW;
    const ky = topBlockY + 61;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.3);
    doc.setTextColor(...MUTED);
    doc.text(k.toUpperCase(), kx, ky);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.4);
    doc.setTextColor(...INK);
    doc.text(pdfSafeText(v), kx, ky + 11);
  });

  y = Math.max(y, topBlockY - 14 + boxH) + 18;

  // Optional Calibration Nuance callout
  if (verdict.calibrationNuance) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.2);
    const nuanceLines = doc.splitTextToSize(pdfSafeText(verdict.calibrationNuance), contentW - 30) as string[];
    const nH = nuanceLines.length * 14.8 + 22;
    ensureSpace(nH + 10);
    doc.setFillColor(...CREAM);
    doc.roundedRect(margin, y, contentW, nH, 5, 5, 'F');
    doc.setFillColor(...BRASS);
    doc.rect(margin, y, 3.5, nH, 'F');
    doc.setTextColor(...INK);
    let ny = y + 17;
    for (const l of nuanceLines) {
      doc.text(l, margin + 15, ny);
      ny += 14.8;
    }
    y += nH + 14;
  }

  // =========================================================================
  // 2. SPATIAL PROFILE (VECTOR 3D ISOMETRIC CUBE + QUALITATIVE BARS)
  // =========================================================================
  drawSectionHeader('Spatial Profile · Typical -> Ceiling', '3D Lens Profile');
  const { typical, ceiling, spanMagnitude } = coordinates;

  const imgW = 300;
  const imgH = 216;
  ensureSpace(imgH + 16);
  const sectionStartY = y;
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(...BORDER);
  doc.roundedRect(margin, sectionStartY, imgW, imgH, 6, 6, 'FD');

  if (cubePngDataUrl) {
    try {
      doc.addImage(cubePngDataUrl, 'PNG', margin + 6, sectionStartY + 6, imgW - 12, imgH - 12);
    } catch {
      // ignore
    }
  } else {
    const ox = margin + imgW * 0.5;
    const oy = sectionStartY + imgH * 0.8;
    const scale = 6.8;
    const project = (v: number, r: number, u: number): [number, number] => {
      const px = ox + (r - v) * 0.866 * scale;
      const py = oy - (r + v) * 0.44 * scale - u * 0.92 * scale;
      return [px, py];
    };

    doc.setDrawColor(232, 228, 220);
    doc.setLineWidth(0.5);
    for (let step = 0; step <= AXIS_MAX; step += 3) {
      const [fx1, fy1] = project(step, 0, 0);
      const [fx2, fy2] = project(step, AXIS_MAX, 0);
      doc.line(fx1, fy1, fx2, fy2);
      const [fy1x, fy1y] = project(0, step, 0);
      const [fy2x, fy2y] = project(AXIS_MAX, step, 0);
      doc.line(fy1x, fy1y, fy2x, fy2y);
      const [lx1, ly1] = project(step, AXIS_MAX, 0);
      const [lx2, ly2] = project(step, AXIS_MAX, AXIS_MAX);
      doc.line(lx1, ly1, lx2, ly2);
      const [lh1x, lh1y] = project(0, AXIS_MAX, step);
      const [lh2x, lh2y] = project(AXIS_MAX, AXIS_MAX, step);
      doc.line(lh1x, lh1y, lh2x, lh2y);
      const [rx1, ry1] = project(AXIS_MAX, step, 0);
      const [rx2, ry2] = project(AXIS_MAX, step, AXIS_MAX);
      doc.line(rx1, ry1, rx2, ry2);
      const [rh1x, rh1y] = project(AXIS_MAX, 0, step);
      const [rh2x, rh2y] = project(AXIS_MAX, AXIS_MAX, step);
      doc.line(rh1x, rh1y, rh2x, rh2y);
    }

    const [o0x, o0y] = project(0, 0, 0);
    const [vx, vy] = project(AXIS_MAX, 0, 0);
    const [rx, ry] = project(0, AXIS_MAX, 0);
    const [ux, uy] = project(AXIS_MAX, 0, AXIS_MAX);

    doc.setLineWidth(1.1);
    doc.setDrawColor(...VELOCITY);
    doc.line(o0x, o0y, vx, vy);
    doc.setDrawColor(...RELIABILITY);
    doc.line(o0x, o0y, rx, ry);
    doc.setDrawColor(...RUDENESS);
    doc.line(vx, vy, ux, uy);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(...VELOCITY);
    doc.text('Velocity', (o0x + vx) / 2 - 24, (o0y + vy) / 2 + 13, { align: 'center' });
    doc.setTextColor(...RELIABILITY);
    doc.text('Reliability', (o0x + rx) / 2 + 24, (o0y + ry) / 2 + 13, { align: 'center' });
    doc.setTextColor(...RUDENESS);
    doc.text('Rudeness', ux - 18, (vy + uy) / 2, { align: 'center' });

    for (const a of BRACKET_GHOST_ANCHORS) {
      const [ax, ay] = project(a.velocity, a.reliability, a.rudeness);
      const rgb = hexToRgb(a.color);
      doc.setFillColor(
        Math.round(rgb[0] * 0.45 + 255 * 0.55),
        Math.round(rgb[1] * 0.45 + 255 * 0.55),
        Math.round(rgb[2] * 0.45 + 255 * 0.55)
      );
      doc.setDrawColor(...rgb);
      doc.setLineWidth(0.8);
      doc.circle(ax, ay, 4.0, 'FD');
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(6.6);
      doc.setTextColor(...MUTED);
      doc.text(`B${a.bracket}`, ax + 9, ay + 2, { align: 'left' });
    }

    const [tx, ty] = project(typical.velocity, typical.reliability, typical.rudeness);
    const [cx, cy] = project(ceiling.velocity, ceiling.reliability, ceiling.rudeness);

    doc.setDrawColor(...BRASS);
    doc.setLineWidth(2.4);
    doc.line(tx, ty, cx, cy);

    doc.setFillColor(...BRASS);
    doc.setDrawColor(255, 255, 255);
    doc.setLineWidth(1.2);
    doc.circle(tx, ty, 5.0, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(...INK);
    doc.text('Typical', tx - 8, ty + 11, { align: 'right' });

    doc.setFillColor(...VELOCITY);
    doc.triangle(cx, cy - 5.0, cx + 5.0, cy, cx, cy + 5.0, 'F');
    doc.triangle(cx, cy - 5.0, cx - 5.0, cy, cx, cy + 5.0, 'F');
    doc.setTextColor(...VELOCITY);
    doc.text('Ceiling', cx - 8, cy - 5, { align: 'right' });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.2);
    doc.setTextColor(...MUTED);
    doc.text(
      'Circle: Typical   |   Diamond: Ceiling   |   B1-B5: Reference Anchors',
      margin + imgW / 2,
      sectionStartY + imgH - 10,
      { align: 'center' }
    );
  }

  const sideX = margin + imgW + 18;
  const sideW = contentW - imgW - 18;
  doc.setFillColor(...SURFACE);
  doc.setDrawColor(...BORDER);
  doc.roundedRect(sideX, sectionStartY, sideW, imgH, 6, 6, 'FD');

  const bracketNum = verdict.officialBracket;
  const bracketAnchor = getBracketAnchor(bracketNum);
  const trackX = sideX + 14;
  const trackW = sideW - 28;
  const centerX = trackX + trackW / 2;

  const drawVerticalDashedLine = (x: number, yStart: number, yEnd: number) => {
    doc.setDrawColor(178, 172, 162);
    doc.setLineWidth(0.75);
    const dash = 3.0;
    const gap = 2.4;
    for (let cy = yStart; cy < yEnd; cy += dash + gap) {
      doc.line(x, cy, x, Math.min(yEnd, cy + dash));
    }
  };

  const drawOverflowChevron = (
    dir: 'low' | 'high',
    edgeX: number,
    midY: number,
    rgb: [number, number, number]
  ) => {
    doc.setDrawColor(...rgb);
    doc.setLineWidth(1.1);
    if (dir === 'low') {
      const tipX = edgeX - 8.2;
      const wingX = edgeX - 5.6;
      doc.line(wingX, midY - 2.6, tipX, midY);
      doc.line(tipX, midY, wingX, midY + 2.6);
    } else {
      const tipX = edgeX + 8.2;
      const wingX = edgeX + 5.6;
      doc.line(wingX, midY - 2.6, tipX, midY);
      doc.line(tipX, midY, wingX, midY + 2.6);
    }
  };

  const blendRgb = (
    fg: [number, number, number],
    bg: [number, number, number],
    alpha: number
  ): [number, number, number] => [
    Math.round(fg[0] * alpha + bg[0] * (1 - alpha)),
    Math.round(fg[1] * alpha + bg[1] * (1 - alpha)),
    Math.round(fg[2] * alpha + bg[2] * (1 - alpha)),
  ];

  const drawCometTail = (
    xStart: number,
    xEnd: number,
    midY: number,
    rgb: [number, number, number],
    trackBg: [number, number, number]
  ) => {
    const span = xEnd - xStart;
    if (span < 1.2) return;
    const slices = 12;
    const halfHStart = 3.6;
    const halfHEnd = 0.75;
    const alphaStart = 0.78;
    const alphaEnd = 0.14;

    for (let i = 0; i < slices; i++) {
      const t0 = i / slices;
      const t1 = (i + 1) / slices;
      const tMid = (t0 + t1) / 2;
      const x0 = xStart + span * t0;
      const x1 = xStart + span * t1;
      const x1Pad = i < slices - 1 ? Math.min(xEnd, x1 + 0.3) : x1;
      const hh0 = halfHStart * (1 - t0) + halfHEnd * t0;
      const hh1 = halfHStart * (1 - t1) + halfHEnd * t1;
      const alpha = alphaStart * (1 - tMid) + alphaEnd * tMid;
      const [r, g, b] = blendRgb(rgb, trackBg, alpha);
      doc.setFillColor(r, g, b);
      doc.triangle(x0, midY - hh0, x1Pad, midY - hh1, x1Pad, midY + hh1, 'F');
      doc.triangle(x0, midY - hh0, x1Pad, midY + hh1, x0, midY + hh0, 'F');
    }
  };

  let sy = sectionStartY + 17;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.8);
  doc.setTextColor(...MUTED);
  doc.text('TYPICAL -> CEILING PROFILE', trackX, sy);
  sy += 10;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.8);
  doc.setTextColor(...BRASS);
  doc.text(`RELATIVE TO TYPICAL B${bracketNum}`, trackX, sy);
  sy += 12;

  // Diverging axis labels
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.5);
  doc.setTextColor(...MUTED);
  doc.text(`Below B${bracketNum}`, trackX, sy, { align: 'left' });
  doc.setFont('helvetica', 'bold');
  doc.text(`B${bracketNum} Avg`, centerX, sy, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.text(`Above B${bracketNum}`, trackX + trackW, sy, { align: 'right' });

  const dashedTop = sy + 4;
  const firstRowY = sy + 14;
  const rowPitch = 29;
  const dashedBottom = firstRowY + rowPitch * 2 + 15;

  // Subtle shaded band spanning middle 50% ([-1.5, +1.5]) = normal B{N} range
  const zoneX = trackX + trackW * 0.25;
  const zoneW = trackW * 0.5;
  doc.setFillColor(240, 236, 227);
  doc.roundedRect(zoneX, dashedTop, zoneW, dashedBottom - dashedTop, 3, 3, 'F');
  doc.setDrawColor(227, 222, 212);
  doc.setLineWidth(0.5);
  doc.line(zoneX, dashedTop + 2, zoneX, dashedBottom - 2);
  doc.line(zoneX + zoneW, dashedTop + 2, zoneX + zoneW, dashedBottom - 2);

  drawVerticalDashedLine(centerX, dashedTop, dashedBottom);

  const axes: Array<{
    label: string;
    t: number;
    c: number;
    anchor: number;
    rgb: [number, number, number];
  }> = [
    { label: 'Velocity', t: typical.velocity, c: ceiling.velocity, anchor: bracketAnchor.velocity, rgb: VELOCITY },
    {
      label: 'Reliability',
      t: typical.reliability,
      c: ceiling.reliability,
      anchor: bracketAnchor.reliability,
      rgb: RELIABILITY,
    },
    { label: 'Rudeness', t: typical.rudeness, c: ceiling.rudeness, anchor: bracketAnchor.rudeness, rgb: RUDENESS },
  ];

  const TRACK_BG: [number, number, number] = [231, 227, 219];

  sy = firstRowY;
  for (const ax of axes) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.8);
    doc.setTextColor(...ax.rgb);
    doc.text(ax.label, trackX, sy);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.0);
    doc.setTextColor(...INK);
    doc.text(pdfSafeText(formatQualitativeRange(ax.t, ax.c)), trackX + trackW, sy, { align: 'right' });

    const barY = sy + 5.5;
    const h = 6.2;
    const midY = barY + h / 2;

    // Neutral track pill
    doc.setFillColor(...TRACK_BG);
    doc.roundedRect(trackX, barY, trackW, h, 3.1, 3.1, 'F');

    // Subtle inner tint across the normal B{N} middle 50% of the track
    doc.setFillColor(224, 219, 209);
    doc.rect(zoneX, barY, zoneW, h, 'F');

    // Center tick across track
    doc.setDrawColor(166, 160, 150);
    doc.setLineWidth(0.8);
    doc.line(centerX, barY - 1.5, centerX, barY + h + 1.5);

    const div = computeDivergingAxis(ax.t, ax.c, ax.anchor);
    const tx = trackX + div.typicalPos * trackW;
    const cx = trackX + div.ceilingPos * trackW;

    // Tapered fading comet tail from Typical -> Ceiling
    drawCometTail(tx, cx, midY, ax.rgb, TRACK_BG);

    // Ceiling diamond (secondary: lighter tinted fill with crisp axis-colored outline)
    const dr = 3.3;
    const [lr, lg, lb] = blendRgb(ax.rgb, [255, 255, 255], 0.16);
    doc.setFillColor(lr, lg, lb);
    doc.setDrawColor(...ax.rgb);
    doc.setLineWidth(1.15);
    doc.lines(
      [
        [dr, dr],
        [-dr, dr],
        [-dr, -dr],
      ],
      cx,
      midY - dr,
      [1, 1],
      'FD',
      true
    );

    // Typical circle (visually dominant: solid axis fill with crisp white halo)
    doc.setFillColor(...ax.rgb);
    doc.setDrawColor(255, 255, 255);
    doc.setLineWidth(1.35);
    doc.circle(tx, midY, 4.3, 'FD');

    // Subtle edge overflow indicators when delta lies outside [-3.0, +3.0]
    if (div.typicalOverflow === 'low' || div.ceilingOverflow === 'low') {
      drawOverflowChevron('low', trackX, midY, ax.rgb);
    }
    if (div.typicalOverflow === 'high' || div.ceilingOverflow === 'high') {
      drawOverflowChevron('high', trackX + trackW, midY, ax.rgb);
    }

    sy += rowPitch;
  }

  const dividerY = dashedBottom + 4;
  doc.setDrawColor(...BORDER);
  doc.setLineWidth(0.75);
  doc.line(trackX, dividerY, trackX + trackW, dividerY);

  sy = dividerY + 13;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.4);
  doc.setTextColor(...MUTED);
  doc.text('CEILING SPIKE', trackX, sy);
  sy += 13;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.2);
  doc.setTextColor(...BRASS);
  doc.text(pdfSafeText(spanToQualitativeLabel(spanMagnitude)), trackX, sy);
  sy += 13;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.0);
  doc.setTextColor(...MUTED);
  const spreadDesc = doc.splitTextToSize(
    'Shorter vectors reflect tighter cohesion; longer vectors flag wider game-to-game swings.',
    trackW
  ) as string[];
  for (const line of spreadDesc) {
    doc.text(line, trackX, sy);
    sy += 11.5;
  }

  y = sectionStartY + imgH + 14;

  // =========================================================================
  // 3. IDENTITY, SIGNATURE LINES & PERSONALITY
  // =========================================================================
  const { identityAndWhimsy } = report;
  drawSectionHeader('Deck Identity · Strategy & Restraint', 'Identity, Signature Lines & Whimsy');

  drawWrappedText(identityAndWhimsy.deckIdentity, margin, contentW, {
    fontSize: 9.8,
    color: INK,
    lineH: 15.8,
  });
  y += 10;
  drawWrappedText(identityAndWhimsy.gamePlanArc, margin, contentW, {
    fontSize: 9.4,
    color: MUTED,
    lineH: 15.2,
  });
  y += 14;

  if (identityAndWhimsy.primaryWinConditions.length > 0) {
    ensureSpace(34);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(...MUTED);
    doc.text('PRIMARY WIN CONDITIONS', margin, y);
    y += 15;
    for (const win of identityAndWhimsy.primaryWinConditions) {
      drawWrappedText(`- ${win}`, margin + 8, contentW - 8, {
        fontSize: 9.3,
        color: INK,
        lineH: 15,
      });
      y += 6;
    }
    y += 10;
  }

  if (identityAndWhimsy.signatureSynergies.length > 0) {
    ensureSpace(40);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(...MUTED);
    doc.text('SIGNATURE SYNERGIES', margin, y);
    y += 15;
    for (const syn of identityAndWhimsy.signatureSynergies) {
      ensureSpace(42);
      drawWrappedText(syn.cards.join(' + '), margin, contentW, {
        fontSize: 9.4,
        bold: true,
        color: BRASS,
        lineH: 14.5,
      });
      y += 2;
      drawWrappedText(syn.note, margin + 10, contentW - 10, {
        fontSize: 9.1,
        color: MUTED,
        lineH: 14.6,
      });
      y += 11;
    }
  }

  // Personality & Deliberate Restraint block
  y += 4;
  ensureSpace(64);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(...BRASS);
  doc.text('PERSONALITY & DELIBERATE RESTRAINT', margin, y);
  y += 15;
  drawWrappedText(identityAndWhimsy.whimsySummary, margin, contentW, {
    fontSize: 9.3,
    color: INK,
    lineH: 15,
  });
  if (identityAndWhimsy.petCards.length > 0) {
    y += 8;
    drawWrappedText(`Notable Off-Meta Picks: ${identityAndWhimsy.petCards.join(', ')}`, margin, contentW, {
      fontSize: 9.1,
      bold: true,
      color: INK,
      lineH: 14.5,
    });
  }
  if (identityAndWhimsy.restraintNotes.length > 0) {
    y += 8;
    for (const note of identityAndWhimsy.restraintNotes) {
      drawWrappedText(`- ${note}`, margin + 8, contentW - 8, {
        fontSize: 9.1,
        color: MUTED,
        lineH: 14.6,
      });
      y += 5;
    }
  }
  y += 10;

  // =========================================================================
  // 4. LENS BREAKDOWN & COHESION
  // =========================================================================
  const { lensBreakdown } = report;
  drawSectionHeader('Gameplay Profile · Bars & Sub-Axes', 'Lens Breakdown & Cohesion');
  drawWrappedText(lensBreakdown.floorVsCeilingSummary, margin, contentW, {
    fontSize: 9.4,
    color: MUTED,
    lineH: 15.2,
  });
  y += 16;

  const lensEntries: Array<{
    title: string;
    rgb: [number, number, number];
    t: number;
    c: number;
    summary: string;
    subs: Array<[string, string]>;
    cards: string[];
  }> = [
    {
      title: 'Velocity',
      rgb: VELOCITY,
      t: lensBreakdown.velocity.typicalScore,
      c: lensBreakdown.velocity.ceilingScore,
      summary: lensBreakdown.velocity.summary,
      subs: [
        ['Speed', lensBreakdown.velocity.speed],
        ['Suddenness', lensBreakdown.velocity.suddenness],
        ['Interaction (Tempo)', lensBreakdown.velocity.interaction],
      ],
      cards: lensBreakdown.velocity.keyCards,
    },
    {
      title: 'Reliability',
      rgb: RELIABILITY,
      t: lensBreakdown.reliability.typicalScore,
      c: lensBreakdown.reliability.ceilingScore,
      summary: lensBreakdown.reliability.summary,
      subs: [
        ['Recovery & Stickiness', lensBreakdown.reliability.recoveryStickiness],
        ['Protection', lensBreakdown.reliability.protection],
        ['Consistency', lensBreakdown.reliability.consistency],
      ],
      cards: lensBreakdown.reliability.keyCards,
    },
    {
      title: 'Rudeness',
      rgb: RUDENESS,
      t: lensBreakdown.rudeness.typicalScore,
      c: lensBreakdown.rudeness.ceilingScore,
      summary: lensBreakdown.rudeness.summary,
      subs: [
        ['Overhead', lensBreakdown.rudeness.overhead],
        ['Disruption', lensBreakdown.rudeness.disruption],
        ['Readability', lensBreakdown.rudeness.readability],
      ],
      cards: lensBreakdown.rudeness.keyCards,
    },
  ];

  for (const lens of lensEntries) {
    ensureSpace(125);
    doc.setFont('times', 'bold');
    doc.setFontSize(13);
    doc.setTextColor(...lens.rgb);
    doc.text(lens.title, margin, y);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.2);
    doc.text(pdfSafeText(formatQualitativeRange(lens.t, lens.c)), pageW - margin, y, { align: 'right' });
    y += 8;
    drawRangeBar(margin, y, contentW, lens.t, lens.c, lens.rgb);
    y += 18;

    drawWrappedText(lens.summary, margin, contentW, {
      fontSize: 9.4,
      color: INK,
      lineH: 15,
    });
    y += 7;

    for (const [subLabel, subVal] of lens.subs) {
      drawWrappedText(`${subLabel}: ${subVal}`, margin + 10, contentW - 10, {
        fontSize: 9,
        color: MUTED,
        lineH: 14.4,
      });
      y += 5;
    }

    if (lens.cards.length > 0) {
      y += 2;
      drawWrappedText(`Key Cards: ${lens.cards.slice(0, 5).join(', ')}`, margin + 10, contentW - 10, {
        fontSize: 8.8,
        bold: true,
        color: INK,
        lineH: 14,
      });
    }
    y += 18;
  }

  // Cohesion / Card Quality / Mana Fixing framed card
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.1);
  const dipLines = doc.splitTextToSize(pdfSafeText(lensBreakdown.focusAndCohesion.diplomaticNote), contentW - 32) as string[];
  const qualLines = doc.splitTextToSize(pdfSafeText(`Card Quality: ${lensBreakdown.cardQualityNote}`), contentW - 32) as string[];
  const fixLines = lensBreakdown.manaFixingNote
    ? (doc.splitTextToSize(pdfSafeText(`Mana Fixing & Floor: ${lensBreakdown.manaFixingNote}`), contentW - 32) as string[])
    : [];
  const cohH =
    48 +
    dipLines.length * 14.5 +
    10 +
    qualLines.length * 14.2 +
    (fixLines.length > 0 ? 10 + fixLines.length * 14.2 : 0) +
    14;

  ensureSpace(cohH + 12);
  doc.setFillColor(...SURFACE);
  doc.setDrawColor(...BORDER);
  doc.roundedRect(margin, y, contentW, cohH, 6, 6, 'FD');

  let cy = y + 20;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.8);
  doc.setTextColor(...BRASS);
  doc.text(
    pdfSafeText(`COHESION / CEILING VS. CHASSIS  |  ${lensBreakdown.focusAndCohesion.level.toUpperCase()}`),
    margin + 16,
    cy
  );
  cy += 16;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.2);
  doc.setTextColor(...INK);
  doc.text(pdfSafeText(lensBreakdown.focusAndCohesion.headline), margin + 16, cy);
  cy += 16;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.1);
  doc.setTextColor(...MUTED);
  for (const l of dipLines) {
    doc.text(l, margin + 16, cy);
    cy += 14.5;
  }
  cy += 8;
  for (const l of qualLines) {
    doc.text(l, margin + 16, cy);
    cy += 14.2;
  }
  if (fixLines.length > 0) {
    cy += 8;
    doc.setTextColor(...RELIABILITY);
    for (const l of fixLines) {
      doc.text(l, margin + 16, cy);
      cy += 14.2;
    }
  }
  y += cohH + 14;

  // =========================================================================
  // 5. KEY TENSIONS & DEC 14, 2026 RULES AUDIT + STATS
  // =========================================================================
  const salientTensions = report.streamTensions.filter((t) => t.severity !== 'aligned');
  drawSectionHeader(
    'Dec 14, 2026 Rules & Deck Metrics',
    salientTensions.length > 0 ? 'Key Tensions & Rules Audit' : 'Rules Audit & Deck Metrics'
  );

  for (const t of salientTensions) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.1);
    const tLines = doc.splitTextToSize(pdfSafeText(t.detail), contentW - 32) as string[];
    const boxHeight = tLines.length * 14.5 + 34;
    ensureSpace(boxHeight + 12);
    doc.setFillColor(...CREAM);
    doc.roundedRect(margin, y, contentW, boxHeight, 5, 5, 'F');
    doc.setFillColor(...VELOCITY);
    doc.rect(margin, y, 3.5, boxHeight, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.8);
    doc.setTextColor(...INK);
    doc.text(pdfSafeText(t.title), margin + 16, y + 18);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.1);
    doc.setTextColor(...MUTED);
    let ty = y + 34;
    for (const l of tLines) {
      doc.text(l, margin + 16, ty);
      ty += 14.5;
    }
    y += boxHeight + 12;
  }

  y += 4;
  ensureSpace(90);
  const gcText =
    rulesSummary.gameChangers.length === 0
      ? `None${rulesSummary.hasSolRing ? ' (Sol Ring exempt)' : ''}`
      : rulesSummary.gameChangers
          .map((g) => `${g.name} [${g.category}${g.isPermanentFastMana ? ' - FAST MANA' : ''}]`)
          .join(', ');
  drawWrappedText(`Game Changers (${rulesSummary.totalGameChangerCount}): ${gcText}`, margin, contentW, {
    fontSize: 9.3,
    color: INK,
    lineH: 15,
  });
  y += 5;

  const formatComboEntries = (entries: Array<{ uses: string[] }>, maxShown = 4): string => {
    const shown = entries.slice(0, maxShown).map((c) => c.uses.join(' + ')).join('; ');
    const overflow = entries.length - maxShown;
    return overflow > 0 ? `${shown} (+${overflow} more)` : shown;
  };

  const twoCardHeader =
    rulesSummary.combos.twoCardDefinite.length === 0
      ? 'Definite 2-Card Combos: None detected'
      : `Definite 2-Card Combos (${rulesSummary.combos.twoCardDefinite.length}): ${formatComboEntries(
          rulesSummary.combos.twoCardDefinite,
          6
        )}`;
  drawWrappedText(twoCardHeader, margin, contentW, {
    fontSize: 9.3,
    color: INK,
    lineH: 15,
  });
  y += 5;

  const cardSetKey = (cards: string[]) =>
    cards
      .map((c) => c.toLowerCase().trim())
      .sort()
      .join('||');
  const existingArguableKeys = new Set(
    rulesSummary.combos.twoCardArguable.map((c) => cardSetKey(c.uses))
  );
  const llmArguableCombos = (report.llmVerifiedCombos ?? []).filter(
    (c) => c.classification === 'arguable_2_card' && !existingArguableKeys.has(cardSetKey(c.cards))
  );
  const llmOtherVerifiedCombos = (report.llmVerifiedCombos ?? []).filter(
    (c) => c.classification !== 'arguable_2_card'
  );
  const combinedArguableCombos = [
    ...rulesSummary.combos.twoCardArguable,
    ...llmArguableCombos.map((c) => ({ uses: c.cards })),
  ];

  if (combinedArguableCombos.length > 0) {
    drawWrappedText(
      `Arguable 2-Card Combos (${combinedArguableCombos.length}): ${formatComboEntries(
        combinedArguableCombos,
        4
      )}`,
      margin,
      contentW,
      { fontSize: 9.1, color: MUTED, lineH: 14.6 }
    );
    y += 5;
  }

  if (rulesSummary.combos.threePlusCard.length > 0) {
    drawWrappedText(
      `3+ Card Combos (${rulesSummary.combos.threePlusCard.length}): ${formatComboEntries(
        rulesSummary.combos.threePlusCard,
        4
      )}`,
      margin,
      contentW,
      { fontSize: 9.1, color: MUTED, lineH: 14.6 }
    );
    y += 5;
  }

  if (llmOtherVerifiedCombos.length > 0) {
    drawWrappedText(
      `Verified Loops (Beyond Spellbook): ${llmOtherVerifiedCombos
        .map((c) => `${c.cards.join(' + ')} (${c.summary})`)
        .join('; ')}`,
      margin,
      contentW,
      { fontSize: 9.1, color: INK, lineH: 14.6 }
    );
    y += 5;
  }

  drawWrappedText(
    `Mass Land Denial: ${
      rulesSummary.massLandDenial.hasMLD
        ? [...rulesSummary.massLandDenial.flaggedCards, ...rulesSummary.massLandDenial.flaggedCombos].join(', ')
        : 'None flagged'
    }`,
    margin,
    contentW,
    { fontSize: 9.3, color: INK, lineH: 15 }
  );
  y += 5;

  drawWrappedText(`Extra Turns: ${rulesSummary.extraTurns.note}`, margin, contentW, {
    fontSize: 9.3,
    color: INK,
    lineH: 15,
  });
  y += 18;

  // Mana Curve + Objective Stats side by side with generous padding
  ensureSpace(148);
  const { stats } = rulesSummary;
  const curveW = 240;
  const curveH = 132;
  const curveY = y;

  doc.setFillColor(...SURFACE);
  doc.setDrawColor(...BORDER);
  doc.roundedRect(margin, curveY, curveW, curveH, 6, 6, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.8);
  doc.setTextColor(...MUTED);
  doc.text('NONLAND MANA CURVE (MV)', margin + 12, curveY + 18);

  const buckets = ['0', '1', '2', '3', '4', '5', '6', '7+'];
  const vals = buckets.map((b) => stats.manaCurve[b] ?? 0);
  const maxVal = Math.max(1, ...vals);
  buckets.forEach((b, idx) => {
    const val = vals[idx];
    const barH = Math.max(2, Math.round((val / maxVal) * 66));
    const bx = margin + 14 + idx * 27;
    const by = curveY + 104 - barH;
    doc.setFillColor(val === maxVal ? 156 : 196, val === maxVal ? 114 : 165, val === maxVal ? 43 : 112);
    doc.roundedRect(bx, by, 18, barH, 2.5, 2.5, 'F');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.8);
    doc.setTextColor(...INK);
    doc.text(String(val), bx + 9, by - 4, { align: 'center' });
    doc.setTextColor(...MUTED);
    doc.text(b, bx + 9, curveY + 118, { align: 'center' });
  });

  const statX = margin + curveW + 16;
  const statW = contentW - curveW - 16;
  doc.setFillColor(...SURFACE);
  doc.setDrawColor(...BORDER);
  doc.roundedRect(statX, curveY, statW, curveH, 6, 6, 'FD');

  const statPairs: Array<[string, string]> = [
    ['Total Cards', String(stats.totalCards)],
    ['Avg MV (Nonland)', stats.avgCmcNonLand.toFixed(2)],
    ['Lands (Basic/Non)', `${stats.landCount} (${stats.basicLandCount}/${stats.nonBasicLandCount})`],
    ['Tapped / Slow-Fetch', `${Math.round(stats.tappedLandRatio * 100)}% (${stats.tappedLandCount})`],
    ['Fixing / Colorless', `${stats.cleanFixingLandCount} / ${stats.colorlessUtilityLandCount ?? 0}`],
    ['Ramp / Draw', `${stats.functionCounts.ramp} / ${stats.functionCounts.draw}`],
    ['Removal / Counters', `${stats.functionCounts.removal} / ${stats.functionCounts.counterspell}`],
    ['Wipes / Tutors', `${stats.functionCounts.wipe} / ${stats.functionCounts.tutor}`],
  ];

  statPairs.forEach(([lbl, val], idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const sx = statX + 12 + col * ((statW - 18) / 2);
    const sy = curveY + 23 + row * 28;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.6);
    doc.setTextColor(...MUTED);
    doc.text(lbl, sx, sy);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.8);
    doc.setTextColor(...INK);
    doc.text(val, sx, sy + 11);
  });

  // Subtle page footers across all pages
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.8);
    doc.setTextColor(...MUTED);
    doc.text(
      pdfSafeText(`${report.deckName}  |  Bracket ${verdict.officialBracket} (${verdict.officialBracketName})`),
      margin,
      pageH - 22
    );
    doc.text(`Page ${p} of ${totalPages}`, pageW - margin, pageH - 22, { align: 'right' });
  }

  return doc;
}
