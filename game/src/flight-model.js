// Flight model: throttle, pitch, bank, speed, stall, fuel and damage.
// One job: turn pilot input into believable aircraft state, step by step.

import { FLIGHT, clamp, degToRad, normaliseHeading } from './config.js';

export function createAircraft() {
  return {
    x: 0, y: -620, // metres east / north of the home field centre
    altFt: 0, speedKt: 0, headingDeg: 0,
    pitchDeg: 0, bankDeg: 0, throttle: 0,
    verticalFpm: 0, fuel: FLIGHT.fuelCapacity, damage: 0,
    gearDown: true, flapsDown: false, brakes: false,
    airborne: false, stalled: false, buffet: 0,
    propAngle: 0, onRunway: true, crashed: false,
  };
}

// Where the aircraft sits for a screenshot state, mid-sortie and lit.
export function placeAircraft(plane, spot) {
  Object.assign(plane, spot);
  plane.airborne = plane.altFt > 5;
  plane.onRunway = !plane.airborne;
  return plane;
}

function targetSpeedKt(plane) {
  const power = plane.throttle * FLIGHT.maxSpeedKt;
  const climbCost = plane.pitchDeg * 2.6; // climbing bleeds speed, diving gains it
  const drag = (plane.gearDown ? FLIGHT.gearDragKt : 0)
    + (plane.flapsDown ? FLIGHT.flapDragKt : 0)
    + Math.abs(plane.bankDeg) * 0.22;
  return clamp(power - climbCost - drag, 0, FLIGHT.maxSpeedKt + 30);
}

export function stallSpeedKt(plane) {
  return FLIGHT.stallSpeedKt - (plane.flapsDown ? FLIGHT.flapLiftKt : 0)
    + Math.abs(plane.bankDeg) * 0.14;
}

// Advance the aircraft one step. `input` carries pitch/roll/throttle axes
// in -1..1 plus one-shot toggles already applied by the caller.
export function stepFlight(plane, input, dt) {
  if (plane.crashed) return plane;

  plane.throttle = clamp(plane.throttle + input.throttleAxis * dt * 0.55, 0, 1);
  if (plane.fuel <= 0) plane.throttle = Math.max(0, plane.throttle - dt * 0.4);

  // Controls answer at every speed, but bite harder with airflow.
  const authority = clamp(plane.speedKt / 95, 0.25, 1.15);
  const wantedBank = input.rollAxis * 52;
  plane.bankDeg += clamp(wantedBank - plane.bankDeg, -70 * dt, 70 * dt);
  if (Math.abs(input.rollAxis) < 0.02) plane.bankDeg *= Math.pow(0.35, dt); // wings level themselves

  let wantedPitch = plane.airborne ? input.pitchAxis * 17 : Math.max(0, input.pitchAxis) * 9;
  if (plane.stalled) wantedPitch = Math.min(wantedPitch, -7); // the nose drops, like it or not
  plane.pitchDeg += clamp(wantedPitch - plane.pitchDeg, -26 * dt, 26 * dt);
  if (Math.abs(input.pitchAxis) < 0.02 && plane.airborne) plane.pitchDeg *= Math.pow(0.5, dt);

  // Bank is what turns the aircraft; yaw follows the bank.
  const turnRate = plane.airborne ? Math.sin(degToRad(plane.bankDeg)) * 21 * authority : input.rollAxis * 9;
  plane.headingDeg = normaliseHeading(plane.headingDeg + turnRate * dt);

  const goal = targetSpeedKt(plane);
  const spool = plane.speedKt < goal ? 11 : 16; // knots per second
  plane.speedKt += clamp(goal - plane.speedKt, -spool * dt, spool * dt);
  if (plane.brakes && !plane.airborne) plane.speedKt = Math.max(0, plane.speedKt - 26 * dt);

  plane.stalled = plane.airborne && plane.speedKt < stallSpeedKt(plane);
  plane.buffet = plane.stalled ? Math.min(1, plane.buffet + dt * 3) : Math.max(0, plane.buffet - dt * 3);
  if (plane.stalled) plane.pitchDeg = Math.max(-14, plane.pitchDeg - 13 * dt); // nose drops

  const liftFpm = plane.airborne
    ? Math.sin(degToRad(plane.pitchDeg)) * plane.speedKt * 30
      - Math.max(0, stallSpeedKt(plane) - plane.speedKt) * 26
    : (plane.speedKt > stallSpeedKt(plane) + 6 && plane.pitchDeg > 3
        ? (plane.pitchDeg - 3) * 160 : 0);
  plane.verticalFpm += (liftFpm - plane.verticalFpm) * Math.min(1, dt * 2.4);
  plane.altFt = Math.max(0, plane.altFt + (plane.verticalFpm / 60) * dt);
  if (plane.altFt > 6) { plane.airborne = true; plane.onRunway = false; }

  const metresPerSecond = plane.speedKt * 0.5144;
  plane.x += Math.sin(degToRad(plane.headingDeg)) * metresPerSecond * dt;
  plane.y += Math.cos(degToRad(plane.headingDeg)) * metresPerSecond * dt;
  plane.x = clamp(plane.x, -FLIGHT.worldBoundM, FLIGHT.worldBoundM);
  plane.y = clamp(plane.y, -FLIGHT.worldBoundM, FLIGHT.worldBoundM);

  plane.fuel = Math.max(0, plane.fuel - plane.throttle * FLIGHT.fuelBurnPerSecond * dt * 1.6);
  plane.propAngle = (plane.propAngle + dt * (6 + plane.throttle * 46)) % (Math.PI * 2);
  return plane;
}

// Touchdown quality from sink rate, speed and centreline offset.
export function gradeTouchdown(plane, centrelineOffsetM) {
  const sink = -plane.verticalFpm;
  if (!plane.gearDown) return { grade: 'belly', damage: 34, label: 'BELLY LANDING — gear was up!' };
  if (sink > 950 || plane.speedKt > 118 || Math.abs(plane.bankDeg) > 16) {
    return { grade: 'crash', damage: 100, label: 'CRASHED on touchdown' };
  }
  if (sink > 520 || Math.abs(centrelineOffsetM) > 16) {
    return { grade: 'hard', damage: 22, label: 'HARD LANDING — the gear groans' };
  }
  if (sink < 220 && Math.abs(centrelineOffsetM) < 7 && plane.speedKt < 82) {
    return { grade: 'greased', damage: 0, label: 'GREASED IT — barely a chirp' };
  }
  return { grade: 'firm', damage: 4, label: 'Firm arrival, safely down' };
}

export function applyDamage(plane, amount) {
  plane.damage = clamp(plane.damage + amount, 0, 100);
  if (plane.damage >= 100) plane.crashed = true;
  return plane.damage;
}
