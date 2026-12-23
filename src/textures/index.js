import * as THREE from 'three';
import {
  PBR_MATERIAL_SPECS,
  generatePBRSet,
  textureToThumbnailDataURL,
} from './pbrFactory.js';

export { PBR_MATERIAL_SPECS, textureToThumbnailDataURL } from './pbrFactory.js';

/**
 * Procedural PBR Texture & Material Factory (Canvas2D -> THREE.CanvasTexture).
 * Provides cached seamless diffuse/roughness/bump/emissive sets for asphalt,
 * sidewalk pavers, red brick, architectural concrete, curtain-wall glass, and
 * staggered night windows — with zero external image dependencies.
 */
export class TextureFactory {
  constructor() {
    this._textureCache = new Map();
    this._pbrSetCache = new Map();
    this._materialCache = new Map();
    this._envManagedMaterials = new Map(); // key -> { material, spec }
    this._thumbnailCache = new Map();

    this._lastWetness = 0;
    this._lastNightFactor = 0;
  }

  /**
   * Create and cache a CanvasTexture via a deterministic draw callback.
   */
  createCanvasTexture(key, width, height, drawFn, options = {}) {
    if (this._textureCache.has(key)) {
      return this._textureCache.get(key);
    }

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    drawFn(ctx, width, height);

    const texture = new THREE.CanvasTexture(canvas);
    texture.wrapS = options.wrapS ?? THREE.RepeatWrapping;
    texture.wrapT = options.wrapT ?? THREE.RepeatWrapping;
    if (options.colorSpace) {
      texture.colorSpace = options.colorSpace;
    }
    texture.anisotropy = options.anisotropy ?? 4;
    texture.needsUpdate = true;

    this._textureCache.set(key, texture);
    return texture;
  }

  /**
   * Generate (or fetch from cache) a complete procedural PBR texture channel set.
   * Returned object: { map, roughnessMap, bumpMap, emissiveMap? }
   */
  getPBRSet(name, options = {}) {
    const cacheKey = this._makePbrKey(name, options);
    if (this._pbrSetCache.has(cacheKey)) {
      return this._pbrSetCache.get(cacheKey);
    }

    const set = generatePBRSet(name, options);
    this._pbrSetCache.set(cacheKey, set);

    // Register individual channel textures inside _textureCache so dispose() cleans once
    if (set.map) this._textureCache.set(`${cacheKey}:map`, set.map);
    if (set.roughnessMap) this._textureCache.set(`${cacheKey}:roughnessMap`, set.roughnessMap);
    if (set.bumpMap) this._textureCache.set(`${cacheKey}:bumpMap`, set.bumpMap);
    if (set.emissiveMap) this._textureCache.set(`${cacheKey}:emissiveMap`, set.emissiveMap);

    return set;
  }

  /**
   * Create (or fetch from cache) a MeshStandardMaterial backed by procedural PBR maps.
   * Automatically participates in dynamic wetness roughness & night emissive sync.
   */
  getPBRMaterial(name, options = {}) {
    const spec = PBR_MATERIAL_SPECS[name];
    if (!spec) {
      throw new Error(`找不到 PBR 材質規格：${name}`);
    }

    const matKey = `pbrMat:${this._makePbrKey(name, options)}`;
    if (this._materialCache.has(matKey)) {
      return this._materialCache.get(matKey);
    }

    const pbrSet = this.getPBRSet(name, options);
    const repeatX = options.repeatX ?? 1;
    const repeatY = options.repeatY ?? 1;

    const map = this._withRepeat(pbrSet.map, repeatX, repeatY, `${matKey}:map`);
    const roughnessMap = this._withRepeat(pbrSet.roughnessMap, repeatX, repeatY, `${matKey}:rough`);
    const bumpMap = this._withRepeat(pbrSet.bumpMap, repeatX, repeatY, `${matKey}:bump`);
    const emissiveMap = pbrSet.emissiveMap
      ? this._withRepeat(pbrSet.emissiveMap, repeatX, repeatY, `${matKey}:emis`)
      : null;

    const material = new THREE.MeshStandardMaterial({
      name: matKey,
      map,
      roughnessMap,
      bumpMap,
      bumpScale: options.bumpScale ?? spec.bumpScale,
      roughness: spec.baseRoughness,
      metalness: options.metalness ?? spec.metalness,
      envMapIntensity: options.envMapIntensity ?? spec.envMapIntensity,
      side: options.side ?? THREE.FrontSide,
    });

    if (emissiveMap) {
      material.emissive = new THREE.Color(spec.emissive);
      material.emissiveMap = emissiveMap;
      material.emissiveIntensity = spec.emissiveDay;
    }

    this._materialCache.set(matKey, material);
    this._envManagedMaterials.set(matKey, { material, spec });

    // Sync immediately to current environment snapshot
    this._applyEnvToMaterial(material, spec, this._lastWetness, this._lastNightFactor);
    return material;
  }

