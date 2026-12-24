import * as THREE from 'three';
import { MetroTrainSystem } from './metroTrain.js';
import { TrafficSystem } from './trafficSystem.js';
import { PedestrianSystem } from './pedestrians.js';
import { WildlifeAndFerrySystem } from './wildlifeAndFerry.js';
import { AirTrafficSystem } from './airTraffic.js';
import { CargoShipSystem } from './cargoShip.js';
import { EmergencyVehicleSystem } from './emergencyVehicles.js';
import { HighSpeedTrainSystem } from './highSpeedTrain.js';

/**
 * Agent Manager: coordinates elevated metro trains (Day 6), InstancedMesh smart
 * multi-vehicle traffic (Day 8), animated pedestrians, birds, ferries (Day 9),
 * hot air balloons + helicopters (Day 17), cargo ship (Day 22), emergency units (Day 23),
 * and twin-city intercity high-speed bullet trains.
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
    this.highSpeedTrain = new HighSpeedTrainSystem(this.root, this.state);
    this.traffic = new TrafficSystem(this.root, this.state);
    this.pedestrians = new PedestrianSystem(this.root, this.state);
    this.ecology = new WildlifeAndFerrySystem(this.root, this.state);
    this.airTraffic = new AirTrafficSystem(this.engine, this.state);
    this.cargoShip = new CargoShipSystem(this.engine, this.state);
    this.emergencyVehicles = new EmergencyVehicleSystem(this.engine, this.state);

    this.traffic.rebuildNetwork();
    this.pedestrians.rebuild();
  }

  update(delta, elapsed) {
    if (this.metroTrain) this.metroTrain.update(delta);
    if (this.highSpeedTrain) this.highSpeedTrain.update(delta);
    if (this.traffic) this.traffic.update(delta, elapsed);
    if (this.pedestrians) this.pedestrians.update(delta, elapsed);
    if (this.ecology) this.ecology.update(delta, elapsed);
    if (this.airTraffic) this.airTraffic.update(delta);
    if (this.cargoShip) this.cargoShip.update(delta);
    if (this.emergencyVehicles) this.emergencyVehicles.update(delta);
  }

  dispose() {
    if (this.emergencyVehicles) this.emergencyVehicles.dispose();
    if (this.cargoShip) this.cargoShip.dispose();
    if (this.airTraffic) this.airTraffic.dispose();
    if (this.ecology) this.ecology.dispose();
    if (this.pedestrians) this.pedestrians.dispose();
    if (this.traffic) this.traffic.dispose();
    if (this.highSpeedTrain) this.highSpeedTrain.dispose();
    if (this.metroTrain) this.metroTrain.dispose();
    this.engine.scene.remove(this.root);
  }
}
