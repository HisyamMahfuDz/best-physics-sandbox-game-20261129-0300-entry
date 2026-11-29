// TUMBLEWORKS — game loop and state machine.
// One job: wire the pieces together. States: title → play → (result
// overlay) → play. Shot mode (?shot=) renders one staged frame and stops.
import { VIEW, TOOLS, MISSIONS, GAP, SKYLINE_Y, CARGO_ZONE, BUDGET } from './config.js';
import { Input } from './input.js';
import { Sfx } from './audio.js';
import { Physics } from './physics.js';
import { Builder } from './parts.js';
import { MissionTracker } from './missions.js';
import { buildShotScene } from './shots.js';
import {
  drawScene, drawToolbar, drawHud, drawTitle, drawResult,
  toolbarButtons, missionTabs, testButton, clearButton, resetButton,
} from './render.js';

const STEP = 1 / 60;

class Game {
  constructor() {
    this.canvas = document.getElementById('game');
    this.ctx = this.canvas.getContext('2d');
    this.input = new Input(VIEW.w, VIEW.h);
    this.sfx = new Sfx();
    this.phys = new Physics();
    this.builder = new Builder(this.phys);
    this.mission = new MissionTracker();
    this.state = 'title'; // title | play
    this.result = null; // mission-complete overlay record
    this.tool = 'beam';
    this.time = 0;
    this.mouse = { x: 0, y: 0 };
    this.cargo = null; // {pointIdx} for the SKY CARGO mission
    this.best = 0;
    this.shotMode = null;
    this.last = performance.now();
    this.acc = 0;
    this.lastBroken = 0;
    this.lastImpacts = 0;
    this.loadBest();
  }

  loadBest() {
    try {
      this.best = Number(localStorage.getItem('tumbleworks-best') || 0);
    } catch {
      this.best = 0;
    }
  }

  saveBest() {
    try {
      localStorage.setItem('tumbleworks-best', String(Math.floor(this.best)));
    } catch {
      // storage unavailable: best is session-only
    }
  }

  // Fresh yard for a mission: clear parts, spawn the mission's cargo.
  resetMission() {
    this.builder.clearAll();
    this.phys.particles = [];
    this.phys.floaters = [];
    this.phys.brokenCount = 0;
    this.result = null;
    this.mission.testActive = false;
    this.mission.testTime = 0;
    this.mission.surviveTimer = 0;
    this.cargo = null;
    if (this.mission.missionId === 'cargo') this.spawnCargo();
  }

  setMission(id) {
    if (this.mission.missionId === id) return;
    this.mission.setMission(id);
    this.resetMission();
    this.sfx.click();
  }

  spawnCargo() {
    if (this.cargo) return this.cargo;
    const pi = this.phys.addPoint(420, VIEW.groundY - 16, { r: 16, mass: 5, kind: 'crate' });
    this.cargo = { pointIdx: pi };
    return this.cargo;
  }

  start() {
    const params = new URLSearchParams(location.search);
    const shot = params.get('shot');
    const seed = Number(params.get('seed') || 1);
    if (shot) {
      this.shotMode = shot;
      const built = buildShotScene(shot, seed, this);
      if (!built) {
        document.title = 'Tumbleworks — unknown shot';
        return;
      }
      this.render(0);
      document.title = `Tumbleworks — shot ${shot} (${built.note})`;
      return;
    }
    this.render(0);
    requestAnimationFrame((t) => this.frame(t));
  }

  frame(now) {
    const dt = Math.min(0.1, (now - this.last) / 1000);
    this.last = now;
    this.time += dt;
    this.mouse = { x: this.input.mouse.x, y: this.input.mouse.y };
    this.update(dt);
    this.render(dt);
    this.input.endFrame();
    requestAnimationFrame((t) => this.frame(t));
  }

  // Fixed-step physics so the simulation feels the same at any frame rate.
  stepPhysics(dt) {
    this.acc += dt;
    let n = 0;
    while (this.acc >= STEP && n < 5) {
      this.builder.tick(STEP);
      this.phys.step(STEP, (p) => this.builder.forcesFor(p));
      this.phys.sweepLost();
      this.acc -= STEP;
      n++;
    }
    if (n === 5) this.acc = 0;
  }

