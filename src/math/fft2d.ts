/**
 * Zero-dependency in-place radix-2 1D & 2D FFT (Float32Array interleaved [re, im, ...]).
 * Forward:  X[k] = sum_{n=0}^{N-1} x[n] * exp(-i * 2*pi*k*n / N)
 * Inverse:  x[n] = (1/N) * sum_{k=0}^{N-1} X[k] * exp(+i * 2*pi*k*n / N)
 * Matches the exact convention of our WGSL radix-2 FFT compute shader.
 *
 * Precomputes and caches bit-reversal tables, twiddle factors, and transpose scratch
 * per power-of-2 size N for zero-allocation, cache-friendly 2D transforms.
 */

interface FftPlan {
  n: number;
  bitRev: Int32Array;
  twFwdRe: Float32Array;
  twFwdIm: Float32Array;
  twInvRe: Float32Array;
  twInvIm: Float32Array;
  scratch2d: Float32Array;
}

const planCache = new Map<number, FftPlan>();

function getFftPlan(n: number): FftPlan {
  let plan = planCache.get(n);
  if (plan) return plan;

  const bits = Math.round(Math.log2(n));
  const bitRev = new Int32Array(n);
  for (let i = 0; i < n; i++) {
    let r = 0;
    let x = i;
    for (let b = 0; b < bits; b++) {
      r = (r << 1) | (x & 1);
      x >>>= 1;
    }
    bitRev[i] = r;
  }

  const twFwdRe = new Float32Array(n);
  const twFwdIm = new Float32Array(n);
  const twInvRe = new Float32Array(n);
  const twInvIm = new Float32Array(n);
  for (let size = 2; size <= n; size <<= 1) {
    const half = size >> 1;
    const step = (2 * Math.PI) / size;
    for (let k = 0; k < half; k++) {
      const ang = step * k;
      const c = Math.cos(ang);
      const s = Math.sin(ang);
      twFwdRe[half + k] = c;
      twFwdIm[half + k] = -s;
      twInvRe[half + k] = c;
      twInvIm[half + k] = s;
    }
  }

  plan = {
    n,
    bitRev,
    twFwdRe,
    twFwdIm,
    twInvRe,
    twInvIm,
    scratch2d: new Float32Array(n * n * 2),
  };
  planCache.set(n, plan);
  return plan;
}

function fft1dContiguous(data: Float32Array, plan: FftPlan, inverse: boolean, offset: number): void {
  const n = plan.n;
  const br = plan.bitRev;
  for (let i = 0; i < n; i++) {
    const j = br[i];
    if (j > i) {
      const idxI = (offset + i) * 2;
      const idxJ = (offset + j) * 2;
      const tr = data[idxI];
      const ti = data[idxI + 1];
      data[idxI] = data[idxJ];
      data[idxI + 1] = data[idxJ + 1];
      data[idxJ] = tr;
      data[idxJ + 1] = ti;
    }
  }

  const twRe = inverse ? plan.twInvRe : plan.twFwdRe;
  const twIm = inverse ? plan.twInvIm : plan.twFwdIm;
  for (let size = 2; size <= n; size <<= 1) {
    const half = size >> 1;
    const half2 = half * 2;
    for (let start = 0; start < n; start += size) {
      const base = (offset + start) * 2;
      for (let k = 0; k < half; k++) {
        const wr = twRe[half + k];
        const wi = twIm[half + k];
        const idxEven = base + k * 2;
        const idxOdd = idxEven + half2;

        const or = data[idxOdd];
        const oi = data[idxOdd + 1];
        const tr = wr * or - wi * oi;
        const ti = wr * oi + wi * or;

        const er = data[idxEven];
        const ei = data[idxEven + 1];

        data[idxEven] = er + tr;
        data[idxEven + 1] = ei + ti;
        data[idxOdd] = er - tr;
        data[idxOdd + 1] = ei - ti;
      }
    }
  }

  if (inverse) {
    const invN = 1 / n;
    const base = offset * 2;
    const len2 = n * 2;
    for (let i = 0; i < len2; i++) {
      data[base + i] *= invN;
    }
  }
}

/**
 * In-place 1D radix-2 FFT on interleaved complex buffer at given offset & stride (in complex elements).
 */
export function fft1d(
  data: Float32Array,
  n: number,
  inverse: boolean,
  offset = 0,
  stride = 1,
): void {
  const plan = getFftPlan(n);
  if (stride === 1) {
    fft1dContiguous(data, plan, inverse, offset);
    return;
  }

  const br = plan.bitRev;
  for (let i = 0; i < n; i++) {
    const j = br[i];
    if (j > i) {
      const idxI = (offset + i * stride) * 2;
      const idxJ = (offset + j * stride) * 2;
      const tr = data[idxI];
      const ti = data[idxI + 1];
      data[idxI] = data[idxJ];
      data[idxI + 1] = data[idxJ + 1];
      data[idxJ] = tr;
      data[idxJ + 1] = ti;
    }
  }

  const twRe = inverse ? plan.twInvRe : plan.twFwdRe;
  const twIm = inverse ? plan.twInvIm : plan.twFwdIm;
  for (let size = 2; size <= n; size <<= 1) {
    const half = size >> 1;
    for (let start = 0; start < n; start += size) {
      for (let k = 0; k < half; k++) {
        const wr = twRe[half + k];
        const wi = twIm[half + k];
        const idxEven = (offset + (start + k) * stride) * 2;
        const idxOdd = (offset + (start + k + half) * stride) * 2;

        const or = data[idxOdd];
        const oi = data[idxOdd + 1];
        const tr = wr * or - wi * oi;
        const ti = wr * oi + wi * or;

        const er = data[idxEven];
        const ei = data[idxEven + 1];

        data[idxEven] = er + tr;
        data[idxEven + 1] = ei + ti;
        data[idxOdd] = er - tr;
        data[idxOdd + 1] = ei - ti;
      }
    }
  }

  if (inverse) {
    const invN = 1 / n;
    for (let i = 0; i < n; i++) {
      const idx = (offset + i * stride) * 2;
      data[idx] *= invN;
      data[idx + 1] *= invN;
    }
  }
}

/**
 * In-place 2D radix-2 FFT on an N x N row-major interleaved complex buffer (2 * N * N floats).
 * Transposes into a cached scratch buffer for cache-friendly contiguous column FFTs.
 */
export function fft2d(data: Float32Array, n: number, inverse: boolean): void {
  const plan = getFftPlan(n);
  // Rows (contiguous)
  for (let y = 0; y < n; y++) {
    fft1dContiguous(data, plan, inverse, y * n);
  }
  // Transpose -> contiguous column FFTs -> transpose back
  const tr = plan.scratch2d;
  for (let y = 0; y < n; y++) {
    const rowOff = y * n;
    for (let x = 0; x < n; x++) {
      const s = (rowOff + x) * 2;
      const d = (x * n + y) * 2;
      tr[d] = data[s];
      tr[d + 1] = data[s + 1];
    }
  }
  for (let x = 0; x < n; x++) {
    fft1dContiguous(tr, plan, inverse, x * n);
  }
  for (let x = 0; x < n; x++) {
    const rowOff = x * n;
    for (let y = 0; y < n; y++) {
      const s = (rowOff + y) * 2;
      const d = (y * n + x) * 2;
      data[d] = tr[s];
      data[d + 1] = tr[s + 1];
    }
  }
}
