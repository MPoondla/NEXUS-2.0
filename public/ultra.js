"use strict";
/* Ultra update: 50 new tools behind ✨ Ultra hub. Plain JS, local only. */
(function () {
  const $u = (s, r) => (r || document).querySelector(s);
  const esc = (s) => String(s ?? "").replace(/[&<>\"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const store = (k, f) => { try { const v = JSON.parse(localStorage.getItem("ultra-" + k) || "null"); return v ?? f; } catch { return f; } };
  const setStore = (k, v) => { try { localStorage.setItem("ultra-" + k, JSON.stringify(v)); } catch {} };
  const num = (el, d) => { const v = parseFloat(el && el.value); return Number.isFinite(v) ? v : (d || 0); };
  const money = (n) => "$" + n.toLocaleString(undefined, { maximumFractionDigits: 2, minimumFractionDigits: 2 });
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const shuffle = (a) => a.map((x) => [Math.random(), x]).sort((p, q) => p[0] - q[0]).map((p) => p[1]);
  let audioCtx = null;
  const ac = () => (audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)());
  function tone(freq, dur, type, gain) {
    const c = ac(), o = c.createOscillator(), g = c.createGain();
    o.type = type || "sine"; o.frequency.value = freq;
    g.gain.setValueAtTime(gain || 0.15, c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + (dur || 0.4));
    o.connect(g).connect(c.destination); o.start(); o.stop(c.currentTime + (dur || 0.4));
  }
  function copyText(t) { navigator.clipboard?.writeText(t); if (window.Mega) Mega.toast("Copied"); }
  function panel(title, html) {
    if (window.Mega && Mega.modal) return Mega.modal(title, html);
    alert(title); return document.body;
  }
  const out = (b, html) => { const o = $u(".ultra-out", b); if (o) o.innerHTML = html; };
  const TOOLS = [];
  const tool = (cat, label, fn) => TOOLS.push({ cat, label, fn });

  /* ---------- Wellness & life ---------- */
  tool("Wellness & life", "🫁 Breathing exercise", () => {
    const b = panel("🫁 Breathing exercise", `<div class="ultra-breath" id="uBreath">Ready</div>
      <div class="ultra-row"><select id="uBreathMode"><option value="4,4,4,4">Box 4-4-4-4</option><option value="4,7,8,0">4-7-8 sleep</option><option value="5,0,5,0">Calm 5-5</option></select>
      <button class="btn" id="uBreathGo">Start</button><button class="btn ghost" id="uBreathStop">Stop</button></div><div class="ultra-out">Follow the circle. Breathe in as it grows.</div>`);
    let timer = null, running = false;
    const stop = () => { running = false; clearTimeout(timer); const el = $u("#uBreath", b); if (el) { el.textContent = "Ready"; el.style.transform = "scale(1)"; } };
    $u("#uBreathStop", b).onclick = stop;
    $u("#uBreathGo", b).onclick = () => {
      stop(); running = true;
      const [i, h, e, r] = $u("#uBreathMode", b).value.split(",").map(Number);
      const el = $u("#uBreath", b);
      const phase = (label, secs, scale, next) => { if (!running) return; el.textContent = label; el.style.transitionDuration = secs + "s"; el.style.transform = `scale(${scale})`; timer = setTimeout(next, secs * 1000); };
      const cycle = () => phase("Breathe in", i, 1.45, () => phase("Hold", Math.max(h, 0.01), 1.45, () => phase("Breathe out", e, 1, () => phase("Rest", Math.max(r, 0.01), 1, cycle))));
      cycle();
    };
  });
  tool("Wellness & life", "💧 Water tracker", () => {
    const today = new Date().toISOString().slice(0, 10);
    let data = store("water", {}); if (data.date !== today) data = { date: today, cups: 0, goal: data.goal || 8 };
    const b = panel("💧 Water tracker", `<div class="ultra-big" id="uWaterN"></div>
      <div class="ultra-row"><button class="btn" id="uWaterAdd">+ 1 glass</button><button class="btn ghost" id="uWaterSub">− 1</button>
      <label>Goal <input id="uWaterGoal" type="number" min="1" max="30" value="${data.goal}" style="width:70px"></label></div><div class="ultra-out" id="uWaterMsg"></div>`);
    const render = () => { $u("#uWaterN", b).textContent = "💧".repeat(Math.min(data.cups, 16)) + ` ${data.cups}/${data.goal}`;
      $u("#uWaterMsg", b).textContent = data.cups >= data.goal ? "Goal reached — nice work! 🎉" : `${data.goal - data.cups} glass(es) to go today.`; setStore("water", data); };
    $u("#uWaterAdd", b).onclick = () => { data.cups++; render(); };
    $u("#uWaterSub", b).onclick = () => { data.cups = Math.max(0, data.cups - 1); render(); };
    $u("#uWaterGoal", b).onchange = (e) => { data.goal = Math.max(1, num(e.target, 8)); render(); };
    render();
  });
  const journalTool = (label, key, prompt, faces) => () => {
    const b = panel(label, `${faces ? `<div class="ultra-row" id="uFaces">${faces.map((f) => `<button class="ultra-emoji" data-f="${f}">${f}</button>`).join("")}</div>` : ""}
      <div class="ultra-row"><input id="uJText" placeholder="${esc(prompt)}"><button class="btn" id="uJAdd">Save</button></div><div class="ultra-out" id="uJList"></div>`);
    let face = faces ? faces[2] : "";
    const render = () => { const items = store(key, []);
      $u("#uJList", b).innerHTML = items.slice(0, 14).map((it) => `<div>${esc(it.face || "")} <b>${esc(it.date)}</b> — ${esc(it.text)}</div>`).join("") || "Nothing saved yet."; };
    if (faces) $u("#uFaces", b).onclick = (e) => { const btn = e.target.closest("[data-f]"); if (btn) face = btn.dataset.f; };
    $u("#uJAdd", b).onclick = () => { const t = $u("#uJText", b).value.trim(); if (!t && !face) return;
      const items = store(key, []); items.unshift({ date: new Date().toLocaleDateString(), text: t, face }); setStore(key, items.slice(0, 200)); $u("#uJText", b).value = ""; render(); };
    render();
  };
  tool("Wellness & life", "😊 Mood journal", journalTool("😊 Mood journal", "mood", "Why do you feel this way?", ["😭", "😟", "😐", "🙂", "🤩"]));
  tool("Wellness & life", "🙏 Gratitude log", journalTool("🙏 Gratitude log", "gratitude", "One thing you're grateful for…"));
  tool("Wellness & life", "🎡 Decision maker", () => {
    const b = panel("🎡 Decision maker", `<div class="ultra-big" id="uDecide">?</div>
      <div class="ultra-row"><input id="uDecideOpts" placeholder="Options, comma separated" value="Pizza, Burgers, Sushi, Tacos"></div>
      <div class="ultra-row"><button class="btn" id="uSpin">🎡 Spin wheel</button><button class="btn ghost" id="uCoin">🪙 Coin</button><button class="btn ghost" id="uDice">🎲 Dice</button></div>`);
    $u("#uCoin", b).onclick = () => $u("#uDecide", b).textContent = Math.random() < 0.5 ? "🪙 Heads" : "🪙 Tails";
    $u("#uDice", b).onclick = () => $u("#uDecide", b).textContent = "🎲 " + (1 + Math.floor(Math.random() * 6));
    $u("#uSpin", b).onclick = () => { const opts = $u("#uDecideOpts", b).value.split(",").map((s) => s.trim()).filter(Boolean);
      if (!opts.length) return; let n = 0; const iv = setInterval(() => { $u("#uDecide", b).textContent = pick(opts); if (++n > 18) { clearInterval(iv); $u("#uDecide", b).textContent = "🏆 " + pick(opts); } }, 90); };
  });
  tool("Wellness & life", "😴 Sleep calculator", () => {
    const b = panel("😴 Sleep calculator", `<div class="ultra-row"><label>Wake up <input id="uWake" type="time" value="07:00"></label><button class="btn" id="uSleepGo">When to sleep?</button></div>
      <div class="ultra-row"><label>Sleep at <input id="uBed" type="time" value="23:00"></label><button class="btn ghost" id="uWakeGo">When to wake?</button></div><div class="ultra-out"></div>`);
    const fmt = (mins) => { mins = ((mins % 1440) + 1440) % 1440; return String(Math.floor(mins / 60)).padStart(2, "0") + ":" + String(mins % 60).padStart(2, "0"); };
    const parse = (v) => { const [h, m] = v.split(":").map(Number); return h * 60 + m; };
    $u("#uSleepGo", b).onclick = () => { const w = parse($u("#uWake", b).value);
      out(b, "Fall asleep at one of these (90-min cycles, +15 min to drift off):<br>" + [6, 5, 4].map((c) => `<b>${fmt(w - c * 90 - 15)}</b> (${c * 1.5}h)`).join(" · ")); };
    $u("#uWakeGo", b).onclick = () => { const s = parse($u("#uBed", b).value);
      out(b, "Wake up at one of these:<br>" + [4, 5, 6].map((c) => `<b>${fmt(s + c * 90 + 15)}</b> (${c * 1.5}h)`).join(" · ")); };
  });
  tool("Wellness & life", "⚖ BMI calculator", () => {
    const b = panel("⚖ BMI calculator", `<div class="ultra-row"><input id="uBmiH" type="number" placeholder="Height cm"><input id="uBmiW" type="number" placeholder="Weight kg"><button class="btn" id="uBmiGo">Calculate</button></div><div class="ultra-out">General info only, not medical advice.</div>`);
    $u("#uBmiGo", b).onclick = () => { const h = num($u("#uBmiH", b)) / 100, w = num($u("#uBmiW", b));
      if (!h || !w) return out(b, "Enter height and weight.");
      const bmi = w / (h * h), cat = bmi < 18.5 ? "underweight range" : bmi < 25 ? "healthy range" : bmi < 30 ? "overweight range" : "obese range";
      out(b, `BMI <b>${bmi.toFixed(1)}</b> — ${cat}. Healthy weight for your height: ${(18.5 * h * h).toFixed(1)}–${(24.9 * h * h).toFixed(1)} kg.`); };
  });
  tool("Wellness & life", "🎂 Age & date difference", () => {
    const b = panel("🎂 Age & date difference", `<div class="ultra-row"><label>Birth date <input id="uBirth" type="date"></label><button class="btn" id="uAgeGo">Age</button></div>
      <div class="ultra-row"><input id="uDateA" type="date"><input id="uDateB" type="date"><button class="btn ghost" id="uDiffGo">Difference</button></div><div class="ultra-out"></div>`);
    $u("#uAgeGo", b).onclick = () => { const v = $u("#uBirth", b).value; if (!v) return;
      const birth = new Date(v + "T00:00"), now = new Date();
      let age = now.getFullYear() - birth.getFullYear();
      const next = new Date(now.getFullYear(), birth.getMonth(), birth.getDate());
      if (next < new Date(now.getFullYear(), now.getMonth(), now.getDate())) { age++; next.setFullYear(now.getFullYear() + 1); }
      else if (next.getTime() !== new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()) age--;
      const days = Math.round((next - new Date(now.getFullYear(), now.getMonth(), now.getDate())) / 864e5);
      out(b, `Age <b>${age}</b> · lived ${Math.floor((now - birth) / 864e5).toLocaleString()} days · next birthday in <b>${days}</b> day(s)${days === 0 ? " — today! 🎉" : ""}.`); };
    $u("#uDiffGo", b).onclick = () => { const a = $u("#uDateA", b).value, c = $u("#uDateB", b).value; if (!a || !c) return;
      const d = Math.abs(Math.round((new Date(c) - new Date(a)) / 864e5));
      out(b, `<b>${d.toLocaleString()} days</b> = ${(d / 7).toFixed(1)} weeks ≈ ${(d / 30.44).toFixed(1)} months ≈ ${(d / 365.25).toFixed(2)} years.`); };
  });

  /* ---------- Money ---------- */
  tool("Money", "🧾 Tip & split bill", () => {
    const b = panel("🧾 Tip & split bill", `<div class="ultra-row"><input id="uBill" type="number" placeholder="Bill $"><input id="uTip" type="number" value="18" placeholder="Tip %"><input id="uPeople" type="number" value="2" min="1" placeholder="People"><button class="btn" id="uTipGo">Split</button></div><div class="ultra-out"></div>`);
    $u("#uTipGo", b).onclick = () => { const bill = num($u("#uBill", b)), tip = num($u("#uTip", b)), p = Math.max(1, num($u("#uPeople", b), 1));
      const total = bill * (1 + tip / 100);
      out(b, `Tip ${money(bill * tip / 100)} · Total <b>${money(total)}</b> · Each person <b>${money(total / p)}</b>`); };
  });
  tool("Money", "🏠 Loan calculator", () => {
    const b = panel("🏠 Loan calculator", `<div class="ultra-row"><input id="uLoan" type="number" placeholder="Amount $"><input id="uRate" type="number" step="0.1" placeholder="Rate %/yr"><input id="uYears" type="number" placeholder="Years"><button class="btn" id="uLoanGo">Calculate</button></div><div class="ultra-out"></div>`);
    $u("#uLoanGo", b).onclick = () => { const P = num($u("#uLoan", b)), r = num($u("#uRate", b)) / 1200, n = num($u("#uYears", b)) * 12;
      if (!P || !n) return out(b, "Enter amount and years.");
      const m = r ? P * r / (1 - Math.pow(1 + r, -n)) : P / n;
      out(b, `Monthly payment <b>${money(m)}</b> · total paid ${money(m * n)} · interest ${money(m * n - P)}`); };
  });
  tool("Money", "📈 Compound interest chart", () => {
    const b = panel("📈 Compound interest", `<div class="ultra-row"><input id="uCiP" type="number" placeholder="Start $" value="1000"><input id="uCiM" type="number" placeholder="Monthly $" value="100"><input id="uCiR" type="number" step="0.5" placeholder="Return %/yr" value="7"><input id="uCiY" type="number" placeholder="Years" value="10"><button class="btn" id="uCiGo">Grow</button></div>
      <canvas class="ultra-canvas" id="uCiCanvas" width="520" height="200"></canvas><div class="ultra-out">Hypothetical growth, not a guarantee.</div>`);
    $u("#uCiGo", b).onclick = () => { let bal = num($u("#uCiP", b)); const m = num($u("#uCiM", b)), r = num($u("#uCiR", b)) / 1200, yrs = Math.min(60, num($u("#uCiY", b), 10));
      const pts = [bal]; for (let i = 0; i < yrs * 12; i++) { bal = bal * (1 + r) + m; if ((i + 1) % 12 === 0) pts.push(bal); }
      const cv = $u("#uCiCanvas", b), ctx = cv.getContext("2d"), max = Math.max(...pts);
      ctx.clearRect(0, 0, 520, 200); ctx.strokeStyle = "#22c3aa"; ctx.lineWidth = 3; ctx.beginPath();
      pts.forEach((p, i) => { const x = 10 + i * 500 / (pts.length - 1 || 1), y = 190 - p / max * 175; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }); ctx.stroke();
      out(b, `After ${yrs} years: <b>${money(bal)}</b> (you put in ${money(num($u("#uCiP", b)) + m * yrs * 12)}).`); };
  });
  tool("Money", "🎯 Savings goal tracker", () => {
    const b = panel("🎯 Savings goal", `<div class="ultra-row"><input id="uSaveName" placeholder="Goal name"><input id="uSaveTarget" type="number" placeholder="Target $"><button class="btn" id="uSaveNew">New goal</button></div>
      <div class="ultra-row"><input id="uSaveAdd" type="number" placeholder="Add $"><button class="btn ghost" id="uSaveGo">Add</button></div><div class="ultra-out" id="uSaveOut"></div>`);
    const render = () => { const g = store("savings", null);
      $u("#uSaveOut", b).innerHTML = g ? `<b>${esc(g.name)}</b>: ${money(g.saved)} / ${money(g.target)} (${Math.min(100, g.saved / g.target * 100).toFixed(0)}%)<br>${"🟩".repeat(Math.round(Math.min(1, g.saved / g.target) * 20))}${"⬜".repeat(20 - Math.round(Math.min(1, g.saved / g.target) * 20))}` : "No goal yet."; };
    $u("#uSaveNew", b).onclick = () => { setStore("savings", { name: $u("#uSaveName", b).value || "Goal", target: Math.max(1, num($u("#uSaveTarget", b), 1)), saved: 0 }); render(); };
    $u("#uSaveGo", b).onclick = () => { const g = store("savings", null); if (g) { g.saved += num($u("#uSaveAdd", b)); setStore("savings", g); render(); } };
    render();
  });
  tool("Money", "🔁 Subscription tracker", () => {
    const b = panel("🔁 Subscription tracker", `<div class="ultra-row"><input id="uSubName" placeholder="Name (Netflix…)"><input id="uSubCost" type="number" placeholder="$/month"><button class="btn" id="uSubAdd">Add</button></div><div class="ultra-out" id="uSubOut"></div>`);
    const render = () => { const subs = store("subs", []);
      $u("#uSubOut", b).innerHTML = (subs.map((s, i) => `<div>${esc(s.name)} — ${money(s.cost)}/mo <button class="btn ghost" data-del="${i}">✕</button></div>`).join("") || "No subscriptions yet.") +
        (subs.length ? `<br><b>Total ${money(subs.reduce((a, s) => a + s.cost, 0))}/month · ${money(subs.reduce((a, s) => a + s.cost, 0) * 12)}/year</b>` : ""); };
    $u("#uSubAdd", b).onclick = () => { const subs = store("subs", []); subs.push({ name: $u("#uSubName", b).value || "Sub", cost: num($u("#uSubCost", b)) }); setStore("subs", subs); render(); };
    $u("#uSubOut", b).onclick = (e) => { const d = e.target.closest("[data-del]"); if (d) { const subs = store("subs", []); subs.splice(Number(d.dataset.del), 1); setStore("subs", subs); render(); } };
    render();
  });
  tool("Money", "🏷 Unit price comparator", () => {
    const b = panel("🏷 Unit price comparator", `<div class="ultra-grid2">
      <div>A price $<input id="uUpA" type="number" style="width:100%"></div><div>A amount<input id="uUpAq" type="number" style="width:100%"></div>
      <div>B price $<input id="uUpB" type="number" style="width:100%"></div><div>B amount<input id="uUpBq" type="number" style="width:100%"></div></div>
      <div class="ultra-row"><button class="btn" id="uUpGo">Which is cheaper?</button></div><div class="ultra-out"></div>`);
    $u("#uUpGo", b).onclick = () => { const a = num($u("#uUpA", b)) / num($u("#uUpAq", b), 1), c = num($u("#uUpB", b)) / num($u("#uUpBq", b), 1);
      out(b, `A: ${money(a)} per unit · B: ${money(c)} per unit<br><b>${a === c ? "Same price" : (a < c ? "A wins 🏆" : "B wins 🏆")}</b> — saves ${money(Math.abs(a - c))} per unit.`); };
  });

  /* ---------- Learn & play brain ---------- */
  tool("Learn", "⌨ Typing speed test", () => {
    const sentences = ["the quick brown fox jumps over the lazy dog", "nexus makes searching the web feel fast and fun", "practice makes perfect every single day", "a journey of a thousand miles begins with one step"];
    const b = panel("⌨ Typing speed test", `<div class="ultra-out" id="uTypeTarget"></div>
      <div class="ultra-row"><input id="uTypeIn" placeholder="Type the sentence here…" autocomplete="off"><button class="btn ghost" id="uTypeNew">New sentence</button></div><div class="ultra-out" id="uTypeOut">Start typing — timer starts on first key.</div>`);
    let target = "", start = 0;
    const fresh = () => { target = pick(sentences); start = 0; $u("#uTypeTarget", b).textContent = target; $u("#uTypeIn", b).value = ""; $u("#uTypeIn", b).focus(); };
    $u("#uTypeNew", b).onclick = fresh;
    $u("#uTypeIn", b).addEventListener("input", (e) => { if (!start) start = Date.now();
      const v = e.target.value;
      if (v === target) { const secs = (Date.now() - start) / 1000, wpm = Math.round(target.split(" ").length / secs * 60);
        $u("#uTypeOut", b).innerHTML = `🏁 <b>${wpm} WPM</b> in ${secs.toFixed(1)}s`; }
      else $u("#uTypeOut", b).textContent = target.startsWith(v) ? "Keep going…" : "⚠ Typo — fix it to finish."; });
    fresh();
  });
  tool("Learn", "✖ Multiplication trainer", () => {
    const b = panel("✖ Multiplication trainer", `<div class="ultra-big" id="uMulQ"></div>
      <div class="ultra-row"><input id="uMulA" type="number" placeholder="Answer"><button class="btn" id="uMulGo">Check</button></div><div class="ultra-out" id="uMulOut">Score 0 · streak 0</div>`);
    let x = 0, y = 0, score = 0, streak = 0;
    const next = () => { x = 2 + Math.floor(Math.random() * 11); y = 2 + Math.floor(Math.random() * 11); $u("#uMulQ", b).textContent = `${x} × ${y} = ?`; $u("#uMulA", b).value = ""; $u("#uMulA", b).focus(); };
    const check = () => { if (num($u("#uMulA", b)) === x * y) { score++; streak++; } else streak = 0;
      $u("#uMulOut", b).textContent = `Score ${score} · streak ${streak}${streak >= 5 ? " 🔥" : ""}`; next(); };
    $u("#uMulGo", b).onclick = check;
    $u("#uMulA", b).addEventListener("keydown", (e) => { if (e.key === "Enter") check(); });
    next();
  });
  tool("Learn", "🌍 Capitals quiz", () => {
    const bank = [["France", "Paris"], ["Japan", "Tokyo"], ["Brazil", "Brasilia"], ["Canada", "Ottawa"], ["Australia", "Canberra"], ["Egypt", "Cairo"], ["India", "New Delhi"], ["Spain", "Madrid"], ["Italy", "Rome"], ["Germany", "Berlin"], ["Mexico", "Mexico City"], ["South Korea", "Seoul"], ["Turkey", "Ankara"], ["Argentina", "Buenos Aires"], ["Kenya", "Nairobi"], ["Norway", "Oslo"]];
    const b = panel("🌍 Capitals quiz", `<div class="ultra-big" id="uCapQ"></div><div class="ultra-grid2" id="uCapOpts"></div><div class="ultra-out" id="uCapOut">Score 0/0</div>`);
    let score = 0, total = 0, answer = "";
    const next = () => { const [country, cap] = pick(bank); answer = cap;
      $u("#uCapQ", b).textContent = "Capital of " + country + "?";
      const opts = shuffle([cap, ...shuffle(bank.filter(([, c]) => c !== cap)).slice(0, 3).map(([, c]) => c)]);
      $u("#uCapOpts", b).innerHTML = opts.map((o) => `<button class="ultra-tool" data-o="${esc(o)}">${esc(o)}</button>`).join(""); };
    $u("#uCapOpts", b).onclick = (e) => { const btn = e.target.closest("[data-o]"); if (!btn) return; total++;
      if (btn.dataset.o === answer) score++;
      $u("#uCapOut", b).textContent = `${btn.dataset.o === answer ? "✅ Correct!" : "❌ It was " + answer} Score ${score}/${total}`; next(); };
    next();
  });
  tool("Learn", "⚛ Periodic table mini", () => {
    const els = [["H", 1, "Hydrogen"], ["He", 2, "Helium"], ["Li", 3, "Lithium"], ["C", 6, "Carbon"], ["N", 7, "Nitrogen"], ["O", 8, "Oxygen"], ["Na", 11, "Sodium"], ["Mg", 12, "Magnesium"], ["Al", 13, "Aluminium"], ["Si", 14, "Silicon"], ["P", 15, "Phosphorus"], ["S", 16, "Sulfur"], ["Cl", 17, "Chlorine"], ["K", 19, "Potassium"], ["Ca", 20, "Calcium"], ["Fe", 26, "Iron"], ["Cu", 29, "Copper"], ["Zn", 30, "Zinc"], ["Ag", 47, "Silver"], ["Sn", 50, "Tin"], ["I", 53, "Iodine"], ["Au", 79, "Gold"], ["Hg", 80, "Mercury"], ["Pb", 82, "Lead"], ["U", 92, "Uranium"]];
    const b = panel("⚛ Periodic table mini", `<div class="ultra-row"><input id="uElQ" placeholder="Search symbol, name or number…"></div><div class="ultra-grid" id="uElGrid"></div>`);
    const render = (q) => { $u("#uElGrid", b).innerHTML = els.filter(([s, n, name]) => !q || (s + n + name).toLowerCase().includes(q.toLowerCase()))
      .map(([s, n, name]) => `<div class="ultra-tool"><b style="font-size:22px">${s}</b> ${n}<br>${name}</div>`).join("") || "No element matches."; };
    $u("#uElQ", b).addEventListener("input", (e) => render(e.target.value)); render("");
  });
  tool("Learn", "🧠 Trivia quiz", () => {
    const bank = [["How many sides does a hexagon have?", "6", ["5", "7", "8"]], ["What planet is called the Red Planet?", "Mars", ["Venus", "Jupiter", "Mercury"]],
      ["What is the largest ocean?", "Pacific", ["Atlantic", "Indian", "Arctic"]], ["How many minutes in 2.5 hours?", "150", ["120", "140", "180"]],
      ["Which gas do plants absorb?", "Carbon dioxide", ["Oxygen", "Nitrogen", "Helium"]], ["What year did humans first land on the Moon?", "1969", ["1959", "1979", "1989"]],
      ["How many legs does a spider have?", "8", ["6", "10", "12"]], ["What is H2O commonly called?", "Water", ["Salt", "Oxygen", "Hydrogen"]]];
    const b = panel("🧠 Trivia quiz", `<div class="ultra-big" style="font-size:22px" id="uTrivQ"></div><div class="ultra-grid2" id="uTrivOpts"></div><div class="ultra-out" id="uTrivOut">Score 0/0</div>`);
    let score = 0, total = 0, answer = "";
    const next = () => { const [q, a, wrong] = pick(bank); answer = a; $u("#uTrivQ", b).textContent = q;
      $u("#uTrivOpts", b).innerHTML = shuffle([a, ...wrong]).map((o) => `<button class="ultra-tool" data-o="${esc(o)}">${esc(o)}</button>`).join(""); };
    $u("#uTrivOpts", b).onclick = (e) => { const btn = e.target.closest("[data-o]"); if (!btn) return; total++;
      if (btn.dataset.o === answer) score++;
      $u("#uTrivOut", b).textContent = `${btn.dataset.o === answer ? "✅ Correct!" : "❌ Answer: " + answer} Score ${score}/${total}`; next(); };
    next();
  });
  tool("Learn", "🃏 Flashcards SRS-lite", () => {
    const b = panel("🃏 Flashcards SRS-lite", `<div class="ultra-row"><input id="uFcFront" placeholder="Front (question)"><input id="uFcBack" placeholder="Back (answer)"><button class="btn" id="uFcAdd">Add card</button></div>
      <div class="ultra-big" style="font-size:24px" id="uFcCard">Add a card to start</div>
      <div class="ultra-row"><button class="btn ghost" id="uFcFlip">Flip</button><button class="btn" id="uFcKnow">✅ Know it</button><button class="btn ghost" id="uFcAgain">🔁 Again</button></div><div class="ultra-out" id="uFcOut"></div>`);
    let idx = 0, flipped = false;
    const cards = () => store("flashcards", []);
    const render = () => { const c = cards(); if (!c.length) { $u("#uFcCard", b).textContent = "Add a card to start"; return; }
      idx = ((idx % c.length) + c.length) % c.length;
      $u("#uFcCard", b).textContent = flipped ? c[idx].back : c[idx].front;
      $u("#uFcOut", b).textContent = `Card ${idx + 1}/${c.length} · known streak ${c[idx].streak || 0}`; };
    $u("#uFcAdd", b).onclick = () => { const f = $u("#uFcFront", b).value.trim(), bk = $u("#uFcBack", b).value.trim(); if (!f || !bk) return;
      const c = cards(); c.push({ front: f, back: bk, streak: 0 }); setStore("flashcards", c); $u("#uFcFront", b).value = $u("#uFcBack", b).value = ""; render(); };
    $u("#uFcFlip", b).onclick = () => { flipped = !flipped; render(); };
    $u("#uFcKnow", b).onclick = () => { const c = cards(); if (c[idx]) { c[idx].streak = (c[idx].streak || 0) + 1; setStore("flashcards", c); } idx++; flipped = false; render(); };
    $u("#uFcAgain", b).onclick = () => { const c = cards(); if (c[idx]) { c[idx].streak = 0; setStore("flashcards", c); } idx++; flipped = false; render(); };
    render();
  });

  /* ---------- Text & dev ---------- */
  tool("Text & dev", "📡 Morse code translator", () => {
    const map = { A: ".-", B: "-...", C: "-.-.", D: "-..", E: ".", F: "..-.", G: "--.", H: "....", I: "..", J: ".---", K: "-.-", L: ".-..", M: "--", N: "-.", O: "---", P: ".--.", Q: "--.-", R: ".-.", S: "...", T: "-", U: "..-", V: "...-", W: ".--", X: "-..-", Y: "-.--", Z: "--..", 1: ".----", 2: "..---", 3: "...--", 4: "....-", 5: ".....", 6: "-....", 7: "--...", 8: "---..", 9: "----.", 0: "-----" };
    const rev = Object.fromEntries(Object.entries(map).map(([k, v]) => [v, k]));
    const b = panel("📡 Morse code translator", `<div class="ultra-row"><input id="uMorseIn" placeholder="Text or morse (dots/dashes)…"><button class="btn" id="uMorseGo">Translate</button><button class="btn ghost" id="uMorsePlay">▶ Beep</button></div><div class="ultra-out"></div>`);
    let lastMorse = "";
    $u("#uMorseGo", b).onclick = () => { const v = $u("#uMorseIn", b).value.trim();
      if (/^[.\-\/ ]+$/.test(v)) { lastMorse = v; out(b, v.split(" / ").map((w) => w.split(" ").map((c) => rev[c] || "?").join("")).join(" ")); }
      else { lastMorse = v.toUpperCase().split(" ").map((w) => [...w].map((c) => map[c] || "").join(" ")).join(" / "); out(b, esc(lastMorse)); } };
    $u("#uMorsePlay", b).onclick = () => { let t = 0; [...lastMorse].forEach((c) => { if (c === "." || c === "-") { setTimeout(() => tone(700, c === "." ? 0.09 : 0.27, "sine", 0.12), t); t += c === "." ? 160 : 340; } else t += 160; }); };
  });
  tool("Text & dev", "🏛 Roman numerals", () => {
    const b = panel("🏛 Roman numerals", `<div class="ultra-row"><input id="uRomanIn" placeholder="Number 1–3999 or roman (XIV)…"><button class="btn" id="uRomanGo">Convert</button></div><div class="ultra-out"></div>`);
    const table = [[1000, "M"], [900, "CM"], [500, "D"], [400, "CD"], [100, "C"], [90, "XC"], [50, "L"], [40, "XL"], [10, "X"], [9, "IX"], [5, "V"], [4, "IV"], [1, "I"]];
    $u("#uRomanGo", b).onclick = () => { const v = $u("#uRomanIn", b).value.trim().toUpperCase();
      if (/^\d+$/.test(v)) { let n = Number(v); if (n < 1 || n > 3999) return out(b, "Use 1–3999.");
        let s = ""; for (const [val, sym] of table) while (n >= val) { s += sym; n -= val; } out(b, `<b style="font-size:24px">${s}</b>`); }
      else { const vals = { I: 1, V: 5, X: 10, L: 50, C: 100, D: 500, M: 1000 }; let total = 0;
        for (let i = 0; i < v.length; i++) { const cur = vals[v[i]] || 0, nxt = vals[v[i + 1]] || 0; total += cur < nxt ? -cur : cur; }
        out(b, total ? `<b style="font-size:24px">${total}</b>` : "Not a roman numeral."); } };
  });
  tool("Text & dev", "🔢 Number to words", () => {
    const b = panel("🔢 Number to words", `<div class="ultra-row"><input id="uNtwIn" type="number" placeholder="e.g. 1234"><button class="btn" id="uNtwGo">Spell it</button></div><div class="ultra-out"></div>`);
    const ones = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen"];
    const tens = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];
    const under1000 = (n) => (n >= 100 ? ones[Math.floor(n / 100)] + " hundred" + (n % 100 ? " " : "") : "") +
      (n % 100 >= 20 ? tens[Math.floor(n % 100 / 10)] + (n % 10 ? "-" + ones[n % 10] : "") : n % 100 ? ones[n % 100] : "");
    $u("#uNtwGo", b).onclick = () => { let n = Math.floor(Math.abs(num($u("#uNtwIn", b))));
      if (!n) return out(b, "zero");
      const scales = ["", " thousand", " million", " billion"]; const parts = [];
      for (let i = 0; n && i < scales.length; i++) { const chunk = n % 1000; if (chunk) parts.unshift(under1000(chunk) + scales[i]); n = Math.floor(n / 1000); }
      out(b, `<b>${esc(parts.join(" "))}</b>`); };
  });
  tool("Text & dev", "🔤 Case converter", () => {
    const b = panel("🔤 Case converter", `<div class="ultra-row"><textarea id="uCaseIn" rows="3" placeholder="Type or paste text…"></textarea></div><div class="ultra-out" id="uCaseOut"></div>`);
    $u("#uCaseIn", b).addEventListener("input", (e) => { const v = e.target.value;
      const title = v.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
      const camel = v.toLowerCase().replace(/[^a-z0-9]+(.)/g, (_, c) => c.toUpperCase());
      const snake = v.trim().toLowerCase().replace(/[^a-z0-9]+/g, "_");
      $u("#uCaseOut", b).innerHTML = [["UPPER", v.toUpperCase()], ["lower", v.toLowerCase()], ["Title", title], ["camelCase", camel], ["snake_case", snake], ["kebab-case", snake.replace(/_/g, "-")]]
        .map(([k, val]) => `<div><b>${k}:</b> ${esc(val)} <button class="btn ghost" data-copy="${esc(val)}">Copy</button></div>`).join(""); });
    b.addEventListener("click", (e) => { const btn = e.target.closest("[data-copy]"); if (btn) copyText(btn.dataset.copy); });
  });
  tool("Text & dev", "📝 Word counter & readability", () => {
    const b = panel("📝 Word counter & readability", `<div class="ultra-row"><textarea id="uWcIn" rows="6" placeholder="Paste your writing…"></textarea></div><div class="ultra-out" id="uWcOut">Start typing…</div>`);
    $u("#uWcIn", b).addEventListener("input", (e) => { const v = e.target.value;
      const words = (v.match(/\S+/g) || []).length, sents = Math.max(1, (v.match(/[.!?]+/g) || []).length);
      const syll = (v.toLowerCase().match(/[aeiouy]+/g) || []).length;
      const flesch = words ? Math.round(206.835 - 1.015 * words / sents - 84.6 * syll / words) : 0;
      $u("#uWcOut", b).innerHTML = `<b>${words}</b> words · ${v.length} characters · ${sents} sentences · ~${Math.max(1, Math.round(words / 200))} min read<br>Readability (Flesch): <b>${flesch}</b> ${flesch >= 70 ? "(easy)" : flesch >= 50 ? "(medium)" : "(hard)"}`; });
  });
  tool("Text & dev", "🔐 Hash generator SHA-256", () => {
    const b = panel("🔐 Hash generator", `<div class="ultra-row"><input id="uHashIn" placeholder="Text to hash…"><button class="btn" id="uHashGo">SHA-256</button></div><div class="ultra-out"></div>`);
    $u("#uHashGo", b).onclick = async () => { const v = $u("#uHashIn", b).value;
      const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(v));
      const hex = [...new Uint8Array(buf)].map((x) => x.toString(16).padStart(2, "0")).join("");
      out(b, `${hex} <button class="btn ghost" id="uHashCopy">Copy</button>`);
      $u("#uHashCopy", b).onclick = () => copyText(hex); };
  });
  tool("Text & dev", "🅰 NATO alphabet", () => {
    const nato = { A: "Alfa", B: "Bravo", C: "Charlie", D: "Delta", E: "Echo", F: "Foxtrot", G: "Golf", H: "Hotel", I: "India", J: "Juliett", K: "Kilo", L: "Lima", M: "Mike", N: "November", O: "Oscar", P: "Papa", Q: "Quebec", R: "Romeo", S: "Sierra", T: "Tango", U: "Uniform", V: "Victor", W: "Whiskey", X: "X-ray", Y: "Yankee", Z: "Zulu" };
    const b = panel("🅰 NATO alphabet", `<div class="ultra-row"><input id="uNatoIn" placeholder="Spell a word… e.g. Nexus"></div><div class="ultra-out" id="uNatoOut"></div>`);
    $u("#uNatoIn", b).addEventListener("input", (e) => { $u("#uNatoOut", b).textContent = [...e.target.value.toUpperCase()].map((c) => nato[c] || c).join(" · "); });
  });
  const pickerTool = (label, items, searchable) => () => {
    const b = panel(label, `${searchable ? `<div class="ultra-row"><input id="uPickQ" placeholder="Search…"></div>` : ""}<div id="uPickGrid"></div><div class="ultra-out">Click one to copy it.</div>`);
    const render = (q) => { $u("#uPickGrid", b).innerHTML = items.filter((it) => !q || it[1].toLowerCase().includes(q.toLowerCase()))
      .map((it) => `<button class="ultra-emoji" data-copy="${esc(it[0])}" title="${esc(it[1])}">${esc(it[0])}</button>`).join("") || "No match."; };
    if (searchable) $u("#uPickQ", b).addEventListener("input", (e) => render(e.target.value));
    b.addEventListener("click", (e) => { const btn = e.target.closest("[data-copy]"); if (btn) { copyText(btn.dataset.copy); out(b, "Copied " + esc(btn.dataset.copy)); } });
    render("");
  };
  tool("Text & dev", "😀 Emoji picker", pickerTool("😀 Emoji picker",
    [["😀", "smile"], ["😂", "laugh"], ["🥹", "pleading"], ["😎", "cool"], ["🤔", "think"], ["😴", "sleep"], ["🔥", "fire"], ["⭐", "star"], ["❤️", "heart"], ["👍", "thumbs up"], ["🙏", "please thanks"], ["🎉", "party"], ["🚀", "rocket"], ["🐵", "monkey monke"], ["🍕", "pizza"], ["⚽", "soccer football"], ["🏎️", "racing car"], ["💰", "money"], ["📈", "chart stocks"], ["🌙", "moon"], ["☀️", "sun"], ["🌧️", "rain"], ["❄️", "snow"], ["🎮", "game"], ["🎵", "music"], ["📚", "books"], ["💡", "idea"], ["✅", "check done"], ["❌", "cross no"], ["⚡", "lightning fast"]], true));
  tool("Text & dev", "(◕‿◕) Kaomoji picker", pickerTool("(◕‿◕) Kaomoji picker",
    [["(◕‿◕)", "happy"], ["¯\\_(ツ)_/¯", "shrug"], ["(╯°□°)╯︵ ┻━┻", "table flip"], ["(づ｡◕‿‿◕｡)づ", "hug"], ["(¬‿¬)", "smirk"], ["(ಥ_ಥ)", "cry"], ["ᕕ( ᐛ )ᕗ", "run"], ["(•_•)", "stare"], ["(⌐■_■)", "cool"], ["ʕ•ᴥ•ʔ", "bear"], ["(◠‿◠)", "smile"], ["(≧▽≦)", "excited"]], false));
  tool("Text & dev", "🐧 chmod calculator", () => {
    const b = panel("🐧 chmod calculator", `<div class="ultra-grid" id="uChmodGrid"></div><div class="ultra-big" id="uChmodOut">755 · rwxr-xr-x</div>`);
    const groups = ["Owner", "Group", "Others"], perms = [["r", 4], ["w", 2], ["x", 1]];
    $u("#uChmodGrid", b).innerHTML = groups.map((g, gi) => `<div><b>${g}</b>${perms.map(([p, v]) =>
      `<label class="ultra-check"><input type="checkbox" data-g="${gi}" data-v="${v}" data-p="${p}" ${gi === 0 || p !== "w" ? "checked" : ""}> ${p}</label>`).join("")}</div>`).join("");
    const render = () => { let digits = "", letters = "";
      groups.forEach((_, gi) => { let d = 0; perms.forEach(([p, v]) => { const on = $u(`input[data-g="${gi}"][data-p="${p}"]`, b).checked; if (on) d += v; letters += on ? p : "-"; }); digits += d; });
      $u("#uChmodOut", b).textContent = `chmod ${digits} · ${letters}`; };
    b.addEventListener("change", render); render();
  });
  tool("Text & dev", "🌐 Subnet calculator", () => {
    const b = panel("🌐 Subnet calculator", `<div class="ultra-row"><input id="uSubIp" placeholder="192.168.1.10"><input id="uSubCidr" type="number" value="24" min="0" max="32" style="max-width:90px"><button class="btn" id="uSubGo">Calculate</button></div><div class="ultra-out"></div>`);
    $u("#uSubGo", b).onclick = () => { const parts = $u("#uSubIp", b).value.trim().split(".").map(Number);
      const cidr = Math.min(32, Math.max(0, num($u("#uSubCidr", b), 24)));
      if (parts.length !== 4 || parts.some((p) => !(p >= 0 && p <= 255))) return out(b, "Enter a valid IPv4 address.");
      const ip = parts.reduce((a, p) => a * 256 + p, 0), mask = cidr === 0 ? 0 : (0xFFFFFFFF << (32 - cidr)) >>> 0;
      const net = (ip & mask) >>> 0, bc = (net | (~mask >>> 0)) >>> 0;
      const fmt = (n) => [24, 16, 8, 0].map((s) => (n >>> s) & 255).join(".");
      out(b, `Network <b>${fmt(net)}/${cidr}</b> · Broadcast ${fmt(bc)} · Mask ${fmt(mask)}<br>Usable hosts: <b>${cidr >= 31 ? 0 : (Math.pow(2, 32 - cidr) - 2).toLocaleString()}</b>`); };
  });

  /* ---------- Design ---------- */
  tool("Design", "🌈 Gradient generator", () => {
    const b = panel("🌈 Gradient generator", `<div class="ultra-swatch" id="uGradSw"></div>
      <div class="ultra-row"><input id="uGradA" type="color" value="#7c5cff"><input id="uGradB" type="color" value="#22c3aa"><input id="uGradAng" type="range" min="0" max="360" value="135"><button class="btn ghost" id="uGradRand">🎲 Random</button></div><div class="ultra-out"></div>`);
    const render = () => { const css = `linear-gradient(${$u("#uGradAng", b).value}deg, ${$u("#uGradA", b).value}, ${$u("#uGradB", b).value})`;
      $u("#uGradSw", b).style.background = css;
      out(b, `background: ${css}; <button class="btn ghost" id="uGradCopy">Copy CSS</button>`);
      $u("#uGradCopy", b).onclick = () => copyText("background: " + css + ";"); };
    b.addEventListener("input", render);
    $u("#uGradRand", b).onclick = () => { const rc = () => "#" + Math.floor(Math.random() * 0xFFFFFF).toString(16).padStart(6, "0");
      $u("#uGradA", b).value = rc(); $u("#uGradB", b).value = rc(); render(); };
    render();
  });
  tool("Design", "🌫 Shadow generator", () => {
    const b = panel("🌫 Shadow generator", `<div style="height:130px;display:grid;place-items:center"><div id="uShadowBox" style="width:120px;height:80px;border-radius:14px;background:#7c5cff"></div></div>
      ${[["X", -50, 50, 8], ["Y", -50, 50, 12], ["Blur", 0, 80, 24], ["Spread", -20, 40, 0]].map(([k, mn, mx, v]) =>
        `<div class="ultra-row"><label style="width:60px">${k}</label><input type="range" data-k="${k}" min="${mn}" max="${mx}" value="${v}"></div>`).join("")}<div class="ultra-out"></div>`);
    const render = () => { const v = {}; b.querySelectorAll("input[data-k]").forEach((i) => v[i.dataset.k] = i.value);
      const css = `${v.X}px ${v.Y}px ${v.Blur}px ${v.Spread}px rgba(0,0,0,.45)`;
      $u("#uShadowBox", b).style.boxShadow = css;
      out(b, `box-shadow: ${css}; <button class="btn ghost" id="uShadowCopy">Copy</button>`);
      $u("#uShadowCopy", b).onclick = () => copyText("box-shadow: " + css + ";"); };
    b.addEventListener("input", render); render();
  });
  tool("Design", "⬜ Border-radius playground", () => {
    const b = panel("⬜ Border-radius playground", `<div style="height:150px;display:grid;place-items:center"><div id="uRadBox" style="width:150px;height:110px;background:#22c3aa"></div></div>
      <div class="ultra-row"><input id="uRad" type="range" min="0" max="80" value="18"></div><div class="ultra-out"></div>`);
    const render = () => { const v = $u("#uRad", b).value + "px";
      $u("#uRadBox", b).style.borderRadius = v;
      out(b, `border-radius: ${v}; <button class="btn ghost" id="uRadCopy">Copy</button>`);
      $u("#uRadCopy", b).onclick = () => copyText("border-radius: " + v + ";"); };
    b.addEventListener("input", render); render();
  });
  tool("Design", "📦 Flexbox playground", () => {
    const b = panel("📦 Flexbox playground", `<div id="uFlexBox" style="display:flex;gap:8px;min-height:110px;border:1px dashed #778;border-radius:12px;padding:8px">
      ${[1, 2, 3].map((n) => `<div style="background:#7c5cff;color:#fff;border-radius:10px;padding:18px;font-weight:800">${n}</div>`).join("")}</div>
      <div class="ultra-row"><select id="uFlexDir"><option>row</option><option>column</option></select>
      <select id="uFlexJust"><option>flex-start</option><option>center</option><option>space-between</option><option>space-around</option><option>flex-end</option></select>
      <select id="uFlexAlign"><option>stretch</option><option>center</option><option>flex-start</option><option>flex-end</option></select></div><div class="ultra-out"></div>`);
    const render = () => { const box = $u("#uFlexBox", b);
      box.style.flexDirection = $u("#uFlexDir", b).value; box.style.justifyContent = $u("#uFlexJust", b).value; box.style.alignItems = $u("#uFlexAlign", b).value;
      out(b, `display:flex; flex-direction:${box.style.flexDirection}; justify-content:${box.style.justifyContent}; align-items:${box.style.alignItems};`); };
    b.addEventListener("change", render); render();
  });
  tool("Design", "👁 Color contrast checker", () => {
    const b = panel("👁 Color contrast checker", `<div class="ultra-row"><label>Text <input id="uConFg" type="color" value="#ffffff"></label><label>Background <input id="uConBg" type="color" value="#1b2130"></label></div>
      <div id="uConPrev" style="padding:22px;border-radius:12px;font-size:20px;font-weight:700">The quick brown fox</div><div class="ultra-out"></div>`);
    const lum = (hex) => { const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4));
      return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
    const render = () => { const fg = $u("#uConFg", b).value, bg = $u("#uConBg", b).value;
      const prev = $u("#uConPrev", b); prev.style.color = fg; prev.style.background = bg;
      const ratio = (Math.max(lum(fg), lum(bg)) + 0.05) / (Math.min(lum(fg), lum(bg)) + 0.05);
      out(b, `Contrast <b>${ratio.toFixed(2)}:1</b> — ${ratio >= 7 ? "AAA excellent ✅" : ratio >= 4.5 ? "AA good ✅" : ratio >= 3 ? "large text only ⚠" : "too low ❌"}`); };
    b.addEventListener("input", render); render();
  });

  /* ---------- Music, sound & sky ---------- */
  tool("Music & sky", "🎼 Metronome", () => {
    const b = panel("🎼 Metronome", `<div class="ultra-big" id="uMetroBeat">♩</div>
      <div class="ultra-row"><input id="uMetroBpm" type="range" min="40" max="220" value="100"><b id="uMetroN">100 BPM</b>
      <button class="btn" id="uMetroGo">Start</button><button class="btn ghost" id="uMetroTap">Tap tempo</button></div>`);
    let iv = null, beat = 0, taps = [];
    $u("#uMetroBpm", b).addEventListener("input", (e) => $u("#uMetroN", b).textContent = e.target.value + " BPM");
    $u("#uMetroGo", b).onclick = (e) => { if (iv) { clearInterval(iv); iv = null; e.target.textContent = "Start"; return; }
      e.target.textContent = "Stop";
      const tick = () => { beat++; tone(beat % 4 === 1 ? 1200 : 800, 0.07, "square", 0.08);
        const el = $u("#uMetroBeat", b); if (el) el.textContent = beat % 4 === 1 ? "🔴" : "⚪"; };
      tick(); iv = setInterval(tick, 60000 / num($u("#uMetroBpm", b), 100)); };
    $u("#uMetroTap", b).onclick = () => { const now = Date.now(); taps = taps.filter((t) => now - t < 3000); taps.push(now);
      if (taps.length > 1) { const bpm = Math.round(60000 / ((taps[taps.length - 1] - taps[0]) / (taps.length - 1)));
        $u("#uMetroBpm", b).value = Math.min(220, Math.max(40, bpm)); $u("#uMetroN", b).textContent = bpm + " BPM"; } };
  });
  tool("Music & sky", "🎹 Piano keyboard", () => {
    const notes = [["C", 261.6], ["D", 293.7], ["E", 329.6], ["F", 349.2], ["G", 392], ["A", 440], ["B", 493.9], ["C5", 523.3]];
    const b = panel("🎹 Piano keyboard", `<div class="ultra-keys">${notes.map(([n, f]) => `<button class="ultra-key" data-f="${f}">${n}</button>`).join("")}</div><div class="ultra-out">Click keys — or press A S D F G H J K.</div>`);
    b.addEventListener("click", (e) => { const k = e.target.closest("[data-f]"); if (k) tone(Number(k.dataset.f), 0.8, "triangle", 0.2); });
    const keyMap = { a: 0, s: 1, d: 2, f: 3, g: 4, h: 5, j: 6, k: 7 };
    const onKey = (e) => { if (!document.body.contains(b)) { document.removeEventListener("keydown", onKey); return; }
      const i = keyMap[e.key.toLowerCase()]; if (i !== undefined) tone(notes[i][1], 0.8, "triangle", 0.2); };
    document.addEventListener("keydown", onKey);
  });
  tool("Music & sky", "🥁 Drum machine", () => {
    const rows = [["Kick", 90], ["Snare", 220], ["Hat", 6000]];
    const b = panel("🥁 Drum machine", `<div id="uDrumGrid">${rows.map(([name], r) =>
      `<div class="ultra-row"><b style="width:55px">${name}</b>${Array.from({ length: 8 }, (_, s) =>
        `<button class="ultra-pad" data-r="${r}" data-s="${s}"></button>`).join("")}</div>`).join("")}</div>
      <div class="ultra-row"><button class="btn" id="uDrumGo">▶ Play loop</button><button class="btn ghost" id="uDrumClear">Clear</button></div>`);
    let iv = null, step = 0;
    b.addEventListener("click", (e) => { const pad = e.target.closest(".ultra-pad"); if (pad) pad.classList.toggle("on"); });
    $u("#uDrumClear", b).onclick = () => b.querySelectorAll(".ultra-pad.on").forEach((p) => p.classList.remove("on"));
    $u("#uDrumGo", b).onclick = (e) => { if (iv) { clearInterval(iv); iv = null; e.target.textContent = "▶ Play loop"; return; }
      e.target.textContent = "⏸ Stop";
      iv = setInterval(() => { if (!document.body.contains(b)) { clearInterval(iv); return; }
        b.querySelectorAll(".ultra-pad").forEach((p) => p.classList.toggle("now", Number(p.dataset.s) === step));
        rows.forEach(([, freq], r) => { const pad = $u(`.ultra-pad[data-r="${r}"][data-s="${step}"]`, b);
          if (pad && pad.classList.contains("on")) tone(freq, r === 2 ? 0.05 : 0.18, r === 0 ? "sine" : "square", 0.14); });
        step = (step + 1) % 8; }, 240); };
  });
  tool("Music & sky", "🌊 White noise & ambient mixer", () => {
    const b = panel("🌊 White noise & ambient mixer", `
      ${[["White noise", "white"], ["Brown noise (deep)", "brown"], ["Rain-ish (filtered)", "rain"]].map(([label, id]) =>
        `<div class="ultra-row"><label style="width:170px">${label}</label><input type="range" data-noise="${id}" min="0" max="100" value="0"></div>`).join("")}
      <div class="ultra-out">Slide up to mix. Great for focus and sleep.</div>`);
    const nodes = {};
    const makeNoise = (kind) => { const c = ac(), len = c.sampleRate * 2, buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
      let last = 0;
      for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1;
        if (kind === "brown") { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; } else d[i] = w * 0.6; }
      const src = c.createBufferSource(); src.buffer = buf; src.loop = true;
      const gain = c.createGain(); gain.gain.value = 0;
      if (kind === "rain") { const f = c.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = 900; src.connect(f).connect(gain); }
      else src.connect(gain);
      gain.connect(c.destination); src.start(); return gain; };
    b.addEventListener("input", (e) => { const id = e.target.dataset.noise; if (!id) return;
      if (!nodes[id]) nodes[id] = makeNoise(id);
      nodes[id].gain.value = num(e.target) / 100 * 0.25; });
  });
  tool("Music & sky", "🌙 Moon phase & sun times", () => {
    const b = panel("🌙 Moon phase & sun times", `<div class="ultra-row"><input id="uSkyDate" type="date"><button class="btn" id="uSkyGo">Show sky</button></div><div class="ultra-out"></div>`);
    $u("#uSkyDate", b).value = new Date().toISOString().slice(0, 10);
    const show = () => { const d = new Date($u("#uSkyDate", b).value + "T12:00");
      const synodic = 29.53058867, known = new Date("2000-01-06T18:14:00Z");
      const age = (((d - known) / 864e5) % synodic + synodic) % synodic;
      const illum = Math.round((1 - Math.cos(2 * Math.PI * age / synodic)) / 2 * 100);
      const names = ["🌑 New moon", "🌒 Waxing crescent", "🌓 First quarter", "🌔 Waxing gibbous", "🌕 Full moon", "🌖 Waning gibbous", "🌗 Last quarter", "🌘 Waning crescent"];
      const name = names[Math.floor(age / synodic * 8 + 0.5) % 8];
      const start = new Date(d.getFullYear(), 0, 0), doy = Math.floor((d - start) / 864e5);
      const decl = -23.44 * Math.cos(2 * Math.PI * (doy + 10) / 365);
      out(b, `<span style="font-size:30px">${name}</span><br>Moon age ${age.toFixed(1)} days · ${illum}% lit<br>Sun declination ${decl.toFixed(1)}° — ${decl > 5 ? "longer days in the north ☀" : decl < -5 ? "shorter days in the north 🌙" : "near an equinox ⚖"}`); };
    $u("#uSkyGo", b).onclick = show; show();
  });

  /* ---------- Games ---------- */
  tool("Games", "🔢 Sudoku", () => {
    const b = panel("🔢 Sudoku", `<div class="ultra-sudoku" id="uSudoku"></div>
      <div class="ultra-row" style="justify-content:center"><button class="btn" id="uSudokuNew">New puzzle</button><button class="btn ghost" id="uSudokuCheck">Check</button></div><div class="ultra-out"></div>`);
    let solution = [];
    const fresh = () => { const base = [1, 2, 3, 4, 5, 6, 7, 8, 9];
      const rows = shuffle([0, 1, 2]).flatMap((band) => shuffle([0, 1, 2]).map((r) => band * 3 + r));
      const cols = shuffle([0, 1, 2]).flatMap((band) => shuffle([0, 1, 2]).map((c) => band * 3 + c));
      const nums = shuffle(base);
      solution = rows.map((r) => cols.map((c) => nums[(r * 3 + Math.floor(r / 3) + c) % 9]));
      const blanks = new Set(shuffle(Array.from({ length: 81 }, (_, i) => i)).slice(0, 42));
      $u("#uSudoku", b).innerHTML = solution.flatMap((row, r) => row.map((v, c) => {
        const i = r * 9 + c;
        return blanks.has(i) ? `<input data-i="${i}" maxlength="1" inputmode="numeric">` : `<input value="${v}" disabled style="font-weight:800">`;
      })).join("");
      out(b, "Fill every row, column and 3×3 box with 1–9."); };
    $u("#uSudokuNew", b).onclick = fresh;
    $u("#uSudokuCheck", b).onclick = () => { let ok = true, filled = 0;
      b.querySelectorAll("#uSudoku input[data-i]").forEach((inp) => { const i = Number(inp.dataset.i);
        if (inp.value) filled++;
        if (Number(inp.value) !== solution[Math.floor(i / 9)][i % 9]) ok = false; });
      out(b, ok && filled ? "🏆 Solved — perfect!" : filled < 42 ? `Keep going — ${42 - filled} cells left.` : "Not quite — some numbers are wrong."); };
    fresh();
  });
  tool("Games", "🟩 Word-guess (Wordle-style)", () => {
    const words = ["NEXUS", "APPLE", "BRAVE", "CRANE", "DELTA", "EAGLE", "FLAME", "GRAPE", "HOUSE", "IGLOO", "JUMBO", "KOALA", "LEMON", "MANGO", "NIGHT", "OCEAN", "PIANO", "QUEEN", "RIVER", "SOLAR", "TIGER", "ULTRA", "VIVID", "WATER", "YOUTH", "ZEBRA"];
    const b = panel("🟩 Word-guess", `<div class="ultra-wordle" id="uWordGrid"></div>
      <div class="ultra-row"><input id="uWordIn" maxlength="5" placeholder="5-letter guess" style="text-transform:uppercase"><button class="btn" id="uWordGo">Guess</button><button class="btn ghost" id="uWordNew">New word</button></div><div class="ultra-out"></div>`);
    let answer = "", guesses = [];
    const render = () => { $u("#uWordGrid", b).innerHTML = Array.from({ length: 30 }, (_, i) => {
        const g = guesses[Math.floor(i / 5)], ch = g ? g[i % 5] : "";
        let cls = "";
        if (g) cls = answer[i % 5] === ch ? "g" : answer.includes(ch) ? "y" : "x";
        return `<div class="ultra-tile ${cls}">${esc(ch)}</div>`; }).join(""); };
    const fresh = () => { answer = pick(words); guesses = []; render(); out(b, "Guess the 5-letter word in 6 tries. 🟩 right spot · 🟨 wrong spot."); };
    $u("#uWordNew", b).onclick = fresh;
    $u("#uWordGo", b).onclick = () => { const v = $u("#uWordIn", b).value.trim().toUpperCase();
      if (!/^[A-Z]{5}$/.test(v) || guesses.length >= 6) return;
      guesses.push(v); $u("#uWordIn", b).value = ""; render();
      out(b, v === answer ? `🏆 Got it in ${guesses.length}!` : guesses.length >= 6 ? `Out of tries — it was ${answer}.` : `${6 - guesses.length} tries left.`); };
    fresh();
  });
  const canvasGame = (label, w, h, hint, start) => () => {
    const b = panel(label, `<canvas class="ultra-canvas" width="${w}" height="${h}"></canvas>
      <div class="ultra-row" style="justify-content:center"><button class="btn" data-start>▶ Start / restart</button></div><div class="ultra-out">${esc(hint)}</div>`);
    const cv = $u("canvas", b);
    $u("[data-start]", b).onclick = () => start(cv, (msg) => out(b, msg));
  };
  tool("Games", "🧱 Breakout", canvasGame("🧱 Breakout", 440, 320, "Move mouse / finger to move the paddle. Break all bricks!", (cv, say) => {
    const ctx = cv.getContext("2d"); let x = 220, y = 260, vx = 3, vy = -3, paddle = 180, score = 0, alive = true;
    let bricks = Array.from({ length: 5 }, (_, r) => Array.from({ length: 8 }, () => true));
    cv.onmousemove = cv.ontouchmove = (e) => { const rect = cv.getBoundingClientRect();
      const cx = (e.touches ? e.touches[0].clientX : e.clientX) - rect.left; paddle = Math.max(0, Math.min(360, cx * 440 / rect.width - 40)); };
    const step = () => { if (!document.body.contains(cv) || !alive) return;
      x += vx; y += vy;
      if (x < 8 || x > 432) vx *= -1;
      if (y < 8) vy = Math.abs(vy);
      if (y > 300 && x > paddle && x < paddle + 80) vy = -Math.abs(vy);
      if (y > 320) { alive = false; say(`Game over — score ${score}. Press start to retry.`); return; }
      bricks.forEach((row, r) => row.forEach((on, c) => { if (!on) return;
        const bx = 10 + c * 53, by = 20 + r * 22;
        if (x > bx && x < bx + 48 && y > by && y < by + 16) { row[c] = false; vy *= -1; score += 10; } }));
      ctx.fillStyle = "#0b0f1a"; ctx.fillRect(0, 0, 440, 320);
      const colors = ["#ff5c5c", "#f5a623", "#f5c542", "#22c3aa", "#7c5cff"];
      bricks.forEach((row, r) => row.forEach((on, c) => { if (on) { ctx.fillStyle = colors[r]; ctx.fillRect(10 + c * 53, 20 + r * 22, 48, 16); } }));
      ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(x, y, 7, 0, 7); ctx.fill();
      ctx.fillRect(paddle, 302, 80, 10);
      ctx.font = "16px sans-serif"; ctx.fillText("Score " + score, 10, 312);
      if (bricks.flat().every((v) => !v)) { say(`🏆 You cleared it! Score ${score}`); return; }
      requestAnimationFrame(step); };
    say("Go!"); step();
  }));
  tool("Games", "🏓 Pong vs AI", canvasGame("🏓 Pong vs AI", 440, 300, "Move mouse up/down. First to 5 wins.", (cv, say) => {
    const ctx = cv.getContext("2d"); let x = 220, y = 150, vx = 4, vy = 2.4, me = 120, ai = 120, myScore = 0, aiScore = 0, alive = true;
    cv.onmousemove = cv.ontouchmove = (e) => { const rect = cv.getBoundingClientRect();
      const cy = (e.touches ? e.touches[0].clientY : e.clientY) - rect.top; me = Math.max(0, Math.min(240, cy * 300 / rect.height - 30)); };
    const reset = (dir) => { x = 220; y = 150; vx = 4 * dir; vy = (Math.random() * 3 - 1.5) || 2; };
    const step = () => { if (!document.body.contains(cv) || !alive) return;
      x += vx; y += vy;
      if (y < 8 || y > 292) vy *= -1;
      ai += Math.max(-3.4, Math.min(3.4, y - 30 - ai));
      if (x < 24 && y > me && y < me + 60) { vx = Math.abs(vx) * 1.04; vy += (y - me - 30) / 18; }
      if (x > 416 && y > ai && y < ai + 60) vx = -Math.abs(vx);
      if (x < 0) { aiScore++; reset(1); } if (x > 440) { myScore++; reset(-1); }
      ctx.fillStyle = "#0b0f1a"; ctx.fillRect(0, 0, 440, 300);
      ctx.fillStyle = "#fff"; ctx.fillRect(12, me, 10, 60); ctx.fillRect(418, ai, 10, 60);
      ctx.beginPath(); ctx.arc(x, y, 7, 0, 7); ctx.fill();
      ctx.font = "bold 26px sans-serif"; ctx.fillText(myScore, 180, 36); ctx.fillText(aiScore, 240, 36);
      if (myScore >= 5 || aiScore >= 5) { alive = false; say(myScore >= 5 ? "🏆 You win!" : "AI wins — rematch?"); return; }
      requestAnimationFrame(step); };
    say("Go!"); step();
  }));
  tool("Games", "🐤 Flappy clone", canvasGame("🐤 Flappy clone", 400, 320, "Click / tap / space to flap. Dodge the pipes!", (cv, say) => {
    const ctx = cv.getContext("2d"); let y = 150, vy = 0, pipes = [{ x: 420, gap: 110 }], score = 0, alive = true, frame = 0;
    const flap = () => { vy = -6.4; };
    cv.onclick = flap;
    const onKey = (e) => { if (!document.body.contains(cv)) { document.removeEventListener("keydown", onKey); return; }
      if (e.code === "Space") { e.preventDefault(); flap(); } };
    document.addEventListener("keydown", onKey);
    const step = () => { if (!document.body.contains(cv) || !alive) return;
      frame++; vy += 0.38; y += vy;
      if (frame % 105 === 0) pipes.push({ x: 420, gap: 60 + Math.random() * 150 });
      pipes.forEach((p) => p.x -= 2.6);
      pipes = pipes.filter((p) => p.x > -60);
      for (const p of pipes) { if (!p.scored && p.x < 70) { p.scored = true; score++; }
        if (p.x < 96 && p.x + 52 > 70 && (y < p.gap || y > p.gap + 105)) alive = false; }
      if (y > 312 || y < 0) alive = false;
      ctx.fillStyle = "#87ceeb"; ctx.fillRect(0, 0, 400, 320);
      ctx.fillStyle = "#2e9e5b";
      pipes.forEach((p) => { ctx.fillRect(p.x, 0, 52, p.gap); ctx.fillRect(p.x, p.gap + 105, 52, 320); });
      ctx.font = "30px serif"; ctx.fillText("🐤", 66, y + 10);
      ctx.fillStyle = "#111"; ctx.font = "bold 24px sans-serif"; ctx.fillText(score, 190, 36);
      if (!alive) { say(`💥 Score ${score}. Press start to retry.`); return; }
      requestAnimationFrame(step); };
    say("Click to flap!"); step();
  }));

  /* ---------- Create & plan ---------- */
  tool("Create & plan", "😂 Meme generator", () => {
    const b = panel("😂 Meme generator", `<div class="ultra-row"><input id="uMemeTop" placeholder="Top text" value="WHEN THE CODE"><input id="uMemeBot" placeholder="Bottom text" value="WORKS FIRST TRY"></div>
      <div class="ultra-row"><label>Background <input id="uMemeBg" type="color" value="#24304d"></label><input id="uMemeEmoji" placeholder="Emoji" value="🐵" style="max-width:90px">
      <button class="btn" id="uMemeDl">⬇ Download PNG</button></div>
      <canvas class="ultra-canvas" id="uMemeCanvas" width="520" height="380"></canvas>`);
    const draw = () => { const cv = $u("#uMemeCanvas", b), ctx = cv.getContext("2d");
      ctx.fillStyle = $u("#uMemeBg", b).value; ctx.fillRect(0, 0, 520, 380);
      ctx.font = "130px serif"; ctx.textAlign = "center"; ctx.fillText($u("#uMemeEmoji", b).value || "🐵", 260, 240);
      ctx.font = "900 40px Impact, sans-serif"; ctx.lineWidth = 7; ctx.strokeStyle = "#000"; ctx.fillStyle = "#fff";
      const top = $u("#uMemeTop", b).value.toUpperCase(), bot = $u("#uMemeBot", b).value.toUpperCase();
      ctx.strokeText(top, 260, 52); ctx.fillText(top, 260, 52);
      ctx.strokeText(bot, 260, 356); ctx.fillText(bot, 260, 356); };
    b.addEventListener("input", draw); draw();
    $u("#uMemeDl", b).onclick = () => { const a = document.createElement("a");
      a.href = $u("#uMemeCanvas", b).toDataURL("image/png"); a.download = "nexus-meme.png"; a.click(); };
  });
  tool("Create & plan", "🏆 Certificate maker", () => {
    const b = panel("🏆 Certificate maker", `<div class="ultra-row"><input id="uCertName" placeholder="Name" value="Murali"><input id="uCertFor" placeholder="For…" value="Best Nexus Builder"></div>
      <div class="ultra-row"><button class="btn" id="uCertDl">⬇ Download PNG</button></div>
      <canvas class="ultra-canvas" id="uCertCanvas" width="640" height="440"></canvas>`);
    const draw = () => { const cv = $u("#uCertCanvas", b), ctx = cv.getContext("2d");
      ctx.fillStyle = "#fffaf0"; ctx.fillRect(0, 0, 640, 440);
      ctx.strokeStyle = "#c9a227"; ctx.lineWidth = 8; ctx.strokeRect(18, 18, 604, 404);
      ctx.fillStyle = "#24304d"; ctx.textAlign = "center";
      ctx.font = "40px Georgia, serif"; ctx.fillText("🏆 Certificate", 320, 100);
      ctx.font = "20px Georgia, serif"; ctx.fillText("proudly presented to", 320, 150);
      ctx.font = "bold 46px Georgia, serif"; ctx.fillText($u("#uCertName", b).value || "Name", 320, 215);
      ctx.font = "22px Georgia, serif"; ctx.fillText("for " + ($u("#uCertFor", b).value || "being awesome"), 320, 275);
      ctx.font = "18px Georgia, serif"; ctx.fillText(new Date().toLocaleDateString() + " · Nexus 2.0", 320, 370); };
    b.addEventListener("input", draw); draw();
    $u("#uCertDl", b).onclick = () => { const a = document.createElement("a");
      a.href = $u("#uCertCanvas", b).toDataURL("image/png"); a.download = "certificate.png"; a.click(); };
  });
  tool("Create & plan", "🧭 Eisenhower matrix", () => {
    const quads = [["🔴 Do now", "urgent + important"], ["🟡 Schedule", "important, not urgent"], ["🔵 Delegate", "urgent, not important"], ["⚪ Delete", "neither"]];
    const b = panel("🧭 Eisenhower matrix", `<div class="ultra-grid2" id="uEisGrid"></div><div class="ultra-out">Add tasks to each box — saved on this device.</div>`);
    const render = () => { const data = store("eisenhower", [[], [], [], []]);
      $u("#uEisGrid", b).innerHTML = quads.map(([title, sub], qi) => `<div class="ultra-tool"><b>${title}</b><br><small>${sub}</small>
        ${data[qi].map((t, ti) => `<div class="ultra-check"><input type="checkbox" data-q="${qi}" data-t="${ti}"> ${esc(t)}</div>`).join("")}
        <div class="ultra-row"><input data-add="${qi}" placeholder="Add task…"><button class="btn ghost" data-addbtn="${qi}">+</button></div></div>`).join(""); };
    b.addEventListener("click", (e) => { const add = e.target.closest("[data-addbtn]");
      if (add) { const qi = Number(add.dataset.addbtn), inp = $u(`input[data-add="${qi}"]`, b);
        if (inp.value.trim()) { const data = store("eisenhower", [[], [], [], []]); data[qi].push(inp.value.trim()); setStore("eisenhower", data); render(); } }
      const chk = e.target.closest("input[type=checkbox][data-q]");
      if (chk) { const data = store("eisenhower", [[], [], [], []]); data[Number(chk.dataset.q)].splice(Number(chk.dataset.t), 1); setStore("eisenhower", data); render(); } });
    render();
  });
  tool("Create & plan", "🧳 Packing checklist generator", () => {
    const lists = { Beach: ["Swimsuit", "Sunscreen", "Towel", "Sunglasses", "Flip flops", "Water bottle"],
      City: ["Comfortable shoes", "Phone charger", "Wallet", "Jacket", "Toiletries", "Snacks"],
      Camping: ["Tent", "Sleeping bag", "Flashlight", "Bug spray", "Matches", "Trail snacks"],
      School: ["Backpack", "Notebook", "Pens", "Laptop + charger", "Water bottle", "Lunch"] };
    const b = panel("🧳 Packing checklist", `<div class="ultra-row"><select id="uPackKind">${Object.keys(lists).map((k) => `<option>${k}</option>`).join("")}</select>
      <input id="uPackDays" type="number" value="3" min="1" max="30" style="max-width:90px"><button class="btn" id="uPackGo">Make list</button></div><div class="ultra-out" id="uPackOut"></div>`);
    $u("#uPackGo", b).onclick = () => { const kind = $u("#uPackKind", b).value, days = num($u("#uPackDays", b), 3);
      const items = [...lists[kind], `${days}× outfits`, `${days}× underwear & socks`, "Toothbrush", "ID / passport"];
      $u("#uPackOut", b).innerHTML = `<b>${kind} trip · ${days} day(s)</b>` + items.map((it) =>
        `<label class="ultra-check"><input type="checkbox"> ${esc(it)}</label>`).join(""); };
    $u("#uPackGo", b).click();
  });

  /* ---------- Ultra hub + command palette ---------- */
  function openUltra() {
    const body = panel("✨ Nexus Ultra — 50 new updates",
      `<input id="ultraQ" placeholder="Filter 50 updates…" style="width:100%;margin-bottom:6px"><div class="ultra-grid" id="ultraGrid"></div>`);
    const render = (q) => { let lastCat = "";
      $u("#ultraGrid", body).innerHTML = TOOLS.filter((t) => !q || t.label.toLowerCase().includes(q.toLowerCase()))
        .map((t) => { const head = t.cat !== lastCat ? `<div class="ultra-cat">${esc(t.cat)}</div>` : ""; lastCat = t.cat;
          return head + `<button class="ultra-tool" data-ultra="${esc(t.label)}">${esc(t.label)}</button>`; }).join("") || "<p class='muted'>No updates match.</p>"; };
    render("");
    $u("#ultraQ", body).addEventListener("input", (e) => render(e.target.value));
    body.addEventListener("click", (e) => { const btn = e.target.closest("[data-ultra]");
      if (btn) { const t = TOOLS.find((x) => x.label === btn.dataset.ultra); if (t) t.fn(); } });
  }
  window.Ultra = { open: openUltra, tools: TOOLS, count: TOOLS.length };
  const toolbar = document.querySelector(".nx-toolbar");
  if (toolbar) { const btn = document.createElement("button");
    btn.type = "button"; btn.className = "g-btn"; btn.id = "ultraBtn"; btn.textContent = "✨ Ultra";
    btn.onclick = openUltra; toolbar.appendChild(btn); }
  if (window.Mega && Mega.registerCommand) {
    Mega.registerCommand("✨ Ultra Hub (50 new updates)", openUltra);
    TOOLS.forEach((t) => Mega.registerCommand(t.label, t.fn));
  } else if (typeof COMMANDS !== "undefined") {
    COMMANDS.push(["✨ Ultra Hub (50 new updates)", openUltra]);
    TOOLS.forEach((t) => COMMANDS.push([t.label, t.fn]));
  }
})();
