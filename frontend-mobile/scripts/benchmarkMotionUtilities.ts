/**
 * Node.js computational benchmark for deterministic motion/geometry utilities.
 * NOTE: Measures JavaScript utility execution time on host CPU, NOT Android FPS.
 */

interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

function isValidRect(rect: Rect): boolean {
  return (
    rect.width > 0 &&
    rect.height > 0 &&
    Number.isFinite(rect.x) &&
    Number.isFinite(rect.y)
  );
}

function lerpRect(a: Rect, b: Rect, t: number): Rect {
  return {
    x: a.x + (b.x - a.x) * t,
    y: a.y + (b.y - a.y) * t,
    width: a.width + (b.width - a.width) * t,
    height: a.height + (b.height - a.height) * t,
  };
}

function elasticResistance(dx: number, maxPull = 36, damping = 0.35): number {
  const sign = dx < 0 ? -1 : 1;
  const abs = Math.abs(dx);
  return sign * Math.min(maxPull, abs * damping);
}

const ITERATIONS = 100_000;
const src: Rect = { x: 16, y: 80, width: 361, height: 48 };
const dst: Rect = { x: 56, y: 44, width: 296, height: 44 };

const t0 = performance.now();
let acc = 0;
for (let i = 0; i < ITERATIONS; i += 1) {
  if (isValidRect(src) && isValidRect(dst)) {
    const r = lerpRect(src, dst, (i % 100) / 100);
    acc += r.width + elasticResistance((i % 200) - 100);
  }
}
const elapsedMs = performance.now() - t0;

console.log(
  JSON.stringify({
    iterations: ITERATIONS,
    elapsedMs: Number(elapsedMs.toFixed(2)),
    opsPerMs: Number((ITERATIONS / Math.max(elapsedMs, 0.01)).toFixed(0)),
    checksum: Math.round(acc),
  }),
);
