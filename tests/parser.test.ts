import { describe, expect, it } from 'vitest';
import { parseDecklist } from '../src/core/parser.ts';

describe('parseDecklist', () => {
  it('parses Moxfield format with set codes, foils, and *CMDR* tags', () => {
    const raw = `
1 Kess, Dissident Mage (C17) 39 *CMDR* *F*
1 Sol Ring (CMM) 410 *F*
1 Tergrid, God of Fright / Tergrid's Lantern (KHM) 112
SIDEBOARD:
1 Arcane Denial (CMM) 72
`;
    const parsed = parseDecklist(raw);
    expect(parsed.detectedFormat).toBe('moxfield');
    expect(parsed.commanders).toHaveLength(1);
    expect(parsed.commanders[0].name).toBe('Kess, Dissident Mage');
    expect(parsed.mainboard).toHaveLength(2);
    expect(parsed.mainboard[0].name).toBe('Sol Ring');
    expect(parsed.mainboard[1].name).toBe("Tergrid, God of Fright // Tergrid's Lantern");
    expect(parsed.skippedSideboardCount).toBe(1);
  });

  it('parses Archidekt format with [Commander{top}], category tags, and collection markers', () => {
    const raw = `
1x Tymna the Weaver (c16) 48 [Commander{top}] ^Have,#37d67a^
1x Kraum, Ludevic's Opus (c16) 34 [Commander{top}] ^Have,#37d67a^
1x Arcane Signet (cmm) 367 [Ramp] ^Have^
1x Brainstorm (cmm) 78 [Draw]
`;
    const parsed = parseDecklist(raw);
    expect(parsed.detectedFormat).toBe('archidekt');
    expect(parsed.commanders.map((c) => c.name)).toEqual([
      'Tymna the Weaver',
      "Kraum, Ludevic's Opus",
    ]);
    expect(parsed.mainboard.map((c) => c.name)).toEqual(['Arcane Signet', 'Brainstorm']);
  });

  it('parses MTGO Commander / Deck / Considering sections cleanly', () => {
    const raw = `
Commander
1x Talrand, Sky Summoner

Deck
1x Counterspell
2x Island

Considering
1x Force of Will
`;
    const parsed = parseDecklist(raw);
    expect(parsed.commanders[0].name).toBe('Talrand, Sky Summoner');
    expect(parsed.mainboard).toHaveLength(2);
    expect(parsed.mainboard[1].quantity).toBe(2);
    expect(parsed.skippedSideboardCount).toBe(1);
  });

  it('supports commanderOverride even if commander is missing from body', () => {
    const raw = `
1 Sol Ring
1 Arcane Signet
`;
    const parsed = parseDecklist(raw, { commanderOverride: 'Kess, Dissident Mage' });
    expect(parsed.commanders).toHaveLength(1);
    expect(parsed.commanders[0].name).toBe('Kess, Dissident Mage');
    expect(parsed.mainboard).toHaveLength(2);
  });
});
