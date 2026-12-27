// Cats hide in corners and behind doors. When the ball comes near, a cat wiggles, then pounces and sends the ball flying.
// Nobody gets hurt: the hamster is only dizzy for a moment.
// States: hide, wiggle, leap, happy (it hit the ball), oops (it missed), stroll (to a new place).
import * as THREE from 'three'; import { CFG, ROOMS, LEVEL_Y, roomAt, floorOf } from './config.js'; import { buildCat, COATS } from './models.js';
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
// Places to hide: next to closed doors on both sides, and in the corners of the rooms.
export function catSpots(nav, doors) {
  const out = [], add = (x, y, z, tx, tz, type) => { const k = nav.nearest(x, y, z, .55, .2); if (k < 0) return; const q = nav.pos(k), room = roomAt(q[0], q[1], q[2]); if (!room || room.transit) return; if (Math.hypot(q[0] + .5, q[2] - 1.2) < 5 && room.f === 2) return; if (out.some(o => Math.abs(o.y - q[1]) < 1 && Math.hypot(o.x - q[0], o.z - q[2]) < 1.2)) return; out.push({ x: q[0], y: q[1], z: q[2], yaw: Math.atan2(tx - q[0], tz - q[2]), type, room: room.id }); };
  for (const d of doors) { if (d.lift >= 0 || d.shut) continue; const b = d.blocker, ax = b.x1 - b.x0 > b.z1 - b.z0, half = (ax ? b.x1 - b.x0 : b.z1 - b.z0) / 2 + .55, c = { x: (b.x0 + b.x1) / 2, z: (b.z0 + b.z1) / 2 }, y = LEVEL_Y[floorOf(b.y0 + .2)]; for (const s of [-1, 1]) for (const l of [-1, 1]) add(c.x + (ax ? l * half : s * .75), y, c.z + (ax ? s * .75 : l * half), c.x, c.z, 'door'); }
  for (const r of ROOMS) { if (r.f < 0 || r.transit) continue; const cx = (r.x0 + r.x1) / 2, cz = -(r.y0 + r.y1) / 2; for (const x of [r.x0 + .75, r.x1 - .75]) for (const v of [r.y0 + .75, r.y1 - .75]) add(x, LEVEL_Y[r.f], -v, cx, cz, 'corner'); }
  return out;
}
export class Cat {
  constructor(scene, G, i) { this.G = G; this.i = i; this.m = buildCat(COATS[i % COATS.length]); this.root = this.m.root; scene.add(this.root); this.p = { x: 0, y: 0, z: 0 }; this.yaw = 0; this.state = 'hide'; this.t = 0; this.rest = 0; this.ph = i * 1.7; this.lift = 0; }
  settle(s) { this.spot = s; Object.assign(this.p, { x: s.x, y: s.y, z: s.z }); this.yaw = s.yaw; this.set('hide'); }
  set(s) { this.state = s; this.t = 0; }
  // after a leap, the cat slides off furniture to the floor
  land() { const n = this.G.nav; if (n.span(this.p.x, this.p.y, this.p.z) >= 0) return; const k = n.nearest(this.p.x, this.p.y, this.p.z, 2.5, .4); if (k >= 0) { const q = n.pos(k); this.slip = { x: q[0], y: q[1], z: q[2] }; } }
  sees() { const G = this.G, b = G.ball.p, a = { x: this.p.x, y: this.p.y + .5, z: this.p.z }, e = { x: b.x, y: b.y + .5, z: b.z }; return Math.abs(b.y - this.p.y) < 1.3 && G.nav.start && G.occ.clear(a, e, .4) && !G.doorBetween(a, e); }
  // Go to a free hiding place on this floor. near: a point that the cat wants to be close to.
  stroll(near) {
    const G = this.G, b = G.ball.p, L = G.spots.filter(s => !G.cats.some(c => c.spot === s) && Math.abs(s.y - this.p.y) < .5 && flat(s, this.p) > 2); let s = null, bs = 1e9;
    for (const q of L) { const v = near ? flat(q, near) : flat(q, this.p) * .6 + Math.random() * 8 + (flat(q, b) < 4 ? 20 : 0); if (v < bs) { bs = v; s = q; } } if (!s) { this.set('hide'); return; } this.spot = s; this.path = null; this.wait = true; G.askPath(this, s); this.set('stroll');
  }
  update(dt, time) {
    const G = this.G, b = G.ball, d = flat(this.p, b.p), far = d > 26 || Math.abs(b.p.y - this.p.y) > 3.4; this.t += dt; this.rest = Math.max(0, this.rest - dt); let walk = 0, look = null; this.lift = 0; if (this.slip) { const s = this.slip, k = Math.min(1, dt * 9); this.p.x += (s.x - this.p.x) * k; this.p.z += (s.z - this.p.z) * k; this.p.y = s.y; if (flat(this.p, s) < .02) this.slip = null; }
    switch (this.state) {
      case 'hide': { const R = CFG.catSee; if (d < 7) look = b.p; if (this.t > .6 && this.rest <= 0 && G.safe <= 0 && d < R && this.sees()) { this.set('wiggle'); G.onWiggle(this); } else if (this.t > 95 + this.i * 9 && d > 12) this.stroll(); break; }
      case 'wiggle': look = b.p; if (d > CFG.catSee * 1.9) this.set('hide'); else if (this.t > .95) { const lead = .22, x = b.p.x + b.v.x * lead - this.p.x, z = b.p.z + b.v.z * lead - this.p.z, l = Math.hypot(x, z) || 1, L = Math.min(l + .25, 4.4); this.jump = { x: x / l * L, z: z / l * L, T: .34 + L * .06 }; this.yaw = Math.atan2(x, z); this.set('leap'); G.onLeap(this); } break;
      case 'leap': { const T = this.jump.T, n = G.nav, x = this.p.x + this.jump.x * dt / T, z = this.p.z + this.jump.z * dt / T; const w = n.blocked(x, this.p.y, z, .1); if (!G.occ.at(x, this.p.y + 1.15, z) && (!w || w === n.blocked(this.p.x, this.p.y, this.p.z, .1))) { this.p.x = x; this.p.z = z; const k = n.span(x, this.p.y, z); if (k >= 0) this.p.y = n.h[k]; }   // it flies over chairs, but not through walls
        const u = Math.min(1, this.t / T); this.lift = Math.sin(u * Math.PI) * .75;
        if (d < .78 && Math.abs(b.p.y - this.p.y - this.lift) < .95) { G.onHit(this); this.rest = CFG.catRest; this.land(); this.set('happy'); } else if (u >= 1) { this.rest = CFG.catRest * .6; this.land(); this.set('oops'); G.onMiss(this); } break; }
      case 'happy': look = b.p; if (this.t > 3) this.stroll(); break;
      case 'oops': if (this.t > 2) this.stroll(); break;
      case 'stroll': { if (this.wait) { if (this.t > 6) this.set('hide'); break; } if (!this.path) { this.yaw = this.spot.yaw; this.set('hide'); break; } let left = dt * 1.5; while (left > 0 && this.path) { const q = this.path[this.j]; if (!q) { this.path = null; break; } const dx = q[0] - this.p.x, dz = q[2] - this.p.z, l = Math.hypot(dx, dz), w = G.nav.blocked(q[0], q[1], q[2], .1); if (w?.door && w.door.lift < 0) G.openDoor(w.door); if (l < .05) { this.j++; continue; } const s = Math.min(left, l); this.p.x += dx / l * s; this.p.z += dz / l * s; this.p.y += (q[1] - this.p.y) * s / l; left -= s; walk = 1; look = { x: q[0], z: q[2] }; } break; }
    }
    if (look) { let e = Math.atan2(look.x - this.p.x, look.z - this.p.z) - this.yaw; e = Math.atan2(Math.sin(e), Math.cos(e)); this.yaw += e * Math.min(1, dt * 6); }
    this.root.visible = !far; if (far) return; this.ph += dt * (walk ? 9 : 1.6); this.root.position.set(this.p.x, this.p.y + this.lift, this.p.z); this.root.rotation.y = this.yaw; this.m.pose(this.state, this.t, this.ph, time + this.i);
  }
  onPath(r) { this.wait = false; this.path = r?.pts || null; this.j = 1; if (!r) { this.set('hide'); } }
}
