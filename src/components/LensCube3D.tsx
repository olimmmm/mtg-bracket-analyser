import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import Plotly, { type PlotlyCamera, type PlotlyTrace } from 'plotly.js-gl3d-dist-min';
import { BRACKET_GHOST_ANCHORS } from '../config/bracket-guidelines.ts';
import {
  AXIS_MAX,
  AXIS_TICK_TEXT,
  AXIS_TICK_VALS,
  computeDivergingAxis,
  formatQualitativeRange,
  getBracketAnchor,
  scoreToQualitativeLabel,
  spanToQualitativeLabel,
} from '../core/scale.ts';
import type { BracketAnalysisReport } from '../core/types.ts';

const CAMERA_PRESETS: Array<{ id: string; label: string; eye: { x: number; y: number; z: number } }> = [
  { id: 'iso', label: 'Isometric', eye: { x: 1.55, y: -1.65, z: 1.1 } },
  { id: 'vel-rel', label: 'Velocity × Reliability', eye: { x: 0.01, y: 0.01, z: 2.35 } },
  { id: 'vel-rud', label: 'Velocity × Rudeness', eye: { x: 0.01, y: -2.4, z: 0.1 } },
  { id: 'rel-rud', label: 'Reliability × Rudeness', eye: { x: 2.4, y: 0.01, z: 0.1 } },
];

export interface LensCubeHandle {
  captureLightSnapshot: () => Promise<string | null>;
}

function buildTraces(
  report: BracketAnalysisReport,
  showAnchors: boolean,
  theme: 'dark' | 'light'
): PlotlyTrace[] {
  const { typical, ceiling, spanMagnitude } = report.coordinates;
  const spanLabel = spanToQualitativeLabel(spanMagnitude);
  const traces: PlotlyTrace[] = [];
  const isLight = theme === 'light';

  if (showAnchors) {
    traces.push({
      type: 'scatter3d',
      mode: 'markers+text',
      name: 'Bracket 1–5 Anchors',
      x: BRACKET_GHOST_ANCHORS.map((a) => a.velocity),
      y: BRACKET_GHOST_ANCHORS.map((a) => a.reliability),
      z: BRACKET_GHOST_ANCHORS.map((a) => a.rudeness),
      text: BRACKET_GHOST_ANCHORS.map((a) => `B${a.bracket}`),
      hovertext: BRACKET_GHOST_ANCHORS.map((a) => `${a.label} Reference Anchor`),
      hoverinfo: 'text',
      textposition: 'top center',
      textfont: {
        color: isLight ? 'rgba(35, 38, 45, 0.65)' : 'rgba(236, 230, 219, 0.5)',
        size: 11,
        family: 'JetBrains Mono, monospace',
      },
      opacity: isLight ? 0.5 : 0.36,
      marker: {
        size: 8,
        symbol: 'circle',
        color: BRACKET_GHOST_ANCHORS.map((a) => a.color),
        line: { width: 1, color: isLight ? 'rgba(20, 22, 26, 0.35)' : 'rgba(236, 230, 219, 0.35)' },
      },
      showlegend: true,
    });
  }

  traces.push({
    type: 'scatter3d',
    mode: 'lines',
    name: 'Floor → Ceiling Vector',
    x: [typical.velocity, ceiling.velocity],
    y: [typical.reliability, ceiling.reliability],
    z: [typical.rudeness, ceiling.rudeness],
    hoverinfo: 'text',
    hovertext: [`Spread: ${spanLabel}`, `Spread: ${spanLabel}`],
    line: {
      color: isLight ? '#A8792A' : '#C89B54',
      width: 7,
    },
    showlegend: true,
  });

  traces.push({
    type: 'scatter3d',
    mode: 'markers+text',
    name: 'Typical Game',
    x: [typical.velocity],
    y: [typical.reliability],
    z: [typical.rudeness],
    text: ['Typical'],
    hoverinfo: 'text',
    hovertext: [
      `<b>Typical Game</b><br>Velocity: ${scoreToQualitativeLabel(typical.velocity)}<br>Reliability: ${scoreToQualitativeLabel(typical.reliability)}<br>Rudeness: ${scoreToQualitativeLabel(typical.rudeness)}`,
    ],
    textposition: 'bottom center',
    textfont: {
      color: isLight ? '#181A1F' : '#ECE6DB',
      size: 12,
      family: 'Plus Jakarta Sans, sans-serif',
    },
    marker: {
      size: 10,
      symbol: 'circle',
      color: isLight ? '#A8792A' : '#C89B54',
      line: { width: 2, color: isLight ? '#FFFFFF' : '#0F1013' },
    },
    showlegend: true,
  });

  traces.push({
    type: 'scatter3d',
    mode: 'markers+text',
    name: 'Ceiling (Nut Draw)',
    x: [ceiling.velocity],
    y: [ceiling.reliability],
    z: [ceiling.rudeness],
    text: ['Ceiling'],
    hoverinfo: 'text',
    hovertext: [
      `<b>Ceiling (Nut Draw)</b><br>Velocity: ${scoreToQualitativeLabel(ceiling.velocity)}<br>Reliability: ${scoreToQualitativeLabel(ceiling.reliability)}<br>Rudeness: ${scoreToQualitativeLabel(ceiling.rudeness)}`,
    ],
    textposition: 'top center',
    textfont: {
      color: isLight ? '#9E4212' : '#F3B692',
      size: 12,
      family: 'Plus Jakarta Sans, sans-serif',
    },
    marker: {
      size: 9,
      symbol: 'diamond',
      color: '#D97742',
      line: { width: 2, color: isLight ? '#FFFFFF' : '#0F1013' },
    },
    showlegend: true,
  });

  return traces;
}

