// Lantern Deep — shared constants: board geometry, the three depths, palette.
export const W = 1280, H = 720;
export const BOARD = { x: 36, y: 92, w: 872, h: 592 };
export const PANEL = { x: 932, y: 92, w: 312, h: 592 };
export const DEPTHS = [
  { name: 'Depth I — The Drowned Hedge', cols: 19, rows: 13, wisps: 2, loops: 7, wispSpeed: 0.62 },
  { name: 'Depth II — The Sunken Cloister', cols: 23, rows: 15, wisps: 3, loops: 9, wispSpeed: 0.78 },
  { name: 'Depth III — The Lantern Vault', cols: 27, rows: 17, wisps: 4, loops: 11, wispSpeed: 0.94 },
];
export const SHARDS_PER_DEPTH = 3;
export const WISP_PENALTY_SECONDS = 8;
export const GUIDE_COST_SECONDS = 3;
export const COLORS = {
  ink: '#eaf6f2', dim: '#9fc4bd', faint: '#5d857e',
  gold: '#ffcf6b', goldDeep: '#e09a2b', ember: '#ff8a5c',
  teal: '#2dd4bf', deep: '#0a2231', panel: '#0d2a3a',
  wall: '#1d5c63', wallTop: '#2b7f7a', floor: '#12394a', floorLit: '#1a4f5e',
  wisp: '#c4b5fd', danger: '#fb7185',
};
export const DIRS = [
  { dx: 0, dy: -1, name: 'north' }, { dx: 1, dy: 0, name: 'east' },
  { dx: 0, dy: 1, name: 'south' }, { dx: -1, dy: 0, name: 'west' },
];
