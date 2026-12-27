// Kitten Kong. Fixed 60 Hz simulation, drawn to an 800 x 700 world at 2x.
{
const W = 800, H = 700, K = 2, DT = 1 / 60;
const GRAV = 1000, JUMP = 398, RUN = 168, CLIMB = 112, STAR_TIME = 8;
const cv = document.getElementById('game'), c = cv.getContext('2d');
cv.width = W * K; cv.height = H * K;
const { fx } = Sound;
const rand = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.random() * a.length | 0];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), pad = n => String(n).padStart(6, '0');
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

let high = 10000;
try { high = Math.max(high, +localStorage.getItem('kk-high') || 0); } catch {}

const G = { mode: 'title', t: 0, score: 0, lives: 3, stage: 0, loop: 0, paused: false };
let S, plats, ladders, P, voo, things, picks, bolts, bits = [], pops = [], bg, shake = 0;

// ---------------------------------------------------------------- input
const held = {}, tapped = {};
const KEYS = {
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down', Space: 'jump', KeyZ: 'jump', Enter: 'start', KeyP: 'pause', Escape: 'pause', KeyM: 'mute',
};
function press(k) {
  Sound.wake();
  if (!held[k]) tapped[k] = true;
  held[k] = true;
}
const release = k => { held[k] = false; };
addEventListener('keydown', e => {
  const k = KEYS[e.code];
  if (!k || e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.target.closest?.('button') && (k === 'start' || k === 'jump')) return;   // let focused buttons work
  e.preventDefault(); if (!e.repeat) press(k);
});
addEventListener('keyup', e => { if (KEYS[e.code]) release(KEYS[e.code]); });
for (const b of document.querySelectorAll('[data-key]')) {
  b.addEventListener('pointerdown', e => { e.preventDefault(); b.setPointerCapture(e.pointerId); press(b.dataset.key); });
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(ev, () => release(b.dataset.key));
  b.addEventListener('contextmenu', e => e.preventDefault());
}
cv.addEventListener('pointerdown', () => { Sound.wake(); if (G.mode !== 'play' || G.paused) tapped.start = true; });
const muteBtn = document.getElementById('mute'), pauseBtn = document.getElementById('pause');
const showMute = () => { muteBtn.textContent = Sound.muted ? 'Sound off' : 'Sound on'; };
muteBtn.onclick = () => { Sound.wake(); Sound.toggle(); showMute(); }; showMute();
pauseBtn.onclick = () => { tapped.pause = true; pauseBtn.blur(); };
const letGo = () => { for (const k in held) held[k] = false; if (G.mode === 'play') G.paused = true; };
addEventListener('blur', letGo);
document.addEventListener('visibilitychange', () => { if (document.hidden) letGo(); });
let padWas = {};
function readPad() {
  const g = [...(navigator.getGamepads?.() || [])].find(Boolean); if (!g) return;
  const b = i => g.buttons[i]?.pressed, now = {
    left: b(14) || g.axes[0] < -.4, right: b(15) || g.axes[0] > .4, up: b(12) || g.axes[1] < -.5, down: b(13) || g.axes[1] > .5,
    jump: b(0), start: b(9) && G.mode !== 'play', pause: b(9) && G.mode === 'play' };
  for (const k in now) if (!!now[k] !== !!padWas[k]) now[k] ? press(k) : release(k);
  padWas = now;
}

// ---------------------------------------------------------------- setup
const yAt = (p, x) => p.y1 + (p.y2 - p.y1) * clamp((x - p.x1) / (p.x2 - p.x1), 0, 1);
const speedUp = () => 1 + G.loop * .13;

function loadStage() {
  S = STAGES[G.stage];
  plats = S.plats.map(([x1, y1, x2, y2, dir]) => ({ x1, y1, x2, y2, dir: dir ?? 0 }));
  for (const l of S.lifts || []) plats.push({ lift: l, dir: 0, dx: 0, dy: 0 });
  G.clock = 0; moveLifts(0);
  ladders = S.ladders.map(([x, a, b]) => ({ x, top: yAt(plats[a], x), bot: yAt(plats[b], x), a: plats[a], b: plats[b] }));
  picks = S.items.map(([kind, x, p]) => ({ kind, x, y: yAt(plats[p], x) }));
  bolts = (S.pull || []).map(([x, p]) => ({ x, y: yAt(plats[p], x) }));
  bits = []; pops = [];
  G.hasKey = !S.items.some(i => i[0] === 'key'); G.bonus = 5000;
  bg = Art.skyline(S.sky, W, H, K);
  spawn();
}
function spawn() {
  const [x, p] = S.start;
  P = { x, y: yAt(plats[p], x), vx: 0, vy: 0, on: plats[p], face: x > 400 ? -1 : 1, lad: null, anim: 0, coyote: 0, buf: 0, star: 0, safe: 1.5, squash: 0 };
  voo = { x: S.voo[0], y: plats[S.voo[1]].y1, st: 'roar', t: .9, face: -1, held: null };
  things = [];
  for (const [mx, p, min = plats[p].x1] of S.mice || []) things.push(thing('mouse', mx, yAt(plats[p], mx), { st: 'roll', on: plats[p], dir: -1, patrol: true, min }));
}
const thing = (kind, x, y, o) => ({ kind, d: HAZARDS[kind], x, y, vx: 0, vy: 0, rot: 0, st: 'air', dir: 1, age: 0, ...o });

