// TUMBLEWORKS — every pixel the player sees.
// One job: draw the yard, the parts, the particles, the toolbar, the HUD,
// the title and the result panel. No game logic lives here.
import { VIEW, PALETTE, TOOLS, BUDGET, GAP, SKYLINE_Y, CARGO_ZONE, MISSIONS } from './config.js';

const TOOLBAR = { x: 8, y: VIEW.toolbarY, w: 1264, h: 56, btnW: 128, gap: 6 };

export function toolbarButtons() {
  const btns = [];
  for (let i = 0; i < TOOLS.length; i++) {
    btns.push({
      id: TOOLS[i].id,
      x: TOOLBAR.x + 8 + i * (TOOLBAR.btnW + TOOLBAR.gap),
      y: TOOLBAR.y + 6,
      w: TOOLBAR.btnW,
      h: 44,
    });
  }
  return btns;
}

export function missionTabs() {
  return MISSIONS.map((m, i) => ({
    id: m.id,
    x: 12 + i * 132,
    y: 10,
    w: 124,
    h: 30,
  }));
}

export function testButton() {
  return { x: VIEW.w - 268, y: 10, w: 120, h: 30 };
}

export function clearButton() {
  return { x: VIEW.w - 140, y: 10, w: 60, h: 30 };
}

