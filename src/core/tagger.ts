import gameChangersConfig from '../config/game-changers.json' with { type: 'json' };
import mldCardsConfig from '../config/mld-cards.json' with { type: 'json' };
import type { FunctionTag } from './types.ts';

const PERMANENT_FAST_MANA_SET = new Set(
  gameChangersConfig.cards
    .filter((c) => c.isPermanentFastMana)
    .map((c) => c.name.toLowerCase())
);

const MLD_SET = new Set(mldCardsConfig.cards.map((name) => name.toLowerCase()));

export interface TagContext {
  extraTurnNames?: Set<string>;
  mldNames?: Set<string>;
}

const ONE_SHOT_RITUAL_NON_GC = new Set([
  'dark ritual',
  'cabal ritual',
  'lotus petal',
  'simian spirit guide',
  'elvish spirit guide',
  'culling the weak',
  'rite of flame',
  'desperate ritual',
  'pyretic ritual',
  'seething song',
  'mana geyser',
  'battle hymn',
  "jeska's will",
]);

const KNOWN_PERMANENT_FAST_MANA_NON_GC = new Set(['sol ring']);

const CONDITIONAL_UNTAP_REGEX =
  /unless you|you may pay \d+ life|as .* enters, reveal|if you control (?:two|three|more)|doesn't enter tapped if|enters tapped unless/i;

const ENTERS_TAPPED_REGEX = /enters(?: the battlefield)? tapped\b/i;

const BASIC_LAND_TYPES = ['plains', 'island', 'swamp', 'mountain', 'forest'];

function isLand(typeLine: string): boolean {
  return /\bland\b/i.test(typeLine);
}

function isBasicLand(typeLine: string): boolean {
  return /\bbasic\b/i.test(typeLine) && isLand(typeLine);
}

function isNonLandFrontMdfc(typeLine: string): boolean {
  const faces = typeLine.split('//').map((f) => f.trim());
  return faces.length >= 2 && !/\bland\b/i.test(faces[0]) && /\bland\b/i.test(faces[1]);
}

/**
 * Returns true for cards that skip/prevent opponents' extra turns (e.g., Trouble in Pairs)
 * or gift an extra turn to an opponent (e.g., Perch Protection) so they are never
 * falsely counted as taking extra turns for yourself.
 */
export function isExtraTurnBlockerOrOpponentGift(oracleText: string): boolean {
  return (
    /can't take extra turns/i.test(oracleText) ||
    /would begin an extra turn,\s*(?:instead|that player skips)/i.test(oracleText) ||
    /skips? that (?:extra )?turn/i.test(oracleText) ||
    /\bgift an extra turn\b/i.test(oracleText) ||
    /target opponent takes an extra turn/i.test(oracleText) ||
    /that opponent takes an extra turn/i.test(oracleText)
  );
}

const MLD_EXCLUSION_SET = new Set([
  'vorinclex, voice of hunger',
  'kamahl, fist of krosa',
  'mycosynth lattice',
  'urborg, tomb of yawgmoth',
  'yavimaya, cradle of growth',
  'strip mine',
  'wasteland',
  'ghost quarter',
  'field of ruin',
  'demolition field',
  'jin-gitaxias, core augur',
]);

/**
 * Excludes high-mana non-lock creatures (e.g. Vorinclex, Voice of Hunger) and
 * single-land utility pieces from standalone Mass Land Denial flags, even if
 * an upstream database tags them as MLD.
 */
export function isExcludedFromMLD(name: string): boolean {
  return MLD_EXCLUSION_SET.has(name.toLowerCase().trim());
}

const KNOWN_REPEATABLE_EXTRA_TURN_PERMANENTS = new Set([
  'sage of hours',
  'lighthouse chronologist',
  'time sieve',
  'magosi, the waterveil',
  'medomai the ageless',
  'wanderwine prophets',
  'timestream navigator',
  'timesifter',
]);

/**
 * Returns true for permanents with repeatable activated or triggered extra-turn
 * abilities (e.g., Sage of Hours, Lighthouse Chronologist, Time Sieve) as opposed
 * to one-shot extra-turn spells or self-exiling/self-sacrificing permanents.
 */
