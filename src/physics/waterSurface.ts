import { Vec3, vec3 } from '../math/vec3';
import { GRAVITY } from './rigidBody';

export interface WaveComponent {
  /** Normalized propagation direction X */
  dirX: number;
  /** Normalized propagation direction Y */
  dirY: number;
  /** Wave amplitude A (m) */
  amplitude: number;
  /** Wavelength lambda (m) */
  wavelength: number;
  /** Phase offset (rad) */
  phase: number;
}

export interface SeaStateConfig {
  /** Scale multiplier on wave amplitudes (0 = flat calm water, 1 = full preset swell) */
  waveScale: number;
  waves: WaveComponent[];
}

export function createDefaultSeaState(waveScale = 0.0): SeaStateConfig {
  const mk = (deg: number, amplitude: number, wavelength: number, phase: number): WaveComponent => {
    const r = (deg * Math.PI) / 180;
    return { dirX: Math.cos(r), dirY: Math.sin(r), amplitude, wavelength, phase };
  };
  return {
    waveScale,
    // 4 directional deep-water swell components (matches WGSL uniform array size = 4)
    waves: [
      mk(65, 0.55, 42.0, 0.0),
      mk(105, 0.30, 24.0, 1.3),
      mk(30, 0.18, 15.0, 2.7),
      mk(145, 0.10, 9.5, 4.1),
    ],
  };
}

/**
 * Evaluate water surface height eta(x, y, t) using deep-water linear dispersion omega = sqrt(g * k).
 * Mirrors the exact WGSL function in hydrostatics.wgsl and shaders.wgsl.
 */
export function evalWaterHeight(x: number, y: number, time: number, sea: SeaStateConfig): number {
  if (sea.waveScale <= 1e-6) return 0;
  let eta = 0;
  for (let i = 0; i < sea.waves.length; i++) {
    const w = sea.waves[i];
    const amp = w.amplitude * sea.waveScale;
    if (amp <= 1e-6) continue;
    const k = (2 * Math.PI) / w.wavelength;
    const omega = Math.sqrt(GRAVITY * k);
    const theta = k * (w.dirX * x + w.dirY * y) - omega * time + w.phase;
    eta += amp * Math.cos(theta);
  }
  return eta;
}

/**
 * Evaluate surface orbital water velocity (m/s) for wave-induced damping/surge.
 */
export function evalWaterVelocity(x: number, y: number, time: number, sea: SeaStateConfig): Vec3 {
  if (sea.waveScale <= 1e-6) return vec3(0, 0, 0);
  let vx = 0;
  let vy = 0;
  let vz = 0;
  for (let i = 0; i < sea.waves.length; i++) {
    const w = sea.waves[i];
    const amp = w.amplitude * sea.waveScale;
    if (amp <= 1e-6) continue;
    const k = (2 * Math.PI) / w.wavelength;
    const omega = Math.sqrt(GRAVITY * k);
    const theta = k * (w.dirX * x + w.dirY * y) - omega * time + w.phase;
    const c = Math.cos(theta);
    const s = Math.sin(theta);
    const aw = amp * omega;
    vx += aw * w.dirX * c;
    vy += aw * w.dirY * c;
    vz += aw * s;
  }
  return vec3(vx, vy, vz);
}

/**
 * Pack 4 wave components into 8 vec4<f32> (32 floats) for WGSL uniform buffers:
 * For each wave i:
 *   vec4[2*i + 0] = (dirX, dirY, ampScaled, k)
 *   vec4[2*i + 1] = (omega, phase, 0, 0)
 */
export function packWavesToFloat32(sea: SeaStateConfig, out = new Float32Array(32)): Float32Array {
  out.fill(0);
  const count = Math.min(4, sea.waves.length);
  for (let i = 0; i < count; i++) {
    const w = sea.waves[i];
    const amp = w.amplitude * sea.waveScale;
    const k = (2 * Math.PI) / w.wavelength;
    const omega = Math.sqrt(GRAVITY * k);
    out[i * 8 + 0] = w.dirX;
    out[i * 8 + 1] = w.dirY;
    out[i * 8 + 2] = amp;
    out[i * 8 + 3] = k;
    out[i * 8 + 4] = omega;
    out[i * 8 + 5] = w.phase;
    out[i * 8 + 6] = 0;
    out[i * 8 + 7] = 0;
  }
  return out;
}
