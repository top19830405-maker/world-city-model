import * as THREE from 'three';

/**
 * 24-Hour Day/Night Astronomical & Color Grading Cycle (Day 11).
 * Drives golden sunrise, crisp noon, magenta-amber dusk, and deep midnight,
 * broadcasting solar/night factors to all city buildings, streetlights, and vehicles.
 */
export class DayNightCycle {
  constructor(engine, state) {
    this.engine = engine;
    this.state = state;

    this.timeOfDay = this.state.timeOfDay ?? 10.5;
    this.autoAdvance = false;
    this.hoursPerSecond = 0.45; // ~53 seconds per full 24h cycle when enabled

    this._daySun = new THREE.Color(0xfff5e4);
    this._sunsetSun = new THREE.Color(0xff8c4a);
    this._nightSun = new THREE.Color(0x8cb0e8);
    this._daySky = new THREE.Color(0x7cb8e8);
    this._sunsetSky = new THREE.Color(0xc96f6b);
    this._nightSky = new THREE.Color(0x101930);

    this._tmpSun = new THREE.Color();
    this._tmpSky = new THREE.Color();
    this._lastNotifiedHour = -1;
  }

  setTimeOfDay(hour) {
    this.timeOfDay = ((hour % 24) + 24) % 24;
    this._applyLighting(true);
  }

  setAutoAdvance(enabled) {
    this.autoAdvance = Boolean(enabled);
  }

  update(delta) {
    if (!this.autoAdvance) return;
    this.timeOfDay = (this.timeOfDay + delta * this.hoursPerSecond) % 24;
    this._applyLighting(false);
  }

  _applyLighting(force) {
    const h = this.timeOfDay;
    const phase = ((h - 6) / 12) * Math.PI;
    const sunSin = Math.sin(phase);
    const elevationDeg = THREE.MathUtils.clamp(sunSin * 46, -18, 46);
    const azimuthDeg = 110 + (h / 24) * 145;
    const nightFactor = THREE.MathUtils.smoothstep(-sunSin, -0.18, 0.35);
    const duskFactor =
      Math.exp(-Math.pow((Math.abs(sunSin) - 0.08) / 0.22, 2)) * (1 - nightFactor * 0.55);

    if (this.engine && typeof this.engine.setSunAngles === 'function') {
      this.engine.setSunAngles(Math.max(elevationDeg, 4), azimuthDeg);
    }

    this._tmpSun
      .copy(this._daySun)
      .lerp(this._sunsetSun, duskFactor * 0.85)
      .lerp(this._nightSun, nightFactor);
    this._tmpSky
      .copy(this._daySky)
      .lerp(this._sunsetSky, duskFactor * 0.78)
      .lerp(this._nightSky, nightFactor);

    if (this.engine) {
      if (this.engine.sunLight) {
        this.engine.sunLight.color.copy(this._tmpSun);
      }
      if (this.engine.ambientLight) {
        this.engine.ambientLight.intensity = THREE.MathUtils.lerp(0.72, 0.26, nightFactor);
      }
      if (this.engine.sky) {
        this.engine.sky.visible = nightFactor < 0.86;
        if (this.engine.sky.material && this.engine.sky.material.uniforms) {
          const u = this.engine.sky.material.uniforms;
          u.rayleigh.value = THREE.MathUtils.lerp(1.65, 3.2, duskFactor) * (1 - nightFactor * 0.88);
          u.mieCoefficient.value = THREE.MathUtils.lerp(0.0045, 0.015, duskFactor);
        }
      }
      if (this.engine.postProcessing) {
        this.engine.postProcessing.syncEnvironment(nightFactor, this.state.wetness ?? 0);
      } else if (this.engine.bloomPass) {
        this.engine.bloomPass.strength = THREE.MathUtils.lerp(0.24, 0.56, nightFactor);
      }
    }

    if (force || Math.abs(h - this._lastNotifiedHour) > 0.02) {
      this._lastNotifiedHour = h;
      this.state.notifyDayNight({
        timeOfDay: h,
        nightFactor,
        sunElevation: elevationDeg,
        sunColor: this._tmpSun,
        skyColor: this._tmpSky,
      });
    }
  }
}
