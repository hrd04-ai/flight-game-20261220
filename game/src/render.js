// Chase-view renderer: a hand-rolled perspective projection over the
// archipelago — sky, sun, sea, islands with beaches and ridges, harbour
// houses, lighthouse, runway, glowing rings, clouds, birds and the plane.
import { W, H, PALETTE, clamp, DEG } from './config.js';
import { ISLANDS, RINGS, terrainHeight } from './world.js';

// Project a world point into screen space from behind/above the plane.
export function projector(plane) {
  const hdg = plane.heading * DEG;
  const fx = Math.sin(hdg), fz = Math.cos(hdg);
  const rx = fz, rz = -fx;
  const camAlt = plane.alt + 46;
  const horizon = H * 0.46 + plane.pitch * 4.2;
  return (x, z, alt) => {
    const dx = x - plane.x, dz = z - plane.z;
    const ahead = dx * fx + dz * fz;
    const side = dx * rx + dz * rz;
    if (ahead < 24) return null;
    const scale = 880 / ahead;
    return {
      x: W / 2 + side * scale - plane.roll * 2.1,
      y: horizon - (alt - camAlt) * scale * 0.92,
      scale, ahead,
    };
  };
}

function poly(ctx, pts, fill) {
  if (pts.length < 3) return;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

function drawSky(ctx, plane, time) {
  const g = ctx.createLinearGradient(0, 0, 0, H * 0.62);
  g.addColorStop(0, PALETTE.skyTop);
  g.addColorStop(0.55, PALETTE.skyMid);
  g.addColorStop(1, PALETTE.skyLow);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  // Low golden-hour sun, fixed to the west so turns sweep it across frame.
  const sunBearing = 262;
  let rel = ((sunBearing - plane.heading + 540) % 360) - 180;
  if (Math.abs(rel) < 75) {
    const sx = W / 2 + rel * 13.5, sy = H * 0.40 + plane.pitch * 4;
    const glow = ctx.createRadialGradient(sx, sy, 8, sx, sy, 240);
    glow.addColorStop(0, 'rgba(255,236,180,0.95)');
    glow.addColorStop(0.18, 'rgba(255,196,110,0.55)');
    glow.addColorStop(1, 'rgba(255,180,90,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(sx - 250, sy - 250, 500, 500);
    ctx.beginPath(); ctx.arc(sx, sy, 34, 0, 6.283);
    ctx.fillStyle = '#fff2c4'; ctx.fill();
  }
  void time;
}

function drawSea(ctx, plane, project) {
  const horizon = H * 0.46 + plane.pitch * 4.2;
  const g = ctx.createLinearGradient(0, horizon, 0, H);
  g.addColorStop(0, '#7fd4de');
  g.addColorStop(0.25, PALETTE.seaMid);
  g.addColorStop(1, PALETTE.seaDeep);
  ctx.fillStyle = g;
  ctx.fillRect(0, Math.max(0, horizon), W, H);
  // Sun glitter lane + wave dashes streaming past for speed feel.
  ctx.strokeStyle = 'rgba(255,240,200,0.35)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 46; i++) {
    const gx = ((i * 173 + Math.floor(plane.z / 9)) % 1400) - 60;
    const gy = horizon + 26 + ((i * 67) % 300);
    ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(gx + 26 + (i % 5) * 9, gy); ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(191,238,242,0.28)';
  for (let i = 0; i < 60; i++) {
    const wx = ((i * 211 + Math.floor(plane.x / 7)) % 1500) - 100;
    const wy = horizon + 14 + ((i * 89) % 330);
    ctx.beginPath(); ctx.moveTo(wx, wy); ctx.lineTo(wx + 18, wy); ctx.stroke();
  }
  void project;
}

function islandShape(ctx, isle, project, plane) {
  const dist = Math.hypot(isle.x - plane.x, isle.z - plane.z);
  if (dist > 15000) return;
  const rings = [
    { rr: 1.06, alt: 2, fill: PALETTE.seaFoam },
    { rr: 1.0, alt: 6, fill: PALETTE.sand },
    { rr: 0.82, alt: isle.h * 0.32, fill: PALETTE.grass },
    { rr: 0.55, alt: isle.h * 0.62, fill: PALETTE.grassDark },
    { rr: 0.3, alt: isle.h * 0.88, fill: isle.kind === 'volcano' ? PALETTE.rock : '#3c8a4e' },
    { rr: 0.13, alt: isle.h, fill: isle.kind === 'volcano' ? '#5d4a3a' : '#2f7a45' },
  ];
  for (const ring of rings) {
    const pts = [];
    for (let i = 0; i <= 26; i++) {
      const a = (i / 26) * 6.283;
      const wobble = 1 + Math.sin(a * 3 + isle.x * 0.001) * 0.09;
      const pt = project(
        isle.x + Math.cos(a) * isle.r * ring.rr * wobble,
        isle.z + Math.sin(a) * isle.r * ring.rr * wobble,
        ring.alt,
      );
      if (pt) pts.push(pt);
    }
    if (pts.length > 8) poly(ctx, pts, ring.fill);
  }
  if (isle.kind === 'terraces') {
    ctx.strokeStyle = 'rgba(240,220,150,0.75)';
    ctx.lineWidth = 2;
    for (let t = 0; t < 4; t++) {
      ctx.beginPath();
      let started = false;
      for (let i = 0; i <= 26; i++) {
        const a = (i / 26) * 6.283;
        const pt = project(isle.x + Math.cos(a) * isle.r * (0.72 - t * 0.13),
          isle.z + Math.sin(a) * isle.r * (0.72 - t * 0.13), isle.h * (0.4 + t * 0.14));
        if (!pt) continue;
        if (!started) { ctx.moveTo(pt.x, pt.y); started = true; } else ctx.lineTo(pt.x, pt.y);
      }
      ctx.stroke();
    }
  }
}

function drawRunway(ctx, project, time) {
  const corners = [[-46, -760], [46, -760], [46, 760], [-46, 760]]
    .map(([x, z]) => project(x, z, 66));
  if (corners.some((c) => !c)) return;
  poly(ctx, corners, '#3d4750');
  // Threshold bars, centreline dashes and edge lights.
  ctx.fillStyle = '#f5f7f8';
  for (let i = 0; i < 6; i++) {
    const a = project(-38 + i * 15, -720, 67), b = project(-30 + i * 15, -640, 67);
    if (a && b) ctx.fillRect(a.x, a.y, Math.max(2, b.x - a.x), Math.max(2, a.y - b.y));
  }
  for (let z = -560; z <= 680; z += 120) {
    const a = project(-4, z, 67), b = project(4, z + 62, 67);
    if (a && b) poly(ctx, [a, { x: b.x, y: a.y }, b, { x: a.x, y: b.y }], '#ffffff');
  }
  for (let z = -740; z <= 740; z += 148) {
    for (const x of [-58, 58]) {
      const pt = project(x, z, 70);
      if (!pt) continue;
      const blink = 0.65 + 0.35 * Math.sin(time * 4 + z * 0.01);
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, clamp(pt.scale * 7, 1.6, 6), 0, 6.283);
      ctx.fillStyle = `rgba(255,214,120,${blink})`;
      ctx.fill();
    }
  }
  // Control tower + windsock beside the strip.
  const tower = project(190, -120, 66), towerTop = project(190, -120, 215);
  if (tower && towerTop) {
    const wdt = clamp(tower.scale * 46, 5, 54);
    ctx.fillStyle = '#e8e2d4';
    ctx.fillRect(towerTop.x - wdt / 2, towerTop.y, wdt, tower.y - towerTop.y);
    ctx.fillStyle = '#274b63';
    ctx.fillRect(towerTop.x - wdt * 0.72, towerTop.y - wdt * 0.34, wdt * 1.44, wdt * 0.4);
    ctx.fillStyle = PALETTE.coral;
    ctx.fillRect(towerTop.x - wdt * 0.72, towerTop.y - wdt * 0.5, wdt * 1.44, wdt * 0.16);
  }
  const sock = project(-150, 240, 66), sockTop = project(-150, 240, 128);
  if (sock && sockTop) {
    ctx.strokeStyle = '#dfe7ea'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(sock.x, sock.y); ctx.lineTo(sockTop.x, sockTop.y); ctx.stroke();
    ctx.fillStyle = '#ff8c42';
    ctx.beginPath();
    ctx.moveTo(sockTop.x, sockTop.y);
    ctx.lineTo(sockTop.x + clamp(sock.scale * 90, 12, 70), sockTop.y + 7);
    ctx.lineTo(sockTop.x, sockTop.y + 13);
    ctx.closePath(); ctx.fill();
  }
}

function drawLighthouse(ctx, project, time) {
  const base = project(3400, 4600, 150), top = project(3400, 4600, 430);
  if (!base || !top) return;
  const wdt = clamp(base.scale * 60, 4, 46);
  for (let i = 0; i < 5; i++) {
    const y0 = base.y - (base.y - top.y) * (i / 5);
    const y1 = base.y - (base.y - top.y) * ((i + 1) / 5);
    ctx.fillStyle = i % 2 ? '#f5f0e6' : '#e4572e';
    ctx.fillRect(top.x - wdt / 2 + i * 0.7, y1, wdt - i * 1.4, y0 - y1 + 1);
  }
  ctx.fillStyle = '#274b63';
  ctx.fillRect(top.x - wdt * 0.62, top.y - 12, wdt * 1.24, 14);
  const beam = 0.35 + 0.3 * Math.sin(time * 1.7);
  ctx.fillStyle = `rgba(255,240,180,${beam})`;
  ctx.beginPath();
  ctx.moveTo(top.x, top.y - 6);
  ctx.lineTo(top.x + 260, top.y - 58);
  ctx.lineTo(top.x + 260, top.y + 40);
  ctx.closePath(); ctx.fill();
}

function drawHouses(ctx, houses, project) {
  const sorted = [...houses].sort((a, b) => b.z - a.z);
  for (const house of sorted) {
    const base = project(house.x, house.z, terrainHeight(house.x, house.z));
    const top = project(house.x, house.z, terrainHeight(house.x, house.z) + house.h);
    if (!base || !top || base.ahead > 9000) continue;
    const wdt = clamp(base.scale * house.w, 2, 70);
    ctx.fillStyle = house.hue;
    ctx.fillRect(base.x - wdt / 2, top.y, wdt, base.y - top.y);
    ctx.fillStyle = '#b5523c';
    ctx.beginPath();
    ctx.moveTo(base.x - wdt * 0.62, top.y);
    ctx.lineTo(base.x, top.y - wdt * 0.34);
    ctx.lineTo(base.x + wdt * 0.62, top.y);
    ctx.closePath(); ctx.fill();
  }
}

function drawRings(ctx, run, project, time) {
  RINGS.forEach((ring, i) => {
    if (i < run.nextRing) return;
    const c = project(ring.x, ring.z, ring.alt);
    if (!c || c.ahead > 12000) return;
    const r = clamp(c.scale * 95, 5, 330);
    const next = i === run.nextRing;
    if (next) {
      const beacon = ctx.createLinearGradient(c.x, c.y - r * 2.4, c.x, c.y + r * 2.4);
      beacon.addColorStop(0, 'rgba(255,230,109,0)');
      beacon.addColorStop(0.5, 'rgba(255,230,109,0.4)');
      beacon.addColorStop(1, 'rgba(255,230,109,0)');
      ctx.fillStyle = beacon;
      ctx.fillRect(c.x - 3, c.y - r * 2.4, 6, r * 4.8);
    }
    ctx.beginPath();
    ctx.arc(c.x, c.y, r, 0, 6.283);
    ctx.strokeStyle = next ? PALETTE.ringNext : 'rgba(255,209,102,0.55)';
    ctx.lineWidth = clamp(r * 0.09, 2.5, 17);
    ctx.shadowColor = 'rgba(255,190,60,0.9)';
    ctx.shadowBlur = next ? 26 + Math.sin(time * 5) * 8 : 8;
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.beginPath();
    ctx.arc(c.x, c.y, r * 0.8, 0, 6.283);
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = clamp(r * 0.03, 1, 5);
    ctx.stroke();
    if (next && r > 26) {
      ctx.fillStyle = '#fff7d6';
      ctx.font = `700 ${clamp(r * 0.34, 15, 44)}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText(String(i + 1), c.x, c.y + clamp(r * 0.12, 5, 15));
    }
  });
}

function drawClouds(ctx, clouds, project) {
  const sorted = [...clouds].sort((a, b) => b.z - a.z);
  for (const cloud of sorted) {
    const c = project(cloud.x, cloud.z, cloud.alt);
    if (!c || c.ahead > 14000 || c.ahead < 620) continue;
    const s = clamp(c.scale * cloud.s, 8, 235);
    ctx.fillStyle = 'rgba(255,251,244,0.88)';
    for (let i = 0; i < cloud.puff; i++) {
      ctx.beginPath();
      ctx.ellipse(c.x + (i - cloud.puff / 2) * s * 0.42, c.y + Math.sin(i * 2.1) * s * 0.08,
        s * (0.42 - i * 0.035), s * 0.2, 0, 0, 6.283);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(246,193,119,0.35)';
    ctx.beginPath();
    ctx.ellipse(c.x, c.y + s * 0.14, s * 0.85, s * 0.12, 0, 0, 6.283);
    ctx.fill();
  }
}

function drawBirds(ctx, birds, project, time) {
  ctx.strokeStyle = 'rgba(18,48,63,0.8)';
  ctx.lineWidth = 2.4;
  for (const bird of birds) {
    const x = bird.x + Math.sin(time * 0.11 + bird.phase) * 260;
    const z = bird.z + ((time * bird.drift * 9) % 1600) - 800;
    const c = project(x, z, bird.alt + Math.sin(time * 2 + bird.phase) * 14);
    if (!c || c.ahead > 5000 || c.ahead < 200) continue;
    const s = clamp(c.scale * 26, 3, 20);
    const flap = Math.sin(time * 9 + bird.phase) * s * 0.55;
    ctx.beginPath();
    ctx.moveTo(c.x - s, c.y - flap);
    ctx.quadraticCurveTo(c.x - s * 0.3, c.y + s * 0.3, c.x, c.y);
    ctx.quadraticCurveTo(c.x + s * 0.3, c.y + s * 0.3, c.x + s, c.y - flap);
    ctx.stroke();
  }
}

// The coral-and-cream prop plane, large in frame, banking and pitching.
export function drawPlane(ctx, plane, time, stallShake) {
  const cx = W / 2 + plane.roll * 1.15;
  const cy = H * 0.66 - plane.pitch * 2.6 + (stallShake ? Math.sin(time * 47) * 3.4 : 0);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(plane.roll * DEG * 0.82);
  const squash = 1 - Math.abs(plane.pitch) * 0.004;
  ctx.scale(1, squash);
  // Tailplane + fin
  ctx.fillStyle = PALETTE.coral;
  ctx.beginPath();
  ctx.moveTo(-92, 58); ctx.lineTo(92, 58); ctx.lineTo(64, 84); ctx.lineTo(-64, 84);
  ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-7, 30); ctx.lineTo(7, 30); ctx.lineTo(16, 96); ctx.lineTo(-16, 96);
  ctx.closePath(); ctx.fillStyle = '#e4572e'; ctx.fill();
  // Main wing with cream tips and coral stripes
  const wingGrad = ctx.createLinearGradient(-330, 0, 330, 0);
  wingGrad.addColorStop(0, '#e4572e');
  wingGrad.addColorStop(0.16, PALETTE.cream);
  wingGrad.addColorStop(0.5, '#ffd9a0');
  wingGrad.addColorStop(0.84, PALETTE.cream);
  wingGrad.addColorStop(1, '#e4572e');
  ctx.fillStyle = wingGrad;
  ctx.beginPath();
  ctx.moveTo(-336, 16); ctx.quadraticCurveTo(-180, -12, -38, 2);
  ctx.lineTo(38, 2); ctx.quadraticCurveTo(180, -12, 336, 16);
  ctx.quadraticCurveTo(200, 44, 40, 40); ctx.lineTo(-40, 40);
  ctx.quadraticCurveTo(-200, 44, -336, 16);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(120,52,32,0.55)'; ctx.lineWidth = 3; ctx.stroke();
  // Fuselage
  const body = ctx.createLinearGradient(0, -120, 0, 105);
  body.addColorStop(0, '#fff8e6'); body.addColorStop(0.55, PALETTE.cream); body.addColorStop(1, '#e8b98a');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.ellipse(0, -6, 47, 112, 0, 0, 6.283);
  ctx.fill();
  ctx.fillStyle = PALETTE.coral;
  ctx.beginPath(); ctx.ellipse(0, 62, 40, 40, 0, 0, 6.283); ctx.fill();
  // Canopy glass with the pilot's helmet
  const glass = ctx.createLinearGradient(-30, -86, 30, -18);
  glass.addColorStop(0, '#bfe9f5'); glass.addColorStop(1, '#3d7ea6');
  ctx.fillStyle = glass;
  ctx.beginPath(); ctx.ellipse(0, -52, 31, 42, 0, 0, 6.283); ctx.fill();
  ctx.fillStyle = '#8a5a3b';
  ctx.beginPath(); ctx.arc(0, -56, 15, 0, 6.283); ctx.fill();
  ctx.fillStyle = '#f2c14e';
  ctx.beginPath(); ctx.arc(0, -62, 16, 3.3, 6.1); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.ellipse(-9, -62, 12, 24, 0.4, 3.6, 5.4); ctx.stroke();
  // Spinning propeller disc ahead of the nose
  ctx.save();
  ctx.translate(0, -118);
  ctx.fillStyle = 'rgba(240,248,250,0.16)';
  ctx.beginPath(); ctx.ellipse(0, 0, 118, 17, 0, 0, 6.283); ctx.fill();
  ctx.strokeStyle = 'rgba(90,60,40,0.75)'; ctx.lineWidth = 7;
  const a = time * 38;
  for (const off of [0, Math.PI]) {
    ctx.beginPath();
    ctx.moveTo(Math.cos(a + off) * -112, Math.sin(a + off) * 13);
    ctx.lineTo(Math.cos(a + off) * 112, Math.sin(a + off) * -13);
    ctx.stroke();
  }
  ctx.fillStyle = '#8a5a3b';
  ctx.beginPath(); ctx.arc(0, 0, 12, 0, 6.283); ctx.fill();
  ctx.restore();
  // Wheel spats when the gear is down near the ground
  if (!plane.airborne || plane.alt < 190) {
    ctx.fillStyle = '#33424e';
    for (const x of [-58, 58]) {
      ctx.beginPath(); ctx.ellipse(x, 74, 15, 23, 0, 0, 6.283); ctx.fill();
    }
  }
  ctx.restore();
}

export function drawScene(ctx, run, world, time) {
  const plane = run.plane;
  const project = projector(plane);
  drawSky(ctx, plane, time);
  drawSea(ctx, plane, project);
  const sorted = [...ISLANDS].sort((a, b) =>
    Math.hypot(b.x - plane.x, b.z - plane.z) - Math.hypot(a.x - plane.x, a.z - plane.z));
  for (const isle of sorted) islandShape(ctx, isle, project, plane);
  drawHouses(ctx, world.houses, project);
  drawRunway(ctx, project, time);
  drawLighthouse(ctx, project, time);
  drawRings(ctx, run, project, time);
  drawClouds(ctx, world.clouds, project);
  drawBirds(ctx, world.birds, project, time);
  drawPlane(ctx, plane, time, run.stall);
  return project;
}
