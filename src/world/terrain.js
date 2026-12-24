import * as THREE from 'three';

export const WATER_LEVEL = -0.52;
export const LAND_LEVEL = 0.0;
export const RIVERBED_DEEP = -1.85;

/**
 * Deterministic river centerline in grid coordinates (gz as a function of gx).
 * Shared by terrain, river water, and future Day 3/7 bridges & Day 9 ferries.
 */
export function getRiverCenterGz(gx, gridSize = 200) {
  const t = gx / gridSize;
  const scale = gridSize / 48;
  return (
    gridSize * 0.5 +
    Math.sin(t * Math.PI * 2 - 0.35) * (3.6 * scale) +
    Math.cos(t * Math.PI * 4 + 0.5) * (0.75 * scale)
  );
}

/**
 * River half-width in grid tiles at column gx (gentle natural widening).
 */
export function getRiverHalfWidth(gx, gridSize = 200) {
  const t = gx / gridSize;
  const scale = gridSize / 48;
  const widthFactor = Math.min(2.3, 1 + (scale - 1) * 0.45);
  return (3.15 + Math.sin(t * Math.PI * 3 + 0.4) * 0.35) * widthFactor;
}

/**
 * Convert grid coordinate (gx, gz) to world (x, z) tile center.
 */
export function gridToWorld(gx, gz, gridSize = 200, tileSize = 2) {
  const half = (gridSize - 1) * 0.5;
  return {
    x: (gx - half) * tileSize,
    z: (gz - half) * tileSize,
  };
}

/**
 * Convert world (x, z) to integer grid coordinate (gx, gz).
 */
export function worldToGrid(x, z, gridSize = 200, tileSize = 2) {
  const half = gridSize * 0.5;
  const gx = Math.floor(x / tileSize + half);
  const gz = Math.floor(z / tileSize + half);
  return { gx, gz };
}

/**
 * Multi-tiered 48x48 riverside terrain with procedural PBR grass, granite stone
 * embankments, cobblestone riverfront promenade, geological plinth skirt,
 * and InstancedMesh riverside railings, bollards, and shoreline boulders.
 */
export class TerrainSystem {
  constructor(state, textures) {
    this.state = state;
    this.textures = textures;
    this.group = new THREE.Group();
    this.group.name = 'TerrainSystem';

    this._disposables = [];
    this._materials = {};
    this._gridOverlay = null;
    this._bollardGlowMaterial = null;

    this._initGridClassification();
    this._createProceduralMaterials();
    this._buildTerrainMesh();
    this._buildGeologicalSkirt();
    this._buildEmbankmentAndRailings();
    this._buildShorelineBoulders();
    this._buildGridOverlay();

    // Register with Day/Night & Weather systems for automatic visual sync
    this._unsubDayNight = this.state.registerDayNightReceiver(this);
    this._unsubWeather = this.state.registerWeatherReceiver(this);
  }

  _initGridClassification() {
    const N = this.state.gridSize;
    for (let gz = 0; gz < N; gz++) {
      for (let gx = 0; gx < N; gx++) {
        const center = getRiverCenterGz(gx + 0.5, N);
        const halfW = getRiverHalfWidth(gx + 0.5, N);
        const dist = Math.abs(gz + 0.5 - center);

        let terrain = 'land';
        let elevation = LAND_LEVEL;
        let buildable = true;

        if (dist < halfW) {
          terrain = 'water';
          const depthRatio = Math.max(0, 1 - dist / halfW);
          elevation = WATER_LEVEL - 0.35 - depthRatio * 0.98;
          buildable = false;
        } else if (dist < halfW + 1.15) {
          terrain = 'embankment';
          elevation = LAND_LEVEL;
          buildable = true;
        }

        this.state.grid[gz][gx] = {
          gx,
          gz,
          terrain,
          elevation,
          buildable,
          content: null,
        };
      }
    }
  }

