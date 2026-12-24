import { describe, expect, it } from 'vitest';
import { computeDeckHash } from '../src/core/deck-hash.ts';
import {
  computeDivergingAxis,
  deriveBandLabel,
  formatQualitativeRange,
  getBracketAnchor,
  scoreToPercent,
  scoreToQualitativeLabel,
  spanToQualitativeLabel,
} from '../src/core/scale.ts';
import type { EnrichedCard } from '../src/core/types.ts';

function stubCard(name: string, quantity = 1, isCommander = false): EnrichedCard {
  return {
    name,
    frontFaceName: name,
    quantity,
    isCommander,
    manaCost: '{1}',
    cmc: 1,
    typeLine: 'Artifact',
    oracleText: '',
    colorIdentity: [],
    colors: [],
    layout: 'normal',
    gameChanger: false,
    commanderLegal: true,
    tags: [],
  };
}

describe('0-12 hidden scale helpers and deck hashing', () => {
  it('maps 0-12 scores to qualitative bands cleanly and preserves spread when ceiling - typical >= 1.0', () => {
    expect(scoreToQualitativeLabel(0)).toBe('Very Low');
    expect(scoreToQualitativeLabel(2)).toBe('Low');
    expect(scoreToQualitativeLabel(3.2)).toBe('Low–Mid');
    expect(scoreToQualitativeLabel(4.5)).toBe('Mid');
    expect(scoreToQualitativeLabel(6.0)).toBe('Upper Mid');
    expect(scoreToQualitativeLabel(7.5)).toBe('Mid–High');
    expect(scoreToQualitativeLabel(9.0)).toBe('High');
    expect(scoreToQualitativeLabel(11.5)).toBe('Very High');

    expect(formatQualitativeRange(5.0, 7.5)).toBe('Mid → Mid–High');
    expect(formatQualitativeRange(5.0, 5.4)).toBe('Mid');
    // Spreads >= 1.0 must never collapse to a single static label
    expect(formatQualitativeRange(6.5, 8.2)).toContain('→');
    expect(formatQualitativeRange(7.0, 8.0)).toContain('→');
    expect(formatQualitativeRange(2.5, 3.6)).toContain('→');

    expect(scoreToPercent(6)).toBe(50);
    expect(scoreToPercent(12)).toBe(100);
    expect(spanToQualitativeLabel(1.4)).toBe('Tight / Focused');
    expect(spanToQualitativeLabel(3.0)).toBe('Moderate Range');
    expect(spanToQualitativeLabel(4.5)).toBe('Wide / Spiky Variance');
  });

  it('derives granular Floor -> Ceiling band labels cleanly', () => {
    expect(
      deriveBandLabel({
        officialBracket: 5,
        typicalBracket: 5,
        ceilingBracket: 5,
        typical: { velocity: 9.5, reliability: 9.5, rudeness: 7.0 },
        ceiling: { velocity: 10.5, reliability: 10.5, rudeness: 8.5 },
        hardFloor: 5,
      })
    ).toBe('Fringe B5');

    expect(
      deriveBandLabel({
        officialBracket: 2,
        typicalBracket: 2,
        ceilingBracket: 3,
        typical: { velocity: 3.4, reliability: 5.0, rudeness: 2.5 },
        ceiling: { velocity: 5.4, reliability: 6.5, rudeness: 3.5 },
        hardFloor: 2,
      })
    ).toBe('B2 → B3');

    expect(
      deriveBandLabel({
        officialBracket: 2,
        typicalBracket: 2,
        ceilingBracket: 2,
        typical: { velocity: 3.2, reliability: 5.0, rudeness: 2.5 },
        ceiling: { velocity: 4.5, reliability: 6.0, rudeness: 3.2 },
        hardFloor: 2,
      })
    ).toBe('High B2');

    expect(
      deriveBandLabel({
        officialBracket: 3,
        typicalBracket: 3,
        ceilingBracket: 3,
        typical: { velocity: 4.0, reliability: 5.8, rudeness: 2.8 },
        ceiling: { velocity: 5.8, reliability: 6.8, rudeness: 4.2 },
        hardFloor: 2,
      })
    ).toBe('Low B3');

    expect(
      deriveBandLabel({
        officialBracket: 3,
        typicalBracket: 3,
        ceilingBracket: 3,
        typical: { velocity: 5.2, reliability: 7.0, rudeness: 2.8 },
        ceiling: { velocity: 6.5, reliability: 8.0, rudeness: 4.5 },
        hardFloor: 2,
      })
    ).toBe('Tight B3');
  });

  it('produces identical deckHash regardless of card ordering', () => {
    const h1 = computeDeckHash({
      commanders: [stubCard('Kess, Dissident Mage', 1, true)],
      mainboard: [stubCard('Sol Ring'), stubCard('Brainstorm')],
    });
    const h2 = computeDeckHash({
      commanders: [stubCard('Kess, Dissident Mage', 1, true)],
      mainboard: [stubCard('Brainstorm'), stubCard('Sol Ring')],
    });
    const h3 = computeDeckHash({
      commanders: [stubCard('Kess, Dissident Mage', 1, true)],
      mainboard: [stubCard('Sol Ring'), stubCard('Ponder')],
    });
    expect(h1).toBe(h2);
    expect(h1).not.toBe(h3);
    expect(h1).toHaveLength(16);
  });

  it('computes bracket-relative diverging offsets, centers Δ=0 at 0.5, and clamps ±3.0 overflow', () => {
    expect(getBracketAnchor(1)).toEqual({ velocity: 0.5, reliability: 1.5, rudeness: 0.5 });
    expect(getBracketAnchor(3)).toEqual({ velocity: 5.0, reliability: 6.2, rudeness: 4.0 });
    expect(getBracketAnchor(5)).toEqual({ velocity: 11.2, reliability: 11.0, rudeness: 9.8 });

    // Bast B3 Velocity: 5.0 -> 6.8 against anchor 5.0 => Δ 0.0 -> +1.8
    const bastVel = computeDivergingAxis(5.0, 6.8, 5.0);
    expect(bastVel.deltaTypical).toBe(0);
    expect(bastVel.deltaCeiling).toBe(1.8);
    expect(bastVel.typicalPos).toBeCloseTo(0.5, 4);
    expect(bastVel.ceilingPos).toBeCloseTo(0.8, 4);
    expect(bastVel.typicalOverflow).toBeNull();
    expect(bastVel.ceilingOverflow).toBeNull();

    // Bumbleflower B5 Rudeness: 6.0 -> 8.5 against anchor 9.8 => Δ -3.8 -> -1.3 (clamped low!)
    const bumbleRud = computeDivergingAxis(6.0, 8.5, 9.8);
    expect(bumbleRud.deltaTypical).toBe(-3.8);
    expect(bumbleRud.typicalPos).toBe(0);
    expect(bumbleRud.typicalOverflow).toBe('low');
    expect(bumbleRud.ceilingOverflow).toBeNull();

    // High overflow check: Δ +3.5 clamped at 1.0
    const highOver = computeDivergingAxis(5.0, 8.5, 5.0);
    expect(highOver.ceilingPos).toBe(1);
    expect(highOver.ceilingOverflow).toBe('high');
  });
});
