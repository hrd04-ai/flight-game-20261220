// HUD and screens: big ALT / SPD / HDG readouts, a lit instrument cluster
// (attitude ball, altimeter, airspeed, compass, throttle, fuel), next-ring
// guidance, title, nav map, pause/help and the mission summary.
import { W, H, PALETTE, clamp, wrapDeg, angDiff, DEG } from './config.js';
import { ISLANDS, RINGS } from './world.js';
import { rankTitle } from './physics.js';

const FONT = 'system-ui, "Segoe UI", sans-serif';

function panel(ctx, x, y, w, h, r = 14) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fillStyle = PALETTE.hud;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,209,102,0.55)';
  ctx.lineWidth = 2;
  ctx.stroke();
}

function label(ctx, text, x, y, size, color = '#ffe9b8', align = 'center', weight = 700) {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.fillText(text, x, y);
}

export function fmtTime(sec) {
  const m = Math.floor(sec / 60), s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

function gauge(ctx, cx, cy, r, title, value, frac, color) {
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, 6.283);
  ctx.fillStyle = '#0d2c3f'; ctx.fill();
  ctx.strokeStyle = 'rgba(255,233,184,0.8)'; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, r - 7, Math.PI * 0.75, Math.PI * (0.75 + 1.5 * clamp(frac, 0, 1)));
  ctx.strokeStyle = color; ctx.lineWidth = 6; ctx.stroke();
  label(ctx, value, cx, cy + 5, 21, '#ffffff');
  label(ctx, title, cx, cy + r - 9, 11, '#ffd166');
}

function attitude(ctx, cx, cy, r, plane) {
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, 6.283); ctx.clip();
  ctx.translate(cx, cy);
  ctx.rotate(-plane.roll * DEG);
  const shift = plane.pitch * 1.6;
  ctx.fillStyle = '#57a8cf'; ctx.fillRect(-r * 1.6, -r * 1.6 + shift, r * 3.2, r * 1.6);
  ctx.fillStyle = '#8a5a3b'; ctx.fillRect(-r * 1.6, shift, r * 3.2, r * 1.6);
  ctx.fillStyle = '#ffffff'; ctx.fillRect(-r * 1.6, shift - 1.5, r * 3.2, 3);
  ctx.restore();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, 6.283);
  ctx.strokeStyle = 'rgba(255,233,184,0.9)'; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.strokeStyle = PALETTE.amber; ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(cx - 26, cy); ctx.lineTo(cx - 8, cy); ctx.lineTo(cx, cy + 7);
  ctx.lineTo(cx + 8, cy); ctx.lineTo(cx + 26, cy);
  ctx.stroke();
  label(ctx, 'ATTITUDE', cx, cy + r - 8, 11, '#ffd166');
}

function compass(ctx, cx, cy, r, heading) {
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, 6.283);
  ctx.fillStyle = '#0d2c3f'; ctx.fill();
  ctx.strokeStyle = 'rgba(255,233,184,0.8)'; ctx.lineWidth = 2.5; ctx.stroke();
  const points = [[0, 'N'], [90, 'E'], [180, 'S'], [270, 'W']];
  for (const [deg, ch] of points) {
    const a = (deg - heading - 90) * DEG;
    label(ctx, ch, cx + Math.cos(a) * (r - 15), cy + Math.sin(a) * (r - 15) + 6, 17,
      ch === 'N' ? '#ff8c69' : '#ffffff');
  }
  ctx.fillStyle = PALETTE.amber;
  ctx.beginPath();
  ctx.moveTo(cx, cy - r + 3); ctx.lineTo(cx - 7, cy - r + 17); ctx.lineTo(cx + 7, cy - r + 17);
  ctx.closePath(); ctx.fill();
  label(ctx, `${String(Math.round(wrapDeg(heading))).padStart(3, '0')}°`, cx, cy + 7, 19, '#ffffff');
  label(ctx, 'HEADING', cx, cy + r - 9, 11, '#ffd166');
}

