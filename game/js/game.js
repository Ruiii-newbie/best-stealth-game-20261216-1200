'use strict';
/* GALLERY OF THIEVES — a museum heist at night.
   Steal 3 labelled exhibits (Star Sapphire, Golden Mask, Moon Painting)
   from a laser-and-camera museum and reach the getaway van before the
   alarm meter fills or the 180-second clock runs out.
   Guards and cameras sweep vision cones; marble pillars and display
   cases are cover; dark floor patches slow detection, spotlights speed
   it up. Gadgets: 1 Smoke Bomb, 2 Decoy Coin, 3 Laser Cutter. */
const cv = document.getElementById('game');
const ctx = cv.getContext('2d');
const W = 1280, H = 720;
const params = new URLSearchParams(location.search);
const SHOT = params.get('shot') || '';

/* ---------- tiny audio (WebAudio bleeps, no assets) ---------- */
let AC = null, muted = false;
function beep(freq, dur, type, gain, slide) {
  if (muted) return;
  try {
    AC = AC || new (window.AudioContext || window.webkitAudioContext)();
    const o = AC.createOscillator(), g = AC.createGain();
    o.type = type || 'sine'; o.frequency.value = freq;
    if (slide) o.frequency.exponentialRampToValueAtTime(slide, AC.currentTime + dur);
    g.gain.setValueAtTime(gain || 0.05, AC.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, AC.currentTime + dur);
    o.connect(g).connect(AC.destination); o.start(); o.stop(AC.currentTime + dur);
  } catch (e) { /* audio is optional */ }
}
const sfx = {
  step: () => beep(90 + Math.random() * 30, 0.05, 'triangle', 0.012),
  steal: () => { beep(880, 0.12, 'sine', 0.06); setTimeout(() => beep(1320, 0.18, 'sine', 0.06), 90); },
  gadget: () => beep(520, 0.14, 'square', 0.03, 240),
  warn: () => beep(196, 0.16, 'sawtooth', 0.035),
  alarm: () => { beep(740, 0.22, 'square', 0.05, 980); setTimeout(() => beep(980, 0.22, 'square', 0.05, 740), 230); },
  win: () => [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => beep(f, 0.24, 'triangle', 0.06), i * 140)),
  lose: () => [392, 330, 262, 196].forEach((f, i) => setTimeout(() => beep(f, 0.26, 'triangle', 0.06), i * 160)),
};

/* ---------- museum layout (one dense floor: Gallery + Vault wing) ---------- */
// Play field inside the HUD frame.
const FIELD = { x: 34, y: 86, w: 1212, h: 560 };
// Solid cover: walls, marble pillars, display cases. {x,y,w,h,kind,label}
const SOLIDS = [
  // outer wing divider with two door gaps (Gallery | Vault)
  { x: 838, y: 86, w: 22, h: 168, kind: 'wall' },
  { x: 838, y: 322, w: 22, h: 150, kind: 'wall' },
  { x: 838, y: 540, w: 22, h: 106, kind: 'wall' },
  // marble pillars (round cover, drawn as columns)
  { x: 250, y: 210, w: 44, h: 44, kind: 'pillar' }, { x: 250, y: 470, w: 44, h: 44, kind: 'pillar' },
  { x: 520, y: 210, w: 44, h: 44, kind: 'pillar' }, { x: 520, y: 470, w: 44, h: 44, kind: 'pillar' },
  { x: 680, y: 340, w: 44, h: 44, kind: 'pillar' },
  { x: 1010, y: 250, w: 44, h: 44, kind: 'pillar' }, { x: 1010, y: 470, w: 44, h: 44, kind: 'pillar' },
  // display cases / plinths (rectangular cover, labelled)
  { x: 150, y: 330, w: 118, h: 40, kind: 'case', label: 'VASES' },
  { x: 392, y: 330, w: 118, h: 40, kind: 'case', label: 'COINS' },
  { x: 120, y: 140, w: 150, h: 38, kind: 'case', label: 'SCROLLS' },
  { x: 560, y: 140, w: 150, h: 38, kind: 'case', label: 'JEWELS' },
  { x: 120, y: 556, w: 150, h: 38, kind: 'case', label: 'POTTERY' },
  { x: 560, y: 556, w: 150, h: 38, kind: 'case', label: 'CROWNS' },
  { x: 910, y: 140, w: 120, h: 38, kind: 'case', label: 'RELIC' },
  { x: 1120, y: 556, w: 104, h: 38, kind: 'case', label: 'GEMS' },
  // long benches
  { x: 330, y: 560, w: 130, h: 26, kind: 'bench' },
  { x: 330, y: 150, w: 130, h: 26, kind: 'bench' },
  { x: 920, y: 360, w: 140, h: 26, kind: 'bench' },
];
// Dark shadow patches: detection fills at 35% speed while inside.
const SHADOWS = [
  { x: 60, y: 430, w: 170, h: 110 }, { x: 430, y: 430, w: 170, h: 110 },
  { x: 60, y: 200, w: 150, h: 100 }, { x: 600, y: 200, w: 170, h: 100 },
  { x: 880, y: 470, w: 170, h: 110 }, { x: 1060, y: 200, w: 160, h: 100 },
];
// Spotlights: detection fills 2.2x while inside.
const SPOTS = [
  { x: 407, y: 366, r: 74 }, { x: 967, y: 366, r: 74 }, { x: 672, y: 176, r: 62 },
];
const EXHIBITS = [
  { id: 'sapphire', name: 'STAR SAPPHIRE', x: 1180, y: 150, color: '#4db8ff', icon: '◆', value: 400 },
  { id: 'mask', name: 'GOLDEN MASK', x: 196, y: 120, color: '#ffd34d', icon: '◉', value: 300 },
  { id: 'painting', name: 'MOON PAINTING', x: 640, y: 592, color: '#c9a7ff', icon: '▣', value: 350 },
];
const VAN = { x: 44, y: 600, w: 96, h: 44 }; // getaway van, bottom-left dock
// Laser grids: blink on/off; touching a live beam spikes the alarm.
const LASERS = [
  { x1: 294, y1: 210, x2: 294, y2: 470, period: 3.2, phase: 0.0, cut: 0 },
  { x1: 564, y1: 210, x2: 564, y2: 470, period: 3.8, phase: 1.4, cut: 0 },
  { x1: 838, y1: 254, x2: 838, y2: 322, period: 2.6, phase: 0.7, cut: 0 },
  { x1: 838, y1: 472, x2: 838, y2: 540, period: 2.6, phase: 2.0, cut: 0 },
  { x1: 1032, y1: 250, x2: 1032, y2: 470, period: 3.4, phase: 0.4, cut: 0 },
  { x1: 150, y1: 370, x2: 510, y2: 370, period: 4.4, phase: 2.6, cut: 0 },
];
// Security cameras: fixed mounts, sweeping blue cones.
const CAMERAS = [
  { x: 407, y: 96, base: Math.PI / 2, sweep: 0.85, speed: 0.55, phase: 0 },
  { x: 967, y: 96, base: Math.PI / 2, sweep: 0.85, speed: 0.7, phase: 2.1 },
  { x: 672, y: 636, base: -Math.PI / 2, sweep: 0.8, speed: 0.62, phase: 4.0 },
  { x: 1236, y: 366, base: Math.PI, sweep: 0.7, speed: 0.5, phase: 1.2 },
];
function makeGuards() {
  return [
    { x: 407, y: 300, wp: [[407, 300], [407, 470], [640, 470], [640, 300]], i: 0, dir: 0, speed: 62, state: 'patrol', tx: 0, ty: 0, wait: 0 },
    { x: 180, y: 470, wp: [[180, 470], [180, 250], [330, 250], [330, 470]], i: 0, dir: 0, speed: 56, state: 'patrol', tx: 0, ty: 0, wait: 0 },
    { x: 967, y: 300, wp: [[967, 300], [1150, 300], [1150, 500], [967, 500]], i: 0, dir: 0, speed: 68, state: 'patrol', tx: 0, ty: 0, wait: 0 },
    { x: 700, y: 560, wp: [[700, 560], [700, 180], [780, 180], [780, 560]], i: 0, dir: 0, speed: 60, state: 'patrol', tx: 0, ty: 0, wait: 0 },
  ];
}

