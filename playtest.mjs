// TUMBLEWORKS — real-browser playtest + screenshot capture over CDP.
// No dependencies: launches headless Chrome, plays the game with real
// mouse/keyboard events, asserts the run advances, then captures the four
// staged shots (?shot=) into screenshots/. Usage: node playtest.mjs
//   node playtest.mjs            (playtest + all 4 shots)
//   node playtest.mjs shots-only
import { execFile } from 'node:child_process';
import { writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const PORT = 9223;
const BASE = 'http://localhost:8080/';
const HERE = fileURLToPath(new URL('.', import.meta.url));
const SHOTS_DIR = join(HERE, 'screenshots');
const SHOTS = [
  { name: '1-play.jpg', query: '?shot=play&seed=1' },
  { name: '2-build.jpg', query: '?shot=build&seed=1' },
  { name: '3-launch.jpg', query: '?shot=launch&seed=1' },
  { name: '4-result.jpg', query: '?shot=result&seed=1' },
];

const chrome = execFile(
  'google-chrome',
  [
    '--headless=new', '--disable-gpu', '--no-sandbox',
    '--user-data-dir=/tmp/tumble-chrome-play',
    `--remote-debugging-port=${PORT}`,
    '--window-size=1280,720',
    'about:blank',
  ],
  () => {},
);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function getWsUrl() {
  for (let i = 0; i < 30; i++) {
    try {
      const res = await fetch(`http://127.0.0.1:${PORT}/json/list`);
      const targets = await res.json();
      const page = targets.find((t) => t.type === 'page');
      if (page) return page.webSocketDebuggerUrl;
    } catch { /* not up yet */ }
    await sleep(500);
  }
  throw new Error('CDP did not come up');
}

async function main() {
  const shotsOnly = process.argv.includes('shots-only');
  const ws = new WebSocket(await getWsUrl());
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
  let id = 0;
  const pending = new Map();
  const consoleMsgs = [];
  ws.onmessage = (ev) => {
    const m = JSON.parse(ev.data);
    if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
    if (m.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(m.params.type)) {
      consoleMsgs.push(`${m.params.type}: ${m.params.args.map((a) => a.value ?? a.description ?? '').join(' ')}`);
    }
    if (m.method === 'Runtime.exceptionThrown') {
      consoleMsgs.push(`EXCEPTION: ${m.params.exceptionDetails.text} ${m.params.exceptionDetails.exception?.description ?? ''}`);
    }
    if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'log') {
      const text = m.params.args.map((a) => a.value ?? a.description ?? '').join(' ');
      if (text.startsWith('SHOT_ASSERT')) console.log('  ', text);
    }
  };
  const send = (method, params = {}) => new Promise((res) => {
    const mid = ++id;
    pending.set(mid, res);
    ws.send(JSON.stringify({ id: mid, method, params }));
  });
  const evalJs = async (expr) => {
    const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true });
    return r.result?.result?.value;
  };
  const key = async (type, keyName, code, keyCode) => {
    await send('Input.dispatchKeyEvent', { type, key: keyName, code, windowsVirtualKeyCode: keyCode, nativeVirtualKeyCode: keyCode });
  };
  const press = async (keyName, code, keyCode) => {
    await key('keyDown', keyName, code, keyCode);
    await key('keyUp', keyName, code, keyCode);
  };
  // Canvas-space (1280x720) to page pixels, using the live rect.
  const toPage = async (cx, cy) => {
    const rect = await evalJs(`(() => { const r = document.getElementById('game').getBoundingClientRect(); return { left: r.left, top: r.top, w: r.width, h: r.height }; })()`);
    return { x: rect.left + (cx / 1280) * rect.w, y: rect.top + (cy / 720) * rect.h };
  };
  const mouse = async (type, cx, cy, button = 'left') => {
    const p = await toPage(cx, cy);
    await send('Input.dispatchMouseEvent', { type, x: Math.round(p.x), y: Math.round(p.y), button, clickCount: 1 });
  };
  const drag = async (x0, y0, x1, y1) => {
    await mouse('mousePressed', x0, y0);
    for (let i = 1; i <= 5; i++) {
      await mouse('mouseMoved', x0 + ((x1 - x0) * i) / 5, y0 + ((y1 - y0) * i) / 5);
      await sleep(60);
    }
    await mouse('mouseReleased', x1, y1);
  };

  await send('Runtime.enable');
  await send('Page.enable');

  if (!shotsOnly) {
    // ---- real playtest: start, build two beams, test the cart ----
    await send('Page.navigate', { url: BASE });
    await sleep(2500);
    console.log('title state:', await evalJs(`window.__tumble && window.__tumble.state`));
    await press('Enter', 'Enter', 13);
    await sleep(800);
    console.log('after Enter:', await evalJs(`window.__tumble.state`));
    // Build: two beams forming a little A-frame on the left yard.
    await press('1', 'Digit1', 49);
    await drag(200, 600, 260, 540);
    await sleep(300);
    await drag(260, 540, 320, 600);
    await sleep(300);
    // A wheel, then TEST (cart rolls).
    await press('2', 'Digit2', 50);
    await mouse('mousePressed', 420, 560);
    await mouse('mouseReleased', 420, 560);
    await sleep(300);
    const built = await evalJs(`(() => { const g = window.__tumble; return { parts: g.builder.parts.length, spent: g.builder.spent, sticks: g.phys.sticks.filter(s => !s.broken).length }; })()`);
    console.log('BUILT:', JSON.stringify(built));
    await press('t', 'KeyT', 84);
    await sleep(2500);
    const snap = await evalJs(`(() => { const g = window.__tumble; const c = g.builder.cart; const top = c ? g.phys.points[c.top] : null; return { state: g.state, mission: g.mission.missionId, testActive: g.mission.testActive, cartX: top ? Math.round(top.x) : null, cartY: top ? Math.round(top.y) : null, broken: g.phys.brokenCount, particles: g.phys.particles.length, score: g.mission.score }; })()`);
    console.log('PLAYTEST SNAPSHOT:', JSON.stringify(snap));
    const shot = await send('Page.captureScreenshot', { format: 'jpeg', quality: 85 });
    writeFileSync('/tmp/tumble-playtest.jpg', Buffer.from(shot.result.data, 'base64'));
    const ok = built && built.parts >= 2 && snap && snap.state === 'play' && snap.cartX !== null && snap.cartX > 450 && consoleMsgs.length === 0;
    console.log(ok ? 'PLAYTEST PASS' : 'PLAYTEST FAIL');
    console.log('console errors/warnings:', consoleMsgs.length ? consoleMsgs : 'none');
    if (!ok) {
      ws.close();
      chrome.kill();
      process.exit(1);
    }
  }

  // ---- staged shots ----
  if (!existsSync(SHOTS_DIR)) mkdirSync(SHOTS_DIR, { recursive: true });
  for (const s of SHOTS) {
    await send('Page.navigate', { url: BASE + s.query });
    await sleep(2200);
    const title = await evalJs(`document.title`);
    const cap = await send('Page.captureScreenshot', { format: 'jpeg', quality: 85 });
    const buf = Buffer.from(cap.result.data, 'base64');
    writeFileSync(join(SHOTS_DIR, s.name), buf);
    console.log(`SHOT ${s.name}: ${buf.length} bytes — ${title}`);
  }
  console.log('console errors/warnings:', consoleMsgs.length ? consoleMsgs : 'none');
  ws.close();
  chrome.kill();
  process.exit(0);
}

main().catch((e) => { console.error('PLAYTEST ERROR', e.message); chrome.kill(); process.exit(1); });
