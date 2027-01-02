/* Nexus Games — shared by /games (guest) and Tools > Games (admin).
   15 playable games: Racing (5K) + Snake, Memory, Reaction + 11 mini-games. */
"use strict";
const $g = (s) => document.querySelector(s);
/* Snake, Memory match, Reaction test */
let snakeTimer = null, snakeKeyHandler = null, snakePlaying = false;
if ($g("#snakeBtn")) $g("#snakeBtn").onclick = () => {
  const c = $g("#snakeCanvas"), ctx = c.getContext("2d"), cell = 20, n = c.width / cell;
  let snake = [{ x: 10, y: 10 }], dir = { x: 1, y: 0 }, food = { x: 14, y: 10 }, score = 0;
  clearInterval(snakeTimer);
  if (snakeKeyHandler) document.removeEventListener("keydown", snakeKeyHandler); // restart: no leaked listener
  snakePlaying = true;
  if (c.focus) c.focus({ preventScroll: true });
  const onKey = (e) => {
    if (!snakePlaying) return;
    const t = e.target;
    if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName || ""))) return; // typing: no WASD/arrows
    const k = e.key.toLowerCase();
    const isArrow = k.startsWith("arrow");
    if (!isArrow && !"wasd".includes(k)) return;
    if (isArrow) {
      const ae = document.activeElement;
      const focused = ae === c || ae === document.body || (ae && $g("#game-snake") && $g("#game-snake").contains(ae));
      if (!focused) return; // arrows scroll the page unless Snake is focused/playing
      e.preventDefault();
    }
    if ((k === "arrowup" || k === "w") && dir.y !== 1) dir = { x: 0, y: -1 };
    if ((k === "arrowdown" || k === "s") && dir.y !== -1) dir = { x: 0, y: 1 };
    if ((k === "arrowleft" || k === "a") && dir.x !== 1) dir = { x: -1, y: 0 };
    if ((k === "arrowright" || k === "d") && dir.x !== -1) dir = { x: 1, y: 0 }; };
  snakeKeyHandler = onKey;
  document.addEventListener("keydown", onKey);
  snakeTimer = setInterval(() => {
    const head = { x: snake[0].x + dir.x, y: snake[0].y + dir.y };
    if (head.x < 0 || head.y < 0 || head.x >= n || head.y >= n || snake.some((s) => s.x === head.x && s.y === head.y)) {
      clearInterval(snakeTimer); snakePlaying = false;
      document.removeEventListener("keydown", onKey); if (snakeKeyHandler === onKey) snakeKeyHandler = null;
      $g("#snakeScore").textContent = `Game over. Score ${score}`; return;
    }
    snake.unshift(head);
    if (head.x === food.x && head.y === food.y) { score += 10; food = { x: Math.floor(Math.random() * n), y: Math.floor(Math.random() * n) }; }
    else snake.pop();
    ctx.fillStyle = "#07101e"; ctx.fillRect(0, 0, c.width, c.height);
    ctx.fillStyle = "#ff7a6b"; ctx.fillRect(food.x * cell + 2, food.y * cell + 2, cell - 4, cell - 4);
    ctx.fillStyle = "#3ddc97"; snake.forEach((s) => ctx.fillRect(s.x * cell + 1, s.y * cell + 1, cell - 2, cell - 2));
    $g("#snakeScore").textContent = `Score ${score}`;
  }, 130);
};
if ($g("#memBtn")) $g("#memBtn").onclick = () => {
  const icons = ["🍎","🚗","⚽","🎸","🚀","🐶","🌙","⭐"];
  const deck = [...icons, ...icons].sort(() => Math.random() - 0.5);
  let open = [], matched = 0, moves = 0;
  $g("#memInfo").textContent = "Find the pairs.";
  $g("#memGrid").innerHTML = deck.map((icon, i) => `<button class="btn ghost" data-mem="${i}" style="height:min(64px,17vw);min-width:0;padding:0;font-size:clamp(18px,6vw,26px)">?</button>`).join("");
  $g("#memGrid").querySelectorAll("[data-mem]").forEach((b) => b.onclick = () => {
    const i = +b.dataset.mem;
    if (b.disabled || open.includes(i) || open.length === 2) return;
    b.textContent = deck[i]; open.push(i);
    if (open.length === 2) {
      moves++;
      const [a, c2] = open;
      if (deck[a] === deck[c2]) { matched++; open.forEach((x) => { $g("#memGrid").children[x].disabled = true; }); open = []; }
      else setTimeout(() => { open.forEach((x) => { $g("#memGrid").children[x].textContent = "?"; }); open = []; }, 700);
      $g("#memInfo").textContent = matched === icons.length ? `You win in ${moves} moves!` : `${matched}/${icons.length} pairs · ${moves} moves`;
    }
  });
};
let reactState = "idle", reactAt = 0, reactTimeout = null;
if ($g("#reactBtn")) $g("#reactBtn").onclick = () => {
  const b = $g("#reactBtn");
  if (reactState === "idle") {
    reactState = "wait"; b.textContent = "Wait for green…"; b.style.background = "#8a3324";
    reactTimeout = setTimeout(() => { reactState = "go"; reactAt = performance.now(); b.textContent = "CLICK!"; b.style.background = "#1e7a46"; }, 1200 + Math.random() * 2800);
  } else if (reactState === "wait") {
    clearTimeout(reactTimeout); reactState = "idle"; b.textContent = "Too soon — click to retry"; b.style.background = "";
  } else {
    const ms = Math.round(performance.now() - reactAt);
    $g("#reactOut").textContent = `Reaction time: ${ms} ms`;
    reactState = "idle"; b.textContent = "Click to start again"; b.style.background = "";
  }
};


