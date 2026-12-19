// Heads-up display and the lit instrument panel: compass strip, speed
// and altitude tapes, attitude ball, round gauges, fuel, throttle,
// mission card and minimap. One job: instruments that look flown.

import { PALETTE, VIEW, clamp, degToRad, formatClock, formatHeading, headingDelta } from './config.js';
import { currentMission, guidanceTarget } from './missions.js';
import { EAST_RUNWAY, HOME_RUNWAY, RING_COURSE, TOWN } from './terrain-world.js';
import { stallSpeedKt } from './flight-model.js';

function panel(ctx, x, y, w, h, radius = 12) {
  ctx.fillStyle = PALETTE.panel;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 1.6;
  ctx.stroke();
}

function label(ctx, text, x, y, size, colour = PALETTE.hudDim, align = 'center', weight = 700) {
  ctx.fillStyle = colour;
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.fillText(text, x, y);
}

// Compass ribbon across the top with cardinal letters and a gold bug
// marking the bearing to the current objective.
export function drawCompassStrip(ctx, plane, sortie) {
  const w = 520;
  const x = VIEW.width / 2 - w / 2;
  panel(ctx, x, 14, w, 52, 10);
  const pxPerDeg = 4.4;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x + 6, 18, w - 12, 44, 8);
  ctx.clip();
  const cardinals = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' };
  for (let d = -70; d <= 70; d += 5) {
    const heading = ((Math.round((plane.headingDeg + d) / 5) * 5) % 360 + 360) % 360;
    const offset = headingDelta(plane.headingDeg, heading);
    const tx = VIEW.width / 2 + offset * pxPerDeg;
    const major = heading % 45 === 0;
    ctx.strokeStyle = major ? PALETTE.hudInk : PALETTE.hudDim;
    ctx.lineWidth = major ? 2.4 : 1.4;
    ctx.beginPath();
    ctx.moveTo(tx, 52);
    ctx.lineTo(tx, major ? 38 : 45);
    ctx.stroke();
    if (major) label(ctx, cardinals[heading], tx, 34, 19, heading === 0 ? '#ffd98a' : PALETTE.hudInk, 'center', 800);
    else if (heading % 30 === 0) label(ctx, String(heading / 10), tx, 34, 14, PALETTE.hudDim);
  }
  const guide = guidanceTarget(sortie, plane);
  if (guide && Math.abs(guide.turnDeg) < 68) {
    const gx = VIEW.width / 2 + guide.turnDeg * pxPerDeg;
    ctx.fillStyle = PALETTE.ringGold;
    ctx.beginPath();
    ctx.moveTo(gx, 58);
    ctx.lineTo(gx - 8, 46);
    ctx.lineTo(gx + 8, 46);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  ctx.fillStyle = PALETTE.ringGold;
  ctx.beginPath();
  ctx.moveTo(VIEW.width / 2, 70);
  ctx.lineTo(VIEW.width / 2 - 9, 58);
  ctx.lineTo(VIEW.width / 2 + 9, 58);
  ctx.closePath();
  ctx.fill();
  label(ctx, 'HDG ' + formatHeading(plane.headingDeg), VIEW.width / 2, 92, 21, PALETTE.hudInk, 'center', 800);
}

