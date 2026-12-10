import { Vec3, v3Cross, v3Len, v3Normalize, v3Sub, vec3 } from '../math/vec3';

export interface SimpleVisualMesh {
  positions: Float32Array;
  normals: Float32Array;
  indices: Uint32Array;
}

/**
 * Append a tapered cylinder (mast, yard, boom, bowsprit) between p0 and p1.
 */
function appendTaperedSpar(
  positions: number[],
  normals: number[],
  indices: number[],
  p0: Vec3,
  p1: Vec3,
  r0: number,
  r1: number,
  sides = 8,
): void {
  const axis = v3Sub(p1, p0);
  const len = v3Len(axis);
  if (len < 1e-5) return;
  const dir = { x: axis.x / len, y: axis.y / len, z: axis.z / len };
  const ref = Math.abs(dir.z) < 0.9 ? vec3(0, 0, 1) : vec3(1, 0, 0);
  const u = v3Normalize(v3Cross(ref, dir));
  const v = v3Cross(dir, u);

  const baseIdx = positions.length / 3;
  for (let i = 0; i < sides; i++) {
    const a = (i / sides) * Math.PI * 2;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const nx = u.x * ca + v.x * sa;
    const ny = u.y * ca + v.y * sa;
    const nz = u.z * ca + v.z * sa;

    positions.push(p0.x + nx * r0, p0.y + ny * r0, p0.z + nz * r0);
    normals.push(nx, ny, nz);

    positions.push(p1.x + nx * r1, p1.y + ny * r1, p1.z + nz * r1);
    normals.push(nx, ny, nz);
  }

  for (let i = 0; i < sides; i++) {
    const iNext = (i + 1) % sides;
    const a0 = baseIdx + i * 2;
    const a1 = baseIdx + i * 2 + 1;
    const b0 = baseIdx + iNext * 2;
    const b1 = baseIdx + iNext * 2 + 1;
    indices.push(a0, b0, b1, a0, b1, a1);
  }
}

/**
 * Basic procedural visual masts & spars (structural placeholders until Milestone 4 adds full sails & rigging).
 */
export function buildRigVisualMesh(rigStyle: 'frigate' | 'cutter' | 'sloop' | 'none'): SimpleVisualMesh {
  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];

  if (rigStyle === 'frigate') {
    // Foremast, Mainmast, Mizzenmast + Bowsprit + Yards
    const masts = [
      { x: 10.2, h: 25.5, r: 0.34, yards: [9.5, 16.5, 22.0], yHalf: [7.2, 5.4, 3.6] },
      { x: -0.4, h: 29.5, r: 0.40, yards: [10.5, 18.5, 25.0], yHalf: [8.6, 6.4, 4.2] },
      { x: -11.0, h: 22.0, r: 0.28, yards: [9.5, 15.5], yHalf: [5.5, 3.9] },
    ];
    for (const m of masts) {
      appendTaperedSpar(positions, normals, indices, vec3(m.x, 0, 2.5), vec3(m.x, 0, m.h), m.r, m.r * 0.38);
      for (let k = 0; k < m.yards.length; k++) {
        const z = m.yards[k];
        const yh = m.yHalf[k];
        appendTaperedSpar(
          positions,
          normals,
          indices,
          vec3(m.x + m.r * 1.1, -yh, z),
          vec3(m.x + m.r * 1.1, yh, z),
          0.16,
          0.16,
        );
      }
    }
    // Bowsprit
    appendTaperedSpar(positions, normals, indices, vec3(15.5, 0, 4.3), vec3(25.5, 0, 7.6), 0.32, 0.14);
    // Spanker boom & gaff on mizzen
    appendTaperedSpar(positions, normals, indices, vec3(-11.2, 0, 5.8), vec3(-19.5, 0, 6.3), 0.14, 0.10);
    appendTaperedSpar(positions, normals, indices, vec3(-11.2, 0, 11.2), vec3(-17.8, 0, 14.8), 0.12, 0.08);
  } else if (rigStyle === 'cutter') {
    // Gaff cutter mast, bowsprit, boom, gaff
    appendTaperedSpar(positions, normals, indices, vec3(0.6, 0, 0.9), vec3(0.3, 0, 12.2), 0.13, 0.06);
    appendTaperedSpar(positions, normals, indices, vec3(4.5, 0, 1.3), vec3(7.9, 0, 1.7), 0.09, 0.05);
    appendTaperedSpar(positions, normals, indices, vec3(0.5, 0, 2.1), vec3(-5.1, 0, 2.2), 0.08, 0.06);
    appendTaperedSpar(positions, normals, indices, vec3(0.4, 0, 6.8), vec3(-4.2, 0, 9.8), 0.07, 0.05);
  } else if (rigStyle === 'sloop') {
    // Tall Bermudan sloop mast + spreaders + boom
    appendTaperedSpar(positions, normals, indices, vec3(0.55, 0, 1.0), vec3(0.25, 0, 17.5), 0.11, 0.055);
    appendTaperedSpar(positions, normals, indices, vec3(0.5, 0, 2.2), vec3(-4.2, 0, 2.15), 0.075, 0.055);
    // Double spreaders
    appendTaperedSpar(positions, normals, indices, vec3(0.45, -1.5, 7.5), vec3(0.45, 1.5, 7.5), 0.035, 0.035);
    appendTaperedSpar(positions, normals, indices, vec3(0.38, -1.1, 12.5), vec3(0.38, 1.1, 12.5), 0.03, 0.03);
  }

  return {
    positions: new Float32Array(positions),
    normals: new Float32Array(normals),
    indices: new Uint32Array(indices),
  };
}
