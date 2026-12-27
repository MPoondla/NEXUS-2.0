"use strict";
/* Nexus City: 149 more local micro-tools behind the 🏙 City hub. Plain JS, no network. */
(function () {
  const $c = (s, r) => (r || document).querySelector(s);
  const $$c = (s, r) => [...(r || document).querySelectorAll(s)];
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const store = (k, f) => { try { const v = JSON.parse(localStorage.getItem("city-" + k) || "null"); return v ?? f; } catch { return f; } };
  const setStore = (k, v) => { try { localStorage.setItem("city-" + k, JSON.stringify(v)); } catch {} };
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const shuffle = (a) => a.map((x) => [Math.random(), x]).sort((p, q) => p[0] - q[0]).map((p) => p[1]);
  const ri = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  const fmt = (n, d) => Number.isFinite(n) ? Number(n.toFixed(d ?? 4)).toLocaleString(undefined, { maximumFractionDigits: d ?? 4 }) : "—";
  const money = (n) => "$" + fmt(n, 2);
  let audioCtx = null;
  const tone = (freq, dur, type) => { try { audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)(); const o = audioCtx.createOscillator(), g = audioCtx.createGain(); o.type = type || "sine"; o.frequency.value = freq; g.gain.setValueAtTime(0.14, audioCtx.currentTime); g.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + (dur || 0.35)); o.connect(g).connect(audioCtx.destination); o.start(); o.stop(audioCtx.currentTime + (dur || 0.35)); } catch {} };

  /* ---------- panel + hub framework ---------- */
  let overlay = null;
  function closePanel() { if (overlay) { overlay.remove(); overlay = null; } }
  function panel(title, html) {
    closePanel();
    overlay = document.createElement("div"); overlay.className = "city-overlay";
    overlay.innerHTML = `<div class="city-card" role="dialog" aria-label="${esc(title)}">
      <div class="city-head"><h3>${esc(title)}</h3><span><button class="btn ghost" data-city-hub type="button">🏙 City</button>
      <button class="btn ghost" data-city-close type="button" aria-label="Close">✕</button></span></div>
      <div class="city-body">${html || ""}</div></div>`;
    document.body.appendChild(overlay);
    $c("[data-city-close]", overlay).onclick = closePanel;
    $c("[data-city-hub]", overlay).onclick = openHub;
    overlay.addEventListener("click", (e) => { if (e.target === overlay) closePanel(); });
    return $c(".city-body", overlay);
  }
  const out = (b, html) => { const o = $c(".city-out", b); if (o) o.innerHTML = html; };

  const TOOLS = [];
  const T = (cat, label, fn) => TOOLS.push({ cat, label, fn });

  /* factories: shared renderers, distinct logic/data per tool */
  const calc = (cat, label, fields, fn) => T(cat, label, () => {
    const b = panel(label, fields.map(([id, lab, def]) => `<div class="city-row"><label>${esc(lab)}</label><input id="c_${id}" type="number" step="any" value="${def ?? ""}"></div>`).join("") +
      `<div class="city-row"><button class="btn" id="cGo" type="button">Calculate</button></div><div class="city-out"></div>`);
    const run = () => { const v = {}; fields.forEach(([id]) => v[id] = parseFloat($c("#c_" + id, b).value) || 0);
      try { out(b, fn(v)); } catch (e) { out(b, "⚠ " + esc(e.message)); } };
    $c("#cGo", b).onclick = run; $$c("input", b).forEach((i) => i.addEventListener("input", run)); run();
  });
  const conv = (cat, label, units, note) => T(cat, label, () => {
    const opts = Object.keys(units).map((u) => `<option>${esc(u)}</option>`).join("");
    const b = panel(label, `<div class="city-row"><label>Amount</label><input id="cAmt" type="number" step="any" value="1"></div>
      <div class="city-row"><label>From</label><select id="cFrom">${opts}</select><label>To</label><select id="cTo">${opts}</select>
      <button class="btn ghost" id="cSwap" type="button">⇄ Swap</button></div><div class="city-out"></div>${note ? `<p class="city-note">${esc(note)}</p>` : ""}`);
    $c("#cTo", b).selectedIndex = Math.min(1, Object.keys(units).length - 1);
    const run = () => { const a = parseFloat($c("#cAmt", b).value) || 0, f = $c("#cFrom", b).value, t = $c("#cTo", b).value;
      out(b, `<b>${fmt(a)} ${esc(f)} = ${fmt(a * units[f] / units[t], 6)} ${esc(t)}</b><br><span class="city-note">All: ` +
        Object.keys(units).map((u) => `${fmt(a * units[f] / units[u], 4)} ${esc(u)}`).join(" · ") + "</span>"); };
    $$c("input,select", b).forEach((i) => i.addEventListener("input", run));
    $c("#cSwap", b).onclick = () => { const f = $c("#cFrom", b); [f.value, $c("#cTo", b).value] = [$c("#cTo", b).value, f.value]; run(); };
    run();
  });
  const text = (cat, label, ph, fn, btn) => T(cat, label, () => {
    const b = panel(label, `<div class="city-row"><textarea id="cIn" rows="4" placeholder="${esc(ph)}"></textarea></div>
      <div class="city-row"><button class="btn" id="cGo" type="button">${esc(btn || "Run")}</button></div><div class="city-out city-pre"></div>`);
    const run = () => { try { out(b, fn($c("#cIn", b).value, b)); } catch (e) { out(b, "⚠ " + esc(e.message)); } };
    $c("#cGo", b).onclick = run; $c("#cIn", b).addEventListener("input", run);
  });
  const gen = (cat, label, fn, btn) => T(cat, label, () => {
    const b = panel(label, `<div class="city-row"><button class="btn" id="cGo" type="button">${esc(btn || "Generate another")}</button></div><div class="city-out"></div>`);
    const run = () => { try { out(b, fn()); } catch (e) { out(b, "⚠ " + esc(e.message)); } };
    $c("#cGo", b).onclick = run; run();
  });
  const genIn = (cat, label, fields, fn, btn) => T(cat, label, () => {
    const b = panel(label, fields.map(([id, lab, def, type]) => `<div class="city-row"><label>${esc(lab)}</label><input id="c_${id}" type="${type || "text"}" value="${esc(def ?? "")}"></div>`).join("") +
      `<div class="city-row"><button class="btn" id="cGo" type="button">${esc(btn || "Generate")}</button></div><div class="city-out"></div>`);
    const run = () => { const v = {}; fields.forEach(([id]) => v[id] = $c("#c_" + id, b).value);
      try { out(b, fn(v)); } catch (e) { out(b, "⚠ " + esc(e.message)); } };
    $c("#cGo", b).onclick = run; run();
  });
  const list = (cat, label, key, ph) => T(cat, label, () => {
    const b = panel(label, `<div class="city-row"><input id="cAdd" placeholder="${esc(ph)}"><button class="btn" id="cAddBtn" type="button">Add</button></div>
      <div class="city-out" id="cList"></div><p class="city-note">Saved on this device only.</p>`);
    const render = () => { const items = store(key, []);
      $c("#cList", b).innerHTML = (items.length ? `<p class="city-note">${items.filter((i) => i.done).length}/${items.length} done</p>` : "") +
        items.map((it, i) => `<label class="city-check"><input type="checkbox" data-i="${i}" ${it.done ? "checked" : ""}>
        <span style="${it.done ? "text-decoration:line-through;opacity:.6" : ""}">${esc(it.text)}</span>
        <button class="btn ghost" data-del="${i}" type="button">✕</button></label>`).join("") || "Nothing yet — add your first item."; };
    const add = () => { const t = $c("#cAdd", b).value.trim(); if (!t) return; const items = store(key, []);
      items.unshift({ text: t, done: false }); setStore(key, items.slice(0, 300)); $c("#cAdd", b).value = ""; render(); };
    $c("#cAddBtn", b).onclick = add;
    $c("#cAdd", b).addEventListener("keydown", (e) => { if (e.key === "Enter") add(); });
    $c("#cList", b).addEventListener("click", (e) => { const items = store(key, []);
      if (e.target.dataset.del !== undefined) { items.splice(Number(e.target.dataset.del), 1); setStore(key, items); render(); }
      else if (e.target.type === "checkbox") { items[Number(e.target.dataset.i)].done = e.target.checked; setStore(key, items); render(); } });
    render();
  });
  const dateList = (cat, label, key, ph, mode) => T(cat, label, () => {
    const b = panel(label, `<div class="city-row"><input id="cName" placeholder="${esc(ph)}"><input id="cDate" type="date">
      <button class="btn" id="cAddBtn" type="button">Add</button></div><div class="city-out" id="cList"></div>
      <p class="city-note">Saved on this device only.</p>`);
    const days = (d) => { const now = new Date(); now.setHours(0, 0, 0, 0); let t = new Date(d + "T00:00:00");
      if (mode === "yearly") { t.setFullYear(now.getFullYear()); if (t < now) t.setFullYear(now.getFullYear() + 1); }
      return Math.round((t - now) / 864e5); };
    const render = () => { const items = store(key, []).slice().sort((a, z) => days(a.date) - days(z.date));
      $c("#cList", b).innerHTML = items.map((it) => { const d = days(it.date);
        return `<div class="city-check"><span><b>${esc(it.name)}</b> · ${esc(it.date)} · ${d === 0 ? "🎉 today!" : d > 0 ? "in " + d + " day(s)" : Math.abs(d) + " day(s) ago"}</span>
        <button class="btn ghost" data-del="${esc(it.name + "|" + it.date)}" type="button">✕</button></div>`; }).join("") || "Nothing yet — add a name and date."; };
    $c("#cAddBtn", b).onclick = () => { const name = $c("#cName", b).value.trim(), date = $c("#cDate", b).value; if (!name || !date) return;
      const items = store(key, []); items.push({ name, date }); setStore(key, items.slice(0, 300)); $c("#cName", b).value = ""; render(); };
    $c("#cList", b).addEventListener("click", (e) => { if (e.target.dataset.del === undefined) return;
      setStore(key, store(key, []).filter((it) => it.name + "|" + it.date !== e.target.dataset.del)); render(); });
    render();
  });
  const ref = (cat, label, rows) => T(cat, label, () => {
    const b = panel(label, `<div class="city-row"><input id="cQ" placeholder="Search…"></div><div class="city-out" id="cRows"></div>`);
    const render = (q) => { $c("#cRows", b).innerHTML = `<table class="city-table">` +
      rows.filter((r) => !q || r.join(" ").toLowerCase().includes(q.toLowerCase()))
        .map((r) => `<tr><td><b>${esc(r[0])}</b></td><td>${esc(r[1])}</td>${r[2] ? `<td>${esc(r[2])}</td>` : ""}</tr>`).join("") + `</table>`; };
    $c("#cQ", b).addEventListener("input", (e) => render(e.target.value)); render("");
  });
  const quiz = (cat, label, qs) => T(cat, label, () => {
    let order = shuffle(qs.map((_, i) => i)), at = 0, score = 0;
    const b = panel(label, `<div class="city-out" id="cQuiz"></div>`);
    const render = () => { const el = $c("#cQuiz", b);
      if (at >= order.length) { el.innerHTML = `<b>Score: ${score}/${order.length}</b> ${score === order.length ? "🏆 Perfect!" : ""}<br><button class="btn" id="cAgain" type="button">Play again</button>`;
        $c("#cAgain", b).onclick = () => { order = shuffle(order); at = 0; score = 0; render(); }; return; }
      const [q, opts, ans] = qs[order[at]];
      el.innerHTML = `<p class="city-note">Question ${at + 1}/${order.length} · score ${score}</p><p><b>${esc(q)}</b></p>` +
        opts.map((o, i) => `<button class="btn ghost city-opt" data-i="${i}" type="button">${esc(o)}</button>`).join("") + `<div id="cWhy"></div>`;
      $$c(".city-opt", b).forEach((btn) => btn.onclick = () => { const ok = Number(btn.dataset.i) === ans; if (ok) score++;
        $$c(".city-opt", b).forEach((x) => x.disabled = true); btn.classList.add(ok ? "city-right" : "city-wrong");
        $c("#cWhy", b).innerHTML = `${ok ? "✅ Correct!" : "❌ Answer: <b>" + esc(opts[ans]) + "</b>"} <button class="btn" id="cNext" type="button">Next</button>`;
        $c("#cNext", b).onclick = () => { at++; render(); }; }); };
    render();
  });

  /* ---------- Math (12) ---------- */
  const gcd = (a, b) => b ? gcd(b, a % b) : Math.abs(a);
  calc("Math", "➗ Fraction simplifier & adder", [["a", "Numerator 1", 3], ["b", "Denominator 1", 4], ["c", "Numerator 2", 1], ["d", "Denominator 2", 6]], (v) => {
    if (!v.b || !v.d) throw new Error("Denominators cannot be zero.");
    const simp = (n, d) => { const g = gcd(n, d) || 1; return `${n / g}/${d / g}`; };
    return `${v.a}/${v.b} = <b>${simp(v.a, v.b)}</b> (${fmt(v.a / v.b)})<br>${v.c}/${v.d} = <b>${simp(v.c, v.d)}</b> (${fmt(v.c / v.d)})<br>` +
      `Sum <b>${simp(v.a * v.d + v.c * v.b, v.b * v.d)}</b> · Difference <b>${simp(v.a * v.d - v.c * v.b, v.b * v.d)}</b> · Product <b>${simp(v.a * v.c, v.b * v.d)}</b> · Quotient <b>${v.c ? simp(v.a * v.d, v.b * v.c) : "—"}</b>`; });
  calc("Math", "📊 Percentage change solver", [["a", "Original value", 80], ["b", "New value", 100], ["p", "Percent (%)", 25]], (v) =>
    `Change: <b>${fmt(v.b - v.a)}</b> = <b>${v.a ? fmt((v.b - v.a) / Math.abs(v.a) * 100, 2) : "—"}%</b><br>${fmt(v.p)}% of ${fmt(v.a)} = <b>${fmt(v.a * v.p / 100)}</b><br>` +
    `${fmt(v.a)} increased by ${fmt(v.p)}% = <b>${fmt(v.a * (1 + v.p / 100))}</b> · decreased = <b>${fmt(v.a * (1 - v.p / 100))}</b><br>${fmt(v.a)} is <b>${v.b ? fmt(v.a / v.b * 100, 2) : "—"}%</b> of ${fmt(v.b)}`);
  calc("Math", "📐 Quadratic equation solver", [["a", "a (x²)", 1], ["b", "b (x)", -5], ["c", "c (constant)", 6]], (v) => {
    if (!v.a) return v.b ? `Linear: x = <b>${fmt(-v.c / v.b)}</b>` : "No x term.";
    const D = v.b * v.b - 4 * v.a * v.c;
    if (D < 0) return `Discriminant ${fmt(D)} &lt; 0 — complex roots <b>${fmt(-v.b / (2 * v.a))} ± ${fmt(Math.sqrt(-D) / (2 * v.a))}i</b>. Vertex x = ${fmt(-v.b / (2 * v.a))}.`;
    return `Discriminant <b>${fmt(D)}</b><br>x₁ = <b>${fmt((-v.b + Math.sqrt(D)) / (2 * v.a))}</b> · x₂ = <b>${fmt((-v.b - Math.sqrt(D)) / (2 * v.a))}</b><br>Vertex (${fmt(-v.b / (2 * v.a))}, ${fmt(v.c - v.b * v.b / (4 * v.a))})`; });
  calc("Math", "🌳 Prime factorisation", [["n", "Whole number", 360]], (v) => {
    let n = Math.abs(Math.round(v.n)); if (n < 2) throw new Error("Enter a whole number ≥ 2.");
    const f = []; for (let p = 2; p * p <= n; p++) while (n % p === 0) { f.push(p); n /= p; } if (n > 1) f.push(n);
    const counts = {}; f.forEach((p) => counts[p] = (counts[p] || 0) + 1);
    return `<b>${Math.abs(Math.round(v.n))} = ${f.join(" × ")}</b><br>Power form: ${Object.entries(counts).map(([p, e]) => e > 1 ? p + "<sup>" + e + "</sup>" : p).join(" × ")}<br>${f.length === 1 ? "It is prime. ⭐" : f.length + " prime factors (with repeats), " + Object.keys(counts).length + " distinct."}`; });
  calc("Math", "🔗 GCD & LCM finder", [["a", "First number", 48], ["b", "Second number", 180], ["c", "Third (optional)", 0]], (v) => {
    const nums = [v.a, v.b, v.c].map((x) => Math.abs(Math.round(x))).filter(Boolean); if (nums.length < 2) throw new Error("Enter at least two numbers.");
    const g = nums.reduce(gcd), l = nums.reduce((x, y) => x / gcd(x, y) * y);
    return `Numbers: ${nums.join(", ")}<br>GCD (greatest common divisor) = <b>${g}</b><br>LCM (lowest common multiple) = <b>${l.toLocaleString()}</b>`; });
  calc("Math", "🐚 Fibonacci sequence explorer", [["n", "How many terms (max 90)", 15]], (v) => {
    const n = Math.min(90, Math.max(1, Math.round(v.n))), seq = [0n, 1n];
    while (seq.length < n) seq.push(seq[seq.length - 1] + seq[seq.length - 2]);
    const shown = seq.slice(0, n);
    return shown.map((x, i) => `F<sub>${i}</sub>=${x}`).join(", ") + (n > 2 ? `<br>Last ratio → golden ratio φ ≈ <b>${fmt(Number(shown[n - 1]) / Number(shown[n - 2]), 6)}</b>` : ""); });
  calc("Math", "🔺 Triangle solver from sides", [["a", "Side a", 3], ["b", "Side b", 4], ["c", "Side c", 5]], (v) => {
    const { a, b, c } = v; if (a + b <= c || a + c <= b || b + c <= a) throw new Error("Those sides cannot form a triangle.");
    const s = (a + b + c) / 2, area = Math.sqrt(s * (s - a) * (s - b) * (s - c));
    const ang = (x, y, z) => fmt(Math.acos((y * y + z * z - x * x) / (2 * y * z)) * 180 / Math.PI, 2);
    return `Perimeter <b>${fmt(a + b + c)}</b> · Area (Heron) <b>${fmt(area)}</b><br>Angles: A <b>${ang(a, b, c)}°</b> · B <b>${ang(b, a, c)}°</b> · C <b>${ang(c, a, b)}°</b><br>Type: ${a === b && b === c ? "equilateral" : a === b || b === c || a === c ? "isosceles" : "scalene"}${Math.abs(a * a + b * b - c * c) < 1e-9 || Math.abs(a * a + c * c - b * b) < 1e-9 || Math.abs(b * b + c * c - a * a) < 1e-9 ? " · right-angled 📐" : ""}`; });
  calc("Math", "⭕ Circle geometry calculator", [["r", "Radius", 7]], (v) =>
    `Diameter <b>${fmt(2 * v.r)}</b> · Circumference <b>${fmt(2 * Math.PI * v.r)}</b><br>Area <b>${fmt(Math.PI * v.r * v.r)}</b> · Sphere volume <b>${fmt(4 / 3 * Math.PI * v.r ** 3)}</b> · Sphere surface <b>${fmt(4 * Math.PI * v.r * v.r)}</b>`);
  calc("Math", "📈 Slope & line equation", [["x1", "x₁", 1], ["y1", "y₁", 2], ["x2", "x₂", 5], ["y2", "y₂", 10]], (v) => {
    if (v.x1 === v.x2) return `Vertical line <b>x = ${fmt(v.x1)}</b> · distance ${fmt(Math.abs(v.y2 - v.y1))}`;
    const m = (v.y2 - v.y1) / (v.x2 - v.x1), c = v.y1 - m * v.x1;
    return `Slope m = <b>${fmt(m)}</b> (${fmt(Math.atan(m) * 180 / Math.PI, 2)}°)<br>Equation <b>y = ${fmt(m)}x ${c >= 0 ? "+" : "−"} ${fmt(Math.abs(c))}</b><br>Distance between points <b>${fmt(Math.hypot(v.x2 - v.x1, v.y2 - v.y1))}</b> · midpoint (${fmt((v.x1 + v.x2) / 2)}, ${fmt((v.y1 + v.y2) / 2)})`; });
  text("Math", "📉 Statistics: mean, median, mode", "Numbers separated by spaces or commas, e.g. 4 8 15 16 23 42", (s) => {
    const a = s.split(/[\s,]+/).map(Number).filter(Number.isFinite).sort((x, y) => x - y);
    if (!a.length) return "Enter some numbers.";
    const mean = a.reduce((x, y) => x + y, 0) / a.length, med = a.length % 2 ? a[(a.length - 1) / 2] : (a[a.length / 2 - 1] + a[a.length / 2]) / 2;
    const freq = {}; a.forEach((x) => freq[x] = (freq[x] || 0) + 1); const top = Math.max(...Object.values(freq));
    const modes = Object.keys(freq).filter((k) => freq[k] === top);
    const sd = Math.sqrt(a.reduce((x, y) => x + (y - mean) ** 2, 0) / a.length);
    return `Count <b>${a.length}</b> · Sum <b>${fmt(a.reduce((x, y) => x + y, 0))}</b><br>Mean <b>${fmt(mean)}</b> · Median <b>${fmt(med)}</b> · Mode <b>${top > 1 ? modes.join(", ") : "none"}</b><br>Min ${a[0]} · Max ${a[a.length - 1]} · Range ${fmt(a[a.length - 1] - a[0])} · Std dev <b>${fmt(sd)}</b>`; });
  calc("Math", "🎲 Probability: dice & coins", [["dice", "Dice rolled", 2], ["target", "Exact sum wanted", 7], ["coins", "Coin flips", 10], ["heads", "Exact heads wanted", 5]], (v) => {
    const dist = (n, sides) => { let d = [1]; for (let i = 0; i < n; i++) { const nd = Array(d.length + sides).fill(0);
      d.forEach((c, s) => { for (let f = 1; f <= sides; f++) nd[s + f] += c; }); d = nd; } return d; };
    const dd = dist(Math.min(12, Math.max(0, Math.round(v.dice))), 6), cd = dist(Math.min(60, Math.max(0, Math.round(v.coins))), 2);
    const dp = (dd[Math.round(v.target)] || 0) / 6 ** Math.round(v.dice), cp = (cd[Math.round(v.heads)] || 0) / 2 ** Math.round(v.coins);
    return `P(dice sum = ${Math.round(v.target)}) = <b>${fmt(dp * 100, 2)}%</b> (1 in ${dp ? fmt(1 / dp, 1) : "∞"})<br>P(exactly ${Math.round(v.heads)} heads) = <b>${fmt(cp * 100, 2)}%</b> (1 in ${cp ? fmt(1 / cp, 1) : "∞"})`; });
  calc("Math", "🔢 Arithmetic & geometric sequences", [["a", "First term", 2], ["d", "Difference / ratio", 3], ["n", "Term number n", 10]], (v) => {
    const n = Math.max(1, Math.round(v.n));
    const ap = Array.from({ length: Math.min(n, 20) }, (_, i) => fmt(v.a + i * v.d)).join(", ");
    const gp = Array.from({ length: Math.min(n, 20) }, (_, i) => fmt(v.a * v.d ** i)).join(", ");
    return `Arithmetic: ${ap}…<br>Term ${n} = <b>${fmt(v.a + (n - 1) * v.d)}</b> · sum of ${n} = <b>${fmt(n / 2 * (2 * v.a + (n - 1) * v.d))}</b><hr>Geometric: ${gp}…<br>Term ${n} = <b>${fmt(v.a * v.d ** (n - 1))}</b> · sum of ${n} = <b>${v.d === 1 ? fmt(v.a * n) : fmt(v.a * (v.d ** n - 1) / (v.d - 1))}</b>`; });

  /* ---------- Science (12) ---------- */
  calc("Science", "🏃 Speed, distance & time solver", [["d", "Distance (km)", 120], ["t", "Time (hours)", 1.5]], (v) =>
    `Speed = <b>${v.t ? fmt(v.d / v.t, 2) : "—"} km/h</b> (${v.t ? fmt(v.d / v.t / 3.6, 2) : "—"} m/s, ${v.t ? fmt(v.d / v.t * 0.621371, 2) : "—"} mph)<br>At that speed: 10 km takes <b>${v.d ? fmt(10 / (v.d / v.t) * 60, 1) : "—"} min</b> · pace <b>${v.d ? fmt(v.t * 60 / v.d, 2) : "—"} min/km</b>`);
  calc("Science", "🧱 Density, mass & volume", [["m", "Mass (kg)", 2.7], ["vol", "Volume (litres)", 1]], (v) => {
    const rho = v.vol ? v.m / v.vol : 0;
    return `Density = <b>${fmt(rho, 3)} kg/L</b> (${fmt(rho * 1000)} kg/m³, ${fmt(rho, 3)} g/cm³)<br>${rho < 1 ? "Less dense than water — it floats. 🛟" : rho === 1 ? "Same as water." : "Denser than water — it sinks."} <span class="city-note">For reference: aluminium ≈2.7, iron ≈7.87, gold ≈19.3 kg/L.</span>`; });
  calc("Science", "🍎 Force, acceleration & planet weight", [["m", "Mass (kg)", 70], ["a", "Acceleration (m/s²)", 2]], (v) =>
    `Force F = ma = <b>${fmt(v.m * v.a)} N</b><br>Weight: Earth <b>${fmt(v.m * 9.81)} N</b> · Moon <b>${fmt(v.m * 1.62)} N</b> · Mars <b>${fmt(v.m * 3.71)} N</b> · Jupiter <b>${fmt(v.m * 24.79)} N</b>`);
  calc("Science", "⚡ Energy & power calculator", [["m", "Mass (kg)", 2], ["vel", "Speed (m/s)", 10], ["h", "Height (m)", 5], ["sec", "Time to lift (s)", 4]], (v) => {
    const ke = 0.5 * v.m * v.vel ** 2, pe = v.m * 9.81 * v.h;
    return `Kinetic energy ½mv² = <b>${fmt(ke)} J</b><br>Potential energy mgh = <b>${fmt(pe)} J</b><br>Lifting power = <b>${v.sec ? fmt(pe / v.sec) : "—"} W</b> · total mechanical <b>${fmt(ke + pe)} J</b> (${fmt((ke + pe) / 3600, 4)} Wh)`; });
  calc("Science", "🌡 Temperature scale converter", [["c", "Degrees Celsius", 37]], (v) =>
    `<b>${fmt(v.c)} °C</b> = ${fmt(v.c * 9 / 5 + 32)} °F = ${fmt(v.c + 273.15)} K = ${fmt((v.c + 273.15) * 9 / 5)} °R<br><span class="city-note">Water freezes 0 °C / 32 °F, boils 100 °C / 212 °F. Body ≈37 °C.</span>`);
  conv("Science", "🎈 Pressure unit converter", { "pascal (Pa)": 1, "kilopascal (kPa)": 1000, "bar": 100000, "atmosphere (atm)": 101325, "psi": 6894.76, "mmHg (torr)": 133.322 }, "Sea-level air pressure ≈ 101.3 kPa ≈ 14.7 psi.");
  calc("Science", "🧪 pH & hydrogen-ion helper", [["ph", "pH value", 3]], (v) => {
    const h = 10 ** (-v.ph);
    return `pH ${fmt(v.ph)} → [H⁺] = <b>${h.toExponential(2)} mol/L</b> · pOH = <b>${fmt(14 - v.ph)}</b><br>${v.ph < 7 ? "Acidic 🍋" : v.ph > 7 ? "Alkaline 🧼" : "Neutral 💧"} — each pH step is a 10× change. Lemon juice ≈2, coffee ≈5, seawater ≈8.1.`; });
  text("Science", "⚖ Molar mass calculator", "Chemical formula, e.g. H2O, CO2, C6H12O6, Ca(OH)2", (s) => {
    const W = { H: 1.008, He: 4.003, Li: 6.94, Be: 9.012, B: 10.81, C: 12.011, N: 14.007, O: 15.999, F: 18.998, Ne: 20.18, Na: 22.99, Mg: 24.305, Al: 26.982, Si: 28.085, P: 30.974, S: 32.06, Cl: 35.45, K: 39.098, Ca: 40.078, Fe: 55.845, Cu: 63.546, Zn: 65.38, Ag: 107.87, I: 126.9, Au: 196.97, Pb: 207.2 };
    let i = 0; const src = s.replace(/\s+/g, "");
    const parse = () => { let total = 0, parts = [];
      while (i < src.length && src[i] !== ")") { if (src[i] === "(") { i++; const inner = parse(); i++;
          let num = ""; while (/\d/.test(src[i] || "")) num += src[i++]; const mult = Number(num || 1);
          total += inner.total * mult; parts.push("(" + inner.parts.join(" + ") + ")×" + mult); }
        else { const m = /^[A-Z][a-z]?/.exec(src.slice(i)); if (!m) throw new Error("Cannot read formula at position " + (i + 1));
          i += m[0].length; let num = ""; while (/\d/.test(src[i] || "")) num += src[i++];
          if (!(m[0] in W)) throw new Error("Unknown element: " + m[0]);
          total += W[m[0]] * Number(num || 1); parts.push(m[0] + (num ? "×" + num : "") + " " + fmt(W[m[0]] * Number(num || 1), 3)); } }
      return { total, parts }; };
    if (!src) return "Type a formula.";
    const r = parse();
    return `<b>${esc(src)} = ${fmt(r.total, 3)} g/mol</b><br>${esc(r.parts.join(" + "))}`; });
  calc("Science", "☢ Half-life decay calculator", [["start", "Starting amount", 100], ["half", "Half-life (same time unit)", 5], ["t", "Time elapsed", 15]], (v) => {
    if (!v.half) throw new Error("Half-life cannot be zero.");
    const left = v.start * 0.5 ** (v.t / v.half);
    return `Remaining: <b>${fmt(left, 4)}</b> (${fmt(v.start ? left / v.start * 100 : 0, 2)}%)<br>Decayed: <b>${fmt(v.start - left, 4)}</b> · half-lives passed: ${fmt(v.t / v.half, 2)}`; });
  calc("Science", "〰 Wave frequency & wavelength", [["f", "Frequency (Hz)", 440], ["speed", "Wave speed (m/s)", 343]], (v) =>
    `Wavelength λ = v/f = <b>${v.f ? fmt(v.speed / v.f, 4) : "—"} m</b> · period T = <b>${v.f ? fmt(1 / v.f, 6) : "—"} s</b><br><span class="city-note">Sound in air ≈343 m/s; light ≈299,792,458 m/s. A4 note = 440 Hz.</span>`);
  calc("Science", "🔭 Thin lens & magnification", [["f", "Focal length (cm)", 10], ["u", "Object distance (cm)", 30]], (v) => {
    const inv = 1 / v.f - 1 / v.u; if (!inv) return "Image forms at infinity.";
    const img = 1 / inv;
    return `Image distance = <b>${fmt(img, 2)} cm</b> · magnification = <b>${fmt(-img / v.u, 2)}×</b> (${img > 0 ? "real image, opposite side" : "virtual image, same side"})`; });
  T("Science", "🎨 Resistor colour code decoder", () => {
    const cols = [["Black", 0], ["Brown", 1], ["Red", 2], ["Orange", 3], ["Yellow", 4], ["Green", 5], ["Blue", 6], ["Violet", 7], ["Grey", 8], ["White", 9]];
    const opts = (sel) => cols.map(([n, d]) => `<option value="${d}" ${d === sel ? "selected" : ""}>${n} (${d})</option>`).join("");
    const b = panel("🎨 Resistor colour code decoder", [1, 2].map((i) => `<div class="city-row"><label>Band ${i}</label><select id="cB${i}">${opts(i === 1 ? 4 : 7)}</select></div>`).join("") +
      `<div class="city-row"><label>Multiplier band</label><select id="cM">${opts(2)}</select></div>
       <div class="city-row"><label>Tolerance</label><select id="cTol"><option value="5">Gold ±5%</option><option value="10">Silver ±10%</option><option value="1">Brown ±1%</option><option value="2">Red ±2%</option></select></div>
       <div class="city-out"></div>`);
    const run = () => { const val = (Number($c("#cB1", b).value) * 10 + Number($c("#cB2", b).value)) * 10 ** Number($c("#cM", b).value);
      const tol = Number($c("#cTol", b).value);
      out(b, `Resistance = <b>${val >= 1e6 ? fmt(val / 1e6) + " MΩ" : val >= 1000 ? fmt(val / 1000) + " kΩ" : fmt(val) + " Ω"}</b> ±${tol}%<br>Range ${fmt(val * (1 - tol / 100))} – ${fmt(val * (1 + tol / 100))} Ω`); };
    $$c("select", b).forEach((s) => s.addEventListener("input", run)); run();
  });

  /* ---------- Health (10) ---------- */
  calc("Health", "❤ Heart-rate training zones", [["age", "Age", 30], ["rest", "Resting heart rate (bpm)", 60]], (v) => {
    const max = 220 - v.age, zone = (lo, hi) => `${Math.round(v.rest + (max - v.rest) * lo)}–${Math.round(v.rest + (max - v.rest) * hi)} bpm`;
    return `Estimated max HR <b>${max} bpm</b> (Karvonen method)<br>Zone 1 recovery 50–60%: <b>${zone(.5, .6)}</b><br>Zone 2 endurance 60–70%: <b>${zone(.6, .7)}</b><br>Zone 3 tempo 70–80%: <b>${zone(.7, .8)}</b><br>Zone 4 threshold 80–90%: <b>${zone(.8, .9)}</b><br>Zone 5 max 90–100%: <b>${zone(.9, 1)}</b>`; });
  calc("Health", "🏋 One-rep max estimator", [["w", "Weight lifted (kg)", 80], ["reps", "Reps completed", 5]], (v) => {
    const epley = v.w * (1 + v.reps / 30), brzycki = v.reps < 37 ? v.w * 36 / (37 - v.reps) : NaN;
    return `Estimated 1RM: <b>${fmt(epley, 1)} kg</b> (Epley) · ${fmt(brzycki, 1)} kg (Brzycki)<br>Training loads: 70% ${fmt(epley * .7, 1)} kg · 80% ${fmt(epley * .8, 1)} kg · 90% ${fmt(epley * .9, 1)} kg`; });
  calc("Health", "👟 Running pace & race predictor", [["km", "Distance run (km)", 5], ["min", "Time (minutes)", 25]], (v) => {
    if (!v.km || !v.min) throw new Error("Enter distance and time.");
    const pace = v.min / v.km, pred = (d) => { const t = v.min * (d / v.km) ** 1.06; return `${Math.floor(t / 60)}h ${String(Math.round(t % 60)).padStart(2, "0")}m`; };
    return `Pace <b>${Math.floor(pace)}:${String(Math.round((pace % 1) * 60)).padStart(2, "0")} /km</b> · speed ${fmt(v.km / (v.min / 60), 2)} km/h<br>Predicted (Riegel): 10K <b>${pred(10)}</b> · half marathon <b>${pred(21.1)}</b> · marathon <b>${pred(42.2)}</b>`; });
  calc("Health", "🚶 Steps to distance & calories", [["steps", "Steps", 10000], ["height", "Height (cm)", 170], ["kg", "Weight (kg)", 70]], (v) => {
    const stride = v.height * 0.415 / 100, km = v.steps * stride / 1000;
    return `Stride ≈ ${fmt(stride, 2)} m → distance <b>${fmt(km, 2)} km</b> (${fmt(km * 0.621, 2)} miles)<br>Calories ≈ <b>${fmt(km * v.kg * 0.75)} kcal</b> walking · goal check: ${v.steps >= 10000 ? "10k reached 🎉" : fmt(10000 - v.steps) + " steps to 10k"}`; });
  calc("Health", "📏 Body-fat estimate (Navy method)", [["sex", "Sex: 1 = male, 0 = female", 1], ["h", "Height (cm)", 175], ["waist", "Waist (cm)", 85], ["neck", "Neck (cm)", 38], ["hip", "Hip (cm, female)", 95]], (v) => {
    const bf = v.sex ? 495 / (1.0324 - 0.19077 * Math.log10(v.waist - v.neck) + 0.15456 * Math.log10(v.h)) - 450
      : 495 / (1.29579 - 0.35004 * Math.log10(v.waist + v.hip - v.neck) + 0.221 * Math.log10(v.h)) - 450;
    if (!Number.isFinite(bf)) throw new Error("Check measurements — waist must exceed neck.");
    return `Estimated body fat ≈ <b>${fmt(bf, 1)}%</b><br><span class="city-note">Rough estimate only, not medical advice. Athletic ≈6–13% (men) / 14–20% (women); fitness ≈14–17% / 21–24%.</span>`; });
  calc("Health", "⚖ Ideal weight range", [["h", "Height (cm)", 175], ["sex", "Sex: 1 = male, 0 = female", 1]], (v) => {
    const over = Math.max(0, (v.h - 152.4) / 2.54), base = v.sex ? 50 : 45.5;
    const devine = base + 2.3 * over, m = v.h / 100;
    return `Devine formula: <b>${fmt(devine, 1)} kg</b><br>Healthy BMI 18.5–24.9 range: <b>${fmt(18.5 * m * m, 1)}–${fmt(24.9 * m * m, 1)} kg</b><br><span class="city-note">A guide only — build and muscle matter.</span>`; });
  genIn("Health", "👶 Pregnancy due-date estimator", [["lmp", "First day of last period", "", "date"]], (v) => {
    if (!v.lmp) return "Pick a date.";
    const d = new Date(v.lmp + "T00:00:00"), due = new Date(d.getTime() + 280 * 864e5);
    const weeks = Math.floor((Date.now() - d) / (7 * 864e5));
    return `Estimated due date (40 weeks): <b>${due.toDateString()}</b><br>${weeks >= 0 && weeks <= 45 ? "About <b>" + weeks + " week(s)</b> along today." : ""}<br><span class="city-note">Estimate only — confirm with a clinician.</span>`; }, "Estimate");
  calc("Health", "🥩 Protein intake planner", [["kg", "Body weight (kg)", 70], ["act", "Activity: 1 sedentary, 2 active, 3 athlete", 2]], (v) => {
    const per = [0.8, 1.2, 1.8][Math.min(3, Math.max(1, Math.round(v.act))) - 1];
    return `Target ≈ <b>${fmt(v.kg * per)} g/day</b> (${per} g/kg)<br>Per meal (3 meals): <b>${fmt(v.kg * per / 3)} g</b> — e.g. chicken breast ≈31 g/100 g, eggs ≈6 g each, Greek yoghurt ≈10 g/100 g, lentils ≈9 g/100 g cooked.`; });
  genIn("Health", "🧘 Stretch routine builder", [["area", "Area: neck, back, legs or full", "back"], ["mins", "Minutes available", "10", "number"]], (v) => {
    const sets = { neck: ["Neck tilts", "Chin tucks", "Shoulder rolls", "Ear-to-shoulder stretch"],
      back: ["Cat-cow", "Child's pose", "Seated twist", "Knee-to-chest", "Standing side bend"],
      legs: ["Calf stretch", "Quad stretch", "Hamstring fold", "Hip-flexor lunge", "Figure-four stretch"],
      full: ["Neck rolls", "Arm circles", "Cat-cow", "Forward fold", "Quad stretch", "Calf stretch"] };
    const list2 = sets[(v.area || "full").toLowerCase()] || sets.full, each = Math.max(20, Math.round((parseFloat(v.mins) || 10) * 60 / list2.length));
    return `<b>${esc(v.area)} routine — ${esc(v.mins)} min</b><ol>` + list2.map((s) => `<li>${s} — ${each}s, breathe slowly</li>`).join("") + "</ol>Stop if anything hurts."; }, "Build routine");
  T("Health", "🪑 Posture break timer", () => {
    const moves = ["Stand and roll your shoulders ×10", "Look 20 feet away for 20 seconds 👀", "March on the spot for 30 seconds", "Stretch arms overhead, lean side to side", "Ten slow squats", "Wrist circles both ways"];
    const b = panel("🪑 Posture break timer", `<div class="city-row"><label>Work for (minutes)</label><input id="cMin" type="number" value="25" min="1" max="120">
      <button class="btn" id="cGo" type="button">Start</button><button class="btn ghost" id="cStop" type="button">Stop</button></div>
      <div class="city-big" id="cClock">Ready</div><div class="city-out">Sit tall, screen at eye level, feet flat. A break idea appears when time is up.</div>`);
    let timer = null;
    $c("#cStop", b).onclick = () => { clearInterval(timer); $c("#cClock", b).textContent = "Stopped"; };
    $c("#cGo", b).onclick = () => { clearInterval(timer); let left = Math.max(1, parseFloat($c("#cMin", b).value) || 25) * 60;
      const tick = () => { const el = $c("#cClock", b); if (!el || !el.isConnected) { clearInterval(timer); return; }
        el.textContent = Math.floor(left / 60) + ":" + String(left % 60).padStart(2, "0");
        if (left-- <= 0) { clearInterval(timer); el.textContent = "Break time! 🎉"; out(b, "<b>" + esc(pick(moves)) + "</b>"); tone(880, .4); } };
      tick(); timer = setInterval(tick, 1000); };
  });

  /* ---------- Money (10) ---------- */
  calc("Money", "🏡 Mortgage affordability check", [["income", "Monthly take-home income", 5000], ["debts", "Monthly debts", 400], ["rate", "Mortgage rate % / year", 6], ["years", "Term (years)", 30]], (v) => {
    const maxPay = Math.min(v.income * 0.28, v.income * 0.36 - v.debts), r = v.rate / 100 / 12, n = v.years * 12;
    const loan = r ? maxPay * (1 - (1 + r) ** -n) / r : maxPay * n;
    return `Comfortable max payment (28/36 rule): <b>${money(Math.max(0, maxPay))}/month</b><br>That supports a loan of about <b>${money(Math.max(0, loan))}</b> at ${fmt(v.rate)}% over ${fmt(v.years)} years (before tax/insurance).`; });
  calc("Money", "🔑 Rent vs buy comparator", [["rent", "Monthly rent", 1500], ["price", "Home price", 350000], ["down", "Deposit / down payment", 70000], ["rate", "Mortgage rate %", 6], ["yrs", "Years you'll stay", 7]], (v) => {
    const loan = v.price - v.down, r = v.rate / 100 / 12, n = 360, pay = r ? loan * r / (1 - (1 + r) ** -n) : loan / n;
    const rentTotal = v.rent * 12 * v.yrs, bal = loan * (1 + r) ** (v.yrs * 12) - pay * (((1 + r) ** (v.yrs * 12) - 1) / r || 0);
    const equity = v.price - bal, buyCost = pay * 12 * v.yrs + v.down - equity;
    return `Mortgage payment ≈ <b>${money(pay)}/month</b><br>Renting ${fmt(v.yrs)} yrs costs <b>${money(rentTotal)}</b>.<br>Buying net cost (payments + deposit − equity built, ignoring price changes/fees) ≈ <b>${money(buyCost)}</b>.<br><b>${buyCost < rentTotal ? "Buying looks cheaper on these numbers." : "Renting looks cheaper on these numbers."}</b>`; });
  calc("Money", "🛟 Emergency fund planner", [["exp", "Essential monthly expenses", 2500], ["have", "Already saved", 3000], ["save", "Saving per month", 400]], (v) =>
    [3, 6, 9].map((m) => { const goal = v.exp * m, left = Math.max(0, goal - v.have);
      return `${m} months = <b>${money(goal)}</b> — ${left ? money(left) + " to go, ≈" + (v.save ? fmt(left / v.save, 1) : "∞") + " months at " + money(v.save) + "/mo" : "✅ covered"}`; }).join("<br>"));
  calc("Money", "🧾 Income tax bracket estimator", [["inc", "Annual taxable income ($)", 75000]], (v) => {
    const bands = [[11600, .10], [47150, .12], [100525, .22], [191950, .24], [243725, .32], [609350, .35], [Infinity, .37]];
    let tax = 0, prev = 0; const rows = [];
    for (const [cap, rate] of bands) { const inBand = Math.max(0, Math.min(v.inc, cap) - prev);
      if (inBand) { tax += inBand * rate; rows.push(`${fmt(rate * 100)}% on ${money(inBand)} = ${money(inBand * rate)}`); } prev = cap; if (v.inc <= cap) break; }
    return rows.join("<br>") + `<hr>Estimated tax <b>${money(tax)}</b> · effective rate <b>${v.inc ? fmt(tax / v.inc * 100, 1) : 0}%</b> · take-home ${money(v.inc - tax)}<br><span class="city-note">US federal single-filer brackets (2024), before credits/deductions — estimate only.</span>`; });
  calc("Money", "🎈 Inflation purchasing power", [["amt", "Amount today", 1000], ["rate", "Inflation % / year", 3], ["yrs", "Years", 20]], (v) => {
    const future = v.amt * (1 + v.rate / 100) ** v.yrs, real = v.amt / (1 + v.rate / 100) ** v.yrs;
    return `In ${fmt(v.yrs)} years at ${fmt(v.rate)}% inflation, you'd need <b>${money(future)}</b> to buy what ${money(v.amt)} buys today.<br>${money(v.amt)} kept under the mattress would feel like <b>${money(real)}</b> in today's money.`; });
  calc("Money", "⚖ Break-even point calculator", [["fixed", "Fixed costs", 10000], ["price", "Price per unit", 50], ["varc", "Variable cost per unit", 30]], (v) => {
    const margin = v.price - v.varc; if (margin <= 0) throw new Error("Price must exceed variable cost per unit.");
    const units = v.fixed / margin;
    return `Contribution per unit <b>${money(margin)}</b><br>Break-even: <b>${fmt(Math.ceil(units))} units</b> = ${money(Math.ceil(units) * v.price)} revenue. Every unit after that adds ${money(margin)} profit.`; });
  calc("Money", "🏷 Markup & margin calculator", [["cost", "Cost", 40], ["price", "Selling price", 65]], (v) =>
    `Profit <b>${money(v.price - v.cost)}</b><br>Markup on cost: <b>${v.cost ? fmt((v.price - v.cost) / v.cost * 100, 1) : "—"}%</b> · Margin on price: <b>${v.price ? fmt((v.price - v.cost) / v.price * 100, 1) : "—"}%</b><br><span class="city-note">50% markup = 33% margin — they are not the same.</span>`);
  calc("Money", "🛍 Discount stacker", [["price", "Starting price", 120], ["d1", "First discount %", 20], ["d2", "Extra coupon %", 10], ["tax", "Tax % added after", 8]], (v) => {
    const after1 = v.price * (1 - v.d1 / 100), after2 = after1 * (1 - v.d2 / 100), total = after2 * (1 + v.tax / 100);
    return `${money(v.price)} → after ${fmt(v.d1)}% off <b>${money(after1)}</b> → after extra ${fmt(v.d2)}% <b>${money(after2)}</b> → with ${fmt(v.tax)}% tax <b>${money(total)}</b><br>True combined discount: <b>${v.price ? fmt((1 - after2 / v.price) * 100, 1) : 0}%</b> (not ${fmt(v.d1 + v.d2)}%).`; });
  calc("Money", "💵 Cash change denominations", [["due", "Amount due", 37.42], ["paid", "Amount paid", 50]], (v) => {
    let cents = Math.round((v.paid - v.due) * 100); if (cents < 0) return `Still owed: <b>${money(-cents / 100)}</b>`;
    const denoms = [[10000, "$100"], [5000, "$50"], [2000, "$20"], [1000, "$10"], [500, "$5"], [100, "$1"], [25, "25¢"], [10, "10¢"], [5, "5¢"], [1, "1¢"]];
    const parts = []; for (const [c, name] of denoms) { const n = Math.floor(cents / c); if (n) { parts.push(n + " × " + name); cents -= n * c; } }
    return `Change: <b>${money(v.paid - v.due)}</b><br>${parts.join(" · ") || "Exact — no change."}`; });
  calc("Money", "🎯 Stock position-size & risk maths", [["acct", "Account size", 10000], ["risk", "Risk per trade %", 1], ["entry", "Entry price", 150], ["stop", "Stop price", 142]], (v) => {
    const perShare = Math.abs(v.entry - v.stop); if (!perShare) throw new Error("Entry and stop must differ.");
    const shares = Math.floor(v.acct * v.risk / 100 / perShare);
    return `Risk budget <b>${money(v.acct * v.risk / 100)}</b> · risk/share ${money(perShare)}<br>Position: <b>${shares} shares</b> ≈ ${money(shares * v.entry)} (${v.acct ? fmt(shares * v.entry / v.acct * 100, 1) : 0}% of account)<br><span class="city-note">Maths only, not investment advice.</span>`; });

  /* ---------- School (10) ---------- */
  genIn("School", "🗓 Study timetable builder", [["subs", "Subjects (comma separated)", "Maths, English, Science, History"], ["hrs", "Study hours per day", "2", "number"], ["days", "Days per week", "5", "number"]], (v) => {
    const subs = v.subs.split(",").map((s) => s.trim()).filter(Boolean); if (!subs.length) return "Add subjects.";
    const mins = (parseFloat(v.hrs) || 2) * 60, block = Math.max(15, Math.round(mins / 2 / 5) * 5), dayNames = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
    let html = "<table class='city-table'>";
    for (let d = 0; d < Math.min(7, Math.max(1, parseInt(v.days) || 5)); d++)
      html += `<tr><td><b>${dayNames[d]}</b></td><td>${esc(subs[(d * 2) % subs.length])} ${block}m · break · ${esc(subs[(d * 2 + 1) % subs.length])} ${block}m</td></tr>`;
    return html + "</table>Rotate weekly so no subject always gets the tired slot."; }, "Build timetable");
  genIn("School", "🔁 Spaced revision plan generator", [["topic", "Topic", "Photosynthesis"], ["exam", "Exam date", "", "date"]], (v) => {
    const start = new Date(); start.setHours(0, 0, 0, 0);
    const gaps = [0, 1, 3, 7, 14, 30, 60];
    return `<b>Revise “${esc(v.topic)}” on:</b><ol>` + gaps.map((g) => { const d = new Date(start.getTime() + g * 864e5);
      return `<li>${d.toDateString()}${g ? " (+" + g + "d)" : " (today — learn it)"}${v.exam && d > new Date(v.exam) ? " — after exam, skip" : ""}</li>`; }).join("") +
      "</ol>Each session: recall from memory first, then check notes."; }, "Make plan");
  T("School", "⚡ Mental maths sprint", () => {
    let score = 0, left = 60, cur = null, timer = null;
    const b = panel("⚡ Mental maths sprint", `<div class="city-big" id="cQ">Press start</div>
      <div class="city-row"><input id="cAns" type="number" placeholder="Answer"><button class="btn" id="cStart" type="button">Start 60s</button></div>
      <div class="city-out">Mixed +, −, ×, ÷. Best score is saved on this device.</div>`);
    const next = () => { const op = pick(["+", "-", "×", "÷"]); let a, c2;
      if (op === "×") { a = ri(3, 12); c2 = ri(3, 12); cur = a * c2; }
      else if (op === "÷") { c2 = ri(3, 12); cur = ri(3, 12); a = c2 * cur; }
      else { a = ri(12, 99); c2 = ri(5, 60); cur = op === "+" ? a + c2 : a - c2; }
      $c("#cQ", b).textContent = `${a} ${op} ${c2} = ?`; $c("#cAns", b).value = ""; $c("#cAns", b).focus(); };
    $c("#cAns", b).addEventListener("input", (e) => { if (cur !== null && Number(e.target.value) === cur) { score++; out(b, `Score <b>${score}</b> · ${left}s left`); next(); } });
    $c("#cStart", b).onclick = () => { score = 0; left = 60; clearInterval(timer); next();
      timer = setInterval(() => { if (!$c("#cQ", b)?.isConnected) { clearInterval(timer); return; }
        if (--left <= 0) { clearInterval(timer); const best = Math.max(score, store("maths-best", 0)); setStore("maths-best", best);
          $c("#cQ", b).textContent = "Time! ⏰"; cur = null; out(b, `Score <b>${score}</b> · best <b>${best}</b>`); }
        else out(b, `Score <b>${score}</b> · ${left}s left`); }, 1000); };
  });
  ref("School", "📐 Geometry formula reference", [["Circle area", "πr²"], ["Circle circumference", "2πr"], ["Triangle area", "½ × base × height"],
    ["Pythagoras", "a² + b² = c²"], ["Rectangle area", "length × width"], ["Trapezoid area", "½(a+b) × height"],
    ["Sphere volume", "4⁄3πr³"], ["Cylinder volume", "πr²h"], ["Cone volume", "⅓πr²h"], ["Cube surface area", "6a²"],
    ["Angles in triangle", "sum to 180°"], ["Angles around a point", "sum to 360°"], ["Slope gradient", "rise ÷ run"]]);
  quiz("School", "🧪 Chemistry symbols quiz", [
    ["Symbol for gold?", ["Ag", "Au", "Gd", "Go"], 1], ["Symbol for sodium?", ["So", "Sd", "Na", "N"], 2],
    ["H₂O is…", ["Salt", "Water", "Acid", "Oxygen"], 1], ["Symbol for iron?", ["Ir", "Fe", "In", "F"], 1],
    ["CO₂ is…", ["Carbon monoxide", "Carbon dioxide", "Coal", "Chlorine"], 1], ["Symbol for potassium?", ["P", "Po", "K", "Pt"], 2],
    ["Atomic number of carbon?", ["6", "12", "8", "14"], 0], ["Symbol for lead?", ["Le", "Ld", "Pb", "Pl"], 2],
    ["NaCl is…", ["Sugar", "Table salt", "Baking soda", "Vinegar"], 1], ["Symbol for tungsten?", ["Tu", "W", "Tg", "Tn"], 1]]);
  quiz("School", "🚩 World flags quiz", [
    ["🇯🇵 is which country?", ["China", "Japan", "Korea", "Thailand"], 1], ["🇧🇷 is which country?", ["Argentina", "Brazil", "Chile", "Peru"], 1],
    ["🇨🇦 is which country?", ["USA", "Canada", "Australia", "UK"], 1], ["🇮🇳 is which country?", ["Pakistan", "India", "Nepal", "Sri Lanka"], 1],
    ["🇪🇬 is which country?", ["Egypt", "Morocco", "Algeria", "Libya"], 0], ["🇰🇷 is which country?", ["North Korea", "South Korea", "Japan", "Vietnam"], 1],
    ["🇿🇦 is which country?", ["Nigeria", "Kenya", "South Africa", "Ghana"], 2], ["🇸🇪 is which country?", ["Norway", "Sweden", "Finland", "Denmark"], 1],
    ["🇲🇽 is which country?", ["Spain", "Mexico", "Colombia", "Cuba"], 1], ["🇳🇿 is which country?", ["Australia", "Fiji", "New Zealand", "Ireland"], 2]]);
  quiz("School", "🔤 Synonym & antonym trainer", [
    ["Synonym of 'rapid'?", ["Slow", "Fast", "Weak", "Late"], 1], ["Antonym of 'generous'?", ["Kind", "Stingy", "Rich", "Happy"], 1],
    ["Synonym of 'ancient'?", ["New", "Old", "Rare", "Large"], 1], ["Antonym of 'expand'?", ["Grow", "Shrink", "Open", "Stretch"], 1],
    ["Synonym of 'brave'?", ["Afraid", "Bold", "Quiet", "Proud"], 1], ["Antonym of 'transparent'?", ["Clear", "Opaque", "Fragile", "Bright"], 1],
    ["Synonym of 'essential'?", ["Optional", "Vital", "Common", "Simple"], 1], ["Antonym of 'victory'?", ["Defeat", "Glory", "Battle", "Prize"], 0],
    ["Synonym of 'curious'?", ["Bored", "Inquisitive", "Careful", "Polite"], 1], ["Antonym of 'permanent'?", ["Lasting", "Temporary", "Solid", "Fixed"], 1]]);
  genIn("School", "✍ Essay outline builder", [["topic", "Essay topic / question", "Should school start later?"], ["points", "Your main points (comma separated)", "sleep science, bus schedules, after-school jobs"]], (v) => {
    const pts = v.points.split(",").map((s) => s.trim()).filter(Boolean);
    return `<b>${esc(v.topic)}</b><ol><li><b>Introduction</b> — hook, background, thesis answering the question.</li>` +
      pts.map((p, i) => `<li><b>Point ${i + 1}: ${esc(p)}</b> — claim, evidence/example, explain, link back to thesis.</li>`).join("") +
      `<li><b>Counter-argument</b> — strongest opposing view, then your reply.</li><li><b>Conclusion</b> — restate thesis in new words, final thought.</li></ol>`; }, "Build outline");
  dateList("School", "📚 Homework due-date planner", "homework", "Assignment name", "once");
  list("School", "🎒 Exam topics checklist", "exam-topics", "Topic to revise, e.g. Algebra ch. 4");

  /* ---------- Words (12) ---------- */
  text("Words", "🪞 Palindrome & pangram checker", "Type a word or sentence…", (s) => {
    const clean = s.toLowerCase().replace(/[^a-z0-9]/g, ""), letters = new Set(s.toLowerCase().replace(/[^a-z]/g, ""));
    if (!clean) return "Type something.";
    return `Palindrome (reads same backwards): <b>${clean === [...clean].reverse().join("") ? "YES 🎉" : "no"}</b><br>` +
      `Pangram (uses all 26 letters): <b>${letters.size === 26 ? "YES 🎉" : "no — " + letters.size + "/26 letters used"}</b>` +
      (letters.size < 26 ? `<br>Missing: ${"abcdefghijklmnopqrstuvwxyz".split("").filter((c) => !letters.has(c)).join(" ")}` : ""); });
  text("Words", "🅰 Scrabble score calculator", "Word to score, e.g. quiz", (s) => {
    const pts = {}; "eaionrtlsu".split("").forEach((c) => pts[c] = 1); "dg".split("").forEach((c) => pts[c] = 2);
    "bcmp".split("").forEach((c) => pts[c] = 3); "fhvwy".split("").forEach((c) => pts[c] = 4); pts.k = 5;
    "jx".split("").forEach((c) => pts[c] = 8); "qz".split("").forEach((c) => pts[c] = 10);
    const word = s.trim().toLowerCase().replace(/[^a-z]/g, ""); if (!word) return "Type a word.";
    return `<b>${esc(word.toUpperCase())} = ${[...word].reduce((t, c) => t + (pts[c] || 0), 0)} points</b><br>` +
      [...word].map((c) => c.toUpperCase() + " " + (pts[c] || 0)).join(" + ") + (word.length === 7 ? "<br>7 letters — bingo bonus +50 in a real game! 🎉" : ""); });
  text("Words", "🎵 Rhyme finder", "Word to rhyme, e.g. light", (s) => {
    const bank = "light night bright flight right sight tight delight moon spoon tune June soon noon star far car guitar day way say play today love dove above glove heart start part smart art tree free sea bee agree time rhyme climb shine line fine mine cat hat flat bat dog fog log frog king ring sing spring wing blue true through you two rain train pain again snow glow flow show slow";
    const w = s.trim().toLowerCase().replace(/[^a-z]/g, ""); if (w.length < 2) return "Type a word.";
    const end = w.slice(-3), end2 = w.slice(-2);
    const hits = bank.split(" ").filter((x) => x !== w && (x.endsWith(end) || x.endsWith(end2)));
    return hits.length ? `Rhymes / near-rhymes for <b>${esc(w)}</b>:<br>${hits.map(esc).join(", ")}` : `No matches in the built-in bank for “${esc(w)}” — try light, moon, day, heart, tree…`; });
  genIn("Words", "🌸 Acrostic poem generator", [["word", "Word (one line per letter)", "OCEAN"]], (v) => {
    const lines = { A: "Always beginning again", B: "Brave in small ways", C: "Calm as morning light", D: "Daring to dream bigger", E: "Every day a new page", F: "Free as wind over fields", G: "Growing quietly strong", H: "Hope in every heartbeat", I: "Imagining brighter days", J: "Joy in simple things", K: "Kind to every stranger", L: "Light that never fades", M: "Memories made of gold", N: "Never giving up", O: "Open to wonder", P: "Patient as the seasons", Q: "Quiet strength within", R: "Rising after every fall", S: "Shining through the dark", T: "True to the heart", U: "Unstoppable spirit", V: "Vivid as a sunset", W: "Wild and free", X: "X marks the adventure", Y: "Young at heart forever", Z: "Zealous for life" };
    const w = (v.word || "NEXUS").toUpperCase().replace(/[^A-Z]/g, "").slice(0, 14);
    return w.split("").map((c) => `<b>${c}</b> — ${lines[c]}`).join("<br>"); }, "Write poem");
  gen("Words", "👤 Username idea generator", () => {
    const a = ["swift", "cosmic", "velvet", "turbo", "quiet", "golden", "pixel", "lunar", "brave", "mellow", "neon", "wild"];
    const n = ["falcon", "otter", "comet", "maple", "tiger", "echo", "voyager", "panda", "rocket", "willow", "fox", "wave"];
    return Array.from({ length: 8 }, () => esc(pick(a) + pick(n) + (Math.random() < .6 ? ri(2, 99) : ""))).join("<br>"); });
  gen("Words", "🏢 Business name generator", () => {
    const a = ["North", "Bright", "Blue", "Prime", "Ever", "Nova", "Apex", "Lumen", "Harbor", "Summit"];
    const n = ["Labs", "Studio", "Works", "Partners", "Collective", "Ventures", "Design", "Systems", "Media", "Group"];
    const s = ["", " & Co.", " LLC", " Inc.", " Global"];
    return Array.from({ length: 8 }, () => "<b>" + esc(pick(a) + " " + pick(n) + pick(s)) + "</b>").join("<br>"); });
  gen("Words", "🎸 Band name generator", () => {
    const a = ["Velvet", "Electric", "Midnight", "Paper", "Cosmic", "Broken", "Golden", "Static", "Wild", "Neon"];
    const n = ["Foxes", "Satellites", "Rivers", "Machines", "Gardens", "Echoes", "Wolves", "Mirrors", "Comets", "Hearts"];
    return Array.from({ length: 8 }, () => "🎸 <b>The " + esc(pick(a) + " " + pick(n)) + "</b>").join("<br>"); });
  gen("Words", "🐾 Pet name generator", () => {
    const names = ["Milo", "Luna", "Pepper", "Biscuit", "Ziggy", "Maple", "Oreo", "Clover", "Rocket", "Willow", "Mochi", "Banjo", "Pickle", "Nova", "Toffee", "Sprout"];
    return shuffle(names).slice(0, 8).map((n) => "🐾 " + n).join("<br>"); });
  gen("Words", "👶 Baby name ideas", () => {
    const groups = [["Classic", ["James", "Mary", "Robert", "Elizabeth", "William", "Margaret"]],
      ["Modern", ["Aria", "Ezra", "Mila", "Asher", "Nova", "Kai"]],
      ["Nature", ["Willow", "River", "Juniper", "Rowan", "Iris", "Forrest"]],
      ["Global", ["Aarav", "Yuki", "Mateo", "Zara", "Lars", "Amara"]]];
    return groups.map(([g, ns]) => `<b>${g}:</b> ${shuffle(ns).slice(0, 3).join(", ")}`).join("<br>"); });
  gen("Words", "👅 Tongue twister challenge", () => {
    const t = ["She sells seashells by the seashore.", "Peter Piper picked a peck of pickled peppers.", "Red lorry, yellow lorry.",
      "How much wood would a woodchuck chuck?", "Unique New York, unique New York.", "Toy boat, toy boat, toy boat.",
      "I scream, you scream, we all scream for ice cream.", "Fuzzy Wuzzy was a bear. Fuzzy Wuzzy had no hair."];
    return `<span class="city-big">${esc(pick(t))}</span><br>Say it 3 times fast without tripping!`; }, "New twister");
  text("Words", "🪜 Word ladder helper", "4-letter word, e.g. cold (finds one-letter neighbours)", (s) => {
    const bank = "cold cord card ward warm worm word work fork form farm harm hard hand land sand band bend lend send seed deed deep deer door down town gown gold hold fold sold bold ball call fall wall walk talk milk silk sick pick pack back bank rank tank thank think thing sing king ring wing wind wild mild mind find kind line fine fire five give live love move more core care dare date late gate game name same some come home hope rope rose nose note vote";
    const w = s.trim().toLowerCase(); if (w.length !== 4) return "Enter a 4-letter word.";
    const hits = bank.split(" ").filter((x) => x !== w && [...x].filter((c, i) => c !== w[i]).length === 1);
    return hits.length ? `One letter away from <b>${esc(w)}</b>:<br>${hits.map(esc).join(", ")}<br><span class="city-note">Chain them: cold → cord → card → ward → warm.</span>` : "No neighbours in the built-in bank — try cold, word, hand, king…"; });
  text("Words", "🔠 Letter frequency analyser", "Paste text to analyse…", (s) => {
    const counts = {}; let total = 0;
    for (const c of s.toLowerCase()) if (c >= "a" && c <= "z") { counts[c] = (counts[c] || 0) + 1; total++; }
    if (!total) return "Paste some text.";
    return Object.entries(counts).sort((a, b) => b[1] - a[1]).map(([c, n]) =>
      `${c.toUpperCase()} ${"█".repeat(Math.max(1, Math.round(n / total * 40)))} ${n} (${fmt(n / total * 100, 1)}%)`).join("<br>") +
      `<br><span class="city-note">${total} letters. In English, E is usually most common (~12%).</span>`; });

  /* ---------- Dev (14) ---------- */
  gen("Dev", "🆔 UUID v4 generator", () => Array.from({ length: 5 }, () =>
    "<code>" + ([1e7] + -1e3 + -4e3 + -8e3 + -1e11).replace(/[018]/g, (c) =>
      (c ^ crypto.getRandomValues(new Uint8Array(1))[0] & 15 >> c / 4).toString(16)) + "</code>").join("<br>"));
  ref("Dev", "🔍 Regex cheat sheet", [[".", "any character"], ["\\d / \\w / \\s", "digit / word char / whitespace"],
    ["^ $", "start / end of line"], ["* + ?", "0+, 1+, 0-or-1 of previous"], ["{2,4}", "between 2 and 4 repeats"],
    ["[abc] [^abc]", "one of / none of a,b,c"], ["(ab|cd)", "group: ab or cd"], ["\\b", "word boundary"],
    ["(?=…)", "lookahead"], ["a+?", "lazy (fewest) match"], ["[A-Z]", "capital letter range"], ["\\. \\*", "literal dot / star"]]);
  ref("Dev", "🌿 Git command reference", [["git status", "what changed"], ["git add .", "stage everything"],
    ["git commit -m \"msg\"", "save a snapshot"], ["git push / pull", "send / fetch commits"], ["git branch", "list branches"],
    ["git switch -c name", "new branch"], ["git merge name", "merge branch in"], ["git log --oneline", "compact history"],
    ["git diff", "unstaged changes"], ["git stash", "shelve work temporarily"], ["git restore file", "discard file changes"],
    ["git clone url", "copy a repo"]]);
  ref("Dev", "🐧 Linux command reference", [["ls -la", "list all files, detailed"], ["cd / pwd", "change / print directory"],
    ["mkdir -p a/b", "make nested folders"], ["cp -r a b", "copy folder"], ["mv a b", "move or rename"], ["rm -rf dir", "delete folder (careful!)"],
    ["grep -rn \"text\" .", "search text recursively"], ["find . -name \"*.js\"", "find files by name"], ["tail -f file", "follow a log live"],
    ["ps aux", "running processes"], ["df -h / du -sh *", "disk space / folder sizes"], ["curl -I url", "response headers only"]]);
  ref("Dev", "⌨ VS Code shortcut reference", [["Ctrl+P", "quick-open file"], ["Ctrl+Shift+P", "command palette"],
    ["Ctrl+`", "toggle terminal"], ["Ctrl+D", "select next same word"], ["Alt+↑/↓", "move line up/down"],
    ["Shift+Alt+F", "format document"], ["Ctrl+/", "toggle comment"], ["F2", "rename symbol"],
    ["Ctrl+Shift+F", "search whole project"], ["Ctrl+B", "toggle sidebar"], ["Alt+Click", "add extra cursor"]]);
  text("Dev", "🧬 Base64 encoder & decoder", "Text to encode — or paste Base64 to decode", (s) => {
    const t = s.trim(); if (!t) return "Type something.";
    if (/^[A-Za-z0-9+/=\s]+$/.test(t) && t.length % 4 === 0 && t.length > 7) {
      try { return `Decoded:<br><b>${esc(decodeURIComponent(escape(atob(t.replace(/\s/g, "")))))}</b>`; } catch {} }
    return `Base64:<br><code>${esc(btoa(unescape(encodeURIComponent(s))))}</code>`; });
  text("Dev", "🔡 Hex text converter", "Text — or hex like 48 65 6c 6c 6f", (s) => {
    const t = s.trim(); if (!t) return "Type something.";
    if (/^([0-9a-fA-F]{2}[\s,]*)+$/.test(t)) return `Decoded:<br><b>${esc(t.replace(/[\s,]/g, "").match(/../g).map((h) => String.fromCharCode(parseInt(h, 16))).join(""))}</b>`;
    return `Hex:<br><code>${[...s].map((c) => c.charCodeAt(0).toString(16).padStart(2, "0")).join(" ")}</code>`; });
  text("Dev", "🧩 JSON to TypeScript interface", "Paste a JSON object…", (s) => {
    const obj = JSON.parse(s);
    const typeOf = (v, name) => Array.isArray(v) ? (v.length ? typeOf(v[0], name) : "unknown") + "[]"
      : v === null ? "null" : typeof v === "object" ? "{\n" + Object.entries(v).map(([k, val]) => "  " + k + ": " + typeOf(val, k) + ";").join("\n") + "\n}" : typeof v;
    return `<code class="city-pre">interface Root ${esc(typeOf(obj, "Root"))}</code>`; });
  text("Dev", "📊 CSV column statistics", "Paste CSV with a header row…", (s) => {
    const lines = s.trim().split(/\n/).map((l) => l.split(",").map((c) => c.trim()));
    if (lines.length < 2) return "Need a header row plus data rows.";
    const head = lines[0], rows = lines.slice(1);
    return head.map((h, i) => { const nums = rows.map((r) => parseFloat(r[i])).filter(Number.isFinite);
      return nums.length ? `<b>${esc(h)}</b>: n=${nums.length} · sum ${fmt(nums.reduce((a, b) => a + b, 0))} · avg ${fmt(nums.reduce((a, b) => a + b, 0) / nums.length)} · min ${Math.min(...nums)} · max ${Math.max(...nums)}`
        : `<b>${esc(h)}</b>: ${new Set(rows.map((r) => r[i])).size} distinct text values`; }).join("<br>"); });
  genIn("Dev", "⏰ Cron schedule builder", [["min", "Minute (0-59 or *)", "0"], ["hour", "Hour (0-23 or *)", "9"], ["dom", "Day of month or *", "*"], ["mon", "Month or *", "*"], ["dow", "Day of week 0-6 or *", "1-5"]], (v) => {
    const days = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
    const when = v.dow === "*" ? "every day" : /^\d-\d$/.test(v.dow) ? days[v.dow[0]] + " to " + days[v.dow[2]] : days[Number(v.dow)] || v.dow;
    return `<code>${esc(v.min)} ${esc(v.hour)} ${esc(v.dom)} ${esc(v.mon)} ${esc(v.dow)}</code><br>Runs at minute ${esc(v.min)} of hour ${esc(v.hour)}, ${esc(when)}${v.dom !== "*" ? ", on day " + esc(v.dom) + " of the month" : ""}${v.mon !== "*" ? ", in month " + esc(v.mon) : ""}.`; }, "Build");
  genIn("Dev", "🏷 Semantic version bumper", [["ver", "Current version", "1.4.2"], ["kind", "Bump: major, minor or patch", "minor"]], (v) => {
    const m = /^v?(\d+)\.(\d+)\.(\d+)/.exec(v.ver.trim()); if (!m) throw new Error("Use a version like 1.4.2");
    let [a, b, c] = m.slice(1).map(Number); const k = v.kind.trim().toLowerCase();
    if (k === "major") { a++; b = 0; c = 0; } else if (k === "minor") { b++; c = 0; } else c++;
    return `Next version: <b>${a}.${b}.${c}</b> · tag <code>v${a}.${b}.${c}</code><br><span class="city-note">Major = breaking change, minor = new feature, patch = bug fix.</span>`; }, "Bump");
  text("Dev", "🧭 User-agent parser", "Paste a user-agent string (blank = yours)", (s) => {
    const ua = s.trim() || navigator.userAgent;
    const browser = /Edg\//.test(ua) ? "Edge" : /OPR\//.test(ua) ? "Opera" : /Chrome\//.test(ua) ? "Chrome" : /Firefox\//.test(ua) ? "Firefox" : /Safari\//.test(ua) ? "Safari" : "Unknown";
    const os = /Windows/.test(ua) ? "Windows" : /Android/.test(ua) ? "Android" : /iPhone|iPad/.test(ua) ? "iOS" : /Mac OS/.test(ua) ? "macOS" : /Linux/.test(ua) ? "Linux" : "Unknown";
    return `Browser: <b>${browser}</b> · OS: <b>${os}</b> · ${/Mobile/.test(ua) ? "Mobile 📱" : "Desktop 🖥"}<br><code class="city-pre">${esc(ua)}</code>`; });
  text("Dev", "🔐 Password strength meter", "Type a password to test (stays on this device)", (s) => {
    if (!s) return "Type a password — it never leaves this page.";
    let bits = 0; const pool = (/[a-z]/.test(s) ? 26 : 0) + (/[A-Z]/.test(s) ? 26 : 0) + (/\d/.test(s) ? 10 : 0) + (/[^A-Za-z0-9]/.test(s) ? 32 : 0);
    bits = pool ? s.length * Math.log2(pool) : 0;
    const label = bits < 40 ? "Weak 🔴" : bits < 60 ? "Fair 🟠" : bits < 80 ? "Strong 🟢" : "Excellent 💪";
    const years = 2 ** bits / 1e10 / 31557600;
    return `Strength: <b>${label}</b> · ≈${fmt(bits)} bits of entropy · length ${s.length}<br>Brute-force at 10 billion guesses/sec: ≈<b>${years < 1 ? fmt(years * 365, 1) + " days" : fmt(years) + " years"}</b><br><span class="city-note">Length beats symbols — a 4-word passphrase is hard to crack and easy to remember.</span>`; });
  genIn("Dev", "📄 Env file template builder", [["app", "App name", "my-app"], ["keys", "Variable names (comma separated)", "PORT, DATABASE_URL, API_KEY"]], (v) => {
    const keys = v.keys.split(",").map((k) => k.trim().toUpperCase().replace(/[^A-Z0-9_]/g, "_")).filter(Boolean);
    return `<code class="city-pre"># ${esc(v.app)} — copy to .env and fill values locally\n` +
      keys.map((k) => k + "=" + (k === "PORT" ? "3000" : k.includes("URL") ? "https://example.com" : "your-value-here")).join("\n") +
      `\n</code><span class="city-note">Never commit a filled .env to git — add it to .gitignore.</span>`; }, "Build template");

  /* ---------- Design (10) ---------- */
  T("Design", "🎨 Colour palette from a base colour", () => {
    const b = panel("🎨 Colour palette from a base colour", `<div class="city-row"><input id="cCol" type="color" value="#3b82f6">
      <label>Harmony</label><select id="cMode"><option>analogous</option><option>complementary</option><option>triadic</option><option>shades</option></select></div>
      <div class="city-out"></div>`);
    const run = () => { const hex = $c("#cCol", b).value, mode = $c("#cMode", b).value;
      const [r, g, bl] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
      const mx = Math.max(r, g, bl), mn = Math.min(r, g, bl); let h = 0; const l = (mx + mn) / 2, d = mx - mn;
      const s = d ? d / (1 - Math.abs(2 * l - 1)) : 0;
      if (d) h = 60 * ((mx === r ? ((g - bl) / d) % 6 : mx === g ? (bl - r) / d + 2 : (r - g) / d + 4));
      if (h < 0) h += 360;
      const sw = (hh, ss, ll) => `<span class="city-swatch" style="background:hsl(${((hh % 360) + 360) % 360},${Math.round(ss * 100)}%,${Math.round(ll * 100)}%)" title="hsl(${Math.round(((hh % 360) + 360) % 360)},${Math.round(ss * 100)}%,${Math.round(ll * 100)}%)"></span>`;
      const sets = { analogous: [-40, -20, 0, 20, 40].map((o) => sw(h + o, s, l)),
        complementary: [0, 180].flatMap((o) => [0.35, 0.5, 0.65].map((ll) => sw(h + o, s, ll))),
        triadic: [0, 120, 240].flatMap((o) => [0.4, 0.6].map((ll) => sw(h + o, s, ll))),
        shades: [0.15, 0.3, 0.45, 0.6, 0.75, 0.9].map((ll) => sw(h, s, ll)) };
      out(b, sets[mode].join("") + `<br>Base ${esc(hex)} · hue ${Math.round(h)}° — hover a swatch for its HSL value.`); };
    $$c("input,select", b).forEach((i) => i.addEventListener("input", run)); run();
  });
  T("Design", "👁 Colour-vision simulator", () => {
    const sample = ["#e53935", "#fb8c00", "#fdd835", "#43a047", "#1e88e5", "#8e24aa"];
    const mats = { "Normal vision": null,
      "Protanopia (no red)": [0.567, 0.433, 0, 0.558, 0.442, 0, 0, 0.242, 0.758],
      "Deuteranopia (no green)": [0.625, 0.375, 0, 0.7, 0.3, 0, 0, 0.3, 0.7],
      "Tritanopia (no blue)": [0.95, 0.05, 0, 0, 0.433, 0.567, 0, 0.475, 0.525] };
    const apply = (hex, m) => { if (!m) return hex; const [r, g, bl] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
      const ch = (i) => Math.round(Math.min(255, m[i] * r + m[i + 1] * g + m[i + 2] * bl)).toString(16).padStart(2, "0");
      return "#" + ch(0) + ch(3) + ch(6); };
    const b = panel("👁 Colour-vision simulator", `<div class="city-out">` +
      Object.entries(mats).map(([name, m]) => `<p>${esc(name)}<br>` +
        sample.map((c) => `<span class="city-swatch" style="background:${apply(c, m)}"></span>`).join("") + "</p>").join("") +
      `<p class="city-note">If red/green swatches look alike in row 2–3, don't rely on colour alone in your design — add labels or icons.</p></div>`);
    return b;
  });
  calc("Design", "🖼 Aspect ratio calculator", [["w", "Width", 1920], ["h", "Height", 1080], ["newW", "New width (optional)", 1280]], (v) => {
    const g = gcd(Math.round(v.w), Math.round(v.h)) || 1;
    return `Ratio <b>${Math.round(v.w) / g}:${Math.round(v.h) / g}</b> (${fmt(v.w / v.h, 3)}:1)<br>At width ${fmt(v.newW)} → height <b>${fmt(v.newW * v.h / v.w, 1)}</b> · megapixels ${fmt(v.w * v.h / 1e6, 2)}`; });
  calc("Design", "🐚 Golden ratio layout calculator", [["total", "Total width (px)", 1200]], (v) => {
    const big = v.total / 1.618, small = v.total - big;
    return `φ split of ${fmt(v.total)}px: main <b>${fmt(big, 1)}px</b> · sidebar <b>${fmt(small, 1)}px</b><br>Font scale from 16px: ${[16, 16 * 1.618, 16 * 1.618 ** 2, 16 * 1.618 ** 3].map((x) => fmt(x, 1) + "px").join(" → ")}`; });
  gen("Design", "🔡 Typography pairing suggester", () => {
    const pairs = [["Playfair Display", "Source Sans", "elegant editorial"], ["Montserrat", "Merriweather", "bold + readable"],
      ["Space Grotesk", "Inter", "modern tech"], ["Libre Baskerville", "Libre Franklin", "classic newspaper"],
      ["Poppins", "Nunito", "friendly rounded"], ["Oswald", "Roboto", "strong headlines"], ["Lora", "Karla", "warm bookish"]];
    const [h, body, vibe] = pick(pairs);
    return `<span style="font-size:1.6em"><b>${esc(h)}</b></span> for headings<br>${esc(body)} for body text<br><span class="city-note">Vibe: ${esc(vibe)}. Both are free on Google Fonts.</span>`; });
  genIn("Design", "▦ SVG pattern generator", [["kind", "Pattern: dots, grid, diagonal or crosses", "dots"], ["col", "Colour (hex)", "#3b82f6"], ["size", "Tile size px", "24", "number"]], (v) => {
    const s = Math.max(8, parseInt(v.size) || 24), c = /^#[0-9a-f]{6}$/i.test(v.col) ? v.col : "#3b82f6";
    const inner = { dots: `<circle cx="${s / 2}" cy="${s / 2}" r="${s / 6}" fill="${c}"/>`,
      grid: `<path d="M${s} 0H0V${s}" fill="none" stroke="${c}"/>`,
      diagonal: `<path d="M0 ${s}L${s} 0" stroke="${c}" stroke-width="2"/>`,
      crosses: `<path d="M${s / 2} ${s / 4}V${3 * s / 4}M${s / 4} ${s / 2}H${3 * s / 4}" stroke="${c}" stroke-width="2"/>` }[v.kind.trim().toLowerCase()] || "";
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${s}" height="${s}">${inner}</svg>`;
    return `<div style="height:90px;border-radius:8px;background-image:url('data:image/svg+xml,${encodeURIComponent(svg)}')"></div><code class="city-pre">${esc(svg)}</code>`; }, "Generate pattern");
  T("Design", "🔄 CSS transform playground", () => {
    const b = panel("🔄 CSS transform playground", [["rot", "Rotate °", -180, 180, 12], ["scale", "Scale %", 30, 200, 100], ["skew", "Skew °", -45, 45, 0]]
      .map(([id, lab, mn, mx, val]) => `<div class="city-row"><label>${lab}</label><input id="c_${id}" type="range" min="${mn}" max="${mx}" value="${val}"></div>`).join("") +
      `<div class="city-stage"><div id="cBox" class="city-demo-box">Nexus</div></div><div class="city-out"></div>`);
    const run = () => { const r = $c("#c_rot", b).value, s = $c("#c_scale", b).value / 100, k = $c("#c_skew", b).value;
      const css = `transform: rotate(${r}deg) scale(${s}) skewX(${k}deg);`;
      $c("#cBox", b).style.transform = css.slice(11, -1); out(b, `<code>${esc(css)}</code>`); };
    $$c("input", b).forEach((i) => i.addEventListener("input", run)); run();
  });
  T("Design", "🎚 CSS filter playground", () => {
    const b = panel("🎚 CSS filter playground", [["blur", "Blur px", 0, 10, 0], ["bright", "Brightness %", 40, 180, 100], ["sat", "Saturation %", 0, 250, 100], ["hue", "Hue rotate °", 0, 360, 0]]
      .map(([id, lab, mn, mx, val]) => `<div class="city-row"><label>${lab}</label><input id="c_${id}" type="range" min="${mn}" max="${mx}" value="${val}"></div>`).join("") +
      `<div class="city-stage"><div id="cBox" class="city-demo-box city-demo-grad">🌈 Nexus</div></div><div class="city-out"></div>`);
    const run = () => { const css = `filter: blur(${$c("#c_blur", b).value}px) brightness(${$c("#c_bright", b).value}%) saturate(${$c("#c_sat", b).value}%) hue-rotate(${$c("#c_hue", b).value}deg);`;
      $c("#cBox", b).style.filter = css.slice(8, -1); out(b, `<code>${esc(css)}</code>`); };
    $$c("input", b).forEach((i) => i.addEventListener("input", run)); run();
  });
  calc("Design", "📦 Box model visualiser", [["w", "Content width px", 200], ["pad", "Padding px (each side)", 16], ["bord", "Border px", 2], ["marg", "Margin px", 24]], (v) =>
    `<div style="background:#f59e0b33;padding:${Math.min(40, v.marg)}px;display:inline-block"><div style="border:${Math.min(12, v.bord)}px solid #f59e0b;background:#3b82f633;padding:${Math.min(40, v.pad)}px"><div style="background:#3b82f6;color:#fff;padding:8px;width:${Math.min(260, v.w)}px;text-align:center">content ${fmt(v.w)}px</div></div></div>` +
    `<br>Total footprint width = <b>${fmt(v.w + 2 * (v.pad + v.bord + v.marg))}px</b> (margin ${fmt(v.marg)} + border ${fmt(v.bord)} + padding ${fmt(v.pad)} each side)<br><span class="city-note">With box-sizing: border-box, width includes padding + border.</span>`);
  calc("Design", "🖨 Print size & DPI calculator", [["px", "Image width (pixels)", 3000], ["dpi", "Print DPI", 300]], (v) =>
    `Print width at ${fmt(v.dpi)} DPI: <b>${fmt(v.px / v.dpi, 2)} inches</b> (${fmt(v.px / v.dpi * 2.54, 1)} cm)<br>For a 10-inch print you need <b>${fmt(10 * v.dpi)} px</b>. <span class="city-note">300 DPI = photo quality, 150 = acceptable, 72 = screen.</span>`);

  /* ---------- Music (8) ---------- */
  const NOTES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
  genIn("Music", "🎼 Chord finder", [["root", "Root note (C, D, F#, Bb…)", "G"], ["kind", "Type: major, minor, 7, maj7, min7, dim, aug, sus4", "major"]], (v) => {
    const norm = (n) => ({ DB: "C#", EB: "D#", GB: "F#", AB: "G#", BB: "A#" }[n.toUpperCase()] || n.toUpperCase());
    const root = NOTES.indexOf(norm(v.root.trim())); if (root < 0) throw new Error("Root must be a note like C, F# or Bb.");
    const shapes = { major: [0, 4, 7], minor: [0, 3, 7], "7": [0, 4, 7, 10], maj7: [0, 4, 7, 11], min7: [0, 3, 7, 10], dim: [0, 3, 6], aug: [0, 4, 8], sus4: [0, 5, 7] };
    const steps = shapes[v.kind.trim().toLowerCase()] || shapes.major;
    const notes = steps.map((s) => NOTES[(root + s) % 12]);
    return `<b>${esc(NOTES[root])} ${esc(v.kind)}</b> = ${notes.join(" – ")}<br><span class="city-note">Intervals: ${steps.join(", ")} semitones from the root.</span>`; }, "Find chord");
  genIn("Music", "🎵 Scale explorer", [["root", "Root note", "A"], ["kind", "Scale: major, minor, pentatonic, blues, dorian", "minor"]], (v) => {
    const norm = (n) => ({ DB: "C#", EB: "D#", GB: "F#", AB: "G#", BB: "A#" }[n.toUpperCase()] || n.toUpperCase());
    const root = NOTES.indexOf(norm(v.root.trim())); if (root < 0) throw new Error("Root must be a note like A or F#.");
    const shapes = { major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10], pentatonic: [0, 3, 5, 7, 10], blues: [0, 3, 5, 6, 7, 10], dorian: [0, 2, 3, 5, 7, 9, 10] };
    const steps = shapes[v.kind.trim().toLowerCase()] || shapes.major;
    return `<b>${esc(NOTES[root])} ${esc(v.kind)}</b>: ${steps.map((s) => NOTES[(root + s) % 12]).join(" · ")} · ${esc(NOTES[root])}`; }, "Show scale");
  T("Music", "🥁 Tap tempo BPM finder", () => {
    let taps = [];
    const b = panel("🥁 Tap tempo BPM finder", `<div class="city-big" id="cBpm">Tap the button in time</div>
      <div class="city-row"><button class="btn city-tap" id="cTap" type="button">TAP</button>
      <button class="btn ghost" id="cReset" type="button">Reset</button></div><div class="city-out"></div>`);
    $c("#cTap", b).onclick = () => { const now = performance.now(); taps = taps.filter((t) => now - t < 4000); taps.push(now); tone(660, .08);
      if (taps.length > 1) { const bpm = 60000 / ((taps[taps.length - 1] - taps[0]) / (taps.length - 1));
        $c("#cBpm", b).textContent = Math.round(bpm) + " BPM";
        out(b, `${taps.length} taps · ${bpm < 70 ? "slow ballad 🐢" : bpm < 110 ? "mid-tempo 🚶" : bpm < 140 ? "upbeat 🏃" : "fast! ⚡"}`); } };
    $c("#cReset", b).onclick = () => { taps = []; $c("#cBpm", b).textContent = "Tap the button in time"; out(b, ""); };
  });
  calc("Music", "🔊 Note frequency calculator", [["midi", "MIDI note number (69 = A4)", 69]], (v) => {
    const f = 440 * 2 ** ((v.midi - 69) / 12), name = NOTES[((Math.round(v.midi) % 12) + 12) % 12] + (Math.floor(v.midi / 12) - 1);
    return `MIDI ${fmt(v.midi)} = <b>${name}</b> at <b>${fmt(f, 2)} Hz</b><br>Octave up ${fmt(f * 2, 1)} Hz · octave down ${fmt(f / 2, 1)} Hz · wavelength in air ${fmt(343 / f, 2)} m`; });
  T("Music", "🎸 Guitar tuner tones", () => {
    const strings = [["E2", 82.41], ["A2", 110], ["D3", 146.83], ["G3", 196], ["B3", 246.94], ["E4", 329.63]];
    const b = panel("🎸 Guitar tuner tones", `<div class="city-row">` +
      strings.map(([n, f]) => `<button class="btn ghost" data-f="${f}" type="button">${n}<br><small>${f} Hz</small></button>`).join("") +
      `</div><div class="city-out">Tap a string, tune until your string matches the tone. Standard tuning E-A-D-G-B-e.</div>`);
    $$c("[data-f]", b).forEach((btn) => btn.onclick = () => tone(Number(btn.dataset.f), 1.6, "triangle"));
  });
  T("Music", "🎧 Rhythm pattern generator", () => {
    const b = panel("🎧 Rhythm pattern generator", `<div class="city-row"><button class="btn" id="cGen" type="button">New pattern</button>
      <button class="btn ghost" id="cPlay" type="button">▶ Play</button></div><div class="city-out" id="cPat"></div>`);
    let pattern = [];
    const genPat = () => { pattern = Array.from({ length: 16 }, (_, i) => i % 4 === 0 ? "kick" : Math.random() < 0.35 ? pick(["hat", "snare", "hat"]) : "");
      $c("#cPat", b).innerHTML = pattern.map((p, i) => `<span class="city-step ${p ? "on" : ""}" data-i="${i}">${p === "kick" ? "●" : p === "snare" ? "◆" : p === "hat" ? "·" : "–"}</span>`).join("") +
        `<br><span class="city-note">● kick ◆ snare · hat — 16 steps, one bar of 4/4.</span>`; };
    $c("#cGen", b).onclick = genPat; genPat();
    $c("#cPlay", b).onclick = () => { pattern.forEach((p, i) => { if (!p) return;
      setTimeout(() => { tone(p === "kick" ? 90 : p === "snare" ? 320 : 8000, p === "hat" ? .05 : .18, p === "kick" ? "sine" : "square");
        const el = $c(`[data-i="${i}"]`, b); if (el) { el.classList.add("playing"); setTimeout(() => el.classList.remove("playing"), 140); } }, i * 150); }); };
  });
  genIn("Music", "🎤 Song structure builder", [["title", "Song title", "Midnight City"], ["mood", "Mood: upbeat, chill or epic", "upbeat"]], (v) => {
    const plans = { upbeat: ["Intro (4 bars)", "Verse 1", "Pre-chorus", "Chorus 🎉", "Verse 2", "Chorus", "Bridge (strip back)", "Final chorus ×2", "Outro"],
      chill: ["Ambient intro", "Verse 1", "Chorus (soft)", "Verse 2", "Instrumental break", "Chorus", "Fade outro"],
      epic: ["Orchestral intro", "Verse 1 (quiet)", "Build", "Chorus (full band)", "Verse 2", "Chorus", "Breakdown", "Key-change final chorus", "Grand outro"] };
    const plan = plans[v.mood.trim().toLowerCase()] || plans.upbeat;
    return `<b>“${esc(v.title)}”</b> (${esc(v.mood)})<ol>` + plan.map((s) => `<li>${esc(s)}</li>`).join("") + "</ol>"; }, "Build structure");
  T("Music", "👂 Interval ear trainer", () => {
    const intervals = [[2, "Major 2nd"], [3, "Minor 3rd"], [4, "Major 3rd"], [5, "Perfect 4th"], [7, "Perfect 5th"], [9, "Major 6th"], [12, "Octave"]];
    let answer = null, score = 0, rounds = 0;
    const b = panel("👂 Interval ear trainer", `<div class="city-row"><button class="btn" id="cPlay" type="button">▶ Play two notes</button></div>
      <div class="city-row" id="cOpts"></div><div class="city-out">Listen, then pick the interval. Score is kept while this panel is open.</div>`);
    $c("#cOpts", b).innerHTML = intervals.map(([s, n]) => `<button class="btn ghost" data-s="${s}" type="button">${n}</button>`).join("");
    $c("#cPlay", b).onclick = () => { const base = pick([261.63, 293.66, 329.63, 349.23]); answer = pick(intervals)[0];
      tone(base, .5); setTimeout(() => tone(base * 2 ** (answer / 12), .6), 550); };
    $$c("#cOpts button", b).forEach((btn) => btn.onclick = () => { if (answer === null) { out(b, "Press play first 🎧"); return; }
      rounds++; const ok = Number(btn.dataset.s) === answer; if (ok) score++;
      out(b, `${ok ? "✅ Correct!" : "❌ It was a " + intervals.find((i) => i[0] === answer)[1] + "."} Score <b>${score}/${rounds}</b> — press play for the next one.`);
      answer = null; });
  });

  /* ---------- Games (12) ---------- */
  T("Games", "⭕ Tic-tac-toe vs computer", () => {
    let board, over;
    const b = panel("⭕ Tic-tac-toe vs computer", `<div class="city-grid3" id="cBoard"></div>
      <div class="city-row"><button class="btn" id="cReset" type="button">New game</button></div><div class="city-out"></div>`);
    const wins = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
    const winner = (bd) => { for (const [x, y, z] of wins) if (bd[x] && bd[x] === bd[y] && bd[y] === bd[z]) return bd[x]; return bd.every(Boolean) ? "draw" : null; };
    const render = () => { $c("#cBoard", b).innerHTML = board.map((c, i) =>
      `<button class="city-cell" data-i="${i}" type="button">${c === "X" ? "❌" : c === "O" ? "⭕" : ""}</button>`).join("");
      $$c(".city-cell", b).forEach((cell) => cell.onclick = () => move(Number(cell.dataset.i))); };
    const move = (i) => { if (over || board[i]) return; board[i] = "X";
      let w = winner(board);
      if (!w) { const empty = board.map((c, j) => c ? -1 : j).filter((j) => j >= 0);
        const find = (mark) => empty.find((j) => { board[j] = mark; const r = winner(board) === mark; board[j] = ""; return r; });
        board[find("O") ?? find("X") ?? (board[4] ? pick(empty) : 4)] = "O"; w = winner(board); }
      render();
      if (w) { over = true; out(b, w === "draw" ? "🤝 Draw!" : w === "X" ? "🎉 You win!" : "🤖 Computer wins — rematch?"); } };
    const reset = () => { board = Array(9).fill(""); over = false; render(); out(b, "You are ❌ — tap a square."); };
    $c("#cReset", b).onclick = reset; reset();
  });
  T("Games", "🎩 Hangman word game", () => {
    const words = ["elephant", "guitar", "rainbow", "computer", "dolphin", "mountain", "library", "penguin", "treasure", "volcano", "astronaut", "chocolate"];
    let word, guessed, wrong;
    const b = panel("🎩 Hangman word game", `<div class="city-big" id="cWord"></div><div class="city-row" id="cLetters"></div>
      <div class="city-row"><button class="btn" id="cReset" type="button">New word</button></div><div class="city-out"></div>`);
    const render = () => { $c("#cWord", b).textContent = [...word].map((c) => guessed.has(c) ? c.toUpperCase() : "_").join(" ");
      $c("#cLetters", b).innerHTML = "abcdefghijklmnopqrstuvwxyz".split("").map((c) =>
        `<button class="btn ghost city-letter" data-c="${c}" type="button" ${guessed.has(c) ? "disabled" : ""}>${c}</button>`).join("");
      $$c(".city-letter", b).forEach((btn) => btn.onclick = () => guess(btn.dataset.c));
      out(b, `${"🎈".repeat(Math.max(0, 6 - wrong))} ${6 - wrong} wrong guesses left`); };
    const guess = (c) => { if (guessed.has(c)) return; guessed.add(c); if (!word.includes(c)) wrong++;
      render();
      if ([...word].every((x) => guessed.has(x))) out(b, `🎉 You got it: <b>${esc(word)}</b> with ${wrong} wrong guess(es)!`);
      else if (wrong >= 6) out(b, `💀 Out of guesses — the word was <b>${esc(word)}</b>.`); };
    const reset = () => { word = pick(words); guessed = new Set(); wrong = 0; render(); };
    $c("#cReset", b).onclick = reset; reset();
  });
  T("Games", "🐹 Whack-a-mole", () => {
    let score = 0, left = 0, mole = -1, timer = null, mover = null;
    const b = panel("🐹 Whack-a-mole", `<div class="city-grid3" id="cBoard"></div>
      <div class="city-row"><button class="btn" id="cStart" type="button">Start 30s</button></div>
      <div class="city-out">Whack the mole when it pops up. Best score saved on this device.</div>`);
    const render = () => { $c("#cBoard", b).innerHTML = Array.from({ length: 9 }, (_, i) =>
      `<button class="city-cell" data-i="${i}" type="button">${i === mole ? "🐹" : "🕳"}</button>`).join("");
      $$c(".city-cell", b).forEach((cell) => cell.onclick = () => { if (Number(cell.dataset.i) === mole && left > 0) { score++; mole = -1; render(); } }); };
    render();
    $c("#cStart", b).onclick = () => { score = 0; left = 30; clearInterval(timer); clearInterval(mover);
      mover = setInterval(() => { if (!$c("#cBoard", b)?.isConnected) { clearInterval(mover); return; } mole = ri(0, 8); render(); }, 750);
      timer = setInterval(() => { if (!$c("#cBoard", b)?.isConnected) { clearInterval(timer); return; }
        out(b, `Score <b>${score}</b> · ${--left}s left`);
        if (left <= 0) { clearInterval(timer); clearInterval(mover); mole = -1; render();
          const best = Math.max(score, store("mole-best", 0)); setStore("mole-best", best);
          out(b, `⏰ Time! Score <b>${score}</b> · best <b>${best}</b>`); } }, 1000); };
  });
  T("Games", "🔔 Simon memory tones", () => {
    const pads = [["🔴", 329.63], ["🟢", 261.63], ["🔵", 392], ["🟡", 440]];
    let seq = [], at = 0, accepting = false;
    const b = panel("🔔 Simon memory tones", `<div class="city-grid2" id="cPads">` +
      pads.map(([e], i) => `<button class="city-pad" data-i="${i}" type="button">${e}</button>`).join("") +
      `</div><div class="city-row"><button class="btn" id="cStart" type="button">Start</button></div>
       <div class="city-out">Watch the sequence, then repeat it. It grows by one each round.</div>`);
    const flash = (i) => { const el = $c(`[data-i="${i}"]`, b); tone(pads[i][1], .35);
      if (el) { el.classList.add("lit"); setTimeout(() => el.classList.remove("lit"), 320); } };
    const playSeq = () => { accepting = false; at = 0;
      seq.forEach((p, i) => setTimeout(() => flash(p), 500 + i * 550));
      setTimeout(() => { accepting = true; out(b, `Your turn — repeat ${seq.length} tone(s).`); }, 500 + seq.length * 550); };
    $c("#cStart", b).onclick = () => { seq = [ri(0, 3)]; out(b, "Round 1…"); playSeq(); };
    $$c(".city-pad", b).forEach((pad) => pad.onclick = () => { const i = Number(pad.dataset.i); flash(i);
      if (!accepting) return;
      if (i !== seq[at]) { accepting = false; out(b, `❌ Wrong tone — you reached round <b>${seq.length}</b>. Press start to retry.`); return; }
      if (++at === seq.length) { accepting = false; seq.push(ri(0, 3)); out(b, `✅ Round ${seq.length - 1} done! Watch round ${seq.length}…`);
        setTimeout(playSeq, 900); } });
  });
  T("Games", "🔮 Number guessing game", () => {
    let target = ri(1, 100), tries = 0;
    const b = panel("🔮 Number guessing game", `<div class="city-row"><input id="cGuess" type="number" min="1" max="100" placeholder="1–100">
      <button class="btn" id="cGo" type="button">Guess</button><button class="btn ghost" id="cReset" type="button">New game</button></div>
      <div class="city-out">I'm thinking of a number from 1 to 100…</div>`);
    const guess = () => { const g = parseInt($c("#cGuess", b).value); if (!g) return; tries++;
      if (g === target) { const best = Math.min(tries, store("guess-best", 99)); setStore("guess-best", best);
        out(b, `🎉 Correct — <b>${target}</b> in ${tries} guess(es)! Best: ${best}.`); }
      else out(b, `${g < target ? "⬆ Higher" : "⬇ Lower"} than ${g} · ${tries} guess(es) so far`); };
    $c("#cGo", b).onclick = guess;
    $c("#cGuess", b).addEventListener("keydown", (e) => { if (e.key === "Enter") guess(); });
    $c("#cReset", b).onclick = () => { target = ri(1, 100); tries = 0; out(b, "New number picked — 1 to 100. Go!"); };
  });
  T("Games", "🦎 Rock paper scissors lizard Spock", () => {
    const beats = { rock: ["scissors", "lizard"], paper: ["rock", "spock"], scissors: ["paper", "lizard"], lizard: ["spock", "paper"], spock: ["scissors", "rock"] };
    const icons = { rock: "🪨", paper: "📄", scissors: "✂", lizard: "🦎", spock: "🖖" };
    let wins = 0, losses = 0, draws = 0;
    const b = panel("🦎 Rock paper scissors lizard Spock", `<div class="city-row">` +
      Object.keys(icons).map((k) => `<button class="btn ghost city-choice" data-k="${k}" type="button">${icons[k]} ${k}</button>`).join("") +
      `</div><div class="city-out">Rock crushes scissors & lizard · paper covers rock, disproves Spock · scissors cut paper, decapitate lizard · lizard eats paper, poisons Spock · Spock smashes scissors, vaporises rock.</div>`);
    $$c(".city-choice", b).forEach((btn) => btn.onclick = () => { const mine = btn.dataset.k, cpu = pick(Object.keys(icons));
      const result = mine === cpu ? (draws++, "🤝 Draw") : beats[mine].includes(cpu) ? (wins++, "🎉 You win") : (losses++, "🤖 Computer wins");
      out(b, `You ${icons[mine]} vs computer ${icons[cpu]} — <b>${result}</b><br>Won ${wins} · lost ${losses} · drawn ${draws}`); });
  });
  T("Games", "🎲 Dice roller & totals", () => {
    const b = panel("🎲 Dice roller & totals", `<div class="city-row"><label>Dice</label><input id="cN" type="number" value="2" min="1" max="10">
      <label>Sides</label><select id="cSides"><option>6</option><option>4</option><option>8</option><option>10</option><option>12</option><option>20</option><option>100</option></select>
      <button class="btn" id="cRoll" type="button">Roll</button></div><div class="city-out">Pick dice and roll.</div>`);
    let rolls = 0;
    $c("#cRoll", b).onclick = () => { const n = Math.min(10, Math.max(1, parseInt($c("#cN", b).value) || 1)), sides = Number($c("#cSides", b).value);
      const faces = ["⚀", "⚁", "⚂", "⚃", "⚄", "⚅"], dice = Array.from({ length: n }, () => ri(1, sides)); rolls++;
      out(b, `<span class="city-big">${dice.map((d) => sides === 6 ? faces[d - 1] : "[" + d + "]").join(" ")}</span><br>Total <b>${dice.reduce((a, x) => a + x, 0)}</b> · average ${fmt(dice.reduce((a, x) => a + x, 0) / n, 1)} · roll #${rolls}`); };
  });
  T("Games", "🪙 Coin flip streaks", () => {
    let stats = store("coin", { heads: 0, tails: 0, streak: 0, last: "" });
    const b = panel("🪙 Coin flip streaks", `<div class="city-big" id="cCoin">🪙</div>
      <div class="city-row"><button class="btn" id="cFlip" type="button">Flip</button>
      <button class="btn ghost" id="cFlip10" type="button">Flip ×10</button></div><div class="city-out"></div>`);
    const show = () => out(b, `Heads <b>${stats.heads}</b> · tails <b>${stats.tails}</b> · current streak <b>${stats.streak} ${esc(stats.last)}</b>`);
    const flip = () => { const r = Math.random() < 0.5 ? "heads" : "tails"; stats[r]++;
      stats.streak = stats.last === r ? stats.streak + 1 : 1; stats.last = r; setStore("coin", stats);
      $c("#cCoin", b).textContent = r === "heads" ? "😀 Heads" : "🦅 Tails"; show(); };
    $c("#cFlip", b).onclick = flip;
    $c("#cFlip10", b).onclick = () => { for (let i = 0; i < 10; i++) flip(); };
    show();
  });
  T("Games", "🧩 Maze generator & solver", () => {
    const N = 15; let walls, path = new Set();
    const b = panel("🧩 Maze generator & solver", `<div class="city-maze" id="cMaze"></div>
      <div class="city-row"><button class="btn" id="cNew" type="button">New maze</button>
      <button class="btn ghost" id="cSolve" type="button">Show solution</button></div>
      <div class="city-out">Get from 🟢 top-left to 🏁 bottom-right.</div>`);
    const genMaze = () => { walls = Array.from({ length: N * N }, () => [1, 1, 1, 1]); path = new Set();
      const seen = new Set([0]), stack = [0];
      while (stack.length) { const cur = stack[stack.length - 1], x = cur % N, y = Math.floor(cur / N);
        const opts = [[x, y - 1, 0, 2], [x + 1, y, 1, 3], [x, y + 1, 2, 0], [x - 1, y, 3, 1]]
          .filter(([nx, ny]) => nx >= 0 && ny >= 0 && nx < N && ny < N && !seen.has(ny * N + nx));
        if (!opts.length) { stack.pop(); continue; }
        const [nx, ny, dir, back] = pick(opts); walls[cur][dir] = 0; walls[ny * N + nx][back] = 0;
        seen.add(ny * N + nx); stack.push(ny * N + nx); }
      render(); };
    const render = () => { $c("#cMaze", b).innerHTML = walls.map((w, i) =>
      `<span class="city-maze-cell ${path.has(i) ? "path" : ""}" style="border-top:${w[0] ? 2 : 0}px solid currentColor;border-right:${w[1] ? 2 : 0}px solid currentColor;border-bottom:${w[2] ? 2 : 0}px solid currentColor;border-left:${w[3] ? 2 : 0}px solid currentColor">${i === 0 ? "🟢" : i === N * N - 1 ? "🏁" : ""}</span>`).join(""); };
    $c("#cNew", b).onclick = genMaze;
    $c("#cSolve", b).onclick = () => { const prev = new Map([[0, -1]]), queue = [0];
      while (queue.length) { const cur = queue.shift(); if (cur === N * N - 1) break;
        const x = cur % N, y = Math.floor(cur / N);
        [[x, y - 1, 0], [x + 1, y, 1], [x, y + 1, 2], [x - 1, y, 3]].forEach(([nx, ny, dir]) => {
          const ni = ny * N + nx;
          if (nx >= 0 && ny >= 0 && nx < N && ny < N && !walls[cur][dir] && !prev.has(ni)) { prev.set(ni, cur); queue.push(ni); } }); }
      path = new Set(); let cur = N * N - 1;
      while (cur !== -1 && cur !== undefined) { path.add(cur); cur = prev.get(cur); }
      render(); out(b, `Solution path: <b>${path.size} cells</b>.`); };
    genMaze();
  });
  T("Games", "💡 Lights Out puzzle", () => {
    let grid, moves;
    const b = panel("💡 Lights Out puzzle", `<div class="city-grid5" id="cBoard"></div>
      <div class="city-row"><button class="btn" id="cReset" type="button">New puzzle</button></div>
      <div class="city-out">Tap a light to toggle it and its neighbours. Turn them all off!</div>`);
    const toggle = (g, i) => { const x = i % 5, y = Math.floor(i / 5);
      [[x, y], [x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]].forEach(([nx, ny]) => {
        if (nx >= 0 && ny >= 0 && nx < 5 && ny < 5) g[ny * 5 + nx] = !g[ny * 5 + nx]; }); };
    const render = () => { $c("#cBoard", b).innerHTML = grid.map((on, i) =>
      `<button class="city-cell ${on ? "lit-cell" : ""}" data-i="${i}" type="button">${on ? "💡" : "·"}</button>`).join("");
      $$c(".city-cell", b).forEach((cell) => cell.onclick = () => { toggle(grid, Number(cell.dataset.i)); moves++; render();
        out(b, grid.some(Boolean) ? `${grid.filter(Boolean).length} lights on · ${moves} moves` : `🎉 All off in <b>${moves} moves</b>!`); }); };
    const reset = () => { grid = Array(25).fill(false); moves = 0;
      for (let i = 0; i < 8; i++) toggle(grid, ri(0, 24)); render(); out(b, "Turn them all off!"); };
    $c("#cReset", b).onclick = reset; reset();
  });
  T("Games", "🔢 Sliding tile puzzle", () => {
    let tiles, moves;
    const b = panel("🔢 Sliding tile puzzle", `<div class="city-grid3" id="cBoard"></div>
      <div class="city-row"><button class="btn" id="cReset" type="button">Shuffle</button></div>
      <div class="city-out">Slide tiles into order 1–8, blank bottom-right.</div>`);
    const render = () => { $c("#cBoard", b).innerHTML = tiles.map((t, i) =>
      `<button class="city-cell" data-i="${i}" type="button">${t || ""}</button>`).join("");
      $$c(".city-cell", b).forEach((cell) => cell.onclick = () => { const i = Number(cell.dataset.i), blank = tiles.indexOf(0);
        if (Math.abs(i % 3 - blank % 3) + Math.abs(Math.floor(i / 3) - Math.floor(blank / 3)) !== 1) return;
        [tiles[i], tiles[blank]] = [tiles[blank], tiles[i]]; moves++; render();
        out(b, tiles.join() === "1,2,3,4,5,6,7,8,0" ? `🎉 Solved in <b>${moves} moves</b>!` : `${moves} moves`); }); };
    const reset = () => { tiles = [1, 2, 3, 4, 5, 6, 7, 8, 0]; moves = 0;
      for (let s = 0; s < 80; s++) { const blank = tiles.indexOf(0), x = blank % 3, y = Math.floor(blank / 3);
        const opts = [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]].filter(([nx, ny]) => nx >= 0 && ny >= 0 && nx < 3 && ny < 3);
        const [nx, ny] = pick(opts), ni = ny * 3 + nx; [tiles[blank], tiles[ni]] = [tiles[ni], tiles[blank]]; }
      render(); out(b, "Slide tiles into order 1–8."); };
    $c("#cReset", b).onclick = reset; reset();
  });
  T("Games", "🌈 Stroop colour test game", () => {
    const colours = [["RED", "#e53935"], ["GREEN", "#43a047"], ["BLUE", "#1e88e5"], ["YELLOW", "#c9a227"], ["PURPLE", "#8e24aa"]];
    let score = 0, left = 0, answer = null, timer = null;
    const b = panel("🌈 Stroop colour test game", `<div class="city-big" id="cWord">Press start</div>
      <div class="city-row" id="cOpts"></div>
      <div class="city-row"><button class="btn" id="cStart" type="button">Start 30s</button></div>
      <div class="city-out">Tap the <b>ink colour</b>, not the word. Your brain will fight you!</div>`);
    const next = () => { const [word] = pick(colours); const [inkName, inkHex] = pick(colours); answer = inkName;
      const el = $c("#cWord", b); el.textContent = word; el.style.color = inkHex; };
    $c("#cOpts", b).innerHTML = colours.map(([n]) => `<button class="btn ghost" data-n="${n}" type="button">${n}</button>`).join("");
    $$c("#cOpts button", b).forEach((btn) => btn.onclick = () => { if (!left) return;
      if (btn.dataset.n === answer) score++; else score = Math.max(0, score - 1);
      out(b, `Score <b>${score}</b> · ${left}s left`); next(); });
    $c("#cStart", b).onclick = () => { score = 0; left = 30; clearInterval(timer); next();
      timer = setInterval(() => { if (!$c("#cWord", b)?.isConnected) { clearInterval(timer); return; }
        if (--left <= 0) { clearInterval(timer); $c("#cWord", b).textContent = "⏰";
          const best = Math.max(score, store("stroop-best", 0)); setStore("stroop-best", best);
          out(b, `Final score <b>${score}</b> · best <b>${best}</b>`); }
        else out(b, `Score <b>${score}</b> · ${left}s left`); }, 1000); };
  });

  /* ---------- Life (10) ---------- */
  dateList("Life", "🎂 Birthday & anniversary tracker", "birthdays", "Person / occasion", "yearly");
  genIn("Life", "🎁 Gift idea generator", [["who", "For: partner, parent, friend, kid or colleague", "friend"], ["budget", "Budget $", "50", "number"]], (v) => {
    const ideas = { partner: ["Experience day together", "Photo book of memories", "Their favourite meal, cooked by you", "Concert tickets"],
      parent: ["Framed family photo", "Garden plant with a note", "Book by a favourite author", "Homemade hamper"],
      friend: ["Board game", "Novelty mug", "Playlist + snacks box", "Escape-room voucher"],
      kid: ["LEGO-style building set", "Science experiment kit", "Story book collection", "Art supplies case"],
      colleague: ["Desk plant", "Quality notebook", "Coffee gift card", "Fun desk toy"] };
    const list2 = ideas[v.who.trim().toLowerCase()] || ideas.friend, budget = parseFloat(v.budget) || 50;
    return shuffle(list2).slice(0, 3).map((i) => `🎁 ${esc(i)} <span class="city-note">(fits ~$${fmt(budget)} with a card)</span>`).join("<br>"); }, "Get ideas");
  genIn("Life", "🧹 Chore rota builder", [["people", "People (comma separated)", "Alex, Sam, Jordan"], ["chores", "Chores (comma separated)", "Dishes, Bathroom, Floors, Bins"]], (v) => {
    const people = v.people.split(",").map((s) => s.trim()).filter(Boolean), chores = v.chores.split(",").map((s) => s.trim()).filter(Boolean);
    if (!people.length || !chores.length) return "Add people and chores.";
    const days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
    return "<table class='city-table'>" + days.map((d, di) => `<tr><td><b>${d}</b></td><td>` +
      chores.map((c, ci) => esc(c) + ": " + esc(people[(di + ci) % people.length])).join(" · ") + "</td></tr>").join("") +
      "</table>Rotates daily so nobody is stuck with the bathroom forever."; }, "Build rota");
  gen("Life", "🏠 Cleaning schedule planner", () => {
    const plan = [["Daily", "Dishes, wipe counters, 10-min tidy"], ["Mon", "Bathroom surfaces"],
      ["Tue", "Vacuum main rooms"], ["Wed", "Kitchen deep-clean one zone"], ["Thu", "Dust + mirrors"],
      ["Fri", "Floors mop"], ["Sat", "Laundry + change sheets"], ["Monthly", "Fridge, oven, windows, declutter one drawer"]];
    return "<table class='city-table'>" + plan.map(([d, t]) => `<tr><td><b>${d}</b></td><td>${t}</td></tr>`).join("") + "</table>"; }, "Show plan");
  T("Life", "📦 30-day declutter challenge", () => {
    let done = store("declutter", []);
    const b = panel("📦 30-day declutter challenge", `<div class="city-grid5" id="cDays"></div><div class="city-out"></div>
      <p class="city-note">Day N = remove N items (donate, recycle, bin). Progress saved on this device.</p>`);
    const render = () => { $c("#cDays", b).innerHTML = Array.from({ length: 30 }, (_, i) =>
      `<button class="city-cell ${done.includes(i + 1) ? "lit-cell" : ""}" data-d="${i + 1}" type="button">${done.includes(i + 1) ? "✅" : i + 1}</button>`).join("");
      $$c("[data-d]", b).forEach((cell) => cell.onclick = () => { const d = Number(cell.dataset.d);
        done = done.includes(d) ? done.filter((x) => x !== d) : [...done, d]; setStore("declutter", done); render(); });
      const items = done.reduce((a, x) => a + x, 0);
      out(b, `<b>${done.length}/30 days</b> · ${items} items cleared${done.length === 30 ? " — challenge complete! 🏆" : ""}`); };
    render();
  });
  gen("Life", "📓 Journal prompt generator", () => {
    const p = ["What made you smile today, and why?", "Describe a small win from this week.", "What would you tell yourself one year ago?",
      "Name three things your body did for you today.", "What are you avoiding, and what is the smallest first step?",
      "Write about a place where you feel calm.", "What did you learn from a recent mistake?",
      "If money were no object for one day, what would you do?", "Who influenced you most, and how?",
      "What does a good ordinary day look like for you?"];
    return `<span class="city-big">${esc(pick(p))}</span>`; }, "New prompt");
  list("Life", "🪣 Bucket list tracker", "bucket-list", "Dream to add, e.g. See the northern lights");
  T("Life", "⏳ Time capsule note", () => {
    const saved = store("capsule", null);
    const b = panel("⏳ Time capsule note", saved
      ? `<div class="city-out">${Date.now() >= saved.unlock
          ? "🎉 Unlocked!<br><b>" + esc(saved.text) + "</b>"
          : `🔒 Sealed until <b>${new Date(saved.unlock).toDateString()}</b> (${Math.ceil((saved.unlock - Date.now()) / 864e5)} day(s) to go).`}</div>
         <div class="city-row"><button class="btn ghost" id="cClear" type="button">Delete capsule</button></div>`
      : `<div class="city-row"><textarea id="cText" rows="4" placeholder="Dear future me…"></textarea></div>
         <div class="city-row"><label>Unlock date</label><input id="cDate" type="date">
         <button class="btn" id="cSeal" type="button">Seal it</button></div><div class="city-out"></div>`);
    const seal = $c("#cSeal", b);
    if (seal) seal.onclick = () => { const text2 = $c("#cText", b).value.trim(), date = $c("#cDate", b).value;
      if (!text2 || !date) { out(b, "Write a note and pick an unlock date."); return; }
      setStore("capsule", { text: text2, unlock: new Date(date + "T00:00:00").getTime() });
      out(b, `🔒 Sealed until <b>${esc(date)}</b>. Reopen this tool then to read it.`); };
    const clear = $c("#cClear", b);
    if (clear) clear.onclick = () => { setStore("capsule", null); out(b, "Capsule deleted."); };
  });
  genIn("Life", "👥 Team splitter & shuffler", [["names", "Names (comma separated)", "Alex, Sam, Jordan, Priya, Lee, Noor"], ["teams", "Number of teams", "2", "number"]], (v) => {
    const names = shuffle(v.names.split(",").map((s) => s.trim()).filter(Boolean));
    const n = Math.min(names.length || 1, Math.max(1, parseInt(v.teams) || 2));
    const teams = Array.from({ length: n }, () => []);
    names.forEach((name, i) => teams[i % n].push(name));
    return teams.map((t, i) => `<b>Team ${i + 1}:</b> ${t.map(esc).join(", ")}`).join("<br>"); }, "Split teams");
  calc("Life", "💼 Meeting cost calculator", [["people", "People in the meeting", 6], ["rate", "Average hourly cost each", 60], ["mins", "Duration (minutes)", 60]], (v) =>
    `This meeting costs <b>${money(v.people * v.rate * v.mins / 60)}</b> (${money(v.people * v.rate / 60)} per minute).<br>Weekly for a year: <b>${money(v.people * v.rate * v.mins / 60 * 52)}</b> — could it be an email? 📧`);

  /* ---------- Travel (8) ---------- */
  T("Travel", "🌍 Time-zone meeting planner", () => {
    const zones = ["America/New_York", "America/Chicago", "America/Los_Angeles", "Europe/London", "Europe/Paris", "Asia/Dubai", "Asia/Kolkata", "Asia/Singapore", "Asia/Tokyo", "Australia/Sydney"];
    const opts = (sel) => zones.map((z) => `<option ${z === sel ? "selected" : ""}>${z}</option>`).join("");
    const b = panel("🌍 Time-zone meeting planner", `<div class="city-row"><label>Your zone</label><select id="cFrom">${opts(Intl.DateTimeFormat().resolvedOptions().timeZone)}</select></div>
      <div class="city-row"><label>Their zone</label><select id="cTo">${opts("Asia/Kolkata")}</select></div>
      <div class="city-row"><label>Date & time (yours)</label><input id="cWhen" type="datetime-local"></div><div class="city-out"></div>`);
    const run = () => { const val = $c("#cWhen", b).value; if (!val) { out(b, "Pick a date and time."); return; }
      const base = new Date(val);
      const show = (z) => new Intl.DateTimeFormat("en-GB", { timeZone: z, weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hour12: false }).format(base);
      out(b, `You (${esc($c("#cFrom", b).value)}): <b>${esc(show($c("#cFrom", b).value))}</b><br>Them (${esc($c("#cTo", b).value)}): <b>${esc(show($c("#cTo", b).value))}</b><br><span class="city-note">Shown for the same instant; check the date — it may be the next day for them.</span>`); };
    $$c("select,input", b).forEach((i) => i.addEventListener("input", run));
    const now = new Date(); now.setMinutes(0, 0, 0);
    $c("#cWhen", b).value = now.toISOString().slice(0, 16); run();
  });
  calc("Travel", "✈ Flight duration & jet-lag planner", [["hrs", "Flight hours", 9], ["shift", "Time zones crossed", 6]], (v) =>
    `Flight ${fmt(v.hrs)}h across ${fmt(v.shift)} zones.<br>Jet-lag recovery ≈ <b>${fmt(Math.ceil(Math.abs(v.shift) * 0.75))} day(s)</b> (roughly 1 day per 1–1.5 zones).<br>Tips: shift sleep 1h/day toward destination time before you go, get daylight on arrival, nap max 30 min. ☀`);
  calc("Travel", "🛣 Road-trip fuel stops planner", [["km", "Trip distance (km)", 900], ["range", "Car range per tank (km)", 550], ["price", "Fuel price per litre", 1.6], ["use", "Consumption L/100km", 7]], (v) => {
    const litres = v.km * v.use / 100;
    return `Fuel needed ≈ <b>${fmt(litres, 1)} L</b> costing <b>${money(litres * v.price)}</b><br>Refuel stops: <b>${Math.max(0, Math.ceil(v.km / v.range) - 1)}</b> (start full, range ${fmt(v.range)} km) · driving at 90 km/h ≈ ${fmt(v.km / 90, 1)}h plus stops.`; });
  ref("Travel", "💱 Tipping by country reference", [["USA", "15–20% restaurants, $1–2/drink at bars"], ["Canada", "15–20%"],
    ["UK", "10–12.5%, often added as service charge"], ["France / Italy / Spain", "Rounding up or 5–10% for great service"],
    ["Germany", "5–10%, hand cash to server"], ["Japan", "No tipping — can cause confusion"], ["Australia / NZ", "Not expected; 10% for great service"],
    ["India", "5–10% if no service charge"], ["UAE", "10–15%"], ["Brazil", "10% often added (serviço)"]]);
  calc("Travel", "🧳 Travel budget splitter", [["total", "Total trip budget", 2000], ["days", "Trip days", 7], ["people", "Travellers", 2]], (v) => {
    const per = v.total / Math.max(1, v.people), day = per / Math.max(1, v.days);
    return `Per person <b>${money(per)}</b> · per person per day <b>${money(day)}</b><br>Suggested split of daily: stay 40% ${money(day * .4)} · food 30% ${money(day * .3)} · activities 20% ${money(day * .2)} · transport/misc 10% ${money(day * .1)}`; });
  ref("Travel", "🛫 Airport code lookup", [["JFK", "New York"], ["LAX", "Los Angeles"], ["ORD", "Chicago"], ["LHR", "London Heathrow"],
    ["CDG", "Paris"], ["FRA", "Frankfurt"], ["DXB", "Dubai"], ["DEL", "Delhi"], ["BOM", "Mumbai"], ["BLR", "Bengaluru"],
    ["SIN", "Singapore"], ["HND", "Tokyo Haneda"], ["SYD", "Sydney"], ["YYZ", "Toronto"], ["GRU", "São Paulo"], ["JNB", "Johannesburg"]]);
  conv("Travel", "🚀 Speed unit converter", { "km/h": 1, "mph": 1.609344, "m/s": 3.6, "knots": 1.852, "Mach (sea level)": 1225.08 }, "Mach 1 ≈ 1,225 km/h at sea level.");
  calc("Travel", "🧭 Compass direction finder", [["deg", "Bearing (degrees)", 135]], (v) => {
    const winds = ["N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE", "S", "SSW", "SW", "WSW", "W", "WNW", "NW", "NNW"];
    const d = ((v.deg % 360) + 360) % 360;
    return `${fmt(d)}° = <b>${winds[Math.round(d / 22.5) % 16]}</b> · opposite direction ${fmt((d + 180) % 360)}° (${winds[Math.round(((d + 180) % 360) / 22.5) % 16]})`; });

  /* ---------- Food (8) ---------- */
  ref("Food", "🌡 Cooking temperatures & doneness", [["Chicken (safe)", "74°C / 165°F"], ["Beef rare", "52°C / 125°F"],
    ["Beef medium", "63°C / 145°F"], ["Beef well done", "71°C+ / 160°F+"], ["Pork (safe)", "63°C / 145°F + rest"],
    ["Fish", "63°C / 145°F, flakes easily"], ["Bread baked", "93°C / 200°F inside"], ["Caramel (hard crack)", "149°C / 300°F"],
    ["Fridge", "≤4°C / 40°F"], ["Freezer", "−18°C / 0°F"], ["Oven 180°C fan", "≈200°C / 400°F conventional"]]);
  ref("Food", "🥄 Baking substitution finder", [["1 egg", "1 tbsp ground flax + 3 tbsp water, rest 5 min"],
    ["Buttermilk 1 cup", "1 cup milk + 1 tbsp lemon juice, rest 10 min"], ["Butter 1 cup", "¾ cup oil (in cakes)"],
    ["Baking powder 1 tsp", "¼ tsp baking soda + ½ tsp cream of tartar"], ["Cornstarch 1 tbsp", "2 tbsp flour"],
    ["Brown sugar 1 cup", "1 cup white sugar + 1 tbsp molasses"], ["Honey 1 cup", "¾ cup sugar + ¼ cup liquid"],
    ["Sour cream 1 cup", "1 cup Greek yoghurt"], ["Cake flour 1 cup", "1 cup plain flour minus 2 tbsp + 2 tbsp cornstarch"]]);
  genIn("Food", "🥣 Cups to grams converter", [["ing", "Ingredient: flour, sugar, butter, rice, oats, cocoa, honey, milk", "flour"], ["cups", "Cups", "2", "number"]], (v) => {
    const per = { flour: 120, sugar: 200, butter: 227, rice: 185, oats: 90, cocoa: 100, honey: 340, milk: 240 };
    const g = per[v.ing.trim().toLowerCase()]; if (!g) throw new Error("Pick one of: " + Object.keys(per).join(", "));
    const cups = parseFloat(v.cups) || 0;
    return `<b>${fmt(cups)} cup(s) ${esc(v.ing)} ≈ ${fmt(cups * g)} g</b> (${g} g per cup)<br>1 tbsp ≈ ${fmt(g / 16)} g · 1 tsp ≈ ${fmt(g / 48, 1)} g`; }, "Convert");
  calc("Food", "🔥 Calorie burn by activity", [["kg", "Weight (kg)", 70], ["mins", "Minutes", 30], ["met", "Intensity MET: walk 3.5, cycle 8, run 10, swim 8", 8]], (v) =>
    `Calories burned ≈ <b>${fmt(v.met * v.kg * v.mins / 60)} kcal</b><br><span class="city-note">MET × kg × hours. Walking 3.5 · cycling 8 · running 10 · swimming 8 · yoga 2.5.</span>`);
  calc("Food", "☕ Coffee brew ratio calculator", [["water", "Water (ml)", 500], ["ratio", "Ratio 1 : X (15 strong – 18 mild)", 16]], (v) =>
    `Coffee needed: <b>${fmt(v.water / v.ratio, 1)} g</b> for ${fmt(v.water)} ml at 1:${fmt(v.ratio)}<br>≈ ${fmt(v.water / v.ratio / 7, 1)} level tablespoons. Bloom with 2× coffee weight in water for 30s. ☕`);
  calc("Food", "🍕 Pizza dough calculator", [["balls", "Dough balls", 2], ["each", "Grams per ball", 250], ["hyd", "Hydration %", 65], ["salt", "Salt %", 2.5]], (v) => {
    const total = v.balls * v.each, flour = total / (1 + v.hyd / 100 + v.salt / 100 + 0.005);
    return `Flour <b>${fmt(flour)} g</b> · water <b>${fmt(flour * v.hyd / 100)} g</b> · salt <b>${fmt(flour * v.salt / 100, 1)} g</b> · instant yeast <b>${fmt(flour * 0.005, 1)} g</b><br>Mix, rest 30 min, knead, rise 1–2h (or cold-proof 24h for flavour).`; });
  calc("Food", "🍖 BBQ & roast timing planner", [["kg", "Meat weight (kg)", 2], ["per", "Minutes per kg at your temp", 45]], (v) => {
    const mins = v.kg * v.per;
    return `Cook ≈ <b>${Math.floor(mins / 60)}h ${Math.round(mins % 60)}m</b> + rest ${fmt(Math.max(15, v.kg * 10))} min tented in foil.<br><span class="city-note">Guides: roast beef 45 min/kg at 180°C, whole chicken 45 min/kg, pork shoulder low-and-slow 90+ min/kg. Always check internal temperature.</span>`; });
  list("Food", "🥫 Pantry inventory tracker", "pantry", "Item + amount, e.g. Rice 2kg");

  /* ---------- Home (7) ---------- */
  calc("Home", "🎨 Paint coverage calculator", [["area", "Wall area (m²)", 40], ["coats", "Coats", 2], ["cover", "Coverage m² per litre", 10]], (v) =>
    `Paint needed: <b>${fmt(v.area * v.coats / v.cover, 1)} litres</b> (${fmt(v.area)} m² × ${fmt(v.coats)} coats ÷ ${fmt(v.cover)} m²/L)<br>Add 10% for touch-ups: buy <b>${fmt(v.area * v.coats / v.cover * 1.1, 1)} L</b>.`);
  calc("Home", "🧱 Tile & flooring estimator", [["area", "Floor area (m²)", 12], ["tile", "Tile size (cm, square)", 30], ["waste", "Waste %", 10], ["perBox", "Tiles per box", 10]], (v) => {
    const tileArea = (v.tile / 100) ** 2, tiles = Math.ceil(v.area * (1 + v.waste / 100) / tileArea);
    return `Tiles needed: <b>${tiles}</b> (incl. ${fmt(v.waste)}% waste) = <b>${Math.ceil(tiles / Math.max(1, v.perBox))} boxes</b> of ${fmt(v.perBox)}.<br>Grout + adhesive: roughly 1 bag each per 10 m² — check the pack.`;
  });
  calc("Home", "🖼 Wallpaper roll estimator", [["perim", "Room perimeter (m)", 14], ["height", "Wall height (m)", 2.4], ["rollW", "Roll width (m)", 0.53], ["rollL", "Roll length (m)", 10]], (v) => {
    const strips = Math.ceil(v.perim / v.rollW), perRoll = Math.floor(v.rollL / v.height);
    return `Strips needed: <b>${strips}</b> · strips per roll: ${perRoll}<br>Rolls to buy: <b>${Math.ceil(strips / Math.max(1, perRoll))}</b> (+1 spare for pattern matching).`;
  });
  calc("Home", "💡 Electricity cost calculator", [["watts", "Appliance watts", 2000], ["hrs", "Hours per day", 1], ["rate", "Price per kWh", 0.3]], (v) => {
    const kwhDay = v.watts / 1000 * v.hrs;
    return `Uses <b>${fmt(kwhDay, 2)} kWh/day</b><br>Cost: <b>${money(kwhDay * v.rate)}/day</b> · ${money(kwhDay * v.rate * 30)}/month · ${money(kwhDay * v.rate * 365)}/year`;
  });
  calc("Home", "☀ Solar panel estimator", [["kwh", "Monthly electricity use (kWh)", 600], ["sun", "Peak sun hours/day", 4.5], ["panel", "Panel watts each", 400]], (v) => {
    const kwNeeded = v.kwh / 30 / v.sun / 0.8, panels = Math.ceil(kwNeeded * 1000 / v.panel);
    return `System size ≈ <b>${fmt(kwNeeded, 1)} kW</b> → about <b>${panels} × ${fmt(v.panel)}W panels</b> (≈${fmt(panels * 2)} m² of roof).<br><span class="city-note">Rough estimate incl. 20% system losses; get a site survey for a real quote.</span>`;
  });
  calc("Home", "🌱 Garden spacing & seed planner", [["len", "Bed length (m)", 3], ["wid", "Bed width (m)", 1.2], ["space", "Plant spacing (cm)", 30]], (v) => {
    const cols = Math.floor(v.len * 100 / v.space), rows = Math.floor(v.wid * 100 / v.space);
    return `Grid ${cols} × ${rows} = <b>${cols * rows} plants</b> at ${fmt(v.space)} cm spacing.<br><span class="city-note">Spacing guides: lettuce 20 cm, carrots 5 cm, tomatoes 60 cm, courgette 90 cm.</span>`;
  });
  calc("Home", "📦 Moving box estimator", [["rooms", "Rooms to pack", 4], ["people", "People", 2]], (v) => {
    const boxes = Math.round(v.rooms * 10 + v.people * 4);
    return `Estimate <b>${boxes} boxes</b>: ~${Math.round(boxes * .5)} medium, ${Math.round(boxes * .3)} small (books/heavy), ${Math.round(boxes * .2)} large (light/bulky).<br>Plus ${fmt(v.rooms * 2)} rolls of tape and marker pens per room. Label every box with room + contents! 🏷`;
  });

  /* ---------- Reference (6) ---------- */
  ref("Reference", "🌐 Country facts reference", [["India", "New Delhi · rupee (₹) · Hindi, English"], ["USA", "Washington DC · dollar ($) · English"],
    ["UK", "London · pound (£) · English"], ["Japan", "Tokyo · yen (¥) · Japanese"], ["France", "Paris · euro (€) · French"],
    ["Germany", "Berlin · euro (€) · German"], ["Brazil", "Brasília · real (R$) · Portuguese"], ["Australia", "Canberra · dollar (A$) · English"],
    ["Canada", "Ottawa · dollar (C$) · English, French"], ["Egypt", "Cairo · pound (E£) · Arabic"], ["South Korea", "Seoul · won (₩) · Korean"],
    ["Mexico", "Mexico City · peso ($) · Spanish"], ["Nigeria", "Abuja · naira (₦) · English"], ["Indonesia", "Jakarta · rupiah (Rp) · Indonesian"]]);
  ref("Reference", "📏 SI units & prefixes reference", [["kilo- k", "×1,000"], ["mega- M", "×1,000,000"], ["giga- G", "×1,000,000,000"],
    ["milli- m", "÷1,000"], ["micro- µ", "÷1,000,000"], ["nano- n", "÷1,000,000,000"], ["metre m", "length"], ["kilogram kg", "mass"],
    ["second s", "time"], ["ampere A", "electric current"], ["kelvin K", "temperature"], ["newton N", "force = kg·m/s²"],
    ["joule J", "energy"], ["watt W", "power = J/s"], ["hertz Hz", "frequency"], ["pascal Pa", "pressure"]]);
  ref("Reference", "🏛 Greek alphabet reference", [["Α α Alpha", "angles, alpha particles"], ["Β β Beta", "beta version, coefficients"],
    ["Γ γ Gamma", "gamma rays"], ["Δ δ Delta", "change / difference"], ["Ε ε Epsilon", "small quantity"], ["Θ θ Theta", "angles"],
    ["Λ λ Lambda", "wavelength"], ["Μ μ Mu", "micro- prefix, mean"], ["Π π Pi", "3.14159…"], ["Σ σ Sigma", "sum (Σ), std dev (σ)"],
    ["Φ φ Phi", "golden ratio 1.618"], ["Ω ω Omega", "ohms (Ω), angular velocity (ω)"]]);
  text("Reference", "⠿ Braille alphabet translator", "Type text to see Braille patterns…", (s) => {
    const map = { a: "⠁", b: "⠃", c: "⠉", d: "⠙", e: "⠑", f: "⠋", g: "⠛", h: "⠓", i: "⠊", j: "⠚", k: "⠅", l: "⠇", m: "⠍", n: "⠝", o: "⠕", p: "⠏", q: "⠟", r: "⠗", s: "⠎", t: "⠞", u: "⠥", v: "⠧", w: "⠺", x: "⠭", y: "⠽", z: "⠵", " ": "⠀" };
    if (!s.trim()) return "Type some text.";
    return `<span class="city-big">${esc([...s.toLowerCase()].map((c) => map[c] || c).join(""))}</span><br>${esc(s)}`; });
  ref("Reference", "🚨 Emergency numbers by country", [["USA / Canada", "911"], ["UK / Ireland", "999 (112 also works)"],
    ["EU most countries", "112"], ["India", "112"], ["Australia", "000"], ["New Zealand", "111"], ["Japan", "110 police · 119 fire/ambulance"],
    ["China", "110 police · 120 ambulance · 119 fire"], ["Brazil", "190 police · 192 ambulance"], ["South Africa", "10111 police · 10177 ambulance"],
    ["UAE", "999"], ["Singapore", "999 police · 995 ambulance"]]);
  ref("Reference", "📄 Paper sizes reference", [["A0", "841 × 1189 mm"], ["A1", "594 × 841 mm"], ["A2", "420 × 594 mm"],
    ["A3", "297 × 420 mm"], ["A4", "210 × 297 mm"], ["A5", "148 × 210 mm"], ["A6", "105 × 148 mm"],
    ["US Letter", "216 × 279 mm (8.5 × 11 in)"], ["US Legal", "216 × 356 mm"], ["Tabloid", "279 × 432 mm (11 × 17 in)"],
    ["Note", "Each A-size is half the previous; ratio always 1:√2"]]);

  /* ---------- hub, toolbar, shortcuts, export ---------- */
  function openHub() {
    const cats = [...new Set(TOOLS.map((t) => t.cat))];
    const b = panel("🏙 Nexus City — 149 more updates", `
      <input id="cityQ" placeholder="Search 149 City tools…" style="width:100%">
      <div class="city-chips"><button class="btn ghost city-chip on" data-cat="" type="button">All</button>
      ${cats.map((c) => `<button class="btn ghost city-chip" data-cat="${esc(c)}" type="button">${esc(c)}</button>`).join("")}</div>
      <div id="cityGrid"></div>`);
    let cat = "";
    const render = () => { const q = $c("#cityQ", b).value.toLowerCase();
      const shown = TOOLS.filter((t) => (!cat || t.cat === cat) && (!q || t.label.toLowerCase().includes(q) || t.cat.toLowerCase().includes(q)));
      $c("#cityGrid", b).innerHTML = cats.filter((c) => shown.some((t) => t.cat === c)).map((c) =>
        `<h4 class="city-cat">${esc(c)}</h4><div class="city-grid">` +
        shown.filter((t) => t.cat === c).map((t) => `<button class="city-tool" data-label="${esc(t.label)}" type="button">${esc(t.label)}</button>`).join("") +
        "</div>").join("") || "<p>No City tools match.</p>"; };
    $c("#cityQ", b).addEventListener("input", render);
    $$c(".city-chip", b).forEach((chip) => chip.onclick = () => { cat = chip.dataset.cat;
      $$c(".city-chip", b).forEach((x) => x.classList.toggle("on", x === chip)); render(); });
    $c("#cityGrid", b).addEventListener("click", (e) => { const btn = e.target.closest("[data-label]"); if (!btn) return;
      const tool = TOOLS.find((t) => t.label === btn.dataset.label); if (tool) tool.fn(); });
    render();
    setTimeout(() => $c("#cityQ", b)?.focus(), 30);
  }

  const labels = TOOLS.map((t) => t.label);
  console.assert(TOOLS.length === 149, "Nexus City must have exactly 149 tools, found " + TOOLS.length);
  console.assert(new Set(labels).size === labels.length, "Nexus City labels must be unique");
  window.NexusCity = { count: TOOLS.length, labels, open: openHub, tools: TOOLS };

  if (window.Mega && typeof Mega.registerCommand === "function") {
    Mega.registerCommand("🏙 Nexus City hub (149 more updates)", openHub);
    TOOLS.forEach((t) => Mega.registerCommand(t.label, t.fn));
  }
  document.addEventListener("keydown", (e) => {
    const k = (e.key || "").toLowerCase();
    if ((e.ctrlKey || e.metaKey) && e.shiftKey && k === "c") { e.preventDefault(); openHub(); }
    else if (!window.Mega && (e.ctrlKey || e.metaKey) && k === "k") { e.preventDefault(); openHub(); }
    else if (e.key === "Escape" && overlay) closePanel();
  });

  let tries = 0;
  (function injectButton() {
    if (document.getElementById("cityBtn")) return;
    const toolbar = $c(".nx-toolbar");
    if (toolbar) { const btn = document.createElement("button");
      btn.type = "button"; btn.className = "g-btn"; btn.id = "cityBtn"; btn.textContent = "🏙 City";
      btn.title = "Nexus City — 149 more tools (Ctrl+Shift+C)"; btn.onclick = openHub;
      toolbar.appendChild(btn); return; }
    if (++tries < 12) { setTimeout(injectButton, 500); return; }
    const fab = document.createElement("button");
    fab.type = "button"; fab.className = "city-fab"; fab.id = "cityBtn"; fab.textContent = "🏙 City";
    fab.title = "Nexus City — 149 more tools (Ctrl+Shift+C)"; fab.onclick = openHub;
    document.body.appendChild(fab);
  })();
})();
