/* Minimal zero-dependency COOP/COEP service worker for static hosts (e.g. GitHub Pages)
 * Enables SharedArrayBuffer for multi-threaded WebAssembly pthreads.
 * On hosts that already serve COOP/COEP headers (e.g. Vite dev/preview), this file is never registered.
 */
if (typeof window === 'undefined') {
  self.addEventListener('install', () => self.skipWaiting());
  self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
  self.addEventListener('fetch', (e) => {
    const req = e.request;
    if (req.cache === 'only-if-cached' && req.mode !== 'same-origin') return;
    e.respondWith(
      fetch(req)
        .then((res) => {
          if (res.status === 0) return res;
          const headers = new Headers(res.headers);
          headers.set('Cross-Origin-Embedder-Policy', 'require-corp');
          headers.set('Cross-Origin-Opener-Policy', 'same-origin');
          return new Response(res.body, {
            status: res.status,
            statusText: res.statusText,
            headers,
          });
        })
        .catch(() => fetch(req)),
    );
  });
} else if (!window.crossOriginIsolated && 'serviceWorker' in navigator && window.isSecureContext) {
  navigator.serviceWorker
    .register(new URL('./coi-serviceworker.js', window.location.href))
    .then((reg) => {
      if (reg.active && !navigator.serviceWorker.controller) {
        if (!sessionStorage.getItem('windsim_coi_reloaded')) {
          sessionStorage.setItem('windsim_coi_reloaded', '1');
          window.location.reload();
        }
      } else if (reg.installing) {
        reg.installing.addEventListener('statechange', function () {
          if (this.state === 'activated' && !sessionStorage.getItem('windsim_coi_reloaded')) {
            sessionStorage.setItem('windsim_coi_reloaded', '1');
            window.location.reload();
          }
        });
      }
    })
    .catch(() => {
      // Restricted context: WindSim automatically falls back to 1T WASM SIMD128
    });
}
