// The archipelago: patchwork fields, a winding river, a harbour town,
// tree lines and two runways — all procedural, all the same every visit.
// One job: build the world once and project it for the chase camera.

import { PALETTE, VIEW, degToRad, hash2, pickFrom } from './config.js';

export const HOME_RUNWAY = { x: 0, y: 0, headingDeg: 0, lengthM: 1250, widthM: 58, name: 'EMBER FIELD 36' };
export const EAST_RUNWAY = { x: 3400, y: 2600, headingDeg: 90, lengthM: 1120, widthM: 56, name: 'KITE STRIP 09' };
export const COAST_X = 5200; // sea lies east of here

// Six golden rings strung over river, town and coast.
export const RING_COURSE = [
  { x: 150, y: 1450, altFt: 620 }, { x: 950, y: 1900, altFt: 780 },
  { x: 1900, y: 2150, altFt: 940 }, { x: 2900, y: 1900, altFt: 760 },
  { x: 3600, y: 1100, altFt: 560 }, { x: 4050, y: 250, altFt: 700 },
];

export const TOWN = { x: 2100, y: 1750, radiusM: 620, name: 'PORT SABLE' };

// The river is a chain of points the renderer strokes as a ribbon.
export function riverPoints() {
  const pts = [];
  for (let i = 0; i <= 40; i++) {
    const t = i / 40;
    pts.push({ x: -2600 + t * 8600, y: 900 + t * 1400 + Math.sin(t * 8) * 380 });
  }
  return pts;
}

// Camera projection: world point -> screen point, or null when behind.
// `cam` carries the aircraft position, altitude, heading and pitch.
export function projectPoint(cam, wx, wy, altFt = 0) {
  const dx = wx - cam.x;
  const dy = wy - cam.y;
  const sinH = Math.sin(degToRad(cam.headingDeg));
  const cosH = Math.cos(degToRad(cam.headingDeg));
  const forward = dx * sinH + dy * cosH;
  const right = dx * cosH - dy * sinH;
  if (forward < 14) return null;
  const altM = (cam.altFt - altFt) * 0.3048;
  return {
    x: VIEW.width / 2 + (right / forward) * VIEW.focal,
    y: cam.horizonY + (altM / forward) * VIEW.focal,
    forward, right, scale: VIEW.focal / forward,
  };
}

function quad(ctx, corners, fill) {
  if (corners.some((c) => !c)) return;
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(corners[0].x, corners[0].y);
  for (let i = 1; i < corners.length; i++) ctx.lineTo(corners[i].x, corners[i].y);
  ctx.closePath();
  ctx.fill();
}

function fieldColour(cx, cy) {
  const t = hash2(cx, cy, 7);
  if (t < 0.46) return pickFrom(PALETTE.fieldGreens, hash2(cx, cy, 11));
  if (t < 0.82) return pickFrom(PALETTE.fieldDry, hash2(cx, cy, 13));
  return pickFrom(PALETTE.fieldPlough, hash2(cx, cy, 17));
}

// Patchwork farmland in perspective, far cells first so near ones overlap.
export function drawPatchworkFields(ctx, cam) {
  const cell = 300;
  const cells = [];
  const cx0 = Math.floor((cam.x - 4600) / cell);
  const cx1 = Math.floor((cam.x + 4600) / cell);
  const cy0 = Math.floor((cam.y - 1400) / cell);
  const cy1 = Math.floor((cam.y + 6600) / cell);
  for (let cx = cx0; cx <= cx1; cx++) {
    for (let cy = cy0; cy <= cy1; cy++) {
      const wx = cx * cell;
      const wy = cy * cell;
      const mid = projectPoint(cam, wx + cell / 2, wy + cell / 2);
      if (!mid || mid.forward > 6800) continue;
      cells.push({ cx, cy, wx, wy, forward: mid.forward });
    }
  }
  cells.sort((a, b) => b.forward - a.forward);
  for (const c of cells) {
    const corners = [
      projectPoint(cam, c.wx, c.wy), projectPoint(cam, c.wx + cell, c.wy),
      projectPoint(cam, c.wx + cell, c.wy + cell), projectPoint(cam, c.wx, c.wy + cell),
    ];
    if (c.wx > COAST_X) { quad(ctx, corners, PALETTE.seaDeep); continue; }
    quad(ctx, corners, fieldColour(c.cx, c.cy));
    // Hedgerow edge gives the patchwork its quilted read at a glance.
    if (corners.every(Boolean) && c.forward < 3200) {
      ctx.strokeStyle = 'rgba(38,66,34,0.55)';
      ctx.lineWidth = Math.max(1, 900 / c.forward);
      ctx.beginPath();
      ctx.moveTo(corners[0].x, corners[0].y);
      ctx.lineTo(corners[1].x, corners[1].y);
      ctx.lineTo(corners[2].x, corners[2].y);
      ctx.stroke();
    }
  }
  // Sandy shore where farmland meets the sea.
  const shoreA = projectPoint(cam, COAST_X, cam.y - 800);
  const shoreB = projectPoint(cam, COAST_X, cam.y + 6400);
  const shoreC = projectPoint(cam, COAST_X + 260, cam.y + 6400);
  const shoreD = projectPoint(cam, COAST_X + 260, cam.y - 800);
  quad(ctx, [shoreA, shoreB, shoreC, shoreD], PALETTE.sand);
}

