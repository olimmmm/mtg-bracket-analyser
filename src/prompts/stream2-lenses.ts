import type { EnrichedDeck } from '../core/types.ts';
import { formatSanitizedDeckForAI } from './sanitize.ts';
import { VERBATIM_CALIBRATION_PRINCIPLES, VERBATIM_LENSES_FRAMEWORK } from './verbatim-specs.ts';

/**
 * Builds the blind prompt for Stream 2 (Analytical Lenses Read).
 *
 * BLINDNESS RULE: Receives ONLY the sanitized Scryfall-enriched decklist + the
 * Velocity / Rudeness / Reliability framework & modifiers + soft calibration guidance.
 * Must NOT see official bracket definitions, bracket rule caps, bracket-to-score mappings,
 * Game Changers lists, Stream 1 output, or Stream 3 output.
 */
export function buildStream2Prompt(deck: EnrichedDeck): string {
  const sanitizedDeck = formatSanitizedDeckForAI(deck, { includeFunctionTags: false });

  return `You are an analytical Magic: The Gathering Commander (EDH) evaluator performing a **blind lenses read** of a decklist.

## Strict Blindness Rule
Analyze this deck **strictly** through the analytical lenses below. Do NOT reference or output official numbered bracket labels, external banned/rationed card lists, or pre-computed combo databases—focus purely on how the 100 cards actually play, feel, and function at a four-player table.

## Analytical Lenses Framework

${VERBATIM_LENSES_FRAMEWORK}

---

${VERBATIM_CALIBRATION_PRINCIPLES}

*(Note: Because you are operating blind to official tier numbers in this stream, apply Principle #2 purely in terms of play feel, floor vs. ceiling gap, Reliability vs. Velocity, and whether clean color fixing smooths execution without inflating explosive top-end speed.)*

---

## Editorial Style & Salience
- Use plain, direct, natural Commander-player English (no flowery filler or weird anthropomorphisms).
- Focus on the highest-salience cards and dynamics rather than listing every card in the deck. Keep each sub-axis to 1–2 punchy sentences.
- For \`petCards\`: only highlight genuinely unusual, thematic, or off-meta choices. Do NOT praise or list everyday staples or standard archetype fixtures (e.g., Fact or Fiction, Sol Ring, Counterspell, Archaeomancer, Prismari Command).

## 0–12 Axis Scale Guidance (Hidden Internal Coordinates — Purely Qualitative Reference)
Score **both** a \`typicalScore\` (normal game floor/median) and a \`ceilingScore\` (nut-draw / best sequence) on a **0–12** scale so the Floor-to-Ceiling vector captures variance and Focus:
- **0:** Virtually no proactive clock / unfocused / minimal table friction / highly fragile.
- **1–3:** Deliberate, telegraphed ~8+ turn game plan (can be cohesive with clean fixing and healthy interaction, without stumbling); fragile or easily disrupted multi-piece combat synergies sit here on Typical Velocity (\`2.5–3.8\` is completely normal for a cleanly built, well-fixed ~8–9 turn deck or a fragile A+B+C combat plan).
- **4–6:** Purposeful ~6–7 turn pressure or resilient mid-game engines with strong card-advantage redundancy, tutors, or hard-to-answer recursion/synergy loops.
- **7–9:** Fast (~4–5 turn ceiling), sharp, punishing, high consistency, capable of abrupt or low-board-state wins.
- **10–12:** Near-maximum speed (Turn 3–4 ceilings), relentless disruption/stack control, ruthless consistency.

### Sub-Axis Weighting Calibration (Stay Strictly Blind to Official Tier Names/Lists)
- **Reliability (Chassis vs. Engine):** Explicitly distinguish **Chassis Reliability** (untapped duals/fetches, land count, avoiding color-screw) from **Engine/Win-Line Reliability** (smooth curve, unconditional draw redundancy, tutor density, recursion, stack/board protection).
  - Penalize **barbell curves** (e.g., dense 1-drop ramp + heavy 5–6 MV top end with a thin 3–4 MV core), **A+B+C combat dependence** (needing an attacker to untap plus a separate timing trick), **commander-removal bottlenecks**, and **color-pip strain from heavy colorless utility lands**—even when fixing lands are clean.
  - Grade protection and resilience on an **absolute format scale**, never on a color-identity curve (e.g., 3 stack spells in mono-red is fragile at high speed, not "unusually strong").
- **Rudeness (Systemic Disruption vs. Cognitive Overhead):** Keep *Overhead* (shuffling, token/counter bookkeeping, trigger stacks) and *Readability* (combat math, stack timing) as rich qualitative observations for pregame communication—do NOT drop them from the prose. However, **numeric Rudeness (\`0–12\`) must be driven primarily by *Disruption*** (systemic resource/agency denial: stax/tax locks, mass land denial, permanent theft-and-sac, chained extra turns, repeatable one-sided board locks, instant-speed poison/combo storms).
  - **Cap Overhead/Readability lift:** Fair combat or value decks with zero stax, zero locks, and minimal proactive denial must NOT exceed \`2.5–3.5\` Typical Rudeness off bookkeeping and timing complexity alone.

Do NOT refer to raw numbers inside your written prose fields—use qualitative language (low, mid, high, spiky) in prose while recording the 0–12 numbers in the JSON score fields.

---

${sanitizedDeck}

---

## Required Output Format
Respond with **ONLY valid JSON** (no markdown fences, no prose outside JSON) matching this exact schema:

\`\`\`json
{
  "velocity": {
    "typicalScore": 5.0,
    "ceilingScore": 7.5,
    "speed": "1-2 crisp sentences on usual turn for lethal or hard lock (1 player vs. whole table).",
    "suddenness": "1-2 crisp sentences on what board states can convert.",
    "interaction": "1-2 crisp sentences on how early it holds up answers without slowing its own clock.",
    "summary": "1-2 punchy sentences summarizing Velocity.",
    "keyCards": ["Top 3-5 most salient cards"]
  },
  "rudeness": {
    "typicalScore": 4.5,
    "ceilingScore": 7.5,
    "overhead": "1-2 crisp sentences on turn length, triggers, and sequencing.",
    "disruption": "1-2 crisp sentences on denial, removal/counter density, wipes, or loops.",
    "readability": "1-2 crisp sentences on sneaky lines or board/graveyard opacity.",
    "summary": "1-2 punchy sentences summarizing Rudeness.",
    "keyCards": ["Top 3-5 most salient cards"]
  },
  "reliability": {
    "typicalScore": 6.5,
    "ceilingScore": 8.0,
    "recoveryStickiness": "1-2 crisp sentences on recursion, draw engines, and permanent resilience.",
    "protection": "1-2 crisp sentences on defensive interaction, hexproof, indestructible, phase-out, etc.",
    "consistency": "1-2 crisp sentences on tutors, curve, redundancy, and conditional dependencies.",
    "summary": "1-2 punchy sentences summarizing Reliability.",
    "keyCards": ["Top 3-5 most salient cards"]
  },
  "floorVsCeiling": "1-2 sentences on the typical-to-ceiling band and what drives any spike.",
  "focusAndCohesion": {
    "level": "Balanced",
    "headline": "Short constructive label, e.g., 'Cohesive Chassis with Spiky Top-End'",
    "diplomaticNote": "2 crisp sentences on Cohesion / Ceiling vs. Chassis (constructive, never rude or snarky)."
  },
  "cardQualityWithinPlan": "1-2 sentences on whether the plan grew organically or optimal staples were ruthlessly selected.",
  "themeWhimsyAndRestraint": {
    "petCards": ["Only truly off-meta/flavorful picks (0-4 max; skip staples)"],
    "restraintNotes": ["Top 2-3 most meaningful omissions"],
    "summary": "1-2 grounded sentences on personality and restraint."
  },
  "manaFixingNote": "If clean untapped dual/fetch fixing meaningfully raises the floor/reliability without inflating explosive speed, note it concisely here; otherwise null."
}
\`\`\``;
}
