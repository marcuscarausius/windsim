import { describe, expect, it } from 'vitest';
import {
  CELL_GEOM_FLOATS,
  EDGE_GEOM_FLOATS,
  buildCubedSphereGrid,
  parallelTransport,
} from '../src/weather/cubedSphere';
import {
  DIAG2D_FLOATS,
  NwpCpuSolver,
  STATE3D_FLOATS,
  SURF2D_FLOATS,
  levelPressureGeometry,
} from '../src/weather/nwpCpu';
import {
  KAPPA,
  NUM_LEVELS,
  P_REF,
  R_DRY,
  T_REF,
  computeSunDirection,
  createDefaultPlanetParams,
} from '../src/weather/planetConfig';
import {
  generatePlanetSurface,
  setSyntheticTopography,
} from '../src/weather/planetGenerator';

describe('Cubed-Sphere Finite-Volume Grid Geometry', () => {
  it('conserves exact spherical surface area and exact edge reciprocity across all 6 faces', () => {
    const R = 6_371_000;
    const grid = buildCubedSphereGrid(16, R);

    let totalArea = 0;
    for (let c = 0; c < grid.numCells; c++) {
      totalArea += grid.areaM2[c];
    }
    const exactArea = 4.0 * Math.PI * R * R;
    expect(Math.abs(totalArea - exactArea) / exactArea).toBeLessThan(1e-6);

    for (let c = 0; c < grid.numCells; c++) {
      for (let d = 0; d < 4; d++) {
        const nb = grid.neighborIdx[c * 4 + d];
        const rdir = grid.neighborRevDir[c * 4 + d];
        expect(grid.neighborIdx[nb * 4 + rdir]).toBe(c);

        const e1 = (c * 4 + d) * EDGE_GEOM_FLOATS;
        const e2 = (nb * 4 + rdir) * EDGE_GEOM_FLOATS;

        expect(Math.abs(grid.edgeGeom[e1 + 3] - grid.edgeGeom[e2 + 3]) / grid.edgeGeom[e1 + 3]).toBeLessThan(1e-5);
        expect(Math.abs(grid.edgeGeom[e1 + 7] - grid.edgeGeom[e2 + 7]) / grid.edgeGeom[e1 + 7]).toBeLessThan(1e-5);
        expect(Math.abs(grid.edgeGeom[e1 + 0] + grid.edgeGeom[e2 + 0])).toBeLessThan(1e-5);
        expect(Math.abs(grid.edgeGeom[e1 + 1] + grid.edgeGeom[e2 + 1])).toBeLessThan(1e-5);
        expect(Math.abs(grid.edgeGeom[e1 + 2] + grid.edgeGeom[e2 + 2])).toBeLessThan(1e-5);
      }
    }
  });

  it('computes accurate 2nd-order WLS surface gradients and norm-preserving parallel transport', () => {
    const R = 6_371_000;
    const grid = buildCubedSphereGrid(16, R);

    const vals = new Float64Array(grid.numCells);
    for (let c = 0; c < grid.numCells; c++) {
      vals[c] = R * grid.cellGeom[c * CELL_GEOM_FLOATS + 2];
    }

    let maxErr = 0;
    for (let c = 0; c < grid.numCells; c++) {
      const base = c * CELL_GEOM_FLOATS;
      const rx = grid.cellGeom[base + 0];
      const ry = grid.cellGeom[base + 1];
      const rz = grid.cellGeom[base + 2];

      let gx = 0; let gy = 0; let gz = 0;
      for (let d = 0; d < 4; d++) {
        const nb = grid.neighborIdx[c * 4 + d];
        const diff = vals[nb] - vals[c];
        gx += grid.cellGeom[base + 16 + d * 4 + 0] * diff;
        gy += grid.cellGeom[base + 16 + d * 4 + 1] * diff;
        gz += grid.cellGeom[base + 16 + d * 4 + 2] * diff;
      }

      const err = Math.hypot(gx - -rz * rx, gy - -rz * ry, gz - (1.0 - rz * rz));
      if (err > maxErr) maxErr = err;
    }
    expect(maxErr).toBeLessThan(0.015);

    const rA = [1, 0, 0];
    const rB = [Math.SQRT1_2, Math.SQRT1_2, 0];
    const vA = [0, 3.0, -4.0];
    const [vx, vy, vz] = parallelTransport(vA[0], vA[1], vA[2], rA[0], rA[1], rA[2], rB[0], rB[1], rB[2]);
    expect(Math.hypot(vx, vy, vz)).toBeCloseTo(5.0, 10);
    expect(vx * rB[0] + vy * rB[1] + vz * rB[2]).toBeCloseTo(0.0, 10);
  });
});