export function resetButton() {
  return { x: VIEW.w - 72, y: 10, w: 60, h: 30 };
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function drawScene(ctx, game, time) {
  const { phys } = game;
  ctx.save();
  if (phys.shake > 0.3) {
    ctx.translate((Math.random() - 0.5) * phys.shake, (Math.random() - 0.5) * phys.shake);
  }
  drawSky(ctx, time);
  drawHills(ctx);
  drawYard(ctx, game);
  drawCargoZone(ctx, game, time);
  drawSkyline(ctx, game);
  drawCrane(ctx);
  drawParts(ctx, game, time);
  drawCart(ctx, game, time);
  drawWrecker(ctx, game);
  drawParticles(ctx, game);
  drawFloaters(ctx, game);
  ctx.restore();
}

function drawSky(ctx, time) {
  const g = ctx.createLinearGradient(0, 0, 0, VIEW.h);
  g.addColorStop(0, PALETTE.skyTop);
  g.addColorStop(1, PALETTE.skyBottom);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  // Sun.
  ctx.fillStyle = '#ffd94a';
  ctx.beginPath();
  ctx.arc(1120, 90, 42, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 217, 74, 0.25)';
  ctx.beginPath();
  ctx.arc(1120, 90, 62, 0, Math.PI * 2);
  ctx.fill();
  // Drifting clouds.
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  for (let i = 0; i < 4; i++) {
    const cx = ((i * 340 + time * 12) % 1500) - 120;
    const cy = 60 + i * 38;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 62, 20, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 44, cy + 6, 44, 16, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Birds crossing the sky.
  ctx.strokeStyle = 'rgba(60, 60, 60, 0.7)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 3; i++) {
    const bx = ((i * 480 + time * 26) % 1500) - 100;
    const by = 150 + i * 46 + Math.sin(time * 2 + i) * 6;
    ctx.beginPath();
    ctx.moveTo(bx - 10, by);
    ctx.quadraticCurveTo(bx - 3, by - 7, bx, by);
    ctx.quadraticCurveTo(bx + 3, by - 7, bx + 10, by);
    ctx.stroke();
  }
}

function drawHills(ctx) {
  ctx.fillStyle = PALETTE.hillFar;
  ctx.beginPath();
  ctx.moveTo(0, VIEW.groundY);
  ctx.quadraticCurveTo(300, 480, 640, VIEW.groundY);
  ctx.quadraticCurveTo(980, 500, 1280, VIEW.groundY);
  ctx.lineTo(1280, VIEW.groundY);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.hillNear;
  ctx.beginPath();
  ctx.moveTo(0, VIEW.groundY);
  ctx.quadraticCurveTo(420, 540, 900, VIEW.groundY);
  ctx.quadraticCurveTo(1120, 560, 1280, VIEW.groundY);
  ctx.closePath();
  ctx.fill();
}

function drawYard(ctx, game) {
  // Ground slabs, split by the chasm.
  for (const [x0, x1] of [[0, GAP.left], [GAP.right, VIEW.w]]) {
    ctx.fillStyle = PALETTE.ground;
    ctx.fillRect(x0, VIEW.groundY, x1 - x0, VIEW.h - VIEW.groundY);
    ctx.fillStyle = PALETTE.groundTop;
    ctx.fillRect(x0, VIEW.groundY, x1 - x0, 12);
    // Grass tufts.
    ctx.strokeStyle = '#4e9a33';
    ctx.lineWidth = 2;
    for (let x = x0 + 14; x < x1 - 10; x += 46) {
      ctx.beginPath();
      ctx.moveTo(x, VIEW.groundY);
      ctx.lineTo(x - 4, VIEW.groundY - 9);
      ctx.moveTo(x + 6, VIEW.groundY);
      ctx.lineTo(x + 10, VIEW.groundY - 8);
      ctx.stroke();
    }
  }
  // Chasm: dark pit with rock faces and a warning stripe on each lip.
  ctx.fillStyle = '#2b1d16';
  ctx.fillRect(GAP.left, VIEW.groundY, GAP.right - GAP.left, VIEW.h - VIEW.groundY);
  ctx.fillStyle = PALETTE.rock;
  ctx.fillRect(GAP.left - 6, VIEW.groundY, 6, VIEW.h - VIEW.groundY);
  ctx.fillRect(GAP.right, VIEW.groundY, 6, VIEW.h - VIEW.groundY);
  for (const lx of [GAP.left - 34, GAP.right + 8]) {
    ctx.fillStyle = '#ffc93c';
    ctx.fillRect(lx, VIEW.groundY - 4, 26, 4);
    ctx.fillStyle = '#222';
    ctx.fillRect(lx + 6, VIEW.groundY - 4, 5, 4);
    ctx.fillRect(lx + 16, VIEW.groundY - 4, 5, 4);
  }
  // Flag on the far cliff: the bridge mission's finish line.
  const wave = Math.sin(game.time * 3) * 4;
  ctx.strokeStyle = '#5a4632';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(GAP.right + 60, VIEW.groundY);
  ctx.lineTo(GAP.right + 60, VIEW.groundY - 64);
  ctx.stroke();
  ctx.fillStyle = '#ff5a3c';
  ctx.beginPath();
  ctx.moveTo(GAP.right + 60, VIEW.groundY - 64);
  ctx.lineTo(GAP.right + 60 + 34, VIEW.groundY - 54 + wave * 0.3);
  ctx.lineTo(GAP.right + 60, VIEW.groundY - 44);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#333';
  ctx.font = 'bold 11px sans-serif';
  ctx.fillText('FINISH', GAP.right + 44, VIEW.groundY - 72);
}

function drawCargoZone(ctx, game, time) {
  const z = CARGO_ZONE;
  const pulse = 0.5 + Math.sin(time * 2.4) * 0.12;
  ctx.save();
  ctx.globalAlpha = 0.28 + pulse * 0.25;
  ctx.fillStyle = '#37d67a';
  ctx.fillRect(z.x, z.y, z.w, z.h);
  ctx.globalAlpha = 1;
  ctx.strokeStyle = '#1d9e4b';
  ctx.lineWidth = 3;
  ctx.setLineDash([10, 8]);
  ctx.strokeRect(z.x, z.y, z.w, z.h);
  ctx.setLineDash([]);
  ctx.fillStyle = '#14532a';
  ctx.font = 'bold 15px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('CARGO ZONE', z.x + z.w / 2, z.y + z.h / 2 + 5);
  ctx.textAlign = 'left';
  ctx.restore();
}

function drawSkyline(ctx, game) {
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 60, 60, 0.85)';
  ctx.lineWidth = 3;
  ctx.setLineDash([14, 10]);
  ctx.beginPath();
  ctx.moveTo(0, SKYLINE_Y);
  ctx.lineTo(VIEW.w, SKYLINE_Y);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = '#d92b2b';
  ctx.font = 'bold 13px sans-serif';
  ctx.fillText('▲ SKYLINE — build past this line', 14, SKYLINE_Y - 8);
  ctx.restore();
}

