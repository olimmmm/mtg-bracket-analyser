/**
 * Hidden 0–12 scoring scale utilities & qualitative label formatters.
 *
 * Raw numeric 0–12 coordinates are stored inside saved report JSON files for
 * 3D plotting and multi-deck comparison, while the user-facing report displays
 * visual range bars and qualitative labels (Low / Mid / High) rather than raw numbers.
 */

import { BRACKET_GHOST_ANCHORS } from '../config/bracket-guidelines.ts';
import type { BracketNumber, Coordinates3D } from './types.ts';

export const AXIS_MAX = 12;
export const DIVERGING_WINDOW = 3.0;

export interface DivergingAxisMetrics {
  deltaTypical: number;
  deltaCeiling: number;
  /** Normalized [0, 1] track position where 0.5 represents Δ = 0 (Official Bracket Avg) */
  typicalPos: number;
  ceilingPos: number;
  typicalOverflow: 'low' | 'high' | null;
  ceilingOverflow: 'low' | 'high' | null;
}

/**
 * Returns the non-linear (velocity, reliability, rudeness) baseline anchor
 * for an Official Commander Bracket (B1–B5).
 */
export function getBracketAnchor(bracket: BracketNumber): Coordinates3D {
  const hit = BRACKET_GHOST_ANCHORS.find((a) => a.bracket === bracket) ?? BRACKET_GHOST_ANCHORS[2];
  return {
    velocity: hit.velocity,
    reliability: hit.reliability,
    rudeness: hit.rudeness,
  };
}

/**
 * Computes bracket-relative offsets (Δ = score - anchor) mapped onto a fixed
 * [-windowHalf, +windowHalf] diverging track centered at 0.5, clamping values
 * outside the window and flagging overflow direction.
 */
export function computeDivergingAxis(
  typical: number,
  ceiling: number,
  anchor: number,
  windowHalf = DIVERGING_WINDOW
): DivergingAxisMetrics {
  const deltaTypical = Number((typical - anchor).toFixed(3));
  const deltaCeiling = Number((ceiling - anchor).toFixed(3));

  const mapDelta = (delta: number): { pos: number; overflow: 'low' | 'high' | null } => {
    if (delta < -windowHalf) return { pos: 0, overflow: 'low' };
    if (delta > windowHalf) return { pos: 1, overflow: 'high' };
    return { pos: (delta + windowHalf) / (2 * windowHalf), overflow: null };
  };

  const t = mapDelta(deltaTypical);
  const c = mapDelta(deltaCeiling);

  return {
    deltaTypical,
    deltaCeiling,
    typicalPos: t.pos,
    ceilingPos: Math.max(t.pos, c.pos),
    typicalOverflow: t.overflow,
    ceilingOverflow: c.overflow,
  };
}

export const AXIS_TICK_VALS = [0, 3, 6, 9, 12];
export const AXIS_TICK_TEXT = ['Minimal', 'Low', 'Mid', 'High', 'Peak'];

const QUALITATIVE_LADDER = [
  'Very Low',
  'Low',
  'Low–Mid',
  'Mid',
  'Upper Mid',
  'Mid–High',
  'High',
  'Very High',
] as const;

function scoreToLadderIndex(score: number): number {
  if (score < 1.0) return 0; // Very Low
  if (score < 2.5) return 1; // Low
  if (score < 4.0) return 2; // Low–Mid
  if (score < 5.5) return 3; // Mid
  if (score < 6.8) return 4; // Upper Mid
  if (score < 8.0) return 5; // Mid–High
  if (score < 9.8) return 6; // High
  return 7; // Very High
}

export function scoreToQualitativeLabel(score: number): string {
  return QUALITATIVE_LADDER[scoreToLadderIndex(score)];
}

/**
 * Formats a Typical -> Ceiling qualitative range.
 * Preserves directional spread visibility whenever ceiling - typical >= 1.0
 * rather than collapsing wide spans like 6.5 -> 8.2 into a single static label.
 */
export function formatQualitativeRange(typical: number, ceiling: number): string {
  let tIdx = scoreToLadderIndex(typical);
  let cIdx = scoreToLadderIndex(ceiling);

  if (cIdx < tIdx) cIdx = tIdx;

  if (ceiling - typical >= 1.0 && tIdx === cIdx) {
    if (cIdx < QUALITATIVE_LADDER.length - 1) {
      cIdx += 1;
    } else if (tIdx > 0) {
      tIdx -= 1;
    }
  }

  const tLabel = QUALITATIVE_LADDER[tIdx];
  const cLabel = QUALITATIVE_LADDER[cIdx];
  if (tLabel === cLabel) return tLabel;
  return `${tLabel} → ${cLabel}`;
}

