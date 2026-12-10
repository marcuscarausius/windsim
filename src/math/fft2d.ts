/**
 * Zero-dependency in-place radix-2 1D & 2D FFT (Float32Array interleaved [re, im, ...]).
 * Forward:  X[k] = sum_{n=0}^{N-1} x[n] * exp(-i * 2*pi*k*n / N)
 * Inverse:  x[n] = (1/N) * sum_{k=0}^{N-1} X[k] * exp(+i * 2*pi*k*n / N)
 * Matches the exact convention of our WGSL radix-2 FFT compute shader.
 */

function bitReverse(n: number, bits: number): number {
  let r = 0;
  for (let i = 0; i < bits; i++) {
    r = (r << 1) | (n & 1);
    n >>>= 1;
  }
  return r;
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
  const bits = Math.round(Math.log2(n));

  // Bit-reversal permutation
  for (let i = 0; i < n; i++) {
    const j = bitReverse(i, bits);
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

  const sign = inverse ? 1 : -1;
  for (let size = 2; size <= n; size <<= 1) {
    const half = size >> 1;
    const angleStep = (sign * 2 * Math.PI) / size;
    const wStepRe = Math.cos(angleStep);
    const wStepIm = Math.sin(angleStep);

    for (let start = 0; start < n; start += size) {
      let wr = 1;
      let wi = 0;
      for (let k = 0; k < half; k++) {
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

        const nextWr = wr * wStepRe - wi * wStepIm;
        wi = wr * wStepIm + wi * wStepRe;
        wr = nextWr;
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
 */
export function fft2d(data: Float32Array, n: number, inverse: boolean): void {
  // Rows
  for (let y = 0; y < n; y++) {
    fft1d(data, n, inverse, y * n, 1);
  }
  // Columns
  for (let x = 0; x < n; x++) {
    fft1d(data, n, inverse, x, n);
  }
}
