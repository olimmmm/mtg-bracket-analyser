export interface BracketMeta {
  bracket: 1 | 2 | 3 | 4 | 5;
  name: string;
  shortLabel: string;
  expectedSetupTurns: string;
  maxGameChangers: number | null; // null = unlimited
  maxPermanentFastMana: number | null; // null = unlimited
  twoCardCombosAllowed: boolean;
  multipleExtraTurnsAllowed: boolean;
  mldAllowed: boolean;
  color: string;
  summary: string;
}

export const BRACKET_METADATA: Record<1 | 2 | 3 | 4 | 5, BracketMeta> = {
  1: {
    bracket: 1,
    name: 'Exhibition',
    shortLabel: 'B1 · Exhibition',
    expectedSetupTurns: '~9 turns setup',
    maxGameChangers: 0,
    maxPermanentFastMana: 0,
    twoCardCombosAllowed: false,
    multipleExtraTurnsAllowed: false,
    mldAllowed: false,
    color: '#6BA69D',
    summary: 'Theme, flavor, novelty, and rule-of-cool first over power.',
  },
  2: {
    bracket: 2,
    name: 'Battlecruiser',
    shortLabel: 'B2 · Battlecruiser',
    expectedSetupTurns: '~8 turns setup',
    maxGameChangers: 0,
    maxPermanentFastMana: 0,
    twoCardCombosAllowed: false,
    multipleExtraTurnsAllowed: false,
    mldAllowed: false,
    color: '#73A66F',
    summary: 'Focused game plans with low early pressure and incremental wins.',
  },
  3: {
    bracket: 3,
    name: 'Clash',
    shortLabel: 'B3 · Clash',
    expectedSetupTurns: '~7 turns setup',
    maxGameChangers: 3,
    maxPermanentFastMana: 0,
    twoCardCombosAllowed: false,
    multipleExtraTurnsAllowed: false,
    mldAllowed: false,
    color: '#C89B54',
    summary: 'Stronger disruption, consistency, and up to 3 non-fast-mana Game Changers.',
  },
  4: {
    bracket: 4,
    name: 'High-Power',
    shortLabel: 'B4 · High-Power',
    expectedSetupTurns: '~5 turns setup',
    maxGameChangers: 6,
    maxPermanentFastMana: 3,
    twoCardCombosAllowed: true,
    multipleExtraTurnsAllowed: true,
    mldAllowed: false,
    color: '#D97742',
    summary: 'Explosive, tuned decks with 2-card combos, extra turns, and up to 6 Game Changers (max 3 Permanent Fast Mana).',
  },
  5: {
    bracket: 5,
    name: 'Unlimited',
    shortLabel: 'B5 · Unlimited',
    expectedSetupTurns: 'Fast / unrestricted',
    maxGameChangers: null,
    maxPermanentFastMana: null,
    twoCardCombosAllowed: true,
    multipleExtraTurnsAllowed: true,
    mldAllowed: true,
    color: '#C94F4F',
    summary: 'Combines former Brackets 4 and 5 (inclusive of cEDH, not limited to cEDH); zero restrictions.',
  },
};

export interface BracketGhostAnchor {
  bracket: 1 | 2 | 3 | 4 | 5;
  label: string;
  name: string;
  velocity: number;
  reliability: number;
  rudeness: number;
  color: string;
}

// Non-linear 0–12 geometry (NOT along x + y + z = k):
// Velocity drives bracket bands most directly; Reliability sits softer/higher early;
// Rudeness stays modest in B1–B3 and ramps steeply at high brackets (B4–B5).
export const BRACKET_GHOST_ANCHORS: BracketGhostAnchor[] = [
  { bracket: 1, label: 'B1 · Exhibition', name: 'Exhibition', velocity: 0.5, reliability: 1.5, rudeness: 0.5, color: '#6BA69D' },
  { bracket: 2, label: 'B2 · Battlecruiser', name: 'Battlecruiser', velocity: 2.0, reliability: 3.5, rudeness: 2.0, color: '#73A66F' },
  { bracket: 3, label: 'B3 · Clash', name: 'Clash', velocity: 5.0, reliability: 6.2, rudeness: 4.0, color: '#C89B54' },
  { bracket: 4, label: 'B4 · High-Power', name: 'High-Power', velocity: 8.0, reliability: 8.5, rudeness: 7.5, color: '#D97742' },
  { bracket: 5, label: 'B5 · Unlimited', name: 'Unlimited', velocity: 11.2, reliability: 11.0, rudeness: 9.8, color: '#C94F4F' },
];

/**
 * Official December 14, 2026 Commander Brackets Beta Update guidelines.
 * IMPORTANT: Used EXCLUSIVELY by Stream 1 (Holistic Read) and UI tooltips.
 * Must NEVER be imported into Stream 2 (Blind Analytical Lenses).
 */
