# Official Commander Brackets Beta Update — December 14, 2026

Reference summary of Gavin Verhey's December 14, 2026 Commander Format Panel update:

- **Bracket 1 (Exhibition):** ~9 turns setup | 0 Game Changers | No 2-card combos | No multiple extra-turn intent | No MLD | Theme/rule-of-cool first.
- **Bracket 2 (Battlecruiser):** ~8 turns setup | 0 Game Changers | No 2-card combos | No multiple extra-turn intent | No MLD | Focused incremental game plans.
- **Bracket 3 (Clash):** ~7 turns setup | Up to **3 Game Changers** | **0 Permanent Fast Mana GCs** | **No 2-card combos** (old "before turn six" removed) | No multiple extra-turn intent | No MLD.
- **Bracket 4 (High-Power):** ~5 turns setup | Up to **6 Game Changers** (**max 3 Permanent Fast Mana GCs**) | Extra turns & 2-card combos allowed | No MLD.
- **Bracket 5 (Unlimited):** Combines old Brackets 4 & 5 (inclusive of cEDH, not restricted to cEDH) | Unrestricted.

## Extra-Turn Intent Heuristic
*"Do you intend to take more than one additional turn?"*
- Heuristic: `> 1` extra-turn card, extra-turn combo, or `1` extra-turn card inside a strong instant/sorcery recursion or copy shell.

## Sol Ring Exemption
`Sol Ring` is explicitly exempted from the Game Changers / Permanent Fast Mana list.

## Permanent Fast Mana Game Changers (12 Cards — Prohibited in B1–B3, Max 3 in B4)
1. Ancient Tomb
2. Chrome Mox
3. Gaea's Cradle
4. Gemstone Caverns
5. Grim Monolith
6. Lion's Eye Diamond
7. Mana Vault
8. Mishra's Workshop
9. Mox Amber
10. Mox Diamond
11. Mox Opal
12. Serra's Sanctum

All 59 official Game Changers across all 5 categories (`Permanent Fast Mana`, `Disruption`, `Tutors`, `Resource Advantage`, `Combo Pieces`) are tracked in `src/config/game-changers.json` and cross-checked live against Scryfall (`is:gamechanger`).
