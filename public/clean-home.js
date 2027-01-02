/* Nexus clean homepage wiring: light minimal search home only.
   Discover/Explore/Watch/Dashboard/Stocks open as full-screen apps,
   Nexus AI opens /ai. No bottom homepage sections are displayed. */
(function () {
  "use strict";
  var body = document.body;
  if (!body) return;
  body.classList.add("clean-home", "president-light");
  body.classList.remove("president-dark", "konami-gold", "retro-mode", "pixel-doodle",
    "chameleon-on", "vip-gold", "retro-1998", "sci-fi-font");
  /* Background is the silent holiday/season theme in clean-home.css. */
  document.documentElement.style.colorScheme = "light";

  var SECTION_HASHES = {
    "#dashboard": "dashboard", "#stocks": "stocks",
    "#media": "media", "#discover": "discover", "#explore": "explore"
  };
  function showSection(name) {
    if (name) body.dataset.cleanSection = name;
    else delete body.dataset.cleanSection;
    body.classList.remove("clean-show-sections");
    if (["media", "discover", "explore"].indexOf(name) !== -1 &&
        typeof window.loadNexusPacks === "function") window.loadNexusPacks();
  }
  function syncHash() {
    /* #ai is the full-screen AI app; section hashes open their app window.
       Nothing is revealed down the homepage. */
    if (location.hash === "#ai") { location.replace("/ai"); return; }
    if (location.hash === "#quantum" || location.hash === "#nexusFacility" ||
        location.hash === "#logo" || location.hash === "#customize") {
      try { history.replaceState(null, "", location.pathname + location.search); } catch (e) {}
      showSection(""); return;
    }
    var name = SECTION_HASHES[location.hash];
    showSection("");
    if (name && typeof window.NexusOpenApp === "function") {
      var appId = name === "media" ? "media" : name;
      setTimeout(function () { window.NexusOpenApp(appId); }, 60);
      try { history.replaceState(null, "", location.pathname + location.search); } catch (e) {}
    }
  }
  syncHash();
  window.addEventListener("hashchange", syncHash);

  /* Gold 26 -> 27 doodle repeats while on the homepage/dashboard.
     Pause it when the tab is hidden; CSS handles reduced-motion. */
  function syncDoodlePause() {
    body.classList.toggle("clean-doodle-paused", document.hidden);
  }
  document.addEventListener("visibilitychange", syncDoodlePause);
  syncDoodlePause();

  /* Section links open apps (app-windows handles them); AI links go to /ai.
     Nothing is revealed down the homepage. */
  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest('a[href="#quantum"],a[href="#nexusFacility"],a[href="#logo"]');
    if (a) { e.preventDefault(); e.stopPropagation(); }
  }, true);

  /* Images (top right): switch the existing search to image mode. */
  var images = document.getElementById("cleanImagesLink");
  if (images) images.addEventListener("click", function (e) {
    e.preventDefault();
    var type = document.getElementById("type"), q = document.getElementById("q"),
        form = document.getElementById("searchForm");
    if (type) type.value = "images";
    if (q && q.value.trim() && form) form.requestSubmit();
    else if (q) { q.placeholder = "Search images"; q.focus(); }
  });

  /* Share button beside the wordmark (like the screenshot). */
  var share = document.getElementById("cleanShareBtn");
  if (share) share.addEventListener("click", function () {
    var url = location.origin + "/";
    if (navigator.share) { navigator.share({ title: "Nexus", url: url }).catch(function () {}); return; }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(function () {
        share.title = "Link copied";
        setTimeout(function () { share.title = "Share Nexus"; }, 1600);
      }).catch(function () {});
    }
  });

  /* Searching compacts the hero; clearing restores the clean home. */
  var form = document.getElementById("searchForm"), results = document.getElementById("results"),
      tabs = document.getElementById("gTabs");
  function syncSearching() {
    var active = (results && results.children.length > 0) || (tabs && !tabs.hidden) ||
      /[?&](q|tab)=/.test(location.search);
    body.classList.toggle("clean-searching", !!active);
  }
  if (form) form.addEventListener("submit", function () { body.classList.add("clean-searching"); });
  if (results && "MutationObserver" in window) {
    new MutationObserver(syncSearching).observe(results, { childList: true });
  }
  syncSearching();

  /* TradingView widgets on the homepage load only near the Stocks section. */
  var tvLoaded = {};
  function loadTradingView() {
    document.querySelectorAll("[data-tv-src]").forEach(function (el) {
      var src = el.getAttribute("data-tv-src");
      if (!src || tvLoaded[src]) return;
      tvLoaded[src] = true;
      var script = document.createElement("script");
      script.type = "module"; script.src = src; script.async = true;
      document.head.appendChild(script);
    });
  }
  var stocks = null; /* Stocks opens full-screen at /stocks; no homepage section */
  if (stocks && "IntersectionObserver" in window) {
    var tvObserver = new IntersectionObserver(function (entries) {
      if (entries.some(function (entry) { return entry.isIntersecting; })) {
        loadTradingView(); tvObserver.disconnect();
      }
    }, { rootMargin: "600px 0px" });
    tvObserver.observe(stocks);
  } else if (stocks) loadTradingView();

  /* Keep injected fun/launch layers off the clean homepage even if a
     late script adds them; CSS hides them, this removes the nodes. */
  function sweep() {
    document.querySelectorAll(
      ".nx-launch-banner,.nx-launch-fab,.nx-launch-why,.nx-streak-chip,.nx-pixel-buddy," +
      ".fox-assistant-btn,.chameleon-chip,#megaDock,#logoCard,[data-widget='logo']," +
      "#quantum,#nexusFacility,.president-facility-head,.quantum-section," +
      'a[href="/tools"],#gToolsBtn,[data-app="tools"],[data-fav="tools"]'
    ).forEach(function (el) { el.remove(); });
    body.classList.remove("president-dark", "konami-gold", "retro-mode", "pixel-doodle", "chameleon-on");
    body.classList.add("clean-home", "president-light");
  }
  sweep();
  if ("MutationObserver" in window) {
    var mo = new MutationObserver(function () { sweep(); });
    mo.observe(body, { childList: true });
    setTimeout(function () { mo.disconnect(); sweep(); }, 20000);
  }

  /* ---- Nexus doodle: holiday/season/date-aware, changes daily + per visit ----
     Priority: holiday window > season/daily rotation. Clicking the doodle
     opens AI results about that doodle's topic. Preview any date with
     ?doodle=YYYY-MM-DD (e.g. ?doodle=2027-10-31 for Halloween). */
  function esc(t){return String(t).replace(/[&<>"']/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c];});}
  function easterSunday(y){var a=y%19,b=Math.floor(y/100),c=y%100,d=Math.floor(b/4),e=b%4,f=Math.floor((b+8)/25),g=Math.floor((b-f+1)/3),h=(19*a+b-d-g+15)%30,i=Math.floor(c/4),k=c%4,l=(32+2*e+2*i-h-k)%7,m=Math.floor((a+11*h+22*l)/451),mo=Math.floor((h+l-7*m+114)/31),da=((h+l-7*m+114)%31)+1;return new Date(y,mo-1,da);}
  function nthWeekday(y,mo,wd,n){var d=new Date(y,mo,1),off=(wd-d.getDay()+7)%7;return new Date(y,mo,1+off+(n-1)*7);}
  function lastWeekday(y,mo,wd){var d=new Date(y,mo+1,0);return new Date(y,mo,d.getDate()-((d.getDay()-wd+7)%7));}
  function sameDay(a,b){return a.getFullYear()===b.getFullYear()&&a.getMonth()===b.getMonth()&&a.getDate()===b.getDate();}
  function daysBetween(a,b){return Math.round((new Date(b.getFullYear(),b.getMonth(),b.getDate())-new Date(a.getFullYear(),a.getMonth(),a.getDate()))/864e5);}
  function mk(id,icon,label,topic,about,related,a,b){return{id:id,icon:icon,label:label,topic:topic,about:about,related:related,a:a,b:b};}
  function doodleForDate(now){
    var y=now.getFullYear(),mo=now.getMonth(),da=now.getDate(),md=(mo+1)*100+da;
    /* New Year flip: Dec 26-Jan 7, old year pops then new year (26 -> 27). */
    if(md>=1226||md<=107){var from=mo===11?y:y-1,to=from+1;
      var d=mk("new-year","🎆",String(to), "New Year "+to+" and Nexus search",
        "The gold "+String(from).slice(2)+" flips to "+String(to).slice(2)+" for the New Year — Nexus searching what's next.",
        ["New Year "+to,to+" calendar","New Year's Eve "+from,to+" holidays","Nexus AI","Nexus search",to+" technology trends","New year goals "+to,"Countdown to "+to],"#d99a16","#8a5a00");
      d.yearFlip={from:from,to:to};return d;}
    if(md>=1201&&md<=1225)return mk("christmas","🎄","Christmas","Christmas "+y,"A Nexus Christmas tree doodle for the holiday season.",["Christmas "+y,"Christmas music","Christmas gift ideas","Christmas movies","Christmas recipes","Holiday lights near me"],"#178a4c","#c62828");
    if(md>=1025&&md<=1031)return mk("halloween","🎃","Halloween","Halloween "+y,"A Nexus pumpkin doodle for Halloween.",["Halloween "+y,"Halloween costume ideas","Halloween movies","Trick or treat times","Halloween recipes","Haunted houses near me"],"#e65100","#4a148c");
    if(md>=207&&md<=214)return mk("valentine","❤️","Valentine's","Valentine's Day "+y,"A Nexus heart doodle for Valentine's Day.",["Valentine's Day "+y,"Valentine gift ideas","Valentine's dinner ideas","Valentine cards","Romantic movies"],"#e91e63","#ad1457");
    var easter=easterSunday(y);
    if(Math.abs(daysBetween(easter,now))<=2)return mk("easter","🐣","Easter","Easter "+y,"A Nexus Easter doodle.",["Easter "+y,"Easter egg hunt ideas","Easter recipes","Easter brunch ideas"],"#7c5cff","#ff8fab");
    var thanks=nthWeekday(y,10,4,4);
    if(daysBetween(now,thanks)>=0&&daysBetween(now,thanks)<=3)return mk("thanksgiving","🦃","Thanksgiving","Thanksgiving "+y,"A Nexus Thanksgiving doodle.",["Thanksgiving "+y,"Thanksgiving recipes","Thanksgiving parade","Black Friday deals"],"#b25f16","#7a3b06");
    if(sameDay(now,nthWeekday(y,4,0,2)))return mk("mothers-day","💐","Mother's Day","Mother's Day "+y,"A Nexus bouquet doodle for Mother's Day.",["Mother's Day "+y,"Mother's Day gift ideas","Mother's Day brunch","Mother's Day cards"],"#ec407a","#8e24aa");
    if(sameDay(now,nthWeekday(y,5,0,3)))return mk("fathers-day","👔","Father's Day","Father's Day "+y,"A Nexus Father's Day doodle.",["Father's Day "+y,"Father's Day gift ideas","Father's Day cards"],"#1565c0","#37474f");
    if(sameDay(now,lastWeekday(y,4,1)))return mk("memorial-day","🇺🇸","Memorial Day","Memorial Day "+y,"A Nexus Memorial Day doodle honoring fallen service members.",["Memorial Day "+y,"Memorial Day meaning","Memorial Day ceremonies"],"#283593","#c62828");
    if(sameDay(now,nthWeekday(y,8,1,1)))return mk("labor-day","🛠️","Labor Day","Labor Day "+y,"A Nexus Labor Day doodle.",["Labor Day "+y,"Labor Day sales","Labor Day history"],"#455a64","#1565c0");
    if(md>=701&&md<=704)return mk("july-4","🎇","July 4th","Independence Day "+y,"A Nexus fireworks doodle for July 4th.",["July 4 "+y,"Fireworks shows near me","Independence Day history","July 4 recipes"],"#283593","#c62828");
    if(md===619)return mk("juneteenth","✊🏾","Juneteenth","Juneteenth "+y,"A Nexus Juneteenth doodle.",["Juneteenth "+y,"Juneteenth history","Juneteenth events near me"],"#1b7a43","#c62828");
    if(md>=315&&md<=317)return mk("st-patricks","☘️","St. Patrick's","St. Patrick's Day "+y,"A Nexus clover doodle for St. Patrick's Day.",["St. Patrick's Day "+y,"St Patrick's Day parade","Irish recipes"],"#178a4c","#0b5d2e");
    if(md===422)return mk("earth-day","🌍","Earth Day","Earth Day "+y,"A Nexus Earth doodle for Earth Day.",["Earth Day "+y,"Climate news","How to help the planet"],"#178a4c","#1565c0");
    if(md===314)return mk("pi-day","π","Pi Day","Pi Day 3.14","A Nexus pi doodle for Pi Day (3.14).",["Pi Day","Pi facts 3.14159","Math puzzles"],"#6a1b9a","#1565c0");
    if(md===401)return mk("april-fools","🃏","April Fools","April Fools' Day "+y,"A playful Nexus doodle for April Fools' Day.",["April Fools "+y,"Best April Fools pranks","Funny jokes"],"#fb8c00","#6a1b9a");
    if(md===504)return mk("may-4th","🚀","May the 4th","May the 4th "+y,"A Nexus rocket doodle for May the 4th.",["May the 4th "+y,"Space news","Star Wars Day"],"#263238","#f9a825");
    /* Season + daily rotation: a different doodle every day. */
    var season=(mo>=2&&mo<=4)?["spring","🌸","Spring","#ec407a","#43a047"]:(mo>=5&&mo<=7)?["summer","☀️","Summer","#fb8c00","#039be5"]:(mo>=8&&mo<=10)?["autumn","🍂","Autumn","#e65100","#8d5a2b"]:["winter","❄️","Winter","#039be5","#5e35b1"];
    var daily=[
      ["space","🪐","Space","Space and astronomy today"],["ocean","🌊","Ocean","Ocean and sea life"],
      ["music","🎵","Music","Music to discover today"],["markets","📈","Markets","Stock market today"],
      ["ai","🤖","Nexus AI","Nexus AI"],["nature","🌿","Nature","Nature and wildlife"],
      ["books","📚","Books","Books to read"],["sports","🏆","Sports","Sports today"],
      ["movies","🎬","Movies","Movies to watch"],["food","🍜","Food","Food and recipes"],
      ["travel","✈️","Travel","Travel ideas"],["science","🔬","Science","Science news today"],
      ["weather","🌤️","Weather","Weather today"],["art","🎨","Art","Art to explore"]];
    var dayOfYear=Math.floor((now-new Date(y,0,0))/864e5);
    var pick=daily[dayOfYear%daily.length];
    return mk(season[0]+"-"+pick[0],pick[1],season[2]+" · "+pick[2],pick[3],
      "Today's Nexus doodle: "+season[2].toLowerCase()+" "+pick[2].toLowerCase()+". It changes every day — holidays get their own doodle.",
      [pick[3],season[2]+" "+y,"Nexus AI","Nexus search","Today's news"],season[3],season[4]);
  }
  window.NexusDoodleForDate=doodleForDate;
  var EFFECTS=["pop","float","bounce","glow","orbit","wave","sparkle","spin-in"];
  function visitEffect(){
    var n=0;try{n=parseInt(sessionStorage.getItem("nexus-doodle-visit")||"0",10)||0;
      sessionStorage.setItem("nexus-doodle-visit",String(n+1));}catch(e){}
    return EFFECTS[n%EFFECTS.length];
  }
  var currentDoodle=null,currentFx=null;
  function applyDoodle(){
    var m=/[?&]doodle=(\d{4})-(\d{2})-(\d{2})/.exec(location.search);
    var now=m?new Date(+m[1],+m[2]-1,+m[3]):new Date();
    var d=doodleForDate(now);
    /* Silent auto-detection: no picker, no prompt. Doodle, cursor and the
       overall homepage theme (background/accents/search/footer) all use
       this same holiday/season/date result. */
    if(!currentFx||!currentDoodle||currentDoodle.id!==d.id)currentFx=visitEffect();
    currentDoodle=d;
    body.dataset.doodle=d.id;body.dataset.holidayTheme=d.id;
    body.dataset.doodleFx=currentFx;var fx=currentFx;
    body.style.setProperty("--holiday-a",d.a);
    body.style.setProperty("--holiday-b",d.b);
    document.documentElement.style.setProperty("--holiday-a",d.a);
    document.documentElement.style.setProperty("--holiday-b",d.b);
    var meta=document.querySelector('meta[name="theme-color"]');
    if(meta)meta.setAttribute("content",d.a);
    document.querySelectorAll("[data-year-doodle]").forEach(function(el){
      el.dataset.doodleId=d.id;
      el.style.setProperty("--doodle-a",d.a);el.style.setProperty("--doodle-b",d.b);
      el.className=el.className.replace(/\bnx-doodle-fx-\S+/g,"").trim()+" nx-doodle-fx-"+fx;
      if(d.yearFlip){
        var from2=String(d.yearFlip.from).slice(2),to2=String(d.yearFlip.to).slice(2);
        el.innerHTML='<span class="clean-year-two">'+from2[0]+'</span><span class="clean-year-digit"><span class="clean-year-six">'+from2[1]+'</span><span class="clean-year-seven">'+to2[1]+'</span></span>';
        el.classList.add("clean-gold27");
      }else{
        el.classList.remove("clean-gold27");
        el.innerHTML='<span class="nx-doodle-icon" aria-hidden="true">'+d.icon+'</span><span class="nx-doodle-label">'+esc(d.label)+'</span>';
      }
      if(el.getAttribute("role")==="button"){
        el.title="About today's Nexus doodle: "+d.label;
        el.setAttribute("aria-label","About today's Nexus doodle: "+d.label);
      }
    });
    var link=document.querySelector(".clean-next-year a");
    if(link){link.href="/?q="+encodeURIComponent(d.topic);
      link.textContent=(d.yearFlip?d.yearFlip.from+" → "+d.yearFlip.to:d.icon+" "+d.label)+" · search what's next";}
  }
  applyDoodle();
  /* Re-check every minute + when tab returns, so theme/doodle
     flip at midnight into the next holiday/season/day automatically. */
  setInterval(applyDoodle,60000);
  document.addEventListener("visibilitychange",function(){if(!document.hidden)applyDoodle();});

  var doodlePanel=null;
  function closeDoodle(){if(doodlePanel){doodlePanel.remove();doodlePanel=null;}}
  function openDoodle(){
    closeDoodle();
    var d=currentDoodle||doodleForDate(new Date());
    doodlePanel=document.createElement("div");
    doodlePanel.className="nx-doodle-panel-backdrop";
    doodlePanel.innerHTML=
      '<section class="nx-doodle-panel" role="dialog" aria-modal="true" aria-label="About the Nexus doodle">'+
      '<button type="button" class="nx-doodle-close" aria-label="Close">✕</button>'+
      '<p class="nx-doodle-kicker">✨ Nexus doodle · AI results</p>'+
      '<h2>'+esc(d.icon+" "+d.label)+'</h2>'+
      '<p class="nx-doodle-about">'+esc(d.about)+' Here\u2019s the AI overview for this doodle\u2019s topic.</p>'+
      '<div class="nx-doodle-ai" aria-live="polite"><span class="nx-doodle-loading">Nexus AI is writing the overview…</span></div>'+
      '<h3>Related searches &amp; topics</h3><div class="nx-doodle-related">'+
      d.related.map(function(t){return '<a href="/?q='+encodeURIComponent(t)+'">'+esc(t)+'</a>';}).join("")+'</div>'+
      '<div class="nx-doodle-actions">'+
      '<a class="nx-doodle-ask" href="/ai?q='+encodeURIComponent("Tell me about "+d.topic)+'">🤖 Ask Nexus AI</a>'+
      '<a href="/?q='+encodeURIComponent(d.topic)+'">🔎 Search this topic</a></div></section>';
    document.body.appendChild(doodlePanel);
    doodlePanel.addEventListener("click",function(e){
      if(e.target===doodlePanel||e.target.closest(".nx-doodle-close"))closeDoodle();
    });
    var box=doodlePanel.querySelector(".nx-doodle-ai");
    fetch("/api/ai",{method:"POST",headers:{"Content-Type":"application/json"},
      body:JSON.stringify({messages:[{role:"user",content:
        "Write a short AI overview (about 120 words, plain text, no markdown headings) "+
        "about the topic of today's Nexus doodle: "+d.topic+". Mention Nexus as a search + AI app "+
        "for searching what's next. End with 3 short related topics as a comma-separated list after 'Related: '."}],
        liveSearch:true})
    }).then(function(res){
      if(!res.ok||!res.body)throw new Error("ai");
      var reader=res.body.getReader(),dec=new TextDecoder(),buf="",text="";
      box.textContent="";
      function pump(){return reader.read().then(function(r){
        if(r.done){if(!text.trim())throw new Error("empty");return;}
        buf+=dec.decode(r.value,{stream:true});
        var lines=buf.split("\n");buf=lines.pop();
        lines.forEach(function(line){try{var ev=JSON.parse(line);
          if(ev.type==="delta"&&ev.text){text+=ev.text;box.textContent=text;}}catch(e){}});
        return pump();});}
      return pump();
    }).catch(function(){
      box.textContent=d.about+" Tap a related topic below, or ask Nexus AI anything about "+d.topic+".";
    });
  }
  document.addEventListener("click",function(e){
    var d=e.target.closest&&e.target.closest("[data-year-doodle]");
    if(d){e.preventDefault();e.stopPropagation();openDoodle();}
  },true);
  document.addEventListener("keydown",function(e){
    if(e.key==="Escape")closeDoodle();
    if((e.key==="Enter"||e.key===" ")&&e.target.closest&&
        e.target.closest("[data-year-doodle]")){e.preventDefault();openDoodle();}
  });

})();
