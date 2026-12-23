/**
 * Day 15: ScreenshotModeController
 * Toggles clean UI-hidden screenshot mode via 'H' shortcut or UI event,
 * displaying a subtle floating pill to exit screenshot mode.
 */
export class ScreenshotModeController {
  constructor(state) {
    this.state = state;
    this.active = false;
    this._exitPill = null;

    this._onKeyDown = (e) => {
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
      if (e.code === 'KeyH' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        this.toggle();
      }
    };

    if (typeof window !== 'undefined') {
      window.addEventListener('keydown', this._onKeyDown);
    }

    this._unsub = this.state.events.on('ui:toggleScreenshotMode', (force) => {
      this.setActive(typeof force === 'boolean' ? force : !this.active);
    });

    this._ensureExitPill();
  }

  _ensureExitPill() {
    if (typeof document === 'undefined' || this._exitPill) return;
    const btn = document.createElement('button');
    btn.id = 'screenshot-exit-pill';
    btn.className = 'screenshot-exit-pill';
    btn.textContent = '退出截圖模式 (H)';
    btn.addEventListener('click', () => this.setActive(false));
    document.body.appendChild(btn);
    this._exitPill = btn;
  }

  setActive(active) {
    this.active = Boolean(active);
    if (typeof document !== 'undefined') {
      document.body.classList.toggle('screenshot-mode', this.active);
    }
    this.state.events.emit('ui:screenshotModeChanged', { active: this.active });
  }

  toggle() {
    this.setActive(!this.active);
  }

  dispose() {
    if (this._unsub) this._unsub();
    if (typeof window !== 'undefined') {
      window.removeEventListener('keydown', this._onKeyDown);
    }
    if (this._exitPill && this._exitPill.parentNode) {
      this._exitPill.parentNode.removeChild(this._exitPill);
      this._exitPill = null;
    }
    if (typeof document !== 'undefined') {
      document.body.classList.remove('screenshot-mode');
    }
  }
}
