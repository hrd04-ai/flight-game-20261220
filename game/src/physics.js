// Flight model: throttle, pitch, roll-to-turn, lift, stall, wind, thermals,
// ground roll, takeoff rotation, touchdown grading and crash checks.
import { TUNING, clamp, wrapDeg, DEG } from './config.js';
import { RINGS, terrainHeight } from './world.js';

export function freshPlane() {
  return {
    x: 0, z: -620, alt: 66, heading: 0, pitch: 0, roll: 0,
    speed: 0, throttle: 0, airborne: false, vspeed: 0,
  };
}

export function freshRun(seed) {
  return {
    plane: freshPlane(), score: 0, ringsDone: 0, nextRing: 0,
    timer: 0, fuel: TUNING.fuelSeconds, windDir: 40 + (seed % 5) * 30,
    windKt: 6 + (seed % 4) * 2, message: 'Throttle up — hold Shift',
    messageT: 6, stall: false, finished: null, started: false,
    thermal: false, bestCentre: 0,
  };
}

function ringCheck(run, sound) {
  if (run.nextRing >= RINGS.length) return;
  const ring = RINGS[run.nextRing];
  const p = run.plane;
  const d = Math.hypot(p.x - ring.x, p.z - ring.z);
  const da = Math.abs(p.alt - ring.alt);
  if (d < TUNING.ringRadius && da < 85) {
    const centre = 1 - Math.min(1, Math.hypot(d, da) / 130);
    const perfect = centre > 0.72;
    const points = Math.round(300 + centre * 500 + (perfect ? 250 : 0));
    run.score += points;
    run.bestCentre = Math.max(run.bestCentre, centre);
    run.ringsDone += 1; run.nextRing += 1;
    run.message = perfect ? `Dead centre! +${points}` : `Ring ${run.ringsDone}/10  +${points}`;
    run.messageT = 3.2;
    sound.ring(perfect);
    if (run.nextRing >= RINGS.length) {
      run.message = 'Course complete — land back home!';
      run.messageT = 6;
    }
  }
}

