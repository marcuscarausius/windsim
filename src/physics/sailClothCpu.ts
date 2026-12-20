import {
  BuiltSailMesh,
  RigCapsule,
  SailClothTopology,
  SailTrimState,
  VesselSailPlan,
  recomputeSailMeshNormals,
} from '../geometry/sailplan';
import { quatConjugate, quatRotateVec3 } from '../math/quat';
import { v3Lerp, vec3 } from '../math/vec3';
import { AIR_DENSITY } from './aeroVlmCpu';
import { GRAVITY, RigidBodyState } from './rigidBody';

export interface SailClothConfig {
  /** Number of XPBD substeps per rendered frame (8..12 gives rock-solid inextensibility & FSI stability) */
  substeps: number;
  /** Exponential relaxation factor on incoming VLM panel aerodynamic forces [0.4..1.0] */
  aeroRelax: number;
  /** Per-substep Rayleigh velocity damping factor (0.992..0.998) */
  rayleighDamp: number;
  /** Enable mast / yard / bowsprit collision capsule projection */
  enableCollisions: boolean;
}

export function defaultSailClothConfig(): SailClothConfig {
  return {
    substeps: 10,
    aeroRelax: 0.62,
    rayleighDamp: 0.985,
    enableCollisions: true,
  };
}

export interface SailClothStepResult {
  /** Total summed scalar tension across all taut running-rigging sheets/cables (N) */
  totalSheetTensionN: number;
  /** Peak cloth nodal speed in hull-local space (m/s) for stability monitoring */
  maxClothSpeed: number;
  /** Mean sail billow / displacement metric (m) */
  meanDisplacementM: number;
  /** True if all cloth vertex positions & velocities remained finite */
  allFinite: boolean;
}

export interface FlattenedSparTrackNode {
  vertIdx: number;
  startVert: number;
  endVert: number;
  tFrac: number;
  looseMaxSag: number;
}

/**
 * Helper: compute the 4 structured grid neighbors (left, right, down, up) per cloth vertex
 * so both CPU and GPU compute identical smooth area-weighted vertex normals without atomics.
 */
export function buildClothGridNeighbors(topo: SailClothTopology): Int32Array {
  const nb = new Int32Array(topo.vertCount * 4);
  nb.fill(-1);
  for (const sr of topo.sails) {
    if (sr.vertCount === 0) continue;
    const stride = sr.cNu + 1;
    for (let iv = 0; iv <= sr.cNv; iv++) {
      for (let iu = 0; iu <= sr.cNu; iu++) {
        const idx = sr.vertStart + iv * stride + iu;
        nb[idx * 4 + 0] = iu > 0 ? idx - 1 : -1;
        nb[idx * 4 + 1] = iu < sr.cNu ? idx + 1 : -1;
        nb[idx * 4 + 2] = iv > 0 ? idx - stride : -1;
        nb[idx * 4 + 3] = iv < sr.cNv ? idx + stride : -1;
      }
    }
  }
  return nb;
}

/**
 * Helper: flatten variable-length sparTracks into fixed-size per-vertex records for CPU & GPU parity.
 */
export function flattenSparTracks(topo: SailClothTopology): FlattenedSparTrackNode[] {
  const out: FlattenedSparTrackNode[] = [];
  for (const tr of topo.sparTracks) {
    const count = tr.vertIndices.length;
    for (let k = 0; k < count; k++) {
      out.push({
        vertIdx: tr.vertIndices[k],
        startVert: tr.startVert,
        endVert: tr.endVert,
        tFrac: (k + 1) / (count + 1),
        looseMaxSag: tr.looseMaxSag,
      });
    }
  }
  return out;
}

/**
 * Helper: update hull-local pin target positions for all pinned vertices (yards, masts, forestays)
 * from the current sail trim state.
 */
export function computePinTargets(
  plan: VesselSailPlan,
  trim: SailTrimState,
  topo: SailClothTopology,
  outTargets: Float32Array,
): void {
  const cornerCache = plan.sails.map((s) => s.evalCorners(trim));
  for (let i = 0; i < topo.vertCount; i++) {
    if (!topo.isPinned[i]) continue;
    const sIdx = topo.vertSailIdx[i];
    const c = cornerCache[sIdx];
    const u = topo.vertU[i];
    const v = topo.vertV[i];
    // General bilinear corner interpolation: exact for any pinned edge (luff u=0, head v=1, foot v=0, leech u=1)
    // and any individual pinned corner (spinnaker/junk tack & head) without kind-specific branching!
    const pFoot = v3Lerp(c.luffFoot, c.leechFoot, u);
    const pHead = v3Lerp(c.luffHead, c.leechHead, u);
    const p = v3Lerp(pFoot, pHead, v);
    outTargets[i * 4 + 0] = p.x;
    outTargets[i * 4 + 1] = p.y;
    outTargets[i * 4 + 2] = p.z;
    outTargets[i * 4 + 3] = 1.0;
  }
}

/**
 * Helper: refresh dynamic running-rigging cable anchors & rest lengths from current sail trim.
 * Easing a sheet out (increasing restLen) takes effect instantaneously (rope goes slack right away),
 * while rapid haul-in (shortening restLen) slews smoothly at a brisk winch speed to eliminate
 * single-frame teleport jerks when dragging sliders fast or tacking jib sheets!
 */