function buildLayout(eye: { x: number; y: number; z: number }, theme: 'dark' | 'light') {
  const isLight = theme === 'light';
  const axisCommon = {
    range: [0, AXIS_MAX],
    tickvals: AXIS_TICK_VALS,
    ticktext: AXIS_TICK_TEXT,
    backgroundcolor: isLight ? 'rgba(246, 244, 239, 0.92)' : 'rgba(22, 24, 28, 0.72)',
    showbackground: true,
    gridcolor: isLight ? 'rgba(24, 26, 31, 0.14)' : 'rgba(236, 230, 219, 0.08)',
    zerolinecolor: isLight ? 'rgba(24, 26, 31, 0.25)' : 'rgba(236, 230, 219, 0.2)',
    tickfont: {
      color: isLight ? '#4E525C' : '#847D72',
      size: 10,
      family: 'JetBrains Mono, monospace',
    },
    titlefont: { size: 12, family: 'Plus Jakarta Sans, sans-serif' },
  };

  return {
    paper_bgcolor: isLight ? '#FFFFFF' : 'rgba(0,0,0,0)',
    plot_bgcolor: isLight ? '#FFFFFF' : 'rgba(0,0,0,0)',
    margin: { l: 0, r: 0, b: 38, t: 8 },
    showlegend: true,
    legend: {
      orientation: 'h',
      x: 0.5,
      xanchor: 'center',
      y: -0.02,
      yanchor: 'top',
      font: {
        color: isLight ? '#2D3038' : '#B9B1A3',
        size: 11,
        family: 'Plus Jakarta Sans, sans-serif',
      },
      bgcolor: isLight ? 'rgba(255, 255, 255, 0.9)' : 'rgba(17, 19, 23, 0.78)',
    },
    scene: {
      bgcolor: isLight ? '#FFFFFF' : 'rgba(0,0,0,0)',
      aspectmode: 'cube',
      camera: { eye } as PlotlyCamera,
      xaxis: { ...axisCommon, title: { text: 'Velocity (Speed)', font: { color: isLight ? '#B8541E' : '#D97742' } } },
      yaxis: { ...axisCommon, title: { text: 'Reliability', font: { color: isLight ? '#247563' : '#3D9984' } } },
      zaxis: { ...axisCommon, title: { text: 'Rudeness', font: { color: isLight ? '#A93232' : '#C94F4F' } } },
    },
  };
}

