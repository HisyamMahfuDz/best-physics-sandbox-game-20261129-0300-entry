// TUMBLEWORKS — missions: what counts as done, and the score.
// One job: watch the physics world and call a mission complete when its
// goal is visibly met. Nothing here moves a point; it only reads.
import { GAP, SKYLINE_Y, CARGO_ZONE, VIEW } from './config.js';

export class MissionTracker {
  constructor() {
    this.missionId = 'bridge';
    this.completed = new Set(); // mission ids already finished this run
    this.testActive = false; // TEST was pressed for the current mission
    this.testTime = 0; // seconds since TEST
    this.surviveTimer = 0; // tower: seconds the tower held past the line
    this.message = '';
    this.messageTimer = 0;
    this.score = 0;
  }

  setMission(id) {
    this.missionId = id;
    this.testActive = false;
    this.testTime = 0;
    this.surviveTimer = 0;
  }

  startTest() {
    this.testActive = true;
    this.testTime = 0;
    this.surviveTimer = 0;
  }

  note(text) {
    this.message = text;
    this.messageTimer = 2.5;
  }

  // Returns a completion record {id, title, detail} when the mission is
  // finished this frame, or null. Called every frame while playing.
  update(dt, game) {
    if (this.messageTimer > 0) this.messageTimer -= dt;
    if (!this.testActive) return null;
    this.testTime += dt;
    const id = this.missionId;
    if (id === 'bridge') return this.checkBridge(game);
    if (id === 'tower') return this.checkTower(dt, game);
    if (id === 'cargo') return this.checkCargo(game);
    return null;
  }

  checkBridge(game) {
    const cart = game.builder.cart;
    if (!cart) return null;
    const top = game.phys.points[cart.top];
    if (!top || top.dead) {
      if (this.testTime > 1.5 && !this._cartDeadNoted) {
        this._cartDeadNoted = true;
        this.note('The cart broke apart! Brace the bridge and try again.');
      }
      return null;
    }
    // The cart wins when its body crosses the far cliff edge.
    if (top.x > GAP.right + 30 && top.y < VIEW.groundY + 4) {
      return this.finish('bridge', 'GAP SPANNED!', `The cart rolled across your bridge to the flag.`);
    }
    if (top.y > 700) {
      if (!this._cartFellNoted) {
        this._cartFellNoted = true;
        this.note('The cart fell into the chasm! The bridge needs more support.');
      }
      return null;
    }
    return null;
  }

  checkTower(dt, game) {
    // Count live player joints above the skyline.
    let high = 0;
    for (const p of game.phys.points) {
      if (p.dead || p.fixed) continue;
      if (p.y < SKYLINE_Y) high++;
    }
    if (high >= 3) {
      this.surviveTimer += dt;
      if (this.surviveTimer > 5) {
        return this.finish('tower', 'SKYLINE REACHED!', `Your tower stood past the red line for 5 seconds under the wrecking ball.`);
      }
    } else {
      this.surviveTimer = 0;
    }
    return null;
  }

  checkCargo(game) {
    const cargo = game.cargo;
    if (!cargo) return null;
    const p = game.phys.points[cargo.pointIdx];
    if (!p || p.dead) return null;
    const z = CARGO_ZONE;
    if (p.x > z.x && p.x < z.x + z.w && p.y > z.y && p.y < z.y + z.h) {
      return this.finish('cargo', 'CARGO DELIVERED!', `The crate floated into the green zone.`);
    }
    return null;
  }

  finish(id, title, detail) {
    if (this.completed.has(id)) return null;
    this.completed.add(id);
    this.score += 500;
    this.testActive = false;
    return { id, title, detail, score: this.score };
  }

  resetRun() {
    this.completed = new Set();
    this.score = 0;
    this.testActive = false;
    this.testTime = 0;
    this.surviveTimer = 0;
    this._cartDeadNoted = false;
    this._cartFellNoted = false;
  }
}
