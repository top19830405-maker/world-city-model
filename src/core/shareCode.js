/**
 * Day 30: Compact URL Share Code Manager (#city=...).
 * Encodes current city tiles + timeOfDay + weather into a compact base64url string
 * so players can share their 3D metropolis via a single link.
 */
export class ShareCodeManager {
  constructor(state) {
    this.state = state;
  }

  encodeState() {
    const snap = this.state.serialize();
    const compact = {
      v: 1,
      t: Number((snap.timeOfDay ?? 10).toFixed(2)),
      w: snap.weather || 'clear',
      g: (snap.tiles || []).map((tile) => [tile.gx, tile.gz, tile.type, tile.variant ?? 0, tile.rotation ?? 0]),
    };
    const json = JSON.stringify(compact);
    if (typeof btoa === 'function') {
      return btoa(unescape(encodeURIComponent(json))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    }
    return Buffer.from(json, 'utf8').toString('base64url');
  }

  decodeToState(code) {
    if (!code || typeof code !== 'string') return false;
    try {
      let json;
      if (typeof atob === 'function') {
        const padded = code.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((code.length + 3) % 4);
        json = decodeURIComponent(escape(atob(padded)));
      } else {
        json = Buffer.from(code, 'base64url').toString('utf8');
      }
      const compact = JSON.parse(json);
      if (!compact || !Array.isArray(compact.g)) return false;
      const tiles = compact.g.map(([gx, gz, type, variant, rotation]) => ({
        gx,
        gz,
        type,
        variant: variant ?? 0,
        rotation: rotation ?? 0,
        level: 1,
      }));
      this.state.deserialize({
        version: 1,
        gridSize: this.state.gridSize,
        timeOfDay: compact.t ?? 10,
        weather: compact.w ?? 'clear',
        tiles,
      });
      return true;
    } catch {
      return false;
    }
  }

  tryLoadFromURL() {
    if (typeof window === 'undefined' || !window.location?.hash) return false;
    const match = window.location.hash.match(/city=([A-Za-z0-9_-]+)/);
    if (!match) return false;
    return this.decodeToState(match[1]);
  }

  copyShareURL() {
    const code = this.encodeState();
    if (typeof window === 'undefined') return code;
    const url = `${window.location.origin}${window.location.pathname}#city=${code}`;
    try {
      window.history.replaceState(null, '', `#city=${code}`);
    } catch {}
    if (navigator?.clipboard?.writeText) {
      navigator.clipboard.writeText(url).catch(() => {});
    }
    return url;
  }
}