/* ---------- state ---------- */
let S;
function reset(staged) {
  S = {
    mode: 'title', t: 0, timeLeft: 180, alarm: 0, spotted: false, everSpotted: false,
    player: { x: 100, y: 610, r: 13, dir: -Math.PI / 2, sneak: false, moving: false, stepT: 0 },
    guards: makeGuards(),
    loot: {}, lootCount: 0,
    gadgets: { smoke: 2, decoy: 2, cutter: 1 },
    smokeClouds: [], decoys: [], floaters: [], particles: [],
    msg: '', msgT: 0, shake: 0, paused: false, score: 0, laserGrace: 0,
  };
  LASERS.forEach(l => { l.cut = 0; });
  if (staged === 'play') stageMidHeist();
  if (staged === 'end') stageWin();
  if (staged === 'start') S.mode = 'title';
}
function stageMidHeist() {
  // Cover shot: crouched in shadow between two laser grids, 1/3 stolen,
  // a guard cone sweeping past, camera overhead, alarm ~40% amber.
  S.mode = 'play'; S.timeLeft = 121; S.alarm = 0.40; S.everSpotted = true;
  S.player.x = 452; S.player.y = 478; S.player.dir = -0.5; S.player.sneak = true;
  S.loot = { mask: true }; S.lootCount = 1;
  S.gadgets = { smoke: 2, decoy: 1, cutter: 1 };
  S.guards[0].x = 560; S.guards[0].y = 430; S.guards[0].dir = Math.PI + 0.35;
  S.guards[1].x = 230; S.guards[1].y = 300; S.guards[1].dir = 0.4;
  S.guards[2].x = 1080; S.guards[2].y = 420; S.guards[2].dir = Math.PI;
  S.guards[3].x = 740; S.guards[3].y = 240; S.guards[3].dir = Math.PI / 2;
  S.msg = 'GOLDEN MASK stolen — 2 exhibits to go'; S.msgT = 3;
}
function stageWin() {
  S.mode = 'win'; S.timeLeft = 47; S.alarm = 0.18;
  S.loot = { mask: true, painting: true, sapphire: true }; S.lootCount = 3;
  S.player.x = 130; S.player.y = 612; S.player.dir = Math.PI;
  S.score = computeScore();
}

/* ---------- geometry helpers ---------- */
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const dist = (ax, ay, bx, by) => Math.hypot(bx - ax, by - ay);
function angDiff(a, b) { let d = a - b; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; }
function inRect(x, y, r, pad) { pad = pad || 0; return x >= r.x - pad && x <= r.x + r.w + pad && y >= r.y - pad && y <= r.y + r.h + pad; }
function segHitsRect(x1, y1, x2, y2, r) {
  // sample-free segment vs AABB (slab test)
  let tmin = 0, tmax = 1;
  const dx = x2 - x1, dy = y2 - y1;
  if (Math.abs(dx) < 1e-9) { if (x1 < r.x || x1 > r.x + r.w) return false; }
  else {
    let t1 = (r.x - x1) / dx, t2 = (r.x + r.w - x1) / dx;
    if (t1 > t2) { const t = t1; t1 = t2; t2 = t; }
    tmin = Math.max(tmin, t1); tmax = Math.min(tmax, t2);
    if (tmin > tmax) return false;
  }
  if (Math.abs(dy) < 1e-9) { if (y1 < r.y || y1 > r.y + r.h) return false; }
  else {
    let t1 = (r.y - y1) / dy, t2 = (r.y + r.h - y1) / dy;
    if (t1 > t2) { const t = t1; t1 = t2; t2 = t; }
    tmin = Math.max(tmin, t1); tmax = Math.min(tmax, t2);
    if (tmin > tmax) return false;
  }
  return tmax > 0.02 && tmin < 0.98;
}
function losBlocked(x1, y1, x2, y2) {
  for (const s of SOLIDS) if (segHitsRect(x1, y1, x2, y2, s)) return true;
  return false;
}
function collide(x, y, r) {
  if (x < FIELD.x + r || x > FIELD.x + FIELD.w - r || y < FIELD.y + r || y > FIELD.y + FIELD.h - r) return true;
  for (const s of SOLIDS) {
    const cx = clamp(x, s.x, s.x + s.w), cy = clamp(y, s.y, s.y + s.h);
    if (dist(x, y, cx, cy) < r) return true;
  }
  return false;
}
function inShadow(x, y) { return SHADOWS.some(s => inRect(x, y, s)); }
function inSpot(x, y) { return SPOTS.some(s => dist(x, y, s.x, s.y) < s.r); }
function laserOn(l, t) {
  if (l.cut > 0) return false;
  const ph = ((t + l.phase) % l.period) / l.period;
  return ph < 0.62;
}
function distToSeg(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1, dy = y2 - y1, L2 = dx * dx + dy * dy;
  let t = L2 ? ((px - x1) * dx + (py - y1) * dy) / L2 : 0;
  t = clamp(t, 0, 1);
  return dist(px, py, x1 + t * dx, y1 + t * dy);
}

