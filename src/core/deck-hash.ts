import type { EnrichedDeck } from './types.ts';

function fnv1a32(str: string, seed: number): number {
  let h = seed >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

/**
 * Computes a deterministic, browser- and Node-compatible 16-hex-character fingerprint
 * for a decklist (normalized commanders + mainboard quantities and names).
 * Used to match regenerated runs of the same decklist for Layer 4 synthesis.
 */
export function computeDeckHash(deck: Pick<EnrichedDeck, 'commanders' | 'mainboard'>): string {
  const cmdLines = deck.commanders
    .map((c) => `C:${c.quantity}:${c.frontFaceName.toLowerCase().trim()}`)
    .sort();
  const mainLines = deck.mainboard
    .map((c) => `M:${c.quantity}:${c.frontFaceName.toLowerCase().trim()}`)
    .sort();
  const canonical = [...cmdLines, ...mainLines].join('\n');

  const h1 = fnv1a32(canonical, 0x811c9dc5).toString(16).padStart(8, '0');
  const h2 = fnv1a32(canonical + '|edh-bracket-v2', 0x9e3779b9).toString(16).padStart(8, '0');
  return `${h1}${h2}`;
}