export const OFFICIAL_DEC_2026_GUIDELINES_TEXT = `
# Official Commander Brackets Beta Update — December 14, 2026 (Wizards of the Coast)

## Core Philosophy
The Commander Brackets are expectations for the average gameplay experience in each tier—a blend of science and art, not merely a card checklist. There are powerful decks that technically satisfy Bracket 2 restrictions and silly themed decks carrying Bracket 4 cards. Always judge **what kind of game the deck creates and intends to create**, not just its card count checkboxes.

Remember: Sol Ring is explicitly exempted from the Game Changers / Permanent Fast Mana list because every Commander deck gets one Sol Ring.

## Key Structural Changes (Dec 14, 2026)
- Brackets 2–5 renamed: Exhibition (1), Battlecruiser (2), Clash (3), High-Power (4), Unlimited (5).
- Former Brackets 4 and 5 were **merged into the new Bracket 5 (Unlimited)**, which is inclusive of cEDH but not limited to cEDH.
- **Bracket 3 (Clash)** now prohibits **Permanent Fast Mana** Game Changers and **all two-card combos** (the old "before turn six" phrasing was removed).
- **Bracket 4 (High-Power)** allows up to **6 Game Changers**, with at most **3 from Permanent Fast Mana**, plus extra turns and 2-card combos, but still no Mass Land Denial.
- **Extra Turns Heuristic:** Instead of "chaining extra turns," the question is now: *"Do you intend to take more than one additional turn?"* A basic heuristic is having >1 extra-turn card, OR running even 1 extra-turn card alongside strong spell recursion / copy loops.

## The Five Brackets

### Bracket 1: Exhibition
- **Setup Clock:** Around **9 turns** of setup before losing.
- **Philosophy:** Thematic-first experience guided by flavor, novelty, entertainment, and rule of cool over power. Flexible format rules if agreed upon by the table.
- **Expectations:** 0 Game Changers, no two-card combos, no intent to take multiple extra turns, no mass land denial.

### Bracket 2: Battlecruiser
- **Setup Clock:** Around **8 turns** of setup before losing.
- **Philosophy:** Not necessarily weak—decks still have a focused game plan—but early-game pressure is low and wins are more incremental and set up over several turns. Traditional Commander battlecruiser Magic.
- **Expectations:** 0 Game Changers, no two-card combos, no intent to take multiple extra turns, no mass land denial.

### Bracket 3: Clash
- **Setup Clock:** Around **7 turns** of setup before losing.
- **Philosophy:** Significantly more disruption, consistency, and power than Battlecruiser. Strong synergy engines and impactful cards appear, but fast-mana explosions and 2-card combos are held back for Bracket 4+.
- **Expectations:** Up to **3 Game Changers**, **0 Permanent Fast Mana Game Changers**, no two-card combos, no intent to take multiple extra turns, no mass land denial.

### Bracket 4: High-Power
- **Setup Clock:** Around **5 turns** of setup before losing.
- **Philosophy:** Explosive, well-tuned, high-power decks that occupy the space between Clash and Unlimited/cEDH. Extra turns and 2-card combos are fully expected and welcomed.
- **Expectations:** Up to **6 Game Changers**, of which at most **3 can be Permanent Fast Mana**, no mass land denial.

### Bracket 5: Unlimited
- **Setup Clock:** Fast, unrestricted; prioritizing victory over everything.
- **Philosophy:** Building the strongest decks possible. Combines former Brackets 4 and 5: inclusive of cEDH, though not all Bracket 5 play is strictly meta cEDH (expected to at least hang at an unrestricted pod).
- **Expectations:** No restrictions whatsoever.

## Note on Card Categories (Dec 14, 2026 Game Changers)
The 59 official Game Changers fall into 5 categories:
1. **Permanent Fast Mana (12 cards — banned in B1–B3, max 3 in B4):** Ancient Tomb, Chrome Mox, Gaea's Cradle, Gemstone Caverns, Grim Monolith, Lion's Eye Diamond, Mana Vault, Mishra's Workshop, Mox Amber, Mox Diamond, Mox Opal, Serra's Sanctum. (Sol Ring is explicitly exempt.)
2. **Disruption (17):** Aura Shards, Braids (Cabal Minion), Cyclonic Rift, Drannith Magistrate, Farewell, Fierce Guardianship, Force of Will, Glacial Chasm, Grand Arbiter Augustin IV, Humility, Narset (Parter of Veils), Notion Thief, Opposition Agent, Orcish Bowmasters, Teferi's Protection, Tergrid (God of Fright), The Tabernacle at Pendrell Vale.
3. **Tutors (15):** Crop Rotation, Demonic Consultation, Demonic Tutor, Enlightened Tutor, Entomb, Gamble, Gifts Ungiven, Imperial Seal, Intuition, Mystical Tutor, Natural Order, Survival of the Fittest, Tainted Pact, Vampiric Tutor, Worldly Tutor.
4. **Resource Advantage (11):** Bolas's Citadel, Field of the Dead, Griselbrand, Jeska's Will, Mana Drain, Necropotence, Rhystic Study, Seedborn Muse, Smothering Tithe, Sylvan Primordial, The One Ring.
5. **Combo Pieces (4):** Ad Nauseam, Displacer Kitten, Thassa's Oracle, Underworld Breach.
`.trim();
