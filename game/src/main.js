// Emberline Skies: Archipelago Run — main loop and screen flow.
// One job: wire flight model, world, HUD, missions, input and sound
// into one playable sortie from briefing to touchdown.

import { PALETTE, VIEW, clamp } from './config.js';
import { applyDamage, createAircraft, gradeTouchdown, stepFlight } from './flight-model.js';
import {
  EAST_RUNWAY, HOME_RUNWAY, RING_COURSE, drawPatchworkFields, drawRiver,
  drawTownAndTrees, runwayUnder,
} from './terrain-world.js';
import {
  drawBirdFlock, drawCloudDecks, drawLowSun, drawMountainLayers,
  drawSeaHorizon, drawSkyGradient,
} from './sky-and-sea.js';
import { drawPapiLights, drawRunway, drawTargetRing } from './runway-and-rings.js';
import { drawAircraft, drawPlaneShadow, drawSpeedStreaks } from './aircraft-render.js';
import {
  drawCompassStrip, drawInstrumentPanel, drawMinimap, drawMissionCard,
  drawScoreCard, drawSpeedAndAltitudeTapes, drawWarnings,
} from './hud-instruments.js';
import { MISSIONS, completeLanding, createSortie, currentMission, updateMissions } from './missions.js';
import { CONTROL_HELP, createInput } from './input-controls.js';
import { createSoundEngine } from './sound-synth.js';
import { applyShotState, shotNameFromUrl } from './shot-states.js';

const canvas = document.getElementById('sky');
const ctx = canvas.getContext('2d');
const input = createInput(canvas);
const sound = createSoundEngine();

let plane = createAircraft();
let sortie = createSortie();
let screen = 'briefing'; // briefing | flying | paused | help | ended
let endTitle = '';
let endDetail = '';
let buttons = [];
const shotName = shotNameFromUrl();
let shotOverlay = '';
if (shotName) {
  shotOverlay = applyShotState(shotName, plane, sortie);
  screen = 'flying';
}
const startTime = performance.now();
let lastFrame = performance.now();

function resetSortie() {
  plane = createAircraft();
  sortie = createSortie();
  screen = 'flying';
  endTitle = '';
  endDetail = '';
}

function endSortie(title, detail, failed) {
  screen = 'ended';
  endTitle = title;
  endDetail = detail;
  sortie.failed = failed;
}

function handleToggles() {
  if (input.consumePress('KeyG') && plane.airborne) {
    plane.gearDown = !plane.gearDown;
    sound.gearClunk();
  }
  if (input.consumePress('KeyF')) plane.flapsDown = !plane.flapsDown;
  if (input.consumePress('KeyM')) sound.toggleMute();
  if (input.consumePress('KeyH')) screen = screen === 'help' ? 'flying' : 'help';
  if (input.consumePress('KeyP') || input.consumePress('Escape')) {
    if (screen === 'flying') screen = 'paused';
    else if (screen === 'paused' || screen === 'help') screen = 'flying';
  }
  if (input.consumePress('KeyR')) resetSortie();
  if ((screen === 'briefing' || screen === 'ended')
    && (input.consumePress('Enter') || input.consumePress('Space'))) {
    sound.start();
    resetSortie();
  }
  const click = input.consumeClick();
  if (click) {
    sound.start();
    for (const button of buttons) {
      if (click.x >= button.x && click.x <= button.x + button.w
        && click.y >= button.y && click.y <= button.y + button.h) {
        sound.click();
        button.action();
        break;
      }
    }
  }
}

// Wheels meet ground: grade it, complete the landing mission, or crash.
function handleTouchdown(nowSec) {
  const east = runwayUnder(EAST_RUNWAY, plane.x, plane.y);
  const home = runwayUnder(HOME_RUNWAY, plane.x, plane.y);
  const strip = east || home;
  const verdict = gradeTouchdown(plane, strip ? strip.across : 40);
  sound.touchdownThud(verdict.grade === 'hard' || verdict.grade === 'crash');
  plane.airborne = false;
  plane.onRunway = Boolean(strip);
  plane.pitchDeg = 0;
  plane.bankDeg *= 0.3;
  if (!strip) {
    if (plane.speedKt > 62 || verdict.grade === 'crash') {
      applyDamage(plane, 100);
      sound.crashNoise();
      endSortie('DOWN IN THE FIELDS', 'The archipelago keeps this one. Press R to fly again.', true);
    } else {
      applyDamage(plane, 30);
      sortie.message = 'ROUGH FIELD LANDING — throttle up to escape the mud';
      sortie.messageUntil = nowSec + 4;
    }
    return;
  }
  applyDamage(plane, verdict.damage);
  if (verdict.grade === 'crash' || plane.crashed) {
    sound.crashNoise();
    endSortie('CRASHED ON TOUCHDOWN', verdict.label + '. Press R to fly the sortie again.', true);
    return;
  }
  if (east && currentMission(sortie).id === 'landing') {
    completeLanding(sortie, plane, verdict.label, nowSec);
    sound.missionFanfare();
    endSortie('SORTIE COMPLETE', verdict.label, false);
    return;
  }
  sortie.message = verdict.label + ' — throttle up when ready';
  sortie.messageUntil = nowSec + 4;
}

