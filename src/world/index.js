import * as THREE from 'three';
import { TerrainSystem } from './terrain.js';
import { RiverSystem } from './river.js';
import { RoadSystem } from './roadSystem.js';
import { BridgeSystem } from './bridges.js';
import { StreetPropsSystem } from './streetProps.js';
import { ElevatedRailSystem } from './elevatedRail.js';
import { ParkPropsSystem } from './parkProps.js';
import { GridInteractionSystem } from './gridInteraction.js';

/**
 * World Manager: coordinates 48x48 multi-tiered riverside terrain, animated river,
 * auto-connecting bitmask roads, cross-river bridges, elevated metro rails,
 * park fountains, InstancedMesh street props, and interactive grid placement.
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

    // Ensure initial seeded showcase roads, bridges, elevated rail, parks & street props render immediately
    this.roads.rebuild();
    this.bridges.rebuild();
    this.elevatedRail.rebuild();
    this.parks.rebuild();
    this.streetProps.rebuild();

    this._unsubGridToggle = this.state.events.on('ui:toggleGrid', (visible) => {
      this.terrain.setGridVisible(visible);
    });
  }

  update(delta, elapsed) {
    this.river.update(delta, elapsed);
    this.parks.update(delta);
    this.streetProps.update(delta, elapsed);
    this.gridInteraction.update(delta, elapsed);
  }

  dispose() {
    if (this._unsubGridToggle) this._unsubGridToggle();
    this.gridInteraction.dispose();
    this.streetProps.dispose();
    this.parks.dispose();
    this.elevatedRail.dispose();
    this.bridges.dispose();
    this.roads.dispose();
    this.terrain.dispose();
    this.river.dispose();
    this.engine.scene.remove(this.root);
  }
}