export function isRepeatableExtraTurnPermanent(card: {
  name: string;
  frontFaceName?: string;
  typeLine: string;
  oracleText: string;
}): boolean {
  const lowerName = card.name.toLowerCase().trim();
  const lowerFront = (card.frontFaceName ?? card.name.split('//')[0]).toLowerCase().trim();
  if (
    KNOWN_REPEATABLE_EXTRA_TURN_PERMANENTS.has(lowerName) ||
    KNOWN_REPEATABLE_EXTRA_TURN_PERMANENTS.has(lowerFront)
  ) {
    return true;
  }
  const frontType = card.typeLine.split('//')[0];
  if (/\b(?:instant|sorcery)\b/i.test(frontType)) return false;
  if (isExtraTurnBlockerOrOpponentGift(card.oracleText)) return false;
  if (!/\bextra turn\b/i.test(card.oracleText)) return false;

  // Exclude one-shot ETB/cast triggers and self-exiling/self-sacrificing extra-turn permanents.
  const lines = card.oracleText.split('\n');
  return lines.some((line) => {
    if (!/\bextra turn\b/i.test(line)) return false;
    if (/^when (?:you cast|this |[^,]+ enters)/i.test(line.trim())) return false;
    if (/\b(?:exile|sacrifice) (?:this |it\b|~)/i.test(line)) return false;
    return /:/.test(line) || /\b(?:whenever|at the beginning of)\b/i.test(line);
  });
}

const KNOWN_LOSE_THE_GAME_EXTRA_TURNS = new Set([
  'final fortune',
  'last chance',
  "warrior's oath",
  'chance for glory',
]);

/**
 * Returns true for unconditional "lose-the-game" extra-turn spells (e.g., Final Fortune,
 * Last Chance, Warrior's Oath, Chance for Glory) that end the game at the beginning of
 * that extra turn's end step. Excludes modal/cleave extra turns like Alchemist's Gambit
 * that can be cast cleanly without the loss clause.
 */
export function isLoseTheGameExtraTurn(card: {
  name: string;
  frontFaceName?: string;
  oracleText: string;
}): boolean {
  const lowerName = card.name.toLowerCase().trim();
  const lowerFront = (card.frontFaceName ?? card.name.split('//')[0]).toLowerCase().trim();
  if (
    KNOWN_LOSE_THE_GAME_EXTRA_TURNS.has(lowerName) ||
    KNOWN_LOSE_THE_GAME_EXTRA_TURNS.has(lowerFront)
  ) {
    return true;
  }
  if (isExtraTurnBlockerOrOpponentGift(card.oracleText)) return false;
  if (/\bcleave\b/i.test(card.oracleText)) return false;
  return (
    /\bextra turn\b/i.test(card.oracleText) &&
    /at the beginning of that turn's end step,\s*you lose the game/i.test(card.oracleText)
  );
}

const KNOWN_LOSS_BYPASS_ENABLERS = new Set([
  'sundial of the infinite',
  'obeka, brute chronologist',
  'discontinuity',
  'time stop',
  "hurkyl's final meditation",
  'platinum angel',
  "angel's grace",
  "lich's mastery",
  'stunning reversal',
  'gideon of the trials',
  'cloudsteel kirin',
  'the book of exalted deeds',
  'pact weapon',
  'herald of eternal dawn',
  'everybody lives!',
  'stifle',
  'trickbind',
  "tale's end",
  'disallow',
  'defabricate',
  'voidslime',
  'sublime epiphany',
  'whirlwind denial',
  'nimble obstructionist',
  "tishana's tidebinder",
  'consign to memory',
  'repudiate // replicate',
  'repudiate',
  'summary dismissal',
  'overcharged amalgam',
]);

/**
 * Returns true for cards that can bypass or negate a lose-the-game extra turn's delayed
 * end-step trigger: instant/activated end-the-turn effects (Sundial of the Infinite, Obeka,
 * Discontinuity), triggered-ability stifles/counters, or "you can't lose the game" effects.
 */