function newGame() { G.score = 0; G.lives = 3; G.stage = 0; G.loop = 0; G.next1up = 20000; card(); }
function card() { loadStage(); set('card'); Sound.stop(); fx.roar(); }
function set(mode) { G.mode = mode; G.t = 0; }
function add(n, x, y) {
  G.score += n;
  if (x != null) pops.push({ s: String(n), x, y, t: 0 });
  if (G.score >= G.next1up) { G.next1up += 30000; oneUp(P.x, P.y - 60); }
  if (G.score > high) { high = G.score; try { localStorage.setItem('kk-high', high); } catch {} }
}
function oneUp(x, y) { G.lives = Math.min(G.lives + 1, 6); fx.life(); pops.push({ s: '1UP', x, y, t: 0, big: true }); }
function burst(x, y, colors, n = 12, v = 190) {
  for (let i = 0; i < n; i++) bits.push({ x, y, vx: rand(-v, v), vy: rand(-v * 1.4, 0), c: pick(colors), t: rand(.4, .9), r: rand(2, 5) });
}

// ---------------------------------------------------------------- simulation
function moveLifts(dt) {
  G.clock += dt;
  for (const p of plats) if (p.lift) {
    const l = p.lift, a = (G.clock / l.period) * Math.PI * 2 + l.phase;
    const x = l.x + Math.sin(a) * l.ax - l.w / 2, y = l.y + Math.sin(a) * l.ay;
    p.dx = x - (p.x1 ?? x); p.dy = y - (p.y1 ?? y);
    p.x1 = x; p.x2 = x + l.w; p.y1 = p.y2 = y;
  }
}
// First platform a falling point crossed this frame.
function landing(x, y0, y1) {
  let best = null;
  for (const p of plats) if (x >= p.x1 && x <= p.x2) {
    const y = yAt(p, x);
    if (y0 <= y - Math.min(p.dy || 0, 0) + 3 && y1 >= y && (!best || y < yAt(best, x))) best = p;
  }
  return best;
}

function player(dt) {
  const mx = (held.right ? 1 : 0) - (held.left ? 1 : 0), my = (held.down ? 1 : 0) - (held.up ? 1 : 0);
  P.buf = tapped.jump ? .12 : P.buf - dt;
  P.star = Math.max(0, P.star - dt); P.safe = Math.max(0, P.safe - dt); P.squash = Math.max(0, P.squash - dt * 5);

  if (P.lad) {
    const l = P.lad;
    P.y = clamp(P.y + my * CLIMB * dt, l.top, l.bot);
    if (my) { const a = P.anim; P.anim += dt * 7; if ((a | 0) !== (P.anim | 0)) fx.climb(); }
    if (P.y <= l.top) { P.on = l.a; P.lad = null; }
    else if (P.y >= l.bot && my >= 0) { P.on = l.b; P.lad = null; }
    P.vx = 0; P.vy = 0;
    return;
  }
  if (my && P.on) for (const l of ladders) if (Math.abs(l.x - P.x) < 17) {
    if ((my < 0 && l.b === P.on) || (my > 0 && l.a === P.on)) {
      P.lad = l; P.x = l.x; P.y += my * 3; P.on = null; P.anim = 0; return;
    }
  }
  const accel = P.on ? 1500 : 750, want = mx * RUN;
  P.vx += clamp(want - P.vx, -accel * dt, accel * dt);
  if (mx) P.face = mx;
  if (P.on) {
    if (P.on.lift) { P.x += P.on.dx; P.y += P.on.dy; }
    P.coyote = .09;
    if (Math.abs(P.vx) > 12) { const a = P.anim; P.anim += dt * 9; if ((a | 0) !== (P.anim | 0)) fx.step(); } else P.anim = 0;
  } else P.coyote -= dt;
  P.x = clamp(P.x + P.vx * dt, 16, W - 16);

  if (P.buf > 0 && P.coyote > 0) {
    P.vy = -JUMP; P.on = null; P.coyote = 0; P.buf = 0; fx.jump();
    for (const t of things) t.jumped = false;
  }
  if (P.on) {
    if (P.x < P.on.x1 - 6 || P.x > P.on.x2 + 6) P.on = null; else { P.y = yAt(P.on, P.x); return; }
    P.vy = 0;
  }
  const y0 = P.y;
  P.vy = Math.min(P.vy + GRAV * dt * (P.vy < 0 && !held.jump ? 1.12 : 1), 620);
  P.y += P.vy * dt;
  if (P.vy >= 0) {
    const p = landing(P.x, y0, P.y) || landing(P.x - 9 * P.face, y0, P.y);
    if (p) { P.on = p; P.y = yAt(p, P.x); P.vy = 0; P.squash = 1; }
  }
  if (P.y > H + 60) die();
}

