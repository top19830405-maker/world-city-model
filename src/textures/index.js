import * as THREE from 'three';

/**
 * Procedural PBR Texture & Material Factory (Canvas2D -> THREE.CanvasTexture).
 * Expanded in Day 2 with asphalt, sidewalk tiles, red brick, concrete,
 * curtain-wall glass, and emissive night window sets.
 */
export class TextureFactory {
  constructor() {
    this._textureCache = new Map();
    this._materialCache = new Map();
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

  getMaterial(key, factoryFn) {
    if (!this._materialCache.has(key)) {
      this._materialCache.set(key, factoryFn());
    }
    return this._materialCache.get(key);
  }

  dispose() {
    for (const tex of this._textureCache.values()) {
      tex.dispose();
    }
    for (const mat of this._materialCache.values()) {
      mat.dispose();
    }
    this._textureCache.clear();
    this._materialCache.clear();
  }
}