  /**
   * Clone a cached texture reference only when a custom repeat factor is requested,
   * tracking clones in _textureCache so GPU references are disposed cleanly.
   */
  _withRepeat(baseTex, rx, ry, cloneKey) {
    if (!baseTex) return null;
    if (rx === 1 && ry === 1) return baseTex;
    if (this._textureCache.has(cloneKey)) {
      return this._textureCache.get(cloneKey);
    }
    const cloned = baseTex.clone();
    cloned.wrapS = THREE.RepeatWrapping;
    cloned.wrapT = THREE.RepeatWrapping;
    cloned.repeat.set(rx, ry);
    cloned.colorSpace = baseTex.colorSpace;
    cloned.anisotropy = baseTex.anisotropy;
    cloned.needsUpdate = true;
    this._textureCache.set(cloneKey, cloned);
    return cloned;
  }

  _makePbrKey(name, options = {}) {
    const size = options.size ?? 512;
    const seed = options.seed ?? 'default';
    const marked = options.marked ? 'marked' : '';
    const tactile = options.tactileStrip ? 'tactile' : '';
    const occ = options.occupancy ?? '';
    return `${name}:${size}:${seed}:${marked}:${tactile}:${occ}`;
  }

  /**
   * Pre-warm the 6 core Day 2 PBR texture sets so tool switching is zero-hitch.
   */
  preloadCorePBR() {
    this.getPBRSet('asphalt', { marked: true });
    this.getPBRSet('sidewalk', { tactileStrip: true });
    this.getPBRSet('brick');
    this.getPBRSet('concrete');
    this.getPBRSet('curtainGlass');
    this.getPBRSet('nightWindows');
  }

  /**
   * Return a cached small data-URL swatch thumbnail for HUD buttons.
   */
  getThumbnail(name, options = {}, size = 48) {
    const key = `thumb:${this._makePbrKey(name, options)}:${size}`;
    if (this._thumbnailCache.has(key)) {
      return this._thumbnailCache.get(key);
    }
    const set = this.getPBRSet(name, options);
    const url = textureToThumbnailDataURL(set.map, size);
    this._thumbnailCache.set(key, url);
    return url;
  }

  /**
   * Update wetness roughness & night emissive response across all PBR materials.
   */
  updateEnvironment({ wetness, nightFactor } = {}) {
    if (typeof wetness === 'number') {
      this._lastWetness = THREE.MathUtils.clamp(wetness, 0, 1);
    }
    if (typeof nightFactor === 'number') {
      this._lastNightFactor = THREE.MathUtils.clamp(nightFactor, 0, 1);
    }

    for (const entry of this._envManagedMaterials.values()) {
      this._applyEnvToMaterial(
        entry.material,
        entry.spec,
        this._lastWetness,
        this._lastNightFactor
      );
    }
  }

  _applyEnvToMaterial(material, spec, wetness, nightFactor) {
    // Three.js multiplies material.roughness * roughnessMap.g, preserving puddle micro-variation
    material.roughness = THREE.MathUtils.lerp(spec.baseRoughness, spec.wetRoughness, wetness);

    if (spec.hasEmissive && material.emissiveMap) {
      material.emissiveIntensity = THREE.MathUtils.lerp(
        spec.emissiveDay,
        spec.emissiveNight,
        nightFactor
      );
    }
  }

  getMaterial(key, factoryFn) {
    if (!this._materialCache.has(key)) {
      this._materialCache.set(key, factoryFn());
    }
    return this._materialCache.get(key);
  }

  getStats() {
    return {
      textures: this._textureCache.size,
      pbrSets: this._pbrSetCache.size,
      materials: this._materialCache.size,
    };
  }

  dispose() {
    const disposed = new Set();
    for (const tex of this._textureCache.values()) {
      if (tex && !disposed.has(tex)) {
        disposed.add(tex);
        tex.dispose();
      }
    }
    for (const mat of this._materialCache.values()) {
      if (mat && typeof mat.dispose === 'function') {
        mat.dispose();
      }
    }
    this._textureCache.clear();
    this._pbrSetCache.clear();
    this._materialCache.clear();
    this._envManagedMaterials.clear();
    this._thumbnailCache.clear();
  }
}