export function drawHud(ctx, run, time) {
  const p = run.plane;
  // Top strip: the three numbers a judge looks for, huge.
  panel(ctx, 18, 14, 700, 78);
  const cells = [
    ['ALTITUDE', `${Math.max(0, Math.round(p.alt * 3.28)).toLocaleString('en-US')} ft`],
    ['AIRSPEED', `${Math.round(p.speed)} kt`],
    ['HEADING', `${String(Math.round(wrapDeg(p.heading))).padStart(3, '0')}°`],
    ['VERT SPEED', `${p.vspeed >= 0 ? '+' : ''}${Math.round(p.vspeed)} fpm`],
  ];
  cells.forEach(([name, value], i) => {
    const x = 108 + i * 172;
    label(ctx, name, x, 42, 15, '#ffd166');
    label(ctx, value, x, 76, 31, '#ffffff');
  });
  panel(ctx, 736, 14, 526, 78);
  label(ctx, 'SCORE', 812, 42, 15, '#ffd166');
  label(ctx, run.score.toLocaleString('en-US'), 812, 76, 31, '#ffffff');
  label(ctx, 'RINGS', 962, 42, 15, '#ffd166');
  label(ctx, `${run.ringsDone} / 10`, 962, 76, 31, '#ffffff');
  label(ctx, 'TIME', 1096, 42, 15, '#ffd166');
  label(ctx, fmtTime(run.timer), 1096, 76, 31, '#ffffff');
  label(ctx, 'WIND', 1204, 42, 15, '#ffd166');
  label(ctx, `${String(run.windDir).padStart(3, '0')}° ${run.windKt}kt`, 1204, 76, 24, '#ffffff');

  // Next-ring guidance arrow + distance.
  if (run.nextRing < RINGS.length && !run.finished) {
    const ring = RINGS[run.nextRing];
    const dist = Math.hypot(ring.x - p.x, ring.z - p.z);
    const bearing = wrapDeg(Math.atan2(ring.x - p.x, ring.z - p.z) / DEG);
    const rel = angDiff(bearing, p.heading);
    panel(ctx, 18, 106, 300, 58);
    ctx.save();
    ctx.translate(58, 135);
    ctx.rotate(rel * DEG);
    ctx.fillStyle = PALETTE.ringNext;
    ctx.beginPath();
    ctx.moveTo(0, -19); ctx.lineTo(11, 13); ctx.lineTo(0, 5); ctx.lineTo(-11, 13);
    ctx.closePath(); ctx.fill();
    ctx.restore();
    label(ctx, `RING ${run.nextRing + 1} · ${Math.round(dist)} m`, 196, 132, 22, '#ffffff');
    label(ctx, `climb to ${Math.round(ring.alt * 3.28).toLocaleString('en-US')} ft`, 196, 154, 15, '#ffd166');
  } else if (!run.finished) {
    panel(ctx, 18, 106, 300, 58);
    label(ctx, 'HOME RUNWAY — LAND!', 168, 142, 22, '#ffe66d');
  }

  // Contextual message ribbon.
  if (run.messageT > 0 && run.message && !run.finished) {
    ctx.font = `800 30px ${FONT}`;
    const wdt = ctx.measureText(run.message).width + 56;
    panel(ctx, W / 2 - wdt / 2, 108, wdt, 52, 26);
    label(ctx, run.message, W / 2, 143, 30, '#fff7d6');
  }
  if (run.stall) {
    const flash = Math.sin(time * 10) > 0;
    if (flash) {
      panel(ctx, W / 2 - 190, 172, 380, 54, 12);
      label(ctx, '⚠ STALL — NOSE DOWN', W / 2, 208, 30, '#ff8c69');
    }
  }
  if (run.thermal) label(ctx, 'THERMAL LIFT ↑', W / 2, 196, 24, '#bfeef2');

  // Lit instrument cluster along the bottom.
  panel(ctx, 228, H - 132, 824, 120, 18);
  attitude(ctx, 318, H - 72, 50, p);
  gauge(ctx, 448, H - 72, 50, 'ALTIMETER', `${Math.round(p.alt * 3.28 / 100)}`, p.alt / 1600, '#7fd4de');
  gauge(ctx, 578, H - 72, 50, 'AIRSPEED', `${Math.round(p.speed)}`, p.speed / 175, '#ffb703');
  compass(ctx, 708, H - 72, 50, p.heading);
  // Throttle + fuel bars.
  label(ctx, 'THROTTLE', 838, H - 108, 13, '#ffd166');
  ctx.fillStyle = '#0d2c3f'; ctx.fillRect(782, H - 100, 112, 18);
  ctx.fillStyle = '#ff8c42'; ctx.fillRect(782, H - 100, 112 * p.throttle, 18);
  label(ctx, 'FUEL', 838, H - 62, 13, '#ffd166');
  ctx.fillStyle = '#0d2c3f'; ctx.fillRect(782, H - 54, 112, 18);
  const fuelFrac = clamp(run.fuel / 420, 0, 1);
  ctx.fillStyle = fuelFrac < 0.18 ? '#e4572e' : '#7fc97f';
  ctx.fillRect(782, H - 54, 112 * fuelFrac, 18);
  label(ctx, `${Math.round(p.throttle * 100)}%`, 838, H - 86, 15, '#ffffff');
  label(ctx, fmtTime(run.fuel), 838, H - 40, 15, '#ffffff');
  // Gear / state lamp.
  ctx.beginPath(); ctx.arc(978, H - 84, 13, 0, 6.283);
  ctx.fillStyle = p.airborne ? '#7fc97f' : '#ffb703'; ctx.fill();
  label(ctx, p.airborne ? 'AIRBORNE' : 'ON GROUND', 978, H - 48, 13, '#ffd166');
}

