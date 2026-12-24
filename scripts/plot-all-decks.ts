import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { BRACKET_GHOST_ANCHORS, BRACKET_METADATA } from '../src/config/bracket-guidelines.ts';
import {
  AXIS_MAX,
  AXIS_TICK_TEXT,
  AXIS_TICK_VALS,
  deriveBandLabel,
  formatQualitativeRange,
  scoreToQualitativeLabel,
  spanToQualitativeLabel,
} from '../src/core/scale.ts';
import { BracketAnalysisReportSchema } from '../src/core/schema.ts';
import type { BracketAnalysisReport } from '../src/core/types.ts';

function getArg(flag: string): string | undefined {
  const idx = process.argv.indexOf(flag);
  if (idx !== -1 && idx + 1 < process.argv.length) return process.argv[idx + 1];
  return undefined;
}

interface DeckPlotRecord {
  id: string;
  deckName: string;
  commanders: string[];
  colorIdentity: string[];
  officialBracket: 1 | 2 | 3 | 4 | 5;
  officialBracketName: string;
  typicalBracket: number;
  ceilingBracket: number;
  bandLabel: string;
  runNumber: number;
  createdAt: string;
  typical: { velocity: number; reliability: number; rudeness: number };
  ceiling: { velocity: number; reliability: number; rudeness: number };
  spanMagnitude: number;
  labels: {
    velocity: string;
    reliability: string;
    rudeness: string;
    typicalVelocity: string;
    typicalReliability: string;
    typicalRudeness: string;
    ceilingVelocity: string;
    ceilingReliability: string;
    ceilingRudeness: string;
    spread: string;
  };
  bracketColor: string;
}

function loadAllDecks(reportsDir: string): DeckPlotRecord[] {
  if (!existsSync(reportsDir)) return [];
  const records: DeckPlotRecord[] = [];

  for (const file of readdirSync(reportsDir)) {
    if (!file.endsWith('.json') || file === 'index.json') continue;
    try {
      const report: BracketAnalysisReport = BracketAnalysisReportSchema.parse(
        JSON.parse(readFileSync(join(reportsDir, file), 'utf8'))
      );
      const { typical, ceiling, spanMagnitude } = report.coordinates;
      const bandLabel = deriveBandLabel({
        officialBracket: report.verdict.officialBracket,
        typicalBracket: report.verdict.typicalBracket,
        ceilingBracket: report.verdict.ceilingBracket,
        bandLabel: report.verdict.bandLabel,
        typical,
        ceiling,
        hardFloor: report.rulesSummary.hardFloor,
      });
      records.push({
        id: report.id,
        deckName: report.deckName,
        commanders: report.commanders.map((c) => c.name),
        colorIdentity: report.rule0ColorIdentity ?? report.colorIdentity,
        officialBracket: report.verdict.officialBracket,
        officialBracketName: report.verdict.officialBracketName,
        typicalBracket: report.verdict.typicalBracket,
        ceilingBracket: report.verdict.ceilingBracket,
        bandLabel,
        runNumber: report.runNumber ?? 1,
        createdAt: report.createdAt,
        typical,
        ceiling,
        spanMagnitude,
        labels: {
          velocity: formatQualitativeRange(typical.velocity, ceiling.velocity),
          reliability: formatQualitativeRange(typical.reliability, ceiling.reliability),
          rudeness: formatQualitativeRange(typical.rudeness, ceiling.rudeness),
          typicalVelocity: scoreToQualitativeLabel(typical.velocity),
          typicalReliability: scoreToQualitativeLabel(typical.reliability),
          typicalRudeness: scoreToQualitativeLabel(typical.rudeness),
          ceilingVelocity: scoreToQualitativeLabel(ceiling.velocity),
          ceilingReliability: scoreToQualitativeLabel(ceiling.reliability),
          ceilingRudeness: scoreToQualitativeLabel(ceiling.rudeness),
          spread: spanToQualitativeLabel(spanMagnitude),
        },
        bracketColor: BRACKET_METADATA[report.verdict.officialBracket].color,
      });
    } catch (err) {
      console.warn(`Skipping ${file}: ${err instanceof Error ? err.message : 'invalid report JSON'}`);
    }
  }

  return records.sort((a, b) => a.officialBracket - b.officialBracket || a.deckName.localeCompare(b.deckName));
}

