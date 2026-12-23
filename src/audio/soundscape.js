/**
 * Procedural Web Audio API Environmental Soundscape (Day 14).
 * Synthesizes altitude-reactive wind, low-altitude urban traffic hum,
 * filtered pink/white noise rain, delayed low-frequency thunder, and night crickets.
 */
export class ProceduralSoundscape {
  constructor(ctx) {
    this.ctx = ctx;
    this.masterGain = ctx.createGain();
    this.masterGain.gain.value = 0.35;
    this.masterGain.connect(ctx.destination);

    // Create reusable 2-second noise buffer
    const sr = ctx.sampleRate;
    const len = sr * 2;
    const buf = ctx.createBuffer(1, len, sr);
    const data = buf.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.95 * b2 + white * 0.048;
      data[i] = Math.max(-1, Math.min(1, b0 + b1 + b2 + white * 0.18));
    }

    // 1. Wind channel (high-altitude bandpass)
    this._windSrc = ctx.createBufferSource();
    this._windSrc.buffer = buf;
    this._windSrc.loop = true;
    this._windFilter = ctx.createBiquadFilter();
    this._windFilter.type = 'bandpass';
    this._windFilter.frequency.value = 420;
    this._windFilter.Q.value = 1.4;
    this._windGain = ctx.createGain();
    this._windGain.gain.value = 0;
    this._windSrc.connect(this._windFilter).connect(this._windGain).connect(this.masterGain);
    this._windSrc.start();

    // 2. Rain channel (storm high-pass / bandpass)
    this._rainSrc = ctx.createBufferSource();
    this._rainSrc.buffer = buf;
    this._rainSrc.loop = true;
    this._rainFilter = ctx.createBiquadFilter();
    this._rainFilter.type = 'bandpass';
    this._rainFilter.frequency.value = 1450;
    this._rainFilter.Q.value = 0.7;
    this._rainGain = ctx.createGain();
    this._rainGain.gain.value = 0;
    this._rainSrc.connect(this._rainFilter).connect(this._rainGain).connect(this.masterGain);
    this._rainSrc.start();

    // 3. Low-altitude city hum
    this._citySrc = ctx.createBufferSource();
    this._citySrc.buffer = buf;
    this._citySrc.loop = true;
    this._cityFilter = ctx.createBiquadFilter();
    this._cityFilter.type = 'lowpass';
    this._cityFilter.frequency.value = 210;
    this._cityGain = ctx.createGain();
    this._cityGain.gain.value = 0;
    this._citySrc.connect(this._cityFilter).connect(this._cityGain).connect(this.masterGain);
    this._citySrc.start();

    this._noiseBuffer = buf;
  }

  setMuted(muted) {
    const now = this.ctx.currentTime;
    this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.35, now, 0.08);
  }

  triggerThunder(delaySec = 0.45) {
    const t0 = this.ctx.currentTime + delaySec;
    const src = this.ctx.createBufferSource();
    src.buffer = this._noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(165, t0);
    filter.frequency.exponentialRampToValueAtTime(48, t0 + 2.2);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, t0);
    gain.gain.linearRampToValueAtTime(0.65, t0 + 0.14);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + 2.4);

    src.connect(filter).connect(gain).connect(this.masterGain);
    src.start(t0);
    src.stop(t0 + 2.5);
  }

  update(cameraHeight, { rainIntensity = 0, windStrength = 0.25 } = {}) {
    const now = this.ctx.currentTime;
    const altT = Math.max(0, Math.min(1, (cameraHeight - 10) / 55));

    const windVol = (0.04 + altT * 0.22) * (0.6 + windStrength * 0.9);
    const cityVol = (1 - altT) * 0.22 * (1 - rainIntensity * 0.4);
    const rainVol = rainIntensity * 0.38;

    this._windGain.gain.setTargetAtTime(windVol, now, 0.15);
    this._windFilter.frequency.setTargetAtTime(340 + altT * 380 + windStrength * 220, now, 0.2);
    this._cityGain.gain.setTargetAtTime(cityVol, now, 0.15);
    this._rainGain.gain.setTargetAtTime(rainVol, now, 0.15);
  }

  dispose() {
    try {
      this._windSrc.stop();
      this._rainSrc.stop();
      this._citySrc.stop();
    } catch {
      // ignore if already stopped
    }
  }
}
