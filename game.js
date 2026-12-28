"use strict";
/* =====================================================================
   🏎️ Nexus Drift Kings — detailed 2D canvas drift racer.
   Honest scope: a polished top-down 2D canvas car (layered body, glass,
   spoiler, light bar, spinning wheels) with drift physics, smoke, skid
   marks and a WebAudio RPM engine. Not photoreal 3D, no external assets.
   Pure physics below is exported for headless Node tests; the browser
   shell (rendering/HUD/audio/input) only runs when a DOM exists.
   ===================================================================== */

/* ---------------- cars ---------------- */
const CARS = [
  { name: "Silver LC Coupe", desc: "Balanced grand tourer", body: ["#f4f6f8", "#c9ced6", "#7d8590"],
    accent: "#2b2f36", stripe: null, top: 640, accel: 360, grip: 8.6 },
  { name: "Crimson GT", desc: "Fast, tail-happy", body: ["#ff8a80", "#e53935", "#7f1414"],
    accent: "#1c1c22", stripe: "#ffffff", top: 690, accel: 395, grip: 7.8 },
  { name: "Azure Racer", desc: "Grippy, forgiving", body: ["#90caf9", "#1e6fd9", "#0d2f63"],
    accent: "#0b1220", stripe: "#ffd54a", top: 615, accel: 345, grip: 9.6 },
  { name: "Solar Drift", desc: "Drift machine", body: ["#ffe082", "#ffb300", "#8a5a00"],
    accent: "#201804", stripe: "#212121", top: 655, accel: 375, grip: 7.2 },
];

/* ---------------- track (closed Catmull-Rom loop) ---------------- */
const TRACK_HALF = 155; /* half road width, world px */
const CONTROL = [
  [0, -980], [720, -900], [1120, -380], [960, 260], [470, 580], [380, 1010],
  [-280, 1120], [-860, 740], [-1120, 110], [-900, -590], [-430, -910],
];
function buildCenterline() {
  const pts = [], N = CONTROL.length, PER = 44;
  for (let i = 0; i < N; i++) {
    const p0 = CONTROL[(i - 1 + N) % N], p1 = CONTROL[i],
          p2 = CONTROL[(i + 1) % N], p3 = CONTROL[(i + 2) % N];
    for (let j = 0; j < PER; j++) {
      const t = j / PER, t2 = t * t, t3 = t2 * t;
      pts.push({
        x: 0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
        y: 0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
      });
    }
  }
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length];
    a.tx = b.x - a.x; a.ty = b.y - a.y;
    const m = Math.hypot(a.tx, a.ty) || 1; a.tx /= m; a.ty /= m;
    a.nx = -a.ty; a.ny = a.tx;
  }
  return pts;
}
const CENTERLINE = buildCenterline();
function nearestTrack(x, y) {
  let best = 0, bd = Infinity;
  for (let i = 0; i < CENTERLINE.length; i++) {
    const dx = x - CENTERLINE[i].x, dy = y - CENTERLINE[i].y, d = dx * dx + dy * dy;
    if (d < bd) { bd = d; best = i; }
  }
  return { index: best, dist: Math.sqrt(bd), point: CENTERLINE[best] };
}

/* ---------------- game state + pure physics step ---------------- */
const LEVELS = [
  { target: 15000, time: 90 }, { target: 40000, time: 75 }, { target: 80000, time: 75 },
  { target: 140000, time: 70 }, { target: 220000, time: 70 },
];
function levelSpec(level) {
  if (level <= LEVELS.length) return LEVELS[level - 1];
  const extra = level - LEVELS.length;
  return { target: 220000 + extra * 100000, time: 65 };
}
function createState(carIndex) {
  const spawn = CENTERLINE[0];
  return {
    carIndex: Math.max(0, Math.min(CARS.length - 1, carIndex | 0)),
    x: spawn.x, y: spawn.y, prevX: spawn.x, prevY: spawn.y,
    heading: Math.atan2(spawn.ty, spawn.tx), prevHeading: Math.atan2(spawn.ty, spawn.tx),
    vx: 0, vy: 0, steer: 0, wheelSpin: 0,
    speed: 0, forwardSpeed: 0, driftAngle: 0, drifting: false, offTrack: false,
    score: 0, multiplier: 1, comboTimer: 0, driftTime: 0, driftBank: 0, bigAngleAwarded: false,
    level: 1, target: LEVELS[0].target, timeLeft: LEVELS[0].time, elapsed: 0,
    playing: false, finished: false, stuckTime: 0, popups: [],
  };
}
const clamp = (v, lo, hi) => v < lo ? lo : v > hi ? hi : v;

/* Fixed-step physics. input: {throttle,brake,left,right,handbrake} booleans.
   Mutates and returns state. All values clamped; non-finite state resets
   to the track centre — no NaN glitching, ever. */
