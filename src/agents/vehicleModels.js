import { boxPart, cylPart, mergeOrNull } from '../buildings/buildingUtils.js';

export const VEHICLE_TYPES = ['sedan', 'taxi', 'bus', 'truck', 'emergency'];

/**
 * Build merged multi-part geometry for each of the 5 vehicle archetypes (forward = +Z).
 */
export function buildVehicleBodyGeometry(type) {
  const parts = [];
  const wheelPositions = (zFront, zRear, halfW) => {
    for (const wz of [zFront, zRear]) {
      for (const wx of [-halfW, halfW]) {
        parts.push(
          cylPart(0.065, 0.065, 0.05, 8, {
            x: wx,
            y: 0.065,
            z: wz,
            rz: Math.PI * 0.5,
            colorHex: 0x18181b,
          })
        );
      }
    }
  };

  switch (type) {
    case 'sedan': {
      // Sleek metallic blue/silver passenger sedan
      parts.push(
        boxPart(0.36, 0.13, 0.72, { y: 0.125, colorHex: 0x3b82f6 }),
        boxPart(0.32, 0.11, 0.36, { y: 0.24, z: -0.04, colorHex: 0x60a5fa }),
        boxPart(0.33, 0.08, 0.32, { y: 0.24, z: -0.04, colorHex: 0x1e293b })
      );
      wheelPositions(0.22, -0.22, 0.17);
      break;
    }

    case 'taxi': {
      // Taipei/NYC vibrant yellow cab with roof taxi sign
      parts.push(
        boxPart(0.36, 0.13, 0.72, { y: 0.125, colorHex: 0xfacc15 }),
        boxPart(0.32, 0.11, 0.36, { y: 0.24, z: -0.04, colorHex: 0xfde047 }),
        boxPart(0.33, 0.08, 0.32, { y: 0.24, z: -0.04, colorHex: 0x1e293b }),
        boxPart(0.14, 0.05, 0.07, { y: 0.32, z: -0.02, colorHex: 0xfef08a })
      );
      wheelPositions(0.22, -0.22, 0.17);
      break;
    }

    case 'bus': {
      // Double-decker / city transit bus with roof AC pods
      parts.push(
        boxPart(0.42, 0.36, 1.06, { y: 0.25, colorHex: 0x0ea5e9 }),
        boxPart(0.43, 0.1, 1.07, { y: 0.14, colorHex: 0xf8fafc }),
        boxPart(0.43, 0.12, 0.96, { y: 0.31, colorHex: 0x1e293b }),
        boxPart(0.26, 0.05, 0.42, { y: 0.45, z: -0.1, colorHex: 0xcbd5e1 })
      );
      wheelPositions(0.34, -0.34, 0.2);
      break;
    }

    case 'truck': {
      // Commercial box cargo truck
      parts.push(
        boxPart(0.38, 0.18, 0.28, { y: 0.18, z: 0.3, colorHex: 0xf97316 }),
        boxPart(0.36, 0.1, 0.16, { y: 0.26, z: 0.34, colorHex: 0x1e293b }),
        boxPart(0.42, 0.32, 0.68, { y: 0.26, z: -0.2, colorHex: 0xe2e8f0 }),
        boxPart(0.43, 0.05, 0.69, { y: 0.13, z: -0.2, colorHex: 0x475569 })
      );
      wheelPositions(0.3, -0.34, 0.19);
      break;
    }

    case 'emergency': {
      // Police / Ambulance cruiser with white body + navy stripe + roof lightbar housing
      parts.push(
        boxPart(0.37, 0.14, 0.76, { y: 0.13, colorHex: 0xf8fafc }),
        boxPart(0.38, 0.05, 0.77, { y: 0.13, colorHex: 0x1d4ed8 }),
        boxPart(0.33, 0.11, 0.38, { y: 0.25, z: -0.04, colorHex: 0xf1f5f9 }),
        boxPart(0.22, 0.04, 0.08, { y: 0.33, z: -0.04, colorHex: 0x334155 })
      );
      wheelPositions(0.23, -0.23, 0.18);
      break;
    }

    default:
      parts.push(boxPart(0.35, 0.18, 0.7, { y: 0.14, colorHex: 0x94a3b8 }));
      break;
  }

  return mergeOrNull(parts);
}
