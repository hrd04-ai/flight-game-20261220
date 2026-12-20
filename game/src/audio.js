// Synthesised WebAudio: engine hum tracking throttle, wind, ring chimes,
// stall horn, touchdown thump and UI clicks. No audio files, no network.
export class SoundBank {
  constructor() {
    this.ctx = null; this.muted = false;
    this.engineOsc = null; this.engineGain = null; this.windGain = null;
  }
  ensure() {
    if (this.ctx || typeof AudioContext === 'undefined') return;
    const ctx = new AudioContext();
    this.ctx = ctx;
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth'; osc.frequency.value = 55;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = 420;
    this.engineGain = ctx.createGain(); this.engineGain.gain.value = 0;
    osc.connect(filter).connect(this.engineGain).connect(ctx.destination);
    osc.start(); this.engineOsc = osc;
    const len = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const noise = ctx.createBufferSource();
    noise.buffer = buf; noise.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass'; bp.frequency.value = 900;
    this.windGain = ctx.createGain(); this.windGain.gain.value = 0;
    noise.connect(bp).connect(this.windGain).connect(ctx.destination);
    noise.start();
  }
  update(throttle, speedKt, airborne) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const on = this.muted ? 0 : 1;
    this.engineOsc.frequency.setTargetAtTime(48 + throttle * 95, t, 0.08);
    this.engineGain.gain.setTargetAtTime(on * (0.015 + throttle * 0.05), t, 0.1);
    this.windGain.gain.setTargetAtTime(on * (airborne ? Math.min(0.05, speedKt / 3200) : 0), t, 0.15);
  }
  tone(freq, dur, type = 'sine', vol = 0.12, when = 0) {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx, t = ctx.currentTime + when;
    const osc = ctx.createOscillator(), gain = ctx.createGain();
    osc.type = type; osc.frequency.value = freq;
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t); osc.stop(t + dur + 0.02);
  }
  ring(perfect) {
    [880, 1174, 1568].forEach((f, i) => this.tone(f, 0.35, 'sine', 0.11, i * 0.07));
    if (perfect) this.tone(2093, 0.5, 'sine', 0.1, 0.22);
  }
  stall() { this.tone(620, 0.16, 'square', 0.045); }
  thump(hard) { this.tone(hard ? 70 : 95, 0.28, 'sine', hard ? 0.3 : 0.16); }
  click() { this.tone(740, 0.06, 'triangle', 0.07); }
  fanfare() { [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.4, 'triangle', 0.11, i * 0.11)); }
}