/* ---------- input ---------- */
const keys = {};
addEventListener('keydown', e => {
  const k = e.key.toLowerCase();
  keys[k] = true;
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
  if (S.mode === 'title' && (k === 'enter' || k === ' ')) startPlay();
  else if ((S.mode === 'win' || S.mode === 'lose') && (k === 'r' || k === 'enter')) { reset(); startPlay(); }
  else if (S.mode === 'play') {
    if (k === 'p') S.paused = !S.paused;
    if (k === 'm') muted = !muted;
    if (k === 'r') { reset(); startPlay(); }
    if (k === 'e') trySteal();
    if (k === '1') useSmoke();
    if (k === '2') useDecoy();
    if (k === '3') useCutter();
  }
});
addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; });
cv.addEventListener('click', () => {
  if (S.mode === 'title') startPlay();
  else if (S.mode === 'win' || S.mode === 'lose') { reset(); startPlay(); }
});
function startPlay() { S.mode = 'play'; S.msg = 'Steal 3 exhibits, then reach the van'; S.msgT = 3.2; beep(660, 0.12, 'triangle', 0.05); }
function say(m) { S.msg = m; S.msgT = 3.2; }
function floater(x, y, text, color) { S.floaters.push({ x, y, text, color: color || '#ffd34d', t: 0 }); }
function burst(x, y, color, n) {
  for (let i = 0; i < (n || 16); i++) {
    const a = Math.random() * Math.PI * 2, v = 30 + Math.random() * 90;
    S.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 30, t: 0, life: 0.5 + Math.random() * 0.5, color });
  }
}

/* ---------- actions ---------- */
function nearExhibit() {
  return EXHIBITS.find(e => !S.loot[e.id] && dist(S.player.x, S.player.y, e.x, e.y) < 46) || null;
}
function trySteal() {
  const e = nearExhibit();
  if (!e) return;
  S.loot[e.id] = true; S.lootCount++;
  S.alarm = clamp(S.alarm + 0.08, 0, 1); // case sensor blip
  burst(e.x, e.y, e.color, 26); floater(e.x, e.y - 34, e.name + ' +' + e.value, e.color);
  sfx.steal();
  say(S.lootCount >= 3 ? 'All 3 exhibits — get to the VAN!' : e.name + ' stolen — ' + (3 - S.lootCount) + ' to go');
}
function useSmoke() {
  if (S.gadgets.smoke <= 0) { say('No smoke bombs left'); return; }
  S.gadgets.smoke--;
  S.smokeClouds.push({ x: S.player.x, y: S.player.y, r: 86, t: 0, life: 5 });
  S.alarm = clamp(S.alarm - 0.18, 0, 1);
  sfx.gadget(); say('Smoke bomb — line of sight broken');
}
function useDecoy() {
  if (S.gadgets.decoy <= 0) { say('No decoy coins left'); return; }
  S.gadgets.decoy--;
  const a = S.player.dir;
  const dx = clamp(S.player.x + Math.cos(a) * 190, FIELD.x + 20, FIELD.x + FIELD.w - 20);
  const dy = clamp(S.player.y + Math.sin(a) * 190, FIELD.y + 20, FIELD.y + FIELD.h - 20);
  S.decoys.push({ x: dx, y: dy, t: 0, life: 4 });
  let best = null, bd = 1e9;
  for (const g of S.guards) { const d = dist(g.x, g.y, dx, dy); if (d < bd) { bd = d; best = g; } }
  if (best) { best.state = 'investigate'; best.tx = dx; best.ty = dy; best.wait = 0; }
  beep(1560, 0.1, 'sine', 0.05); setTimeout(() => beep(2090, 0.14, 'sine', 0.04), 80);
  say('Decoy coin tossed — guard drawn away');
}
function useCutter() {
  if (S.gadgets.cutter <= 0) { say('Laser cutter spent'); return; }
  let best = null, bd = 1e9;
  for (const l of LASERS) {
    const d = distToSeg(S.player.x, S.player.y, l.x1, l.y1, l.x2, l.y2);
    if (d < bd) { bd = d; best = l; }
  }
  if (!best || bd > 150) { say('Move closer to a laser grid to cut it'); return; }
  S.gadgets.cutter--; best.cut = 8;
  burst((best.x1 + best.x2) / 2, (best.y1 + best.y2) / 2, '#ff5a5a', 20);
  sfx.gadget(); say('Laser grid cut for 8 seconds');
}
function computeScore() {
  let s = EXHIBITS.reduce((a, e) => a + (S.loot[e.id] ? e.value : 0), 0);
  if (S.lootCount >= 3) s += Math.round(S.timeLeft) * 2;
  if (!S.everSpotted && S.lootCount >= 3) s += 500; // ghost bonus
  s += (S.gadgets.smoke + S.gadgets.decoy + S.gadgets.cutter) * 25;
  return s;
}

