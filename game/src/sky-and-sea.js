// Golden-hour sky: gradient, low sun, drifting cloud layers, layered
// mountain silhouettes and the sea glittering at the horizon.
// One job: everything above and beyond the terrain, in one style.

import { PALETTE, VIEW, degToRad, hash2 } from './config.js';

export function drawSkyGradient(ctx, horizonY) {
  const grad = ctx.createLinearGradient(0, 0, 0, Math.max(horizonY, 1));
  grad.addColorStop(0, PALETTE.skyTop);
  grad.addColorStop(0.55, PALETTE.skyMid);
  grad.addColorStop(0.88, PALETTE.skyGlow);
  grad.addColorStop(1, '#ffd9a0');
  ctx.fillStyle = grad;
  ctx.fillRect(-VIEW.width * 0.4, -VIEW.height * 0.4, VIEW.width * 1.8, horizonY + VIEW.height * 0.4);
}

export function drawLowSun(ctx, headingDeg, horizonY, timeSec) {
  // The sun sits fixed in the west; it slides across the canopy as you turn.
  const sunBearing = 262;
  let rel = ((sunBearing - headingDeg + 540) % 360) - 180;
  if (Math.abs(rel) > 95) return;
  const x = VIEW.width / 2 + Math.tan(degToRad(rel)) * VIEW.focal;
  const y = horizonY - 86;
  const glow = ctx.createRadialGradient(x, y, 4, x, y, 210);
  glow.addColorStop(0, 'rgba(255,243,214,0.95)');
  glow.addColorStop(0.18, 'rgba(255,205,130,0.55)');
  glow.addColorStop(1, 'rgba(255,180,100,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(x - 220, y - 220, 440, 440);
  ctx.fillStyle = PALETTE.sunCore;
  ctx.beginPath();
  ctx.arc(x, y, 30 + Math.sin(timeSec * 0.7) * 1.2, 0, Math.PI * 2);
  ctx.fill();
}

function cloudPuff(ctx, x, y, w, alpha) {
  ctx.fillStyle = `rgba(255,244,230,${alpha})`;
  for (const [ox, oy, r] of [[0, 0, 0.32], [-0.34, 0.1, 0.24], [0.34, 0.08, 0.26], [0.05, -0.16, 0.24]]) {
    ctx.beginPath();
    ctx.ellipse(x + ox * w, y + oy * w * 0.4, r * w, r * w * 0.42, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = `rgba(246,193,119,${alpha * 0.5})`;
  ctx.beginPath();
  ctx.ellipse(x, y + w * 0.1, w * 0.42, w * 0.09, 0, 0, Math.PI * 2);
  ctx.fill();
}

// Two parallax cloud decks that drift against the heading.
export function drawCloudDecks(ctx, headingDeg, horizonY, timeSec) {
  for (const deck of [{ n: 9, yBase: 0.34, w: 230, a: 0.5, drift: 2.2 }, { n: 7, yBase: 0.62, w: 340, a: 0.34, drift: 3.6 }]) {
    for (let i = 0; i < deck.n; i++) {
      const span = VIEW.width + 520;
      let x = ((hash2(i, deck.n, 53) * span + timeSec * deck.drift - headingDeg * 6.5) % span + span) % span - 260;
      const y = horizonY * deck.yBase + hash2(i, deck.n, 59) * 60;
      cloudPuff(ctx, x, y, deck.w * (0.7 + hash2(i, deck.n, 61) * 0.7), deck.a);
    }
  }
}

function mountainRidge(ctx, headingDeg, horizonY, seed, heightPx, colour, snowline) {
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.moveTo(-VIEW.width * 0.4, horizonY + 4);
  const steps = 46;
  const peaks = [];
  for (let i = 0; i <= steps; i++) {
    const bearing = headingDeg + (i / steps - 0.5) * 150;
    const h = heightPx * (0.35 + hash2(Math.round(bearing / 4), seed, 67) * 0.85);
    const x = -VIEW.width * 0.4 + (i / steps) * VIEW.width * 1.8;
    peaks.push({ x, y: horizonY - h, h });
    ctx.lineTo(x, horizonY - h);
  }
  ctx.lineTo(VIEW.width * 1.4, horizonY + 4);
  ctx.closePath();
  ctx.fill();
  if (snowline) {
    ctx.fillStyle = PALETTE.snow;
    for (const p of peaks) {
      if (p.h < heightPx * 0.82) continue;
      ctx.beginPath();
      ctx.moveTo(p.x - 16, p.y + 20);
      ctx.lineTo(p.x, p.y);
      ctx.lineTo(p.x + 16, p.y + 20);
      ctx.lineTo(p.x + 5, p.y + 13);
      ctx.lineTo(p.x - 4, p.y + 17);
      ctx.closePath();
      ctx.fill();
    }
  }
}

export function drawMountainLayers(ctx, headingDeg, horizonY) {
  mountainRidge(ctx, headingDeg, horizonY, 3, 118, PALETTE.mountainFar, true);
  mountainRidge(ctx, headingDeg, horizonY, 9, 66, PALETTE.mountainNear, false);
}

// Sea band at the horizon when the coast is in view, with sun glitter.
export function drawSeaHorizon(ctx, headingDeg, horizonY, planeX, timeSec) {
  const facingEast = Math.cos(degToRad(headingDeg - 90)) > 0.15;
  if (!facingEast && planeX < 2600) return;
  const grad = ctx.createLinearGradient(0, horizonY - 6, 0, horizonY + 130);
  grad.addColorStop(0, PALETTE.seaShine);
  grad.addColorStop(1, PALETTE.seaDeep);
  ctx.fillStyle = grad;
  ctx.fillRect(-VIEW.width * 0.4, horizonY - 4, VIEW.width * 1.8, 120);
  ctx.fillStyle = 'rgba(255,230,180,0.5)';
  for (let i = 0; i < 42; i++) {
    const gx = hash2(i, Math.floor(timeSec * 2), 71) * VIEW.width;
    const gy = horizonY + 6 + hash2(i, 4, 73) * 80;
    ctx.fillRect(gx, gy, 14 + hash2(i, 6, 79) * 30, 2);
  }
}

// Birds wheeling near the river — small life in a big sky.
export function drawBirdFlock(ctx, timeSec, horizonY) {
  ctx.strokeStyle = 'rgba(30,40,60,0.8)';
  ctx.lineWidth = 2.4;
  for (let i = 0; i < 7; i++) {
    const bx = ((timeSec * 26 + i * 74) % (VIEW.width + 240)) - 120;
    const by = horizonY - 150 + Math.sin(timeSec * 1.3 + i * 1.7) * 16 + (i % 3) * 15;
    const flap = Math.sin(timeSec * 9 + i * 2.1) * 6;
    ctx.beginPath();
    ctx.moveTo(bx - 11, by + flap);
    ctx.quadraticCurveTo(bx - 4, by - 3, bx, by);
    ctx.quadraticCurveTo(bx + 4, by - 3, bx + 11, by + flap);
    ctx.stroke();
  }
}
