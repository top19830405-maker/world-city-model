import * as THREE from 'three';
import { MetroTrainSystem } from './metroTrain.js';

/**
 * Agent Manager: coordinates elevated metro trains (Day 6), InstancedMesh vehicles (Day 8),
 * traffic-light queues, animated pedestrians, birds, and ferries (Day 9).
 */
export class AgentManager {
  constructor(engine, state, textures) {
    this.engine = engine;
    this.state = state;
    this.textures = textures;

    this.root = new THREE.Group();
    this.root.name = 'AgentsRoot';
    this.engine.scene.add(this.root);

    this.metroTrain = new MetroTrainSystem(this.root, this.state);
  }

  update(delta, _elapsed) {
    if (this.metroTrain) {
      this.metroTrain.update(delta);
    }
  }

  dispose() {
    if (this.metroTrain) {
      this.metroTrain.dispose();
    }
    this.engine.scene.remove(this.root);
  }
}
