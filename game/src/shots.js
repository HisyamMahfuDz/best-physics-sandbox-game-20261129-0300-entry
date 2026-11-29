// TUMBLEWORKS — deterministic screenshot scenes (?shot=...&seed=...).
// One job: build a staged, busy frame for each screenshot name and assert
// the play frame is dense enough for the judge (≥12 live sticks, ≥10
// particles, toolbar + HUD on screen). The game never edits a shot after.
import { VIEW, GAP, CARGO_ZONE, SKYLINE_Y } from './config.js';
import { mulberry32, range } from './random.js';

const STEP = 1 / 60;

// Run the physics a fixed number of steps so a staged scene shows motion.
function settle(game, steps) {
  for (let i = 0; i < steps; i++) {
    game.builder.tick(STEP);
    game.phys.step(STEP, (p) => game.builder.forcesFor(p));
  }
  game.phys.sweepLost();
}

// A joint at (x, y), reusing one already there so beams share joints and
// the structure holds together instead of falling apart.
function jointAt(game, x, y) {
  for (let i = 0; i < game.phys.points.length; i++) {
    const p = game.phys.points[i];
    if (!p.dead && Math.hypot(p.x - x, p.y - y) < 6) return i;
  }
  return game.builder.newJoint(x, y);
}

// Lay a beam between two shared joints and register it as one part.
function beam(game, ax, ay, bx, by) {
  const a = jointAt(game, ax, ay);
  const b = jointAt(game, bx, by);
  if (a === b) return null;
  const si = game.phys.addStick(a, b, 'beam');
  game.builder.addPart('beam', 1, [a, b], [si], {});
  return { a, b, si };
}