function stepPhysics(st, input, dt) {
  input = input || {};
  dt = clamp(+dt || 0, 0, 1 / 20);
  if (!dt) return st;
  const car = CARS[st.carIndex] || CARS[0];
  st.prevX = st.x; st.prevY = st.y; st.prevHeading = st.heading;

  /* steering: smooth toward target, faster return to centre */
  const steerTarget = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  const steerRate = steerTarget === 0 ? 6.5 : 4.2;
  st.steer += clamp(steerTarget - st.steer, -steerRate * dt, steerRate * dt);
  st.steer = clamp(st.steer, -1, 1);

  const fx = Math.cos(st.heading), fy = Math.sin(st.heading);
  const rx = -fy, ry = fx;
  let vf = st.vx * fx + st.vy * fy;   /* forward velocity  */
  let vl = st.vx * rx + st.vy * ry;   /* lateral velocity  */

  const near = nearestTrack(st.x, st.y);
  st.offTrack = near.dist > TRACK_HALF;
  const topSpeed = st.offTrack ? car.top * 0.42 : car.top;

  /* engine / brake / reverse */
  if (input.throttle) {
    const headroom = clamp(1 - vf / topSpeed, 0, 1);
    vf += car.accel * (0.35 + 0.65 * headroom) * dt;
  }
  if (input.brake) {
    if (vf > 12) vf -= 560 * dt;
    else vf = Math.max(vf - 300 * dt, -150);
  }
  if (input.handbrake) vf *= Math.exp(-0.85 * dt);
  /* drag + rolling resistance (+ grass drag off track) */
  vf -= vf * (st.offTrack ? 0.85 : 0.32) * dt;
  if (!input.throttle && !input.brake) vf -= clamp(vf, -1, 1) * 26 * dt;
  if (Math.abs(vf) < 2 && !input.throttle && !input.brake) vf = 0;

  /* tyre grip kills lateral slide; handbrake slashes grip -> drift */
  const grip = input.handbrake ? 1.15 : (st.offTrack ? car.grip * 0.55 : car.grip);
  vl *= Math.exp(-grip * dt);
  if (input.handbrake && Math.abs(vf) > 60) vl += st.steer * Math.abs(vf) * 1.05 * dt;

  /* yaw: speed-sensitive, sharper on the handbrake, none at a standstill */
  const speedFactor = clamp(vf / 150, -1, 1) / (1 + Math.abs(vf) / 1050);
  st.heading += st.steer * 2.75 * speedFactor * (input.handbrake ? 1.4 : 1) * dt;
  if (st.heading > Math.PI) st.heading -= Math.PI * 2;
  if (st.heading < -Math.PI) st.heading += Math.PI * 2;

  /* recompose velocity in the (pre-yaw) frame so the car slides sideways
     relative to its nose while drifting, then integrate + clamp */
  st.vx = fx * vf + rx * vl;
  st.vy = fy * vf + ry * vl;
  const spd = Math.hypot(st.vx, st.vy), MAXV = 780;
  if (spd > MAXV) { st.vx *= MAXV / spd; st.vy *= MAXV / spd; }
  st.x += st.vx * dt;
  st.y += st.vy * dt;
  st.wheelSpin += (vf / 17) * dt;
  st.forwardSpeed = vf;
  st.speed = Math.hypot(st.vx, st.vy);
  st.driftAngle = st.speed > 40 ? Math.atan2(Math.abs(vl), Math.abs(vf)) * 180 / Math.PI : 0;

  /* ---- drift scoring ---- */
  const wasDrifting = st.drifting;
  st.drifting = st.driftAngle > 10 && st.speed > 130;
  if (st.playing && !st.finished) {
    st.elapsed += dt;
    st.timeLeft -= dt;
    if (st.drifting) {
      st.driftTime += dt;
      st.comboTimer = 2.2;
      const earned = clamp(1 + Math.floor(st.driftTime / 1.8) * 0.5, 1, 5);
      if (earned > st.multiplier) st.multiplier = earned; /* chained drifts keep the combo */
      const pts = st.driftAngle * st.speed * 0.065 * st.multiplier * (st.offTrack ? 0.4 : 1) * dt;
      st.score += pts; st.driftBank += pts;
      if (st.driftAngle > 38 && st.driftTime > 0.7 && !st.bigAngleAwarded) {
        st.bigAngleAwarded = true;
        const bonus = 1500 * st.multiplier;
        st.score += bonus; st.driftBank += bonus;
        st.popups.push({ title: "Big Angle", points: Math.round(bonus) });
      }
    } else {
      if (wasDrifting && st.driftBank >= 250) {
        st.popups.push({ title: "Drift", points: Math.round(st.driftBank) });
      }
      if (wasDrifting) { st.driftBank = 0; st.driftTime = 0; st.bigAngleAwarded = false; }
      if (st.comboTimer > 0) {
        st.comboTimer -= dt;
        if (st.comboTimer <= 0) st.multiplier = 1;
      }
    }
    if (st.score >= st.target) {
      st.level += 1;
      const spec = levelSpec(st.level);
      st.target = spec.target;
      st.timeLeft += spec.time;
      st.popups.push({ title: "LEVEL " + st.level + "!", points: 0, toast: true });
    }
    if (st.timeLeft <= 0) { st.timeLeft = 0; st.finished = true; st.playing = false; }
  }

  /* stuck / non-finite safety net */
  if (input.throttle && st.speed < 8 && st.playing) st.stuckTime += dt; else st.stuckTime = 0;
  if (!isFinite(st.x) || !isFinite(st.y) || !isFinite(st.vx) || !isFinite(st.vy) || !isFinite(st.heading)) {
    const p = nearestTrack(isFinite(st.x) ? st.x : 0, isFinite(st.y) ? st.y : 0).point;
    st.x = p.x; st.y = p.y; st.vx = 0; st.vy = 0;
    st.heading = Math.atan2(p.ty, p.tx);
    st.prevX = st.x; st.prevY = st.y; st.prevHeading = st.heading;
  }
  return st;
}
function resetToTrack(st) {
  const near = nearestTrack(st.x, st.y);
  st.x = near.point.x; st.y = near.point.y;
  st.prevX = st.x; st.prevY = st.y;
  st.heading = Math.atan2(near.point.ty, near.point.tx);
  st.prevHeading = st.heading;
  st.vx = 0; st.vy = 0; st.stuckTime = 0;
  return st;
}
if (typeof module !== "undefined" && module.exports) {
  module.exports = { CARS, CENTERLINE, TRACK_HALF, LEVELS, levelSpec, createState, stepPhysics, resetToTrack, nearestTrack };
}

/* =====================================================================
   Browser shell — only runs with a DOM.
   ===================================================================== */
