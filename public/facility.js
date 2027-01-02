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
    { id: "ai",     label: "✦ Nexus AI",  x: 345,  w: 300, h: 232, c: "#24507e", roof: "#173a5e", main: true },
    { id: "tools",  label: "🛠 Tools",     x: 660,  w: 90,  h: 152, c: "#9a6a1f", roof: "#6f4c14" },
    { id: "galaxy", label: "🌌 Galaxy",    x: 765,  w: 90,  h: 198, c: "#33418f", roof: "#232e66" },
    { id: "city",   label: "🏙 City",      x: 870,  w: 90,  h: 132, c: "#2c7a6b", roof: "#1e564b" },
    { id: "racing", label: "🏎 Racing",    x: 975,  w: 90,  h: 108, c: "#a03a3a", roof: "#722828" },
    { id: "media",  label: "▶ Media",      x: 1080, w: 90,  h: 162, c: "#7a3a63", roof: "#572847" }
  ];
  ZONES.forEach(function (z) { z.y = BASE - z.h; z.doorX = z.x + z.w / 2; });

  /* ---- the 14 people who work at the facility ---- */
  var CHARACTERS = [
    { name: "Maya Chen", role: "Lead Engineer · Nexus AI", color: "#f2c14e",
      greeting: "Hi! I'm Maya — I keep the Nexus AI building humming. Ask me anything, or tap a building to explore.",
      job: "I lead engineering in the big Nexus AI building in the middle. Models, servers, the occasional 3 a.m. deploy — that's me.",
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

  /* Pure simulation helpers (also exposed for tests) */
  function simStepCar(car, input, dt) {
    input = input || {}; dt = Math.min(0.05, Math.max(0, dt || 0));
    var fx = Math.cos(car.angle), fz = Math.sin(car.angle);
    var vf = car.vx * fx + car.vz * fz;
    var vl = -car.vx * fz + car.vz * fx;
    var throttle = Math.max(-1, Math.min(1, input.throttle || 0));
    var steer = Math.max(-1, Math.min(1, input.steer || 0));
    vf += throttle * (throttle >= 0 ? 105 : 62) * dt;
    vf -= vf * (input.brake ? 2.6 : 0.32) * dt;
    if (!throttle && Math.abs(vf) < 1.2) vf = 0;
    vf = Math.max(-58, Math.min(168, vf));
    var steerAuthority = Math.max(-1, Math.min(1, vf / 52));
    car.angle += steer * steerAuthority * (input.handbrake ? 2.5 : 1.75) * dt;
    fx = Math.cos(car.angle); fz = Math.sin(car.angle);
    vl *= Math.exp(-(input.handbrake ? 1.7 : 7.5) * dt); /* low grip = drift */
    car.vx = fx * vf - fz * vl; car.vz = fz * vf + fx * vl;
    car.x += car.vx * dt; car.z += car.vz * dt; car.speed = vf; car.drift = Math.abs(vl);
    return car;
  }
  function simStepDrone(d, input, dt) {
    input = input || {}; dt = Math.min(0.05, Math.max(0, dt || 0));
    d.angle += (input.turn || 0) * 1.7 * dt;
    var fx = Math.cos(d.angle), fz = Math.sin(d.angle);
    var ax = fx * (input.forward || 0) * 92 - fz * (input.strafe || 0) * 78;
    var az = fz * (input.forward || 0) * 92 + fx * (input.strafe || 0) * 78;
    d.vx = (d.vx + ax * dt) * Math.exp(-1.65 * dt);
    d.vz = (d.vz + az * dt) * Math.exp(-1.65 * dt);
    d.valt = (d.valt + (input.up || 0) * 58 * dt) * Math.exp(-2.1 * dt);
    d.x = Math.max(18, Math.min(1182, d.x + d.vx * dt));
    d.z = Math.max(18, Math.min(305, d.z + d.vz * dt));
    d.alt = Math.max(0, Math.min(130, d.alt + d.valt * dt));
    if (d.alt === 0 && d.valt < 0) d.valt = 0;
    d.tilt = Math.max(-0.42, Math.min(0.42, (input.forward || 0) * 0.34));
    d.roll = Math.max(-0.42, Math.min(0.42, (input.strafe || 0) * 0.34));
    if (d.alt > 0.5) d.battery = Math.max(0, d.battery - dt * 0.55);
    else d.battery = Math.min(100, d.battery + dt * 2.4);
    return d;
  }
  function simStepSpace(sp, dt) {
    dt = Math.min(0.05, Math.max(0, dt || 0));
    if (sp.phase === "countdown") { sp.timer -= dt; sp.speed = 0; if (sp.timer <= 0) { sp.phase = "launch"; sp.timer = 6; } }
    else if (sp.phase === "launch") {
      sp.timer -= dt; sp.alt = Math.min(408, sp.alt + dt * 82); sp.speed = Math.min(27600, sp.speed + dt * 5600);
      sp.fuel = Math.max(0, sp.fuel - dt * 4.1);
      if (sp.timer <= 0) { sp.phase = "orbit"; sp.alt = 408; sp.speed = 27600; sp.message = "Orbiting Earth"; }
    } else if (sp.phase === "travel") {
      sp.progress = Math.min(1, sp.progress + dt / 8); sp.speed = 39000;
      sp.fuel = Math.max(0, sp.fuel - dt * 1.7);
      if (sp.progress >= 1) { sp.body = sp.target; sp.target = null; sp.phase = "orbit"; sp.alt = sp.body === "mars" ? 320 : 110; sp.speed = sp.body === "mars" ? 12600 : 6100; sp.message = "Orbiting " + sp.body; }
    } else if (sp.phase === "landing") {
      sp.timer -= dt; sp.alt = Math.max(0, sp.alt - dt * 46); sp.speed = Math.max(0, sp.speed - dt * 2600);
      sp.fuel = Math.max(0, sp.fuel - dt * 2.2);
      if (sp.timer <= 0 || sp.alt <= 0) { sp.phase = "landed"; sp.alt = 0; sp.speed = 0; sp.sx = 0; sp.sz = 120; sp.sangle = -Math.PI/2; sp.message = "Landed on " + sp.body; }
    } else if (sp.phase === "returnLanding") {
      sp.timer -= dt; sp.alt = Math.max(0, sp.alt - dt * 88); sp.speed = Math.max(0, sp.speed - dt * 5200);
      if (sp.timer <= 0 || sp.alt <= 0) { sp.phase = "pad"; sp.body = "earth"; sp.alt = 0; sp.speed = 0; sp.fuel = 100; sp.message = "Back at Nexus Facility"; }
    } else if (sp.phase === "orbit") { sp.fuel = Math.min(100, sp.fuel + dt * 0.35); }
    return sp;
  }
  if (typeof window !== "undefined") window.NexusFacilitySim = { stepCar: simStepCar, stepDrone: simStepDrone, stepSpace: simStepSpace };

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
    var weatherChoice = read("nexus2-facility-weather");
    if (["auto","clear","rain","snow","fog","wind","storm"].indexOf(weatherChoice) < 0) weatherChoice = "auto";
    var bright = parseInt(read("nexus2-facility-bright"), 10);
    if (!(bright >= 40 && bright <= 160)) bright = 100;
    function effHoliday() {
      if (holChoice === "none") return null;
      if (holChoice === "auto") return autoHoliday(new Date());
      return holChoice;
    }

    host.classList.add("nexus-facility");
    host.innerHTML =
      '<div class="nexus-facility-head"><span class="nexus-facility-title">🏭 NEXUS Facility</span>' +
      '<span class="nexus-facility-hint">Tap a person → Go first-person: walk to cars 🚗, drone 🛸, doors 🏢 or rocket 🚀 and press E.</span>' +
      '<span class="nexus-facility-controls">' +
      '<label class="nexus-facility-picker">Background <select class="nexus-facility-bg" aria-label="Facility background">' +
      '<option value="auto">🌗 Auto (time)</option><option value="day">☀️ Day</option>' +
      '<option value="sunset">🌇 Sunset</option><option value="night">🌙 Night</option>' +
      '<option value="space">🚀 Space</option><option value="snow">❄️ Snow</option>' +
      '<option value="beach">🏖 Beach</option><option value="forest">🌲 Forest</option>' +
      '<option value="custom">🎨 Custom color</option></select>' +
      '<input type="color" class="nexus-facility-bg-color" aria-label="Custom background color" title="Pick a custom sky color"></label>' +
      '<label class="nexus-facility-picker">Weather <select class="nexus-facility-weather" aria-label="Facility weather"><option value="auto">🌦️ Auto</option><option value="clear">☀️ Clear</option><option value="rain">🌧️ Rain</option><option value="snow">❄️ Snow</option><option value="fog">🌫️ Fog</option><option value="wind">💨 Wind</option><option value="storm">⛈️ Storm</option></select></label>' +
      '<label class="nexus-facility-picker">Holiday <select class="nexus-facility-holiday" aria-label="Facility holiday">' +
      '<option value="auto">🎉 Auto holiday</option><option value="none">None</option>' +
      Object.keys(HOLIDAYS).map(function (k) { return '<option value="' + k + '">' + HOLIDAYS[k] + "</option>"; }).join("") +
      "</select></label>" +
      '<label class="nexus-facility-picker">☀️ Brightness <input type="range" class="nexus-facility-bright" min="40" max="160" step="5" aria-label="Facility brightness" title="Facility brightness — double-click to reset"> <span class="nexus-facility-bright-val"></span></label>' +
      '<button type="button" class="nexus-facility-talk">💬 Talk to someone</button>' +
      '<button type="button" class="nexus-facility-fs" aria-label="Facility fullscreen">⛶ Fullscreen</button>' +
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
      '<span class="nfp-top-btns"><button type="button" class="nfp-map-btn">🗺️ Map</button><button type="button" class="nfp-quest-btn">🎯 Quests</button><button type="button" class="nfp-exit">✕ Exit body</button></span></div>' +
      '<div class="nfp-inventory" hidden></div><div class="nfp-toast" hidden></div>' +
      '<div class="nfp-map" hidden><div class="nfp-panel-head"><b>🗺️ Facility Map · Fast Travel</b><button type="button" data-close-panel>✕</button></div><div class="nfp-map-grid"></div><p>Tap a point to fast-travel there (walk mode). Minimap markers: 🚗 cars · 🛸 drone · 🚀 rocket · 🚪 doors.</p></div>' +
      '<div class="nfp-quests" hidden><div class="nfp-panel-head"><b>🎯 Quests & Objectives</b><button type="button" data-close-panel>✕</button></div><div class="nfp-quest-list"></div></div>' +
      '<div class="nfp-joy" role="application" aria-label="Walk joystick — drag up to walk forward, sideways to turn"><div class="nfp-joy-knob"></div></div>' +
      '<div class="nfp-turn">' +
      '<button type="button" data-turn="-1" aria-label="Turn left">◀</button>' +
      '<button type="button" data-turn="1" aria-label="Turn right">▶</button></div>' +
      '<div class="nfp-hint">WASD walk · E interact (car/drone/door/rocket) · drag look · Esc exit</div>' +
      '<button type="button" class="nfp-prompt" hidden></button>' +
      '<div class="nfp-dash" hidden><div class="nfp-speed"><b>0</b><span>mph</span></div><div class="nfp-dash-info"></div>' +
      '<div class="nfp-dash-btns"><button type="button" data-act="lights">💡 Lights</button><button type="button" data-act="horn">📯 Horn</button><button type="button" data-act="camera">🎥 Camera</button><button type="button" data-act="exitVehicle">E Exit</button></div></div>' +
      '<div class="nfp-pedals" hidden><button type="button" data-hold="left" aria-label="Steer left">◀</button><button type="button" data-hold="brake">🛑 Brake</button><button type="button" data-hold="gas">⬆ Gas</button><button type="button" data-hold="right" aria-label="Steer right">▶</button></div>' +
      '<div class="nfp-drone" hidden><div class="nfp-drone-info"></div><div class="nfp-dash-btns"><button type="button" data-hold="up">⬆ Up</button><button type="button" data-hold="down">⬇ Down</button><button type="button" data-act="landDrone">🛬 Land</button><button type="button" data-act="exitVehicle">E Exit</button></div></div>' +
      '<div class="nfp-space" hidden><div class="nfp-space-info"></div><div class="nfp-dash-btns">' +
      '<button type="button" data-act="launch">🚀 Launch</button><button type="button" data-act="moon">🌕 Moon</button><button type="button" data-act="mars">🔴 Mars</button>' +
      '<button type="button" data-act="land">🛬 Land</button><button type="button" data-act="surfaceToggle">🧑‍🚀 Spacewalk / Rover</button><button type="button" data-act="returnEarth">🌍 Return to Earth</button><button type="button" data-act="refuel">⛽ Refuel</button></div></div>' +
      "</div>" +
      '<div class="nfp-computer" hidden role="dialog" aria-label="Facility computer terminal">' +
      '<div class="nfpc-head"><span class="nfpc-title">🖥️ Facility Computer</span><span class="nfpc-sim">Simulated terminal · RAM/CPU stats are simulated, not your real device</span>' +
      '<button type="button" class="nfpc-close">✕ Esc</button></div>' +
      '<div class="nfpc-tabs">' +
      ["search:🔍 Search","ai:✦ Nexus AI","apps:🧩 Mini Apps","monitor:📊 System Monitor","files:🗂️ Files"].map(function(x){var a=x.split(":");return '<button type="button" data-tab="'+a[0]+'">'+a[1]+"</button>";}).join("") + "</div>" +
      '<div class="nfpc-pane" data-pane="search"><p>Search the real web with Nexus. Blue links open websites in this same tab, like Google or Bing.</p><form class="nfpc-search-form"><input class="nfpc-search-q" placeholder="Search the web" aria-label="Search the web"><button>Search</button></form></div>' +
      '<div class="nfpc-pane" data-pane="ai" hidden><div class="nfpc-ai-log"></div><form class="nfpc-ai-form"><input class="nfpc-ai-q" placeholder="Ask Nexus AI…" aria-label="Ask Nexus AI"><button>Ask</button></form></div>' +
      '<div class="nfpc-pane" data-pane="apps" hidden><div class="nfpc-apps">' +
      [["🚀 Flagship","/flagship"],["🪐 Playground","/playground"],["🌌 Reality","/reality"],["🛍️ Store","/store"],["🎬 Why Nexus","/why"]].map(function(a){return '<a href="'+a[1]+'">'+a[0]+"</a>";}).join("") + "</div></div>" +
      '<div class="nfpc-pane" data-pane="monitor" hidden><div class="nfpc-stats"></div><p class="nfpc-note">Live-looking simulated facility telemetry for role-play. It does not read your computer, RAM or files.</p></div>' +
      '<div class="nfpc-pane" data-pane="files" hidden><ul class="nfpc-files"><li>📁 facility-map.txt <span>(simulated)</span></li><li>📁 ram-rack-inventory.csv <span>(simulated)</span></li><li>📁 launch-checklist.md <span>(simulated)</span></li></ul>' +
      '<label>Your note (saved only in this browser)<textarea class="nfpc-note-text" rows="4" placeholder="Type a note…"></textarea></label><button type="button" class="nfpc-note-save">Save note</button> <span class="nfpc-note-status"></span></div>' +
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
    var weatherSel = host.querySelector(".nexus-facility-weather"); if (weatherSel) weatherSel.value = weatherChoice;
    if (weatherSel) weatherSel.addEventListener("change", function(){ weatherChoice = weatherSel.value; store("nexus2-facility-weather", weatherChoice); redrawStatic(); });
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
        target: randDoor(), speed: 22 + Math.random() * 26, baseSpeed: 0,
        phase: Math.random() * 6.28, pause: 0, scale: 0.85 + Math.random() * 0.35,
        talking: false, lineIdx: Math.floor(Math.random() * ch.lines.length),
        fpBubble: "", fpBubbleUntil: 0, greetCdUntil: 0
      };
    });
    people.forEach(function (p) { p.baseSpeed = p.speed; });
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
      if (reduced) t = 1.2; /* frozen burst, no motion */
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
      if (reduced) t = 0;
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
      moving: false, bobPhase: 0, dragging: false, dragId: null, dragX: 0, dragY: 0,
      mode: "walk", car: null, chase: true, camMode: "chase", camYaw: 0, prompt: null, computer: false,
      ix: 0, iz: 250, iangle: -Math.PI / 2, interiorZone: null, returnX: 0, returnZ: 60,
      floor: 1, lightsOn: true, sitting: null, swimming: false, doorAnim: 0, pendingZone: null,
      inventory: [], held: null, energy: 100, weather: "auto", questFlags: {}
    };
    var cam = { x: 0, z: 120, angle: -Math.PI / 2, eye: 24 };
    var touchState = {};
    var parkedCars = [
      { id:"silver-coupe", model:"Silver Coupe · Drift Kings", color:"#c7ccd4", silver:true, x:380, z:258, angle:-Math.PI/2, vx:0, vz:0, speed:0, lights:false },
      { id:"suv", model:"Nexus SUV", color:"#4a90d9", x:470, z:258, angle:-Math.PI/2, vx:0, vz:0, speed:0, lights:false },
      { id:"truck", model:"Nexus Truck", color:"#e8b93e", x:560, z:258, angle:-Math.PI/2, vx:0, vz:0, speed:0, lights:false },
      { id:"hatch", model:"Nexus Hatch", color:"#5cb87a", x:650, z:258, angle:-Math.PI/2, vx:0, vz:0, speed:0, lights:false },
      { id:"convertible", model:"Nexus Convertible", color:"#c4a6ff", x:740, z:258, angle:-Math.PI/2, vx:0, vz:0, speed:0, lights:false },
      { id:"van", model:"Nexus Van", color:"#e8eef6", x:290, z:258, angle:-Math.PI/2, vx:0, vz:0, speed:0, lights:false }
    ];
    var drone = { x:1035, z:262, homeX:1035, homeZ:262, angle:-Math.PI/2, alt:0, vx:0, vz:0, valt:0, battery:100, tilt:0, roll:0 };
    var rocketPad = { x:105, z:268 };
    var space = { phase:"pad", body:"earth", target:null, timer:0, progress:0, alt:0, speed:0, fuel:100,
      surface:"rover", sx:0, sz:120, sangle:-Math.PI/2, oxygen:100, message:"" };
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
          ctx.fillText("NEXUS", z.doorX, z.y + 52);
          ctx.font = "600 17px system-ui, Arial, sans-serif";
          ctx.fillText("Nexus AI", z.doorX, BASE - 44);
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

      /* parking / drone / rocket pads (first-person destinations) */
      ctx.fillStyle = lit ? "rgba(255,233,168,.9)" : "rgba(20,40,60,.85)";
      ctx.font = "700 11px system-ui, Arial, sans-serif"; ctx.textAlign = "center";
      ctx.fillText("🚀 ROCKET PAD", 105, VH - 6);
      ctx.fillText("🅿️ PARKING — drive in first-person", 600, VH - 6);
      ctx.fillText("🛸 DRONE PAD", 1035, VH - 6);
      ctx.fillStyle = "#e8eef6"; ctx.fillRect(98, BASE + 18, 14, 44);
      ctx.fillStyle = "#d9534f";
      ctx.beginPath(); ctx.moveTo(98, BASE + 18); ctx.lineTo(105, BASE - 2); ctx.lineTo(112, BASE + 18); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(98, BASE + 62); ctx.lineTo(88, BASE + 74); ctx.lineTo(98, BASE + 74); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(112, BASE + 62); ctx.lineTo(122, BASE + 74); ctx.lineTo(112, BASE + 74); ctx.closePath(); ctx.fill();
      circle(105, BASE + 34, 4, "#7ec3ee");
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
      if (fp.active) { weatherStep(dt); simTick(dt); fpStep(dt); }
      people.forEach(function (p) {
        if (p.talking || p === choicePerson || (fp.active && p === fp.person)) return;
        if (p.pause > 0) {
          p.pause -= dt;
          if (p.pause <= 0) { p.target = randDoor(); p.targetZ = 92 + Math.random() * 48; }
          return;
        }
        var dx = p.target - p.x;
        if (Math.abs(dx) < 4) { p.pause = 0.6 + Math.random() * 2.2; return; }
        var rainRun = (typeof weatherState !== "undefined" && weatherState && (weatherState.kind === "rain" || weatherState.kind === "storm")) ? 1.9 : 1;
        p.x += Math.sign(dx) * (p.baseSpeed || p.speed) * rainRun * (fp.active && reduced ? 0.45 : 1) * dt;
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
    var view = { s: 1, ox: 0, oy: 0, w: 0, h: 0, dpr: 0 };
    function resize() {
      var stageEl = host.querySelector(".nexus-facility-stage");
      var fsEl = document.fullscreenElement || document.webkitFullscreenElement;
      var w = (fsEl && stageEl && fsEl === stageEl ? stageEl.clientWidth : host.clientWidth) || 960;
      var h = (fsEl && stageEl && fsEl === stageEl)
        ? stageEl.clientHeight
        : fp.active
        ? Math.round(Math.min(560, Math.max(w * VH / VW, Math.min(440, w * 0.78))))
        : Math.round(Math.min(400, w * VH / VW));
      var dpr = Math.min(2, window.devicePixelRatio || 1);
      if (view.w === w && view.h === h && view.dpr === dpr && canvas.width === Math.round(w * dpr)) return;
      view.w = w; view.h = h; view.dpr = dpr;
      view.s = Math.min(w / VW, h / VH);
      view.ox = (w - VW * view.s) / 2; view.oy = (h - VH * view.s) / 2;
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      canvas.style.height = h + "px";
      ctx.setTransform(dpr * view.s, 0, 0, dpr * view.s, dpr * view.ox, dpr * view.oy);
      if (reduced || !running) draw(performance.now() / 1000);
    }
    var running = false, raf = 0, last = 0, onScreen = true;
    var accumulator = 0, lastDraw = 0;
    function frame(now) {
      if (!running) return;
      raf = requestAnimationFrame(frame);
      if (now - lastDraw < 15.5) return; /* ~60 FPS cap */
      var frameMs = now - lastDraw; lastDraw = now;
      /* auto quality: drop particle density if frames run slow, recover when fast */
      if (frameMs > 34 && quality.level > 0) { if (++quality.slowFrames > 45) { quality.level--; quality.slowFrames = 0; } }
      else if (frameMs < 19 && quality.level < 2) { if (++quality.slowFrames > 240) { quality.level++; quality.slowFrames = 0; } }
      else quality.slowFrames = Math.max(0, quality.slowFrames - 1);
      quality.fps = Math.round(1000 / Math.max(1, frameMs));
      /* fixed-timestep physics (120 Hz substeps, max 6) — no tunneling */
      var dt = Math.min(0.05, (now - last) / 1000 || 0.016);
      last = now;
      accumulator = Math.min(0.05, accumulator + dt);
      var h = 1 / 120, steps = 0;
      while (accumulator >= h && steps < 6) { step(h); accumulator -= h; steps++; }
      if (steps === 6) accumulator = 0;
      if (fp.active) { updatePrompt(); updateWorldHud(); }
      draw(now / 1000);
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
    var fsBtn = host.querySelector(".nexus-facility-fs");
    if (fsBtn) fsBtn.addEventListener("click", function () {
      var stage = host.querySelector(".nexus-facility-stage") || host;
      var req = stage.requestFullscreen || stage.webkitRequestFullscreen;
      if (!req) { /* iOS Safari: no element fullscreen — degrade gracefully */
        fsBtn.textContent = "⛶ Fullscreen unavailable here";
        fsBtn.title = "Fullscreen is not available in this browser — the facility still works inline.";
        if (stage.scrollIntoView) stage.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "center" });
        return;
      }
      try {
        var pr = req.call(stage);
        if (pr && pr.catch) pr.catch(function () { fsBtn.textContent = "⛶ Fullscreen unavailable here"; });
      } catch (e) { fsBtn.textContent = "⛶ Fullscreen unavailable here"; }
    });
    document.addEventListener("fullscreenchange", function () { setTimeout(resize, 60); });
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
      if (/who are you|your name/.test(q)) return "I'm " + p.name + ", " + p.role.split("·")[0].trim().toLowerCase() + " here at the NEXUS Facility.";
      if (/weather|rain|sunny|cold|hot/.test(q)) return "The facility sky follows your local time in Auto mode — try the Background picker up top if you fancy Space or the Beach instead.";
      if (/holiday|christmas|halloween|firework|easter|valentine|thanksgiving|patrick|pi day/.test(q)) {
        var hol = effHoliday();
        return hol ? "We're celebrating " + HOLIDAYS[hol] + " on campus right now — the decorations are my favourite part."
          : "No holiday on campus today, but you can preview any of them with the Holiday picker up top. Christmas has a snowball fight!";
      }
      if (/thank/.test(q)) return "Anytime! That's what neighbours are for.";
      var zones = { search: "Search is the blue building on the far left — click it and start typing.", mega: "Mega is the tall purple one near the left. Big launches live there.", ultra: "Ultra is our design studio, third from the left.", ai: "Nexus AI is the big building in the middle — Maya's domain. Click it to chat.", tools: "Tools is just right of the main building. Sam keeps it stocked.", galaxy: "Galaxy is the deep-blue tower — Nova and her telescope.", city: "City is the teal building. June plans every street.", racing: "Racing is the red building — Leo will happily talk lap times.", media: "Media is on the far right. Kai makes everything sound good." };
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
      return "You are " + p.name + ", " + p.role + " at the NEXUS Facility, a friendly campus with buildings: " +
        "Search, Mega, Ultra, Nexus AI (the big one in the middle), Tools, Galaxy, City, Racing and Media. " +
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
        choiceEl.hidden = false;
        /* anchor near the person, clamped fully inside the stage */
        var stage = host.querySelector(".nexus-facility-stage");
        var sw = stage ? stage.clientWidth : VW, sh = stage ? stage.clientHeight : VH;
        var cw = choiceEl.offsetWidth || 260, chh = choiceEl.offsetHeight || 130;
        var px = view.ox + p.x * view.s, py = view.oy + (p.lane - 46) * view.s;
        choiceEl.style.left = clamp(px, cw / 2 + 4, Math.max(cw / 2 + 4, sw - cw / 2 - 4)) + "px";
        choiceEl.style.top = clamp(py, chh + 10, Math.max(chh + 10, sh - 6)) + "px";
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
      fp.keys = {}; fp.joyX = 0; fp.joyY = 0; fp.turnBtn = 0; fp.moving = false; fp.dragging = false; fp.dragId = null;
      fp.mode = "walk"; fp.car = null; fp.computer = false; fp.sitting = null; fp.swimming = false; fp.prompt = null;
      fp.doorAnim = 0; fp.pendingZone = null; fp.interiorZone = null;
      space.phase = "pad"; space.body = "earth"; space.target = null; space.fuel = 100; space.alt = 0; space.speed = 0;
      fp.questFlags = loadQuestFlags();
      p.talking = false;
      hover = null; hoverPerson = null;
      if (fpHud) {
        fpHudName.textContent = "👁️ You are " + p.name;
        fpHudRole.textContent = p.role + " — E: car/drone/door/rocket · 🗺️ fast travel · 🎯 quests";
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
      resize(); updateRunning();
      if (typeof updateWorldHud === "function") updateWorldHud(true);
      draw(performance.now() / 1000);
    }

    function exitFirstPerson() {
      if (!fp.active) return;
      if (fp.computer) closeComputer();
      if (fp.mode === "car" && fp.car) { fp.x = fp.car.x + 34; fp.z = fp.car.z + 18; }
      if (fp.mode === "drone") { fp.x = drone.x + 34; fp.z = drone.z + 18; }
      if (fp.mode === "interior" && fp.interiorZone) { fp.x = fp.returnX; fp.z = fp.returnZ; }
      if (fp.mode === "space") { fp.x = rocketPad.x + 44; fp.z = rocketPad.z + 16; }
      if (fp.mode === "track") { fp.x = 1020; fp.z = 96; }
      if (typeof resetWorldState === "function") resetWorldState();
      fp.mode = "walk"; fp.car = null; fp.sitting = null; fp.swimming = false;
      var p = fp.person;
      if (p) { /* hand the body back where you left it */
        p.x = clamp(fp.x, 24, VW - 24);
        p.z = fp.z; p.targetZ = fp.z;
        p.lane = clamp(306 + (fp.z - 95) / 3, 306, 320);
        p.target = randDoor(); p.pause = 0.4; p.talking = false;
      }
      fp.active = false; fp.person = null;
      fp.keys = {}; fp.joyX = 0; fp.joyY = 0; fp.turnBtn = 0; fp.moving = false; fp.dragging = false; fp.dragId = null;
      if (host.dataset) delete host.dataset.fpMode;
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
      resize(); updateRunning();
      redrawStatic(); /* back to the normal facility view, exactly as before */
    }

    function fpClearKeys() { fp.keys = {}; fp.turnBtn = 0; }
    function fpKeyDown(ev) {
      if (!fp.active) return;
      if (ev.ctrlKey || ev.metaKey || ev.altKey) return; /* never hijack browser/OS shortcuts */
      var tag = ev.target && ev.target.tagName;
      if (ev.target && (ev.target.isContentEditable ||
          (ev.target.closest && ev.target.closest("[contenteditable]")))) return;
      if (ev.key === "Escape") {
        ev.preventDefault();
        if (fp.computer) closeComputer();
        else if (!host.querySelector(".nfp-map").hidden || !host.querySelector(".nfp-quests").hidden) { host.querySelector(".nfp-map").hidden = true; host.querySelector(".nfp-quests").hidden = true; }
        else if (fp.mode === "interior") exitBuilding();
        else if (fp.mode === "track") exitTrack();
        else if (fp.mode === "car" || fp.mode === "drone") exitVehicle();
        else exitFirstPerson();
        return;
      }
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      var k = String(ev.key || "").toLowerCase();
      if (k.indexOf("arrow") === 0 || k === " ") ev.preventDefault();
      if (ev.repeat) { fp.keys[k] = true; return; }
      if (k === "e") { interact(); return; }
      if (k === "u") { useHeld(); return; }
      if (k === "f" && fp.mode === "car" && fp.car) { fp.car.lights = !fp.car.lights; updateWorldHud(); return; }
      if (k === "h" && fp.mode === "car") { honk(); return; }
      if (k === "c" && fp.mode === "car") { cycleCarCamera(); return; }
      if (k === "m") { togglePanel(".nfp-map"); return; }
      if (fp.mode === "track") {
        if (k === "c") { cycleTrackCam(); return; }
        if (k === "j") { joinRace(); return; }
        if (k === " " && track.phase !== "racing" && track.phase !== "countdown") { startRace(); return; }
        if (k === "e" && track.playerDriving) { track.playerDriving = false; toast("👀 Spectating — E again / Exit Track to leave"); updateWorldHud(true); return; }
      }
      if (fp.mode === "space") {
        if (k === "1") travelTo("moon");
        else if (k === "2") travelTo("mars");
        else if (k === "l") landSpace();
        else if (k === "r") returnEarth();
        else if (k === "t") toggleSurface();
        else if (k === " " && space.phase === "pad") launchRocket();
      }
      fp.keys[k] = true;
    }
    function fpKeyUp(ev) {
      fp.keys[String(ev.key || "").toLowerCase()] = false;
    }
    function fpPointerDown(ev) {
      if (!fp.active || fp.dragging) return;
      fp.dragging = true; fp.dragId = ev.pointerId; fp.dragX = ev.clientX; fp.dragY = ev.clientY;
      canvas.style.cursor = "grabbing";
      try { canvas.setPointerCapture(ev.pointerId); } catch (e) {}
    }
    function fpPointerMove(ev) {
      if (!fp.active || !fp.dragging || ev.pointerId !== fp.dragId) return;
      var dAng = (ev.clientX - fp.dragX) * 0.0052;
      if (fp.mode === "interior") fp.iangle += dAng;
      else if (fp.mode === "drone") drone.angle += dAng;
      else if (fp.mode === "car" || fp.mode === "track") fp.camYaw = clamp(fp.camYaw + dAng, -1.2, 1.2);
      else if (fp.mode === "space" && space.phase === "landed") space.sangle += dAng;
      else fp.angle += dAng;
      fp.pitch = clamp(fp.pitch - (ev.clientY - fp.dragY) * 0.32, -58, 58);
      fp.dragX = ev.clientX; fp.dragY = ev.clientY;
      if (!running) draw(performance.now() / 1000);
    }
    function fpPointerUp(ev) {
      if (ev && fp.dragId !== null && ev.pointerId !== fp.dragId) return;
      fp.dragging = false; fp.dragId = null;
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
      if (fp.computer) return;
      if (fp.doorAnim > 0) {
        fp.doorAnim -= dt;
        if (fp.doorAnim <= 0 && fp.pendingZone) { var z = fp.pendingZone; fp.pendingZone = null; enterBuilding(z); }
        return;
      }
      if (fp.mode === "car") carStep(dt);
      else if (fp.mode === "drone") droneStep(dt);
      else if (fp.mode === "interior") interiorStep(dt);
      else if (fp.mode === "space") spaceStep(dt);
      else if (fp.mode === "track") trackStep(dt);
      else walkStep(dt);
      /* drone recharges on pad; parked cars stay put */
      if (fp.mode !== "drone" && drone.alt < 0.5) drone.battery = Math.min(100, drone.battery + dt * 2.4);
    }
    function inputAxes() {
      var k = fp.keys;
      var fwd = clamp(-fp.joyY, -1, 1), side = clamp(fp.joyX, -1, 1);
      if (k.w || k.arrowup) fwd += 1;
      if (k.s || k.arrowdown) fwd -= 1;
      if (k.a || k.arrowleft) side -= 1;
      if (k.d || k.arrowright) side += 1;
      return { fwd: clamp(fwd, -1, 1), side: clamp(side, -1, 1), shift: !!k.shift };
    }
    function walkStep(dt) {
      var k = fp.keys, ax = inputAxes();
      var turn = clamp(fp.joyX + fp.turnBtn, -1.4, 1.4);
      if (k.a || k.arrowleft || k.q) turn -= 1;
      if (k.d || k.arrowright) turn += 1;
      /* joystick sideways turns while walking (original feel) */
      fp.angle += clamp(turn, -1.5, 1.5) * 1.85 * dt;
      var move = ax.fwd;
      fp.moving = Math.abs(move) > 0.08;
      if (fp.moving) {
        var speed = (move > 0 ? 72 : 46) * (k.shift ? 1.6 : 1) * (0.75 + fp.energy / 400);
        var nx = clamp(fp.x + Math.cos(fp.angle) * move * speed * dt, 18, VW - 18);
        var nz = clamp(fp.z + Math.sin(fp.angle) * move * speed * dt, 10, 305);
        /* building walls: doors are the gap */
        ZONES.forEach(function (z) {
          if (nz < 42 && nx > z.x - 8 && nx < z.x + z.w + 8 && Math.abs(nx - z.doorX) > 19) nz = 42;
        });
        var colliders = trees.map(function (tx) { return { x: tx, z: 48, r: 15 }; })
          .concat(parkedCars.map(function (c) { return { x: c.x, z: c.z, r: 27 }; }))
          .concat([{ x: rocketPad.x, z: rocketPad.z, r: 34 }]);
        colliders.forEach(function (c) {
          var dx = nx - c.x, dz = nz - c.z, d2 = dx * dx + dz * dz;
          if (d2 < c.r * c.r && d2 > 0.01) { var d = Math.sqrt(d2); nx = c.x + dx / d * c.r; nz = c.z + dz / d * c.r; }
        });
        people.forEach(function (p) {
          if (p === fp.person) return;
          var dx = nx - p.x, dz = nz - p.z, d2 = dx * dx + dz * dz;
          if (d2 < 169 && d2 > 0.01) { var d = Math.sqrt(d2); nx = p.x + dx / d * 13; nz = p.z + dz / d * 13; }
        });
        fp.x = clamp(nx, 18, VW - 18); fp.z = clamp(nz, 10, 305);
        if (!reduced) fp.bobPhase += dt * (move > 0 ? 7.2 : 5.4) * (k.shift ? 1.35 : 1);
      }
      if (fp.person) { fp.person.x = fp.x; fp.person.z = fp.z; }
      greetStep();
    }
    function greetStep() {
      var now = performance.now();
      people.forEach(function (p) {
        if (p === fp.person || now < p.greetCdUntil) return;
        var dx = p.x - fp.x, dz = p.z - fp.z;
        if (dx * dx + dz * dz > 58 * 58) return;
        p.greetCdUntil = now + 14000;
        p.pause = Math.max(p.pause, 1.9);
        var me = fp.person ? fp.person.first : "friend";
        var lines = ["Hi, " + me + "! 👋", "Hey " + me + " — I'm " + routineFor(p).toLowerCase() + ".",
          me + "! Cars are in parking, drone pad is east, rocket is west 🚀",
          p.char.lines[p.lineIdx % p.char.lines.length]];
        p.lineIdx++;
        p.fpBubble = lines[Math.floor(Math.random() * lines.length)];
        p.fpBubbleUntil = now + 3400;
      });
    }
    function routineFor(p) {
      var h = new Date().getHours();
      if (h < 7) return "On night rounds";
      if (h < 9) return "Starting the day · coffee run";
      if (h < 12) return "Working · " + p.role.split("·")[0].trim();
      if (h < 14) return "Lunch break · café";
      if (h < 17) return "Working · " + p.role.split("·")[0].trim();
      if (h < 19) return "Gym / pool time";
      return "Winding down";
    }

    function fpProject(wx, wz, wy, clampFwd) {
      var dx = wx - cam.x, dz = wz - cam.z;
      var ca = Math.cos(cam.angle), sa = Math.sin(cam.angle);
      var fwd = dx * ca + dz * sa;
      var right = -dx * sa + dz * ca;
      if (!clampFwd && fwd < 9) return null;
      var scale = FP_FOCAL / (clampFwd ? Math.max(16, fwd) : fwd);
      return {
        x: VW / 2 + right * scale,
        y: fp.horizon + (cam.eye - (wy || 0)) * scale,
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
      setCam();
      if (fp.mode === "interior") { drawInterior(t); return; }
      if (fp.mode === "track") { drawTrack(t); return; }
      if (fp.mode === "space" && space.phase !== "pad" && space.phase !== "countdown") { drawSpace(t); return; }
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
      drawGroundPads(t, lit); /* first-person only: uses fpProject/camera */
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
        if (cam.x < z.x) fpPoly([bl, tl, tl2, fpProject(z.x, -26, 0, true)], shade(z.c, -0.2));
        if (cam.x > z.x + z.w) fpPoly([br, fpProject(z.x + z.w, -26, 0, true), tr2, tr], shade(z.c, -0.2));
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
            ctx.fillText("NEXUS", sign.x, sign.y);
            ctx.font = "600 " + clamp(6.5 * sign.scale, 10, 24) + "px system-ui, Arial, sans-serif";
            ctx.fillText("Nexus AI", sign.x, sign.y + clamp(8 * sign.scale, 13, 30));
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

      drawVehicles(t, lit);
      drawWeatherFx(t);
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
          if (weatherState.kind === "rain" || weatherState.kind === "storm") {
            ctx.fillStyle = p.color;
            ctx.beginPath(); ctx.arc(proj.x, proj.y - 34 * s - bob, 13 * s, Math.PI, 0); ctx.fill();
            ctx.strokeStyle = "#26303c"; ctx.lineWidth = Math.max(1.5, s * 0.7);
            ctx.beginPath(); ctx.moveTo(proj.x, proj.y - 34 * s - bob); ctx.lineTo(proj.x, proj.y - 20 * s - bob); ctx.stroke();
          }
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
            ctx.fillText(p.name + " · " + routineFor(p), proj.x, headTop - 9);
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
      ctx.fillStyle = "#ffe9a8";
      ZONES.forEach(function (z) { ctx.fillRect(mx + 6 + z.doorX / VW * (mw - 12) - 1.5, my + 15, 3, 4); });
      ctx.strokeStyle = "rgba(255,255,255,.35)"; ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(mx + 6, my + 14 + 172 / 230 * (mh - 20));
      ctx.lineTo(mx + mw - 6, my + 14 + 172 / 230 * (mh - 20));
      ctx.stroke();
      people.forEach(function (p) {
        if (p === fp.person) return;
        circle(mx + 6 + p.x / VW * (mw - 12), my + 14 + clamp(p.z, 0, 310) / 310 * (mh - 20), 2.4, p.color);
      });
      ctx.font = "9px system-ui, Arial, sans-serif"; ctx.textAlign = "center";
      parkedCars.forEach(function (c) { ctx.fillText("🚗", mx + 6 + c.x / VW * (mw - 12), my + 17 + c.z / 310 * (mh - 20)); });
      ctx.fillText("🛸", mx + 6 + drone.x / VW * (mw - 12), my + 17 + drone.z / 310 * (mh - 20));
      ctx.fillText("🚀", mx + 6 + rocketPad.x / VW * (mw - 12), my + 17 + rocketPad.z / 310 * (mh - 20));
      var wp = worldPos();
      var px = mx + 6 + wp.x / VW * (mw - 12);
      var py = my + 14 + clamp(wp.z, 0, 310) / 310 * (mh - 20);
      ctx.fillStyle = "#ffd94d";
      ctx.beginPath();
      ctx.moveTo(px + Math.cos(cam.angle) * 8, py + Math.sin(cam.angle) * 8);
      ctx.lineTo(px + Math.cos(cam.angle + 2.5) * 5.5, py + Math.sin(cam.angle + 2.5) * 5.5);
      ctx.lineTo(px + Math.cos(cam.angle - 2.5) * 5.5, py + Math.sin(cam.angle - 2.5) * 5.5);
      ctx.closePath(); ctx.fill();

      if (fp.mode === "walk") { /* your body: shirt + hands */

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

      }
      if (fp.mode === "car" && fp.camMode === "hood") drawCarCockpit(t);
      if (fp.mode === "drone") drawDroneOverlay(t);
      if (fp.doorAnim > 0) drawDoorTransition(t);
      /* vignette + centre dot */
      var vg = ctx.createRadialGradient(VW / 2, VH / 2, VH * 0.42, VW / 2, VH / 2, VW * 0.62);
      vg.addColorStop(0, "rgba(0,0,0,0)");
      vg.addColorStop(1, "rgba(0,0,0,.42)");
      ctx.fillStyle = vg; ctx.fillRect(0, 0, VW, VH);
      circle(VW / 2, VH / 2, 2.4, "rgba(255,255,255,.55)");
    }

    /* ================= Interactive World: vehicles, drone, interiors,
       space, weather, house, sim-life =================
       Stability rules: guarded/idempotent transitions, fixed-step physics
       (frame loop), iterative collision resolve, clamped cameras,
       respawn/reset, FPS cap + auto quality scale. */
    var promptEl = host.querySelector(".nfp-prompt");
    var dashEl = host.querySelector(".nfp-dash"), pedalsEl = host.querySelector(".nfp-pedals");
    var droneEl = host.querySelector(".nfp-drone"), spaceEl = host.querySelector(".nfp-space");
    var invEl = host.querySelector(".nfp-inventory"), toastEl = host.querySelector(".nfp-toast");
    var computerEl = host.querySelector(".nfp-computer");
    var hudRefs = {
      speed: dashEl ? dashEl.querySelector(".nfp-speed b") : null,
      dashInfo: dashEl ? dashEl.querySelector(".nfp-dash-info") : null,
      droneInfo: droneEl ? droneEl.querySelector(".nfp-drone-info") : null,
      spaceInfo: spaceEl ? spaceEl.querySelector(".nfp-space-info") : null,
      spaceBtns: spaceEl ? Array.prototype.slice.call(spaceEl.querySelectorAll("[data-act]")) : [],
      hint: host.querySelector(".nfp-hint")
    };
    var lastHudAt = 0, lastHudMode = "";
    var transitionLock = 0, toastTimer = 0;
    var quality = { level: 2, fps: 60, slowFrames: 0 }; /* 2 high,1 med,0 low */
    var house = { x: 880, z: 272, doorX: 880, label: "🏠 Your House", id: "house", c: "#7a4a8a", roof: "#54335f" };
    var sim = { energy: 82, hunger: 76, fun: 70, social: 64, coins: 120, friendship: {}, job: null, shiftUntil: 0, eventAt: 0 };
    (function loadSim() {
      var raw;
      try { raw = JSON.parse(localStorage.getItem("nexus2-facility-sim") || "{}"); } catch (e) { return; }
      if (!raw || typeof raw !== "object" || Array.isArray(raw)) return;
      ["energy", "hunger", "fun", "social"].forEach(function (k) {
        if (typeof raw[k] === "number" && isFinite(raw[k])) sim[k] = clamp(raw[k], 0, 100);
      });
      if (typeof raw.coins === "number" && isFinite(raw.coins)) sim.coins = clamp(Math.round(raw.coins), 0, 1000000);
      if (raw.friendship && typeof raw.friendship === "object" && !Array.isArray(raw.friendship)) {
        Object.keys(raw.friendship).slice(0, 64).forEach(function (k) {
          var v = raw.friendship[k];
          if (typeof v === "number" && isFinite(v)) sim.friendship[String(k).slice(0, 80)] = clamp(v, 0, 100000);
        });
      }
      if (typeof raw.job === "string") sim.job = raw.job.slice(0, 80);
      /* persisted timers are Date.now() epoch ms; legacy performance.now()
         values are tiny by comparison and must be discarded, not honoured */
      var nowMs = Date.now();
      if (typeof raw.shiftUntil === "number" && raw.shiftUntil > 1e12 && raw.shiftUntil < nowMs + 60000) sim.shiftUntil = raw.shiftUntil;
      if (typeof raw.eventAt === "number" && raw.eventAt > 1e12 && raw.eventAt < nowMs + 600000) sim.eventAt = raw.eventAt;
    })();
    var furniture = { sofa: true, table: true, lamp: true, plant: false, tv: false, rug: true, bookshelf: false, bed: true };
    (function loadFurniture() {
      var raw;
      try { raw = JSON.parse(localStorage.getItem("nexus2-facility-house") || "{}"); } catch (e) { return; }
      if (!raw || typeof raw !== "object" || Array.isArray(raw)) return;
      Object.keys(furniture).forEach(function (k) { if (typeof raw[k] === "boolean") furniture[k] = raw[k]; });
    })();
    function loadQuestFlags() {
      var raw, out = {};
      try { raw = JSON.parse(localStorage.getItem("nexus2-facility-quests") || "{}"); } catch (e) { return out; }
      if (!raw || typeof raw !== "object" || Array.isArray(raw)) return out;
      QUESTS.forEach(function (q) { if (raw[q[0]] === true) out[q[0]] = true; });
      return out;
    }
    var visitor = null; /* {person, stage: knock|enter|sit|chat|leave, until, x,z} */
    var weatherState = { kind: "clear", snowDepth: 0, wet: 0, wind: 0, footprints: [], tracks: [], puddles: [] };
    for (var pi2 = 0; pi2 < 26; pi2++) weatherState.puddles.push({ x: 40 + Math.random() * 1120, z: 60 + Math.random() * 230, r: 8 + Math.random() * 20, phase: Math.random() * 6.28 });
    var QUESTS = [
      ["enterBuilding", "🏢 Enter a facility building"], ["useComputer", "🖥️ Use an interior computer"],
      ["driveCar", "🚗 Drive a facility car"], ["flyDrone", "🛸 Fly the drone"],
      ["launchRocket", "🚀 Launch the rocket"], ["visitMoon", "🌕 Land on the Moon"],
      ["visitMars", "🔴 Land on Mars"], ["workShift", "💼 Work a facility shift"],
      ["hostVisit", "🏠 Host an NPC at your house"], ["decorate", "🛋️ Decorate your house"],
      ["makeFriend", "💛 Reach 30 friendship with someone"], ["weatherMaster", "🌦️ Experience rain or snow"]
    ];
    function saveSim() { try { localStorage.setItem("nexus2-facility-sim", JSON.stringify(sim)); } catch (e) {} }
    function toast(msg, ms) {
      if (!toastEl) return;
      toastEl.textContent = msg; toastEl.hidden = false;
      clearTimeout(toastTimer); toastTimer = setTimeout(function () { toastEl.hidden = true; }, ms || 3400);
    }
    function questDone(id) {
      if (fp.questFlags[id]) return;
      fp.questFlags[id] = true;
      try { localStorage.setItem("nexus2-facility-quests", JSON.stringify(fp.questFlags)); } catch (e) {}
      var q = QUESTS.filter(function (x) { return x[0] === id; })[0];
      sim.coins += 25; saveSim();
      toast("🎯 Quest complete: " + (q ? q[1] : id) + "  ·  +25 coins (free sim coins)");
      renderQuests();
    }
    function guardTransition() {
      var now = performance.now();
      if (now < transitionLock) return false;
      transitionLock = now + 260; return true;
    }
    function effWeather() {
      if (weatherChoice !== "auto") return weatherChoice;
      var hol = effHoliday();
      if (hol === "christmas" || bgChoice === "snow") return "snow";
      var daySeed = Math.floor(Date.now() / 86400000) % 7;
      return ["clear", "clear", "rain", "clear", "fog", "wind", "clear"][daySeed];
    }
    function worldPos() {
      if (fp.mode === "car" && fp.car) return { x: fp.car.x, z: fp.car.z };
      if (fp.mode === "drone") return { x: drone.x, z: drone.z };
      if (fp.mode === "interior") return { x: fp.returnX, z: fp.returnZ };
      if (fp.mode === "space") return { x: rocketPad.x, z: rocketPad.z };
      return { x: fp.x, z: fp.z };
    }
    function setCam() {
      if (fp.mode === "car" && fp.car) {
        var c = fp.car;
        if (fp.camMode === "orbit") {
          var oa = c.angle + Math.PI + fp.camYaw * 2.2;
          cam.x = c.x + Math.cos(oa) * 82; cam.z = c.z + Math.sin(oa) * 82;
          cam.angle = Math.atan2(c.z - cam.z, c.x - cam.x); cam.eye = 46;
        } else if (fp.camMode === "hood") {
          cam.x = c.x + Math.cos(c.angle) * 14; cam.z = c.z + Math.sin(c.angle) * 14;
          cam.angle = c.angle + fp.camYaw; cam.eye = 27;
        } else { /* chase: behind + above the car, looking forward — never top-down */
          cam.x = c.x - Math.cos(c.angle) * 66; cam.z = c.z - Math.sin(c.angle) * 66;
          cam.angle = c.angle + fp.camYaw * 0.35; cam.eye = 39;
        }
        fp.chase = fp.camMode === "chase";
      } else if (fp.mode === "drone") {
        cam.x = drone.x; cam.z = drone.z; cam.angle = drone.angle; cam.eye = 24 + drone.alt;
      } else if (fp.mode === "interior") {
        cam.x = clamp(fp.ix, -238, 238); cam.z = clamp(fp.iz, -18, 292); cam.angle = fp.iangle;
        cam.eye = fp.sitting ? 17 : 24;
      } else if (fp.mode === "space" && space.phase === "landed") {
        cam.x = space.sx; cam.z = space.sz; cam.angle = space.sangle;
        cam.eye = space.surface === "rover" ? 31 : 24;
      } else if (fp.mode === "space") {
        cam.x = rocketPad.x; cam.z = rocketPad.z + 30; cam.angle = -Math.PI / 2; cam.eye = 34;
      } else {
        cam.x = clamp(fp.x, 14, VW - 14); cam.z = clamp(fp.z, 8, 308); cam.angle = fp.angle; cam.eye = 24;
      }
      fp.horizon = 186 + fp.pitch + ((fp.moving && !reduced && (fp.mode === "walk" || fp.mode === "interior")) ? Math.sin(fp.bobPhase * 2) * 3.2 : 0);
    }
    /* Clear every transient world state so respawn / fast-travel / exit
       can never leave a door animation, pending zone, vehicle, computer
       or track session running underneath the new position. */
    function resetWorldState() {
      if (fp.computer) closeComputer();
      fp.computer = false; if (computerEl) computerEl.hidden = true;
      if (fp.car) { fp.car.vx = 0; fp.car.vz = 0; fp.car.speed = 0; }
      fp.car = null; fp.sitting = null; fp.swimming = false;
      fp.doorAnim = 0; fp.pendingZone = null; fp.interiorZone = null; fp.floor = 1;
      fp.keys = {}; touchState = {}; fp.joyX = 0; fp.joyY = 0; fp.turnBtn = 0;
      fp.moving = false; fp.dragging = false; fp.dragId = null; fp.prompt = null; fp.pitch = 0;
      resetJoystick();
      visitor = null;
      if (typeof track !== "undefined" && track) track.playerDriving = false;
      space.phase = "pad"; space.body = "earth"; space.target = null; space.fuel = 100; space.alt = 0; space.speed = 0;
      drone.x = drone.homeX; drone.z = drone.homeZ; drone.alt = 0; drone.vx = 0; drone.vz = 0; drone.valt = 0;
      host.querySelectorAll(".nfp-map,.nfp-quests,.nfp-decorate").forEach(function (x) { x.hidden = true; });
    }
    function respawn() {
      if (!guardTransition()) return;
      resetWorldState();
      drone.battery = 100;
      fp.mode = "walk";
      fp.x = ZONES[3].doorX; fp.z = 110; fp.angle = -Math.PI / 2;
      toast("↺ Respawned at Nexus AI building — world reset, no glitch.");
      updatePrompt(); updateWorldHud(true);
    }
    /* ---- prompts / interact ---- */
    function dist2(ax, az, bx, bz) { var dx = ax - bx, dz = az - bz; return dx * dx + dz * dz; }
    function computePrompt() {
      if (!fp.active || fp.computer) return null;
      if (fp.mode === "car") return { label: "E · Exit " + fp.car.model, action: "exitVehicle" };
      if (fp.mode === "drone") return drone.alt < 2
        ? { label: "E · Exit drone", action: "exitVehicle" }
        : { label: "E · Land drone", action: "landDrone" };
      if (fp.mode === "space") {
        if (space.phase === "pad") return { label: "🚀 SPACE / tap Launch — go to space!", action: "launch" };
        if (space.phase === "orbit" && space.body !== "earth") return { label: "L · Land on " + space.body, action: "land" };
        if (space.phase === "orbit") return { label: "1 Moon · 2 Mars · R return", action: "moon" };
        if (space.phase === "landed") return { label: "T · " + (space.surface === "rover" ? "Spacewalk" : "Enter rover") + " · R return", action: "surfaceToggle" };
        return null;
      }
      if (fp.mode === "track") return track.playerDriving
        ? { label: "E · Spectate · C camera", action: "trackSpectate" }
        : { label: "🏎️ Join Race (J) · 🚦 Start (Space) · E Exit Track", action: "enterTrackExit" };
      if (fp.mode === "interior") return interiorPrompt();
      var cands = [];
      parkedCars.forEach(function (c) { cands.push({ d: dist2(fp.x, fp.z, c.x, c.z), label: "E · Enter " + c.model + " 🚗", action: "enterCar", car: c }); });
      cands.push({ d: dist2(fp.x, fp.z, drone.x, drone.z), label: "E · Enter drone 🛸", action: "enterDrone" });
      cands.push({ d: dist2(fp.x, fp.z, rocketPad.x, rocketPad.z), label: "E · Enter rocket 🚀 GO TO SPACE", action: "enterRocket" });
      cands.push({ d: dist2(fp.x, fp.z, house.doorX, 238), label: "E · Open your house door 🏠", action: "enterHouse" });
      cands.push({ d: dist2(fp.x, fp.z, 1020, 96), label: "E · Enter Grand Circuit racetrack 🏁", action: "enterTrack" });
      ZONES.forEach(function (z) { cands.push({ d: dist2(fp.x, fp.z, z.doorX, 34), label: "E · Open door — enter " + z.label.replace(/^\S+\s/, "") + " 🏢", action: "enterBuilding", zone: z }); });
      cands.sort(function (a, b) { return a.d - b.d; });
      return cands[0] && cands[0].d < 58 * 58 ? cands[0] : null;
    }
    function updatePrompt() {
      fp.prompt = computePrompt();
      if (!promptEl) return;
      var label = fp.prompt ? fp.prompt.label : "";
      if (promptEl._lastLabel !== label) {
        promptEl._lastLabel = label;
        promptEl.textContent = label;
        promptEl.hidden = !label;
      }
    }
    function setHudText(el, text) {
      if (el && el._lastText !== text) { el._lastText = text; el.textContent = text; }
    }
    function interact() {
      if (!fp.active || fp.computer) return;
      updatePrompt();
      var p = fp.prompt;
      if (!p) { toast("Walk to a 🚗 car, 🛸 drone, 🚪 door, 🏠 house or 🚀 rocket, then press E."); return; }
      doAction(p.action, p);
    }
    function doAction(action, p) {
      p = p || {};
      if (action === "enterCar") enterCar(p.car);
      else if (action === "enterDrone") enterDrone();
      else if (action === "enterRocket") enterRocket();
      else if (action === "enterHouse") openDoor(house);
      else if (action === "enterTrack") enterTrack();
      else if (action === "enterBuilding") openDoor(p.zone);
      else if (action === "exitVehicle") exitVehicle();
      else if (action === "landDrone") landDrone();
      else if (action === "lights" && fp.car) { fp.car.lights = !fp.car.lights; updateWorldHud(); }
      else if (action === "horn") honk();
      else if (action === "camera") cycleCarCamera();
      else if (action === "launch") launchRocket();
      else if (action === "moon") travelTo("moon");
      else if (action === "mars") travelTo("mars");
      else if (action === "land") landSpace();
      else if (action === "returnEarth") returnEarth();
      else if (action === "surfaceToggle") toggleSurface();
      else if (action === "refuel") { space.fuel = 100; toast("⛽ Refuelled (simulation)."); }
      else if (action === "interiorObject") interiorInteract(p.obj);
      else if (action === "trackSpectate") { track.playerDriving = false; toast("👀 Spectating AI racers"); }
      else if (action === "enterTrackExit") exitTrack();
      updatePrompt(); updateWorldHud();
    }
    function enterCar(car) {
      if (fp.mode !== "walk" || !car || !guardTransition()) return;
      fp.mode = "car"; fp.car = car; fp.camYaw = 0; fp.camMode = "chase"; fp.chase = true;
      if (resolveScene().lit) car.lights = true;
      toast("🚗 " + car.model + " — WASD drive · Shift drift · F lights · H horn · C camera · E exit");
      questDone("driveCar"); sim.fun = Math.min(100, sim.fun + 6); saveSim();
    }
    function enterDrone() {
      if (fp.mode !== "walk" || !guardTransition()) return;
      if (drone.battery < 8) { toast("🛸 Drone battery low — wait on pad to recharge."); return; }
      fp.mode = "drone";
      toast("🛸 Drone — WASD fly · Space up · Shift down · drag turn · E land/exit");
      questDone("flyDrone"); sim.fun = Math.min(100, sim.fun + 6); saveSim();
    }
    function exitVehicle() {
      if (!guardTransition()) return;
      if (fp.mode === "car" && fp.car) {
        if (Math.abs(fp.car.speed) > 42) { toast("🛑 Slow down before exiting."); transitionLock = 0; return; }
        fp.x = clamp(fp.car.x + 36, 18, VW - 18); fp.z = clamp(fp.car.z + 20, 10, 305);
        fp.car.vx = 0; fp.car.vz = 0; fp.car.speed = 0; fp.car = null; fp.mode = "walk";
      } else if (fp.mode === "drone") {
        if (drone.alt >= 2) { landDrone(); return; }
        fp.x = clamp(drone.x + 36, 18, VW - 18); fp.z = clamp(drone.z + 20, 10, 305); fp.mode = "walk";
      }
      fp.keys = {}; touchState = {};
    }
    function landDrone() {
      if (fp.mode !== "drone") return;
      drone.valt = -16; toast("🛬 Landing drone…");
    }
    function openDoor(zone) {
      if (fp.mode !== "walk" || !zone || !guardTransition()) return;
      fp.pendingZone = zone; fp.doorAnim = reduced ? 0.05 : 0.55;
      toast("🚪 Opening " + zone.label.replace(/^\S+\s/, "") + " door…");
    }
    function enterBuilding(zone) {
      if (!zone) return;
      fp.mode = "interior"; fp.interiorZone = zone; fp.floor = 1;
      fp.returnX = zone.id === "house" ? house.doorX : zone.doorX;
      fp.returnZ = zone.id === "house" ? 226 : 58;
      fp.ix = 0; fp.iz = 252; fp.iangle = -Math.PI / 2; fp.sitting = null; fp.swimming = false;
      questDone("enterBuilding");
      toast(zone.id === "house" ? "🏠 Welcome home — decorate, invite NPCs, relax." :
        "🏢 Inside " + zone.label.replace(/^\S+\s/, "") + " — computers, RAM racks, elevator, gym/pool/lab upstairs.");
    }
    function exitBuilding() {
      if (fp.mode !== "interior" || !guardTransition()) return;
      if (fp.computer) closeComputer();
      fp.x = fp.returnX; fp.z = fp.returnZ; fp.angle = Math.PI / 2;
      fp.mode = "walk"; fp.sitting = null; fp.swimming = false; visitor = null;
      fp.doorAnim = 0; fp.pendingZone = null; fp.interiorZone = null;
    }
    function enterRocket() {
      if (fp.mode !== "walk" || !guardTransition()) return;
      fp.mode = "space"; space.phase = "pad"; space.body = "earth"; space.fuel = 100; space.alt = 0; space.speed = 0;
      toast("🚀 Rocket ready — SPACE / Launch. Simulation: simplified spaceflight, honest labels.");
    }
    function launchRocket() {
      if (fp.mode !== "space" || space.phase !== "pad" || !guardTransition()) return;
      space.phase = "countdown"; space.timer = 3; toast("🚀 Launch countdown… 3…2…1…");
    }
    function travelTo(dest) {
      if (fp.mode !== "space" || space.phase !== "orbit" || space.body === dest || !guardTransition()) return;
      if (space.fuel < 18) { toast("⛽ Low fuel — tap Refuel (simulation)."); return; }
      space.target = dest; space.phase = "travel"; space.progress = 0;
      toast("🌌 Travelling to " + dest + " (simulated, ~8 seconds)…");
    }
    function landSpace() {
      if (fp.mode !== "space" || space.phase !== "orbit" || space.body === "earth" || !guardTransition()) return;
      space.phase = "landing"; space.timer = 3.2; toast("🛬 Landing on " + space.body + "…");
    }
    function returnEarth() {
      if (fp.mode !== "space" || !guardTransition()) return;
      if (space.phase === "landed" || (space.phase === "orbit" && space.body !== "earth")) {
        space.phase = "travel"; space.target = "earth"; space.progress = 0; toast("🌍 Returning to Earth orbit…");
      } else if (space.phase === "orbit" && space.body === "earth") {
        space.phase = "returnLanding"; space.timer = 3.4; toast("🛬 Landing back at Nexus Facility…");
      } else if (space.phase === "pad") {
        fp.mode = "walk"; fp.x = rocketPad.x + 46; fp.z = rocketPad.z + 14;
      }
    }
    function toggleSurface() {
      if (fp.mode !== "space" || space.phase !== "landed") return;
      space.surface = space.surface === "rover" ? "walk" : "rover";
      toast(space.surface === "rover" ? "🚙 In rover — WASD drive surface" : "🧑‍🚀 Spacewalk — low gravity, oxygen simulated");
      sim.fun = Math.min(100, sim.fun + 5); saveSim();
    }
    function cycleCarCamera() {
      var modes = ["chase", "hood", "orbit"];
      fp.camMode = modes[(modes.indexOf(fp.camMode) + 1) % modes.length];
      fp.chase = fp.camMode === "chase"; fp.camYaw = 0;
      toast(fp.camMode === "chase" ? "🎥 Chase camera — behind the car" : fp.camMode === "hood" ? "🎥 Hood camera" : "🎥 Orbit camera — drag to look around");
      updateWorldHud();
    }
    function honk() {
      try {
        var AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
        var ac = honk._ac || (honk._ac = new AC());
        [370, 466].forEach(function (f) {
          var o = ac.createOscillator(), g = ac.createGain();
          o.type = "triangle"; o.frequency.value = f;
          g.gain.setValueAtTime(0.12, ac.currentTime);
          g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + 0.38);
          o.connect(g); g.connect(ac.destination); o.start(); o.stop(ac.currentTime + 0.4);
        });
      } catch (e) {}
      toast("📯 Beep beep!");
    }
    /* ---- vehicle / drone / space stepping (fixed-step from frame loop) ---- */
    function resolveCircleCollisions(obj, radius, colliders) {
      for (var iter = 0; iter < 3; iter++) {
        colliders.forEach(function (c) {
          var dx = obj.x - c.x, dz = obj.z - c.z, rr = radius + c.r, d2 = dx * dx + dz * dz;
          if (d2 < rr * rr) {
            var d = Math.sqrt(d2) || 0.01, nx = dx / d, nz = dz / d;
            if (d2 < 0.01) { nx = 1; nz = 0; }
            obj.x = c.x + nx * rr; obj.z = c.z + nz * rr;
            if (obj.vx !== undefined) {
              var vn = obj.vx * nx + obj.vz * nz;
              if (vn < 0) { obj.vx -= vn * nx * 1.25; obj.vz -= vn * nz * 1.25; obj.vx *= 0.55; obj.vz *= 0.55; }
            }
          }
        });
        /* building wall soft-stop */
        if (obj.z < 40) {
          ZONES.forEach(function (z) {
            if (obj.x > z.x - 10 && obj.x < z.x + z.w + 10) { obj.z = 40; if (obj.vz < 0) obj.vz *= -0.18; }
          });
        }
        obj.x = clamp(obj.x, 24, VW - 24); obj.z = clamp(obj.z, 34, 302);
      }
    }
    function carStep(dt) {
      var car = fp.car; if (!car) { fp.mode = "walk"; return; }
      var ax = inputAxes();
      var throttle = ax.fwd + (touchState.gas ? 1 : 0) - (touchState.brake ? (car.speed > 4 ? 0 : 0.7) : 0);
      var steer = (fp.keys.a || fp.keys.arrowleft || touchState.left ? -1 : 0) +
                  (fp.keys.d || fp.keys.arrowright || touchState.right ? 1 : 0) + fp.joyX * 0.7 + fp.turnBtn;
      var wetGrip = weatherState.kind === "rain" || weatherState.kind === "storm" ? 0.82 : weatherState.kind === "snow" ? 0.68 : 1;
      simStepCar(car, { throttle: clamp(throttle, -1, 1), steer: clamp(steer, -1, 1) * wetGrip,
        brake: !!touchState.brake, handbrake: !!fp.keys.shift }, dt);
      var colliders = trees.map(function (tx) { return { x: tx, z: 48, r: 13 }; })
        .concat(parkedCars.filter(function (c) { return c !== car; }).map(function (c) { return { x: c.x, z: c.z, r: 25 }; }))
        .concat([{ x: rocketPad.x, z: rocketPad.z, r: 32 }, { x: house.x, z: house.z, r: 42 }, { x: drone.x, z: drone.z, r: 12 }])
        .concat(cars.map(function (c) { return { x: c.x, z: c.dir > 0 ? 186 : 206, r: 24 }; }));
      resolveCircleCollisions(car, 24, colliders);
      fp.moving = Math.abs(car.speed) > 3;
      if (weatherState.kind === "snow" && Math.abs(car.speed) > 8) {
        weatherState.tracks.push({ x: car.x, z: car.z, a: car.angle, life: 1 });
        if (weatherState.tracks.length > 220) weatherState.tracks.shift();
      }
      fp.x = car.x; fp.z = car.z;
      if (fp.person) { fp.person.x = car.x; fp.person.z = car.z; }
    }
    function droneStep(dt) {
      var ax = inputAxes();
      var up = (fp.keys[" "] || touchState.up ? 1 : 0) - (fp.keys.shift || touchState.down ? 1 : 0);
      if (drone.battery <= 0 && drone.alt > 0) up = -1;
      var wind = weatherState.kind === "storm" || weatherState.kind === "wind" ? Math.sin(performance.now() / 900) * 0.22 : 0;
      simStepDrone(drone, { forward: ax.fwd, strafe: ax.side + wind, up: up,
        turn: fp.turnBtn * 0.8 + (fp.keys.q ? -1 : 0) }, dt);
      fp.moving = Math.abs(ax.fwd) > 0.08 || Math.abs(ax.side) > 0.08 || up !== 0;
      fp.x = drone.x; fp.z = drone.z;
      if (fp.person) { fp.person.x = drone.x; fp.person.z = drone.z; }
    }
    function spaceStep(dt) {
      var before = space.phase;
      simStepSpace(space, dt);
      if (before === "countdown" && space.phase === "launch") { questDone("launchRocket"); toast("🚀 Liftoff! Going to space (simulation)."); }
      if (before === "travel" && space.phase === "orbit") toast("🛰️ Orbiting " + space.body + (space.body === "earth" ? " — 1 Moon · 2 Mars · R land home" : " — L to land"));
      if (before === "landing" && space.phase === "landed") {
        toast("✅ Landed on " + space.body + " — drive rover / spacewalk (T), R return");
        if (space.body === "moon") questDone("visitMoon");
        if (space.body === "mars") questDone("visitMars");
        sim.fun = 100; saveSim();
      }
      if (before === "returnLanding" && space.phase === "pad") {
        fp.mode = "walk"; fp.x = rocketPad.x + 48; fp.z = rocketPad.z + 14; fp.angle = 0;
        toast("🌍 Back at Nexus Facility. Welcome home!");
      }
      if (space.phase === "landed") {
        var ax = inputAxes(), k = fp.keys;
        var turn = fp.joyX + fp.turnBtn + (k.a || k.arrowleft ? -1 : 0) + (k.d || k.arrowright ? 1 : 0);
        space.sangle += clamp(turn, -1.4, 1.4) * (space.surface === "rover" ? 1.35 : 1.8) * dt;
        var speed = space.surface === "rover" ? 92 : 44;
        fp.moving = Math.abs(ax.fwd) > 0.08;
        if (fp.moving) {
          space.sx = clamp(space.sx + Math.cos(space.sangle) * ax.fwd * speed * dt, -250, 250);
          space.sz = clamp(space.sz + Math.sin(space.sangle) * ax.fwd * speed * dt, -90, 260);
          if (!reduced) fp.bobPhase += dt * (space.surface === "rover" ? 3 : 4.2); /* low-gravity bounce */
        }
        if (space.surface === "walk") space.oxygen = Math.max(0, space.oxygen - dt * 0.35);
        else space.oxygen = Math.min(100, space.oxygen + dt * 3);
      } else fp.moving = space.phase === "launch" || space.phase === "travel";
    }
    /* ---- interior: floors, rooms, objects ---- */
    function interiorObjects() {
      var isHouse = fp.interiorZone && fp.interiorZone.id === "house";
      var objs = [];
      function add(id, icon, label, x, z, r, kind) { objs.push({ id: id, icon: icon, label: label, x: x, z: z, r: r || 34, kind: kind || id }); }
      add("exit", "🚪", "Exit door", 0, 286, 44, "exit");
      add("lights", "💡", "Light switch (" + (fp.lightsOn ? "on" : "off") + ")", 42, 282, 30, "lights");
      if (isHouse) {
        if (furniture.sofa) add("sofa", "🛋️", "Sofa — sit", -150, 150, 48, "chair");
        if (furniture.table) add("table", "🍽️", "Table — eat snack", -40, 130, 42, "table");
        if (furniture.tv) add("tv", "📺", "TV — watch (fun)", -150, 62, 44, "tv");
        if (furniture.bed) add("bed", "🛏️", "Bed — sleep (energy)", 160, 80, 52, "bed");
        if (furniture.bookshelf) add("books", "📚", "Bookshelf — read", 215, 160, 38, "books");
        if (furniture.plant) add("plant", "🪴", "Plant — water", 90, 210, 34, "plant");
        add("kitchen", "🍳", "Kitchen — cook food", 170, 210, 46, "kitchen");
        add("decorate", "🎨", "Decorate house", -215, 230, 40, "decorate");
        add("invite", "🔔", "Invite NPC to visit", -215, 180, 40, "invite");
        add("computer", "🖥️", "Home computer", 60, 70, 42, "computer");
        return objs;
      }
      if (fp.floor === 1) {
        [-185, -95, -5, 85, 175].forEach(function (x, i) {
          add("rack" + i, "🗄️", "RAM server rack " + (i + 1) + " · " + (128 + i * 64) + "GB RAM (simulated)", x, -18, 40, "rack");
        });
        [-170, -60, 60, 170].forEach(function (x, i) {
          add("desk" + i, "🖥️", "Computer desk " + (i + 1), x, 72, 44, "computer");
          add("chair" + i, "🪑", "Chair — sit", x, 112, 34, "chair");
        });
        [-120, 0, 120].forEach(function (x, i) { add("deskB" + i, "🖥️", "Computer desk " + (i + 5), x, 168, 44, "computer"); });
        add("vending", "🥤", "Vending machine — snack/drink (5 coins)", -228, 210, 40, "vending");
        add("coffee", "☕", "Coffee machine", 228, 210, 40, "coffee");
        add("keycard", "🪪", "Pick up keycard", 228, 120, 34, "keycard");
        add("whiteboard", "📋", "Whiteboard — job board / shift", -228, 110, 42, "job");
      } else {
        add("gym1", "🏃", "Treadmill — run (energy/fun)", -185, 70, 46, "gym");
        add("gym2", "🏋️", "Weights — lift", -95, 70, 44, "gym");
        add("pool", "🏊", "Pool — swim", 95, 105, 76, "pool");
        add("lab1", "🔬", "Lab microscope — experiment", 205, 60, 42, "lab");
        add("lab2", "🧪", "Lab bench — mix (simulated)", 205, 140, 44, "lab");
        add("cafe", "🍔", "Café counter — food (8 coins)", -185, 190, 46, "cafe");
        add("sofa2", "🛋️", "Lounge sofa — sit / chat", -60, 205, 50, "chair");
        add("plant2", "🪴", "Plant — water", 30, 225, 34, "plant");
      }
      add("elevator", "🛗", "Elevator — go to floor " + (fp.floor === 1 ? 2 : 1), -232, 262, 40, "elevator");
      add("stairs", "🪜", "Stairs — go to floor " + (fp.floor === 1 ? 2 : 1), 232, 262, 40, "stairs");
      return objs;
    }
    function interiorPrompt() {
      if (fp.sitting) return { label: "E · Stand up", action: "interiorObject", obj: { kind: "stand" } };
      if (fp.swimming) return { label: "E · Get out of pool", action: "interiorObject", obj: { kind: "pool" } };
      var best = null;
      interiorObjects().forEach(function (o) {
        var d = dist2(fp.ix, fp.iz, o.x, o.z);
        if (d < o.r * o.r + 900 && (!best || d < best.d)) best = { d: d, label: "E · " + o.icon + " " + o.label, action: "interiorObject", obj: o };
      });
      return best;
    }
    function interiorStep(dt) {
      /* simTick runs once in step() — not again here (double needs decay) */
      if (visitor) visitorStep(dt);
      if (fp.sitting || fp.swimming && false) { fp.moving = false; return; }
      var k = fp.keys, ax = inputAxes();
      var turn = clamp(fp.joyX + fp.turnBtn, -1.4, 1.4);
      if (k.a || k.arrowleft || k.q) turn -= 1;
      if (k.d || k.arrowright) turn += 1;
      fp.iangle += clamp(turn, -1.5, 1.5) * 1.85 * dt;
      var move = ax.fwd;
      fp.moving = Math.abs(move) > 0.08;
      if (!fp.moving) return;
      var speed = (fp.swimming ? 34 : 68) * (k.shift ? 1.45 : 1);
      var nx = clamp(fp.ix + Math.cos(fp.iangle) * move * speed * dt, -238, 238);
      var nz = clamp(fp.iz + Math.sin(fp.iangle) * move * speed * dt, -8, 292);
      /* furniture collision (soft, iterative) — pool is enterable when swimming */
      for (var iter = 0; iter < 2; iter++) {
        interiorObjects().forEach(function (o) {
          if (["exit", "lights", "elevator", "stairs", "pool", "decorate", "invite"].indexOf(o.kind) >= 0) return;
          var rr = Math.min(34, o.r * 0.72), dx = nx - o.x, dz = nz - o.z, d2 = dx * dx + dz * dz;
          if (d2 < rr * rr && d2 > 0.01) { var d = Math.sqrt(d2); nx = o.x + dx / d * rr; nz = o.z + dz / d * rr; }
        });
        nx = clamp(nx, -238, 238); nz = clamp(nz, -8, 292); /* walls: camera never clips through */
      }
      fp.ix = nx; fp.iz = nz;
      if (!reduced) fp.bobPhase += dt * 7;
    }
    function addItem(item) {
      if (fp.inventory.indexOf(item) < 0) fp.inventory.push(item);
      fp.held = item; updateWorldHud();
    }
    function useHeld() {
      if (!fp.held) { toast("🎒 Nothing held — pick up coffee/snack/keycard, then U to use."); return; }
      var item = fp.held;
      if (item === "☕ Coffee") { sim.energy = Math.min(100, sim.energy + 22); toast("☕ Drank coffee — energy up!"); }
      else if (item === "🍫 Snack") { sim.hunger = Math.min(100, sim.hunger + 26); toast("🍫 Ate snack — hunger up!"); }
      else if (item === "🥤 Drink") { sim.hunger = Math.min(100, sim.hunger + 12); sim.fun = Math.min(100, sim.fun + 8); toast("🥤 Drank it — refreshed!"); }
      else if (item === "🪪 Keycard") { toast("🪪 Keycard beeps — lab access granted (simulated)."); questDone("useComputer"); }
      else if (item === "🎁 Gift") { toast("🎁 Opened gift — +30 coins!"); sim.coins += 30; }
      else toast("Used " + item);
      fp.inventory = fp.inventory.filter(function (x) { return x !== item; });
      fp.held = fp.inventory[0] || null; saveSim(); updateWorldHud();
    }
    function interiorInteract(o) {
      if (!o) return;
      var kind = o.kind;
      if (kind === "stand") { fp.sitting = null; toast("🧍 Stood up."); return; }
      if (kind === "exit") { exitBuilding(); return; }
      if (kind === "lights") { fp.lightsOn = !fp.lightsOn; toast(fp.lightsOn ? "💡 Lights on" : "🌙 Lights off — windows show day/night outside"); return; }
      if (kind === "computer") { openComputer("search"); return; }
      if (kind === "rack") { openComputer("monitor"); return; }
      if (kind === "chair") { fp.sitting = o; sim.energy = Math.min(100, sim.energy + 8); toast("🪑 Sitting — relax. E to stand."); saveSim(); return; }
      if (kind === "elevator" || kind === "stairs") {
        if (!guardTransition()) return;
        fp.floor = fp.floor === 1 ? 2 : 1; fp.ix = kind === "elevator" ? -205 : 205; fp.iz = 238; fp.iangle = -Math.PI / 2;
        toast((kind === "elevator" ? "🛗 Elevator" : "🪜 Stairs") + " — Floor " + fp.floor + (fp.floor === 2 ? " · gym 🏋️ pool 🏊 lab 🔬 café 🍔" : " · desks 🖥️ RAM racks 🗄️"));
        return;
      }
      if (kind === "vending") {
        if (sim.coins < 5) { toast("🪙 Need 5 sim coins — work a shift at the job board."); return; }
        sim.coins -= 5; addItem(Math.random() < 0.5 ? "🍫 Snack" : "🥤 Drink");
        toast("🥤 Vending: got " + fp.held + " — press U to use. (-5 coins)"); saveSim(); return;
      }
      if (kind === "coffee") { addItem("☕ Coffee"); toast("☕ Picked up coffee — U to drink."); return; }
      if (kind === "keycard") { addItem("🪪 Keycard"); toast("🪪 Picked up keycard — U to use."); return; }
      if (kind === "cafe" || kind === "kitchen" || kind === "table") {
        if (kind === "cafe") { if (sim.coins < 8) { toast("🪙 Need 8 coins."); return; } sim.coins -= 8; }
        sim.hunger = Math.min(100, sim.hunger + 34); sim.social = Math.min(100, sim.social + 5);
        toast("🍔 Ate food — hunger restored."); saveSim(); return;
      }
      if (kind === "job") { workShift(); return; }
      if (kind === "gym") { sim.fun = Math.min(100, sim.fun + 16); sim.energy = Math.max(0, sim.energy - 10); toast("🏋️ Workout done — fun up, energy down."); saveSim(); return; }
      if (kind === "pool") {
        fp.swimming = !fp.swimming;
        if (fp.swimming) { fp.ix = 95; fp.iz = 105; sim.fun = Math.min(100, sim.fun + 18); toast("🏊 Swimming! WASD paddle · E get out."); }
        else { fp.iz = 190; toast("🏊 Out of the pool."); }
        saveSim(); return;
      }
      if (kind === "lab") {
        if (fp.inventory.indexOf("🪪 Keycard") < 0 && fp.floor === 2) toast("🔬 Lab experiment (simulated) — bubbles! Tip: keycard is downstairs.");
        else toast("🔬 Lab experiment complete (simulated) — +15 coins, fun up!");
        sim.coins += 15; sim.fun = Math.min(100, sim.fun + 12); saveSim(); return;
      }
      if (kind === "tv") { sim.fun = Math.min(100, sim.fun + 20); toast("📺 Watched Nexus TV — fun up!"); saveSim(); return; }
      if (kind === "bed") { sim.energy = 100; toast("🛏️ Slept — energy full. Good morning!"); saveSim(); return; }
      if (kind === "books") { sim.fun = Math.min(100, sim.fun + 10); toast("📚 Read a chapter — fun up."); saveSim(); return; }
      if (kind === "plant") { sim.fun = Math.min(100, sim.fun + 6); toast("🪴 Watered the plant. It says thanks."); saveSim(); return; }
      if (kind === "decorate") { togglePanel(".nfp-decorate"); return; }
      if (kind === "invite") { inviteVisitor(); return; }
    }
    function workShift() {
      var now = Date.now(); /* persisted timer: epoch ms, survives reload */
      if (now < sim.shiftUntil) { toast("💼 Shift in progress…"); return; }
      sim.shiftUntil = now + 5000; saveSim();
      var zone = fp.interiorZone ? fp.interiorZone.label.replace(/^\S+\s/, "") : "Facility";
      toast("💼 Working a shift at " + zone + " (5s simulated)…");
      setTimeout(function () {
        sim.shiftUntil = 0;
        if (!fp.active) { saveSim(); return; } /* exited mid-shift: no payout */
        sim.coins += 60; sim.energy = Math.max(0, sim.energy - 14); sim.social = Math.min(100, sim.social + 10);
        saveSim(); questDone("workShift");
        toast("💼 Shift done! +60 sim coins (money-free economy). Balance " + sim.coins);
        updateWorldHud(true);
      }, 5000);
    }
    function inviteVisitor() {
      if (visitor) { toast("🔔 A visitor is already coming!"); return; }
      var pool = people.filter(function (p) { return p !== fp.person; });
      var p = pool[Math.floor(Math.random() * pool.length)];
      visitor = { person: p, stage: "knock", until: performance.now() + 2600, x: 0, z: 292, gift: Math.random() < 0.7 };
      honk(); setTimeout(honk, 420);
      toast("🔔 Ding-dong! " + p.name + " is at your door…");
    }
    function visitorStep(dt) {
      if (!visitor) return;
      var now = performance.now(), p = visitor.person;
      if (visitor.stage === "knock" && now > visitor.until) {
        visitor.stage = "enter"; visitor.until = now + 9000;
        toast("🚪 " + p.name + " walks in: “Thanks for inviting me!”");
        sim.friendship[p.name] = (sim.friendship[p.name] || 0) + 12;
        sim.social = Math.min(100, sim.social + 18); saveSim(); questDone("hostVisit");
        if (sim.friendship[p.name] >= 30) questDone("makeFriend");
      } else if (visitor.stage === "enter") {
        visitor.x += (-120 - visitor.x) * dt * 0.7;
        visitor.z += (150 - visitor.z) * dt * 0.7;
        if (now > visitor.until) {
          visitor.stage = "sit"; visitor.until = now + 9000;
          if (visitor.gift) { addItem("🎁 Gift"); toast("🎁 " + p.first + " brought you a gift! Press U to open."); }
          else toast("💬 " + p.first + ": “Love what you've done with the place!”");
        }
      } else if (visitor.stage === "sit" && now > visitor.until) {
        visitor.stage = "leave"; visitor.until = now + 4000;
        toast("👋 " + p.first + " heads home. Friendship +" + (sim.friendship[p.name] || 0));
      } else if (visitor.stage === "leave") {
        visitor.x += (0 - visitor.x) * dt * 0.9;
        visitor.z += (300 - visitor.z) * dt * 0.9;
        if (now > visitor.until) visitor = null;
      }
    }
    function simTick(dt) {
      sim.energy = Math.max(0, sim.energy - dt * 0.22);
      sim.hunger = Math.max(0, sim.hunger - dt * 0.3);
      sim.fun = Math.max(0, sim.fun - dt * 0.18);
      sim.social = Math.max(0, sim.social - dt * 0.16);
      fp.energy = sim.energy;
      var now = Date.now(); /* persisted timer: epoch ms */
      if (!sim.eventAt || sim.eventAt < 1e12) { sim.eventAt = now + 75000; saveSim(); }
      if (now > sim.eventAt) {
        sim.eventAt = now + 90000 + Math.random() * 60000;
        var events = ["🎉 Life event: facility picnic! +fun", "🌟 Life event: someone complimented your house! +social",
          "📦 Life event: found 20 sim coins!", "🎵 Life event: campus concert! +fun"];
        var ev = events[Math.floor(Math.random() * events.length)];
        if (ev.indexOf("coins") >= 0) sim.coins += 20;
        sim.fun = Math.min(100, sim.fun + 10); sim.social = Math.min(100, sim.social + 8);
        toast(ev); saveSim();
      }
    }
    /* ---- HUD / panels / computer ---- */
    var simEl = null, lastHud = "";
    function ensureSimHud() {
      if (simEl) return simEl;
      simEl = document.createElement("div"); simEl.className = "nfp-sim";
      fpHud.appendChild(simEl);
      var decor = document.createElement("div"); decor.className = "nfp-decorate"; decor.hidden = true;
      decor.innerHTML = '<div class="nfp-panel-head"><b>🎨 Decorate Your House</b><button type="button" data-close-panel>✕</button></div>' +
        '<div class="nfp-map-grid">' + Object.keys(furniture).map(function (k) {
          return '<button type="button" data-furniture="' + k + '">' + k + "</button>";
        }).join("") + "</div><p>Tap to add/remove furniture (saved in this browser). Free — sim coins only for snacks.</p>";
      fpHud.appendChild(decor);
      decor.addEventListener("click", function (ev) {
        var b = ev.target.closest("[data-furniture]"); if (!b) return;
        var k = b.dataset.furniture; furniture[k] = !furniture[k];
        try { localStorage.setItem("nexus2-facility-house", JSON.stringify(furniture)); } catch (e) {}
        questDone("decorate"); toast("🛋️ " + k + (furniture[k] ? " added" : " removed"));
        paintDecorate();
      });
      return simEl;
    }
    function paintDecorate() {
      host.querySelectorAll("[data-furniture]").forEach(function (b) {
        b.classList.toggle("on", !!furniture[b.dataset.furniture]);
        b.textContent = (furniture[b.dataset.furniture] ? "✅ " : "⬜ ") + b.dataset.furniture;
      });
    }
    function togglePanel(sel) {
      ensureSimHud(); paintDecorate(); renderMap(); renderQuests();
      var el = host.querySelector(sel); if (!el) return;
      var show = el.hidden;
      host.querySelectorAll(".nfp-map,.nfp-quests,.nfp-decorate").forEach(function (x) { x.hidden = true; });
      el.hidden = !show;
    }
    var FAST_TRAVEL = [
      ["🏢 Nexus AI door", 495, 70], ["🅿️ Parking / cars", 560, 215], ["🛸 Drone pad", 995, 232],
      ["🚀 Rocket pad", 165, 232], ["🏠 Your house", 880, 222], ["🔍 Search building", 75, 70],
      ["🏎️ Racing building", 1020, 70], ["🏁 Grand Circuit gate", 1020, 96], ["🌌 Galaxy building", 810, 70]
    ];
    function renderMap() {
      var grid = host.querySelector(".nfp-map-grid"); if (!grid || grid.dataset.done) return;
      grid.dataset.done = "1";
      grid.innerHTML = FAST_TRAVEL.map(function (t, i) {
        return '<button type="button" data-travel="' + i + '">' + t[0] + "</button>";
      }).join("") + '<button type="button" data-travel="house-in">🏠 Inside house</button><button type="button" data-travel="gym">🏋️ Gym/Pool/Lab (Floor 2)</button>';
      grid.addEventListener("click", function (ev) {
        var b = ev.target.closest("[data-travel]"); if (!b) return;
        host.querySelector(".nfp-map").hidden = true;
        resetWorldState();
        if (b.dataset.travel === "house-in") { fp.mode = "walk"; enterBuilding(house); updateWorldHud(true); return; }
        if (b.dataset.travel === "gym") { fp.mode = "walk"; enterBuilding(ZONES[3]); fp.floor = 2; toast("🏋️ Floor 2 — gym, pool, lab, café"); updateWorldHud(true); return; }
        var t = FAST_TRAVEL[parseInt(b.dataset.travel, 10)];
        if (!t) return;
        fp.mode = "walk"; fp.x = t[1]; fp.z = t[2]; fp.angle = -Math.PI / 2;
        toast("🗺️ Fast travel: " + t[0]);
        updatePrompt(); updateWorldHud(true);
      });
    }
    function renderQuests() {
      var el = host.querySelector(".nfp-quest-list"); if (!el) return;
      el.innerHTML = QUESTS.map(function (q) {
        return '<div class="nfp-quest' + (fp.questFlags[q[0]] ? " done" : "") + '">' +
          (fp.questFlags[q[0]] ? "✅ " : "⬜ ") + q[1] + "</div>";
      }).join("") + '<p>Rewards: +25 free sim coins each. Needs: eat 🍔 sleep 🛏️ play 🏊 chat 💬.</p>';
    }
    function updateWorldHud(force) {
      if (!fpHud) return;
      var nowMs = performance.now();
      if (!force && fp.mode === lastHudMode && nowMs - lastHudAt < 100) return; /* 10 Hz */
      lastHudAt = nowMs; lastHudMode = fp.mode;
      ensureSimHud();
      var mode = fp.mode;
      if (host.dataset && host.dataset.fpMode !== mode) host.dataset.fpMode = mode;
      if (dashEl) dashEl.hidden = mode !== "car";
      if (pedalsEl) pedalsEl.hidden = !(mode === "car" || (mode === "track" && track.playerDriving));
      if (droneEl) droneEl.hidden = mode !== "drone";
      if (spaceEl) spaceEl.hidden = mode !== "space";
      if (mode === "car" && fp.car) {
        var mph = Math.round(Math.abs(fp.car.speed) * 0.85);
        setHudText(hudRefs.speed, String(mph));
        setHudText(hudRefs.dashInfo,
          fp.car.model + " · " + (fp.car.speed < -2 ? "R" : mph === 0 ? "P" : "D") +
          " · lights " + (fp.car.lights ? "on" : "off") + " · " + fp.camMode + " cam (C)" +
          (fp.car.drift > 18 ? " · DRIFT!" : ""));
      }
      if (mode === "drone") {
        setHudText(hudRefs.droneInfo,
          "🛸 Alt " + Math.round(drone.alt) + "m · Battery " + Math.round(drone.battery) + "% · " +
          effWeather() + (drone.battery < 20 ? " · ⚠️ land soon" : ""));
      }
      if (mode === "space") {
        var label = space.phase === "pad" ? "🚀 On pad — Launch!"
          : space.phase === "countdown" ? "🚀 Countdown " + Math.ceil(space.timer) + "…"
          : space.phase === "launch" ? "🚀 Launching to space (simulation)"
          : space.phase === "travel" ? "🌌 Travelling to " + space.target + " " + Math.round(space.progress * 100) + "%"
          : space.phase === "landing" ? "🛬 Landing on " + space.body
          : space.phase === "returnLanding" ? "🛬 Landing at Nexus Facility"
          : space.phase === "landed" ? (space.surface === "rover" ? "🚙 Rover on " : "🧑‍🚀 Spacewalk on ") + space.body + " · O₂ " + Math.round(space.oxygen) + "%"
          : "🛰️ Orbiting " + space.body;
        setHudText(hudRefs.spaceInfo,
          label + " · Alt " + Math.round(space.alt) + " km · " + Math.round(space.speed).toLocaleString() +
          " km/h · Fuel " + Math.round(space.fuel) + "% · simulated");
        hudRefs.spaceBtns.forEach(function (b) {
          var a = b.dataset.act, show = true;
          if (a === "launch") show = space.phase === "pad";
          if (a === "moon") show = space.phase === "orbit" && space.body !== "moon";
          if (a === "mars") show = space.phase === "orbit" && space.body !== "mars";
          if (a === "land") show = space.phase === "orbit" && space.body !== "earth";
          if (a === "surfaceToggle") show = space.phase === "landed";
          if (a === "returnEarth") show = space.phase !== "travel" && space.phase !== "launch" && space.phase !== "countdown";
          if (a === "refuel") show = space.fuel < 55;
          var disp = show ? "" : "none";
          if (b.style.display !== disp) b.style.display = disp;
        });
      }
      if (typeof updateTrackHud === "function") updateTrackHud();
      var needs = "⚡" + Math.round(sim.energy) + " 🍔" + Math.round(sim.hunger) + " 🎉" + Math.round(sim.fun) +
        " 💬" + Math.round(sim.social) + " · 🪙" + sim.coins + " coins" +
        (fp.mode === "interior" ? " · Floor " + fp.floor : "") + " · " + effWeather() +
        (weatherState.kind === "snow" ? " snow " + weatherState.snowDepth.toFixed(1) + "cm" : "");
      if (needs !== lastHud) { lastHud = needs; simEl.textContent = needs; }
      if (invEl) {
        if (fp.inventory.length) {
          invEl.hidden = false;
          setHudText(invEl, "🎒 " + fp.inventory.join(" · ") + "  (U use " + (fp.held || "") + ")");
        } else invEl.hidden = true;
      }
      setHudText(hudRefs.hint,
        mode === "car" ? "WASD drive · Shift drift · F lights · H horn · C camera · E exit"
        : mode === "drone" ? "WASD fly · Space up · Shift down · Q/drag turn · E land/exit"
        : mode === "interior" ? "WASD walk · E interact · U use item · Esc exit building"
        : mode === "space" ? "Space launch · 1 Moon · 2 Mars · L land · T rover/spacewalk · R return"
        : mode === "track" ? "J join race · Space start · C camera · WASD drive · E spectate/exit"
        : "WASD walk · E car/drone/door/house/rocket · M map · Esc exit body");
    }
    /* HUD buttons (touch + mouse) */
    if (fpHud) {
      fpHud.addEventListener("click", function (ev) {
        if (ev.target.closest("[data-close-panel]")) { ev.target.closest(".nfp-map,.nfp-quests,.nfp-decorate").hidden = true; return; }
        if (ev.target.closest(".nfp-map-btn")) { togglePanel(".nfp-map"); return; }
        if (ev.target.closest(".nfp-quest-btn")) { togglePanel(".nfp-quests"); return; }
        var act = ev.target.closest("[data-act]");
        if (act) doAction(act.dataset.act);
      });
      fpHud.querySelectorAll("[data-hold]").forEach(function (b) {
        var key = b.dataset.hold;
        ["pointerdown"].forEach(function (t) { b.addEventListener(t, function (ev) { touchState[key] = true; ev.preventDefault(); }); });
        ["pointerup", "pointerleave", "pointercancel"].forEach(function (t) {
          b.addEventListener(t, function () { touchState[key] = false; });
        });
      });
      if (promptEl) promptEl.addEventListener("click", function () { interact(); });
      /* respawn/reset button */
      var resetBtn = document.createElement("button");
      resetBtn.type = "button"; resetBtn.className = "nfp-reset"; resetBtn.textContent = "↺ Respawn";
      resetBtn.addEventListener("click", respawn);
      fpHud.querySelector(".nfp-top-btns").prepend(resetBtn);
    }
    /* ---- computer terminal ---- */
    var statsTimer = 0;
    function openComputer(tab) {
      if (!computerEl) return;
      fp.computer = true; computerEl.hidden = false;
      var zone = fp.interiorZone;
      computerEl.querySelector(".nfpc-title").textContent =
        "🖥️ " + (zone ? zone.label.replace(/^\S+\s/, "") : "Facility") + " Computer · Floor " + fp.floor;
      switchTab(tab || "search");
      questDone("useComputer");
      clearInterval(statsTimer); paintStats();
      statsTimer = setInterval(paintStats, 900);
    }
    function closeComputer() {
      fp.computer = false;
      if (computerEl) computerEl.hidden = true;
      clearInterval(statsTimer);
    }
    function switchTab(tab) {
      if (!computerEl) return;
      computerEl.querySelectorAll("[data-tab]").forEach(function (b) { b.classList.toggle("on", b.dataset.tab === tab); });
      computerEl.querySelectorAll("[data-pane]").forEach(function (p) { p.hidden = p.dataset.pane !== tab; });
      if (tab === "monitor") paintStats();
    }
    function paintStats() {
      if (!computerEl || computerEl.hidden) return;
      var t = performance.now() / 1000;
      var cpu = Math.round(38 + Math.sin(t * 0.7) * 18 + Math.random() * 8);
      var ramUsed = (86 + Math.sin(t * 0.4) * 22 + Math.random() * 6).toFixed(1);
      var racks = [128, 192, 256, 320, 384].map(function (gb, i) {
        var pct = Math.round(42 + Math.sin(t + i * 1.7) * 26 + Math.random() * 10);
        return '<div class="nfpc-rack"><span>🗄️ Rack ' + (i + 1) + " · " + gb + 'GB RAM</span><div class="nfpc-bar"><i style="width:' + pct + '%"></i></div><b>' + pct + "%</b></div>";
      }).join("");
      computerEl.querySelector(".nfpc-stats").innerHTML =
        '<div class="nfpc-stat-grid"><div>CPU<b>' + cpu + '%</b></div><div>RAM used<b>' + ramUsed + ' / 1280 GB</b></div>' +
        '<div>Visitors<b>' + people.length + '</b></div><div>Weather<b>' + effWeather() + '</b></div></div>' + racks +
        '<p class="nfpc-note">Simulated facility telemetry — not your real computer or RAM.</p>';
    }
    if (computerEl) {
      computerEl.querySelector(".nfpc-close").addEventListener("click", closeComputer);
      computerEl.querySelectorAll("[data-tab]").forEach(function (b) {
        b.addEventListener("click", function () { switchTab(b.dataset.tab); });
      });
      computerEl.querySelector(".nfpc-search-form").addEventListener("submit", function (ev) {
        ev.preventDefault();
        var q = computerEl.querySelector(".nfpc-search-q").value.trim(); if (!q) return;
        applySearchToWorld(q);
        location.href = "/?q=" + encodeURIComponent(q);
      });
      computerEl.querySelector(".nfpc-ai-form").addEventListener("submit", function (ev) {
        ev.preventDefault();
        var input = computerEl.querySelector(".nfpc-ai-q"), q = input.value.trim(); if (!q) return;
        input.value = "";
        var log = computerEl.querySelector(".nfpc-ai-log");
        log.innerHTML += '<div class="nfpc-ai-me"></div><div class="nfpc-ai-them">Nexus AI is thinking…</div>';
        log.children[log.children.length - 2].textContent = q;
        var out = log.children[log.children.length - 1];
        applySearchToWorld(q);
        fetch("/api/ai", { method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ messages: [{ role: "system", content: "You are Nexus AI inside a facility computer terminal. Be brief and helpful." }, { role: "user", content: q }] }) })
          .then(function (r) {
            if (!r.ok) throw new Error("AI unavailable (" + r.status + ")");
            return r.text();
          })
          .then(function (raw) {
            var acc = "";
            raw.split("\n").forEach(function (line) {
              try { var o = JSON.parse(line); acc += o.content || (o.message && o.message.content) || ""; } catch (e) {}
            });
            out.textContent = acc.trim() || "No reply — try again. (Search tab still works.)";
            log.scrollTop = log.scrollHeight;
          })
          .catch(function () { out.textContent = "Nexus AI unavailable right now (guest limits/offline). Search tab still works."; });
      });
      var noteText = computerEl.querySelector(".nfpc-note-text");
      try { noteText.value = localStorage.getItem("nexus2-facility-note") || ""; } catch (e) {}
      computerEl.querySelector(".nfpc-note-save").addEventListener("click", function () {
        try { localStorage.setItem("nexus2-facility-note", noteText.value); } catch (e) {}
        computerEl.querySelector(".nfpc-note-status").textContent = "Saved ✓";
      });
    }
    /* ---- search actions affect the world (sim-game in a search engine) ---- */
    function applySearchToWorld(q) {
      var s = String(q || "").toLowerCase();
      if (/rain|storm/.test(s)) { weatherChoice = /storm/.test(s) ? "storm" : "rain"; }
      else if (/snow|winter/.test(s)) weatherChoice = "snow";
      else if (/sunny|clear sky|weather/.test(s)) weatherChoice = "clear";
      else if (/fog/.test(s)) weatherChoice = "fog";
      else if (/food|burger|pizza|cafe|restaurant|hungry/.test(s)) { sim.hunger = Math.min(100, sim.hunger + 10); toast("🍔 Search magic: café smells drift through the facility (+hunger). Floor 2 café open!"); saveSim(); return; }
      else if (/space|moon|mars|rocket/.test(s)) { toast("🚀 Search magic: rocket pad is west — walk there, press E, GO TO SPACE!"); return; }
      else if (/car|drive|racing/.test(s)) { toast("🚗 Search magic: cars are parked south — press E to drive."); return; }
      else if (/music|party|fun/.test(s)) { sim.fun = 100; toast("🎵 Search magic: campus party mode — fun full!"); saveSim(); return; }
      else return;
      if (weatherSel) weatherSel.value = weatherChoice;
      store("nexus2-facility-weather", weatherChoice);
      toast("🌦️ Search changed the weather: " + weatherChoice + "!");
      redrawStatic();
    }
    (function hookHomepageSearch() {
      var form = document.getElementById("searchForm"), input = document.getElementById("q");
      if (form && input && !form.dataset.worldHook) {
        form.dataset.worldHook = "1";
        form.addEventListener("submit", function () { applySearchToWorld(input.value); });
      }
    })();
    /* ---- weather simulation ---- */
    function weatherStep(dt) {
      var kind = effWeather();
      weatherState.kind = kind;
      weatherState.wind = kind === "storm" ? 1 : kind === "wind" ? 0.55 : kind === "rain" ? 0.25 : 0.08;
      if (kind === "rain" || kind === "storm") {
        weatherState.wet = Math.min(1, weatherState.wet + dt * 0.08);
        weatherState.snowDepth = Math.max(0, weatherState.snowDepth - dt * 0.05);
        questDone("weatherMaster");
      } else if (kind === "snow") {
        weatherState.snowDepth = Math.min(18, weatherState.snowDepth + dt * 0.14); /* piles up */
        weatherState.wet = Math.max(0, weatherState.wet - dt * 0.02);
        questDone("weatherMaster");
      } else {
        weatherState.wet = Math.max(0, weatherState.wet - dt * 0.025);
        weatherState.snowDepth = Math.max(0, weatherState.snowDepth - dt * 0.045); /* melts */
      }
      weatherState.footprints.forEach(function (f) { f.life -= dt * 0.03; });
      weatherState.footprints = weatherState.footprints.filter(function (f) { return f.life > 0; });
      weatherState.tracks.forEach(function (f) { f.life -= dt * 0.02; });
      weatherState.tracks = weatherState.tracks.filter(function (f) { return f.life > 0; });
      if (kind === "snow" && fp.mode === "walk" && fp.moving && Math.random() < dt * 5) {
        weatherState.footprints.push({ x: fp.x, z: fp.z, life: 1 });
        if (weatherState.footprints.length > 160) weatherState.footprints.shift();
      }
      /* NPCs run for cover in rain/storm via a speed multiplier in
         step() (baseSpeed is never mutated, so they slow back down) */
    }
    /* ---- drawing: pads, vehicles, weather ---- */
    function groundQuad(x1, z1, x2, z2, fill) {
      var a = fpProject(x1, z1, 0, true), b = fpProject(x2, z1, 0, true);
      var c = fpProject(x2, z2, 0, true), d = fpProject(x1, z2, 0, true);
      if (a && b && c && d) fpPoly([a, b, c, d], fill);
    }
    function groundCircle(x, z, r, fill) {
      var pts = [];
      for (var i = 0; i < 20; i++) {
        var a = i / 20 * 6.283, p = fpProject(x + Math.cos(a) * r, z + Math.sin(a) * r, 0, true);
        if (p) pts.push(p);
      }
      if (pts.length > 4) fpPoly(pts, fill);
    }
    function label3d(x, z, y, text, size) {
      var p = fpProject(x, z, y);
      if (!p || p.x < -140 || p.x > VW + 140 || p.fwd > 620) return;
      var fs = clamp((size || 7) * p.scale, 10, 26);
      ctx.font = "700 " + fs + "px system-ui, Arial, sans-serif"; ctx.textAlign = "center";
      var tw = ctx.measureText(text).width;
      ctx.fillStyle = "rgba(8,14,24,.72)";
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(p.x - tw / 2 - 8, p.y - fs - 8, tw + 16, fs + 10, 999); else ctx.rect(p.x - tw / 2 - 8, p.y - fs - 8, tw + 16, fs + 10);
      ctx.fill(); ctx.fillStyle = "#fff"; ctx.fillText(text, p.x, p.y - 2);
    }
    function drawBox(cx, cz, w, d, h, angle, color, topColor) {
      var ca = Math.cos(angle), sa = Math.sin(angle);
      var corners = [[-w/2,-d/2],[w/2,-d/2],[w/2,d/2],[-w/2,d/2]].map(function (o) {
        return { x: cx + o[0] * ca - o[1] * sa, z: cz + o[0] * sa + o[1] * ca };
      });
      var faces = [];
      for (var i = 0; i < 4; i++) {
        var a = corners[i], b = corners[(i + 1) % 4];
        var pa = fpProject(a.x, a.z, 0, true), pb = fpProject(b.x, b.z, 0, true);
        var ta = fpProject(a.x, a.z, h, true), tb = fpProject(b.x, b.z, h, true);
        if (!pa || !pb || !ta || !tb) continue;
        faces.push({ pts: [pa, pb, tb, ta], fwd: (pa.fwd + pb.fwd) / 2, shade: i % 2 ? -0.18 : -0.05 });
      }
      faces.sort(function (a, b) { return b.fwd - a.fwd; });
      faces.forEach(function (f) { fpPoly(f.pts, shade(color, f.shade)); });
      var top = corners.map(function (c) { return fpProject(c.x, c.z, h, true); });
      if (top.every(Boolean)) fpPoly(top, topColor || shade(color, 0.16));
      if (weatherState.snowDepth > 0.4) { /* snow piles on roofs/cars */
        var snowTop = corners.map(function (c) { return fpProject(c.x, c.z, h + Math.min(3, weatherState.snowDepth * 0.22), true); });
        if (snowTop.every(Boolean)) fpPoly(snowTop, "rgba(255,255,255," + Math.min(0.95, 0.35 + weatherState.snowDepth / 18) + ")");
      }
      return corners;
    }
    function drawGroundPads(t, lit) {
      /* parking lot */
      groundQuad(250, 228, 820, 296, lit ? "#343b46" : "#565d68");
      for (var x = 290; x <= 790; x += 90) groundQuad(x - 2, 232, x + 2, 292, "rgba(255,255,255,.55)");
      label3d(535, 232, 16, "🅿️ PARKING — E enter car", 7);
      /* drone pad */
      groundCircle(drone.homeX, drone.homeZ, 42, lit ? "#2c3542" : "#4a525e");
      groundCircle(drone.homeX, drone.homeZ, 30, "rgba(120,178,255,.35)");
      label3d(drone.homeX, drone.homeZ - 44, 14, "🛸 DRONE PAD", 7);
      /* rocket pad */
      groundCircle(rocketPad.x, rocketPad.z, 52, lit ? "#3a3230" : "#6b5a52");
      groundCircle(rocketPad.x, rocketPad.z, 36, "rgba(255,140,80,.4)");
      label3d(rocketPad.x, rocketPad.z - 56, 20, "🚀 ROCKET — GO TO SPACE", 7.5);
      /* house */
      drawBox(house.x, house.z, 120, 52, 44, 0, house.c, house.roof);
      var hd = fpProject(house.doorX, house.z - 27, 0);
      if (hd) {
        ctx.fillStyle = lit ? "#ffe9a8" : "#20303f";
        var dw = Math.max(4, 13 * hd.scale), dh = Math.max(6, 20 * hd.scale);
        ctx.fillRect(hd.x - dw / 2, hd.y - dh, dw, dh);
      }
      label3d(house.x, house.z - 30, 54, "🏠 Your House", 8);
      /* wet shine + puddles + snow ground + tracks/footprints */
      if (weatherState.wet > 0.05) {
        groundQuad(-200, 40, 1400, 310, "rgba(140,190,255," + weatherState.wet * 0.14 + ")");
        weatherState.puddles.forEach(function (p) {
          groundCircle(p.x, p.z, p.r, "rgba(150,200,255," + weatherState.wet * 0.4 + ")");
          if (weatherState.kind === "rain" || weatherState.kind === "storm") {
            var rip = ((t * 1.6 + p.phase) % 1);
            groundCircle(p.x, p.z, p.r * rip, "rgba(255,255,255," + weatherState.wet * 0.18 * (1 - rip) + ")");
          }
        });
      }
      if (weatherState.snowDepth > 0.3) {
        groundQuad(-200, 36, 1400, 312, "rgba(255,255,255," + Math.min(0.82, weatherState.snowDepth / 22) + ")");
        weatherState.footprints.forEach(function (f) { groundCircle(f.x, f.z, 3.2, "rgba(170,195,220," + f.life * 0.55 + ")"); });
        weatherState.tracks.forEach(function (f) { groundCircle(f.x, f.z, 5, "rgba(160,185,215," + f.life * 0.5 + ")"); });
      }
    }
    function drawCar3d(car, t, lit) {
      var isMine = fp.mode === "car" && fp.car === car;
      if (isMine && fp.camMode === "hood") return; /* hood view: no car body */
      var p = fpProject(car.x, car.z, 0);
      if (!p || p.fwd > 700 || p.x < -220 || p.x > VW + 220) return;
      /* shadow + headlight beam */
      groundCircle(car.x, car.z, 30, "rgba(0,0,0,.25)");
      if (car.lights) {
        var fx = Math.cos(car.angle), fz = Math.sin(car.angle);
        var a = fpProject(car.x + fx * 26, car.z + fz * 26, 0, true);
        var b = fpProject(car.x + fx * 130 - fz * 34, car.z + fz * 130 + fx * 34, 0, true);
        var c = fpProject(car.x + fx * 130 + fz * 34, car.z + fz * 130 - fx * 34, 0, true);
        if (a && b && c) fpPoly([a, b, c], "rgba(255,232,150,.28)");
      }
      var tall = /SUV|Truck|Van/.test(car.model) ? 15 : 10;
      drawBox(car.x, car.z, 52, 24, tall, car.angle, car.color);
      var cabX = car.x - Math.cos(car.angle) * 3, cabZ = car.z - Math.sin(car.angle) * 3;
      drawBox(cabX, cabZ, 26, 20, tall + 8, car.angle, car.silver ? "#16222e" : lit ? "#33506e" : "#9fc4e8",
        car.silver ? "#24384c" : shade(car.color, 0.05)); /* dark glass canopy */
      if (car.silver) {
        var ca2 = Math.cos(car.angle), sa2 = Math.sin(car.angle);
        function carPt(fwd, side, y) {
          return fpProject(car.x + fwd * ca2 - side * sa2, car.z + fwd * sa2 + side * ca2, y, true);
        }
        /* full-width red rear light bar (matches Drift Kings coupe) */
        var r1 = carPt(-26.5, -10, 8), r2 = carPt(-26.5, 10, 8), r3 = carPt(-26.5, 10, 12), r4 = carPt(-26.5, -10, 12);
        if (r1 && r2 && r3 && r4) fpPoly([r1, r2, r3, r4], car.speed < -2 || touchState.brake ? "#ff2a3c" : "#d81f30");
        /* headlights */
        [-8, 8].forEach(function (side) {
          var hp = carPt(26.5, side, 8);
          if (hp) circle(hp.x, hp.y, Math.max(2, 2.6 * hp.scale), car.lights || lit ? "#fff3b0" : "#e8f2ff");
        });
        /* silver roof highlight */
        var t1 = carPt(-8, -8, tall + 8.6), t2 = carPt(8, -8, tall + 8.6), t3 = carPt(8, 8, tall + 8.6), t4 = carPt(-8, 8, tall + 8.6);
        if (t1 && t2 && t3 && t4) fpPoly([t1, t2, t3, t4], "rgba(230,238,248,.55)");
      }
      /* wheels */
      var ca = Math.cos(car.angle), sa = Math.sin(car.angle);
      [[18, 12], [18, -12], [-18, 12], [-18, -12]].forEach(function (o) {
        var wx = car.x + o[0] * ca - o[1] * sa, wz = car.z + o[0] * sa + o[1] * ca;
        var wp = fpProject(wx, wz, 4);
        if (wp) circle(wp.x, wp.y, Math.max(2, 4.6 * wp.scale), "#141a22");
      });
      if (p.fwd < 240) label3d(car.x, car.z, tall + 20, "🚗 " + car.model, 6.5);
    }
    function drawDrone3d(t) {
      if (fp.mode === "drone") return;
      var p = fpProject(drone.x, drone.z, drone.alt);
      if (!p || p.fwd > 650) return;
      groundCircle(drone.x, drone.z, 15, "rgba(0,0,0,.28)");
      var s = Math.min(5, p.scale);
      ctx.strokeStyle = "#26303c"; ctx.lineWidth = Math.max(2, 1.6 * s); ctx.lineCap = "round";
      [[-1,-1],[1,-1],[-1,1],[1,1]].forEach(function (o, i) {
        var rx = p.x + o[0] * 13 * s, ry = p.y + o[1] * 5 * s;
        ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(rx, ry); ctx.stroke();
        ctx.fillStyle = "rgba(220,235,255,.75)";
        ctx.beginPath(); ctx.ellipse(rx, ry - 2 * s, (7 + Math.sin(t * 42 + i) * 2) * s, 1.8 * s, 0, 0, 6.29); ctx.fill();
      });
      ctx.fillStyle = "#2b6cb0";
      ctx.beginPath(); ctx.ellipse(p.x, p.y, 10 * s, 5.5 * s, 0, 0, 6.29); ctx.fill();
      circle(p.x, p.y + 3 * s, Math.max(2, 2.4 * s), drone.battery > 20 ? "#5aff8a" : "#ff5a5a");
      if (p.fwd < 260) label3d(drone.x, drone.z, drone.alt + 16, "🛸 Drone", 6.5);
    }
    function drawRocket3d(t) {
      if (fp.mode === "space" && space.phase !== "pad" && space.phase !== "countdown") return;
      var base = fpProject(rocketPad.x, rocketPad.z, 0);
      if (!base || base.fwd > 760) return;
      var s = Math.min(6, base.scale), w = 15 * s, h = 92 * s;
      ctx.fillStyle = "rgba(0,0,0,.3)";
      ctx.beginPath(); ctx.ellipse(base.x, base.y + 3, 26 * s, 6 * s, 0, 0, 6.29); ctx.fill();
      ctx.fillStyle = "#d9534f";
      [[-1],[1]].forEach(function (o) {
        ctx.beginPath();
        ctx.moveTo(base.x + o[0] * w * 0.5, base.y - h * 0.24);
        ctx.lineTo(base.x + o[0] * w * 1.25, base.y);
        ctx.lineTo(base.x + o[0] * w * 0.5, base.y);
        ctx.closePath(); ctx.fill();
      });
      var grad = ctx.createLinearGradient(base.x - w / 2, 0, base.x + w / 2, 0);
      grad.addColorStop(0, "#b9c6d4"); grad.addColorStop(0.5, "#ffffff"); grad.addColorStop(1, "#93a6ba");
      ctx.fillStyle = grad;
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(base.x - w / 2, base.y - h * 0.82, w, h * 0.82, w * 0.4);
      else ctx.rect(base.x - w / 2, base.y - h * 0.82, w, h * 0.82);
      ctx.fill();
      ctx.fillStyle = "#d9534f";
      ctx.beginPath(); ctx.moveTo(base.x - w / 2, base.y - h * 0.82); ctx.lineTo(base.x, base.y - h); ctx.lineTo(base.x + w / 2, base.y - h * 0.82); ctx.closePath(); ctx.fill();
      circle(base.x, base.y - h * 0.62, Math.max(3, 4.4 * s), "#7ec3ee");
      ctx.fillStyle = "#24507e"; ctx.font = "800 " + Math.max(9, 6 * s) + "px system-ui, Arial"; ctx.textAlign = "center";
      ctx.fillText("NEXUS", base.x, base.y - h * 0.38);
      if (space.phase === "countdown") {
        ctx.fillStyle = "#ffd94d"; ctx.font = "900 " + Math.max(28, 16 * s) + "px system-ui, Arial";
        ctx.fillText(Math.ceil(space.timer), base.x, base.y - h - 18);
      }
    }
    function drawVehicles(t, lit) {
      parkedCars.slice().sort(function (a, b) {
        return dist2(cam.x, cam.z, b.x, b.z) - dist2(cam.x, cam.z, a.x, a.z);
      }).forEach(function (car) { drawCar3d(car, t, lit); });
      drawDrone3d(t);
      drawRocket3d(t);
    }
    function drawCarCockpit(t) {
      /* dashboard + steering wheel */
      ctx.fillStyle = "rgba(10,16,26,.92)";
      ctx.beginPath(); ctx.ellipse(VW / 2, VH + 88, 560, 150, 0, Math.PI, 0); ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,.22)"; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(VW / 2, VH + 88, 560, 150, 0, Math.PI, 0); ctx.stroke();
      var steer = (fp.keys.a || touchState.left ? -0.7 : 0) + (fp.keys.d || touchState.right ? 0.7 : 0) + fp.joyX * 0.6;
      ctx.save(); ctx.translate(VW / 2, VH - 58); ctx.rotate(steer);
      ctx.strokeStyle = "#dbe7f5"; ctx.lineWidth = 13;
      ctx.beginPath(); ctx.arc(0, 0, 62, 0, 6.29); ctx.stroke();
      ctx.lineWidth = 9;
      ctx.beginPath(); ctx.moveTo(-58, 8); ctx.lineTo(58, 8); ctx.moveTo(0, 8); ctx.lineTo(0, 58); ctx.stroke();
      ctx.restore();
      if (fp.car && fp.car.lights) {
        var lg = ctx.createRadialGradient(VW / 2, VH * 0.62, 40, VW / 2, VH * 0.62, 520);
        lg.addColorStop(0, "rgba(255,240,180,.20)"); lg.addColorStop(1, "rgba(255,240,180,0)");
        ctx.fillStyle = lg; ctx.fillRect(0, 0, VW, VH);
      }
    }
    function drawDroneOverlay(t) {
      ctx.strokeStyle = "rgba(120,255,170,.75)"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(VW / 2, VH / 2, 44, 0, 6.29); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(VW / 2 - 64, VH / 2); ctx.lineTo(VW / 2 - 24, VH / 2);
      ctx.moveTo(VW / 2 + 24, VH / 2); ctx.lineTo(VW / 2 + 64, VH / 2);
      ctx.moveTo(VW / 2, VH / 2 - 64); ctx.lineTo(VW / 2, VH / 2 - 24);
      ctx.moveTo(VW / 2, VH / 2 + 24); ctx.lineTo(VW / 2, VH / 2 + 64); ctx.stroke();
      /* rotor blur at corners */
      [[70, 54], [VW - 70, 54]].forEach(function (o, i) {
        ctx.fillStyle = "rgba(220,235,255,.5)";
        ctx.beginPath(); ctx.ellipse(o[0], o[1], 52 + Math.sin(t * 46 + i * 2) * 10, 8, 0, 0, 6.29); ctx.fill();
      });
    }
    function drawDoorTransition(t) {
      var u = 1 - Math.max(0, fp.doorAnim) / 0.55;
      ctx.fillStyle = "rgba(6,10,18," + (u * 0.55) + ")"; ctx.fillRect(0, 0, VW, VH);
      ctx.fillStyle = "#8a5a30";
      var w = VW * 0.24 * (1 - u * 0.82);
      ctx.fillRect(VW / 2 - w - 8, VH * 0.16, w, VH * 0.84);
      ctx.fillRect(VW / 2 + 8, VH * 0.16, w, VH * 0.84);
      ctx.fillStyle = "#ffd94d"; ctx.font = "700 22px system-ui, Arial"; ctx.textAlign = "center";
      ctx.fillText("🚪 Opening door…", VW / 2, VH * 0.12);
    }
    function drawWeatherFx(t) {
      if (reduced) t = 0; /* static rain/snow/fog/wind under reduced motion */
      var kind = weatherState.kind;
      var density = quality.level === 2 ? 1 : quality.level === 1 ? 0.55 : 0.28;
      if (kind === "rain" || kind === "storm") {
        var n = Math.floor((kind === "storm" ? 190 : 130) * density);
        ctx.strokeStyle = "rgba(180,215,255,.62)"; ctx.lineWidth = 1.6; ctx.lineCap = "round";
        var slant = weatherState.wind * 26;
        for (var i = 0; i < n; i++) {
          var x = (i * 137.5 + t * (180 + weatherState.wind * 260)) % (VW + 80) - 40;
          var y = (i * 89.3 + t * 620) % (VH + 40) - 20;
          ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - slant * 0.12, y + 17); ctx.stroke();
          if (i % 7 === 0) { /* splash */
            var sy = VH - 24 - (i * 37 % 70), ph = (t * 3 + i) % 1;
            ctx.strokeStyle = "rgba(200,230,255," + (0.55 * (1 - ph)) + ")";
            ctx.beginPath(); ctx.ellipse(x, sy, 3 + ph * 10, 1.4 + ph * 3, 0, 0, 6.29); ctx.stroke();
            ctx.strokeStyle = "rgba(180,215,255,.62)";
          }
        }
        if (!reduced && kind === "storm" && Math.sin(t * 0.7) > 0.985) { ctx.fillStyle = "rgba(255,255,240,.35)"; ctx.fillRect(0, 0, VW, VH); }
      } else if (kind === "snow") {
        drawSnowfall(t, 0.92);
      } else if (kind === "fog") {
        ctx.fillStyle = "rgba(210,222,235,.34)"; ctx.fillRect(0, 0, VW, VH);
        for (var f = 0; f < 5; f++) {
          ctx.fillStyle = "rgba(235,242,250,.16)";
          ctx.beginPath(); ctx.ellipse((f * 280 + t * 18) % (VW + 300) - 150, 90 + f * 58, 230, 34, 0, 0, 6.29); ctx.fill();
        }
      } else if (kind === "wind") {
        ctx.strokeStyle = "rgba(255,255,255,.35)"; ctx.lineWidth = 2;
        for (var w2 = 0; w2 < 22 * density; w2++) {
          var wx = (w2 * 211 + t * 520) % (VW + 160) - 80, wy = 40 + (w2 * 53 % 300);
          ctx.beginPath(); ctx.moveTo(wx, wy); ctx.quadraticCurveTo(wx + 42, wy - 8, wx + 86, wy); ctx.stroke();
        }
      }
    }
    /* ---- interior rendering ---- */
    function drawInterior(t) {
      var zone = fp.interiorZone || ZONES[3];
      var isHouse = zone.id === "house";
      var scene = resolveScene(), litOutside = scene.lit;
      var dark = !fp.lightsOn;
      fp.horizon = 178 + fp.pitch;
      /* walls / floor / ceiling */
      ctx.fillStyle = dark ? "#0a0f18" : isHouse ? "#2a2136" : "#16233a"; ctx.fillRect(0, 0, VW, VH);
      var floorCol = dark ? "#11161f" : isHouse ? "#4a3428" : "#24344d";
      var wallCol = dark ? "#141b28" : shade(zone.c, -0.28);
      groundQuad(-260, -40, 260, 310, floorCol);
      /* floor grid / rug / pool */
      for (var gx = -260; gx <= 260; gx += 52) groundQuad(gx - 1, -40, gx + 1, 310, "rgba(255,255,255,.06)");
      for (var gz = -40; gz <= 310; gz += 50) groundQuad(-260, gz - 1, 260, gz + 1, "rgba(255,255,255,.06)");
      if (isHouse && furniture.rug) groundQuad(-190, 105, -70, 205, "rgba(160,60,90,.75)");
      if (!isHouse && fp.floor === 2) {
        groundQuad(28, 38, 162, 172, "#1d7fb8");
        groundQuad(38, 48, 152, 162, "rgba(120,220,255,.55)");
        for (var rip = 0; rip < 8; rip++) {
          groundCircle(55 + (rip * 29 + t * 14) % 95, 62 + rip * 13, 7 + Math.sin(t * 3 + rip) * 2, "rgba(255,255,255,.28)");
        }
        label3d(95, 30, 26, "🏊 Pool", 8);
        label3d(-140, 34, 26, "🏋️ Gym", 8);
        label3d(205, 28, 26, "🔬 Lab", 8);
        label3d(-185, 160, 24, "🍔 Café", 8);
      }
      /* back + side walls as projected quads */
      function wallQuad(x1, z1, x2, z2, h, col) {
        var a = fpProject(x1, z1, 0, true), b = fpProject(x2, z2, 0, true);
        var c = fpProject(x2, z2, h, true), d = fpProject(x1, z1, h, true);
        if (a && b && c && d) fpPoly([a, b, c, d], col);
      }
      wallQuad(-260, -40, 260, -40, 86, wallCol);
      wallQuad(-260, -40, -260, 310, 86, shade(zone.c, -0.42));
      wallQuad(260, -40, 260, 310, 86, shade(zone.c, -0.36));
      /* windows showing day/night + weather outside */
      [-170, -60, 60, 170].forEach(function (x) {
        var p = fpProject(x, -39, 58);
        if (!p) return;
        var w = Math.max(8, 34 * p.scale), h = Math.max(10, 30 * p.scale);
        ctx.fillStyle = litOutside ? "#0d1c38" : "#9fd4f2";
        ctx.fillRect(p.x - w / 2, p.y - h / 2, w, h);
        ctx.strokeStyle = "rgba(255,255,255,.5)"; ctx.lineWidth = 2;
        ctx.strokeRect(p.x - w / 2, p.y - h / 2, w, h);
        if (weatherState.kind === "rain" || weatherState.kind === "storm") {
          ctx.strokeStyle = "rgba(200,230,255,.8)"; ctx.lineWidth = 1.4;
          for (var r = 0; r < 6; r++) {
            var rx = p.x - w / 2 + ((r * 37 + t * 90) % Math.max(10, w));
            var ry = p.y - h / 2 + ((r * 53 + t * 150) % Math.max(10, h));
            ctx.beginPath(); ctx.moveTo(rx, ry); ctx.lineTo(rx - 2, ry + 9); ctx.stroke();
          }
        }
        if (litOutside) circle(p.x + w * 0.28, p.y - h * 0.28, Math.max(2, 3 * p.scale), "#f4ecd2");
      });
      label3d(0, -38, 92, (isHouse ? "🏠 Your House" : zone.label) + " · Floor " + fp.floor + (fp.lightsOn ? "" : " · lights off"), 9);
      /* objects sorted far-to-near */
      var objs = interiorObjects().filter(function (o) {
        return ["exit", "lights"].indexOf(o.kind) < 0;
      }).sort(function (a, b) { return dist2(cam.x, cam.z, b.x, b.z) - dist2(cam.x, cam.z, a.x, a.z); });
      objs.forEach(function (o) { drawInteriorObject(o, t, dark); });
      /* exit door behind / elevator / stairs signs */
      label3d(0, 292, 34, "🚪 Exit", 8);
      if (!isHouse) { label3d(-232, 250, 34, "🛗 Elevator", 7); label3d(232, 250, 34, "🪜 Stairs", 7); }
      /* visitor NPC in house */
      if (visitor && isHouse) {
        var vp = fpProject(visitor.x, visitor.z, 0);
        if (vp) {
          var vs = Math.min(8, 0.84 * vp.scale);
          var sitting = visitor.stage === "sit";
          figure(vp.x, vp.y, vs, visitor.person.color, sitting ? 0 : Math.sin(t * 8) * 4 * vs, { pose: sitting ? null : "pat", poseT: t, dir: 1 });
          label3d(visitor.x, visitor.z, 40, visitor.person.name + (sitting ? " · sitting 💬" : " · visiting"), 6.5);
        }
      }
      /* ceiling lights */
      if (fp.lightsOn) {
        [-150, 0, 150].forEach(function (x) {
          [40, 150, 250].forEach(function (z) {
            var p = fpProject(x, z, 84);
            if (p) { circle(p.x, p.y, Math.max(3, 5 * p.scale), "rgba(255,244,190,.95)"); }
          });
        });
        var lg = ctx.createRadialGradient(VW / 2, VH * 0.4, 60, VW / 2, VH * 0.4, 640);
        lg.addColorStop(0, "rgba(255,244,200,.13)"); lg.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = lg; ctx.fillRect(0, 0, VW, VH);
      } else {
        ctx.fillStyle = "rgba(2,6,16,.38)"; ctx.fillRect(0, 0, VW, VH);
      }
      /* body/hands unless sitting/swimming */
      if (!fp.sitting && !fp.swimming) {
        var bodyColor = fp.person ? fp.person.color : "#78b2ff";
        ctx.fillStyle = bodyColor;
        ctx.beginPath(); ctx.ellipse(VW / 2, VH + 52, 140, 56, 0, Math.PI, 0); ctx.fill();
      }
      if (fp.swimming) {
        ctx.fillStyle = "rgba(70,190,255,.28)"; ctx.fillRect(0, VH * 0.72, VW, VH * 0.28);
        ctx.fillStyle = "#dff6ff"; ctx.font = "700 18px system-ui, Arial"; ctx.textAlign = "center";
        ctx.fillText("🏊 Swimming — E get out", VW / 2, VH - 86);
      }
      var vg = ctx.createRadialGradient(VW / 2, VH / 2, VH * 0.45, VW / 2, VH / 2, VW * 0.62);
      vg.addColorStop(0, "rgba(0,0,0,0)"); vg.addColorStop(1, "rgba(0,0,0,.4)");
      ctx.fillStyle = vg; ctx.fillRect(0, 0, VW, VH);
      circle(VW / 2, VH / 2, 2.4, "rgba(255,255,255,.55)");
    }
    function drawInteriorObject(o, t, dark) {
      var p = fpProject(o.x, o.z, 0);
      if (!p || p.fwd > 620 || p.x < -200 || p.x > VW + 200) return;
      var near = p.fwd < 260;
      if (o.kind === "rack") {
        drawBox(o.x, o.z, 54, 22, 62, 0, "#1b2636", "#26344a");
        /* blinking LEDs + RAM label */
        var cols = ["#5aff8a", "#ffd94d", "#5ab8ff", "#ff5a7a"];
        for (var r = 0; r < 7; r++) for (var c = 0; c < 5; c++) {
          var lp = fpProject(o.x - 20 + c * 10, o.z + 12, 10 + r * 7);
          if (!lp) continue;
          var on = Math.sin(t * 6 + r * 2.1 + c * 1.3 + o.x) > -0.2;
          circle(lp.x, lp.y, Math.max(1.2, 1.5 * lp.scale), on && !dark ? cols[(r + c) % 4] : "rgba(120,140,160,.5)");
        }
        if (near) label3d(o.x, o.z, 72, "🗄️ " + o.label.replace("RAM server rack", "Rack"), 6);
        return;
      }
      if (o.kind === "computer") {
        drawBox(o.x, o.z, 58, 30, 18, 0, "#5a4632", "#6e563e"); /* desk */
        drawBox(o.x, o.z - 6, 34, 5, 34, 0, "#141c28", "#1d2a3e"); /* monitor */
        var sp = fpProject(o.x, o.z - 2, 30);
        if (sp) {
          var w = Math.max(8, 27 * sp.scale), h = Math.max(6, 17 * sp.scale);
          ctx.fillStyle = dark ? "#12324a" : "#2a7fd4";
          ctx.fillRect(sp.x - w / 2, sp.y - h / 2, w, h);
          ctx.fillStyle = "rgba(255,255,255,.9)";
          ctx.font = "700 " + Math.max(8, 5 * sp.scale) + "px system-ui, Arial"; ctx.textAlign = "center";
          ctx.fillText("NEXUS", sp.x, sp.y + 3);
          for (var ln = 0; ln < 3; ln++) {
            ctx.fillStyle = "rgba(255,255,255,.55)";
            ctx.fillRect(sp.x - w * 0.36, sp.y + h * 0.12 + ln * h * 0.18, w * (0.72 - ln * 0.14), Math.max(1.5, h * 0.07));
          }
        }
        if (near) label3d(o.x, o.z, 48, "🖥️ Computer — E use", 6.5);
        return;
      }
      if (o.kind === "chair" || o.id === "sofa" || o.id === "sofa2") {
        drawBox(o.x, o.z, o.id.indexOf("sofa") >= 0 ? 72 : 30, 30, 20, 0, o.id.indexOf("sofa") >= 0 ? "#7a3a63" : "#33506e");
        drawBox(o.x, o.z - 13, o.id.indexOf("sofa") >= 0 ? 72 : 30, 8, 36, 0, o.id.indexOf("sofa") >= 0 ? "#8f4674" : "#3d5f82");
        if (near) label3d(o.x, o.z, 46, o.icon + " " + o.label, 6.5);
        return;
      }
      if (o.kind === "pool") return; /* drawn as water */
      var dims = {
        vending: [36, 24, 58, "#a03a3a"], coffee: [30, 24, 34, "#6e563e"], elevator: [52, 18, 66, "#8a97a8"],
        stairs: [52, 34, 30, "#5a6a7e"], gym: [44, 30, 26, "#2c7a6b"], lab: [52, 30, 30, "#dfe8f2"],
        cafe: [64, 30, 30, "#9a6a1f"], kitchen: [64, 30, 30, "#7a8a9a"], bed: [62, 84, 20, "#4a6ab0"],
        table: [58, 38, 20, "#6e563e"], tv: [62, 8, 40, "#141c28"], books: [44, 18, 58, "#5a4030"],
        plant: [24, 24, 34, "#2e7d46"], whiteboard: [58, 8, 48, "#eef4fa"], job: [58, 8, 48, "#eef4fa"],
        decorate: [36, 20, 40, "#c44b8a"], invite: [36, 20, 40, "#e8b93e"], keycard: [20, 14, 22, "#ffd94d"]
      }[o.kind] || [36, 28, 34, "#33506e"];
      drawBox(o.x, o.z, dims[0], dims[1], dims[2], 0, dims[3]);
      if (o.kind === "tv") {
        var tp = fpProject(o.x, o.z + 6, 28);
        if (tp) { ctx.fillStyle = "#2a7fd4"; var tw = Math.max(10, 48 * tp.scale); ctx.fillRect(tp.x - tw / 2, tp.y - tw * 0.28, tw, tw * 0.56); }
      }
      if (o.kind === "vending") {
        var vp2 = fpProject(o.x, o.z + 13, 38);
        if (vp2) { ctx.font = Math.max(12, 10 * vp2.scale) + "px system-ui"; ctx.textAlign = "center"; ctx.fillText("🥤🍫", vp2.x, vp2.y); }
      }
      if (near) label3d(o.x, o.z, dims[2] + 14, o.icon + " " + o.label, 6.2);
    }
    /* ---- space rendering ---- */
    function drawPlanet(cx, cy, r, body, t) {
      var cols = body === "mars" ? ["#ff9a6a", "#c6532e", "#7a2e1a"]
        : body === "moon" ? ["#f2f2f2", "#b9bec6", "#767d88"] : ["#8fd4ff", "#2a7fd4", "#123a6e"];
      var g = ctx.createRadialGradient(cx - r * 0.35, cy - r * 0.35, r * 0.1, cx, cy, r);
      g.addColorStop(0, cols[0]); g.addColorStop(0.62, cols[1]); g.addColorStop(1, cols[2]);
      circle(cx, cy, r, g);
      ctx.save();
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, 6.29); ctx.clip();
      if (body === "earth") {
        ctx.fillStyle = "rgba(70,190,110,.9)";
        [[-0.35,-0.2,0.34],[0.25,0.05,0.42],[-0.05,0.42,0.3],[0.48,-0.38,0.24]].forEach(function (o) {
          ctx.beginPath(); ctx.ellipse(cx + o[0] * r, cy + o[1] * r, o[2] * r, o[2] * r * 0.62, 0.5, 0, 6.29); ctx.fill();
        });
        ctx.fillStyle = "rgba(255,255,255,.75)";
        for (var i = 0; i < 7; i++) {
          ctx.beginPath();
          ctx.ellipse(cx + Math.sin(t * 0.08 + i * 1.7) * r * 0.55, cy - r * 0.55 + i * r * 0.17, r * 0.3, r * 0.07, 0, 0, 6.29);
          ctx.fill();
        }
      } else {
        for (var c = 0; c < 16; c++) {
          var a = c * 2.4, rr = r * (0.18 + (c % 5) * 0.15);
          circle(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr * 0.8, r * (0.05 + (c % 3) * 0.025),
            body === "mars" ? "rgba(122,46,26,.55)" : "rgba(110,118,130,.6)");
        }
        if (body === "mars") { ctx.fillStyle = "rgba(255,255,255,.9)"; ctx.beginPath(); ctx.ellipse(cx, cy - r * 0.92, r * 0.34, r * 0.13, 0, 0, 6.29); ctx.fill(); }
      }
      ctx.restore();
      ctx.strokeStyle = "rgba(255,255,255,.28)"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, 6.29); ctx.stroke();
    }
    function drawSpace(t) {
      if (space.phase === "landed") { drawSurface(t); return; }
      ctx.fillStyle = "#02030d"; ctx.fillRect(0, 0, VW, VH);
      var density = quality.level === 2 ? 1 : quality.level === 1 ? 0.6 : 0.35;
      for (var i = 0; i < stars.length * density; i++) {
        var s = stars[i];
        var sx = (s.x + t * (space.phase === "travel" ? 130 : 7)) % VW;
        var sy = (s.y * 1.9) % VH;
        ctx.globalAlpha = 0.45 + 0.55 * Math.abs(Math.sin(t * 1.7 + s.tw));
        circle(sx, sy, s.r, "#ffffff");
        if (space.phase === "travel") {
          ctx.strokeStyle = "rgba(180,220,255,.5)"; ctx.lineWidth = 1.4;
          ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx - 34, sy); ctx.stroke();
        }
      }
      ctx.globalAlpha = 1;
      var shake = space.phase === "launch" && !reduced ? Math.sin(t * 55) * 3 : 0;
      if (space.phase === "launch") {
        var u = Math.min(1, space.alt / 408);
        drawPlanet(VW / 2, VH + 330 - u * 150, 430 - u * 190, "earth", t);
        ctx.fillStyle = "rgba(140,200,255," + (0.5 * (1 - u)) + ")"; ctx.fillRect(0, VH * (0.55 + u * 0.4), VW, VH);
      } else if (space.phase === "travel") {
        var from = space.body, to = space.target || "earth", pr = space.progress;
        drawPlanet(VW * 0.2 - pr * 260, VH * 0.66, 150 * (1 - pr * 0.72), from, t);
        drawPlanet(VW * 0.82, VH * 0.42, 44 + pr * 150, to, t);
        ctx.fillStyle = "#fff"; ctx.font = "700 20px system-ui, Arial"; ctx.textAlign = "center";
        ctx.fillText("🌌 " + from + " → " + to + "  " + Math.round(pr * 100) + "% (simulated)", VW / 2, 42);
      } else if (space.phase === "landing" || space.phase === "returnLanding") {
        var body = space.phase === "returnLanding" ? "earth" : space.body;
        var altU = clamp(space.alt / 408, 0, 1);
        drawPlanet(VW / 2, VH + 260 - altU * 170, 520 - altU * 220, body, t);
      } else { /* orbit */
        drawPlanet(VW / 2, VH + 250, 430, space.body, t);
        if (space.body === "earth") { drawPlanet(VW * 0.84, VH * 0.24, 42, "moon", t); drawPlanet(VW * 0.13, VH * 0.2, 24, "mars", t); }
        if (space.body === "moon") drawPlanet(VW * 0.84, VH * 0.22, 52, "earth", t);
        ctx.fillStyle = "#fff"; ctx.font = "800 24px system-ui, Arial"; ctx.textAlign = "center";
        ctx.fillText("🛰️ Orbiting " + space.body + " (simulation)", VW / 2, 44);
      }
      /* rocket center */
      var rx = VW / 2 + shake, ry = VH * 0.58 + Math.sin(t * 1.4) * 5;
      var flame = space.phase === "launch" || space.phase === "landing" || space.phase === "travel" || space.phase === "returnLanding";
      if (flame) {
        var fl = 62 + Math.sin(t * 42) * 16;
        var fg = ctx.createLinearGradient(0, ry + 52, 0, ry + 52 + fl);
        fg.addColorStop(0, "#fff3b0"); fg.addColorStop(0.45, "#ff9a3d"); fg.addColorStop(1, "rgba(255,80,40,0)");
        ctx.fillStyle = fg;
        ctx.beginPath(); ctx.moveTo(rx - 17, ry + 50); ctx.lineTo(rx, ry + 52 + fl); ctx.lineTo(rx + 17, ry + 50); ctx.closePath(); ctx.fill();
      }
      ctx.fillStyle = "#d9534f";
      [[-1],[1]].forEach(function (o) {
        ctx.beginPath(); ctx.moveTo(rx + o[0] * 20, ry + 18); ctx.lineTo(rx + o[0] * 44, ry + 54); ctx.lineTo(rx + o[0] * 20, ry + 54); ctx.closePath(); ctx.fill();
      });
      var rg = ctx.createLinearGradient(rx - 24, 0, rx + 24, 0);
      rg.addColorStop(0, "#b9c6d4"); rg.addColorStop(0.5, "#ffffff"); rg.addColorStop(1, "#93a6ba");
      ctx.fillStyle = rg;
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(rx - 24, ry - 72, 48, 126, 22); else ctx.rect(rx - 24, ry - 72, 48, 126);
      ctx.fill();
      ctx.fillStyle = "#d9534f";
      ctx.beginPath(); ctx.moveTo(rx - 24, ry - 72); ctx.lineTo(rx, ry - 112); ctx.lineTo(rx + 24, ry - 72); ctx.closePath(); ctx.fill();
      circle(rx, ry - 34, 11, "#7ec3ee");
      ctx.fillStyle = "#24507e"; ctx.font = "800 13px system-ui, Arial"; ctx.textAlign = "center";
      ctx.fillText("NEXUS", rx, ry + 12);
    }
    function drawSurface(t) {
      var mars = space.body === "mars";
      ctx.fillStyle = "#02030d"; ctx.fillRect(0, 0, VW, VH);
      for (var i = 0; i < stars.length; i++) {
        var s = stars[i];
        var sx = ((s.x - space.sangle * 220) % VW + VW) % VW;
        ctx.globalAlpha = 0.5 + 0.5 * Math.abs(Math.sin(t * 1.6 + s.tw));
        circle(sx, s.y * 0.95, s.r, "#ffffff");
      }
      ctx.globalAlpha = 1;
      if (!mars) drawPlanet(VW * 0.82, 72, 40, "earth", t);
      else drawPlanet(VW * 0.82, 64, 22, "moon", t);
      fp.horizon = 190 + fp.pitch;
      ctx.fillStyle = mars ? "#8a3d22" : "#6e747e"; ctx.fillRect(0, fp.horizon, VW, VH - fp.horizon);
      groundQuad(-320, -140, 320, 300, mars ? "#a6532e" : "#838a94");
      for (var gx = -300; gx <= 300; gx += 60) groundQuad(gx - 1, -140, gx + 1, 300, "rgba(0,0,0,.12)");
      /* craters + rocks */
      var rocks = [[-150,-40,20],[120,-70,26],[-60,40,14],[180,60,18],[-210,90,24],[70,150,13],[-120,190,17],[220,190,21]];
      rocks.forEach(function (r) {
        groundCircle(r[0], r[1], r[2], mars ? "rgba(90,38,20,.65)" : "rgba(80,86,96,.7)");
        drawBox(r[0] + 18, r[1] + 10, r[2] * 0.9, r[2] * 0.7, r[2] * 0.55, 0.4, mars ? "#7a341e" : "#5d646e");
      });
      /* lander rocket + flag */
      var lp = fpProject(0, -95, 0);
      if (lp) {
        var s2 = Math.min(5, lp.scale);
        ctx.fillStyle = "#e8eef6"; ctx.fillRect(lp.x - 11 * s2, lp.y - 62 * s2, 22 * s2, 62 * s2);
        ctx.fillStyle = "#d9534f";
        ctx.beginPath(); ctx.moveTo(lp.x - 11 * s2, lp.y - 62 * s2); ctx.lineTo(lp.x, lp.y - 82 * s2); ctx.lineTo(lp.x + 11 * s2, lp.y - 62 * s2); ctx.closePath(); ctx.fill();
        circle(lp.x, lp.y - 44 * s2, Math.max(3, 4 * s2), "#7ec3ee");
        label3d(0, -95, 92, "🚀 Nexus Lander", 7);
      }
      var fp2 = fpProject(52, -55, 0);
      if (fp2) {
        var fs = Math.min(5, fp2.scale);
        ctx.strokeStyle = "#dbe7f5"; ctx.lineWidth = Math.max(2, 1.6 * fs);
        ctx.beginPath(); ctx.moveTo(fp2.x, fp2.y); ctx.lineTo(fp2.x, fp2.y - 34 * fs); ctx.stroke();
        ctx.fillStyle = mars ? "#ff7a4d" : "#4a90d9";
        ctx.fillRect(fp2.x, fp2.y - 34 * fs, 26 * fs, 15 * fs);
        ctx.fillStyle = "#fff"; ctx.font = "700 " + Math.max(8, 5 * fs) + "px system-ui"; ctx.textAlign = "center";
        ctx.fillText("NEXUS", fp2.x + 13 * fs, fp2.y - 24 * fs);
      }
      ctx.fillStyle = "#fff"; ctx.font = "800 22px system-ui, Arial"; ctx.textAlign = "center";
      ctx.fillText((mars ? "🔴 Mars surface" : "🌕 Moon surface") + " · " + (space.surface === "rover" ? "🚙 Rover" : "🧑‍🚀 Spacewalk") + " (simulation)", VW / 2, 38);
      if (space.surface === "rover") {
        ctx.fillStyle = "rgba(10,16,26,.92)";
        ctx.beginPath(); ctx.ellipse(VW / 2, VH + 92, 520, 138, 0, Math.PI, 0); ctx.fill();
        ctx.strokeStyle = "#dbe7f5"; ctx.lineWidth = 11;
        ctx.beginPath(); ctx.arc(VW / 2, VH - 50, 54, 0, 6.29); ctx.stroke();
        ctx.fillStyle = "#5aff8a"; ctx.font = "700 15px system-ui, Arial";
        ctx.fillText("ROVER · O₂ " + Math.round(space.oxygen) + "% · Fuel " + Math.round(space.fuel) + "%", VW / 2, VH - 118);
      } else {
        var bob = fp.moving && !reduced ? Math.abs(Math.sin(fp.bobPhase)) * 12 : 0;
        ctx.fillStyle = "#e8eef6";
        [[150, 1], [VW - 150, -1]].forEach(function (hand) {
          ctx.beginPath(); ctx.ellipse(hand[0], VH - 34 - bob, 30, 20, hand[1] * 0.3, 0, 6.29); ctx.fill();
        });
        ctx.beginPath(); ctx.ellipse(VW / 2, VH + 54, 150, 60, 0, Math.PI, 0); ctx.fill();
      }
    }

    /* ---- Racetrack: long circuit, AI racers, spectate + join race ---- */
    var TRACK_PTS = [
      [-620, 260], [-380, 330], [-60, 300], [260, 350], [560, 290], [700, 120],
      [640, -90], [420, -210], [430, -390], [140, -450], [-180, -410], [-430, -460],
      [-680, -330], [-720, -80], [-660, 110]
    ];
    function trackPoint(s) {
      /* closed Catmull-Rom spline; s in [0,1) */
      var n = TRACK_PTS.length;
      var f = ((s % 1) + 1) % 1 * n, i = Math.floor(f), u = f - i;
      var p0 = TRACK_PTS[(i - 1 + n) % n], p1 = TRACK_PTS[i], p2 = TRACK_PTS[(i + 1) % n], p3 = TRACK_PTS[(i + 2) % n];
      function cr(a, b, c, d) {
        return 0.5 * ((2 * b) + (-a + c) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (-a + 3 * b - 3 * c + d) * u * u * u);
      }
      var x = cr(p0[0], p1[0], p2[0], p3[0]), z = cr(p0[1], p1[1], p2[1], p3[1]);
      var e = 0.0015;
      var f2 = (((s + e) % 1) + 1) % 1 * n, i2 = Math.floor(f2), u2 = f2 - i2;
      var q0 = TRACK_PTS[(i2 - 1 + n) % n], q1 = TRACK_PTS[i2], q2 = TRACK_PTS[(i2 + 1) % n], q3 = TRACK_PTS[(i2 + 2) % n];
      function cr2(a, b, c, d) { return 0.5 * ((2 * b) + (-a + c) * u2 + (2 * a - 5 * b + 4 * c - d) * u2 * u2 + (-a + 3 * b - 3 * c + d) * u2 * u2 * u2); }
      var x2 = cr2(q0[0], q1[0], q2[0], q3[0]), z2 = cr2(q0[1], q1[1], q2[1], q3[1]);
      return { x: x, z: z, angle: Math.atan2(z2 - z, x2 - x) };
    }
    var TRACK_LEN = 5200; /* approx metres, simulated */
    var track = { phase: "spectate", camMode: "trackside", timer: 0, raceTime: 0, lapsToWin: 3,
      playerDriving: false, message: "", cars: [] };
    function resetTrackCars() {
      var names = ["You · Silver Coupe", "Leo Park", "Maya Chen", "Rosa Diaz", "Kai Tanaka", "Sam Ortiz", "Nova Reyes", "Ben Carter"];
      var colors = ["#c7ccd4", "#d9534f", "#4a90d9", "#e8b93e", "#5cb87a", "#c4a6ff", "#ff9a3d", "#78b2ff"];
      track.cars = names.map(function (name, i) {
        var s = 0.985 - Math.floor(i / 2) * 0.012;
        var pt = trackPoint(s);
        var lat = i % 2 ? 17 : -17;
        return { name: name, color: colors[i], silver: i === 0, isPlayer: i === 0,
          s: s, lat: lat, speed: 0, topSpeed: 0.0215 + (i === 0 ? 0.0012 : Math.random() * 0.0022),
          lap: 0, progress: s, /* lap 0 = on grid / first lap not yet started; display max(1,lap) */ lastLap: null, bestLap: null, lapStart: 0, finished: false,
          x: pt.x - Math.sin(pt.angle) * lat, z: pt.z + Math.cos(pt.angle) * lat,
          angle: pt.angle, vx: 0, vz: 0, model: name, lights: true, drift: 0 };
      });
      track.raceTime = 0; track.phase = "spectate"; track.playerDriving = false;
    }
    resetTrackCars();
    function enterTrack() {
      if (fp.mode !== "walk" || !guardTransition()) return;
      fp.mode = "track"; track.phase = "spectate"; track.camMode = "trackside";
      if (!track.cars.length || track.phase === "finished" || track.cars.some(function (c) { return c.finished; })) resetTrackCars();
      toast("🏁 Nexus Grand Circuit — spectating AI racers. Join Race to drive the Silver Coupe vs AI!");
      questDone("driveCar");
    }
    function exitTrack() {
      if (fp.mode !== "track" || !guardTransition()) return;
      fp.mode = "walk"; fp.x = 1020; fp.z = 96; fp.angle = Math.PI / 2; track.playerDriving = false;
    }
    function startRace() {
      if (fp.mode !== "track" || track.phase === "countdown" || track.phase === "racing") return;
      var driving = track.playerDriving;
      resetTrackCars(); track.playerDriving = driving;
      track.phase = "countdown"; track.timer = 3.2;
      toast("🚦 Start lights… get ready!");
    }
    function joinRace() {
      if (fp.mode !== "track") return;
      track.playerDriving = true; track.camMode = "chase";
      if (track.phase === "spectate" || track.phase === "finished") startRace(); /* finished: restart fresh */
      toast("🏎️ You're in! Silver Coupe vs 7 AI — WASD drive, Shift drift, C camera, E spectate");
      updateWorldHud(true);
    }
    function trackLeaderboard() {
      return track.cars.slice().sort(function (a, b) {
        return (b.lap + b.s) - (a.lap + a.s);
      });
    }
    function fmtTime(sec) {
      if (sec == null || !isFinite(sec)) return "--:--.-";
      var m = Math.floor(sec / 60), s = sec - m * 60;
      return m + ":" + (s < 10 ? "0" : "") + s.toFixed(1);
    }
    function trackStep(dt) {
      if (track.phase === "countdown") {
        track.timer -= dt;
        if (track.timer <= 0) { track.phase = "racing"; track.raceTime = 0; track.cars.forEach(function (c) { c.lapStart = 0; }); toast("🟢 GO GO GO!"); }
      }
      if (track.phase === "racing") track.raceTime += dt;
      var racing = track.phase === "racing";
      track.cars.forEach(function (car, idx) {
        if (car.isPlayer && track.playerDriving) {
          if (racing) {
            var ax = inputAxes();
            var steer = (fp.keys.a || fp.keys.arrowleft || touchState.left ? -1 : 0) +
                        (fp.keys.d || fp.keys.arrowright || touchState.right ? 1 : 0) + fp.joyX * 0.7 + fp.turnBtn;
            simStepCar(car, { throttle: clamp(ax.fwd + (touchState.gas ? 1 : 0), -1, 1),
              steer: clamp(steer, -1, 1), brake: !!touchState.brake, handbrake: !!fp.keys.shift }, dt * 2.1);
            /* find nearest spline progress approx via local search */
            var bestS = car.s, bestD = 1e18;
            for (var k = -30; k <= 30; k++) {
              var cand = car.s + k * 0.0016, pt = trackPoint(cand);
              var d = dist2(car.x, car.z, pt.x, pt.z);
              if (d < bestD) { bestD = d; bestS = ((cand % 1) + 1) % 1; }
            }
            var prevS = car.s; car.s = bestS;
            if (prevS > 0.9 && car.s < 0.1) completeLap(car);
            var center = trackPoint(car.s);
            var off = Math.sqrt(dist2(car.x, car.z, center.x, center.z));
            if (off > 46) { car.vx *= Math.exp(-1.4 * dt); car.vz *= Math.exp(-1.4 * dt); } /* grass slows */
            car.x = clamp(car.x, -860, 860); car.z = clamp(car.z, -580, 520);
          }
          return;
        }
        /* AI: follow spline, corner braking via curvature proxy, overtaking wiggle */
        var ahead = trackPoint(car.s + 0.018), here = trackPoint(car.s);
        var curve = Math.abs(((ahead.angle - here.angle + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
        var target = racing || track.phase === "spectate" ? car.topSpeed * (curve > 0.16 ? 0.52 : curve > 0.08 ? 0.74 : 1) : 0;
        if (track.phase === "spectate") target *= 0.82; /* demo laps while spectating */
        car.speed += clamp(target - car.speed, -dt * 0.012, dt * 0.006);
        var prev = car.s;
        car.s = (car.s + car.speed * dt) % 1;
        if (prev > 0.9 && car.s < 0.1 && racing) completeLap(car);
        car.lat += Math.sin(performance.now() / 2400 + idx * 2.1) * dt * 3.2;
        car.lat = clamp(car.lat, -24, 24);
        var pt2 = trackPoint(car.s);
        car.x = pt2.x - Math.sin(pt2.angle) * car.lat;
        car.z = pt2.z + Math.cos(pt2.angle) * car.lat;
        car.angle = pt2.angle;
        car.vx = Math.cos(car.angle) * car.speed * TRACK_LEN;
        car.vz = Math.sin(car.angle) * car.speed * TRACK_LEN;
      });
      if (racing) {
        var winner = track.cars.filter(function (c) { return c.lap > track.lapsToWin; })[0];
        if (winner) {
          track.phase = "finished"; winner.finished = true;
          toast("🏁 " + winner.name + " wins the Nexus Grand Prix!");
          if (winner.isPlayer) { sim.coins += 150; sim.fun = 100; saveSim(); }
        }
      }
      fp.moving = track.playerDriving && Math.abs(track.cars[0].speed || 0) > 2;
      /* HUD refreshed once per frame via updateWorldHud (10 Hz), not per substep */
    }
    function completeLap(car) {
      var lapTime = track.raceTime - car.lapStart;
      /* lap 0 crossing the line only starts lap 1 — no lap time yet */
      if (car.lap >= 1 && lapTime > 5) {
        car.lastLap = lapTime;
        if (!car.bestLap || lapTime < car.bestLap) car.bestLap = lapTime;
      }
      car.lap++; car.lapStart = track.raceTime;
      if (car.lap > track.lapsToWin) car.finished = true;
      if (car.isPlayer) toast("🏁 Lap " + Math.min(Math.max(1, car.lap), track.lapsToWin) + "/" + track.lapsToWin + " · last " + fmtTime(car.lastLap) + " · best " + fmtTime(car.bestLap));
    }
    var trackEl = null;
    function ensureTrackHud() {
      if (trackEl) return trackEl;
      trackEl = document.createElement("div"); trackEl.className = "nfp-track"; trackEl.hidden = true;
      trackEl.innerHTML = '<div class="nfp-track-info"></div><div class="nfp-leaderboard"></div>' +
        '<div class="nfp-dash-btns"><button type="button" data-track="join">🏎️ Join Race</button>' +
        '<button type="button" data-track="start">🚦 Start Race</button>' +
        '<button type="button" data-track="cam">🎥 Spectate Cam</button>' +
        '<button type="button" data-track="exit">E Exit Track</button></div>';
      fpHud.appendChild(trackEl);
      trackEl.addEventListener("click", function (ev) {
        var b = ev.target.closest("[data-track]"); if (!b) return;
        if (b.dataset.track === "join") joinRace();
        else if (b.dataset.track === "start") startRace();
        else if (b.dataset.track === "exit") exitTrack();
        else if (b.dataset.track === "cam") cycleTrackCam();
      });
      return trackEl;
    }
    function cycleTrackCam() {
      var modes = track.playerDriving ? ["chase", "hood", "orbit"] : ["trackside", "chaseLeader", "onboardAI", "overview"];
      var cur = track.playerDriving ? fp.camMode : track.camMode;
      var next = modes[(modes.indexOf(cur) + 1) % modes.length];
      if (track.playerDriving) { fp.camMode = next; fp.chase = next === "chase"; }
      else track.camMode = next;
      toast("🎥 Camera: " + next);
    }
    var trackInfoEl = null, trackBoardEl = null, trackJoinBtn = null;
    function updateTrackHud() {
      ensureTrackHud();
      if (!trackInfoEl) {
        trackInfoEl = trackEl.querySelector(".nfp-track-info");
        trackBoardEl = trackEl.querySelector(".nfp-leaderboard");
        trackJoinBtn = trackEl.querySelector('[data-track="join"]');
      }
      trackEl.hidden = fp.mode !== "track";
      if (fp.mode !== "track") return;
      var player = track.cars[0];
      var pos = trackLeaderboard().indexOf(player) + 1;
      var lights = track.phase === "countdown" ? "🔴".repeat(Math.max(1, Math.ceil(track.timer))) + " start lights"
        : track.phase === "racing" ? "🟢 Racing · " + fmtTime(track.raceTime)
        : track.phase === "finished" ? "🏁 Finished" : "👀 Spectating AI demo laps";
      setHudText(trackInfoEl,
        "🏁 Nexus Grand Circuit · " + lights + " · You P" + pos + " · Lap " + Math.min(Math.max(1, player.lap), track.lapsToWin) + "/" + track.lapsToWin +
        " · Last " + fmtTime(player.lastLap) + " · Best " + fmtTime(player.bestLap) +
        " · " + Math.round(Math.abs(player.speed || 0) * 0.85) + " mph · cam " + (track.playerDriving ? fp.camMode : track.camMode));
      if (trackJoinBtn) setHudText(trackJoinBtn, track.phase === "finished" ? "🏎️ Restart Race" : "🏎️ Join Race");
      var board = trackLeaderboard().map(function (c, i) {
        return '<div class="' + (c.isPlayer ? "me" : "") + '">P' + (i + 1) + " " + c.name + " · Lap " + Math.min(Math.max(1, c.lap), track.lapsToWin) + "</div>";
      }).join("");
      if (trackBoardEl._lastHtml !== board) { trackBoardEl._lastHtml = board; trackBoardEl.innerHTML = board; }
    }
    function setTrackCam() {
      var leader = trackLeaderboard()[0], player = track.cars[0];
      if (track.playerDriving) {
        if (fp.camMode === "orbit") {
          var oa = player.angle + Math.PI + fp.camYaw * 2.2;
          cam.x = player.x + Math.cos(oa) * 86; cam.z = player.z + Math.sin(oa) * 86;
          cam.angle = Math.atan2(player.z - cam.z, player.x - cam.x); cam.eye = 48;
        } else if (fp.camMode === "hood") {
          cam.x = player.x + Math.cos(player.angle) * 14; cam.z = player.z + Math.sin(player.angle) * 14;
          cam.angle = player.angle + fp.camYaw; cam.eye = 27;
        } else {
          cam.x = player.x - Math.cos(player.angle) * 68; cam.z = player.z - Math.sin(player.angle) * 68;
          cam.angle = player.angle + fp.camYaw * 0.35; cam.eye = 40;
        }
      } else if (track.camMode === "chaseLeader") {
        cam.x = leader.x - Math.cos(leader.angle) * 72; cam.z = leader.z - Math.sin(leader.angle) * 72;
        cam.angle = leader.angle; cam.eye = 42;
      } else if (track.camMode === "onboardAI") {
        cam.x = leader.x + Math.cos(leader.angle) * 12; cam.z = leader.z + Math.sin(leader.angle) * 12;
        cam.angle = leader.angle; cam.eye = 28;
      } else if (track.camMode === "overview") {
        cam.x = 0; cam.z = 620; cam.angle = -Math.PI / 2; cam.eye = 260;
      } else { /* trackside: fixed cameras near leader sector */
        var pt = trackPoint(leader.s);
        cam.x = pt.x - Math.sin(pt.angle) * 130; cam.z = pt.z + Math.cos(pt.angle) * 130;
        cam.angle = Math.atan2(leader.z - cam.z, leader.x - cam.x); cam.eye = 54;
      }
      fp.horizon = track.camMode === "overview" && !track.playerDriving ? 300 : 186 + fp.pitch;
    }
    function drawTrack(t) {
      setTrackCam();
      var scene = resolveScene(), lit = scene.lit;
      var g = ctx.createLinearGradient(0, 0, 0, Math.max(80, fp.horizon + 80));
      g.addColorStop(0, scene.pal[0]); g.addColorStop(1, scene.pal[1]);
      ctx.fillStyle = g; ctx.fillRect(0, 0, VW, VH);
      if (lit) for (var si = 0; si < 90; si++) { var st = stars[si]; ctx.globalAlpha = 0.6; circle(st.x, st.y * 0.8, st.r, "#fff"); }
      ctx.globalAlpha = 1;
      ctx.fillStyle = lit ? "#17301f" : "#2e7d46"; ctx.fillRect(0, fp.horizon, VW, VH - fp.horizon);
      groundQuad(-950, -620, 950, 620, lit ? "#1d4030" : "#35934f");
      /* track ribbon + curbs + pit lane */
      var segs = quality.level === 2 ? 140 : 90;
      for (var i = 0; i < segs; i++) {
        var s1 = i / segs, s2 = (i + 1) / segs;
        var a = trackPoint(s1), b = trackPoint(s2);
        function edge(pt, lat) { return fpProject(pt.x - Math.sin(pt.angle) * lat, pt.z + Math.cos(pt.angle) * lat, 0, true); }
        var l1 = edge(a, -38), r1 = edge(a, 38), l2 = edge(b, -38), r2 = edge(b, 38);
        if (l1 && r1 && l2 && r2 && Math.max(l1.fwd, r1.fwd) < 1500) {
          fpPoly([l1, r1, r2, l2], i % 2 ? "#3c424c" : "#434a55");
          var cl1 = edge(a, -42), cl2 = edge(b, -42), cr1 = edge(a, 42), cr2 = edge(b, 42);
          fpPoly([cl1, l1, l2, cl2], i % 2 ? "#d9534f" : "#f2f2f2");
          fpPoly([r1, cr1, cr2, r2], i % 2 ? "#f2f2f2" : "#d9534f");
        }
      }
      /* start/finish line + gantry */
      var start = trackPoint(0);
      for (var sq = 0; sq < 8; sq++) {
        var lat1 = -38 + sq * 9.5;
        var p1 = fpProject(start.x - Math.sin(start.angle) * lat1, start.z + Math.cos(start.angle) * lat1, 0, true);
        var p2 = fpProject(start.x - Math.sin(start.angle) * (lat1 + 9.5), start.z + Math.cos(start.angle) * (lat1 + 9.5), 0, true);
        var p3 = fpProject(start.x + Math.cos(start.angle) * 12 - Math.sin(start.angle) * (lat1 + 9.5), start.z + Math.sin(start.angle) * 12 + Math.cos(start.angle) * (lat1 + 9.5), 0, true);
        var p4 = fpProject(start.x + Math.cos(start.angle) * 12 - Math.sin(start.angle) * lat1, start.z + Math.sin(start.angle) * 12 + Math.cos(start.angle) * lat1, 0, true);
        if (p1 && p2 && p3 && p4) fpPoly([p1, p2, p3, p4], sq % 2 ? "#111" : "#fff");
      }
      label3d(start.x, start.z, 74, "🏁 START / FINISH", 10);
      /* grandstand + pit buildings + trees */
      var gs = trackPoint(0.03);
      drawBox(gs.x - Math.sin(gs.angle) * -120, gs.z + Math.cos(gs.angle) * -120, 260, 54, 64, gs.angle, "#33506e", "#24384c");
      label3d(gs.x - Math.sin(gs.angle) * -120, gs.z + Math.cos(gs.angle) * -120, 82, "🏟️ GRANDSTAND", 10);
      var pit = trackPoint(0.965);
      drawBox(pit.x - Math.sin(pit.angle) * 105, pit.z + Math.cos(pit.angle) * 105, 300, 42, 38, pit.angle, "#5a4a6e", "#40345a");
      label3d(pit.x - Math.sin(pit.angle) * 105, pit.z + Math.cos(pit.angle) * 105, 54, "🔧 PIT LANE", 9);
      groundQuad(pit.x - 170, pit.z + 62, pit.x + 170, pit.z + 88, "#4a5058");
      [[0.18, "Turn 1"], [0.38, "Back Straight"], [0.55, "Hairpin"], [0.74, " Esses"], [0.9, "Final Corner"]].forEach(function (c) {
        var pt = trackPoint(c[0]); label3d(pt.x, pt.z, 42, c[1], 8);
      });
      for (var ti = 0; ti < 26; ti++) {
        var tp = trackPoint(ti / 26), side = ti % 2 ? 86 : -86;
        var tx = tp.x - Math.sin(tp.angle) * side, tz = tp.z + Math.cos(tp.angle) * side;
        var pr = fpProject(tx, tz, 0);
        if (!pr || pr.fwd > 900 || pr.x < -80 || pr.x > VW + 80) continue;
        var ts = Math.min(6, pr.scale);
        ctx.fillStyle = "#5a4030"; ctx.fillRect(pr.x - ts, pr.y - 12 * ts, 2 * ts, 12 * ts);
        circle(pr.x, pr.y - 20 * ts, 9 * ts, lit ? "#17402a" : "#2e7d46");
      }
      /* cars far-to-near (reuse facility car renderer; silver coupe included) */
      var savedMode = fp.mode, savedCar = fp.car;
      track.cars.slice().sort(function (a, b) { return dist2(cam.x, cam.z, b.x, b.z) - dist2(cam.x, cam.z, a.x, a.z); })
        .forEach(function (car) {
          if (car.isPlayer && track.playerDriving && fp.camMode === "hood") return;
          fp.mode = "walk"; fp.car = null;
          drawCar3d(car, t, lit);
          var pos = trackLeaderboard().indexOf(car) + 1;
          label3d(car.x, car.z, 34, "P" + pos + " " + car.name.split(" · ")[0], 6);
        });
      fp.mode = savedMode; fp.car = savedCar;
      if (track.playerDriving && fp.camMode === "hood") drawCarCockpit(t);
      if (track.phase === "countdown") {
        ctx.fillStyle = "rgba(6,10,18,.45)"; ctx.fillRect(0, 0, VW, VH);
        for (var li = 0; li < 3; li++) {
          circle(VW / 2 - 70 + li * 70, VH * 0.3, 27, li < Math.ceil(track.timer) ? "#ff2a3c" : "#3a424c");
        }
        ctx.fillStyle = "#fff"; ctx.font = "900 34px system-ui, Arial"; ctx.textAlign = "center";
        ctx.fillText("GET READY…", VW / 2, VH * 0.3 + 82);
      }
      drawWeatherFx(t);
      var vg = ctx.createRadialGradient(VW / 2, VH / 2, VH * 0.45, VW / 2, VH / 2, VW * 0.62);
      vg.addColorStop(0, "rgba(0,0,0,0)"); vg.addColorStop(1, "rgba(0,0,0,.38)");
      ctx.fillStyle = vg; ctx.fillRect(0, 0, VW, VH);
    }

    /* ---- clicking / hovering: people first, then buildings ---- */
    function toVirtual(ev) {
      var r = canvas.getBoundingClientRect();
      var sx = r.width / (view.w || r.width), sy = r.height / (view.h || r.height);
      return {
        x: ((ev.clientX - r.left) / sx - view.ox) / view.s,
        y: ((ev.clientY - r.top) / sy - view.oy) / view.s
      };
    }
    canvas.addEventListener("keydown", function (ev) {
      if (fp.active) return; /* fpKeyDown owns keys in first-person */
      if (ev.key === "Enter" || ev.key === " ") {
        ev.preventDefault();
        showChoice(hoverPerson || people[0]);
      }
    });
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
    /* Deep link: ?facility=car|rocket|house|track auto-enters first-person
       at that destination. Unknown values are ignored. */
    (function deepLink() {
      var target = null;
      try { target = new URLSearchParams(location.search).get("facility"); } catch (e) {}
      if (["car", "rocket", "house", "track"].indexOf(target) < 0) return;
      if (!shown) { shown = true; paintToggle(); resize(); }
      enterFirstPerson(people[0]);
      if (!fp.active) return;
      if (target === "car") { fp.x = parkedCars[0].x + 44; fp.z = parkedCars[0].z + 20; enterCar(parkedCars[0]); }
      else if (target === "rocket") { fp.x = rocketPad.x + 46; fp.z = rocketPad.z + 14; enterRocket(); }
      else if (target === "house") { fp.x = house.doorX; fp.z = 226; enterBuilding(house); }
      else if (target === "track") { fp.x = 1020; fp.z = 96; enterTrack(); }
      updatePrompt(); updateWorldHud(true);
      if (host.scrollIntoView) host.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "center" });
    })();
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
      people: people.map(function (p) { return { name: p.name, role: p.role, routine: routineFor(p) }; }),
      worldState: function () {
        return { mode: fp.mode, x: Math.round(fp.x), z: Math.round(fp.z), floor: fp.floor,
          car: fp.car ? fp.car.model : null, droneAlt: Math.round(drone.alt), battery: Math.round(drone.battery),
          space: { phase: space.phase, body: space.body, fuel: Math.round(space.fuel), surface: space.surface },
          track: { phase: track.phase, camMode: track.camMode, driving: track.playerDriving, leaderboard: trackLeaderboard().map(function(c){return c.name;}) },
          inventory: fp.inventory.slice(), quests: Object.assign({}, fp.questFlags), prompt: fp.prompt ? fp.prompt.label : null };
      },
      interact: interact, useHeld: useHeld,
      teleport: function (x, z) { if (fp.mode === "walk") { fp.x = clamp(x, 18, VW - 18); fp.z = clamp(z, 10, 305); } },
      launchRocket: launchRocket, travelTo: travelTo, landSpace: landSpace, returnEarth: returnEarth
    };
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
