/* 🏭 Facility Interactive World registry — 70 hand-written entries on top of
   24,889 = 24,959. Vehicles, drone, interiors/computers/RAM, spaceflight,
   interactive world, weather, house visits, sim-life, stability. */
(function () {
  "use strict";
  var F = window.NexusQuantumFeatures = window.NexusQuantumFeatures || [];
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>\"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function entry(id, icon, name, desc) {
    F.push({
      id: "facility-" + id, icon: icon, name: name, desc: desc, cat: "🏭 Facility World", v3: true,
      mount: function (el) {
        var deep = /car|drive|silver|drift|chase|lights-horn|touch-vehicles/.test(id) ? "?facility=car"
          : /rocket|launch|orbit|moon|mars|rover/.test(id) ? "?facility=rocket"
          : /house|decorate|visit|invite|gift/.test(id) ? "?facility=house"
          : /circuit|grandstand|racer|spectate|join-race|start-lights|lap|leaderboard|track|grand-prix/.test(id) ? "?facility=track" : "";
        el.innerHTML = '<p style="line-height:1.6">' + esc(desc) + '</p><p><a class="fs-btn" style="display:inline-block;text-decoration:none" href="/' + deep + '#nexusFacility">Open Facility World →</a></p>' +
          '<p style="opacity:.8">Tap a person → 👁️ Go first-person, then walk to it and press E (or tap the prompt).</p>';
      }
    });
  }
  /* vehicles + drone + interiors + space (24) */
  entry("walk-to-car", "🚗", "Walk to a Car & Enter", "First-person: walk to parked cars, press E / tap prompt to get in.");
  entry("drive-cars", "🏎️", "Drive Facility Cars", "Six models/colors incl. the silver Drift Kings coupe. WASD/arrows/touch pedals, steering, speedometer.");
  entry("silver-coupe", "🩶", "Silver Coupe — Drift Kings Car", "Silver sports coupe, dark glass canopy, red rear light bar, headlights — same car as Drift Kings, drivable in the world.");
  entry("chase-cam", "🎥", "Chase Camera Behind Car", "Default view from behind the car (never top-down). C cycles chase / hood / orbit.");
  entry("car-drift", "💨", "Facility Car Drift Physics", "Velocity/grip model: Shift handbrake drifts, wet/snow roads slide more.");
  entry("car-lights-horn", "💡", "Headlights & Horn", "F toggles headlight beams, H honks (synthesized), brake light bar glows.");
  entry("drone-pad", "🛸", "Drone Pad", "East pad: walk up, E to enter the drone.");
  entry("fly-drone", "🚁", "Fly the Drone", "WASD + Space up / Shift down, drag turn, tilt/roll, rotor blur, camera drone view.");
  entry("drone-battery", "🔋", "Drone Battery & Landing", "Battery drains flying, recharges on pad; E lands, low-battery auto-descend.");
  entry("enter-buildings", "🏢", "Enter Facility Buildings", "Open doors with E, walk inside every building.");
  entry("interior-computers", "🖥️", "Interior Computers & Desks", "Rows of desks/monitors inside; E opens a working terminal overlay.");
  entry("ram-racks", "🗄️", "RAM Server Racks", "Blinking LED racks labeled 128–384GB RAM (simulated stats, honestly labeled).");
  entry("terminal-search-ai", "✦", "Computer Terminal: Search + Nexus AI", "In-world terminal with real Nexus search (same tab, like Google/Bing) and Nexus AI chat.");
  entry("terminal-monitor", "📊", "Computer System Monitor", "Live simulated CPU/RAM/rack telemetry — never reads your real device.");
  entry("touch-vehicles", "📱", "Touch Vehicle Controls", "Joystick + pedals + prompt buttons for car, drone, rocket and interiors on mobile.");
  entry("minimap-vehicles", "🗺️", "Minimap Vehicle Markers", "Cars, drone, rocket and building doors marked on the first-person minimap.");
  entry("rocket-pad", "🚀", "Rocket Pad — GO TO SPACE", "West pad: E enter rocket, SPACE/tap Launch.");
  entry("launch-countdown", "⏱️", "Launch Countdown & Liftoff", "3-2-1 countdown, flame, shake, Earth receding (simulation).");
  entry("orbit-earth", "🛰️", "Orbit Earth", "Orbit HUD: altitude, speed, fuel (simulated). Choose Moon or Mars.");
  entry("travel-moon", "🌕", "Travel to the Moon", "Simulated transfer with progress, stars and Earth shrinking behind you.");
  entry("land-moon", "🌙", "Land on the Moon", "Descent, lander, flag, Earth in the black sky.");
  entry("travel-mars", "🔴", "Travel to Mars", "Simulated interplanetary transfer from Earth or Moon orbit.");
  entry("land-mars", "🪐", "Land on Mars", "Red surface, craters, polar cap view on approach.");
  entry("rover-spacewalk", "🧑‍🚀", "Rover & Spacewalk", "Drive the rover or toggle low-gravity spacewalk (T), oxygen simulated, R returns home.");
  /* interactive world (16) */
  entry("open-doors", "🚪", "Open Doors", "Animated doors into buildings and your house.");
  entry("sit-chairs", "🪑", "Sit on Chairs & Sofas", "E to sit (camera lowers), E to stand.");
  entry("pickup-objects", "🎒", "Pick Up & Use Objects", "Coffee, snacks, drinks, keycard, gifts — inventory + U to use.");
  entry("inventory", "🧺", "Facility Inventory", "Held items shown in HUD; use them anywhere.");
  entry("npc-routines", "👥", "NPC Jobs & Daily Routines", "14 facility people with roles; routines change by time of day, greetings name their activity.");
  entry("day-night-lights", "🌗", "Day/Night + Interior Lights", "Campus follows local time; interior windows show outside, light switch toggles rooms.");
  entry("weather", "🌦️", "Weather: Rain, Snow, Fog, Wind, Storm", "Auto + manual weather picker; affects driving grip and NPC behavior.");
  entry("elevator", "🛗", "Elevator Between Floors", "Ride to Floor 2: gym, pool, lab, café.");
  entry("stairs-floors", "🪜", "Stairs & Two Floors", "Stairs also connect floors; layout/rooms differ per floor.");
  entry("light-switches", "💡", "Light Switches", "Toggle interior lights; monitors/racks glow in the dark.");
  entry("vending-food", "🥤", "Vending Machines & Food", "Snacks/drinks/café/kitchen restore hunger; sim coins only, no real money.");
  entry("gym-room", "🏋️", "Gym Room", "Treadmill and weights upstairs — fun up, energy down.");
  entry("pool-room", "🏊", "Pool Room", "Get in and swim (E), ripples and splash overlay.");
  entry("lab-room", "🔬", "Lab Room", "Microscope and lab bench experiments (simulated), keycard downstairs.");
  entry("quests", "🎯", "Quests & Objectives", "12 objectives with progress, badges and free sim-coin rewards.");
  entry("map-fast-travel", "🧭", "Map & Fast Travel Points", "M / 🗺️ map: parking, drone, rocket, house, buildings, gym — tap to travel.");
  /* weather detail + house visits (10) */
  entry("rain-splashes", "🌧️", "Rain Splashes, Puddles & Ripples", "Drops hit ground with splash rings; puddles ripple, wet ground shines.");
  entry("npc-umbrellas", "☂️", "NPC Umbrellas & Run for Cover", "People pop umbrellas and hurry in rain/storms.");
  entry("snow-piles", "❄️", "Snow Piles Up", "Snow depth accumulates on ground, roofs and cars over time; melts when clear.");
  entry("footprints-tracks", "👣", "Footprints & Tire Tracks in Snow", "Walking/driving leaves fading prints and tracks.");
  entry("storm-wind-fog", "⛈️", "Storms, Wind & Fog", "Lightning flashes, wind streaks/drone drift, fog banks.");
  entry("player-house", "🏠", "Your House in the World", "Enter your house: living room, kitchen, bedroom, home computer.");
  entry("decorate-house", "🛋️", "Decorate & Furniture", "Add/remove sofa, TV, rug, plant, bookshelf and more — saved in browser.");
  entry("npc-visits", "🔔", "NPC House Visits", "Invite an NPC: doorbell, they walk in, sit, chat, bring gifts, then leave.");
  entry("invite-button", "💌", "Invite NPC Button", "Invite from inside your house; friendship grows per visit.");
  entry("house-gifts", "🎁", "Visitor Gifts", "Guests may bring a gift — open it with U for sim coins.");
  /* sim-life + stability (10) */
  entry("sim-needs", "⚡", "Sim Needs: Energy/Hunger/Fun/Social", "Life-sim needs decay and restore via sleep, food, play and chat.");
  entry("jobs-shifts", "💼", "Jobs & Facility Shifts", "Work a shift at the job board for free sim coins.");
  entry("sim-coins", "🪙", "Money-Free Sim Coins", "Earn from quests/shifts/lab; spend on snacks/café. No real money, ever.");
  entry("friendship", "💛", "Relationships & Friendship", "Friendship points per NPC from visits and chats; quest at 30.");
  entry("life-events", "🎉", "Life Events", "Random picnic/concert/gift events while you play.");
  entry("search-affects-world", "🔍", "Search Actions Affect the World", "Search rain/snow/food/space/car/music and the facility reacts.");
  entry("fixed-timestep", "🛡️", "No-Glitch Fixed-Timestep Physics", "120Hz substeps, iterative collision resolve, no tunneling/fall-through.");
  entry("state-guards", "🔒", "Guarded Enter/Exit Transitions", "Car/drone/rocket/computer state machine guards — no double-enter glitches.");
  entry("respawn-reset", "↺", "Respawn / Reset Button", "One tap resets you, vehicles and rocket to a clean state.");
  entry("auto-quality", "📈", "FPS Cap + Auto Quality Scale", "60 FPS cap; particle density auto-scales to keep mobile smooth.");
  /* racetrack (10) */
  entry("grand-circuit", "🏁", "Nexus Grand Circuit Racetrack", "Much bigger long circuit: straights, hairpin, esses, final corner. Gate by Racing building / fast travel.");
  entry("track-grandstand", "🏟️", "Grandstand & Pit Lane", "Grandstand, pit buildings and pit lane at start/finish.");
  entry("ai-racers", "🤖", "AI Racers Race On Their Own", "7 AI racers run demo laps while you spectate; corner braking and overtaking wiggle.");
  entry("spectate-cams", "🎥", "Spectate Camera Modes", "Trackside, chase leader, onboard AI and overview cameras (C).");
  entry("join-race", "🏎️", "Join Race vs AI", "Drive the silver coupe yourself against 7 AI racers (J / Join Race).");
  entry("start-lights", "🚦", "Start Lights Countdown", "Red start lights, then GO — grid start with 8 cars.");
  entry("lap-timer", "⏱️", "Lap Timer — Last & Best", "Live lap timing, lap count and race clock.");
  entry("leaderboard", "🏆", "Live Leaderboard & Positions", "P1–P8 positions update as cars lap; your position highlighted.");
  entry("track-cameras-drive", "📷", "Race Cameras: Chase/Hood/Orbit", "Behind-car chase default, hood and orbit while racing (C).");
  entry("grand-prix-win", "🥇", "Win the Nexus Grand Prix", "3 laps to win; victory pays free sim coins.");
})();
