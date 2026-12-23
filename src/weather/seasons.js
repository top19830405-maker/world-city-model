import * as THREE from 'three';

export const SEASONS = {
  SPRING: 'spring',
  SUMMER: 'summer',
  AUTUMN: 'autumn',
  WINTER: 'winter',
};

const SEASON_THEMES = {
  spring: { label: '春櫻', foliageHex: 0xffb7c5, groundTint: 0xffffff, snowIntensity: 0 },
  summer: { label: '盛夏', foliageHex: 0x34d399, groundTint: 0xecfdf5, snowIntensity: 0 },
  autumn: { label: '秋楓', foliageHex: 0xf97316, groundTint: 0xfef3c7, snowIntensity: 0 },
  winter: { label: '冬雪', foliageHex: 0xe2e8f0, groundTint: 0xe0f2fe, snowIntensity: 1 },
};

/**
 * Day 19: Four-Season Theme Controller (Spring / Summer / Autumn / Winter).
 * Dynamically tints foliage canopies and terrain material, and drives SnowSystem.
 */
export class SeasonSystem {
  constructor(state, world) {
    this.state = state;
    this.world = world;
    this.season = SEASONS.SPRING;

    this._unsub = this.state.events.on('ui:setSeason', (season) => this.setSeason(season));
  }

  setSeason(season) {
    const theme = SEASON_THEMES[season];
    if (!theme) return;
    this.season = season;
    this.state.season = season;

    // Tint wind-swaying foliage canopies if present
    const foliage = this.world?.foliage;
    if (foliage?.group) {
      foliage.group.traverse((obj) => {
        if (obj.isInstancedMesh && obj.material && obj.material.color && obj.name !== 'TrunkMesh') {
          if (obj.material.color.getHex && obj.material.color.getHex() !== 0x5c4033) {
            obj.material.color.setHex(theme.foliageHex);
          }
        }
      });
    }

    // Subtle seasonal ground tint on terrain land mesh
    const terrain = this.world?.terrain;
    if (terrain?.group) {
      terrain.group.traverse((obj) => {
        if (obj.isMesh && obj.name === 'TerrainGround' && obj.material?.color) {
          obj.material.color.setHex(theme.groundTint);
        }
      });
    }

    this.state.events.emit('environment:seasonChanged', {
      season,
      label: theme.label,
      snowIntensity: theme.snowIntensity,
    });
  }

  getTheme() {
    return SEASON_THEMES[this.season] || SEASON_THEMES.spring;
  }

  dispose() {
    if (this._unsub) this._unsub();
  }
}
