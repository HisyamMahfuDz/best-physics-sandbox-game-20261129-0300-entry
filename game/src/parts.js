// TUMBLEWORKS — the builder: tools, parts and test machines.
// One job: turn mouse drags into physics parts, and spawn the cart and
// the wrecking ball the missions test against.
import { VIEW, BUDGET, GAP, PHYS } from './config.js';

const SNAP_R = 26; // snap a new joint onto an existing one within this
const MIN_BEAM = 24; // beams shorter than this are not worth placing

export class Builder {
  constructor(physics) {
    this.phys = physics;
    this.parts = []; // {id,kind,cost,points:[idx],sticks:[idx],data}
    this.nextPartId = 1;
    this.spent = 0; // budget spent
    this.dragStart = null; // {x,y,pointIdx} while dragging a beam/spring
    this.rockets = []; // {pointIdx,ang,fuel,lit}
    this.bombs = []; // {pointIdx,fuse}
    this.balloons = []; // {pointIdx,lift,pop}
    this.cart = null; // {wheelA,wheelB,boxPoint,rolling}
    this.wrecker = null; // {anchorIdx,ballIdx,chainSticks}
    this.placedCount = 0;
    this.removedCount = 0;
  }

  budgetLeft() {
    return BUDGET - this.spent;
  }

