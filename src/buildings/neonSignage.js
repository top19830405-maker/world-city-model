import * as THREE from 'three';
import { boxPart, cylPart, mergeOrNull } from './buildingUtils.js';

const MAX_NEON_SIGNS = 512;
const MAX_LED_BILLBOARDS = 256;

/**
 * Create a BoxGeometry whose front/back faces sample one quadrant (q=0..3) of the 2x2 neon atlas.
 */
function createQuadrantBox(w, h, d, quadrant, { x = 0, y = 0, z = 0 } = {}) {
  const geo = new THREE.BoxGeometry(w, h, d).toNonIndexed();
  const u0 = (quadrant % 2) * 0.5 + 0.02;
  const u1 = u0 + 0.46;
  const vTop = quadrant < 2 ? 0.98 : 0.48;
  const vBot = vTop - 0.46;

  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) {
    const u = uv.getX(i);
    const v = uv.getY(i);
    uv.setXY(i, u0 + u * (u1 - u0), vBot + v * (vTop - vBot));
  }
  uv.needsUpdate = true;

  for (const key of Object.keys(geo.attributes)) {
    if (!['position', 'normal', 'uv'].includes(key)) geo.deleteAttribute(key);
  }
  if (x || y || z) geo.translate(x, y, z);
  return geo;
}

/**
 * Commercial 3D Neon Signage & Rooftop Dynamic LED Billboard System (Day 5).
 * Batches projecting vertical/horizontal neon signs and animated rooftop LED
 * billboards into InstancedMesh pools synchronized with Day/Night + Bloom.
 */
export class NeonSignageSystem {
  constructor(root, state, signageCanvas) {
    this.root = root;
    this.state = state;
    this.signage = signageCanvas;

    this._disposables = [];
    this._signInst = null;
    this._signBracketInst = null;
    this._ledInst = null;
    this._ledFrameInst = null;

    this._signMatrices = [];
    this._ledMatrices = [];

    this._tmpMatrix = new THREE.Matrix4();
    this._tmpPos = new THREE.Vector3();
    this._tmpQuat = new THREE.Quaternion();
    this._tmpScale = new THREE.Vector3(1, 1, 1);
    this._tmpEuler = new THREE.Euler();

    this._initPools();
  }

