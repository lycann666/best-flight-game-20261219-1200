// The aircraft, drawn from a chase camera: tapered wings with ailerons,
// a bubble canopy, spinning prop disc, tail feathers, gear and lights.
// One job: a plane that looks built, banking and pitching with the pilot.

import { PALETTE, VIEW, clamp, degToRad } from './config.js';
import { projectPoint } from './terrain-world.js';

// Soft shadow on the ground far below, shrinking as altitude grows.
export function drawPlaneShadow(ctx, cam, plane) {
  const ahead = 150;
  const p = projectPoint(cam,
    plane.x + Math.sin(degToRad(plane.headingDeg)) * ahead + 30,
    plane.y + Math.cos(degToRad(plane.headingDeg)) * ahead);
  if (!p || p.forward < 120) return;
  const size = clamp(34000 / (plane.altFt + 260), 26, 190);
  ctx.fillStyle = `rgba(20,34,24,${clamp(0.42 - plane.altFt / 4200, 0.08, 0.42)})`;
  ctx.beginPath();
  ctx.ellipse(p.x, p.y, size, size * 0.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(p.x - size * 0.09, p.y - size * 0.34, size * 0.18, size * 0.62);
}

function wingPanel(ctx, side, flapDeg) {
  // One tapered wing from root to tip, accent tip and aileron line.
  const s = side;
  const grad = ctx.createLinearGradient(0, -14, 0, 26);
  grad.addColorStop(0, '#f4f8fc');
  grad.addColorStop(0.6, PALETTE.planeBody);
  grad.addColorStop(1, '#b9c7d4');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(s * 26, -16);
  ctx.lineTo(s * 218, 16);
  ctx.quadraticCurveTo(s * 232, 20, s * 228, 30);
  ctx.lineTo(s * 196, 38);
  ctx.lineTo(s * 30, 24);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(29,78,107,0.55)';
  ctx.lineWidth = 2;
  ctx.stroke();
  // Painted tip and stripe.
  ctx.fillStyle = PALETTE.planeAccent;
  ctx.beginPath();
  ctx.moveTo(s * 182, 10);
  ctx.lineTo(s * 218, 16);
  ctx.quadraticCurveTo(s * 232, 20, s * 228, 30);
  ctx.lineTo(s * 196, 38);
  ctx.lineTo(s * 180, 34);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.planeStripe;
  ctx.fillRect(Math.min(s * 62, s * 176), 8, Math.abs(176 - 62), 7);
  // Aileron hinge + deflected flap surface near the root.
  ctx.strokeStyle = 'rgba(40,60,80,0.6)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(s * 120, 30);
  ctx.lineTo(s * 204, 36);
  ctx.stroke();
  if (flapDeg > 0) {
    ctx.fillStyle = '#9fb2c2';
    ctx.beginPath();
    ctx.moveTo(s * 34, 24);
    ctx.lineTo(s * 116, 30);
    ctx.lineTo(s * 116, 30 + flapDeg);
    ctx.lineTo(s * 34, 24 + flapDeg);
    ctx.closePath();
    ctx.fill();
  }
  // Navigation light at the tip: red port, green starboard.
  ctx.fillStyle = s < 0 ? '#ff4d4d' : '#39d353';
  ctx.beginPath();
  ctx.arc(s * 226, 24, 5.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath();
  ctx.arc(s * 226, 24, 2, 0, Math.PI * 2);
  ctx.fill();
}

function tailFeathers(ctx, rudderDeg) {
  // Horizontal stabiliser.
  const grad = ctx.createLinearGradient(0, 52, 0, 84);
  grad.addColorStop(0, '#eef3f8');
  grad.addColorStop(1, '#aebfd0');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(-86, 66);
  ctx.lineTo(-14, 56);
  ctx.lineTo(14, 56);
  ctx.lineTo(86, 66);
  ctx.lineTo(80, 78);
  ctx.lineTo(-80, 78);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(29,78,107,0.5)';
  ctx.stroke();
  ctx.fillStyle = PALETTE.planeAccent;
  ctx.fillRect(-86, 66, 18, 11);
  ctx.fillRect(68, 66, 18, 11);
  // Vertical fin with the Emberline flame mark, rudder kicked by bank.
  ctx.save();
  ctx.translate(0, 58);
  ctx.rotate(degToRad(rudderDeg));
  ctx.fillStyle = PALETTE.planeStripe;
  ctx.beginPath();
  ctx.moveTo(-4, 16);
  ctx.quadraticCurveTo(-6, -34, 6, -52);
  ctx.quadraticCurveTo(20, -30, 18, 16);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.planeAccent;
  ctx.beginPath();
  ctx.moveTo(6, -44);
  ctx.quadraticCurveTo(16, -26, 10, -12);
  ctx.quadraticCurveTo(4, -22, 2, -30);
  ctx.quadraticCurveTo(0, -20, 4, -12);
  ctx.quadraticCurveTo(-2, -28, 6, -44);
  ctx.fill();
  ctx.restore();
}

function fuselageAndCanopy(ctx, plane) {
  const grad = ctx.createLinearGradient(-34, 0, 34, 0);
  grad.addColorStop(0, '#a9bccb');
  grad.addColorStop(0.32, '#f6fafc');
  grad.addColorStop(0.55, PALETTE.planeBody);
  grad.addColorStop(1, '#8fa5b8');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(0, -92); // spinner tip
  ctx.quadraticCurveTo(30, -66, 33, -18);
  ctx.quadraticCurveTo(34, 34, 16, 66);
  ctx.quadraticCurveTo(6, 80, 0, 80);
  ctx.quadraticCurveTo(-6, 80, -16, 66);
  ctx.quadraticCurveTo(-34, 34, -33, -18);
  ctx.quadraticCurveTo(-30, -66, 0, -92);
  ctx.fill();
  ctx.strokeStyle = 'rgba(29,78,107,0.45)';
  ctx.lineWidth = 2;
  ctx.stroke();
  // Cheatline stripes sweeping to the tail.
  ctx.fillStyle = PALETTE.planeAccent;
  ctx.beginPath();
  ctx.moveTo(-33, 6);
  ctx.quadraticCurveTo(0, 20, 33, 6);
  ctx.lineTo(30, 22);
  ctx.quadraticCurveTo(0, 36, -30, 22);
  ctx.closePath();
  ctx.fill();
  // Bubble canopy with sky reflection and a pilot silhouette.
  const glass = ctx.createLinearGradient(-20, -58, 20, -6);
  glass.addColorStop(0, '#9fd4e8');
  glass.addColorStop(0.45, PALETTE.canopy);
  glass.addColorStop(1, '#16222e');
  ctx.fillStyle = glass;
  ctx.beginPath();
  ctx.ellipse(0, -30, 21, 34, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(230,244,255,0.7)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.beginPath();
  ctx.ellipse(-8, -46, 6, 15, -0.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#0e161f';
  ctx.beginPath();
  ctx.arc(0, -22, 8.5, 0, Math.PI * 2); // helmet
  ctx.fill();
  ctx.fillRect(-9, -16, 18, 14); // shoulders
  ctx.fillStyle = '#ffd98a';
  ctx.fillRect(-8, -27, 16, 4); // visor glint
  // Exhaust stubs and cooling slots on the cowling.
  ctx.fillStyle = '#54626e';
  ctx.fillRect(-30, -58, 7, 16);
  ctx.fillRect(23, -58, 7, 16);
  if (plane.damage > 35) { // smoke trail when hurt
    ctx.fillStyle = 'rgba(60,60,66,0.35)';
    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      ctx.arc((i % 2 ? 6 : -6), 84 + i * 17, 7 + i * 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function propellerDisc(ctx, plane) {
  const spin = plane.throttle;
  ctx.save();
  ctx.translate(0, -88);
  ctx.scale(1, 0.16);
  ctx.fillStyle = `rgba(220,232,242,${0.1 + spin * 0.16})`;
  ctx.beginPath();
  ctx.arc(0, 0, 118, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = `rgba(240,248,255,${0.25 + spin * 0.4})`;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(0, 0, 118, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
  // Three blades caught mid-whirl, tips painted yellow.
  ctx.save();
  ctx.translate(0, -88);
  ctx.scale(1, 0.16);
  for (let i = 0; i < 3; i++) {
    ctx.save();
    ctx.rotate(plane.propAngle + (i * Math.PI * 2) / 3);
    ctx.fillStyle = `rgba(38,44,54,${0.55 + spin * 0.3})`;
    ctx.beginPath();
    ctx.moveTo(-7, 0);
    ctx.lineTo(-4, -112);
    ctx.lineTo(5, -112);
    ctx.lineTo(8, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffc93c';
    ctx.fillRect(-4, -112, 9, 15);
    ctx.restore();
  }
  ctx.restore();
  ctx.fillStyle = PALETTE.planeAccent;
  ctx.beginPath();
  ctx.ellipse(0, -90, 10, 8, 0, 0, Math.PI * 2);
  ctx.fill();
}

function landingGear(ctx) {
  ctx.strokeStyle = '#3c4652';
  ctx.lineWidth = 6;
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(s * 44, 30);
    ctx.lineTo(s * 62, 76);
    ctx.stroke();
    ctx.fillStyle = '#22282f';
    ctx.beginPath();
    ctx.ellipse(s * 64, 84, 11, 15, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#c8d4de';
    ctx.beginPath();
    ctx.arc(s * 64, 84, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.beginPath();
  ctx.moveTo(0, -52);
  ctx.lineTo(0, -18);
  ctx.stroke();
}

// Main draw: bank rolls the whole aircraft, pitch lifts it in frame,
// stall buffet shakes it. The camera itself stays calm behind it.
export function drawAircraft(ctx, plane, timeSec) {
  const buffetX = plane.buffet > 0 ? Math.sin(timeSec * 47) * 4 * plane.buffet : 0;
  const buffetY = plane.buffet > 0 ? Math.cos(timeSec * 53) * 3 * plane.buffet : 0;
  const cx = VIEW.width / 2 + (plane.cameraOffsetX || 0) + buffetX;
  const cy = VIEW.height * 0.62 - plane.pitchDeg * 3.4 + buffetY;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(degToRad(plane.bankDeg * 0.92));
  const squash = 1 - Math.abs(plane.pitchDeg) * 0.004;
  ctx.scale(1, squash);
  tailFeathers(ctx, plane.bankDeg * 0.28);
  wingPanel(ctx, -1, plane.flapsDown ? 13 : 0);
  wingPanel(ctx, 1, plane.flapsDown ? 13 : 0);
  if (plane.gearDown) landingGear(ctx);
  fuselageAndCanopy(ctx, plane);
  propellerDisc(ctx, plane);
  // Tail strobe blinks white.
  if (Math.sin(timeSec * 4.2) > 0.72) {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, 78, 6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// Speed streaks rushing past the canopy at pace.
export function drawSpeedStreaks(ctx, plane, timeSec) {
  if (plane.speedKt < 105) return;
  const strength = clamp((plane.speedKt - 105) / 80, 0, 1);
  ctx.strokeStyle = `rgba(255,255,255,${0.16 + strength * 0.3})`;
  ctx.lineWidth = 2.4;
  for (let i = 0; i < 16; i++) {
    const seed = i * 37.7;
    const t = ((timeSec * (1.6 + strength * 2.4) + seed) % 1);
    const angle = (i / 16) * Math.PI * 2 + 0.4;
    const r0 = 190 + t * 460;
    const r1 = r0 + 46 + strength * 70;
    const cx = VIEW.width / 2;
    const cy = VIEW.height * 0.52;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(angle) * r0, cy + Math.sin(angle) * r0 * 0.62);
    ctx.lineTo(cx + Math.cos(angle) * r1, cy + Math.sin(angle) * r1 * 0.62);
    ctx.stroke();
  }
}
