---
name: mtg-bracket-analyzer
description: >-
  Use this skill when the user asks to analyze a Magic: The Gathering Commander (EDH)
  decklist or Moxfield URL for its December 14, 2026 Commander Bracket using the
  4-layer anti-anchoring blind-stream pipeline ($0 local workflow).
---

# MTG Commander Bracket Analyzer Workflow

This skill runs the **4-layer anti-anchoring pipeline** using isolated parallel subagents so **Stream 1 (Holistic Read)** and **Stream 2 (Analytical Lenses Read)** never contaminate each other or anchor to **Stream 3 (Hardcoded Rules Engine)**.

References (read only when needed):
- Official Dec 14, 2026 rules & Game Changers: [dec-2026-rules.md](./references/dec-2026-rules.md)
- Verbatim lenses framework & light-touch calibration principles: [lenses-and-calibration-spec.md](./references/lenses-and-calibration-spec.md)

## First-Time Setup

Run all commands from the repository root (the directory containing `package.json`). If `node_modules/` is not installed yet, run `npm install` once before starting.

## Workflow Steps

Choose a short lowercase slug `<slug>` for the deck (for example, `danny-pink` or `tana-tymna`).

1. **Prepare Layer 0 & Stream 3 + Isolated Prompts (Always Fresh)**
   - Save pasted decklist text to `runs/<slug>/input.txt` (or pass a Moxfield URL directly).
   - For pasted plain lists, place commanders under a `COMMANDER:` heading (especially for Partner / Doctor's Companion pairs) or pass `--commander "<Commander Name>"`. If the deck uses a Rule-0 color-downshifted commander proxy (e.g., mono-red), pass `--rule0-color-identity R`.
   - Run:
     ```bash
     npm run prepare-deck -- --input runs/<slug>/input.txt --out runs/<slug> --name "<Deck Name>"
     ```
   - Verify zero unexpected unresolved cards and inspect the summary (Scryfall batches, Spellbook combo count, hardcoded floor).

2. **Invoke Two Blind, Isolated Subagents in Parallel**
   - Call `invoke_subagent` **once** with **two** `research` subagents so they run concurrently in isolated contexts (even when regenerating a previously analyzed decklist, both streams MUST run completely from scratch without seeing any prior report):
     - **Subagent 1** (`Role: "Stream 1 Holistic Reader"`):
       Instruct it to read **ONLY** `<repo-root>/runs/<slug>/stream1-prompt.md` and return **ONLY** the raw JSON matching `Stream1Output`. Explicitly forbid reading any other file (`stream2-prompt.md`, `stream3-output.json`, prior reports, or configs).
     - **Subagent 2** (`Role: "Stream 2 Lenses Analyst"`):
       Instruct it to read **ONLY** `<repo-root>/runs/<slug>/stream2-prompt.md` and return **ONLY** the raw JSON matching `Stream2Output` (using the hidden `0–12` qualitative scale, with `focusAndCohesion.level` set to `"Tight"`, `"Balanced"`, `"Stretched"`, or `"Split"`). Explicitly forbid reading any other file (`stream1-prompt.md`, `stream3-output.json`, `dec-2026-rules.md`, prior reports, or configs).

3. **Save Blind Outputs & Assemble Layer 4 Prompt (Auto-Matches Prior Runs)**
   - Write Subagent 1's JSON reply to `runs/<slug>/stream1-output.json`.
   - Write Subagent 2's JSON reply to `runs/<slug>/stream2-output.json`.
   - Run:
     ```bash
     npm run assemble-synth -- --run-dir runs/<slug>
     ```
   - This Zod-validates Streams 1, 2, and 3, automatically checks `public/reports/` by `deckHash` for any previous saved analysis of the exact same decklist, and writes `runs/<slug>/layer4-prompt.md`.

4. **Run Layer 4 Final Synthesis**
   - Invoke a dedicated `research` subagent reading **ONLY** `<repo-root>/runs/<slug>/layer4-prompt.md` and write the resulting raw JSON to `runs/<slug>/layer4-output.json`.
   - Ensure the output is punchy, high-salience, plain English, free of internal jargon ("Stream 1/2/3", "Antigravity"), avoids raw `0–12` scores in prose, uses `"aligned" | "nuance" | "tension"` for `streamTensions[].severity`, omits `playstyle`, and highlights only real deck tensions (0–2 max). If a prior run was matched, synthesize both runs without making the report longer.

5. **Validate, Publish, Plot 3D Galaxy, and Export PDF**
   - Run:
     ```bash
     npm run validate-report -- --run-dir runs/<slug> --publish && npm run plot-decks && npm run export-pdf -- --slug <slug>
     ```
   - This saves the validated report to `public/reports/<slug>.json`, updates `public/reports/index.json`, refreshes the interactive multi-deck 3D comparison galaxy (`tools/deck-galaxy.html` + `public/deck-galaxy.html`), and writes `exports/<slug>-bracket-report.pdf` (or pass `--out <path>` to save into your artifact directory).