function buildStandaloneHtml(decks: DeckPlotRecord[], plotlyJs: string): string {
  const safePlotly = plotlyJs.replace(/<\/script>/gi, '<\\/script>');
  const safeDecks = JSON.stringify(decks).replace(/<\/script>/gi, '<\\/script>');
  const safeAnchors = JSON.stringify(BRACKET_GHOST_ANCHORS).replace(/<\/script>/gi, '<\\/script>');

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <link rel="icon" type="image/svg+xml" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='7' fill='%2316181C'/%3E%3Cpath d='M16 5L26 10.7v10.6L16 27 6 21.3V10.7L16 5z' fill='none' stroke='%23C89B54' stroke-width='2'/%3E%3Ccircle cx='12.5' cy='18' r='2.6' fill='%23C89B54'/%3E%3Cpolygon points='20.5,10 23.2,12.7 20.5,15.4 17.8,12.7' fill='%23D97742'/%3E%3C/svg%3E" />
  <title>Commander Deck Galaxy — All Decks 3D Comparison</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,500;9..144,600&family=JetBrains+Mono:wght@400;500;600&family=Plus+Jakarta+Sans:wght@400;500;600&display=swap" rel="stylesheet" />
  <style>
    :root {
      --bg: #0f1013;
      --surface: #16181c;
      --raised: #1d2026;
      --sunk: #111317;
      --ink: #ece6db;
      --secondary: #b9b1a3;
      --muted: #847d72;
      --border: rgba(236, 230, 219, 0.09);
      --border-strong: rgba(236, 230, 219, 0.18);
      --brass: #c89b54;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      min-height: 100vh;
      background: radial-gradient(circle at 18% 0%, #191a1e 0%, var(--bg) 60%);
      color: var(--ink);
      font-family: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif;
      font-size: 14.5px;
      line-height: 1.5;
    }
    .wrap {
      max-width: 1320px;
      margin: 0 auto;
      padding: 24px 20px 56px;
      display: flex;
      flex-direction: column;
      gap: 20px;
    }
    header {
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      gap: 16px;
      flex-wrap: wrap;
      border-bottom: 1px solid var(--border);
      padding-bottom: 14px;
    }
    .kicker {
      font-family: 'JetBrains Mono', monospace;
      font-size: 11px;
      letter-spacing: 0.14em;
      text-transform: uppercase;
      color: var(--brass);
      margin-bottom: 4px;
    }
    h1 {
      margin: 0;
      font-family: 'Fraunces', Georgia, serif;
      font-size: 28px;
      font-weight: 500;
      letter-spacing: -0.02em;
    }
    .subtitle {
      color: var(--secondary);
      font-size: 13px;
      margin-top: 4px;
    }
    .toolbar {
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
      align-items: center;
    }
    button {
      font: inherit;
      font-size: 12px;
      font-weight: 500;
      height: 32px;
      padding: 0 11px;
      border-radius: 6px;
      border: 1px solid var(--border-strong);
      background: var(--raised);
      color: var(--ink);
      cursor: pointer;
    }
    button:hover { background: #262a33; }
    button.active {
      background: rgba(200, 155, 84, 0.16);
      border-color: rgba(200, 155, 84, 0.55);
      color: #f0d29c;
    }
    .grid {
      display: grid;
      grid-template-columns: minmax(0, 1fr) 290px;
      gap: 18px;
      align-items: stretch;
    }
    .card {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 12px;
      padding: 16px;
    }
    #galaxy-plot {
      width: 100%;
      height: 560px;
      background: var(--sunk);
      border-radius: 8px;
      border: 1px solid var(--border);
    }
    .deck-list {
      display: flex;
      flex-direction: column;
      gap: 8px;
      max-height: 490px;
      overflow-y: auto;
      margin-top: 10px;
    }
    .deck-toggle {
      display: flex;
      align-items: flex-start;
      gap: 9px;
      padding: 9px 10px;
      background: var(--sunk);
      border: 1px solid var(--border);
      border-radius: 8px;
      cursor: pointer;
      font-size: 12.5px;
    }
    .deck-toggle input { margin-top: 3px; accent-color: var(--brass); }
    .dot {
      display: inline-block;
      width: 9px;
      height: 9px;
      border-radius: 50%;
      margin-right: 6px;
      vertical-align: middle;
    }
    .deck-meta {
      color: var(--muted);
      font-size: 11.5px;
      margin-top: 2px;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      font-size: 13px;
    }
    th, td {
      text-align: left;
      padding: 10px 12px;
      border-bottom: 1px solid var(--border);
    }
    th {
      font-family: 'JetBrains Mono', monospace;
      font-size: 11px;
      text-transform: uppercase;
      letter-spacing: 0.08em;
      color: var(--muted);
    }
    .mono { font-family: 'JetBrains Mono', monospace; font-size: 12px; }
    @media (max-width: 960px) {
      .grid { grid-template-columns: 1fr; }
      #galaxy-plot { height: 420px; }
    }
  </style>
</head>
<body>
  <div class="wrap">
    <header>
      <div>
        <div class="kicker">Multi-Deck 3D Comparison · Dec 14, 2026 Brackets</div>
        <h1>Commander Deck Galaxy</h1>
        <div class="subtitle" id="deck-count-label"></div>
      </div>
      <div class="toolbar">
        <button id="btn-color-mode" class="active" type="button">Color: By Deck</button>
        <button id="btn-vectors" class="active" type="button">Show Vectors</button>
        <button id="btn-anchors" class="active" type="button">B1–B5 Anchors</button>
        <button id="btn-hidden-scores" type="button">Reveal 0–12 Scores</button>
        <button id="cam-iso" class="active" type="button">Isometric</button>
        <button id="cam-vr" type="button">Vel × Rel</button>
        <button id="cam-vu" type="button">Vel × Rud</button>
      </div>
    </header>

    <div class="grid">
      <div class="card">
        <div id="galaxy-plot"></div>
      </div>
      <aside class="card">
        <div class="kicker">Analyzed Decks</div>
        <div style="display:flex;gap:6px;margin-top:6px;">
          <button id="btn-select-all" type="button" style="flex:1;">Select All</button>
          <button id="btn-clear-all" type="button" style="flex:1;">Clear</button>
        </div>
        <div class="deck-list" id="deck-list"></div>
      </aside>
    </div>

    <div class="card" style="overflow-x:auto;">
      <div class="kicker" style="margin-bottom:10px;">Deck Comparison Matrix</div>
      <table>
        <thead>
          <tr>
            <th>Deck</th>
            <th>Commander(s)</th>
            <th>Bracket</th>
            <th>Velocity</th>
            <th>Reliability</th>
            <th>Rudeness</th>
            <th>Spread</th>
          </tr>
        </thead>
        <tbody id="matrix-body"></tbody>
      </table>
    </div>
  </div>

  <script>${safePlotly}</script>
  <script>
    const DECKS = ${safeDecks};
    const ANCHORS = ${safeAnchors};
    const AXIS_MAX = ${AXIS_MAX};
    const TICK_VALS = ${JSON.stringify(AXIS_TICK_VALS)};
    const TICK_TEXT = ${JSON.stringify(AXIS_TICK_TEXT)};
    const DECK_PALETTE = [
      '#E0A458', '#56B8A2', '#E06D53', '#6EA4D8', '#A6C46A',
      '#D989B5', '#D9C064', '#72C2C7', '#E38A5C', '#9BB574'
    ];

    const state = {
      selected: new Set(DECKS.map(d => d.id)),
      colorBy: 'deck', // 'deck' | 'bracket'
      showVectors: true,
      showAnchors: true,
      revealScores: false,
      camera: { x: 1.55, y: -1.65, z: 1.1 }
    };

    function deckColor(deck, idx) {
      return state.colorBy === 'bracket'
        ? deck.bracketColor
        : DECK_PALETTE[idx % DECK_PALETTE.length];
    }

    function fmtAxis(deck, axis) {
      if (state.revealScores) {
        return deck.typical[axis].toFixed(1) + ' → ' + deck.ceiling[axis].toFixed(1);
      }
      return deck.labels[axis];
    }

    function renderList() {
      const listEl = document.getElementById('deck-list');
      listEl.innerHTML = '';
      DECKS.forEach((d, idx) => {
        const col = deckColor(d, idx);
        const label = document.createElement('label');
        label.className = 'deck-toggle';
        const cb = document.createElement('input');
        cb.type = 'checkbox';
        cb.checked = state.selected.has(d.id);
        cb.addEventListener('change', () => {
          if (cb.checked) state.selected.add(d.id);
          else state.selected.delete(d.id);
          renderAll();
        });
        const info = document.createElement('div');
        info.innerHTML =
          '<div><span class="dot" style="background:' + col + '"></span><strong>' + d.deckName + '</strong></div>' +
          '<div class="deck-meta">B' + d.officialBracket + ' ' + d.officialBracketName +
          ' (' + d.bandLabel + ')</div>';
        label.appendChild(cb);
        label.appendChild(info);
        listEl.appendChild(label);
      });
    }

    function renderTable() {
      const tbody = document.getElementById('matrix-body');
      tbody.innerHTML = '';
      DECKS.filter(d => state.selected.has(d.id)).forEach((d, idx) => {
        const origIdx = DECKS.findIndex(x => x.id === d.id);
        const col = deckColor(d, origIdx);
        const tr = document.createElement('tr');
        tr.innerHTML =
          '<td><span class="dot" style="background:' + col + '"></span><strong>' + d.deckName + '</strong></td>' +
          '<td>' + (d.commanders.join(' / ') || '—') + '</td>' +
          '<td class="mono">B' + d.officialBracket + ' · ' + d.bandLabel + '</td>' +
          '<td class="mono">' + fmtAxis(d, 'velocity') + '</td>' +
          '<td class="mono">' + fmtAxis(d, 'reliability') + '</td>' +
          '<td class="mono">' + fmtAxis(d, 'rudeness') + '</td>' +
          '<td class="mono">' + (state.revealScores ? d.spanMagnitude.toFixed(2) : d.labels.spread) + '</td>';
        tbody.appendChild(tr);
      });
    }

    function renderPlot() {
      const traces = [];
      if (state.showAnchors) {
        traces.push({
          type: 'scatter3d',
          mode: 'markers+text',
          name: 'Bracket 1–5 Anchors',
          x: ANCHORS.map(a => a.velocity),
          y: ANCHORS.map(a => a.reliability),
          z: ANCHORS.map(a => a.rudeness),
          text: ANCHORS.map(a => 'B' + a.bracket),
          hovertext: ANCHORS.map(a =>
            state.revealScores
              ? a.label + '<br>V: ' + a.velocity + ' · Rel: ' + a.reliability + ' · Rud: ' + a.rudeness
              : a.label + ' Reference Anchor'
          ),
          hoverinfo: 'text',
          textposition: 'top center',
          textfont: { color: 'rgba(236,230,219,0.45)', size: 10, family: 'JetBrains Mono, monospace' },
          opacity: 0.34,
          marker: { size: 7, color: ANCHORS.map(a => a.color) },
          showlegend: true
        });
      }

      DECKS.forEach((d, idx) => {
        if (!state.selected.has(d.id)) return;
        const col = deckColor(d, idx);
        const tHover = state.revealScores
          ? '<b>' + d.deckName + ' (Typical)</b><br>B' + d.officialBracket + ' ' + d.officialBracketName +
            '<br>V: ' + d.typical.velocity.toFixed(1) + ' · Rel: ' + d.typical.reliability.toFixed(1) + ' · Rud: ' + d.typical.rudeness.toFixed(1)
          : '<b>' + d.deckName + ' (Typical)</b><br>B' + d.officialBracket + ' ' + d.officialBracketName +
            '<br>Velocity: ' + d.labels.typicalVelocity + '<br>Reliability: ' + d.labels.typicalReliability + '<br>Rudeness: ' + d.labels.typicalRudeness;

        const cHover = state.revealScores
          ? '<b>' + d.deckName + ' (Ceiling)</b><br>V: ' + d.ceiling.velocity.toFixed(1) + ' · Rel: ' + d.ceiling.reliability.toFixed(1) + ' · Rud: ' + d.ceiling.rudeness.toFixed(1)
          : '<b>' + d.deckName + ' (Ceiling)</b><br>Velocity: ' + d.labels.ceilingVelocity + '<br>Reliability: ' + d.labels.ceilingReliability + '<br>Rudeness: ' + d.labels.ceilingRudeness;

        if (state.showVectors) {
          traces.push({
            type: 'scatter3d',
            mode: 'lines',
            name: d.deckName + ' (vector)',
            x: [d.typical.velocity, d.ceiling.velocity],
            y: [d.typical.reliability, d.ceiling.reliability],
            z: [d.typical.rudeness, d.ceiling.rudeness],
            line: { color: col, width: 5 },
            hoverinfo: 'skip',
            showlegend: false
          });
          traces.push({
            type: 'scatter3d',
            mode: 'markers',
            name: d.deckName + ' (ceiling)',
            x: [d.ceiling.velocity],
            y: [d.ceiling.reliability],
            z: [d.ceiling.rudeness],
            hovertext: [cHover],
            hoverinfo: 'text',
            marker: { size: 7, symbol: 'diamond', color: col, line: { width: 1.5, color: '#0f1013' } },
            showlegend: false
          });
        }

        traces.push({
          type: 'scatter3d',
          mode: 'markers+text',
          name: d.deckName,
          x: [d.typical.velocity],
          y: [d.typical.reliability],
          z: [d.typical.rudeness],
          text: [d.deckName],
          hovertext: [tHover],
          hoverinfo: 'text',
          textposition: 'bottom center',
          textfont: { color: '#ece6db', size: 11 },
          marker: { size: 9, symbol: 'circle', color: col, line: { width: 2, color: '#0f1013' } },
          showlegend: true
        });
      });

      const axisCommon = {
        range: [0, AXIS_MAX],
        tickvals: state.revealScores ? [0, 2, 4, 6, 8, 10, 12] : TICK_VALS,
        ticktext: state.revealScores ? ['0', '2', '4', '6', '8', '10', '12'] : TICK_TEXT,
        backgroundcolor: 'rgba(22,24,28,0.75)',
        showbackground: true,
        gridcolor: 'rgba(236,230,219,0.08)',
        tickfont: { color: '#847d72', size: 10, family: 'JetBrains Mono, monospace' }
      };

      const layout = {
        paper_bgcolor: 'rgba(0,0,0,0)',
        plot_bgcolor: 'rgba(0,0,0,0)',
        margin: { l: 0, r: 0, b: 36, t: 8 },
        legend: {
          orientation: 'h',
          x: 0.5,
          xanchor: 'center',
          y: -0.02,
          yanchor: 'top',
          font: { color: '#b9b1a3', size: 11 }
        },
        scene: {
          bgcolor: 'rgba(0,0,0,0)',
          aspectmode: 'cube',
          camera: { eye: state.camera },
          xaxis: { ...axisCommon, title: { text: 'Velocity (Speed)', font: { color: '#D97742' } } },
          yaxis: { ...axisCommon, title: { text: 'Reliability', font: { color: '#3D9984' } } },
          zaxis: { ...axisCommon, title: { text: 'Rudeness', font: { color: '#C94F4F' } } }
        }
      };

      Plotly.react('galaxy-plot', traces, layout, { responsive: true, displaylogo: false });
    }

    function renderAll() {
      document.getElementById('deck-count-label').textContent =
        'Plotting ' + state.selected.size + ' of ' + DECKS.length + ' saved Commander deck(s) on the 3D Velocity / Reliability / Rudeness space.';
      renderList();
      renderTable();
      renderPlot();
    }

    document.getElementById('btn-color-mode').addEventListener('click', (e) => {
      state.colorBy = state.colorBy === 'deck' ? 'bracket' : 'deck';
      e.target.textContent = state.colorBy === 'deck' ? 'Color: By Deck' : 'Color: By Bracket';
      renderAll();
    });
    document.getElementById('btn-vectors').addEventListener('click', (e) => {
      state.showVectors = !state.showVectors;
      e.target.classList.toggle('active', state.showVectors);
      renderPlot();
    });
    document.getElementById('btn-anchors').addEventListener('click', (e) => {
      state.showAnchors = !state.showAnchors;
      e.target.classList.toggle('active', state.showAnchors);
      renderPlot();
    });
    document.getElementById('btn-hidden-scores').addEventListener('click', (e) => {
      state.revealScores = !state.revealScores;
      e.target.classList.toggle('active', state.revealScores);
      e.target.textContent = state.revealScores ? 'Hide 0–12 Scores' : 'Reveal 0–12 Scores';
      renderAll();
    });
    document.getElementById('btn-select-all').addEventListener('click', () => {
      state.selected = new Set(DECKS.map(d => d.id));
      renderAll();
    });
    document.getElementById('btn-clear-all').addEventListener('click', () => {
      state.selected.clear();
      renderAll();
    });

    const camBtns = {
      'cam-iso': { x: 1.55, y: -1.65, z: 1.1 },
      'cam-vr': { x: 0.01, y: 0.01, z: 2.35 },
      'cam-vu': { x: 0.01, y: -2.4, z: 0.1 }
    };
    Object.entries(camBtns).forEach(([id, eye]) => {
      document.getElementById(id).addEventListener('click', () => {
        state.camera = eye;
        Object.keys(camBtns).forEach(k => document.getElementById(k).classList.toggle('active', k === id));
        Plotly.relayout('galaxy-plot', { 'scene.camera': { eye } });
      });
    });

    renderAll();
  </script>
</body>
</html>`;
}

function main() {
  const reportsDir = resolve(getArg('--dir') ?? 'public/reports');
  const outPath = resolve(getArg('--out') ?? 'tools/deck-galaxy.html');
  const publicMirror = resolve('public/deck-galaxy.html');

  const decks = loadAllDecks(reportsDir);
  const plotlyBundlePath = resolve('node_modules/plotly.js-gl3d-dist-min/plotly-gl3d.min.js');
  if (!existsSync(plotlyBundlePath)) {
    console.error(`Missing Plotly bundle at ${plotlyBundlePath}. Run npm install first.`);
    process.exit(1);
  }
  const plotlyJs = readFileSync(plotlyBundlePath, 'utf8');
  const html = buildStandaloneHtml(decks, plotlyJs);

  mkdirSync(dirname(outPath), { recursive: true });
  writeFileSync(outPath, html, 'utf8');
  mkdirSync(dirname(publicMirror), { recursive: true });
  writeFileSync(publicMirror, html, 'utf8');

  console.log(`Plotted ${decks.length} analyzed deck(s) onto a single interactive 3D graph:`);
  console.log(`- Standalone tool: ${outPath}`);
  console.log(`- Dashboard route: ${publicMirror} (/deck-galaxy.html)`);
}

main();
