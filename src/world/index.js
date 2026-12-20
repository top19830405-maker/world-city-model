import * as THREE from 'three';
import { TerrainSystem } from './terrain.js';
import { RiverSystem } from './river.js';

/**
 * World Manager: coordinates 48x48 multi-tiered riverside terrain, animated river,
 * auto-connecting roads (Day 3), elevated transit tracks (Day 6), and street props.
 */
export class WorldManager {
  constructor(engine, state, textures) {
    this.engine = engine;
    this.state = state;
    this.textures = textures;

    this.root = new THREE.Group();
    this.root.name = 'WorldRoot';
    this.engine.scene.add(this.root);

    this.terrain = new TerrainSystem(state, textures);
    this.river = new RiverSystem(state, textures, engine);

    this.root.add(this.terrain.group);
    this.root.add(this.river.group);

    this._unsubGridToggle = this.state.events.on('ui:toggleGrid', (visible) => {
      this.terrain.setGridVisible(visible);
    });
  }

  update(delta, elapsed) {
    this.river.update(delta, elapsed);
  }

  dispose() {
    if (this._unsubGridToggle) this._unsubGridToggle();
    this.terrain.dispose();
    this.river.dispose();
    this.engine.scene.remove(this.root);
  }
}