describe('Hydrostatic Primitive Equations Dynamical Core', () => {
  it('preserves exact lake-at-rest over a steep 3,500 m mountain and conserves dry mass', () => {
    const params = createDefaultPlanetParams(42);
    const grid = buildCubedSphereGrid(16, params.radiusM);

    setSyntheticTopography(grid, (_rx, _ry, _rz, lat, lon) => {
      const dLat = lat - Math.PI / 6;
      const dLon = lon - Math.PI / 4;
      const elevM = 3500.0 * Math.exp(-(dLat * dLat + dLon * dLon) / (0.28 * 0.28));
      return { elevM, landFrac: elevM > 50 ? 1 : 0 };
    });

    const solver = new NwpCpuSolver(grid, params, {
      enablePhysics: false,
      enableHyperdiff: true,
    });
    solver.initIsothermalRest(288.0);
    const mass0 = solver.computeSummary().totalMassKg;

    solver.stepMany(20);
    const summary = solver.computeSummary();

    expect(summary.hasNonFinite).toBe(false);
    expect(summary.maxWind10Kt).toBeLessThan(0.01);
    expect(Math.abs(summary.totalMassKg - mass0) / mass0).toBeLessThan(1e-6);
  });

  it('holds balanced 3D solid-body rotation (Williamson Test Case 2) with exact mass conservation', () => {
    const params = createDefaultPlanetParams(1);
    const grid = buildCubedSphereGrid(16, params.radiusM);
    const solver = new NwpCpuSolver(grid, params, { enablePhysics: false, enableHyperdiff: false });

    const u0 = 30.0;
    const omega = (2 * Math.PI) / params.dayLengthSec;
    const phiCoeff = params.radiusM * omega * u0 + 0.5 * u0 * u0;

    for (let c = 0; c < grid.numCells; c++) {
      const b = c * CELL_GEOM_FLOATS;
      const ex = grid.cellGeom[b + 4];
      const ey = grid.cellGeom[b + 5];
      const ez = grid.cellGeom[b + 6];
      const sinLat = grid.cellGeom[b + 7];
      const cosLat = Math.sqrt(Math.max(0, 1 - sinLat * sinLat));
      const ps = P_REF * Math.exp((-phiCoeff * sinLat * sinLat) / (R_DRY * T_REF));
      solver.surf2d[c * SURF2D_FLOATS + 0] = ps;
      solver.surf2d[c * SURF2D_FLOATS + 1] = T_REF;
      const u = u0 * cosLat;
      for (let k = 0; k < NUM_LEVELS; k++) {
        const { pMid } = levelPressureGeometry(ps, k);
        const i = (c * NUM_LEVELS + k) * STATE3D_FLOATS;
        solver.state3d[i + 0] = u * ex;
        solver.state3d[i + 1] = u * ey;
        solver.state3d[i + 2] = u * ez;
        solver.state3d[i + 3] = T_REF * Math.pow(P_REF / pMid, KAPPA);
        solver.state3d[i + 4] = 0;
      }
    }
    solver.computeHydrostatic(0);
    solver.updateDiagnostics();
    const mass0 = solver.computeSummary().totalMassKg;

    // Integrate 1 full planetary day
    const stepsPerDay = Math.round(86400 / solver.dtDyn);
    solver.stepMany(stepsPerDay);
    const summary = solver.computeSummary();

    let eqU = 0;
    let eqN = 0;
    for (let c = 0; c < grid.numCells; c++) {
      const b = c * CELL_GEOM_FLOATS;
      if (Math.abs(grid.cellGeom[b + 7]) < 0.2) {
        const i = (c * NUM_LEVELS + 4) * STATE3D_FLOATS;
        eqU +=
          solver.state3d[i] * grid.cellGeom[b + 4] +
          solver.state3d[i + 1] * grid.cellGeom[b + 5] +
          solver.state3d[i + 2] * grid.cellGeom[b + 6];
        eqN++;
      }
    }
    expect(summary.hasNonFinite).toBe(false);
    expect(Math.abs(summary.totalMassKg - mass0) / mass0).toBeLessThan(1e-6);
    expect(eqU / eqN).toBeGreaterThan(29.0);
    expect(eqU / eqN).toBeLessThan(30.5);
  }, 30000);
});

