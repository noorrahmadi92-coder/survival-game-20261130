// All sound is synthesised with WebAudio: no audio files, no network, nothing to load.
// Each effect is a few oscillators or a burst of filtered noise, kept short and quiet.
export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.master = null;
  }

  ensure() {
    if (this.ctx) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.16;
      this.master.connect(this.ctx.destination);
    } catch {
      this.ctx = null;
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.16;
    return this.muted;
  }

  tone(freq, dur, type, slideTo, when = 0) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + when;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(1, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  noise(dur, filterFreq, when = 0) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + when;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq;
    const g = this.ctx.createGain();
    g.gain.value = 0.7;
    src.connect(filter);
    filter.connect(g);
    g.connect(this.master);
    src.start(t0);
  }

  chop() { this.noise(0.09, 900); this.tone(140, 0.08, 'triangle', 70); }
  mine() { this.noise(0.07, 2400); this.tone(520, 0.06, 'square', 300); }
  pickup() { this.tone(660, 0.09, 'sine', 990); }
  craft() { this.tone(523, 0.12, 'sine'); this.tone(659, 0.12, 'sine', null, 0.09); this.tone(784, 0.18, 'sine', null, 0.18); }
  eat() { this.tone(300, 0.1, 'sine', 520); this.tone(420, 0.08, 'sine', 640, 0.09); }
  hurt() { this.tone(160, 0.22, 'sawtooth', 60); this.noise(0.15, 500); }
  wolfDie() { this.tone(220, 0.3, 'sawtooth', 50); }
  growl() { this.tone(82, 0.7, 'sawtooth', 55); this.tone(110, 0.6, 'sawtooth', 70, 0.05); }
  dawn() { this.tone(392, 0.2, 'sine'); this.tone(523, 0.25, 'sine', null, 0.14); this.tone(659, 0.35, 'sine', null, 0.28); }
  nightfall() { this.tone(330, 0.3, 'sine', 196); this.tone(220, 0.4, 'sine', 147, 0.2); }
  fire() { this.noise(0.25, 500); this.tone(196, 0.15, 'triangle', 294); }
  win() { [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.3, 'sine', null, i * 0.16)); }
  lose() { [392, 330, 262, 196].forEach((f, i) => this.tone(f, 0.35, 'sine', null, i * 0.2)); }
  denied() { this.tone(180, 0.12, 'square', 140); }
}
