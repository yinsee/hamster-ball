// How the ball rolls, jumps, falls and bounces. Pure logic: it also runs in the node tests.
import { CFG } from './config.js';
export const R = .28;
export class Surfaces { // floors, tops of furniture, and tops of the game's own cabinets
  constructor(nav, flat = []) { this.nav = nav; this.at = new Map(); this.props = []; let k = 0; for (let i = 0; i < flat.length; i += 3) { k += flat[i]; const e = [flat[i + 1] / 1000, flat[i + 2]], q = this.at.get(k); if (q) q.push(e); else this.at.set(k, [e]); } }
  addProp(s, h) { const ax = Math.abs(s.dx) > .5, w = s.w / 2 + .12, d = s.d / 2 + .12, X = ax ? d : w, Z = ax ? w : d; this.props.push({ x0: s.x - X, x1: s.x + X, z0: s.z - Z, z1: s.z + Z, y: s.y, top: s.y + h }); }
  // The highest place that can hold the ball at (x, z) when its lowest point is at y. null: no place, the way is blocked.
  under(x, y, z, up, air) {
    for (const p of this.props) if (x > p.x0 && x < p.x1 && z > p.z0 && z < p.z1 && y > p.y - .4 && y < p.top + 2.5) { if (y >= p.top - .12) return { h: p.top, kind: 'top' }; return null; }
    const n = this.nav, c = n.colAt(x, z); if (c < 0) return null; let h = -99, kind = null;
    for (let k = n.start[c]; k < n.start[c + 1]; k++) if (n.h[k] <= y + up && n.h[k] > h && y - n.h[k] < 3) { if (n.block[k] && !air) return null; h = n.h[k]; kind = n.block[k] ? 'gap' : 'floor'; }   // the rim round a cupboard: fly over it, but do not stand on it
    for (const [q, t] of this.at.get(c) || []) if (q <= y + up && q > h && y - q < 3 && (t === 0 || air)) { h = q; kind = t ? 'gap' : 'top'; }
    return kind && { h, kind };
  }
}
export class Ball {
  constructor(p) { this.p = { ...p }; this.v = { x: 0, y: 0, z: 0 }; this.ground = true; this.fly = 0; this.safe = { ...p }; this.events = []; }
  get speed() { return Math.hypot(this.v.x, this.v.z); }
  jump() { if (!this.ground || this.fly > 0) return false; this.v.y = CFG.jump; this.ground = false; return true; }
  // A cat hits the ball: it flies away in direction (dx, dz).
  knock(dx, dz, force = 7) { const l = Math.hypot(dx, dz) || 1; this.v.x = dx / l * force; this.v.z = dz / l * force; this.v.y = 4.6; this.ground = false; this.fly = 1.3; }
  // wx, wz: the wanted velocity
  step(dt, wx, wz, S) {
    const p = this.p, v = this.v, want = Math.hypot(wx, wz); this.fly = Math.max(0, this.fly - dt);
    const k = this.fly > 0 ? .25 : this.ground ? (want ? 4.2 : 2.1) : 1.6; const e = 1 - Math.exp(-k * dt); v.x += (wx - v.x) * e; v.z += (wz - v.z) * e; if (!want && this.ground && this.speed < .04) v.x = v.z = 0;
    const n = Math.max(1, Math.ceil(this.speed * dt / .05)), sx = v.x * dt / n, sz = v.z * dt / n; let ax = sx, az = sz;
    for (let i = 0; i < n; i++) { if (ax && !this.tryMove(p.x + ax, p.z, S)) { this.bounce('x'); ax = 0; } if (az && !this.tryMove(p.x, p.z + az, S)) { this.bounce('z'); az = 0; } }
    if (!this.ground) { v.y -= CFG.gravity * dt; p.y += v.y * dt; const u = S.under(p.x, Math.max(p.y, p.y - v.y * dt), p.z, .17, true);   // the same limit as tryMove
      if (u && v.y <= 0 && p.y <= u.h) { p.y = u.h; if (u.kind === 'gap') { this.slide(dt, S); v.y = 0; } else { this.events.push(['land', -v.y]); if (v.y < -2.2) v.y *= -.38; else { v.y = 0; this.ground = true; this.kind = u.kind; } } }
      if (!u && (v.y < -6 || p.y < this.safe.y - .3)) this.rescue();
    } else { const u = S.under(p.x, p.y, p.z, .32, false); if (!u) { const g = S.under(p.x, p.y, p.z, .32, true); if (g) { this.ground = false; v.y = 0; } else this.rescue(); } else if (p.y - u.h > .26) { this.ground = false; v.y = 0; } else { this.kind = u.kind; p.y += (u.h - p.y) * Math.min(1, dt * 16); if (u.kind === 'floor') { this.safe.x = p.x; this.safe.y = u.h; this.safe.z = p.z; } } }
  }
  tryMove(x, z, S) {
    const p = this.p, u = S.under(x, p.y, z, this.ground ? .32 : .16, !this.ground); if (!u || (this.ground && this.kind === 'floor' && p.y - u.h > .34)) return false;   // stairs have a railing: no rolling off the side
    const cur = S.nav.blocked(p.x, p.y, p.z), b = S.nav.blocked(x, p.y, z); if (b && b !== cur) return false; p.x = x; p.z = z; return true;
  }
  bounce(axis) { const s = Math.abs(this.v[axis]); if (s > 1.1) this.events.push(['bump', s]); this.v[axis] *= this.fly > 0 ? -.75 : -.35; }
  slide(dt, S) { // between a sofa and the floor: move to the nearest place that can hold the ball
    const p = this.p, n = S.nav, k = n.nearest(p.x, p.y, p.z, .7, .5); if (k < 0) { this.rescue(); return; } const q = n.pos(k), dx = q[0] - p.x, dz = q[2] - p.z, d = Math.hypot(dx, dz), s = Math.min(d, dt * 2.6); if (d > .02) { p.x += dx / d * s; p.z += dz / d * s; } else { p.y = q[1]; this.ground = true; this.kind = 'floor'; }   // it is there: stand up, for example out of the side of a stair
  }
  rescue() { Object.assign(this.p, this.safe); this.v.x = this.v.y = this.v.z = 0; this.ground = true; }
}