  // Nearest live joint within SNAP_R of (x, y), or -1.
  nearestJoint(x, y) {
    let best = -1;
    let bestD = SNAP_R;
    for (let i = 0; i < this.phys.points.length; i++) {
      const p = this.phys.points[i];
      if (p.dead || p.fixed) continue;
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
    return best;
  }

  // A joint that belongs to the yard (fixed anchor) cannot be grabbed.
  newJoint(x, y, r = 4, mass = 1) {
    return this.phys.addPoint(x, y, { r, mass, kind: 'joint' });
  }

  addPart(kind, cost, pointIdxs, stickIdxs, data = {}) {
    const part = { id: this.nextPartId++, kind, cost, points: pointIdxs, sticks: stickIdxs, data };
    for (const pi of pointIdxs) this.phys.points[pi].partId = part.id;
    for (const si of stickIdxs) this.phys.sticks[si].partId = part.id;
    this.parts.push(part);
    this.spent += cost;
    this.placedCount++;
    return part;
  }

  // --- tools ---

  beginDrag(x, y, tool) {
    const joint = this.nearestJoint(x, y);
    this.dragStart = { x, y, pointIdx: joint, tool };
  }

  // Release a beam/spring drag: create the part, or null when too short.
  endDrag(x, y, tool) {
    if (!this.dragStart) return null;
    const s = this.dragStart;
    this.dragStart = null;
    const cost = tool === 'beam' ? 1 : 1;
    if (this.budgetLeft() < cost) return null;
    const len = Math.hypot(x - s.x, y - s.y);
    if (len < MIN_BEAM) return null;
    let a = s.pointIdx;
    if (a < 0) a = this.newJoint(s.x, s.y);
    let b = this.nearestJoint(x, y);
    if (b < 0) b = this.newJoint(x, y);
    if (a === b) return null;
    // A joint laid on solid ground bolts into the yard: it becomes a fixed
    // anchor, so bridges and towers have something real to hang from. The
    // chasm lips do not count — there is nothing under them to bolt to.
    for (const [pi, px, py] of [[a, s.x, s.y], [b, x, y]]) {
      if (py > VIEW.groundY - 12 && (px < GAP.left - 4 || px > GAP.right + 4)) {
        const p = this.phys.points[pi];
        p.fixed = true;
        p.invMass = 0;
      }
    }
    const si = this.phys.addStick(a, b, tool === 'spring' ? 'spring' : 'beam');
    if (si < 0) return null;
    return this.addPart(tool, cost, [a, b], [si], { rest: this.phys.sticks[si].rest });
  }

  placeWheel(x, y) {
    if (this.budgetLeft() < 2) return null;
    // Dragging from a joint bolts an axle between the wheel and the joint.
    const anchor = this.dragStart ? this.dragStart.pointIdx : this.nearestJoint(x, y);
    const wi = this.phys.addPoint(x, y, { r: 16, mass: 2, kind: 'wheel' });
    const sticks = [];
    if (anchor >= 0 && anchor !== wi) {
      const si = this.phys.addStick(anchor, wi, 'beam');
      if (si >= 0) sticks.push(si);
    }
    const part = this.addPart('wheel', 2, [wi], sticks, { axle: anchor });
    part.data.spin = 0;
    return part;
  }

  placeBall(x, y) {
    if (this.budgetLeft() < 1) return null;
    const bi = this.phys.addPoint(x, y, { r: 14, mass: 4, kind: 'ball' });
    return this.addPart('ball', 1, [bi], []);
  }

  placeRocket(x, y) {
    if (this.budgetLeft() < 3) return null;
    const anchor = this.nearestJoint(x, y);
    if (anchor < 0) return null; // rockets bolt onto a joint
    // The rocket flies toward where you clicked: click above a joint for
    // straight up, up-right to push a load right, and so on. A click dead
    // on the joint defaults to straight up.
    const p = this.phys.points[anchor];
    const dx = x - p.x;
    const dy = y - p.y;
    const ang = Math.hypot(dx, dy) > 8 ? Math.atan2(dy, dx) : -Math.PI / 2;
    const part = this.addPart('rocket', 3, [anchor], [], { ang, fuel: 3.2, lit: false });
    this.rockets.push({ pointIdx: anchor, ang, fuel: 3.2, lit: false, partId: part.id });
    return part;
  }

  placeBomb(x, y) {
    if (this.budgetLeft() < 2) return null;
    const bi = this.phys.addPoint(x, y, { r: 12, mass: 3, kind: 'bomb' });
    const part = this.addPart('bomb', 2, [bi], []);
    this.bombs.push({ pointIdx: bi, fuse: -1, partId: part.id });
    return part;
  }

  placeBalloon(x, y) {
    if (this.budgetLeft() < 2) return null;
    const anchor = this.nearestJoint(x, y);
    if (anchor < 0) return null; // balloons tie onto a joint
    const part = this.addPart('balloon', 2, [anchor], [], { lift: 1900 });
    this.balloons.push({ pointIdx: anchor, lift: 1900, popped: false, partId: part.id });
    return part;
  }

  // Erase the part owning the nearest joint/stick to (x, y). Refunds cost.
  eraseAt(x, y) {
    let bestPart = null;
    let bestD = 30;
    for (const part of this.parts) {
      for (const pi of part.points) {
        const p = this.phys.points[pi];
        if (p.dead) continue;
        const d = Math.hypot(p.x - x, p.y - y);
        if (d < bestD) {
          bestD = d;
          bestPart = part;
        }
      }
    }
    if (!bestPart) return null;
    for (const pi of bestPart.points) this.phys.points[pi].dead = true;
    for (const si of bestPart.sticks) this.phys.sticks[si].broken = true;
    this.rockets = this.rockets.filter((r) => r.partId !== bestPart.id);
    this.bombs = this.bombs.filter((b) => b.partId !== bestPart.id);
    this.balloons = this.balloons.filter((b) => b.partId !== bestPart.id);
    this.parts = this.parts.filter((p) => p.id !== bestPart.id);
    this.spent = Math.max(0, this.spent - bestPart.cost);
    this.removedCount++;
    return bestPart;
  }

  clearAll() {
    for (const p of this.phys.points) if (!p.fixed) p.dead = true;
    for (const s of this.phys.sticks) s.broken = true;
    this.parts = [];
    this.rockets = [];
    this.bombs = [];
    this.balloons = [];
    this.cart = null;
    this.wrecker = null;
    this.spent = 0;
  }

  // --- test machines ---

  // The cart: two wheels + a crate body, parked on the left cliff edge.
  spawnCart() {
    if (this.cart) return this.cart;
    const x = GAP.left - 90;
    const y = VIEW.groundY - 16;
    const w1 = this.phys.addPoint(x - 22, y, { r: 14, mass: 2, kind: 'wheel' });
    const w2 = this.phys.addPoint(x + 22, y, { r: 14, mass: 2, kind: 'wheel' });
    const top = this.phys.addPoint(x, y - 34, { r: 5, mass: 1, kind: 'joint' });
    // The cart's frame never snaps: it is a test machine, not a player part.
    const s1 = this.phys.addStick(w1, top, 'frame');
    const s2 = this.phys.addStick(w2, top, 'frame');
    const s3 = this.phys.addStick(w1, w2, 'frame');
    this.cart = { wheelA: w1, wheelB: w2, top, sticks: [s1, s2, s3], rolling: false, startX: x };
    return this.cart;
  }

  // The wrecking ball: a heavy ball on a chain from the crane arm.
  spawnWrecker() {
    if (this.wrecker) return this.wrecker;
    const ax = 1240;
    const ay = 410;
    const anchor = this.phys.addPoint(ax, ay, { fixed: true, r: 4, kind: 'joint' });
    let prev = anchor;
    const chain = [];
    for (let i = 1; i <= 5; i++) {
      const px = ax - 150 + i * 26;
      const py = ay + i * 30;
      const pi = this.phys.addPoint(px, py, { r: 3, mass: 0.4, kind: 'joint' });
      const si = this.phys.addStick(prev, pi, 'rope');
      chain.push(si);
      prev = pi;
    }
    const ball = this.phys.addPoint(ax - 150 + 6 * 26, ay + 6 * 30, { r: 24, mass: 14, kind: 'ball' });
    const si = this.phys.addStick(prev, ball, 'rope');
    chain.push(si);
    this.wrecker = { anchor, ball, chain, released: false };
    return this.wrecker;
  }

  // Release the wrecking ball from its parked angle: swing it left.
  releaseWrecker() {
    if (!this.wrecker || this.wrecker.released) return;
    this.wrecker.released = true;
    const b = this.phys.points[this.wrecker.ball];
    b.px = b.x + 260; // a shove to the right starts the swing
    b.py = b.y;
  }

  // Per-frame forces: rockets thrust, balloons lift. Called once per
  // point per step; matches by object identity, not by index lookup.
  forcesFor(p) {
    let fx = 0;
    let fy = 0;
    for (const r of this.rockets) {
      if (r.lit && r.fuel > 0 && this.phys.points[r.pointIdx] === p) {
        fx += Math.cos(r.ang) * 2600;
        fy += Math.sin(r.ang) * 2600;
      }
    }
    for (const b of this.balloons) {
      if (!b.popped && this.phys.points[b.pointIdx] === p) {
        fy -= b.lift;
      }
    }
    return fx || fy ? { x: fx, y: fy } : null;
  }

  // Tick rockets/balloons/bombs that need time: burn fuel, spawn flame.
  tick(dt) {
    for (const r of this.rockets) {
      if (r.lit && r.fuel > 0) {
        r.fuel -= dt;
        const p = this.phys.points[r.pointIdx];
        if (p && !p.dead) {
          const tx = p.x - Math.cos(r.ang) * 14;
          const ty = p.y - Math.sin(r.ang) * 14;
          this.phys.spawnFlame(tx, ty, r.ang + Math.PI);
          this.phys.spawnFlame(tx, ty, r.ang + Math.PI);
        }
        if (r.fuel <= 0) r.lit = false;
      }
    }
    for (const b of this.balloons) {
      const p = this.phys.points[b.pointIdx];
      if (p && (p.dead || p.y > PHYS.pitY)) b.popped = true;
    }
  }

  igniteRockets() {
    let n = 0;
    for (const r of this.rockets) {
      if (r.fuel > 0 && !r.lit) {
        r.lit = true;
        n++;
      }
    }
    return n;
  }

  detonateBombs() {
    let n = 0;
    for (const b of [...this.bombs]) {
      const p = this.phys.points[b.pointIdx];
      if (p && !p.dead) {
        this.phys.explode(p.x, p.y, 150, 900);
        p.dead = true;
        n++;
      }
    }
    this.bombs = [];
    return n;
  }

  // A part is "standing" when at least one of its points is alive.
  countStandingParts() {
    let n = 0;
    for (const part of this.parts) {
      if (part.points.some((pi) => !this.phys.points[pi].dead)) n++;
    }
    return n;
  }
}
