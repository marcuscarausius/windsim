import * as fs from 'node:fs';
import * as path from 'node:path';
import { createVesselPresets } from '../src/geometry/hullPresets';
import { applyRudderDeflection, HullMesh } from '../src/geometry/mesh';
import { STARTER_TEMPLATES } from '../src/designer/starterTemplates';
import { buildBlueprintMassItems, buildHullAssemblyFromBlueprint } from '../src/designer/hullBuilder';
import { buildRigFromBlueprint } from '../src/designer/rigBuilder';
import { quatFromEulerZYX, quatRotateVec3 } from '../src/math/quat';
import { v3Add, v3Cross, v3Dot, v3Len, v3Sub, vec3, Vec3 } from '../src/math/vec3';
import { computeMassProperties, MassProperties } from '../src/physics/mass';
import { createRigidBodyState, getHullOriginWorld, GRAVITY } from '../src/physics/rigidBody';
import { computeStabilityCurve } from '../src/physics/stability';
import { defaultPanelHydroConfig, PanelHydroCPU } from '../src/physics/panelHydroCpu';

const OUT_DIR = process.argv[2] || path.resolve('native/bem/data');
fs.mkdirSync(OUT_DIR, { recursive: true });

interface ExportPanel {
  v0: Vec3;
  v1: Vec3;
  v2: Vec3;
  centroid: Vec3;
  normal: Vec3;
  area: number;
  sigma: number;
  warmPhi: number;
  refPhi: number;
}