/* ---------- update ---------- */
function moveActor(a, dx, dy, dt) {
  const nx = a.x + dx * dt, ny = a.y + dy * dt;
  if (!collide(nx, a.y, a.r || 13)) a.x = nx;
  if (!collide(a.x, ny, a.r || 13)) a.y = ny;
}
function update(dt) {
  S.t += dt;
  if (S.msgT > 0) S.msgT -= dt;
  for (const f of S.floaters) { f.t += dt; f.y -= 26 * dt; }
  S.floaters = S.floaters.filter(f => f.t < 1.8);
  for (const p of S.particles) { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 140 * dt; }
  S.particles = S.particles.filter(p => p.t < p.life);
  if (S.mode !== 'play' || S.paused) return;

  const prevWhole = Math.ceil(S.timeLeft);
  S.timeLeft -= dt;
  if (S.timeLeft <= 30 && Math.ceil(S.timeLeft) !== prevWhole) beep(1175, 0.07, 'square', 0.025);
  if (S.timeLeft <= 0) { S.timeLeft = 0; return endGame(false, 'The clock ran out — dawn patrol arrived.'); }
  if (S.laserGrace > 0) S.laserGrace -= dt;
  for (const l of LASERS) if (l.cut > 0) l.cut -= dt;
  for (const c of S.smokeClouds) c.t += dt;
  S.smokeClouds = S.smokeClouds.filter(c => c.t < c.life);
  for (const d of S.decoys) d.t += dt;
  S.decoys = S.decoys.filter(d => d.t < d.life);

  // player movement
  const p = S.player;
  let mx = 0, my = 0;
  if (keys['a'] || keys['arrowleft']) mx -= 1;
  if (keys['d'] || keys['arrowright']) mx += 1;
  if (keys['w'] || keys['arrowup']) my -= 1;
  if (keys['s'] || keys['arrowdown']) my += 1;
  p.sneak = !!(keys['shift']);
  p.moving = !!(mx || my);
  if (p.moving) {
    const L = Math.hypot(mx, my), sp = p.sneak ? 96 : 178;
    p.dir = Math.atan2(my, mx);
    moveActor(p, mx / L * sp, my / L * sp, dt);
    p.stepT -= dt;
    if (p.stepT <= 0) { p.stepT = p.sneak ? 0.42 : 0.26; if (!p.sneak) sfx.step(); }
  }

  // guards patrol / investigate
  for (const g of S.guards) {
    let tx, ty;
    if (g.state === 'investigate') {
      tx = g.tx; ty = g.ty;
      if (dist(g.x, g.y, tx, ty) < 18) {
        g.wait += dt; g.dir += dt * 1.6;
        if (g.wait > 2.2) g.state = 'patrol';
        continue;
      }
    } else {
      const wp = g.wp[g.i]; tx = wp[0]; ty = wp[1];
      if (dist(g.x, g.y, tx, ty) < 14) { g.i = (g.i + 1) % g.wp.length; continue; }
    }
    const want = Math.atan2(ty - g.y, tx - g.x);
    g.dir += clamp(angDiff(want, g.dir), -2.6 * dt, 2.6 * dt);
    moveActor(g, Math.cos(g.dir) * g.speed, Math.sin(g.dir) * g.speed, dt);
  }

  // detection: guard + camera cones
  const seen = detectionRate();
  S.spotted = seen > 0;
  if (seen > 0) {
    S.alarm = clamp(S.alarm + seen * dt, 0, 1);
    if (S.alarm > 0.25) S.everSpotted = true;
    if (S.alarm > 0.75 && Math.random() < dt * 2) sfx.warn();
  } else {
    S.alarm = clamp(S.alarm - 0.055 * dt, 0, 1);
  }
  if (S.alarm >= 1) return endGame(false, 'Alarm full — the guards sealed the gallery.');

  // lasers
  if (S.laserGrace <= 0) {
    for (const l of LASERS) {
      if (laserOn(l, S.t) && distToSeg(p.x, p.y, l.x1, l.y1, l.x2, l.y2) < 9) {
        S.alarm = clamp(S.alarm + 0.34, 0, 1); S.everSpotted = true; S.laserGrace = 1.2; S.shake = 0.35;
        burst(p.x, p.y, '#ff5a5a', 18); sfx.alarm(); say('Laser tripped! Alarm spiking');
        if (S.alarm >= 1) return endGame(false, 'Laser trip filled the alarm.');
        break;
      }
    }
  }
  if (S.shake > 0) S.shake -= dt;

  // win: reach van with all 3
  if (S.lootCount >= 3 && inRect(p.x, p.y, VAN, 26)) return endGame(true, '');
}
function detectionRate() {
  const p = S.player;
  if (S.smokeClouds.some(c => dist(p.x, p.y, c.x, c.y) < c.r)) return 0;
  let rate = 0;
  const check = (x, y, dir, range, half, base) => {
    const d = dist(x, y, p.x, p.y);
    if (d > range) return;
    if (Math.abs(angDiff(Math.atan2(p.y - y, p.x - x), dir)) > half) return;
    if (losBlocked(x, y, p.x, p.y)) return;
    let r = base * (1.25 - d / range);
    if (p.sneak) r *= 0.5;
    if (!p.moving) r *= 0.7;
    if (inShadow(p.x, p.y)) r *= 0.35;
    if (inSpot(p.x, p.y)) r *= 2.2;
    rate = Math.max(rate, r);
  };
  for (const g of S.guards) check(g.x, g.y, g.dir, 238, 0.52, 0.62);
  for (const c of CAMERAS) check(c.x, c.y, c.base + Math.sin(S.t * c.speed + c.phase) * c.sweep, 252, 0.42, 0.5);
  return rate;
}
function endGame(won, why) {
  S.mode = won ? 'win' : 'lose';
  S.score = computeScore();
  S.endWhy = why;
  if (won) { sfx.win(); burst(VAN.x + 48, VAN.y, '#7dff9a', 40); } else sfx.lose();
}

