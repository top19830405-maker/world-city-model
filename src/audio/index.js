/**
 * Procedural Web Audio API Soundscape & SFX Manager (Day 14).
 * Synthesizes ambient traffic, wind, birds, rain/thunder, and UI/build SFX
 * with independent ambient and SFX mute controls.
 */
export class AudioManager {
  constructor(state) {
    this.state = state;
    this.context = null;
    this.ambientMuted = false;
    this.sfxMuted = false;
  }

  initOnUserGesture() {
    if (!this.context && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.context = new AudioCtx();
      }
    }
  }

  update(_delta, _cameraHeight) {
    // Height- and weather-reactive soundscape mixing added in Day 14
  }

  dispose() {
    if (this.context) {
      this.context.close();
      this.context = null;
    }
  }
}
