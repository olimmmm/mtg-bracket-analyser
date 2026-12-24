import type { EnrichedCard, EnrichedDeck } from '../core/types.ts';

function formatSingleCard(card: EnrichedCard, includeFunctionTags: boolean): string {
  const cost = card.manaCost || (/\bland\b/i.test(card.typeLine) ? 'Land' : '{0}');
  const cmcStr = /\bland\b/i.test(card.typeLine) ? '' : ` | MV ${card.cmc}`;
  const tagStr =
    includeFunctionTags && card.tags.length > 0
      ? ` | tags: ${card.tags.filter((t) => t !== 'mld').join(', ')}`
      : '';
  const oracle = card.oracleText.replace(/\n/g, ' / ').trim() || '(no oracle text)';
  return `- ${card.quantity}x **${card.name}** (${cost}${cmcStr}) — ${card.typeLine}${tagStr}\n  Oracle: ${oracle}`;
}

/**
 * Formats a Scryfall-enriched decklist for blind AI streams.
 *
 * Strictly EXCLUDES Game Changer flags, hardcoded bracket floor, Spellbook combo lists,
 * and MLD tags so neither Stream 1 nor Stream 2 is anchored by Stream 3's output.
 */
export function formatSanitizedDeckForAI(
  deck: EnrichedDeck,
  opts: { includeFunctionTags: boolean }
): string {
  const totalCount =
    deck.commanders.reduce((s, c) => s + c.quantity, 0) +
    deck.mainboard.reduce((s, c) => s + c.quantity, 0);
  const landCards = deck.mainboard.filter((c) => /\bland\b/i.test(c.typeLine));
  const landCount = landCards.reduce((s, c) => s + c.quantity, 0);
  const tappedLandCount = landCards
    .filter((c) => c.tags.includes('tapped_land'))
    .reduce((s, c) => s + c.quantity, 0);
  const colorlessUtilityLandCount = landCards
    .filter((c) => c.tags.includes('colorless_utility_land'))
    .reduce((s, c) => s + c.quantity, 0);
  const nonLandCards = [...deck.commanders, ...deck.mainboard].filter(
    (c) => !/\bland\b/i.test(c.typeLine)
  );
  const nonLandCount = nonLandCards.reduce((s, c) => s + c.quantity, 0);
  const avgCmc =
    nonLandCount > 0
      ? (nonLandCards.reduce((s, c) => s + c.cmc * c.quantity, 0) / nonLandCount).toFixed(2)
      : '0.00';

  const curveBuckets: Record<string, number> = { '0': 0, '1': 0, '2': 0, '3': 0, '4': 0, '5': 0, '6': 0, '7+': 0 };
  for (const c of nonLandCards) {
    const b = Math.floor(c.cmc);
    const k = b >= 7 ? '7+' : String(Math.max(0, b));
    curveBuckets[k] += c.quantity;
  }
  const curveSummary = Object.entries(curveBuckets)
    .map(([k, v]) => `MV ${k}: ${v}`)
    .join(' | ');

  const commanderLines =
    deck.commanders.length > 0
      ? deck.commanders.map((c) => formatSingleCard(c, opts.includeFunctionTags)).join('\n')
      : '- (No commander specified)';

  // Group mainboard cleanly by primary type for readability
  const groups: Array<{ label: string; cards: EnrichedCard[] }> = [
    { label: 'Creatures', cards: [] },
    { label: 'Instants', cards: [] },
    { label: 'Sorceries', cards: [] },
    { label: 'Artifacts', cards: [] },
    { label: 'Enchantments', cards: [] },
    { label: 'Planeswalkers & Battles', cards: [] },
    { label: 'Lands', cards: [] },
    { label: 'Other', cards: [] },
  ];

  for (const card of deck.mainboard) {
    const tl = card.typeLine;
    if (/\bland\b/i.test(tl)) groups[6].cards.push(card);
    else if (/\bcreature\b/i.test(tl)) groups[0].cards.push(card);
    else if (/\binstant\b/i.test(tl)) groups[1].cards.push(card);
    else if (/\bsorcery\b/i.test(tl)) groups[2].cards.push(card);
    else if (/\bartifact\b/i.test(tl)) groups[3].cards.push(card);
    else if (/\benchantment\b/i.test(tl)) groups[4].cards.push(card);
    else if (/\bplaneswalker\b|\bbattle\b/i.test(tl)) groups[5].cards.push(card);
    else groups[7].cards.push(card);
  }

  const mainSections = groups
    .filter((g) => g.cards.length > 0)
    .map((g) => {
      const count = g.cards.reduce((s, c) => s + c.quantity, 0);
      return `### ${g.label} (${count})\n${g.cards
        .map((c) => formatSingleCard(c, opts.includeFunctionTags))
        .join('\n')}`;
    })
    .join('\n\n');

  const ciLabel =
    deck.rule0ColorIdentity && deck.rule0ColorIdentity.length > 0
      ? `${deck.rule0ColorIdentity.join('')} (Rule-0 Proxy; printed commander identity: ${deck.colorIdentity.join('') || 'Colorless'})`
      : deck.colorIdentity.length > 0
      ? deck.colorIdentity.join('')
      : 'Colorless';

  return [
    `## Deck Overview`,
    `- **Deck Name:** ${deck.deckName}`,
    `- **Color Identity:** ${ciLabel}`,
    `- **Cards:** ${totalCount} total (${deck.commanders.reduce((s, c) => s + c.quantity, 0)} commander, ${nonLandCount} nonlands, ${landCount} lands)`,
    `- **Mana Base Profile (Layer 0):** ${landCount} lands | ${tappedLandCount} tapped / slow-fetch lands | ${colorlessUtilityLandCount} colorless utility lands`,
    `- **Average Nonland Mana Value:** ${avgCmc}`,
    `- **Nonland Mana Curve:** ${curveSummary}`,
    deck.unresolvedCards.length > 0
      ? `- **Unresolved Names:** ${deck.unresolvedCards.join(', ')}`
      : null,
    ``,
    `## Commander(s)`,
    commanderLines,
    ``,
    `## The 99`,
    mainSections,
  ]
    .filter((line) => line !== null)
    .join('\n');
}
