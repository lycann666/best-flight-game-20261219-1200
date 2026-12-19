// Emberline Skies — shared constants, palette and small math helpers.
// One job: every number and colour the rest of the game agrees on.

export const VIEW = { width: 1280, height: 720, focal: 760, horizonBase: 300 };

export const PALETTE = {
  skyTop: '#2e4a7d', skyMid: '#7d9cc4', skyGlow: '#f6c177', sunCore: '#fff3d6',
  seaDeep: '#1d5f7a', seaShine: '#7fc4c9', sand: '#e8d29a',
  fieldGreens: ['#7fae4c', '#67963e', '#93bc57', '#5c8a3a', '#a8c46a'],
  fieldDry: ['#d9b45f', '#c99e4a', '#e3c878', '#b98a3e'],
  fieldPlough: ['#8a6242', '#755234', '#966f4a'],
  river: '#3f8fb5', riverBank: '#cfe3c0',
  mountainFar: '#6d7fa8', mountainNear: '#4c5f7e', snow: '#f4f7fb',
  treeDark: '#2f5d33', treeLight: '#4c7d3f', trunk: '#5d4230',
  roofRed: '#b0513c', roofSlate: '#5a6472', wallCream: '#efe3c8', wallWhite: '#f7f3e8',
  runwayAsphalt: '#3c4048', runwayEdge: '#f2f2ea', thresholdGreen: '#39d353', thresholdRed: '#e5484d',
  ringGold: '#ffc93c', ringGlow: 'rgba(255,201,60,0.35)', ringDone: '#7ee787',
  planeBody: '#e8eef4', planeAccent: '#e4572e', planeStripe: '#1d4e6b', canopy: '#20303e',
  hudInk: '#f4f8ff', hudDim: 'rgba(220,232,248,0.75)', panel: 'rgba(10,16,28,0.72)',
  panelEdge: 'rgba(150,190,230,0.45)', warn: '#ffb020', danger: '#ff5a4e', good: '#7ee787',
};

export const FLIGHT = {
  stallSpeedKt: 52, maxSpeedKt: 185, cruiseThrottle: 0.62,
  fuelBurnPerSecond: 0.16, fuelCapacity: 100,
  gearDragKt: 9, flapDragKt: 13, flapLiftKt: 10,
  ringRadiusM: 55, worldBoundM: 9000,
};

export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const degToRad = (d) => (d * Math.PI) / 180;
export const radToDeg = (r) => (r * 180) / Math.PI;

// Smallest signed turn from one heading to another, in degrees.
export function headingDelta(fromDeg, toDeg) {
  let d = (toDeg - fromDeg) % 360;
  if (d > 180) d -= 360;
  if (d < -180) d += 360;
  return d;
}

export function normaliseHeading(deg) {
  return ((deg % 360) + 360) % 360;
}

export function formatHeading(deg) {
  return String(Math.round(normaliseHeading(deg)) % 360).padStart(3, '0') + '°';
}

export function formatClock(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return m + ':' + String(s).padStart(2, '0');
}

// Deterministic hash so the archipelago is the same on every visit and
// every screenshot seed renders the identical world.
export function hash2(x, y, seed = 1) {
  let h = (x * 374761393 + y * 668265263 + seed * 974634211) | 0;
  h = (h ^ (h >> 13)) | 0;
  h = Math.imul(h, 1274126177);
  return ((h ^ (h >> 16)) >>> 0) / 4294967296;
}

export function pickFrom(list, t) {
  return list[Math.min(list.length - 1, Math.floor(t * list.length))];
}