export const LensCube3D = forwardRef<LensCubeHandle, { report: BracketAnalysisReport }>(
  function LensCube3D({ report }, ref) {
    const plotRef = useRef<HTMLDivElement>(null);
    const [showAnchors, setShowAnchors] = useState(true);
    const [activePreset, setActivePreset] = useState('iso');
    const [printImgUrl, setPrintImgUrl] = useState<string | null>(null);
    const { typical, ceiling, spanMagnitude } = report.coordinates;
    const spanLabel = spanToQualitativeLabel(spanMagnitude);

    useImperativeHandle(ref, () => ({
      captureLightSnapshot: async () => {
        const container = document.createElement('div');
        container.style.position = 'fixed';
        container.style.left = '-9999px';
        container.style.top = '0';
        container.style.width = '840px';
        container.style.height = '540px';
        document.body.appendChild(container);
        try {
          const preset = CAMERA_PRESETS.find((p) => p.id === activePreset) ?? CAMERA_PRESETS[0];
          const traces = buildTraces(report, showAnchors, 'light');
          const layout = buildLayout(preset.eye, 'light');
          const renderPromise = (async () => {
            await Plotly.newPlot(container, traces, layout, { displayModeBar: false, responsive: false });
            return await Plotly.toImage(container, { format: 'png', width: 840, height: 540, scale: 2 });
          })();
          const timeoutPromise = new Promise<null>((resolve) => setTimeout(() => resolve(null), 3500));
          const dataUrl = await Promise.race([renderPromise, timeoutPromise]);
          if (dataUrl) setPrintImgUrl(dataUrl);
          return dataUrl;
        } catch {
          return null;
        } finally {
          try {
            Plotly.purge(container);
          } catch {
            // ignore
          }
          if (container.parentNode) container.parentNode.removeChild(container);
        }
      },
    }));

    useEffect(() => {
      const el = plotRef.current;
      if (!el) return;

      const preset = CAMERA_PRESETS.find((p) => p.id === activePreset) ?? CAMERA_PRESETS[0];
      const traces = buildTraces(report, showAnchors, 'dark');
      const layout = buildLayout(preset.eye, 'dark');

      void Plotly.react(el, traces, layout, {
        responsive: true,
        displaylogo: false,
        displayModeBar: 'hover',
        modeBarButtonsToRemove: ['toImage', 'resetCameraLastSave3d'],
      });

      const resizeObserver = new ResizeObserver(() => {
        if (plotRef.current) {
          Plotly.Plots.resize(plotRef.current);
        }
      });
      resizeObserver.observe(el);

      return () => {
        resizeObserver.disconnect();
      };
    }, [report, showAnchors, activePreset]);

    useEffect(() => {
      return () => {
        if (plotRef.current) {
          Plotly.purge(plotRef.current);
        }
      };
    }, []);

    const handlePreset = (id: string) => {
      setActivePreset(id);
      const el = plotRef.current;
      const preset = CAMERA_PRESETS.find((p) => p.id === id);
      if (el && preset) {
        void Plotly.relayout(el, { 'scene.camera': { eye: preset.eye } });
      }
    };

    return (
      <section className="section-surface" aria-label="Interactive 3D Lens Map">
        <div className="section-header">
          <div>
            <div className="section-kicker">Spatial Profile · Typical → Ceiling</div>
            <h2 className="section-title">Interactive 3D Lens Map</h2>
          </div>

          <div className="cube-toolbar">
            {CAMERA_PRESETS.map((p) => (
              <button
                key={p.id}
                id={`cube-preset-${p.id}`}
                type="button"
                className={`btn btn-sm ${activePreset === p.id ? 'btn-active' : 'btn-ghost'}`}
                onClick={() => handlePreset(p.id)}
              >
                {p.label}
              </button>
            ))}
            <button
              id="cube-toggle-anchors"
              type="button"
              className={`btn btn-sm ${showAnchors ? 'btn-active' : 'btn-ghost'}`}
              onClick={() => setShowAnchors((prev) => !prev)}
            >
              {showAnchors ? 'Hide B1–B5 Anchors' : 'Show B1–B5 Anchors'}
            </button>
          </div>
        </div>

        <div className="cube-layout">
          <div className="cube-canvas-wrap">
            <div ref={plotRef} className="cube-plot" id="plotly-lens-cube" />
            {printImgUrl && (
              <img
                src={printImgUrl}
                alt="3D Lens Map showing Typical to Ceiling profile and Bracket 1–5 reference anchors"
                className="print-only-cube-img"
              />
            )}
          </div>

          <div className="cube-sidebar">
            {(() => {
              const bracketNum = report.verdict.officialBracket;
              const anchor = getBracketAnchor(bracketNum);
              const divergingRows = [
                {
                  id: 'vel',
                  label: 'Velocity',
                  t: typical.velocity,
                  c: ceiling.velocity,
                  anchor: anchor.velocity,
                  color: 'var(--axis-velocity)',
                  hex: '#D97742',
                },
                {
                  id: 'rel',
                  label: 'Reliability',
                  t: typical.reliability,
                  c: ceiling.reliability,
                  anchor: anchor.reliability,
                  color: 'var(--axis-reliability)',
                  hex: '#4A9E8B',
                },
                {
                  id: 'rud',
                  label: 'Rudeness',
                  t: typical.rudeness,
                  c: ceiling.rudeness,
                  anchor: anchor.rudeness,
                  color: 'var(--axis-rudeness)',
                  hex: '#C94F4F',
                },
              ];

              return (
                <div className="coord-box">
                  <div className="diverging-header">
                    <div className="sub-heading" style={{ marginBottom: 0 }}>
                      Typical → Ceiling Profile
                    </div>
                    <div className="diverging-subtitle">Relative to Typical B{bracketNum}</div>
                  </div>

                  <div className="diverging-scale-labels" aria-hidden="true">
                    <span>Below B{bracketNum}</span>
                    <span className="diverging-scale-center">B{bracketNum} Avg</span>
                    <span>Above B{bracketNum}</span>
                  </div>

                  <div className="diverging-rows">
                    <div className="diverging-normal-zone" aria-hidden="true" />
                    <div className="diverging-centerline" aria-hidden="true" />
                    {divergingRows.map((row) => {
                      const div = computeDivergingAxis(row.t, row.c, row.anchor);
                      const leftPct = div.typicalPos * 100;
                      const rightPct = div.ceilingPos * 100;
                      const hasSpan = rightPct - leftPct >= 0.8;
                      const hasLowOverflow = div.typicalOverflow === 'low' || div.ceilingOverflow === 'low';
                      const hasHighOverflow = div.typicalOverflow === 'high' || div.ceilingOverflow === 'high';
                      const gradId = `comet-${row.id}-${bracketNum}`;

                      return (
                        <div key={row.label} className="diverging-row">
                          <div className="coord-row">
                            <span className="coord-axis-label" style={{ color: row.color, fontWeight: 600 }}>
                              <span className="axis-dot" style={{ background: row.color }} />
                              {row.label}
                            </span>
                            <span className="coord-vals">{formatQualitativeRange(row.t, row.c)}</span>
                          </div>
                          <div className="diverging-track-wrap">
                            {hasLowOverflow && (
                              <span
                                className="diverging-overflow diverging-overflow-low"
                                style={{ color: row.color }}
                                title={`Below the local B${bracketNum} comparison window`}
                                aria-label={`Below B${bracketNum} window`}
                              >
                                ‹
                              </span>
                            )}
                            <div className="diverging-track">
                              <div className="diverging-track-zone" aria-hidden="true" />
                              <div className="diverging-center-tick" aria-hidden="true" />
                              {hasSpan && (
                                <svg
                                  className="diverging-comet-svg"
                                  viewBox="0 0 100 12"
                                  preserveAspectRatio="none"
                                  aria-hidden="true"
                                >
                                  <defs>
                                    <linearGradient
                                      id={gradId}
                                      gradientUnits="userSpaceOnUse"
                                      x1={leftPct}
                                      y1="6"
                                      x2={rightPct}
                                      y2="6"
                                    >
                                      <stop offset="0%" stopColor={row.hex} stopOpacity="0.78" />
                                      <stop offset="100%" stopColor={row.hex} stopOpacity="0.14" />
                                    </linearGradient>
                                  </defs>
                                  <polygon
                                    points={`${leftPct},1.6 ${rightPct},5.0 ${rightPct},7.0 ${leftPct},10.4`}
                                    fill={`url(#${gradId})`}
                                  />
                                </svg>
                              )}
                              <div
                                className="diverging-diamond"
                                style={{ left: `${rightPct}%`, borderColor: row.color }}
                                title={`Ceiling: ${scoreToQualitativeLabel(row.c)}`}
                              />
                              <div
                                className="diverging-dot"
                                style={{ left: `${leftPct}%`, background: row.color }}
                                title={`Typical: ${scoreToQualitativeLabel(row.t)}`}
                              />
                            </div>
                            {hasHighOverflow && (
                              <span
                                className="diverging-overflow diverging-overflow-high"
                                style={{ color: row.color }}
                                title={`Above the local B${bracketNum} comparison window`}
                                aria-label={`Above B${bracketNum} window`}
                              >
                                ›
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <div className="span-metric">
                    <div className="kv-label">Ceiling Spike</div>
                    <div className="span-number" style={{ fontSize: '17px' }}>
                      {spanLabel}
                    </div>
                    <div className="muted" style={{ fontSize: '12px', marginTop: '4px' }}>
                      Shorter vectors reflect tighter cohesion; longer vectors flag wider game-to-game swings.
                    </div>
                  </div>
                </div>
              );
            })()}

            <div className="coord-box">
              <div className="sub-heading" style={{ marginBottom: 0 }}>
                Bracket Reference Anchors
              </div>
              <div className="anchor-legend">
                {BRACKET_GHOST_ANCHORS.map((a) => (
                  <div key={a.bracket} className="anchor-legend-item">
                    <span className="anchor-dot-wrap">
                      <span className="axis-dot" style={{ background: a.color, opacity: 0.78 }} />
                      {a.label}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>
    );
  }
);