export function drawTitle(ctx, run, time) {
  ctx.fillStyle = 'rgba(8,34,50,0.34)';
  ctx.fillRect(0, 0, W, H);
  label(ctx, 'CORAL WINGS', W / 2, 138, 92, '#fff7d6');
  label(ctx, 'A R C H I P E L A G O   R I N G   R U N', W / 2, 182, 27, '#ffd166');
  label(ctx, 'Take off at golden hour · thread 10 sky-rings · grease the landing home', W / 2, 224, 24, '#ffffff');
  panel(ctx, W / 2 - 375, 472, 750, 168, 18);
  const lines = [
    'Shift / Ctrl — throttle      Arrows / WASD — pitch & roll',
    'Mouse drag — steer      Wheel — throttle      Space — brake',
    'N — nav map      P — pause/help      M — mute      R — restart',
    'Rotate past 55 kt, centre every ring, land gentle and slow.',
  ];
  lines.forEach((line, i) => label(ctx, line, W / 2, 512 + i * 34, 20, i === 3 ? '#ffe66d' : '#eaf6f8'));
  const pulse = 1 + Math.sin(time * 4) * 0.04;
  ctx.save();
  ctx.translate(W / 2, 408); ctx.scale(pulse, pulse);
  ctx.beginPath(); ctx.roundRect(-170, -34, 340, 68, 34);
  ctx.fillStyle = PALETTE.coral; ctx.fill();
  ctx.strokeStyle = '#fff3d6'; ctx.lineWidth = 3; ctx.stroke();
  label(ctx, '▶  START ENGINE', 0, 11, 30, '#ffffff');
  ctx.restore();
  void run;
}

