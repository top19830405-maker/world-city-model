const FILTER_PRESETS = [
  { id: 'none', label: '濾鏡: 原色', css: 'none', tiltShift: false },
  { id: 'cinema', label: '濾鏡: 電影', css: 'contrast(1.12) saturate(1.16) sepia(0.08)', tiltShift: false },
  { id: 'cyber', label: '濾鏡: 賽博', css: 'contrast(1.22) saturate(1.45) hue-rotate(-14deg)', tiltShift: false },
  { id: 'vintage', label: '濾鏡: 復古', css: 'sepia(0.32) contrast(1.06) brightness(0.96)', tiltShift: false },
  { id: 'tiltshift', label: '濾鏡: 移軸微縮', css: 'saturate(1.32) contrast(1.12)', tiltShift: true },
];

/**
 * Day 29: Photo Studio — Live Color-Grading Filters, Tilt-Shift Miniature Overlay & PNG Export.
 */
export class PhotoStudioController {
  constructor(engine, state) {
    this.engine = engine;
    this.state = state;
    this.presetIndex = 0;

    this._unsubFilter = this.state.events.on('ui:cyclePhotoFilter', () => this.cycleFilter());
    this._unsubSnap = this.state.events.on('ui:capturePng', () => this.capturePNG());
  }

  cycleFilter() {
    this.presetIndex = (this.presetIndex + 1) % FILTER_PRESETS.length;
    const p = FILTER_PRESETS[this.presetIndex];
    if (typeof document !== 'undefined') {
      const canvas = document.getElementById('city-canvas');
      if (canvas) canvas.style.filter = p.css;
      document.body.classList.toggle('tilt-shift-mode', p.tiltShift);
    }
    this.state.events.emit('photo:filterChanged', p);
    return p;
  }

  capturePNG(filename = 'living-3d-city.png') {
    if (!this.engine?.renderer?.domElement || typeof document === 'undefined') return null;
    if (typeof this.engine.renderer.render === 'function' && this.engine.scene && this.engine.camera) {
      this.engine.renderer.render(this.engine.scene, this.engine.camera);
    }
    const dataUrl = this.engine.renderer.domElement.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    return dataUrl;
  }

  dispose() {
    if (this._unsubFilter) this._unsubFilter();
    if (this._unsubSnap) this._unsubSnap();
    if (typeof document !== 'undefined') {
      const canvas = document.getElementById('city-canvas');
      if (canvas) canvas.style.filter = 'none';
      document.body.classList.remove('tilt-shift-mode');
    }
  }
}