function stepSimulation(dt, nowSec) {
  const axes = input.axes();
  plane.brakes = axes.brakes;
  const wasAirborne = plane.airborne;
  const sinkBefore = plane.verticalFpm;
  stepFlight(plane, axes, dt);
  if (wasAirborne && plane.altFt <= 0 && sinkBefore < -40) handleTouchdown(nowSec);
  if (plane.crashed && screen === 'flying') {
    endSortie('AIRCRAFT LOST', 'Damage reached 100%. Press R to fly again.', true);
  }
  const event = updateMissions(sortie, plane, dt, nowSec);
  if (event === 'ring') sound.ringChime(sortie.ringsDone);
  if (event === 'mission') sound.missionFanfare();
  if (plane.fuel <= 0 && !plane.airborne && plane.speedKt < 4 && screen === 'flying') {
    endSortie('OUT OF FUEL', 'The tanks ran dry short of Kite Strip. Press R to retry.', true);
  }
  sound.update(plane, nowSec);
}

// The world, tilted by bank so the horizon rolls against the pilot.
function drawWorld(nowSec) {
  const horizonY = VIEW.horizonBase + plane.pitchDeg * 7.5;
  const cam = {
    x: plane.x, y: plane.y, altFt: Math.max(plane.altFt, 26),
    headingDeg: plane.headingDeg, horizonY,
  };
  ctx.save();
  ctx.translate(VIEW.width / 2, VIEW.height * 0.52);
  ctx.rotate((-plane.bankDeg * Math.PI) / 180 * 0.55);
  ctx.translate(-VIEW.width / 2, -VIEW.height * 0.52);
  drawSkyGradient(ctx, horizonY);
  drawLowSun(ctx, plane.headingDeg, horizonY, nowSec);
  drawCloudDecks(ctx, plane.headingDeg, horizonY, nowSec);
  drawMountainLayers(ctx, plane.headingDeg, horizonY);
  drawSeaHorizon(ctx, plane.headingDeg, horizonY, plane.x, nowSec);
  // Ground base so no sky ever shows through between fields.
  ctx.fillStyle = '#6d9a4a';
  ctx.fillRect(-VIEW.width * 0.5, horizonY, VIEW.width * 2, VIEW.height);
  drawPatchworkFields(ctx, cam);
  drawRiver(ctx, cam);
  drawRunway(ctx, cam, HOME_RUNWAY, nowSec);
  drawRunway(ctx, cam, EAST_RUNWAY, nowSec);
  drawTownAndTrees(ctx, cam);
  drawPlaneShadow(ctx, cam, plane);
  RING_COURSE.forEach((ring, i) => {
    const state = i < sortie.ringsDone ? 'done'
      : i === sortie.ringsDone && currentMission(sortie).id === 'rings' ? 'next' : 'later';
    drawTargetRing(ctx, cam, ring, i, state, nowSec);
  });
  if (currentMission(sortie).id === 'landing') drawPapiLights(ctx, cam, plane, EAST_RUNWAY);
  drawBirdFlock(ctx, nowSec, horizonY);
  ctx.restore();
}

function drawHud(nowSec) {
  drawMissionCard(ctx, plane, sortie);
  drawCompassStrip(ctx, plane, sortie);
  drawScoreCard(ctx, sortie);
  drawSpeedAndAltitudeTapes(ctx, plane);
  drawInstrumentPanel(ctx, plane, sortie);
  drawWarnings(ctx, plane, sortie, nowSec);
  if (shotName !== 'mission') drawMinimap(ctx, plane, sortie, 18, VIEW.height - 196, 118);
}

function bigPanel(x, y, w, h) {
  ctx.fillStyle = 'rgba(9,15,27,0.88)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 18);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  ctx.stroke();
}

function text(str, x, y, size, colour, align = 'center', weight = 700) {
  ctx.fillStyle = colour;
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.fillText(str, x, y);
}

function addButton(x, y, w, h, labelText, action) {
  buttons.push({ x, y, w, h, action });
  ctx.fillStyle = PALETTE.planeAccent;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 12);
  ctx.fill();
  text(labelText, x + w / 2, y + h / 2 + 9, 24, '#ffffff', 'center', 800);
}

