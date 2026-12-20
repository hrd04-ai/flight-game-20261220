// Coral Wings entry point: game state machine (title, flying, map, pause,
// summary), the fixed-step loop, screenshot staging and button handling.
import { W, H } from './config.js';
import { makeClouds, makeBirds, makeHouses, RINGS } from './world.js';
import { freshRun, stepFlight } from './physics.js';
import { drawScene } from './render.js';
import { drawHud, drawTitle, drawMap, drawPause, drawSummary } from './hud.js';
import { Input } from './input.js';
import { SoundBank } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 1);
const shot = params.get('shot');
const input = new Input(canvas);
const sound = new SoundBank();
const world = { clouds: makeClouds(seed), birds: makeBirds(seed), houses: makeHouses() };

let mode = 'title';
let run = freshRun(seed);
let time = 0;

// Deterministic staged states for the entry screenshots, reached through the
// same state the real game uses.
function stageShot(name) {
  run = freshRun(seed);
  const p = run.plane;
  if (name === 'title') {
    Object.assign(p, { x: -500, z: 1500, alt: 520, heading: 24, pitch: 4, roll: -14, speed: 112, throttle: 0.72, airborne: true });
    run.score = 0; mode = 'title';
  } else if (name === 'course') {
    Object.assign(p, { x: 1620, z: 3600, alt: 540, heading: 39, pitch: 3, roll: -17, speed: 118, throttle: 0.78, airborne: true, vspeed: 240 });
    run.score = 2450; run.ringsDone = 1; run.nextRing = 1; run.timer = 96;
    run.message = 'Ring 2 ahead — dead centre pays bonus';
    run.messageT = 99; mode = 'flying';
  } else if (name === 'approach') {
    Object.assign(p, { x: 18, z: -2350, alt: 235, heading: 1, pitch: -3, roll: 4, speed: 76, throttle: 0.34, airborne: true, vspeed: -310 });
    run.score = 6890; run.ringsDone = 10; run.nextRing = 10; run.timer = 402;
    run.message = 'Final approach — flare over the numbers';
    run.messageT = 99; mode = 'flying';
  } else if (name === 'summary') {
    Object.assign(p, { x: 60, z: -1500, alt: 330, heading: 2, pitch: -2, roll: -6, speed: 84, throttle: 0.4, airborne: true, vspeed: -220 });
    run.score = 7840; run.ringsDone = 10; run.nextRing = 10; run.timer = 431;
    run.bestCentre = 0.94; run.fuel = 148;
    run.finished = { kind: 'landed', why: 'Greased it!', bonus: 900 };
    mode = 'summary';
  }
  time = 12.5;
}
if (shot) stageShot(shot);

function startRun() {
  run = freshRun(seed);
  mode = 'flying';
  sound.ensure();
  sound.click();
}

function handleClick(click) {
  if (!click) return;
  sound.ensure();
  if (mode === 'title' && Math.abs(click.x - W / 2) < 190 && Math.abs(click.y - 408) < 48) startRun();
  else if (mode === 'summary' && Math.abs(click.x - W / 2) < 190 && Math.abs(click.y - 557) < 44) startRun();
  else if (mode === 'pause') mode = 'flying';
  else if (mode === 'map') mode = 'flying';
}

let last = performance.now();
let accumulator = 0;
function frame(now) {
  requestAnimationFrame(frame);
  let dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (!shot) time += dt;

  handleClick(input.takeClick());
  if (input.pressed('KeyM')) { sound.muted = !sound.muted; }
  if (input.pressed('KeyR') && mode !== 'title') startRun();
  if (mode === 'title' && (input.pressed('Enter') || input.pressed('Space'))) startRun();
  if (mode === 'flying' && input.pressed('KeyP')) mode = 'pause';
  else if (mode === 'pause' && input.pressed('KeyP')) mode = 'flying';
  if (mode === 'flying' && input.pressed('KeyN')) mode = 'map';
  else if (mode === 'map' && input.pressed('KeyN')) mode = 'flying';

  if (mode === 'flying' && !shot) {
    accumulator += dt;
    const step = 1 / 60;
    let guard = 0;
    while (accumulator >= step && guard++ < 8) {
      stepFlight(run, input.snapshot(), step, sound);
      accumulator -= step;
      if (run.finished) { mode = 'summary'; break; }
    }
  }
  if (mode === 'title' && !shot) {
    // Gentle autopilot drift behind the title so the scene lives.
    const p = run.plane;
    p.heading = (p.heading + dt * 2.2) % 360;
    p.x += Math.sin(p.heading * Math.PI / 180) * dt * 42;
    p.z += Math.cos(p.heading * Math.PI / 180) * dt * 42;
    p.roll = Math.sin(time * 0.5) * 13;
    if (Math.hypot(p.x, p.z) > 4200) { p.x = -500; p.z = 1500; }
  }

  sound.update(run.plane.throttle, run.plane.speed, run.plane.airborne);
  drawScene(ctx, run, world, time);
  if (mode !== 'title') drawHud(ctx, run, time);
  if (mode === 'title') drawTitle(ctx, run, time);
  if (mode === 'map') drawMap(ctx, run);
  if (mode === 'pause') drawPause(ctx);
  if (mode === 'summary') drawSummary(ctx, run);
  void RINGS;
}
requestAnimationFrame(frame);