export function stepFlight(run, input, dt, sound) {
  const p = run.plane;
  if (run.finished) return;
  run.timer += dt;
  run.messageT = Math.max(0, run.messageT - dt);

  if (input.throttleUp) p.throttle = clamp(p.throttle + dt * 0.55, 0, 1);
  if (input.throttleDown) p.throttle = clamp(p.throttle - dt * 0.7, 0, 1);
  if (run.fuel > 0) run.fuel = Math.max(0, run.fuel - dt * (0.25 + p.throttle));
  const power = run.fuel > 0 ? p.throttle : 0;

  // Pitch and roll ease back toward level when hands come off.
  const pitchIn = (input.pitchUp ? 1 : 0) - (input.pitchDown ? 1 : 0) + input.mousePitch;
  const rollIn = (input.rollRight ? 1 : 0) - (input.rollLeft ? 1 : 0) + input.mouseRoll;
  p.pitch = clamp(p.pitch + pitchIn * dt * 26 - p.pitch * dt * 0.55, -24, 26);
  p.roll = clamp(p.roll + rollIn * dt * 68 - p.roll * dt * 1.5, -62, 62);

  const targetKt = 26 + power * (TUNING.maxKt - 26) - Math.max(0, p.pitch) * 1.15 + Math.max(0, -p.pitch) * 1.5;
  const accel = p.airborne ? 0.22 : 0.34;
  p.speed += (targetKt - p.speed) * Math.min(1, dt * accel * 3.2);
  if (!p.airborne && input.brake) p.speed = Math.max(0, p.speed - dt * 46);
  p.speed = clamp(p.speed, 0, 190);

  if (p.airborne) p.heading = wrapDeg(p.heading + Math.sin(p.roll * DEG) * dt * 21 * (105 / Math.max(55, p.speed)));

  run.stall = p.airborne && p.speed < TUNING.stallKt && p.pitch > 4;
  if (run.stall && Math.floor(run.timer * 3) !== Math.floor((run.timer - dt) * 3)) sound.stall();

  // Volcano thermal: a rising column of warm air west of the course.
  const thD = Math.hypot(p.x + 2600, p.z - 5200);
  run.thermal = p.airborne && thD < 900 && p.alt < 1500;
  const thermalLift = run.thermal ? 260 : 0;

  const liftFrac = clamp((p.speed - 38) / 42, 0, 1.25);
  let climb = (p.pitch * 13.5 * liftFrac) - (run.stall ? 520 : 0) + thermalLift;
  if (p.speed < 44) climb -= (44 - p.speed) * 9;
  p.vspeed = p.airborne ? climb : 0;

  const ground = Math.max(0, terrainHeight(p.x, p.z));
  const mps = p.speed * 0.514;
  const windPush = run.windKt * 0.514;
  p.x += (Math.sin(p.heading * DEG) * mps + Math.sin(run.windDir * DEG) * windPush * (p.airborne ? 0.55 : 0)) * dt;
  p.z += (Math.cos(p.heading * DEG) * mps + Math.cos(run.windDir * DEG) * windPush * (p.airborne ? 0.55 : 0)) * dt;

  if (!p.airborne) {
    const onStrip = Math.abs(p.x) < 80 && Math.abs(p.z) < 800;
    p.alt = onStrip ? 66 : ground + 4;
    p.pitch = clamp(p.pitch, -2, 14);
    if (p.speed >= TUNING.rotateKt && p.pitch > 5) {
      p.airborne = true; run.started = true;
      run.message = 'Airborne! Chase the glowing ring';
      run.messageT = 3.5;
    } else if (p.speed > 18 && run.messageT <= 0) {
      run.message = p.speed >= TUNING.rotateKt ? 'Rotate — pull up!' : 'Rolling… build speed';
      run.messageT = 1.2;
    }
    // Rolling off the island into the sea ends the run.
    if (ground <= 1 && Math.hypot(p.x, p.z) > 1450 && p.speed > 12) {
      run.finished = { kind: 'crash', why: 'You rolled into the lagoon.' };
      sound.thump(true);
    }
    return;
  }

  p.alt += p.vspeed * 0.03 * dt; // arcade climb: ~6x real fpm-to-m/s
  run.airTime = (run.airTime || 0) + dt;
  ringCheck(run, sound);

  const floor = Math.max(0, terrainHeight(p.x, p.z));
  const onRunway = Math.abs(p.x) < 70 && Math.abs(p.z) < 760 && floor < 90;
  if (p.alt <= (onRunway ? 67 : floor + 5) && p.vspeed < 60 && (run.airTime || 0) > 2.5) {
    const sink = -p.vspeed;
    if (onRunway && p.speed < 118 && sink < 620 && Math.abs(p.roll) < 26) {
      const grade = sink < 190 && p.speed < 82 ? 'Greased it!' : sink < 380 ? 'Smooth touchdown' : 'Firm arrival';
      const bonus = grade === 'Greased it!' ? 900 : grade === 'Smooth touchdown' ? 550 : 260;
      run.score += bonus + run.ringsDone * 40;
      run.finished = { kind: 'landed', why: grade, bonus };
      p.alt = 66; p.airborne = false;
      sound.thump(grade === 'Firm arrival');
      sound.fanfare();
    } else {
      run.finished = {
        kind: 'crash',
        why: floor <= 1 ? 'You ditched in the sea — rescue boat inbound.'
          : onRunway ? 'Too fast or too steep for the strip.'
          : 'You clipped the island terrain.',
      };
      sound.thump(true);
    }
  }
  if (run.fuel <= 0 && p.airborne && run.messageT <= 0) {
    run.message = 'Tanks dry — glide her home!';
    run.messageT = 3;
  }
}

export function rankTitle(run) {
  if (run.finished && run.finished.kind === 'crash') return 'Lagoon Legend';
  if (run.ringsDone >= 10 && run.score >= 7200) return 'Archipelago Ace';
  if (run.ringsDone >= 8) return 'Ring Runner';
  if (run.ringsDone >= 5) return 'Island Hopper';
  if (run.ringsDone >= 2) return 'Sunday Flyer';
  return 'First Solo';
}