  update(dt) {
    if (this.input.wasPressed('m')) this.sfx.muted = !this.sfx.muted;

    if (this.state === 'title') {
      const click = this.input.consumeClick();
      if (this.input.wasPressed('Enter', ' ') || click) {
        this.sfx.unlock();
        this.state = 'play';
        this.sfx.place();
      }
      return;
    }

    // Result overlay: N picks the next mission, click keeps building.
    if (this.result) {
      if (this.input.wasPressed('n', 'N')) {
        const idx = MISSIONS.findIndex((m) => m.id === this.mission.missionId);
        const next = MISSIONS[(idx + 1) % MISSIONS.length];
        this.result = null;
        this.setMission(next.id);
        return;
      }
      const click = this.input.consumeClick();
      if (click) {
        this.result = null;
        return;
      }
    }

    // Tool keys.
    for (const t of TOOLS) {
      if (this.input.wasPressed(t.key)) {
        this.tool = t.id;
        this.sfx.click();
      }
    }
    if (this.input.wasPressed('t', 'T')) this.pressTest();
    if (this.input.wasPressed(' ')) this.detonate();
    if (this.input.wasPressed('c', 'C')) {
      this.resetMission();
      this.sfx.click();
    }
    if (this.input.wasPressed('r', 'R')) {
      this.resetMission();
      this.sfx.click();
    }

    // Clicks on chrome first: mission tabs, TEST / CLEAR / RESET, toolbar.
    const click = this.input.consumeClick();
    if (click) {
      if (this.handleChromeClick(click)) return;
    }

    // Canvas building: drag for beams/springs, click for the rest.
    const mx = this.mouse.x;
    const my = this.mouse.y;
    if (my < VIEW.toolbarY - 30 && my > 120) {
      if (this.tool === 'beam' || this.tool === 'spring') {
        if (this.input.mouse.down && !this.builder.dragStart) {
          this.builder.beginDrag(mx, my, this.tool);
        }
        if (!this.input.mouse.down && this.builder.dragStart) {
          const part = this.builder.endDrag(mx, my, this.tool);
          if (part) this.sfx.place();
        }
      } else if (click) {
        this.applyClickTool(mx, my);
      }
    } else if (!this.input.mouse.down) {
      // Released outside the yard: cancel a drag without placing.
      this.builder.dragStart = null;
    }

    // Run the world.
    this.stepPhysics(dt);

    // Sound on fresh breaks and hard landings.
    if (this.phys.brokenCount > this.lastBroken) {
      this.sfx.creak();
      this.lastBroken = this.phys.brokenCount;
    }
    if (this.phys.impacts > this.lastImpacts) {
      this.sfx.thud();
      this.lastImpacts = this.phys.impacts;
    }

    // Mission progress.
    const done = this.mission.update(dt, this);
    if (done) {
      this.result = done;
      this.best = Math.max(this.best, this.mission.score);
      this.saveBest();
      this.sfx.fanfare();
      this.phys.addFloater(VIEW.w / 2, 200, done.title, '#37d67a');
    }
  }

  handleChromeClick(click) {
    for (const tab of missionTabs()) {
      if (click.x > tab.x && click.x < tab.x + tab.w && click.y > tab.y && click.y < tab.y + tab.h) {
        this.setMission(tab.id);
        return true;
      }
    }
    const tb = testButton();
    if (click.x > tb.x && click.x < tb.x + tb.w && click.y > tb.y && click.y < tb.y + tb.h) {
      this.pressTest();
      return true;
    }
    const cb = clearButton();
    if (click.x > cb.x && click.x < cb.x + cb.w && click.y > cb.y && click.y < cb.y + cb.h) {
      this.resetMission();
      this.sfx.click();
      return true;
    }
    const rb = resetButton();
    if (click.x > rb.x && click.x < rb.x + rb.w && click.y > rb.y && click.y < rb.y + rb.h) {
      this.resetMission();
      this.sfx.click();
      return true;
    }
    for (const btn of toolbarButtons()) {
      if (click.x > btn.x && click.x < btn.x + btn.w && click.y > btn.y && click.y < btn.y + btn.h) {
        this.tool = btn.id;
        this.sfx.click();
        return true;
      }
    }
    return false;
  }

