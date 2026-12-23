/**
 * Procedural Web Audio API Interactive SFX Synthesizer (Day 14).
 * Synthesizes build pop, demolish thud, tax coin chime, and building upgrade fanfare.
 */
export class ProceduralSfxSynth {
  constructor(ctx) {
    this.ctx = ctx;
    this.masterGain = ctx.createGain();
    this.masterGain.gain.value = 0.42;
    this.masterGain.connect(ctx.destination);
    this.muted = false;
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
    this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 0.42, this.ctx.currentTime, 0.04);
  }

  playBuild() {
    if (this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(260, t);
    osc.frequency.exponentialRampToValueAtTime(520, t + 0.09);
    g.gain.setValueAtTime(0.24, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
    osc.connect(g).connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.13);
  }

  playDemolish() {
    if (this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(140, t);
    osc.frequency.exponentialRampToValueAtTime(48, t + 0.16);
    g.gain.setValueAtTime(0.28, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    osc.connect(g).connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.19);
  }

  playCoin() {
    if (this.muted) return;
    const t = this.ctx.currentTime;
    for (const [offset, freq] of [
      [0, 987.77],
      [0.07, 1318.51],
    ]) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t + offset);
      g.gain.setValueAtTime(0.16, t + offset);
      g.gain.exponentialRampToValueAtTime(0.001, t + offset + 0.18);
      osc.connect(g).connect(this.masterGain);
      osc.start(t + offset);
      osc.stop(t + offset + 0.2);
    }
  }

  playUpgrade() {
    if (this.muted) return;
    const t = this.ctx.currentTime;
    for (const [idx, freq] of [523.25, 659.25, 783.99, 1046.5].entries()) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t + idx * 0.06);
      g.gain.setValueAtTime(0.16, t + idx * 0.06);
      g.gain.exponentialRampToValueAtTime(0.001, t + idx * 0.06 + 0.22);
      osc.connect(g).connect(this.masterGain);
      osc.start(t + idx * 0.06);
      osc.stop(t + idx * 0.06 + 0.24);
    }
  }

  playFireworkBurst() {
    if (this.muted) return;
    const t = this.ctx.currentTime;
    // Deep sky pop thump
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(145, t);
    osc.frequency.exponentialRampToValueAtTime(38, t + 0.22);
    g.gain.setValueAtTime(0.24, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
    osc.connect(g).connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.28);

    // High-frequency crackle burst
    const sr = this.ctx.sampleRate || 44100;
    const len = Math.floor(sr * 0.35);
    const buf = this.ctx.createBuffer(1, len, sr);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (sr * 0.12));
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buf;
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(1800, t);
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(0.18, t);
    ng.gain.exponentialRampToValueAtTime(0.001, t + 0.34);
    noise.connect(hp).connect(ng).connect(this.masterGain);
    noise.start(t);
    noise.stop(t + 0.35);
  }
}
