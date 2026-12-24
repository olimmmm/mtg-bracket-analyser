declare module 'plotly.js-gl3d-dist-min' {
  export interface PlotlyTrace {
    type?: string;
    mode?: string;
    name?: string;
    x?: number[];
    y?: number[];
    z?: number[];
    text?: string[];
    hovertext?: string[];
    hoverinfo?: string;
    hovertemplate?: string;
    textposition?: string;
    textfont?: Record<string, unknown>;
    marker?: Record<string, unknown>;
    line?: Record<string, unknown>;
    showlegend?: boolean;
    opacity?: number;
  }

  export interface PlotlyCamera {
    eye?: { x: number; y: number; z: number };
    center?: { x: number; y: number; z: number };
    up?: { x: number; y: number; z: number };
  }

  export interface PlotlyLayout {
    [key: string]: unknown;
  }

  export interface PlotlyConfig {
    responsive?: boolean;
    displaylogo?: boolean;
    modeBarButtonsToRemove?: string[];
    displayModeBar?: boolean | 'hover';
    [key: string]: unknown;
  }

  const Plotly: {
    react: (
      root: HTMLElement | string,
      data: PlotlyTrace[],
      layout?: PlotlyLayout,
      config?: PlotlyConfig
    ) => Promise<HTMLElement>;
    newPlot: (
      root: HTMLElement | string,
      data: PlotlyTrace[],
      layout?: PlotlyLayout,
      config?: PlotlyConfig
    ) => Promise<HTMLElement>;
    purge: (root: HTMLElement | string) => void;
    relayout: (root: HTMLElement | string, update: Record<string, unknown>) => Promise<HTMLElement>;
    toImage: (
      root: HTMLElement | string,
      opts?: { format?: 'png' | 'jpeg' | 'webp' | 'svg'; width?: number; height?: number; scale?: number }
    ) => Promise<string>;
    Plots: {
      resize: (root: HTMLElement | string) => void;
    };
  };

  export default Plotly;
}
