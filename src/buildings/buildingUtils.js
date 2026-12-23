import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * Normalize a BufferGeometry for safe mergeGeometries():
 * converts to non-indexed, ensures normals & upright world-scaled UVs,
 * applies local transform, and optionally bakes flat vertex color.
 */
export function normGeo(
  rawGeo,
  { x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, colorHex = null, uvScale = null } = {}
) {
  const geo = rawGeo.index ? rawGeo.toNonIndexed() : rawGeo.clone();
  if (rawGeo !== geo) rawGeo.dispose();

  if (!geo.attributes.normal) {
    geo.computeVertexNormals();
  }

  if (uvScale && geo.attributes.uv) {
    const pos = geo.attributes.position;
    const norm = geo.attributes.normal;
    const uv = geo.attributes.uv;
    geo.computeBoundingBox();
    const minY = geo.boundingBox ? geo.boundingBox.min.y : 0;
    const su = uvScale.u || 2.0;
    const sv = uvScale.v || 2.0;

    for (let i = 0; i < pos.count; i++) {
      const nx = Math.abs(norm.getX(i));
      const ny = Math.abs(norm.getY(i));
      const px = pos.getX(i);
      const py = pos.getY(i) - minY;
      const pz = pos.getZ(i);
      if (nx > 0.5) {
        uv.setXY(i, pz / su + 0.5, py / sv);
      } else if (ny > 0.5) {
        uv.setXY(i, px / su + 0.5, pz / sv + 0.5);
      } else {
        uv.setXY(i, px / su + 0.5, py / sv);
      }
    }
    uv.needsUpdate = true;
  }

  if (rx !== 0) geo.rotateX(rx);
  if (ry !== 0) geo.rotateY(ry);
  if (rz !== 0) geo.rotateZ(rz);
  if (x !== 0 || y !== 0 || z !== 0) geo.translate(x, y, z);

  const allowed = colorHex !== null ? ['position', 'normal', 'uv', 'color'] : ['position', 'normal', 'uv'];
  for (const key of Object.keys(geo.attributes)) {
    if (!allowed.includes(key)) {
      geo.deleteAttribute(key);
    }
  }

  if (colorHex !== null) {
    const col = new THREE.Color(colorHex);
    const count = geo.attributes.position.count;
    const arr = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      arr[i * 3] = col.r;
      arr[i * 3 + 1] = col.g;
      arr[i * 3 + 2] = col.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  }

  return geo;
}

export function boxPart(w, h, d, opts = {}) {
  return normGeo(new THREE.BoxGeometry(w, h, d), opts);
}

export function cylPart(rt, rb, h, segs, opts = {}) {
  return normGeo(new THREE.CylinderGeometry(rt, rb, h, segs), opts);
}

export function conePart(r, h, segs, opts = {}) {
  return normGeo(new THREE.ConeGeometry(r, h, segs), opts);
}

/**
 * Stepped pitched gable roof (2 angled slopes + ridge cap) so it needs zero custom indexing
 * and merges cleanly with normGeo.
 */
export function addGableRoof(trimParts, { w, d, yBase, height = 0.48, roofHex = 0x8f3a2c, ridgeHex = 0x6b281e }) {
  const halfW = w * 0.5;
  const slopeAngle = Math.atan2(height, halfW);
  const slopeLen = Math.hypot(halfW, height) + 0.08;

  // Left & Right sloped roof planes
  trimParts.push(
    boxPart(slopeLen, 0.08, d + 0.14, {
      x: -halfW * 0.5,
      y: yBase + height * 0.5,
      rz: slopeAngle,
      colorHex: roofHex,
    }),
    boxPart(slopeLen, 0.08, d + 0.14, {
      x: halfW * 0.5,
      y: yBase + height * 0.5,
      rz: -slopeAngle,
      colorHex: roofHex,
    }),
    // Ridge beam cap
    boxPart(0.14, 0.1, d + 0.16, {
      y: yBase + height + 0.02,
      colorHex: ridgeHex,
    })
  );
}

/**
 * Multi-tier balcony with slab, corner posts, and railing bar.
 */
export function addBalcony(trimParts, { x = 0, y, z, w = 0.72, d = 0.24, slabHex = 0xc9c4ba, railHex = 0x2c3440 }) {
  trimParts.push(
    boxPart(w, 0.05, d, { x, y, z, colorHex: slabHex }),
    boxPart(w, 0.035, 0.035, { x, y: y + 0.16, z: z + (z >= 0 ? d * 0.46 : -d * 0.46), colorHex: railHex }),
    boxPart(0.032, 0.16, 0.032, { x: x - w * 0.45, y: y + 0.08, z: z + (z >= 0 ? d * 0.46 : -d * 0.46), colorHex: railHex }),
    boxPart(0.032, 0.16, 0.032, { x: x + w * 0.45, y: y + 0.08, z: z + (z >= 0 ? d * 0.46 : -d * 0.46), colorHex: railHex })
  );
}

