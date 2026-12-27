/* Nexus President update — Google-style homepage wiring. No dead buttons. */
(function () {
  "use strict";
  var $ = function (s) { return document.querySelector(s); };

  function goAI(text, submit) {
    var input = $("#aiInput"), form = $("#aiForm"), section = $("#ai");
    if (section) section.scrollIntoView({ behavior: "smooth", block: "start" });
    if (input && text) input.value = text;
    if (input) setTimeout(function () { input.focus(); }, 350);
    if (submit && form && input && input.value.trim()) {
      setTimeout(function () { form.requestSubmit(); }, 450);
    }
  }

  /* AI Mode pill: ask Nexus AI with whatever is in the search box */
  var aiMode = $("#presidentAiMode");
  if (aiMode) aiMode.addEventListener("click", function () {
    var q = ($("#q") && $("#q").value.trim()) || "";
    goAI(q, !!q);
  });

  /* Brainstorm pill */
  var brainstorm = $("#presidentBrainstorm");
  if (brainstorm) brainstorm.addEventListener("click", function () {
    var q = ($("#q") && $("#q").value.trim()) || "";
    goAI(q ? "Brainstorm ideas about: " + q : "Brainstorm some fun, creative ideas for me today. Give me 5 different directions.", true);
  });

  /* Ask about files: read a text file locally, send its text to Nexus AI */
  var askFiles = $("#presidentAskFiles"), fileInput = $("#presidentFile");
  function openFilePicker() { if (fileInput) fileInput.click(); }
  if (askFiles) askFiles.addEventListener("click", openFilePicker);
  if (fileInput) fileInput.addEventListener("change", function () {
    var file = fileInput.files && fileInput.files[0];
    fileInput.value = "";
    if (!file) return;
    if (file.size > 200000) { goAI("The file “" + file.name + "” is too large to read here (over 200 KB). Please paste the part you want help with.", false); return; }
    var reader = new FileReader();
    reader.onload = function () {
      var text = String(reader.result || "").slice(0, 12000);
      goAI("Here is the file “" + file.name + "”. Summarize it and tell me the key points:\n\n" + text, true);
    };
    reader.onerror = function () { goAI("I couldn't read “" + file.name + "”. Try a .txt, .md, .csv or .json file.", false); };
    reader.readAsText(file);
  });

  /* + menu inside the search bar */
  var plusBtn = $("#presidentPlusBtn"), plusMenu = $("#presidentPlusMenu");
  function closePlus() {
    if (plusMenu) plusMenu.hidden = true;
    if (plusBtn) plusBtn.setAttribute("aria-expanded", "false");
  }
  if (plusBtn && plusMenu) {
    plusBtn.addEventListener("click", function (e) {
      e.stopPropagation();
      var open = plusMenu.hidden;
      plusMenu.hidden = !open;
      plusBtn.setAttribute("aria-expanded", String(open));
    });
    document.addEventListener("click", function (e) {
      if (!e.target.closest(".president-plus-wrap")) closePlus();
    });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") closePlus(); });
  }
  var plusFile = $("#presidentPlusFile");
  if (plusFile) plusFile.addEventListener("click", function () { closePlus(); openFilePicker(); });
  var plusImage = $("#presidentPlusImage");
  if (plusImage) plusImage.addEventListener("click", function () {
    closePlus();
    var lens = $("#lensBtn"); if (lens) lens.click();
  });
  var plusAI = $("#presidentPlusAI");
  if (plusAI) plusAI.addEventListener("click", function () {
    closePlus();
    var q = ($("#q") && $("#q").value.trim()) || "";
    goAI(q, !!q);
  });

  /* Snowflake / doodle pill: next doodle, scroll it into view */
  var doodlePill = $("#presidentDoodlePill");
  if (doodlePill) doodlePill.addEventListener("click", function () {
    var next = $("#doodleNext");
    if (next) next.click();
    var wrap = document.querySelector(".g-doodle-wrap");
    if (wrap) wrap.scrollIntoView({ behavior: "smooth", block: "center" });
  });

  /* App-grid Nexus OS entry */
  var osApp = $("#presidentOsApp");
  if (osApp) osApp.addEventListener("click", function () {
    var os = $("#osBtn"); if (os) os.click();
  });

  /* Footer / About dialogs */
  document.querySelectorAll("[data-president-dialog]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var modal = document.getElementById(btn.getAttribute("data-president-dialog"));
      if (modal) { modal.hidden = false; var c = modal.querySelector("[data-president-close]"); if (c) c.focus(); }
    });
  });
  document.querySelectorAll(".president-modal").forEach(function (modal) {
    modal.addEventListener("click", function (e) {
      if (e.target === modal || e.target.closest("[data-president-close]")) modal.hidden = true;
    });
  });
  document.addEventListener("keydown", function (e) {
    if (e.key !== "Escape") return;
    document.querySelectorAll(".president-modal:not([hidden])").forEach(function (m) { m.hidden = true; });
  });

  /* Dark-mode toggle (reuses the existing dashboard theme switch, persists) */
  var themeBtn = $("#presidentThemeBtn");
  function syncThemeBtn() {
    if (!themeBtn) return;
    var dark = localStorage.getItem("nexus2-theme") !== "light";
    themeBtn.textContent = dark ? "☀️" : "🌙";
    themeBtn.title = dark ? "Light mode" : "Dark mode";
    document.body.classList.toggle("president-dark", dark);
    document.body.classList.toggle("president-light", !dark);
  }
  if (themeBtn) themeBtn.addEventListener("click", function () {
    var dash = $("#dashTheme");
    if (dash) dash.click();
    else localStorage.setItem("nexus2-theme", localStorage.getItem("nexus2-theme") === "light" ? "dark" : "light");
    syncThemeBtn();
  });
  syncThemeBtn();

  /* "/" focuses search (unless already typing) */
  document.addEventListener("keydown", function (e) {
    if (e.key !== "/" || e.metaKey || e.ctrlKey || e.altKey) return;
    var t = e.target;
    if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable)) return;
    var q = $("#q");
    if (q) { e.preventDefault(); q.scrollIntoView({ behavior: "smooth", block: "center" }); q.focus(); }
  });
})();
