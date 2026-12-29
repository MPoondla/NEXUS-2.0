/* Cursor-moving boards/cards: smooth rAF 3D tilt + shine.
   Reduced-motion and touch/coarse pointers: fully disabled. */
(function () {
  "use strict";
  if (window.__nxTilt) return; window.__nxTilt = true;
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
  var fine = window.matchMedia("(hover: hover) and (pointer: fine)");
  if (reduce.matches || !fine.matches) return;
  var SEL = ".chapter,.stat,.mission,.promo-reel,.promo-counter,.promo-story,.promo-video-frame,.result,.g-overview,.card,.instant-card,.network-card,.g-discover-card";
  var cur = null, raf = 0, px = 0, py = 0;
  function apply() {
    raf = 0; if (!cur) return;
    var r = cur.getBoundingClientRect(); if (!r.width || !r.height) return;
    var x = Math.min(1, Math.max(0, (px - r.left) / r.width));
    var y = Math.min(1, Math.max(0, (py - r.top) / r.height));
    var max = cur.classList.contains("result") || cur.classList.contains("g-overview") ? 2.2 : 3.5;
    cur.style.setProperty("--nx-mx", (x * 100).toFixed(1) + "%");
    cur.style.setProperty("--nx-my", (y * 100).toFixed(1) + "%");
    cur.style.transform = "perspective(900px) rotateX(" + ((0.5 - y) * max).toFixed(2) +
      "deg) rotateY(" + ((x - 0.5) * max).toFixed(2) + "deg) scale(.995)";
  }
  function reset(el) {
    if (!el) return;
    el.classList.remove("nx-tilting"); el.style.transform = "";
  }
  document.addEventListener("pointermove", function (e) {
    if (e.pointerType && e.pointerType !== "mouse" && e.pointerType !== "pen") return;
    var el = e.target && e.target.closest ? e.target.closest(SEL) : null;
    if (el !== cur) { reset(cur); cur = el; if (cur) { cur.classList.add("nx-tilt", "nx-tilting"); } }
    if (!cur) return;
    px = e.clientX; py = e.clientY;
    if (!raf) raf = requestAnimationFrame(apply);
  }, { passive: true });
  document.addEventListener("pointerleave", function () { reset(cur); cur = null; }, true);
  window.addEventListener("blur", function () { reset(cur); cur = null; });
  window.addEventListener("scroll", function () { if (cur && !raf) raf = requestAnimationFrame(apply); }, { passive: true });
})();
