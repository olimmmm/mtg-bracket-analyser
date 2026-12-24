/**
 * Verbatim analytical lenses framework and light-touch calibration principles
 * from the user's original specification.
 *
 * IMPORTANT: Do NOT paraphrase, compress, or summarize these strings.
 * They are reused directly in Stream 2, Layer 4 Synthesizer, and verified by tests.
 */

export const VERBATIM_LENSES_FRAMEWORK = `**Tone/Style:** Treat the lenses as *loose analytical lenses* (things to pay attention to), NOT a rigid arithmetic scorecard that dumbs down reasoning.

**The 3 Tightened Axes:**
1. **Velocity (Proactive Clock & Tempo):**
   - *Speed:* Usual turn for lethal or a hard lock; eliminating 1 player vs. the whole table.
   - *Suddenness (Mechanical):* What board states can convert (winning from an empty/minimal board vs. requiring a full telegraphed turn cycle).
   - *Interaction (Tempo Efficiency):* How early the deck holds up answers without slowing its own clock (card quality + how interaction integrates with the game plan).
2. **Rudeness (Table Friction & Cognitive Load):**
   - *Overhead:* Long turns, heavy trigger/counter tracking, morph/manifest, complex sequencing.
   - *Disruption (Proactive Denial):* Stax, pillow fort, heavy counter/removal density, frequent board wipes, repeated discard/edict loops.
   - *Readability & Telegraphing (Cognitive):* Sneaky lines and dense, webbed board states where opponents struggle to track who is dead.
3. **Reliability (Resilience & Consistency):**
   - *Recovery & Stickiness:* Graveyard recursion; stickiness via lands, early draw engines, and spread across hard-to-answer permanent types.
   - *Protection:* Defensive stack interaction, fogs, indestructible, hexproof, phase-out, blink, etc.
   - *Consistency:* Tutors, curve design, density and redundancy, reliance on conditional effects.

**Additional Lenses & Modifiers:**
- **Floor vs. Ceiling:** Evaluate the deck's typical game vs. its nut-draw ceiling as a *range/band*, not just a single point.
- **Focus / Cohesion (Low-End Dilution Signal — Diplomatic):** Specifically capture the *low end* where a deck has nasty Bracket 3+ lines bolted onto a jank mana base, split subthemes, or random synergies that don't quite gel. Frame this constructively as **Cohesion / Ceiling vs. Chassis** (never rude/snarky), noting how low Focus stretches the Floor-to-Ceiling gap.
- **Card Quality within Bracket:** Is the game plan built organically from the cards, or were optimal cards ruthlessly selected to serve a single plan?
- **Theme, Whimsy & Restraint:** Actively look for pet cards, flavor choices, and deliberate suboptimal restraint.`;

export const VERBATIM_CALIBRATION_PRINCIPLES = `### Additional Calibration Principles (Light-Touch Guidance for AI Judgment)

Use the following two principles as **soft calibration context**. Do NOT turn these into rigid scoring formulas or mandatory boilerplate disclaimers—use your judgment and reflect these ideas back to the user *only when they genuinely illuminate the specific deck being analyzed*:

1. **Brackets ≠ Power Level (Overlap Is Normal):**
   - While higher brackets generally trend stronger (Bracket 3 > 2, Bracket 4 > 3), brackets measure **play experience, table expectations, and what tools/lines are acceptable**—not a strict 1:1 win-rate ladder.
   - A well-tuned, cohesive Bracket 2 deck can legitimately post a higher win rate against a clunky or unfocused Bracket 3 deck without needing to be pushed into Bracket 3.
   - When a deck sits in that overlap zone (e.g., a high-performing Bracket 2 or a clunky Bracket 3/4), feel free to reflect that nuance naturally rather than treating win rate and bracket as synonymous.

2. **Floor vs. Ceiling Asymmetry & Clean Mana Fixing:**
   - **Ceilings push brackets upward much more strongly than floors do**, even when both have a comparable effect on raw win rate.
   - Specifically, **good color fixing** (smooth, untapped dual/fetch mana bases, distinct from Permanent Fast Mana) primarily raises a deck's **floor**—it reduces stumbling and helps the deck execute its game plan smoothly without fundamentally altering the bracket *feel*. Clean color fixing on its own should rarely, if ever, push a deck up a bracket.
   - On the 3D map and in the Floor-to-Ceiling readout, a higher floor from good fixing should register as tighter consistency/reliability rather than inflated Velocity or bracket creep.`;