/**
 * Exterior AC condenser unit with fan grille.
 */
export function addACUnit(trimParts, { x, y, z, ry = 0 }) {
  const cos = Math.cos(ry);
  const sin = Math.sin(ry);
  const fx = x + sin * 0.07;
  const fz = z + cos * 0.07;
  trimParts.push(
    boxPart(0.26, 0.18, 0.14, { x, y, z, ry, colorHex: 0xd5d8dc }),
    cylPart(0.06, 0.06, 0.03, 8, { x: fx - cos * 0.04, y, z: fz + sin * 0.04, rx: Math.PI * 0.5, ry, colorHex: 0x2b313a })
  );
}

/**
 * Ground-floor rolling shutter door with frame and horizontal ribs.
 */
export function addRollingShutter(trimParts, { x = 0, y = 0.34, z, w = 0.66, h = 0.5, frameHex = 0x323a45, slatHex = 0x7e8791 }) {
  trimParts.push(
    boxPart(w + 0.08, h + 0.06, 0.06, { x, y, z, colorHex: frameHex }),
    boxPart(w, h, 0.07, { x, y: y - 0.02, z: z + 0.01, colorHex: slatHex }),
    boxPart(w + 0.02, 0.04, 0.085, { x, y: y + h * 0.2, z: z + 0.012, colorHex: 0x5c646e }),
    boxPart(w + 0.02, 0.04, 0.085, { x, y: y - h * 0.1, z: z + 0.012, colorHex: 0x5c646e })
  );
}

/**
 * Stainless steel rooftop water tank on 3 legs.
 */
export function addWaterTank(trimParts, { x = 0, y, z = 0, radius = 0.18, height = 0.32 }) {
  trimParts.push(
    cylPart(radius, radius, height, 10, { x, y: y + 0.14 + height * 0.5, z, colorHex: 0xc2cbd4 }),
    cylPart(radius * 0.96, radius * 1.02, 0.05, 10, { x, y: y + 0.14 + height + 0.02, z, colorHex: 0x9aa4ae }),
    cylPart(0.024, 0.024, 0.16, 6, { x: x - radius * 0.6, y: y + 0.08, z: z + radius * 0.4, colorHex: 0x454e58 }),
    cylPart(0.024, 0.024, 0.16, 6, { x: x + radius * 0.6, y: y + 0.08, z: z + radius * 0.4, colorHex: 0x454e58 }),
    cylPart(0.024, 0.024, 0.16, 6, { x, y: y + 0.08, z: z - radius * 0.65, colorHex: 0x454e58 })
  );
}

/**
 * Rooftop laundry drying rack frame.
 */
export function addDryingRack(trimParts, { x = 0, y, z = 0 }) {
  trimParts.push(
    cylPart(0.018, 0.018, 0.24, 6, { x: x - 0.18, y: y + 0.12, z, colorHex: 0x94a3b8 }),
    cylPart(0.018, 0.018, 0.24, 6, { x: x + 0.18, y: y + 0.12, z, colorHex: 0x94a3b8 }),
    boxPart(0.42, 0.02, 0.02, { x, y: y + 0.23, z, colorHex: 0xcbd5e1 }),
    boxPart(0.1, 0.12, 0.025, { x: x - 0.08, y: y + 0.16, z, colorHex: 0xf1f5f9 }),
    boxPart(0.1, 0.11, 0.025, { x: x + 0.07, y: y + 0.165, z, colorHex: 0x93c5fd })
  );
}

/**
 * Courtyard shrub planter box with layered foliage.
 */
export function addCourtyardShrub(trimParts, { x, y = 0.0, z, scale = 1.0 }) {
  trimParts.push(
    boxPart(0.28 * scale, 0.12 * scale, 0.28 * scale, { x, y: y + 0.06 * scale, z, colorHex: 0x7c7870 }),
    cylPart(0.14 * scale, 0.17 * scale, 0.18 * scale, 7, { x, y: y + 0.2 * scale, z, colorHex: 0x3b6e38 }),
    conePart(0.13 * scale, 0.16 * scale, 7, { x, y: y + 0.34 * scale, z, colorHex: 0x4f8a48 })
  );
}

export function mergeOrNull(parts) {
  if (!parts || parts.length === 0) return null;
  const merged = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();
  return merged;
}
