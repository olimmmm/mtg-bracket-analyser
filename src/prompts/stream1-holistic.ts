import { OFFICIAL_DEC_2026_GUIDELINES_TEXT } from '../config/bracket-guidelines.ts';
import type { EnrichedDeck } from '../core/types.ts';
import { formatSanitizedDeckForAI } from './sanitize.ts';

/**
 * Builds the blind prompt for Stream 1 (Holistic Read).
 *
 * BLINDNESS RULE: Receives ONLY the Scryfall-enriched decklist + official Dec 14, 2026
 * Commander Bracket guidelines. Must NOT see Stream 2's lens framework or Stream 3's output.
 */
export function buildStream1Prompt(deck: EnrichedDeck): string {
  const sanitizedDeck = formatSanitizedDeckForAI(deck, { includeFunctionTags: true });

  return `You are an experienced Magic: The Gathering Commander (EDH) player performing a **blind, holistic read** of a decklist.

## Blindness Rule
Base your judgment **solely** on the exact Scryfall-enriched card list and the official Commander Bracket guidelines below. Do not apply external scorecards or assume pre-computed rule outputs exist.

${OFFICIAL_DEC_2026_GUIDELINES_TEXT}

---

## Editorial Style & Focus
- Write in plain, natural, grounded Commander-player English. Avoid flowery or awkward phrasing (e.g., never call a deck "affectionate" or "radiating charm").
- Be selective and punchy: focus on the cards and lines that actually define how the deck plays, rather than cataloging every staple in the 99.
- Double-check MTG rules and stack timing before claiming a synergy (e.g., cast-trigger tokens from Shark Typhoon or Metallurgic Summonings resolve before a board wipe like Blasphemous Act resolves and will die to it).
- For \`petCards\` / whimsy: only call out **genuinely unusual, flavorful, or off-meta picks**. Do NOT congratulate the brewer for playing ordinary EDH staples or standard archetype fixtures (e.g., Fact or Fiction, Sol Ring, Counterspell, Archaeomancer, Prismari Command). If there are only 1–3 truly distinctive choices (or none), keep the list short.

## Your Task
Read the decklist below like a seasoned Commander player preparing for a pregame Rule 0 conversation:
- Explain what the deck is genuinely trying to do and how a typical game unfolds.
- Spot subtle intent (e.g., extra-turn recursion shells, accidental pubstomping, sneaky win lines, tutor-into-lock patterns, or explosive mana acceleration).
- Identify the top 2–3 signature synergies, truly notable off-meta choices (if any), and the most meaningful places where the brewer showed deliberate restraint.
- Estimate the realistic turn clock for eliminating a single player vs. winning/locking the entire table.
- Give an honest holistic bracket read (1–5) plus a typical-to-ceiling bracket range.

Always cite exact card names from the decklist.

---

${sanitizedDeck}

---

## Required Output Format
Respond with **ONLY valid JSON** (no markdown fences, no prose outside JSON) matching this exact schema:

\`\`\`json
{
  "deckIdentity": "Direct, plain-English 2-sentence summary of what the deck does.",
  "gamePlanArc": "Concise 2-3 sentence arc covering early, mid, and late turns.",
  "primaryWinConditions": ["Concise win line 1 citing key cards", "Concise win line 2"],
  "holisticBracket": 3,
  "holisticRange": {
    "typical": 2,
    "ceiling": 3
  },
  "expectedTurnClock": {
    "singlePlayerElimination": "e.g., Turns 6-8",
    "tableWinOrLock": "e.g., Turns 7-9",
    "summary": "1-2 crisp sentences on what speeds up or slows down the clock."
  },
  "subtleIntentSignals": [
    "Only genuinely meaningful Rule 0 or intent signals (omit minor trivia)."
  ],
  "signatureCardsAndSynergies": [
    {
      "cards": ["Card A", "Card B"],
      "note": "1-2 crisp sentences on why this interaction defines the deck."
    }
  ],
  "whimsyAndRestraint": {
    "petCards": ["Only truly off-meta or flavorful picks (0-4 max; skip everyday staples)"],
    "restraintNotes": ["Top 2-3 most meaningful omissions"],
    "summary": "1-2 grounded sentences on deck personality and restraint."
  },
  "reasoning": "Focused argument explaining why this deck belongs at the chosen bracket and range."
}
\`\`\``;
}
