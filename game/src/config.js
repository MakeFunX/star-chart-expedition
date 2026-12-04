// Star Chart Expedition — tuning numbers and colours in one place.
// The playfield is a fixed 1280x720 logical area: a star map on the left 940 px and a
// command panel on the right 340 px. The renderer scales it to the window.
export const FIELD = { width: 1280, height: 720 };
export const MAP = { x: 0, y: 0, width: 940, height: 720 };
export const PANEL = { x: 940, width: 340 };
export const WORLD = { width: 3800, height: 2600 };
export const STEP = 1 / 60;

export const SHIP = {
  accel: 300,
  maxSpeed: 235,
  turnBoost: 1.25,
  fuelDrainBase: 1.3, // per second while thrusting
  fuelDrainSpeed: 0.009, // extra per second per px/s of speed
  slingshotFuel: 17,
  slingshotCooldown: 6,
  gravityPull: 120,
};

export const ROVER = { speed: 205, radius: 16 };

export const PALETTE = {
  backdrop: '#8ec9f2',
  skyTop: '#bfe6ff',
  skyBottom: '#eaf7ff',
  grid: 'rgba(70,130,190,0.16)',
  star: 'rgba(255,255,255,0.9)',
  panel: '#ffffff',
  panelEdge: '#2b5ea7',
  ink: '#12284d',
  muted: '#4a648c',
  fuel: '#1fae54',
  fuelLow: '#e5534b',
  shield: '#2b7fe0',
  shieldLow: '#e5534b',
  ore: '#e08a1e',
  ice: '#19a7c9',
  sample: '#8a4fd3',
  gold: '#f2b01e',
  danger: '#d92b2b',
  banner: '#c62828',
  highlight: '#fff3a6',
  ring: 'rgba(43,94,167,0.55)',
  arc: '#ff7a1a',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
export const BEST_KEY = 'star-chart-expedition.best-cores';
