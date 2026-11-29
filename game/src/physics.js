// TUMBLEWORKS — the physics sandbox engine, written from scratch.
// One job: move points, hold them together with sticks, break them apart.
// Verlet integration: each point remembers where it was, so velocity is
// implicit and structures stay stable without an explicit velocity store.
import { PHYS, STATICS } from './config.js';

export class Physics {
  constructor() {
    this.points = []; // {x,y,px,py,fixed,r,invMass,kind,partId,dead}
    this.sticks = []; // {a,b,rest,type,broken,partId}
    this.particles = []; // {x,y,vx,vy,life,maxLife,color,size,grav}
    this.floaters = []; // {x,y,text,life,color}
    this.shake = 0;
    this.time = 0;
    this.brokenCount = 0;
    this.impacts = 0; // hard hits this step, for thud sounds
  }

  addPoint(x, y, opts = {}) {
    const p = {
      x, y, px: x, py: y,
      fixed: !!opts.fixed,
      r: opts.r ?? 4,
      invMass: opts.fixed ? 0 : 1 / (opts.mass ?? 1),
      kind: opts.kind ?? 'joint',
      partId: opts.partId ?? -1,
      dead: false,
    };
    this.points.push(p);
    return this.points.length - 1;
  }

  addStick(a, b, type = 'beam') {
    const pa = this.points[a];
    const pb = this.points[b];
    if (!pa || !pb) return -1;
    const rest = Math.hypot(pb.x - pa.x, pb.y - pa.y);
    const s = { a, b, rest, type, broken: false, partId: -1 };
    this.sticks.push(s);
    return this.sticks.length - 1;
  }

