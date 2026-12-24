import { HIDDEN_0_TO_12_BRACKET_MAP_TEXT } from '../core/scale.ts';
import type {
  BracketAnalysisReport,
  Stream1Output,
  Stream2Output,
  Stream3Output,
} from '../core/types.ts';
import { VERBATIM_CALIBRATION_PRINCIPLES, VERBATIM_LENSES_FRAMEWORK } from './verbatim-specs.ts';

function formatPreviousReportForSynth(prev: BracketAnalysisReport): string {
  const compact = {
    runNumber: prev.runNumber ?? 1,
    createdAt: prev.createdAt,
    verdict: prev.verdict,
    hiddenCoordinates_0_to_12: prev.coordinates,
    identityAndWhimsy: prev.identityAndWhimsy,
    lensBreakdown: {
      velocity: {
        typicalScore: prev.lensBreakdown.velocity.typicalScore,
        ceilingScore: prev.lensBreakdown.velocity.ceilingScore,
        summary: prev.lensBreakdown.velocity.summary,
      },
      reliability: {
        typicalScore: prev.lensBreakdown.reliability.typicalScore,
        ceilingScore: prev.lensBreakdown.reliability.ceilingScore,
        summary: prev.lensBreakdown.reliability.summary,
      },
      rudeness: {
        typicalScore: prev.lensBreakdown.rudeness.typicalScore,
        ceilingScore: prev.lensBreakdown.rudeness.ceilingScore,
        summary: prev.lensBreakdown.rudeness.summary,
      },
      focusAndCohesion: prev.lensBreakdown.focusAndCohesion,
    },
    deckTensions: prev.streamTensions,
  };

  return `
---

## Previous Analysis Run for This Exact Decklist (Run #${prev.runNumber ?? 1})
A prior saved analysis exists for this identical decklist. The fresh inputs above were generated completely from scratch without seeing this prior run.

**How to synthesize both runs:**
- Compare the fresh blind run against the previous run to stabilize the hidden 0–12 coordinates, resolve any wobble, and keep the sharpest, most accurate observations from either run.
- **Do NOT make the report longer.** Keep it just as crisp and punchy as a single-run report.
- **Do NOT refer to "Run 1", "Run 2", or "the previous analysis"** in the output prose—write one unified, authoritative report.

\`\`\`json
${JSON.stringify(compact, null, 2)}
\`\`\`
`.trim();
}

/**
 * Builds the Layer 4 Final Synthesizer prompt combining all three streams
 * (Holistic Read, Analytical Lenses Read, and Deterministic Dec 14, 2026 Rules Engine),
 * plus an optional prior saved report when regenerating for the same decklist.
 *
 * Preserves BOTH the verbatim lens framework (with diplomatic Focus framing) and
 * BOTH verbatim calibration principles as light-touch judgment guidance.
 */
