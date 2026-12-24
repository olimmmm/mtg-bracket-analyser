import { describe, expect, it } from 'vitest';
import { evaluateDeterministicRules } from '../src/core/rules-engine.ts';
import type { SpellbookResult } from '../src/core/spellbook.ts';
import { tagCardFunctions } from '../src/core/tagger.ts';
import type { EnrichedCard, EnrichedDeck } from '../src/core/types.ts';

function makeCard(
  name: string,
  overrides?: Partial<EnrichedCard>
): EnrichedCard {
  const base = {
    name,
    frontFaceName: name.split(' // ')[0],
    quantity: 1,
    isCommander: false,
    manaCost: '{2}',
    cmc: 2,
    typeLine: 'Artifact',
    oracleText: '',
    colorIdentity: [] as string[],
    colors: [] as string[],
    layout: 'normal',
    gameChanger: false,
    commanderLegal: true,
    ...overrides,
  };
  return {
    ...base,
    tags: overrides?.tags ?? tagCardFunctions(base),
  };
}

function makeDeck(cards: EnrichedCard[]): EnrichedDeck {
  return {
    deckName: 'Test Deck',
    sourceType: 'paste',
    commanders: [makeCard('Kess, Dissident Mage', { isCommander: true, typeLine: 'Legendary Creature — Human Wizard', colorIdentity: ['U', 'B', 'R'] })],
    mainboard: cards,
    colorIdentity: ['U', 'B', 'R'],
    unresolvedCards: [],
    skippedSideboardCount: 0,
    warnings: [],
    scryfallBatchCount: 1,
  };
}

function emptySpellbook(): SpellbookResult {
  return {
    twoCardDefinite: [],
    twoCardArguable: [],
    threePlusCard: [],
    totalFound: 0,
    source: 'estimate-bracket',
    flaggedGameChangers: [],
    flaggedMLDCards: [],
    flaggedExtraTurnCards: [],
    flaggedBannedCards: [],
  };
}

