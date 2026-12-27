// Finds the tops of sofas, beds and tables, so that the ball can jump on them. Writes assets/platforms.json.gz.
// type 0: the ball can stand here. type 1: a narrow gap between floor and furniture; the ball can fly over it.
import fs from 'node:fs'; import zlib from 'node:zlib'; import { load } from '../test/load.mjs'; import { LEVEL_Y, roomAt } from '../src/config.js';
const { meta, ab, nav, occ } = load(), { nx, nz, cell, x0, y0 } = nav, cols = LEVEL_Y.map(() => new Map());
const TOP = 1.1, HEAD = .9;
for (const c of meta.chunks) {
  const P = new Float32Array(ab, c.p, c.nv * 3), I = new Uint32Array(ab, c.i, c.ni);
  for (let t = 0; t < c.ni; t += 3) {
    const [a, b, d] = [I[t] * 3, I[t + 1] * 3, I[t + 2] * 3], ax = P[a], ay = P[a + 1], az = P[a + 2], bx = P[b], by = P[b + 1], bz = P[b + 2], dx = P[d], dy = P[d + 1], dz = P[d + 2];
    const lo = Math.min(ay, by, dy), hi = Math.max(ay, by, dy), f = LEVEL_Y.findIndex(l => hi > l - .1 && lo < l + TOP + HEAD + .1); if (f < 0) continue;
    const det = (bx - ax) * (dz - az) - (dx - ax) * (bz - az); if (Math.abs(det) < 1e-9) continue;
    const e1 = [bx - ax, by - ay, bz - az], e2 = [dx - ax, dy - ay, dz - az], n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]], flat = Math.abs(n[1]) / Math.hypot(...n) > .85;
    const i0 = Math.max(0, Math.ceil((Math.min(ax, bx, dx) - x0) / cell - .5)), i1 = Math.min(nx - 1, Math.floor((Math.max(ax, bx, dx) - x0) / cell - .5)), j0 = Math.max(0, Math.ceil((-Math.max(az, bz, dz) - y0) / cell - .5)), j1 = Math.min(nz - 1, Math.floor((-Math.min(az, bz, dz) - y0) / cell - .5));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const x = x0 + (i + .5) * cell, z = -(y0 + (j + .5) * cell), u = ((x - ax) * (dz - az) - (dx - ax) * (z - az)) / det, v = ((bx - ax) * (z - az) - (x - ax) * (bz - az)) / det; if (u < 0 || v < 0 || u + v > 1) continue;
      const y = ay + u * (by - ay) + v * (dy - ay), k = i + nx * j; let q = cols[f].get(k); if (!q) cols[f].set(k, q = []); q.push(flat ? y : y + 1000);
    }
  }
}
const out = [];
LEVEL_Y.forEach((L, f) => {
  const isNav = k => { for (let s = nav.start[k]; s < nav.start[k + 1]; s++) if (Math.abs(nav.h[s] - L) < .3) return true; return false; };
  const plat = new Map(), low = new Map();
  for (const [k, hits] of cols[f]) {
    if (isNav(k)) continue; const x = x0 + (k % nx + .5) * cell, z = -(y0 + ((k / nx | 0) + .5) * cell), r = roomAt(x, L + .1, z); if (!r || r.transit) continue;
    const ys = hits.map(h => h > 500 ? [h - 1000, 0] : [h, 1]).filter(h => h[0] > L - .1).sort((a, b) => a[0] - b[0]); let top = -1;
    ys.forEach((h, i) => { if (h[0] > L + TOP) return; const above = ys.slice(i + 1).find(q => q[0] > h[0] + .05); if (!above || above[0] - h[0] >= HEAD) top = i; });
    if (top < 0) continue; const h = ys[top][0]; if ([.35, .6, .85].some(d => occ.at(x, h + d, z))) continue;
    if (ys[top][1] && h > L + .18) plat.set(k, h); else low.set(k, h);
  }
  const near = [-1, 0, 1].flatMap(a => [-1, 0, 1].map(b => a + nx * b));
  const good = new Map([...plat].filter(([k, h]) => near.filter(d => Math.abs((plat.get(k + d) ?? 99) - h) < .07).length >= 6)), gap = new Map(), R = 4;
  for (const [k, h] of [...plat, ...low]) { if (good.has(k)) continue; let n = 0, p = 0; for (let a = -R; a <= R; a++) for (let b = -R; b <= R; b++) if (a * a + b * b <= R * R) { const q = k + a + nx * b; if (isNav(q)) n = 1; if (good.has(q)) p = 1; } if (n && p) gap.set(k, h); }
  // keep only the pieces that touch the floor area
  const seen = new Set(), all = k => good.has(k) || gap.has(k);
  for (const s of [...good.keys(), ...gap.keys()]) { if (seen.has(s)) continue; const part = [s]; seen.add(s); let ok = false; for (let i = 0; i < part.length; i++) for (const d of [1, -1, nx, -nx]) { const q = part[i] + d; if (isNav(q)) ok = true; else if (all(q) && !seen.has(q)) { seen.add(q); part.push(q); } } if (ok) for (const k of part) out.push([k, Math.round((good.get(k) ?? gap.get(k)) * 1000), good.has(k) ? 0 : 1]); }
  console.log('floor', f, 'stand', good.size, 'gap', gap.size);
});
out.sort((a, b) => a[0] - b[0]); const flat = []; let last = 0; for (const [k, h, t] of out) { flat.push(k - last, h, t); last = k; }
fs.writeFileSync(new URL('../assets/platforms.json.gz', import.meta.url), zlib.gzipSync(JSON.stringify(flat))); console.log('cells', out.length);
