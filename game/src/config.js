// Shared constants for Coral Wings: canvas size, palette, flight tuning.
export const W = 1280;
export const H = 720;
export const DEG = Math.PI / 180;

export const PALETTE = {
  skyTop: '#2e6ea6', skyMid: '#79c7d8', skyLow: '#f6c177',
  seaDeep: '#14607e', seaMid: '#1b87a8', seaFoam: '#bfeef2',
  sand: '#f2d492', grass: '#4d9e57', grassDark: '#2f7a45', rock: '#7a6a58',
  coral: '#ff6f61', cream: '#fff3d6', ink: '#12303f', amber: '#ffb703',
  ring: '#ffd166', ringNext: '#ffe66d', hud: 'rgba(10,38,54,0.82)',
};

export const TUNING = {
  rotateKt: 55, stallKt: 48, maxKt: 165, cruiseKt: 105,
  ringRadius: 95, ringCount: 10, fuelSeconds: 420,
  runway: { x: 0, z: 0, heading: 0, length: 1500, width: 90 },
};

export function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
export function lerp(a, b, t) { return a + (b - a) * t; }
export function wrapDeg(d) { return ((d % 360) + 360) % 360; }
export function angDiff(a, b) {
  let d = wrapDeg(a - b);
  return d > 180 ? d - 360 : d;
}
// Deterministic seeded random so screenshot staging is stable.
export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