// Briefing card over live flight: the five missions and the controls.
function drawBriefingOverlay(compact) {
  const w = compact ? 660 : 880;
  const h = compact ? 440 : 560;
  const x = compact ? 140 : VIEW.width / 2 - w / 2;
  const y = compact ? 136 : 74;
  const cx = x + w / 2;
  bigPanel(x, y, w, h);
  text('EMBERLINE SKIES', cx, y + 58, 44, '#ffd98a', 'center', 800);
  text('ARCHIPELAGO RUN · one sortie, five missions, golden hour', cx, y + 90, 19, PALETTE.hudDim);
  MISSIONS.forEach((mission, i) => {
    const my = y + 132 + i * (compact ? 47 : 52);
    const done = i < sortie.missionIndex;
    const active = i === sortie.missionIndex;
    ctx.fillStyle = done ? PALETTE.good : active ? PALETTE.ringGold : 'rgba(150,175,200,0.45)';
    ctx.beginPath();
    ctx.arc(x + 52, my - 8, 15, 0, Math.PI * 2);
    ctx.fill();
    text(done ? '✓' : String(i + 1), x + 52, my, 18, '#10131f', 'center', 800);
    text(mission.title, x + 84, my - 2, 20, active ? '#ffffff' : PALETTE.hudDim, 'left', 800);
    text(mission.brief, x + 84, my + 22, 16, PALETTE.hudDim, 'left', 600);
  });
  if (!compact) {
    text('W/S throttle · ↑↓ pitch · ←→ bank · G gear · F flaps · drag mouse to steer',
      cx, y + h - 86, 18, PALETTE.hudInk);
    addButton(cx - 150, y + h - 68, 300, 52, 'TAKE OFF  ▶', () => { sound.start(); resetSortie(); });
  } else {
    drawMinimap(ctx, plane, sortie, x + w - 156, y + h - 156, 140);
    text('W/S throttle · ↑↓ pitch · ←→ bank · G gear · F flaps', x + 36, y + h - 34, 17, PALETTE.hudInk, 'left', 700);
  }
}

function drawHelpOverlay() {
  bigPanel(VIEW.width / 2 - 320, 120, 640, 470);
  text('PILOT HANDBOOK', VIEW.width / 2, 176, 34, '#ffd98a', 'center', 800);
  CONTROL_HELP.forEach(([keys, what], i) => {
    const y = 224 + i * 34;
    text(keys, VIEW.width / 2 - 40, y, 19, '#ffffff', 'right', 800);
    text(what, VIEW.width / 2 - 16, y, 19, PALETTE.hudDim, 'left', 600);
  });
  text('Bank turns the aircraft. Climbing bleeds speed; diving gains it.', VIEW.width / 2, 572, 17, PALETTE.hudInk);
}

function drawEndedOverlay() {
  bigPanel(VIEW.width / 2 - 380, 150, 760, 420);
  text(endTitle, VIEW.width / 2, 226, 42, sortie.failed ? PALETTE.danger : '#ffd98a', 'center', 800);
  text(endDetail, VIEW.width / 2, 268, 20, PALETTE.hudInk);
  if (!sortie.failed) {
    for (let i = 0; i < 3; i++) {
      text(i < sortie.stars ? '★' : '☆', VIEW.width / 2 - 70 + i * 70, 348, 64,
        i < sortie.stars ? PALETTE.ringGold : 'rgba(150,175,200,0.5)', 'center', 800);
    }
  }
  text('SCORE ' + sortie.score + '   ·   RINGS ' + sortie.ringsDone + '/6   ·   FUEL LEFT '
    + Math.round(plane.fuel) + '%', VIEW.width / 2, 410, 22, '#ffffff', 'center', 800);
  text('Airframe ' + Math.round(100 - plane.damage) + '% · Sortie time '
    + Math.floor(sortie.elapsedSec / 60) + ':' + String(Math.floor(sortie.elapsedSec % 60)).padStart(2, '0'),
  VIEW.width / 2, 446, 19, PALETTE.hudDim);
  addButton(VIEW.width / 2 - 160, 478, 320, 54, 'FLY AGAIN  (R)', () => resetSortie());
}

function drawPausedOverlay() {
  bigPanel(VIEW.width / 2 - 260, 240, 520, 210);
  text('PAUSED', VIEW.width / 2, 316, 42, '#ffd98a', 'center', 800);
  text('P to resume · H handbook · R restart', VIEW.width / 2, 360, 19, PALETTE.hudInk);
  addButton(VIEW.width / 2 - 130, 384, 260, 48, 'RESUME', () => { screen = 'flying'; });
}

function render(nowSec) {
  buttons = [];
  ctx.clearRect(0, 0, VIEW.width, VIEW.height);
  drawWorld(nowSec);
  drawSpeedStreaks(ctx, plane, nowSec);
  drawAircraft(ctx, plane, nowSec);
  drawHud(nowSec);
  if (screen === 'briefing') drawBriefingOverlay(false);
  else if (shotOverlay === 'briefing') drawBriefingOverlay(true);
  else if (screen === 'help') drawHelpOverlay();
  else if (screen === 'paused') drawPausedOverlay();
  else if (screen === 'ended') drawEndedOverlay();
  // Vignette to seat the frame.
  const vignette = ctx.createRadialGradient(640, 360, 420, 640, 360, 820);
  vignette.addColorStop(0, 'rgba(0,0,0,0)');
  vignette.addColorStop(1, 'rgba(8,10,20,0.34)');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
}

function frame(nowMs) {
  const dt = clamp((nowMs - lastFrame) / 1000, 0, 0.05);
  lastFrame = nowMs;
  const nowSec = shotName ? 42.5 : (nowMs - startTime) / 1000;
  if (!shotName) {
    handleToggles();
    if (screen === 'flying') stepSimulation(dt, nowSec);
  }
  render(nowSec);
  requestAnimationFrame(frame);
}

render(42.5);
requestAnimationFrame(frame);
