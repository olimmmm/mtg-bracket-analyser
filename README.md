# MTG Commander Bracket Analyser

An AI-assisted **Magic: The Gathering Commander (EDH) Bracket Analyser** calibrated for the **December 14, 2026 Commander Brackets Beta Update**.

It combines deterministic rules verification (**Scryfall** + **Commander Spellbook**) with an **anti-anchoring 4-layer blind-stream pipeline** to produce:
- A plain-English **Rule 0 & Bracket Report** (4–5 page vector PDF + interactive web dashboard)
- A **Bracket-Relative Diverging Chart** (`Typical → Ceiling` relative to the deck's Official Bracket anchor on **Velocity**, **Reliability**, and **Rudeness**)
- An interactive **3D Comparison Galaxy** (`tools/deck-galaxy.html`) plotting all saved decks in `(Velocity, Reliability, Rudeness)` space

---

## Use It in Your Own Antigravity

This repository bundles its Antigravity skill at [`.agents/skills/mtg-bracket-analyzer/SKILL.md`](.agents/skills/mtg-bracket-analyzer/SKILL.md), so **Antigravity auto-discovers the workflow automatically**:

1. **Connect or clone** `olimmmm/mtg-bracket-analyser` into your Antigravity project or local workspace.
2. **Paste any Commander decklist** (plain text, Moxfield export, Archidekt export, or a Moxfield URL) into chat and ask:
   > *"Analyze this deck's Commander bracket."*
3. Antigravity will automatically:
   - Install dependencies (`npm install`) on first run if needed
   - Enrich every card via Scryfall and check combos via Commander Spellbook (`Layer 0` + `Stream 3`)
   - Spawn **two isolated blind subagents in parallel** (`Stream 1` holistic read + `Stream 2` bracket-blind lenses read)
   - Synthesize the final report (`Layer 4`), publish it to `public/reports/`, refresh the **3D Galaxy**, and export a **PDF report**

> **Tip for Partner / Doctor's Companion decks:** Put both commanders under a `COMMANDER:` heading in your pasted list.  
> **Tip for Rule-0 color-downshifted commanders:** Mention the proxy color identity (e.g., *"Proxied to mono-red"*) and Antigravity will pass `--rule0-color-identity R` so the report header reflects the Rule-0 identity.

---

## How the 4-Layer Anti-Anchoring Pipeline Works

1. **Layer 0 (Deterministic Enrichment):** Parses plain/Moxfield/Archidekt/MTGO lists, fetches exact Oracle text, mana values, and legalities via Scryfall, and tags land quality, ramp, draw, removal, wipes, tutors, extra turns, extra combats, and MLD.
2. **Stream 1 — Blind Holistic Read:** Evaluates deck identity, game plan arc, win lines, turn clock, and Rule 0 intent from the full enriched decklist without seeing Stream 2 or Stream 3.
3. **Stream 2 — Blind Analytical Lenses Read:** Evaluates **Velocity**, **Reliability**, and **Rudeness** (`Typical → Ceiling` on a hidden internal `0–12` qualitative scale) while remaining **strictly blind** to official bracket numbers, Game Changer lists, and Rules Floors.
4. **Stream 3 — Deterministic Dec 14, 2026 Rules Engine:** Computes the objective Rules Floor from Game Changers, Permanent Fast Mana caps (`Sol Ring` exempt), commander-inclusive 2-card vs. 3+ card combo audits (demoting do-nothing untap/trigger loops to Arguable), MLD checks, and chainable vs. unchainable lose-the-game extra-turn checks.
5. **Layer 4 — Final Synthesizer:** Reconciles all three streams into a concise, player-facing report with calibrated `Typical → Ceiling` bands (`B2 → B3`, `Tight B3`, `B3 → B4`, `Tight B4`, `Fringe B5`, etc.) and zero raw scores or internal jargon in prose.

---

## Included Sample Decks

Three showcase reports are included in `public/reports/` (with matching decklists in `samples/`):

| Deck | Commander(s) | Official Bracket | Band | Highlights |
| :--- | :--- | :--- | :--- | :--- |
| **Fourteenth Doctor & Adric** | The Fourteenth Doctor // Adric, Mathematical Genius | Bracket 2 (Battlecruiser) | `B2 → B3` | 0 Game Changers, Doctor tribal value shell with clean fixing |
| **Toph, Hardheaded Teacher (Mono-Red)** | Toph, Hardheaded Teacher (`R (Rule-0)`) | Bracket 4 (High-Power) | `B3 → B4` | 4 Game Changers (2 Permanent Fast Mana), Rule-0 color-identity badge, explosive earthbend lines |
| **Danny Pink** | Danny Pink | Bracket 4 (High-Power) | `Tight B4` | 6 Game Changers (3 Permanent Fast Mana), repeatable extra-turn engine (`Sage of Hours`) |

---

## Running Locally (CLI & Web Dashboard)

Requires **Node.js 20+**.

```bash
npm install
```

### Interactive Web Dashboard
```bash
npm run dev
```
Open `http://127.0.0.1:5173` to browse reports, inspect card tooltips, view the bracket-relative diverging profile, and open the 3D galaxy (`/deck-galaxy.html`).

### CLI Pipeline Scripts
```bash
# 1. Enrich decklist & run deterministic Stream 3 rules audit
npm run prepare-deck -- --input samples/danny-pink.txt --out runs/danny-pink --name "Danny Pink"

# 2. (Run blind Stream 1 & Stream 2 against runs/danny-pink/stream1-prompt.md & stream2-prompt.md)

# 3. Validate Streams 1–3 and assemble Layer 4 synthesis prompt
npm run assemble-synth -- --run-dir runs/danny-pink

# 4. (Run Layer 4 against runs/danny-pink/layer4-prompt.md -> runs/danny-pink/layer4-output.json)

# 5. Validate final report, publish to dashboard, refresh 3D galaxy, and export PDF
npm run validate-report -- --run-dir runs/danny-pink --publish
npm run plot-decks
npm run export-pdf -- --slug danny-pink
```

### Testing & Production Build
```bash
npm test          # Vitest unit test suite (parser, rules engine, prompts, schema, PDF export)
npm run build     # TypeScript type-check + Vite production bundle
```