function throwOne() {
  const kind = voo.held, side = voo.face, x0 = voo.x + side * 150, y0 = voo.y - 88;
  if (kind === 'pot') {   // lobbed straight at Gatsby, with a warning marker
    const on = P.on || plats.filter(p => P.x >= p.x1 && P.x <= p.x2 && yAt(p, P.x) >= P.y - 4).sort((a, b) => yAt(a, P.x) - yAt(b, P.x))[0];
    const tx = clamp(P.x + P.vx * .35, 20, W - 20), ty = on ? yAt(on, tx) : P.y;
    lob(kind, x0, y0, tx, ty - 14, 1.45, { target: [tx, ty] });
  } else {
    const zones = S.land, z = zones.length > 1 ? zones[side < 0 ? 0 : 1] : zones[0], tx = rand(z[0], z[1]);
    lob(kind, x0, y0, tx, yAt(plats[z[2]], tx) - HAZARDS[kind].r, 1.05, { until: true });
  }
  fx.toss();
}
function lob(kind, x0, y0, x1, y1, T, o) {
  const g = 900;
  things.push(thing(kind, x0, y0, { ...o, vx: (x1 - x0) / T, vy: (y1 - y0) / T - g * T / 2, g, ghost: T - .06, dir: Math.sign(x1 - x0) || 1 }));
}

function boss(dt) {
  voo.t -= dt;
  if (voo.t > 0) return;
  if (voo.st === 'wind') { voo.st = 'swipe'; voo.t = .42; throwOne(); voo.held = null; }
  else if (voo.st === 'idle') {
    if (S.land.length > 1) voo.face = pick([-1, 1]);
    voo.held = pick(S.throws); voo.st = 'wind'; voo.t = .5;
  } else {
    voo.st = 'idle'; voo.t = Math.max(.7, (S.every - .9) / speedUp() + rand(-.45, .45));
    if (Math.random() < .12) { voo.st = 'roar'; voo.t = .8; fx.roar(); }
  }
}

function heading(p, t) {
  if (p.y1 !== p.y2) return p.y2 > p.y1 ? 1 : -1;
  const mid = (p.x1 + p.x2) / 2;
  if (p.dir === 'in') return t.x < mid ? 1 : -1;
  if (p.dir === 'out') return t.x < mid ? -1 : 1;
  return p.dir || t.dir;
}
function smash(t, pts) {
  t.dead = true; fx.smash();
  burst(t.x, t.y, { pot: ['#d9702a', '#8a3f16', '#3fae3a'], cushion: ['#a63fd6', '#e6a8ff', '#fff'], shoe: ['#e4213f', '#fff'], mouse: ['#9a9aa8', '#ff9bb0'] }[t.kind] || ['#d98c22', '#8a5314', '#c9c9d6'], 14);
  if (pts) add(pts, t.x, t.y - 16);
}

function hazards(dt) {
  const sp = speedUp();
  for (const t of things) {
    const d = t.d; t.age += dt;
    if (t.st === 'air') {
      const y0 = t.y + d.r; t.vy += (t.g || 1000) * dt; t.x += t.vx * dt; t.y += t.vy * dt;
      t.rot += dt * 7 * Math.sign(t.vx || 1);
      if (t.ghost > 0) { t.ghost -= dt; continue; }
      if (t.kind === 'pot') { if (t.y >= t.target[1] - d.r) smash(t); continue; }
      const p = t.vy > 0 && landing(t.x, y0 - 2, t.y + d.r);
      if (p) {
        t.on = p; t.y = yAt(p, t.x) - d.r; t.dir = heading(p, t); t.g = 0;
        if (d.hop) { t.vy = -d.hop; t.vx = t.dir * d.speed * sp; if (Math.abs(t.x - P.x) < 260) fx.bounce(); }
        else { t.st = 'roll'; fx.bounce(); }
      }
    } else if (t.st === 'roll') {
      const p = t.on, x0 = t.x;
      t.x += t.dir * d.speed * sp * dt + (p.lift ? p.dx : 0);
      if (t.patrol && (t.x < t.min + 14 || t.x > p.x2 - 14)) { t.x = clamp(t.x, t.min + 14, p.x2 - 14); t.dir *= -1; }
      if (d.spin) t.rot += t.dir * dt * 8; else t.rot = Math.atan2(p.y2 - p.y1, p.x2 - p.x1) + Math.sin(t.age * 22) * .06;
      if (t.x < p.x1 || t.x > p.x2) { t.st = 'air'; t.vx = t.dir * 58; t.vy = 0; t.on = null; }
      else {
        t.y = yAt(p, t.x) - d.r;
        if (d.ladder && !t.patrol) for (const l of ladders) if (l.a === p && (x0 - l.x) * (t.x - l.x) <= 0 && x0 !== t.x) {
          if (P.y > l.top + 20 && P.lad !== l && Math.random() < d.ladder) { t.st = 'ladder'; t.lad = l; t.x = l.x; break; }
        }
      }
    } else {
      t.y += 128 * sp * dt; t.rot = d.spin ? t.rot + dt * 5 : t.dir * Math.PI / 2;
      if (t.y + d.r >= t.lad.bot) { t.on = t.lad.b; t.st = 'roll'; t.y = t.lad.bot - d.r; t.dir = heading(t.on, t); }
    }
    if (t.y > H + 50 || t.x < -40 || t.x > W + 40) t.dead = true;
  }
  // contact
  for (const t of things) {
    if (t.dead || t.ghost > .1) continue;
    const r = t.d.r, half = P.on || P.lad ? 11 : 8, feet = P.on || P.lad ? 3 : 11;   // tucked paws: forgiving mid-jump
    const nx = clamp(t.x, P.x - half, P.x + half), ny = clamp(t.y, P.y - 38, P.y - feet);
    if (Math.hypot(t.x - nx, t.y - ny) < r - 2) {
      if (P.star) smash(t, 300); else if (!P.safe) { die(); break; }
    } else if (!P.on && !P.lad && !t.jumped && t.st !== 'ladder' && Math.abs(t.x - P.x) < 13 && t.y > P.y && t.y - P.y < 80) {
      t.jumped = true; add(100, P.x, P.y - 54); fx.over();
    }
  }
  things = things.filter(t => !t.dead);
}