describe('evaluateDeterministicRules (December 14, 2026 rules)', () => {
  it('returns Bracket 1-2 floor (2) for 0 Game Changers, 0 combos, 0 MLD, and Sol Ring alone', () => {
    const deck = makeDeck([
      makeCard('Sol Ring', { manaCost: '{1}', cmc: 1, oracleText: '{T}: Add {C}{C}.' }),
      makeCard('Arcane Signet', { manaCost: '{2}', cmc: 2, oracleText: "{T}: Add one mana of any color in your commander's color identity." }),
    ]);
    const res = evaluateDeterministicRules(deck, emptySpellbook());
    expect(res.hardFloor).toBe(2);
    expect(res.totalGameChangerCount).toBe(0);
    expect(res.permanentFastManaCount).toBe(0);
    expect(res.hasSolRing).toBe(true);
  });

  it('returns Bracket 3 floor for 3 non-fast-mana Game Changers', () => {
    const deck = makeDeck([
      makeCard('Rhystic Study', { gameChanger: true }),
      makeCard('Cyclonic Rift', { gameChanger: true }),
      makeCard('Smothering Tithe', { gameChanger: true }),
    ]);
    const res = evaluateDeterministicRules(deck, emptySpellbook());
    expect(res.hardFloor).toBe(3);
    expect(res.totalGameChangerCount).toBe(3);
    expect(res.permanentFastManaCount).toBe(0);
  });

  it('returns Bracket 4 floor for a single Permanent Fast Mana Game Changer (e.g., Ancient Tomb or Mox Opal)', () => {
    const deck = makeDeck([
      makeCard('Ancient Tomb', { typeLine: 'Land', oracleText: '{T}: Add {C}{C}. Ancient Tomb deals 2 damage to you.', gameChanger: true }),
    ]);
    const res = evaluateDeterministicRules(deck, emptySpellbook());
    expect(res.hardFloor).toBe(4);
    expect(res.permanentFastManaCount).toBe(1);
    expect(res.gameChangers[0].category).toBe('Permanent Fast Mana');
  });

  it('returns Bracket 5 floor for 4 Permanent Fast Mana Game Changers', () => {
    const deck = makeDeck([
      makeCard('Ancient Tomb', { typeLine: 'Land', gameChanger: true }),
      makeCard('Chrome Mox', { gameChanger: true }),
      makeCard('Mox Opal', { gameChanger: true }),
      makeCard('Mana Vault', { gameChanger: true }),
    ]);
    const res = evaluateDeterministicRules(deck, emptySpellbook());
    expect(res.hardFloor).toBe(5);
    expect(res.permanentFastManaCount).toBe(4);
  });

  it('returns Bracket 5 floor for 7 total Game Changers', () => {
    const deck = makeDeck([
      makeCard('Rhystic Study'),
      makeCard('Cyclonic Rift'),
      makeCard('Smothering Tithe'),
      makeCard('Farewell'),
      makeCard('Force of Will'),
      makeCard('Demonic Tutor'),
      makeCard('The One Ring'),
    ]);
    const res = evaluateDeterministicRules(deck, emptySpellbook());
    expect(res.hardFloor).toBe(5);
    expect(res.totalGameChangerCount).toBe(7);
  });

  it('returns Bracket 4 floor for a definite 2-card combo even with 0 Game Changers', () => {
    const sb = emptySpellbook();
    sb.twoCardDefinite = [
      {
        id: '1-2',
        uses: ['Kiki-Jiki, Mirror Breaker', 'Deceiver Exarch'],
        produces: ['Infinite creature tokens with haste'],
        manaNeeded: '{2}{R}{R}{R}{U}',
        speed: 5,
        description: 'Infinite combo.',
        prerequisites: '',
        definitelyTwoCard: true,
        arguablyTwoCard: true,
        massLandDenial: false,
        extraTurn: false,
        lock: false,
      },
    ];
    sb.totalFound = 1;
    const res = evaluateDeterministicRules(makeDeck([]), sb);
    expect(res.hardFloor).toBe(4);
  });

  it('flags >1 extra-turn cards as Bracket 4+, and flags recursionWarning for 1 extra-turn card + >=3 spell recursion pieces', () => {
    const twoTurns = makeDeck([
      makeCard('Time Warp', { typeLine: 'Sorcery', oracleText: 'Target player takes an extra turn after this one.' }),
      makeCard('Temporal Manipulation', { typeLine: 'Sorcery', oracleText: 'Take an extra turn after this one.' }),
    ]);
    expect(evaluateDeterministicRules(twoTurns, emptySpellbook()).hardFloor).toBe(4);

    const oneTurnRecursion = makeDeck([
      makeCard('Time Warp', { typeLine: 'Sorcery', oracleText: 'Target player takes an extra turn after this one.' }),
      makeCard('Snapcaster Mage', { typeLine: 'Creature', oracleText: 'Target instant or sorcery card in your graveyard gains flashback.' }),
      makeCard('Archaeomancer', { typeLine: 'Creature', oracleText: 'Return target instant or sorcery card from your graveyard to your hand.' }),
      makeCard('Mystic Sanctuary', { typeLine: 'Land — Island', oracleText: 'Put target instant or sorcery card from your graveyard on top of your library.' }),
    ]);
    const res = evaluateDeterministicRules(oneTurnRecursion, emptySpellbook());
    expect(res.hardFloor).toBe(2);
    expect(res.extraTurns.recursionWarning).toBe(true);
    expect(res.extraTurns.flagsMultipleIntent).toBe(false);
  });

  it('returns Bracket 5 floor for Mass Land Denial (Armageddon / Blood Moon)', () => {
    const deck = makeDeck([
      makeCard('Blood Moon', { typeLine: 'Enchantment', oracleText: 'Nonbasic lands are Mountains.' }),
    ]);
    const res = evaluateDeterministicRules(deck, emptySpellbook());
    expect(res.hardFloor).toBe(5);
    expect(res.massLandDenial.hasMLD).toBe(true);
  });

  it('matches DFC Game Changers by front face (Tergrid, God of Fright // Tergrid\'s Lantern)', () => {
    const deck = makeDeck([
      makeCard("Tergrid, God of Fright // Tergrid's Lantern", {
        typeLine: 'Legendary Creature — God // Legendary Artifact',
        gameChanger: true,
      }),
    ]);
    const res = evaluateDeterministicRules(deck, emptySpellbook());
    expect(res.hardFloor).toBe(3);
    expect(res.gameChangers[0].name).toBe('Tergrid, God of Fright');
    expect(res.gameChangers[0].category).toBe('Disruption');
  });

  it('tags fetchlands as clean_fixing_land without falsely tagging them as nonland tutors', () => {
    const delta = makeCard('Polluted Delta', {
      typeLine: 'Land',
      manaCost: '',
      cmc: 0,
      oracleText: '{T}, Pay 1 life, Sacrifice Polluted Delta: Search your library for an Island or Swamp card, put it onto the battlefield, then shuffle.',
    });
    const tarn = makeCard('Scalding Tarn', {
      typeLine: 'Land',
      manaCost: '',
      cmc: 0,
      oracleText: '{T}, Pay 1 life, Sacrifice Scalding Tarn: Search your library for an Island or Mountain card, put it onto the battlefield, then shuffle.',
    });
    const demonic = makeCard('Demonic Tutor', {
      typeLine: 'Sorcery',
      oracleText: 'Search your library for a card, put that card into your hand, then shuffle.',
    });
    const crop = makeCard('Crop Rotation', {
      typeLine: 'Instant',
      manaCost: '{G}',
      cmc: 1,
      oracleText: 'As an additional cost to cast this spell, sacrifice a land. Search your library for a land card, put that card onto the battlefield, then shuffle.',
    });

    expect(delta.tags).toContain('clean_fixing_land');
    expect(delta.tags).not.toContain('tutor');
    expect(tarn.tags).toContain('clean_fixing_land');
    expect(tarn.tags).not.toContain('tutor');
    expect(demonic.tags).toContain('tutor');
    expect(crop.tags).toContain('tutor');
  });

  it('excludes extra-turn preventers (Trouble in Pairs) and opponent gifts (Perch Protection) from extra-turn counts even if Spellbook flags them', () => {
    const trouble = makeCard('Trouble in Pairs', {
      typeLine: 'Enchantment',
      oracleText:
        'If an opponent would begin an extra turn, that player skips that turn instead. Whenever an opponent attacks you with two or more creatures, draws their second card each turn, or casts their second spell each turn, you draw a card.',
    });
    const perch = makeCard('Perch Protection', {
      typeLine: 'Instant',
      oracleText:
        'Gift an extra turn (You may promise an opponent a gift as you cast this spell. If you do, they take an extra turn after this one.) Create four 2/2 blue Bird creature tokens with flying.',
    });
    const sage = makeCard('Sage of Hours', {
      typeLine: 'Creature — Human Wizard',
      oracleText: 'Remove all +1/+1 counters from this creature: For each five counters removed this way, take an extra turn after this one.',
    });

    expect(trouble.tags).not.toContain('extra_turn');
    expect(perch.tags).not.toContain('extra_turn');
    expect(sage.tags).toContain('extra_turn');

    const sb = emptySpellbook();
    sb.flaggedExtraTurnCards = ['Trouble in Pairs', 'Perch Protection', 'Sage of Hours'];
    const res = evaluateDeterministicRules(makeDeck([trouble, perch, sage]), sb);
    expect(res.extraTurns.cards).toEqual(['Sage of Hours']);
    expect(res.extraTurns.flagsMultipleIntent).toBe(true);
    expect(res.extraTurns.note).toContain('Repeatable extra-turn engine detected (Sage of Hours)');
    expect(res.extraTurns.note).not.toContain('Single flat extra-turn card');
  });

  it('counts slow tapped-fetch lands toward tappedLandCount and tracks colorlessUtilityLandCount', () => {
    const evolving = makeCard('Evolving Wilds', {
      typeLine: 'Land',
      manaCost: '',
      cmc: 0,
      oracleText: '{T}, Sacrifice this land: Search your library for a basic land card, put it onto the battlefield tapped, then shuffle.',
    });
    const landscape = makeCard('Bountiful Landscape', {
      typeLine: 'Land',
      manaCost: '',
      cmc: 0,
      oracleText: '{T}: Add {C}. {T}, Sacrifice this land: Search your library for a basic Forest, Plains, or Island card, put it onto the battlefield tapped, then shuffle.',
    });
    const fabled = makeCard('Fabled Passage', {
      typeLine: 'Land',
      manaCost: '',
      cmc: 0,
      oracleText: '{T}, Sacrifice this land: Search your library for a basic land card, put it onto the battlefield tapped, then shuffle. Then if you control four or more lands, untap that land.',
    });
    const fountainport = makeCard('Fountainport', {
      typeLine: 'Land',
      manaCost: '',
      cmc: 0,
      oracleText: '{T}: Add {C}. {2}, {T}, Sacrifice a token: Draw a card.',
    });
    const wastes = makeCard('Wastes', {
      typeLine: 'Basic Land',
      manaCost: '',
      cmc: 0,
      oracleText: '{T}: Add {C}.',
    });

    expect(evolving.tags).toContain('tapped_land');
    expect(landscape.tags).toContain('tapped_land');
    expect(fabled.tags).not.toContain('tapped_land');
    expect(fountainport.tags).toContain('colorless_utility_land');
    expect(wastes.tags).toContain('colorless_utility_land');

    const res = evaluateDeterministicRules(makeDeck([evolving, landscape, fabled, fountainport, wastes]), emptySpellbook());
    expect(res.stats.tappedLandCount).toBe(2);
    expect(res.stats.colorlessUtilityLandCount).toBe(2);
  });

  it('standardizes mass-bounce/polymorph wipes, excludes defensive phase-outs & stack exile, and tightens Battle/landcycling tutors', () => {
    const season = makeCard('Season of Weaving', {
      typeLine: 'Sorcery',
      cmc: 6,
      oracleText: "Choose up to five {P} worth of modes. {P}{P}{P} — Return each nonland, nontoken permanent to its owner's hand.",
    });
    const ezuri = makeCard("Ezuri's Predation", {
      typeLine: 'Sorcery',
      cmc: 8,
      oracleText: 'For each creature your opponents control, create a 4/4 green Phyrexian Beast creature token. Each of those tokens fights a different one of those creatures.',
    });
    const swine = makeCard('Curse of the Swine', {
      typeLine: 'Sorcery',
      cmc: 2,
      oracleText: 'Exile X target creatures. For each creature exiled this way, its controller creates a 2/2 green Boar creature token.',
    });
    const concealment = makeCard('Clever Concealment', {
      typeLine: 'Instant',
      cmc: 4,
      oracleText: 'Convoke. Any number of target nonland permanents you control phase out.',
    });
    const mandate = makeCard('Mandate of Peace', {
      typeLine: 'Instant',
      cmc: 2,
      oracleText: "Cast this spell only during combat. Your opponents can't cast spells this turn. End the combat phase. (Remove all attackers and blockers from combat. Exile all spells and abilities from the stack, including this spell.)",
    });
    const ikoria = makeCard('Invasion of Ikoria // Zilortha, Apex of Ikoria', {
      typeLine: 'Battle — Siege // Legendary Creature — Dinosaur',
      cmc: 2,
      oracleText: 'When Invasion of Ikoria enters, search your library and/or graveyard for a non-Human creature card with mana value X or less and put it onto the battlefield.',
    });
    const lorien = makeCard('Lórien Revealed', {
      typeLine: 'Sorcery',
      cmc: 5,
      oracleText: 'Draw three cards. Islandcycling {1} ({1}, Discard this card: Search your library for an Island card, reveal it, put it into your hand, then shuffle.)',
    });

    expect(season.tags).toContain('wipe');
    expect(ezuri.tags).toContain('wipe');
    expect(swine.tags).toContain('wipe');
    expect(concealment.tags).not.toContain('wipe');
    expect(concealment.tags).toContain('protection');
    expect(mandate.tags).not.toContain('wipe');
    expect(ikoria.tags).toContain('tutor');
    expect(lorien.tags).not.toContain('tutor');
    expect(lorien.tags).toContain('draw');
  });

  it('deduplicates bare 2-card partials in 3+ combos and demotes 13-mana scaling finishers from definite 2-card combos', () => {
    const sb = emptySpellbook();
    sb.twoCardDefinite = [
      {
        id: '1131-7873',
        uses: ['Prologue to Phyresis', 'Expansion Algorithm'],
        produces: ['Win the game'],
        manaNeeded: '{10}{U}{U}{U}',
        speed: 1,
        description: 'Pay 13 mana for 10 poison.',
        prerequisites: '',
        definitelyTwoCard: true,
        arguablyTwoCard: true,
        massLandDenial: false,
        extraTurn: false,
        lock: false,
      },
    ];
    sb.threePlusCard = [
      {
        id: '1792-5864--63',
        uses: ['Valley Floodcaller', 'Retraction Helix'],
        produces: ['Infinite storm count'],
        manaNeeded: '{U}',
        speed: 4,
        description: 'Template partial.',
        prerequisites: '',
        definitelyTwoCard: false,
        arguablyTwoCard: false,
        massLandDenial: false,
        extraTurn: false,
        lock: false,
      },
      {
        id: '1792-5034-5864',
        uses: ['Valley Floodcaller', 'Retraction Helix', 'Sol Ring'],
        produces: ['Infinite colorless mana'],
        manaNeeded: '{1}{U}',
        speed: 4,
        description: 'Complete 3-card line.',
        prerequisites: '',
        definitelyTwoCard: false,
        arguablyTwoCard: false,
        massLandDenial: false,
        extraTurn: false,
        lock: false,
      },
    ];
    sb.totalFound = 3;

    const res = evaluateDeterministicRules(makeDeck([]), sb);
    expect(res.combos.twoCardDefinite).toHaveLength(0);
    expect(res.combos.twoCardArguable).toHaveLength(1);
    expect(res.combos.threePlusCard).toHaveLength(1);
    expect(res.combos.threePlusCard[0].uses).toEqual(['Valley Floodcaller', 'Retraction Helix', 'Sol Ring']);
    expect(res.hardFloor).toBe(2);
  });

  it('excludes Vorinclex, Voice of Hunger from MLD even if Spellbook flags it', () => {
    const vorinclex = makeCard('Vorinclex, Voice of Hunger', {
      typeLine: 'Legendary Creature — Phyrexian Praetor',
      manaCost: '{6}{G}{G}',
      cmc: 8,
      oracleText:
        "Trample. Whenever you tap a land for mana, add one mana of any type that land produced. Whenever an opponent taps a land for mana, that land doesn't untap during its controller's next untap step.",
    });
    expect(vorinclex.tags).not.toContain('mld');

    const sb = emptySpellbook();
    sb.flaggedMLDCards = ['Vorinclex, Voice of Hunger'];
    const res = evaluateDeterministicRules(makeDeck([vorinclex]), sb);
    expect(res.massLandDenial.hasMLD).toBe(false);
    expect(res.massLandDenial.flaggedCards).toEqual([]);
    expect(res.hardFloor).toBe(2);
  });

  it('counts the commander when classifying 2-card vs 3+ card combos', () => {
    const sb = emptySpellbook();
    sb.twoCardDefinite = [
      {
        id: '575-1478-5971',
        uses: ['Zimone, Mystery Unraveler', 'Yedora, Grave Gardener', 'Sakura-Tribe Elder'],
        produces: ['Infinite green mana', 'Infinite landfall triggers'],
        manaNeeded: '',
        speed: 4,
        description: '3-card commander loop.',
        prerequisites: '',
        definitelyTwoCard: true,
        arguablyTwoCard: true,
        massLandDenial: false,
        extraTurn: false,
        lock: false,
      },
    ];
    sb.twoCardArguable = [
      {
        id: '751-2060-5943',
        uses: ['Ms. Bumbleflower', 'Shrieking Drake', 'Crystalline Crawler'],
        produces: ['Infinite cast triggers'],
        manaNeeded: '{U}',
        speed: 4,
        description: '3-card commander loop.',
        prerequisites: '',
        definitelyTwoCard: false,
        arguablyTwoCard: true,
        massLandDenial: false,
        extraTurn: false,
        lock: false,
      },
    ];
    sb.totalFound = 2;

    const res = evaluateDeterministicRules(makeDeck([]), sb);
    expect(res.combos.twoCardDefinite).toHaveLength(0);
    expect(res.combos.twoCardArguable).toHaveLength(0);
    expect(res.combos.threePlusCard).toHaveLength(2);
    expect(res.hardFloor).toBe(2);
  });

  it('tightens ramp tagger against MDFC land back faces, net-zero land swaps, and incidental token reminder text', () => {
    const hydro = makeCard('Hydroelectric Specimen // Hydroelectric Laboratory', {
      typeLine: 'Creature — Weird // Land',
      manaCost: '{2}{U}',
      cmc: 3,
      oracleText:
        'Hydroelectric Specimen: Flash\nWhen this creature enters, you may change the target of target instant or sorcery spell.\n//\nHydroelectric Laboratory: As this land enters, you may pay 3 life.\n{T}: Add {U}.',
    });
    const crop = makeCard('Crop Rotation', {
      typeLine: 'Instant',
      manaCost: '{G}',
      cmc: 1,
      oracleText:
        'As an additional cost to cast this spell, sacrifice a land.\nSearch your library for a land card, put that card onto the battlefield, then shuffle.',
    });
    const ugin = makeCard('Ugin, the Ineffable', {
      typeLine: 'Legendary Planeswalker — Ugin',
      manaCost: '{6}',
      cmc: 6,
      oracleText: 'Colorless spells you cast cost {2} less to cast.',
    });
    const harrow = makeCard('Harrow', {
      typeLine: 'Instant',
      manaCost: '{2}{G}',
      cmc: 3,
      oracleText:
        'As an additional cost to cast this spell, sacrifice a land.\nSearch your library for up to two basic land cards, put them onto the battlefield, then shuffle.',
    });
    const biomechan = makeCard('Biomechan Engineer', {
      typeLine: 'Creature — Insect Artificer',
      manaCost: '{G}{U}',
      cmc: 2,
      oracleText:
        'When this creature enters, create a Lander token. (It\'s an artifact with "{2}, {T}, Sacrifice this token: Search your library for a basic land card, put it onto the battlefield tapped, then shuffle.")',
    });

    expect(hydro.tags).not.toContain('ramp');
    expect(crop.tags).not.toContain('ramp');
    expect(ugin.tags).not.toContain('ramp');
    expect(biomechan.tags).not.toContain('ramp');
    expect(harrow.tags).toContain('ramp');
  });

  it('does NOT force a Bracket 4+ floor for multiple unchainable lose-the-game extra turns without a loss-bypass enabler', () => {
    const finalFortune = makeCard('Final Fortune', {
      typeLine: 'Instant',
      manaCost: '{R}{R}',
      cmc: 2,
      oracleText: "Take an extra turn after this one. At the beginning of that turn's end step, you lose the game.",
    });
    const lastChance = makeCard('Last Chance', {
      typeLine: 'Sorcery',
      manaCost: '{R}{R}',
      cmc: 2,
      oracleText: "Take an extra turn after this one. At the beginning of that turn's end step, you lose the game.",
    });
    const warriorsOath = makeCard("Warrior's Oath", {
      typeLine: 'Sorcery',
      manaCost: '{R}{R}',
      cmc: 2,
      oracleText: "Take an extra turn after this one. At the beginning of that turn's end step, you lose the game.",
    });

    const res = evaluateDeterministicRules(
      makeDeck([finalFortune, lastChance, warriorsOath]),
      emptySpellbook()
    );
    expect(res.hardFloor).toBe(2);
    expect(res.extraTurns.flagsMultipleIntent).toBe(false);
    expect(res.extraTurns.loseTheGameCards).toEqual(['Final Fortune', 'Last Chance', "Warrior's Oath"]);
    expect(res.extraTurns.lossBypassEnablers).toBeUndefined();
    expect(res.extraTurns.note).toContain('unchainable lose-the-game extra-turn spells');
  });

  it('DOES trigger Bracket 4+ multiple-turn floor when multiple lose-the-game extra turns are paired with a loss-bypass enabler (Sundial / Stifle / Angel\'s Grace)', () => {
    const finalFortune = makeCard('Final Fortune', {
      typeLine: 'Instant',
      manaCost: '{R}{R}',
      cmc: 2,
      oracleText: "Take an extra turn after this one. At the beginning of that turn's end step, you lose the game.",
    });
    const lastChance = makeCard('Last Chance', {
      typeLine: 'Sorcery',
      manaCost: '{R}{R}',
      cmc: 2,
      oracleText: "Take an extra turn after this one. At the beginning of that turn's end step, you lose the game.",
    });
    const sundial = makeCard('Sundial of the Infinite', {
      typeLine: 'Artifact',
      manaCost: '{2}',
      cmc: 2,
      oracleText: '{1}, {T}: End the turn. Activate only during your turn.',
    });
    const stifle = makeCard('Stifle', {
      typeLine: 'Instant',
      manaCost: '{U}',
      cmc: 1,
      oracleText: 'Counter target activated or triggered ability.',
    });
    const angelsGrace = makeCard("Angel's Grace", {
      typeLine: 'Instant',
      manaCost: '{W}',
      cmc: 1,
      oracleText: "Split second. You can't lose the game this turn and your opponents can't win the game this turn.",
    });

    for (const enabler of [sundial, stifle, angelsGrace]) {
      const res = evaluateDeterministicRules(
        makeDeck([finalFortune, lastChance, enabler]),
        emptySpellbook()
      );
      expect(res.hardFloor).toBe(4);
      expect(res.extraTurns.flagsMultipleIntent).toBe(true);
      expect(res.extraTurns.lossBypassEnablers).toEqual([enabler.frontFaceName]);
    }
  });

  it('passes extra-combat spells as soft metadata without forcing a Bracket 4+ Rules Floor', () => {
    const combats = [
      makeCard('Relentless Assault', {
        typeLine: 'Sorcery',
        cmc: 4,
        oracleText: 'Untap all creatures that attacked this turn. After this main phase, there is an additional combat phase followed by an additional main phase.',
      }),
      makeCard('Seize the Day', {
        typeLine: 'Sorcery',
        cmc: 4,
        oracleText: 'Untap target creature. After this main phase, there is an additional combat phase followed by an additional main phase.',
      }),
      makeCard('Savage Beating', {
        typeLine: 'Instant',
        cmc: 5,
        oracleText: 'After this phase, there is an additional combat phase.',
      }),
      makeCard('Full Throttle', {
        typeLine: 'Sorcery',
        cmc: 6,
        oracleText: 'After this main phase, there are two additional combat phases.',
      }),
    ];
    const moraug = makeCard('Moraug, Fury of Akoum', {
      typeLine: 'Legendary Creature — Minotaur Warrior',
      cmc: 6,
      oracleText: "Landfall — Whenever a land you control enters, if it's your main phase, there's an additional combat phase after this phase.",
    });
    const res = evaluateDeterministicRules(makeDeck([...combats, moraug]), emptySpellbook());
    expect(res.hardFloor).toBe(2);
    expect(res.extraCombats?.count).toBe(5);
    expect(res.extraCombats?.cards).toContain('Full Throttle');
    expect(res.extraCombats?.highDensity).toBe(true);
  });

  it('demotes do-nothing 2-card untap/trigger loops from definite 2-card to arguable 2-card without forcing a Bracket 4 Rules Floor', () => {
    const sb = emptySpellbook();
    sb.twoCardDefinite = [
      {
        id: 'crab-dance',
        uses: ["Kiora's Follower", "Illusionist's Bracers"],
        produces: ['Infinite untap of permanents you control', 'Infinite tap triggers'],
        manaNeeded: '',
        speed: 4,
        description: 'Infinitely untap permanents without a win condition.',
        prerequisites: '',
        definitelyTwoCard: true,
        arguablyTwoCard: true,
        massLandDenial: false,
        extraTurn: false,
        lock: false,
      },
      {
        id: 'relic-warder-loop',
        uses: ['Animate Dead', 'Leonin Relic-Warder'],
        produces: ['Infinite ETB', 'Infinite LTB', 'Infinite death triggers'],
        manaNeeded: '{1}{B}',
        speed: 4,
        description: 'Loop ETB/LTB triggers with no payoff.',
        prerequisites: '',
        definitelyTwoCard: true,
        arguablyTwoCard: true,
        massLandDenial: false,
        extraTurn: false,
        lock: false,
      },
    ];
    sb.totalFound = 2;

    const res = evaluateDeterministicRules(makeDeck([]), sb);
    expect(res.combos.twoCardDefinite).toHaveLength(0);
    expect(res.combos.twoCardArguable).toHaveLength(2);
    expect(res.hardFloor).toBe(2);
  });
});