function exportCase(id: string, mesh: HullMesh, massProps: MassProperties, vesselLength: number): void {
  const cfg = defaultPanelHydroConfig(true);
  cfg.solverIterations = 14;
  const stab = computeStabilityCurve(mesh, massProps, 90, 10);
  const speed = 0.25 * Math.sqrt(GRAVITY * vesselLength);

  const cpu = new PanelHydroCPU();
  const makeState = (k: number) => {
    const st = createRigidBodyState(
      vec3(k * speed * 0.05, 0, stab.equilibriumZ),
      quatFromEulerZYX(
        ((12.0 + 0.15 * Math.sin(k)) * Math.PI) / 180,
        ((1.0 + 0.02 * Math.cos(k)) * Math.PI) / 180,
        0.004 * k,
      ),
      massProps,
    );
    st.velCG = vec3(speed * Math.cos(0.08), -speed * Math.sin(0.08), 0);
    st.omega = vec3(0.02, -0.01, 0.03);
    return st;
  };

  for (let w = 0; w < 5; w++) {
    cpu.solve(mesh, makeState(w), massProps, cfg, vesselLength);
  }
  const prevPhiSnap = new Float32Array((cpu as unknown as { prevPhi: Float32Array }).prevPhi);
  const st = makeState(5);
  const refRes = cpu.solve(mesh, st, massProps, cfg, vesselLength);
  const solvedPhiSnap = new Float32Array((cpu as unknown as { prevPhi: Float32Array }).prevPhi);

  const hullOrigin = getHullOriginWorld(st, massProps);
  const waterZ = cfg.waterLevelZ;
  const vertCount = mesh.positions.length / 3;
  const worldVerts: Vec3[] = new Array(vertCount);
  for (let i = 0; i < vertCount; i++) {
    const loc = vec3(mesh.positions[i * 3], mesh.positions[i * 3 + 1], mesh.positions[i * 3 + 2]);
    worldVerts[i] = v3Add(hullOrigin, quatRotateVec3(st.quat, loc));
  }

  const triCount = mesh.triangleCount;
  const panels: ExportPanel[] = [];
  for (let t = 0; t < triCount; t++) {
    let v0 = worldVerts[mesh.indices[t * 3]];
    let v1 = worldVerts[mesh.indices[t * 3 + 1]];
    let v2 = worldVerts[mesh.indices[t * 3 + 2]];
    if ((v0.z + v1.z + v2.z) / 3 >= waterZ - 1e-4) continue;
    if (v0.z > waterZ) v0 = vec3(v0.x, v0.y, waterZ);
    if (v1.z > waterZ) v1 = vec3(v1.x, v1.y, waterZ);
    if (v2.z > waterZ) v2 = vec3(v2.x, v2.y, waterZ);
    const cross = v3Cross(v3Sub(v1, v0), v3Sub(v2, v0));
    const area2 = v3Len(cross);
    if (area2 < 1e-8) continue;
    const area = 0.5 * area2;
    const normal = vec3(cross.x / area2, cross.y / area2, cross.z / area2);
    const centroid = vec3((v0.x + v1.x + v2.x) / 3, (v0.y + v1.y + v2.y) / 3, (v0.z + v1.z + v2.z) / 3);
    const r = v3Sub(centroid, st.posCG);
    const vRel = v3Add(st.velCG, v3Cross(st.omega, r));
    const sigma = v3Dot(vRel, normal);
    panels.push({
      v0,
      v1,
      v2,
      centroid,
      normal,
      area,
      sigma,
      warmPhi: prevPhiSnap[t],
      refPhi: solvedPhiSnap[t],
    });
  }

  const N = panels.length;
  const K = refRes.kuttaEdges.length;
  const wakeLen = Math.max(8.0, vesselLength * cfg.wakeLengthFactor);

  // Little-endian binary format:
  // Header (16 B): int32 N, int32 K, float32 waterZ, float32 wakeLen
  // Per panel (76 B = 19 f32): v0(3), v1(3), v2(3), cen(3), norm(3), area, sigma, warmPhi, refPhi
  // Per kutta (52 B = 11 f32 + 2 i32): pA(3), pB(3), wakeDir(3), wakeCore, pad, panelL, panelR
  const bufBytes = 16 + N * 19 * 4 + K * 13 * 4;
  const ab = new ArrayBuffer(bufBytes);
  const dv = new DataView(ab);
  let off = 0;
  dv.setInt32(off, N, true); off += 4;
  dv.setInt32(off, K, true); off += 4;
  dv.setFloat32(off, waterZ, true); off += 4;
  dv.setFloat32(off, wakeLen, true); off += 4;

  for (let i = 0; i < N; i++) {
    const p = panels[i];
    const vals = [
      p.v0.x, p.v0.y, p.v0.z,
      p.v1.x, p.v1.y, p.v1.z,
      p.v2.x, p.v2.y, p.v2.z,
      p.centroid.x, p.centroid.y, p.centroid.z,
      p.normal.x, p.normal.y, p.normal.z,
      p.area, p.sigma, p.warmPhi, p.refPhi,
    ];
    for (const v of vals) {
      dv.setFloat32(off, v, true);
      off += 4;
    }
  }
  for (let w = 0; w < K; w++) {
    const ke = refRes.kuttaEdges[w];
    const edgeLen = v3Len(v3Sub(ke.pB, ke.pA));
    const core = 0.08 * edgeLen + 0.035;
    const fvals = [
      ke.pA.x, ke.pA.y, ke.pA.z,
      ke.pB.x, ke.pB.y, ke.pB.z,
      ke.wakeDir.x, ke.wakeDir.y, ke.wakeDir.z,
      core, 0,
    ];
    for (const v of fvals) {
      dv.setFloat32(off, v, true);
      off += 4;
    }
    dv.setInt32(off, ke.panelL, true); off += 4;
    dv.setInt32(off, ke.panelR, true); off += 4;
  }

  const outPath = path.join(OUT_DIR, `bem_${id}.bin`);
  fs.writeFileSync(outPath, Buffer.from(ab));
  console.log(`Exported ${outPath}: N=${N}, K=${K}, bytes=${bufBytes}`);
}

const presets = createVesselPresets();
for (const p of presets) {
  if (p.rigStyle === 'none') continue;
  applyRudderDeflection(p.basePositions, p.mesh, p.rudder, (8 * Math.PI) / 180);
  exportCase(p.id, p.mesh, computeMassProperties(p.defaultMassItems), p.dimensions.length);
}

const catTpl = STARTER_TEMPLATES.find((t) => t.label.toLowerCase().includes('catamaran'));
if (catTpl) {
  const catBp = catTpl.create();
  const catHull = buildHullAssemblyFromBlueprint(catBp);
  const catRig = buildRigFromBlueprint(catBp, catHull.sampler);
  const { massItems: catMass } = buildBlueprintMassItems(catBp, catHull, catRig.rigMass);
  exportCase('catamaran', catHull.mesh, computeMassProperties(catMass), catHull.sampler.length);
}
