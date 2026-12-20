import type { SaveDataV1, SaveStore } from './types';

const STORAGE_KEY = 'world-city-model:save:v1';

const DEFAULT_SAVE: SaveDataV1 = {
  version: 1,
  showGrid: true,
  autoRotate: false,
  modulePrefs: {},
};

function loadInitialSave(): SaveDataV1 {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(DEFAULT_SAVE);
    const parsed = JSON.parse(raw) as Partial<SaveDataV1>;
    if (parsed.version !== 1) return structuredClone(DEFAULT_SAVE);
    return {
      ...DEFAULT_SAVE,
      ...parsed,
      version: 1,
      modulePrefs: {
        ...DEFAULT_SAVE.modulePrefs,
        ...(parsed.modulePrefs ?? {}),
      },
    };
  } catch {
    return structuredClone(DEFAULT_SAVE);
  }
}

export function createSaveStore(): SaveStore {
  let state: SaveDataV1 = loadInitialSave();

  const persist = () => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota or private mode errors cleanly
    }
  };

  return {
    get() {
      return state;
    },
    patch(partial) {
      state = {
        ...state,
        ...partial,
        version: 1,
        modulePrefs: partial.modulePrefs
          ? { ...state.modulePrefs, ...partial.modulePrefs }
          : state.modulePrefs,
      };
      persist();
      return state;
    },
    getModulePref<T>(moduleId: string, fallback: T): T {
      const value = state.modulePrefs[moduleId];
      return (value === undefined ? fallback : value) as T;
    },
    setModulePref<T>(moduleId: string, value: T): void {
      state = {
        ...state,
        modulePrefs: {
          ...state.modulePrefs,
          [moduleId]: value,
        },
      };
      persist();
    },
  };
}