/* ---- Games hub: 15 real playable games (4 existing + 11 hand-written mini-games) ---- */
(function gamesHub() {
  const hub = $g("#gamesHub"), wrap = $g("#miniGames");
  if (!hub || !wrap) return;
  const escG = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  function card(id, title, inner) {
    const d = document.createElement("div"); d.className = "card"; d.id = "game-" + id;
    d.innerHTML = "<h3>" + escG(title) + "</h3>" + inner; wrap.appendChild(d); return d;
  }
  const games = [
    ["🏎 Racing (5K)", "/game"], ["🐍 Snake", "#game-snake"], ["🃏 Memory match", "#game-memory"],
    ["⚡ Reaction test", "#game-reaction"], ["🧱 Breakout", "#game-breakout"], ["🏓 Pong vs AI", "#game-pong"],
    ["❌ Tic-Tac-Toe vs AI", "#game-ttt"], ["💣 Minesweeper", "#game-mines"], ["🐹 Whack-a-Mole", "#game-mole"],
    ["🎵 Simon Says", "#game-simon"], ["⌨️ Typing Sprint", "#game-typing"], ["🔢 Number Guess", "#game-guess"],
    ["✊ Rock Paper Scissors", "#game-rps"], ["🎲 Dice Duel", "#game-dice"], ["🎨 Color Match", "#game-color"],
  ];
  hub.innerHTML = games.map(([n, h]) => `<a class="btn ghost" href="${h}" style="text-decoration:none">${escG(n)}</a>`).join("");

  /* Breakout */
  (() => { const c = card("breakout", "🧱 Breakout", '<canvas width="420" height="300" class="preview" style="max-width:100%;height:auto;touch-action:none;background:#101418"></canvas><div class="row" style="margin-top:8px"><button class="btn ghost">Start</button></div><p class="muted small">Mouse / touch moves paddle. Clear all bricks.</p>');
    const cv = c.querySelector("canvas"), x = cv.getContext("2d"); let raf = null;
    c.querySelector("button").onclick = () => { cancelAnimationFrame(raf);
      let px = 170, bx = 210, by = 240, vx = 3, vy = -3, score = 0;
      let bricks = []; for (let r = 0; r < 4; r++) for (let i = 0; i < 7; i++) bricks.push({ x: 12 + i * 58, y: 20 + r * 22, on: true });
      const move = (e) => { if (e.cancelable) e.preventDefault(); const r = cv.getBoundingClientRect(); const cx = (e.touches ? e.touches[0].clientX : e.clientX); px = Math.max(0, Math.min(340, (cx - r.left) * 420 / r.width - 40)); };
      cv.onmousemove = move; cv.ontouchmove = move; cv.ontouchstart = move;
      const step = () => { bx += vx; by += vy; if (bx < 6 || bx > 414) vx = -vx; if (by < 6) vy = -vy;
        if (by > 278 && bx > px && bx < px + 80) { vy = -Math.abs(vy); vx = (bx - px - 40) / 12; }
        bricks.forEach(b => { if (b.on && bx > b.x && bx < b.x + 50 && by > b.y && by < b.y + 16) { b.on = false; vy = -vy; score++; } });
        x.fillStyle = "#101418"; x.fillRect(0, 0, 420, 300); x.fillStyle = "#8ab4f8"; x.fillRect(px, 282, 80, 10);
        x.fillStyle = "#fff"; x.beginPath(); x.arc(bx, by, 6, 0, 7); x.fill();
        bricks.forEach(b => { if (b.on) { x.fillStyle = "#34d399"; x.fillRect(b.x, b.y, 50, 16); } });
        x.fillStyle = "#e8eaed"; x.font = "14px sans-serif"; x.fillText("Score " + score + " / 28", 10, 295);
        if (by > 305) { x.fillText("Game over — press Start", 140, 160); return; }
        if (score >= 28) { x.fillText("You win! 🎉", 170, 160); return; }
        raf = requestAnimationFrame(step); }; step(); }; })();

  /* Pong vs AI */
  (() => { const c = card("pong", "🏓 Pong vs AI", '<canvas width="420" height="260" class="preview" style="max-width:100%;height:auto;touch-action:none;background:#101418"></canvas><div class="row" style="margin-top:8px"><button class="btn ghost">Start</button></div><p class="muted small">Mouse / touch moves your paddle (left). First to 5.</p>');
    const cv = c.querySelector("canvas"), x = cv.getContext("2d"); let raf = null;
    c.querySelector("button").onclick = () => { cancelAnimationFrame(raf);
      let py = 105, ay = 105, bx = 210, by = 130, vx = 4, vy = 2, ps = 0, as = 0;
      const move = (e) => { if (e.cancelable) e.preventDefault(); const r = cv.getBoundingClientRect(); const cy = (e.touches ? e.touches[0].clientY : e.clientY); py = Math.max(0, Math.min(210, (cy - r.top) * 260 / r.height - 25)); };
      cv.onmousemove = move; cv.ontouchmove = move; cv.ontouchstart = move;
      const step = () => { bx += vx; by += vy; if (by < 6 || by > 254) vy = -vy;
        ay += Math.max(-3.4, Math.min(3.4, by - 25 - ay));
        if (bx < 24 && by > py && by < py + 50) { vx = Math.abs(vx) + 0.2; vy = (by - py - 25) / 6; }
        if (bx > 396 && by > ay && by < ay + 50) { vx = -Math.abs(vx) - 0.2; vy = (by - ay - 25) / 6; }
        if (bx < 0) { as++; bx = 210; vx = 4; } if (bx > 420) { ps++; bx = 210; vx = -4; }
        x.fillStyle = "#101418"; x.fillRect(0, 0, 420, 260); x.fillStyle = "#8ab4f8"; x.fillRect(12, py, 10, 50);
        x.fillStyle = "#f87171"; x.fillRect(398, ay, 10, 50); x.fillStyle = "#fff"; x.beginPath(); x.arc(bx, by, 6, 0, 7); x.fill();
        x.font = "18px sans-serif"; x.fillText(ps + " : " + as, 195, 24);
        if (ps >= 5 || as >= 5) { x.fillText(ps >= 5 ? "You win! 🎉" : "AI wins — rematch?", 155, 140); return; }
        raf = requestAnimationFrame(step); }; step(); }; })();

  /* Tic-Tac-Toe vs AI */
  (() => { const c = card("ttt", "❌ Tic-Tac-Toe vs AI", '<div style="display:grid;grid-template-columns:repeat(3,72px);gap:8px"></div><div class="row" style="margin-top:8px"><button class="btn ghost">New game</button></div><p class="muted small"></p>');
    const g = c.querySelector("div"), msg = c.querySelector("p"); let b, over;
    const wins = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
    const win = (p) => wins.some(w => w.every(i => b[i] === p));
    function draw() { g.innerHTML = b.map((v, i) => `<button class="btn ghost" data-i="${i}" style="height:72px;font-size:30px">${v}</button>`).join("");
      g.querySelectorAll("button").forEach(btn => btn.onclick = () => play(+btn.dataset.i)); }
    function play(i) { if (over || b[i]) return; b[i] = "X";
      if (win("X")) { over = 1; msg.textContent = "You win! 🎉"; draw(); return; }
      const free = b.map((v, j) => v ? -1 : j).filter(j => j >= 0);
      if (!free.length) { over = 1; msg.textContent = "Draw."; draw(); return; }
      let pick = free.find(j => { b[j] = "O"; const w = win("O"); b[j] = ""; return w; });
      if (pick === undefined) pick = free.find(j => { b[j] = "X"; const w = win("X"); b[j] = ""; return w; });
      if (pick === undefined) pick = free.includes(4) ? 4 : free[Math.floor(Math.random() * free.length)];
      b[pick] = "O"; if (win("O")) { over = 1; msg.textContent = "AI wins — rematch?"; }
      else if (!b.includes("")) { over = 1; msg.textContent = "Draw."; } draw(); }
    c.querySelector(".row button").onclick = () => { b = Array(9).fill(""); over = 0; msg.textContent = "You are X. Tap a square."; draw(); };
    c.querySelector(".row button").click(); })();

  /* Minesweeper */
  (() => { const c = card("mines", "💣 Minesweeper", '<div style="display:grid;grid-template-columns:repeat(8,minmax(0,1fr));gap:4px;width:min(100%,340px)"></div><div class="row" style="margin-top:8px"><button class="btn ghost">New game</button></div><p class="muted small">8×8, 10 mines. Numbers = nearby mines.</p>');
    const g = c.querySelector("div"), msg = c.querySelector("p"); let mines, open, over;
    function start() { mines = new Set(); while (mines.size < 10) mines.add(Math.floor(Math.random() * 64));
      open = new Set(); over = 0; msg.textContent = "8×8, 10 mines. Numbers = nearby mines."; draw(); }
    const near = (i) => { let n = 0; const r = i >> 3, col = i % 8;
      for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) { const rr = r + dr, cc = col + dc;
        if (rr >= 0 && rr < 8 && cc >= 0 && cc < 8 && mines.has(rr * 8 + cc)) n++; } return n; };
    function draw() { g.innerHTML = Array.from({ length: 64 }, (_, i) =>
      `<button class="btn ghost" data-i="${i}" style="height:auto;aspect-ratio:1;min-width:0;padding:0;font-size:clamp(12px,4vw,16px)">${open.has(i) ? (mines.has(i) ? "💣" : (near(i) || "·")) : "?"}</button>`).join("");
      g.querySelectorAll("button").forEach(btn => btn.onclick = () => { const i = +btn.dataset.i;
        if (over || open.has(i)) return; open.add(i);
        if (mines.has(i)) { over = 1; mines.forEach(m => open.add(m)); msg.textContent = "Boom 💥 — New game to retry."; }
        else if (open.size >= 54) { over = 1; msg.textContent = "You cleared the field! 🎉"; } draw(); }); }
    c.querySelector(".row button").onclick = start; start(); })();

  /* Whack-a-Mole */
  (() => { const c = card("mole", "🐹 Whack-a-Mole", '<div style="display:grid;grid-template-columns:repeat(3,84px);gap:8px"></div><div class="row" style="margin-top:8px"><button class="btn ghost">Start (30s)</button></div><p class="muted small">Tap the mole when it pops up.</p>');
    const g = c.querySelector("div"), msg = c.querySelector("p"); let timer = null;
    g.innerHTML = Array.from({ length: 9 }, (_, i) => `<button class="btn ghost" data-i="${i}" style="height:72px;font-size:34px">🕳️</button>`).join("");
    c.querySelector(".row button").onclick = () => { clearInterval(timer); let score = 0, left = 30, mole = -1;
      const cells = g.querySelectorAll("button");
      cells.forEach((b, i) => b.onclick = () => { if (i === mole) { score++; mole = -1; b.textContent = "🕳️"; msg.textContent = "Score " + score + " · " + left + "s"; } });
      timer = setInterval(() => { cells.forEach(b => b.textContent = "🕳️");
        mole = Math.floor(Math.random() * 9); cells[mole].textContent = "🐹";
        if (--left <= 0) { clearInterval(timer); cells.forEach(b => b.textContent = "🕳️"); msg.textContent = "Time! Final score " + score + " 🎉"; }
        else msg.textContent = "Score " + score + " · " + left + "s"; }, 750); }; })();

  /* Simon Says */
  (() => { const c = card("simon", "🎵 Simon Says", '<div class="row" style="gap:8px"></div><div class="row" style="margin-top:8px"><button class="btn ghost">Start</button></div><p class="muted small">Watch the sequence, then repeat it.</p>');
    const g = c.querySelector(".row"), msg = c.querySelector("p");
    const cols = ["#f87171", "#34d399", "#60a5fa", "#fbbf24"]; let seq = [], pos = 0, busy = true;
    g.innerHTML = cols.map((col, i) => `<button data-i="${i}" aria-label="Simon pad ${i + 1}" style="width:76px;height:76px;border-radius:14px;border:2px solid #3c4043;background:${col};opacity:.45;cursor:pointer"></button>`).join("");
    const pads = g.querySelectorAll("button");
    const flash = (i) => { pads[i].style.opacity = 1; setTimeout(() => pads[i].style.opacity = .45, 320); };
    function playSeq() { busy = true; msg.textContent = "Watch… level " + seq.length;
      seq.forEach((v, k) => setTimeout(() => flash(v), 500 * (k + 1)));
      setTimeout(() => { busy = false; pos = 0; msg.textContent = "Your turn — level " + seq.length; }, 500 * (seq.length + 1)); }
    pads.forEach((b, i) => b.onclick = () => { if (busy) return; flash(i);
      if (i !== seq[pos]) { busy = true; msg.textContent = "Wrong pad! Reached level " + seq.length + ". Press Start."; return; }
      if (++pos >= seq.length) { seq.push(Math.floor(Math.random() * 4)); setTimeout(playSeq, 600); } });
    c.querySelectorAll(".row button")[4].onclick = () => { seq = [Math.floor(Math.random() * 4)]; playSeq(); }; })();

  /* Typing Sprint */
  (() => { const c = card("typing", "⌨️ Typing Sprint", '<p style="font-size:19px"></p><div class="row"><input placeholder="Type the sentence here…" aria-label="Typing sprint input"></div><div class="row" style="margin-top:8px"><button class="btn ghost">New sentence</button></div><p class="muted small"></p>');
    const sent = c.querySelector("p"), inp = c.querySelector("input"), msg = c.querySelectorAll("p")[1]; let target = "", t0 = 0;
    const lines = ["nexus searches the whole web for you", "the quick brown fox jumps over the lazy dog", "dark mode forever and free for everyone", "secret features hide in every corner"];
    function start() { target = lines[Math.floor(Math.random() * lines.length)]; sent.textContent = target; inp.value = ""; t0 = 0; msg.textContent = "Timer starts on first key."; inp.focus(); }
    inp.oninput = () => { if (!t0) t0 = Date.now();
      if (inp.value === target) { const s = (Date.now() - t0) / 1000;
        msg.textContent = "Done in " + s.toFixed(1) + "s — " + Math.round(target.split(" ").length / (s / 60)) + " WPM 🎉"; }
      else msg.textContent = target.startsWith(inp.value) ? "Keep going…" : "Typo — check the sentence."; };
    c.querySelector(".row button").onclick = start; start(); })();

  /* Number Guess */
  (() => { const c = card("guess", "🔢 Number Guess", '<div class="row"><input type="number" min="1" max="100" placeholder="1–100" aria-label="Your guess"><button class="btn ghost">Guess</button><button class="btn ghost">New</button></div><p class="muted small">I picked a number from 1 to 100.</p>');
    const inp = c.querySelector("input"), msg = c.querySelector("p"); let n = 1 + Math.floor(Math.random() * 100), tries = 0;
    c.querySelectorAll("button")[0].onclick = () => { const v = +inp.value; if (!v) { msg.textContent = "Type a number 1–100."; return; } tries++;
      msg.textContent = v === n ? "Correct in " + tries + " tries! 🎉" : (v < n ? "Higher ↑" : "Lower ↓") + " · tries " + tries; };
    c.querySelectorAll("button")[1].onclick = () => { n = 1 + Math.floor(Math.random() * 100); tries = 0; inp.value = ""; msg.textContent = "New number picked, 1–100."; }; })();

  /* Rock Paper Scissors */
  (() => { const c = card("rps", "✊ Rock Paper Scissors", '<div class="row" style="gap:8px"><button class="btn ghost">✊ Rock</button><button class="btn ghost">✋ Paper</button><button class="btn ghost">✌️ Scissors</button></div><p class="muted small">First to 5 wins the match.</p>');
    const msg = c.querySelector("p"); let you = 0, ai = 0; const names = ["✊ Rock", "✋ Paper", "✌️ Scissors"];
    c.querySelectorAll("button").forEach((b, i) => b.onclick = () => { const a = Math.floor(Math.random() * 3);
      const r = i === a ? "Draw" : ((i - a + 3) % 3 === 1 ? "You win the round" : "AI wins the round");
      if (r.startsWith("You")) you++; if (r.startsWith("AI")) ai++;
      msg.textContent = "You " + names[i] + " vs AI " + names[a] + " — " + r + ". Score " + you + " : " + ai +
        (you >= 5 ? " · Match won! 🎉" : ai >= 5 ? " · Match lost — play again!" : "");
      if (you >= 5 || ai >= 5) { you = 0; ai = 0; } }); })();

  /* Dice Duel */
  (() => { const c = card("dice", "🎲 Dice Duel", '<div class="row"><button class="btn ghost">Roll two dice</button></div><p class="muted small">You and the AI roll two dice each round. First to 50 total wins.</p>');
    const msg = c.querySelector("p"); let you = 0, ai = 0; const faces = ["⚀", "⚁", "⚂", "⚃", "⚄", "⚅"];
    const roll = () => [1 + Math.floor(Math.random() * 6), 1 + Math.floor(Math.random() * 6)];
    c.querySelector("button").onclick = () => { const y = roll(), a = roll();
      you += y[0] + y[1]; ai += a[0] + a[1];
      msg.textContent = "You " + faces[y[0] - 1] + faces[y[1] - 1] + " (" + (y[0] + y[1]) + ") vs AI " + faces[a[0] - 1] + faces[a[1] - 1] + " (" + (a[0] + a[1]) + ") · Totals " + you + " : " + ai +
        (you >= 50 || ai >= 50 ? (you > ai ? " · You win! 🎉" : you < ai ? " · AI wins — rematch!" : " · Tie!") : "");
      if (you >= 50 || ai >= 50) { you = 0; ai = 0; } }; })();

  /* Color Match (Stroop) */
  (() => { const c = card("color", "🎨 Color Match", '<p style="font-size:34px;font-weight:800;margin:6px 0"></p><div class="row" style="gap:8px;flex-wrap:wrap"></div><p class="muted small">Tap the button matching the INK color, not the word. 30 seconds.</p>');
    const word = c.querySelector("p"), g = c.querySelector(".row"), msg = c.querySelectorAll("p")[1];
    const cols = [["RED", "#f87171"], ["GREEN", "#34d399"], ["BLUE", "#60a5fa"], ["YELLOW", "#fbbf24"], ["PURPLE", "#c084fc"]];
    let ink = 0, score = 0, end = 0;
    g.innerHTML = cols.map(([n], i) => `<button class="btn ghost" data-i="${i}">${n}</button>`).join("");
    function next() { const w = Math.floor(Math.random() * 5); ink = Math.floor(Math.random() * 5);
      word.textContent = cols[w][0]; word.style.color = cols[ink][1]; }
    g.querySelectorAll("button").forEach((b, i) => b.onclick = () => { const now = Date.now();
      if (!end || now > end) { score = 0; end = now + 30000; }
      if (i === ink) score++; else score = Math.max(0, score - 1);
      msg.textContent = "Score " + score + " · " + Math.max(0, Math.ceil((end - now) / 1000)) + "s left"; next(); });
    next(); })();
})();