export function buildLayer4Prompt(inputs: {
  deckName: string;
  commanders: string[];
  stream1: Stream1Output;
  stream2: Stream2Output;
  stream3: Stream3Output;
  previousReport?: BracketAnalysisReport | null;
}): string {
  const previousSection = inputs.previousReport
    ? `\n\n${formatPreviousReportForSynth(inputs.previousReport)}`
    : '';

  return `You are the **Layer 4 Final Synthesizer** producing the final user-facing Commander (EDH) Bracket report under the official **December 14, 2026 Commander Brackets Beta Update**.

## Deck Being Synthesized
- **Deck Name:** ${inputs.deckName}
- **Commander(s):** ${inputs.commanders.join(' / ') || 'Unspecified'}

---

## Reference Framework (Exact Verbatim Context for Reconciling Lenses & Focus)

${VERBATIM_LENSES_FRAMEWORK}

---

${VERBATIM_CALIBRATION_PRINCIPLES}

---

## Official Dec 14, 2026 Bracket Labels & Hidden 0–12 Coordinate Geometry
- 1: \`Exhibition\` (~9 turns setup)
- 2: \`Battlecruiser\` (~8 turns setup)
- 3: \`Clash\` (~7 turns setup; up to 3 Game Changers; 0 Permanent Fast Mana GCs; no 2-card combos; no multiple extra-turn intent; no MLD)
- 4: \`High-Power\` (~5 turns setup; up to 6 Game Changers, max 3 Permanent Fast Mana; extra turns & 2-card combos allowed; no MLD)
- 5: \`Unlimited\` (combines former Brackets 4 & 5, inclusive of cEDH; unrestricted)

${HIDDEN_0_TO_12_BRACKET_MAP_TEXT}

Non-Linear 0–12 Reference Anchors on \`(velocity, reliability, rudeness)\`:
- B1 Exhibition: \`(0.5, 1.5, 0.5)\`
- B2 Battlecruiser: \`(2.0, 3.5, 2.0)\`
- B3 Clash: \`(5.0, 6.2, 4.0)\`
- B4 High-Power: \`(8.0, 8.5, 7.5)\`
- B5 Unlimited: \`(11.2, 11.0, 9.8)\`

---

## Upstream Analysis Inputs (Internal Only — Never Mention Pipeline Structure to the Reader)

### Holistic Read
\`\`\`json
${JSON.stringify(inputs.stream1, null, 2)}
\`\`\`

### Analytical Lenses Read
\`\`\`json
${JSON.stringify(inputs.stream2, null, 2)}
\`\`\`

### Deterministic Rules Audit (Dec 14, 2026)
\`\`\`json
${JSON.stringify(inputs.stream3, null, 2)}
\`\`\`${previousSection}

---

## Strict Editorial & Synthesis Rules
1. **Plain, Punchy English — Narrow to What Matters:**
   - Act like a sharp editor, NOT a dump of everything from the inputs. Cut repetition and mention only the highest-salience cards and lines.
   - Verify MTG rules and stack timing on every cited synergy—drop any claimed synergy that doesn't actually work (e.g., cast-trigger tokens dying to the board wipe that triggered them).
   - Use natural, grounded Commander-player language. Avoid odd anthropomorphisms (never "affectionate deck", "radiates charm", "joyful spirit") and avoid filler.
   - **Never congratulate the brewer for running ordinary EDH staples** (e.g., *Fact or Fiction*, *Sol Ring*, *Archaeomancer*, *Counterspell*, *Prismari Command*, *Rhystic Study*). In \`petCards\`, include **0–4 truly distinctive, flavorful, or off-meta choices**—leave it shorter or empty if none genuinely stand out.
   - Keep every text field tight:
     - \`tldr\`: 1–2 sharp sentences.
     - \`deckIdentity\` & \`gamePlanArc\`: 2 sentences each.
     - \`primaryWinConditions\`: 2–3 concise bullets.
     - \`signatureSynergies\`: top 2–3 defining packages (1–2 sentences each).
     - \`restraintNotes\`: top 2–3 most meaningful omissions (1 crisp sentence each).
     - Each lens sub-axis (\`speed\`, \`suddenness\`, \`interaction\`, \`overhead\`, \`disruption\`, \`readability\`, \`recoveryStickiness\`, \`protection\`, \`consistency\`): **1–2 concise sentences** citing only the 2–4 cards that matter most.
     - \`keyCards\` per lens: **3–5 highest-impact cards max**.
2. **Zero Internal Jargon, Silent Consistency, & Zero Raw Scores in Prose:**
   - **NEVER** mention "Stream 1", "Stream 2", "Stream 3", "Antigravity", "holistic read", "blind lenses", "functionCounts", or internal pipeline mechanics anywhere in the user-facing text.
   - **Silent Consistency Rule:** NEVER mention combo-bucket overrides, parser reconciliation, Spellbook discrepancies, or extra-turn/MLD flag mismatches in prose—only surface genuine player-facing Rule 0 facts naturally where they already belong.
   - **NEVER** write numeric axis scores (like "5.0", "6.9/12", "7.4") in prose—the user sees visual bars and qualitative labels (low, mid, high) while the exact 0–12 values live silently in the JSON coordinate fields.
3. **Real Tensions Only (\`streamTensions\`):**
   - Highlight **only 0 to 2 genuine tensions** when the deck is viewed from different angles (e.g., a single extra-turn spell inside heavy spell recursion, or high-ceiling haymakers on a fair core) written directly for a Commander player.
   - **Leave out** trivial discrepancies, tag-count quirks, or filler "everything aligns" entries. If there are no genuine tensions worth mentioning at a Rule 0 table, return \`[]\`.
4. **Diplomatic Focus Framing:** Preserve constructive **Cohesion / Ceiling vs. Chassis** framing—never rude or snarky.
5. **Calibrated Hidden 0–12 Coordinates & Rudeness Floor Rule:**
   - Output calibrated hidden \`0–12\` coordinates for both \`typical\` and \`ceiling\` on \`(velocity, reliability, rudeness)\`, and keep \`lensBreakdown.{velocity,reliability,rudeness}.{typicalScore,ceilingScore}\` matching \`coordinates\`.
   - Enforce **Rudeness as a low-bracket threshold floor, NOT diagonal gravity**: high systemic Rudeness (\`>= 6.5\` Disruption-driven) prevents oppressive decks from sitting in B1–B2 or low B3, while low/mid Rudeness (\`<= 4.5\`) never elevates a deck on its own, and high Velocity or rules floors can place a deck in B3–B5 without dragging Rudeness upward. Fair combat/value decks with zero stax and minimal proactive denial should sit around \`2.0–3.5\` Typical Rudeness even if trigger/token bookkeeping is busy.
   - Ensure \`ceiling\` ≥ \`typical\` on every axis.
6. **Granular Floor → Ceiling Band Label (\`verdict.bandLabel\`):**
   - Always supply a sharp, accurate \`verdict.bandLabel\` derived from Typical → Ceiling placement + Rules Floor instead of collapsing distinct decks into generic \`Tight B3\` or \`Tight B5\`:
     - Use straddling bands (\`B2 → B3\`, \`B3 → B4\`, \`B4 → B5\`) whenever Typical sits in the lower bracket and Ceiling sits in the upper bracket.
     - Use granular single-bracket labels when appropriate: \`High B2\`, \`Low B3\`, \`Tight B3\`, \`Upper B3\`, \`Tight B4\`, and \`Fringe B5\` (for \`Rules Floor: B5\` lists whose Typical coordinates sit \`< 10.0\` or omit top-meta cEDH staples like Rhystic Study, Mystic Remora, Silence, or Thassa's Oracle).
7. **Calibration Nuance (\`verdict.calibrationNuance\`) & Verified Combos Beyond Spellbook (\`llmVerifiedCombos\`):**
   - \`calibrationNuance\` drives the optional Page 1 callout directly beneath the Official Bracket / Band header. It is **strictly optional: default to \`null\`** and omit the box entirely whenever the verdict and TL;DR already speak for themselves (e.g., clean, single-bracket lists).
   - Reserve it (1–2 concise sentences) for genuine headline bracket context only: why a 0-Game-Changer deck plays in B3, why a deck straddles two brackets, or why a Rules Floor overrides a slower typical clock (Principle #1 overlap / Principle #2 Floor vs. Ceiling).
   - **Do NOT mention mana fixing or lands by default.** Standard mana-base commentary (e.g., "clean duals/fetches raise the floor without inflating speed") belongs strictly in the Page 4 \`Mana Fixing & Floor\` section and must never be duplicated on Page 1.
   - Mention lands on Page 1 **only** when the mana base is a major structural anomaly that actively drives the verdict: a B4/B5 Permanent Fast Mana suite (e.g., Ancient Tomb, Gaea's Cradle), severe color-pip strain from 10+ colorless utility lands, or an all-tapped budget land base holding back a strong 99. Otherwise, leave lands out.
   - Populate \`llmVerifiedCombos\` (optional array) **ONLY** when you have verified deterministic infinite or game-ending loops from exact Oracle text that Commander Spellbook missed or omitted (e.g., newer earthbend loops or commander-specific infinite cast loops), OR when surfacing a borderline 2-card engine/do-nothing loop under Rule 8 below using \`"classification": "arguable_2_card"\`. Omit or return \`[]\` when Spellbook already covers all combos or the deck has none.
8. **Extra-Turn / Extra-Combat & Borderline Combo Nuance (Strictly Relevant Cases Only):**
   - **Unchainable Lose-the-Game Extra Turns & Extra Combats:** Treat unchainable lose-the-game extra-turn spells (*Final Fortune*, *Last Chance*, *Warrior's Oath*, *Chance for Glory* without a loss-trigger bypass enabler) and high densities of efficient extra-combat spells as a **soft High-Power / Velocity signal** (explosive "win this turn" burst). **NEVER** cite them as "chained extra turns" unless an end-the-turn effect, triggered-ability stifle, or "can't lose the game" enabler is actually present in the deck.
   - **Effective 2-Card Engines (Hyper-Interchangeable 3rd Piece / Bounded Loops):** Recognize when a 2-card loop—even if bounded by life or library (e.g., *Gravecrawler + Warren Soultrader*) or requiring a 3rd payoff—sits in a shell with a high density (e.g., 10–15+) of interchangeable payoffs (drain, card draw, net mana, lifegain). Surface these in \`llmVerifiedCombos\` with \`"classification": "arguable_2_card"\` (and factor them into Velocity, Bracket feel, and Rule 0 guidance) rather than dismissing them as fragile 3-card combos.
   - **Do-Nothing 2-Card Loops:** Keep 2-card loops that infinitely untap or trigger without winning or generating decisive resources on their own (e.g., Crab Dance-style untap loops) under **Arguable 2-Card Combos** (\`"classification": "arguable_2_card"\` if not already listed). Flag them transparently for Rule 0, but do **NOT** let a do-nothing loop automatically force a Bracket 4 verdict on its own.
   - **Strict Relevance & Silence Rule:** **ONLY** mention these nuances when they actually apply to the deck being analyzed. **NEVER** add disclaimers about extra-turn chaining, extra combats, bounded loops, do-nothing loops, or interchangeable payoffs on decks that do not contain a debatable case. Keep all internal classification logic silent in prose—frame any debatable combo or burst-turn package strictly as natural, player-facing Rule 0 guidance.

---

## Required Output Format
Respond with **ONLY valid JSON** (no markdown fences, no prose outside JSON) matching this exact schema:

\`\`\`json
{
  "verdict": {
    "officialBracket": 3,
    "officialBracketName": "Clash",
    "typicalBracket": 3,
    "ceilingBracket": 4,
    "bandLabel": "B3 → B4",
    "tldr": "Sharp 1-2 sentence verdict in plain English.",
    "calibrationNuance": null
  },
  "coordinates": {
    "typical": { "velocity": 5.0, "reliability": 6.5, "rudeness": 3.0 },
    "ceiling": { "velocity": 7.5, "reliability": 8.0, "rudeness": 6.5 }
  },
  "identityAndWhimsy": {
    "deckIdentity": "2 concise sentences.",
    "gamePlanArc": "2-3 concise sentences.",
    "primaryWinConditions": ["Concise win line 1", "Concise win line 2"],
    "signatureSynergies": [{ "cards": ["Card A", "Card B"], "note": "1-2 punchy sentences." }],
    "petCards": ["Truly off-meta card only (0-4 max)"],
    "restraintNotes": ["Top meaningful omission 1", "Top meaningful omission 2"],
    "whimsySummary": "1-2 grounded sentences."
  },
  "lensBreakdown": {
    "velocity": {
      "typicalScore": 5.0,
      "ceilingScore": 7.5,
      "speed": "1-2 sentences.",
      "suddenness": "1-2 sentences.",
      "interaction": "1-2 sentences.",
      "summary": "1-2 sentences.",
      "keyCards": ["Card A", "Card B", "Card C"]
    },
    "reliability": {
      "typicalScore": 6.5,
      "ceilingScore": 8.0,
      "recoveryStickiness": "1-2 sentences.",
      "protection": "1-2 sentences.",
      "consistency": "1-2 sentences.",
      "summary": "1-2 sentences.",
      "keyCards": ["Card A", "Card B", "Card C"]
    },
    "rudeness": {
      "typicalScore": 3.0,
      "ceilingScore": 6.5,
      "overhead": "1-2 sentences.",
      "disruption": "1-2 sentences.",
      "readability": "1-2 sentences.",
      "summary": "1-2 sentences.",
      "keyCards": ["Card A", "Card B", "Card C"]
    },
    "floorVsCeilingSummary": "1-2 crisp sentences.",
    "focusAndCohesion": {
      "level": "Balanced",
      "headline": "Short constructive label",
      "diplomaticNote": "2 crisp, diplomatic sentences."
    },
    "cardQualityNote": "1-2 crisp sentences.",
    "manaFixingNote": null
  },
  "streamTensions": [
    {
      "severity": "tension",
      "title": "Short player-facing tension title (no 'Stream' jargon)",
      "detail": "2 concise sentences explaining the real Rule 0 tension directly."
    }
  ],
  "llmVerifiedCombos": []
}
\`\`\``;
}