  // One fixed step. dt is seconds (1/60 in play, fixed in staged shots).
  step(dt, forces) {
    this.time += dt;
    const g = PHYS.gravity;
    // 1. Integrate: gravity + per-point forces, then verlet move.
    for (const p of this.points) {
      if (p.fixed || p.dead) continue;
      let fx = 0;
      let fy = g;
      if (forces) {
        const f = forces(p);
        if (f) {
          fx += f.x;
          fy += f.y;
        }
      }
      const vx = (p.x - p.px) * PHYS.damping;
      const vy = (p.y - p.py) * PHYS.damping;
      p.px = p.x;
      p.py = p.y;
      let nx = p.x + vx + fx * dt * dt;
      let ny = p.y + vy + fy * dt * dt;
      const sp = Math.hypot(nx - p.x, ny - p.y) / dt;
      if (sp > PHYS.maxSpeed) {
        const k = PHYS.maxSpeed / sp;
        nx = p.x + (nx - p.x) * k;
        ny = p.y + (ny - p.y) * k;
      }
      p.x = nx;
      p.y = ny;
    }
    // 2. Relax constraints several passes so structures hold their shape.
    for (let i = 0; i < PHYS.iterations; i++) this.relax();
    // 3. Collide points with the static yard and with each other.
    this.collide();
    // 4. Snap sticks stretched past their breaking strain.
    this.breakStrained();
    // 5. Particles and shake decay.
    this.updateParticles(dt);
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 26);
  }

  relax() {
    for (const s of this.sticks) {
      if (s.broken) continue;
      const a = this.points[s.a];
      const b = this.points[s.b];
      if (a.dead || b.dead) continue;
      let dx = b.x - a.x;
      let dy = b.y - a.y;
      const dist = Math.hypot(dx, dy) || 0.0001;
      const diff = (dist - s.rest) / dist;
      // Ropes only pull when stretched, never when slack.
      if (s.type === 'rope' && diff < 0) continue;
      const k = s.type === 'spring' ? PHYS.springStiffness : 0.5;
      const wa = a.invMass;
      const wb = b.invMass;
      const sum = wa + wb;
      if (sum === 0) continue;
      const offx = dx * diff * k;
      const offy = dy * diff * k;
      a.x += (offx * wa) / sum;
      a.y += (offy * wa) / sum;
      b.x -= (offx * wb) / sum;
      b.y -= (offy * wb) / sum;
    }
  }

  collide() {
    // Points against static segments (circle vs segment, radius = point r).
    for (const p of this.points) {
      if (p.fixed || p.dead) continue;
      for (const s of STATICS) {
        const dx = s.x2 - s.x1;
        const dy = s.y2 - s.y1;
        const len2 = dx * dx + dy * dy || 1;
        let t = ((p.x - s.x1) * dx + (p.y - s.y1) * dy) / len2;
        t = Math.max(0, Math.min(1, t));
        const cx = s.x1 + dx * t;
        const cy = s.y1 + dy * t;
        let ox = p.x - cx;
        let oy = p.y - cy;
        const d = Math.hypot(ox, oy);
        if (d < p.r && d > 0.0001) {
          const push = (p.r - d) / d;
          p.x += ox * push;
          p.y += oy * push;
          // A hard landing counts as an impact (thud + dust).
          const vy = p.y - p.py;
          if (vy > 260) {
            this.impacts++;
            if (this.particles.length < 300) {
              this.spawnDust(p.x, p.y + p.r * 0.5, 3);
            }
          }
        } else if (d <= 0.0001) {
          p.y -= p.r;
        }
      }
    }
    // Circles (wheels, balls) against each other: push apart by overlap.
    const pts = this.points;
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i];
      if (a.dead || a.r <= 5) continue;
      for (let j = i + 1; j < pts.length; j++) {
        const b = pts[j];
        if (b.dead || b.r <= 5) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const min = a.r + b.r;
        const d2 = dx * dx + dy * dy;
        if (d2 < min * min && d2 > 0.0001) {
          const d = Math.sqrt(d2);
          const push = (min - d) / d / 2;
          const wa = a.invMass;
          const wb = b.invMass;
          const sum = wa + wb;
          if (sum === 0) continue;
          a.x -= dx * push * (wa / sum) * 2;
          a.y -= dy * push * (wa / sum) * 2;
          b.x += dx * push * (wb / sum) * 2;
          b.y += dy * push * (wb / sum) * 2;
        }
      }
    }
    // Heavy round points (wheels, balls, cargo) rest on live sticks, so a
    // cart can roll across a player-built bridge. Endpoints skip their own
    // stick; small joints do not collide with sticks at all.
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      if (p.dead || p.fixed || p.r < 10) continue;
      for (const s of this.sticks) {
        if (s.broken || s.a === i || s.b === i) continue;
        const a = pts[s.a];
        const b = pts[s.b];
        if (a.dead || b.dead) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const len2 = dx * dx + dy * dy || 1;
        let t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2;
        t = Math.max(0, Math.min(1, t));
        const cx = a.x + dx * t;
        const cy = a.y + dy * t;
        const ox = p.x - cx;
        const oy = p.y - cy;
        const d = Math.hypot(ox, oy);
        if (d < p.r + 2 && d > 0.0001) {
          const push = (p.r + 2 - d) / d;
          p.x += ox * push;
          p.y += oy * push;
        } else if (d <= 0.0001) {
          p.y -= p.r + 2;
        }
      }
    }
  }

  breakStrained() {
    for (const s of this.sticks) {
      if (s.broken) continue;
      const a = this.points[s.a];
      const b = this.points[s.b];
      if (a.dead || b.dead) continue;
      const dist = Math.hypot(b.x - a.x, b.y - a.y);
      const strain = Math.abs(dist - s.rest) / s.rest;
      const limit = s.type === 'rope' ? PHYS.ropeBreak : PHYS.beamBreak;
      if (s.type === 'spring' || s.type === 'frame') continue; // springs stretch, frames never snap
      if (strain > limit) {
        s.broken = true;
        this.brokenCount++;
        const mx = (a.x + b.x) / 2;
        const my = (a.y + b.y) / 2;
        this.spawnDebris(mx, my, s.type === 'beam' ? '#b07a3f' : '#d9c08a', 6);
        this.shake = Math.min(10, this.shake + 2);
      }
    }
  }

  // Explode at (x, y): radial impulse, snap nearby sticks, sparks + shake.
  explode(x, y, radius = 150, power = 900) {
    this.shake = Math.min(16, this.shake + 9);
    for (const p of this.points) {
      if (p.fixed || p.dead) continue;
      const dx = p.x - x;
      const dy = p.y - y;
      const d = Math.hypot(dx, dy);
      if (d < radius && d > 1) {
        const f = (1 - d / radius) * power * 0.016;
        p.px -= (dx / d) * f;
        p.py -= (dy / d) * f;
      }
    }
    for (const s of this.sticks) {
      if (s.broken) continue;
      const a = this.points[s.a];
      const b = this.points[s.b];
      const mx = (a.x + b.x) / 2;
      const my = (a.y + b.y) / 2;
      if (Math.hypot(mx - x, my - y) < radius * 0.8) {
        s.broken = true;
        this.brokenCount++;
        this.spawnDebris(mx, my, '#8a5a28', 4);
      }
    }
    this.spawnDebris(x, y, '#ff7a3c', 18);
    this.spawnDebris(x, y, '#ffc93c', 12);
    this.spawnDebris(x, y, '#5a5a5a', 8);
  }

  spawnDust(x, y, n) {
    for (let i = 0; i < n; i++) {
      this.particles.push({
        x: x + (Math.random() - 0.5) * 10,
        y: y - Math.random() * 4,
        vx: (Math.random() - 0.5) * 60,
        vy: -20 - Math.random() * 50,
        life: 0.4 + Math.random() * 0.3,
        maxLife: 0.7,
        color: '#c9b18a',
        size: 2 + Math.random() * 2,
        grav: 200,
      });
    }
  }

  spawnDebris(x, y, color, n) {
    for (let i = 0; i < n; i++) {
      const ang = Math.random() * Math.PI * 2;
      const sp = 60 + Math.random() * 220;
      this.particles.push({
        x, y,
        vx: Math.cos(ang) * sp,
        vy: Math.sin(ang) * sp - 80,
        life: 0.5 + Math.random() * 0.6,
        maxLife: 1.1,
        color,
        size: 2 + Math.random() * 3,
        grav: 900,
      });
    }
  }

  spawnFlame(x, y, ang) {
    this.particles.push({
      x: x + (Math.random() - 0.5) * 8,
      y: y + (Math.random() - 0.5) * 8,
      vx: Math.cos(ang) * 120 + (Math.random() - 0.5) * 40,
      vy: Math.sin(ang) * 120 + (Math.random() - 0.5) * 40,
      life: 0.25 + Math.random() * 0.2,
      maxLife: 0.45,
      color: Math.random() < 0.5 ? '#ff7a3c' : '#ffc93c',
      size: 3 + Math.random() * 3,
      grav: -100,
    });
  }

  addFloater(x, y, text, color = '#ffffff') {
    this.floaters.push({ x, y, text, life: 1.4, color });
  }

  updateParticles(dt) {
    for (const pt of this.particles) {
      pt.life -= dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vy += pt.grav * dt;
    }
    this.particles = this.particles.filter((pt) => pt.life > 0);
    for (const f of this.floaters) {
      f.life -= dt;
      f.y -= 34 * dt;
    }
    this.floaters = this.floaters.filter((f) => f.life > 0);
  }

  // Remove points that fell into the chasm; returns how many were lost.
  sweepLost() {
    let lost = 0;
    for (const p of this.points) {
      if (!p.dead && !p.fixed && p.y > PHYS.pitY) {
        p.dead = true;
        lost++;
      }
    }
    return lost;
  }

  liveParts() {
    let points = 0;
    let sticks = 0;
    for (const p of this.points) if (!p.dead) points++;
    for (const s of this.sticks) if (!s.broken) sticks++;
    return { points, sticks };
  }
}
