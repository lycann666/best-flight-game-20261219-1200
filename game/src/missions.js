// The sortie: five missions with different goals, scored as one flight.
// One job: decide what the pilot is trying to do right now, and judge it.

import { headingDelta } from './config.js';
import { EAST_RUNWAY, HOME_RUNWAY, RING_COURSE, TOWN } from './terrain-world.js';
import { ringThreaded } from './runway-and-rings.js';

export const MISSIONS = [
  {
    id: 'takeoff', title: 'MISSION 1 · DEPARTURE',
    brief: 'Throttle up (W), rotate at 65 kt, climb away from Ember Field.',
    goalText: 'Take off and climb through 400 ft',
  },
  {
    id: 'rings', title: 'MISSION 2 · GOLDEN RINGS',
    brief: 'Thread all six golden rings over river, town and coast. Follow the gold arrow.',
    goalText: 'Fly through the golden rings',
  },
  {
    id: 'lowpass', title: 'MISSION 3 · RIVER RUN',
    brief: 'Drop low: skim the river past Port Sable under 320 ft at 95 kt or faster.',
    goalText: 'Low pass over the river by Port Sable',
  },
  {
    id: 'climb', title: 'MISSION 4 · TOP OF THE SKY',
    brief: 'Trade speed for height — climb to 2,400 ft.',
    goalText: 'Climb to 2,400 ft',
  },
  {
    id: 'landing', title: 'MISSION 5 · HOME AGAIN',
    brief: 'Land on Kite Strip 09. Gear G, flaps F, PAPI whites.',
    goalText: 'Land on Kite Strip 09',
  },
];

export function createSortie() {
  return {
    missionIndex: 0, ringsDone: 0, score: 0, elapsedSec: 0,
    message: '', messageUntil: 0, finished: false, failed: false,
    landingGrade: '', stars: 0, lowPassSeconds: 0, bestRingStreak: 0,
  };
}

export function currentMission(sortie) {
  return MISSIONS[Math.min(sortie.missionIndex, MISSIONS.length - 1)];
}

// Where the gold guidance arrow should point, and how far it is.
export function guidanceTarget(sortie, plane) {
  const mission = currentMission(sortie);
  let target = null;
  if (mission.id === 'rings' && sortie.ringsDone < RING_COURSE.length) {
    target = RING_COURSE[sortie.ringsDone];
  } else if (mission.id === 'lowpass') {
    target = { x: TOWN.x - 500, y: TOWN.y - 350, altFt: 240 };
  } else if (mission.id === 'landing') {
    target = { x: EAST_RUNWAY.x - 700, y: EAST_RUNWAY.y, altFt: 420 };
  } else if (mission.id === 'takeoff') {
    target = { x: HOME_RUNWAY.x, y: HOME_RUNWAY.y + 1600, altFt: 500 };
  }
  if (!target) return null;
  const dx = target.x - plane.x;
  const dy = target.y - plane.y;
  const bearing = (Math.atan2(dx, dy) * 180) / Math.PI;
  return {
    ...target,
    distanceM: Math.hypot(dx, dy),
    turnDeg: headingDelta(plane.headingDeg, bearing),
  };
}

function advance(sortie, points, message, nowSec) {
  sortie.score += points;
  sortie.missionIndex += 1;
  sortie.message = message;
  sortie.messageUntil = nowSec + 4.2;
  if (sortie.missionIndex >= MISSIONS.length) sortie.finished = true;
}

// Check mission progress each step; returns an event name for sound/UI.
export function updateMissions(sortie, plane, dt, nowSec) {
  if (sortie.finished || sortie.failed) return '';
  sortie.elapsedSec += dt;
  const mission = currentMission(sortie);

  if (mission.id === 'takeoff' && plane.airborne && plane.altFt >= 400) {
    advance(sortie, 300, 'AIRBORNE! Ember Field falls away below.', nowSec);
    return 'mission';
  }
  if (mission.id === 'rings') {
    const ring = RING_COURSE[sortie.ringsDone];
    if (ring && ringThreaded(plane, ring)) {
      sortie.ringsDone += 1;
      sortie.score += 250;
      sortie.bestRingStreak = Math.max(sortie.bestRingStreak, sortie.ringsDone);
      sortie.message = sortie.ringsDone >= RING_COURSE.length
        ? 'ALL SIX RINGS! The archipelago salutes you.'
        : `RING ${sortie.ringsDone} OF 6 — beautiful line!`;
      sortie.messageUntil = nowSec + 3.4;
      if (sortie.ringsDone >= RING_COURSE.length) {
        sortie.missionIndex += 1;
        return 'mission';
      }
      return 'ring';
    }
  }
  if (mission.id === 'lowpass') {
    const nearRiverTown = Math.hypot(plane.x - (TOWN.x - 500), plane.y - (TOWN.y - 350)) < 950;
    if (nearRiverTown && plane.altFt < 320 && plane.altFt > 40 && plane.speedKt >= 95) {
      sortie.lowPassSeconds += dt;
      if (sortie.lowPassSeconds >= 2.2) {
        advance(sortie, 450, 'RIVER RUN COMPLETE — Port Sable waves from the quay!', nowSec);
        return 'mission';
      }
    } else {
      sortie.lowPassSeconds = Math.max(0, sortie.lowPassSeconds - dt);
    }
  }
  if (mission.id === 'climb' && plane.altFt >= 2400) {
    advance(sortie, 500, '2,400 FT — the whole archipelago in one glance.', nowSec);
    return 'mission';
  }
  return '';
}

// Final scoring once the wheels are down at Kite Strip.
export function completeLanding(sortie, plane, gradeLabel, nowSec) {
  sortie.landingGrade = gradeLabel;
  const landingPoints = { greased: 800, firm: 550, hard: 260, belly: 120, crash: 0 };
  const key = gradeLabel.toLowerCase().includes('greased') ? 'greased'
    : gradeLabel.toLowerCase().includes('hard') ? 'hard'
    : gradeLabel.toLowerCase().includes('belly') ? 'belly'
    : gradeLabel.toLowerCase().includes('crash') ? 'crash' : 'firm';
  sortie.score += landingPoints[key] || 0;
  sortie.score += Math.round(plane.fuel * 4); // fuel discipline pays
  sortie.score += Math.max(0, 600 - Math.round(sortie.elapsedSec)); // brisk sorties pay
  sortie.score -= Math.round(plane.damage * 6);
  sortie.stars = sortie.score >= 3300 ? 3 : sortie.score >= 2400 ? 2 : sortie.score >= 1200 ? 1 : 0;
  sortie.message = gradeLabel;
  sortie.messageUntil = nowSec + 6;
  sortie.finished = true;
  sortie.missionIndex = MISSIONS.length;
}