function pickups() {
  for (const i of picks) if (Math.abs(i.x - P.x) < 28 && P.y > i.y - 46 && P.y - 44 < i.y) {
    i.got = true;
    burst(i.x, i.y - 18, ['#ffd23d', '#fff', '#ff3fa4'], 8, 120);
    if (i.kind === 'oneup') oneUp(i.x, i.y - 40);
    else {
      add(PICKUPS[i.kind].score, i.x, i.y - 40);
      if (i.kind === 'star') { P.star = STAR_TIME; Sound.play('star'); fx.key(); }
      else if (i.kind === 'key') { G.hasKey = true; fx.key(); }
      else fx.pick();
    }
  }
  picks = picks.filter(i => !i.got);
  for (const b of bolts) if (!b.out && P.on && Math.abs(b.x - P.x) < 13 && Math.abs(b.y - P.y) < 8) {
    b.out = true; add(100, b.x, b.y - 50); fx.bolt(); burst(b.x, b.y, ['#ffd23d', '#fff'], 8, 150);
  }
}

function die() {
  if (G.mode !== 'play') return;
  set('dying'); Sound.stop(); fx.hurt(); P.lad = null; P.vy = -330; shake = .35; voo.held = null;
}
function win() {
  Sound.stop(); fx.win(); things.forEach(t => smash(t)); things = []; add(G.bonus);
  P.vx = 0; voo.held = null; voo.st = 'sit'; set('win');
}
function nextStage() {
  if (++G.stage >= STAGES.length) { G.stage = 0; G.loop++; set('ending'); Sound.play('teal'); } else card();
}

function play(dt) {
  moveLifts(dt); player(dt);
  if (G.mode !== 'play') return;
  const starry = P.star > 0; Sound.play(starry ? 'star' : S.sky);
  boss(dt); pickups(); hazards(dt);
  if (G.mode !== 'play') return;
  G.bonus = Math.max(0, 5000 - Math.floor(G.clock / 1.6) * 100);
  // Voo herself hurts, star or not
  if (P.y > voo.y - 105 && P.y - 40 < voo.y && Math.abs(P.x - voo.x) < 58 && !P.safe) return die();
  if (S.bolts) {
    if (bolts.every(b => b.out)) { set('topple'); Sound.stop(); fx.crash(); fx.roar(); things.forEach(t => smash(t)); things = []; picks = []; shake = 1.2; voo.held = null; }
  } else if (Math.abs(P.x - S.stash[0]) < 48 && Math.abs(P.y - plats[S.stash[1]].y1) < 26) {
    if (G.hasKey) win();
    else if (!(G.nag > 0)) { G.nag = 1.6; fx.locked(); pops.push({ s: 'Locked! Find the key', x: S.stash[0] + 60, y: P.y - 86, t: -.6, big: true }); }
  }
  G.nag = Math.max(0, (G.nag || 0) - dt);
}