export function updateDynamicRiggingCables(
  plan: VesselSailPlan,
  trim: SailTrimState,
  topo: SailClothTopology,
  prevRestLens?: Float32Array,
  dt = 0.016,
  outStartLens?: Float32Array,
): void {
  let cursor = 0;
  for (let sIdx = 0; sIdx < plan.sails.length; sIdx++) {
    const sail = plan.sails[sIdx];
    if (!sail.evalRigging || topo.sails[sIdx]?.vertCount === 0) continue;
    const rig = sail.evalRigging(trim);
    for (const c of rig.cables) {
      if (cursor < topo.cables.length) {
        const bilateral = !!c.bilateral;
        let startLen = c.restLen;
        let effLen = c.restLen;
        if (!bilateral && prevRestLens && cursor < prevRestLens.length && prevRestLens[cursor] > 1e-4) {
          const prev = prevRestLens[cursor];
          startLen = prev;
          if (effLen < prev) {
            // Brisk, physically bounded winch haul-in speed:
            // Gaff vang/peak cables have ~4:1 vertical leverage so limit their rope haul rate
            // to match the horizontal boom/jib sheet haul speed cleanly with zero slingshot jerk!
            const isVerticalVang = c.corner === 'leechHead';
            const speedLimit = isVerticalVang ? 1.8 : Math.min(7.5, Math.max(4.8, prev * 0.85));
            const maxHaul = speedLimit * Math.max(0.004, dt);
            effLen = Math.max(effLen, prev - maxHaul);
          }
        }
        topo.cables[cursor].anchor = { ...c.anchor };
        topo.cables[cursor].restLen = effLen;
        topo.cables[cursor].bilateral = bilateral;
        topo.cables[cursor].compliance = c.compliance ?? 6e-7;
        topo.cables[cursor].visualBoomFrac = c.visualBoomFrac;
        if (outStartLens && cursor < outStartLens.length) {
          outStartLens[cursor] = startLen;
        }
        if (prevRestLens && cursor < prevRestLens.length) {
          prevRestLens[cursor] = effLen;
        }
      }
      cursor++;
    }
  }
  if (plan.buildCapsules) {
    topo.capsules = plan.buildCapsules(trim);
  }
}

/**
 * Helper: conservatively distribute per-panel world aerodynamic forces (N) & apparent wind speeds
 * from VLM onto the 2:1 nested fine cloth vertices in hull-local space, with exponential relaxation.
 * Output `outVertsExt` is packed as vec4(fxLocal, fyLocal, fzLocal, normalAeroDamp) per vertex.
 */
