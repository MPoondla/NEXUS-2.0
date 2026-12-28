"use strict";
/* Nexus 2.0 facility scene: an animated NEXUS(R) campus on canvas.
   Buildings are clickable zones into the rest of Nexus; people walk
   between doors (tap one to talk — replies come from /api/ai with a
   local canned fallback), cars pass, and the scene follows local
   day/night unless a background is picked. Holidays are auto-detected
   by date (Christmas snowball fight, Halloween bats, fireworks, ...)
   and can be previewed from the header picker. Self-injecting: uses
   #nexusFacility if present, else inserts after the toolbar / hero.
   Pauses offscreen, hidden tab, or when toggled off (persisted);
   prefers-reduced-motion gets one static frame. */
(function () {
  if (window.__nexusFacility) return;
  window.__nexusFacility = true;

  var VW = 1200, VH = 400, BASE = 300; /* virtual scene size, building baseline */
  var ZONES = [
    { id: "search", label: "🔍 Search",    x: 30,   w: 90,  h: 140, c: "#2b6cb0", roof: "#1d4e79" },
    { id: "mega",   label: "🚀 Mega",      x: 135,  w: 90,  h: 185, c: "#5b4bc4", roof: "#40348f" },
    { id: "ultra",  label: "✨ Ultra",     x: 240,  w: 90,  h: 120, c: "#8a5aa8", roof: "#623d78" },
    { id: "ai",     label: "✦ Nexus AI®",  x: 345,  w: 300, h: 232, c: "#24507e", roof: "#173a5e", main: true },
    { id: "tools",  label: "🛠 Tools",     x: 660,  w: 90,  h: 152, c: "#9a6a1f", roof: "#6f4c14" },
    { id: "galaxy", label: "🌌 Galaxy",    x: 765,  w: 90,  h: 198, c: "#33418f", roof: "#232e66" },
    { id: "city",   label: "🏙 City",      x: 870,  w: 90,  h: 132, c: "#2c7a6b", roof: "#1e564b" },
    { id: "racing", label: "🏎 Racing",    x: 975,  w: 90,  h: 108, c: "#a03a3a", roof: "#722828" },
    { id: "media",  label: "▶ Media",      x: 1080, w: 90,  h: 162, c: "#7a3a63", roof: "#572847" }
  ];
  ZONES.forEach(function (z) { z.y = BASE - z.h; z.doorX = z.x + z.w / 2; });

  /* ---- the 14 people who work at the facility ---- */
  var CHARACTERS = [
    { name: "Maya Chen", role: "Lead Engineer · Nexus AI®", color: "#f2c14e",
      greeting: "Hi! I'm Maya — I keep the Nexus AI® building humming. Ask me anything, or tap a building to explore.",
      job: "I lead engineering in the big Nexus AI® building in the middle. Models, servers, the occasional 3 a.m. deploy — that's me.",
      tip: "Nexus tip: in Nexus AI, ask follow-up questions in the same chat — it remembers the conversation, so 'make it shorter' just works.",
      today: "We're load-testing the AI servers today, so if the lights flicker, that's science.",
      persona: "warm, precise, a little nerdy; loves explaining how things work",
      lines: ["The main building's sign took three tries to align. Worth it.", "Coffee first, then code. In that order, always.", "If a server blinks at you, blink back. Works every time."] },
    { name: "Leo Park", role: "Test Driver · Racing", color: "#ff9a9a",
      greeting: "Hey hey! Leo, Racing building. I test-drive everything with wheels around here.",
      job: "I run the Racing building — lap times, tyre choices, and making sure the cars on this road behave. Mostly.",
      tip: "Nexus tip: open Racing and try a full lap before chasing top speed — clean corners beat fast straights.",
      today: "Track's dry and the wind is kind. Perfect day to shave a tenth off my lap.",
      persona: "energetic, competitive, talks like a friendly racing driver",
      lines: ["I once raced the delivery van. The van won. We don't talk about it.", "Brake later, smile earlier. That's the whole secret.", "The red car out front? Yeah, that's my favourite too."] },
    { name: "Priya Nair", role: "Search Specialist · Search", color: "#78b2ff",
      greeting: "Hello! Priya from Search. If it exists, I can probably find it for you.",
      job: "I look after the Search building — indexing, ranking, and making sure the right answer shows up first.",
      tip: "Nexus tip: add a couple of specific words to your search instead of one vague one — 'cheap flights June' beats just 'flights'.",
      today: "We're re-indexing a mountain of pages today. The Search building is basically vibrating.",
      persona: "curious, organised, loves a good question",
      lines: ["People search for the funniest things at 2 a.m.", "A good query is half the answer.", "I alphabetise my spice rack. No regrets."] },
    { name: "Sam Ortiz", role: "Tools Tinkerer · Tools", color: "#ffb37a",
      greeting: "Howdy! Sam here — Tools building. If it can be fixed, built or automated, I'm on it.",
      job: "I run the Tools building: converters, calculators, little utilities that save you ten minutes a day.",
      tip: "Nexus tip: check the Tools page before doing anything by hand twice — there's probably a button for it.",
      today: "Sharpening every tool in the building today. Metaphorically. Mostly.",
      persona: "practical, cheerful, hands-on fixer",
      lines: ["Measure twice, click once.", "Every gadget here started as 'wouldn't it be nice if…'.", "I label my cables. Future Sam says thanks."] },
    { name: "Nova Reyes", role: "Astronomer · Galaxy", color: "#c4a6ff",
      greeting: "Greetings, earthling. Nova, from the Galaxy building. The stars say hi.",
      job: "I chart stars and planets in the Galaxy building. On clear nights, the roof telescope is mine.",
      tip: "Nexus tip: open Galaxy after dark — it's at its best when your sky is too. Try the Space background up top for a preview.",
      today: "There's a lovely planet alignment this week. I've already named my telescope's favourite view.",
      persona: "dreamy, wonder-filled, drops gentle space facts",
      lines: ["We are all made of star-stuff. Carl Sagan said it best.", "The Moon is drifting away 3.8 cm a year. Slowest breakup ever.", "Somewhere out there, a star is exploding right on schedule."] },
    { name: "June Kim", role: "City Planner · City", color: "#73dfbd",
      greeting: "Hi there! June, City building. I plan the streets everyone here walks on.",
      job: "I design the City building's neighbourhoods — roads, parks, and where the next café should go.",
      tip: "Nexus tip: in City, zoom out before you build — a good layout saves a lot of bulldozing later.",
      today: "We're planting trees along the main road today. Shade is infrastructure too.",
      persona: "thoughtful, civic-minded, loves neighbourhoods",
      lines: ["Every great city starts with a good sidewalk.", "I judge a place by its benches.", "Traffic is just a design problem wearing a costume."] },
    { name: "Kai Tanaka", role: "Media Producer · Media", color: "#9be7ff",
      greeting: "Yo! Kai, Media building. I make the videos, music and podcasts around here.",
      job: "I produce media — editing, mixing, and making sure everything sounds good on tiny phone speakers.",
      tip: "Nexus tip: the Media section is great for a break between tasks. Queue something short, recharge, come back.",
      today: "Cutting a highlight reel today. The facility has never looked this cinematic.",
      persona: "upbeat, creative, pop-culture savvy",
      lines: ["Every great video is 90% good audio.", "I have a playlist for every mood. Yes, even 'fixing spreadsheets'.", "The camera loves this campus at sunset."] },
    { name: "Rosa Diaz", role: "Launch Coordinator · Mega", color: "#f7f0d0",
      greeting: "¡Hola! Rosa from Mega. I coordinate the big launches — the bigger, the better.",
      job: "Mega is where the huge projects live, and I keep their launches on schedule. Countdowns are my love language.",
      tip: "Nexus tip: Mega is where the newest, biggest features land first — worth a peek when you want the wow stuff.",
      today: "Launch checklist day. Forty-two items, zero drama so far. Knock on wood.",
      persona: "organised, enthusiastic, thrives on big projects",
      lines: ["A launch is just a party with a deadline.", "I dream in checklists.", "Mega problems, mega solutions."] },
    { name: "Felix Braun", role: "Experience Designer · Ultra", color: "#a8e063",
      greeting: "Hello, hello. Felix, Ultra building. I make things beautiful and effortless.",
      job: "Ultra is our design studio — I polish interfaces until they feel invisible. Good design is quiet.",
      tip: "Nexus tip: try the background picker above the facility — Sunset and Space are my personal favourites.",
      today: "Redesigning a button today. One button. It matters more than you'd think.",
      persona: "refined, playful about design, notices details",
      lines: ["White space is not empty space.", "If you noticed the design, I failed. If you smiled, I succeeded.", "Kerning. That's it. That's the whole personality."] },
    { name: "Ivy Walsh", role: "Groundskeeper · Campus Gardens", color: "#5cb87a",
      greeting: "Well hello! Ivy — I look after the trees, lawns and flowerbeds around the facility.",
      job: "I keep the campus green: the trees you see, the grass, the seasonal flowers. Plants are my coworkers.",
      tip: "Nexus tip: pick the Forest background up top and the whole campus goes green — my kind of view.",
      today: "The trees are thirsty and the lawn is showing off. A good day to be outside.",
      persona: "gentle, earthy, talks about plants like friends",
      lines: ["Talk to your plants. Mine insist on it.", "That tree by the Tools building? Planted it myself.", "Rain is just the sky doing my job for a day."] },
    { name: "Omar Haddad", role: "Night Watch · Security", color: "#8fa8c8",
      greeting: "Evening — well, whenever it is. Omar, night watch. I keep the facility safe after dark.",
      job: "I patrol the campus at night, check the doors, and know every lit window by heart.",
      tip: "Nexus tip: switch the background to Night and you'll see my shift — lit windows, headlights, the lot.",
      today: "Quiet rounds today. The stars over Galaxy building are putting on a show.",
      persona: "calm, dry-humoured, observant",
      lines: ["Nothing happens at 3 a.m. That's exactly how I like it.", "I know which floorboard creaks in every building.", "The Moon and I have an understanding."] },
    { name: "Tess Morgan", role: "Data Analyst · Weather & Numbers", color: "#ffd166",
      greeting: "Hi! Tess — I crunch the facility's numbers and watch the weather like it owes me money.",
      job: "I analyse data for the whole campus: usage, trends, and whether it'll rain on the picnic.",
      tip: "Nexus tip: the facility follows your local time in Auto mode — dawn, day, dusk and night, just like outside.",
      today: "Charts are up, skies are interesting. Statistically, a great day.",
      persona: "sharp, witty, loves a good statistic",
      lines: ["Correlation isn't causation, but it is a great party trick.", "I forecast the picnic weather. I am never wrong twice.", "Numbers don't lie; they just need context."] },
    { name: "Ben Carter", role: "Courier · Deliveries", color: "#e07a5f",
      greeting: "Hey! Ben — I deliver packages between all the buildings. Fastest legs on campus.",
      job: "I run deliveries building to building: parts for Tools, props for Media, snacks for everyone.",
      tip: "Nexus tip: the buttons under the facility jump straight to each building — faster than even me.",
      today: "Fourteen deliveries before lunch. My step counter is thrilled.",
      persona: "friendly, speedy, knows everyone on campus",
      lines: ["I know every shortcut between these buildings.", "Fragile stickers fear me. I am gentle.", "Someone ordered a LOT of sticky notes again."] },
    { name: "Ada Novak", role: "Mathematician · Pi & Puzzles", color: "#f4a6c0",
      greeting: "Hello! Ada — mathematician. I keep the facility's numbers honest. Pi sends its regards.",
      job: "I work on the maths behind Nexus — algorithms, puzzles, and making sure 3.14159… behaves.",
      tip: "Nexus tip: preview Pi Day in the holiday picker up top. Floating π everywhere. You're welcome.",
      today: "Working on a proof today. It's going well, which in maths means 'not yet disproven'.",
      persona: "bright, precise, playful about maths",
      lines: ["Pi goes on forever. So does my enthusiasm.", "There are two types of people: those who love maths, and those who haven't met me.", "I celebrate March 14th like it's a birthday. It kind of is."] }
  ];

  function go(id) {
    var el;
    function scrollTo(sel, focusSel) {
      el = document.querySelector(sel);
      if (el) el.scrollIntoView({ behavior: "smooth" });
      if (focusSel) setTimeout(function () { var f = document.querySelector(focusSel); if (f) f.focus({ preventScroll: true }); }, 450);
    }
    function clickBtn(sel) { el = document.querySelector(sel); if (el) { el.click(); return true; } return false; }
    if (id === "search") scrollTo("#search", "#q");
    else if (id === "ai") scrollTo("#ai", "#aiInput");
    else if (id === "media") scrollTo("#media");
    else if (id === "tools") location.href = "/tools";
    else if (id === "racing") location.href = "/game";
    else if (id === "mega") { if (!clickBtn("#megaBtn") && window.Mega && Mega.openHub) Mega.openHub(); }
    else if (id === "ultra") { if (!clickBtn("#ultraBtn") && window.Ultra && Ultra.open) Ultra.open(); }
    else if (id === "galaxy") { if (!clickBtn("#galaxyBtn") && window.Galaxy && Galaxy.open) Galaxy.open(); }
    else if (id === "city") {
      if (!clickBtn("#cityBtn") && !clickBtn("[data-city-open]")) {
        if (window.NexusCity && NexusCity.open) NexusCity.open();
        else if (window.City && City.open) City.open();
        else if (document.querySelector("#nexusCity")) scrollTo("#nexusCity");
        else location.hash = "city";
      }
    }
  }

  /* ---- holidays ---- */
  var HOLIDAYS = {
    christmas: "🎄 Christmas", halloween: "🎃 Halloween", july4: "🎆 July 4",
    newyear: "🎊 New Year", valentine: "💘 Valentine's Day", easter: "🐰 Easter",
    thanksgiving: "🦃 Thanksgiving", stpatrick: "☘️ St Patrick's Day", pi: "π Pi Day"
  };
  function easterSunday(y) { /* Anonymous Gregorian computus */
    var a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4;
    var f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
    var h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4;
    var l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
    var month = Math.floor((h + l - 7 * m + 114) / 31);
    var day = ((h + l - 7 * m + 114) % 31) + 1;
    return new Date(y, month - 1, day);
  }
  function autoHoliday(now) {
    now = now || new Date();
    var y = now.getFullYear(), mo = now.getMonth() + 1, d = now.getDate();
    var today = new Date(y, mo - 1, d);
    function dayDiff(a, b) { return Math.round((a - b) / 86400000); }
    if ((mo === 12 && d === 31) || (mo === 1 && d === 1)) return "newyear";
    if (mo === 12 && d >= 1 && d <= 26) return "christmas";
    if (mo === 10 && d >= 25) return "halloween";
    if (mo === 7 && (d === 3 || d === 4)) return "july4";
    if (mo === 2 && d === 14) return "valentine";
    if (mo === 3 && d === 17) return "stpatrick";
    if (mo === 3 && d === 14) return "pi";
    var easter = easterSunday(y), ed = dayDiff(today, easter);
    if (ed >= -2 && ed <= 1) return "easter"; /* Easter weekend Fri–Mon */
    /* Thanksgiving: 4th Thursday of November, that whole week (Mon–Sun) */
    var first = new Date(y, 10, 1);
    var thu = 1 + ((4 - first.getDay() + 7) % 7) + 21;
    var thanks = new Date(y, 10, thu), td = dayDiff(today, thanks);
    if (td >= -3 && td <= 3) return "thanksgiving";
    return null;
  }

  /* ---- colour helpers ---- */
  function shade(hex, f) { /* f>0 mix to white, f<0 mix to black */
    var n = parseInt(String(hex).replace("#", ""), 16);
    if (isNaN(n)) return hex;
    var r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255, t = f > 0 ? 255 : 0, p = Math.abs(f);
    function mix(v) { return Math.round(v + (t - v) * p); }
    return "rgb(" + mix(r) + "," + mix(g) + "," + mix(b) + ")";
  }
  function luminance(hex) {
    var n = parseInt(String(hex).replace("#", ""), 16);
    if (isNaN(n)) return 0.5;
    return (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
  }
  function store(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function read(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }

  function init() {
    var host = document.querySelector("#nexusFacility");
    if (!host) {
      host = document.createElement("div");
      host.id = "nexusFacility";
      var anchor = document.querySelector(".nx-toolbar") || document.querySelector(".hero");
      if (anchor && anchor.parentNode) anchor.after(host);
      else (document.querySelector("main") || document.body).prepend(host);
    }
    if (host.dataset.facilityReady) return;
    host.dataset.facilityReady = "1";

    var shown = read("nexus2-facility") !== "0";
    var reduced = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;

    /* background + holiday choices (persisted) */
    var BG_OPTIONS = ["auto", "day", "sunset", "night", "space", "snow", "beach", "forest", "custom"];
    var bgChoice = read("nexus2-facility-bg");
    if (BG_OPTIONS.indexOf(bgChoice) < 0) bgChoice = "auto";
    var customColor = read("nexus2-facility-bg-custom");
    if (!/^#[0-9a-f]{6}$/i.test(customColor || "")) customColor = "#3a6ea5";
    var HOL_OPTIONS = ["auto", "none"].concat(Object.keys(HOLIDAYS));
    var holChoice = read("nexus2-facility-holiday");
    if (HOL_OPTIONS.indexOf(holChoice) < 0) holChoice = "auto";
    var bright = parseInt(read("nexus2-facility-bright"), 10);
    if (!(bright >= 40 && bright <= 160)) bright = 100;
    function effHoliday() {
      if (holChoice === "none") return null;
      if (holChoice === "auto") return autoHoliday(new Date());
      return holChoice;
    }

    host.classList.add("nexus-facility");
    host.innerHTML =
      '<div class="nexus-facility-head"><span class="nexus-facility-title">🏭 NEXUS® Facility</span>' +
      '<span class="nexus-facility-hint">Click a building to go there — or tap a person to talk, or go first-person in their body.</span>' +
      '<span class="nexus-facility-controls">' +
      '<label class="nexus-facility-picker">Background <select class="nexus-facility-bg" aria-label="Facility background">' +
      '<option value="auto">🌗 Auto (time)</option><option value="day">☀️ Day</option>' +
      '<option value="sunset">🌇 Sunset</option><option value="night">🌙 Night</option>' +
      '<option value="space">🚀 Space</option><option value="snow">❄️ Snow</option>' +
      '<option value="beach">🏖 Beach</option><option value="forest">🌲 Forest</option>' +
      '<option value="custom">🎨 Custom color</option></select>' +
      '<input type="color" class="nexus-facility-bg-color" aria-label="Custom background color" title="Pick a custom sky color"></label>' +
      '<label class="nexus-facility-picker">Holiday <select class="nexus-facility-holiday" aria-label="Facility holiday">' +
      '<option value="auto">🎉 Auto holiday</option><option value="none">None</option>' +
      Object.keys(HOLIDAYS).map(function (k) { return '<option value="' + k + '">' + HOLIDAYS[k] + "</option>"; }).join("") +
      "</select></label>" +
      '<label class="nexus-facility-picker">☀️ Brightness <input type="range" class="nexus-facility-bright" min="40" max="160" step="5" aria-label="Facility brightness" title="Facility brightness — double-click to reset"> <span class="nexus-facility-bright-val"></span></label>' +
      '<button type="button" class="nexus-facility-talk">💬 Talk to someone</button>' +
      "</span>" +
      '<button type="button" class="nexus-facility-toggle" aria-expanded="true"></button></div>' +
      '<div class="nexus-facility-stage">' +
      '<canvas tabindex="0" role="img" aria-label="Animated NEXUS facility campus with clickable buildings and people you can tap to talk or go first-person"></canvas>' +
      '<div class="nexus-facility-choice" hidden role="dialog" aria-label="Talk, or go first-person">' +
      '<button type="button" class="nch-close" aria-label="Close choices">✕</button>' +
      '<div class="nch-name"></div><div class="nch-role"></div>' +
      '<div class="nch-btns">' +
      '<button type="button" class="nch-talk">💬 Talk</button>' +
      '<button type="button" class="nch-fp">👁️ Go first-person</button>' +
      "</div></div>" +
      '<div class="nexus-facility-fp" hidden>' +
      '<div class="nfp-top"><div class="nfp-who"><div class="nfp-name"></div><div class="nfp-role"></div></div>' +
      '<button type="button" class="nfp-exit">✕ Exit body</button></div>' +
      '<div class="nfp-joy" role="application" aria-label="Walk joystick — drag up to walk forward, sideways to turn"><div class="nfp-joy-knob"></div></div>' +
      '<div class="nfp-turn">' +
      '<button type="button" data-turn="-1" aria-label="Turn left">◀</button>' +
      '<button type="button" data-turn="1" aria-label="Turn right">▶</button></div>' +
      '<div class="nfp-hint">WASD / arrows walk · A/D, Q/E or drag to turn · Shift fast · Esc exit body</div>' +
      "</div></div>" +
      '<div class="nexus-facility-chat" hidden>' +
      '<div class="nfc-head"><div class="nfc-avatar" aria-hidden="true"></div>' +
      '<div class="nfc-who"><div class="nfc-name"></div><div class="nfc-role"></div></div>' +
      '<button type="button" class="nfc-close" aria-label="Close conversation">✕</button></div>' +
      '<div class="nfc-log" aria-live="polite"></div>' +
      '<div class="nfc-chips">' +
      ["What do you do here?", "Tell me a Nexus tip", "What's happening today?", "Bye"].map(function (q) {
        return '<button type="button" class="nfc-chip" data-q="' + q + '">' + q + "</button>";
      }).join("") + "</div>" +
      '<form class="nfc-form"><input class="nfc-input" type="text" autocomplete="off" aria-label="Your message">' +
      '<button type="submit" class="nfc-send">Send</button></form></div>' +
      '<div class="nexus-facility-zones">' +
      ZONES.map(function (z) { return '<button type="button" data-facility-go="' + z.id + '">' + z.label + "</button>"; }).join("") +
      "</div>";
    var canvas = host.querySelector("canvas"), ctx = canvas.getContext("2d");
    var toggle = host.querySelector(".nexus-facility-toggle");
    var bgSel = host.querySelector(".nexus-facility-bg");
    var bgColor = host.querySelector(".nexus-facility-bg-color");
    var holSel = host.querySelector(".nexus-facility-holiday");
    var brightSel = host.querySelector(".nexus-facility-bright");
    var brightVal = host.querySelector(".nexus-facility-bright-val");
    var talkBtn = host.querySelector(".nexus-facility-talk");
    bgSel.value = bgChoice; bgColor.value = customColor; holSel.value = holChoice;
    function applyBright() {
      brightSel.value = bright;
      brightVal.textContent = bright + "%";
      canvas.style.filter = bright === 100 ? "" : "brightness(" + bright + "%)";
    }
    applyBright();

    /* ---- scene actors ---- */
    function randDoor() { return ZONES[Math.floor(Math.random() * ZONES.length)].doorX; }
    var people = CHARACTERS.map(function (ch, i) {
      var lane = 306 + Math.random() * 14;
      var z = 95 + (lane - 306) * 3; /* first-person depth: 0 = building fronts, ~95-137 = sidewalk */
      return {
        char: ch, name: ch.name, first: ch.name.split(" ")[0], role: ch.role, color: ch.color,
        x: 40 + Math.random() * (VW - 80), lane: lane, z: z, targetZ: z,
        target: randDoor(), speed: 22 + Math.random() * 26,
        phase: Math.random() * 6.28, pause: 0, scale: 0.85 + Math.random() * 0.35,
        talking: false, lineIdx: Math.floor(Math.random() * ch.lines.length),
        fpBubble: "", fpBubbleUntil: 0, greetCdUntil: 0
      };
    });
    var carColors = ["#d9534f", "#4a90d9", "#e8b93e", "#5cb87a", "#b8c4d4"];
    var cars = [], i;
    for (i = 0; i < 5; i++) {
      var dir = i % 2 ? -1 : 1;
      cars.push({ x: Math.random() * VW, dir: dir, lane: dir > 0 ? 348 : 372, speed: 90 + Math.random() * 90, color: carColors[i % carColors.length] });
    }
    var clouds = [];
    for (i = 0; i < 6; i++) clouds.push({ x: Math.random() * VW, y: 18 + Math.random() * 60, s: 0.7 + Math.random() * 0.9, v: 4 + Math.random() * 7 });
    var trees = [118, 228, 338, 652, 758, 862, 968, 1072, 1180];
    var forestTrees = [18, 118, 168, 228, 288, 338, 652, 712, 758, 812, 862, 918, 968, 1022, 1072, 1132, 1186];
    var stars = [];
    for (i = 0; i < 170; i++) stars.push({ x: Math.random() * VW, y: Math.random() * 200, r: Math.random() * 1.4 + 0.4, tw: Math.random() * 6.28 });

    /* holiday / weather particle fields (motion comes from t, so a
       reduced-motion static frame still shows the scene) */
    function field(n, fn) { var a = []; for (var j = 0; j < n; j++) a.push(fn(j)); return a; }
    var flakes = field(150, function () { return { x: Math.random() * VW, y: Math.random() * VH, r: 1 + Math.random() * 2.4, v: 18 + Math.random() * 34, sway: Math.random() * 6.28 }; });
    var leaves = field(60, function () { return { x: Math.random() * VW, y: Math.random() * VH, r: 3 + Math.random() * 4, v: 14 + Math.random() * 22, sway: Math.random() * 6.28, c: ["#d97b2f", "#c44b2a", "#e8a93e", "#a83a2a"][Math.floor(Math.random() * 4)] }; });
    var hearts = field(34, function () { return { x: 30 + Math.random() * (VW - 60), y: Math.random() * VH, s: 5 + Math.random() * 8, v: 12 + Math.random() * 20, sway: Math.random() * 6.28, c: ["#ff5a7a", "#ff8fab", "#e63950", "#ffb3c1"][Math.floor(Math.random() * 4)] }; });
    var confetti = field(90, function () { return { x: Math.random() * VW, y: Math.random() * VH, w: 4 + Math.random() * 5, v: 26 + Math.random() * 40, sway: Math.random() * 6.28, c: ["#ffd94d", "#ff5a7a", "#4a90d9", "#5cb87a", "#c4a6ff"][Math.floor(Math.random() * 5)] }; });
    var symbols = field(26, function (j) { return { x: 30 + Math.random() * (VW - 60), y: Math.random() * 260, s: 16 + Math.random() * 22, v: 6 + Math.random() * 12, sway: Math.random() * 6.28, txt: ["π", "∑", "√", "∞", "÷", "3.14", "π²", "Δ"][j % 8] }; });
    var bats = field(7, function (j) { return { off: j / 7, y: 40 + Math.random() * 90, v: 55 + Math.random() * 45, flap: Math.random() * 6.28 }; });
    var bursts = field(7, function (j) { return { x: 90 + Math.random() * (VW - 180), y: 55 + Math.random() * 105, off: j * 0.83 + Math.random() * 0.4, c: ["#ffd94d", "#ff5a7a", "#6ec3ff", "#7dff9a", "#c4a6ff", "#ffffff"][j % 6] }; });
    var clovers = field(26, function () { return { x: 16 + Math.random() * (VW - 32), y: BASE + 8 + Math.random() * 14, s: 3 + Math.random() * 3 }; });
    var eggs = field(16, function (j) { return { x: 36 + j * 72 + Math.random() * 30, y: BASE + 13 + Math.random() * 9, c: ["#ff8fab", "#8ecae6", "#ffd166", "#95d5b2", "#c4a6ff", "#ffb37a"][j % 6] }; });

    function phase() {
      var h = new Date().getHours() + new Date().getMinutes() / 60;
      if (h >= 19 || h < 6) return "night";
      if (h < 8.5) return "dawn";
      if (h >= 17) return "dusk";
      return "day";
    }
    var SKY = { /* [skyTop, skyBottom, ground, road] */
      day:    ["#7ec3ee", "#cfeafb", "#5da85f", "#8a8f96"],
      dawn:   ["#f2a56b", "#f7d9a8", "#4c8a52", "#7d828a"],
      dusk:   ["#5a4a8a", "#e08a5a", "#3d7350", "#6d727c"],
      night:  ["#060d24", "#12264a", "#1d4030", "#3c424c"],
      sunset: ["#3b2d6b", "#ff8c5a", "#3d7350", "#6d727c"],
      space:  ["#02030d", "#0d1433", "#343a52", "#232840"],
      snow:   ["#a8c8e8", "#eaf4fc", "#f7fbff", "#9aa7b5"],
      beach:  ["#4db8e8", "#c8f0fc", "#f2dd9e", "#d9c08a"],
      forest: ["#6fb8d8", "#d8f0d8", "#2e8b47", "#6b6f66"]
    };
    function resolveScene() {
      var kind = bgChoice === "auto" ? phase() : bgChoice;
      var pal, lit = false, shadeAlpha = 0;
      if (kind === "custom") {
        pal = [customColor, shade(customColor, 0.55), shade(customColor, -0.35), shade(customColor, -0.55)];
        lit = luminance(customColor) < 0.42;
        shadeAlpha = lit ? 0.3 : 0;
      } else {
        pal = SKY[kind] || SKY.day;
        lit = kind === "night" || kind === "space" || kind === "sunset";
        shadeAlpha = kind === "night" || kind === "space" ? 0.38 : kind === "sunset" ? 0.16 : 0;
      }
      return { kind: kind, pal: pal, lit: lit, shadeAlpha: shadeAlpha };
    }

    /* ---- small drawing helpers ---- */
    function circle(x, y, r, fill) { ctx.fillStyle = fill; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.29); ctx.fill(); }
    function heart(x, y, s, fill) {
      ctx.fillStyle = fill; ctx.beginPath();
      ctx.moveTo(x, y + s * 0.9);
      ctx.bezierCurveTo(x - s * 1.4, y - s * 0.1, x - s * 0.7, y - s * 1.2, x, y - s * 0.35);
      ctx.bezierCurveTo(x + s * 0.7, y - s * 1.2, x + s * 1.4, y - s * 0.1, x, y + s * 0.9);
      ctx.fill();
    }
    function pumpkin(x, y, s, face) {
      ctx.fillStyle = "#e07b24";
      ctx.beginPath(); ctx.ellipse(x, y, 15 * s, 11 * s, 0, 0, 6.29); ctx.fill();
      ctx.strokeStyle = "rgba(150,70,10,.55)"; ctx.lineWidth = 1.4 * s;
      [-8, 0, 8].forEach(function (o) { ctx.beginPath(); ctx.ellipse(x + o * s, y, 6 * s, 10.5 * s, 0, 0, 6.29); ctx.stroke(); });
      ctx.fillStyle = "#3d7350"; ctx.fillRect(x - 2 * s, y - 15 * s, 4 * s, 6 * s);
      if (face) {
        ctx.fillStyle = "#ffd94d";
        [-6, 6].forEach(function (o) {
          ctx.beginPath(); ctx.moveTo(x + (o - 3) * s, y - 2 * s); ctx.lineTo(x + (o + 3) * s, y - 2 * s); ctx.lineTo(x + o * s, y - 7 * s); ctx.closePath(); ctx.fill();
        });
        ctx.beginPath();
        ctx.moveTo(x - 8 * s, y + 3 * s); ctx.lineTo(x - 4 * s, y + 7 * s); ctx.lineTo(x, y + 3 * s);
        ctx.lineTo(x + 4 * s, y + 7 * s); ctx.lineTo(x + 8 * s, y + 3 * s); ctx.lineTo(x + 5 * s, y + 9 * s);
        ctx.lineTo(x - 5 * s, y + 9 * s); ctx.closePath(); ctx.fill();
      }
    }
    function clover(x, y, s) {
      ctx.fillStyle = "#2e9e4f";
      [[-s, 0], [s, 0], [0, -s]].forEach(function (o) { ctx.beginPath(); ctx.arc(x + o[0], y + o[1], s, 0, 6.29); ctx.fill(); });
      ctx.strokeStyle = "#2e9e4f"; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(x, y + s * 0.5); ctx.lineTo(x + s * 0.6, y + s * 2); ctx.stroke();
    }
    function figure(x, feetY, s, color, swing, opts) {
      opts = opts || {};
      var bob = opts.bob || 0, hipY = feetY - 13 * s - bob, headY = hipY - 13 * s;
      ctx.strokeStyle = "#26303c"; ctx.lineWidth = 2.4 * s; ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(x, hipY); ctx.lineTo(x + swing, feetY);
      ctx.moveTo(x, hipY); ctx.lineTo(x - swing, feetY);
      ctx.stroke();
      ctx.strokeStyle = color; ctx.lineWidth = 3.4 * s;
      ctx.beginPath(); ctx.moveTo(x, hipY); ctx.lineTo(x, headY + 5 * s); ctx.stroke();
      ctx.lineWidth = 2.2 * s;
      var shY = headY + 8 * s, dir = opts.dir || 1;
      ctx.beginPath();
      ctx.moveTo(x, shY); ctx.lineTo(x - swing * 0.8, hipY - 2);
      if (opts.pose === "throw") {
        var a = -2.5 + (opts.poseT || 0) * 2.6;
        ctx.moveTo(x, shY); ctx.lineTo(x + Math.cos(a) * dir * 13 * s, shY + Math.sin(a) * 13 * s);
      } else if (opts.pose === "pat") {
        ctx.moveTo(x, shY); ctx.lineTo(x + dir * 12 * s, shY - 8 * s + Math.sin((opts.poseT || 0) * 9) * 4 * s);
      } else {
        ctx.moveTo(x, shY); ctx.lineTo(x + swing * 0.8, hipY - 2);
      }
      ctx.stroke();
      circle(x, headY, 4.6 * s, "#e8b98d");
      if (opts.hat) {
        ctx.fillStyle = opts.hat;
        ctx.beginPath(); ctx.arc(x, headY - 1.5 * s, 4.8 * s, Math.PI, 6.29); ctx.fill();
        ctx.fillRect(x - 5.5 * s, headY - 2.2 * s, 11 * s, 2 * s);
        circle(x, headY - 6.4 * s, 1.8 * s, "#ffffff");
      }
      if (opts.scarf) { ctx.fillStyle = opts.scarf; ctx.fillRect(x - 4 * s, headY + 4 * s, 8 * s, 3 * s); }
      return { headY: headY, hipY: hipY };
    }

    /* ---- holiday overlays ---- */
    function drawFireworks(t) {
      bursts.forEach(function (b) {
        var period = 3.4, age = (t + b.off) % period;
        if (age < 0.55) { /* rocket rising */
          var u = age / 0.55, ry = BASE - (BASE - b.y) * u;
          circle(b.x, ry, 2.4, "#ffffff");
          ctx.fillStyle = "rgba(255,220,150,.6)"; ctx.fillRect(b.x - 1, ry + 3, 2, 12 * (1 - u) + 4);
          return;
        }
        var a2 = age - 0.55;
        if (a2 > 1.5) return;
        var R = 14 + a2 * 62, alpha = Math.max(0, 1 - a2 / 1.5);
        ctx.globalAlpha = alpha;
        for (var k = 0; k < 26; k++) {
          var ang = k / 26 * 6.283, rr = R * (k % 2 ? 0.72 : 1);
          circle(b.x + Math.cos(ang) * rr, b.y + Math.sin(ang) * rr + a2 * a2 * 26, 2.2, b.c);
        }
        circle(b.x, b.y + a2 * a2 * 26, 3, "#ffffff");
        ctx.globalAlpha = 1;
      });
    }
    function drawSnowfall(t, alpha) {
      ctx.fillStyle = "rgba(255,255,255," + alpha + ")";
      flakes.forEach(function (f) {
        var y = (f.y + t * f.v) % (VH + 12) - 6;
        var x = f.x + Math.sin(t * 1.3 + f.sway) * 12;
        ctx.beginPath(); ctx.arc(x, y, f.r, 0, 6.29); ctx.fill();
      });
    }
    function drawChristmas(t, scene) {
      /* string lights along every roof + wreath on the main door */
      var bulbCols = ["#ff5a5a", "#ffd94d", "#5aff8a", "#5ab8ff", "#ff8aff"];
      ZONES.forEach(function (z, zi) {
        for (var bx = z.x + 4; bx < z.x + z.w; bx += 13) {
          var on = Math.sin(t * 4 + bx * 0.7 + zi) > -0.25;
          circle(bx, z.y - 3 + Math.sin(bx * 0.4) * 1.5, on ? 2.6 : 1.7,
            on ? bulbCols[Math.floor(bx / 13 + zi) % bulbCols.length] : "rgba(120,120,120,.7)");
        }
      });
      var main = ZONES[3];
      ctx.strokeStyle = "#2e7d46"; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.arc(main.doorX, BASE - 52, 11, 0, 6.29); ctx.stroke();
      circle(main.doorX, BASE - 63, 3, "#e63950"); circle(main.doorX - 10, BASE - 46, 2.4, "#ffd94d"); circle(main.doorX + 10, BASE - 46, 2.4, "#ffd94d");

      /* decorated tree on the plaza */
      var tx = 412, ty = BASE + 18;
      ctx.fillStyle = "#5a4030"; ctx.fillRect(tx - 5, ty - 16, 10, 16);
      [[52, 0], [42, 34], [30, 64]].forEach(function (layer) {
        ctx.fillStyle = scene.lit ? "#17522f" : "#1f7a3d";
        ctx.beginPath();
        ctx.moveTo(tx - layer[0], ty - 12 - layer[1]);
        ctx.lineTo(tx + layer[0], ty - 12 - layer[1]);
        ctx.lineTo(tx, ty - 62 - layer[1]);
        ctx.closePath(); ctx.fill();
      });
      for (var li = 0; li < 26; li++) {
        var ly = ty - 24 - li * 4.4, spread = 46 - li * 1.55;
        var lx = tx + Math.sin(li * 2.4) * spread * 0.85;
        var blink = Math.sin(t * 5 + li * 1.7) > 0;
        circle(lx, ly, blink ? 3 : 2, blink ? bulbCols[li % bulbCols.length] : "rgba(150,150,150,.8)");
      }
      ctx.fillStyle = "#ffd94d"; ctx.font = "20px system-ui, Arial, sans-serif"; ctx.textAlign = "center";
      ctx.fillText("★", tx, ty - 132);

      /* snowman being built, kid patting the head into place */
      var sx = 592, sy = BASE + 20;
      circle(sx, sy - 16, 19, "#ffffff"); circle(sx, sy - 44, 13.5, "#ffffff");
      var wob = Math.sin(t * 9) * 0.8;
      circle(sx + wob, sy - 64, 9.5, "#ffffff");
      ctx.strokeStyle = "rgba(160,190,220,.8)"; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.arc(sx, sy - 16, 19, 0, 6.29); ctx.stroke();
      circle(sx + wob - 3.4, sy - 67, 1.5, "#26303c"); circle(sx + wob + 3.4, sy - 67, 1.5, "#26303c");
      ctx.fillStyle = "#e07b24";
      ctx.beginPath(); ctx.moveTo(sx + wob, sy - 64); ctx.lineTo(sx + wob + 13, sy - 62); ctx.lineTo(sx + wob, sy - 60); ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#e63950"; ctx.fillRect(sx - 10, sy - 56, 20, 5); ctx.fillRect(sx + 5, sy - 52, 6, 14);
      circle(sx, sy - 44, 1.8, "#26303c"); circle(sx, sy - 37, 1.8, "#26303c");
      ctx.strokeStyle = "#5a4030"; ctx.lineWidth = 2.6; ctx.lineCap = "round";
      ctx.beginPath(); ctx.moveTo(sx - 12, sy - 46); ctx.lineTo(sx - 27, sy - 58); ctx.stroke();
      figure(sx + 34, sy + 2, 0.78, "#4a90d9", 0, { pose: "pat", poseT: t, dir: -1, hat: "#e63950", scarf: "#ffd94d" });

      /* kids' snowball fight */
      var ax = 168, bx2 = 292, fy = BASE + 34, period = 2.6;
      var cyc = Math.floor(t / period), ph = (t % period) / period;
      var aThrows = cyc % 2 === 0;
      var throwerX = aThrows ? ax : bx2, targetX = aThrows ? bx2 : ax;
      figure(ax, fy, 0.74, "#e63950", 0, { pose: aThrows ? "throw" : null, poseT: Math.min(1, ph / 0.3), dir: 1, hat: "#2b6cb0", scarf: "#ffffff" });
      figure(bx2, fy, 0.74, "#2b6cb0", 0, { pose: aThrows ? null : "throw", poseT: Math.min(1, ph / 0.3), dir: -1, hat: "#e63950", scarf: "#ffd94d" });
      if (ph >= 0.18 && ph <= 0.78) {
        var u = (ph - 0.18) / 0.6;
        var ballX = throwerX + (targetX - throwerX) * u;
        var ballY = (fy - 30) - Math.sin(u * Math.PI) * 56 + u * 6;
        circle(ballX, ballY, 4.2, "#ffffff");
        ctx.strokeStyle = "rgba(160,190,220,.9)"; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.arc(ballX, ballY, 4.2, 0, 6.29); ctx.stroke();
      } else if (ph > 0.78 && ph < 0.95) { /* splat! */
        ctx.fillStyle = "rgba(255,255,255,.95)";
        for (var s2 = 0; s2 < 6; s2++) {
          var sa = s2 / 6 * 6.283;
          circle(targetX + Math.cos(sa) * 9, fy - 26 + Math.sin(sa) * 9, 2.6, "rgba(255,255,255,.95)");
        }
      }
      drawSnowfall(t, 0.92);
    }
    function drawHalloween(t) {
      /* big moon */
      circle(1048, 72, 47, "#f6ead0");
      circle(1032, 58, 8, "rgba(200,180,140,.55)"); circle(1064, 88, 6, "rgba(200,180,140,.5)"); circle(1058, 52, 4.5, "rgba(200,180,140,.5)");
      /* bats */
      ctx.fillStyle = "#1c1626";
      bats.forEach(function (b) {
        var x = ((b.off * (VW + 240) + t * b.v) % (VW + 240)) - 120;
        var y = b.y + Math.sin(t * 2.2 + b.flap) * 12;
        var flap = Math.sin(t * 14 + b.flap) * 7;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.quadraticCurveTo(x - 11, y - 8 - flap, x - 21, y - 2 - flap);
        ctx.quadraticCurveTo(x - 11, y + 2, x, y + 3);
        ctx.quadraticCurveTo(x + 11, y + 2, x + 21, y - 2 - flap);
        ctx.quadraticCurveTo(x + 11, y - 8 - flap, x, y);
        ctx.fill();
        circle(x, y + 1, 3.4, "#1c1626");
      });
      /* ghost drifting by the Galaxy building */
      var gx = 812 + Math.sin(t * 0.45) * 46, gy = 168 + Math.sin(t * 1.8) * 9;
      ctx.fillStyle = "rgba(248,250,255,.93)";
      ctx.beginPath();
      ctx.arc(gx, gy, 17, Math.PI, 0);
      ctx.lineTo(gx + 17, gy + 24);
      for (var w = 0; w < 4; w++) ctx.quadraticCurveTo(gx + 12 - w * 8.5, gy + 30, gx + 8 - w * 8.5, gy + 24);
      ctx.closePath(); ctx.fill();
      circle(gx - 6, gy + 2, 2.6, "#26303c"); circle(gx + 6, gy + 2, 2.6, "#26303c");
      ctx.beginPath(); ctx.ellipse(gx, gy + 10, 3, 4.2, 0, 0, 6.29); ctx.fillStyle = "#26303c"; ctx.fill();
      [86, 205, 600, 722, 838, 940, 1046, 1148].forEach(function (px, pi) {
        pumpkin(px, BASE + 15, pi % 2 ? 0.85 : 1.1, true);
      });
    }
    function drawJuly4(t) {
      drawFireworks(t);
      /* red/white/blue bunting on the main building */
      var main = ZONES[3], cols = ["#d9534f", "#ffffff", "#3a5f9e"];
      for (var bx = main.x + 8; bx < main.x + main.w - 8; bx += 22) {
        ctx.fillStyle = cols[Math.floor(bx / 22) % 3];
        ctx.beginPath();
        ctx.moveTo(bx, main.y + 4); ctx.lineTo(bx + 18, main.y + 4); ctx.lineTo(bx + 9, main.y + 20);
        ctx.closePath(); ctx.fill();
      }
    }
    function drawNewYear(t) {
      drawFireworks(t);
      confetti.forEach(function (c) {
        var y = (c.y + t * c.v) % (VH + 14) - 7;
        var x = c.x + Math.sin(t * 2 + c.sway) * 14;
        ctx.save(); ctx.translate(x, y); ctx.rotate(t * 3 + c.sway);
        ctx.fillStyle = c.c; ctx.fillRect(-c.w / 2, -2, c.w, 4);
        ctx.restore();
      });
      ctx.fillStyle = "rgba(255,233,168,.95)";
      ctx.font = "800 30px system-ui, Arial, sans-serif"; ctx.textAlign = "center";
      ctx.fillText("🎆 Happy New Year! 🎆", VW / 2, 44 + Math.sin(t * 1.6) * 3);
    }
    function drawValentine(t) {
      hearts.forEach(function (h) {
        var y = VH - ((h.y + t * h.v) % (VH + 30)) + 10;
        var x = h.x + Math.sin(t * 1.4 + h.sway) * 16;
        ctx.globalAlpha = 0.55 + 0.4 * Math.abs(Math.sin(t + h.sway));
        heart(x, y, h.s, h.c);
        ctx.globalAlpha = 1;
      });
      var main = ZONES[3];
      for (var bx = main.x + 20; bx < main.x + main.w; bx += 34) heart(bx, main.y + 12, 7, "#ff5a7a");
    }
    function drawEaster(t) {
      eggs.forEach(function (e) {
        ctx.fillStyle = e.c;
        ctx.beginPath(); ctx.ellipse(e.x, e.y, 7, 9.5, 0, 0, 6.29); ctx.fill();
        ctx.strokeStyle = "rgba(255,255,255,.85)"; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.ellipse(e.x, e.y, 5, 4, 0, 0, 6.29); ctx.stroke();
        circle(e.x, e.y - 5, 1.6, "rgba(255,255,255,.9)");
      });
      /* bunny hopping across the plaza */
      var hop = Math.abs(Math.sin(t * 5.2));
      var bx = 600 + Math.sin(t * 0.32) * 430;
      var dir = Math.cos(t * 0.32) >= 0 ? 1 : -1;
      var by = BASE + 26 - hop * 17;
      ctx.fillStyle = "#f4f0ea";
      ctx.beginPath(); ctx.ellipse(bx, by, 15, 10.5, 0, 0, 6.29); ctx.fill();
      circle(bx + dir * 14, by - 8, 8, "#f4f0ea");
      [-3, 3].forEach(function (o) {
        ctx.beginPath(); ctx.ellipse(bx + dir * 13 + o, by - 24, 3.2, 10, dir * 0.18, 0, 6.29); ctx.fill();
        ctx.fillStyle = "#ffb3c1";
        ctx.beginPath(); ctx.ellipse(bx + dir * 13 + o, by - 24, 1.5, 7, dir * 0.18, 0, 6.29); ctx.fill();
        ctx.fillStyle = "#f4f0ea";
      });
      circle(bx - dir * 15, by - 3, 4.6, "#ffffff"); /* tail */
      circle(bx + dir * 17, by - 9, 1.6, "#26303c"); /* eye */
      circle(bx + dir * 21.5, by - 6.5, 1.5, "#ff8fab"); /* nose */
      ctx.beginPath(); ctx.ellipse(bx + dir * 8, by + 10, 7, 3.2, 0, 0, 6.29); ctx.fill();
    }
    function drawThanksgiving(t) {
      [86, 600, 838, 1046].forEach(function (px, pi) { pumpkin(px, BASE + 15, pi % 2 ? 0.9 : 1.15, false); });
      /* turkey strutting by the City building */
      var tx = 905 + Math.sin(t * 0.5) * 38, ty = BASE + 22, dir = Math.cos(t * 0.5) >= 0 ? 1 : -1;
      var peck = Math.max(0, Math.sin(t * 2.6)) * 4;
      ["#a83a2a", "#d97b2f", "#e8a93e", "#d97b2f", "#a83a2a"].forEach(function (c, fi) {
        ctx.fillStyle = c;
        ctx.beginPath();
        ctx.ellipse(tx - dir * 13, ty - 16 - Math.abs(fi - 2) * -3, 5, 15, dir * (fi - 2) * 0.42, 0, 6.29);
        ctx.fill();
      });
      ctx.fillStyle = "#7a4a26";
      ctx.beginPath(); ctx.ellipse(tx, ty - 10, 15, 11, 0, 0, 6.29); ctx.fill();
      ctx.strokeStyle = "#7a4a26"; ctx.lineWidth = 4.5; ctx.lineCap = "round";
      ctx.beginPath(); ctx.moveTo(tx + dir * 11, ty - 14); ctx.lineTo(tx + dir * 18, ty - 24 + peck); ctx.stroke();
      circle(tx + dir * 19, ty - 26 + peck, 5, "#8a5a30");
      ctx.fillStyle = "#e8a93e";
      ctx.beginPath(); ctx.moveTo(tx + dir * 23, ty - 27 + peck); ctx.lineTo(tx + dir * 29, ty - 24 + peck); ctx.lineTo(tx + dir * 23, ty - 22 + peck); ctx.closePath(); ctx.fill();
      circle(tx + dir * 20, ty - 20 + peck, 2.6, "#e63950"); /* wattle */
      ctx.strokeStyle = "#d97b2f"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(tx - 4, ty); ctx.lineTo(tx - 4, ty + 7); ctx.moveTo(tx + 5, ty); ctx.lineTo(tx + 5, ty + 7); ctx.stroke();
      leaves.forEach(function (l) {
        var y = (l.y + t * l.v) % (VH + 14) - 7;
        var x = l.x + Math.sin(t * 1.8 + l.sway) * 22;
        ctx.save(); ctx.translate(x, y); ctx.rotate(t * 2.4 + l.sway);
        ctx.fillStyle = l.c;
        ctx.beginPath(); ctx.ellipse(0, 0, l.r, l.r * 0.55, 0, 0, 6.29); ctx.fill();
        ctx.restore();
      });
    }
    function drawStPatrick(t) {
      clovers.forEach(function (c) { clover(c.x, c.y, c.s); });
      for (var k = 0; k < 9; k++) {
        var x = 70 + k * 132 + Math.sin(t * 1.2 + k * 2) * 12;
        var y = 120 + Math.sin(t * 0.9 + k * 1.6) * 26 + (k % 3) * 34;
        ctx.globalAlpha = 0.75; clover(x, y, 6); ctx.globalAlpha = 1;
      }
      /* pot of gold at the rainbow's end */
      var px = 1128, py = BASE + 18;
      ctx.fillStyle = "#26303c";
      ctx.beginPath(); ctx.ellipse(px, py, 17, 13, 0, 0, 6.29); ctx.fill();
      ctx.fillRect(px - 15, py - 15, 30, 6);
      [-9, -3, 4, 10].forEach(function (o, gi) { circle(px + o, py - 16 - (gi % 2) * 3, 4.4, "#ffd94d"); });
      ctx.fillStyle = "#e8b93e"; ctx.font = "700 13px system-ui, Arial, sans-serif"; ctx.textAlign = "center";
      ctx.fillText("$", px, py + 4);
    }
    function drawPi(t) {
      symbols.forEach(function (s) {
        var y = 280 - ((s.y + t * s.v) % 300);
        var x = s.x + Math.sin(t * 1.1 + s.sway) * 14;
        ctx.globalAlpha = 0.35 + 0.55 * Math.abs(Math.sin(t * 0.8 + s.sway));
        ctx.fillStyle = "#ffe9a8";
        ctx.font = "700 " + s.s + "px Georgia, serif"; ctx.textAlign = "center";
        ctx.fillText(s.txt, x, y);
        ctx.globalAlpha = 1;
      });
      /* a pie, obviously */
      var px = 1046, py = BASE + 16;
      ctx.fillStyle = "#c8ccd4"; ctx.beginPath(); ctx.ellipse(px, py + 3, 26, 7, 0, 0, 6.29); ctx.fill();
      ctx.fillStyle = "#d99a4e"; ctx.beginPath(); ctx.ellipse(px, py, 23, 9, 0, 0, 6.29); ctx.fill();
      ctx.strokeStyle = "#b87a34"; ctx.lineWidth = 2.4;
      [-14, -5, 5, 14].forEach(function (o) { ctx.beginPath(); ctx.moveTo(px + o, py - 6); ctx.lineTo(px + o + 4, py + 6); ctx.stroke(); });
      ctx.fillStyle = "#7a3a1f"; ctx.font = "700 15px Georgia, serif"; ctx.textAlign = "center";
      ctx.fillText("π", px, py + 5);
    }

    var hover = null, hoverPerson = null;
    /* first-person possession state (see the FP block below the chat code) */
    var choicePerson = null;
    var fp = {
      active: false, person: null, x: 0, z: 120, angle: -Math.PI / 2, pitch: 0,
      horizon: 186, keys: {}, joyX: 0, joyY: 0, turnBtn: 0,
      moving: false, bobPhase: 0, dragging: false, dragX: 0, dragY: 0
    };
    function draw(t) {
      if (fp.active) { drawFirstPerson(t); return; }
      var scene = resolveScene(), sky = scene.pal, lit = scene.lit, hol = effHoliday();
      var g = ctx.createLinearGradient(0, 0, 0, BASE);
      g.addColorStop(0, sky[0]); g.addColorStop(1, sky[1]);
      ctx.fillStyle = g; ctx.fillRect(0, 0, VW, BASE);

      if (hol === "stpatrick") { /* rainbow behind everything */
        ["#ff5a5a", "#ffb347", "#ffd94d", "#5aff8a", "#5ab8ff", "#c4a6ff"].forEach(function (c, ri) {
          ctx.globalAlpha = 0.32; ctx.strokeStyle = c; ctx.lineWidth = 11;
          ctx.beginPath(); ctx.arc(600, BASE + 6, 545 - ri * 11, Math.PI, 0); ctx.stroke();
          ctx.globalAlpha = 1;
        });
      }

      var showStars = lit || hol === "halloween" || hol === "july4" || hol === "newyear";
      if (showStars) {
        var n = scene.kind === "space" ? stars.length : 90;
        for (var si = 0; si < n; si++) {
          var s = stars[si];
          ctx.globalAlpha = 0.45 + 0.55 * Math.abs(Math.sin(t * 1.7 + s.tw));
          circle(s.x, s.y, s.r, "#ffffff");
        }
        ctx.globalAlpha = 1;
      }
      if (scene.kind === "space") {
        /* ringed planet + small moon */
        circle(158, 74, 34, "#c98a5a");
        ctx.fillStyle = "rgba(150,90,50,.5)";
        ctx.beginPath(); ctx.ellipse(158, 64, 33, 8, 0, 0, 6.29); ctx.fill();
        ctx.beginPath(); ctx.ellipse(158, 86, 30, 7, 0, 0, 6.29); ctx.fill();
        ctx.strokeStyle = "rgba(232,201,160,.85)"; ctx.lineWidth = 6;
        ctx.beginPath(); ctx.ellipse(158, 78, 58, 14, -0.22, 0, 6.29); ctx.stroke();
        circle(1115, 48, 15, "#e8e4da"); circle(1110, 43, 3.4, "rgba(160,155,140,.7)"); circle(1121, 54, 2.6, "rgba(160,155,140,.7)");
      } else if (hol === "halloween") {
        /* big moon drawn in the Halloween overlay */
      } else if (lit || scene.kind === "night") {
        circle(1115, 48, 22, "#f4ecd2");
        circle(1104, 40, 19, sky[0]);
      } else {
        var low = scene.kind === "dawn" || scene.kind === "dusk" || scene.kind === "sunset";
        var sunX = scene.kind === "dusk" || scene.kind === "sunset" ? 130 : 1115;
        var sunY = low ? 105 : 52;
        if (scene.kind === "sunset") { circle(sunX, sunY + 26, 44, "rgba(255,140,80,.35)"); }
        circle(sunX, sunY + (scene.kind === "sunset" ? 26 : 0), scene.kind === "sunset" ? 34 : 26,
          scene.kind === "day" || scene.kind === "beach" || scene.kind === "forest" || scene.kind === "snow" ? "#ffd94d" : "#ffb347");
      }
      if (scene.kind !== "space") {
        ctx.fillStyle = lit ? "rgba(160,180,220,.20)" : "rgba(255,255,255,.88)";
        clouds.forEach(function (c) {
          ctx.beginPath();
          ctx.ellipse(c.x, c.y, 42 * c.s, 14 * c.s, 0, 0, 6.29);
          ctx.ellipse(c.x - 26 * c.s, c.y + 5 * c.s, 28 * c.s, 11 * c.s, 0, 0, 6.29);
          ctx.ellipse(c.x + 28 * c.s, c.y + 5 * c.s, 30 * c.s, 12 * c.s, 0, 0, 6.29);
          ctx.fill();
        });
      }
      if (scene.kind === "forest") { /* tall back-row pines */
        ctx.fillStyle = "rgba(23,82,47,.75)";
        for (var fx = 8; fx < VW; fx += 46) {
          var fh = 74 + ((fx * 37) % 44);
          ctx.beginPath();
          ctx.moveTo(fx - 20, BASE); ctx.lineTo(fx + 20, BASE); ctx.lineTo(fx, BASE - fh);
          ctx.closePath(); ctx.fill();
        }
      }

      /* ground, sidewalk, road (holiday / background overrides) */
      var ground = sky[2], walk = lit ? "#4a5058" : "#b9bec6", road = sky[3];
      if (hol === "christmas" || scene.kind === "snow") { ground = "#f4f9ff"; walk = "#e2ecf6"; road = hol === "christmas" ? "#aebfd2" : "#9aa7b5"; }
      if (scene.kind === "beach") { ground = "#f2dd9e"; walk = "#ecd28e"; }
      if (scene.kind === "space") { walk = "#454c66"; }
      if (hol === "stpatrick" && scene.kind !== "snow" && scene.kind !== "beach" && scene.kind !== "space") ground = "#35a852";
      ctx.fillStyle = ground; ctx.fillRect(0, BASE, VW, 24);
      ctx.fillStyle = walk; ctx.fillRect(0, BASE + 20, VW, 14);
      ctx.fillStyle = road; ctx.fillRect(0, BASE + 34, VW, VH - BASE - 34);
      ctx.fillStyle = lit ? "#e8d98a" : "#f5f0d8";
      for (var x = 10; x < VW; x += 56) ctx.fillRect(x, BASE + 63, 30, 4);
      if (scene.kind === "space") { /* moon-dust craters */
        ctx.fillStyle = "rgba(20,24,40,.4)";
        [[140, 314, 16], [520, 318, 11], [880, 312, 19], [1100, 320, 12]].forEach(function (cr) {
          ctx.beginPath(); ctx.ellipse(cr[0], cr[1], cr[2], cr[2] * 0.32, 0, 0, 6.29); ctx.fill();
        });
      }
      if (scene.kind === "beach") { /* water strip along the bottom */
        ctx.fillStyle = "#2a9fd8"; ctx.fillRect(0, VH - 20, VW, 20);
        ctx.fillStyle = "rgba(255,255,255,.85)";
        for (var wx2 = 0; wx2 < VW; wx2 += 34) {
          ctx.beginPath();
          ctx.ellipse(wx2 + 17 + Math.sin(t * 2 + wx2) * 4, VH - 19, 15, 3.4, 0, 0, 6.29);
          ctx.fill();
        }
      }

      /* buildings */
      ZONES.forEach(function (z) {
        ctx.fillStyle = "rgba(0,0,0,.18)"; ctx.fillRect(z.x + 5, BASE - 4, z.w, 6);
        ctx.fillStyle = z.c; ctx.fillRect(z.x, z.y, z.w, z.h);
        if (scene.shadeAlpha) { ctx.fillStyle = "rgba(4,10,28," + scene.shadeAlpha + ")"; ctx.fillRect(z.x, z.y, z.w, z.h); }
        ctx.fillStyle = z.roof; ctx.fillRect(z.x - 3, z.y - 8, z.w + 6, 10);
        if (hol === "christmas" || scene.kind === "snow") { ctx.fillStyle = "#ffffff"; ctx.fillRect(z.x - 3, z.y - 12, z.w + 6, 5); }
        var cols = Math.max(2, Math.floor(z.w / 26)), rows = Math.max(2, Math.floor((z.h - 46) / 30));
        for (var cx = 0; cx < cols; cx++) for (var ry = 0; ry < rows; ry++) {
          var wx = z.x + 10 + cx * ((z.w - 20) / Math.max(1, cols - 1) || 1) - 6;
          if (cols === 1) wx = z.x + z.w / 2 - 6;
          var wy = z.y + 16 + ry * 30;
          var isLit = ((cx * 7 + ry * 13 + z.x) % 5) < 3;
          ctx.fillStyle = lit ? (isLit ? (hol === "halloween" ? "#ff9a3d" : "#ffd873") : "#16283f") : "rgba(190,225,250,.85)";
          ctx.fillRect(wx, wy, 12, 16);
        }
        ctx.fillStyle = lit ? "#ffe9a8" : "#20303f";
        ctx.fillRect(z.doorX - 9, BASE - 30, 18, 30);
        ctx.fillStyle = z.roof; ctx.fillRect(z.doorX - 13, BASE - 36, 26, 6);
        ctx.textAlign = "center";
        if (z.main) {
          ctx.fillStyle = lit ? "#ffe9a8" : "#ffffff";
          ctx.font = "800 44px system-ui, Arial, sans-serif";
          ctx.fillText("NEXUS®", z.doorX, z.y + 52);
          ctx.font = "600 17px system-ui, Arial, sans-serif";
          ctx.fillText("Nexus AI®", z.doorX, BASE - 44);
        } else {
          ctx.fillStyle = lit ? "#ffe9a8" : "#ffffff";
          ctx.font = "700 14px system-ui, Arial, sans-serif";
          ctx.fillText(z.label.replace(/^\S+\s/, ""), z.doorX, BASE - 44);
        }
        if (hover === z.id) {
          ctx.strokeStyle = "#ffd94d"; ctx.lineWidth = 3;
          ctx.strokeRect(z.x - 4, z.y - 12, z.w + 8, z.h + 14);
        }
      });

      /* holiday tint over the campus (particles/decor stay bright) */
      var tint = { halloween: "rgba(70,30,110,.16)", stpatrick: "rgba(30,160,70,.09)", valentine: "rgba(255,90,122,.08)" }[hol];
      if (!tint && (hol === "july4" || hol === "newyear") && !lit) tint = "rgba(10,16,50,.28)";
      if (tint) { ctx.fillStyle = tint; ctx.fillRect(0, 0, VW, VH); }

      /* trees */
      var treeList = scene.kind === "forest" ? forestTrees : trees;
      treeList.forEach(function (tx, ti) {
        var big = scene.kind === "forest" ? 1.3 : 1;
        ctx.fillStyle = "#5a4030"; ctx.fillRect(tx - 3, BASE - 22 * big, 6, 22 * big);
        var leaf = hol === "thanksgiving" ? ["#d97b2f", "#c44b2a", "#e8a93e"][ti % 3]
          : lit ? "#17402a" : scene.kind === "forest" ? "#1f7a3d" : "#2e7d46";
        ctx.fillStyle = leaf;
        ctx.beginPath(); ctx.arc(tx, BASE - 38 * big, 17 * big, 0, 6.29); ctx.fill();
        ctx.beginPath(); ctx.arc(tx - 12 * big, BASE - 27 * big, 12 * big, 0, 6.29); ctx.fill();
        ctx.beginPath(); ctx.arc(tx + 12 * big, BASE - 27 * big, 12 * big, 0, 6.29); ctx.fill();
        if (hol === "christmas" || scene.kind === "snow") {
          ctx.fillStyle = "rgba(255,255,255,.9)";
          ctx.beginPath(); ctx.arc(tx, BASE - 50 * big, 9 * big, Math.PI, 6.29); ctx.fill();
        }
        if (lit && ti % 2 === 0) circle(tx, BASE - 34 * big, 2.4, "#ffd873");
      });
      if (scene.kind === "beach") { /* palm + umbrella */
        ctx.strokeStyle = "#8a6a42"; ctx.lineWidth = 6; ctx.lineCap = "round";
        ctx.beginPath(); ctx.moveTo(1162, BASE + 16); ctx.quadraticCurveTo(1152, BASE - 44, 1132, BASE - 78); ctx.stroke();
        ctx.strokeStyle = "#2e9e4f"; ctx.lineWidth = 4;
        for (var pf = 0; pf < 6; pf++) {
          var pa = pf / 6 * 6.283 + Math.sin(t * 1.3) * 0.05;
          ctx.beginPath(); ctx.moveTo(1132, BASE - 78);
          ctx.quadraticCurveTo(1132 + Math.cos(pa) * 30, BASE - 78 + Math.sin(pa) * 16 - 12,
            1132 + Math.cos(pa) * 46, BASE - 78 + Math.sin(pa) * 26 + 8);
          ctx.stroke();
        }
        ctx.strokeStyle = "#8a6a42"; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(66, BASE + 20); ctx.lineTo(58, BASE - 26); ctx.stroke();
        ctx.fillStyle = "#ff5a7a";
        ctx.beginPath(); ctx.arc(58, BASE - 24, 30, Math.PI, 0); ctx.closePath(); ctx.fill();
        ctx.fillStyle = "#ffffff";
        ctx.beginPath(); ctx.moveTo(58, BASE - 54); ctx.lineTo(40, BASE - 24); ctx.lineTo(76, BASE - 24); ctx.closePath(); ctx.fill();
      }

      /* holiday scene overlays */
      if (hol === "christmas") drawChristmas(t, scene);
      else if (hol === "halloween") drawHalloween(t);
      else if (hol === "july4") drawJuly4(t);
      else if (hol === "newyear") drawNewYear(t);
      else if (hol === "valentine") drawValentine(t);
      else if (hol === "easter") drawEaster(t);
      else if (hol === "thanksgiving") drawThanksgiving(t);
      else if (hol === "stpatrick") drawStPatrick(t);
      else if (hol === "pi") drawPi(t);
      if (scene.kind === "snow" && hol !== "christmas") drawSnowfall(t, 0.75);

      /* people walking between doors */
      people.forEach(function (p) {
        var still = p.pause > 0 || p.talking;
        var swing = still ? 0 : Math.sin(t * 9 + p.phase) * 5;
        var bob = still ? 0 : Math.abs(Math.sin(t * 9 + p.phase)) * 1.6;
        if (hoverPerson === p || p.talking || choicePerson === p) {
          ctx.strokeStyle = (p.talking || choicePerson === p) ? "#ffd94d" : "rgba(255,217,77,.75)";
          ctx.lineWidth = 2;
          ctx.beginPath(); ctx.ellipse(p.x, p.lane + 2, 13, 4.5, 0, 0, 6.29); ctx.stroke();
        }
        var f = figure(p.x, p.lane, p.scale, p.color, swing, { bob: bob });
        if (p.talking) { /* speech bubble */
          var by = f.headY - 30 + Math.sin(t * 3) * 2;
          ctx.fillStyle = "rgba(255,255,255,.96)";
          ctx.beginPath();
          if (ctx.roundRect) ctx.roundRect(p.x - 13, by - 11, 26, 20, 8); else ctx.rect(p.x - 13, by - 11, 26, 20);
          ctx.fill();
          ctx.beginPath(); ctx.moveTo(p.x - 4, by + 9); ctx.lineTo(p.x + 3, by + 9); ctx.lineTo(p.x, by + 16); ctx.closePath(); ctx.fill();
          ctx.font = "13px system-ui, Arial, sans-serif"; ctx.textAlign = "center";
          ctx.fillText("💬", p.x, by + 4);
        }
      });

      /* cars */
      cars.forEach(function (car) {
        var y = car.lane, d = car.dir;
        ctx.fillStyle = car.color;
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(car.x - 26, y - 13, 52, 14, 5); else ctx.rect(car.x - 26, y - 13, 52, 14);
        ctx.fill();
        ctx.fillStyle = lit ? "#9fc4e8" : "#cfe8fa";
        ctx.fillRect(car.x - 14, y - 21, 26, 10);
        ctx.fillStyle = "#1c222b";
        [-16, 16].forEach(function (off) { ctx.beginPath(); ctx.arc(car.x + off, y + 2, 6, 0, 6.29); ctx.fill(); });
        if (lit) {
          ctx.fillStyle = "rgba(255,232,150,.30)";
          ctx.beginPath();
          ctx.moveTo(car.x + d * 26, y - 8);
          ctx.lineTo(car.x + d * 78, y - 15); ctx.lineTo(car.x + d * 78, y + 3);
          ctx.closePath(); ctx.fill();
          ctx.fillStyle = "#ffe896"; ctx.fillRect(car.x + d * 24 - 2, y - 10, 4, 4);
        }
      });
    }

    function step(dt) {
      if (fp.active) fpStep(dt);
      people.forEach(function (p) {
        if (p.talking || p === choicePerson || (fp.active && p === fp.person)) return;
        if (p.pause > 0) {
          p.pause -= dt;
          if (p.pause <= 0) { p.target = randDoor(); p.targetZ = 92 + Math.random() * 48; }
          return;
        }
        var dx = p.target - p.x;
        if (Math.abs(dx) < 4) { p.pause = 0.6 + Math.random() * 2.2; return; }
        p.x += Math.sign(dx) * p.speed * (fp.active && reduced ? 0.45 : 1) * dt;
        if (fp.active) { /* wander in depth too, so the sidewalk feels alive in first-person */
          var dz = p.targetZ - p.z;
          if (Math.abs(dz) > 2) p.z += Math.sign(dz) * Math.min(Math.abs(dz), 9 * dt);
        }
      });
      cars.forEach(function (car) {
        car.x += car.dir * car.speed * dt;
        if (car.x > VW + 70) car.x = -70;
        if (car.x < -70) car.x = VW + 70;
      });
      clouds.forEach(function (c) { c.x += c.v * dt; if (c.x > VW + 90) c.x = -90; });
    }

    /* ---- sizing / loop control ---- */
    function redrawStatic() { if (!running) draw(performance.now() / 1000); }
    function resize() {
      var w = host.clientWidth || 960;
      var h = Math.max(190, Math.min(400, Math.round(w * VH / VW)));
      var dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      canvas.style.height = h + "px";
      ctx.setTransform(canvas.width / VW, 0, 0, canvas.height / VH, 0, 0);
      if (reduced || !running) draw(performance.now() / 1000);
    }
    var running = false, raf = 0, last = 0, onScreen = true;
    function frame(now) {
      if (!running) return;
      var dt = Math.min(0.05, (now - last) / 1000 || 0.016);
      last = now;
      step(dt); draw(now / 1000);
      raf = requestAnimationFrame(frame);
    }
    function updateRunning() {
      /* first-person is user-driven movement, so it animates even under
         prefers-reduced-motion (head-bob is what gets switched off there) */
      var want = shown && onScreen && !document.hidden && (!reduced || fp.active);
      if (want && !running) { running = true; last = performance.now(); raf = requestAnimationFrame(frame); }
      else if (!want && running) { running = false; cancelAnimationFrame(raf); }
      if (shown && reduced && !fp.active) draw(performance.now() / 1000);
    }
    function paintToggle() {
      host.classList.toggle("is-hidden", !shown);
      toggle.textContent = shown ? "Hide" : "Show facility";
      toggle.setAttribute("aria-expanded", String(shown));
    }
    toggle.addEventListener("click", function () {
      shown = !shown;
      store("nexus2-facility", shown ? "1" : "0");
      if (!shown) { hideChoice(); if (fp.active) exitFirstPerson(); closeChat(); }
      paintToggle(); resize(); updateRunning();
    });
    document.addEventListener("visibilitychange", updateRunning);
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (entries) {
        onScreen = entries[0].isIntersecting; updateRunning();
      }, { threshold: 0.05 }).observe(host);
    }
    if ("ResizeObserver" in window) new ResizeObserver(resize).observe(host);
    else window.addEventListener("resize", resize);

    /* ---- background / holiday pickers ---- */
    function setBackground(v, color) {
      if (BG_OPTIONS.indexOf(v) >= 0) { bgChoice = v; bgSel.value = v; store("nexus2-facility-bg", v); }
      if (color && /^#[0-9a-f]{6}$/i.test(color)) { customColor = color; bgColor.value = color; store("nexus2-facility-bg-custom", color); }
      redrawStatic();
    }
    function setHoliday(v) {
      if (HOL_OPTIONS.indexOf(v) < 0) return;
      holChoice = v; holSel.value = v; store("nexus2-facility-holiday", v);
      redrawStatic();
    }
    bgSel.addEventListener("change", function () { setBackground(bgSel.value); });
    bgColor.addEventListener("input", function () { setBackground("custom", bgColor.value); });
    holSel.addEventListener("change", function () { setHoliday(holSel.value); });
    brightSel.addEventListener("input", function () {
      bright = Math.max(40, Math.min(160, parseInt(brightSel.value, 10) || 100));
      store("nexus2-facility-bright", String(bright));
      applyBright();
    });
    brightSel.addEventListener("dblclick", function () {
      bright = 100;
      store("nexus2-facility-bright", "100");
      applyBright();
    });

    /* ---- talking to people ---- */
    var chat = host.querySelector(".nexus-facility-chat");
    var chatAvatar = host.querySelector(".nfc-avatar");
    var chatName = host.querySelector(".nfc-name");
    var chatRole = host.querySelector(".nfc-role");
    var chatLog = host.querySelector(".nfc-log");
    var chatForm = host.querySelector(".nfc-form");
    var chatInput = host.querySelector(".nfc-input");
    var chatSend = host.querySelector(".nfc-send");
    var convos = {}; /* name -> [{role, content}] kept per person */
    var current = null, sending = false, talkIdx = Math.floor(Math.random() * people.length);

    function initials(name) { return name.split(" ").map(function (w) { return w[0]; }).join("").slice(0, 2).toUpperCase(); }
    function bubble(role, text) {
      var d = document.createElement("div");
      d.className = "nfc-msg " + (role === "user" ? "nfc-me" : "nfc-them");
      d.textContent = text;
      chatLog.appendChild(d);
      chatLog.scrollTop = chatLog.scrollHeight;
      return d;
    }
    function openChat(p) {
      if (current && current !== p) current.talking = false;
      current = p; p.talking = true;
      chatAvatar.textContent = initials(p.name);
      chatAvatar.style.background = p.color;
      chatName.textContent = p.name;
      chatRole.textContent = p.role;
      chatInput.placeholder = "Ask " + p.first + "…";
      chatLog.innerHTML = "";
      if (!convos[p.name]) convos[p.name] = [{ role: "assistant", content: p.char.greeting }];
      convos[p.name].forEach(function (m) { bubble(m.role, m.content); });
      chat.hidden = false;
      if (chat.scrollIntoView) chat.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "nearest" });
      if (window.matchMedia && matchMedia("(pointer: fine)").matches) chatInput.focus({ preventScroll: true });
      redrawStatic();
    }
    function closeChat() {
      if (current) current.talking = false;
      current = null;
      chat.hidden = true;
      redrawStatic();
    }
    host.querySelector(".nfc-close").addEventListener("click", closeChat);
    document.addEventListener("keydown", function (ev) {
      if (ev.key !== "Escape" || fp.active) return; /* FP has its own Esc handler */
      if (choicePerson) hideChoice();
      else if (current) closeChat();
    });
    talkBtn.addEventListener("click", function () {
      hideChoice();
      if (fp.active) exitFirstPerson();
      talkIdx = (talkIdx + 1) % people.length;
      if (people[talkIdx] === current) talkIdx = (talkIdx + 1) % people.length;
      openChat(people[talkIdx]);
    });

    function todayLine(p) {
      var now = new Date();
      var day = now.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" });
      var hol = effHoliday();
      var s = "It's " + day + " here at the facility. ";
      if (hol) s += "We're in " + HOLIDAYS[hol].replace(/^\S+\s/, "") + " mode — look at the campus! ";
      s += p.char.today;
      return s;
    }
    function cannedReply(p, text) {
      var q = text.toLowerCase(), ch = p.char;
      if (/\b(bye|goodbye|see you|later)\b/.test(q)) return "Bye for now! Come find me again — I'm usually walking between buildings. 👋";
      if (/what do you do|your job|work here|role/.test(q)) return ch.job;
      if (/tip|advice|secret|trick|help/.test(q)) return ch.tip;
      if (/today|happening|news|going on/.test(q)) return todayLine(p);
      if (/^(hi|hello|hey|yo|hola)\b/.test(q)) return "Hey! Good to see you. " + ch.greeting.split(". ").slice(1).join(". ");
      if (/who are you|your name/.test(q)) return "I'm " + p.name + ", " + p.role.split("·")[0].trim().toLowerCase() + " here at the NEXUS® Facility.";
      if (/weather|rain|sunny|cold|hot/.test(q)) return "The facility sky follows your local time in Auto mode — try the Background picker up top if you fancy Space or the Beach instead.";
      if (/holiday|christmas|halloween|firework|easter|valentine|thanksgiving|patrick|pi day/.test(q)) {
        var hol = effHoliday();
        return hol ? "We're celebrating " + HOLIDAYS[hol] + " on campus right now — the decorations are my favourite part."
          : "No holiday on campus today, but you can preview any of them with the Holiday picker up top. Christmas has a snowball fight!";
      }
      if (/thank/.test(q)) return "Anytime! That's what neighbours are for.";
      var zones = { search: "Search is the blue building on the far left — click it and start typing.", mega: "Mega is the tall purple one near the left. Big launches live there.", ultra: "Ultra is our design studio, third from the left.", ai: "Nexus AI® is the big building in the middle — Maya's domain. Click it to chat.", tools: "Tools is just right of the main building. Sam keeps it stocked.", galaxy: "Galaxy is the deep-blue tower — Nova and her telescope.", city: "City is the teal building. June plans every street.", racing: "Racing is the red building — Leo will happily talk lap times.", media: "Media is on the far right. Kai makes everything sound good." };
      for (var k in zones) if (q.indexOf(k) >= 0) return zones[k];
      var line = ch.lines[p.lineIdx % ch.lines.length];
      p.lineIdx++;
      return line;
    }
    function typeOut(el, text) {
      return new Promise(function (resolve) {
        if (reduced || text.length < 2) { el.textContent = text; resolve(); return; }
        var i = 0;
        var iv = setInterval(function () {
          i = Math.min(text.length, i + 3);
          el.textContent = text.slice(0, i);
          chatLog.scrollTop = chatLog.scrollHeight;
          if (i >= text.length) { clearInterval(iv); resolve(); }
        }, 14);
      });
    }
    function setSending(on) {
      sending = on;
      chatSend.disabled = on; chatInput.disabled = on;
      host.querySelectorAll(".nfc-chip").forEach(function (c) { c.disabled = on; });
    }
    function personaPrompt(p) {
      var hol = effHoliday();
      return "You are " + p.name + ", " + p.role + " at the NEXUS® Facility, a friendly campus with buildings: " +
        "Search, Mega, Ultra, Nexus AI® (the big one in the middle), Tools, Galaxy, City, Racing and Media. " +
        "Personality: " + p.char.persona + ". Your job: " + p.char.job + " " +
        "Today is " + new Date().toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric", year: "numeric" }) +
        (hol ? ". The campus is decorated for " + HOLIDAYS[hol].replace(/^\S+\s/, "") + "." : ".") +
        " Stay in character, be warm and brief (1-3 short sentences), and never mention being an AI model or break character.";
    }
    function sendChat(raw) {
      var text = String(raw || "").trim();
      if (!text || !current || sending) return;
      var p = current;
      var history = convos[p.name];
      history.push({ role: "user", content: text });
      bubble("user", text);
      chatInput.value = "";
      setSending(true);
      var el = bubble("assistant", p.first + " is typing…");
      var finish = function (reply, typed) {
        history.push({ role: "assistant", content: reply });
        var done = function () {
          setSending(false);
          if (/^\s*(bye|goodbye)\b/i.test(text)) {
            setTimeout(function () { if (current === p) closeChat(); }, 1100);
          }
        };
        if (typed) done();
        else typeOut(el, reply).then(done);
      };
      if (/^\s*(bye|goodbye)\b/i.test(text)) { finish(cannedReply(p, text)); return; }
      var messages = [{ role: "system", content: personaPrompt(p) }].concat(history.slice(-12));
      fetch("/api/ai", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: messages })
      }).then(function (r) {
        if (!r.ok) throw new Error("AI unavailable (" + r.status + ")");
        if (!r.body || !r.body.getReader) return r.text().then(function (rawText) { return parseNdjson(rawText, el); });
        var reader = r.body.getReader(), dec = new TextDecoder(), buf = "", acc = "";
        function handleLine(line) {
          if (!line.trim()) return;
          try {
            var o = JSON.parse(line);
            var piece = o.content || (o.message && o.message.content) || "";
            if (piece) { acc += piece; el.textContent = acc; chatLog.scrollTop = chatLog.scrollHeight; }
            if (o.error && !acc) throw new Error(o.error);
          } catch (e) { if (e && e.message && acc === "" && line.indexOf("error") >= 0) throw e; }
        }
        function pump() {
          return reader.read().then(function (res) {
            if (res.done) { if (buf) handleLine(buf); return acc; }
            buf += dec.decode(res.value, { stream: true });
            var lines = buf.split("\n"); buf = lines.pop() || "";
            lines.forEach(handleLine);
            return pump();
          });
        }
        return pump();
      }).then(function (acc) {
        acc = String(acc || "").trim();
        if (!acc) throw new Error("empty reply");
        el.textContent = acc;
        finish(acc, true);
      }).catch(function () {
        finish(cannedReply(p, text));
      });
      function parseNdjson(rawText, el2) {
        var acc = "";
        String(rawText).split("\n").forEach(function (line) {
          try { var o = JSON.parse(line); acc += o.content || (o.message && o.message.content) || ""; } catch (e) {}
        });
        if (acc) el2.textContent = acc;
        return acc;
      }
    }
    chatForm.addEventListener("submit", function (ev) { ev.preventDefault(); sendChat(chatInput.value); });
    host.querySelector(".nfc-chips").addEventListener("click", function (ev) {
      var b = ev.target.closest(".nfc-chip");
      if (b) sendChat(b.dataset.q);
    });

    /* ---- tap a person: 💬 Talk, or 👁️ go first-person in their body ---- */
    var choiceEl = host.querySelector(".nexus-facility-choice");
    var choiceName = host.querySelector(".nch-name");
    var choiceRole = host.querySelector(".nch-role");
    var fpHud = host.querySelector(".nexus-facility-fp");
    var fpHudName = host.querySelector(".nfp-name");
    var fpHudRole = host.querySelector(".nfp-role");
    var joyBase = host.querySelector(".nfp-joy");
    var joyKnob = host.querySelector(".nfp-joy-knob");

    function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

    function showChoice(p) {
      if (!p || fp.active) return;
      choicePerson = p;
      if (choiceEl) {
        choiceName.textContent = p.name;
        choiceRole.textContent = p.role;
        /* anchor near the person (percentages track canvas resizes) */
        choiceEl.style.left = clamp(p.x / VW * 100, 17, 83) + "%";
        choiceEl.style.top = clamp((p.lane - 46) / VH * 100, 26, 94) + "%";
        choiceEl.hidden = false;
        var talkChoice = host.querySelector(".nch-talk");
        if (talkChoice && talkChoice.focus) talkChoice.focus({ preventScroll: true });
      }
      redrawStatic();
    }
    function hideChoice() {
      if (!choicePerson && (!choiceEl || choiceEl.hidden)) return;
      choicePerson = null;
      if (choiceEl) choiceEl.hidden = true;
      redrawStatic();
    }
    if (choiceEl) {
      host.querySelector(".nch-talk").addEventListener("click", function () {
        var p = choicePerson; hideChoice();
        if (p) openChat(p); /* exactly the old tap-to-talk behaviour */
      });
      host.querySelector(".nch-fp").addEventListener("click", function () {
        enterFirstPerson(choicePerson);
      });
      host.querySelector(".nch-close").addEventListener("click", hideChoice);
      document.addEventListener("click", function (ev) {
        if (choicePerson && !host.contains(ev.target)) hideChoice();
      });
    }

    /* ---- first-person possession ----
       Pseudo-3D on the same canvas: world x matches the 2D scene
       (0..1200 along the campus), world z is depth (0 = building
       fronts, ~95-140 sidewalk, ~185-205 road). Same sky palette,
       holiday tint/snow/fireworks and brightness filter as 2D. */
    var FP_FOCAL = 360, FP_EYE = 24; /* wide-angle eye height, world units */

    function enterFirstPerson(p) {
      if (!p || fp.active) return;
      hideChoice();
      closeChat();
      fp.active = true;
      fp.person = p;
      fp.x = p.x; fp.z = p.z; fp.pitch = 0; fp.bobPhase = 0;
      var doorX = ZONES[3].doorX, best = 1e9;
      ZONES.forEach(function (z) {
        var d = Math.abs(z.doorX - p.x);
        if (d < best) { best = d; doorX = z.doorX; }
      });
      fp.angle = Math.atan2(0 - fp.z, doorX - fp.x); /* face the nearest building */
      fp.keys = {}; fp.joyX = 0; fp.joyY = 0; fp.turnBtn = 0; fp.moving = false; fp.dragging = false;
      p.talking = false;
      hover = null; hoverPerson = null;
      if (fpHud) {
        fpHudName.textContent = "👁️ You are " + p.name;
        fpHudRole.textContent = p.role + " — walk up to people and they'll say hi";
        fpHud.hidden = false;
      }
      host.classList.add("is-fp");
      canvas.title = "First-person as " + p.first + " — WASD to walk, drag to look, Esc to exit body";
      canvas.style.cursor = "grab";
      document.addEventListener("keydown", fpKeyDown);
      document.addEventListener("keyup", fpKeyUp);
      window.addEventListener("blur", fpClearKeys);
      canvas.addEventListener("pointerdown", fpPointerDown);
      canvas.addEventListener("pointermove", fpPointerMove);
      canvas.addEventListener("pointerup", fpPointerUp);
      canvas.addEventListener("pointercancel", fpPointerUp);
      updateRunning();
      draw(performance.now() / 1000);
    }

    function exitFirstPerson() {
      if (!fp.active) return;
      var p = fp.person;
      if (p) { /* hand the body back where you left it */
        p.x = clamp(fp.x, 24, VW - 24);
        p.z = fp.z; p.targetZ = fp.z;
        p.lane = clamp(306 + (fp.z - 95) / 3, 306, 320);
        p.target = randDoor(); p.pause = 0.4; p.talking = false;
      }
      fp.active = false; fp.person = null;
      fp.keys = {}; fp.joyX = 0; fp.joyY = 0; fp.turnBtn = 0; fp.moving = false; fp.dragging = false;
      resetJoystick();
      if (fpHud) fpHud.hidden = true;
      host.classList.remove("is-fp");
      canvas.title = ""; canvas.style.cursor = "";
      document.removeEventListener("keydown", fpKeyDown);
      document.removeEventListener("keyup", fpKeyUp);
      window.removeEventListener("blur", fpClearKeys);
      canvas.removeEventListener("pointerdown", fpPointerDown);
      canvas.removeEventListener("pointermove", fpPointerMove);
      canvas.removeEventListener("pointerup", fpPointerUp);
      canvas.removeEventListener("pointercancel", fpPointerUp);
      updateRunning();
      redrawStatic(); /* back to the normal facility view, exactly as before */
    }

    function fpClearKeys() { fp.keys = {}; fp.turnBtn = 0; }
    function fpKeyDown(ev) {
      if (!fp.active) return;
      if (ev.key === "Escape") { ev.preventDefault(); exitFirstPerson(); return; }
      var tag = ev.target && ev.target.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      var k = String(ev.key || "").toLowerCase();
      if (k.indexOf("arrow") === 0 || k === " ") ev.preventDefault();
      fp.keys[k] = true;
    }
    function fpKeyUp(ev) {
      fp.keys[String(ev.key || "").toLowerCase()] = false;
    }
    function fpPointerDown(ev) {
      if (!fp.active) return;
      fp.dragging = true; fp.dragX = ev.clientX; fp.dragY = ev.clientY;
      canvas.style.cursor = "grabbing";
      try { canvas.setPointerCapture(ev.pointerId); } catch (e) {}
    }
    function fpPointerMove(ev) {
      if (!fp.active || !fp.dragging) return;
      fp.angle += (ev.clientX - fp.dragX) * 0.0052; /* drag right = look right */
      fp.pitch = clamp(fp.pitch - (ev.clientY - fp.dragY) * 0.32, -58, 58);
      fp.dragX = ev.clientX; fp.dragY = ev.clientY;
      if (!running) draw(performance.now() / 1000);
    }
    function fpPointerUp() {
      fp.dragging = false;
      if (fp.active) canvas.style.cursor = "grab";
    }

    /* on-screen joystick (touch + mouse) and hold-to-turn buttons */
    function resetJoystick() {
      fp.joyX = 0; fp.joyY = 0;
      if (joyKnob) joyKnob.style.transform = "translate(0px,0px)";
    }
    if (joyBase && joyKnob) {
      var joyId = null;
      function joyMove(ev) {
        var r = joyBase.getBoundingClientRect();
        var dx = ev.clientX - (r.left + r.width / 2);
        var dy = ev.clientY - (r.top + r.height / 2);
        var max = r.width / 2 - 8, len = Math.sqrt(dx * dx + dy * dy);
        if (len > max && len > 0) { dx = dx / len * max; dy = dy / len * max; }
        fp.joyX = clamp(dx / max, -1, 1);
        fp.joyY = clamp(dy / max, -1, 1);
        joyKnob.style.transform = "translate(" + dx + "px," + dy + "px)";
      }
      joyBase.addEventListener("pointerdown", function (ev) {
        joyId = ev.pointerId;
        try { joyBase.setPointerCapture(ev.pointerId); } catch (e) {}
        joyMove(ev); ev.preventDefault();
      });
      joyBase.addEventListener("pointermove", function (ev) {
        if (joyId === ev.pointerId) joyMove(ev);
      });
      ["pointerup", "pointercancel"].forEach(function (type) {
        joyBase.addEventListener(type, function (ev) {
          if (joyId === ev.pointerId) { joyId = null; resetJoystick(); }
        });
      });
    }
    if (fpHud) {
      host.querySelector(".nfp-exit").addEventListener("click", exitFirstPerson);
      host.querySelectorAll(".nfp-turn button").forEach(function (b) {
        var dir = parseInt(b.dataset.turn, 10) || 0;
        b.addEventListener("pointerdown", function (ev) { fp.turnBtn = dir; ev.preventDefault(); });
        ["pointerup", "pointerleave", "pointercancel"].forEach(function (type) {
          b.addEventListener(type, function () { if (fp.turnBtn === dir) fp.turnBtn = 0; });
        });
      });
    }

    function fpStep(dt) {
      var k = fp.keys;
      var turn = clamp(fp.joyX + fp.turnBtn, -1.4, 1.4);
      if (k.a || k.arrowleft || k.q) turn -= 1;
      if (k.d || k.arrowright || k.e) turn += 1;
      fp.angle += clamp(turn, -1.5, 1.5) * 1.85 * dt;
      var move = clamp(-fp.joyY, -1, 1); /* joystick up = walk forward */
      if (k.w || k.arrowup) move += 1;
      if (k.s || k.arrowdown) move -= 1;
      move = clamp(move, -1, 1);
      fp.moving = Math.abs(move) > 0.08;
      if (fp.moving) {
        var speed = (move > 0 ? 66 : 42) * (k.shift ? 1.6 : 1);
        var nx = clamp(fp.x + Math.cos(fp.angle) * move * speed * dt, 18, VW - 18);
        var nz = clamp(fp.z + Math.sin(fp.angle) * move * speed * dt, 38, 224);
        people.forEach(function (p) { /* don't walk through people */
          if (p === fp.person) return;
          var dx = nx - p.x, dz = nz - p.z, d2 = dx * dx + dz * dz;
          if (d2 < 169 && d2 > 0.01) {
            var d = Math.sqrt(d2);
            nx = p.x + dx / d * 13; nz = p.z + dz / d * 13;
          }
        });
        fp.x = clamp(nx, 18, VW - 18); fp.z = clamp(nz, 38, 224);
        if (!reduced) fp.bobPhase += dt * (move > 0 ? 7.2 : 5.4) * (k.shift ? 1.35 : 1);
      }
      if (fp.person) { fp.person.x = fp.x; fp.person.z = fp.z; }
      /* people greet you by name when you walk up to them */
      var now = performance.now();
      people.forEach(function (p) {
        if (p === fp.person || now < p.greetCdUntil) return;
        var dx = p.x - fp.x, dz = p.z - fp.z;
        if (dx * dx + dz * dz > 58 * 58) return;
        p.greetCdUntil = now + 14000;
        p.pause = Math.max(p.pause, 1.9);
        var me = fp.person ? fp.person.first : "friend";
        var lines = [
          "Hi, " + me + "! 👋",
          "Hey " + me + ", nice to see you out here!",
          me + "! How's your day going?",
          p.char.lines[p.lineIdx % p.char.lines.length]
        ];
        p.lineIdx++;
        p.fpBubble = lines[Math.floor(Math.random() * lines.length)];
        p.fpBubbleUntil = now + 3400;
      });
    }

    function fpProject(wx, wz, wy, clampFwd) {
      var dx = wx - fp.x, dz = wz - fp.z;
      var ca = Math.cos(fp.angle), sa = Math.sin(fp.angle);
      var fwd = dx * ca + dz * sa;
      var right = -dx * sa + dz * ca;
      if (!clampFwd && fwd < 9) return null;
      var scale = FP_FOCAL / (clampFwd ? Math.max(16, fwd) : fwd);
      return {
        x: VW / 2 + right * scale,
        y: fp.horizon + (FP_EYE - (wy || 0)) * scale,
        scale: scale, fwd: fwd
      };
    }
    function fpPoly(pts, fill) {
      ctx.fillStyle = fill; ctx.beginPath();
      pts.forEach(function (p, i2) { if (i2 === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y); });
      ctx.closePath(); ctx.fill();
    }
    function fpBand(z1, z2, fill) { /* a ground strip between two depths */
      var near = [], far = [], wx, p;
      for (wx = -500; wx <= 1700; wx += 110) { p = fpProject(wx, z1, 0); if (p) near.push(p); }
      for (wx = 1700; wx >= -500; wx -= 110) { p = fpProject(wx, z2, 0); if (p) far.push(p); }
      if (near.length >= 2 && far.length >= 2) fpPoly(near.concat(far), fill);
    }
    function fpWrap(text, maxW) {
      var words = String(text).split(" "), lines = [], line = "";
      words.forEach(function (w) {
        var trial = line ? line + " " + w : w;
        if (ctx.measureText(trial).width > maxW && line) { lines.push(line); line = w; }
        else line = trial;
      });
      if (line) lines.push(line);
      return lines;
    }

    function drawFirstPerson(t) {
      var scene = resolveScene(), sky = scene.pal, lit = scene.lit, hol = effHoliday();
      var bobY = (fp.moving && !reduced) ? Math.sin(fp.bobPhase * 2) * 3.2 : 0;
      fp.horizon = 186 + fp.pitch + bobY;

      /* sky (stars/clouds parallax as you turn) */
      var g = ctx.createLinearGradient(0, 0, 0, Math.max(60, fp.horizon + 60));
      g.addColorStop(0, sky[0]); g.addColorStop(1, sky[1]);
      ctx.fillStyle = g; ctx.fillRect(0, 0, VW, VH);
      function skyX(base) {
        var x = (base - fp.angle * 240) % VW;
        return x < 0 ? x + VW : x;
      }
      if (lit || hol === "halloween" || hol === "july4" || hol === "newyear") {
        var n = scene.kind === "space" ? stars.length : 90;
        for (var si = 0; si < n; si++) {
          var s = stars[si];
          ctx.globalAlpha = 0.45 + 0.55 * Math.abs(Math.sin(t * 1.7 + s.tw));
          circle(skyX(s.x), s.y * 0.82, s.r, "#ffffff");
        }
        ctx.globalAlpha = 1;
      }
      if (scene.kind === "space") {
        circle(skyX(158), 66, 30, "#c98a5a");
        ctx.strokeStyle = "rgba(232,201,160,.85)"; ctx.lineWidth = 5;
        ctx.beginPath(); ctx.ellipse(skyX(158), 70, 52, 12, -0.22, 0, 6.29); ctx.stroke();
        circle(skyX(1115), 44, 14, "#e8e4da");
      } else if (lit || hol === "halloween") {
        circle(skyX(1048), hol === "halloween" ? 66 : 46, hol === "halloween" ? 42 : 21, "#f6ead0");
        if (hol !== "halloween") circle(skyX(1048) - 10, 39, 18, sky[0]);
      } else {
        var low = scene.kind === "dawn" || scene.kind === "dusk" || scene.kind === "sunset";
        circle(skyX(scene.kind === "dusk" || scene.kind === "sunset" ? 130 : 1115),
          low ? 96 : 50, scene.kind === "sunset" ? 32 : 25,
          scene.kind === "day" || scene.kind === "beach" || scene.kind === "forest" || scene.kind === "snow" ? "#ffd94d" : "#ffb347");
      }
      if (scene.kind !== "space") {
        ctx.fillStyle = lit ? "rgba(160,180,220,.20)" : "rgba(255,255,255,.88)";
        clouds.forEach(function (c) {
          var cx2 = skyX(c.x);
          ctx.beginPath();
          ctx.ellipse(cx2, c.y, 42 * c.s, 14 * c.s, 0, 0, 6.29);
          ctx.ellipse(cx2 - 26 * c.s, c.y + 5 * c.s, 28 * c.s, 11 * c.s, 0, 0, 6.29);
          ctx.ellipse(cx2 + 28 * c.s, c.y + 5 * c.s, 30 * c.s, 12 * c.s, 0, 0, 6.29);
          ctx.fill();
        });
      }
      if (hol === "july4" || hol === "newyear") drawFireworks(t);

      /* ground: grass, sidewalk, road — same colours as the 2D scene */
      var ground = sky[2], walk = lit ? "#4a5058" : "#b9bec6", road = sky[3];
      if (hol === "christmas" || scene.kind === "snow") { ground = "#f4f9ff"; walk = "#e2ecf6"; road = "#9aa7b5"; }
      if (scene.kind === "beach") { ground = "#f2dd9e"; walk = "#ecd28e"; }
      if (scene.kind === "space") walk = "#454c66";
      if (hol === "stpatrick" && scene.kind !== "snow" && scene.kind !== "beach" && scene.kind !== "space") ground = "#35a852";
      ctx.fillStyle = ground; ctx.fillRect(0, fp.horizon, VW, VH - fp.horizon);
      fpBand(215, 420, ground);
      fpBand(128, 215, road);
      fpBand(72, 128, walk);
      fpBand(0, 72, ground);
      for (var stripe = 0; stripe < VW; stripe += 100) { /* mowing stripes */
        if ((stripe / 100) % 2 === 0) continue;
        var s1 = fpProject(stripe, 2, 0), s2 = fpProject(stripe + 100, 2, 0);
        var s3 = fpProject(stripe + 100, 72, 0), s4 = fpProject(stripe, 72, 0);
        if (s1 && s2 && s3 && s4) fpPoly([s1, s2, s3, s4], "rgba(0,0,0,.07)");
      }
      ctx.fillStyle = lit ? "#e8d98a" : "#f5f0d8";
      for (var dash = 10; dash < VW; dash += 56) { /* road centre dashes */
        var d1 = fpProject(dash, 169, 0), d2 = fpProject(dash + 30, 169, 0);
        var d3 = fpProject(dash + 30, 174, 0), d4 = fpProject(dash, 174, 0);
        if (d1 && d2 && d3 && d4) fpPoly([d1, d2, d3, d4], lit ? "#e8d98a" : "#f5f0d8");
      }

      /* buildings: facades with roofs, windows, doors and signs */
      var bulbCols = ["#ff5a5a", "#ffd94d", "#5aff8a", "#5ab8ff", "#ff8aff"];
      ZONES.map(function (z) {
        var c = fpProject(z.doorX, 0, 0, true);
        return { z: z, fwd: c.fwd };
      }).sort(function (a, b) { return b.fwd - a.fwd; }).forEach(function (item) {
        var z = item.z, effH = z.h * 0.36;
        var bl = fpProject(z.x, 0, 0, true), br = fpProject(z.x + z.w, 0, 0, true);
        var tl = fpProject(z.x, 0, effH, true), tr = fpProject(z.x + z.w, 0, effH, true);
        var tl2 = fpProject(z.x, -26, effH, true), tr2 = fpProject(z.x + z.w, -26, effH, true);
        if (Math.max(bl.x, br.x) < -80 || Math.min(bl.x, br.x) > VW + 80) return;
        if (fp.x < z.x) fpPoly([bl, tl, tl2, fpProject(z.x, -26, 0, true)], shade(z.c, -0.2));
        if (fp.x > z.x + z.w) fpPoly([br, fpProject(z.x + z.w, -26, 0, true), tr2, tr], shade(z.c, -0.2));
        fpPoly([tl, tr, tr2, tl2], z.roof);
        fpPoly([bl, br, tr, tl], z.c);
        if (scene.shadeAlpha) fpPoly([bl, br, tr, tl], "rgba(4,10,28," + scene.shadeAlpha + ")");
        if (hol === "christmas" || scene.kind === "snow") {
          ctx.strokeStyle = "#ffffff"; ctx.lineWidth = Math.max(2, bl.scale * 1.6); ctx.lineCap = "round";
          ctx.beginPath(); ctx.moveTo(tl.x, tl.y); ctx.lineTo(tr.x, tr.y); ctx.stroke();
        }
        var cols = Math.max(2, Math.floor(z.w / 26)), rows = Math.max(2, Math.floor((z.h - 46) / 30));
        for (var cx = 0; cx < cols; cx++) for (var ry = 0; ry < rows; ry++) {
          var wx = z.x + 14 + cx * ((z.w - 28) / Math.max(1, cols - 1) || 1);
          var wy = effH - 9 - ry * (effH - 24) / Math.max(1, rows);
          if (wy < 17) continue;
          var wp = fpProject(wx, 0, wy);
          if (!wp || wp.x < -40 || wp.x > VW + 40 || wp.y < -60 || wp.y > VH + 40) continue;
          var isLit = ((cx * 7 + ry * 13 + z.x) % 5) < 3;
          ctx.fillStyle = lit ? (isLit ? (hol === "halloween" ? "#ff9a3d" : "#ffd873") : "#16283f") : "rgba(190,225,250,.85)";
          var ww = Math.max(2, 10 * wp.scale), wh = Math.max(3, 13 * wp.scale);
          ctx.fillRect(wp.x - ww / 2, wp.y - wh / 2, ww, wh);
        }
        var door = fpProject(z.doorX, 0, 0);
        if (door && door.x > -60 && door.x < VW + 60) {
          ctx.fillStyle = lit ? "#ffe9a8" : "#20303f";
          var dw = Math.max(3, 11 * door.scale), dh = Math.max(5, 15 * door.scale);
          ctx.fillRect(door.x - dw / 2, door.y - dh, dw, dh);
        }
        var sign = fpProject(z.doorX, 0, effH * 0.8);
        if (sign && sign.fwd > 18 && sign.x > -120 && sign.x < VW + 120 && sign.y > -40) {
          ctx.textAlign = "center";
          ctx.fillStyle = lit ? "#ffe9a8" : "#ffffff";
          if (z.main) {
            ctx.font = "800 " + clamp(15 * sign.scale, 12, 56) + "px system-ui, Arial, sans-serif";
            ctx.fillText("NEXUS®", sign.x, sign.y);
            ctx.font = "600 " + clamp(6.5 * sign.scale, 10, 24) + "px system-ui, Arial, sans-serif";
            ctx.fillText("Nexus AI®", sign.x, sign.y + clamp(8 * sign.scale, 13, 30));
          } else {
            ctx.font = "700 " + clamp(7 * sign.scale, 10, 30) + "px system-ui, Arial, sans-serif";
            ctx.fillText(z.label.replace(/^\S+\s/, ""), sign.x, sign.y);
          }
        }
        if (hol === "christmas") {
          for (var bx = z.x + 5; bx < z.x + z.w; bx += 13) {
            var bp = fpProject(bx, 0, effH + 1);
            if (!bp || bp.x < -20 || bp.x > VW + 20) continue;
            var on = Math.sin(t * 4 + bx * 0.7) > -0.25;
            circle(bp.x, bp.y, on ? Math.max(1.6, bp.scale) : 1.2,
              on ? bulbCols[Math.floor(bx / 13) % bulbCols.length] : "rgba(120,120,120,.7)");
          }
        }
      });

      var tint = { halloween: "rgba(70,30,110,.16)", stpatrick: "rgba(30,160,70,.09)", valentine: "rgba(255,90,122,.08)" }[hol];
      if (!tint && (hol === "july4" || hol === "newyear") && !lit) tint = "rgba(10,16,50,.28)";
      if (tint) { ctx.fillStyle = tint; ctx.fillRect(0, 0, VW, VH); }

      /* trees */
      var treeList = scene.kind === "forest" ? forestTrees : trees;
      treeList.forEach(function (tx, ti) {
        var p = fpProject(tx, 48, 0);
        if (!p || p.x < -90 || p.x > VW + 90) return;
        var s = Math.min(7, p.scale);
        ctx.fillStyle = "#5a4030";
        ctx.fillRect(p.x - 1.1 * s, p.y - 11 * s, 2.2 * s, 11 * s);
        var leaf = hol === "thanksgiving" ? ["#d97b2f", "#c44b2a", "#e8a93e"][ti % 3]
          : lit ? "#17402a" : scene.kind === "forest" ? "#1f7a3d" : "#2e7d46";
        circle(p.x, p.y - 19 * s, 8.5 * s, leaf);
        circle(p.x - 6 * s, p.y - 13.5 * s, 6 * s, leaf);
        circle(p.x + 6 * s, p.y - 13.5 * s, 6 * s, leaf);
        if (hol === "christmas" || scene.kind === "snow") {
          ctx.fillStyle = "rgba(255,255,255,.9)";
          ctx.beginPath(); ctx.arc(p.x, p.y - 25 * s, 4.6 * s, Math.PI, 6.29); ctx.fill();
        }
      });

      /* cars on the road */
      cars.forEach(function (car) {
        var p = fpProject(car.x, car.dir > 0 ? 186 : 206, 0);
        if (!p || p.x < -160 || p.x > VW + 160) return;
        var s = Math.min(6.5, p.scale), w = 44 * s, h = 12 * s;
        if (lit) {
          ctx.fillStyle = "rgba(255,232,150,.26)";
          ctx.beginPath();
          ctx.moveTo(p.x + car.dir * w / 2, p.y - h * 0.55);
          ctx.lineTo(p.x + car.dir * (w / 2 + 34 * s), p.y - h * 0.95);
          ctx.lineTo(p.x + car.dir * (w / 2 + 34 * s), p.y - 1);
          ctx.closePath(); ctx.fill();
        }
        ctx.fillStyle = car.color;
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(p.x - w / 2, p.y - h, w, h, Math.min(8, 3 * s));
        else ctx.rect(p.x - w / 2, p.y - h, w, h);
        ctx.fill();
        ctx.fillStyle = lit ? "#9fc4e8" : "#cfe8fa";
        ctx.fillRect(p.x - 11 * s, p.y - h - 7 * s, 21 * s, 7.5 * s);
        ctx.fillStyle = "#1c222b";
        [-14, 14].forEach(function (off) {
          ctx.beginPath(); ctx.arc(p.x + off * s, p.y - 1, Math.max(2, 4.4 * s), 0, 6.29); ctx.fill();
        });
      });

      /* other people: bigger figures, name labels, greeting bubbles.
         The person you are inside is not drawn — you ARE them. */
      var now = performance.now();
      people.filter(function (p) { return p !== fp.person; })
        .map(function (p) { return { p: p, proj: fpProject(p.x, p.z, 0) }; })
        .filter(function (item) { return item.proj && item.proj.fwd < 560 && item.proj.x > -120 && item.proj.x < VW + 120; })
        .sort(function (a, b) { return b.proj.fwd - a.proj.fwd; })
        .forEach(function (item) {
          var p = item.p, proj = item.proj;
          var s = Math.min(9, 0.84 * proj.scale);
          var still = p.pause > 0;
          var swing = still ? 0 : Math.sin(t * 9 + p.phase) * 5 * s;
          var bob = still ? 0 : Math.abs(Math.sin(t * 9 + p.phase)) * 1.6 * s;
          ctx.fillStyle = "rgba(0,0,0,.22)";
          ctx.beginPath(); ctx.ellipse(proj.x, proj.y + 2, 8 * s, 2.2 * s, 0, 0, 6.29); ctx.fill();
          var waving = p.fpBubble && now < p.fpBubbleUntil;
          figure(proj.x, proj.y, s, p.color, swing,
            { bob: bob, pose: waving ? "pat" : null, poseT: t, dir: 1 });
          var headTop = proj.y - 31 * s - bob;
          if (proj.fwd < 300) { /* name label */
            var fs = clamp(4.6 * proj.scale, 10, 17);
            ctx.font = "600 " + fs + "px system-ui, Arial, sans-serif";
            ctx.textAlign = "center";
            var tw = ctx.measureText(p.name).width;
            ctx.fillStyle = "rgba(8,14,24,.72)";
            ctx.beginPath();
            if (ctx.roundRect) ctx.roundRect(proj.x - tw / 2 - 8, headTop - fs - 13, tw + 16, fs + 9, 999);
            else ctx.rect(proj.x - tw / 2 - 8, headTop - fs - 13, tw + 16, fs + 9);
            ctx.fill();
            ctx.fillStyle = "#ffffff";
            ctx.fillText(p.name, proj.x, headTop - 9);
          }
          if (waving) { /* speech bubble */
            ctx.font = "14px system-ui, Arial, sans-serif";
            var lines = fpWrap(p.fpBubble, 190);
            var bw = 0;
            lines.forEach(function (l) { bw = Math.max(bw, ctx.measureText(l).width); });
            bw += 22;
            var bh = lines.length * 18 + 14;
            var bx = clamp(proj.x - bw / 2, 6, VW - bw - 6);
            var by = Math.max(8, headTop - 34 - bh);
            ctx.fillStyle = "rgba(255,255,255,.97)";
            ctx.beginPath();
            if (ctx.roundRect) ctx.roundRect(bx, by, bw, bh, 12); else ctx.rect(bx, by, bw, bh);
            ctx.fill();
            ctx.beginPath();
            ctx.moveTo(proj.x - 6, by + bh); ctx.lineTo(proj.x + 6, by + bh);
            ctx.lineTo(proj.x, by + bh + 10); ctx.closePath(); ctx.fill();
            ctx.fillStyle = "#1c2a3a"; ctx.textAlign = "center";
            lines.forEach(function (l, li) { ctx.fillText(l, bx + bw / 2, by + 22 + li * 18); });
          }
        });

      if (hol === "christmas" || scene.kind === "snow") drawSnowfall(t, 0.85);

      /* minimap */
      var mx = VW - 170, my = 14, mw = 156, mh = 60;
      ctx.fillStyle = "rgba(8,14,24,.66)";
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(mx, my, mw, mh, 10); else ctx.rect(mx, my, mw, mh);
      ctx.fill();
      ZONES.forEach(function (z) {
        ctx.fillStyle = z.c;
        ctx.fillRect(mx + 6 + z.x / VW * (mw - 12), my + 7, Math.max(3, z.w / VW * (mw - 12)), 9);
      });
      ctx.strokeStyle = "rgba(255,255,255,.35)"; ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(mx + 6, my + 14 + 172 / 230 * (mh - 20));
      ctx.lineTo(mx + mw - 6, my + 14 + 172 / 230 * (mh - 20));
      ctx.stroke();
      people.forEach(function (p) {
        if (p === fp.person) return;
        circle(mx + 6 + p.x / VW * (mw - 12), my + 14 + clamp(p.z, 0, 230) / 230 * (mh - 20), 2.4, p.color);
      });
      var px = mx + 6 + fp.x / VW * (mw - 12);
      var py = my + 14 + clamp(fp.z, 0, 230) / 230 * (mh - 20);
      ctx.fillStyle = "#ffd94d";
      ctx.beginPath();
      ctx.moveTo(px + Math.cos(fp.angle) * 8, py + Math.sin(fp.angle) * 8);
      ctx.lineTo(px + Math.cos(fp.angle + 2.5) * 5.5, py + Math.sin(fp.angle + 2.5) * 5.5);
      ctx.lineTo(px + Math.cos(fp.angle - 2.5) * 5.5, py + Math.sin(fp.angle - 2.5) * 5.5);
      ctx.closePath(); ctx.fill();

      /* your body: shirt + hands at the bottom of your view */
      var bodyColor = fp.person ? fp.person.color : "#78b2ff";
      var sway = (fp.moving && !reduced) ? Math.sin(fp.bobPhase) * 9 : 0;
      var lift = (fp.moving && !reduced) ? Math.abs(Math.cos(fp.bobPhase)) * 7 : 0;
      ctx.fillStyle = bodyColor;
      ctx.beginPath(); ctx.ellipse(VW / 2, VH + 46, 150, 62, 0, Math.PI, 0); ctx.fill();
      [[150, 1], [VW - 150, -1]].forEach(function (hand) {
        var hx = hand[0] + sway * hand[1], hy = VH - 26 - lift;
        ctx.strokeStyle = bodyColor; ctx.lineWidth = 30; ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(hand[0] - hand[1] * 46, VH + 22);
        ctx.lineTo(hx, hy + 12);
        ctx.stroke();
        ctx.fillStyle = "#e8b98d";
        ctx.beginPath(); ctx.ellipse(hx, hy, 21, 15, hand[1] * 0.35, 0, 6.29); ctx.fill();
        ctx.strokeStyle = "rgba(160,110,70,.65)"; ctx.lineWidth = 2.4;
        for (var f = -1; f <= 1; f++) {
          ctx.beginPath();
          ctx.moveTo(hx + f * 9, hy - 11);
          ctx.lineTo(hx + f * 10, hy - 2);
          ctx.stroke();
        }
      });

      /* vignette + centre dot, so it feels like looking through eyes */
      var vg = ctx.createRadialGradient(VW / 2, VH / 2, VH * 0.42, VW / 2, VH / 2, VW * 0.62);
      vg.addColorStop(0, "rgba(0,0,0,0)");
      vg.addColorStop(1, "rgba(0,0,0,.42)");
      ctx.fillStyle = vg; ctx.fillRect(0, 0, VW, VH);
      circle(VW / 2, VH / 2, 2.4, "rgba(255,255,255,.55)");
    }

    /* ---- clicking / hovering: people first, then buildings ---- */
    function toVirtual(ev) {
      var r = canvas.getBoundingClientRect();
      return {
        x: (ev.clientX - r.left) / r.width * VW,
        y: (ev.clientY - r.top) / r.height * VH
      };
    }
    function personAt(v) {
      var best = null, bestScore = 1;
      people.forEach(function (p) {
        var cy = p.lane - 14 * p.scale;
        var dx = (v.x - p.x) / 58, dy = (v.y - cy) / 46; /* generous tap target */
        var score = dx * dx + dy * dy;
        if (score < 1 && score < bestScore) { best = p; bestScore = score; }
      });
      return best;
    }
    function zoneAt(v) {
      for (var i2 = 0; i2 < ZONES.length; i2++) {
        var z = ZONES[i2];
        if (v.x >= z.x - 4 && v.x <= z.x + z.w + 4 && v.y >= z.y - 12 && v.y <= BASE + 2) return z;
      }
      return null;
    }
    canvas.addEventListener("click", function (ev) {
      if (fp.active) return; /* clicks are look-drag in first-person */
      var v = toVirtual(ev);
      var p = personAt(v);
      if (p) { showChoice(p); return; }
      hideChoice();
      var z = zoneAt(v);
      if (z) go(z.id);
    });
    canvas.addEventListener("mousemove", function (ev) {
      if (fp.active) return;
      var v = toVirtual(ev);
      var p = personAt(v);
      var z = p ? null : zoneAt(v);
      canvas.style.cursor = (p || z) ? "pointer" : "";
      canvas.title = p ? p.first + " — click to talk, or go first-person"
        : z ? z.label.replace(/^\S+\s/, "") + " — click to open" : "";
      var id = z ? z.id : null;
      if (id !== hover || p !== hoverPerson) { hover = id; hoverPerson = p; redrawStatic(); }
    });
    canvas.addEventListener("mouseleave", function () {
      if (fp.active) return;
      hover = null; hoverPerson = null; redrawStatic();
    });
    host.querySelector(".nexus-facility-zones").addEventListener("click", function (ev) {
      var b = ev.target.closest("[data-facility-go]");
      if (b) { hideChoice(); if (fp.active) exitFirstPerson(); go(b.dataset.facilityGo); }
    });

    paintToggle();
    resize();
    updateRunning();
    window.NexusFacility = {
      go: go,
      redraw: function () { draw(performance.now() / 1000); },
      setBackground: setBackground,
      setHoliday: setHoliday,
      background: function () { return bgChoice; },
      holiday: effHoliday,
      autoHoliday: autoHoliday,
      talkTo: function (i3) { openChat(people[((i3 % people.length) + people.length) % people.length]); },
      closeChat: closeChat,
      choosePerson: function (i3) { showChoice(people[((i3 % people.length) + people.length) % people.length]); },
      firstPerson: function (i3) { enterFirstPerson(people[((i3 % people.length) + people.length) % people.length]); },
      exitFirstPerson: exitFirstPerson,
      firstPersonState: function () {
        return fp.active && fp.person
          ? { name: fp.person.name, x: Math.round(fp.x), z: Math.round(fp.z), angle: fp.angle }
          : null;
      },
      people: people.map(function (p) { return { name: p.name, role: p.role }; })
    };
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
