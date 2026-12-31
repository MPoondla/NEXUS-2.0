"use strict";
/* Nexus PWA: service worker registration + install prompt.
   Buttons with [data-install-nexus] trigger the real browser install
   prompt when available; otherwise they open /download with instructions.
   Nothing is faked: if the browser has no prompt, we say so. */
(function () {
  let deferredPrompt = null;
  const standalone = () =>
    window.matchMedia("(display-mode: standalone)").matches ||
    window.matchMedia("(display-mode: window-controls-overlay)").matches ||
    navigator.standalone === true;

  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    });
  }

  function paintInstalled() {
    if (!standalone()) return;
    document.querySelectorAll("[data-install-label]").forEach((el) => {
      el.textContent = "Nexus app installed ✓";
    });
    document.querySelectorAll("[data-install-nexus]").forEach((b) => {
      b.setAttribute("aria-disabled", "true");
      b.title = "Nexus is installed on this device";
    });
  }

  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferredPrompt = e;
    document.documentElement.classList.add("nx-install-ready");
  });
  window.addEventListener("appinstalled", () => {
    deferredPrompt = null;
    paintInstalled();
  });

  async function install() {
    if (standalone()) return { outcome: "already-installed" };
    if (deferredPrompt) {
      deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice.catch(() => ({ outcome: "dismissed" }));
      deferredPrompt = null;
      return choice;
    }
    return { outcome: "unavailable" };
  }

  document.addEventListener("click", async (e) => {
    const btn = e.target.closest("[data-install-nexus]");
    if (!btn) return;
    e.preventDefault();
    const r = await install();
    if (r.outcome === "unavailable" && !/\/download$/.test(location.pathname)) {
      location.href = "/download";
    } else if (r.outcome === "unavailable") {
      const note = document.getElementById("nxInstallNote");
      if (note) note.hidden = false;
    }
  });

  /* Downloadable desktop shortcut (.url) — a real file the user keeps. */
  function downloadShortcut(target) {
    const url = new URL(target || "/ai", location.origin).href;
    const name = target === "/" ? "Nexus" : "Nexus AI";
    const body = "[InternetShortcut]\r\nURL=" + url + "\r\nIconFile=" +
      new URL("/favicon.ico", location.origin).href + "\r\nIconIndex=0\r\n";
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([body], { type: "application/octet-stream" }));
    a.download = name + ".url";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-download-shortcut]");
    if (b) downloadShortcut(b.getAttribute("data-download-shortcut") || "/ai");
  });

  window.NexusPwa = { install, standalone, downloadShortcut,
    installReady: () => !!deferredPrompt };
  paintInstalled();
})();