/* ---------- drawing ---------- */
function rr(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
function text(str, x, y, size, color, align, weight) {
  ctx.font = (weight || '600') + ' ' + size + 'px Georgia, serif';
  ctx.textAlign = align || 'left'; ctx.textBaseline = 'middle';
  ctx.fillStyle = color; ctx.fillText(str, x, y);
}
function drawFloor() {
  // marble checker floor
  const tile = 54;
  for (let y = FIELD.y, row = 0; y < FIELD.y + FIELD.h; y += tile, row++) {
    for (let x = FIELD.x, col = 0; x < FIELD.x + FIELD.w; x += tile, col++) {
      ctx.fillStyle = (row + col) % 2 ? '#232a3d' : '#1b2132';
      ctx.fillRect(x, y, Math.min(tile, FIELD.x + FIELD.w - x), Math.min(tile, FIELD.y + FIELD.h - y));
    }
  }
  // red carpet runners
  ctx.fillStyle = 'rgba(122,32,44,.55)';
  ctx.fillRect(FIELD.x + 300, FIELD.y, 150, FIELD.h);
  ctx.fillRect(FIELD.x + 850, FIELD.y, 150, FIELD.h);
  ctx.strokeStyle = 'rgba(201,164,76,.5)'; ctx.lineWidth = 2;
  ctx.strokeRect(FIELD.x + 306, FIELD.y + 6, 138, FIELD.h - 12);
  ctx.strokeRect(FIELD.x + 856, FIELD.y + 6, 138, FIELD.h - 12);
  // wing labels
  text('— THE GALLERY —', 440, FIELD.y + 22, 17, 'rgba(232,228,216,.55)', 'center');
  text('— THE VAULT —', 1052, FIELD.y + 22, 17, 'rgba(255,211,77,.65)', 'center');
  // shadow patches
  for (const s of SHADOWS) {
    const g = ctx.createRadialGradient(s.x + s.w / 2, s.y + s.h / 2, 8, s.x + s.w / 2, s.y + s.h / 2, s.w / 1.4);
    g.addColorStop(0, 'rgba(4,6,12,.82)'); g.addColorStop(1, 'rgba(4,6,12,0)');
    ctx.fillStyle = g; ctx.fillRect(s.x - 20, s.y - 20, s.w + 40, s.h + 40);
  }
  text('shadow = slow detection', 145, 528, 12, 'rgba(160,175,210,.75)', 'center', '400');
  // spotlights
  for (const s of SPOTS) {
    const g = ctx.createRadialGradient(s.x, s.y, 4, s.x, s.y, s.r);
    g.addColorStop(0, 'rgba(255,238,180,.34)'); g.addColorStop(1, 'rgba(255,238,180,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(255,238,180,.35)'; ctx.setLineDash([4, 5]);
    ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, 7); ctx.stroke(); ctx.setLineDash([]);
  }
  // frame
  ctx.strokeStyle = '#c9a44c'; ctx.lineWidth = 3; ctx.strokeRect(FIELD.x, FIELD.y, FIELD.w, FIELD.h);
}
function drawSolids() {
  for (const s of SOLIDS) {
    if (s.kind === 'wall') {
      ctx.fillStyle = '#3a2f22'; ctx.fillRect(s.x, s.y, s.w, s.h);
      ctx.fillStyle = '#c9a44c'; ctx.fillRect(s.x, s.y, 3, s.h); ctx.fillRect(s.x + s.w - 3, s.y, 3, s.h);
    } else if (s.kind === 'pillar') {
      ctx.fillStyle = 'rgba(0,0,0,.45)'; ctx.beginPath(); ctx.ellipse(s.x + 26, s.y + 48, 26, 8, 0, 0, 7); ctx.fill();
      const g = ctx.createLinearGradient(s.x, s.y, s.x + s.w, s.y);
      g.addColorStop(0, '#8d93a8'); g.addColorStop(0.45, '#e6e9f2'); g.addColorStop(1, '#6d7388');
      ctx.fillStyle = g; rr(s.x, s.y, s.w, s.h, 9); ctx.fill();
      ctx.strokeStyle = '#c9a44c'; ctx.lineWidth = 2; ctx.stroke();
      ctx.beginPath(); ctx.arc(s.x + 22, s.y + 22, 13, 0, 7); ctx.strokeStyle = 'rgba(90,96,118,.8)'; ctx.stroke();
    } else if (s.kind === 'bench') {
      ctx.fillStyle = '#4a3421'; rr(s.x, s.y, s.w, s.h, 6); ctx.fill();
      ctx.fillStyle = '#6b4a2c'; rr(s.x + 4, s.y + 4, s.w - 8, s.h - 8, 5); ctx.fill();
    } else { // display case with glass + label
      ctx.fillStyle = 'rgba(0,0,0,.4)'; ctx.fillRect(s.x + 4, s.y + s.h - 2, s.w, 7);
      ctx.fillStyle = '#2c2118'; rr(s.x, s.y, s.w, s.h, 6); ctx.fill();
      ctx.fillStyle = 'rgba(150,205,255,.20)'; rr(s.x + 5, s.y + 5, s.w - 10, s.h - 16, 4); ctx.fill();
      ctx.strokeStyle = '#c9a44c'; ctx.lineWidth = 1.6; rr(s.x, s.y, s.w, s.h, 6); ctx.stroke();
      // little artefacts inside
      for (let i = 0; i < 4; i++) {
        ctx.fillStyle = ['#ffd34d', '#4db8ff', '#ff8fb2', '#9dffb0'][i];
        ctx.beginPath(); ctx.arc(s.x + 20 + i * (s.w - 40) / 3, s.y + 15, 5, 0, 7); ctx.fill();
      }
      if (s.label) text(s.label, s.x + s.w / 2, s.y + s.h - 7, 10, '#d8c690', 'center');
    }
  }
}
function drawCone(x, y, dir, range, half, color) {
  const g = ctx.createRadialGradient(x, y, 6, x, y, range);
  g.addColorStop(0, color.replace('A', '0.34')); g.addColorStop(1, color.replace('A', '0.02'));
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.moveTo(x, y);
  ctx.arc(x, y, range, dir - half, dir + half); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = color.replace('A', '0.35'); ctx.lineWidth = 1.2; ctx.stroke();
}
function drawLasers() {
  for (const l of LASERS) {
    // emitter posts
    for (const [ex, ey] of [[l.x1, l.y1], [l.x2, l.y2]]) {
      ctx.fillStyle = '#39415a'; rr(ex - 7, ey - 7, 14, 14, 3); ctx.fill();
      ctx.fillStyle = laserOn(l, S.t) ? '#ff4040' : '#7a2a2a';
      ctx.beginPath(); ctx.arc(ex, ey, 3.6, 0, 7); ctx.fill();
    }
    if (l.cut > 0) {
      text('CUT ' + Math.ceil(l.cut) + 's', (l.x1 + l.x2) / 2 + 16, (l.y1 + l.y2) / 2, 11, '#9dffb0', 'left');
      continue;
    }
    if (!laserOn(l, S.t)) {
      ctx.strokeStyle = 'rgba(255,80,80,.16)'; ctx.setLineDash([3, 7]); ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(l.x1, l.y1); ctx.lineTo(l.x2, l.y2); ctx.stroke(); ctx.setLineDash([]);
      continue;
    }
    ctx.shadowColor = '#ff2222'; ctx.shadowBlur = 12;
    ctx.strokeStyle = '#ff3838'; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.moveTo(l.x1, l.y1); ctx.lineTo(l.x2, l.y2); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,200,200,.9)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(l.x1, l.y1); ctx.lineTo(l.x2, l.y2); ctx.stroke();
    ctx.shadowBlur = 0;
  }
}
function drawExhibits() {
  for (const e of EXHIBITS) {
    const taken = S.loot[e.id];
    // plinth + glass dome
    ctx.fillStyle = '#2c2118'; rr(e.x - 34, e.y + 14, 68, 16, 4); ctx.fill();
    ctx.strokeStyle = '#c9a44c'; ctx.lineWidth = 1.6; rr(e.x - 34, e.y + 14, 68, 16, 4); ctx.stroke();
    if (!taken) {
      const pulse = 0.5 + 0.5 * Math.sin(S.t * 3.2);
      const g = ctx.createRadialGradient(e.x, e.y, 2, e.x, e.y, 52);
      g.addColorStop(0, e.color + '55'); g.addColorStop(1, e.color + '00');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(e.x, e.y, 52, 0, 7); ctx.fill();
      ctx.fillStyle = 'rgba(170,220,255,.14)';
      ctx.beginPath(); ctx.arc(e.x, e.y + 14, 30, Math.PI, 0); ctx.fill();
      ctx.strokeStyle = 'rgba(190,230,255,.65)'; ctx.stroke();
      ctx.save(); ctx.translate(e.x, e.y - 2 + Math.sin(S.t * 2.4) * 2);
      ctx.shadowColor = e.color; ctx.shadowBlur = 14 + pulse * 10;
      text(e.icon, 0, 0, 34, e.color, 'center', '700');
      ctx.restore();
    } else {
      text('✕', e.x, e.y, 22, 'rgba(200,200,200,.5)', 'center');
    }
    // name plate
    const label = taken ? e.name + ' ✓' : e.name;
    ctx.font = '700 12px Georgia, serif';
    const w = ctx.measureText(label).width + 16;
    ctx.fillStyle = 'rgba(8,10,16,.82)'; rr(e.x - w / 2, e.y + 34, w, 19, 5); ctx.fill();
    ctx.strokeStyle = taken ? '#7dff9a' : e.color; ctx.lineWidth = 1.2; ctx.stroke();
    text(label, e.x, e.y + 44, 12, taken ? '#7dff9a' : '#f2ecd9', 'center', '700');
  }
}
function drawVan() {
  const ready = S.lootCount >= 3;
  ctx.fillStyle = 'rgba(0,0,0,.5)'; ctx.fillRect(VAN.x + 4, VAN.y + VAN.h - 4, VAN.w, 8);
  const g = ctx.createLinearGradient(VAN.x, VAN.y, VAN.x, VAN.y + VAN.h);
  g.addColorStop(0, ready ? '#2e7d4f' : '#33415e'); g.addColorStop(1, ready ? '#17402a' : '#1c2538');
  ctx.fillStyle = g; rr(VAN.x, VAN.y, VAN.w, VAN.h, 8); ctx.fill();
  ctx.strokeStyle = ready ? '#7dff9a' : '#8d93a8'; ctx.lineWidth = ready ? 3 : 2; ctx.stroke();
  if (ready) { ctx.shadowColor = '#7dff9a'; ctx.shadowBlur = 16 + Math.sin(S.t * 5) * 6; ctx.stroke(); ctx.shadowBlur = 0; }
  ctx.fillStyle = 'rgba(170,220,255,.75)'; rr(VAN.x + 62, VAN.y + 7, 26, 15, 3); ctx.fill(); // windshield
  ctx.fillStyle = '#11141d';
  for (const wx of [VAN.x + 16, VAN.x + 72]) { ctx.beginPath(); ctx.arc(wx, VAN.y + VAN.h - 2, 8, 0, 7); ctx.fill(); }
  text('GETAWAY VAN', VAN.x + 40, VAN.y + 16, 11, '#f2ecd9', 'center', '700');
  text(ready ? 'ESCAPE! →' : 'needs 3 exhibits', VAN.x + 40, VAN.y + 31, 10, ready ? '#7dff9a' : '#aab3c8', 'center');
}
function drawGuard(g) {
  drawCone(g.x, g.y, g.dir, 238, 0.52, 'rgba(255,205,60,A)');
  ctx.fillStyle = 'rgba(0,0,0,.45)'; ctx.beginPath(); ctx.ellipse(g.x + 2, g.y + 13, 13, 5, 0, 0, 7); ctx.fill();
  // body: navy uniform, cap, torch
  ctx.save(); ctx.translate(g.x, g.y); ctx.rotate(g.dir);
  ctx.fillStyle = '#24365e'; ctx.beginPath(); ctx.arc(0, 0, 13, 0, 7); ctx.fill();
  ctx.strokeStyle = '#ffd34d'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#f0c8a0'; ctx.beginPath(); ctx.arc(3, 0, 7.5, 0, 7); ctx.fill();
  ctx.fillStyle = '#16233f'; ctx.beginPath(); ctx.arc(1, 0, 8, -1.2, 1.2); ctx.fill(); // cap brim side
  ctx.fillStyle = '#ffd34d'; ctx.fillRect(11, -2.5, 7, 5); // torch
  ctx.restore();
  text(g.state === 'investigate' ? '?' : 'GUARD', g.x, g.y - 24, 10, g.state === 'investigate' ? '#ffd34d' : 'rgba(255,220,140,.85)', 'center', '700');
}
function drawCameras() {
  for (const c of CAMERAS) {
    const dir = c.base + Math.sin(S.t * c.speed + c.phase) * c.sweep;
    drawCone(c.x, c.y, dir, 252, 0.42, 'rgba(80,170,255,A)');
    ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(dir);
    ctx.fillStyle = '#39415a'; rr(-6, -8, 22, 16, 4); ctx.fill();
    ctx.fillStyle = '#0c0f16'; ctx.beginPath(); ctx.arc(14, 0, 5.5, 0, 7); ctx.fill();
    ctx.fillStyle = (Math.sin(S.t * 4 + c.phase) > 0) ? '#ff4040' : '#7a2a2a';
    ctx.beginPath(); ctx.arc(2, -5, 2.6, 0, 7); ctx.fill();
    ctx.restore();
    text('CAM', c.x, c.y - 17, 9, 'rgba(150,205,255,.9)', 'center', '700');
  }
}
function drawPlayer() {
  const p = S.player;
  if (inShadow(p.x, p.y)) {
    ctx.strokeStyle = 'rgba(120,160,255,.55)'; ctx.setLineDash([4, 4]);
    ctx.beginPath(); ctx.arc(p.x, p.y, 21, 0, 7); ctx.stroke(); ctx.setLineDash([]);
    text('HIDDEN', p.x, p.y + 32, 10, '#9fc2ff', 'center', '700');
  }
  ctx.fillStyle = 'rgba(0,0,0,.5)'; ctx.beginPath(); ctx.ellipse(p.x + 2, p.y + 13, 13, 5, 0, 0, 7); ctx.fill();
  ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.dir);
  const bob = p.moving ? Math.sin(S.t * 14) * 1.6 : 0;
  ctx.translate(0, bob * 0.3);
  ctx.fillStyle = '#15151f'; ctx.beginPath(); ctx.arc(0, 0, 13, 0, 7); ctx.fill(); // black catsuit
  ctx.strokeStyle = '#e8e4d8'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#f0c8a0'; ctx.beginPath(); ctx.arc(3, 0, 7.5, 0, 7); ctx.fill();
  ctx.fillStyle = '#15151f'; ctx.fillRect(-2, -7.5, 12, 5); // mask band
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(6, -3, 1.7, 0, 7); ctx.arc(6, 3, 1.7, 0, 7); ctx.fill();
  // loot sack grows with exhibits
  if (S.lootCount > 0) {
    ctx.fillStyle = '#6b4a2c'; ctx.beginPath(); ctx.arc(-11, 6, 6 + S.lootCount * 2, 0, 7); ctx.fill();
    ctx.strokeStyle = '#c9a44c'; ctx.lineWidth = 1.4; ctx.stroke();
  }
  ctx.restore();
  text(p.sneak ? 'YOU · sneaking' : 'YOU', p.x, p.y - 25, 10, '#ffffff', 'center', '700');
  if (S.spotted) text('👁 SEEN!', p.x, p.y - 42, 14, '#ff5a5a', 'center', '700');
}