export function distributeAeroForcesToCloth(
  mesh: BuiltSailMesh,
  topo: SailClothTopology,
  state: RigidBodyState,
  panelForcesWorld: Float32Array | null,
  prevAeroLocal: Float32Array,
  aeroRelax: number,
  outVertsExt: Float32Array,
): void {
  const V = topo.vertCount;
  const rawForce = new Float32Array(V * 3);
  const rawVApp = new Float32Array(V);
  const weightSum = new Float32Array(V);

  const qInv = quatConjugate(state.quat);

  if (panelForcesWorld && panelForcesWorld.length >= mesh.panels.length * 4) {
    const addNode = (vIdx: number, fx: number, fy: number, fz: number, vMag: number, w: number) => {
      if (vIdx < 0 || vIdx >= V) return;
      rawForce[vIdx * 3 + 0] += fx * w;
      rawForce[vIdx * 3 + 1] += fy * w;
      rawForce[vIdx * 3 + 2] += fz * w;
      rawVApp[vIdx] += vMag * w;
      weightSum[vIdx] += w;
    };

    for (let pIdx = 0; pIdx < mesh.panels.length; pIdx++) {
      const p = mesh.panels[pIdx];
      const fw = vec3(
        panelForcesWorld[pIdx * 4 + 0],
        panelForcesWorld[pIdx * 4 + 1],
        panelForcesWorld[pIdx * 4 + 2],
      );
      const vMag = panelForcesWorld[pIdx * 4 + 3];
      if (!Number.isFinite(fw.x) || !Number.isFinite(fw.y) || !Number.isFinite(fw.z)) continue;
      const fl = quatRotateVec3(qInv, fw);

      // Conservative membrane load-path transfer:
      // Real woven sailcloth transmits its transverse moment acoustically (~1,500 m/s) along radial
      // clew/peak load yarns into the boom clew, gaff peak, and jib clew. Routing the exact lever-arm
      // fraction directly to those rigged corners (while subtracting the identical amount from the local
      // panel so total sail force is 100% conserved!) eliminates 10-substep Gauss-Seidel boom lag while
      // letting interior cloth retain strong flutter damping up to 35 kt!
      const sr = topo.sails[p.sailIndex];
      let localScale = 1.0;
      if (sr && sr.loadRouteMode !== 'none') {
        const uCent = p.vCenter >= 0 ? topo.vertU[p.vCenter] : 0.5 * (topo.vertU[p.v00] + topo.vertU[p.v10]);
        const vCent = p.vCenter >= 0 ? topo.vertV[p.vCenter] : 0.5 * (topo.vertV[p.v00] + topo.vertV[p.v01]);
        const cornerShare = 0.48 * uCent; // 0 at luff, up to 48% near leech (~24% of total sail force)
        localScale = 1.0 - cornerShare;
        if (sr.loadRouteMode === 'clewAndPeak') {
          const peakFrac = vCent * vCent;
          addNode(sr.vLeechFoot, fl.x, fl.y, fl.z, vMag, cornerShare * (1.0 - peakFrac));
          addNode(sr.vLeechHead, fl.x, fl.y, fl.z, vMag, cornerShare * peakFrac);
        } else {
          // Bermudan main, jib, lateen, junk, spinnaker, or high-clew: transmit clew load path directly to active clew hardware
          addNode(sr.vClew, fl.x, fl.y, fl.z, vMag, cornerShare);
        }
      }

      if (p.vCenter >= 0) {
        // Exact 9-node bilinear FE conservative load lumping (sum of weights = localScale)
        addNode(p.v00, fl.x, fl.y, fl.z, vMag, 0.0625 * localScale);
        addNode(p.v10, fl.x, fl.y, fl.z, vMag, 0.0625 * localScale);
        addNode(p.v11, fl.x, fl.y, fl.z, vMag, 0.0625 * localScale);
        addNode(p.v01, fl.x, fl.y, fl.z, vMag, 0.0625 * localScale);
        addNode(p.vMidFoot, fl.x, fl.y, fl.z, vMag, 0.125 * localScale);
        addNode(p.vMidLeech, fl.x, fl.y, fl.z, vMag, 0.125 * localScale);
        addNode(p.vMidHead, fl.x, fl.y, fl.z, vMag, 0.125 * localScale);
        addNode(p.vMidLuff, fl.x, fl.y, fl.z, vMag, 0.125 * localScale);
        addNode(p.vCenter, fl.x, fl.y, fl.z, vMag, 0.25 * localScale);
      } else {
        addNode(p.v00, fl.x, fl.y, fl.z, vMag, 0.25 * localScale);
        addNode(p.v10, fl.x, fl.y, fl.z, vMag, 0.25 * localScale);
        addNode(p.v11, fl.x, fl.y, fl.z, vMag, 0.25 * localScale);
        addNode(p.v01, fl.x, fl.y, fl.z, vMag, 0.25 * localScale);
      }
    }
  }

  for (let i = 0; i < V; i++) {
    const r = aeroRelax;
    const fx = prevAeroLocal[i * 3 + 0] * (1 - r) + rawForce[i * 3 + 0] * r;
    const fy = prevAeroLocal[i * 3 + 1] * (1 - r) + rawForce[i * 3 + 1] * r;
    const fz = prevAeroLocal[i * 3 + 2] * (1 - r) + rawForce[i * 3 + 2] * r;
    prevAeroLocal[i * 3 + 0] = fx;
    prevAeroLocal[i * 3 + 1] = fy;
    prevAeroLocal[i * 3 + 2] = fz;

    const vAppLoc = weightSum[i] > 1e-5 ? rawVApp[i] / weightSum[i] : 0;
    const area = Math.max(0.02, topo.vertArea[i]);
    const sr = topo.sails[topo.vertSailIdx[i]];
    const isRigCorner =
      !!sr &&
      ((i === sr.vLuffFoot && (sr.riggedCornerMask & 1) !== 0) ||
        (i === sr.vLeechFoot && (sr.riggedCornerMask & 2) !== 0) ||
        (i === sr.vLeechHead && (sr.riggedCornerMask & 4) !== 0) ||
        (i === sr.vLuffHead && (sr.riggedCornerMask & 8) !== 0) ||
        (i === sr.vClew && (sr.riggedCornerMask & 16) !== 0));
    // Strong Robin normal damping on thin interior cloth (kills 35 kt flutter cleanly!),
    // paired with sail-area-proportional critical damping on rigged clew/peak hardware so
    // booms & jibs swing immediately to taut sheet stops at 16 kt without ringing at 35 kt!
    const sailAreaApprox = sr ? sr.charLength * sr.charLength : area;
    const cornerEffArea = area + 0.08 * sailAreaApprox;
    const normalDamp = isRigCorner
      ? 0.28 * AIR_DENSITY * vAppLoc * cornerEffArea + 0.18 * cornerEffArea
      : 1.65 * AIR_DENSITY * vAppLoc * area + 0.85 * area;

    outVertsExt[i * 4 + 0] = fx;
    outVertsExt[i * 4 + 1] = fy;
    outVertsExt[i * 4 + 2] = fz;
    outVertsExt[i * 4 + 3] = normalDamp;
  }
}

/**
 * Compute smooth area-weighted vertex normals using the exact 4-quadrant structured grid neighbor gather
 * (matches sailCloth.wgsl `computeNormalsAndFinalize` identically for tight CPU-vs-GPU parity).
 */
