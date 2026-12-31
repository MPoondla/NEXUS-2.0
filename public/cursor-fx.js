"use strict";
/* Nexus cursor moving thing: sparkle trail follows the mouse + click burst.
   Kept on purpose. Fine pointers only; respects reduced-motion. */
(function () {
  try {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (!matchMedia("(pointer: fine)").matches) return;
  } catch (e) { return; }
  if (!document.getElementById("nxCursorFxStyle")) {
    var st = document.createElement("style");
    st.id = "nxCursorFxStyle";
    st.textContent =
      ".nx-cursor-spark{position:fixed;z-index:9998;pointer-events:none;font-size:13px;" +
      "transform:translate(-50%,-50%);animation:nxCursorSpark .85s ease-out forwards}" +
      "@keyframes nxCursorSpark{0%{opacity:1;transform:translate(-50%,-50%) scale(.7) rotate(0deg)}" +
      "100%{opacity:0;transform:translate(calc(-50% + var(--dx,0px)),calc(-50% + var(--dy,-34px))) scale(1.25) rotate(70deg)}}";
    document.head.appendChild(st);
  }
  var CHARS = ["✨", "⭐", "💫", "✦"];
  var last = 0, i = 0;
  function spark(x, y, big) {
    var s = document.createElement("span");
    s.className = "nx-cursor-spark";
    s.textContent = CHARS[i++ % CHARS.length];
    s.style.left = x + "px"; s.style.top = y + "px";
    if (big) s.style.fontSize = "17px";
    s.style.setProperty("--dx", (Math.random() * 44 - 22) + "px");
    s.style.setProperty("--dy", (-22 - Math.random() * 34) + "px");
    document.body.appendChild(s);
    setTimeout(function () { s.remove(); }, 900);
  }
  document.addEventListener("pointermove", function (e) {
    if (e.pointerType && e.pointerType !== "mouse") return;
    var now = performance.now();
    if (now - last < 55) return;
    last = now;
    spark(e.clientX, e.clientY, false);
  }, { passive: true });
  document.addEventListener("click", function (e) {
    for (var n = 0; n < 7; n++) spark(e.clientX, e.clientY, true);
  }, true);
})();