function drawHUD() {
  // top bar
  ctx.fillStyle = '#0d1119'; ctx.fillRect(0, 0, W, 78);
  ctx.strokeStyle = '#c9a44c'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(0, 78); ctx.lineTo(W, 78); ctx.stroke();
  text('🏛 GALLERY OF THIEVES', 26, 26, 23, '#ffd34d', 'left', '700');
  text('steal 3 exhibits · reach the van · stay unseen', 27, 55, 13, '#b9b29c', 'left', '400');
  // objective checklist
  let cx = 430;
  text('OBJECTIVES', cx, 20, 11, '#8d93a8', 'left', '700');
  for (const e of EXHIBITS) {
    const done = S.loot[e.id];
    ctx.fillStyle = done ? 'rgba(60,140,80,.35)' : 'rgba(255,255,255,.06)';
    rr(cx, 34, 148, 32, 7); ctx.fill();
    ctx.strokeStyle = done ? '#7dff9a' : e.color; ctx.lineWidth = 1.4; ctx.stroke();
    text((done ? '☑ ' : '☐ ') + e.icon + ' ' + e.name, cx + 74, 51, 11.5, done ? '#7dff9a' : '#f2ecd9', 'center', '700');
    cx += 158;
  }
  // timer + score
  const mm = Math.floor(S.timeLeft / 60), ss = Math.floor(S.timeLeft % 60);
  text('⏱ ' + mm + ':' + String(ss).padStart(2, '0'), 1052, 28, 26, S.timeLeft < 30 ? '#ff5a5a' : '#f2ecd9', 'center', '700');
  text('SCORE ' + computeScore(), 1052, 57, 13, '#ffd34d', 'center', '700');
  // alarm meter with eye
  text('👁 ALARM', 1160, 20, 12, S.alarm > 0.7 ? '#ff5a5a' : '#b9b29c', 'center', '700');
  ctx.fillStyle = 'rgba(255,255,255,.10)'; rr(1106, 34, 148, 18, 8); ctx.fill();
  const aw = 148 * S.alarm;
  ctx.fillStyle = S.alarm > 0.7 ? '#ff3838' : S.alarm > 0.35 ? '#ffb03a' : '#7dff9a';
  if (aw > 4) { rr(1106, 34, aw, 18, 8); ctx.fill(); }
  ctx.strokeStyle = '#8d93a8'; ctx.lineWidth = 1.2; rr(1106, 34, 148, 18, 8); ctx.stroke();
  text(Math.round(S.alarm * 100) + '%', 1180, 62, 12, '#f2ecd9', 'center', '700');

  // bottom bar: labelled gadget inventory + prompt + message
  ctx.fillStyle = '#0d1119'; ctx.fillRect(0, 654, W, 66);
  ctx.beginPath(); ctx.moveTo(0, 654); ctx.lineTo(W, 654); ctx.strokeStyle = '#c9a44c'; ctx.stroke();
  const gadgets = [
    ['1', '💨 SMOKE BOMB', S.gadgets.smoke, 'breaks sight'],
    ['2', '🪙 DECOY COIN', S.gadgets.decoy, 'draws a guard'],
    ['3', '✂ LASER CUTTER', S.gadgets.cutter, 'grid off 8s'],
  ];
  let gx = 26;
  text('GADGETS', gx, 668, 10, '#8d93a8', 'left', '700');
  for (const [key, name, n, desc] of gadgets) {
    ctx.fillStyle = n > 0 ? 'rgba(201,164,76,.16)' : 'rgba(255,255,255,.04)';
    rr(gx, 680, 196, 34, 8); ctx.fill();
    ctx.strokeStyle = n > 0 ? '#c9a44c' : '#4a4f61'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.fillStyle = '#ffd34d'; rr(gx + 7, 687, 20, 20, 5); ctx.fill();
    text(key, gx + 17, 698, 13, '#141824', 'center', '700');
    text(name + ' ×' + n, gx + 36, 692, 12.5, n > 0 ? '#f2ecd9' : '#6d7388', 'left', '700');
    text(desc, gx + 36, 706, 10.5, '#9aa2b8', 'left', '400');
    gx += 208;
  }
  const near = S.mode === 'play' ? nearExhibit() : null;
  if (near) {
    ctx.fillStyle = 'rgba(255,211,77,.92)'; rr(660, 678, 300, 38, 9); ctx.fill();
    text('Press E — steal the ' + near.name, 810, 698, 15, '#141824', 'center', '700');
  } else if (S.msgT > 0 && S.msg) {
    text(S.msg, 810, 698, 16, '#f2ecd9', 'center', '600');
  }
  text('Shift sneak · P pause · M ' + (muted ? 'unmute' : 'mute') + ' · R restart', 1254, 698, 12, '#8d93a8', 'right', '400');
  if (S.paused) {
    ctx.fillStyle = 'rgba(5,7,12,.62)'; ctx.fillRect(0, 78, W, 576);
    text('⏸ PAUSED', W / 2, 350, 52, '#ffd34d', 'center', '700');
    text('P to resume', W / 2, 398, 18, '#f2ecd9', 'center');
  }
}
function drawEffects() {
  for (const c of S.smokeClouds) {
    const a = 0.5 * (1 - c.t / c.life);
    for (let i = 0; i < 7; i++) {
      const ox = Math.sin(i * 2.4 + c.t) * c.r * 0.45, oy = Math.cos(i * 1.9) * c.r * 0.3;
      const g = ctx.createRadialGradient(c.x + ox, c.y + oy, 2, c.x + ox, c.y + oy, c.r * 0.62);
      g.addColorStop(0, 'rgba(205,212,228,' + a + ')'); g.addColorStop(1, 'rgba(205,212,228,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(c.x + ox, c.y + oy, c.r * 0.62, 0, 7); ctx.fill();
    }
    text('SMOKE', c.x, c.y, 12, 'rgba(240,244,255,.85)', 'center', '700');
  }
  for (const d of S.decoys) {
    ctx.shadowColor = '#ffd34d'; ctx.shadowBlur = 12;
    text('🪙', d.x, d.y + Math.sin(S.t * 9) * 3, 22, '#ffd34d', 'center');
    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(255,211,77,.6)'; ctx.setLineDash([3, 5]);
    ctx.beginPath(); ctx.arc(d.x, d.y, 16 + Math.sin(S.t * 6) * 4, 0, 7); ctx.stroke(); ctx.setLineDash([]);
  }
  for (const p of S.particles) {
    ctx.globalAlpha = 1 - p.t / p.life; ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, 3, 0, 7); ctx.fill(); ctx.globalAlpha = 1;
  }
  for (const f of S.floaters) {
    ctx.globalAlpha = 1 - f.t / 1.8;
    text(f.text, f.x, f.y, 16, f.color, 'center', '700'); ctx.globalAlpha = 1;
  }
}
function drawScene() {
  ctx.save();
  if (S.shake > 0) ctx.translate((Math.random() - 0.5) * 9, (Math.random() - 0.5) * 9);
  drawFloor();
  drawVan();
  drawExhibits();
  drawSolids();
  drawCameras();
  for (const g of S.guards) drawGuard(g);
  drawLasers();
  drawPlayer();
  drawEffects();
  ctx.restore();
  drawHUD();
}
function drawTitle() {
  drawScene();
  ctx.fillStyle = 'rgba(5,7,14,.78)'; ctx.fillRect(0, 78, W, 576);
  // gold frame card
  ctx.fillStyle = 'rgba(13,17,25,.94)'; rr(290, 150, 700, 430, 16); ctx.fill();
  ctx.strokeStyle = '#c9a44c'; ctx.lineWidth = 3; ctx.stroke();
  ctx.strokeStyle = 'rgba(201,164,76,.4)'; ctx.lineWidth = 1; rr(302, 162, 676, 406, 12); ctx.stroke();
  text('🏛', W / 2, 212, 44, '#ffd34d', 'center');
  text('GALLERY OF THIEVES', W / 2, 266, 54, '#ffd34d', 'center', '700');
  text('One night. Three exhibits. Every laser in the building.', W / 2, 306, 18, '#e8e4d8', 'center', '400');
  const lines = [
    '◆  STAR SAPPHIRE  ·  ◉  GOLDEN MASK  ·  ▣  MOON PAINTING',
    'Dodge guard + camera cones, blink-timed laser grids and spotlights.',
    'Hide in shadow, sneak with Shift, steal with E, escape in the van.',
    '💨 Smoke Bomb ×2    🪙 Decoy Coin ×2    ✂ Laser Cutter ×1',
    '180 seconds. Alarm at 100% and the gallery seals shut.',
    'Never spotted = +500 GHOST bonus.',
  ];
  lines.forEach((l, i) => text(l, W / 2, 348 + i * 30, i === 0 ? 16 : 15, i === 0 ? '#9fc2ff' : '#c9c2ab', 'center', i === 0 ? '700' : '400'));
  const pulse = 0.75 + 0.25 * Math.sin(S.t * 4);
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#c9a44c'; rr(W / 2 - 205, 532, 410, 42, 10); ctx.fill();
  text('▶  CLICK OR PRESS ENTER — BEGIN HEIST', W / 2, 554, 15, '#141824', 'center', '700');
  ctx.globalAlpha = 1;
}
function drawEnd() {
  drawScene();
  ctx.fillStyle = 'rgba(5,7,14,.80)'; ctx.fillRect(0, 78, W, 576);
  const won = S.mode === 'win';
  ctx.fillStyle = 'rgba(13,17,25,.95)'; rr(340, 168, 600, 400, 16); ctx.fill();
  ctx.strokeStyle = won ? '#7dff9a' : '#ff5a5a'; ctx.lineWidth = 3; ctx.stroke();
  text(won ? '🚐 CLEAN GETAWAY!' : '🚨 HEIST BLOWN', W / 2, 232, 46, won ? '#7dff9a' : '#ff5a5a', 'center', '700');
  text(won ? 'The van disappears into the night, loot and all.' : (S.endWhy || ''), W / 2, 274, 16, '#e8e4d8', 'center', '400');
  let y = 322;
  for (const e of EXHIBITS) {
    const got = S.loot[e.id];
    text((got ? '☑ ' : '☐ ') + e.icon + '  ' + e.name, W / 2 - 150, y, 17, got ? e.color : '#6d7388', 'left', '700');
    text(got ? '+' + e.value : 'left behind', W / 2 + 150, y, 16, got ? '#f2ecd9' : '#6d7388', 'right');
    y += 34;
  }
  if (won) {
    text('⏱ Time left ' + Math.ceil(S.timeLeft) + 's', W / 2 - 150, y, 16, '#c9c2ab', 'left');
    text('+' + Math.round(S.timeLeft) * 2, W / 2 + 150, y, 16, '#f2ecd9', 'right'); y += 34;
    if (!S.everSpotted) {
      text('👻 GHOST — never spotted', W / 2 - 150, y, 16, '#9fc2ff', 'left', '700');
      text('+500', W / 2 + 150, y, 16, '#9fc2ff', 'right', '700'); y += 34;
    }
  }
  text('FINAL SCORE  ' + S.score, W / 2, y + 16, 30, '#ffd34d', 'center', '700');
  text('Press R or click — run it again', W / 2, y + 58, 15, '#b9b29c', 'center', '400');
}
function draw() {
  ctx.fillStyle = '#07090f'; ctx.fillRect(0, 0, W, H);
  if (S.mode === 'title') drawTitle();
  else if (S.mode === 'win' || S.mode === 'lose') drawEnd();
  else drawScene();
}

/* ---------- main loop ---------- */
reset(SHOT || '');
if (SHOT === 'play') { /* staged mid-heist cover */ }
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (!SHOT) update(dt); else { S.t += dt; if (S.msgT > 0) S.msgT -= dt; }
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
