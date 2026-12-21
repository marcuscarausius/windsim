/**
 * Zero-dependency HTTP/1.1 client for WindSim's authoritative Native C++ Weather Server
 * (`windsim_weather_server`), supporting live status monitoring, "WSGO" geography sync,
 * compact 384 KB "WSOS" Owner God-View slab streaming, lossless "WSCK" checkpoint
 * push/pull (warm-start from local WGSL -> cloud AVX2!), and remote simulation controls.
 */

import { CubedSphereGrid } from './cubedSphere';
import {
  DecodedOwnerSlabMeta,
  StaticGeographyPlanes,
  computeCrc32,
  decodeOwnerGlobalSlabIntoRenderBuffers,
} from './nwpCheckpoint';
import { GlobalDiagnosticsSummary } from './nwpCpu';
import { PlanetParams } from './planetConfig';

export type RemoteServerRole = 'admin' | 'viewer';

export interface RemoteServerInfo {
  target: string;
  role?: RemoteServerRole;
  threads: number;
  uptimeSec: number;
  worldVersion: number;
  paused: boolean;
  targetSpeedRt: number;
  msPerStep: number;
  stepsPerSec: number;
  effectiveRt: number;
  persistentRamMb: number;
}

export interface RemoteWorldInfo {
  gridN: number;
  numCells: number;
  dtDyn: number;
  simTimeSec: number;
  stepCount: number;
  params: PlanetParams;
}

export interface RemoteServerStatus {
  ok: boolean;
  server: RemoteServerInfo;
  world: RemoteWorldInfo;
  summary: GlobalDiagnosticsSummary;
}

export interface RemoteGeographyData {
  gridN: number;
  numCells: number;
  worldVersion: number;
  seed: number;
  geo: StaticGeographyPlanes;
}

export interface RemoteControlCommand {
  paused?: boolean;
  speedRt?: number;
  step?: number;
  save?: boolean;
  reset?: boolean;
}

const WSGO_HEADER_BYTES = 32;

/** Decode a "WSGO" v1 static geography packet from GET /api/geography. */
export function decodeWsgoGeography(bytes: Uint8Array): RemoteGeographyData {
  if (bytes.byteLength < WSGO_HEADER_BYTES) {
    throw new Error('WSGO geography packet too small.');
  }
  if (bytes[0] !== 0x57 || bytes[1] !== 0x53 || bytes[2] !== 0x47 || bytes[3] !== 0x4f) {
    throw new Error('Invalid "WSGO" geography magic.');
  }
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (dv.getUint32(4, true) !== 1) {
    throw new Error('Unsupported "WSGO" geography version.');
  }
  const gridN = dv.getInt32(8, true);
  const numCells = dv.getInt32(12, true);
  const verLo = dv.getUint32(16, true);
  const verHi = dv.getUint32(20, true);
  const worldVersion = verHi * 4294967296 + verLo;
  const seed = dv.getUint32(24, true);
  const expectedCrc = dv.getUint32(28, true);

  const bodyBytes = numCells * 5 * 4;
  if (numCells <= 0 || bytes.byteLength < WSGO_HEADER_BYTES + bodyBytes) {
    throw new Error('Truncated "WSGO" geography payload.');
  }
  const actualCrc = computeCrc32(bytes, WSGO_HEADER_BYTES, bodyBytes);
  if (actualCrc !== expectedCrc) {
    throw new Error('WSGO geography CRC32 checksum mismatch.');
  }

  let floats: Float32Array;
  if ((bytes.byteOffset + WSGO_HEADER_BYTES) % 4 === 0) {
    floats = new Float32Array(bytes.buffer, bytes.byteOffset + WSGO_HEADER_BYTES, numCells * 5);
  } else {
    const copy = new Uint8Array(bodyBytes);
    copy.set(bytes.subarray(WSGO_HEADER_BYTES, WSGO_HEADER_BYTES + bodyBytes));
    floats = new Float32Array(copy.buffer);
  }

  return {
    gridN,
    numCells,
    worldVersion,
    seed,
    geo: {
      elevM: Float32Array.from(floats.subarray(0, numCells)),
      landFrac: Float32Array.from(floats.subarray(numCells, numCells * 2)),
      albedoBase: Float32Array.from(floats.subarray(numCells * 2, numCells * 3)),
      roughnessZ0: Float32Array.from(floats.subarray(numCells * 3, numCells * 4)),
      visualElevM: Float32Array.from(floats.subarray(numCells * 4, numCells * 5)),
    },
  };
}

