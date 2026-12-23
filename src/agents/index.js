import * as THREE from 'three';
import { MetroTrainSystem } from './metroTrain.js';
import { TrafficSystem } from './trafficSystem.js';

/**
 * Agent Manager: coordinates elevated metro trains (Day 6), InstancedMesh smart
 * multi-vehicle traffic (Day 8), animated pedestrians, birds, and ferries (Day 9).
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
    this.traffic = new TrafficSystem(this.root, this.state);
    this.traffic.rebuildNetwork();
  }

  update(delta, elapsed) {
    if (this.metroTrain) {
      this.metroTrain.update(delta);
    }
    if (this.traffic) {
      this.traffic.update(delta, elapsed);
    }
  }

  dispose() {
    if (this.traffic) {
      this.traffic.dispose();
    }
    if (this.metroTrain) {
      this.metroTrain.dispose();
    }
    this.engine.scene.remove(this.root);
  }
}