export function drawRiver(ctx, cam) {
  const pts = riverPoints();
  for (const [widthM, colour] of [[150, PALETTE.riverBank], [104, PALETTE.river]]) {
    ctx.strokeStyle = colour;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (let i = 0; i < pts.length - 1; i++) {
      const a = projectPoint(cam, pts[i].x, pts[i].y);
      const b = projectPoint(cam, pts[i + 1].x, pts[i + 1].y);
      if (!a || !b) continue;
      ctx.lineWidth = Math.max(1.5, widthM * ((a.scale + b.scale) / 2));
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
  }
}

// Buildings and trees as little upright sprites that grow as you near them.
export function drawTownAndTrees(ctx, cam) {
  const sprites = [];
  for (let i = 0; i < 90; i++) {
    const bx = TOWN.x + (hash2(i, 3, 21) - 0.5) * TOWN.radiusM * 2;
    const by = TOWN.y + (hash2(i, 5, 23) - 0.5) * TOWN.radiusM * 1.5;
    const p = projectPoint(cam, bx, by);
    if (p && p.forward < 5200) sprites.push({ kind: 'house', p, i, h: 26 + hash2(i, 7, 29) * 46 });
  }
  for (let i = 0; i < 260; i++) {
    const tx = cam.x + (hash2(i, Math.floor(cam.y / 900), 31) - 0.5) * 7600;
    const ty = cam.y + hash2(i, Math.floor(cam.x / 900), 37) * 5600 - 500;
    if (tx > COAST_X - 120) continue;
    const p = projectPoint(cam, tx, ty);
    if (p && p.forward > 90 && p.forward < 4600) sprites.push({ kind: 'tree', p, i, h: 15 + hash2(i, 9, 41) * 13 });
  }
  sprites.sort((a, b) => b.p.forward - a.p.forward);
  for (const s of sprites) {
    const px = Math.min(s.h * s.p.scale, s.kind === 'house' ? 86 : 58);
    if (px < 2 || s.p.forward < 180) continue;
    if (s.kind === 'tree') {
      ctx.fillStyle = PALETTE.trunk;
      ctx.fillRect(s.p.x - px * 0.05, s.p.y - px * 0.32, px * 0.1, px * 0.32);
      ctx.fillStyle = s.i % 3 ? PALETTE.treeDark : PALETTE.treeLight;
      ctx.beginPath();
      ctx.moveTo(s.p.x, s.p.y - px);
      ctx.lineTo(s.p.x - px * 0.34, s.p.y - px * 0.28);
      ctx.lineTo(s.p.x + px * 0.34, s.p.y - px * 0.28);
      ctx.closePath();
      ctx.fill();
    } else {
      const w = px * 0.9;
      ctx.fillStyle = s.i % 4 ? PALETTE.wallCream : PALETTE.wallWhite;
      ctx.fillRect(s.p.x - w / 2, s.p.y - px, w, px);
      ctx.fillStyle = s.i % 3 ? PALETTE.roofRed : PALETTE.roofSlate;
      ctx.beginPath();
      ctx.moveTo(s.p.x - w * 0.62, s.p.y - px);
      ctx.lineTo(s.p.x, s.p.y - px * 1.42);
      ctx.lineTo(s.p.x + w * 0.62, s.p.y - px);
      ctx.closePath();
      ctx.fill();
      if (px > 16) { // lit windows: the town is awake at golden hour
        ctx.fillStyle = '#ffd98a';
        ctx.fillRect(s.p.x - w * 0.28, s.p.y - px * 0.72, w * 0.16, px * 0.2);
        ctx.fillRect(s.p.x + w * 0.12, s.p.y - px * 0.72, w * 0.16, px * 0.2);
      }
    }
  }
}

// Is a ground point on a runway strip? Returns centreline offset or null.
export function runwayUnder(runway, x, y) {
  const sinH = Math.sin(degToRad(runway.headingDeg));
  const cosH = Math.cos(degToRad(runway.headingDeg));
  const dx = x - runway.x;
  const dy = y - runway.y;
  const along = dx * sinH + dy * cosH;
  const across = dx * cosH - dy * sinH;
  if (Math.abs(along) <= runway.lengthM / 2 && Math.abs(across) <= runway.widthM / 2) {
    return { along, across };
  }
  return null;
}
