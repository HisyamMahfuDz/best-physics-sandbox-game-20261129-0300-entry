// TUMBLEWORKS — synthesized sound effects, no audio files.
// One job: short WebAudio blips for clicks, creaks, booms and fanfares.
export class Sfx {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  unlock() {
    if (!this.ctx) {
      try {
        this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      } catch {
        this.ctx = null;
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
  }

  tone(freq, dur, type = 'sine', vol = 0.12, slideTo = 0) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t0);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    o.connect(g);
    g.connect(this.ctx.destination);
    o.start(t0);
    o.stop(t0 + dur + 0.02);
  }

  noise(dur, vol = 0.2, low = 400) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime;
    const len = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = low;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(f);
    f.connect(g);
    g.connect(this.ctx.destination);
    src.start(t0);
  }

  click() { this.tone(660, 0.06, 'square', 0.05); }
  place() { this.tone(320, 0.08, 'triangle', 0.1, 480); }
  snap() { this.tone(180, 0.1, 'sawtooth', 0.08, 90); }
  creak() { this.noise(0.18, 0.1, 900); }
  thud() { this.tone(90, 0.12, 'sine', 0.16, 45); }
  boom() { this.noise(0.5, 0.3, 300); this.tone(60, 0.4, 'sine', 0.22, 30); }
  pop() { this.tone(500, 0.09, 'sine', 0.12, 900); }
  whoosh() { this.noise(0.3, 0.1, 1400); }
  fanfare() {
    [523, 659, 784, 1047].forEach((f, i) => {
      setTimeout(() => this.tone(f, 0.22, 'triangle', 0.12), i * 110);
    });
  }
  fail() {
    [330, 262, 196].forEach((f, i) => {
      setTimeout(() => this.tone(f, 0.2, 'sawtooth', 0.07), i * 130);
    });
  }
}
