import * as THREE from 'three';

/**
 * Cinematic Post-Processing Controller (Day 11).
 * Dynamically tunes UnrealBloomPass & ACESFilmic exposure between crisp daylight
 * (no over-exposure) and vibrant cyber-metropolis night glow.
 */
export class PostProcessingController {
  constructor(renderer, bloomPass) {
    this.renderer = renderer;
    this.bloomPass = bloomPass;
    this.syncEnvironment(0, 0);
  }

  syncEnvironment(nightFactor = 0, wetness = 0) {
    if (this.bloomPass) {
      this.bloomPass.strength = THREE.MathUtils.lerp(0.22, 0.56, nightFactor) + wetness * 0.06;
      this.bloomPass.radius = THREE.MathUtils.lerp(0.38, 0.52, nightFactor);
      this.bloomPass.threshold = THREE.MathUtils.lerp(0.9, 0.78, nightFactor);
    }
    if (this.renderer) {
      this.renderer.toneMappingExposure = THREE.MathUtils.lerp(1.02, 1.12, nightFactor);
    }
  }
}
