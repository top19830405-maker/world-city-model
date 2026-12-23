import * as THREE from 'three';
import { MetroTrainSystem } from './metroTrain.js';
import { TrafficSystem } from './trafficSystem.js';
import { PedestrianSystem } from './pedestrians.js';
import { WildlifeAndFerrySystem } from './wildlifeAndFerry.js';
import { AirTrafficSystem } from './airTraffic.js';

/**
 * Agent Manager: coordinates elevated metro trains (Day 6), InstancedMesh smart
 * multi-vehicle traffic (Day 8), animated pedestrians, birds, ferries (Day 9),
 * and hot air balloons + sightseeing helicopters (Day 17).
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
    this.pedestrians = new PedestrianSystem(this.root, this.state);
    this.ecology = new WildlifeAndFerrySystem(this.root, this.state);
    this.airTraffic = new AirTrafficSystem(this.engine, this.state);

    this.traffic.rebuildNetwork();
    this.pedestrians.rebuild();
  }

  update(delta, elapsed) {
    if (this.metroTrain) this.metroTrain.update(delta);
    if (this.traffic) this.traffic.update(delta, elapsed);
    if (this.pedestrians) this.pedestrians.update(delta, elapsed);
    if (this.ecology) this.ecology.update(delta, elapsed);
    if (this.airTraffic) this.airTraffic.update(delta);
  }

  dispose() {
    if (this.airTraffic) this.airTraffic.dispose();
    if (this.ecology) this.ecology.dispose();
    if (this.pedestrians) this.pedestrians.dispose();
    if (this.traffic) this.traffic.dispose();
    if (this.metroTrain) this.metroTrain.dispose();
    this.engine.scene.remove(this.root);
  }
}