export class RemoteWeatherClient {
  public readonly baseUrl: string;
  private readonly token: string;

  constructor(baseUrl: string, token = '') {
    this.baseUrl = baseUrl.trim().replace(/\/+$/, '');
    this.token = token.trim();
  }

  private authHeaders(extra?: Record<string, string>): Record<string, string> {
    const h: Record<string, string> = { ...(extra ?? {}) };
    if (this.token) {
      h['Authorization'] = `Bearer ${this.token}`;
    }
    return h;
  }

  private async checkedFetch(path: string, init?: RequestInit): Promise<Response> {
    const resp = await fetch(`${this.baseUrl}${path}`, {
      ...init,
      headers: this.authHeaders(init?.headers as Record<string, string> | undefined),
    });
    if (!resp.ok) {
      let detail = `${resp.status} ${resp.statusText}`;
      try {
        const txt = await resp.text();
        if (txt) detail += `: ${txt.slice(0, 180)}`;
      } catch {
        // ignore body read error
      }
      throw new Error(detail);
    }
    return resp;
  }

  public async fetchStatus(): Promise<{ status: RemoteServerStatus; latencyMs: number }> {
    const t0 = performance.now();
    const resp = await this.checkedFetch('/api/status');
    const status = (await resp.json()) as RemoteServerStatus;
    return { status, latencyMs: performance.now() - t0 };
  }

  public async fetchGeography(): Promise<RemoteGeographyData> {
    const resp = await this.checkedFetch('/api/geography');
    const buf = new Uint8Array(await resp.arrayBuffer());
    return decodeWsgoGeography(buf);
  }

  public async fetchOwnerSlab(
    grid: CubedSphereGrid,
    outSurf2d: Float32Array,
    outDiag2d: Float32Array,
  ): Promise<DecodedOwnerSlabMeta & { worldVersion: number; bytes: number; latencyMs: number }> {
    const t0 = performance.now();
    const resp = await this.checkedFetch('/api/slab');
    const worldVersion = parseInt(resp.headers.get('X-World-Version') ?? '0', 10) || 0;
    const raw = new Uint8Array(await resp.arrayBuffer());
    const meta = decodeOwnerGlobalSlabIntoRenderBuffers(raw, grid, outSurf2d, outDiag2d);
    return {
      ...meta,
      worldVersion,
      bytes: raw.byteLength,
      latencyMs: performance.now() - t0,
    };
  }

  public async downloadCheckpoint(): Promise<{ bytes: Uint8Array; filename: string }> {
    const resp = await this.checkedFetch('/api/checkpoint');
    const disp = resp.headers.get('Content-Disposition') ?? '';
    const match = /filename="([^"]+)"/.exec(disp);
    const filename = match ? match[1] : 'windsim_server.wsck';
    const bytes = new Uint8Array(await resp.arrayBuffer());
    return { bytes, filename };
  }

  public async uploadCheckpoint(bytes: Uint8Array): Promise<RemoteServerStatus> {
    const bodyCopy = new ArrayBuffer(bytes.byteLength);
    new Uint8Array(bodyCopy).set(bytes);
    const resp = await this.checkedFetch('/api/checkpoint', {
      method: 'POST',
      headers: { 'Content-Type': 'application/octet-stream' },
      body: bodyCopy,
    });
    return (await resp.json()) as RemoteServerStatus;
  }

  public async sendControl(cmd: RemoteControlCommand): Promise<RemoteServerStatus> {
    const resp = await this.checkedFetch('/api/control', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(cmd),
    });
    return (await resp.json()) as RemoteServerStatus;
  }
}