function update(dt) {
  G.t += dt; shake = Math.max(0, shake - dt);
  const go = tapped.start || tapped.jump;
  if (tapped.mute) { Sound.toggle(); showMute(); }
  if (tapped.pause && G.mode === 'play') { G.paused = !G.paused; if (G.paused) Sound.stop(); }
  else if (G.paused && go) G.paused = false;
  else if (!G.paused) {
    if (G.mode === 'title') { if (go && G.t > .3) newGame(); }
    else if (G.mode === 'card') { if (G.t > 3.6 || (go && G.t > .5)) set('play'); }
    else if (G.mode === 'play') play(dt);
    else if (G.mode === 'dying') {
      if (G.t > .45) { P.vy += 900 * dt; P.y += P.vy * dt; }
      if (G.t > 2.1) { if (--G.lives > 0) { spawn(); set('play'); } else { G.lives = 0; set('over'); fx.over2(); } }
    } else if (G.mode === 'topple') {
      if (G.t > 3.4) { P.x = 90; P.y = 668; P.face = 1; win(); }
    } else if (G.mode === 'win') {
      if (Math.random() < .2) bits.push({ x: P.x + rand(-30, 30), y: P.y - 60, vx: rand(-20, 20), vy: -90, heart: true, t: 1.1, r: 1 });
      if (G.t > 3.2 || (go && G.t > 1)) nextStage();
    } else if (G.mode === 'ending') { if (go && G.t > 1) card(); }
    else if (G.mode === 'over') { if (go && G.t > .8) { set('title'); } }
    for (const b of bits) { b.t -= dt; if (!b.heart) b.vy += 700 * dt; b.x += b.vx * dt; b.y += b.vy * dt; }
    bits = bits.filter(b => b.t > 0); for (const p of pops) p.t += dt; pops = pops.filter(p => p.t < 1);
  }
  for (const k in tapped) tapped[k] = false;
}

// ---------------------------------------------------------------- drawing
function drawHud() {
  c.fillStyle = '#05051a'; c.fillRect(0, 0, W, 52); c.fillStyle = '#e8255a'; c.fillRect(0, 50, W, 2);
  const t = (s, x, y, z, col, o) => Art.text(c, s, x, y, z, col, { line: 0, ...o });
  t('1UP', 74, 15, 19, '#ff6b62'); t(pad(G.score), 74, 36, 21, '#fff');
  for (let i = 0; i < G.lives; i++) Art.sprite(c, 'life', 158 + i * 29, 38, 1);
  t('HIGH SCORE', 400, 15, 19, '#ffcf9a'); t(pad(high), 400, 36, 21, '#fff');
  t('BONUS', 594, 15, 19, '#3fc8f5'); t(String(G.bonus), 594, 36, 21, G.bonus < 1000 ? '#ff6b62' : '#fff');
  t('LEVEL', 726, 15, 19, '#fff'); t(`${G.loop + 1}-${G.stage + 1}`, 726, 36, 21, '#fff');
  if (S.items.some(i => i[0] === 'key')) Art.sprite(c, 'key', 510, 40, .6, { alpha: G.hasKey ? 1 : .25 });
}

function drawStash() {
  if (S.bolts) return;
  const x = S.stash[0], y = plats[S.stash[1]].y1, n = G.mode === 'win' ? 1 : 3;
  for (let r = 0; r < n; r++) for (let i = 0; i < 3 - r; i++) Art.sprite(c, 'food', x + (i - (2 - r) / 2) * 32, y - r * 24 + 1, .64);
  if (!G.hasKey) {
    c.fillStyle = 'rgba(20,20,50,.35)'; c.fillRect(x - 54, y - 80, 108, 80);
    c.strokeStyle = '#8fa0c8'; c.lineWidth = 3; c.strokeRect(x - 54, y - 80, 108, 79);
    c.beginPath(); for (let i = -36; i <= 36; i += 18) { c.moveTo(x + i, y - 80); c.lineTo(x + i, y); } c.stroke();
    c.lineWidth = 5; c.strokeStyle = '#dfe6ff'; c.beginPath(); c.arc(x, y - 46, 9, Math.PI, 0); c.stroke();
    c.fillStyle = '#ffc21a'; c.fillRect(x - 14, y - 46, 28, 23); c.fillStyle = '#7a4a00'; c.fillRect(x - 2.5, y - 39, 5, 9);
  }
}

