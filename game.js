"use strict";
/* Nexus Racing 2.0 — pseudo-3D, native resolution up to 5K (5120x2880). */
const canvas = document.getElementById("game"), ctx = canvas.getContext("2d");
const stats = document.getElementById("stats");
let W = 0, H = 0;
function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  W = Math.min(5120, Math.round(innerWidth * dpr)); H = Math.min(2880, Math.round(innerHeight * dpr));
  const cap = 5120 * 2880;
  if (W * H > cap) { const s = Math.sqrt(cap / (W * H)); W = Math.round(W * s); H = Math.round(H * s); }
  canvas.width = W; canvas.height = H;
}
addEventListener("resize", resize); resize();

const SEG = 200, RUMBLE = 3, ROAD_W = 2000, LANES = 3, CAM_H = 1100, CAM_DEPTH = 0.84, DRAW = 140, FOG = 5;
const MAX_SPEED = SEG * 60;
let segments = [], trackLength = 0;
function lastY() { return segments.length ? segments[segments.length - 1].p2.world.y : 0; }
function addSeg(curve, y) {
  const n = segments.length;
  segments.push({
    index: n, curve,
    p1: { world: { y: lastY(), z: n * SEG }, camera: {}, screen: {} },
    p2: { world: { y, z: (n + 1) * SEG }, camera: {}, screen: {} },
    color: Math.floor(n / RUMBLE) % 2, cars: [],
  });
}
function addRoad(enter, hold, leave, curve, y) {
  const startY = lastY(), endY = startY + y * SEG, total = enter + hold + leave;
  for (let n = 0; n < enter; n++) addSeg(curve * (n / enter), startY + (endY - startY) * (n / total));
  for (let n = 0; n < hold; n++) addSeg(curve, startY + (endY - startY) * ((enter + n) / total));
  for (let n = 0; n < leave; n++) addSeg(curve * (1 - n / leave), startY + (endY - startY) * ((enter + hold + n) / total));
}
function buildTrack() {
  segments = [];
  addRoad(25, 25, 25, 0, 0); addRoad(40, 40, 40, 2, 10); addRoad(40, 40, 40, -3, -5);
  addRoad(30, 30, 30, 4, 15); addRoad(50, 50, 50, -2, -10); addRoad(40, 40, 40, 6, 5);
  addRoad(60, 60, 60, -5, 0); addRoad(40, 40, 40, 3, -15); addRoad(50, 50, 50, -4, 10);
  addRoad(30, 30, 30, 0, 0);
  // flatten the loop seam
  const dy = -lastY() / segments.length;
  segments.forEach((s, i) => { s.p1.world.y += dy * i; s.p2.world.y += dy * (i + 1); });
  trackLength = segments.length * SEG;
  const colors = ["#e33", "#36c", "#fc3", "#3c6", "#c6f", "#f80"];
  for (let i = 0; i < 40; i++) {
    const seg = segments[Math.floor(Math.random() * segments.length)];
    seg.cars.push({ offset: (Math.random() * 1.6 - 0.8), z: seg.index * SEG + Math.random() * SEG, speed: MAX_SPEED * (0.25 + Math.random() * 0.3), color: colors[i % colors.length] });
  }
}
buildTrack();

let position = 0, playerX = 0, speed = 0, score = 0;
const keys = {};
addEventListener("keydown", (e) => { keys[e.key.toLowerCase()] = true; if (e.key.startsWith("Arrow")) e.preventDefault(); });
addEventListener("keyup", (e) => { keys[e.key.toLowerCase()] = false; });
const bind = (id, key) => { const el = document.getElementById(id); const on = (e) => { e.preventDefault(); keys[key] = true; }; const off = () => { keys[key] = false; }; el.addEventListener("touchstart", on); el.addEventListener("touchend", off); el.addEventListener("mousedown", on); el.addEventListener("mouseup", off); };
bind("tLeft", "arrowleft"); bind("tRight", "arrowright"); bind("tGas", "arrowup"); bind("tBrake", "arrowdown");
let touchX = null;
canvas.addEventListener("touchstart", (e) => { touchX = e.touches[0].clientX; });
canvas.addEventListener("touchmove", (e) => { if (touchX !== null) { playerX += (e.touches[0].clientX - touchX) / innerWidth * 2; touchX = e.touches[0].clientX; } });

