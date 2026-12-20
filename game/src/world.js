// The archipelago: islands with recognisable terrain, the ring course,
// clouds, birds and the home runway. All positions in metres, x east, z north.
import { makeRng } from './config.js';

export const ISLANDS = [
  { name: 'Home Isle', x: 0, z: 0, r: 1500, h: 60, kind: 'runway' },
  { name: 'Volcano Isle', x: -2600, z: 5200, r: 1900, h: 780, kind: 'volcano' },
  { name: 'Lighthouse Rock', x: 3400, z: 4600, r: 850, h: 150, kind: 'lighthouse' },
  { name: 'Harbour Town', x: 5200, z: 900, r: 1500, h: 90, kind: 'town' },
  { name: 'Terrace Isle', x: 2600, z: -3400, r: 1700, h: 260, kind: 'terraces' },
  { name: 'Palm Cay', x: -3800, z: -1800, r: 1100, h: 70, kind: 'palms' },
  { name: 'Twin Peaks', x: -5200, z: 1600, r: 1600, h: 520, kind: 'peaks' },
  { name: 'Far Shoal', x: 800, z: 8200, r: 1300, h: 45, kind: 'palms' },
];

// Ten glowing rings in a circuit out over the islands and back home.
export const RINGS = [
  { x: 250, z: 2600, alt: 420 }, { x: 2100, z: 4200, alt: 560 },
  { x: 3500, z: 4700, alt: 480 }, { x: 5000, z: 2600, alt: 620 },
  { x: 5400, z: 600, alt: 400 }, { x: 4200, z: -2200, alt: 520 },
  { x: 2400, z: -3500, alt: 460 }, { x: 200, z: -4200, alt: 580 },
  { x: -2400, z: -2600, alt: 440 }, { x: -1500, z: 900, alt: 380 },
];

export function terrainHeight(x, z) {
  let best = 0;
  for (const isle of ISLANDS) {
    const d = Math.hypot(x - isle.x, z - isle.z);
    if (d < isle.r) {
      const t = 1 - d / isle.r;
      best = Math.max(best, isle.h * t * t * (3 - 2 * t));
    }
  }
  return best;
}

export function makeClouds(seed) {
  const rng = makeRng(seed * 7919 + 13);
  const clouds = [];
  for (let i = 0; i < 90; i++) {
    clouds.push({
      x: (rng() - 0.5) * 22000, z: (rng() - 0.5) * 22000,
      alt: 700 + rng() * 900, s: 180 + rng() * 420, puff: 3 + Math.floor(rng() * 4),
    });
  }
  return clouds;
}

export function makeBirds(seed) {
  const rng = makeRng(seed * 104729 + 7);
  const birds = [];
  for (let i = 0; i < 26; i++) {
    birds.push({
      x: (rng() - 0.5) * 12000, z: (rng() - 0.5) * 12000,
      alt: 260 + rng() * 420, phase: rng() * 6.28, drift: 4 + rng() * 7,
    });
  }
  return birds;
}

// Tiny harbour houses, placed once with a fixed seed.
export function makeHouses() {
  const rng = makeRng(4242);
  const town = ISLANDS[3];
  const houses = [];
  for (let i = 0; i < 46; i++) {
    const a = rng() * 6.283, d = 180 + rng() * 950;
    houses.push({
      x: town.x + Math.cos(a) * d, z: town.z + Math.sin(a) * d,
      w: 42 + rng() * 46, h: 30 + rng() * 55,
      hue: ['#f4e3c1', '#e8b4a0', '#bcd8c0', '#f2d492', '#d9e6f2'][i % 5],
    });
  }
  return houses;
}