  _createProceduralMaterials() {
    // 1. Lush Procedural Grass (Diffuse + Bump + Roughness)
    const grassDiffuse = this.textures.createCanvasTexture(
      'terrain_grass_diffuse',
      512,
      512,
      (ctx, w, h) => {
        ctx.fillStyle = '#4e7c44';
        ctx.fillRect(0, 0, w, h);

        // Subtle organic lawn mottling
        let seed = 1337;
        const rand = () => {
          seed = (seed * 16807) % 2147483647;
          return (seed - 1) / 2147483646;
        };

        for (let i = 0; i < 420; i++) {
          const x = rand() * w;
          const y = rand() * h;
          const r = 10 + rand() * 34;
          const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
          const tone = rand() > 0.5 ? 'rgba(96, 146, 74, 0.14)' : 'rgba(52, 88, 46, 0.16)';
          grad.addColorStop(0, tone);
          grad.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(x, y, r, 0, Math.PI * 2);
          ctx.fill();
        }

        // Fine grass blade noise
        for (let i = 0; i < 6500; i++) {
          const x = rand() * w;
          const y = rand() * h;
          const len = 2 + rand() * 5;
          ctx.strokeStyle =
            rand() > 0.45 ? 'rgba(120, 168, 86, 0.34)' : 'rgba(44, 74, 38, 0.35)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x + (rand() - 0.5) * 2.5, y - len);
          ctx.stroke();
        }
      },
      { colorSpace: THREE.SRGBColorSpace }
    );
    grassDiffuse.repeat.set(16, 16);

    const grassBump = this.textures.createCanvasTexture('terrain_grass_bump', 256, 256, (ctx, w, h) => {
      ctx.fillStyle = '#808080';
      ctx.fillRect(0, 0, w, h);
      let seed = 4242;
      const rand = () => {
        seed = (seed * 16807) % 2147483647;
        return (seed - 1) / 2147483646;
      };
      for (let i = 0; i < 4000; i++) {
        const v = Math.floor(105 + rand() * 55);
        ctx.fillStyle = `rgb(${v},${v},${v})`;
        ctx.fillRect(rand() * w, rand() * h, 2, 2);
      }
    });
    grassBump.repeat.set(16, 16);

    // 2. Granite Masonry Embankment (Diffuse + Bump)
    const stoneDiffuse = this.textures.createCanvasTexture(
      'terrain_granite_diffuse',
      512,
      256,
      (ctx, w, h) => {
        ctx.fillStyle = '#6f747b';
        ctx.fillRect(0, 0, w, h);

        const rows = 6;
        const cols = 8;
        const rowH = h / rows;
        const colW = w / cols;

        let seed = 9001;
        const rand = () => {
          seed = (seed * 16807) % 2147483647;
          return (seed - 1) / 2147483646;
        };

        for (let r = 0; r < rows; r++) {
          const offset = (r % 2) * (colW * 0.5);
          for (let c = -1; c <= cols; c++) {
            const x = c * colW + offset;
            const y = r * rowH;
            const shade = Math.floor(118 + rand() * 34);
            const warm = Math.floor((rand() - 0.5) * 12);
            ctx.fillStyle = `rgb(${shade + warm}, ${shade + Math.floor(warm * 0.5)}, ${shade - 4})`;
            ctx.fillRect(x + 2, y + 2, colW - 4, rowH - 4);

            // Subtle granite speckles
            for (let s = 0; s < 18; s++) {
              const sx = x + 3 + rand() * (colW - 6);
              const sy = y + 3 + rand() * (rowH - 6);
              ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.14)' : 'rgba(20,24,30,0.18)';
              ctx.fillRect(sx, sy, 2, 2);
            }
          }
        }

        // Moisture darkening near waterline (bottom of texture)
        const wetGrad = ctx.createLinearGradient(0, h * 0.65, 0, h);
        wetGrad.addColorStop(0, 'rgba(20, 32, 34, 0)');
        wetGrad.addColorStop(1, 'rgba(18, 30, 30, 0.48)');
        ctx.fillStyle = wetGrad;
        ctx.fillRect(0, h * 0.65, w, h * 0.35);
      },
      { colorSpace: THREE.SRGBColorSpace }
    );
    stoneDiffuse.repeat.set(2, 1);