function drawVoo() {
  let { x, y, st, face } = voo; const breathe = 1 + Math.sin(G.clock * 3 + G.t * 2) * .008;
  if (G.mode === 'topple' || (S.bolts && G.mode === 'win')) {
    const q = G.mode === 'win' ? 1 : clamp((G.t - 1.1) / 1.1, 0, 1), fy = y + (668 - y) * q * q;
    Art.sprite(c, q < 1 ? 'voo_roar' : 'voo_sit', x + (q < 1 && G.t < 1.1 && !calm ? Math.sin(G.t * 60) * 3 : 0), fy - (q < 1 ? 60 : 0), 1.3, q < 1 ? { rot: q * 6.283, mid: true } : { sy: .94 });
    if (q === 1) for (let i = 0; i < 4; i++) { const a = G.t * 4 + i * 1.57; Art.sprite(c, 'star', x + 18 + Math.cos(a) * 46, fy - 124 + Math.sin(a) * 11, .36, { mid: true }); }
    return;
  }
  const flip = face < 0;
  if (st === 'swipe') Art.sprite(c, 'voo_swipe', x + face * 32, y + 1, 1.16, { flip: !flip });
  else if (st === 'wind') {
    Art.sprite(c, 'voo_reach', x + face * 14, y + 1, 1.3, { flip, sy: breathe });
    if (voo.held) Art.sprite(c, HAZARDS[voo.held].sprite, x + face * 98, y - 62, HAZARDS[voo.held].scale, { mid: true, rot: Math.sin(G.clock * 30) * .15 });
  } else if (st === 'roar') {
    Art.sprite(c, 'voo_roar', x, y + 1, 1.3, { flip });
    c.strokeStyle = '#ffd21f'; c.lineWidth = 5; c.beginPath();
    for (const a of [-.5, 0, .5]) { const r = 74 + Math.sin(G.clock * 30) * 4; c.moveTo(x + face * r * Math.cos(a), y - 88 + r * Math.sin(a)); c.lineTo(x + face * (r + 17) * Math.cos(a), y - 88 + (r + 17) * Math.sin(a)); }
    c.stroke();
  } else Art.sprite(c, st === 'sit' ? 'voo_angry' : 'voo_sit', x, y + 1, 1.3, { flip, sy: breathe });
  if (st === 'sit') {
    c.strokeStyle = '#ff2b3d'; c.lineWidth = 4; const bx = x + 62, by = y - 128 + Math.sin(G.t * 12) * 2;
    for (const [i, j] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { c.beginPath(); c.moveTo(bx + i * 13, by + j * 4); c.quadraticCurveTo(bx + i * 4, by + j * 4, bx + i * 4, by + j * 13); c.stroke(); }
  }
}

function drawPlayer() {
  const o = { flip: P.face < 0 }, s = .74; let name = 'g_sit', y = P.y + 1;
  if (P.safe && G.mode === 'play' && (G.clock * 14 | 0) % 2) o.alpha = .45;
  if (G.mode === 'win') { name = 'g_win'; y -= Math.abs(Math.sin(G.t * 7)) * 14; }
  else if (G.mode === 'dying') { name = G.t < .45 ? 'g_win' : 'g_jump'; if (G.t > .45) { o.rot = (G.t - .45) * 9 * P.face; o.mid = true; y -= 24; } }
  else if (P.lad) { name = 'g_climb'; o.flip = (P.anim | 0) % 2 === 1; }
  else if (!P.on) { name = 'g_jump'; y -= 4; o.rot = clamp(P.vy / 1400, -.25, .3) * P.face; }
  else if (Math.abs(P.vx) > 12) { name = (P.anim | 0) % 2 ? 'g_run2' : 'g_run1'; o.rot = Math.atan2(P.on.y2 - P.on.y1, P.on.x2 - P.on.x1); }
  else { o.sy = 1 - P.squash * .14 + Math.sin(G.clock * 4) * .01; o.sx = 1 + P.squash * .1; }
  if (P.star && G.mode === 'play' && (P.star > 2 || (P.star * 8 | 0) % 2)) {
    const g = c.createRadialGradient(P.x, P.y - 26, 6, P.x, P.y - 26, 54);
    g.addColorStop(0, `hsla(${G.clock * 400 % 360},100%,70%,.75)`); g.addColorStop(1, 'hsla(50,100%,60%,0)');
    c.fillStyle = g; c.fillRect(P.x - 56, P.y - 82, 112, 112);
    if (Math.random() < .5) bits.push({ x: P.x + rand(-20, 20), y: P.y - rand(5, 45), vx: 0, vy: -60, c: pick(['#ffd23d', '#fff', '#ff3fa4', '#3fc8f5']), t: .5, r: 3 });
  }
  Art.sprite(c, name, P.x, y, s, o);
}

function drawWorld() {
  c.save();
  if (shake && !calm) c.translate(rand(-5, 5) * Math.min(1, shake * 2), rand(-5, 5) * Math.min(1, shake * 2));
  c.drawImage(bg, 0, 0, W, H);
  const fell = S.bolts && (G.mode === 'topple' || G.mode === 'win');
  if (S.crane) Art.sprite(c, 'crane', S.crane[0] + 44, yAt(plats[S.crane[1]], 60), 1.9, { flip: true, alpha: .6 });
  if (S.lifts) for (const p of plats) if (p.lift) {   // lift cables and hook blocks
    const x = (p.x1 + p.x2) / 2, topY = p.lift.ax ? 236 : 52;
    c.strokeStyle = 'rgba(232,170,40,.75)'; c.lineWidth = 2.5; c.setLineDash([4, 2]);
    c.beginPath(); c.moveTo(x, topY); c.lineTo(x, p.y1 - 58); c.stroke(); c.setLineDash([]); c.lineWidth = 2;
    c.beginPath(); c.moveTo(p.x1 + 5, p.y1); c.lineTo(x, p.y1 - 52); c.lineTo(p.x2 - 5, p.y1); c.stroke();
    c.fillStyle = '#f0a81e'; c.fillRect(x - 6, p.y1 - 64, 12, 14); c.fillStyle = '#8a5a08'; c.fillRect(x - 6, p.y1 - 53, 12, 3);
    if (p.lift.ax) { c.fillStyle = '#d99414'; c.fillRect(212, 230, 376, 5); c.fillRect(x - 14, 226, 28, 12); }
  }
  if (!fell) for (const l of ladders) Art.ladder(c, l.x, l.top + 4, l.bot);
  plats.forEach((p, i) => {
    if (!fell || i === 0) return Art.girder(c, p);
    const q = G.mode === 'win' ? 1 : clamp((G.t - 1 - i * .06) / .8, 0, 1), y = p.y1 + (668 - 5 * i - 16 - p.y1) * q * q;
    c.save(); c.translate(400, y); c.rotate((i % 2 ? 1 : -1) * .035 * q); c.translate(-400, -y); Art.girder(c, { ...p, y1: y, y2: y }); c.restore();
  });
  for (const [x, p] of S.crates) Art.sprite(c, 'crate', x, yAt(plats[p], x) + 1, .8);
  for (const b of bolts) if (!b.out) {
    c.fillStyle = '#7a4a00'; c.fillRect(b.x - 9, b.y - 11, 18, 12); c.fillStyle = '#ffc21a'; c.fillRect(b.x - 8, b.y - 10, 16, 7);
    c.fillStyle = '#fff3b0'; c.fillRect(b.x - 6, b.y - 9, 7, 2.5); c.fillStyle = '#ffc21a'; c.fillRect(b.x - 4, b.y - 3, 8, 22);
  }
  drawStash();
  for (const i of picks) Art.sprite(c, i.kind, i.x, i.y - 5 + Math.sin(G.clock * 4 + i.x) * 3, PICKUPS[i.kind].scale);
  drawVoo();
  for (const t of things) {
    if (t.target) {
      const [x, y] = t.target, r = 12 + Math.sin(t.age * 20) * 3;
      c.strokeStyle = '#ff2b3d'; c.lineWidth = 3; c.beginPath(); c.ellipse(x, y, r * 1.6, r * .5, 0, 0, 7); c.stroke();
      Art.text(c, '!', x, y - 24, 26, '#ff4a55');
    }
    Art.sprite(c, t.d.sprite, t.x, t.y, t.d.scale, { mid: true, rot: t.d.face && t.st !== 'air' && t.st !== 'ladder' ? t.rot : t.d.hop && !t.d.tumble ? Math.sin(t.age * 6) * .2 : t.rot, flip: t.d.face ? t.dir > 0 : false });
  }
  drawPlayer();
  for (const b of bits) if (b.heart) Art.sprite(c, 'heart', b.x, b.y, .7, { alpha: Math.min(1, b.t) }); else { c.fillStyle = b.c; c.fillRect(b.x - b.r / 2, b.y - b.r / 2, b.r, b.r); }
  for (const p of pops) Art.text(c, p.s, clamp(p.x, 40, W - 40), p.y - Math.max(0, p.t) * 26, p.big ? 22 : 18, p.big ? '#ffd23d' : '#fff');
  c.restore();
  drawHud();
}

function panel(x, y, w, h, col) { c.fillStyle = '#05051aee'; c.beginPath(); c.roundRect(x, y, w, h, 16); c.fill(); c.strokeStyle = col; c.lineWidth = 4; c.stroke(); }
function portrait(name, x, y, w, col) {
  const [sx, sy, sw, sh] = ATLAS[name], n = Math.min(sw, sh) - 4;
  c.save(); c.beginPath(); c.roundRect(x, y, w, w, 14); c.clip(); c.drawImage(Art.atlas, sx + (sw - n) / 2, sy + 2, n, n, x, y, w, w); c.restore();
  c.strokeStyle = col; c.lineWidth = 4; c.beginPath(); c.roundRect(x, y, w, w, 14); c.stroke();
}
const blink = () => calm || (G.t * 1.8 | 0) % 2 === 0;
const touch = matchMedia('(pointer: coarse)').matches;

function draw() {
  c.setTransform(K, 0, 0, K, 0, 0); c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high';
  if (G.mode === 'title') {
    c.drawImage(Art.title, 0, 0, 598, 536, 0, -9, W, W * 536 / 598);
    const g = c.createLinearGradient(0, 520, 0, H); g.addColorStop(0, 'rgba(5,5,26,0)'); g.addColorStop(.45, 'rgba(5,5,26,.88)'); g.addColorStop(1, '#05051a');
    c.fillStyle = g; c.fillRect(0, 520, W, 180);
    if (blink()) Art.text(c, touch ? 'Tap to start' : 'Press Space to start', 400, 618, 38, '#ffd23d');
    Art.text(c, 'High score ' + pad(high), 400, 664, 23, '#fff');
    return;
  }
  if (G.mode === 'card') {
    c.drawImage(bg, 0, 0, W, H); c.fillStyle = 'rgba(5,5,26,.5)'; c.fillRect(0, 0, W, H);
    panel(90, 120, 620, 440, '#f0189a');
    portrait('face_roar', 130, 162, 210, '#f0189a');
    Art.text(c, `Level ${G.loop + 1}-${G.stage + 1}`, 372, 186, 27, '#3fc8f5', { align: 'left', line: 0 });
    S.name.split(' ').reduce((a, w) => { const l = a[a.length - 1]; (l + ' ' + w).trim().length > 10 ? a.push(w) : a[a.length - 1] = (l + ' ' + w).trim(); return a; }, [''])
      .forEach((l, i) => Art.text(c, l, 372, 232 + i * 48, 48, '#ffd23d', { align: 'left', line: 0 }));
    const kinds = [...new Set(S.throws)]; Art.text(c, 'Voo is throwing', 130, 424, 23, '#ff8fcf', { align: 'left', line: 0 });
    kinds.forEach((k, i) => Art.sprite(c, k, 345 + i * 72, 446, .9));
    let z = 23; c.font = `${z * 1.28}px "Jersey 15", monospace`; const w = c.measureText(S.tip).width; if (w > 540) z *= 540 / w;
    Art.text(c, S.tip, 400, 506, z, '#fff', { line: 0 });
    return;
  }
  if (G.mode === 'ending') {
    c.drawImage(Art.title, 0, 0, 598, 536, 0, -9, W, W * 536 / 598); c.fillStyle = 'rgba(5,5,26,.66)'; c.fillRect(0, 0, W, H);
    panel(90, 110, 620, 470, '#3fc8f5');
    portrait('face_calm', 170, 150, 200, '#3fc8f5'); portrait('face_smug', 430, 150, 200, '#f0189a');
    Art.text(c, 'Treats are shared!', 400, 404, 46, '#ffd23d', { line: 0 });
    Art.text(c, 'But Voo is already climbing back up,', 400, 456, 25, '#fff', { line: 0 });
    Art.text(c, 'and this time she is faster.', 400, 486, 25, '#fff', { line: 0 });
    if (blink()) Art.text(c, touch ? 'Tap to keep climbing' : 'Press Space to keep climbing', 400, 542, 26, '#3fc8f5', { line: 0 });
    return;
  }
  drawWorld();
  if (G.mode === 'win') {
    panel(230, 330, 340, 122, '#ffd23d');
    Art.text(c, S.bolts ? 'Voo is toppled!' : 'Treats secured!', 400, 368, 36, '#ffd23d', { line: 0 }); Art.text(c, `Bonus ${G.bonus}`, 400, 414, 25, '#fff', { line: 0 });
  }
  if (G.mode === 'over') {
    c.fillStyle = 'rgba(5,5,26,.6)'; c.fillRect(0, 0, W, H); panel(170, 170, 460, 390, '#f0189a');
    portrait('face_smug', 315, 200, 170, '#f0189a');
    Art.text(c, 'Game over', 400, 418, 50, '#ff4a55', { line: 0 }); Art.text(c, `You scored ${pad(G.score)}`, 400, 464, 25, '#fff', { line: 0 });
    if (blink()) Art.text(c, touch ? 'Tap to continue' : 'Press Space to continue', 400, 518, 25, '#3fc8f5', { line: 0 });
  }
  if (G.paused) { c.fillStyle = 'rgba(5,5,26,.6)'; c.fillRect(0, 0, W, H); Art.text(c, 'Paused', 400, 330, 60, '#ffd23d'); Art.text(c, touch ? 'Tap to resume' : 'Press Space to resume', 400, 384, 26, '#fff'); }
}

// ---------------------------------------------------------------- loop
let last = 0, acc = 0, manual = false;
function frame(now) {
  if (!manual) {
    readPad();
    acc = Math.min(acc + (now - last) / 1000, .1); last = now;
    while (acc >= DT) { update(DT); acc -= DT; }
    draw();
  }
  requestAnimationFrame(frame);
}
const font = document.fonts?.load('20px "Jersey 15"').catch(() => {});
Promise.all([Art.ready, font]).then(() => {
  for (const el of document.querySelectorAll('canvas[data-sprite]')) {   // icons in the side panels
    const [, , w, h] = ATLAS[el.dataset.sprite], s = Math.min(44 / w, 44 / h); el.width = el.height = 96;
    const x = el.getContext('2d'); x.scale(2, 2); Art.sprite(x, el.dataset.sprite, 24, 24, s, { mid: true });
  }
  requestAnimationFrame(t => { last = t; frame(t); });
}).catch(e => { document.getElementById('error').textContent = e.message; });

// Handle for tests and tinkering: KK.jump(2) in the console goes to level 1-3.
window.KK = {
  G, held, tapped, get P() { return P; }, get things() { return things; }, get voo() { return voo; }, get bolts() { return bolts; }, get plats() { return plats; }, get ladders() { return ladders; }, get picks() { return picks; },
  jump(stage, loop = 0) { newGame(); G.stage = stage; G.loop = loop; card(); },
  step(n = 1, show = true) { manual = true; while (n--) update(DT); if (show) draw(); },
};
}
