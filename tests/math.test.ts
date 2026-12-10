import { describe, expect, it } from 'vitest';
import { mat3FromQuat, mat3Invert, mat3Mul } from '../src/math/mat';
import { quatFromEulerZYX, quatRotateVec3, quatToEulerZYX } from '../src/math/quat';
import { vec3 } from '../src/math/vec3';

describe('3D math utilities', () => {
  it('round-trips ZYX Euler angles and obeys starboard-heel roll sign', () => {
    const roll = (22 * Math.PI) / 180;
    const pitch = (-7 * Math.PI) / 180;
    const yaw = (35 * Math.PI) / 180;
    const q = quatFromEulerZYX(roll, pitch, yaw);
    const e = quatToEulerZYX(q);

    expect(e.roll).toBeCloseTo(roll, 6);
    expect(e.pitch).toBeCloseTo(pitch, 6);
    expect(e.yaw).toBeCloseTo(yaw, 6);

    // Positive roll = starboard heel: port (+Y) lifts up (+Z), starboard (-Y) drops (-Z)
    const qRoll = quatFromEulerZYX(Math.PI / 6, 0, 0);
    const portUp = quatRotateVec3(qRoll, vec3(0, 1, 0));
    expect(portUp.y).toBeCloseTo(Math.cos(Math.PI / 6), 6);
    expect(portUp.z).toBeCloseTo(Math.sin(Math.PI / 6), 6);
  });

  it('inverts 3x3 matrices accurately', () => {
    const q = quatFromEulerZYX(0.3, -0.4, 1.1);
    const R = mat3FromQuat(q);
    const invR = mat3Invert(R);
    const id = mat3Mul(R, invR);

    expect(id[0]).toBeCloseTo(1, 5);
    expect(id[4]).toBeCloseTo(1, 5);
    expect(id[8]).toBeCloseTo(1, 5);
    expect(id[1]).toBeCloseTo(0, 5);
    expect(id[3]).toBeCloseTo(0, 5);
    expect(id[6]).toBeCloseTo(0, 5);
  });
});