    const stoneBump = this.textures.createCanvasTexture('terrain_granite_bump', 512, 256, (ctx, w, h) => {
      ctx.fillStyle = '#303030'; // mortar recessed
      ctx.fillRect(0, 0, w, h);
      const rows = 6;
      const cols = 8;
      const rowH = h / rows;
      const colW = w / cols;
      for (let r = 0; r < rows; r++) {
        const offset = (r % 2) * (colW * 0.5);
        for (let c = -1; c <= cols; c++) {
          ctx.fillStyle = '#d4d4d4';
          ctx.fillRect(c * colW + offset + 3, r * rowH + 3, colW - 6, rowH - 6);
        }
      }
    });
    stoneBump.repeat.set(2, 1);

    // 3. Geological Subsurface Skirt Texture (topsoil -> clay -> bedrock strata)
    const strataDiffuse = this.textures.createCanvasTexture(
      'terrain_strata_diffuse',
      512,
      256,
      (ctx, w, h) => {
        const grad = ctx.createLinearGradient(0, 0, 0, h);
        grad.addColorStop(0.0, '#4d3b2b');
        grad.addColorStop(0.22, '#3d332c');
        grad.addColorStop(0.55, '#2b2e38');
        grad.addColorStop(1.0, '#181c26');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);

        ctx.strokeStyle = 'rgba(255,255,255,0.05)';
        ctx.lineWidth = 2;
        for (let y = 24; y < h; y += 28) {
          ctx.beginPath();
          ctx.moveTo(0, y);
          ctx.lineTo(w, y);
          ctx.stroke();
        }
      },
      { colorSpace: THREE.SRGBColorSpace }
    );
    strataDiffuse.repeat.set(6, 1);

    this._materials.terrain = new THREE.MeshStandardMaterial({
      map: grassDiffuse,
      bumpMap: grassBump,
      bumpScale: 0.08,
      vertexColors: true,
      roughness: 0.88,
      metalness: 0.02,
    });

    this._materials.stone = new THREE.MeshStandardMaterial({
      map: stoneDiffuse,
      bumpMap: stoneBump,
      bumpScale: 0.14,
      roughness: 0.78,
      metalness: 0.06,
    });

    this._materials.coping = new THREE.MeshStandardMaterial({
      color: 0xb7bcc4,
      bumpMap: stoneBump,
      bumpScale: 0.06,
      roughness: 0.68,
      metalness: 0.08,
    });

    this._materials.railingMetal = new THREE.MeshStandardMaterial({
      color: 0x2a333f,
      roughness: 0.38,
      metalness: 0.78,
    });

    this._materials.bollardBody = new THREE.MeshStandardMaterial({
      color: 0x333c48,
      roughness: 0.42,
      metalness: 0.7,
    });

    this._bollardGlowMaterial = new THREE.MeshStandardMaterial({
      color: 0xffe4b0,
      emissive: new THREE.Color(0xffb84d),
      emissiveIntensity: 0.15,
      roughness: 0.2,
      metalness: 0.1,
    });

    this._materials.strata = new THREE.MeshStandardMaterial({
      map: strataDiffuse,
      roughness: 0.92,
      metalness: 0.05,
    });

    this._materials.boulder = new THREE.MeshStandardMaterial({
      color: 0x6b7075,
      roughness: 0.85,
      metalness: 0.04,
    });

    for (const mat of Object.values(this._materials)) {
      this._disposables.push(mat);
    }
    this._disposables.push(this._bollardGlowMaterial);
  }

  /**
   * Builds a high-resolution vertex-colored 48x48 terrain surface that cleanly carves
   * the curved river channel with stepped banks, riverbed depth shading, and subtle
   * cobblestone embankment coloration along the waterfront.
   */
  _buildTerrainMesh() {
    const N = this.state.gridSize;
    const T = this.state.tileSize;
    const span = N * T; // 96
    const segs = Math.min(N * 2, 160); // Crisp curved embankment edges while keeping 60fps vertex budget

    const geo = new THREE.PlaneGeometry(span, span, segs, segs);
    geo.rotateX(-Math.PI / 2);

    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);

    const colLand = new THREE.Color(0xffffff);
    const colPromenade = new THREE.Color(0xd2d6dc);
    const colShallow = new THREE.Color(0x6c6958);
    const colDeep = new THREE.Color(0x1f3640);
    const tmpCol = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const wx = pos.getX(i);
      const wz = pos.getZ(i);

      const gx = wx / T + N * 0.5;
      const gz = wz / T + N * 0.5;

      const center = getRiverCenterGz(gx, N);
      const halfW = getRiverHalfWidth(gx, N);
      const dist = Math.abs(gz - center);

      let y = LAND_LEVEL;
      if (dist < halfW - 0.15) {
        // Curved riverbed profile
        const depthT = Math.min(1, (halfW - 0.15 - dist) / (halfW * 0.85));
        const smooth = depthT * depthT * (3 - 2 * depthT);
        y = WATER_LEVEL - 0.25 - smooth * 1.12;
        tmpCol.copy(colShallow).lerp(colDeep, smooth);
      } else if (dist < halfW + 0.18) {
        // Steep granite revetment drop
        const edgeT = (dist - (halfW - 0.15)) / 0.33;
        y = THREE.MathUtils.lerp(WATER_LEVEL - 0.25, LAND_LEVEL, edgeT);
        tmpCol.setRGB(0.55, 0.57, 0.6);
      } else if (dist < halfW + 1.15) {
        // Riverfront stone promenade band
        y = LAND_LEVEL;
        tmpCol.copy(colPromenade);
      } else {
        // Buildable urban plateau with micro organic tint variation
        y = LAND_LEVEL;
        const tint = 0.96 + 0.04 * Math.sin(wx * 0.12) * Math.cos(wz * 0.12);
        tmpCol.copy(colLand).multiplyScalar(tint);
      }

      pos.setY(i, y);
      colors[i * 3] = tmpCol.r;
      colors[i * 3 + 1] = tmpCol.g;
      colors[i * 3 + 2] = tmpCol.b;
    }

    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();

    const mesh = new THREE.Mesh(geo, this._materials.terrain);
    mesh.name = 'TerrainSurface';
    mesh.receiveShadow = true;
    mesh.castShadow = false;
    this.group.add(mesh);
    this._disposables.push(geo);
  }

  /**
   * Builds the subterranean geological base slab (strictly below the deepest riverbed)
   * and outer perimeter framing walls so the 48x48 world reads as a solid architectural
   * slice without ever intersecting the carved river channel.
   */
  _buildGeologicalSkirt() {
    const span = this.state.gridSize * this.state.tileSize;
    const half = span * 0.5;
    const baseTop = -1.92;
    const baseHeight = 1.45;
    const wallThickness = 0.35;

    // Solid geological bedrock slab strictly below riverbed (-1.92 to -3.37)
    const baseGeo = new THREE.BoxGeometry(span + wallThickness * 2, baseHeight, span + wallThickness * 2);
    const baseMesh = new THREE.Mesh(baseGeo, this._materials.strata);
    baseMesh.position.y = baseTop - baseHeight * 0.5;
    baseMesh.receiveShadow = true;
    baseMesh.name = 'GeologicalBaseSlab';
    this.group.add(baseMesh);
    this._disposables.push(baseGeo);

    // North & South outer earth-strata walls (full height from LAND_LEVEL down to baseTop)
    const sideHeight = LAND_LEVEL - baseTop;
    const nsWallGeo = new THREE.BoxGeometry(span + wallThickness * 2, sideHeight, wallThickness);
    const northWall = new THREE.Mesh(nsWallGeo, this._materials.strata);
    northWall.position.set(0, baseTop + sideHeight * 0.5, -half - wallThickness * 0.5);
    const southWall = new THREE.Mesh(nsWallGeo, this._materials.strata);
    southWall.position.set(0, baseTop + sideHeight * 0.5, half + wallThickness * 0.5);
    this.group.add(northWall, southWall);
    this._disposables.push(nsWallGeo);

    // Day 1 polish: Contoured West & East strata cross-section walls conforming to the river channel
    const N = this.state.gridSize;
    const T = this.state.tileSize;
    const ewSegs = N * 3;
    for (const sideSign of [-1, 1]) {
      const wx = sideSign * half;
      const gx = wx / T + N * 0.5;
      const center = getRiverCenterGz(gx, N);
      const halfW = getRiverHalfWidth(gx, N);

      const positions = [];
      const uvs = [];
      const indices = [];

      for (let iz = 0; iz <= ewSegs; iz++) {
        const tz = iz / ewSegs;
        const wz = -half + tz * span;
        const gz = wz / T + N * 0.5;
        const dist = Math.abs(gz - center);

        let yTop = LAND_LEVEL;
        if (dist < halfW - 0.15) {
          const depthT = Math.min(1, (halfW - 0.15 - dist) / (halfW * 0.85));
          const smooth = depthT * depthT * (3 - 2 * depthT);
          yTop = WATER_LEVEL - 0.25 - smooth * 1.12;
        } else if (dist < halfW + 0.18) {
          const edgeT = (dist - (halfW - 0.15)) / 0.33;
          yTop = THREE.MathUtils.lerp(WATER_LEVEL - 0.25, LAND_LEVEL, edgeT);
        }

        const vTop = Math.max(0, (yTop - baseTop) / sideHeight);
        positions.push(wx, yTop, wz);
        positions.push(wx, baseTop, wz);
        uvs.push(tz * 6, vTop);
        uvs.push(tz * 6, 0);
      }

      for (let iz = 0; iz < ewSegs; iz++) {
        const top0 = iz * 2;
        const bot0 = top0 + 1;
        const top1 = top0 + 2;
        const bot1 = top0 + 3;
        if (sideSign < 0) {
          indices.push(top0, bot0, top1);
          indices.push(top1, bot0, bot1);
        } else {
          indices.push(top0, top1, bot0);
          indices.push(top1, bot1, bot0);
        }
      }

      const ewGeo = new THREE.BufferGeometry();
      ewGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      ewGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      ewGeo.setIndex(indices);
      ewGeo.computeVertexNormals();

      const ewMesh = new THREE.Mesh(ewGeo, this._materials.strata);
      ewMesh.name = sideSign < 0 ? 'WestStrataWall' : 'EastStrataWall';
      ewMesh.receiveShadow = true;
      this.group.add(ewMesh);
      this._disposables.push(ewGeo);
    }

    // Subtle dark architectural rim molding around outer bottom perimeter
    const rimGeo = new THREE.BoxGeometry(span + 0.9, 0.24, span + 0.9);
    const rimMesh = new THREE.Mesh(rimGeo, this._materials.bollardBody);
    rimMesh.position.y = baseTop - baseHeight - 0.12;
    this.group.add(rimMesh);
    this._disposables.push(rimGeo);
  }

  /**
   * Builds stepped granite embankment masonry blocks, top stone coping,
   * wrought-iron riverside railings (posts + top/mid rails), and glowing
   * riverside bollard lamps — all batched via InstancedMesh for minimal Draw Calls.
   */
  _buildEmbankmentAndRailings() {
    const N = this.state.gridSize;
    const T = this.state.tileSize;
    const span = N * T;

    const sampleCount = 72; // smooth curve along 96-unit width
    const segLen = span / sampleCount;

    const lowerWallMatrices = [];
    const upperWallMatrices = [];
    const copingMatrices = [];
    const postMatrices = [];
    const topRailMatrices = [];
    const midRailMatrices = [];
    const bollardMatrices = [];

    const dummy = new THREE.Object3D();

    for (const side of [-1, 1]) {
      for (let i = 0; i < sampleCount; i++) {
        const wx0 = -span * 0.5 + i * segLen;
        const wx1 = wx0 + segLen;
        const wxMid = (wx0 + wx1) * 0.5;

        const gx0 = wx0 / T + N * 0.5;
        const gx1 = wx1 / T + N * 0.5;

        const z0 = (getRiverCenterGz(gx0, N) + side * getRiverHalfWidth(gx0, N) - N * 0.5) * T;
        const z1 = (getRiverCenterGz(gx1, N) + side * getRiverHalfWidth(gx1, N) - N * 0.5) * T;
        const zMid = (z0 + z1) * 0.5;

        const dx = wx1 - wx0;
        const dz = z1 - z0;
        const segHypot = Math.hypot(dx, dz) || 1;
        const actualLen = segHypot + 0.06;
        const yaw = -Math.atan2(dz, dx);

        // Landward normal pointing away from the river onto the embankment promenade
        const nx = (-dz / segHypot) * side;
        const nz = (dx / segHypot) * side;

        // 1. Lower stepped granite revetment ledge (just above/below waterline)
        dummy.position.set(wxMid - nx * 0.25, WATER_LEVEL - 0.08, zMid - nz * 0.25);
        dummy.rotation.set(0, yaw, 0);
        dummy.scale.set(actualLen, 0.9, 0.55);
        dummy.updateMatrix();
        lowerWallMatrices.push(dummy.matrix.clone());

        // 2. Upper granite embankment wall
        dummy.position.set(wxMid + nx * 0.08, -0.36, zMid + nz * 0.08);
        dummy.rotation.set(0, yaw, 0);
        dummy.scale.set(actualLen, 0.72, 0.42);
        dummy.updateMatrix();
        upperWallMatrices.push(dummy.matrix.clone());

        // 3. Beveled granite coping cap stone
        dummy.position.set(wxMid + nx * 0.14, 0.05, zMid + nz * 0.14);
        dummy.rotation.set(0, yaw, 0);
        dummy.scale.set(actualLen + 0.02, 0.12, 0.56);
        dummy.updateMatrix();
        copingMatrices.push(dummy.matrix.clone());

        // 4. Railing horizontal bars (top & mid)
        const railOffset = 0.24;
        dummy.position.set(wxMid + nx * railOffset, 0.56, zMid + nz * railOffset);
        dummy.rotation.set(0, yaw, 0);
        dummy.scale.set(actualLen, 0.045, 0.055);
        dummy.updateMatrix();
        topRailMatrices.push(dummy.matrix.clone());

        dummy.position.set(wxMid + nx * railOffset, 0.34, zMid + nz * railOffset);
        dummy.rotation.set(0, yaw, 0);
        dummy.scale.set(actualLen, 0.032, 0.04);
        dummy.updateMatrix();
        midRailMatrices.push(dummy.matrix.clone());

        // 5. Vertical railing posts at segment joints
        dummy.position.set(wx0 + nx * railOffset, 0.34, z0 + nz * railOffset);
        dummy.rotation.set(0, yaw, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        postMatrices.push(dummy.matrix.clone());

        // Closing end-post on eastern bank edge
        if (i === sampleCount - 1) {
          dummy.position.set(wx1 + nx * railOffset, 0.34, z1 + nz * railOffset);
          dummy.rotation.set(0, yaw, 0);
          dummy.scale.set(1, 1, 1);
          dummy.updateMatrix();
          postMatrices.push(dummy.matrix.clone());
        }

        // 6. Riverside architectural bollard lamps every 6 segments
        if (i % 6 === 3) {
          dummy.position.set(wxMid + nx * 0.72, 0.0, zMid + nz * 0.72);
          dummy.rotation.set(0, yaw, 0);
          dummy.scale.set(1, 1, 1);
          dummy.updateMatrix();
          bollardMatrices.push(dummy.matrix.clone());
        }
      }
    }

    const unitBox = new THREE.BoxGeometry(1, 1, 1);
    const postGeo = new THREE.CylinderGeometry(0.038, 0.046, 0.52, 6);
    const bollardBaseGeo = new THREE.CylinderGeometry(0.085, 0.11, 0.52, 8);
    bollardBaseGeo.translate(0, 0.26, 0);
    const bollardLensGeo = new THREE.CylinderGeometry(0.072, 0.072, 0.12, 8);
    bollardLensGeo.translate(0, 0.56, 0);

    this._disposables.push(unitBox, postGeo, bollardBaseGeo, bollardLensGeo);

    this._addInstanced('EmbankmentLowerWall', unitBox, this._materials.stone, lowerWallMatrices, true, true);
    this._addInstanced('EmbankmentUpperWall', unitBox, this._materials.stone, upperWallMatrices, true, true);
    this._addInstanced('EmbankmentCoping', unitBox, this._materials.coping, copingMatrices, true, true);
    this._addInstanced('RailingTopBars', unitBox, this._materials.railingMetal, topRailMatrices, true, false);
    this._addInstanced('RailingMidBars', unitBox, this._materials.railingMetal, midRailMatrices, false, false);
    this._addInstanced('RailingPosts', postGeo, this._materials.railingMetal, postMatrices, true, false);
    this._addInstanced('BollardBodies', bollardBaseGeo, this._materials.bollardBody, bollardMatrices, true, true);
    this._addInstanced('BollardLenses', bollardLensGeo, this._bollardGlowMaterial, bollardMatrices, false, false);
  }

  /**
   * Adds instanced natural granite boulders nestled along the waterline revetment.
   */
  _buildShorelineBoulders() {
    const N = this.state.gridSize;
    const T = this.state.tileSize;
    const span = N * T;

    const matrices = [];
    const dummy = new THREE.Object3D();
    let seed = 777;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    for (let i = 0; i < 64; i++) {
      const side = i % 2 === 0 ? 1 : -1;
      const wx = (rand() - 0.5) * (span - 4);
      const gx = wx / T + N * 0.5;
      const edgeZ =
        (getRiverCenterGz(gx, N) + side * (getRiverHalfWidth(gx, N) - 0.25 - rand() * 0.35) - N * 0.5) * T;

      dummy.position.set(wx, WATER_LEVEL - 0.14 + rand() * 0.12, edgeZ);
      dummy.rotation.set(rand() * Math.PI, rand() * Math.PI, rand() * Math.PI);
      const sx = 0.22 + rand() * 0.36;
      const sy = 0.14 + rand() * 0.2;
      const sz = 0.2 + rand() * 0.32;
      dummy.scale.set(sx, sy, sz);
      dummy.updateMatrix();
      matrices.push(dummy.matrix.clone());
    }

    const boulderGeo = new THREE.DodecahedronGeometry(1, 0);
    this._disposables.push(boulderGeo);
    this._addInstanced('ShorelineBoulders', boulderGeo, this._materials.boulder, matrices, false, true);
  }

  _addInstanced(name, geometry, material, matrices, castShadow, receiveShadow) {
    const inst = new THREE.InstancedMesh(geometry, material, matrices.length);
    inst.name = name;
    inst.castShadow = castShadow;
    inst.receiveShadow = receiveShadow;
    for (let i = 0; i < matrices.length; i++) {
      inst.setMatrixAt(i, matrices[i]);
    }
    inst.instanceMatrix.needsUpdate = true;
    inst.computeBoundingSphere();
    this.group.add(inst);
    return inst;
  }

  /**
   * Subtle toggleable 48x48 urban planning grid hovering slightly above land.
   */
  _buildGridOverlay() {
    const N = this.state.gridSize;
    const T = this.state.tileSize;
    const half = (N * T) * 0.5;
    const points = [];

    for (let i = 0; i <= N; i++) {
      const coord = -half + i * T;
      points.push(-half, LAND_LEVEL + 0.025, coord, half, LAND_LEVEL + 0.025, coord);
      points.push(coord, LAND_LEVEL + 0.025, -half, coord, LAND_LEVEL + 0.025, half);
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
    const mat = new THREE.LineBasicMaterial({
      color: 0x94d8ff,
      transparent: true,
      opacity: 0.18,
      depthWrite: false,
    });

    this._gridOverlay = new THREE.LineSegments(geo, mat);
    this._gridOverlay.name = 'BuildGridOverlay';
    this._gridOverlay.visible = true;
    this.group.add(this._gridOverlay);
    this._disposables.push(geo, mat);
  }

  setGridVisible(visible) {
    if (this._gridOverlay) {
      this._gridOverlay.visible = Boolean(visible);
    }
  }

  onDayNightUpdate({ nightFactor = 0 }) {
    if (this._bollardGlowMaterial) {
      this._bollardGlowMaterial.emissiveIntensity = 0.15 + nightFactor * 2.2;
    }
  }

  onWeatherUpdate({ wetness = 0 }) {
    // Embankment stone and coping become darker and glossier when wet in storms
    this._materials.stone.roughness = THREE.MathUtils.lerp(0.78, 0.24, wetness);
    this._materials.coping.roughness = THREE.MathUtils.lerp(0.68, 0.18, wetness);
    this._materials.terrain.roughness = THREE.MathUtils.lerp(0.88, 0.42, wetness);
  }

  dispose() {
    if (this._unsubDayNight) this._unsubDayNight();
    if (this._unsubWeather) this._unsubWeather();
    for (const item of this._disposables) {
      if (item && typeof item.dispose === 'function') {
        item.dispose();
      }
    }
    this._disposables.length = 0;
  }
}
