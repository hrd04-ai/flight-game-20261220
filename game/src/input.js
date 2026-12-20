// Keyboard + mouse input. Keys are tracked in a set; mouse drag steers,
// the wheel works the throttle, and clicks are reported for menu buttons.
export class Input {
  constructor(canvas) {
    this.keys = new Set();
    this.mousePitch = 0; this.mouseRoll = 0;
    this.dragging = false; this.lastX = 0; this.lastY = 0;
    this.click = null; this.wheel = 0;
    addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab'].includes(e.code)) e.preventDefault();
      this.keys.add(e.code);
    });
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    canvas.addEventListener('pointerdown', (e) => {
      const r = canvas.getBoundingClientRect();
      const x = (e.clientX - r.left) * (1280 / r.width);
      const y = (e.clientY - r.top) * (720 / r.height);
      this.click = { x, y };
      this.dragging = true; this.lastX = e.clientX; this.lastY = e.clientY;
    });
    addEventListener('pointerup', () => { this.dragging = false; this.mousePitch = 0; this.mouseRoll = 0; });
    addEventListener('pointermove', (e) => {
      if (!this.dragging) return;
      this.mouseRoll = Math.max(-1, Math.min(1, (e.clientX - this.lastX) / 90));
      this.mousePitch = Math.max(-1, Math.min(1, (this.lastY - e.clientY) / 90));
    });
    canvas.addEventListener('wheel', (e) => { e.preventDefault(); this.wheel += Math.sign(e.deltaY); }, { passive: false });
  }
  pressed(code) { const hit = this.keys.has(code); if (hit) this.keys.delete(code); return hit; }
  snapshot() {
    const k = this.keys;
    const snap = {
      throttleUp: k.has('ShiftLeft') || k.has('ShiftRight') || this.wheel < 0,
      throttleDown: k.has('ControlLeft') || k.has('ControlRight') || this.wheel > 0,
      pitchUp: k.has('ArrowUp') || k.has('KeyW'),
      pitchDown: k.has('ArrowDown') || k.has('KeyS'),
      rollLeft: k.has('ArrowLeft') || k.has('KeyA'),
      rollRight: k.has('ArrowRight') || k.has('KeyD'),
      brake: k.has('Space'),
      mousePitch: this.mousePitch, mouseRoll: this.mouseRoll,
    };
    this.wheel = 0;
    return snap;
  }
  takeClick() { const c = this.click; this.click = null; return c; }
}
