import { describe, expect, it } from 'vitest';
import { createVesselPresets, generateBoxMesh } from '../src/geometry/hullPresets';
import { validateWatertightMesh } from '../src/geometry/mesh';

describe('Parametric hull meshes', () => {
  it('generates an exact watertight test box', () => {
    const box = generateBoxMesh(10, 4, 2);
    const v = validateWatertightMesh(box);
    expect(v.watertight).toBe(true);
    expect(v.openEdgeCount).toBe(0);
    expect(v.nonManifoldEdgeCount).toBe(0);
    expect(v.signedVolume).toBeCloseTo(80, 5);
    expect(v.surfaceArea).toBeCloseTo(2 * (40 + 20 + 8), 5);
    expect(box.sharpEdges.length).toBeGreaterThan(0);
  });

  it('generates watertight, outward-oriented meshes for all vessel presets', () => {
    const presets = createVesselPresets();
    expect(presets.length).toBeGreaterThanOrEqual(3);

    for (const preset of presets) {
      const v = validateWatertightMesh(preset.mesh);
      expect(v.watertight, `${preset.id} must be watertight`).toBe(true);
      expect(v.openEdgeCount, `${preset.id} open edges`).toBe(0);
      expect(v.nonManifoldEdgeCount, `${preset.id} non-manifold edges`).toBe(0);
      expect(v.signedVolume, `${preset.id} positive volume`).toBeGreaterThan(10);
      expect(v.degenerateTriCount, `${preset.id} degenerate triangles`).toBe(0);
      expect(preset.mesh.sharpEdges.length, `${preset.id} sharp edges detected`).toBeGreaterThan(0);
    }
  });
});