export function isLossTriggerBypassEnabler(card: {
  name: string;
  frontFaceName?: string;
  typeLine: string;
  oracleText: string;
}): boolean {
  const lowerName = card.name.toLowerCase().trim();
  const lowerFront = (card.frontFaceName ?? card.name.split('//')[0]).toLowerCase().trim();
  if (KNOWN_LOSS_BYPASS_ENABLERS.has(lowerName) || KNOWN_LOSS_BYPASS_ENABLERS.has(lowerFront)) {
    return true;
  }
  const text = card.oracleText;
  const frontType = card.typeLine.split('//')[0];

  // "You can't lose the game" effects (Platinum Angel, Angel's Grace, Lich's Mastery, etc.)
  if (/\byou can't lose the game\b/i.test(text)) {
    return true;
  }

  // Triggered-ability stifles & stack clears (excluding self-loss spells)
  if (
    /\bcounter target (?:activated or )?triggered ability\b/i.test(text) ||
    /\bcounter (?:all |target )?(?:spells and |activated and )?triggered abilities\b/i.test(text) ||
    /\bexile all (?:other )?spells and (?:counter all )?abilities\b/i.test(text)
  ) {
    return true;
  }

  // Instant-speed or activated "End the turn." effects (excluding sorcery-only Day's Undoing
  // and self-loss cards like Glorious End)
  const isInstantOrActivated =
    /\binstant\b/i.test(frontType) ||
    /\bflash\b/i.test(text) ||
    /:\s*[^.\n]*\bend the turn\b/i.test(text);
  if (isInstantOrActivated && /\bend the turn\b/i.test(text) && !/\byou lose the game\b/i.test(text)) {
    return true;
  }

  return false;
}

/**
 * Returns true for cards that grant one or more additional combat phases.
 */
export function isExtraCombatCard(card: { oracleText: string }): boolean {
  return (
    /\badditional combat phases?\b/i.test(card.oracleText) &&
    !/can't have an additional combat phase/i.test(card.oracleText)
  );
}

function stripLandcyclingReminder(oracleText: string): string {
  return oracleText.replace(
    /\b(?:basic land|plains|island|swamp|mountain|forest)cycling\b[^\n]*/gi,
    ''
  );
}

function stripParentheticalReminder(oracleText: string): string {
  return oracleText.replace(/\([^)]*\)/g, '');
}

