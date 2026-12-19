// Deterministic screenshot states (?shot=cover|rings|landing|mission).
// One job: park the sortie at a photogenic, honest moment of real play
// so screenshots are true renders of the game's own code.

import { placeAircraft } from './flight-model.js';

const SHOTS = {
  // Chase view banking toward ring 3, town and river below, Kite Strip
  // far ahead, full HUD and lit panel.
  cover: {
    plane: {
      x: 1390, y: 2010, altFt: 928, speedKt: 128, headingDeg: 72,
      pitchDeg: 2, bankDeg: -14, throttle: 0.78, verticalFpm: 240,
      fuel: 76, damage: 0, gearDown: false, flapsDown: false, propAngle: 0.7,
    },
    sortie: { missionIndex: 1, ringsDone: 2, score: 1450, elapsedSec: 154 },
    overlay: '',
  },
  // Threading ring 4 over the patchwork, progress pips lit.
  rings: {
    plane: {
      x: 2440, y: 1995, altFt: 745, speedKt: 134, headingDeg: 101,
      pitchDeg: -2, bankDeg: 11, throttle: 0.82, verticalFpm: -180,
      fuel: 68, damage: 0, gearDown: false, flapsDown: false, propAngle: 2.1,
    },
    sortie: {
      missionIndex: 1, ringsDone: 3, score: 1980, elapsedSec: 221,
      message: 'RING 3 OF 6 — beautiful line!', messageUntil: 9999,
    },
    overlay: '',
  },
  // Final approach to Kite Strip 09: gear and flaps down, PAPI lit,
  // speed and altitude low and readable.
  landing: {
    plane: {
      x: 2520, y: 2600, altFt: 315, speedKt: 73, headingDeg: 90,
      pitchDeg: -3, bankDeg: 0, throttle: 0.34, verticalFpm: -460,
      fuel: 41, damage: 4, gearDown: true, flapsDown: true, propAngle: 1.2,
    },
    sortie: { missionIndex: 4, ringsDone: 6, score: 2860, elapsedSec: 402 },
    overlay: '',
  },
  // Mission briefing card and archipelago map over live flight.
  mission: {
    plane: {
      x: 620, y: 1180, altFt: 1120, speedKt: 118, headingDeg: 38,
      pitchDeg: 4, bankDeg: -8, throttle: 0.7, verticalFpm: 520,
      fuel: 83, damage: 0, gearDown: false, flapsDown: false, propAngle: 0.3, cameraOffsetX: 245,
    },
    sortie: { missionIndex: 1, ringsDone: 1, score: 820, elapsedSec: 96 },
    overlay: 'briefing',
  },
};

export function shotNameFromUrl() {
  const params = new URLSearchParams(window.location.search);
  const name = params.get('shot');
  return name && SHOTS[name] ? name : '';
}

// Apply a shot state; returns the overlay the frame should show.
export function applyShotState(name, plane, sortie) {
  const shot = SHOTS[name];
  if (!shot) return '';
  placeAircraft(plane, { ...shot.plane });
  Object.assign(sortie, { message: '', messageUntil: 0, finished: false, failed: false }, shot.sortie);
  return shot.overlay;
}
