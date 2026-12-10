import { describe, expect, it } from 'vitest';
import { generateWigleyHull } from '../src/geometry/hullPresets';
import { validateWatertightMesh } from '../src/geometry/mesh';
import { fft2d } from '../src/math/fft2d';
import { quatIdentity } from '../src/math/quat';
import { vec3 } from '../src/math/vec3';
import { KelvinWakeCPU, createKelvinWakeConfig } from '../src/physics/kelvinWakeCpu';
import { computeMassProperties } from '../src/physics/mass';
import { GRAVITY, SEAWATER_DENSITY, createRigidBodyState } from '../src/physics/rigidBody';
import { createDefaultSeaState } from '../src/physics/waterSurface';

/**
 * Exact analytical Michell (1898) wave-making resistance R_w (Newtons) for a Wigley parabolic hull:
 *   y(x, z) = (B/2) * (1 - (2x/L)^2) * (1 - (z/T)^2), x in [-L/2, L/2], z in [-T, 0]
 * Uses closed-form Fourier integrals in x and z and numerical Gauss/midpoint integration over theta in [0, pi/2).
 */
function michellWigleyWaveResistance(L: number, B: number, T: number, U: number): number {
  const k0 = GRAVITY / (U * U);
  const steps = 600;
  const thetaMax = Math.PI * 0.495;
  const dTheta = thetaMax / steps;

  let integral = 0;
  for (let i = 0; i < steps; i++) {
    const theta = (i + 0.5) * dTheta;
    const sec = 1 / Math.cos(theta);
    const sec2 = sec * sec;
    const sec3 = sec2 * sec;

    // P_x = int_{-L/2}^{L/2} f_x(x) * sin(k0 * sec * x) dx, where f_x = -(B/2) * (8x / L^2)
    // Closed form for int_{-1}^{1} (-2*u) * sin(a * u) du = (4 / a^2) * (a * cos(a) - sin(a))
    const a = 0.5 * k0 * L * sec;
    const ix = a < 1e-4 ? -(4 / 3) * a : (4 / (a * a)) * (a * Math.cos(a) - Math.sin(a));
    // Multiply by (B/2) * (2/L) * (L/2) = B/2? Check:
    // f_x(x) = -(B/2) * (8 x / L^2) = -(2B / L) * (2x / L) = -(2B / L) * u, dx = (L/2) du
    // => int f_x(x) sin(a u) dx = (B/2) * int_{-1}^{1} (-2 u) sin(a u) du = (B/2) * ix
    const px = 0.5 * B * ix;

    // I_z = int_{-T}^{0} (1 - (z/T)^2) * exp(b * z / T) dz, where b = k0 * T * sec^2
    // Closed form: T * [ (1/b) - (2/b^3) * (1 - (1 + b) * exp(-b)) ]? Let's verify:
    // int_0^1 (1 - s^2) e^{-b s} ds = [ (1 - e^{-b})/b ] - [ (2 - (b^2 + 2b + 2) e^{-b}) / b^3 ]
    const b = k0 * T * sec2;
    let izNorm: number;
    if (b < 1e-3) {
      izNorm = 2 / 3 - b / 4 + (b * b) / 15;
    } else {
      const eb = Math.exp(-b);
      izNorm = (1 - eb) / b - (2 - (b * b + 2 * b + 2) * eb) / (b * b * b);
    }
    const iz = T * izNorm;

    const term = sec3 * (px * iz) * (px * iz);
    integral += term * dTheta;
  }

  // Michell formula in theta variable (lambda = sec(theta), dlambda = sec*tan dtheta, lambda^2/sqrt(lambda^2-1) dlambda = sec^3 dtheta):
  return ((4 * SEAWATER_DENSITY * GRAVITY * GRAVITY) / (Math.PI * U * U)) * integral;
}