describe('Full Moist NWP Physics: Trade Winds, Seasonal ITCZ, Diurnal Cycle & CAPE', () => {
  it('conserves mass, keeps moisture non-negative, and produces trades, CAPE storms, diurnal land swing, and seasonal ITCZ shift', () => {
    const grid = buildCubedSphereGrid(16, 6_371_000);

    // Verify default planet params target 95% ocean coverage
    const defaultParams = createDefaultPlanetParams(1337);
    expect(defaultParams.oceanFraction).toBeCloseTo(0.95, 5);
    const defaultSurface = generatePlanetSurface(grid, defaultParams);
    expect(Math.abs(defaultSurface.actualOceanFraction - 0.95)).toBeLessThan(0.03);

    // Run 1: Northern Summer (doy ~ 22.5 -> decl = +23.4 deg) on a continental world
    // (68% ocean ensures broad land coverage across both sunlit and night hemispheres)
    const paramsNH = createDefaultPlanetParams(1337);
    paramsNH.oceanFraction = 0.68;
    paramsNH.initialDayOfYear = 20;
    paramsNH.diurnalCycle = true;
    const surface = generatePlanetSurface(grid, paramsNH);
    expect(Math.abs(surface.actualOceanFraction - paramsNH.oceanFraction)).toBeLessThan(0.03);

    const solverNH = new NwpCpuSolver(grid, paramsNH, {
      enablePhysics: true,
      enableHyperdiff: true,
    });
    const mass0 = solverNH.computeSummary().totalMassKg;
    const stepsPerDay = Math.round(86400 / solverNH.dtDyn);
    solverNH.stepMany(stepsPerDay * 3);
    const sumNH = solverNH.computeSummary();

    expect(sumNH.hasNonFinite).toBe(false);
    expect(Math.abs(sumNH.totalMassKg - mass0) / mass0).toBeLessThan(1e-5);

    let minQ = Infinity;
    for (let c = 0; c < grid.numCells; c++) {
      for (let k = 0; k < NUM_LEVELS; k++) {
        const q = solverNH.state3d[(c * NUM_LEVELS + k) * STATE3D_FLOATS + 4];
        if (q < minQ) minQ = q;
      }
    }
    expect(minQ).toBeGreaterThanOrEqual(0.0);
    expect(sumNH.meanTemp2mC).toBeGreaterThan(4.0);
    expect(sumNH.meanTemp2mC).toBeLessThan(24.0);
    expect(sumNH.meanTradeU10Ms).toBeLessThan(-0.5);
    expect(sumNH.maxCape).toBeGreaterThan(250.0);

    let maxStorm = 0;
    for (let c = 0; c < grid.numCells; c++) {
      const st = solverNH.diag2d[c * DIAG2D_FLOATS + 6];
      if (st > maxStorm) maxStorm = st;
    }
    expect(maxStorm).toBeGreaterThan(0.2);

    // Verify 24h diurnal land heating contrast (sunlit land warmer than night land)
    const sun = computeSunDirection(solverNH.simTimeSec, solverNH.params);
    let dayLand = 0; let dayN = 0;
    let nightLand = 0; let nightN = 0;
    for (let c = 0; c < grid.numCells; c++) {
      const b = c * CELL_GEOM_FLOATS;
      if (grid.cellGeom[b + 13] < 0.5 || Math.abs(grid.latRad[c]) > 0.75) continue;
      const cosZ =
        grid.cellGeom[b + 0] * sun.sunX +
        grid.cellGeom[b + 1] * sun.sunY +
        grid.cellGeom[b + 2] * sun.sunZ;
      const Ts = solverNH.surf2d[c * SURF2D_FLOATS + 1];
      if (cosZ > 0.45) { dayLand += Ts; dayN++; }
      else if (cosZ <= 0.0) { nightLand += Ts; nightN++; }
    }
    if (dayN > 0 && nightN > 0) {
      expect(dayLand / dayN - nightLand / nightN).toBeGreaterThan(1.5);
    }

    // Run 2: Southern Summer (doy ~ 67.5 -> decl = -23.4 deg) on same planet
    const paramsSH = createDefaultPlanetParams(1337);
    paramsSH.oceanFraction = 0.68;
    paramsSH.initialDayOfYear = 65;
    paramsSH.diurnalCycle = true;
    const solverSH = new NwpCpuSolver(grid, paramsSH, {
      enablePhysics: true,
      enableHyperdiff: true,
    });
    solverSH.stepMany(stepsPerDay * 3);
    const sumSH = solverSH.computeSummary();
    expect(sumSH.hasNonFinite).toBe(false);
    // Northern Summer ITCZ sits clearly north of Southern Summer ITCZ!
    expect(sumNH.itczLatDeg - sumSH.itczLatDeg).toBeGreaterThan(4.0);
  }, 150000);
});
