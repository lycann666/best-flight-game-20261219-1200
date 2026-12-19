// Runways with markings, edge lights and PAPI glide lights, plus the
// golden target rings that string the sortie together.
// One job: the things the pilot aims at.

import { FLIGHT, PALETTE, degToRad } from './config.js';
import { projectPoint } from './terrain-world.js';

function stripCorners(runway, alongFrom, alongTo, acrossFrom, acrossTo) {
  const sinH = Math.sin(degToRad(runway.headingDeg));
  const cosH = Math.cos(degToRad(runway.headingDeg));
  const at = (along, across) => ({
    x: runway.x + along * sinH + across * cosH,
    y: runway.y + along * cosH - across * sinH,
  });
  return [at(alongFrom, acrossFrom), at(alongFrom, acrossTo), at(alongTo, acrossTo), at(alongTo, acrossFrom)];
}

function fillWorldQuad(ctx, cam, corners, fill) {
  const pts = corners.map((c) => projectPoint(cam, c.x, c.y));
  if (pts.some((p) => !p)) return null;
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath();
  ctx.fill();
  return pts;
}

export function drawRunway(ctx, cam, runway, timeSec) {
  const halfL = runway.lengthM / 2;
  const halfW = runway.widthM / 2;
  // Grass apron, asphalt, then painted markings near-to-far legible.
  fillWorldQuad(ctx, cam, stripCorners(runway, -halfL - 90, halfL + 90, -halfW - 55, halfW + 55), '#5e8f43');
  fillWorldQuad(ctx, cam, stripCorners(runway, -halfL, halfL, -halfW, halfW), PALETTE.runwayAsphalt);
  fillWorldQuad(ctx, cam, stripCorners(runway, -halfL, halfL, -halfW, -halfW + 2.4), PALETTE.runwayEdge);
  fillWorldQuad(ctx, cam, stripCorners(runway, -halfL, halfL, halfW - 2.4, halfW), PALETTE.runwayEdge);
  // Threshold piano keys at both ends.
  for (const end of [-1, 1]) {
    for (let k = -3; k <= 3; k++) {
      if (k === 0) continue;
      fillWorldQuad(ctx, cam,
        stripCorners(runway, end * halfL - end * 46, end * halfL - end * 8, k * 6 - 2, k * 6 + 2),
        PALETTE.runwayEdge);
    }
  }
  // Centreline dashes.
  for (let along = -halfL + 70; along < halfL - 70; along += 92) {
    fillWorldQuad(ctx, cam, stripCorners(runway, along, along + 44, -1.1, 1.1), '#f7e9a0');
  }
  // Edge lights twinkle on at golden hour.
  for (let along = -halfL; along <= halfL; along += 115) {
    for (const side of [-1, 1]) {
      const c = stripCorners(runway, along, along, side * (halfW + 4), side * (halfW + 4))[0];
      const p = projectPoint(cam, c.x, c.y);
      if (!p) continue;
      const r = Math.max(1.6, 3.4 * p.scale * 8);
      ctx.fillStyle = Math.sin(timeSec * 3 + along * 0.05) > -0.4 ? '#ffe9a8' : '#c9a94e';
      ctx.beginPath();
      ctx.arc(p.x, p.y, Math.min(r, 5), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Runway name board beside the threshold.
  const boardAt = stripCorners(runway, -halfL + 30, -halfL + 30, halfW + 46, halfW + 46)[0];
  const bp = projectPoint(cam, boardAt.x, boardAt.y);
  if (bp && bp.forward < 2600) {
    const w = Math.min(150, Math.max(30, 260 * bp.scale));
    ctx.fillStyle = 'rgba(12,18,30,0.85)';
    ctx.fillRect(bp.x - w / 2, bp.y - w * 0.3, w, w * 0.3);
    ctx.fillStyle = '#ffd98a';
    ctx.font = `700 ${Math.max(9, w * 0.16)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText(runway.name, bp.x, bp.y - w * 0.09);
  }
}

// PAPI: four lights beside the threshold, white above glide, red below.
export function papiState(plane, runway) {
  const dx = plane.x - runway.x;
  const dy = plane.y - runway.y;
  const distM = Math.hypot(dx, dy);
  const glideFt = distM * 3.28084 * Math.tan(degToRad(3.2));
  const error = plane.altFt - glideFt;
  if (error > 130) return 4;
  if (error > 40) return 3;
  if (error > -40) return 2;
  if (error > -130) return 1;
  return 0;
}

export function drawPapiLights(ctx, cam, plane, runway) {
  const whites = papiState(plane, runway);
  const base = stripCorners(runway, -runway.lengthM / 2 + 130, -runway.lengthM / 2 + 130,
    -(runway.widthM / 2 + 26), -(runway.widthM / 2 + 26))[0];
  for (let i = 0; i < 4; i++) {
    const p = projectPoint(cam, base.x + i * 14, base.y);
    if (!p) continue;
    const r = Math.max(2.5, Math.min(10, 5.5 * p.scale * 10));
    ctx.fillStyle = i < whites ? '#ffffff' : PALETTE.thresholdRed;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.5)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  return whites;
}

// One golden ring: torus with glow, chevrons and its course number.
export function drawTargetRing(ctx, cam, ring, index, state, timeSec) {
  const p = projectPoint(cam, ring.x, ring.y, ring.altFt);
  if (!p || p.forward > 6200) return;
  const radiusPx = FLIGHT.ringRadiusM * p.scale;
  if (radiusPx < 3) return;
  const squash = 0.92; // near-circular from the chase view
  const colour = state === 'done' ? PALETTE.ringDone : PALETTE.ringGold;
  const pulse = state === 'next' ? 1 + Math.sin(timeSec * 3.4) * 0.045 : 1;

  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.scale(1, squash);
  if (state === 'next') {
    ctx.strokeStyle = PALETTE.ringGlow;
    ctx.lineWidth = radiusPx * 0.34;
    ctx.beginPath();
    ctx.arc(0, 0, radiusPx * pulse, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.strokeStyle = colour;
  ctx.lineWidth = Math.max(2.5, radiusPx * 0.13);
  ctx.beginPath();
  ctx.arc(0, 0, radiusPx * pulse, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = Math.max(1.2, radiusPx * 0.045);
  ctx.beginPath();
  ctx.arc(0, 0, radiusPx * pulse * 0.9, Math.PI * 1.05, Math.PI * 1.55);
  ctx.stroke();
  // Chevrons on the rim point the way through.
  ctx.fillStyle = colour;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + timeSec * (state === 'next' ? 0.5 : 0.08);
    const cx = Math.cos(a) * radiusPx * pulse;
    const cy = Math.sin(a) * radiusPx * pulse;
    const s = Math.max(2, radiusPx * 0.09);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(a + Math.PI / 2);
    ctx.beginPath();
    ctx.moveTo(0, -s);
    ctx.lineTo(s * 0.8, s * 0.7);
    ctx.lineTo(-s * 0.8, s * 0.7);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();

  if (radiusPx > 26) {
    ctx.fillStyle = 'rgba(12,18,30,0.78)';
    const label = 'RING ' + (index + 1);
    ctx.font = `800 ${Math.min(30, radiusPx * 0.34)}px system-ui, sans-serif`;
    const w = ctx.measureText(label).width + 22;
    ctx.beginPath();
    ctx.roundRect(p.x - w / 2, p.y - radiusPx * squash - 40, w, 34, 8);
    ctx.fill();
    ctx.fillStyle = colour;
    ctx.textAlign = 'center';
    ctx.fillText(label, p.x, p.y - radiusPx * squash - 16);
  }
}

// Did the aircraft thread the ring this step? Distance in 3D, forgiving.
export function ringThreaded(plane, ring) {
  const dx = plane.x - ring.x;
  const dy = plane.y - ring.y;
  const dzM = (plane.altFt - ring.altFt) * 0.3048;
  return Math.hypot(dx, dy, dzM) < FLIGHT.ringRadiusM * 1.25;
}
