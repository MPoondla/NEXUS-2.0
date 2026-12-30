"use strict";
/* Nexus 2.0 Mega Fun: Tetris, Minesweeper, 2048, gravity, image->ASCII,
   hacker prank, click combos, pixel pet, glitch. Loaded after app.js + mega-core.js. */
(function () {
  if (!window.Mega || window.__megaFunLoaded) return;
  window.__megaFunLoaded = true;
  const M = window.Mega;
  const q = (s, r) => (r || document).querySelector(s);
  const qa = (s, r) => [...(r || document).querySelectorAll(s)];
  const escF = (s) => (typeof esc === "function" ? esc(s) : M.esc(s));
  const store = (k, f) => M.store(k, f);
  const setStore = (k, v) => M.setStore(k, v);
  const rnd = (n) => Math.floor(Math.random() * n);
  const pick = (a) => a[rnd(a.length)];
  function ding(freq, secs) { try { if (typeof beep === "function") beep(freq || 660, secs || 0.07); } catch {} }
  function copy(txt, btn) {
    if (typeof copyText === "function") { copyText(txt, btn); return; }
    if (navigator.clipboard) navigator.clipboard.writeText(txt).then(() => M.toast("Copied ✓")).catch(() => M.toast("Copy failed"));
  }
  const alive = (root) => root && document.body.contains(root);

  /* ================= 1. TETRIS ================= */
  const T_COLS = 10, T_ROWS = 20, T_CELL = 24;
  const SHAPES = [
    { m: [[1, 1, 1, 1]], c: "#22d3ee" },                 // I
    { m: [[1, 1], [1, 1]], c: "#facc15" },               // O
    { m: [[0, 1, 0], [1, 1, 1]], c: "#c084fc" },         // T
    { m: [[0, 1, 1], [1, 1, 0]], c: "#4ade80" },         // S
    { m: [[1, 1, 0], [0, 1, 1]], c: "#f87171" },         // Z
    { m: [[1, 0, 0], [1, 1, 1]], c: "#60a5fa" },         // J
    { m: [[0, 0, 1], [1, 1, 1]], c: "#fb923c" },         // L
  ];
  function openTetris() {
    const body = M.modal("🧱 Tetris", `
      <div class="mega-row" style="align-items:flex-start;justify-content:center">
        <canvas id="tetBoard" width="${T_COLS * T_CELL}" height="${T_ROWS * T_CELL}"
          style="background:#050a14;border:1px solid var(--line);border-radius:10px;max-width:70vw;height:auto"></canvas>
        <div style="min-width:120px">
          <p class="small muted" style="margin:2px 0">Next</p>
          <canvas id="tetNext" width="96" height="72" style="background:#050a14;border:1px solid var(--line);border-radius:10px"></canvas>
          <p style="margin:8px 0 2px">Score <strong id="tetScore">0</strong></p>
          <p style="margin:2px 0">Lines <strong id="tetLines">0</strong> · Level <strong id="tetLevel">1</strong></p>
          <p class="small muted" style="margin:2px 0">Best <span id="tetBest">${store("nexus2-tetris-best", 0)}</span></p>
          <p id="tetMsg" class="small" style="min-height:18px"></p>
          <div class="mega-row">
            <button class="btn ghost" id="tetPause" type="button">⏸ Pause</button>
            <button class="btn ghost" id="tetRestart" type="button">↻ Restart</button>
          </div>
        </div>
      </div>
      <div class="mega-row" style="justify-content:center">
        <button class="btn ghost" data-tet="left" type="button">◀</button>
        <button class="btn ghost" data-tet="rotate" type="button">⟳ Rotate</button>
        <button class="btn ghost" data-tet="right" type="button">▶</button>
        <button class="btn ghost" data-tet="down" type="button">▼</button>
        <button class="btn" data-tet="drop" type="button">⤓ Drop</button>
      </div>
      <p class="muted small" style="text-align:center">← → move · ↑ rotate · ↓ soft drop · Space hard drop · P pause</p>`);
    const cv = q("#tetBoard", body), ctx = cv.getContext("2d");
    const ncv = q("#tetNext", body), nctx = ncv.getContext("2d");
    let grid, piece, next, score, lines, level, paused, over, raf = null, last = 0, acc = 0;

    const blank = () => Array.from({ length: T_ROWS }, () => Array(T_COLS).fill(null));
    const spawn = () => {
      const s = next || pick(SHAPES); next = pick(SHAPES);
      piece = { m: s.m.map((r) => r.slice()), c: s.c, x: Math.floor((T_COLS - s.m[0].length) / 2), y: 0 };
      if (collides(piece.m, piece.x, piece.y)) { over = true; q("#tetMsg", body).textContent = "💀 Game over — hit Restart!"; ding(160, 0.3); saveBest(); }
      drawNext();
    };
    function collides(m, px, py) {
      for (let y = 0; y < m.length; y++) for (let x = 0; x < m[y].length; x++) {
        if (!m[y][x]) continue;
        const gx = px + x, gy = py + y;
        if (gx < 0 || gx >= T_COLS || gy >= T_ROWS) return true;
        if (gy >= 0 && grid[gy][gx]) return true;
      }
      return false;
    }
    function saveBest() {
      if (score > store("nexus2-tetris-best", 0)) { setStore("nexus2-tetris-best", score); q("#tetBest", body).textContent = score; }
    }
    function lock() {
      piece.m.forEach((row, y) => row.forEach((v, x) => { if (v && piece.y + y >= 0) grid[piece.y + y][piece.x + x] = piece.c; }));
      let cleared = 0;
      grid = grid.filter((row) => { const full = row.every(Boolean); if (full) cleared++; return !full; });
      while (grid.length < T_ROWS) grid.unshift(Array(T_COLS).fill(null));
      if (cleared) {
        score += [0, 100, 300, 500, 800][cleared] * level;
        lines += cleared; level = Math.floor(lines / 10) + 1;
        q("#tetMsg", body).textContent = cleared === 4 ? "🔥 TETRIS! +800×level" : "✨ " + cleared + " line" + (cleared > 1 ? "s" : "") + " cleared";
        ding(520 + cleared * 140, 0.1);
      }
      sync(); spawn();
    }
    function stepDown() {
      if (!collides(piece.m, piece.x, piece.y + 1)) piece.y++;
      else lock();
    }
    function move(dx) { if (!collides(piece.m, piece.x + dx, piece.y)) { piece.x += dx; draw(); } }
    function rotate() {
      const m = piece.m[0].map((_, i) => piece.m.map((r) => r[i]).reverse());
      for (const kick of [0, -1, 1, -2, 2]) if (!collides(m, piece.x + kick, piece.y)) { piece.m = m; piece.x += kick; draw(); return; }
    }
    function hardDrop() { let d = 0; while (!collides(piece.m, piece.x, piece.y + 1)) { piece.y++; d++; } score += d * 2; sync(); lock(); draw(); }
    function sync() {
      q("#tetScore", body).textContent = score; q("#tetLines", body).textContent = lines; q("#tetLevel", body).textContent = level;
    }
    function cell(c, x, y, ghost) {
      ctx.fillStyle = c; ctx.globalAlpha = ghost ? 0.22 : 1;
      ctx.fillRect(x * T_CELL + 1, y * T_CELL + 1, T_CELL - 2, T_CELL - 2);
      ctx.globalAlpha = 1; ctx.fillStyle = "rgba(255,255,255,.25)";
      if (!ghost) ctx.fillRect(x * T_CELL + 3, y * T_CELL + 3, T_CELL - 6, 4);
    }
    function draw() {
      ctx.fillStyle = "#050a14"; ctx.fillRect(0, 0, cv.width, cv.height);
      ctx.strokeStyle = "rgba(255,255,255,.05)";
      for (let x = 1; x < T_COLS; x++) { ctx.beginPath(); ctx.moveTo(x * T_CELL, 0); ctx.lineTo(x * T_CELL, cv.height); ctx.stroke(); }
      grid.forEach((row, y) => row.forEach((c, x) => { if (c) cell(c, x, y); }));
      if (piece && !over) {
        let gy = piece.y; while (!collides(piece.m, piece.x, gy + 1)) gy++;
        piece.m.forEach((row, y) => row.forEach((v, x) => { if (v && gy + y >= 0) cell(piece.c, piece.x + x, gy + y, true); }));
        piece.m.forEach((row, y) => row.forEach((v, x) => { if (v && piece.y + y >= 0) cell(piece.c, piece.x + x, piece.y + y); }));
      }
      if (paused && !over) { ctx.fillStyle = "rgba(0,0,0,.55)"; ctx.fillRect(0, 0, cv.width, cv.height); ctx.fillStyle = "#fff"; ctx.font = "bold 26px sans-serif"; ctx.textAlign = "center"; ctx.fillText("⏸ PAUSED", cv.width / 2, cv.height / 2); }
    }
    function drawNext() {
      nctx.fillStyle = "#050a14"; nctx.fillRect(0, 0, ncv.width, ncv.height);
      if (!next) return;
      const s = 20, ox = (ncv.width - next.m[0].length * s) / 2, oy = (ncv.height - next.m.length * s) / 2;
      nctx.fillStyle = next.c;
      next.m.forEach((row, y) => row.forEach((v, x) => { if (v) nctx.fillRect(ox + x * s + 1, oy + y * s + 1, s - 2, s - 2); }));
    }
    function loop(t) {
      if (!alive(body)) { document.removeEventListener("keydown", onKey, true); return; }
      raf = requestAnimationFrame(loop);
      if (paused || over) { last = t; return; }
      acc += t - last; last = t;
      const interval = Math.max(80, 800 - (level - 1) * 70);
      if (acc >= interval) { acc = 0; stepDown(); draw(); }
    }
    function act(a) {
      if (over) return;
      if (a === "pause") { paused = !paused; q("#tetPause", body).textContent = paused ? "▶ Resume" : "⏸ Pause"; draw(); return; }
      if (paused) return;
      if (a === "left") move(-1); else if (a === "right") move(1);
      else if (a === "rotate") rotate();
      else if (a === "down") { stepDown(); score += 1; sync(); draw(); }
      else if (a === "drop") hardDrop();
    }
    function onKey(e) {
      if (!alive(body)) { document.removeEventListener("keydown", onKey, true); return; }
      const map = { ArrowLeft: "left", ArrowRight: "right", ArrowUp: "rotate", ArrowDown: "down", " ": "drop", p: "pause", P: "pause" };
      if (map[e.key] !== undefined) { e.preventDefault(); e.stopPropagation(); act(map[e.key]); }
    }
    function reset() {
      grid = blank(); next = null; score = 0; lines = 0; level = 1; paused = false; over = false; acc = 0;
      q("#tetMsg", body).textContent = ""; q("#tetPause", body).textContent = "⏸ Pause";
      spawn(); sync(); draw();
    }
    qa("[data-tet]", body).forEach((b) => b.addEventListener("pointerdown", (e) => { e.preventDefault(); act(b.dataset.tet); }));
    q("#tetPause", body).onclick = () => act("pause");
    q("#tetRestart", body).onclick = reset;
    document.addEventListener("keydown", onKey, true);
    reset(); last = performance.now(); raf = requestAnimationFrame(loop);
  }

  /* ================= 2. MINESWEEPER ================= */
  function openMines() {
    const N = 9, MINES = 10;
    const body = M.modal("💣 Minesweeper", `
      <div class="mega-row" style="justify-content:center">
        <span>💣 <strong id="msLeft">${MINES}</strong></span>
        <button class="btn ghost" id="msRestart" type="button">🙂 New game</button>
        <button class="btn ghost" id="msFlag" type="button" aria-pressed="false">🚩 Flag mode: off</button>
        <span>⏱ <strong id="msTime">0</strong>s</span>
        <span class="muted small">Best ${store("nexus2-mines-best", "—")}s</span>
      </div>
      <div id="msBoard" style="display:grid;grid-template-columns:repeat(${N},minmax(30px,42px));gap:3px;justify-content:center"></div>
      <p id="msMsg" class="small" style="text-align:center;min-height:20px"></p>
      <p class="muted small" style="text-align:center">Click to reveal · right-click or Flag mode to plant 🚩 · first click is always safe</p>`);
    const board = q("#msBoard", body);
    const NUMC = ["", "#60a5fa", "#4ade80", "#f87171", "#c084fc", "#fb923c", "#22d3ee", "#f472b6", "#e5e7eb"];
    let cells, started, dead, won, flagMode = false, flags, revealed, secs, timer = null;
    const idx = (x, y) => y * N + x;
    const around = (x, y) => { const o = []; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const nx = x + dx, ny = y + dy; if ((dx || dy) && nx >= 0 && ny >= 0 && nx < N && ny < N) o.push([nx, ny]); } return o; };

    function reset() {
      cells = Array.from({ length: N * N }, () => ({ mine: false, open: false, flag: false, n: 0 }));
      started = dead = won = false; flags = revealed = secs = 0;
      clearInterval(timer); timer = null;
      q("#msTime", body).textContent = "0"; q("#msMsg", body).textContent = "";
      q("#msRestart", body).textContent = "🙂 New game";
      draw();
    }
    function plant(sx, sy) {
      const safe = new Set([idx(sx, sy), ...around(sx, sy).map(([x, y]) => idx(x, y))]);
      let placed = 0;
      while (placed < MINES) { const i = rnd(N * N); if (!safe.has(i) && !cells[i].mine) { cells[i].mine = true; placed++; } }
      cells.forEach((c, i) => { c.n = around(i % N, Math.floor(i / N)).filter(([x, y]) => cells[idx(x, y)].mine).length; });
      timer = setInterval(() => {
        if (!alive(body)) { clearInterval(timer); return; }
        if (!dead && !won) q("#msTime", body).textContent = ++secs;
      }, 1000);
    }
    function reveal(x, y) {
      const c = cells[idx(x, y)];
      if (c.open || c.flag) return;
      c.open = true; revealed++;
      if (c.n === 0 && !c.mine) around(x, y).forEach(([nx, ny]) => reveal(nx, ny));
    }
    function end(win) {
      if (win) {
        won = true; q("#msRestart", body).textContent = "😎 You win!";
        q("#msMsg", body).textContent = "🎉 Cleared in " + secs + "s!";
        const best = store("nexus2-mines-best", 0);
        if (!best || secs < best) setStore("nexus2-mines-best", secs);
        ding(880, 0.15);
      } else {
        dead = true; q("#msRestart", body).textContent = "💀 Boom — retry";
        q("#msMsg", body).textContent = "💥 That was a mine. New game?";
        ding(120, 0.35);
      }
      clearInterval(timer);
    }
    function click(x, y) {
      if (dead || won) return;
      const c = cells[idx(x, y)];
      if (flagMode) { toggleFlag(x, y); return; }
      if (c.flag || c.open) return;
      if (!started) { started = true; plant(x, y); }
      if (c.mine) { c.open = true; c.boom = true; end(false); draw(); return; }
      reveal(x, y); ding(500 + c.n * 60, 0.04);
      if (revealed === N * N - MINES) end(true);
      draw();
    }
    function toggleFlag(x, y) {
      const c = cells[idx(x, y)];
      if (c.open || dead || won) return;
      c.flag = !c.flag; flags += c.flag ? 1 : -1; draw();
    }
    function draw() {
      q("#msLeft", body).textContent = MINES - flags;
      board.innerHTML = cells.map((c, i) => {
        let label = "", bg = "var(--panel2)", col = "var(--text)";
        if (c.open && c.mine) { label = "💣"; bg = c.boom ? "#dc2626" : "var(--panel)"; }
        else if (c.open) { label = c.n || ""; bg = "var(--panel)"; col = NUMC[c.n]; }
        else if (c.flag) label = "🚩";
        else if ((dead || won) && c.mine) label = "💣";
        return `<button type="button" data-ms="${i}" aria-label="cell ${i + 1}"
          style="aspect-ratio:1;border:1px solid var(--line);border-radius:7px;background:${bg};color:${col};font-weight:800;font-size:16px;cursor:pointer;padding:0">${label}</button>`;
      }).join("");
    }
    board.addEventListener("click", (e) => { const b = e.target.closest("[data-ms]"); if (b) { const i = +b.dataset.ms; click(i % N, Math.floor(i / N)); } });
    board.addEventListener("contextmenu", (e) => { const b = e.target.closest("[data-ms]"); if (b) { e.preventDefault(); const i = +b.dataset.ms; toggleFlag(i % N, Math.floor(i / N)); } });
    q("#msRestart", body).onclick = reset;
    q("#msFlag", body).onclick = (e) => {
      flagMode = !flagMode;
      e.currentTarget.textContent = "🚩 Flag mode: " + (flagMode ? "ON" : "off");
      e.currentTarget.setAttribute("aria-pressed", String(flagMode));
    };
    reset();
  }

  /* ================= 3. 2048 ================= */
  function open2048() {
    const body = M.modal("🔢 2048", `
      <div class="mega-row" style="justify-content:center">
        <span>Score <strong id="gScore">0</strong></span>
        <span class="muted">Best <strong id="gBest">${store("nexus2-2048-best", 0)}</strong></span>
        <button class="btn ghost" id="gRestart" type="button">↻ New game</button>
      </div>
      <div id="gBoard" style="display:grid;grid-template-columns:repeat(4,1fr);gap:8px;max-width:380px;margin:10px auto;touch-action:none"></div>
      <p id="gMsg" class="small" style="text-align:center;min-height:20px"></p>
      <div class="mega-row" style="justify-content:center">
        <button class="btn ghost" data-g="left" type="button">◀</button>
        <button class="btn ghost" data-g="up" type="button">▲</button>
        <button class="btn ghost" data-g="down" type="button">▼</button>
        <button class="btn ghost" data-g="right" type="button">▶</button>
      </div>
      <p class="muted small" style="text-align:center">Arrow keys / WASD / swipe — merge tiles to reach 2048</p>`);
    const board = q("#gBoard", body);
    const COLORS = { 2: "#334155", 4: "#475569", 8: "#b45309", 16: "#c2410c", 32: "#dc2626", 64: "#be123c", 128: "#a16207", 256: "#854d0e", 512: "#166534", 1024: "#0f766e", 2048: "#7c3aed" };
    let grid, score, won, over;
    const emptyCells = () => { const o = []; grid.forEach((r, y) => r.forEach((v, x) => { if (!v) o.push([x, y]); })); return o; };
    function spawn() { const e = emptyCells(); if (!e.length) return; const [x, y] = pick(e); grid[y][x] = Math.random() < 0.9 ? 2 : 4; }
    function slide(row) {
      const vals = row.filter(Boolean), out = [];
      for (let i = 0; i < vals.length; i++) {
        if (vals[i] === vals[i + 1]) { const v = vals[i] * 2; out.push(v); score += v; if (v === 2048 && !won) { won = true; q("#gMsg", body).textContent = "🏆 2048! Keep going for a bigger tile…"; ding(990, 0.2); } i++; }
        else out.push(vals[i]);
      }
      while (out.length < 4) out.push(0);
      return out;
    }
    function move(dir) {
      if (over) return;
      const before = JSON.stringify(grid);
      for (let i = 0; i < 4; i++) {
        let line;
        if (dir === "left") line = grid[i].slice();
        else if (dir === "right") line = grid[i].slice().reverse();
        else if (dir === "up") line = grid.map((r) => r[i]);
        else line = grid.map((r) => r[i]).reverse();
        line = slide(line);
        if (dir === "right" || dir === "down") line.reverse();
        for (let j = 0; j < 4; j++) { if (dir === "left" || dir === "right") grid[i][j] = line[j]; else grid[j][i] = line[j]; }
      }
      if (JSON.stringify(grid) === before) return;
      spawn(); ding(440, 0.04);
      if (!emptyCells().length && !canMove()) {
        over = true; q("#gMsg", body).textContent = "💀 No moves left — final score " + score;
      }
      if (score > store("nexus2-2048-best", 0)) setStore("nexus2-2048-best", score);
      draw();
    }
    function canMove() {
      for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
        if (x < 3 && grid[y][x] === grid[y][x + 1]) return true;
        if (y < 3 && grid[y][x] === grid[y + 1][x]) return true;
      }
      return false;
    }
    function draw() {
      q("#gScore", body).textContent = score;
      q("#gBest", body).textContent = Math.max(score, store("nexus2-2048-best", 0));
      board.innerHTML = grid.flat().map((v) =>
        `<div style="aspect-ratio:1;display:flex;align-items:center;justify-content:center;border-radius:12px;font-weight:800;
          font-size:${v >= 1024 ? 22 : v >= 128 ? 27 : 32}px;color:#fff;background:${v ? (COLORS[v] || "#581c87") : "var(--panel2)"}">${v || ""}</div>`).join("");
    }
    function reset() {
      grid = Array.from({ length: 4 }, () => [0, 0, 0, 0]); score = 0; won = over = false;
      q("#gMsg", body).textContent = ""; spawn(); spawn(); draw();
    }
    function onKey(e) {
      if (!alive(body)) { document.removeEventListener("keydown", onKey, true); return; }
      const map = { ArrowLeft: "left", ArrowRight: "right", ArrowUp: "up", ArrowDown: "down", a: "left", d: "right", w: "up", s: "down" };
      if (map[e.key]) { e.preventDefault(); e.stopPropagation(); move(map[e.key]); }
    }
    let sx = 0, sy = 0;
    board.addEventListener("pointerdown", (e) => { sx = e.clientX; sy = e.clientY; });
    board.addEventListener("pointerup", (e) => {
      const dx = e.clientX - sx, dy = e.clientY - sy;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
      move(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : (dy > 0 ? "down" : "up"));
    });
    qa("[data-g]", body).forEach((b) => b.onclick = () => move(b.dataset.g));
    q("#gRestart", body).onclick = reset;
    document.addEventListener("keydown", onKey, true);
    reset();
  }

  /* Arcade+ hub listing the three games */
  function openArcade() {
    const body = M.modal("🕹 Arcade+", `
      <p class="muted small">Three new cabinets. High scores save in this browser.</p>
      <div class="mega-grid">
        <button class="mega-tool" data-arc="tetris">🧱 <strong>Tetris</strong><br><span class="muted small">Stack, clear, level up. Best ${store("nexus2-tetris-best", 0)}</span></button>
        <button class="mega-tool" data-arc="mines">💣 <strong>Minesweeper</strong><br><span class="muted small">9×9, 10 mines, flag mode. Best ${store("nexus2-mines-best", "—")}s</span></button>
        <button class="mega-tool" data-arc="2048">🔢 <strong>2048</strong><br><span class="muted small">Merge tiles. Best ${store("nexus2-2048-best", 0)}</span></button>
      </div>`);
    body.addEventListener("click", (e) => {
      const b = e.target.closest("[data-arc]"); if (!b) return;
      ({ tetris: openTetris, mines: openMines, "2048": open2048 })[b.dataset.arc]();
    });
  }
  M.registerTool("arcade-plus", "🕹 Arcade+ (Tetris · Minesweeper · 2048)", openArcade);
  M.registerTool("tetris", "🧱 Tetris", openTetris);
  M.registerTool("minesweeper", "💣 Minesweeper", openMines);
  M.registerTool("game-2048", "🔢 2048", open2048);
  M.registerCommand("🕹 Arcade+", openArcade);
  M.registerCommand("🧱 Tetris", openTetris);
  M.registerCommand("💣 Minesweeper", openMines);
  M.registerCommand("🔢 2048", open2048);

  /* ================= 4. GRAVITY MODE ================= */
  let gravityOn = false, gravitySaved = [], gravityTimers = [], gravityBtn = null;
  function toggleGravity(force) {
    const turnOn = force !== undefined ? force : !gravityOn;
    gravityTimers.forEach(clearTimeout); gravityTimers = [];
    if (!turnOn) {
      gravityOn = false;
      gravitySaved.forEach(({ el, transform, transition }) => { el.style.transform = transform; });
      gravityTimers.push(setTimeout(() => {
        gravitySaved.forEach(({ el, transition }) => { el.classList.remove("mega-gravity"); el.style.transition = transition; });
        gravitySaved = [];
      }, 1750));
      if (gravityBtn) { gravityBtn.remove(); gravityBtn = null; }
      M.toast("🌍 Gravity restored");
      return;
    }
    M.closeModal();
    const sel = ".g-logo, #searchForm, .g-search-buttons, .nx-toolbar, .g-shortcuts > *, .network-card, .card, .suggestions button, .bang-hint";
    let els = qa(sel).filter((el) => {
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.top < innerHeight && r.bottom > 0 && innerHeight - r.bottom > 24;
    });
    els = els.filter((el) => !els.some((other) => other !== el && other.contains(el))).slice(0, 42);
    if (!els.length) { M.toast("Nothing in view to drop — scroll to the top first"); return; }
    gravityOn = true; gravitySaved = [];
    els.forEach((el, i) => {
      const r = el.getBoundingClientRect();
      gravitySaved.push({ el, transform: el.style.transform, transition: el.style.transition });
      const stack = rnd(46);
      const dy = Math.max(30, innerHeight - r.bottom - 12 - stack);
      const rot = (Math.random() * 14 - 7).toFixed(1);
      const drift = Math.round(Math.random() * 60 - 30);
      const fallMs = Math.min(1500, 550 + dy * 1.1);
      el.classList.add("mega-gravity");
      el.style.transition = `transform ${fallMs}ms cubic-bezier(.55,0,.85,.45)`;
      gravityTimers.push(setTimeout(() => {
        el.style.transform = `translate(${drift}px, ${dy}px) rotate(${rot}deg)`;
        /* bounce: hop up a little, then settle */
        gravityTimers.push(setTimeout(() => {
          el.style.transition = "transform 260ms cubic-bezier(.2,.7,.4,1)";
          el.style.transform = `translate(${drift}px, ${dy - Math.min(46, dy * 0.14)}px) rotate(${(rot * 0.7).toFixed(1)}deg)`;
          gravityTimers.push(setTimeout(() => {
            el.style.transition = "transform 340ms cubic-bezier(.55,0,.85,.45)";
            el.style.transform = `translate(${drift}px, ${dy}px) rotate(${rot}deg)`;
            ding(90 + rnd(60), 0.05);
          }, 270));
        }, fallMs));
      }, i * 45));
    });
    gravityBtn = document.createElement("button");
    gravityBtn.type = "button"; gravityBtn.className = "btn"; gravityBtn.textContent = "↩ Restore gravity";
    gravityBtn.style.cssText = "position:fixed;left:50%;transform:translateX(-50%);bottom:86px;z-index:1500;box-shadow:0 12px 34px rgba(0,0,0,.5)";
    gravityBtn.onclick = () => toggleGravity(false);
    document.body.appendChild(gravityBtn);
    M.toast("🪐 Gravity ON — everything fell down!");
  }
  M.registerTool("gravity", "🪐 Gravity mode (drop the page)", () => toggleGravity());
  M.registerCommand("🪐 Toggle gravity mode", () => toggleGravity());

  /* ================= 5. IMAGE -> ASCII STUDIO ================= */
  const CHARSETS = {
    detailed: "$@B%8&WM#*oahkbdpqwmZO0QLCJUYXzcvunxrjft/\\|()1{}[]?-_+~<>i!lI;:,\"^`'. ",
    simple: "@%#*+=-:. ",
    blocks: "█▓▒░ ",
    binary: "10 ",
  };
  function openAsciiStudio() {
    const body = M.modal("🖼 ASCII art studio (image → ASCII)", `
      <div class="mega-row">
        <label class="btn ghost">📷 Choose image<input id="asFile" type="file" accept="image/*" hidden></label>
        <button class="btn ghost" id="asSample" type="button">🎨 Try sample gradient</button>
        <span class="muted small">…or drop an image onto the box below</span>
      </div>
      <div class="mega-row">
        <label class="small">Width <input id="asWidth" type="range" min="30" max="180" value="100" style="width:150px;flex:none"> <strong id="asWidthVal">100</strong></label>
        <label class="small">Charset <select id="asCharset" style="flex:none">
          <option value="detailed">Detailed</option><option value="simple">Simple</option>
          <option value="blocks">Blocks █▓▒░</option><option value="binary">Binary 10</option></select></label>
        <label class="small"><input id="asInvert" type="checkbox" style="width:auto;flex:none"> Invert</label>
      </div>
      <pre id="asOut" class="mega-pre" style="font-size:6px;line-height:1;letter-spacing:0;white-space:pre;max-height:52vh">Pick an image and it becomes ASCII art here.</pre>
      <div class="mega-row">
        <button class="btn" id="asCopy" type="button">📋 Copy ASCII</button>
        <button class="btn ghost" id="asDownload" type="button">⬇ Download .txt</button>
        <span id="asInfo" class="muted small"></span>
      </div>`);
    const out = q("#asOut", body);
    let img = null, current = "";
    function render() {
      if (!img) return;
      const w = +q("#asWidth", body).value;
      q("#asWidthVal", body).textContent = w;
      const h = Math.max(1, Math.round(w * (img.naturalHeight / img.naturalWidth) * 0.5));
      const cv = document.createElement("canvas"); cv.width = w; cv.height = h;
      const ctx = cv.getContext("2d");
      ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, w, h);
      ctx.drawImage(img, 0, 0, w, h);
      const data = ctx.getImageData(0, 0, w, h).data;
      const chars = CHARSETS[q("#asCharset", body).value] || CHARSETS.detailed;
      const invert = q("#asInvert", body).checked;
      const lines = [];
      for (let y = 0; y < h; y++) {
        let line = "";
        for (let x = 0; x < w; x++) {
          const i = (y * w + x) * 4;
          let lum = (0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]) / 255;
          if (invert) lum = 1 - lum;
          line += chars[Math.min(chars.length - 1, Math.floor(lum * chars.length))];
        }
        lines.push(line.replace(/\s+$/, ""));
      }
      current = lines.join("\n");
      out.textContent = current;
      out.style.fontSize = Math.max(3, Math.min(9, 640 / w)) + "px";
      q("#asInfo", body).textContent = w + "×" + h + " characters";
    }
    function loadFile(file) {
      if (!file || !/^image\//.test(file.type)) { M.toast("That file is not an image"); return; }
      const url = URL.createObjectURL(file);
      const im = new Image();
      im.onload = () => { img = im; render(); URL.revokeObjectURL(url); };
      im.onerror = () => M.toast("Could not read that image");
      im.src = url;
    }
    q("#asFile", body).onchange = (e) => loadFile(e.target.files[0]);
    q("#asSample", body).onclick = () => {
      const cv = document.createElement("canvas"); cv.width = 320; cv.height = 200;
      const ctx = cv.getContext("2d");
      const g = ctx.createLinearGradient(0, 0, 320, 200);
      g.addColorStop(0, "#000"); g.addColorStop(0.5, "#7c3aed"); g.addColorStop(1, "#fff");
      ctx.fillStyle = g; ctx.fillRect(0, 0, 320, 200);
      ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(160, 92, 52, 0, 7); ctx.fill();
      ctx.fillStyle = "#000"; ctx.font = "bold 44px sans-serif"; ctx.textAlign = "center"; ctx.fillText("N", 160, 108);
      const im = new Image(); im.onload = () => { img = im; render(); }; im.src = cv.toDataURL();
    };
    ["asWidth", "asCharset", "asInvert"].forEach((id) => q("#" + id, body).addEventListener("input", render));
    out.addEventListener("dragover", (e) => e.preventDefault());
    out.addEventListener("drop", (e) => { e.preventDefault(); loadFile(e.dataTransfer.files[0]); });
    q("#asCopy", body).onclick = (e) => { if (current) copy(current, e.currentTarget); else M.toast("Make some ASCII first"); };
    q("#asDownload", body).onclick = () => { if (current) M.download("nexus-ascii.txt", current); else M.toast("Make some ASCII first"); };
  }
  M.registerTool("ascii-studio", "🖼 ASCII art studio (image → ASCII)", openAsciiStudio);
  M.registerCommand("🖼 ASCII art studio", openAsciiStudio);

  /* ================= 6. HACKER TERMINAL PRANK ================= */
  let hackCleanup = null;
  function startHack() {
    if (hackCleanup) return;
    M.closeModal();
    const el = document.createElement("div");
    el.id = "megaHack";
    el.style.cssText = "position:fixed;inset:0;z-index:4000;background:#000;color:#22ff66;font-family:ui-monospace,Consolas,monospace;overflow:hidden;cursor:pointer";
    el.innerHTML = `<canvas style="position:absolute;inset:0;opacity:.32"></canvas>
      <pre style="position:relative;margin:0;padding:22px;font-size:14px;line-height:1.45;white-space:pre-wrap;text-shadow:0 0 8px #22ff66"></pre>
      <div style="position:absolute;left:22px;right:22px;bottom:34px">
        <div style="border:1px solid #22ff66;height:16px"><div id="hackBar" style="height:100%;width:0;background:#22ff66;transition:width .2s"></div></div>
        <p style="margin:8px 0 0">⚠ UNAUTHORIZED ACCESS SIMULATION — press any key or click to exit</p>
      </div>`;
    document.body.appendChild(el);
    const pre = q("pre", el), bar = q("#hackBar", el), cv = q("canvas", el), ctx = cv.getContext("2d");
    cv.width = innerWidth; cv.height = innerHeight;
    const cols = Math.floor(cv.width / 16), drops = Array(cols).fill(0).map(() => rnd(40));
    let raf = requestAnimationFrame(function rain() {
      ctx.fillStyle = "rgba(0,0,0,.09)"; ctx.fillRect(0, 0, cv.width, cv.height);
      ctx.fillStyle = "#22ff66"; ctx.font = "15px monospace";
      drops.forEach((y, i) => { ctx.fillText("01<>/\\#$%&*+=?ABCDEF"[rnd(19)], i * 16, y * 16); drops[i] = y * 16 > cv.height && Math.random() > 0.975 ? 0 : y + 1; });
      raf = requestAnimationFrame(rain);
    });
    const hex = () => Array.from({ length: 8 }, () => "0123456789abcdef"[rnd(16)]).join("");
    const LINES = [
      () => `$ sudo ./breach --target nexus-mainframe --port ${pick([22, 443, 8080, 1337])}`,
      () => `[${hex()}] handshake OK · cipher AES-256-GCM · session ${hex()}`,
      () => `> bypassing firewall rule #${rnd(900) + 100} … OK`,
      () => `> injecting payload 0x${hex()} into process ${rnd(9000) + 1000}`,
      () => `compiling exploit.c … ${rnd(60) + 40}%  [${"=".repeat(rnd(18) + 4)}>]`,
      () => `> escalating privileges: guest → admin → root ✓`,
      () => `> downloading vault … ${(Math.random() * 900 + 40).toFixed(1)} MB/s`,
      () => `[OK] node ${pick(["alpha", "beta", "gamma", "omega"])}-${rnd(99)} compromised`,
      () => `> rerouting through ${rnd(223) + 11}.${rnd(255)}.${rnd(255)}.${rnd(255)} (proxy ${rnd(40) + 2}/40)`,
      () => `> cracking hash ${hex()}${hex()} … MATCH`,
      () => `> disabling alarms … cameras looped … logs wiped`,
      () => `[${hex()}] ACCESS GRANTED — welcome, operator.`,
    ];
    let n = 0;
    const typer = setInterval(() => {
      pre.textContent += pick(LINES)() + "\n";
      const lines = pre.textContent.split("\n");
      if (lines.length > 26) pre.textContent = lines.slice(-26).join("\n");
      bar.style.width = Math.min(100, ++n * 2.4) + "%";
      if (n % 4 === 0) ding(1200 + rnd(600), 0.02);
      if (n === 42) pre.textContent += "\n>>> MAINFRAME OWNED. (It is a prank — nothing happened.) <<<\n";
    }, 90);
    function exit() {
      clearInterval(typer); cancelAnimationFrame(raf);
      document.removeEventListener("keydown", exit, true);
      document.removeEventListener("pointerdown", exit, true);
      el.remove(); hackCleanup = null;
      M.toast("🕶 Prank over — Nexus was never hacked");
    }
    hackCleanup = exit;
    /* arm exit after the opening click has finished bubbling */
    setTimeout(() => {
      document.addEventListener("keydown", exit, true);
      document.addEventListener("pointerdown", exit, true);
    }, 450);
  }
  M.registerTool("hacker-prank", "💻 Hacker terminal prank", startHack);
  M.registerCommand("💻 Hacker terminal prank (hack)", startHack);

  /* ================= 7. CLICK-COMBO COUNTER ================= */
  let comboOn = !!store("nexus2-combo-on", false), combo = 0, comboTimer = null, comboEl = null;
  function comboPopup() {
    if (!comboEl) {
      comboEl = document.createElement("div"); comboEl.className = "mega-combo";
      comboEl.style.transition = "transform .12s, opacity .3s";
      document.body.appendChild(comboEl);
    }
    const label = combo >= 50 ? "👑 LEGENDARY" : combo >= 25 ? "🔥🔥 INSANE" : combo >= 10 ? "🔥 ON FIRE" : "⚡ COMBO";
    comboEl.textContent = label + " x" + combo;
    comboEl.style.fontSize = Math.min(44, 18 + combo) + "px";
    comboEl.style.opacity = "1";
    comboEl.style.transform = "scale(1.25) rotate(-2deg)";
    requestAnimationFrame(() => { if (comboEl) comboEl.style.transform = "scale(1) rotate(0deg)"; });
  }
  document.addEventListener("pointerdown", (e) => {
    if (!comboOn || e.target.closest(".mega-modal, #megaHack")) return;
    combo++;
    if (combo >= 3) comboPopup();
    if (combo % 10 === 0 && combo > 0) ding(700 + combo * 8, 0.09);
    clearTimeout(comboTimer);
    comboTimer = setTimeout(() => {
      const best = store("nexus2-combo-best", 0);
      if (combo > best && combo >= 5) { setStore("nexus2-combo-best", combo); M.toast("🏆 New best combo: x" + combo); }
      combo = 0;
      if (comboEl) comboEl.style.opacity = "0";
    }, 1200);
  }, { passive: true });
  function openCombo() {
    const body = M.modal("⚡ Click-combo counter", `
      <p>Click rapidly anywhere on Nexus — combos pop up at x3, x5, x10… and reset after 1.2s idle.</p>
      <p>🏆 Best combo: <strong id="comboBest">x${store("nexus2-combo-best", 0)}</strong></p>
      <div class="mega-row">
        <button class="btn" id="comboToggle" type="button">${comboOn ? "⏸ Turn combos off" : "▶ Turn combos on"}</button>
        <button class="btn ghost" id="comboReset" type="button">Reset best</button>
      </div>
      <p class="muted small">Tip: close this and mash the Nexus logo.</p>`);
    q("#comboToggle", body).onclick = (e) => {
      comboOn = !comboOn; setStore("nexus2-combo-on", comboOn);
      e.currentTarget.textContent = comboOn ? "⏸ Turn combos off" : "▶ Turn combos on";
      M.toast(comboOn ? "⚡ Combos ON — start clicking!" : "Combos off");
    };
    q("#comboReset", body).onclick = () => { setStore("nexus2-combo-best", 0); q("#comboBest", body).textContent = "x0"; };
  }
  M.registerTool("click-combo", "⚡ Click-combo counter", openCombo);
  M.registerCommand("⚡ Click-combo counter", openCombo);

  /* ================= 8. INTERACTIVE PIXEL PET ================= */
  const PET_TIPS = [
    "Press / to jump straight to search!",
    "Try the Konami code: ↑↑↓↓←→←→BA",
    "Ctrl+K opens the command palette.",
    "Bang tip: !yt cats searches YouTube.",
    "Gravity mode is in Mega → 🪐. Hold on tight!",
    "I hear Tetris high scores are very prestigious.",
    "The boss key hides Nexus in a panic. Shhh.",
    "Drop an image in the ASCII studio — art!",
    "Feed me clicks. I run on clicks and hearts.",
    "2048 tip: keep your biggest tile in a corner.",
  ];
  let petEl = null, petBubble = null, petFace = null, petWalk = null, petBubbleTimer = null;
  function petName() { return store("nexus2-pet-name", "Pixel"); }
  function petSay(text, ms) {
    if (!petEl) return;
    petBubble.textContent = text;
    petBubble.style.opacity = "1";
    clearTimeout(petBubbleTimer);
    petBubbleTimer = setTimeout(() => { if (petBubble) petBubble.style.opacity = "0"; }, ms || 3400);
  }
  function petJump() {
    if (petFace && petFace.animate) petFace.animate(
      [{ transform: "translateY(0)" }, { transform: "translateY(-34px) scale(1.15)" }, { transform: "translateY(0)" }],
      { duration: 480, easing: "ease-out" });
  }
  function showPet() {
    if (petEl) { petEl.style.display = ""; return; }
    petEl = document.createElement("div");
    petEl.className = "mega-pet"; petEl.id = "megaPet";
    petEl.title = petName() + " — click me!";
    petEl.setAttribute("role", "button"); petEl.setAttribute("aria-label", "Pixel pet " + petName());
    petEl.innerHTML = `<div id="petBubble" style="position:absolute;bottom:44px;left:50%;transform:translateX(-50%);width:max-content;max-width:210px;
        background:var(--panel);color:var(--text);border:1px solid var(--line);border-radius:12px;padding:7px 10px;
        font-size:12px;opacity:0;transition:opacity .25s;pointer-events:none;box-shadow:0 8px 24px rgba(0,0,0,.35)"></div>
      <span id="petFace" style="display:inline-block">${escF(store("nexus2-pet-emoji", "🦊"))}</span>`;
    document.body.appendChild(petEl);
    petBubble = q("#petBubble", petEl); petFace = q("#petFace", petEl);
    petEl.dataset.x = Math.max(10, rnd(Math.max(60, innerWidth - 120))); petEl.style.transform = "translateX(" + petEl.dataset.x + "px)";
    const stroll = () => {
      if (!petEl || petEl.style.display === "none") return;
      const cur = parseFloat(petEl.dataset.x) || 10;
      const nextX = Math.max(8, Math.min(innerWidth - 64, cur + (Math.random() * 420 - 210)));
      petFace.style.transform = nextX < cur ? "scaleX(-1)" : "scaleX(1)";
      petEl.dataset.x = nextX; petEl.style.transform = "translateX(" + nextX + "px)";
    };
    petWalk = setInterval(stroll, 4200);
    petEl.addEventListener("click", () => {
      petJump(); ding(920, 0.08);
      for (let i = 0; i < 6; i++) {
        const heart = document.createElement("span");
        heart.textContent = pick(["💖", "💛", "✨", "💜"]);
        heart.style.cssText = "position:fixed;z-index:1260;pointer-events:none;font-size:" + (14 + rnd(12)) + "px";
        const r = petEl.getBoundingClientRect();
        heart.style.left = (r.left + rnd(34)) + "px"; heart.style.top = (r.top - 6) + "px";
        document.body.appendChild(heart);
        if (heart.animate) heart.animate(
          [{ transform: "translateY(0)", opacity: 1 }, { transform: `translate(${(rnd(61) - 30)}px,-${56 + rnd(50)}px)`, opacity: 0 }],
          { duration: 950 + rnd(450), easing: "ease-out" }).onfinish = () => heart.remove();
        else setTimeout(() => heart.remove(), 900);
      }
      petSay(pick(PET_TIPS));
    });
    setTimeout(() => petSay("Hi! I'm " + petName() + " 🐾 Click me for tips!"), 900);
  }
  function hidePet() {
    if (petEl) petEl.style.display = "none";
  }
  if (store("nexus2-pet-on", true)) showPet();
  const searchForm = q("#searchForm");
  if (searchForm) searchForm.addEventListener("submit", () => {
    if (!petEl || petEl.style.display === "none") return;
    const query = (q("#q") && q("#q").value || "").trim();
    petJump();
    petSay(query ? "🔍 Searching for “" + query.slice(0, 42) + "” — go go go!" : "🔍 Searching… go go go!");
  });
  function openPet() {
    const on = store("nexus2-pet-on", true);
    const body = M.modal("🐾 Pixel pet", `
      <p class="muted small">Your mascot strolls along the bottom, cheers your searches, and trades hearts for tips when clicked.</p>
      <div class="mega-row">
        <input id="petNameIn" value="${escF(petName())}" maxlength="20" placeholder="Pet name" style="flex:1">
        <select id="petEmojiIn" style="flex:none">${["🦊", "🐱", "🐸", "🤖", "👾", "🐧", "🦉", "🐢"].map((e) =>
          `<option ${store("nexus2-pet-emoji", "🦊") === e ? "selected" : ""}>${e}</option>`).join("")}</select>
        <button class="btn" id="petSave" type="button">Save pet</button>
      </div>
      <div class="mega-row">
        <button class="btn ghost" id="petToggle" type="button">${on ? "🙈 Hide pet" : "👀 Show pet"}</button>
        <button class="btn ghost" id="petCall" type="button">📣 Call pet (jump + tip)</button>
      </div>`);
    q("#petSave", body).onclick = () => {
      const name = q("#petNameIn", body).value.trim() || "Pixel";
      setStore("nexus2-pet-name", name);
      setStore("nexus2-pet-emoji", q("#petEmojiIn", body).value);
      setStore("nexus2-pet-on", true);
      showPet();
      if (petFace) petFace.textContent = q("#petEmojiIn", body).value;
      if (petEl) petEl.title = name + " — click me!";
      petJump(); petSay("I'm " + name + "! Nice to meet you 🐾");
      M.toast("🐾 Pet saved: " + name);
    };
    q("#petToggle", body).onclick = (e) => {
      const nowOn = !store("nexus2-pet-on", true);
      setStore("nexus2-pet-on", nowOn);
      if (nowOn) showPet(); else hidePet();
      e.currentTarget.textContent = nowOn ? "🙈 Hide pet" : "👀 Show pet";
    };
    q("#petCall", body).onclick = () => { setStore("nexus2-pet-on", true); showPet(); petJump(); petSay(pick(PET_TIPS)); };
  }
  M.registerTool("pixel-pet", "🐾 Pixel pet", openPet);
  M.registerCommand("🐾 Pixel pet", openPet);

  /* ================= 9. GLITCH EFFECT ================= */
  let glitching = false;
  function triggerGlitch(mega) {
    if (glitching) return;
    glitching = true;
    M.closeModal();
    const targets = [document.body, ...qa(".topbar, .hero, .network-section, .g-logo")];
    targets.forEach((el) => el.classList.add("mega-glitch"));
    const overlay = document.createElement("div");
    overlay.style.cssText = "position:fixed;inset:-12px;z-index:2500;pointer-events:none;mix-blend-mode:screen;opacity:.55;" +
      "background:repeating-linear-gradient(0deg,rgba(255,0,80,.20) 0 3px,transparent 3px 7px,rgba(0,229,255,.20) 7px 10px,transparent 10px 14px)";
    document.body.appendChild(overlay);
    const slices = [];
    for (let i = 0; i < (mega ? 14 : 7); i++) {
      const s = document.createElement("div");
      const red = i % 2 === 0;
      s.style.cssText = `position:fixed;left:0;right:0;z-index:2501;pointer-events:none;height:${4 + rnd(26)}px;top:${rnd(100)}vh;` +
        `background:${red ? "rgba(255,0,80,.35)" : "rgba(0,229,255,.35)"};mix-blend-mode:screen`;
      document.body.appendChild(s); slices.push(s);
      if (s.animate) s.animate(
        [{ transform: "translateX(0)" }, { transform: `translateX(${(rnd(61) - 30)}px)` }, { transform: `translateX(${(rnd(41) - 20)}px)` }, { transform: "translateX(0)" }],
        { duration: 130, iterations: mega ? 9 : 6 });
    }
    if (overlay.animate) overlay.animate(
      [{ transform: "translate(0,0)" }, { transform: "translate(7px,-3px)" }, { transform: "translate(-7px,3px)" }, { transform: "translate(0,0)" }],
      { duration: 120, iterations: mega ? 10 : 7 });
    ding(140, 0.12); setTimeout(() => ding(1900, 0.06), 160);
    setTimeout(() => {
      targets.forEach((el) => el.classList.remove("mega-glitch"));
      overlay.remove(); slices.forEach((s) => s.remove());
      glitching = false;
    }, mega ? 1250 : 900);
  }
  M.registerTool("glitch", "📺 Glitch effect", () => triggerGlitch(false));
  M.registerCommand("📺 Glitch the page", () => triggerGlitch(false));
  M.registerCommand("📺💥 Mega glitch", () => triggerGlitch(true));
})();
