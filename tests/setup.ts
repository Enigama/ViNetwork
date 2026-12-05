// Minimal requestAnimationFrame polyfill for tests.
// Mirrors the browser: schedules the callback for the next tick, async.
if (typeof (globalThis as any).requestAnimationFrame !== 'function') {
  (globalThis as any).requestAnimationFrame = (cb: FrameRequestCallback) =>
    setTimeout(() => cb(Date.now()), 0) as unknown as number;
}
