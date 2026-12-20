import type * as THREE from 'three';
import type { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

export interface SaveDataV1 {
  version: 1;
  showGrid: boolean;
  autoRotate: boolean;
  cameraPosition?: [number, number, number];
  cameraTarget?: [number, number, number];
  modulePrefs: Record<string, unknown>;
}

export interface SaveStore {
  get(): SaveDataV1;
  patch(partial: Partial<Omit<SaveDataV1, 'version'>>): SaveDataV1;
  getModulePref<T>(moduleId: string, fallback: T): T;
  setModulePref<T>(moduleId: string, value: T): void;
}

export interface CityContext {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  renderer: THREE.WebGLRenderer;
  controls: OrbitControls;
  rootGroup: THREE.Group;
  controlsContainer: HTMLElement;
  save: SaveStore;
}

export interface CityModule {
  id: string;
  name: string;
  day: number;
  init(ctx: CityContext): void;
  update?(dt: number, elapsed: number, ctx: CityContext): void;
  dispose?(): void;
}