function drawCrane(ctx) {
  ctx.strokeStyle = '#8a6a3c';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(1080, VIEW.groundY);
  ctx.lineTo(1080, 410);
  ctx.lineTo(1240, 410);
  ctx.stroke();
  ctx.fillStyle = '#ffc93c';
  ctx.fillRect(1072, 402, 16, 16);
  ctx.fillStyle = '#333';
  ctx.font = 'bold 11px sans-serif';
  ctx.fillText('CRANE', 1092, 398);
}

function partColor(kind, broken) {
  if (broken) return '#6b5a48';
  switch (kind) {
    case 'beam': return PALETTE.wood;
    case 'spring': return '#c9a227';
    case 'rope': return PALETTE.rope;
    default: return PALETTE.metal;
  }
}

function drawParts(ctx, game, time) {
  const { phys, builder } = game;
  // Sticks first (beams, springs, ropes).
  for (const s of phys.sticks) {
    const a = phys.points[s.a];
    const b = phys.points[s.b];
    if (!a || !b || a.dead || b.dead) continue;
    if (s.broken) {
      // A snapped stick dangles as two short stubs.
      ctx.strokeStyle = 'rgba(107, 90, 72, 0.7)';
      ctx.lineWidth = 4;
      const mx = (a.x + b.x) / 2;
      const my = (a.y + b.y) / 2;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(a.x + (mx - a.x) * 0.3, a.y + (my - a.y) * 0.3);
      ctx.moveTo(b.x, b.y);
      ctx.lineTo(b.x + (mx - b.x) * 0.3, b.y + (my - b.y) * 0.3);
      ctx.stroke();
      continue;
    }
    if (s.type === 'spring') {
      drawSpring(ctx, a, b);
    } else if (s.type === 'rope') {
      ctx.strokeStyle = partColor('rope', false);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    } else if (s.type === 'frame') {
      // The cart's steel frame: thin metal, drawn under the crate body.
      ctx.strokeStyle = PALETTE.metalDark;
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    } else {
      ctx.strokeStyle = partColor('beam', false);
      ctx.lineWidth = 9;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
      ctx.strokeStyle = PALETTE.woodDark;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
      // Bolt heads at both ends.
      ctx.fillStyle = '#5d3a1a';
      ctx.beginPath();
      ctx.arc(a.x, a.y, 3.5, 0, Math.PI * 2);
      ctx.arc(b.x, b.y, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Points: joints, wheels, balls, bombs, rockets, balloons.
  for (let i = 0; i < phys.points.length; i++) {
    const p = phys.points[i];
    if (p.dead || p.fixed) continue;
    if (p.kind === 'wheel') drawWheel(ctx, p, game);
    else if (p.kind === 'ball') drawBall(ctx, p);
    else if (p.kind === 'bomb') drawBomb(ctx, p, time);
    else if (p.kind === 'crate') drawCrate(ctx, p);
    else if (p.kind === 'joint') {
      ctx.fillStyle = '#5d3a1a';
      ctx.beginPath();
      ctx.arc(p.x, p.y, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffd94a';
      ctx.beginPath();
      ctx.arc(p.x, p.y, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Rockets bolted on joints, balloons tied to joints.
  for (const r of builder.rockets) {
    const p = phys.points[r.pointIdx];
    if (!p || p.dead) continue;
    drawRocket(ctx, p, r, time);
  }
  for (const b of builder.balloons) {
    const p = phys.points[b.pointIdx];
    if (!p || p.dead || b.popped) continue;
    drawBalloon(ctx, p, b, time);
  }
  // Drag preview: ghost beam from drag start to the mouse.
  if (builder.dragStart && game.mouse) {
    const s = builder.dragStart;
    ctx.save();
    ctx.globalAlpha = 0.65;
    ctx.strokeStyle = s.tool === 'spring' ? '#c9a227' : PALETTE.wood;
    ctx.lineWidth = s.tool === 'spring' ? 3 : 9;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.moveTo(s.x, s.y);
    ctx.lineTo(game.mouse.x, game.mouse.y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
    const len = Math.hypot(game.mouse.x - s.x, game.mouse.y - s.y);
    ctx.fillStyle = '#333';
    ctx.font = 'bold 12px sans-serif';
    ctx.fillText(`${Math.round(len)} px`, game.mouse.x + 12, game.mouse.y - 10);
  }
}

function drawSpring(ctx, a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  ctx.strokeStyle = '#c9a227';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  const coils = 6;
  for (let i = 1; i <= coils; i++) {
    const t = i / (coils + 1);
    const off = (i % 2 ? 9 : -9);
    ctx.lineTo(a.x + dx * t + nx * off, a.y + dy * t + ny * off);
  }
  ctx.lineTo(b.x, b.y);
  ctx.stroke();
}

function drawWheel(ctx, p, game) {
  const spin = (game.time * 2 + p.x * 0.01) % (Math.PI * 2);
  ctx.fillStyle = '#2f3338';
  ctx.beginPath();
  ctx.arc(p.x, p.y, 16, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#5a636e';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(p.x, p.y, 16, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = '#c8cdd3';
  ctx.lineWidth = 3;
  for (let i = 0; i < 3; i++) {
    const a = spin + (i * Math.PI * 2) / 3;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x + Math.cos(a) * 13, p.y + Math.sin(a) * 13);
    ctx.stroke();
  }
  ctx.fillStyle = '#ffc93c';
  ctx.beginPath();
  ctx.arc(p.x, p.y, 4, 0, Math.PI * 2);
  ctx.fill();
}

function drawBall(ctx, p) {
  const g = ctx.createRadialGradient(p.x - 5, p.y - 6, 2, p.x, p.y, 16);
  g.addColorStop(0, '#c8cdd3');
  g.addColorStop(1, '#5a636e');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(p.x, p.y, 14, 0, Math.PI * 2);
  ctx.fill();
}

function drawCrate(ctx, p) {
  const tilt = Math.max(-0.3, Math.min(0.3, (p.x - p.px) * 0.02));
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(tilt);
  ctx.fillStyle = '#c98f3d';
  ctx.fillRect(-16, -16, 32, 32);
  ctx.strokeStyle = '#8a5a28';
  ctx.lineWidth = 2;
  ctx.strokeRect(-16, -16, 32, 32);
  ctx.beginPath();
  ctx.moveTo(-16, -16);
  ctx.lineTo(16, 16);
  ctx.moveTo(16, -16);
  ctx.lineTo(-16, 16);
  ctx.stroke();
  ctx.fillStyle = '#5d3a1a';
  ctx.font = 'bold 10px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('CARGO', 0, 4);
  ctx.textAlign = 'left';
  ctx.restore();
}

function drawBomb(ctx, p, time) {
  ctx.fillStyle = '#1d1d1d';
  ctx.beginPath();
  ctx.arc(p.x, p.y, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#8a8a8a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(p.x, p.y - 12);
  ctx.quadraticCurveTo(p.x + 8, p.y - 22, p.x + 12, p.y - 16);
  ctx.stroke();
  const flick = 2 + Math.sin(time * 14) * 1.5;
  ctx.fillStyle = '#ffcf3c';
  ctx.beginPath();
  ctx.arc(p.x + 12, p.y - 16, flick + 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ff5a3c';
  ctx.beginPath();
  ctx.arc(p.x + 12, p.y - 16, flick, 0, Math.PI * 2);
  ctx.fill();
}

function drawRocket(ctx, p, r, time) {
  const ang = r.ang;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(ang + Math.PI / 2);
  ctx.fillStyle = '#e8e8e8';
  ctx.beginPath();
  ctx.moveTo(0, -16);
  ctx.lineTo(7, 8);
  ctx.lineTo(-7, 8);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ff5a3c';
  ctx.beginPath();
  ctx.moveTo(0, -16);
  ctx.lineTo(4, -6);
  ctx.lineTo(-4, -6);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ff5a3c';
  ctx.beginPath();
  ctx.moveTo(-7, 8);
  ctx.lineTo(-13, 14);
  ctx.lineTo(-7, 12);
  ctx.closePath();
  ctx.moveTo(7, 8);
  ctx.lineTo(13, 14);
  ctx.lineTo(7, 12);
  ctx.closePath();
  ctx.fill();
  if (r.lit && r.fuel > 0) {
    const fl = 16 + Math.sin(time * 30) * 6;
    ctx.fillStyle = '#ff7a3c';
    ctx.beginPath();
    ctx.moveTo(-5, 10);
    ctx.lineTo(0, 10 + fl);
    ctx.lineTo(5, 10);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffc93c';
    ctx.beginPath();
    ctx.moveTo(-3, 10);
    ctx.lineTo(0, 10 + fl * 0.6);
    ctx.lineTo(3, 10);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawBalloon(ctx, p, b, time) {
  const sway = Math.sin(time * 1.8 + p.x * 0.05) * 6;
  const bx = p.x + sway;
  const by = p.y - 46;
  ctx.strokeStyle = '#7a6a5f';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(p.x, p.y);
  ctx.quadraticCurveTo(p.x + sway * 0.5, p.y - 24, bx, by + 16);
  ctx.stroke();
  const g = ctx.createRadialGradient(bx - 8, by - 10, 4, bx, by, 22);
  g.addColorStop(0, '#ff8a7a');
  g.addColorStop(1, '#e23c3c');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(bx, by, 17, 21, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.beginPath();
  ctx.ellipse(bx - 6, by - 9, 4, 6, -0.4, 0, Math.PI * 2);
  ctx.fill();
}

function drawCart(ctx, game, time) {
  const cart = game.builder.cart;
  if (!cart) return;
  const { phys } = game;
  const w1 = phys.points[cart.wheelA];
  const w2 = phys.points[cart.wheelB];
  const top = phys.points[cart.top];
  if (!w1 || !w2 || !top || top.dead) return;
  // Crate body between the wheels.
  ctx.fillStyle = '#c98f3d';
  ctx.strokeStyle = '#8a5a28';
  ctx.lineWidth = 2;
  const cx = (w1.x + w2.x) / 2;
  const cy = (w1.y + w2.y) / 2 - 26;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(Math.atan2(w2.y - w1.y, w2.x - w1.x));
  ctx.fillRect(-26, -18, 52, 36);
  ctx.strokeRect(-26, -18, 52, 36);
  ctx.beginPath();
  ctx.moveTo(-26, -18);
  ctx.lineTo(26, 18);
  ctx.moveTo(26, -18);
  ctx.lineTo(-26, 18);
  ctx.stroke();
  ctx.restore();
}

function drawWrecker(ctx, game) {
  const w = game.builder.wrecker;
  if (!w) return;
  const { phys } = game;
  const ball = phys.points[w.ball];
  if (!ball || ball.dead) return;
  ctx.fillStyle = '#3a3f45';
  ctx.beginPath();
  ctx.arc(ball.x, ball.y, 24, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#222';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(ball.x, ball.y, 24, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#ffc93c';
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('5t', ball.x, ball.y + 5);
  ctx.textAlign = 'left';
}

function drawParticles(ctx, game) {
  for (const pt of game.phys.particles) {
    ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
    ctx.fillStyle = pt.color;
    ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
  }
  ctx.globalAlpha = 1;
}

function drawFloaters(ctx, game) {
  ctx.font = 'bold 16px sans-serif';
  ctx.textAlign = 'center';
  for (const f of game.phys.floaters) {
    ctx.globalAlpha = Math.min(1, f.life);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
}

export function drawToolbar(ctx, game) {
  const { builder, tool } = game;
  ctx.fillStyle = '#2e2620';
  roundRect(ctx, TOOLBAR.x, TOOLBAR.y, TOOLBAR.w, TOOLBAR.h, 10);
  ctx.fill();
  ctx.fillStyle = '#57493a';
  ctx.fillRect(TOOLBAR.x + 8, TOOLBAR.y + 6, 2, 44);
  for (const btn of toolbarButtons()) {
    const t = TOOLS.find((x) => x.id === btn.id);
    const selected = tool === btn.id;
    ctx.fillStyle = selected ? '#ffc93c' : '#4a3f33';
    roundRect(ctx, btn.x, btn.y, btn.w, btn.h, 8);
    ctx.fill();
    ctx.strokeStyle = selected ? '#fff' : '#6b5a48';
    ctx.lineWidth = selected ? 3 : 1;
    roundRect(ctx, btn.x, btn.y, btn.w, btn.h, 8);
    ctx.stroke();
    ctx.fillStyle = selected ? '#222' : '#f0e6d2';
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(t.name, btn.x + btn.w / 2, btn.y + 18);
    ctx.font = '11px sans-serif';
    ctx.fillStyle = selected ? '#444' : '#cbbd9f';
    ctx.fillText(`[${t.key}]  cost ${t.cost}`, btn.x + btn.w / 2, btn.y + 35);
    ctx.textAlign = 'left';
  }
  // Budget readout at the right end of the toolbar.
  const bx = TOOLBAR.x + TOOLBAR.w - 176;
  ctx.fillStyle = '#f0e6d2';
  ctx.font = 'bold 14px sans-serif';
  ctx.fillText(`PARTS ${builder.spent}/${BUDGET}`, bx, TOOLBAR.y + 22);
  ctx.font = '11px sans-serif';
  ctx.fillStyle = builder.budgetLeft() <= 0 ? '#ff8a7a' : '#cbbd9f';
  ctx.fillText(builder.budgetLeft() <= 0 ? 'BUDGET EMPTY' : 'erase refunds its cost', bx, TOOLBAR.y + 40);
}

export function drawHud(ctx, game) {
  const mission = MISSIONS.find((m) => m.id === game.mission.missionId);
  // Mission tabs.
  for (const tab of missionTabs()) {
    const m = MISSIONS.find((x) => x.id === tab.id);
    const selected = m.id === game.mission.missionId;
    ctx.fillStyle = selected ? '#ffc93c' : 'rgba(46, 38, 32, 0.85)';
    roundRect(ctx, tab.x, tab.y, tab.w, tab.h, 7);
    ctx.fill();
    ctx.fillStyle = selected ? '#222' : '#f0e6d2';
    ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = 'center';
    const done = game.mission.completed.has(m.id) ? ' ✓' : '';
    ctx.fillText(m.short + done, tab.x + tab.w / 2, tab.y + 20);
    ctx.textAlign = 'left';
  }
  // TEST / CLEAR / RESET buttons.
  drawSmallButton(ctx, testButton(), game.mission.testActive ? 'TESTING…' : '▶ TEST  [T]', '#37d67a');
  drawSmallButton(ctx, clearButton(), 'CLEAR', '#8a8a8a');
  drawSmallButton(ctx, resetButton(), 'RESET', '#8a8a8a');
  // Score + status line.
  ctx.fillStyle = 'rgba(46, 38, 32, 0.85)';
  roundRect(ctx, 12, 48, 520, 30, 7);
  ctx.fill();
  ctx.fillStyle = '#ffc93c';
  ctx.font = 'bold 14px sans-serif';
  ctx.fillText(`SCORE ${game.mission.score}`, 24, 68);
  ctx.fillStyle = '#f0e6d2';
  ctx.font = '13px sans-serif';
  ctx.fillText(`MISSION: ${mission.name}`, 140, 68);
  // Goal + hint on their own dark panel so clouds never wash them out.
  ctx.fillStyle = 'rgba(46, 38, 32, 0.85)';
  roundRect(ctx, 12, 82, 660, 34, 7);
  ctx.fill();
  ctx.fillStyle = '#cbbd9f';
  ctx.font = '12px sans-serif';
  ctx.fillText(mission.goal, 20, 96);
  ctx.fillStyle = '#8fd0ff';
  ctx.fillText(`Hint: ${mission.hint}`, 20, 113);
  // Live mission progress.
  const prog = game.missionProgress();
  if (prog) {
    ctx.fillStyle = 'rgba(46, 38, 32, 0.85)';
    roundRect(ctx, VIEW.w - 330, 48, 318, 30, 7);
    ctx.fill();
    ctx.fillStyle = '#8fd0ff';
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText(prog, VIEW.w - 318, 68);
  }
  // Toast message.
  if (game.mission.messageTimer > 0) {
    ctx.fillStyle = 'rgba(30, 30, 30, 0.88)';
    const w = ctx.measureText(game.mission.message).width + 32;
    roundRect(ctx, (VIEW.w - w) / 2, 130, w, 34, 8);
    ctx.fill();
    ctx.fillStyle = '#ffd94a';
    ctx.font = 'bold 14px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(game.mission.message, VIEW.w / 2, 152);
    ctx.textAlign = 'left';
  }
  // Tool blurb in the sky band under the mission panel, never over the yard.
  const t = TOOLS.find((x) => x.id === game.tool);
  ctx.fillStyle = 'rgba(46, 38, 32, 0.75)';
  roundRect(ctx, 12, 122, 660, 20, 6);
  ctx.fill();
  ctx.fillStyle = '#e8dcc0';
  ctx.font = '12px sans-serif';
  ctx.fillText(`Tool: ${t.name} — ${t.blurb}`, 20, 136);
}

function drawSmallButton(ctx, b, label, color) {
  ctx.fillStyle = color;
  roundRect(ctx, b.x, b.y, b.w, b.h, 7);
  ctx.fill();
  ctx.fillStyle = '#1d1d1d';
  ctx.font = 'bold 12px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(label, b.x + b.w / 2, b.y + 20);
  ctx.textAlign = 'left';
}

export function drawTitle(ctx, game, time) {
  ctx.fillStyle = 'rgba(20, 26, 40, 0.72)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffc93c';
  ctx.font = 'bold 84px sans-serif';
  ctx.fillText('TUMBLEWORKS', VIEW.w / 2, 190);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText('Build it. Break it. Launch it.', VIEW.w / 2, 236);
  ctx.fillStyle = '#cfe8ff';
  ctx.font = '16px sans-serif';
  ctx.fillText('A 2D physics sandbox — beams, wheels, rockets, bombs and balloons.', VIEW.w / 2, 272);
  ctx.fillText('Bridge the chasm, tower past the skyline, or lift cargo to the green zone.', VIEW.w / 2, 298);
  // Mini control card.
  ctx.fillStyle = 'rgba(255,255,255,0.1)';
  roundRect(ctx, VIEW.w / 2 - 330, 330, 660, 150, 12);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = '15px sans-serif';
  const lines = [
    '1–8  pick a tool    ·    drag to place beams & springs',
    'click a joint to bolt rockets & balloons    ·    T  TEST your build',
    'SPACE  blow all bombs    ·    C  clear    ·    R  restart mission    ·    M  mute',
    'Missions: SPAN THE GAP · TOUCH THE SKY · SKY CARGO · FREE PLAY',
  ];
  lines.forEach((l, i) => ctx.fillText(l, VIEW.w / 2, 364 + i * 30));
  const pulse = 0.7 + Math.sin(time * 4) * 0.3;
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#ffc93c';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText('CLICK OR PRESS ENTER TO START BUILDING', VIEW.w / 2, 540);
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
}

export function drawResult(ctx, game) {
  const r = game.result;
  if (!r) return;
  ctx.fillStyle = 'rgba(20, 26, 40, 0.66)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#37d67a';
  ctx.font = 'bold 64px sans-serif';
  ctx.fillText(r.title, VIEW.w / 2, 250);
  ctx.fillStyle = '#fff';
  ctx.font = '20px sans-serif';
  ctx.fillText(r.detail, VIEW.w / 2, 300);
  ctx.fillStyle = '#ffc93c';
  ctx.font = 'bold 18px sans-serif';
  ctx.fillText(`SCORE ${r.score}  ·  MISSIONS DONE ${game.mission.completed.size}/3  ·  PARTS PLACED ${game.builder.placedCount}`, VIEW.w / 2, 344);
  ctx.fillStyle = '#cfe8ff';
  ctx.font = '16px sans-serif';
  ctx.fillText('Press N for the next mission, or click to keep building.', VIEW.w / 2, 392);
  ctx.textAlign = 'left';
}