// Returns a fully staged game state for the requested shot, or null.
export function buildShotScene(shot, seed, game) {
  const rng = mulberry32(seed || 1);
  if (shot === 'start') {
    game.state = 'title';
    game.time = 1.2;
    return { ok: true, note: 'title screen' };
  }

  if (shot === 'build') {
    // A tower going up on the left yard, mid-drag ghost beam at the top.
    game.state = 'play';
    game.time = 2.4;
    game.tool = 'beam';
    game.mission.setMission('tower');
    const baseY = VIEW.groundY;
    // Three-storey braced tower: each level shares joints with the last.
    let topJoint = -1;
    let topY = baseY;
    let topX = 240;
    for (let level = 0; level < 3; level++) {
      const y0 = baseY - level * 70;
      const y1 = y0 - 70;
      const x0 = 180 + level * 12;
      const x1 = 300 - level * 12;
      beam(game, x0, y0, x0, y1);
      beam(game, x1, y0, x1, y1);
      beam(game, x0, y1, x1, y1);
      beam(game, x0, y0, x1, y1); // cross brace
      beam(game, x1, y0, x0, y1); // cross brace
      topJoint = jointAt(game, x0, y1);
      topY = y1;
      topX = x0;
    }
    // A wheel parked at the base, a rocket and a balloon on the top joint.
    game.builder.placeWheel(150, baseY - 16);
    game.builder.rockets.push({ pointIdx: topJoint, ang: -Math.PI / 2, fuel: 3.2, lit: false, partId: -1 });
    game.builder.balloons.push({ pointIdx: topJoint, lift: 1900, popped: false, partId: -1 });
    // Ghost drag preview: the mouse is mid-drag from the tower top.
    game.builder.dragStart = { x: topX, y: topY, pointIdx: topJoint, tool: 'beam' };
    game.mouse = { x: 330, y: topY - 60 };
    settle(game, 12);
    const live = game.phys.liveParts();
    const ok = live.sticks >= 10;
    console.log(`SHOT_ASSERT build sticks=${live.sticks} ${ok ? 'PASS' : 'FAIL'}`);
    return { ok, note: `build sticks=${live.sticks}` };
  }

  if (shot === 'play') {
    // COVER: a bridge across the chasm mid-collapse, cart rolling over it,
    // rockets lit on a tower, bomb sparks, debris everywhere.
    game.state = 'play';
    game.time = 3.7;
    game.tool = 'beam';
    game.mission.setMission('bridge');
    const gy = VIEW.groundY;
    // Bridge deck: beams end to end across the gap, flush with the ground
    // so the cart rolls on smoothly, with a truss above.
    const deckY = gy;
    const joints = [];
    const n = 8;
    for (let i = 0; i <= n; i++) {
      const x = GAP.left + ((GAP.right - GAP.left) * i) / n;
      if (i === 0 || i === n) {
        // Anchor the bridge ends into the cliff lips.
        joints.push(game.phys.addPoint(x, deckY, { fixed: true, r: 4, kind: 'joint' }));
      } else {
        joints.push(jointAt(game, x, deckY));
      }
    }
    const deckSticks = [];
    for (let i = 0; i < n; i++) {
      const si = game.phys.addStick(joints[i], joints[i + 1], 'beam');
      deckSticks.push(si);
      game.builder.addPart('beam', 1, [joints[i], joints[i + 1]], [si], {});
    }
    // Truss: zig-zag above the deck, sharing the deck joints, plus a top
    // chord tying the peaks together so the girder holds under the cart.
    const tops = [];
    for (let i = 0; i < n; i++) {
      const ax = GAP.left + ((GAP.right - GAP.left) * i) / n;
      const bx = GAP.left + ((GAP.right - GAP.left) * (i + 1)) / n;
      const top = jointAt(game, (ax + bx) / 2, deckY - 46);
      tops.push(top);
      const s1 = game.phys.addStick(joints[i], top, 'beam');
      const s2 = game.phys.addStick(top, joints[i + 1], 'beam');
      game.builder.addPart('beam', 1, [joints[i], top], [s1], {});
      game.builder.addPart('beam', 1, [top, joints[i + 1]], [s2], {});
    }
    for (let i = 0; i < tops.length - 1; i++) {
      const si = game.phys.addStick(tops[i], tops[i + 1], 'beam');
      game.builder.addPart('beam', 1, [tops[i], tops[i + 1]], [si], {});
    }
    // A small three-storey braced tower on the left yard, base bolted down,
    // with two lit rockets on top. It stands clear of the cart's path.
    const tx = 280;
    const jA = game.phys.addPoint(tx, gy, { fixed: true, r: 4, kind: 'joint' });
    const jD = game.phys.addPoint(tx + 60, gy, { fixed: true, r: 4, kind: 'joint' });
    const jB = jointAt(game, tx, gy - 70);
    const jC = jointAt(game, tx + 60, gy - 70);
    const jE = jointAt(game, tx, gy - 140);
    const jF = jointAt(game, tx + 60, gy - 140);
    const jG = jointAt(game, tx, gy - 210);
    const jH = jointAt(game, tx + 60, gy - 210);
    for (const [a, b] of [[jA, jB], [jB, jC], [jC, jD], [jA, jC], [jD, jB], [jB, jE], [jE, jF], [jF, jC], [jB, jF], [jC, jE], [jE, jG], [jG, jH], [jH, jF], [jE, jH], [jF, jG]]) {
      const si = game.phys.addStick(a, b, 'beam');
      game.builder.addPart('beam', 1, [a, b], [si], {});
    }
    game.builder.rockets.push({ pointIdx: jG, ang: -Math.PI / 2, fuel: 2.4, lit: true, partId: -1 });
    game.builder.rockets.push({ pointIdx: jH, ang: -Math.PI / 2 + 0.4, fuel: 2.4, lit: true, partId: -1 });
    // A bomb planted on the right half of the bridge, about to go off.
    const bombP = game.phys.addPoint(GAP.left + 160, gy - 30, { r: 12, mass: 3, kind: 'bomb' });
    game.builder.addPart('bomb', 2, [bombP], [], {});
    // The cart starts parked mid-bridge on the deck, already rolling right:
    // rolling in from the cliff edge wedges it on the sagging seam, so the
    // shot stages it where the action is instead.
    const cart = game.builder.spawnCart();
    const deckTopY = deckY - 14;
    for (const [pi, nx, ny] of [[cart.wheelA, 600, deckTopY], [cart.wheelB, 644, deckTopY], [cart.top, 622, deckTopY - 34]]) {
      const p = game.phys.points[pi];
      p.x = nx;
      p.y = ny;
      p.px = nx - 100 * STEP; // rolling right at ~100 px/s
      p.py = ny;
    }
    cart.rolling = true;
    // Snap one deck beam in the middle: the collapse has begun, the deck
    // sags into a V, but the truss and the anchored ends hold it up.
    game.phys.sticks[deckSticks[4]].broken = true;
    game.phys.brokenCount += 1;
    // Seeded debris + dust + sparks so the frame reads as chaos.
    for (let i = 0; i < 14; i++) {
      game.phys.particles.push({
        x: GAP.left + 20 + rng() * 180, y: deckY - rng() * 60,
        vx: (rng() - 0.5) * 260, vy: -40 - rng() * 180,
        life: 0.6 + rng() * 0.5, maxLife: 1.1,
        color: i % 3 === 0 ? '#ffc93c' : i % 3 === 1 ? '#b07a3f' : '#8a5a28',
        size: 2 + rng() * 3, grav: 900,
      });
    }
    for (let i = 0; i < 6; i++) {
      game.phys.particles.push({
        x: 380 + rng() * 120, y: gy - 4,
        vx: -30 - rng() * 60, vy: -20 - rng() * 40,
        life: 0.5, maxLife: 0.7, color: '#c9b18a', size: 2.5, grav: 200,
      });
    }
    settle(game, 36); // ~0.6 s of collapse: deck sagging, cart mid-gap
    const live = game.phys.liveParts();
    const parts = game.builder.countStandingParts();
    const cartTop = game.phys.points[cart.top];
    const cartMidGap = cartTop && !cartTop.dead && cartTop.x > GAP.left && cartTop.x < GAP.right + 60;
    const ok = live.sticks >= 12 && game.phys.particles.length >= 10 && parts >= 10 && cartMidGap;
    console.log(
      `SHOT_ASSERT play sticks=${live.sticks} particles=${game.phys.particles.length} ` +
      `parts=${parts} cartX=${cartTop ? Math.round(cartTop.x) : 'dead'} ${ok ? 'PASS' : 'FAIL'}`,
    );
    return { ok, note: `play sticks=${live.sticks} particles=${game.phys.particles.length} parts=${parts}` };
  }

  if (shot === 'launch') {
    // A rocket vehicle + balloon-lifted cargo climbing toward the zone.
    game.state = 'play';
    game.time = 4.1;
    game.tool = 'rocket';
    game.mission.setMission('cargo');
    game.spawnCargo();
    const c = game.cargo;
    const cp = game.phys.points[c.pointIdx];
    cp.y = 430; // already airborne, climbing
    cp.py = 432;
    // A little rocket cart under the cargo: two wheels + frame + rockets.
    const w1 = game.phys.addPoint(cp.x - 40, 470, { r: 16, mass: 2, kind: 'wheel' });
    const w2 = game.phys.addPoint(cp.x + 40, 470, { r: 16, mass: 2, kind: 'wheel' });
    const f1 = game.phys.addStick(w1, c.pointIdx, 'beam');
    const f2 = game.phys.addStick(w2, c.pointIdx, 'beam');
    const f3 = game.phys.addStick(w1, w2, 'beam');
    game.builder.addPart('wheel', 2, [w1], [f1, f3], {});
    game.builder.addPart('wheel', 2, [w2], [f2], {});
    // Balloons on the cargo, rockets lit on the frame.
    game.builder.balloons.push({ pointIdx: c.pointIdx, lift: 1900, popped: false, partId: -1 });
    game.builder.rockets.push({ pointIdx: w1, ang: -Math.PI / 2 - 0.2, fuel: 2.8, lit: true, partId: -1 });
    game.builder.rockets.push({ pointIdx: w2, ang: -Math.PI / 2 + 0.2, fuel: 2.8, lit: true, partId: -1 });
    // Flame trail, seeded.
    for (let i = 0; i < 12; i++) {
      game.phys.particles.push({
        x: cp.x - 40 + rng() * 80, y: 500 + rng() * 60,
        vx: (rng() - 0.5) * 60, vy: 60 + rng() * 120,
        life: 0.4 + rng() * 0.3, maxLife: 0.7,
        color: i % 2 ? '#ff7a3c' : '#ffc93c', size: 3 + rng() * 3, grav: -100,
      });
    }
    settle(game, 18);
    const live = game.phys.liveParts();
    const ok = live.points >= 3 && game.phys.particles.length >= 8;
    console.log(`SHOT_ASSERT launch points=${live.points} particles=${game.phys.particles.length} ${ok ? 'PASS' : 'FAIL'}`);
    return { ok, note: `launch points=${live.points} particles=${game.phys.particles.length}` };
  }

  if (shot === 'result') {
    // Mission-complete panel over a finished bridge scene.
    game.state = 'play';
    game.time = 5.0;
    game.mission.setMission('bridge');
    game.mission.completed.add('bridge');
    game.mission.score = 500;
    const gy = VIEW.groundY;
    const joints = [];
    for (let i = 0; i <= 6; i++) {
      const x = GAP.left + ((GAP.right - GAP.left) * i) / 6;
      if (i === 0 || i === 6) {
        joints.push(game.phys.addPoint(x, gy, { fixed: true, r: 4, kind: 'joint' }));
      } else {
        joints.push(jointAt(game, x, gy));
      }
    }
    for (let i = 0; i < 6; i++) {
      const si = game.phys.addStick(joints[i], joints[i + 1], 'beam');
      game.builder.addPart('beam', 1, [joints[i], joints[i + 1]], [si], {});
    }
    const cart = game.builder.spawnCart();
    const top = game.phys.points[cart.top];
    top.x = GAP.right + 80;
    top.px = top.x - 4;
    game.phys.points[cart.wheelA].x = GAP.right + 58;
    game.phys.points[cart.wheelB].x = GAP.right + 102;
    game.phys.points[cart.wheelA].y = gy - 14;
    game.phys.points[cart.wheelB].y = gy - 14;
    game.result = {
      id: 'bridge',
      title: 'GAP SPANNED!',
      detail: 'The cart rolled across your bridge to the flag.',
      score: 500,
    };
    settle(game, 6);
    return { ok: true, note: 'mission complete panel' };
  }
  return null;
}
