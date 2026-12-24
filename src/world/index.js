import * as THREE from 'three';
import { TerrainSystem } from './terrain.js';
import { RiverSystem } from './river.js';
import { RoadSystem } from './roadSystem.js';
import { BridgeSystem } from './bridges.js';
import { StreetPropsSystem } from './streetProps.js';
import { ElevatedRailSystem } from './elevatedRail.js';
import { ParkPropsSystem } from './parkProps.js';
import { FoliageWindSystem } from './foliageWind.js';
import { RiverwalkParkSystem } from './riverwalkPark.js';
import { HarborLighthouseSystem } from './harborLighthouse.js';
import { WaterShowSystem } from './waterShow.js';
import { CableCarSystem } from './cableCar.js';
import { ContainerPortSystem } from './containerPort.js';
import { StreetscapeDecorSystem } from './streetscapeDecor.js';
import { GridInteractionSystem } from './gridInteraction.js';

/**
 * World Manager: coordinates 152x152 multi-tiered riverside terrain, animated river,
 * auto-connecting bitmask roads, cross-river bridges, elevated metro rails,
 * park fountains, wind-swaying cherry blossoms, riverwalk boardwalk, harbor lighthouse,
 * musical water fountain show, cross-river cable car, container port, streetscape decor, and street props.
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
    this.roads = new RoadSystem(engine, state, textures);
    this.bridges = new BridgeSystem(engine, state, textures);
    this.elevatedRail = new ElevatedRailSystem(engine, state);
    this.parks = new ParkPropsSystem(engine, state);
    this.foliage = new FoliageWindSystem(this.root, state);
    this.riverwalk = new RiverwalkParkSystem(this.root, state);
    this.lighthouse = new HarborLighthouseSystem(engine, state);
    this.waterShow = new WaterShowSystem(engine, state);
    this.cableCar = new CableCarSystem(engine, state);
    this.containerPort = new ContainerPortSystem(engine, state);
    this.streetscapeDecor = new StreetscapeDecorSystem(engine, state);
    this.streetProps = new StreetPropsSystem(engine, state);
    this.gridInteraction = new GridInteractionSystem(engine, state, textures);

    this.root.add(this.terrain.group);
    this.root.add(this.river.group);
    this.root.add(this.roads.group);
    this.root.add(this.bridges.group);
    this.root.add(this.elevatedRail.group);
    this.root.add(this.parks.group);
    this.root.add(this.streetProps.group);
    this.root.add(this.gridInteraction.group);

    this.roads.rebuild();
    this.bridges.rebuild();
    this.elevatedRail.rebuild();
    this.parks.rebuild();
    this.streetProps.rebuild();
    this.streetscapeDecor.rebuild();

    this._unsubGridToggle = this.state.events.on('ui:toggleGrid', (visible) => {
      this.terrain.setGridVisible(visible);
    });
  }

  update(delta, elapsed) {
    this.river.update(delta, elapsed);
    this.parks.update(delta);
    this.foliage.update(delta, elapsed);
    this.lighthouse.update(delta);
    this.waterShow.update(delta);
    this.cableCar.update(delta);
    this.containerPort.update(delta);
    this.streetProps.update(delta, elapsed);
    this.gridInteraction.update(delta, elapsed);
  }

  dispose() {
    if (this._unsubGridToggle) this._unsubGridToggle();
    this.streetscapeDecor.dispose();
    this.containerPort.dispose();
    this.cableCar.dispose();
    this.waterShow.dispose();
    this.lighthouse.dispose();
    this.gridInteraction.dispose();
    this.streetProps.dispose();
    this.riverwalk.dispose();
    this.foliage.dispose();
    this.parks.dispose();
    this.elevatedRail.dispose();
    this.bridges.dispose();
    this.roads.dispose();
    this.terrain.dispose();
    this.river.dispose();
    this.engine.scene.remove(this.root);
  }
}
