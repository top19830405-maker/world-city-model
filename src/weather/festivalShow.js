import * as THREE from 'three';
import { WATER_LEVEL, getRiverCenterGz, getRiverHalfWidth, gridToWorld } from '../world/terrain.js';

const LANTERN_COUNT = 140;

/**
 * Day 25: City Festival Mode — Glowing Floating River Lanterns (1 Draw Call InstancedMesh).
 * Activates automatically at deep night or anytime toggled via 'ui:toggleFestival'.
 */
export class FestivalShowSystem {
  constructor(engine, state) {
    this.engine = engine;
    this.state = state;
    this.group = new THREE.Group();
    this.group.name = 'FestivalShowSystem';

    this.enabled = false;
    this.nightFactor = 0;
    this._elapsed = 0;

    this._lanterns = [];
    for (let i = 0; i < LANTERN_COUNT; i++) {
      this._lanterns.push({
        gx: Math.random() * (state.gridSize - 4) + 2,
        offsetNorm: (Math.random() - 0.5) * 1.4,
        speed: 0.35 + Math.random() * 0.45,
        phase: Math.random() * Math.PI * 2,
      });
    }

    this._geo = new THREE.CylinderGeometry(0.14, 0.12, 0.22, 6);
    this._mat = new THREE.MeshBasicMaterial({
      color: 0xffd166,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this._mesh = new THREE.InstancedMesh(this._geo, this._mat, LANTERN_COUNT);
    this._mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this._mesh.frustumCulled = false;
    this._mesh.visible = false;
    this._dummy = new THREE.Object3D();
    this._color = new THREE.Color();

    this.group.add(this._mesh);
    this.engine.scene.add(this.group);

    this._unsubDayNight = this.state.registerDayNightReceiver(this);
    this._unsubToggle = this.state.events.on('ui:toggleFestival', (on) => {
      this.enabled = typeof on === 'boolean' ? on : !this.enabled;
    });
  }

  onDayNightUpdate({ nightFactor }) {
    this.nightFactor = nightFactor ?? 0;
  }

  update(delta) {
    this._elapsed += delta;
    const show = this.enabled || this.nightFactor > 0.72;
    this._mesh.visible = show;
    if (!show) return;

    const palette = [0xffd166, 0xfb923c, 0xf472b6, 0xfef08a];
    for (let i = 0; i < LANTERN_COUNT; i++) {
      const l = this._lanterns[i];
      l.gx += l.speed * delta;
      if (l.gx > this.state.gridSize - 2) l.gx = 2;

      const centerGz = getRiverCenterGz(l.gx);
      const halfW = getRiverHalfWidth(l.gx);
      const gz = centerGz + l.offsetNorm * (halfW * 0.72);
      const wp = gridToWorld(l.gx, gz, this.state.gridSize, this.state.tileSize);

      this._dummy.position.set(
        wp.x,
        WATER_LEVEL + 0.14 + Math.sin(this._elapsed * 2.5 + l.phase) * 0.04,
        wp.z
      );
      this._dummy.rotation.set(0, this._elapsed * 0.4 + l.phase, 0);
      this._dummy.scale.setScalar(0.85 + 0.2 * Math.sin(this._elapsed * 4 + l.phase));
      this._dummy.updateMatrix();
      this._mesh.setMatrixAt(i, this._dummy.matrix);

      this._color.setHex(palette[i % palette.length]);
      this._mesh.setColorAt(i, this._color);
    }

    this._mesh.instanceMatrix.needsUpdate = true;
    if (this._mesh.instanceColor) this._mesh.instanceColor.needsUpdate = true;
  }

  dispose() {
    if (this._unsubDayNight) this._unsubDayNight();
    if (this._unsubToggle) this._unsubToggle();
    this._geo.dispose();
    this._mat.dispose();
    this.engine.scene.remove(this.group);
  }
}