export function spanToQualitativeLabel(span: number): string {
  if (span < 2.0) return 'Tight / Focused';
  if (span < 3.8) return 'Moderate Range';
  return 'Wide / Spiky Variance';
}

export function scoreToPercent(score: number): number {
  return Math.max(0, Math.min(100, (score / AXIS_MAX) * 100));
}

/**
 * Derives a granular Floor -> Ceiling Band label from Typical/Ceiling brackets,
 * hidden 0-12 coordinates, and hardcoded Rules Floor.
 */
export function deriveBandLabel(params: {
  officialBracket: BracketNumber;
  typicalBracket: BracketNumber;
  ceilingBracket: BracketNumber;
  bandLabel?: string;
  typical: Coordinates3D;
  ceiling: Coordinates3D;
  hardFloor?: BracketNumber;
}): string {
  if (params.bandLabel && params.bandLabel.trim().length > 0) {
    return params.bandLabel.trim();
  }

  const { officialBracket, typicalBracket, ceilingBracket, typical, ceiling, hardFloor } = params;

  if (officialBracket === 5) {
    if (typicalBracket < 5) {
      return `B${typicalBracket} → B5`;
    }
    if (typical.velocity < 10.0) {
      return 'Fringe B5';
    }
    return 'Tight B5';
  }

  if (typicalBracket !== ceilingBracket) {
    return `B${typicalBracket} → B${ceilingBracket}`;
  }

  if (officialBracket === 2) {
    if (typical.velocity >= 2.8 || ceiling.velocity >= 4.2) {
      return 'High B2';
    }
    return 'Tight B2';
  }

  if (officialBracket === 3) {
    if (typical.velocity < 4.5 && ceiling.velocity < 6.4 && (hardFloor ?? 2) <= 2) {
      return 'Low B3';
    }
    if (typical.velocity >= 5.5 || ceiling.velocity >= 6.8) {
      return 'Upper B3';
    }
    return 'Tight B3';
  }

  if (officialBracket === 4) {
    if (typical.velocity < 7.0) {
      return 'B3 → B4';
    }
    return 'Tight B4';
  }

  return `Tight B${typicalBracket}`;
}

/**
 * Internal hidden 0–12 correspondence to Commander Brackets.
 * IMPORTANT: Used ONLY by Layer 4 Synthesizer and offline analysis tools.
 * NEVER import or expose this in Stream 2 (Blind Analytical Lenses).
 */
export const HIDDEN_0_TO_12_BRACKET_MAP_TEXT = `
Internal 0–12 Hidden Axis Scale (for Layer 4 calibration & saved hidden coordinates ONLY — never print these raw numbers in prose):
- 0  = Bracket 1 / Exhibition / unfocused mess
- 1  = Low Bracket 2  |  2  = Mid Bracket 2  |  3  = High Bracket 2
- 4  = Low Bracket 3  |  5  = Mid Bracket 3  |  6  = High Bracket 3
- 7  = Low Bracket 4  |  8  = Mid Bracket 4  |  9  = High Bracket 4
- 10 = Low Bracket 5  |  11 = Mid Bracket 5  |  12 = High Bracket 5

Non-Linear Axis-to-Bracket Geometry (NOT x + y + z = k):
- **Velocity (Speed & Tempo)** is the strongest primary driver of bracket placement.
- **Rudeness as a Low-Bracket Threshold Floor (NOT Diagonal Gravity):** High systemic Rudeness (\`>= 6.5\` Disruption-driven: oppressive stax/tax locks, MLD, permanent theft-and-sac, chained extra turns, repeatable one-sided board locks, instant-speed poison/combo storms) acts as a floor preventing oppressive decks from sitting in B1–B2 or low B3. Conversely, low/mid Rudeness (\`<= 4.5\`) must NEVER elevate a deck on its own, and high Velocity or rules floors can place a deck in B3–B5 without dragging Rudeness upward.
- **Reliability** is **softer relative to Velocity** (smooth fixing and consistency raise the floor without jumping a deck up a bracket on their own).
`.trim();
