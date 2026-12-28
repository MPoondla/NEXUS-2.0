/* Nexus 2.0 Quantum pack S3 — 1,400 seeded, deterministic, playable puzzles.
   Every puzzle is generated locally from its puzzle number (mulberry32).
   No external fetch, no layout APIs. Generators are pure functions and are
   exposed read-only on window.__s3test for verification. */
(function () {
  var F = window.NexusQuantumFeatures = window.NexusQuantumFeatures || [];
  var PACK = [];
  function add(id, icon, name, cat, desc, mount) {
    PACK.push({ id: id, icon: icon, name: name, cat: cat, desc: desc, mount: mount, v2: 1 });
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  /* ---------------- deterministic RNG + helpers ---------------- */
  function mulberry32(seed) {
    var a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function rngFor(kind, n) {
    var base = { sudoku: 0x5D0C001, maze: 0x9A2E002, word: 0x40ED003, lights: 0x11647004, nono: 0x9090005, slide: 0x511DE006 };
    return mulberry32(((base[kind] || 0x5EED) ^ Math.imul(n + 1, 2654435761)) >>> 0);
  }
  function shuffled(rng, arr) {
    var a = arr.slice(), i, j, t;
    for (i = a.length - 1; i > 0; i--) { j = Math.floor(rng() * (i + 1)); t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  function range(n) { var a = [], i; for (i = 0; i < n; i++) a.push(i); return a; }
  function on(el, type, fn) { if (el && el.addEventListener) el.addEventListener(type, fn); }
  function actOf(e) {
    var t = e && e.target;
    while (t && t !== e.currentTarget) {
      if (t.getAttribute && t.getAttribute('data-act')) return t;
      t = t.parentNode;
    }
    return (t && t.getAttribute && t.getAttribute('data-act')) ? t : null;
  }
  function btn(act, label, extra) {
    return '<button type="button" class="q-btn" data-act="' + esc(act) + '"' + (extra || '') + '>' + esc(label) + '</button>';
  }
  var wrapStyle = 'max-width:460px;margin:0 auto;color:inherit';
  var msgStyle = 'margin-top:10px;line-height:1.55;min-height:1.4em';

  /* ================= SUDOKU ================= */
  var SUDOKU_LEVELS = [
    { label: 'Easy', holes: 32 }, { label: 'Medium', holes: 40 },
    { label: 'Hard', holes: 46 }, { label: 'Expert', holes: 52 },
    { label: 'Master', holes: 56 }
  ];
  function sudokuSolution(rng) {
    // Canonical pattern grid, then validity-preserving shuffles.
    var digits = shuffled(rng, [1, 2, 3, 4, 5, 6, 7, 8, 9]);
    function bandOrder() {
      var bands = shuffled(rng, [0, 1, 2]), out = [];
      bands.forEach(function (b) {
        shuffled(rng, [0, 1, 2]).forEach(function (o) { out.push(b * 3 + o); });
      });
      return out;
    }
    var rows = bandOrder(), cols = bandOrder(), transpose = rng() < 0.5, grid = [], r, c;
    for (r = 0; r < 9; r++) for (c = 0; c < 9; c++) {
      var sr = transpose ? cols[c] : rows[r], sc = transpose ? rows[r] : cols[c];
      grid.push(digits[(sr * 3 + Math.floor(sr / 3) + sc) % 9]);
    }
    return grid;
  }
  function countSolutions(grid, limit, budget) {
    // MRV backtracking; returns min(actual, limit), or -1 if budget exhausted.
    var best = -1, bestOpts = null, i, r, c, d;
    for (i = 0; i < 81; i++) {
      if (grid[i]) continue;
      r = Math.floor(i / 9); c = i % 9;
      var used = {}, k;
      for (k = 0; k < 9; k++) { used[grid[r * 9 + k]] = 1; used[grid[k * 9 + c]] = 1; }
      var br = Math.floor(r / 3) * 3, bc = Math.floor(c / 3) * 3, rr, cc;
      for (rr = 0; rr < 3; rr++) for (cc = 0; cc < 3; cc++) used[grid[(br + rr) * 9 + bc + cc]] = 1;
      var opts = [];
      for (d = 1; d <= 9; d++) if (!used[d]) opts.push(d);
      if (!opts.length) return 0;
      if (!bestOpts || opts.length < bestOpts.length) { best = i; bestOpts = opts; if (opts.length === 1) break; }
    }
    if (best === -1) return 1;
    if (--budget.n < 0) return -1;
    var total = 0;
    for (var o = 0; o < bestOpts.length; o++) {
      grid[best] = bestOpts[o];
      var sub = countSolutions(grid, limit - total, budget);
      grid[best] = 0;
      if (sub < 0) return -1;
      total += sub;
      if (total >= limit) return total;
    }
    return total;
  }
  function genSudoku(n) {
    var rng = rngFor('sudoku', n);
    var level = SUDOKU_LEVELS[(n - 1) % SUDOKU_LEVELS.length];
    var solution = sudokuSolution(rng);
    var puzzle = solution.slice(), holes = 0;
    var order = shuffled(rng, range(81));
    for (var pass = 0; pass < 2 && holes < level.holes; pass++) {
      for (var i = 0; i < order.length && holes < level.holes; i++) {
        var idx = order[i];
        if (!puzzle[idx]) continue;
        var keep = puzzle[idx];
        puzzle[idx] = 0;
        // Keep the hole only if the puzzle still has exactly one solution.
        if (countSolutions(puzzle.slice(), 2, { n: 60000 }) === 1) holes++;
        else puzzle[idx] = keep;
      }
    }
    return { n: n, level: level.label, targetHoles: level.holes, holes: holes, puzzle: puzzle, solution: solution };
  }
  function mountSudoku(n) {
    return function (el) {
      var g = genSudoku(n), i, r, c;
      var html = '<div style="' + wrapStyle + '">' +
        '<div class="q-label">Sudoku #' + n + ' · ' + esc(g.level) + ' · ' + g.holes + ' blanks · seed ' + n + '</div>' +
        '<div style="display:grid;grid-template-columns:repeat(9,1fr);gap:0;max-width:396px;margin:10px auto;border:3px solid #9aa4b2;border-radius:6px;overflow:hidden;background:#111827">';
      for (i = 0; i < 81; i++) {
        r = Math.floor(i / 9); c = i % 9;
        var given = g.puzzle[i] !== 0;
        var bt = r % 3 === 0 && r ? '2px solid #9aa4b2' : '1px solid #374151';
        var bl = c % 3 === 0 && c ? '2px solid #9aa4b2' : '1px solid #374151';
        html += '<input data-i="' + i + '" ' + (given ? 'disabled ' : '') +
          'value="' + (given ? g.puzzle[i] : '') + '" maxlength="1" inputmode="numeric" autocomplete="off" ' +
          'aria-label="row ' + (r + 1) + ' column ' + (c + 1) + '" style="width:100%;box-sizing:border-box;aspect-ratio:1;' +
          'text-align:center;font-size:18px;border:0;border-top:' + bt + ';border-left:' + bl + ';outline:none;' +
          (given ? 'background:#1f2937;color:#f9fafb;font-weight:700' : 'background:#0b1220;color:#7dd3fc') + '">';
      }
      html += '</div><div class="q-row" style="display:flex;gap:8px;flex-wrap:wrap;justify-content:center">' +
        btn('check', '✓ Check') + btn('hint', '💡 Hint') + btn('clear', 'Clear') + btn('reveal', 'Reveal solution') +
        '</div><div class="q-out" data-msg style="' + msgStyle + '">Fill every row, column and 3×3 box with 1–9. This seeded puzzle has a unique solution.</div></div>';
      el.innerHTML = html;
      var msg = el.querySelector('[data-msg]');
      function inputs() { return Array.prototype.slice.call(el.querySelectorAll('input[data-i]')); }
      function say(s) { if (msg) msg.innerHTML = s; }
      on(el, 'input', function (e) {
        var t = e.target;
        if (t && t.getAttribute && t.getAttribute('data-i') != null) t.value = String(t.value || '').replace(/[^1-9]/g, '').slice(-1);
      });
      on(el, 'click', function (e) {
        var t = actOf(e); if (!t) return;
        var act = t.getAttribute('data-act'), ins = inputs(), vals = [], filled = 0, correct = 0, k;
        ins.forEach(function (inp) {
          var v = parseInt(inp.value, 10) || 0; vals.push(v);
          if (v) { filled++; if (v === g.solution[+inp.getAttribute('data-i')]) correct++; }
        });
        if (act === 'clear') {
          ins.forEach(function (inp) { if (!inp.disabled) inp.value = ''; });
          say('Cleared. The givens stay put — good luck!');
        } else if (act === 'reveal') {
          ins.forEach(function (inp) { inp.value = g.solution[+inp.getAttribute('data-i')]; });
          say('Solution revealed for Sudoku #' + n + '. Clear it and try to beat it from memory.');
        } else if (act === 'hint') {
          var open = ins.filter(function (inp) { return !inp.disabled && (parseInt(inp.value, 10) || 0) !== g.solution[+inp.getAttribute('data-i')]; });
          if (!open.length) { say('Nothing to hint — every cell already matches the solution. Hit Check!'); return; }
          var pick = open[0], pi = +pick.getAttribute('data-i');
          pick.value = g.solution[pi];
          say('Hint: row ' + (Math.floor(pi / 9) + 1) + ', column ' + (pi % 9 + 1) + ' is <b>' + g.solution[pi] + '</b>.');
        } else if (act === 'check') {
          if (filled < 81) { say('Not finished yet: <b>' + filled + '/81</b> cells filled, ' + correct + ' match the unique solution.'); return; }
          var ok = true, seen, a, b;
          for (a = 0; a < 9 && ok; a++) {
            var groups = [[], [], []];
            for (b = 0; b < 9; b++) {
              groups[0].push(vals[a * 9 + b]);
              groups[1].push(vals[b * 9 + a]);
              groups[2].push(vals[(Math.floor(a / 3) * 3 + Math.floor(b / 3)) * 9 + (a % 3) * 3 + (b % 3)]);
            }
            groups.forEach(function (grp) {
              seen = {}; grp.forEach(function (v) { seen[v] = 1; });
              if (Object.keys(seen).length !== 9) ok = false;
            });
          }
          say(ok ? '🎉 <b>Solved!</b> Sudoku #' + n + ' (' + esc(g.level) + ') is complete and valid.'
                 : 'Complete, but some row, column or box repeats a digit — ' + correct + '/81 cells match the solution. Keep going!');
          void k;
        }
      });
    };
  }

  /* ================= MAZE ================= */
  // Wall bits per cell: 1=N, 2=E, 4=S, 8=W (bit set = wall present).
  var DIRS = [
    { dr: -1, dc: 0, bit: 1, opp: 4, name: 'up' }, { dr: 0, dc: 1, bit: 2, opp: 8, name: 'right' },
    { dr: 1, dc: 0, bit: 4, opp: 1, name: 'down' }, { dr: 0, dc: -1, bit: 8, opp: 2, name: 'left' }
  ];
  function mazeSize(n) { return { cols: 11 + 2 * (n % 4), rows: 11 + 2 * (Math.floor(n / 4) % 3) }; }
  function genMaze(n) {
    var rng = rngFor('maze', n), s = mazeSize(n), cols = s.cols, rows = s.rows;
    var walls = [], seen = [], i;
    for (i = 0; i < cols * rows; i++) { walls.push(15); seen.push(false); }
    var stack = [0]; seen[0] = true;
    while (stack.length) {
      var cur = stack[stack.length - 1], cr = Math.floor(cur / cols), cc = cur % cols, opts = [];
      DIRS.forEach(function (d) {
        var nr = cr + d.dr, nc = cc + d.dc;
        if (nr >= 0 && nr < rows && nc >= 0 && nc < cols && !seen[nr * cols + nc]) opts.push({ d: d, idx: nr * cols + nc });
      });
      if (!opts.length) { stack.pop(); continue; }
      var pick = opts[Math.floor(rng() * opts.length)];
      walls[cur] &= ~pick.d.bit;
      walls[pick.idx] &= ~pick.d.opp;
      seen[pick.idx] = true;
      stack.push(pick.idx);
    }
    return { n: n, cols: cols, rows: rows, walls: walls, start: 0, goal: cols * rows - 1 };
  }
  function mazePath(m) {
    var prev = {}, q = [m.start]; prev[m.start] = -1;
    while (q.length) {
      var cur = q.shift();
      if (cur === m.goal) break;
      var cr = Math.floor(cur / m.cols), cc = cur % m.cols;
      DIRS.forEach(function (d) {
        var nr = cr + d.dr, nc = cc + d.dc, idx = nr * m.cols + nc;
        if (nr < 0 || nr >= m.rows || nc < 0 || nc >= m.cols) return;
        if (m.walls[cur] & d.bit) return;
        if (prev[idx] === undefined) { prev[idx] = cur; q.push(idx); }
      });
    }
    if (prev[m.goal] === undefined) return null;
    var path = [], at = m.goal;
    while (at !== -1) { path.push(at); at = prev[at]; }
    return path.reverse();
  }
  function mountMaze(n) {
    return function (el) {
      var m = genMaze(n), pos = m.start, moves = 0, showPath = false, won = false;
      var solution = mazePath(m) || [], onPath = {};
      solution.forEach(function (i) { onPath[i] = 1; });
      function render(note) {
        var html = '<div style="' + wrapStyle + '">' +
          '<div class="q-label">Maze #' + n + ' · ' + m.cols + '×' + m.rows + ' · seed ' + n + ' · shortest route ' + (solution.length - 1) + ' steps</div>' +
          '<div data-board tabindex="0" aria-label="Maze board. Use arrow keys or the buttons to move." style="display:grid;grid-template-columns:repeat(' + m.cols + ',1fr);max-width:420px;margin:10px auto;background:#0b1220;border-radius:6px;padding:4px">';
        for (var i = 0; i < m.walls.length; i++) {
          var w = m.walls[i], cell = i === pos ? '●' : (i === m.goal ? '★' : (i === m.start ? '⌂' : ''));
          var bg = i === pos ? '#164e63' : (i === m.goal ? '#713f12' : (showPath && onPath[i] ? '#1e3a5f' : 'transparent'));
          html += '<div style="aspect-ratio:1;display:flex;align-items:center;justify-content:center;font-size:13px;' +
            'color:' + (i === m.goal ? '#fbbf24' : '#7dd3fc') + ';background:' + bg + ';box-sizing:border-box;' +
            'border-top:2px solid ' + (w & 1 ? '#94a3b8' : 'transparent') + ';border-right:2px solid ' + (w & 2 ? '#94a3b8' : 'transparent') +
            ';border-bottom:2px solid ' + (w & 4 ? '#94a3b8' : 'transparent') + ';border-left:2px solid ' + (w & 8 ? '#94a3b8' : 'transparent') + '">' + cell + '</div>';
        }
        html += '</div><div class="q-row" style="display:flex;gap:8px;flex-wrap:wrap;justify-content:center">' +
          btn('up', '↑ Up') + btn('left', '← Left') + btn('down', '↓ Down') + btn('right', '→ Right') +
          btn('path', showPath ? 'Hide route' : 'Show route') + btn('reset', 'Reset') +
          '</div><div class="q-out" style="' + msgStyle + '">' +
          esc(note || ('Reach the ★ in the bottom-right. Moves: ' + moves + '. Click the maze, then use arrow keys — or use the buttons.')) +
          '</div></div>';
        el.innerHTML = html;
      }
      function move(name) {
        if (won) { render('Already solved in ' + moves + ' moves. Reset to run Maze #' + n + ' again.'); return; }
        var d = null;
        DIRS.forEach(function (x) { if (x.name === name) d = x; });
        if (!d) return;
        if (m.walls[pos] & d.bit) { render('🧱 Wall there. Moves: ' + moves + ' — try another direction.'); refocus(); return; }
        pos = pos + d.dr * m.cols + d.dc; moves++;
        if (pos === m.goal) {
          won = true;
          render('🎉 Goal reached in ' + moves + ' moves (shortest possible: ' + (solution.length - 1) + '). Maze #' + n + ' solved!');
        } else render('Moves: ' + moves + '. Keep heading for the ★.');
        refocus();
      }
      function refocus() {
        try { var b = el.querySelector('[data-board]'); if (b && b.focus) b.focus(); } catch (e) { /* focus is optional */ }
      }
      on(el, 'click', function (e) {
        var t = actOf(e); if (!t) return;
        var act = t.getAttribute('data-act');
        if (act === 'reset') { pos = m.start; moves = 0; won = false; showPath = false; render('Back at ⌂. Moves: 0.'); refocus(); }
        else if (act === 'path') { showPath = !showPath; render(showPath ? 'Shortest route highlighted (' + (solution.length - 1) + ' steps). Moves: ' + moves + '.' : 'Route hidden. Moves: ' + moves + '.'); refocus(); }
        else move(act);
      });
      on(el, 'keydown', function (e) {
        var map = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' };
        if (map[e.key]) { if (e.preventDefault) e.preventDefault(); move(map[e.key]); }
      });
      render();
    };
  }

  /* ================= WORD SEARCH ================= */
  var THEMES = [
    ['Animals', ['TIGER', 'PANDA', 'ZEBRA', 'OTTER', 'KOALA', 'LEMUR', 'FALCON', 'MOOSE', 'BISON', 'GECKO', 'HERON', 'WALRUS']],
    ['Space', ['PLANET', 'COMET', 'ORBIT', 'LUNAR', 'SOLAR', 'NEBULA', 'ROCKET', 'METEOR', 'GALAXY', 'COSMOS', 'ECLIPSE', 'ASTEROID']],
    ['Ocean', ['CORAL', 'WHALE', 'SHARK', 'PEARL', 'ANCHOR', 'HARBOR', 'OCTOPUS', 'DOLPHIN', 'CURRENT', 'SEAHORSE', 'TIDE', 'LAGOON']],
    ['Food', ['MANGO', 'PIZZA', 'PASTA', 'SUSHI', 'BAGEL', 'WAFFLE', 'PEACH', 'LEMON', 'COCOA', 'ALMOND', 'BANANA', 'CARROT']],
    ['Nature', ['FOREST', 'RIVER', 'MEADOW', 'CANYON', 'DESERT', 'ISLAND', 'VALLEY', 'GLACIER', 'PRAIRIE', 'SUMMIT', 'WILLOW', 'BREEZE']],
    ['Music', ['PIANO', 'GUITAR', 'VIOLIN', 'TRUMPET', 'BANJO', 'CELLO', 'FLUTE', 'HARMONY', 'RHYTHM', 'MELODY', 'CHORUS', 'DRUMS']],
    ['Sports', ['TENNIS', 'SOCCER', 'HOCKEY', 'BOXING', 'SKIING', 'ROWING', 'CYCLING', 'ARCHERY', 'FENCING', 'SURFING', 'JUDO', 'KARATE']],
    ['Colours', ['CRIMSON', 'AZURE', 'VIOLET', 'AMBER', 'IVORY', 'SCARLET', 'MAGENTA', 'OLIVE', 'INDIGO', 'MAROON', 'SAFFRON', 'TURQUOISE']],
    ['Science', ['ATOM', 'PROTON', 'NEUTRON', 'PHOTON', 'GRAVITY', 'MAGNET', 'CIRCUIT', 'CRYSTAL', 'VOLCANO', 'FOSSIL', 'OXYGEN', 'ELECTRON']],
    ['Travel', ['PASSPORT', 'JOURNEY', 'AIRPORT', 'STATION', 'LUGGAGE', 'TICKET', 'VOYAGE', 'CAMERA', 'COMPASS', 'HOTEL', 'FERRY', 'BICYCLE']]
  ];
  function genWordSearch(n) {
    var rng = rngFor('word', n), size = 12;
    var theme = THEMES[(n - 1) % THEMES.length];
    var words = shuffled(rng, theme[1]).slice(0, 8);
    var dirs = [[0, 1], [1, 0], [1, 1], [-1, 1]];
    var grid = null, placements = null, attempt, w, t;
    for (attempt = 0; attempt < 80 && !placements; attempt++) {
      grid = []; for (var i = 0; i < size * size; i++) grid.push('');
      var placed = [], failed = false;
      for (w = 0; w < words.length && !failed; w++) {
        var word = words[w], done = false;
        for (t = 0; t < 300 && !done; t++) {
          var d = dirs[Math.floor(rng() * dirs.length)];
          var r = Math.floor(rng() * size), c = Math.floor(rng() * size);
          var er = r + d[0] * (word.length - 1), ec = c + d[1] * (word.length - 1);
          if (er < 0 || er >= size || ec < 0 || ec >= size) continue;
          var ok = true, k;
          for (k = 0; k < word.length; k++) {
            var ch = grid[(r + d[0] * k) * size + (c + d[1] * k)];
            if (ch && ch !== word[k]) { ok = false; break; }
          }
          if (!ok) continue;
          for (k = 0; k < word.length; k++) grid[(r + d[0] * k) * size + (c + d[1] * k)] = word[k];
          placed.push({ word: word, r: r, c: c, dr: d[0], dc: d[1] });
          done = true;
        }
        if (!done) failed = true;
      }
      if (!failed) placements = placed;
    }
    // Placement is guaranteed in practice (12x12, 8 short words); fall back
    // defensively to horizontal rows so a mount can never crash.
    if (!placements) {
      grid = []; for (var j = 0; j < size * size; j++) grid.push('');
      placements = words.map(function (word, row) {
        for (var k = 0; k < word.length; k++) grid[row * size + k] = word[k];
        return { word: word, r: row, c: 0, dr: 0, dc: 1 };
      });
    }
    var letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    for (var f = 0; f < grid.length; f++) if (!grid[f]) grid[f] = letters[Math.floor(rng() * 26)];
    var rows = [];
    for (var r2 = 0; r2 < size; r2++) rows.push(grid.slice(r2 * size, r2 * size + size).join(''));
    return { n: n, size: size, theme: theme[0], words: words, grid: rows, placements: placements };
  }
  function mountWordSearch(n) {
    return function (el) {
      var g = genWordSearch(n), found = {}, foundCells = {}, start = null;
      function render(note) {
        var html = '<div style="' + wrapStyle + '">' +
          '<div class="q-label">Word Search #' + n + ' · ' + esc(g.theme) + ' · seed ' + n + ' · ' +
          Object.keys(found).length + '/' + g.words.length + ' found</div>' +
          '<div style="display:grid;grid-template-columns:repeat(' + g.size + ',1fr);gap:2px;max-width:420px;margin:10px auto">';
        for (var i = 0; i < g.size * g.size; i++) {
          var isStart = start === i, isFound = !!foundCells[i];
          html += '<button type="button" data-cell="' + i + '" aria-label="letter ' + esc(g.grid[Math.floor(i / g.size)][i % g.size]) + '" ' +
            'style="aspect-ratio:1;padding:0;font-size:14px;font-weight:600;border-radius:4px;cursor:pointer;' +
            'border:1px solid ' + (isStart ? '#fbbf24' : '#374151') + ';' +
            'background:' + (isFound ? '#14532d' : isStart ? '#713f12' : '#111827') + ';color:#f9fafb">' +
            esc(g.grid[Math.floor(i / g.size)][i % g.size]) + '</button>';
        }
        html += '</div><div class="q-row" style="display:flex;gap:6px;flex-wrap:wrap;justify-content:center">';
        g.words.forEach(function (word) {
          html += '<span style="padding:2px 8px;border:1px solid #374151;border-radius:999px;font-size:13px;' +
            (found[word] ? 'background:#14532d;text-decoration:line-through;color:#bbf7d0' : 'background:#111827') + '">' + esc(word) + '</span>';
        });
        html += '</div><div class="q-row" style="display:flex;gap:8px;flex-wrap:wrap;justify-content:center;margin-top:10px;align-items:center">' +
          '<input class="q-in" data-word type="text" placeholder="…or type a found word" autocomplete="off" style="flex:1 1 160px">' +
          btn('claim', 'Claim word') + btn('reset', 'Reset') + '</div>' +
          '<div class="q-out" style="' + msgStyle + '">' +
          esc(note || 'Click the first letter of a word, then its last letter (across, down or diagonal). Words may run backwards.') +
          '</div></div>';
        el.innerHTML = html;
      }
      function claim(word, cells) {
        word = String(word || '').toUpperCase().replace(/[^A-Z]/g, '');
        var rev = word.split('').reverse().join('');
        var hit = g.words.indexOf(word) >= 0 ? word : (g.words.indexOf(rev) >= 0 ? rev : null);
        if (!hit) { render('“' + word + '” is not one of the hidden words. Keep hunting!'); return; }
        if (found[hit]) { render(hit + ' is already found. ' + Object.keys(found).length + '/' + g.words.length + ' done.'); return; }
        found[hit] = 1;
        var cellsToMark = cells;
        if (!cellsToMark) {
          g.placements.forEach(function (p) {
            if (p.word === hit) {
              cellsToMark = [];
              for (var k = 0; k < hit.length; k++) cellsToMark.push((p.r + p.dr * k) * g.size + (p.c + p.dc * k));
            }
          });
        }
        (cellsToMark || []).forEach(function (i) { foundCells[i] = 1; });
        var left = g.words.length - Object.keys(found).length;
        render(left === 0 ? '🎉 All ' + g.words.length + ' ' + g.theme + ' words found — Word Search #' + n + ' complete!'
                           : '✓ Found ' + hit + '! ' + left + ' word' + (left === 1 ? '' : 's') + ' to go.');
      }
      on(el, 'click', function (e) {
        var t = e.target;
        if (t && t.getAttribute && t.getAttribute('data-cell') != null) {
          var idx = +t.getAttribute('data-cell');
          if (start === null) { start = idx; render('Start letter selected — now click the last letter of the word.'); return; }
          if (start === idx) { start = null; render('Selection cleared. Click a first letter.'); return; }
          var r1 = Math.floor(start / g.size), c1 = start % g.size, r2 = Math.floor(idx / g.size), c2 = idx % g.size;
          var dr = Math.sign(r2 - r1), dc = Math.sign(c2 - c1), len = Math.max(Math.abs(r2 - r1), Math.abs(c2 - c1)) + 1;
          start = null;
          if (!(r1 === r2 || c1 === c2 || Math.abs(r2 - r1) === Math.abs(c2 - c1))) {
            render('Words run in a straight line — across, down or diagonal. Try again.'); return;
          }
          var word = '', cells = [];
          for (var k = 0; k < len; k++) {
            var rr = r1 + dr * k, cc = c1 + dc * k;
            word += g.grid[rr][cc]; cells.push(rr * g.size + cc);
          }
          claim(word, cells);
          return;
        }
        var b = actOf(e); if (!b) return;
        var act = b.getAttribute('data-act');
        if (act === 'reset') { found = {}; foundCells = {}; start = null; render('Reset. ' + g.words.length + ' ' + g.theme + ' words are hiding again.'); }
        else if (act === 'claim') {
          var inp = el.querySelector('[data-word]');
          claim(inp ? inp.value : '', null);
        }
      });
      render();
    };
  }

  /* ================= LIGHTS OUT ================= */
  function genLights(n) {
    var rng = rngFor('lights', n), size = 4 + (n % 3); // 4x4, 5x5 or 6x6
    var presses = shuffled(rng, range(size * size)).slice(0, 5 + (n % 8));
    var board = range(size * size).map(function () { return 0; });
    function press(b, idx) {
      var r = Math.floor(idx / size), c = idx % size;
      [[0, 0], [-1, 0], [1, 0], [0, -1], [0, 1]].forEach(function (d) {
        var nr = r + d[0], nc = c + d[1];
        if (nr >= 0 && nr < size && nc >= 0 && nc < size) b[nr * size + nc] ^= 1;
      });
    }
    presses.forEach(function (p) { press(board, p); });
    if (board.every(function (v) { return !v; })) { press(board, Math.floor(size * size / 2)); presses.push(Math.floor(size * size / 2)); }
    return { n: n, size: size, board: board, solutionPresses: presses.slice() };
  }
  function mountLights(n) {
    return function (el) {
      var g = genLights(n), board = g.board.slice(), moves = 0, reveal = false;
      function lit() { return board.reduce(function (a, v) { return a + v; }, 0); }
      function render(note) {
        var html = '<div style="' + wrapStyle + '">' +
          '<div class="q-label">Lights Out #' + n + ' · ' + g.size + '×' + g.size + ' · seed ' + n + ' · ' + lit() + ' lit · ' + moves + ' presses</div>' +
          '<div style="display:grid;grid-template-columns:repeat(' + g.size + ',1fr);gap:6px;max-width:340px;margin:10px auto">';
        board.forEach(function (v, i) {
          var sol = reveal && g.solutionPresses.indexOf(i) >= 0;
          html += '<button type="button" data-cell="' + i + '" aria-label="light row ' + (Math.floor(i / g.size) + 1) + ' column ' + (i % g.size + 1) + (v ? ' on' : ' off') + '" ' +
            'style="aspect-ratio:1;font-size:20px;border-radius:10px;cursor:pointer;border:2px solid ' + (sol ? '#f472b6' : '#374151') + ';' +
            'background:' + (v ? '#f59e0b' : '#111827') + ';color:' + (v ? '#111827' : '#4b5563') + '">' + (v ? '💡' : '·') + '</button>';
        });
        html += '</div><div class="q-row" style="display:flex;gap:8px;flex-wrap:wrap;justify-content:center">' +
          btn('reset', 'Reset') + btn('reveal', reveal ? 'Hide solution' : 'Reveal solution presses') +
          '</div><div class="q-out" style="' + msgStyle + '">' +
          esc(note || 'Pressing a light toggles it and its neighbours. Turn every light off. This seeded board is guaranteed solvable.') +
          '</div></div>';
        el.innerHTML = html;
      }
      on(el, 'click', function (e) {
        var t = e.target;
        if (t && t.getAttribute && t.getAttribute('data-cell') != null) {
          var idx = +t.getAttribute('data-cell'), r = Math.floor(idx / g.size), c = idx % g.size;
          [[0, 0], [-1, 0], [1, 0], [0, -1], [0, 1]].forEach(function (d) {
            var nr = r + d[0], nc = c + d[1];
            if (nr >= 0 && nr < g.size && nc >= 0 && nc < g.size) board[nr * g.size + nc] ^= 1;
          });
          moves++;
          render(lit() === 0 ? '🎉 All lights out in ' + moves + ' presses — Lights Out #' + n + ' solved!'
                             : lit() + ' light' + (lit() === 1 ? '' : 's') + ' still on after ' + moves + ' presses.');
          return;
        }
        var b = actOf(e); if (!b) return;
        if (b.getAttribute('data-act') === 'reset') { board = g.board.slice(); moves = 0; reveal = false; render('Reset to the seeded starting board.'); }
        else if (b.getAttribute('data-act') === 'reveal') {
          reveal = !reveal;
          render(reveal ? 'Pink-outlined cells are one solving set of presses (from the starting board).' : 'Solution hidden.');
        }
      });
      render();
    };
  }

  /* ================= NONOGRAM-LITE ================= */
  function cluesFor(line) {
    var out = [], run = 0;
    line.forEach(function (v) { if (v) run++; else if (run) { out.push(run); run = 0; } });
    if (run) out.push(run);
    return out.length ? out : [0];
  }
  function genNonogram(n) {
    var rng = rngFor('nono', n), size = n % 2 ? 8 : 10, pic = [], r, c;
    for (r = 0; r < size; r++) {
      var row = [];
      for (c = 0; c < size; c++) row.push(0);
      for (c = 0; c < Math.ceil(size / 2); c++) {
        var v = rng() < 0.48 ? 1 : 0;
        row[c] = v; row[size - 1 - c] = v; // left-right symmetry: picture-like
      }
      if (!row.some(function (x) { return x; })) row[Math.floor(size / 2)] = 1;
      if (row.every(function (x) { return x; })) row[0] = 0;
      pic.push(row);
    }
    var rowClues = pic.map(cluesFor), colClues = [];
    for (c = 0; c < size; c++) {
      var col = [];
      for (r = 0; r < size; r++) col.push(pic[r][c]);
      colClues.push(cluesFor(col));
    }
    return { n: n, size: size, picture: pic, rowClues: rowClues, colClues: colClues };
  }
  function mountNonogram(n) {
    return function (el) {
      var g = genNonogram(n);
      var state = range(g.size * g.size).map(function () { return 0; }); // 0 ?, 1 filled, 2 X
      function render(note) {
        var html = '<div style="' + wrapStyle + '">' +
          '<div class="q-label">Nonogram-Lite #' + n + ' · ' + g.size + '×' + g.size + ' · seed ' + n + '</div>' +
          '<div style="display:grid;grid-template-columns:44px repeat(' + g.size + ',1fr);gap:2px;max-width:430px;margin:10px auto;align-items:stretch">' +
          '<div></div>';
        g.colClues.forEach(function (cl) {
          html += '<div style="text-align:center;font-size:11px;line-height:1.25;color:#9ca3af;align-self:end;padding-bottom:2px">' + cl.join('<br>') + '</div>';
        });
        for (var r = 0; r < g.size; r++) {
          html += '<div style="text-align:right;font-size:11px;color:#9ca3af;align-self:center;padding-right:4px">' + g.rowClues[r].join(' ') + '</div>';
          for (var c = 0; c < g.size; c++) {
            var i = r * g.size + c, v = state[i];
            html += '<button type="button" data-cell="' + i + '" aria-label="cell row ' + (r + 1) + ' column ' + (c + 1) + '" ' +
              'style="aspect-ratio:1;padding:0;font-size:13px;border-radius:3px;cursor:pointer;border:1px solid #374151;' +
              'background:' + (v === 1 ? '#38bdf8' : '#111827') + ';color:#f87171">' + (v === 2 ? '✕' : '') + '</button>';
          }
        }
        html += '</div><div class="q-row" style="display:flex;gap:8px;flex-wrap:wrap;justify-content:center">' +
          btn('check', '✓ Check clues') + btn('clear', 'Clear') + btn('reveal', 'Reveal picture') +
          '</div><div class="q-out" style="' + msgStyle + '">' +
          esc(note || 'Click a cell to cycle blank → filled → ✕. Numbers give the run lengths of filled cells in that row or column.') +
          '</div></div>';
        el.innerHTML = html;
      }
      on(el, 'click', function (e) {
        var t = e.target;
        if (t && t.getAttribute && t.getAttribute('data-cell') != null) {
          var i = +t.getAttribute('data-cell');
          state[i] = (state[i] + 1) % 3;
          render();
          return;
        }
        var b = actOf(e); if (!b) return;
        var act = b.getAttribute('data-act');
        if (act === 'clear') { state = state.map(function () { return 0; }); render('Cleared. The clues are unchanged.'); }
        else if (act === 'reveal') {
          state = [];
          g.picture.forEach(function (row) { row.forEach(function (v) { state.push(v ? 1 : 2); }); });
          render('Picture revealed for Nonogram-Lite #' + n + '. Clear it and rebuild from the clues.');
        } else if (act === 'check') {
          var okRows = 0, okCols = 0, r, c;
          for (r = 0; r < g.size; r++) {
            var row = [];
            for (c = 0; c < g.size; c++) row.push(state[r * g.size + c] === 1 ? 1 : 0);
            if (cluesFor(row).join(',') === g.rowClues[r].join(',')) okRows++;
          }
          for (c = 0; c < g.size; c++) {
            var col = [];
            for (r = 0; r < g.size; r++) col.push(state[r * g.size + c] === 1 ? 1 : 0);
            if (cluesFor(col).join(',') === g.colClues[c].join(',')) okCols++;
          }
          render(okRows === g.size && okCols === g.size
            ? '🎉 Every clue satisfied — Nonogram-Lite #' + n + ' solved!'
            : 'Clues satisfied so far: ' + okRows + '/' + g.size + ' rows and ' + okCols + '/' + g.size + ' columns.');
        }
      });
      render();
    };
  }

  /* ================= SLIDING PUZZLE ================= */
  function genSliding(n) {
    var rng = rngFor('slide', n), size = n % 5 === 0 ? 4 : 3;
    var board = range(size * size - 1).map(function (i) { return i + 1; });
    board.push(0);
    var blank = size * size - 1, last = -1, steps = size === 4 ? 140 : 70, s;
    function neighbours(idx) {
      var r = Math.floor(idx / size), c = idx % size, out = [];
      DIRS.forEach(function (d) {
        var nr = r + d.dr, nc = c + d.dc;
        if (nr >= 0 && nr < size && nc >= 0 && nc < size) out.push(nr * size + nc);
      });
      return out;
    }
    for (s = 0; s < steps; s++) {
      var opts = neighbours(blank).filter(function (i) { return i !== last; });
      var pick = opts[Math.floor(rng() * opts.length)];
      board[blank] = board[pick]; board[pick] = 0; last = blank; blank = pick;
    }
    if (board.every(function (v, i) { return v === (i + 1) % (size * size); })) {
      var nb = neighbours(blank)[0];
      board[blank] = board[nb]; board[nb] = 0;
    }
    return { n: n, size: size, board: board };
  }
  function mountSliding(n) {
    return function (el) {
      var g = genSliding(n), board = g.board.slice(), moves = 0;
      function solved() {
        return board.every(function (v, i) { return v === (i + 1) % (g.size * g.size); });
      }
      function render(note) {
        var html = '<div style="' + wrapStyle + '">' +
          '<div class="q-label">Sliding Puzzle #' + n + ' · ' + g.size + '×' + g.size + ' · seed ' + n + ' · ' + moves + ' moves</div>' +
          '<div style="display:grid;grid-template-columns:repeat(' + g.size + ',1fr);gap:6px;max-width:320px;margin:10px auto">';
        board.forEach(function (v, i) {
          var home = v && v === i + 1;
          html += '<button type="button" data-cell="' + i + '" aria-label="' + (v ? 'tile ' + v : 'blank') + '" ' +
            'style="aspect-ratio:1;font-size:22px;font-weight:700;border-radius:10px;cursor:' + (v ? 'pointer' : 'default') + ';' +
            'border:1px solid #374151;background:' + (v ? (home ? '#14532d' : '#1f2937') : '#030712') + ';color:#f9fafb">' +
            (v || '') + '</button>';
        });
        html += '</div><div class="q-row" style="display:flex;gap:8px;flex-wrap:wrap;justify-content:center">' +
          btn('reset', 'Reset scramble') +
          '</div><div class="q-out" style="' + msgStyle + '">' +
          esc(note || 'Click a tile next to the blank to slide it. Order the tiles 1–' + (g.size * g.size - 1) + ' with the blank last. Green tiles are home. This seeded scramble is guaranteed solvable.') +
          '</div></div>';
        el.innerHTML = html;
      }
      on(el, 'click', function (e) {
        var t = e.target;
        if (t && t.getAttribute && t.getAttribute('data-cell') != null) {
          var i = +t.getAttribute('data-cell'), blank = board.indexOf(0);
          var dist = Math.abs(Math.floor(i / g.size) - Math.floor(blank / g.size)) + Math.abs((i % g.size) - (blank % g.size));
          if (dist !== 1) { render('Only a tile directly beside the blank can slide. Moves: ' + moves + '.'); return; }
          board[blank] = board[i]; board[i] = 0; moves++;
          render(solved() ? '🎉 Solved in ' + moves + ' moves — Sliding Puzzle #' + n + ' complete!'
                           : 'Moves: ' + moves + '. Keep sliding tiles home.');
          return;
        }
        var b = actOf(e);
        if (b && b.getAttribute('data-act') === 'reset') {
          board = g.board.slice(); moves = 0;
          render('Back to the seeded scramble for Sliding Puzzle #' + n + '.');
        }
      });
      render();
    };
  }

  /* ================= REGISTRY (exactly 1,400) ================= */
  var seq = 0;
  function nextId() { seq++; return 's3-' + ('0000' + seq).slice(-4); }
  var n, level, size, theme;

  for (n = 1; n <= 550; n++) {
    level = SUDOKU_LEVELS[(n - 1) % SUDOKU_LEVELS.length];
    add(nextId(), '🔢', 'Sudoku Puzzle #' + n, 'Puzzles · Sudoku',
      level.label + ' seeded Sudoku #' + n + ' (about ' + level.holes + ' blanks, unique solution). Fill 1–9 in every row, column and box; check, hint or reveal.',
      mountSudoku(n));
  }
  for (n = 1; n <= 450; n++) {
    size = mazeSize(n);
    add(nextId(), '🌀', 'Maze Puzzle #' + n, 'Puzzles · Maze',
      'Seeded ' + size.cols + '×' + size.rows + ' maze #' + n + '. Move with arrow keys or buttons from ⌂ to the ★; optional shortest-route overlay.',
      mountMaze(n));
  }
  for (n = 1; n <= 250; n++) {
    theme = THEMES[(n - 1) % THEMES.length][0];
    add(nextId(), '🔤', 'Word Search #' + n, 'Puzzles · Word Search',
      theme + ' word search #' + n + ': 8 seeded words hidden in a 12×12 letter grid. Click first and last letters, or type a found word.',
      mountWordSearch(n));
  }
  for (n = 1; n <= 50; n++) {
    size = 4 + (n % 3);
    add(nextId(), '💡', 'Lights Out Puzzle #' + n, 'Puzzles · Lights Out',
      'Seeded ' + size + '×' + size + ' Lights Out #' + n + ' (guaranteed solvable). Pressing a light toggles it and its neighbours — turn them all off.',
      mountLights(n));
  }
  for (n = 1; n <= 50; n++) {
    size = n % 2 ? 8 : 10;
    add(nextId(), '🖼️', 'Nonogram-Lite Puzzle #' + n, 'Puzzles · Nonogram',
      'Seeded ' + size + '×' + size + ' nonogram-lite #' + n + '. Use the row and column run-length clues to reveal the symmetric picture.',
      mountNonogram(n));
  }
  for (n = 1; n <= 50; n++) {
    size = n % 5 === 0 ? 4 : 3;
    add(nextId(), '🧩', 'Sliding Puzzle #' + n, 'Puzzles · Sliding',
      'Seeded ' + size + '×' + size + ' sliding puzzle #' + n + ' (guaranteed solvable). Slide tiles into order with the blank last.',
      mountSliding(n));
  }

  PACK.slice(0, 1400).forEach(function (entry) { F.push(entry); });

  // Harmless verification hooks: pure generators, no state, no side effects.
  window.__s3test = {
    mulberry32: mulberry32, sudoku: genSudoku, maze: genMaze, mazePath: mazePath,
    wordSearch: genWordSearch, lights: genLights, nonogram: genNonogram, sliding: genSliding
  };
})();