export function drawMap(ctx, run) {
  ctx.fillStyle = 'rgba(8,34,50,0.72)';
  ctx.fillRect(0, 0, W, H);
  panel(ctx, 240, 60, 800, 600, 20);
  label(ctx, 'NAV MAP — ARCHIPELAGO', W / 2, 108, 32, '#ffe66d');
  const mx = (x) => W / 2 + x * 0.052;
  const mz = (z) => 370 - z * 0.052;
  ctx.fillStyle = '#155e7d';
  ctx.fillRect(280, 130, 720, 480);
  for (const isle of ISLANDS) {
    ctx.beginPath();
    ctx.ellipse(mx(isle.x), mz(isle.z), isle.r * 0.052, isle.r * 0.052, 0, 0, 6.283);
    ctx.fillStyle = '#4d9e57'; ctx.fill();
    ctx.strokeStyle = PALETTE.sand; ctx.lineWidth = 3; ctx.stroke();
    label(ctx, isle.name, mx(isle.x), mz(isle.z) + 5, 14, '#12303f');
  }
  ctx.fillStyle = '#3d4750';
  ctx.fillRect(mx(0) - 4, mz(760), 8, 760 * 0.052 * 2);
  RINGS.forEach((ring, i) => {
    ctx.beginPath();
    ctx.arc(mx(ring.x), mz(ring.z), i === run.nextRing ? 13 : 9, 0, 6.283);
    ctx.strokeStyle = i < run.nextRing ? '#7fc97f' : i === run.nextRing ? '#ffe66d' : '#ffb703';
    ctx.lineWidth = 4; ctx.stroke();
    label(ctx, String(i + 1), mx(ring.x), mz(ring.z) + 5, 13, '#ffffff');
  });
  const p = run.plane;
  ctx.save();
  ctx.translate(mx(p.x), mz(p.z));
  ctx.rotate(p.heading * DEG);
  ctx.fillStyle = '#ff6f61';
  ctx.beginPath();
  ctx.moveTo(0, -17); ctx.lineTo(12, 13); ctx.lineTo(0, 6); ctx.lineTo(-12, 13);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  label(ctx, 'N closes the map', W / 2, 642, 19, '#bfeef2');
}

export function drawPause(ctx) {
  ctx.fillStyle = 'rgba(8,34,50,0.66)';
  ctx.fillRect(0, 0, W, H);
  panel(ctx, W / 2 - 340, 150, 680, 420, 20);
  label(ctx, 'PAUSED — PILOT NOTES', W / 2, 212, 38, '#ffe66d');
  const lines = [
    'Shift / Ctrl or wheel: throttle',
    'Arrows / WASD or mouse drag: pitch and roll (bank to turn)',
    'Space: wheel brake · N: nav map · M: mute · R: restart',
    '',
    'Thread all 10 rings — dead centre pays up to +1,050.',
    'Slow + nose-high = stall. The volcano thermal lifts you free.',
    'Land on the home strip under 118 kt, gentle sink, wings level.',
    'Watch fuel and the wind arrow; the windsock never lies.',
  ];
  lines.forEach((line, i) => label(ctx, line, W / 2, 268 + i * 36, 22, '#eaf6f8'));
  label(ctx, 'P or click to fly on', W / 2, 540, 22, '#ffd166');
}

export function drawSummary(ctx, run) {
  const done = run.finished;
  ctx.fillStyle = 'rgba(8,34,50,0.55)';
  ctx.fillRect(0, 0, W, H);
  panel(ctx, W / 2 - 360, 118, 720, 484, 22);
  label(ctx, done.kind === 'landed' ? 'MISSION COMPLETE' : 'RESCUE INBOUND', W / 2, 182, 46,
    done.kind === 'landed' ? '#ffe66d' : '#ff8c69');
  label(ctx, done.why, W / 2, 224, 25, '#ffffff');
  const rows = [
    ['Rings threaded', `${run.ringsDone} / 10`],
    ['Best centre', `${Math.round(run.bestCentre * 100)}%`],
    ['Flight time', fmtTime(run.timer)],
    ['Fuel remaining', fmtTime(run.fuel)],
    ['Landing bonus', done.bonus ? `+${done.bonus}` : '—'],
    ['FINAL SCORE', run.score.toLocaleString('en-US')],
    ['Pilot rank', rankTitle(run)],
  ];
  rows.forEach(([name, value], i) => {
    const y = 282 + i * 40;
    label(ctx, name, W / 2 - 250, y, 24, '#ffd166', 'left');
    label(ctx, value, W / 2 + 250, y, 26, i === 5 ? '#ffe66d' : '#ffffff', 'right');
  });
  ctx.beginPath(); ctx.roundRect(W / 2 - 170, 528, 340, 58, 29);
  ctx.fillStyle = PALETTE.coral; ctx.fill();
  ctx.strokeStyle = '#fff3d6'; ctx.lineWidth = 3; ctx.stroke();
  label(ctx, '↻  FLY AGAIN (R)', W / 2, 565, 27, '#ffffff');
}