  _initPools() {
    // 1. Projecting 3D Neon Signboards (vertical + horizontal dual-sign assembly)
    const signParts = [
      // Vertical projecting neon blade sign on right facade
      createQuadrantBox(0.08, 1.05, 0.34, 1, { x: 0.96, y: 1.55, z: 0.35 }),
      // Horizontal storefront neon fascia sign on front facade
      createQuadrantBox(0.98, 0.32, 0.08, 0, { x: 0, y: 0.98, z: 0.88 }),
    ];
    const signGeo = mergeOrNull(signParts);

    const bracketParts = [
      // Steel mounting arms for vertical blade sign
      boxPart(0.24, 0.04, 0.04, { x: 0.86, y: 1.9, z: 0.35, colorHex: 0x262e38 }),
      boxPart(0.24, 0.04, 0.04, { x: 0.86, y: 1.2, z: 0.35, colorHex: 0x262e38 }),
      // Backing frame for horizontal sign
      boxPart(1.04, 0.36, 0.05, { x: 0, y: 0.98, z: 0.85, colorHex: 0x1e2530 }),
    ];
    const bracketGeo = mergeOrNull(bracketParts);

    this._neonMat = new THREE.MeshStandardMaterial({
      map: this.signage.neonAtlas.map,
      emissive: new THREE.Color(0xffffff),
      emissiveMap: this.signage.neonAtlas.emissiveMap,
      emissiveIntensity: 0.45,
      roughness: 0.25,
      metalness: 0.15,
    });
    this._bracketMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.55,
      metalness: 0.55,
    });

    this._disposables.push(signGeo, bracketGeo, this._neonMat, this._bracketMat);

    this._signInst = new THREE.InstancedMesh(signGeo, this._neonMat, MAX_NEON_SIGNS);
    this._signInst.name = 'Inst_Commercial_NeonSigns';
    this._signInst.count = 0;
    this._signInst.frustumCulled = false;

    this._signBracketInst = new THREE.InstancedMesh(bracketGeo, this._bracketMat, MAX_NEON_SIGNS);
    this._signBracketInst.name = 'Inst_Commercial_NeonBrackets';
    this._signBracketInst.count = 0;
    this._signBracketInst.castShadow = true;
    this._signBracketInst.frustumCulled = false;

    // 2. Rooftop Dynamic Scrolling LED Billboard (wide screen + steel truss frame)
    const ledScreenGeo = new THREE.BoxGeometry(1.48, 0.46, 0.08);
    for (const key of Object.keys(ledScreenGeo.attributes)) {
      if (!['position', 'normal', 'uv'].includes(key)) ledScreenGeo.deleteAttribute(key);
    }

    const ledFrameGeo = mergeOrNull([
      boxPart(1.56, 0.54, 0.07, { z: -0.02, colorHex: 0x1e2631 }),
      cylPart(0.03, 0.035, 0.36, 6, { x: -0.56, y: -0.34, z: -0.02, colorHex: 0x374151 }),
      cylPart(0.03, 0.035, 0.36, 6, { x: 0.56, y: -0.34, z: -0.02, colorHex: 0x374151 }),
      boxPart(1.58, 0.05, 0.16, { y: 0.28, z: 0.04, colorHex: 0x2a3441 }),
    ]);

    this._ledMat = new THREE.MeshStandardMaterial({
      map: this.signage.ledTexture,
      emissive: new THREE.Color(0xffffff),
      emissiveMap: this.signage.ledTexture,
      emissiveIntensity: 0.65,
      roughness: 0.22,
      metalness: 0.1,
    });

    this._disposables.push(ledScreenGeo, ledFrameGeo, this._ledMat);

    this._ledInst = new THREE.InstancedMesh(ledScreenGeo, this._ledMat, MAX_LED_BILLBOARDS);
    this._ledInst.name = 'Inst_Commercial_RooftopLED';
    this._ledInst.count = 0;
    this._ledInst.frustumCulled = false;

    this._ledFrameInst = new THREE.InstancedMesh(ledFrameGeo, this._bracketMat, MAX_LED_BILLBOARDS);
    this._ledFrameInst.name = 'Inst_Commercial_RooftopLEDFrame';
    this._ledFrameInst.count = 0;
    this._ledFrameInst.castShadow = true;
    this._ledFrameInst.frustumCulled = false;

    this.root.add(this._signInst, this._signBracketInst, this._ledInst, this._ledFrameInst);
  }

  /**
   * Rebuild all neon sign & rooftop LED billboard instances from placed commercial tiles.
   */
  syncFromPlacements(commercialSlots, gridToWorldFn, gridSize, tileSize, landLevel) {
    let signCount = 0;
    let ledCount = 0;

    for (const slot of commercialSlots) {
      const wp = gridToWorldFn(slot.gx, slot.gz, gridSize, tileSize);
      const yaw = (slot.rotation ?? 0) * Math.PI * 0.5;

      // Every commercial building gets projecting neon signs
      if (signCount < MAX_NEON_SIGNS) {
        const yOff = slot.level >= 2 ? 0.35 : 0.0;
        this._tmpPos.set(wp.x, landLevel + yOff, wp.z);
        this._tmpEuler.set(0, yaw, 0);
        this._tmpQuat.setFromEuler(this._tmpEuler);
        this._tmpScale.set(1, 1, 1);
        this._tmpMatrix.compose(this._tmpPos, this._tmpQuat, this._tmpScale);
        this._signInst.setMatrixAt(signCount, this._tmpMatrix);
        this._signBracketInst.setMatrixAt(signCount, this._tmpMatrix);
        signCount++;
      }

      // Rooftop animated LED billboard at building crown height
      if (ledCount < MAX_LED_BILLBOARDS) {
        const roofY = slot.level === 3 ? 6.55 : slot.level === 2 ? 4.05 : 2.15;
        const scale = slot.level === 3 ? 1.05 : slot.level === 2 ? 0.92 : 0.72;
        this._tmpPos.set(wp.x, landLevel + roofY, wp.z);
        this._tmpEuler.set(0, yaw, 0);
        this._tmpQuat.setFromEuler(this._tmpEuler);
        this._tmpScale.set(scale, scale, scale);
        this._tmpMatrix.compose(this._tmpPos, this._tmpQuat, this._tmpScale);
        this._ledInst.setMatrixAt(ledCount, this._tmpMatrix);
        this._ledFrameInst.setMatrixAt(ledCount, this._tmpMatrix);
        ledCount++;
      }
    }

    this._signInst.count = signCount;
    this._signBracketInst.count = signCount;
    this._ledInst.count = ledCount;
    this._ledFrameInst.count = ledCount;

    this._signInst.instanceMatrix.needsUpdate = true;
    this._signBracketInst.instanceMatrix.needsUpdate = true;
    this._ledInst.instanceMatrix.needsUpdate = true;
    this._ledFrameInst.instanceMatrix.needsUpdate = true;
  }

  onDayNightUpdate({ nightFactor = 0 }) {
    if (this._neonMat) {
      this._neonMat.emissiveIntensity = 0.42 + nightFactor * 2.35;
    }
    if (this._ledMat) {
      this._ledMat.emissiveIntensity = 0.58 + nightFactor * 1.95;
    }
  }

  dispose() {
    this.root.remove(this._signInst, this._signBracketInst, this._ledInst, this._ledFrameInst);
    for (const item of this._disposables) {
      if (item && typeof item.dispose === 'function') {
        item.dispose();
      }
    }
    this._disposables.length = 0;
  }
}