const findSeg = (z) => segments[Math.floor(z / SEG) % segments.length];
const increase = (start, inc, max) => { let r = start + inc; while (r >= max) r -= max; while (r < 0) r += max; return r; };
function project(p, camX, camY, camZ) {
  p.camera.x = (p.world.x || 0) - camX; p.camera.y = p.world.y - camY; p.camera.z = p.world.z - camZ;
  p.screen.scale = CAM_DEPTH / Math.max(1, p.camera.z);
  p.screen.x = Math.round(W / 2 + p.screen.scale * p.camera.x * W / 2);
  p.screen.y = Math.round(H / 2 - p.screen.scale * p.camera.y * H / 2);
  p.screen.w = Math.round(p.screen.scale * ROAD_W * W / 2);
}
function poly(x1, y1, x2, y2, x3, y3, x4, y4, color) {
  ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3); ctx.lineTo(x4, y4); ctx.closePath(); ctx.fill();
}
function drawCar(x, y, w, color) {
  const h = w * 0.45;
  ctx.fillStyle = "#111"; ctx.fillRect(x - w / 2, y - h * 0.35, w * 0.18, h * 0.35); ctx.fillRect(x + w / 2 - w * 0.18, y - h * 0.35, w * 0.18, h * 0.35);
  ctx.fillStyle = color; ctx.beginPath(); ctx.roundRect(x - w / 2, y - h, w, h * 0.75, w * 0.12); ctx.fill();
  ctx.fillStyle = "rgba(180,220,255,.9)"; ctx.beginPath(); ctx.roundRect(x - w * 0.32, y - h * 0.95, w * 0.64, h * 0.35, w * 0.08); ctx.fill();
  ctx.fillStyle = "#ff4444"; ctx.fillRect(x - w * 0.45, y - h * 0.45, w * 0.16, h * 0.12); ctx.fillRect(x + w * 0.29, y - h * 0.45, w * 0.16, h * 0.12);
}
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  const playerSeg = findSeg(position);
  const speedPct = speed / MAX_SPEED;
  const dx = dt * 2.2 * speedPct;
  if (keys.arrowleft || keys.a) playerX -= dx;
  if (keys.arrowright || keys.d) playerX += dx;
  playerX -= dx * speedPct * playerSeg.curve * 0.35;
  if (keys.arrowup || keys.w) speed += MAX_SPEED * dt * 0.45;
  else if (keys.arrowdown || keys.s) speed -= MAX_SPEED * dt * 0.8;
  else speed -= MAX_SPEED * dt * 0.12;
  if (Math.abs(playerX) > 1 && speed > MAX_SPEED * 0.25) speed -= MAX_SPEED * dt * 0.6; // offroad
  for (const car of playerSeg.cars) {
    if (speed > car.speed && Math.abs(playerX - car.offset) < 0.55) { speed = car.speed * 0.7; score = Math.max(0, score - 50); }
  }
  speed = Math.max(0, Math.min(MAX_SPEED, speed));
  playerX = Math.max(-2.4, Math.min(2.4, playerX));
  position = increase(position, dt * speed, trackLength);
  score += Math.round(speedPct * dt * 100);
  for (const seg of segments) for (const car of seg.cars) {
    car.z = increase(car.z, dt * car.speed, trackLength);
    const newSeg = findSeg(car.z);
    if (newSeg !== seg) { seg.cars.splice(seg.cars.indexOf(car), 1); newSeg.cars.push(car); }
  }

  // sky + hills
  const sky = ctx.createLinearGradient(0, 0, 0, H / 2); sky.addColorStop(0, "#0b2a5b"); sky.addColorStop(1, "#7db8ff");
  ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H / 2);
  ctx.fillStyle = "#fff7c0"; ctx.beginPath(); ctx.arc(W * 0.82, H * 0.14, H * 0.045, 0, 7); ctx.fill();
  ctx.fillStyle = "#2d6a4f";
  ctx.beginPath(); ctx.moveTo(0, H / 2);
  for (let x = 0; x <= W; x += W / 24) ctx.lineTo(x, H / 2 - Math.abs(Math.sin(x * 0.004 + position * 0.00002)) * H * 0.09);
  ctx.lineTo(W, H / 2); ctx.fill();

  const baseSeg = findSeg(position), basePct = (position % SEG) / SEG;
  const playerZ = CAM_H * CAM_DEPTH;
  const playerY = playerSeg.p1.world.y + (playerSeg.p2.world.y - playerSeg.p1.world.y) * ((position + playerZ) % SEG / SEG);
  let maxY = H, x = 0, ddx = -(baseSeg.curve * basePct);
  const drawn = [];
  for (let n = 0; n < DRAW; n++) {
    const seg = segments[(baseSeg.index + n) % segments.length];
    seg.looped = seg.index < baseSeg.index;
    seg.fog = Math.exp(-FOG * (n / DRAW) * (n / DRAW));
    const camZ = position - (seg.looped ? trackLength : 0);
    project(seg.p1, playerX * ROAD_W - x, playerY + CAM_H, camZ);
    project(seg.p2, playerX * ROAD_W - x - ddx, playerY + CAM_H, camZ);
    x += ddx; ddx += seg.curve;
    seg.clip = maxY;
    if (seg.p1.camera.z <= CAM_DEPTH || seg.p2.screen.y >= seg.p1.screen.y || seg.p2.screen.y >= maxY) continue;
    drawn.push(seg);
    const c = seg.color;
    ctx.fillStyle = c ? "#3f9e4d" : "#379145"; ctx.fillRect(0, seg.p2.screen.y, W, seg.p1.screen.y - seg.p2.screen.y);
    const r1 = seg.p1.screen.w / 7, r2 = seg.p2.screen.w / 7;
    poly(seg.p1.screen.x - seg.p1.screen.w - r1, seg.p1.screen.y, seg.p1.screen.x - seg.p1.screen.w, seg.p1.screen.y, seg.p2.screen.x - seg.p2.screen.w, seg.p2.screen.y, seg.p2.screen.x - seg.p2.screen.w - r2, seg.p2.screen.y, c ? "#e33" : "#eee");
    poly(seg.p1.screen.x + seg.p1.screen.w + r1, seg.p1.screen.y, seg.p1.screen.x + seg.p1.screen.w, seg.p1.screen.y, seg.p2.screen.x + seg.p2.screen.w, seg.p2.screen.y, seg.p2.screen.x + seg.p2.screen.w + r2, seg.p2.screen.y, c ? "#e33" : "#eee");
    poly(seg.p1.screen.x - seg.p1.screen.w, seg.p1.screen.y, seg.p1.screen.x + seg.p1.screen.w, seg.p1.screen.y, seg.p2.screen.x + seg.p2.screen.w, seg.p2.screen.y, seg.p2.screen.x - seg.p2.screen.w, seg.p2.screen.y, c ? "#555" : "#4d4d4d");
    if (c) for (let lane = 1; lane < LANES; lane++) {
      const lx1 = seg.p1.screen.x - seg.p1.screen.w + (2 * seg.p1.screen.w * lane / LANES);
      const lx2 = seg.p2.screen.x - seg.p2.screen.w + (2 * seg.p2.screen.w * lane / LANES);
      poly(lx1 - seg.p1.screen.w / 90, seg.p1.screen.y, lx1 + seg.p1.screen.w / 90, seg.p1.screen.y, lx2 + seg.p2.screen.w / 90, seg.p2.screen.y, lx2 - seg.p2.screen.w / 90, seg.p2.screen.y, "#fff");
    }
    if (seg.fog < 1) { ctx.fillStyle = `rgba(160,200,255,${1 - seg.fog})`; ctx.fillRect(0, seg.p2.screen.y, W, seg.p1.screen.y - seg.p2.screen.y); }
    maxY = seg.p1.screen.y;
  }
  for (let n = drawn.length - 1; n >= 0; n--) {
    const seg = drawn[n];
    for (const car of seg.cars) {
      const pct = ((car.z % SEG) / SEG);
      const scale = seg.p1.screen.scale + (seg.p2.screen.scale - seg.p1.screen.scale) * pct;
      const cx = seg.p1.screen.x + (seg.p2.screen.x - seg.p1.screen.x) * pct + scale * car.offset * ROAD_W * W / 2;
      const cy = seg.p1.screen.y + (seg.p2.screen.y - seg.p1.screen.y) * pct;
      drawCar(cx, cy, scale * ROAD_W * W / 2 * 0.55, car.color);
    }
  }
  // player car
  const bounce = Math.sin(now / 60) * speedPct * H * 0.002;
  drawCar(W / 2, H - H * 0.03 + bounce, W * 0.17, "#2459ff");
  stats.textContent = `${Math.round(speedPct * 320)} km/h · score ${score} · ${W}×${H}`;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
