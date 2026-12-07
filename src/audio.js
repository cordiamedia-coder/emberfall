// Procedural audio: no samples, just oscillators and filtered noise. Starts on the first gesture.
export class Sound {
  constructor(volume = 0.34) {
    this.volume = volume;
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.noiseBuf = null;
    this.musicTimer = null;
    this.step = 0;
    this.next = 0;
  }

  init() {
    if (this.ctx) {
      if (this.ctx.state === "suspended") this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : this.volume;
      this.master.connect(this.ctx.destination);
      const len = Math.floor(this.ctx.sampleRate * 1.0);
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      this.noiseBuf = buf;
      this.startMusic();
    } catch { /* audio blocked: game still plays */ }
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : this.volume;
    return this.muted;
  }

  // ---- primitives
  tone(f0, f1, dur, type = "square", vol = 0.06, delay = 0) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + delay;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(Math.max(20, f0), t);
    if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(this.master);
    o.start(t); o.stop(t + dur + 0.02);
  }

  noise(dur, filter = "highpass", freq = 1800, vol = 0.08, delay = 0, q = 0.8, sweep = 0) {
    if (!this.ctx || !this.noiseBuf) return;
    const t = this.ctx.currentTime + delay;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    src.loop = true;
    const f = this.ctx.createBiquadFilter();
    f.type = filter;
    f.frequency.setValueAtTime(freq, t);
    if (sweep) f.frequency.exponentialRampToValueAtTime(Math.max(40, freq + sweep), t + dur);
    f.Q.value = q;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(this.master);
    src.start(t); src.stop(t + dur + 0.03);
  }

  chord(freqs, dur, type = "triangle", vol = 0.03, delay = 0) {
    freqs.forEach((f, i) => this.tone(f, f, dur, type, vol, delay + i * 0.015));
  }

  play(name) {
    if (!this.ctx) return;
    switch (name) {
      case "bolt": this.tone(940, 520, 0.09, "square", 0.045); this.tone(1700, 900, 0.05, "sine", 0.02); break;
      case "fire": this.noise(0.3, "lowpass", 900, 0.1, 0, 1, -500); this.tone(190, 48, 0.35, "sawtooth", 0.07); break;
      case "frost": this.tone(1500, 320, 0.42, "sine", 0.055); this.noise(0.38, "highpass", 2200, 0.05, 0.03); break;
      case "chain": this.noise(0.22, "highpass", 2600, 0.09); this.tone(140, 900, 0.18, "sawtooth", 0.045); break;
      case "meteor": this.tone(92, 34, 0.8, "sine", 0.13); this.noise(0.7, "lowpass", 520, 0.15, 0.05, 1.2, -300); break;
      case "explode": this.noise(0.42, "lowpass", 700, 0.17, 0, 1, -500); this.tone(130, 38, 0.35, "sawtooth", 0.08); break;
      case "hit": this.noise(0.05, "highpass", 2600, 0.07); break;
      case "crit": this.noise(0.08, "highpass", 3200, 0.09); this.tone(1500, 700, 0.12, "square", 0.05); break;
      case "hurt": this.tone(250, 68, 0.3, "sawtooth", 0.1); this.noise(0.16, "lowpass", 900, 0.08); break;
      case "kill": this.tone(300, 520, 0.1, "square", 0.05); this.noise(0.09, "highpass", 1800, 0.04); break;
      case "pickup": this.tone(660, 660, 0.06, "triangle", 0.05); this.tone(990, 990, 0.1, "triangle", 0.04, 0.06); break;
      case "upgrade": this.chord([392, 494, 587], 0.35, "triangle", 0.035); break;
      case "chosen": this.chord([523, 659, 784, 1046], 0.5, "triangle", 0.04); break;
      case "wave": this.tone(146, 146, 0.5, "sawtooth", 0.04); this.tone(220, 220, 0.5, "triangle", 0.03, 0.05); break;
      case "boss": this.tone(58, 46, 1.4, "sawtooth", 0.1); this.noise(1.2, "lowpass", 320, 0.12); break;
      case "bossdown": this.noise(1.6, "lowpass", 900, 0.18, 0, 1, -700); this.chord([130, 196, 262], 1.2, "sawtooth", 0.05); break;
      case "death": this.tone(330, 60, 0.9, "sawtooth", 0.1); this.noise(0.8, "lowpass", 700, 0.1); break;
      case "gameover": [330, 262, 196, 147].forEach((f, i) => this.tone(f, f, 0.35, "triangle", 0.05, i * 0.18)); break;
      case "victory": [392, 523, 659, 784, 1046, 1318].forEach((f, i) => this.tone(f, f, 0.4, "triangle", 0.05, i * 0.12)); break;
      case "start": this.chord([196, 294, 392], 0.7, "triangle", 0.04); break;
      case "click": this.tone(1200, 900, 0.04, "square", 0.03); break;
      case "tick": this.tone(180, 180, 0.04, "square", 0.025); break;
      case "nomana": this.tone(110, 90, 0.12, "square", 0.04); this.tone(90, 70, 0.12, "square", 0.03, 0.1); break;
      case "jump": this.tone(380, 620, 0.1, "square", 0.035); break;
      case "dash": this.noise(0.22, "bandpass", 1200, 0.09, 0, 1.4, 900); break;
      case "whoosh": this.noise(0.3, "bandpass", 900, 0.06, 0, 1.2, -400); break;
      case "summon": this.tone(70, 110, 0.5, "sawtooth", 0.06); this.noise(0.5, "lowpass", 500, 0.06); break;
      case "enemyshot": this.tone(520, 320, 0.14, "triangle", 0.035); break;
      case "volley": for (let i = 0; i < 4; i++) this.tone(600 - i * 60, 300, 0.1, "triangle", 0.025, i * 0.04); break;
      case "thunder": this.noise(0.6, "lowpass", 1200, 0.13, 0, 0.9, -800); this.tone(70, 40, 0.5, "sawtooth", 0.07); break;
      default: break;
    }
  }

  // ---- a slow, dark little loop. Whole cycles of A minor / F / C / G.
  startMusic() {
    if (!this.ctx || this.musicTimer) return;
    this.next = this.ctx.currentTime + 0.15;
    this.musicTimer = setInterval(() => this.pump(), 90);
  }
  pump() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (this.next < now - 0.2) this.next = now + 0.05;
    const stepDur = 0.235;
    while (this.next < now + 0.35) {
      const s = this.step % 32;
      const chordIndex = (s / 8) | 0;
      const chords = [
        [220, 261.63, 329.63],
        [174.61, 220, 261.63],
        [261.63, 329.63, 392],
        [196, 246.94, 293.66],
      ];
      const roots = [110, 87.31, 130.81, 98];
      const ch = chords[chordIndex];
      if (s % 8 === 0) this.tone(roots[chordIndex], roots[chordIndex], 1.7, "triangle", 0.05);
      if (s % 2 === 0) {
        const n = ch[(s / 2) % 3] * (s % 8 === 6 ? 2 : 1);
        this.tone(n, n, 0.32, "sine", 0.018);
      }
      if (s % 8 === 4) this.tone(ch[2] * 2, ch[2] * 2, 0.5, "sine", 0.012);
      if (s % 4 === 2) this.noise(0.04, "highpass", 5000, 0.008);
      this.next += stepDur;
      this.step++;
    }
  }
}