// Vertical tape (speed left, altitude right) with a big digital readout.
function drawTape(ctx, x, title, value, unit, step, colour, dangerBelow) {
  const y = 168;
  const h = 300;
  const w = 104;
  panel(ctx, x, y, w, h, 12);
  label(ctx, title, x + w / 2, y + 30, 19, PALETTE.hudDim, 'center', 800);
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x + 6, y + 42, w - 12, h - 108, 8);
  ctx.clip();
  const pxPerUnit = title === 'SPEED' ? 2.1 : 0.16;
  const first = Math.floor((value - 90 / pxPerUnit) / step) * step;
  for (let v = first; v < value + 100 / pxPerUnit; v += step) {
    if (v < 0) continue;
    const ty = y + 42 + (h - 108) / 2 - (v - value) * pxPerUnit;
    ctx.strokeStyle = dangerBelow !== null && v < dangerBelow ? PALETTE.danger : PALETTE.hudDim;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(x + 12, ty);
    ctx.lineTo(x + 30, ty);
    ctx.stroke();
    label(ctx, String(v), x + 66, ty + 6, 17,
      dangerBelow !== null && v < dangerBelow ? PALETTE.danger : PALETTE.hudInk);
  }
  ctx.restore();
  // Digital window in the middle of the tape.
  ctx.fillStyle = 'rgba(8,14,24,0.92)';
  ctx.beginPath();
  ctx.roundRect(x + 8, y + h / 2 - 30, w - 16, 46, 8);
  ctx.fill();
  ctx.strokeStyle = colour;
  ctx.lineWidth = 2;
  ctx.stroke();
  label(ctx, String(Math.round(value)), x + w / 2, y + h / 2 + 6, 34, PALETTE.hudInk, 'center', 800);
  label(ctx, unit, x + w / 2, y + h - 22, 17, colour, 'center', 800);
}

export function drawSpeedAndAltitudeTapes(ctx, plane) {
  drawTape(ctx, 18, 'SPEED', plane.speedKt, 'KNOTS', 10, '#7fc4c9', Math.round(stallSpeedKt(plane)));
  drawTape(ctx, VIEW.width - 122, 'ALT', plane.altFt, 'FEET', 100, '#ffd98a', null);
  // Vertical speed readout under the altitude tape.
  const vs = Math.round(plane.verticalFpm / 10) * 10;
  panel(ctx, VIEW.width - 122, 482, 104, 54, 10);
  label(ctx, 'V/S', VIEW.width - 70, 504, 15, PALETTE.hudDim, 'center', 800);
  label(ctx, (vs > 0 ? '+' : '') + vs, VIEW.width - 70, 528, 21,
    vs < -700 ? PALETTE.danger : PALETTE.hudInk, 'center', 800);
}

function drawAttitudeBall(ctx, cx, cy, r, plane) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();
  ctx.translate(cx, cy);
  ctx.rotate(degToRad(-plane.bankDeg));
  const pitchPx = plane.pitchDeg * 2.1;
  const sky = ctx.createLinearGradient(0, -r, 0, 0);
  sky.addColorStop(0, '#4a7fb5');
  sky.addColorStop(1, '#9cc3e0');
  ctx.fillStyle = sky;
  ctx.fillRect(-r * 1.6, -r * 1.6 + pitchPx, r * 3.2, r * 1.6);
  ctx.fillStyle = '#8a6242';
  ctx.fillRect(-r * 1.6, pitchPx, r * 3.2, r * 1.6);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(-r * 1.6, pitchPx - 1.6, r * 3.2, 3.2);
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 2;
  for (const deg of [-20, -10, 10, 20]) {
    const ly = pitchPx - deg * 2.1;
    const half = deg % 20 === 0 ? r * 0.34 : r * 0.5;
    ctx.beginPath();
    ctx.moveTo(-half, ly);
    ctx.lineTo(half, ly);
    ctx.stroke();
  }
  ctx.restore();
  // Fixed aircraft symbol over the ball.
  ctx.strokeStyle = '#ffd23c';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(cx - r * 0.72, cy);
  ctx.lineTo(cx - r * 0.22, cy);
  ctx.lineTo(cx - r * 0.22, cy + 7);
  ctx.moveTo(cx + r * 0.72, cy);
  ctx.lineTo(cx + r * 0.22, cy);
  ctx.lineTo(cx + r * 0.22, cy + 7);
  ctx.stroke();
  ctx.fillStyle = '#ffd23c';
  ctx.beginPath();
  ctx.arc(cx, cy, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();
  label(ctx, 'ATTITUDE', cx, cy + r + 20, 14, PALETTE.hudDim, 'center', 800);
}