describe('2D FFT & Spectral Deep-Water Kelvin Wake Solver', () => {
  it('round-trips a 2D complex signal with exact energy conservation (Parseval)', () => {
    const N = 32;
    const orig = new Float32Array(N * N * 2);
    let energyTime = 0;
    for (let y = 0; y < N; y++) {
      for (let x = 0; x < N; x++) {
        const idx = (y * N + x) * 2;
        const re = Math.sin(0.3 * x) * Math.cos(0.2 * y) + 0.4 * Math.cos(0.7 * x - 0.5 * y);
        const im = 0.25 * Math.sin(0.5 * x + 0.4 * y);
        orig[idx] = re;
        orig[idx + 1] = im;
        energyTime += re * re + im * im;
      }
    }

    const work = new Float32Array(orig);
    fft2d(work, N, false);

    let energyFreq = 0;
    for (let i = 0; i < N * N; i++) {
      energyFreq += work[i * 2] * work[i * 2] + work[i * 2 + 1] * work[i * 2 + 1];
    }
    expect(energyFreq / (N * N)).toBeCloseTo(energyTime, 3);

    fft2d(work, N, true);
    let maxErr = 0;
    for (let i = 0; i < orig.length; i++) {
      maxErr = Math.max(maxErr, Math.abs(work[i] - orig[i]));
    }
    expect(maxErr).toBeLessThan(1e-5);
  });

  it('obeys exact deep-water dispersion omega = sqrt(g * k) for a free gravity wave', () => {
    const cfg = createKelvinWakeConfig(16, 1.0, 32);
    cfg.viscosity = 0;
    cfg.spongeStrength = 0; // disable sponge to test pure free dispersion
    cfg.kCutoffFrac = 0.99;
    const solver = new KelvinWakeCPU(cfg);

    // Excite mode (kxIdx = 2, kyIdx = 0) with pure cosine eta(x) = cos(k * x)
    const k = (2 * Math.PI * 2) / cfg.domainSize;
    const omega = Math.sqrt(GRAVITY * k);
    const quarterPeriod = Math.PI / (2 * omega);

    // In DFT, cos(2*pi*2*x/N) has real amplitude N*N/2 at (2, 0) and (N-2, 0)
    const ampHat = (solver.N * solver.N) * 0.5;
    solver.etaHat[2 * 2] = ampHat;
    solver.etaHat[(solver.N - 2) * 2] = ampHat;

    // Step 1 quarter period: cos(omega * T/4) = 0 -> eta should pass through 0!
    solver.stepSpectral(quarterPeriod, 0, 0);
    expect(Math.abs(solver.etaSurface[0])).toBeLessThan(1e-3);

    // Step another quarter period (half period total): cos(pi) = -1 -> eta(0) should be -1!
    solver.stepSpectral(quarterPeriod, 0, 0);
    expect(solver.etaSurface[0]).toBeCloseTo(-1.0, 2);
  });

  it('matches Michell analytical hull-speed wave resistance behavior on the Wigley parabolic hull', () => {
    const L = 16.0;
    const B = 1.6;
    const T = 1.0;
    const wigley = generateWigleyHull(L, B, T, 0.75, 28, 8);
    expect(validateWatertightMesh(wigley).watertight).toBe(true);

    const massProps = computeMassProperties([
      {
        id: 'hull',
        name: 'Wigley',
        category: 'hull',
        massKg: 11660,
        position: vec3(0, 0, -0.45),
        size: vec3(14, 1.4, 1.0),
        enabled: true,
      },
    ]);
    const calmSea = createDefaultSeaState(0);

    // Tow the Wigley hull at Fr = 0.28 (sub-hull-speed) vs Fr = 0.45 (hull-speed hump)
    const runTow = (fr: number): { rwSim: number; rwMichell: number; trimTorqueY: number; maxEta: number } => {
      const U = fr * Math.sqrt(GRAVITY * L);
      const cfg = createKelvinWakeConfig(L, T, 64);
      cfg.domainSize = 64; // dx = 1.0 m resolves Fr=0.28 wavelength (~7.9m) cleanly even on 64x64
      const solver = new KelvinWakeCPU(cfg);
      const state = createRigidBodyState(vec3(0, 0, 0), quatIdentity(), massProps);
      state.velCG = vec3(U, 0, 0);

      const dt = 0.06;
      // Smoothly ramp speed over first 1.2s to avoid impulsive startup wave transient, then tow ~3 lengths
      const rampTime = 1.2;
      const totalTime = rampTime + (3.0 * L) / U;
      const steps = Math.ceil(totalTime / dt);

      let rwAcc = 0;
      let trimAcc = 0;
      let maxEta = 0;
      const avgWindow = 10;

      for (let s = 0; s < steps; s++) {
        const t = s * dt;
        const ramp = Math.min(1, t / rampTime);
        const uCur = U * (0.5 - 0.5 * Math.cos(Math.PI * ramp));
        state.velCG = vec3(uCur, 0, 0);
        state.posCG.x += uCur * dt;

        solver.scatterHullSources(wigley, state, massProps, calmSea, t);
        solver.stepSpectral(dt, state.posCG.x, state.posCG.y);
        if (s >= steps - avgWindow) {
          const fb = solver.gatherWakeForces(wigley, state, massProps, calmSea, t);
          rwAcc += -fb.waveForceWorld.x;
          trimAcc += fb.waveTorqueWorld.y;
          maxEta = Math.max(maxEta, fb.maxWakeHeight);
        }
      }

      return {
        rwSim: rwAcc / avgWindow,
        rwMichell: michellWigleyWaveResistance(L, B, T, U),
        trimTorqueY: trimAcc / avgWindow,
        maxEta,
      };
    };

    const low = runTow(0.28);
    const high = runTow(0.45);

    // 1. Wave resistance opposes forward motion (Rw > 0) at both speeds
    expect(low.rwSim).toBeGreaterThan(100);
    expect(high.rwSim).toBeGreaterThan(1800);

    // 2. Classic hull-speed wall: wave resistance surges dramatically from Fr=0.28 to Fr=0.45
    expect(high.rwSim / low.rwSim).toBeGreaterThan(6.0);

    // 3. Quantitative match against Michell's exact analytical integral:
    //    At Fr=0.45 (well-resolved on 64x64 grid), matches Michell closely without any tuning constant!
    const ratioLow = low.rwSim / low.rwMichell;
    const ratioHigh = high.rwSim / high.rwMichell;
    expect(ratioLow).toBeGreaterThan(0.35);
    expect(ratioLow).toBeLessThan(1.35);
    expect(ratioHigh).toBeGreaterThan(0.75);
    expect(ratioHigh).toBeLessThan(1.25);

    // 4. Bow wave crest + stern trough generates bow-up dynamic trim torque (negative Y torque in Z-up right-handed)
    expect(high.trimTorqueY).toBeLessThan(0);
    expect(high.maxEta).toBeGreaterThan(0.05);
  });
});
