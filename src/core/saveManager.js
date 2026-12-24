const STORAGE_KEY = 'living_city_autosave_twincity_v4';

/**
 * Day 15: SaveManager — LocalStorage auto-save & JSON export/import.
 * Preserves 100% of grid tiles, timeOfDay, weather, funds, and population.
 */
export class SaveManager {
  constructor(state) {
    this.state = state;
    this._saveTimer = null;

    this._scheduleSave = () => {
      if (typeof localStorage === 'undefined') return;
      if (this._saveTimer) clearTimeout(this._saveTimer);
      this._saveTimer = setTimeout(() => this.saveToLocalStorage(), 800);
    };

    this._unsubs = [
      this.state.events.on('grid:tileChanged', this._scheduleSave),
      this.state.events.on('grid:cleared', this._scheduleSave),
      this.state.events.on('grid:loaded', this._scheduleSave),
    ];

    this._onBeforeUnload = () => this.saveToLocalStorage();
    if (typeof window !== 'undefined') {
      window.addEventListener('beforeunload', this._onBeforeUnload);
    }
  }

  saveToLocalStorage() {
    if (typeof localStorage === 'undefined') return false;
    try {
      const payload = JSON.stringify(this.state.serialize());
      localStorage.setItem(STORAGE_KEY, payload);
      return true;
    } catch {
      return false;
    }
  }

  restoreFromLocalStorage() {
    if (typeof localStorage === 'undefined') return false;
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return false;
      const data = JSON.parse(raw);
      if (!data || !Array.isArray(data.tiles)) return false;
      this.state.deserialize(data);
      return true;
    } catch {
      return false;
    }
  }

  exportJSONString() {
    return JSON.stringify(this.state.serialize(), null, 2);
  }

  exportToFile(filename = 'living-city-save.json') {
    const json = this.exportJSONString();
    if (typeof document === 'undefined' || typeof URL === 'undefined') return json;
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    return json;
  }

  importFromJSONString(jsonString) {
    const data = JSON.parse(jsonString);
    if (!data || !Array.isArray(data.tiles)) {
      throw new Error('無效的城市存檔格式（缺少 tiles 資料）');
    }
    this.state.deserialize(data);
    this.saveToLocalStorage();
    return true;
  }

  dispose() {
    if (this._saveTimer) clearTimeout(this._saveTimer);
    for (const unsub of this._unsubs) unsub();
    if (typeof window !== 'undefined') {
      window.removeEventListener('beforeunload', this._onBeforeUnload);
    }
  }
}