function drawRoundGauge(ctx, cx, cy, r, title, fraction, text, colour) {
  ctx.fillStyle = 'rgba(8,14,24,0.9)';
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2.2;
  ctx.stroke();
  for (let i = 0; i <= 10; i++) {
    const a = degToRad(135 + i * 27);
    const inner = i % 5 === 0 ? r * 0.72 : r * 0.8;
    ctx.strokeStyle = PALETTE.hudDim;
    ctx.lineWidth = i % 5 === 0 ? 2.6 : 1.5;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * inner, cy + Math.sin(a) * inner);
    ctx.lineTo(cx + Math.cos(a) * r * 0.92, cy + Math.sin(a) * r * 0.92);
    ctx.stroke();
  }
  const needle = degToRad(135 + clamp(fraction, 0, 1) * 270);
  ctx.strokeStyle = colour;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(cx - Math.cos(needle) * r * 0.16, cy - Math.sin(needle) * r * 0.16);
  ctx.lineTo(cx + Math.cos(needle) * r * 0.8, cy + Math.sin(needle) * r * 0.8);
  ctx.stroke();
  ctx.fillStyle = PALETTE.hudInk;
  ctx.beginPath();
  ctx.arc(cx, cy, 5, 0, Math.PI * 2);
  ctx.fill();
  label(ctx, text, cx, cy + r * 0.62, 19, PALETTE.hudInk, 'center', 800);
  label(ctx, title, cx, cy + r + 20, 14, PALETTE.hudDim, 'center', 800);
}

// The lit instrument panel along the bottom of the frame.
export function drawInstrumentPanel(ctx, plane, sortie) {
  const y = VIEW.height - 148;
  panel(ctx, 150, y, VIEW.width - 300, 136, 16);
  drawAttitudeBall(ctx, 252, y + 62, 50, plane);
  drawRoundGauge(ctx, 388, y + 62, 48, 'AIRSPEED KT', plane.speedKt / 200,
    String(Math.round(plane.speedKt)), '#7fc4c9');
  drawRoundGauge(ctx, 524, y + 62, 48, 'ALTIMETER FT', (plane.altFt % 1000) / 1000,
    String(Math.round(plane.altFt)), '#ffd98a');
  drawRoundGauge(ctx, 660, y + 62, 48, 'FUEL', plane.fuel / 100,
    Math.round(plane.fuel) + '%', plane.fuel < 22 ? PALETTE.danger : PALETTE.good);

  // Throttle quadrant with a lever the pilot can read at a glance.
  const tx = 738;
  label(ctx, 'THROTTLE', tx + 34, y + 24, 14, PALETTE.hudDim, 'center', 800);
  ctx.fillStyle = 'rgba(8,14,24,0.9)';
  ctx.beginPath();
  ctx.roundRect(tx, y + 34, 68, 78, 8);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.stroke();
  const leverY = y + 104 - plane.throttle * 62;
  ctx.fillStyle = PALETTE.ringGold;
  ctx.fillRect(tx + 8, leverY, 52, 9);
  ctx.fillRect(tx + 30, leverY, 8, y + 104 - leverY);
  label(ctx, Math.round(plane.throttle * 100) + '%', tx + 34, y + 130, 17, PALETTE.hudInk, 'center', 800);

  // Gear / flap / brake annunciator lights.
  const lights = [
    ['GEAR', plane.gearDown ? PALETTE.good : 'rgba(120,140,160,0.4)', plane.gearDown ? 'DOWN' : 'UP'],
    ['FLAPS', plane.flapsDown ? '#ffd98a' : 'rgba(120,140,160,0.4)', plane.flapsDown ? 'DOWN' : 'UP'],
    ['BRAKE', plane.brakes ? PALETTE.warn : 'rgba(120,140,160,0.4)', plane.brakes ? 'ON' : 'OFF'],
  ];
  lights.forEach(([name, colour, state], i) => {
    const lx = 818 + i * 62;
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.arc(lx + 30, y + 52, 13, 0, Math.PI * 2);
    ctx.fill();
    label(ctx, name, lx + 30, y + 88, 15, PALETTE.hudDim, 'center', 800);
    label(ctx, state, lx + 30, y + 110, 16, PALETTE.hudInk, 'center', 800);
  });

  // Airframe damage bar — decisions have consequences.
  label(ctx, 'AIRFRAME', 1062, y + 24, 14, PALETTE.hudDim, 'center', 800);
  ctx.fillStyle = 'rgba(8,14,24,0.9)';
  ctx.beginPath();
  ctx.roundRect(1004, y + 34, 116, 18, 6);
  ctx.fill();
  ctx.fillStyle = plane.damage > 55 ? PALETTE.danger : plane.damage > 25 ? PALETTE.warn : PALETTE.good;
  ctx.beginPath();
  ctx.roundRect(1006, y + 36, Math.max(0, (100 - plane.damage) / 100 * 112), 14, 5);
  ctx.fill();
  label(ctx, Math.round(100 - plane.damage) + '%', 1062, y + 74, 18, PALETTE.hudInk, 'center', 800);
  label(ctx, 'SCORE ' + sortie.score, 1062, y + 104, 19, '#ffd98a', 'center', 800);
}