export function computeClothNormalsFromNeighbors(
  pos: Float32Array,
  gridNeighbors: Int32Array,
  vertCount: number,
  outNormals: Float32Array,
): void {
  for (let i = 0; i < vertCount; i++) {
    const px = pos[i * 3], py = pos[i * 3 + 1], pz = pos[i * 3 + 2];
    const iL = gridNeighbors[i * 4 + 0];
    const iR = gridNeighbors[i * 4 + 1];
    const iD = gridNeighbors[i * 4 + 2];
    const iU = gridNeighbors[i * 4 + 3];

    let nx = 0, ny = 0, nz = 0;
    const addQuad = (a: number, b: number) => {
      if (a < 0 || b < 0) return;
      const ax = pos[a * 3] - px, ay = pos[a * 3 + 1] - py, az = pos[a * 3 + 2] - pz;
      const bx = pos[b * 3] - px, by = pos[b * 3 + 1] - py, bz = pos[b * 3 + 2] - pz;
      nx += ay * bz - az * by;
      ny += az * bx - ax * bz;
      nz += ax * by - ay * bx;
    };
    addQuad(iR, iU);
    addQuad(iU, iL);
    addQuad(iL, iD);
    addQuad(iD, iR);

    const len = Math.sqrt(nx * nx + ny * ny + nz * nz);
    if (len > 1e-8) {
      outNormals[i * 3 + 0] = nx / len;
      outNormals[i * 3 + 1] = ny / len;
      outNormals[i * 3 + 2] = nz / len;
    } else {
      outNormals[i * 3 + 0] = 0;
      outNormals[i * 3 + 1] = 1;
      outNormals[i * 3 + 2] = 0;
    }
  }
}

/**
 * CPU Reference Substepped XPBD Sail Cloth Solver with:
 * - Unilateral (tension-only) CST 2D continuum membrane warp/weft + softer bias shear (natural wrinkling!)
 * - Intrinsic 3D broadseamed rest metric (bills symmetrically on either tack without hardcoded camberSign!)
 * - Boltrope edge constraints + 2-hop canvas bending & stiff fiberglass/wood battens
 * - Unilateral running-rigging cables (sheets, tacks, clewlines, vangs, rigid booms/gaffs)
 * - Mast / yard / bowsprit collision capsule projection
 * - Implicit Robin air added-mass + normal aero-damping stabilization (unconditionally stable at high mass ratio!)
 */
export class SailClothCPU {
  private prevPos = new Float32Array(0);
  private vel = new Float32Array(0);
  private pinTargets = new Float32Array(0);
  private vertsExt = new Float32Array(0);
  private prevAeroLocal = new Float32Array(0);
  private gridNeighbors: Int32Array<ArrayBufferLike> = new Int32Array(0);
  private flatTracks: FlattenedSparTrackNode[] = [];
  private prevCableLens = new Float32Array(0);
  private startCableLens = new Float32Array(0);
  private initPositions = new Float32Array(0);
  private cachedVertCount = 0;

  public reset(): void {
    this.cachedVertCount = 0;
    this.prevCableLens = new Float32Array(0);
    this.startCableLens = new Float32Array(0);
  }

  public initFromMesh(mesh: BuiltSailMesh): void {
    const topo = mesh.clothTopology;
    if (!topo) return;
    const V = topo.vertCount;
    this.cachedVertCount = V;
    this.prevPos = new Float32Array(mesh.positions);
    this.initPositions = new Float32Array(mesh.positions);
    this.vel = new Float32Array(V * 3);
    this.pinTargets = new Float32Array(V * 4);
    this.vertsExt = new Float32Array(V * 4);
    this.prevAeroLocal = new Float32Array(V * 3);
    this.gridNeighbors = buildClothGridNeighbors(topo);
    this.flatTracks = flattenSparTracks(topo);
    this.prevCableLens = new Float32Array(topo.cables.length);
    this.startCableLens = new Float32Array(topo.cables.length);
    for (let k = 0; k < topo.cables.length; k++) {
      this.prevCableLens[k] = topo.cables[k].restLen;
      this.startCableLens[k] = topo.cables[k].restLen;
    }
    if (!mesh.velocities || mesh.velocities.length !== V * 3) {
      mesh.velocities = new Float32Array(V * 3);
    } else {
      mesh.velocities.fill(0);
    }
  }