  applyClickTool(mx, my) {
    let part = null;
    if (this.tool === 'wheel') part = this.builder.placeWheel(mx, my);
    else if (this.tool === 'ball') part = this.builder.placeBall(mx, my);
    else if (this.tool === 'rocket') part = this.builder.placeRocket(mx, my);
    else if (this.tool === 'bomb') part = this.builder.placeBomb(mx, my);
    else if (this.tool === 'balloon') part = this.builder.placeBalloon(mx, my);
    else if (this.tool === 'erase') part = this.builder.eraseAt(mx, my);
    if (part) {
      if (this.tool === 'erase') this.sfx.snap();
      else this.sfx.place();
    } else if (this.tool !== 'erase') {
      this.mission.note(this.builder.budgetLeft() <= 0 ? 'Budget empty — erase a part to refund it.' : 'Nothing to attach to there — click a joint or a beam end.');
    }
  }

  pressTest() {
    const id = this.mission.missionId;
    this.mission.startTest();
    if (id === 'bridge') {
      const cart = this.builder.spawnCart();
      for (const pi of [cart.wheelA, cart.wheelB, cart.top]) {
        const p = this.phys.points[pi];
        p.px = p.x - 170 * STEP;
        p.py = p.y;
      }
      cart.rolling = true;
      this.mission.note('Cart rolling! Hold your breath…');
    } else if (id === 'tower') {
      this.builder.spawnWrecker();
      this.builder.releaseWrecker();
      this.mission.note('Wrecking ball incoming! Hold the tower up for 5 seconds.');
    } else if (id === 'cargo') {
      const n = this.builder.igniteRockets();
      this.mission.note(n > 0 ? 'Rockets lit! Lift the crate into the green zone.' : 'No rockets lit — bolt rockets or tie balloons to the crate first.');
    } else {
      this.builder.igniteRockets();
      this.builder.spawnWrecker();
      this.builder.releaseWrecker();
      this.mission.note('Rockets lit, wrecking ball swinging. Have fun!');
    }
    this.sfx.whoosh();
  }

  detonate() {
    const n = this.builder.detonateBombs();
    if (n > 0) {
      this.sfx.boom();
      this.phys.addFloater(this.mouse.x, this.mouse.y - 30, `BOOM ×${n}`, '#ff7a3c');
    }
  }

  // One-line live progress for the HUD, per mission.
  missionProgress() {
    const id = this.mission.missionId;
    if (id === 'bridge') {
      const cart = this.builder.cart;
      if (!cart) return 'Press TEST to roll the cart.';
      const top = this.phys.points[cart.top];
      if (!top || top.dead) return 'Cart destroyed — rebuild and press TEST.';
      const pct = Math.max(0, Math.min(100, Math.round(((top.x - (GAP.left - 90)) / (GAP.right + 90 - (GAP.left - 90))) * 100)));
      return `CART ${pct}% across`;
    }
    if (id === 'tower') {
      let minY = VIEW.groundY;
      for (const p of this.phys.points) {
        if (!p.dead && !p.fixed && p.y < minY) minY = p.y;
      }
      const height = Math.round(VIEW.groundY - minY);
      const need = Math.round(VIEW.groundY - SKYLINE_Y);
      if (this.mission.testActive && height >= need) {
        return `HOLDING ${this.mission.surviveTimer.toFixed(1)}s / 5s`;
      }
      return `TOWER ${height}px / ${need}px to the skyline`;
    }
    if (id === 'cargo') {
      if (!this.cargo) return '';
      const p = this.phys.points[this.cargo.pointIdx];
      if (!p || p.dead) return 'Crate lost in the chasm!';
      const z = CARGO_ZONE;
      const dx = Math.max(0, Math.max(z.x - p.x, p.x - (z.x + z.w)));
      const dy = Math.max(0, Math.max(z.y - p.y, p.y - (z.y + z.h)));
      const dist = Math.round(Math.hypot(dx, dy));
      return dist === 0 ? 'IN THE ZONE!' : `CRATE ${dist}px from the zone`;
    }
    return `PARTS ${this.builder.countStandingParts()} standing · BROKE ${this.phys.brokenCount}`;
  }

  render(dt) {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, VIEW.w, VIEW.h);
    drawScene(ctx, this, this.time);
    if (this.state === 'title') {
      drawTitle(ctx, this, this.time);
    } else {
      drawHud(ctx, this);
      drawToolbar(ctx, this);
      if (this.result) drawResult(ctx, this);
    }
  }
}

window.addEventListener('DOMContentLoaded', () => {
  const game = new Game();
  window.__tumble = game; // debug hook for local playtesting
  game.start();
});