// Mission card, top-left: what to do now, and ring progress as pips.
export function drawMissionCard(ctx, plane, sortie) {
  const mission = currentMission(sortie);
  panel(ctx, 18, 14, 372, 118, 12);
  label(ctx, mission.title, 36, 46, 21, '#ffd98a', 'left', 800);
  ctx.fillStyle = PALETTE.hudInk;
  ctx.font = '600 17px system-ui, sans-serif';
  ctx.textAlign = 'left';
  const words = mission.goalText.split(' ');
  let line = '';
  let ly = 74;
  for (const word of words) {
    if ((line + word).length > 34) { ctx.fillText(line.trim(), 36, ly); ly += 22; line = ''; }
    line += word + ' ';
  }
  ctx.fillText(line.trim(), 36, ly);
  if (mission.id === 'rings') {
    for (let i = 0; i < RING_COURSE.length; i++) {
      ctx.fillStyle = i < sortie.ringsDone ? PALETTE.ringDone
        : i === sortie.ringsDone ? PALETTE.ringGold : 'rgba(150,175,200,0.4)';
      ctx.beginPath();
      ctx.arc(52 + i * 34, 112, 11, 0, Math.PI * 2);
      ctx.fill();
      label(ctx, String(i + 1), 52 + i * 34, 118, 14, '#10131f', 'center', 800);
    }
    label(ctx, `RING ${Math.min(sortie.ringsDone + 1, 6)}/6`, 300, 118, 19, PALETTE.ringGold, 'center', 800);
  } else {
    label(ctx, 'TIME ' + formatClock(sortie.elapsedSec), 300, 118, 18, PALETTE.hudInk, 'center', 800);
  }
  const guide = guidanceTarget(sortie, plane);
  if (guide && guide.distanceM > 60 && mission.id !== 'rings') {
    label(ctx, 'TARGET ' + (guide.distanceM / 1000).toFixed(1) + ' km', 120, 118, 16, PALETTE.hudDim, 'center', 700);
  }
}

export function drawScoreCard(ctx, sortie) {
  panel(ctx, VIEW.width - 252, 14, 234, 76, 12);
  label(ctx, 'EMBERLINE SKIES', VIEW.width - 135, 42, 18, '#ffd98a', 'center', 800);
  label(ctx, 'SCORE ' + sortie.score + '   ·   ' + formatClock(sortie.elapsedSec),
    VIEW.width - 135, 70, 19, PALETTE.hudInk, 'center', 800);
}