  public step(
    plan: VesselSailPlan,
    trim: SailTrimState,
    mesh: BuiltSailMesh,
    state: RigidBodyState,
    panelForcesWorld: Float32Array | null,
    dt: number,
    config: SailClothConfig = defaultSailClothConfig(),
  ): SailClothStepResult {
    const topo = mesh.clothTopology;
    if (!topo || topo.vertCount === 0) {
      return { totalSheetTensionN: 0, maxClothSpeed: 0, meanDisplacementM: 0, allFinite: true };
    }
    if (this.cachedVertCount !== topo.vertCount) {
      this.initFromMesh(mesh);
    }

    const V = topo.vertCount;
    const pos = mesh.positions;
    const norm = mesh.normals;
    const vel = this.vel;
    const prevPos = this.prevPos;
    const invMass = topo.invMass;
    const addedMass = topo.addedMass;
    const isPinned = topo.isPinned;

    const frameDt = Math.min(0.033, Math.max(0.001, dt));
    const substeps = Math.max(4, Math.min(16, Math.round(config.substeps)));
    const dtSub = frameDt / substeps;
    const invDtSub = 1.0 / dtSub;
    const invDtSubSq = invDtSub * invDtSub;

    // 1. Update pin targets, dynamic rigging cables, collision capsules & distributed VLM aero forces
    computePinTargets(plan, trim, topo, this.pinTargets);
    updateDynamicRiggingCables(plan, trim, topo, this.prevCableLens, frameDt, this.startCableLens);
    distributeAeroForcesToCloth(
      mesh,
      topo,
      state,
      panelForcesWorld,
      this.prevAeroLocal,
      config.aeroRelax,
      this.vertsExt,
    );

    // Local gravity & body angular velocity in hull-local frame
    const qInv = quatConjugate(state.quat);
    const gLoc = quatRotateVec3(qInv, vec3(0, 0, -GRAVITY));
    const omegaLoc = quatRotateVec3(qInv, state.omega);

    // Precompute per-substep linear slew step for pinned vertices
    for (let i = 0; i < V; i++) {
      if (isPinned[i]) {
        vel[i * 3 + 0] = (this.pinTargets[i * 4 + 0] - pos[i * 3 + 0]) / substeps;
        vel[i * 3 + 1] = (this.pinTargets[i * 4 + 1] - pos[i * 3 + 1]) / substeps;
        vel[i * 3 + 2] = (this.pinTargets[i * 4 + 2] - pos[i * 3 + 2]) / substeps;
      }
    }

    let meanFrameTension = 0;

    for (let sub = 0; sub < substeps; sub++) {
      // 2. Prediction step with anisotropic Robin air added-mass + implicit normal aero damping
      for (let i = 0; i < V; i++) {
        const o = i * 3;
        const px = pos[o], py = pos[o + 1], pz = pos[o + 2];
        prevPos[o] = px; prevPos[o + 1] = py; prevPos[o + 2] = pz;

        if (isPinned[i]) {
          pos[o] = px + vel[o];
          pos[o + 1] = py + vel[o + 1];
          pos[o + 2] = pz + vel[o + 2];
          continue;
        }

        const w = invMass[i];
        if (w <= 0) continue;
        const mCloth = 1.0 / w;
        const mNorm = mCloth + addedMass[i];

        // Local smooth normal
        const nx = norm[o], ny = norm[o + 1], nz = norm[o + 2];

        // Centrifugal + mild Coriolis inertial acceleration in rotating hull frame (clamped)
        const ox = omegaLoc.x, oy = omegaLoc.y, oz = omegaLoc.z;
        const wrx = oy * pz - oz * py;
        const wry = oz * px - ox * pz;
        const wrz = ox * py - oy * px;
        let axInert = -(oy * wrz - oz * wry);
        let ayInert = -(oz * wrx - ox * wrz);
        let azInert = -(ox * wry - oy * wrx);
        const aInertMag = Math.sqrt(axInert * axInert + ayInert * ayInert + azInert * azInert);
        if (aInertMag > 18.0) {
          const s = 18.0 / aInertMag;
          axInert *= s; ayInert *= s; azInert *= s;
        }

        const fx = mCloth * (gLoc.x + axInert) + this.vertsExt[i * 4 + 0];
        const fy = mCloth * (gLoc.y + ayInert) + this.vertsExt[i * 4 + 1];
        const fz = mCloth * (gLoc.z + azInert) + this.vertsExt[i * 4 + 2];
        const dN = this.vertsExt[i * 4 + 3];

        const vx = vel[o], vy = vel[o + 1], vz = vel[o + 2];
        const vn = vx * nx + vy * ny + vz * nz;
        const fn = fx * nx + fy * ny + fz * nz;

        const vtx = vx - vn * nx, vty = vy - vn * ny, vtz = vz - vn * nz;
        const ftx = fx - fn * nx, fty = fy - fn * ny, ftz = fz - fn * nz;

        // Implicit normal & tangential velocity prediction (unconditionally stable for any wind speed!)
        const vnNew = (vn + (dtSub / mNorm) * fn) / (1.0 + (dtSub / mNorm) * dN);
        const tDen = 1.0 + (dtSub / mCloth) * (0.08 * dN);
        const vtxNew = (vtx + (dtSub / mCloth) * ftx) / tDen;
        const vtyNew = (vty + (dtSub / mCloth) * fty) / tDen;
        const vtzNew = (vtz + (dtSub / mCloth) * ftz) / tDen;

        let nvx = vnNew * nx + vtxNew;
        let nvy = vnNew * ny + vtyNew;
        let nvz = vnNew * nz + vtzNew;
        const nSpd = Math.sqrt(nvx * nvx + nvy * nvy + nvz * nvz);
        if (nSpd > 32.0) {
          const s = 32.0 / nSpd;
          nvx *= s; nvy *= s; nvz *= s;
        }

        pos[o] = px + nvx * dtSub;
        pos[o + 1] = py + nvy * dtSub;
        pos[o + 2] = pz + nvz * dtSub;
      }

      // 3. Graph-colored Continuum CST Triangle Membrane Constraints (8 colors: tension-only warp/weft + bias shear!)
      for (let color = 0; color < 8; color++) {
        const start = topo.cstColorOffsets[color];
        const end = topo.cstColorOffsets[color + 1];
        for (let k = start; k < end; k++) {
          const tri = topo.cstTris[k];
          const i0 = tri.i0, i1 = tri.i1, i2 = tri.i2;
          const w0 = invMass[i0], w1 = invMass[i1], w2 = invMass[i2];
          if (w0 + w1 + w2 <= 0) continue;

          const o0 = i0 * 3, o1 = i1 * 3, o2 = i2 * 3;
          let x0x = pos[o0], x0y = pos[o0 + 1], x0z = pos[o0 + 2];
          let x1x = pos[o1], x1y = pos[o1 + 1], x1z = pos[o1 + 2];
          let x2x = pos[o2], x2y = pos[o2 + 1], x2z = pos[o2 + 2];

          const a1 = tri.invDm00, a2 = tri.invDm10, a0 = -(a1 + a2);
          const b1 = tri.invDm01, b2 = tri.invDm11, b0 = -(b1 + b2);
          const invAreaDt2 = invDtSubSq / Math.max(1e-5, tri.restArea);

          // 3a. Tension-only Warp stretch: C_u = ||f1|| - 1 > 0
          let d1x = x1x - x0x, d1y = x1y - x0y, d1z = x1z - x0z;
          let d2x = x2x - x0x, d2y = x2y - x0y, d2z = x2z - x0z;
          let f1x = a1 * d1x + a2 * d2x;
          let f1y = a1 * d1y + a2 * d2y;
          let f1z = a1 * d1z + a2 * d2z;
          let l1 = Math.sqrt(f1x * f1x + f1y * f1y + f1z * f1z);
          if (l1 > 1.0) {
            const alphaTilde = tri.stretchCompliance * invAreaDt2;
            const denom = w0 * a0 * a0 + w1 * a1 * a1 + w2 * a2 * a2 + alphaTilde;
            const dLam = -(l1 - 1.0) / denom;
            const invL1 = 1.0 / l1;
            const ux = f1x * invL1, uy = f1y * invL1, uz = f1z * invL1;
            const s0 = w0 * a0 * dLam, s1 = w1 * a1 * dLam, s2 = w2 * a2 * dLam;
            x0x += s0 * ux; x0y += s0 * uy; x0z += s0 * uz;
            x1x += s1 * ux; x1y += s1 * uy; x1z += s1 * uz;
            x2x += s2 * ux; x2y += s2 * uy; x2z += s2 * uz;
          }

          // 3b. Tension-only Weft stretch: C_v = ||f2|| - 1 > 0
          d1x = x1x - x0x; d1y = x1y - x0y; d1z = x1z - x0z;
          d2x = x2x - x0x; d2y = x2y - x0y; d2z = x2z - x0z;
          let f2x = b1 * d1x + b2 * d2x;
          let f2y = b1 * d1y + b2 * d2y;
          let f2z = b1 * d1z + b2 * d2z;
          let l2 = Math.sqrt(f2x * f2x + f2y * f2y + f2z * f2z);
          if (l2 > 1.0) {
            const alphaTilde = tri.stretchCompliance * invAreaDt2;
            const denom = w0 * b0 * b0 + w1 * b1 * b1 + w2 * b2 * b2 + alphaTilde;
            const dLam = -(l2 - 1.0) / denom;
            const invL2 = 1.0 / l2;
            const vx = f2x * invL2, vy = f2y * invL2, vz = f2z * invL2;
            const s0 = w0 * b0 * dLam, s1 = w1 * b1 * dLam, s2 = w2 * b2 * dLam;
            x0x += s0 * vx; x0y += s0 * vy; x0z += s0 * vz;
            x1x += s1 * vx; x1y += s1 * vy; x1z += s1 * vz;
            x2x += s2 * vx; x2y += s2 * vy; x2z += s2 * vz;
          }

          // 3c. Woven bias shear: C_s = f1 . f2 (active when triangle isn't collapsed so wrinkles fold freely)
          d1x = x1x - x0x; d1y = x1y - x0y; d1z = x1z - x0z;
          d2x = x2x - x0x; d2y = x2y - x0y; d2z = x2z - x0z;
          f1x = a1 * d1x + a2 * d2x; f1y = a1 * d1y + a2 * d2y; f1z = a1 * d1z + a2 * d2z;
          f2x = b1 * d1x + b2 * d2x; f2y = b1 * d1y + b2 * d2y; f2z = b1 * d1z + b2 * d2z;
          l1 = Math.sqrt(f1x * f1x + f1y * f1y + f1z * f1z);
          l2 = Math.sqrt(f2x * f2x + f2y * f2y + f2z * f2z);
          if (l1 > 0.65 && l2 > 0.65) {
            const cs = f1x * f2x + f1y * f2y + f1z * f2z;
            const g0x = a0 * f2x + b0 * f1x, g0y = a0 * f2y + b0 * f1y, g0z = a0 * f2z + b0 * f1z;
            const g1x = a1 * f2x + b1 * f1x, g1y = a1 * f2y + b1 * f1y, g1z = a1 * f2z + b1 * f1z;
            const g2x = a2 * f2x + b2 * f1x, g2y = a2 * f2y + b2 * f1y, g2z = a2 * f2z + b2 * f1z;
            const alphaShear = tri.shearCompliance * invAreaDt2;
            const denom =
              w0 * (g0x * g0x + g0y * g0y + g0z * g0z) +
              w1 * (g1x * g1x + g1y * g1y + g1z * g1z) +
              w2 * (g2x * g2x + g2y * g2y + g2z * g2z) +
              alphaShear;
            if (denom > 1e-10) {
              const dLam = -cs / denom;
              x0x += w0 * dLam * g0x; x0y += w0 * dLam * g0y; x0z += w0 * dLam * g0z;
              x1x += w1 * dLam * g1x; x1y += w1 * dLam * g1y; x1z += w1 * dLam * g1z;
              x2x += w2 * dLam * g2x; x2y += w2 * dLam * g2y; x2z += w2 * dLam * g2z;
            }
          }

          pos[o0] = x0x; pos[o0 + 1] = x0y; pos[o0 + 2] = x0z;
          pos[o1] = x1x; pos[o1 + 1] = x1y; pos[o1 + 2] = x1z;
          pos[o2] = x2x; pos[o2 + 1] = x2y; pos[o2 + 2] = x2z;
        }
      }

      // 4. Graph-colored Boltrope, Batten, 2-Hop Bending & Unilateral LRA Distance Constraints (6 colors)
      for (let color = 0; color < 6; color++) {
        const start = topo.distColorOffsets[color];
        const end = topo.distColorOffsets[color + 1];
        for (let k = start; k < end; k++) {
          const dc = topo.distConstraints[k];
          const w0 = invMass[dc.i0], w1 = invMass[dc.i1];
          const wSum = w0 + w1;
          if (wSum <= 0) continue;
          const o0 = dc.i0 * 3, o1 = dc.i1 * 3;
          const dx = pos[o1] - pos[o0];
          const dy = pos[o1 + 1] - pos[o0 + 1];
          const dz = pos[o1 + 2] - pos[o0 + 2];
          const len = Math.sqrt(dx * dx + dy * dy + dz * dz);
          if (len < 1e-6) continue;
          const cVal = len - dc.restLen;
          if (dc.unilateral > 0.5 && cVal <= 0) continue;
          const dLam = -cVal / (wSum + dc.compliance * invDtSubSq);
          const sc = dLam / len;
          pos[o0] -= w0 * sc * dx; pos[o0 + 1] -= w0 * sc * dy; pos[o0 + 2] -= w0 * sc * dz;
          pos[o1] += w1 * sc * dx; pos[o1 + 1] += w1 * sc * dy; pos[o1 + 2] += w1 * sc * dz;
        }
      }

      // 5. Two-Way Momentum-Conserving Spar Tracks (Newton's 3rd Law!):
      //    Transfers sail-foot & gaff-head wind loads directly into the boom clew & gaff peak!
      for (const tr of this.flatTracks) {
        const wV = invMass[tr.vertIdx];
        const wS = invMass[tr.startVert];
        const wE = invMass[tr.endVert];
        const t = tr.tFrac;
        const omT = 1.0 - t;
        const wEff = wV + omT * omT * wS + t * t * wE;
        if (wEff <= 1e-12) continue;

        const oV = tr.vertIdx * 3;
        const oS = tr.startVert * 3;
        const oE = tr.endVert * 3;
        const tx = pos[oS] + (pos[oE] - pos[oS]) * t;
        const ty = pos[oS + 1] + (pos[oE + 1] - pos[oS + 1]) * t;
        const tz = pos[oS + 2] + (pos[oE + 2] - pos[oS + 2]) * t;

        let dpx = 0, dpy = 0, dpz = 0;
        if (tr.looseMaxSag <= 1e-5) {
          dpx = tx - pos[oV];
          dpy = ty - pos[oV + 1];
          dpz = tz - pos[oV + 2];
        } else {
          const dx = pos[oV] - tx, dy = pos[oV + 1] - ty, dz = pos[oV + 2] - tz;
          const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
          if (dist > tr.looseMaxSag) {
            const k = tr.looseMaxSag / dist - 1.0;
            dpx = dx * k;
            dpy = dy * k;
            dpz = dz * k;
          }
        }
        if (dpx !== 0 || dpy !== 0 || dpz !== 0) {
          const invW = 1.0 / wEff;
          const sV = wV * invW;
          pos[oV] += dpx * sV; pos[oV + 1] += dpy * sV; pos[oV + 2] += dpz * sV;
          if (wE > 0) {
            const sE = t * wE * invW;
            pos[oE] -= dpx * sE; pos[oE + 1] -= dpy * sE; pos[oE + 2] -= dpz * sE;
          }
          if (wS > 0) {
            const sS = omT * wS * invW;
            pos[oS] -= dpx * sS; pos[oS + 1] -= dpy * sS; pos[oS + 2] -= dpz * sS;
          }
        }
      }

      // 6. Running-rigging cables (2 micro-passes per substep, with linear substep interpolation of sheet haul-in!)
      let subTension = 0;
      const subFrac = (sub + 1) / substeps;
      for (let pass = 0; pass < 2; pass++) {
        for (let cIdx = 0; cIdx < topo.cables.length; cIdx++) {
          const cable = topo.cables[cIdx];
          const w = invMass[cable.vertIdx];
          if (w <= 0) continue;
          const o = cable.vertIdx * 3;
          const dx = pos[o] - cable.anchor.x;
          const dy = pos[o + 1] - cable.anchor.y;
          const dz = pos[o + 2] - cable.anchor.z;
          const len = Math.sqrt(dx * dx + dy * dy + dz * dz);
          if (len < 1e-6) continue;
          const startL = cIdx < this.startCableLens.length ? this.startCableLens[cIdx] : cable.restLen;
          const curRestLen =
            cable.bilateral || startL <= 1e-4 ? cable.restLen : startL + (cable.restLen - startL) * subFrac;
          const cVal = len - curRestLen;
          if (!cable.bilateral && cVal <= 0) continue;
          const dLam = -cVal / (w + cable.compliance * invDtSubSq);
          const sc = (w * dLam) / len;
          pos[o] += sc * dx;
          pos[o + 1] += sc * dy;
          pos[o + 2] += sc * dz;
          if (!cable.bilateral) {
            subTension += Math.abs(dLam) * invDtSubSq;
          }
        }
      }
      meanFrameTension += subTension / substeps;

      // 7. Mast / Yard / Bowsprit Capsule Collision Projection + Velocity Update
      const caps: RigCapsule[] = config.enableCollisions ? topo.capsules : [];
      const damp = config.rayleighDamp;
      for (let i = 0; i < V; i++) {
        if (isPinned[i]) continue;
        const o = i * 3;
        let px = pos[o], py = pos[o + 1], pz = pos[o + 2];

        for (let c = 0; c < caps.length; c++) {
          const cap = caps[c];
          const abx = cap.p1.x - cap.p0.x;
          const aby = cap.p1.y - cap.p0.y;
          const abz = cap.p1.z - cap.p0.z;
          const abLenSq = abx * abx + aby * aby + abz * abz;
          if (abLenSq < 1e-8) continue;
          const apx = px - cap.p0.x, apy = py - cap.p0.y, apz = pz - cap.p0.z;
          const t = Math.max(0, Math.min(1, (apx * abx + apy * aby + apz * abz) / abLenSq));
          const qx = cap.p0.x + abx * t;
          const qy = cap.p0.y + aby * t;
          const qz = cap.p0.z + abz * t;
          const rx = px - qx, ry = py - qy, rz = pz - qz;
          const dSq = rx * rx + ry * ry + rz * rz;
          const r2 = cap.radius * cap.radius;
          if (dSq < r2) {
            const d = Math.sqrt(dSq);
            if (d > 1e-6) {
              const push = cap.radius / d;
              px = qx + rx * push;
              py = qy + ry * push;
              pz = qz + rz * push;
            } else {
              px = qx + cap.radius;
            }
          }
        }

        pos[o] = px; pos[o + 1] = py; pos[o + 2] = pz;
        vel[o] = (px - prevPos[o]) * invDtSub * damp;
        vel[o + 1] = (py - prevPos[o + 1]) * invDtSub * damp;
        vel[o + 2] = (pz - prevPos[o + 2]) * invDtSub * damp;
      }
    }

    // 8. Finalize pinned targets, export live cloth velocities to mesh, and recompute smooth normals
    let maxSpd = 0;
    let dispAcc = 0;
    let allFinite = true;
    const outVel = mesh.velocities!;

    for (let i = 0; i < V; i++) {
      const o = i * 3;
      if (isPinned[i]) {
        const tx = this.pinTargets[i * 4 + 0];
        const ty = this.pinTargets[i * 4 + 1];
        const tz = this.pinTargets[i * 4 + 2];
        outVel[o] = (tx - prevPos[o]) * invDtSub;
        outVel[o + 1] = (ty - prevPos[o + 1]) * invDtSub;
        outVel[o + 2] = (tz - prevPos[o + 2]) * invDtSub;
        pos[o] = tx; pos[o + 1] = ty; pos[o + 2] = tz;
      } else {
        if (!Number.isFinite(pos[o]) || !Number.isFinite(pos[o + 1]) || !Number.isFinite(pos[o + 2])) {
          allFinite = false;
          pos[o] = this.initPositions[o];
          pos[o + 1] = this.initPositions[o + 1];
          pos[o + 2] = this.initPositions[o + 2];
          vel[o] = 0; vel[o + 1] = 0; vel[o + 2] = 0;
        }
        outVel[o] = vel[o];
        outVel[o + 1] = vel[o + 1];
        outVel[o + 2] = vel[o + 2];
        const spd = Math.sqrt(vel[o] * vel[o] + vel[o + 1] * vel[o + 1] + vel[o + 2] * vel[o + 2]);
        if (spd > maxSpd) maxSpd = spd;
        const dpx = pos[o] - this.initPositions[o];
        const dpy = pos[o + 1] - this.initPositions[o + 1];
        const dpz = pos[o + 2] - this.initPositions[o + 2];
        dispAcc += Math.sqrt(dpx * dpx + dpy * dpy + dpz * dpz);
      }
    }

    computeClothNormalsFromNeighbors(pos, this.gridNeighbors, V, norm);
    void recomputeSailMeshNormals;

    return {
      totalSheetTensionN: meanFrameTension,
      maxClothSpeed: maxSpd,
      meanDisplacementM: V > 0 ? dispAcc / V : 0,
      allFinite,
    };
  }
}