if (typeof document !== "undefined") (function () {
  const canvas = document.getElementById("game"), ctx = canvas.getContext("2d");
  const $ = (id) => document.getElementById(id);
  const els = { score: $("score"), mult: $("mult"), combo: $("comboBar"), level: $("level"),
    pts: $("pts"), ptsBar: $("ptsBar"), timer: $("timer"), popup: $("popup"), speed: $("speed"),
    gear: $("gear"), rpm: $("rpmBar"), driftTag: $("driftTag"), overlay: $("overlay"),
    ovTitle: $("ovTitle"), ovText: $("ovText"), startBtn: $("startBtn"), carPick: $("carPick"),
    toast: $("toast"), pauseBtn: $("pauseBtn"), muteBtn: $("muteBtn"), minimap: $("minimap") };

  let W = 0, H = 0, DPR = 1;
  function resize() {
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    W = Math.round(innerWidth * DPR); H = Math.round(innerHeight * DPR);
    canvas.width = W; canvas.height = H;
  }
  addEventListener("resize", resize); resize();

  /* deterministic scenery (seeded, same every load) */
  let seed = 1234567;
  const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  const trees = [], barriers = [], cones = [], speckles = [];
  for (let i = 0; i < 900 && trees.length < 240; i++) {
    const x = (rnd() - 0.5) * 3400, y = (rnd() - 0.5) * 3400;
    if (nearestTrack(x, y).dist > TRACK_HALF + 95) trees.push({ x, y, r: 26 + rnd() * 34, hue: rnd() });
  }
  for (let i = 0; i < CENTERLINE.length; i += 7) {
    const p = CENTERLINE[i];
    if (i % 49 < 28) barriers.push({ x: p.x + p.nx * (TRACK_HALF + 42), y: p.y + p.ny * (TRACK_HALF + 42), side: 1 });
    if (i % 63 < 21) barriers.push({ x: p.x - p.nx * (TRACK_HALF + 42), y: p.y - p.ny * (TRACK_HALF + 42), side: -1 });
    if (i % 56 === 0) cones.push({ x: p.x + p.nx * (TRACK_HALF - 26), y: p.y + p.ny * (TRACK_HALF - 26) });
    speckles.push({ x: p.x + p.nx * (rnd() - 0.5) * TRACK_HALF * 1.7, y: p.y + p.ny * (rnd() - 0.5) * TRACK_HALF * 1.7, r: 1 + rnd() * 2.4 });
  }

  let st = createState(0);
  let paused = false, started = false;
  const input = { throttle: false, brake: false, left: false, right: false, handbrake: false };
  const smoke = [], skids = [];
  let camX = st.x, camY = st.y, zoom = 1;

  /* ---------------- engine + tyre audio (WebAudio, gesture-started) ---------------- */
  const AudioEngine = {
    ctx: null, muted: false, gear: 1, rpm01: 0,
    start() {
      if (this.ctx) { if (this.ctx.state === "suspended") this.ctx.resume(); return; }
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      const c = this.ctx = new AC();
      this.master = c.createGain(); this.master.gain.value = this.muted ? 0 : 0.5;
      this.master.connect(c.destination);
      /* engine: saw + square sub through a lowpass that opens with RPM */
      this.filter = c.createBiquadFilter(); this.filter.type = "lowpass";
      this.filter.frequency.value = 420; this.filter.Q.value = 2.2;
      this.engGain = c.createGain(); this.engGain.gain.value = 0.0;
      this.osc1 = c.createOscillator(); this.osc1.type = "sawtooth"; this.osc1.frequency.value = 55;
      this.osc2 = c.createOscillator(); this.osc2.type = "square"; this.osc2.frequency.value = 28;
      const g2 = c.createGain(); g2.gain.value = 0.55;
      this.osc1.connect(this.filter); this.osc2.connect(g2); g2.connect(this.filter);
      this.filter.connect(this.engGain); this.engGain.connect(this.master);
      this.osc1.start(); this.osc2.start();
      /* tyre screech: filtered noise */
      const len = c.sampleRate * 1.2, buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      this.noise = c.createBufferSource(); this.noise.buffer = buf; this.noise.loop = true;
      this.band = c.createBiquadFilter(); this.band.type = "bandpass";
      this.band.frequency.value = 950; this.band.Q.value = 6;
      this.screechGain = c.createGain(); this.screechGain.gain.value = 0;
      this.noise.connect(this.band); this.band.connect(this.screechGain);
      this.screechGain.connect(this.master); this.noise.start();
    },
    update(state, inp, active) {
      const car = CARS[state.carIndex];
      const speed01 = clamp(Math.abs(state.forwardSpeed) / car.top, 0, 1);
      this.gear = clamp(1 + Math.floor(speed01 * 5.999), 1, 6);
      const gearSpan = 1 / 6;
      const inGear = clamp((speed01 - (this.gear - 1) * gearSpan) / gearSpan, 0, 1);
      const throttleLift = inp.throttle ? 0.16 : 0;
      this.rpm01 = clamp(0.14 + inGear * 0.78 + throttleLift, 0, 1);
      if (!this.ctx) return;
      const t = this.ctx.currentTime;
      const freq = 48 + this.rpm01 * 265; /* idle growl -> redline scream */
      this.osc1.frequency.setTargetAtTime(freq, t, 0.045);
      this.osc2.frequency.setTargetAtTime(freq * 0.5 + 1.5, t, 0.045);
      this.filter.frequency.setTargetAtTime(320 + this.rpm01 * 2400, t, 0.06);
      this.engGain.gain.setTargetAtTime(active && !this.muted ? 0.16 + (inp.throttle ? 0.1 : 0) : 0.0, t, 0.09);
      const screech = state.drifting && active && !this.muted
        ? clamp((state.driftAngle - 12) / 45, 0, 1) * 0.14 : 0;
      this.band.frequency.setTargetAtTime(820 + state.driftAngle * 9, t, 0.05);
      this.screechGain.gain.setTargetAtTime(screech, t, 0.07);
    },
    setMuted(m) {
      this.muted = m;
      if (this.master) this.master.gain.setTargetAtTime(m ? 0 : 0.5, this.ctx.currentTime, 0.03);
    },
  };

  /* ---------------- rendering ---------------- */
  function pathFrom(points, offset) {
    ctx.beginPath();
    for (let i = 0; i <= points.length; i++) {
      const p = points[i % points.length];
      const x = p.x + p.nx * offset, y = p.y + p.ny * offset;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.closePath();
  }
  function drawWorld(rx, ry, heading) {
    /* camera: follow with velocity lookahead, zoom out a touch at speed */
    const targetZoom = clamp(Math.min(W, H) / (980 * DPR), 0.42, 1.05) * DPR *
      (1 - clamp(st.speed / 2400, 0, 0.16));
    zoom += (targetZoom - zoom) * 0.05;
    camX += ((rx + st.vx * 0.32) - camX) * 0.09;
    camY += ((ry + st.vy * 0.32) - camY) * 0.09;

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, "#2c5a33"); sky.addColorStop(1, "#1d4023");
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
    ctx.translate(W / 2, H / 2); ctx.scale(zoom, zoom); ctx.translate(-camX, -camY);

    /* mown grass stripes */
    const view = Math.max(W, H) / zoom + 400;
    ctx.fillStyle = "rgba(255,255,255,0.045)";
    const stripe = 190, x0 = Math.floor((camX - view) / stripe) * stripe;
    for (let x = x0; x < camX + view; x += stripe * 2) ctx.fillRect(x, camY - view, stripe, view * 2);

    /* curbs: red/white outer band, blue band, then asphalt (screenshot style) */
    ctx.lineJoin = ctx.lineCap = "round";
    const CHUNK = 6;
    for (let i = 0; i < CENTERLINE.length; i += CHUNK) {
      ctx.beginPath();
      for (let j = 0; j <= CHUNK; j++) {
        const p = CENTERLINE[(i + j) % CENTERLINE.length];
        if (j === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
      }
      ctx.strokeStyle = (i / CHUNK) % 2 ? "#e8e8e8" : "#d32f2f";
      ctx.lineWidth = TRACK_HALF * 2 + 62; ctx.stroke();
    }
    pathFrom(CENTERLINE, 0);
    ctx.strokeStyle = "#2456c8"; ctx.lineWidth = TRACK_HALF * 2 + 30; ctx.stroke();
    pathFrom(CENTERLINE, 0);
    const asphalt = ctx.createLinearGradient(camX - view, camY - view, camX + view, camY + view);
    asphalt.addColorStop(0, "#3a3f47"); asphalt.addColorStop(0.5, "#2f333a"); asphalt.addColorStop(1, "#383d45");
    ctx.strokeStyle = asphalt; ctx.lineWidth = TRACK_HALF * 2; ctx.stroke();
    /* asphalt speckle + edge lines + centre dashes */
    ctx.fillStyle = "rgba(255,255,255,0.07)";
    for (const s of speckles) {
      if (Math.abs(s.x - camX) > view || Math.abs(s.y - camY) > view) continue;
      ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, 7); ctx.fill();
    }
    ctx.strokeStyle = "rgba(255,255,255,0.85)"; ctx.lineWidth = 5;
    pathFrom(CENTERLINE, TRACK_HALF - 9); ctx.stroke();
    pathFrom(CENTERLINE, -(TRACK_HALF - 9)); ctx.stroke();
    ctx.strokeStyle = "rgba(255,213,74,0.75)"; ctx.lineWidth = 6; ctx.setLineDash([34, 30]);
    pathFrom(CENTERLINE, 0); ctx.stroke(); ctx.setLineDash([]);
    /* start line chequers */
    const s0 = CENTERLINE[0];
    ctx.save(); ctx.translate(s0.x, s0.y); ctx.rotate(Math.atan2(s0.ty, s0.tx));
    for (let r = 0; r < 2; r++) for (let cix = 0; cix < 10; cix++) {
      ctx.fillStyle = (r + cix) % 2 ? "#111" : "#f5f5f5";
      ctx.fillRect(r * 16 - 16, -TRACK_HALF + cix * (TRACK_HALF * 2 / 10), 16, TRACK_HALF * 2 / 10);
    }
    ctx.restore();

    /* skid marks */
    ctx.lineCap = "round";
    for (const m of skids) {
      ctx.strokeStyle = "rgba(12,12,14," + (0.5 * m.life) + ")";
      ctx.lineWidth = 9;
      ctx.beginPath(); ctx.moveTo(m.x1, m.y1); ctx.lineTo(m.x2, m.y2); ctx.stroke();
    }
    /* tyre barriers + cones */
    for (const b of barriers) {
      if (Math.abs(b.x - camX) > view || Math.abs(b.y - camY) > view) continue;
      ctx.fillStyle = "rgba(0,0,0,0.3)";
      ctx.beginPath(); ctx.ellipse(b.x + 5, b.y + 7, 24, 13, 0, 0, 7); ctx.fill();
      ctx.fillStyle = "#20242b"; ctx.beginPath(); ctx.arc(b.x, b.y, 21, 0, 7); ctx.fill();
      ctx.fillStyle = "#e8e8e8"; ctx.beginPath(); ctx.arc(b.x, b.y, 13, 0, 7); ctx.fill();
      ctx.fillStyle = "#d32f2f"; ctx.beginPath(); ctx.arc(b.x, b.y, 6.5, 0, 7); ctx.fill();
    }
    for (const c of cones) {
      if (Math.abs(c.x - camX) > view || Math.abs(c.y - camY) > view) continue;
      ctx.fillStyle = "#f4511e";
      ctx.beginPath(); ctx.moveTo(c.x, c.y - 13); ctx.lineTo(c.x + 10, c.y + 9); ctx.lineTo(c.x - 10, c.y + 9);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#fff"; ctx.fillRect(c.x - 6, c.y - 1, 12, 4);
    }
    /* trees (canopy + highlight) */
    for (const t of trees) {
      if (Math.abs(t.x - camX) > view || Math.abs(t.y - camY) > view) continue;
      ctx.fillStyle = "rgba(0,0,0,0.32)";
      ctx.beginPath(); ctx.ellipse(t.x + t.r * 0.35, t.y + t.r * 0.4, t.r, t.r * 0.62, 0, 0, 7); ctx.fill();
      const g = ctx.createRadialGradient(t.x - t.r * 0.35, t.y - t.r * 0.4, t.r * 0.15, t.x, t.y, t.r);
      g.addColorStop(0, t.hue > 0.5 ? "#4c9a52" : "#3f8f46");
      g.addColorStop(1, "#1e4d26");
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(t.x, t.y, t.r, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.arc(t.x - t.r * 0.45, t.y + t.r * 0.3, t.r * 0.55, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.arc(t.x + t.r * 0.45, t.y + t.r * 0.28, t.r * 0.5, 0, 7); ctx.fill();
    }

    /* tyre smoke (behind car) */
    for (const p of smoke) {
      const a = 0.34 * (p.life / p.maxLife);
      const g = ctx.createRadialGradient(p.x, p.y, 2, p.x, p.y, p.r);
      g.addColorStop(0, "rgba(235,238,242," + a + ")");
      g.addColorStop(1, "rgba(235,238,242,0)");
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill();
    }

    drawCar(rx, ry, heading);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    /* soft vignette for the dark UI frame */
    const v = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.42, W / 2, H / 2, Math.max(W, H) * 0.75);
    v.addColorStop(0, "rgba(0,0,0,0)"); v.addColorStop(1, "rgba(2,6,12,0.42)");
    ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
  }

  /* Detailed layered coupe: shadow, wheels, sculpted body, glasshouse,
     spoiler, full-width tail-light bar, headlights, exhausts, mirrors. */
  function drawCar(x, y, heading) {
    const car = CARS[st.carIndex];
    const L = 104, Wd = 52;
    ctx.save(); ctx.translate(x, y); ctx.rotate(heading);
    /* shadow */
    ctx.fillStyle = "rgba(0,0,0,0.42)";
    ctx.beginPath(); ctx.ellipse(4, 9, L * 0.54, Wd * 0.58, 0, 0, 7); ctx.fill();
    /* wheels (front pair steers, all spin) */
    const wheel = (wx, wy, steer) => {
      ctx.save(); ctx.translate(wx, wy); ctx.rotate(steer);
      ctx.fillStyle = "#101216";
      ctx.beginPath(); ctx.roundRect(-13, -6.5, 26, 13, 5); ctx.fill();
      ctx.fillStyle = "#262b33";
      ctx.beginPath(); ctx.roundRect(-10, -4.5, 20, 9, 4); ctx.fill();
      ctx.strokeStyle = "#cfd6df"; ctx.lineWidth = 2.4;
      for (let i = 0; i < 3; i++) {
        const a = st.wheelSpin + i * Math.PI / 3;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * -7.5, Math.sin(a) * -3.4);
        ctx.lineTo(Math.cos(a) * 7.5, Math.sin(a) * 3.4); ctx.stroke();
      }
      ctx.fillStyle = "#e8edf3"; ctx.beginPath(); ctx.arc(0, 0, 2.6, 0, 7); ctx.fill();
      ctx.restore();
    };
    wheel(L * 0.32, -Wd * 0.5, st.steer * 0.42);
    wheel(L * 0.32, Wd * 0.5, st.steer * 0.42);
    wheel(-L * 0.33, -Wd * 0.5, 0);
    wheel(-L * 0.33, Wd * 0.5, 0);
    /* body silhouette — long hood, wide rear haunches (LC-style coupe) */
    const bodyGrad = ctx.createLinearGradient(0, -Wd / 2, 0, Wd / 2);
    bodyGrad.addColorStop(0, car.body[2]); bodyGrad.addColorStop(0.28, car.body[1]);
    bodyGrad.addColorStop(0.5, car.body[0]); bodyGrad.addColorStop(0.72, car.body[1]);
    bodyGrad.addColorStop(1, car.body[2]);
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.moveTo(L * 0.5, 0);
    ctx.bezierCurveTo(L * 0.5, -Wd * 0.3, L * 0.42, -Wd * 0.44, L * 0.3, -Wd * 0.46);
    ctx.bezierCurveTo(L * 0.08, -Wd * 0.48, -L * 0.05, -Wd * 0.5, -L * 0.3, -Wd * 0.52);
    ctx.bezierCurveTo(-L * 0.46, -Wd * 0.53, -L * 0.5, -Wd * 0.4, -L * 0.5, -Wd * 0.2);
    ctx.lineTo(-L * 0.5, Wd * 0.2);
    ctx.bezierCurveTo(-L * 0.5, Wd * 0.4, -L * 0.46, Wd * 0.53, -L * 0.3, Wd * 0.52);
    ctx.bezierCurveTo(-L * 0.05, Wd * 0.5, L * 0.08, Wd * 0.48, L * 0.3, Wd * 0.46);
    ctx.bezierCurveTo(L * 0.42, Wd * 0.44, L * 0.5, Wd * 0.3, L * 0.5, 0);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = "rgba(10,12,16,0.55)"; ctx.lineWidth = 1.6; ctx.stroke();
    /* rear haunch shading + side skirts */
    ctx.fillStyle = "rgba(0,0,0,0.16)";
    ctx.beginPath(); ctx.ellipse(-L * 0.32, -Wd * 0.42, L * 0.17, Wd * 0.14, 0, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.ellipse(-L * 0.32, Wd * 0.42, L * 0.17, Wd * 0.14, 0, 0, 7); ctx.fill();
    ctx.fillStyle = car.accent;
    ctx.fillRect(-L * 0.22, -Wd * 0.52, L * 0.42, 4.5);
    ctx.fillRect(-L * 0.22, Wd * 0.52 - 4.5, L * 0.42, 4.5);
    /* hood creases */
    ctx.strokeStyle = "rgba(0,0,0,0.22)"; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(L * 0.14, -Wd * 0.3); ctx.quadraticCurveTo(L * 0.34, -Wd * 0.3, L * 0.47, -Wd * 0.16); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(L * 0.14, Wd * 0.3); ctx.quadraticCurveTo(L * 0.34, Wd * 0.3, L * 0.47, Wd * 0.16); ctx.stroke();
    if (car.stripe) {
      ctx.fillStyle = car.stripe;
      ctx.fillRect(-L * 0.5, -5, L, 10);
      ctx.fillStyle = "rgba(0,0,0,0.12)"; ctx.fillRect(-L * 0.5, 2, L, 3);
    }
    /* glasshouse: windshield, roof, rear window */
    const glass = ctx.createLinearGradient(L * 0.16, 0, -L * 0.3, 0);
    glass.addColorStop(0, "#3d5a78"); glass.addColorStop(0.45, "#101b29"); glass.addColorStop(1, "#23364c");
    ctx.fillStyle = glass;
    ctx.beginPath();
    ctx.moveTo(L * 0.17, -Wd * 0.3);
    ctx.quadraticCurveTo(L * 0.05, -Wd * 0.38, -L * 0.12, -Wd * 0.37);
    ctx.quadraticCurveTo(-L * 0.3, -Wd * 0.34, -L * 0.36, -Wd * 0.18);
    ctx.lineTo(-L * 0.36, Wd * 0.18);
    ctx.quadraticCurveTo(-L * 0.3, Wd * 0.34, -L * 0.12, Wd * 0.37);
    ctx.quadraticCurveTo(L * 0.05, Wd * 0.38, L * 0.17, Wd * 0.3);
    ctx.quadraticCurveTo(L * 0.2, 0, L * 0.17, -Wd * 0.3);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = "rgba(0,0,0,0.6)"; ctx.lineWidth = 1.4; ctx.stroke();
    /* roof panel + glass shine */
    const roofGrad = ctx.createLinearGradient(0, -Wd * 0.3, 0, Wd * 0.3);
    roofGrad.addColorStop(0, car.body[1]); roofGrad.addColorStop(0.5, car.body[0]); roofGrad.addColorStop(1, car.body[1]);
    ctx.fillStyle = roofGrad;
    ctx.beginPath(); ctx.roundRect(-L * 0.24, -Wd * 0.3, L * 0.3, Wd * 0.6, 12); ctx.fill();
    ctx.fillStyle = "rgba(190,225,255,0.35)";
    ctx.beginPath();
    ctx.moveTo(L * 0.16, -Wd * 0.28); ctx.lineTo(L * 0.05, -Wd * 0.34);
    ctx.lineTo(-L * 0.02, Wd * 0.1); ctx.lineTo(L * 0.1, Wd * 0.26);
    ctx.closePath(); ctx.fill();
    /* mirrors + door lines */
    ctx.fillStyle = car.body[1];
    ctx.beginPath(); ctx.roundRect(L * 0.1, -Wd * 0.56, 13, 7, 3); ctx.fill();
    ctx.beginPath(); ctx.roundRect(L * 0.1, Wd * 0.56 - 7, 13, 7, 3); ctx.fill();
    ctx.strokeStyle = "rgba(0,0,0,0.28)"; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(L * 0.08, -Wd * 0.47); ctx.quadraticCurveTo(L * 0.02, -Wd * 0.4, -L * 0.18, -Wd * 0.46); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(L * 0.08, Wd * 0.47); ctx.quadraticCurveTo(L * 0.02, Wd * 0.4, -L * 0.18, Wd * 0.46); ctx.stroke();
    /* spoiler: struts, wing, endplates */
    ctx.fillStyle = car.accent;
    ctx.fillRect(-L * 0.47, -Wd * 0.3, 9, 5);
    ctx.fillRect(-L * 0.47, Wd * 0.3 - 5, 9, 5);
    const wingGrad = ctx.createLinearGradient(0, -Wd * 0.56, 0, Wd * 0.56);
    wingGrad.addColorStop(0, "#3a4048"); wingGrad.addColorStop(0.5, "#14171c"); wingGrad.addColorStop(1, "#3a4048");
    ctx.fillStyle = wingGrad;
    ctx.beginPath(); ctx.roundRect(-L * 0.56, -Wd * 0.57, 15, Wd * 1.14, 6); ctx.fill();
    ctx.fillStyle = car.accent;
    ctx.fillRect(-L * 0.57, -Wd * 0.6, 17, 4.5);
    ctx.fillRect(-L * 0.57, Wd * 0.6 - 4.5, 17, 4.5);
    /* full-width tail-light bar (glows under braking) + exhausts */
    const braking = input.brake && st.forwardSpeed > 5;
    ctx.save();
    ctx.shadowColor = "#ff1744"; ctx.shadowBlur = braking ? 26 : 11;
    ctx.fillStyle = braking ? "#ff5252" : "#c62828";
    ctx.beginPath(); ctx.roundRect(-L * 0.515, -Wd * 0.42, 6, Wd * 0.84, 3); ctx.fill();
    ctx.restore();
    ctx.fillStyle = "#0d0f13";
    ctx.fillRect(-L * 0.51, -Wd * 0.46, 7, Wd * 0.92);
    ctx.fillStyle = braking ? "#ff6b6b" : "#d32f2f";
    ctx.beginPath(); ctx.roundRect(-L * 0.515, -Wd * 0.42, 5, Wd * 0.84, 2.5); ctx.fill();
    for (const ey of [-Wd * 0.3, Wd * 0.3]) {
      ctx.fillStyle = "#565e68"; ctx.beginPath(); ctx.arc(-L * 0.515, ey, 4.6, 0, 7); ctx.fill();
      ctx.fillStyle = "#0a0a0c"; ctx.beginPath(); ctx.arc(-L * 0.515, ey, 2.8, 0, 7); ctx.fill();
    }
    /* headlights + grille */
    ctx.save(); ctx.shadowColor = "#fff9c4"; ctx.shadowBlur = 13;
    ctx.fillStyle = "#fffde7";
    ctx.beginPath(); ctx.ellipse(L * 0.47, -Wd * 0.3, 9, 5.5, -0.5, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.ellipse(L * 0.47, Wd * 0.3, 9, 5.5, 0.5, 0, 7); ctx.fill();
    ctx.restore();
    ctx.fillStyle = car.accent;
    ctx.beginPath(); ctx.roundRect(L * 0.44, -Wd * 0.2, 9, Wd * 0.4, 4); ctx.fill();
    ctx.restore();
  }

  /* ---------------- HUD / popups / minimap ---------------- */
  const fmt = (n) => Math.round(n).toLocaleString("en-US");
  let popupTimer = 0, toastTimer = 0;
  function showPopup(title, points) {
    els.popup.innerHTML = title + (points ? "<small>+" + fmt(points) + "</small>" : "");
    els.popup.classList.add("show");
    clearTimeout(popupTimer);
    popupTimer = setTimeout(() => els.popup.classList.remove("show"), 1500);
  }
  function showToast(text) {
    els.toast.textContent = text;
    els.toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => els.toast.classList.remove("show"), 1900);
  }
  function paintHud() {
    els.score.textContent = fmt(st.score);
    els.mult.textContent = "×" + st.multiplier.toFixed(1);
    els.mult.style.color = st.multiplier >= 3 ? "#ffd54a" : st.multiplier > 1 ? "#4dd0e1" : "#9fb4d0";
    els.combo.style.width = clamp(st.comboTimer / 2.2 * 100, 0, 100) + "%";
    els.level.textContent = "LVL." + st.level;
    els.pts.textContent = fmt(Math.min(st.score, st.target)) + " / " + fmt(st.target) + " PTS";
    els.ptsBar.style.width = clamp(st.score / st.target * 100, 0, 100) + "%";
    const t = Math.max(0, Math.ceil(st.timeLeft));
    els.timer.textContent = Math.floor(t / 60) + ":" + String(t % 60).padStart(2, "0");
    els.timer.classList.toggle("low", st.playing && st.timeLeft < 11);
    els.speed.innerHTML = Math.round(Math.abs(st.forwardSpeed) * 0.42) + " <small>km/h</small>";
    els.gear.textContent = (st.forwardSpeed < -4 ? "REVERSE" : "GEAR " + AudioEngine.gear) +
      (st.offTrack && st.speed > 30 ? " · OFF TRACK" : "");
    els.rpm.style.width = Math.round(AudioEngine.rpm01 * 100) + "%";
    els.driftTag.textContent = st.drifting
      ? "🔥 DRIFT " + Math.round(st.driftAngle) + "°" + (st.driftBank > 50 ? " · +" + fmt(st.driftBank) : "")
      : (st.stuckTime > 1.2 ? "Stuck? Press R to reset to track" : "");
  }
  const mm = els.minimap.getContext("2d");
  let mmTick = 0;
  function paintMinimap() {
    if ((mmTick++ & 3) !== 0) return;
    const w = els.minimap.width, h = els.minimap.height;
    mm.clearRect(0, 0, w, h);
    const sx = (x) => (x + 1350) / 2700 * w, sy = (y) => (y + 1350) / 2700 * h;
    mm.beginPath();
    CENTERLINE.forEach((p, i) => i ? mm.lineTo(sx(p.x), sy(p.y)) : mm.moveTo(sx(p.x), sy(p.y)));
    mm.closePath();
    mm.strokeStyle = "rgba(255,255,255,0.75)"; mm.lineWidth = 9; mm.stroke();
    mm.strokeStyle = "#39424f"; mm.lineWidth = 5; mm.stroke();
    mm.fillStyle = "#ffd54a";
    mm.beginPath(); mm.arc(sx(st.x), sy(st.y), 7, 0, 7); mm.fill();
    mm.strokeStyle = "#111"; mm.lineWidth = 2; mm.stroke();
  }

  /* ---------------- flow: start / pause / restart / game over ---------------- */
  function buildCarPick() {
    els.carPick.innerHTML = "";
    CARS.forEach((car, i) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "carBtn" + (i === st.carIndex ? " sel" : "");
      b.innerHTML = '<div class="swatch" style="background:linear-gradient(90deg,' +
        car.body[2] + "," + car.body[0] + "," + car.body[1] + ')"></div><b>' +
        (i + 1) + ". " + car.name + "</b><small>" + car.desc + "</small>";
      b.addEventListener("click", () => { st.carIndex = i; buildCarPick(); AudioEngine.start(); });
      els.carPick.appendChild(b);
    });
  }
  function startGame() {
    const carIndex = st.carIndex;
    st = createState(carIndex);
    st.playing = true; started = true; paused = false;
    smoke.length = 0; skids.length = 0;
    camX = st.x; camY = st.y;
    els.overlay.hidden = true;
    els.pauseBtn.textContent = "⏸ Pause";
    AudioEngine.start();
    showToast("LVL.1 — reach " + fmt(st.target) + " PTS!");
  }
  function gameOver() {
    els.ovTitle.innerHTML = "⏱️ TIME <span>UP!</span>";
    els.ovText.textContent = "Final score " + fmt(st.score) + " · reached LVL." + st.level +
      " in the " + CARS[st.carIndex].name + ". Pick a car and run it again — chain drifts to keep the multiplier alive.";
    els.startBtn.textContent = "↻ Race again";
    buildCarPick();
    els.overlay.hidden = false;
  }
  function togglePause() {
    if (!started || st.finished) return;
    paused = !paused;
    els.pauseBtn.textContent = paused ? "▶ Resume" : "⏸ Pause";
    if (paused) showToast("⏸ Paused");
  }
  els.startBtn.addEventListener("click", startGame);
  els.pauseBtn.addEventListener("click", () => { AudioEngine.start(); togglePause(); });
  $("restartBtn").addEventListener("click", () => { if (started) { resetToTrack(st); showToast("Back on track"); } });
  els.muteBtn.addEventListener("click", () => {
    AudioEngine.start();
    AudioEngine.setMuted(!AudioEngine.muted);
    els.muteBtn.textContent = AudioEngine.muted ? "🔇 Muted" : "🔊 Engine";
  });
  buildCarPick();

  /* ---------------- input: keyboard + touch ---------------- */
  const KEYMAP = { arrowup: "throttle", w: "throttle", arrowdown: "brake", s: "brake",
    arrowleft: "left", a: "left", arrowright: "right", d: "right", " ": "handbrake" };
  addEventListener("keydown", (e) => {
    const k = e.key.toLowerCase();
    if (KEYMAP[k]) { input[KEYMAP[k]] = true; e.preventDefault(); AudioEngine.start(); }
    else if (k === "p" || k === "escape") togglePause();
    else if (k === "r" && started) { resetToTrack(st); showToast("Back on track"); }
    else if (k === "m") els.muteBtn.click();
    else if (k >= "1" && k <= "4") { st.carIndex = +k - 1; buildCarPick(); showToast(CARS[st.carIndex].name); }
    else if (k === "enter" && !els.overlay.hidden) startGame();
  });
  addEventListener("keyup", (e) => {
    const k = e.key.toLowerCase();
    if (KEYMAP[k]) { input[KEYMAP[k]] = false; e.preventDefault(); }
  });
  addEventListener("blur", () => { for (const k in input) input[k] = false; });
  const bindTouch = (id, key) => {
    const el = $(id);
    const on = (e) => { e.preventDefault(); input[key] = true; AudioEngine.start(); };
    const off = (e) => { e.preventDefault(); input[key] = false; };
    el.addEventListener("pointerdown", on);
    el.addEventListener("pointerup", off);
    el.addEventListener("pointerleave", off);
    el.addEventListener("pointercancel", off);
    el.addEventListener("contextmenu", (e) => e.preventDefault());
  };
  bindTouch("tGas", "throttle"); bindTouch("tBrake", "brake");
  bindTouch("tLeft", "left"); bindTouch("tRight", "right"); bindTouch("tDrift", "handbrake");

  /* ---------------- particles: smoke + skid marks ---------------- */
  let lastSkid = null;
  function emitParticles(dt) {
    const fx = Math.cos(st.heading), fy = Math.sin(st.heading), rx = -fy, ry = fx;
    const sliding = st.drifting || (input.handbrake && st.speed > 130) ||
      (Math.abs(st.steer) > 0.7 && st.speed > 330);
    if (sliding) {
      for (const side of [-1, 1]) {
        const wx = st.x - fx * 34 + rx * side * 26, wy = st.y - fy * 34 + ry * side * 26;
        if (smoke.length < 320) smoke.push({
          x: wx + (Math.random() - 0.5) * 12, y: wy + (Math.random() - 0.5) * 12,
          vx: -st.vx * 0.12 + (Math.random() - 0.5) * 46, vy: -st.vy * 0.12 + (Math.random() - 0.5) * 46,
          r: 13 + Math.random() * 15, life: 0.85 + Math.random() * 0.6, maxLife: 1.45,
        });
        const key = side < 0 ? "l" : "r";
        if (lastSkid && lastSkid[key]) {
          skids.push({ x1: lastSkid[key].x, y1: lastSkid[key].y, x2: wx, y2: wy, life: 1 });
          if (skids.length > 1400) skids.splice(0, skids.length - 1400);
        }
        (lastSkid = lastSkid || {})[key] = { x: wx, y: wy };
      }
    } else lastSkid = null;
    for (let i = smoke.length - 1; i >= 0; i--) {
      const p = smoke[i];
      p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.r += 30 * dt;
      if (p.life <= 0) smoke.splice(i, 1);
    }
    for (let i = skids.length - 1; i >= 0; i--) {
      skids[i].life -= dt * 0.045;
      if (skids[i].life <= 0) skids.splice(i, 1);
    }
  }

  /* ---------------- main loop: fixed timestep + interpolation ---------------- */
  const STEP = 1 / 120;
  let last = performance.now(), acc = 0, wasFinished = false;
  function frame(now) {
    requestAnimationFrame(frame);
    let frameDt = (now - last) / 1000;
    last = now;
    frameDt = clamp(frameDt, 0, 0.1); /* tab-switch / hitch clamp: no physics explosion */
    if (started && !paused && !st.finished) {
      acc += frameDt;
      let guard = 0;
      while (acc >= STEP && guard++ < 14) {
        stepPhysics(st, input, STEP);
        acc -= STEP;
      }
      if (guard >= 14) acc = 0; /* drop backlog rather than spiral */
      emitParticles(frameDt);
      while (st.popups.length) {
        const p = st.popups.shift();
        if (p.toast) showToast("🎉 " + p.title + " +" + fmt(levelSpec(st.level).time) + "s");
        else showPopup(p.title, p.points);
      }
      if (st.finished && !wasFinished) { wasFinished = true; gameOver(); }
      if (!st.finished) wasFinished = false;
    } else {
      /* idle scene behind overlay: gentle camera drift, engine quiet */
      acc = 0;
      emitParticles(frameDt);
    }
    const alpha = clamp(acc / STEP, 0, 1);
    const ix = st.prevX + (st.x - st.prevX) * alpha;
    const iy = st.prevY + (st.y - st.prevY) * alpha;
    let dh = st.heading - st.prevHeading;
    if (dh > Math.PI) dh -= Math.PI * 2;
    if (dh < -Math.PI) dh += Math.PI * 2;
    drawWorld(ix, iy, st.prevHeading + dh * alpha);
    AudioEngine.update(st, input, started && !paused && !st.finished);
    paintHud();
    paintMinimap();
  }
  requestAnimationFrame(frame);
})();
