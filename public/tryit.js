/* Why-page "Try it" deep links: ?demo=<name> prefills a sample and
   scrolls/focuses the live feature. Never auto-submits AI work. */
(function () {
  "use strict";
  var DEMOS = {
    gravity:  { section: "pg-gravity",  input: ".pga-g-input",  sample: "black holes" },
    worlds:   { section: "rx-world",    input: "#rx-w-q",       sample: "Roman Empire" },
    builder:  { section: "fs-microapps", input: "textarea,input[type='text'],input:not([type])",
                sample: "a tip calculator with split-the-bill" },
    debate:   { section: "fs-debate",   input: "textarea,input[type='text'],input:not([type])",
                sample: "Should homework be abolished?" },
    scenario: { section: "rx-butterfly", input: "#rx-bf-q",
                sample: "What if the Roman Empire had the internet?" }
  };
  function run() {
    var demo = null;
    try { demo = new URLSearchParams(location.search).get("demo"); } catch (e) {}
    var cfg = demo && DEMOS[demo];
    if (!cfg) return;
    var tries = 0;
    (function attempt() {
      var section = document.getElementById(cfg.section);
      var input = section && section.querySelector(cfg.input);
      if (section && input) {
        if (!input.value) {
          input.value = cfg.sample;
          input.dispatchEvent(new Event("input", { bubbles: true }));
        }
        section.scrollIntoView({ behavior: "smooth", block: "start" });
        section.style.outline = "2px solid #8ab4f8";
        section.style.outlineOffset = "4px";
        setTimeout(function () { section.style.outline = ""; }, 2600);
        try { input.focus({ preventScroll: true }); } catch (e) { input.focus(); }
        return;
      }
      if (++tries < 40) setTimeout(attempt, 250); /* mounts render async */
    })();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", run);
  else run();
})();