export function tagCardFunctions(
  card: { name: string; frontFaceName: string; manaCost: string; cmc: number; typeLine: string; oracleText: string },
  ctx?: TagContext
): FunctionTag[] {
  const tags = new Set<FunctionTag>();
  const lowerName = card.name.toLowerCase();
  const lowerFront = card.frontFaceName.toLowerCase();
  const text = card.oracleText;
  const lowerText = text.toLowerCase();
  const textNoLandcycling = stripLandcyclingReminder(text);
  const typeLine = card.typeLine;
  const landCard = isLand(typeLine);
  const spellFrontMdfc = isNonLandFrontMdfc(typeLine);

  // --- Land Classification ---
  if (landCard) {
    const hasUnconditionalTap = ENTERS_TAPPED_REGEX.test(text) && !CONDITIONAL_UNTAP_REGEX.test(text);
    // Catch tapped-fetch lands (Evolving Wilds, Terramorphic Expanse, Escape Tunnel,
    // Vibrant Cityscape, MH3 Landscapes, Myriad Landscape) — exclude Fabled Passage's untap clause.
    const untapsConditionalFetch = /if you control four or more lands, untap that land/i.test(text);
    const isSlowFetch =
      !untapsConditionalFetch &&
      (/search your library for (?:up to \w+ )?(?:an? )?basic[^.\n]*put (?:it|them) onto the battlefield tapped/i.test(
        text
      ) ||
        /search your library for a [^\n.]*card,\s*put it onto the battlefield tapped/i.test(text));

    if (hasUnconditionalTap || isSlowFetch) {
      tags.add('tapped_land');
    }

    let isCleanFixing = false;
    // Strip quoted token abilities ("{T}: Add one mana of any color"), one-turn-only clauses (Mirrex),
    // ETB-only mana (Crumbling Vestige), and sacrifice-a-permanent mana costs (Lazotep Quarry).
    const ownRepeatableLandText = text
      .replace(/"[^"]*"/g, '')
      .replace(/[^\n]*entered this turn[^\n]*/gi, '')
      .replace(/when this land enters, add [^\n.]*/gi, '')
      .replace(/[^\n]*sacrifice a (?:desert|creature|artifact|land)[^\n:]*:\s*add[^\n]*/gi, '');
    // Paid generic filter ({1}, {T}: Add one mana of any color like Hall of Tagsin / Talon Gates) is utility, not free fixing,
    // whereas classic Odyssey/Shadowmoor dual filters ({1}, {T}: Add {G}{U}) explicitly produce 2 specific colors.
    const ownFreeManaText = ownRepeatableLandText.replace(
      /\{\d+\}[^:\n]*:\s*add one mana of any (?:color|type)[^\n]*/gi,
      ''
    );

    if (!isBasicLand(typeLine)) {
      const producesAny = /add one mana of any color|add \{[wubrg]\}.*or \{[wubrg]\}/i.test(
        ownFreeManaText
      );
      const manaSymbolsMatched = new Set(ownFreeManaText.match(/\{[WUBRG]\}/g) ?? []);
      const producesTwoPlusColors =
        producesAny ||
        manaSymbolsMatched.size >= 2 ||
        /add one mana of any type/i.test(ownFreeManaText) ||
        /mana of any color in your commander/i.test(ownFreeManaText) ||
        /search your library for a(?:n)? (?:plains|island|swamp|mountain|forest) or (?:plains|island|swamp|mountain|forest)/i.test(
          text
        ) ||
        (lowerText.includes('search your library for a') &&
          /basic land|plains|island|swamp|mountain|forest/i.test(text) &&
          !isSlowFetch &&
          !ENTERS_TAPPED_REGEX.test(text));

      const isDualTypedUntapped =
        !hasUnconditionalTap &&
        !isSlowFetch &&
        BASIC_LAND_TYPES.filter((t) => typeLine.toLowerCase().includes(t)).length >= 2;

      if ((producesTwoPlusColors && !hasUnconditionalTap && !isSlowFetch) || isDualTypedUntapped) {
        tags.add('clean_fixing_land');
        isCleanFixing = true;
      }
    }

    // Colorless utility lands: lands that do not have basic land subtypes, do not fetch colored lands,
    // and do not provide repeatable unconditional colored mana (excludes spell-front MDFCs).
    if (!spellFrontMdfc) {
      const hasBasicSubtype = BASIC_LAND_TYPES.some((t) =>
        new RegExp(`\\b${t}\\b`, 'i').test(typeLine)
      );
      const fetchesLand = /search your library for [^\n.]*(?:basic|plains|island|swamp|mountain|forest)/i.test(
        text
      );
      const hasRepeatableColoredTap =
        /\{t\}[^:\n]*:\s*add[^\n.]*(?:\{[wubrg]\}|one mana of any color|one mana of any type|color in your commander|mana of any one color|mana of the chosen color)/i.test(
          ownFreeManaText
        ) ||
        /choose a basic land type/i.test(text) ||
        /choose a color\.[\s\S]*add one mana of the chosen color/i.test(text) ||
        /add \{[wubrg]\} for each/i.test(ownFreeManaText) ||
        /add an amount of \{[wubrg]\}/i.test(ownFreeManaText);

      const isWastes = lowerFront === 'wastes';
      if (isWastes || (!isBasicLand(typeLine) && !hasBasicSubtype && !fetchesLand && !hasRepeatableColoredTap && !isCleanFixing)) {
        tags.add('colorless_utility_land');
      }
    }
  }

  // --- Fast Mana (Permanent Fast Mana + One-Shot Rituals) ---
  const isPermanentFastMana =
    PERMANENT_FAST_MANA_SET.has(lowerName) ||
    PERMANENT_FAST_MANA_SET.has(lowerFront) ||
    KNOWN_PERMANENT_FAST_MANA_NON_GC.has(lowerName) ||
    KNOWN_PERMANENT_FAST_MANA_NON_GC.has(lowerFront);
  const isOneShotRitual =
    ONE_SHOT_RITUAL_NON_GC.has(lowerName) || ONE_SHOT_RITUAL_NON_GC.has(lowerFront);

  if (isPermanentFastMana) {
    tags.add('fast_mana');
    tags.add('ramp');
  } else if (isOneShotRitual) {
    tags.add('fast_mana');
  }

  // --- Repeatable Ramp (excludes land back faces on MDFCs/DFCs, token reminder text, net-zero land swaps, and high-MV cost reducers) ---
  if ((!landCard || spellFrontMdfc) && !isOneShotRitual) {
    const typeFaces = typeLine.split('//').map((f) => f.trim());
    const frontType = typeFaces[0];
    const hasLandBackFace = typeFaces.length >= 2 && /\bland\b/i.test(typeFaces[1]);
    const rampSourceText = hasLandBackFace ? text.split(/\n?\/\/\n?/)[0] : text;
    const rampNoParens = stripParentheticalReminder(stripLandcyclingReminder(rampSourceText));
    const rampNoQuotes = rampNoParens.replace(/"[^"]*"/g, '');
    const isPermanent = !/\b(?:instant|sorcery)\b/i.test(frontType);

    const repeatableManaTap = isPermanent && /\{t\}[^:\n]*:\s*add /i.test(rampNoQuotes);
    const repeatableManaEngine =
      isPermanent &&
      (/whenever [^\n.]*add \{/i.test(rampNoQuotes) ||
        (card.cmc <= 4 && /spells you cast cost \{\d+\} less/i.test(rampNoQuotes)) ||
        /(?:creature tokens|creatures|eldrazi|fungus and saproling|saprolings?|elves) you control (?:have|has) "\{t\}: add/i.test(
          rampNoParens
        ) ||
        /each (?:fungus and saproling|creature|elf|eldrazi) you control has "\{t\}: add/i.test(
          rampNoParens
        ) ||
        /as long as enchanted permanent is a creature,[^\n.]*\{t\}: add/i.test(rampNoParens) ||
        (/whenever an opponent draws a card,[^\n.]*treasure/i.test(rampNoParens) &&
          !/if it isn't that player's turn/i.test(rampNoParens)) ||
        /landfall[^\n.]*treasure/i.test(rampNoParens) ||
        /\{t\},\s*remove a [^\n:]*counter from [^\n:]*:\s*create a(?: tapped)? treasure token/i.test(
          rampNoParens
        ) ||
        /untap target basic land/i.test(rampNoQuotes) ||
        /whenever you tap a creature for mana, add/i.test(rampNoQuotes));

    const isNetZeroLandSwap =
      /\bsacrifice a land\b/i.test(rampNoParens) &&
      !/search your library for (?:up to )?(?:two|three|four|x|\d+)/i.test(rampNoParens);
    const searchesLandToBattlefield =
      !isNetZeroLandSwap &&
      /search your library for (?:up to \w+ )?(?:an? )?(?:basic )?(?:land|plains|island|swamp|mountain|forest)[^\n.]*onto the battlefield/i.test(
        rampNoParens
      );
    const playsAdditionalLand = /may play an additional land/i.test(rampNoParens);
    const putsLandFromHand = /put (?:a|up to \w+) land cards? from your hand onto the battlefield/i.test(
      rampNoParens
    );
    if (
      repeatableManaTap ||
      repeatableManaEngine ||
      searchesLandToBattlefield ||
      playsAdditionalLand ||
      putsLandFromHand
    ) {
      tags.add('ramp');
    }
  }

  // --- Draw / Card Advantage (tightened against landcycling, minor cantrips, and 5+ MV single-body combat draw) ---
  const isHighMvSingleCombatDraw =
    card.cmc >= 5 &&
    !/whenever a creature you control deals combat damage|draw that many cards/i.test(textNoLandcycling) &&
    /whenever (?:this creature|[^\n,]+) deals combat damage to a player,\s*(?:you may )?draw a card\b/i.test(
      textNoLandcycling
    );

  const isMultiCardDraw =
    /\bdraw (?:two|three|four|five|six|seven|eight|nine|ten|x|[2-9]|\d{2,}) cards?\b/i.test(
      textNoLandcycling
    ) ||
    /\bdraws? (?:that many|cards equal to)\b/i.test(textNoLandcycling);

  const isRepeatableDrawEngine =
    (!landCard || spellFrontMdfc) &&
    !/\b(?:instant|sorcery)\b/i.test(typeLine.split('//')[0]) &&
    !isHighMvSingleCombatDraw &&
    (/\b(?:whenever|at the beginning of)[^\n.]*\bdraw a card\b/i.test(textNoLandcycling) ||
      /:\s*(?:you may )?draw a card\b/i.test(textNoLandcycling) ||
      /\b(?:whenever|at the beginning of)[^\n.]*exile (?:the top|cards from the top)[^\n.]*you may (?:play|cast)/i.test(
        textNoLandcycling
      ));

  const isMultiCardImpulseOrSelection =
    /exile the top (?:two|three|four|five|x|[2-9]) cards? of your library[^\n.]*you may (?:play|cast)/i.test(
      textNoLandcycling
    ) ||
    /look at the top [^\n.]*put (?:two|three|four|x|[2-9])[^\n.]*into your hand/i.test(
      textNoLandcycling
    );

  const isActivatedLandDraw =
    landCard && !spellFrontMdfc && /\{t\}[^:\n]*:\s*(?:[^\n.]*\b)?draw (?:a|two|three|x) cards?\b/i.test(textNoLandcycling);

  if (isMultiCardDraw || isRepeatableDrawEngine || isMultiCardImpulseOrSelection || isActivatedLandDraw) {
    tags.add('draw');
  }

  // --- Counterspell ---
  if (
    /\bcounter target (?:spell|noncreature|creature|instant|sorcery|artifact|enchantment|activated|triggered|ability)/i.test(
      text
    ) ||
    /\bcounter up to \w+ target spells?/i.test(text)
  ) {
    tags.add('counterspell');
    tags.add('removal');
  }

  // --- Board Wipes (standardized mass-bounce & mass-polymorph; excludes defensive phase-out & stack exile) ---
  const isDefensivePhaseOutOnly =
    /\bphases? out\b/i.test(text) &&
    !/\bdestroy all\b|\bdeals (?:\d+|x) damage to each (?:creature|nonflying|other creature)\b/i.test(text);

  const isMassBounce =
    /\breturn (?:all|each) (?:nonland|nontoken|nonland, nontoken|creatures?|permanents?|artifacts?|enchantments?)[^\n.]*to (?:their|its) owner(?:'s|s') hands?\b/i.test(
      text
    );
  const isMassPolymorph =
    /\bexile x target creatures\b/i.test(text) || lowerFront === "ezuri's predation";

  if (
    !isDefensivePhaseOutOnly &&
    (/\bdestroy all\b/i.test(text) ||
      /\bexile all (?:creatures|artifacts|enchantments|permanents|nonland|other creatures)\b/i.test(text) ||
      isMassBounce ||
      isMassPolymorph ||
      /\beach creature gets -\d+\/-\d+\b/i.test(text) ||
      /\ball creatures get -x\/-x\b/i.test(text) ||
      /\bdeals (?:\d+|x) damage to each (?:creature|nonflying|other creature)\b/i.test(text) ||
      /\bdeals damage equal to its power to each other creature\b/i.test(text) ||
      lowerFront === 'cyclonic rift' ||
      lowerFront === 'farewell' ||
      lowerFront === 'toxic deluge')
  ) {
    tags.add('wipe');
  }

  // --- Targeted Removal ---
  if (
    /\bdestroy target (?:creature|artifact|enchantment|planeswalker|permanent|nonland|land)\b/i.test(text) ||
    /\bexile target (?:creature|artifact|enchantment|planeswalker|permanent|nonland)\b/i.test(text) ||
    /\breturn target (?:creature|artifact|enchantment|planeswalker|permanent|nonland) to its owner's hand\b/i.test(text) ||
    /\bdeals (?:\d+|x) damage to (?:any target|target creature|target planeswalker|target creature or planeswalker)\b/i.test(
      text
    ) ||
    /\bfights target creature\b/i.test(text) ||
    /\btarget creature gets -\d+\/-\d+\b/i.test(text)
  ) {
    tags.add('removal');
  }

  // --- Nonland / Utility Tutors (includes Battle/GY tutors; excludes basic-land search & landcycling) ---
  const searchesLibrary = /search your library(?: and\/or graveyard)? for/i.test(textNoLandcycling);
  const searchesForNonlandCard =
    /search your library(?: and\/or graveyard)? for (?:a card\b|[^\n.]*(?:creature|artifact|enchantment|instant|sorcery|planeswalker|permanent|non-human|legendary|equipment|aura|spell) card)/i.test(
      textNoLandcycling
    ) || /\btransmute\b/i.test(textNoLandcycling);
  const onlyBasicOrLandType =
    /search your library for (?:up to (?:that many|\w+) )?(?:an? )?(?:basic )?(?:land|plains|island|swamp|mountain|forest)(?: card)?s?(?:,|\.| and| or| with)/i.test(
      textNoLandcycling
    ) && !searchesForNonlandCard;
  const isAnyLandUtilityTutor =
    lowerFront === 'crop rotation' ||
    lowerFront === 'expedition map' ||
    lowerFront === "urza's cave" ||
    lowerFront === 'sylvan scrying' ||
    /search your library for a land card,\s*reveal it/i.test(textNoLandcycling);

  if (
    (searchesLibrary && !onlyBasicOrLandType) ||
    /\btransmute\b/i.test(textNoLandcycling) ||
    isAnyLandUtilityTutor ||
    lowerFront === 'demonic consultation' ||
    lowerFront === 'tainted pact'
  ) {
    tags.add('tutor');
  }

  // --- Extra Turns (excludes extra-turn blockers like Trouble in Pairs and opponent gifts like Perch Protection) ---
  const blockedExtraTurn = isExtraTurnBlockerOrOpponentGift(text);
  if (
    !blockedExtraTurn &&
    (ctx?.extraTurnNames?.has(lowerName) ||
      ctx?.extraTurnNames?.has(lowerFront) ||
      /\bextra turn\b/i.test(text))
  ) {
    tags.add('extra_turn');
  }

  // --- Mass Land Denial (excludes high-mana non-lock creatures like Vorinclex, Voice of Hunger) ---
  if (
    !isExcludedFromMLD(lowerName) &&
    !isExcludedFromMLD(lowerFront) &&
    (MLD_SET.has(lowerName) ||
      MLD_SET.has(lowerFront) ||
      ctx?.mldNames?.has(lowerName) ||
      ctx?.mldNames?.has(lowerFront) ||
      /\bdestroy all lands\b/i.test(text) ||
      /\bexile all lands\b/i.test(text) ||
      /\bnonbasic lands are mountains\b/i.test(text) ||
      /\bnonbasic lands don't untap\b/i.test(text))
  ) {
    tags.add('mld');
  }

  // --- Recursion & Spell Copy/Flashback ---
  if (
    /return target .* from your graveyard to/i.test(text) ||
    /you may cast .* from your graveyard/i.test(text) ||
    /return .* card from your graveyard to/i.test(text) ||
    /put target .* card from (?:a|your) graveyard onto the battlefield/i.test(text) ||
    /\bflashback\b|\bescape\b|\bunearth\b|\bretrace\b|\bjump-start\b|\bmiraculous\b/i.test(text) ||
    /copy target instant or sorcery spell/i.test(text) ||
    /gains flashback/i.test(text)
  ) {
    tags.add('recursion');
  }

  // --- Protection ---
  if (
    /\bgains? hexproof\b/i.test(text) ||
    /\bgains? indestructible\b/i.test(text) ||
    /\bphases? out\b/i.test(text) ||
    /\bprotection from\b/i.test(text) ||
    /\bprevent all (?:combat )?damage\b/i.test(text) ||
    /exile target .* you control, then return it/i.test(text) ||
    lowerFront === "teferi's protection" ||
    lowerFront === 'fierce guardianship' ||
    lowerFront === 'force of will' ||
    lowerFront === 'force of negation' ||
    lowerFront === 'deflecting swat' ||
    lowerFront === 'flawless maneuver'
  ) {
    tags.add('protection');
  }

  return [...tags];
}

export function isSpellRecursionOrCopyCard(card: {
  name: string;
  oracleText: string;
  typeLine: string;
}): boolean {
  const t = card.oracleText.toLowerCase();
  const isSpellMatcher = /instant or sorcery|instant and\/or sorcery|instant card|sorcery card/i.test(t);
  return (
    (isSpellMatcher &&
      (/from your graveyard|copy target|copy it|cast .* from your graveyard|return .* to your hand|flashback|exile .* cast it/i.test(
        t
      ))) ||
    /you may cast target instant or sorcery|gains flashback|each instant and sorcery card in your graveyard/i.test(t) ||
    /mystic sanctuary/i.test(card.name)
  );
}
