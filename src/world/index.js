import * as THREE from 'three';

/**
 * World Manager: coordinates terrain, river, auto-connecting roads,
 * elevated transit tracks, and street props (Days 1, 3, 6, 13).
 */
export class WorldManager {
  constructor(engine, state, textures) {
    this.engine = engine;
    this.state = state;
    this.textures = textures;

    this.root = new THREE.Group();
    this.root.name = 'WorldRoot';
    this.engine.scene.add(this.root);

    // Day 0 reference grid so the initialized scene has clean visual orientation
    const worldSpan = state.gridSize * state.tileSize;
    this._placeholderGrid = new THREE.GridHelper(worldSpan, state.gridSize, 0x38bdf8, 0x1e293b);
    this._placeholderGrid.position.y = 0.01;
    this.root.add(this._placeholderGrid);
  }

  update(_delta, _elapsed) {
    // Subsystems (river ripples, traffic lights, wind trees) hook in starting Day 1
  }

  dispose() {
    this._placeholderGrid.geometry.dispose();
    this._placeholderGrid.material.dispose();
    this.engine.scene.remove(this.root);
  }
}