// Warnings and celebration messages, centre-frame and unmissable.
export function drawWarnings(ctx, plane, sortie, nowSec) {
  const warnings = [];
  if (plane.stalled) warnings.push(['STALL — NOSE DOWN, ADD POWER', PALETTE.danger]);
  else if (plane.airborne && plane.speedKt < stallSpeedKt(plane) + 12) warnings.push(['LOW SPEED', PALETTE.warn]);
  if (plane.fuel < 18 && plane.fuel > 0) warnings.push(['LOW FUEL — PLAN YOUR LANDING', PALETTE.warn]);
  if (plane.fuel <= 0) warnings.push(['ENGINE STARVED — GLIDE HOME', PALETTE.danger]);
  if (plane.airborne && plane.altFt < 130 && plane.verticalFpm < -650) warnings.push(['SINK RATE — PULL UP', PALETTE.danger]);
  if (plane.damage > 55) warnings.push(['AIRFRAME CRITICAL', PALETTE.danger]);
  warnings.slice(0, 2).forEach(([text, colour], i) => {
    const w = 560;
    const x = VIEW.width / 2 - w / 2;
    const y = 118 + i * 52;
    if (Math.sin(nowSec * 6) > -0.55) {
      ctx.fillStyle = 'rgba(30,10,8,0.78)';
      ctx.beginPath();
      ctx.roundRect(x, y, w, 44, 10);
      ctx.fill();
      ctx.strokeStyle = colour;
      ctx.lineWidth = 2.4;
      ctx.stroke();
      label(ctx, text, VIEW.width / 2, y + 30, 22, colour, 'center', 800);
    }
  });
  if (sortie.message && nowSec < sortie.messageUntil) {
    ctx.fillStyle = 'rgba(10,22,16,0.82)';
    ctx.beginPath();
    ctx.roundRect(VIEW.width / 2 - 390, 196, 780, 52, 12);
    ctx.fill();
    ctx.strokeStyle = PALETTE.good;
    ctx.lineWidth = 2.2;
    ctx.stroke();
    label(ctx, sortie.message, VIEW.width / 2, 230, 24, '#eaffea', 'center', 800);
  }
}

// Little moving map: coast, river town, both strips, rings, own ship.
export function drawMinimap(ctx, plane, sortie, x, y, size) {
  panel(ctx, x, y, size, size, 12);
  const map = (wx, wy) => [
    x + ((wx + 3600) / 9800) * size,
    y + size - ((wy + 1600) / 7600) * size,
  ];
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x + 4, y + 4, size - 8, size - 8, 10);
  ctx.clip();
  ctx.fillStyle = '#2c4a34';
  ctx.fillRect(x, y, size, size);
  const [coastX] = map(5200, 0);
  ctx.fillStyle = PALETTE.seaDeep;
  ctx.fillRect(coastX, y, x + size - coastX, size);
  const [townX, townY] = map(TOWN.x, TOWN.y);
  ctx.fillStyle = '#d9b45f';
  ctx.beginPath();
  ctx.arc(townX, townY, Math.min(11, size * 0.05), 0, Math.PI * 2);
  ctx.fill();
  for (const runway of [HOME_RUNWAY, EAST_RUNWAY]) {
    const [rx, ry] = map(runway.x, runway.y);
    ctx.save();
    ctx.translate(rx, ry);
    ctx.rotate(degToRad(runway.headingDeg));
    ctx.fillStyle = '#e8eef4';
    ctx.fillRect(-3, -size * 0.075, 6, size * 0.15);
    ctx.restore();
  }
  RING_COURSE.forEach((ring, i) => {
    const [rx, ry] = map(ring.x, ring.y);
    ctx.strokeStyle = i < sortie.ringsDone ? PALETTE.ringDone
      : i === sortie.ringsDone ? PALETTE.ringGold : 'rgba(255,201,60,0.45)';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(rx, ry, 7, 0, Math.PI * 2);
    ctx.stroke();
  });
  const [px, py] = map(plane.x, plane.y);
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(degToRad(plane.headingDeg));
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(0, -13);
  ctx.lineTo(9, 10);
  ctx.lineTo(0, 5);
  ctx.lineTo(-9, 10);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.restore();
  label(ctx, 'ARCHIPELAGO', x + size / 2, y + size - 10, 13, PALETTE.hudDim, 'center', 800);
}
