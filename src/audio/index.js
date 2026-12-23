import { ProceduralSoundscape } from './soundscape.js';
import { ProceduralSfxSynth } from './sfxSynth.js';

/**
 * Procedural Web Audio API Soundscape & SFX Manager (Day 14).
 * Unlocks AudioContext cleanly on first user gesture and provides independent
 * ambient & SFX mute controls.
 */
export class AudioManager {
  constructor(state) {
    this.state = state;
    this.context = null;
    this.soundscape = null;
    this.sfx = null;
    this.ambientMuted = false;
    this.sfxMuted = false;

    this._onGesture = () => this.initOnUserGesture();
    if (typeof window !== 'undefined') {
      window.addEventListener('pointerdown', this._onGesture, { once: true });
      window.addEventListener('keydown', this._onGesture, { once: true });
    }

    this._unsubs = [
      this.state.events.on('grid:tileChanged', ({ prev, next }) => {
        if (!this.sfx) return;
        if (next) this.sfx.playBuild();
        else if (prev) this.sfx.playDemolish();
      }),
      this.state.events.on('economy:taxTick', () => {
        if (this.sfx) this.sfx.playCoin();
      }),
      this.state.events.on('building:upgraded', () => {
        if (this.sfx) this.sfx.playUpgrade();
      }),
      this.state.events.on('weather:lightning', () => {
        if (this.soundscape && !this.ambientMuted) {
          this.soundscape.triggerThunder(0.4 + Math.random() * 0.5);
        }
      }),
      this.state.events.on('fx:fireworkBurst', () => {
        if (this.sfx) this.sfx.playFireworkBurst();
      }),
      this.state.events.on('ui:toggleAmbientMute', (muted) => this.setAmbientMuted(muted)),
      this.state.events.on('ui:toggleSfxMute', (muted) => this.setSfxMuted(muted)),
    ];
  }

  initOnUserGesture() {
    if (!this.context && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.context = new AudioCtx();
        if (this.context.state === 'suspended' && typeof this.context.resume === 'function') {
          this.context.resume().catch(() => {});
        }
        this.soundscape = new ProceduralSoundscape(this.context);
        this.sfx = new ProceduralSfxSynth(this.context);
        this.soundscape.setMuted(this.ambientMuted);
        this.sfx.setMuted(this.sfxMuted);
      }
    }
  }

  setAmbientMuted(muted) {
    this.ambientMuted = Boolean(muted);
    if (this.soundscape) this.soundscape.setMuted(this.ambientMuted);
  }

  setSfxMuted(muted) {
    this.sfxMuted = Boolean(muted);
    if (this.sfx) this.sfx.setMuted(this.sfxMuted);
  }

  update(_delta, cameraHeight) {
    if (this.soundscape) {
      this.soundscape.update(cameraHeight, {
        rainIntensity: this.state.rainIntensity ?? 0,
        windStrength: this.state.windStrength ?? 0.25,
      });
    }
  }

  dispose() {
    if (typeof window !== 'undefined') {
      window.removeEventListener('pointerdown', this._onGesture);
      window.removeEventListener('keydown', this._onGesture);
    }
    for (const u of this._unsubs) {
      if (typeof u === 'function') u();
    }
    this._unsubs.length = 0;
    if (this.soundscape) {
      this.soundscape.dispose();
      this.soundscape = null;
    }
    if (this.context) {
      this.context.close();
      this.context = null;
    }
  }
}
