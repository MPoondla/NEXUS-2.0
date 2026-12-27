/* Nexus Quantum — Murali's feature list 1-40 (his-001..his-040).
   Search+ (1-20) and AI+ (21-40) panels. No paid APIs: Nexus server APIs
   (/api/search, /api/suggest, /api/ai) + free dictionary endpoint already
   used by app.js. All local state under localStorage keys "nexus2-his-*",
   except read-only reads of existing Nexus keys (search history, custom
   bangs) where noted. User text is escaped before innerHTML. */
(function(){var F=window.NexusQuantumFeatures=window.NexusQuantumFeatures||[];function add(id,icon,name,cat,desc,mount){F.push({id:id,icon:icon,name:name,cat:cat,desc:desc,mount:mount});}
"use strict";
function esc(s){return String(s==null?"":s).replace(/[&<>\"']/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c];});}
function $(el,sel){return el.querySelector(sel);}
function $$(el,sel){return Array.prototype.slice.call(el.querySelectorAll(sel));}
function lsGet(k,fb){try{var v=localStorage.getItem(k);return v==null?fb:JSON.parse(v);}catch(e){return fb;}}
function lsSet(k,v){try{localStorage.setItem(k,JSON.stringify(v));return true;}catch(e){return false;}}
function lsDel(k){try{localStorage.removeItem(k);}catch(e){}}
var P="nexus2-his-";
function note(t){return '<p class="q-label" style="display:block;margin:8px 0">'+esc(t)+"</p>";}
function outBox(el){return $(el,".q-out");}
function setOut(el,html){var o=outBox(el);if(o)o.innerHTML=html;}
function busy(el,msg){setOut(el,"⏳ "+esc(msg||"Working…"));}
function fail(el,e,extra){setOut(el,"⚠️ "+esc((e&&e.message)||String(e))+(extra?"<br>"+extra:""));}
function copyBtn(label){return '<button type="button" class="q-btn" data-copy>'+esc(label||"Copy")+"</button>";}
function wireCopy(el,getText){var b=$(el,"[data-copy]");if(!b)return;b.onclick=function(){var t=getText();function done(){b.textContent="Copied!";setTimeout(function(){b.textContent="Copy";},1200);}
  if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(t).then(done,function(){fallback();});}else fallback();
  function fallback(){var ta=document.createElement("textarea");ta.value=t;document.body.appendChild(ta);ta.select();try{document.execCommand("copy");done();}catch(e){b.textContent="Select & copy manually";}ta.remove();}};}
function safeUrl(u){u=String(u||"").trim();if(!u)return "";if(!/^https?:\/\//i.test(u))u="https://"+u;try{var x=new URL(u);if(x.protocol!=="http:"&&x.protocol!=="https:")return "";return x.toString();}catch(e){return "";}}
function domainOf(u){try{return new URL(u).hostname.replace(/^www\./,"");}catch(e){return "";}}
var TRACK_RE=/^(utm_|fbclid$|gclid$|dclid$|msclkid$|mc_cid$|mc_eid$|igshid$|_hsenc$|_hsmi$|vero_id$|wickedid$|yclid$|rb_clickid$|s_cid$|ref_src$|ref_url$|spm$)/i;
function stripTracking(u){try{var x=new URL(u);var kill=[];x.searchParams.forEach(function(v,k){if(TRACK_RE.test(k))kill.push(k);});kill.forEach(function(k){x.searchParams.delete(k);});return x.toString();}catch(e){return u;}}
function zeroTrackingOn(){return !!lsGet(P+"zero-tracking",false);}
function cleanLink(u){return zeroTrackingOn()?stripTracking(u):u;}
function openWin(u){var w=window.open(u,"_blank","noopener");return w;}
function domainRules(){return{blocked:lsGet(P+"blocked-domains",[]),pinned:lsGet(P+"pinned-domains",[])};}
function applyDomainRules(results){var r=domainRules();var kept=results.filter(function(x){var d=(x.domain||domainOf(x.url)).toLowerCase();
  return !r.blocked.some(function(b){return d===b||d.endsWith("."+b);});});
  kept.sort(function(a,b){function pin(x){var d=(x.domain||domainOf(x.url)).toLowerCase();return r.pinned.some(function(p){return d===p||d.endsWith("."+p);})?0:1;}return pin(a)-pin(b);});
  return{results:kept,removed:results.length-kept.length};}
function isPinned(x){var d=(x.domain||domainOf(x.url)).toLowerCase();return domainRules().pinned.some(function(p){return d===p||d.endsWith("."+p);});}
function cacheSearch(q,results){if(!q||!results||!results.length)return;var list=lsGet(P+"offline-cache",[]);
  list=list.filter(function(e){return e.q.toLowerCase()!==q.toLowerCase();});
  list.unshift({q:q,at:Date.now(),results:results.slice(0,12).map(function(r){return{title:String(r.title||"").slice(0,200),url:r.url,domain:r.domain||domainOf(r.url),snippet:String(r.snippet||"").slice(0,300)};})});
  lsSet(P+"offline-cache",list.slice(0,50));}
function searchApi(q,page,type){return fetch("/api/search",{method:"POST",headers:{"Content-Type":"application/json"},
  body:JSON.stringify({q:q,type:type||"web",page:page||1})}).then(function(r){return r.json().catch(function(){return{};}).then(function(d){
  if(!r.ok)throw new Error(d.error||("Search failed (HTTP "+r.status+")."));
  var results=Array.isArray(d.results)?d.results:[];cacheSearch(q,results);return results;});});}
function aiCall(messages){return fetch("/api/ai",{method:"POST",headers:{"Content-Type":"application/json"},
  body:JSON.stringify({messages:messages})}).then(function(r){return r.text().then(function(raw){
  if(!r.ok){var msg="Nexus AI unavailable (HTTP "+r.status+").";try{msg=JSON.parse(raw).error||msg;}catch(e){}throw new Error(msg);}
  var text="",err="";raw.split("\n").forEach(function(line){if(!line.trim())return;try{var o=JSON.parse(line);if(o.content)text+=o.content;if(o.error)err=o.error;}catch(e){}});
  text=text.trim();if(!text&&err)throw new Error(err);if(!text)throw new Error("Nexus AI returned no text. It needs a GROQ key on the host — search and local tools still work.");
  return text;});});}
function aiAsk(prompt){return aiCall([{role:"user",content:prompt}]);}
/* Run AI into .q-out; on failure show honest error + optional local fallback HTML/text. */
function aiInto(el,prompt,fallback){busy(el,"Asking Nexus AI…");return aiAsk(prompt).then(function(t){
  setOut(el,esc(t).replace(/\n/g,"<br>"));return t;}).catch(function(e){
  var fb="";if(fallback){try{fb=fallback();}catch(x){}}
  setOut(el,"⚠️ "+esc(e.message)+(fb?"<br><br><b>Local fallback:</b><br>"+fb:"<br><span class=\"q-label\">Nexus AI needs a GROQ key configured on the host.</span>"));
  return null;});}
function resultHtml(r,opts){opts=opts||{};var url=cleanLink(r.url||"");var d=r.domain||domainOf(r.url);
  return '<div style="margin:0 0 12px"><a href="'+esc(url)+'" target="_blank" rel="noopener"><b>'+esc(r.title||url)+"</b></a>"+
  (isPinned(r)?' <span title="Pinned domain">📌</span>':"")+
  '<div class="q-label">'+esc(d)+"</div>"+(r.snippet?"<div>"+esc(r.snippet)+"</div>":"")+
  (opts.eye!=null?' <button type="button" class="q-btn" data-eye="'+opts.eye+'">👁 Preview</button>':"")+"</div>";}
function resultsHtml(results,removed){if(!results.length)return "No results came back from the search service."+(removed?" ("+removed+" hidden by your domain blocker.)":"");
  return results.map(function(r){return resultHtml(r);}).join("")+(removed?note(removed+" result(s) hidden by your domain blocker (his-007)."):"");}
function searchPanel(el,placeholder,btnLabel){el.innerHTML='<div class="q-row"><input class="q-in" data-q type="search" placeholder="'+esc(placeholder)+'" style="flex:1;min-width:200px">'+
  '<button type="button" class="q-btn" data-go>'+esc(btnLabel||"Search")+'</button></div><div class="q-out">Type a query and press '+esc(btnLabel||"Search")+".</div>";
  return{input:$(el,"[data-q]"),btn:$(el,"[data-go]")};}
function onEnter(input,fn){input.addEventListener("keydown",function(e){if(e.key==="Enter"){e.preventDefault();fn();}});}
function doSearch(el,q,render){q=String(q||"").trim();if(!q){setOut(el,"Type a query first.");return Promise.resolve(null);}
  busy(el,"Searching Nexus…");return searchApi(q).then(function(results){var f=applyDomainRules(results);
  if(render)render(f.results,f.removed,q);else setOut(el,resultsHtml(f.results,f.removed));return f.results;
  }).catch(function(e){fail(el,e,"Check your connection, or open the query on Google/DDG from his-001.");return null;});}
var ENGINES=[
 {name:"Google",icon:"🔵",url:function(q){return "https://www.google.com/search?q="+encodeURIComponent(q);}},
 {name:"DuckDuckGo",icon:"🦆",url:function(q){return "https://duckduckgo.com/?q="+encodeURIComponent(q);}},
 {name:"Bing",icon:"🟢",url:function(q){return "https://www.bing.com/search?q="+encodeURIComponent(q);}},
 {name:"Brave",icon:"🦁",url:function(q){return "https://search.brave.com/search?q="+encodeURIComponent(q);}},
 {name:"Wikipedia",icon:"📚",url:function(q){return "https://en.wikipedia.org/w/index.php?search="+encodeURIComponent(q);}}];

/* 1 — Multi-Engine Instant Switcher (improved: custom engines/bangs existed, no one-click switcher) */
add("his-001","🔀","Multi-Engine Instant Switcher","Search+","One query, one click: Google, DuckDuckGo, Bing, Brave or Wikipedia in a new window.",function(el){
  el.innerHTML='<div class="q-row"><input class="q-in" data-q type="search" placeholder="Search query…" style="flex:1;min-width:200px"></div>'+
  '<div class="q-row">'+ENGINES.map(function(e,i){return '<button type="button" class="q-btn" data-eng="'+i+'">'+e.icon+" "+esc(e.name)+"</button>";}).join("")+
  '<button type="button" class="q-btn" data-all>Open all 5</button></div><div class="q-out">Pick an engine — it opens in a new window with your query.</div>';
  var input=$(el,"[data-q]");input.value=lsGet(P+"last-query","");
  function q(){var v=input.value.trim();lsSet(P+"last-query",v);return v;}
  $$(el,"[data-eng]").forEach(function(b){b.onclick=function(){var v=q();if(!v){setOut(el,"Type a query first.");input.focus();return;}
    var e=ENGINES[Number(b.dataset.eng)];openWin(e.url(v));setOut(el,"Opened <b>"+esc(v)+"</b> on "+esc(e.name)+" in a new window.");};});
  $(el,"[data-all]").onclick=function(){var v=q();if(!v){setOut(el,"Type a query first.");return;}
    var opened=0;ENGINES.forEach(function(e){if(openWin(e.url(v)))opened++;});
    setOut(el,"Opened "+opened+" of 5 engines for <b>"+esc(v)+"</b>."+(opened<5?" Your browser blocked some pop-ups — allow pop-ups for Nexus or click engines one by one.":""));};
  onEnter(input,function(){var v=q();if(v)openWin(ENGINES[0].url(v));});
});

/* 2 — Bang Shortcuts (improved: handleBang exists in app.js; this lists + tries them) */
var BANG_LIST=[["yt","YouTube search"],["g","Google"],["w / wiki","Wikipedia"],["gh","GitHub"],["r","Reddit"],["maps","Google Maps"],["news","Google News"],["img","Nexus image search"],["ai","Ask Nexus AI"],["stock","Stock lookup"],["weather","Weather"],["play","Play media / YouTube"],["tools","Tools page"],["game / racing","Racing game"],["media","Media section"]];
function bangUrl(bang,rest){var enc=encodeURIComponent(rest);
  var custom={};try{custom=JSON.parse(localStorage.getItem("nexus2-custom-bangs")||"{}");}catch(e){}
  if(custom[bang]){var t=custom[bang];return t.indexOf("%s")>=0?t.replace("%s",enc):t+enc;}
  switch(bang){
    case "yt":case "youtube":return "https://www.youtube.com/results?search_query="+enc;
    case "g":return "https://www.google.com/search?q="+enc;
    case "w":case "wiki":return "https://en.wikipedia.org/w/index.php?search="+enc;
    case "gh":return "https://github.com/search?q="+enc;
    case "r":return "https://www.reddit.com/search/?q="+enc;
    case "maps":return "https://www.google.com/maps/search/"+enc;
    case "news":return "https://news.google.com/search?q="+enc;
    case "img":return "https://www.google.com/search?tbm=isch&q="+enc;
    case "stock":return "https://www.google.com/finance/quote/"+encodeURIComponent((rest||"NVDA").toUpperCase().split(/\s+/)[0])+":NASDAQ";
    case "weather":return "https://www.google.com/search?q="+encodeURIComponent("weather "+rest);
    case "play":return /^https?:\/\//i.test(rest)?rest:"https://www.youtube.com/results?search_query="+enc;
    case "tools":return "/tools";case "game":case "racing":return "/game";case "media":return "/#media";case "ai":return "/#ai";
    default:return null;}}
add("his-002","⚡","Bang Shortcuts","Search+","!w, !yt, !gh… — every Nexus bang listed, plus a try box. Bangs already work in the main search bar.",function(el){
  var custom={};try{custom=JSON.parse(localStorage.getItem("nexus2-custom-bangs")||"{}");}catch(e){}
  var customNames=Object.keys(custom);
  el.innerHTML='<div class="q-row"><input class="q-in" data-q type="text" placeholder="Try: !yt lofi beats" style="flex:1;min-width:200px"><button type="button" class="q-btn" data-go>Run bang</button></div>'+
  '<div class="q-out"></div>'+note("Bangs already work in the main Nexus search bar (app.js handleBang). This panel lists them and lets you try one here.")+
  '<div class="q-row">'+BANG_LIST.map(function(b){return '<button type="button" class="q-btn" data-bang="'+esc(b[0].split(" ")[0])+'" title="'+esc(b[1])+'">!'+esc(b[0])+"</button>";}).join("")+"</div>"+
  (customNames.length?note("Your custom bangs: "+customNames.map(function(n){return "!"+n;}).join(" ")):"");
  var input=$(el,"[data-q]");setOut(el,BANG_LIST.map(function(b){return "<b>!"+esc(b[0])+"</b> — "+esc(b[1]);}).join("<br>"));
  function run(){var raw=input.value.trim();var m=raw.match(/^!(\w+)\s*([\s\S]*)$/);
    if(!m){setOut(el,"Start with a bang, e.g. <b>!w black holes</b> or <b>!gh react</b>.");return;}
    var url=bangUrl(m[1].toLowerCase(),m[2].trim());
    if(!url){setOut(el,"Unknown bang <b>!"+esc(m[1])+"</b>. Pick one from the list below.");return;}
    openWin(url);setOut(el,"Ran <b>"+esc(raw)+"</b> → opened in a new window.");}
  $(el,"[data-go]").onclick=run;onEnter(input,run);
  $$(el,"[data-bang]").forEach(function(b){b.onclick=function(){input.value="!"+b.dataset.bang+" ";input.focus();};});
});

/* 3 — Side-by-Side Split Search (improved: mega split is results+AI summary, not two queries) */
add("his-003","◧","Side-by-Side Split Search","Search+","Two queries, two result columns side by side via Nexus search.",function(el){
  el.innerHTML='<div class="q-row"><input class="q-in" data-a type="search" placeholder="Left query e.g. NVDA stock" style="flex:1;min-width:160px">'+
  '<input class="q-in" data-b type="search" placeholder="Right query e.g. KLAC stock" style="flex:1;min-width:160px">'+
  '<button type="button" class="q-btn" data-go>Compare</button></div>'+
  note("Honest note: Google/Bing block being framed inside other sites, so both columns use Nexus search results instead of iframes. External buttons open each query on Google/DDG.")+
  '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:14px"><div class="q-out" data-col-a>Left results appear here.</div><div class="q-out" data-col-b>Right results appear here.</div></div>';
  function column(sel,q){var col=$(el,sel);if(!q){col.innerHTML="Type a query for this side.";return;}
    col.innerHTML="⏳ Searching <b>"+esc(q)+"</b>…";
    var ext='<div class="q-row"><a class="q-btn" target="_blank" rel="noopener" href="'+esc(ENGINES[0].url(q))+'">Google ↗</a><a class="q-btn" target="_blank" rel="noopener" href="'+esc(ENGINES[1].url(q))+'">DDG ↗</a></div>';
    searchApi(q).then(function(results){var f=applyDomainRules(results);
      col.innerHTML="<b>"+esc(q)+"</b>"+ext+resultsHtml(f.results,f.removed);})
    .catch(function(e){col.innerHTML="⚠️ "+esc(e.message)+ext;});}
  function run(){column("[data-col-a]",$(el,"[data-a]").value.trim());column("[data-col-b]",$(el,"[data-b]").value.trim());}
  $(el,"[data-go]").onclick=run;onEnter($(el,"[data-a]"),run);onEnter($(el,"[data-b]"),run);
});

/* 4 — Live Instant Answers Box (improved: homepage instant card exists; panel demo) */
function calcEval(src){var s=String(src).toLowerCase().replace(/,/g,"").replace(/×/g,"*").replace(/÷/g,"/").replace(/\^/g,"**");var i=0;
  function peek(){return s[i];}function expr(){var v=term();while(peek()==="+"||peek()==="-"){var op=s[i++];var r=term();v=op==="+"?v+r:v-r;}return v;}
  function term(){var v=factor();while(peek()==="*"||peek()==="/"||peek()==="%"){if(s.startsWith("**",i))break;var op=s[i++];var r=factor();v=op==="*"?v*r:op==="/"?v/r:v%r;}return v;}
  function factor(){var v=unary();if(s.startsWith("**",i)){i+=2;v=Math.pow(v,factor());}return v;}
  function unary(){if(peek()==="-"){i++;return -unary();}if(peek()==="+"){i++;return unary();}return postfix();}
  function postfix(){var v=atom();if(peek()==="%"&&!/[\d(]/.test(s[i+1]||"")){i++;v=v/100;}return v;}
  function atom(){while(s[i]===" ")i++;if(peek()==="("){i++;var v=expr();while(s[i]===" ")i++;if(s[i++]!==")")throw new Error("paren");return v;}
    var fn=s.slice(i).match(/^(sqrt|sin|cos|tan|log|ln|abs)\s*\(/);
    if(fn){i+=fn[0].length;var a=expr();while(s[i]===" ")i++;if(s[i++]!==")")throw new Error("paren");
      return{sqrt:Math.sqrt,sin:Math.sin,cos:Math.cos,tan:Math.tan,log:Math.log10,ln:Math.log,abs:Math.abs}[fn[1]](a);}
    if(s.startsWith("pi",i)){i+=2;return Math.PI;}
    if(peek()==="e"&&!/[a-z]/.test(s[i+1]||"")){i++;return Math.E;}
    var num=s.slice(i).match(/^\d*\.?\d+/);if(!num)throw new Error("number");i+=num[0].length;return Number(num[0]);}
  var v=expr();while(s[i]===" ")i++;if(i<s.length||!isFinite(v))throw new Error("bad");return v;}
var CONVERSIONS={km:{mi:0.621371,m:1000},mi:{km:1.60934,m:1609.34},m:{ft:3.28084,cm:100,km:0.001},ft:{m:0.3048,in:12},in:{cm:2.54,ft:1/12},cm:{in:0.393701,m:0.01},
  kg:{lb:2.20462,g:1000},lb:{kg:0.453592,oz:16},g:{oz:0.035274,kg:0.001},oz:{g:28.3495,lb:1/16},l:{gal:0.264172,ml:1000},gal:{l:3.78541},ml:{l:0.001},
  kmh:{mph:0.621371},mph:{kmh:1.60934}};
function instantAnswer(q){q=q.trim();if(!q)return null;
  var pct=q.match(/^([\d.]+)\s*%\s*of\s+([\d,.]+)$/i);
  if(pct)return "<b>"+esc(q)+" = "+(Number(pct[1])/100*Number(pct[2].replace(/,/g,"")))+"</b>";
  var conv=q.match(/^([\d,.]+)\s*([a-z°]+)\s+(?:to|in)\s+([a-z°]+)$/i);
  if(conv){var amount=Number(conv[1].replace(/,/g,"")),from=conv[2].toLowerCase().replace("°",""),to=conv[3].toLowerCase().replace("°","");
    var temp={c:"c",celsius:"c",f:"f",fahrenheit:"f",k:"k",kelvin:"k"};
    if(temp[from]&&temp[to]){var c=temp[from]==="c"?amount:temp[from]==="f"?(amount-32)*5/9:amount-273.15;
      var o=temp[to]==="c"?c:temp[to]==="f"?c*9/5+32:c+273.15;
      return "<b>"+amount+"°"+temp[from].toUpperCase()+" = "+(Math.round(o*100)/100)+"°"+temp[to].toUpperCase()+"</b>";}
    if(CONVERSIONS[from]&&CONVERSIONS[from][to])return "<b>"+amount+" "+esc(from)+" = "+(Math.round(amount*CONVERSIONS[from][to]*10000)/10000)+" "+esc(to)+"</b>";
    return "I can convert km/mi/m/ft/in/cm, kg/lb/g/oz, l/gal/ml, kmh/mph and °C/°F/K here. Try <b>10 km to mi</b>.";}
  if(/^[\d\s.+\-*/%^()a-z]+$/i.test(q)&&/\d/.test(q)&&/[+\-*/%^]|sqrt|sin|cos|tan|log|ln/.test(q)){
    try{return "<b>"+esc(q)+" = "+calcEval(q)+"</b>";}catch(e){return null;}}
  return null;}
add("his-004","💡","Live Instant Answers Box","Search+","Math, conversions and definitions answered live as you type.",function(el){
  el.innerHTML='<div class="q-row"><input class="q-in" data-q type="text" placeholder="Try: 25*48 · 10 km to mi · 100 f to c · define serendipity" style="flex:1;min-width:220px"></div>'+
  '<div class="q-out">Start typing — answers appear live.</div>'+
  note("The homepage search bar already has this instant card (calculator, converter, definitions in app.js). This panel is the same idea in Quantum, handy for trying examples.");
  var input=$(el,"[data-q]"),seq=0,timer=null;
  input.addEventListener("input",function(){clearTimeout(timer);var my=++seq;
    timer=setTimeout(function(){var q=input.value.trim();if(!q){setOut(el,"Start typing — answers appear live.");return;}
      var ans=instantAnswer(q);if(ans){setOut(el,ans);return;}
      var def=q.toLowerCase().match(/^define\s+([a-z'-]+)$/)||q.toLowerCase().match(/^([a-z'-]+)\s+meaning$/);
      if(def){setOut(el,"Looking up <b>"+esc(def[1])+"</b>…");
        fetch("https://api.dictionaryapi.dev/api/v2/entries/en/"+encodeURIComponent(def[1]))
        .then(function(r){return r.json();}).then(function(d){if(my!==seq)return;var entry=Array.isArray(d)?d[0]:null;
          if(!entry){setOut(el,"No definition found for <b>"+esc(def[1])+"</b>.");return;}
          setOut(el,"<b>Define: "+esc(entry.word)+"</b> "+esc(entry.phonetic||"")+"<br>"+(entry.meanings||[]).slice(0,3).map(function(mn){
            return "<em>"+esc(mn.partOfSpeech)+"</em> — "+esc((mn.definitions&&mn.definitions[0]&&mn.definitions[0].definition)||"");}).join("<br>"));})
        .catch(function(){if(my===seq)setOut(el,"Dictionary lookup failed. Try again.");});return;}
      setOut(el,"Try math (<b>sqrt(144)+3^2</b>), a conversion (<b>5 kg to lb</b>) or <b>define</b> + a word.");},250);});
});

/* 5 — Custom Site Indexer (new) */
add("his-005","🗂️","Custom Site Indexer","Search+","Add your own sites as highlighted cards; search filters your index first.",function(el){
  el.innerHTML='<div class="q-row"><input class="q-in" data-name type="text" placeholder="Site name" style="flex:1;min-width:130px">'+
  '<input class="q-in" data-url type="url" placeholder="https://example.com" style="flex:1;min-width:170px">'+
  '<input class="q-in" data-tags type="text" placeholder="tags, comma, separated" style="flex:1;min-width:130px">'+
  '<button type="button" class="q-btn" data-add>Add site</button></div>'+
  '<div class="q-row"><input class="q-in" data-q type="search" placeholder="Search your index…" style="flex:1;min-width:200px">'+
  '<button type="button" class="q-btn" data-web>Also search the web</button></div><div class="q-out"></div>';
  function sites(){return lsGet(P+"custom-sites",[]);}
  function draw(){var needle=$(el,"[data-q]").value.trim().toLowerCase();
    var list=sites().filter(function(s){return !needle||(s.name+" "+s.url+" "+(s.tags||"")).toLowerCase().indexOf(needle)>=0;});
    setOut(el,list.length?list.map(function(s,i){return '<div style="margin:0 0 10px;border-left:4px solid gold;padding-left:10px">⭐ <a href="'+esc(cleanLink(s.url))+'" target="_blank" rel="noopener"><b>'+esc(s.name)+"</b></a> "+
      '<span class="q-label">'+esc(domainOf(s.url))+(s.tags?" · "+esc(s.tags):"")+'</span> <button type="button" class="q-btn" data-del="'+esc(s.url)+'">Remove</button></div>';}).join("")
      :(sites().length?"No indexed site matches that.":"Your index is empty — add a site above. It is saved in this browser only."));
    $$(el,"[data-del]").forEach(function(b){b.onclick=function(){lsSet(P+"custom-sites",sites().filter(function(s){return s.url!==b.dataset.del;}));draw();};});}
  $(el,"[data-add]").onclick=function(){var url=safeUrl($(el,"[data-url]").value);
    if(!url){setOut(el,"Enter a valid site URL first.");return;}
    var list=sites().filter(function(s){return s.url!==url;});
    list.unshift({name:$(el,"[data-name]").value.trim()||domainOf(url),url:url,tags:$(el,"[data-tags]").value.trim(),at:Date.now()});
    lsSet(P+"custom-sites",list.slice(0,100));$(el,"[data-name]").value="";$(el,"[data-url]").value="";$(el,"[data-tags]").value="";draw();};
  $(el,"[data-q]").addEventListener("input",draw);
  $(el,"[data-web]").onclick=function(){var q=$(el,"[data-q]").value.trim();if(!q){setOut(el,"Type a search first.");return;}
    busy(el,"Searching the web…");searchApi(q).then(function(results){var f=applyDomainRules(results);
      var mine=sites().filter(function(s){return (s.name+" "+s.url+" "+(s.tags||"")).toLowerCase().indexOf(q.toLowerCase())>=0;});
      setOut(el,(mine.length?"<b>⭐ From your index</b><br>"+mine.map(function(s){return resultHtml({title:s.name,url:s.url,snippet:s.tags||""});}).join("")+"<hr>":"")+
        "<b>Web results</b><br>"+resultsHtml(f.results,f.removed));})
    .catch(function(e){fail(el,e);});};
  draw();
});

/* 6 — Zero-Tracking Mode (improved: mega-core strips on paste; this is a persisted toggle for panel links) */
add("his-006","🕶️","Zero-Tracking Mode","Search+","Strip UTM and tracking parameters from links. Toggle applies to Quantum panel links.",function(el){
  el.innerHTML='<div class="q-row"><label class="q-label"><input type="checkbox" data-toggle> Zero-Tracking Mode '+(zeroTrackingOn()?"(on)":"(off)")+"</label></div>"+
  '<div class="q-row"><input class="q-in" data-url type="url" placeholder="Paste a link with utm_source=…" style="flex:1;min-width:220px">'+
  '<button type="button" class="q-btn" data-clean>Clean link</button>'+copyBtn("Copy cleaned")+"</div>"+
  '<div class="q-out"></div>'+note("When on, links shown in these Quantum panels have tracking parameters (utm_*, fbclid, gclid…) stripped before you click. It cannot change links on other websites. Nexus already strips trackers when you paste into some fields (mega-core); this toggle is the panel-wide switch.");
  var toggle=$(el,"[data-toggle]");toggle.checked=zeroTrackingOn();var cleaned="";
  function status(){setOut(el,"Zero-Tracking Mode is <b>"+(zeroTrackingOn()?"ON — panel links will be cleaned":"OFF")+"</b>. Paste a link above to clean it manually.");}
  toggle.onchange=function(){lsSet(P+"zero-tracking",toggle.checked);status();};
  $(el,"[data-clean]").onclick=function(){var raw=$(el,"[data-url]").value.trim();if(!raw){setOut(el,"Paste a link first.");return;}
    cleaned=stripTracking(safeUrl(raw)||raw);
    setOut(el,"Cleaned:<br><a href=\""+esc(cleaned)+"\" target=\"_blank\" rel=\"noopener\">"+esc(cleaned)+"</a>"+
      (cleaned===raw?"<br>No tracking parameters found.":"<br>Tracking parameters removed."));};
  wireCopy(el,function(){return cleaned||stripTracking($(el,"[data-url]").value.trim());});
  status();
});

/* 7 — Domain Blocker / Pinner (new) */
add("his-007","🚫","Domain Blocker / Pinner","Search+","Block noisy domains and pin favourites to the top of Quantum search results.",function(el){
  el.innerHTML='<div class="q-row"><input class="q-in" data-dom type="text" placeholder="domain e.g. example.com" style="flex:1;min-width:180px">'+
  '<button type="button" class="q-btn" data-block>Block</button><button type="button" class="q-btn" data-pin>📌 Pin</button></div>'+
  '<div class="q-row"><input class="q-in" data-q type="search" placeholder="Test search…" style="flex:1;min-width:180px"><button type="button" class="q-btn" data-go>Search</button></div>'+
  '<div class="q-out"></div>'+note("Lists are saved in this browser and apply to Quantum search panels (split, grid, preview, fact-check…). The main homepage results are not changed.");
  function cleanDom(v){return v.trim().toLowerCase().replace(/^https?:\/\//,"").replace(/^www\./,"").split("/")[0];}
  function draw(msg){var r=domainRules();
    setOut(el,(msg?esc(msg)+"<br><br>":"")+"<b>🚫 Blocked:</b> "+(r.blocked.length?r.blocked.map(function(d){return esc(d)+' <button type="button" class="q-btn" data-unblock="'+esc(d)+'">✕</button>';}).join(" "):"none")+
    "<br><b>📌 Pinned:</b> "+(r.pinned.length?r.pinned.map(function(d){return esc(d)+' <button type="button" class="q-btn" data-unpin="'+esc(d)+'">✕</button>';}).join(" "):"none"));
    $$(el,"[data-unblock]").forEach(function(b){b.onclick=function(){lsSet(P+"blocked-domains",domainRules().blocked.filter(function(d){return d!==b.dataset.unblock;}));draw("Unblocked "+b.dataset.unblock);};});
    $$(el,"[data-unpin]").forEach(function(b){b.onclick=function(){lsSet(P+"pinned-domains",domainRules().pinned.filter(function(d){return d!==b.dataset.unpin;}));draw("Unpinned "+b.dataset.unpin);};});}
  $(el,"[data-block]").onclick=function(){var d=cleanDom($(el,"[data-dom]").value);if(!d||d.indexOf(".")<0){draw("Enter a domain like example.com.");return;}
    var r=domainRules();if(r.blocked.indexOf(d)<0)r.blocked.push(d);lsSet(P+"blocked-domains",r.blocked);draw("Blocked "+d);};
  $(el,"[data-pin]").onclick=function(){var d=cleanDom($(el,"[data-dom]").value);if(!d||d.indexOf(".")<0){draw("Enter a domain like example.com.");return;}
    var r=domainRules();if(r.pinned.indexOf(d)<0)r.pinned.push(d);lsSet(P+"pinned-domains",r.pinned);draw("Pinned "+d);};
  $(el,"[data-go]").onclick=function(){doSearch(el,$(el,"[data-q]").value);};
  onEnter($(el,"[data-q]"),function(){doSearch(el,$(el,"[data-q]").value);});
  draw();
});

/* 8 — Time-Machine Filter (improved: homepage has a Past 24h checkbox only) */
add("his-008","🕰️","Time-Machine Filter","Search+","Search only the last hour, day, week — or before 2020.",function(el){
  var ranges=[["hour","Last hour","h"],["day","Last 24 hours","d"],["week","Last week","w"],["month","Last month","m"],["year","Last year","y"],["pre2020","Before 2020","pre2020"]];
  el.innerHTML='<div class="q-row"><input class="q-in" data-q type="search" placeholder="Search query…" style="flex:1;min-width:200px"></div>'+
  '<div class="q-row">'+ranges.map(function(r){return '<button type="button" class="q-btn" data-range="'+r[2]+'">'+r[1]+"</button>";}).join("")+"</div>"+
  '<div class="q-out">Pick a time range. Nexus search runs with a date hint; the Google button uses Google\'s exact date filter.</div>'+
  note("Homepage search already has a “Past 24h” checkbox. This adds hour/week/month/year and pre-2020, with exact engine date parameters.");
  $$(el,"[data-range]").forEach(function(b){b.onclick=function(){var q=$(el,"[data-q]").value.trim();
    if(!q){setOut(el,"Type a query first.");return;}
    var range=b.dataset.range,label=ranges.filter(function(r){return r[2]===range;})[0][1];
    var googleUrl,nexusQ;
    if(range==="pre2020"){googleUrl="https://www.google.com/search?q="+encodeURIComponent(q)+"&tbs=cdr:1,cd_min:,cd_max:12/31/2019";nexusQ=q+" before:2020";}
    else{googleUrl="https://www.google.com/search?q="+encodeURIComponent(q)+"&tbs=qdr:"+range;
      nexusQ=q+" "+({h:"past hour",d:new Date().toLocaleDateString("en-US",{month:"long",day:"numeric",year:"numeric"}),w:"past week",m:"past month",y:"past year"}[range]);}
    busy(el,"Searching "+label.toLowerCase()+"…");
    searchApi(nexusQ).then(function(results){var f=applyDomainRules(results);
      setOut(el,"<b>"+esc(label)+": "+esc(q)+'</b> <a class="q-btn" target="_blank" rel="noopener" href="'+esc(googleUrl)+'">Exact dates on Google ↗</a><br><br>'+resultsHtml(f.results,f.removed));})
    .catch(function(e){setOut(el,"⚠️ "+esc(e.message)+'<br><a class="q-btn" target="_blank" rel="noopener" href="'+esc(googleUrl)+'">Open on Google with date filter ↗</a>');});};});
});

/* 9 — File-Type Quick Pills (improved: homepage has PDFs-only checkbox) */
add("his-009","📎","File-Type Quick Pills","Search+","PDF, MP4, ZIP, HTML, DOCX… one pill adds filetype: and searches.",function(el){
  var types=["pdf","mp4","zip","html","docx","pptx","xlsx","mp3","png","txt"];
  el.innerHTML='<div class="q-row"><input class="q-in" data-q type="search" placeholder="Search query…" style="flex:1;min-width:200px"></div>'+
  '<div class="q-row">'+types.map(function(t){return '<button type="button" class="q-btn" data-ft="'+t+'">'+t.toUpperCase()+"</button>";}).join("")+"</div>"+
  '<div class="q-out">Pick a file type — Nexus searches with filetype: added.</div>'+
  note("Homepage search has a “PDFs only” checkbox; these pills cover ten file types.");
  $$(el,"[data-ft]").forEach(function(b){b.onclick=function(){var q=$(el,"[data-q]").value.trim();
    if(!q){setOut(el,"Type a query first.");return;}
    var full=q+" filetype:"+b.dataset.ft;
    busy(el,"Searching "+full+"…");
    searchApi(full).then(function(results){var f=applyDomainRules(results);
      setOut(el,"<b>"+esc(full)+'</b> <a class="q-btn" target="_blank" rel="noopener" href="'+esc(ENGINES[0].url(full))+'">Google ↗</a><br><br>'+resultsHtml(f.results,f.removed));})
    .catch(function(e){fail(el,e);});};});
});

/* 10 — Visual Grid View (new) */
add("his-010","▦","Visual Grid View","Search+","Search results as a card grid with favicons and domains.",function(el){
  var p=searchPanel(el,"Search query…","Grid search");
  function run(){doSearch(el,p.input.value,function(results,removed,q){
    if(!results.length){setOut(el,resultsHtml(results,removed));return;}
    setOut(el,"<b>"+esc(q)+"</b> — "+results.length+" results"+
      '<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:12px;margin-top:12px">'+
      results.map(function(r){var d=r.domain||domainOf(r.url);
        return '<a href="'+esc(cleanLink(r.url))+'" target="_blank" rel="noopener" style="border:1px solid var(--line,#5f6368);border-radius:14px;padding:14px;text-decoration:none;color:inherit;display:block">'+
        '<img src="https://www.google.com/s2/favicons?domain='+encodeURIComponent(d)+'&sz=64" alt="" width="32" height="32" loading="lazy" onerror="this.style.display=\'none\'">'+
        "<div><b>"+esc(r.title||d)+'</b></div><div class="q-label">'+esc(d)+(isPinned(r)?" 📌":"")+"</div><div>"+esc(String(r.snippet||"").slice(0,140))+"</div></a>";}).join("")+"</div>"+
      (removed?note(removed+" hidden by your domain blocker."):""));});}
  p.btn.onclick=run;onEnter(p.input,run);
});

/* 11 — Search History Timeline (improved: mega-search timeline exists; panel reads same keys) */
add("his-011","🕘","Search History Timeline","Search+","Your searches grouped by day, newest first. Click one to search again.",function(el){
  el.innerHTML='<div class="q-row"><input class="q-in" data-q type="search" placeholder="Filter history…" style="flex:1;min-width:180px">'+
  '<button type="button" class="q-btn" data-clear>Clear all</button></div><div class="q-out"></div>'+
  note("Reads the same history as the homepage (nexus2-search-history + its timeline sidecar from mega-search).");
  function entries(){var timed=lsGet("nexus2-search-history-timeline",[]);
    timed=Array.isArray(timed)?timed.filter(function(e){return e&&typeof e.q==="string";}).map(function(e){return{q:e.q,at:Number(e.at)||null};}):[];
    var legacy=lsGet("nexus2-search-history",[]);legacy=Array.isArray(legacy)?legacy.filter(function(x){return typeof x==="string";}):[];
    var seen={};timed.forEach(function(e){seen[e.q.toLowerCase()]=1;});
    return timed.concat(legacy.filter(function(q){return !seen[q.toLowerCase()];}).map(function(q){return{q:q,at:null};}));}
  function dayLabel(at){if(!at)return "Earlier (before timeline)";var d=new Date(at),now=new Date();
    var start=function(x){return new Date(x.getFullYear(),x.getMonth(),x.getDate()).getTime();};
    var diff=Math.round((start(now)-start(d))/86400000);
    if(diff===0)return "Today";if(diff===1)return "Yesterday";
    return d.toLocaleDateString(undefined,{weekday:"long",year:"numeric",month:"long",day:"numeric"});}
  function draw(){var needle=$(el,"[data-q]").value.trim().toLowerCase();
    var list=entries().filter(function(e){return !needle||e.q.toLowerCase().indexOf(needle)>=0;});
    if(!list.length){setOut(el,entries().length?"No history matches that.":"No searches recorded yet — run a search on the homepage and it will show up here.");return;}
    var html="",lastDay=null;
    list.forEach(function(e){var day=dayLabel(e.at);
      if(day!==lastDay){html+='<h4 style="margin:14px 0 6px">'+esc(day)+"</h4>";lastDay=day;}
      var time=e.at?new Date(e.at).toLocaleTimeString(undefined,{hour:"numeric",minute:"2-digit"}):"no time recorded";
      html+='<div class="q-row" style="margin:4px 0"><button type="button" class="q-btn" data-go="'+esc(e.q)+'" style="flex:1;text-align:left">🔍 '+esc(e.q)+'</button><span class="q-label">'+esc(time)+'</span><button type="button" class="q-btn" data-del="'+esc(e.q)+'" aria-label="Delete">✕</button></div>';});
    setOut(el,html);
    $$(el,"[data-go]").forEach(function(b){b.onclick=function(){var q=b.dataset.go;
      busy(el,"Searching "+q+"…");searchApi(q).then(function(results){var f=applyDomainRules(results);
        setOut(el,"<b>"+esc(q)+"</b><br><br>"+resultsHtml(f.results,f.removed)+'<br><button type="button" class="q-btn" data-back>← Back to timeline</button>');
        $(el,"[data-back]").onclick=draw;}).catch(function(e){fail(el,e);});};});
    $$(el,"[data-del]").forEach(function(b){b.onclick=function(){var q=b.dataset.del;
      lsSet("nexus2-search-history-timeline",lsGet("nexus2-search-history-timeline",[]).filter(function(e){return e.q!==q;}));
      lsSet("nexus2-search-history",lsGet("nexus2-search-history",[]).filter(function(x){return x!==q;}));draw();};});}
  $(el,"[data-q]").addEventListener("input",draw);
  $(el,"[data-clear]").onclick=function(){lsDel("nexus2-search-history-timeline");lsDel("nexus2-search-history");draw();};
  draw();
});

/* 12 — Saved Search Collections / Research Folders (new) */
add("his-012","📁","Saved Search Collections","Search+","Research folders of saved queries and links, kept in this browser.",function(el){
  el.innerHTML='<div class="q-row"><input class="q-in" data-folder type="text" placeholder="Folder name e.g. NVDA research" style="flex:1;min-width:170px">'+
  '<button type="button" class="q-btn" data-newfolder>New folder</button></div>'+
  '<div class="q-row"><select class="q-in" data-pick></select><input class="q-in" data-item type="text" placeholder="Query or https://link to save" style="flex:1;min-width:180px">'+
  '<button type="button" class="q-btn" data-add>Save to folder</button></div><div class="q-out"></div>';
  function folders(){return lsGet(P+"collections",{});}
  function draw(){var all=folders(),names=Object.keys(all),pick=$(el,"[data-pick]"),cur=pick.value;
    pick.innerHTML=names.length?names.map(function(n){return '<option value="'+esc(n)+'">'+esc(n)+"</option>";}).join(""):'<option value="">(no folders yet)</option>';
    if(names.indexOf(cur)>=0)pick.value=cur;
    if(!names.length){setOut(el,"No folders yet — create one above, then save queries and links into it.");return;}
    setOut(el,names.map(function(n){var items=all[n]||[];
      return "<b>📁 "+esc(n)+"</b> ("+items.length+") "+'<button type="button" class="q-btn" data-delfolder="'+esc(n)+'">Delete folder</button><br>'+
      (items.length?items.map(function(it,i){var isUrl=/^https?:\/\//i.test(it.text);
        return (isUrl?'<a href="'+esc(cleanLink(it.text))+'" target="_blank" rel="noopener">'+esc(it.text)+"</a>"
          :'<button type="button" class="q-btn" data-run="'+esc(it.text)+'">🔍 '+esc(it.text)+"</button>")+
          ' <span class="q-label">'+new Date(it.at).toLocaleDateString()+'</span> <button type="button" class="q-btn" data-delitem="'+esc(n)+"|"+i+'">✕</button><br>';}).join("")
        :'<span class="q-label">Empty — save a query or link above.</span><br>');}).join("<br>"));
    $$(el,"[data-delfolder]").forEach(function(b){b.onclick=function(){var a=folders();delete a[b.dataset.delfolder];lsSet(P+"collections",a);draw();};});
    $$(el,"[data-delitem]").forEach(function(b){b.onclick=function(){var parts=b.dataset.delitem.split("|");var a=folders();
      if(a[parts[0]])a[parts[0]].splice(Number(parts[1]),1);lsSet(P+"collections",a);draw();};});
    $$(el,"[data-run]").forEach(function(b){b.onclick=function(){doSearch(el,b.dataset.run);};});}
  $(el,"[data-newfolder]").onclick=function(){var name=$(el,"[data-folder]").value.trim();if(!name){setOut(el,"Name the folder first.");return;}
    var a=folders();if(!a[name])a[name]=[];lsSet(P+"collections",a);$(el,"[data-folder]").value="";draw();$(el,"[data-pick]").value=name;};
  $(el,"[data-add]").onclick=function(){var name=$(el,"[data-pick]").value,text=$(el,"[data-item]").value.trim();
    if(!name){setOut(el,"Create a folder first.");return;}if(!text){setOut(el,"Type a query or link to save.");return;}
    var a=folders();a[name]=a[name]||[];a[name].unshift({text:text,at:Date.now()});lsSet(P+"collections",a);$(el,"[data-item]").value="";draw();};
  draw();
});

/* 13 — Infinite Scroll vs Numbered Pages (new; server /api/search supports page) */
add("his-013","♾️","Infinite Scroll / Paged Results","Search+","Load more result pages endlessly, or jump page by page.",function(el){
  el.innerHTML='<div class="q-row"><input class="q-in" data-q type="search" placeholder="Search query…" style="flex:1;min-width:180px">'+
  '<label class="q-label"><input type="checkbox" data-infinite checked> Infinite scroll (Load more)</label>'+
  '<button type="button" class="q-btn" data-go>Search</button></div><div class="q-out">Search, then keep loading more pages — or untick for numbered pages.</div>'+
  note("Nexus /api/search accepts a page number, so each Load more fetches the next real page of results.");
  var state={q:"",page:0,seen:{},all:[]};
  function render(extra){var infinite=$(el,"[data-infinite]").checked;
    var shown=infinite?state.all:state.all.slice((state.page-1)*10,state.page*10);
    var html="<b>"+esc(state.q)+"</b> — "+state.all.length+" results loaded (page "+state.page+")<br><br>"+resultsHtml(shown,0);
    if(infinite)html+='<button type="button" class="q-btn" data-more>Load more ↓</button>';
    else{html+='<div class="q-row">'+Array.from({length:state.page},function(_,i){return '<button type="button" class="q-btn" data-page="'+(i+1)+'">'+(i+1)+"</button>";}).join("")+
      '<button type="button" class="q-btn" data-more>Next page →</button></div>';}
    setOut(el,html+(extra?"<br>"+esc(extra):""));
    var more=$(el,"[data-more]");if(more)more.onclick=loadMore;
    $$(el,"[data-page]").forEach(function(b){b.onclick=function(){state.page=Number(b.dataset.page);render();};});}
  function loadMore(){var next=state.page+1;busy(el,"Loading page "+next+"…");
    searchApi(state.q,next).then(function(results){var fresh=applyDomainRules(results).results.filter(function(r){return !state.seen[r.url];});
      fresh.forEach(function(r){state.seen[r.url]=1;});state.all=state.all.concat(fresh);state.page=next;
      render(fresh.length?"":"That page brought no new results — the search service may be repeating itself.");})
    .catch(function(e){fail(el,e);});}
  function run(){var q=$(el,"[data-q]").value.trim();if(!q){setOut(el,"Type a query first.");return;}
    state={q:q,page:0,seen:{},all:[]};loadMore();}
  $(el,"[data-go]").onclick=run;onEnter($(el,"[data-q]"),run);
  $(el,"[data-infinite]").onchange=function(){lsSet(P+"infinite-scroll",$(el,"[data-infinite]").checked);if(state.all.length)render();};
  $(el,"[data-infinite]").checked=lsGet(P+"infinite-scroll",true);
});

/* 14 — Voice Search Bar (improved: mic exists on homepage + AI chat; panel version) */
add("his-014","🎤","Voice Search Bar","Search+","Speak your search. Uses your browser's speech recognition.",function(el){
  var SR=window.SpeechRecognition||window.webkitSpeechRecognition;
  el.innerHTML='<div class="q-row"><button type="button" class="q-btn" data-mic>🎤 Start listening</button>'+
  '<input class="q-in" data-q type="search" placeholder="…or type here" style="flex:1;min-width:180px">'+
  '<button type="button" class="q-btn" data-go>Search</button></div><div class="q-out">'+
  (SR?"Tap the mic and speak — your words become a Nexus search.":"Voice search is not supported in this browser (try Chrome or Edge). Typing still works here.")+"</div>"+
  note("Nexus already has a mic on the homepage search bar and in AI chat; this is the Quantum panel version.");
  function run(){doSearch(el,$(el,"[data-q]").value);}
  $(el,"[data-go]").onclick=run;onEnter($(el,"[data-q]"),run);
  $(el,"[data-mic]").onclick=function(){if(!SR){setOut(el,"Voice search is not supported in this browser (try Chrome or Edge).");return;}
    var rec=new SR();rec.lang=navigator.language||"en-US";rec.interimResults=true;
    setOut(el,"🎤 Listening… speak now.");
    rec.onresult=function(e){var text="";for(var i=0;i<e.results.length;i++)text+=e.results[i][0].transcript;
      $(el,"[data-q]").value=text;setOut(el,"Heard: <b>"+esc(text)+"</b>");
      if(e.results[e.results.length-1].isFinal)run();};
    rec.onerror=function(e){setOut(el,"Voice search failed ("+esc(e.error||"unknown")+"). Check microphone permission, or type instead.");};
    try{rec.start();}catch(e){setOut(el,"Could not start the microphone: "+esc(e.message));}};
});

/* 15 — Trending Pulse Bar (improved: trending pills exist; this adds a live ticker) */
add("his-015","🔥","Trending Pulse Bar","Search+","A scrolling pulse of trending topics — click any to search it.",function(el){
  var topics=["NVDA stock","AI news","best movies","weather tomorrow","space launch","new games","AMD stock","tech deals","cricket score","bitcoin price","new iPhone","climate news"];
  el.innerHTML='<div class="q-out" data-ticker style="overflow:hidden;white-space:nowrap"></div>'+
  '<div class="q-row" data-pills style="margin-top:10px"></div><div class="q-out" data-results>Click a trending topic to search it. “Refresh pulse” mixes in live headlines.</div>'+
  '<div class="q-row"><button type="button" class="q-btn" data-refresh>↻ Refresh pulse with live titles</button></div>'+
  note("Homepage already shows trending pills; this adds the scrolling ticker and live headline titles from Nexus search.");
  var offset=0,timer=null;
  function drawTicker(list){var bar=$(el,"[data-ticker]");
    bar.innerHTML=list.map(function(t){return "🔥 "+esc(t);}).join(" &nbsp;•&nbsp; ");
    $(el,"[data-pills]").innerHTML=list.map(function(t){return '<button type="button" class="q-btn" data-topic="'+esc(t)+'">'+esc(t)+"</button>";}).join("");
    $$(el,"[data-topic]").forEach(function(b){b.onclick=function(){var q=b.dataset.topic;
      $(el,"[data-results]").innerHTML="⏳ Searching <b>"+esc(q)+"</b>…";
      searchApi(q).then(function(results){var f=applyDomainRules(results);
        $(el,"[data-results]").innerHTML="<b>"+esc(q)+"</b><br><br>"+resultsHtml(f.results,f.removed);})
      .catch(function(e){$(el,"[data-results]").innerHTML="⚠️ "+esc(e.message);});};});
    clearInterval(timer);offset=0;
    timer=setInterval(function(){if(!document.body.contains(bar)){clearInterval(timer);return;}
      offset=(offset+1)%Math.max(1,bar.scrollWidth);bar.scrollLeft=offset;},30);}
  drawTicker(topics);
  $(el,"[data-refresh]").onclick=function(){$(el,"[data-results]").innerHTML="⏳ Fetching live titles…";
    searchApi("top news today").then(function(results){
      var live=results.slice(0,6).map(function(r){return String(r.title||"").slice(0,60);}).filter(Boolean);
      drawTicker(live.concat(topics.slice(0,6)));
      $(el,"[data-results]").innerHTML="Pulse refreshed with "+live.length+" live headline titles plus preset topics.";})
    .catch(function(e){$(el,"[data-results]").innerHTML="⚠️ "+esc(e.message)+" Preset topics still shown.";});};
});

/* 16 — Random Discovery / I'm Feeling Lucky 2.0 (improved: lucky button + roulette exist) */
add("his-016","🎲","Random Discovery / Lucky 2.0","Search+","Roll a random topic, then jump straight to its first result.",function(el){
  var seeds=["deep sea creatures","how GPS works","ancient Roman roads","black hole photo","origami dragon","volcano lightning","how airplanes fly","lost city","quantum computer","bioluminescent bay","world's oldest tree","how vaccines work","aurora borealis","hidden waterfalls","space telescope images","how bridges are built","octopus intelligence","desert oasis","glacier calving","how the internet works"];
  el.innerHTML='<div class="q-row"><button type="button" class="q-btn" data-roll>🎲 Roll a random topic</button>'+
  '<button type="button" class="q-btn" data-lucky>🍀 Lucky: open first result</button></div>'+
  '<div class="q-out">Roll for a topic, search it here, or go straight to the first result.</div>'+
  note("Homepage has I'm Feeling Lucky for your typed query (and a lucky roulette). This rolls a surprise topic for you.");
  var current="";
  function roll(){current=seeds[Math.floor(Math.random()*seeds.length)];
    setOut(el,"🎲 Your topic: <b>"+esc(current)+'</b><br><button type="button" class="q-btn" data-search>Search it in Nexus</button> '+
      '<a class="q-btn" target="_blank" rel="noopener" href="'+esc(ENGINES[0].url(current))+'">Google ↗</a>');
    $(el,"[data-search]").onclick=function(){doSearch(el,current);};return current;}
  $(el,"[data-roll]").onclick=roll;
  $(el,"[data-lucky]").onclick=function(){var topic=current||roll();
    /* Open the window synchronously inside the click so pop-up blockers allow it. */
    var win=openWin("about:blank");
    if(win){try{win.document.write("<title>Feeling lucky…</title><body style='background:#202124;color:#e8eaed;font-family:sans-serif;padding:40px'>Feeling lucky: "+esc(topic)+"</body>");}catch(e){}}
    setOut(el,"🍀 Feeling lucky with <b>"+esc(topic)+"</b>…");
    searchApi(topic).then(function(results){var first=applyDomainRules(results).results[0];
      if(first&&win){win.location.href=cleanLink(first.url);setOut(el,"Opened the first result for <b>"+esc(topic)+"</b>: "+esc(first.title||first.url));}
      else if(first){setOut(el,"Pop-up blocked. First result: "+resultHtml(first));}
      else{if(win)win.close();setOut(el,"No lucky result found for <b>"+esc(topic)+"</b>. Roll again.");}})
    .catch(function(e){if(win)win.close();fail(el,e);});};
  roll();
});

/* 17 — SafeSearch / Focus Lock (new; local PIN, SHA-256 hashed) */
add("his-017","🔒","SafeSearch / Focus Lock","Search+","Lock focus mode with a PIN: blocked words are filtered and results blurred until you unlock.",function(el){
  el.innerHTML='<div class="q-row"><input class="q-in" data-pin type="password" inputmode="numeric" placeholder="PIN (4+ digits)" style="min-width:150px">'+
  '<button type="button" class="q-btn" data-lock>🔒 Lock</button><button type="button" class="q-btn" data-unlock>🔓 Unlock</button></div>'+
  '<div class="q-row"><input class="q-in" data-words type="text" placeholder="Words to block, comma separated" style="flex:1;min-width:200px">'+
  '<button type="button" class="q-btn" data-savewords>Save block list</button></div>'+
  '<div class="q-row"><input class="q-in" data-q type="search" placeholder="Test search…" style="flex:1;min-width:180px"><button type="button" class="q-btn" data-go>Search</button></div>'+
  '<div class="q-out"></div>'+note("Your PIN is stored only as a SHA-256 hash in this browser. While locked, queries containing a blocked word are refused in this panel and results are blurred. It is a focus aid, not a parental-control guarantee.");
  function locked(){return !!lsGet(P+"focus-locked",false);}
  function words(){return lsGet(P+"focus-words",["casino","betting","adult"]);}
  function hashPin(pin){if(window.crypto&&crypto.subtle){return crypto.subtle.digest("SHA-256",new TextEncoder().encode("nexus2-his-focus:"+pin))
      .then(function(buf){return Array.prototype.map.call(new Uint8Array(buf),function(b){return b.toString(16).padStart(2,"0");}).join("");});}
    var h=0,s="nexus2-his-focus:"+pin;for(var i=0;i<s.length;i++)h=((h<<5)-h+s.charCodeAt(i))|0;return Promise.resolve("fallback-"+h);}
  function status(msg){setOut(el,(msg?esc(msg)+"<br><br>":"")+"Focus Lock is <b>"+(locked()?"🔒 LOCKED":"🔓 unlocked")+"</b>. Blocked words: "+esc(words().join(", ")||"none")+
    (lsGet(P+"focus-pin-hash",null)?"":"<br>No PIN set yet — type a PIN and press Lock to set one."));}
  $(el,"[data-words]").value=words().join(", ");
  $(el,"[data-savewords]").onclick=function(){var list=$(el,"[data-words]").value.split(",").map(function(w){return w.trim().toLowerCase();}).filter(Boolean);
    lsSet(P+"focus-words",list);status("Block list saved.");};
  $(el,"[data-lock]").onclick=function(){var pin=$(el,"[data-pin]").value.trim();
    if(pin.length<4){status("PIN must be at least 4 characters.");return;}
    hashPin(pin).then(function(h){lsSet(P+"focus-pin-hash",h);lsSet(P+"focus-locked",true);$(el,"[data-pin]").value="";status("Locked. Blocked words are now filtered in this panel.");});};
  $(el,"[data-unlock]").onclick=function(){var pin=$(el,"[data-pin]").value.trim();var saved=lsGet(P+"focus-pin-hash",null);
    if(!saved){lsSet(P+"focus-locked",false);status("No PIN was set — unlocked.");return;}
    hashPin(pin).then(function(h){if(h===saved){lsSet(P+"focus-locked",false);$(el,"[data-pin]").value="";status("Unlocked. Welcome back.");}
      else status("Wrong PIN — still locked.");});};
  function run(){var q=$(el,"[data-q]").value.trim();if(!q){status("Type a test search.");return;}
    if(locked()){var hit=words().filter(function(w){return q.toLowerCase().indexOf(w)>=0;})[0];
      if(hit){setOut(el,"🔒 Focus Lock blocked that search (matched “"+esc(hit)+"”). Unlock with your PIN to continue.");return;}}
    busy(el,"Searching…");searchApi(q).then(function(results){var f=applyDomainRules(results);
      var html=resultsHtml(f.results,f.removed);
      setOut(el,locked()?'<div style="filter:blur(6px)" title="Blurred while Focus Lock is on">'+html+"</div>"+note("Results are blurred while locked. Unlock to read them."):html);})
    .catch(function(e){fail(el,e);});}
  $(el,"[data-go]").onclick=run;onEnter($(el,"[data-q]"),run);
  status();
});

/* 18 — Quick Preview Drawer (new) */
function previewDrawer(el,results){return function(idx){var r=results[idx];if(!r)return;
  var drawer=$(el,"[data-drawer]");drawer.hidden=false;
  drawer.innerHTML='<div class="q-row"><b style="flex:1">👁 Preview</b><button type="button" class="q-btn" data-closedrawer>✕ Close</button></div>'+
  "<h4 style=\"margin:8px 0\">"+esc(r.title||r.url)+'</h4><div class="q-label">'+esc(r.domain||domainOf(r.url))+"</div><p>"+esc(r.snippet||"No snippet.")+"</p>"+
  '<div class="q-row"><a class="q-btn" target="_blank" rel="noopener" href="'+esc(cleanLink(r.url))+'">Open full page ↗</a>'+
  '<button type="button" class="q-btn" data-tryframe>Try live frame</button></div><div data-frame></div>'+
  note("Many sites refuse to be framed (X-Frame-Options), so the frame may stay blank — the summary above and Open button always work.");
  $(drawer,"[data-closedrawer]").onclick=function(){drawer.hidden=true;drawer.innerHTML="";};
  $(drawer,"[data-tryframe]").onclick=function(){$(drawer,"[data-frame]").innerHTML=
    '<iframe src="'+esc(cleanLink(r.url))+'" title="Preview" sandbox="allow-scripts allow-same-origin" style="width:100%;height:380px;border:1px solid var(--line,#5f6368);border-radius:12px;background:#fff"></iframe>';};};}
add("his-018","👁️","Quick Preview Drawer","Search+","Eye icon opens a side drawer with title, snippet and domain — no tab switch.",function(el){
  var p=searchPanel(el,"Search query…","Search");
  el.insertAdjacentHTML("beforeend",'<div class="q-out" data-drawer hidden style="border:2px solid var(--accent,#8ab4f8)"></div>');
  function run(){doSearch(el,p.input.value,function(results,removed,q){
    setOut(el,"<b>"+esc(q)+"</b><br><br>"+(results.length?results.map(function(r,i){return resultHtml(r,{eye:i});}).join(""):resultsHtml(results,removed)));
    var open=previewDrawer(el,results);
    $$(el,"[data-eye]").forEach(function(b){b.onclick=function(){open(Number(b.dataset.eye));};});});}
  p.btn.onclick=run;onEnter(p.input,run);
});

/* 19 — Keyword Highlighter in Preview (improved: mega citation highlighter is different) */
function highlightHtml(text,query){var terms=String(query||"").toLowerCase().split(/\s+/).filter(function(t){return t.length>1;});
  var html=esc(text);terms.forEach(function(t){var re=new RegExp("("+t.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")+")","gi");
    html=html.replace(re,'<mark style="background:#ffe58a;color:#202124;padding:0 2px;border-radius:3px">$1</mark>');});return html;}
add("his-019","🖍️","Keyword Highlighter","Search+","Your query terms glow inside preview text so you can scan fast.",function(el){
  el.innerHTML='<div class="q-row"><input class="q-in" data-q type="search" placeholder="Search query…" style="flex:1;min-width:180px">'+
  '<button type="button" class="q-btn" data-go>Search + highlight</button></div>'+
  '<label class="q-label">Or paste any text to highlight:</label><textarea class="q-in" data-text rows="3" placeholder="Paste text, then highlight the query words in it"></textarea>'+
  '<div class="q-row"><button type="button" class="q-btn" data-highlight>🖍 Highlight pasted text</button></div><div class="q-out">Search results and pasted text get your keywords highlighted.</div>';
  function run(){var q=$(el,"[data-q]").value.trim();
    doSearch(el,q,function(results,removed){
      setOut(el,"<b>"+highlightHtml(q,q)+"</b><br><br>"+(results.length?results.map(function(r){
        return '<div style="margin:0 0 12px"><a href="'+esc(cleanLink(r.url))+'" target="_blank" rel="noopener"><b>'+highlightHtml(r.title||r.url,q)+"</b></a>"+
        '<div class="q-label">'+esc(r.domain||domainOf(r.url))+"</div><div>"+highlightHtml(r.snippet||"",q)+"</div></div>";}).join(""):resultsHtml(results,removed)));});}
  $(el,"[data-go]").onclick=run;onEnter($(el,"[data-q]"),run);
  $(el,"[data-highlight]").onclick=function(){var q=$(el,"[data-q]").value.trim(),text=$(el,"[data-text]").value;
    if(!q){setOut(el,"Type the keywords to highlight in the search box first.");return;}
    if(!text.trim()){setOut(el,"Paste some text first.");return;}
    setOut(el,highlightHtml(text,q).replace(/\n/g,"<br>"));};
});

/* 20 — Offline Cached Searches (new) */
add("his-020","💾","Offline Cached Searches","Search+","Your last 50 Quantum searches, readable with no connection.",function(el){
  el.innerHTML='<div class="q-row"><input class="q-in" data-q type="search" placeholder="Filter cached searches…" style="flex:1;min-width:180px">'+
  '<button type="button" class="q-btn" data-clear>Clear cache</button></div><div class="q-out"></div>'+
  note("Every search in these Quantum panels is cached here (last 50, this browser only), so you can re-read results offline. You are currently "+(navigator.onLine?"online":"OFFLINE")+".");
  function draw(){var needle=$(el,"[data-q]").value.trim().toLowerCase();
    var list=lsGet(P+"offline-cache",[]).filter(function(e){return !needle||e.q.toLowerCase().indexOf(needle)>=0;});
    if(!list.length){setOut(el,"Nothing cached yet — run a search in any Quantum search panel and it will be saved here.");return;}
    setOut(el,list.map(function(e,i){return '<div style="margin:0 0 10px"><button type="button" class="q-btn" data-open="'+i+'">💾 '+esc(e.q)+'</button> '+
      '<span class="q-label">'+new Date(e.at).toLocaleString()+" · "+e.results.length+" results</span></div>";}).join(""));
    $$(el,"[data-open]").forEach(function(b){b.onclick=function(){var e=list[Number(b.dataset.open)];
      setOut(el,"<b>"+esc(e.q)+"</b> <span class=\"q-label\">cached "+new Date(e.at).toLocaleString()+"</span><br><br>"+
        e.results.map(function(r){return resultHtml(r);}).join("")+
        '<button type="button" class="q-btn" data-back>← All cached searches</button>');
      $(el,"[data-back]").onclick=draw;};});}
  $(el,"[data-q]").addEventListener("input",draw);
  $(el,"[data-clear]").onclick=function(){lsDel(P+"offline-cache");draw();};
  draw();
});

/* Shared AI panel scaffold for 21-40. */
function aiPanel(el,opts){el.innerHTML=(opts.extra||"")+
  (opts.area?'<textarea class="q-in" data-in rows="4" placeholder="'+esc(opts.placeholder)+'"></textarea>'
            :'<div class="q-row"><input class="q-in" data-in type="text" placeholder="'+esc(opts.placeholder)+'" style="flex:1;min-width:200px"></div>')+
  '<div class="q-row"><button type="button" class="q-btn" data-go>'+esc(opts.btn)+"</button>"+copyBtn("Copy result")+"</div>"+
  '<div class="q-out">'+esc(opts.hint||"Result appears here.")+"</div>"+(opts.note?note(opts.note):"");
  var input=$(el,"[data-in]");
  function run(){var v=input.value.trim();if(!v&&!opts.allowEmpty){setOut(el,"Type something first.");input.focus();return;}
    var prompt=opts.prompt(v,el);if(prompt==null)return;
    aiInto(el,prompt,opts.fallback?function(){return opts.fallback(v,el);}:null);}
  $(el,"[data-go]").onclick=run;
  if(!opts.area)onEnter(input,run);
  wireCopy(el,function(){var o=outBox(el);return o?o.innerText:"";});
  if(opts.wire)opts.wire(el,input,run);
  return{input:input,run:run};}

/* 21 — Instant TL;DR Summary Box (improved: AI Overview exists on search; this is paste-anything) */
add("his-021","⚡","Instant TL;DR Summary Box","AI+","Paste text or a topic — get a 3-bullet TL;DR.",function(el){
  aiPanel(el,{area:true,placeholder:"Paste an article, notes, or just a topic…",btn:"TL;DR it",
    hint:"Three bullets, no fluff.",
    note:"Homepage search already shows an AI Overview for queries; this summarises anything you paste.",
    prompt:function(v){return "Summarise the following as exactly 3 short bullet points starting with \"• \", then one line starting \"TL;DR: \". Be accurate; do not invent facts.\n\n"+v.slice(0,8000);},
    fallback:function(v){var sents=v.replace(/\s+/g," ").split(/(?<=[.!?])\s+/).filter(function(s){return s.length>20;});
      var picks=sents.length?[sents[0],sents[Math.floor(sents.length/2)],sents[sents.length-1]]:[v.slice(0,200)];
      picks=picks.filter(function(s,i){return picks.indexOf(s)===i;});
      return picks.map(function(s){return "• "+esc(s.slice(0,220));}).join("<br>")+"<br>(First/middle/last sentences, picked locally.)";}});
});

/* 22 — Follow-Up Chat Drawer (improved: mega-search Ask-AI threading exists; standalone mini chat) */
add("his-022","💬","Follow-Up Chat Drawer","AI+","Mini chat with context — paste a topic, then keep asking follow-ups.",function(el){
  el.innerHTML='<label class="q-label">Context (topic, article, result…)</label><textarea class="q-in" data-context rows="3" placeholder="e.g. Paste a search result or topic here"></textarea>'+
  '<div class="q-out" data-log style="max-height:320px;overflow:auto">Set the context, then ask your first follow-up below.</div>'+
  '<div class="q-row"><input class="q-in" data-q type="text" placeholder="Ask a follow-up…" style="flex:1;min-width:180px">'+
  '<button type="button" class="q-btn" data-go>Send</button><button type="button" class="q-btn" data-clear>Clear chat</button></div>'+
  note("Mega-search already adds “Ask AI about this” to homepage results; this drawer keeps a whole follow-up thread in Quantum.");
  var history=[];
  function draw(){var log=$(el,"[data-log]");
    log.innerHTML=history.length?history.map(function(m){return "<p><b>"+(m.role==="user"?"You":"Nexus AI")+":</b> "+esc(m.content).replace(/\n/g,"<br>")+"</p>";}).join("")
      :"Set the context, then ask your first follow-up below.";
    log.scrollTop=log.scrollHeight;}
  function send(){var q=$(el,"[data-q]").value.trim();if(!q)return;$(el,"[data-q]").value="";
    var context=$(el,"[data-context]").value.trim();
    history.push({role:"user",content:q});draw();
    var messages=[];if(context)messages.push({role:"user",content:"Context for our chat:\n"+context.slice(0,4000)+"\n\nAnswer my follow-ups using this context where relevant."},
      {role:"assistant",content:"Got it — ask away."});
    messages=messages.concat(history.slice(-10));
    var log=$(el,"[data-log]");log.innerHTML+="<p>⏳ Nexus AI is thinking…</p>";log.scrollTop=log.scrollHeight;
    aiCall(messages).then(function(t){history.push({role:"assistant",content:t});draw();})
    .catch(function(e){history.push({role:"assistant",content:"⚠️ "+e.message});draw();});}
  $(el,"[data-go]").onclick=send;onEnter($(el,"[data-q]"),send);
  $(el,"[data-clear]").onclick=function(){history=[];draw();};
});

/* 23 — ELI5 Button (new) */
add("his-023","🧒","ELI5 — Explain Like I'm 5","AI+","Any topic, explained with simple words and a friendly analogy.",function(el){
  aiPanel(el,{placeholder:"Topic e.g. black holes, inflation, how Wi-Fi works",btn:"Explain simply",
    hint:"Simple words, one good analogy, no jargon.",
    prompt:function(v){return "Explain \""+v+"\" like I'm 5 years old: very simple words, one friendly analogy, under 150 words. Then add one line \"Grown-up version:\" with the accurate one-sentence explanation.";},
    fallback:function(v){return "Think of <b>"+esc(v)+"</b> like a story with a beginning, a middle and an end — ask Nexus AI again when it is back for the full simple version.";}});
});

/* 24 — Code Generator Mode (new) */
add("his-024","💻","Code Generator Mode","AI+","Describe what to build, pick a language, get ready-to-paste code.",function(el){
  var langs=["JavaScript","Python","HTML/CSS","Java","C++","C#","Go","Rust","PHP","SQL","Bash","TypeScript"];
  aiPanel(el,{area:true,placeholder:"Describe the code e.g. a function that checks if a number is prime, with tests",btn:"Generate code",
    extra:'<div class="q-row"><label class="q-label">Language</label><select class="q-in" data-lang>'+
      langs.map(function(l){return '<option value="'+esc(l)+'">'+esc(l)+"</option>";}).join("")+"</select></div>",
    hint:"Code plus a short how-it-works note.",
    prompt:function(v,el2){return "Write "+$(el2,"[data-lang]").value+" code for: "+v+"\nReply with one code block, then 2-3 short lines explaining how it works and how to run it. Keep it complete and runnable.";},
    fallback:function(v,el2){return "Skeleton ("+esc($(el2,"[data-lang]").value)+") for: "+esc(v)+"<br>1. Read the inputs<br>2. Do the main step<br>3. Return/print the result<br>Reconnect Nexus AI for full generated code.";}});
});

/* 25 — Pro/Con Debate View (improved: galaxy has a blank pros/cons template) */
add("his-025","⚖️","Pro/Con Debate View","AI+","Both sides of any question, side by side, with a balanced verdict.",function(el){
  el.innerHTML='<div class="q-row"><input class="q-in" data-in type="text" placeholder="Question e.g. Should schools ban phones?" style="flex:1;min-width:200px">'+
  '<button type="button" class="q-btn" data-go>Debate it</button></div>'+
  '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:14px">'+
  '<div class="q-out" data-pro>✅ Pros appear here.</div><div class="q-out" data-con>❌ Cons appear here.</div></div>'+
  '<div class="q-out" data-verdict>Verdict appears here.</div>'+
  note("Galaxy has a blank pros/cons template; this fills both sides with AI arguments.");
  function run(){var q=$(el,"[data-in]").value.trim();if(!q){$(el,"[data-verdict]").innerHTML="Type a question first.";return;}
    $(el,"[data-pro]").innerHTML="⏳ Arguing for…";$(el,"[data-con]").innerHTML="⏳ Arguing against…";$(el,"[data-verdict]").innerHTML="⏳ Weighing it up…";
    aiAsk("Debate this question fairly: \""+q+"\"\nReply in exactly this format:\nPROS:\n- point\n- point\n- point\nCONS:\n- point\n- point\n- point\nVERDICT: one balanced sentence.").then(function(t){
      function section(name,next){var m=t.match(new RegExp(name+":([\\s\\S]*?)(?:"+(next||"$")+")","i"));return m?m[1].trim():"";}
      var pros=section("PROS","CONS:"),cons=section("CONS","VERDICT:"),verdict=section("VERDICT");
      if(!pros&&!cons){$(el,"[data-pro]").innerHTML=esc(t).replace(/\n/g,"<br>");$(el,"[data-con]").innerHTML="";$(el,"[data-verdict]").innerHTML="";return;}
      $(el,"[data-pro]").innerHTML="<b>✅ Pros</b><br>"+esc(pros).replace(/\n/g,"<br>");
      $(el,"[data-con]").innerHTML="<b>❌ Cons</b><br>"+esc(cons).replace(/\n/g,"<br>");
      $(el,"[data-verdict]").innerHTML="<b>⚖️ Verdict:</b> "+esc(verdict);})
    .catch(function(e){$(el,"[data-pro]").innerHTML="✅ Pros: (AI unavailable)";$(el,"[data-con]").innerHTML="❌ Cons: (AI unavailable)";
      $(el,"[data-verdict]").innerHTML="⚠️ "+esc(e.message)+"<br>Local starter — Pros: saves time/money, simpler. Cons: cost, risk, effort. Fill in for: "+esc(q);});}
  $(el,"[data-go]").onclick=run;onEnter($(el,"[data-in]"),run);
});

/* 26 — AI Prompt Enhancer (new, with local template fallback) */
add("his-026","✨","AI Prompt Enhancer","AI+","Turn a rough prompt into a clear, powerful one.",function(el){
  function localEnhance(v){return "You are an expert assistant. Task: "+v+"\n\nRequirements:\n- Be specific and accurate; say if unsure\n- Use clear headings or bullet points\n- Give one concrete example\n- Keep it as short as possible while complete\n\nOutput format: start with the direct answer, then brief supporting detail.";}
  aiPanel(el,{area:true,placeholder:"Your rough prompt e.g. write about dogs",btn:"Enhance prompt",
    hint:"A sharper prompt you can paste into any AI.",
    prompt:function(v){return "Rewrite this into a much better AI prompt. Add role, context, constraints and output format, but keep the original intent. Reply with ONLY the improved prompt, ready to paste:\n\n"+v;},
    fallback:function(v){return esc(localEnhance(v)).replace(/\n/g,"<br>");}});
});

/* 27 — Page Translator 30+ languages (improved: instant translate covers 14 languages) */
add("his-027","🌍","Translator — 30+ Languages","AI+","Translate any text into 36 languages with Nexus AI.",function(el){
  var langs=["Spanish","French","German","Hindi","Telugu","Tamil","Italian","Portuguese","Japanese","Korean","Chinese (Simplified)","Arabic","Russian","English","Bengali","Urdu","Marathi","Kannada","Malayalam","Gujarati","Punjabi","Dutch","Swedish","Norwegian","Danish","Finnish","Polish","Turkish","Greek","Hebrew","Thai","Vietnamese","Indonesian","Malay","Ukrainian","Persian"];
  aiPanel(el,{area:true,placeholder:"Text to translate…",btn:"Translate",
    extra:'<div class="q-row"><label class="q-label">Translate to</label><select class="q-in" data-lang>'+
      langs.map(function(l){return '<option value="'+esc(l)+'">'+esc(l)+"</option>";}).join("")+"</select></div>",
    hint:langs.length+" languages available.",
    note:"Homepage instant translate handles short phrases in 14 languages; this panel does longer text in "+langs.length+".",
    prompt:function(v,el2){return "Translate the following text into "+$(el2,"[data-lang]").value+". Reply with ONLY the translation, keeping tone and formatting:\n\n"+v.slice(0,6000);},
    fallback:function(v,el2){return "Translation to "+esc($(el2,"[data-lang]").value)+" needs Nexus AI. Your text is kept above — try again when AI is back, or use the homepage instant translate for short phrases.";}});
});

/* 28 — Smart Citation Builder MLA/APA/Chicago (improved: galaxy APA/MLA, Chicago added) */
add("his-028","📚","Smart Citation Builder","AI+","MLA, APA and Chicago citations from one small form.",function(el){
  el.innerHTML='<div class="q-row"><input class="q-in" data-author type="text" placeholder="Author Last, First" style="flex:1;min-width:150px">'+
  '<input class="q-in" data-title type="text" placeholder="Title of work" style="flex:1;min-width:170px"></div>'+
  '<div class="q-row"><input class="q-in" data-pub type="text" placeholder="Publisher / website" style="flex:1;min-width:150px">'+
  '<input class="q-in" data-year type="text" placeholder="Year" style="width:90px">'+
  '<input class="q-in" data-url type="url" placeholder="URL (optional)" style="flex:1;min-width:170px">'+
  '<button type="button" class="q-btn" data-go>Build citations</button>'+copyBtn("Copy all")+"</div>"+
  '<div class="q-out">Fill the form — MLA, APA and Chicago appear here.</div>'+
  note("Galaxy already generates APA/MLA; this adds Chicago and URLs, all three at once.");
  function build(){var author=$(el,"[data-author]").value.trim(),title=$(el,"[data-title]").value.trim()||"Title",
    pub=$(el,"[data-pub]").value.trim()||"Publisher",year=$(el,"[data-year]").value.trim()||String(new Date().getFullYear()),
    url=$(el,"[data-url]").value.trim();
    var last=author.split(",")[0].trim()||"Author",first=(author.split(",")[1]||"").trim();
    var apa=last+", "+(first?first[0]+". ":"")+"("+year+"). "+title+". "+pub+"."+(url?" "+url:"");
    var mla=last+(first?", "+first:"")+". \""+title+".\" "+pub+", "+year+"."+(url?" "+url+".":"");
    var chicago=last+(first?", "+first:"")+". \""+title+".\" "+pub+". "+year+"."+(url?" "+url+".":"");
    setOut(el,"<b>APA:</b> "+esc(apa)+"<br><br><b>MLA:</b> "+esc(mla)+"<br><br><b>Chicago:</b> "+esc(chicago));
    return "APA: "+apa+"\nMLA: "+mla+"\nChicago: "+chicago;}
  var lastBuilt="";
  $(el,"[data-go]").onclick=function(){lastBuilt=build();};
  wireCopy(el,function(){return lastBuilt||build();});
});

/* 29 — Voice Read-Aloud TTS (improved: AI replies can be spoken; this reads any text) */
add("his-029","🔊","Voice Read-Aloud","AI+","Paste text and hear it read aloud — control speed and pitch.",function(el){
  el.innerHTML='<textarea class="q-in" data-in rows="4" placeholder="Paste text to hear it read aloud…"></textarea>'+
  '<div class="q-row"><label class="q-label">Speed <input type="range" data-rate min="0.5" max="2" step="0.1" value="1"> <span data-rateval>1.0×</span></label>'+
  '<label class="q-label">Pitch <input type="range" data-pitch min="0" max="2" step="0.1" value="1"> <span data-pitchval>1.0</span></label>'+
  '<select class="q-in" data-voice></select></div>'+
  '<div class="q-row"><button type="button" class="q-btn" data-speak>▶ Read aloud</button>'+
  '<button type="button" class="q-btn" data-pause>⏸ Pause / resume</button>'+
  '<button type="button" class="q-btn" data-stop>⏹ Stop</button></div>'+
  '<div class="q-out">'+("speechSynthesis" in window?"Ready. Your browser provides the voices — nothing is uploaded.":"Text-to-speech is not supported in this browser.")+"</div>"+
  note("Nexus AI replies can already be spoken aloud; this reads any text you paste, with rate/pitch control.");
  var voiceSel=$(el,"[data-voice]");
  function loadVoices(){if(!("speechSynthesis" in window))return;var voices=speechSynthesis.getVoices();
    voiceSel.innerHTML=voices.length?voices.map(function(v,i){return '<option value="'+i+'">'+esc(v.name)+" ("+esc(v.lang)+")</option>";}).join(""):'<option value="">Default voice</option>';}
  loadVoices();if("speechSynthesis" in window)speechSynthesis.onvoiceschanged=loadVoices;
  $(el,"[data-rate]").oninput=function(){$(el,"[data-rateval]").textContent=Number(this.value).toFixed(1)+"×";};
  $(el,"[data-pitch]").oninput=function(){$(el,"[data-pitchval]").textContent=Number(this.value).toFixed(1);};
  $(el,"[data-speak]").onclick=function(){if(!("speechSynthesis" in window)){setOut(el,"Text-to-speech is not supported in this browser.");return;}
    var text=$(el,"[data-in]").value.trim();if(!text){setOut(el,"Paste some text first.");return;}
    speechSynthesis.cancel();var u=new SpeechSynthesisUtterance(text.slice(0,4000));
    u.rate=Number($(el,"[data-rate]").value);u.pitch=Number($(el,"[data-pitch]").value);
    var voices=speechSynthesis.getVoices();if(voices[Number(voiceSel.value)])u.voice=voices[Number(voiceSel.value)];
    u.onend=function(){setOut(el,"Finished reading.");};
    speechSynthesis.speak(u);setOut(el,"🔊 Reading "+Math.min(text.length,4000)+" characters…");};
  $(el,"[data-pause]").onclick=function(){if(!("speechSynthesis" in window))return;
    if(speechSynthesis.paused){speechSynthesis.resume();setOut(el,"▶ Resumed.");}
    else if(speechSynthesis.speaking){speechSynthesis.pause();setOut(el,"⏸ Paused.");}};
  $(el,"[data-stop]").onclick=function(){if("speechSynthesis" in window)speechSynthesis.cancel();setOut(el,"⏹ Stopped.");};
});

/* 30 — AI Image Prompt Helper (new) */
add("his-030","🎨","AI Image Prompt Helper","AI+","Turn a rough idea into a detailed image-generation prompt.",function(el){
  var styles=["Photorealistic","Cinematic","Anime","Digital painting","3D render","Watercolor","Pixel art","Cyberpunk","Vintage photo","Minimalist poster"];
  function localPrompt(idea,style){return idea+", "+style.toLowerCase()+" style, highly detailed, sharp focus, dramatic lighting, rich colours, balanced composition, ultra high resolution --style raw";}
  aiPanel(el,{placeholder:"Image idea e.g. a cat astronaut on Mars",btn:"Build image prompt",
    extra:'<div class="q-row"><label class="q-label">Style</label><select class="q-in" data-style>'+
      styles.map(function(s){return '<option value="'+esc(s)+'">'+esc(s)+"</option>";}).join("")+"</select></div>",
    hint:"A detailed prompt ready for any image generator.",
    prompt:function(v,el2){return "Turn this image idea into one detailed image-generation prompt in "+$(el2,"[data-style]").value+" style. Include subject, setting, lighting, colours, mood, composition and quality tags. Reply with ONLY the prompt:\n\n"+v;},
    fallback:function(v,el2){return esc(localPrompt(v,$(el2,"[data-style]").value));}});
});

/* 31 — Fact-Check Cross-Reference (new) */
add("his-031","✅","Fact-Check Cross-Reference","AI+","Check a claim against real search sources, then get an AI verdict citing them.",function(el){
  el.innerHTML='<div class="q-row"><input class="q-in" data-in type="text" placeholder="Claim e.g. The Moon landing was faked" style="flex:1;min-width:220px">'+
  '<button type="button" class="q-btn" data-go>Fact-check</button></div><div class="q-out">Sources are fetched live; the verdict cites the real domains found.</div>';
  function run(){var claim=$(el,"[data-in]").value.trim();if(!claim){setOut(el,"Type a claim to check.");return;}
    busy(el,"Searching for sources…");
    Promise.all([searchApi(claim),searchApi(claim+" fact check"),searchApi(claim+" evidence"),searchApi(claim+" explained")]).then(function(batches){
      var seen={},sources=[];
      batches.forEach(function(list){list.forEach(function(r){if(r.url&&!seen[r.url]){seen[r.url]=1;sources.push(r);}});});
      sources=applyDomainRules(sources).results.slice(0,8);
      if(sources.length<3){setOut(el,"Only "+sources.length+" source(s) came back — not enough to cross-reference honestly. Try rewording the claim.<br><br>"+resultsHtml(sources,0));return;}
      var listHtml=sources.map(function(r,i){return "<b>["+(i+1)+"]</b> "+resultHtml(r);}).join("");
      setOut(el,"<b>Sources ("+sources.length+"):</b><br>"+listHtml+"⏳ Asking Nexus AI for a verdict…");
      var context=sources.map(function(r,i){return "["+(i+1)+"] "+(r.title||"")+" ("+(r.domain||domainOf(r.url))+") — "+(r.snippet||"");}).join("\n");
      aiAsk("Fact-check this claim using ONLY the sources below. Give: Verdict (True / Mostly true / Mixed / Mostly false / False / Unproven), 2-3 sentences of reasoning citing sources like [1], [2] with their domains, and what would change the verdict. Do not invent sources.\n\nClaim: "+claim+"\n\nSources:\n"+context)
      .then(function(t){setOut(el,"<b>Sources ("+sources.length+"):</b><br>"+listHtml+"<b>Verdict:</b><br>"+esc(t).replace(/\n/g,"<br>"));})
      .catch(function(e){setOut(el,"<b>Sources ("+sources.length+"):</b><br>"+listHtml+"⚠️ AI verdict unavailable: "+esc(e.message)+"<br>Compare the sources above yourself — agreement across independent domains is the signal.");});
    }).catch(function(e){fail(el,e);});}
  $(el,"[data-go]").onclick=run;onEnter($(el,"[data-in]"),run);
});

/* 32 — Step-by-Step How-To checklist mode (new) */
add("his-032","☑️","Step-by-Step How-To Checklist","AI+","Any task broken into tick-off steps. Progress is saved.",function(el){
  el.innerHTML='<div class="q-row"><input class="q-in" data-in type="text" placeholder="How to… e.g. change a bicycle tyre" style="flex:1;min-width:200px">'+
  '<button type="button" class="q-btn" data-go>Make checklist</button></div><div class="q-out"></div>';
  function saved(){return lsGet(P+"howto",null);}
  function draw(){var data=saved();if(!data||!data.steps.length){setOut(el,"Describe a task and get a checklist you can tick off. Progress saves in this browser.");return;}
    var done=data.steps.filter(function(s){return s.done;}).length;
    setOut(el,"<b>"+esc(data.task)+"</b> — "+done+"/"+data.steps.length+" done"+
      (done===data.steps.length?" 🎉 All done!":"")+"<br><br>"+
      data.steps.map(function(s,i){return '<label style="display:block;margin:6px 0"><input type="checkbox" data-step="'+i+'"'+(s.done?" checked":"")+"> "+
        (s.done?"<s>"+esc(s.text)+"</s>":esc(s.text))+"</label>";}).join("")+
      '<button type="button" class="q-btn" data-reset>Reset ticks</button>');
    $$(el,"[data-step]").forEach(function(box){box.onchange=function(){var d=saved();d.steps[Number(box.dataset.step)].done=box.checked;lsSet(P+"howto",d);draw();};});
    $(el,"[data-reset]").onclick=function(){var d=saved();d.steps.forEach(function(s){s.done=false;});lsSet(P+"howto",d);draw();};}
  function run(){var task=$(el,"[data-in]").value.trim();if(!task){setOut(el,"Describe the task first.");return;}
    busy(el,"Breaking it into steps…");
    aiAsk("Give step-by-step instructions for: "+task+"\nReply with ONLY a numbered list of 5-10 short steps, one per line, no intro or outro.").then(function(t){
      var steps=t.split("\n").map(function(line){return line.replace(/^\s*(?:\d+[.)]|[-•*])\s*/,"").trim();}).filter(function(line){return line.length>3;}).slice(0,12);
      if(!steps.length)throw new Error("AI returned no steps.");
      lsSet(P+"howto",{task:task,steps:steps.map(function(s){return{text:s,done:false};})});draw();})
    .catch(function(e){lsSet(P+"howto",{task:task,steps:["Gather what you need","Prepare your workspace","Do the first small step","Check your work","Finish and tidy up"].map(function(s){return{text:s,done:false};})});
      draw();var o=outBox(el);o.innerHTML+=" <br>⚠️ "+esc(e.message)+" Showing a generic starter checklist — edit by re-running when AI is back.";});}
  $(el,"[data-go]").onclick=run;onEnter($(el,"[data-in]"),run);draw();
});

/* 33 — Email & Message Drafter (new) */
add("his-033","✉️","Email & Message Drafter","AI+","Say what you need, pick a tone, get a ready-to-send draft.",function(el){
  var tones=["Professional","Friendly","Formal","Casual","Apologetic","Persuasive","Short & direct"];
  function localDraft(v,tone){return "Hi,\n\nI hope you're well. I'm writing about: "+v+"\n\nPlease let me know what you think, and thanks for your time.\n\nBest regards";}
  aiPanel(el,{area:true,placeholder:"What is the message about? e.g. ask my manager for Friday off for a family event",btn:"Draft it",
    extra:'<div class="q-row"><label class="q-label">Tone</label><select class="q-in" data-tone>'+
      tones.map(function(t){return '<option value="'+esc(t)+'">'+esc(t)+"</option>";}).join("")+
      '</select><label class="q-label">Type</label><select class="q-in" data-kind><option>Email</option><option>Text message</option><option>WhatsApp message</option><option>Cover letter</option></select></div>',
    hint:"Subject line included for emails. Copy and send.",
    prompt:function(v,el2){return "Draft a "+$(el2,"[data-kind]").value+" in a "+$(el2,"[data-tone]").value+" tone about: "+v+
      "\nIf it is an email, start with \"Subject: …\". Keep it natural and ready to send, with [brackets] only where I must fill in a name or date.";},
    fallback:function(v,el2){return esc(localDraft(v,$(el2,"[data-tone]").value)).replace(/\n/g,"<br>");}});
});

/* 34 — Custom System Persona (improved: mega-ai personas exist; these four + persisted chat) */
add("his-034","🎭","Custom System Persona","AI+","Chat as Concise, Teacher, Coder or Retro Sci-Fi. Your choice is remembered.",function(el){
  var personas={
    "Concise":"You are ultra-concise. Answer in as few words as possible, no filler.",
    "Teacher":"You are a patient teacher. Explain step by step with a simple example, then ask one check question.",
    "Coder":"You are a senior coder. Answer with working code first, then brief notes on trade-offs.",
    "Retro Sci-Fi":"You are a 1950s retro sci-fi computer. Answer helpfully in that voice, with playful vintage tech flavour, but stay accurate."};
  var names=Object.keys(personas);
  el.innerHTML='<div class="q-row">'+names.map(function(n){return '<button type="button" class="q-btn" data-persona="'+esc(n)+'">'+esc(n)+"</button>";}).join("")+"</div>"+
  '<div class="q-out" data-log style="max-height:300px;overflow:auto"></div>'+
  '<div class="q-row"><input class="q-in" data-q type="text" placeholder="Message your persona…" style="flex:1;min-width:180px">'+
  '<button type="button" class="q-btn" data-go>Send</button></div>'+
  note("Mega-AI already has personas (coder, tutor…) for the main chat; this panel adds Concise/Teacher/Retro Sci-Fi and remembers your pick.");
  var history=[];
  function current(){var p=lsGet(P+"persona","Teacher");return personas[p]?p:"Teacher";}
  function draw(){var log=$(el,"[data-log]");
    log.innerHTML="<b>Persona: "+esc(current())+"</b><br>"+(history.length?history.map(function(m){
      return "<p><b>"+(m.role==="user"?"You":esc(current()))+":</b> "+esc(m.content).replace(/\n/g,"<br>")+"</p>";}).join("")
      :"Pick a persona and say hello.");log.scrollTop=log.scrollHeight;
    $$(el,"[data-persona]").forEach(function(b){b.style.outline=b.dataset.persona===current()?"3px solid currentColor":"";});}
  $$(el,"[data-persona]").forEach(function(b){b.onclick=function(){lsSet(P+"persona",b.dataset.persona);history=[];draw();};});
  function send(){var q=$(el,"[data-q]").value.trim();if(!q)return;$(el,"[data-q]").value="";
    history.push({role:"user",content:q});draw();
    var messages=[{role:"system",content:personas[current()]}].concat(history.slice(-10));
    aiCall(messages).then(function(t){history.push({role:"assistant",content:t});draw();})
    .catch(function(e){history.push({role:"assistant",content:"⚠️ "+e.message});draw();});}
  $(el,"[data-go]").onclick=send;onEnter($(el,"[data-q]"),send);draw();
});

/* 35 — Local Model Connector (new; key stays in browser, never sent to Nexus server) */
add("his-035","🔌","Local Model Connector","AI+","Use your own Groq key or a local Ollama — straight from your browser.",function(el){
  el.innerHTML=note("Your key is stored ONLY in this browser's localStorage and sent ONLY to api.groq.com from your browser. It is never sent to the Nexus server. Anyone with access to this browser profile could read it — use a key you can revoke.")+
  '<div class="q-row"><input class="q-in" data-key type="password" placeholder="Your Groq API key (gsk_…)" autocomplete="off" style="flex:1;min-width:200px">'+
  '<button type="button" class="q-btn" data-savekey>Save key in browser</button><button type="button" class="q-btn" data-delkey>Delete key</button></div>'+
  '<div class="q-row"><input class="q-in" data-ollama type="url" placeholder="Ollama URL e.g. http://localhost:11434" style="flex:1;min-width:200px">'+
  '<input class="q-in" data-model type="text" placeholder="Model e.g. llama-3.1-8b-instant" style="flex:1;min-width:170px"></div>'+
  '<div class="q-row"><input class="q-in" data-q type="text" placeholder="Test prompt e.g. Say hello in 5 words" style="flex:1;min-width:200px">'+
  '<button type="button" class="q-btn" data-testgroq>Test Groq</button><button type="button" class="q-btn" data-testollama>Test Ollama</button></div>'+
  '<div class="q-out"></div>'+
  note("Ollama note: your browser will block the call unless Ollama allows this site's origin (set OLLAMA_ORIGINS on the Ollama machine) and, on an https Nexus page, mixed-content rules may block http://localhost. That is a browser security rule, not a Nexus bug.");
  function status(msg){var has=!!lsGet(P+"groq-key","");
    setOut(el,(msg?esc(msg)+"<br><br>":"")+"Groq key in this browser: <b>"+(has?"saved (hidden)":"not saved")+"</b>. Ollama URL: <b>"+esc(lsGet(P+"ollama-url","")||"not set")+"</b>.");}
  $(el,"[data-ollama]").value=lsGet(P+"ollama-url","http://localhost:11434");
  $(el,"[data-model]").value=lsGet(P+"local-model","llama-3.1-8b-instant");
  $(el,"[data-savekey]").onclick=function(){var k=$(el,"[data-key]").value.trim();
    if(!k){status("Paste a key first.");return;}
    lsSet(P+"groq-key",k);$(el,"[data-key]").value="";status("Key saved in this browser only.");};
  $(el,"[data-delkey]").onclick=function(){lsDel(P+"groq-key");status("Key deleted from this browser.");};
  $(el,"[data-testgroq]").onclick=function(){var key=lsGet(P+"groq-key","")||$(el,"[data-key]").value.trim();
    if(!key){status("Save or paste your Groq key first.");return;}
    var prompt=$(el,"[data-q]").value.trim()||"Say hello in 5 words.";
    var model=$(el,"[data-model]").value.trim()||"llama-3.1-8b-instant";lsSet(P+"local-model",model);
    busy(el,"Calling api.groq.com directly from your browser…");
    fetch("https://api.groq.com/openai/v1/chat/completions",{method:"POST",
      headers:{"Content-Type":"application/json","Authorization":"Bearer "+key},
      body:JSON.stringify({model:model,messages:[{role:"user",content:prompt}],max_tokens:300})})
    .then(function(r){return r.json().catch(function(){return{};}).then(function(d){
      if(!r.ok)throw new Error((d.error&&d.error.message)||("Groq HTTP "+r.status));
      var text=d.choices&&d.choices[0]&&d.choices[0].message&&d.choices[0].message.content;
      setOut(el,"✅ Groq replied (model "+esc(model)+"):<br>"+esc(text||"(empty reply)"));});})
    .catch(function(e){setOut(el,"⚠️ Groq test failed: "+esc(e.message)+"<br>Check the key and model name. The key was sent only to api.groq.com.");});};
  $(el,"[data-testollama]").onclick=function(){var base=$(el,"[data-ollama]").value.trim().replace(/\/$/,"");
    if(!base){status("Enter your Ollama URL first.");return;}
    lsSet(P+"ollama-url",base);
    var prompt=$(el,"[data-q]").value.trim()||"Say hello in 5 words.";
    var model=$(el,"[data-model]").value.trim();
    if(!model||model.indexOf("llama-3.1")===0)model="llama3.2:3b";
    busy(el,"Calling your Ollama at "+base+" from your browser…");
    fetch(base+"/api/chat",{method:"POST",headers:{"Content-Type":"application/json"},
      body:JSON.stringify({model:model,stream:false,messages:[{role:"user",content:prompt}]})})
    .then(function(r){return r.json().catch(function(){return{};}).then(function(d){
      if(!r.ok)throw new Error(d.error||("Ollama HTTP "+r.status));
      setOut(el,"✅ Ollama replied (model "+esc(model)+"):<br>"+esc((d.message&&d.message.content)||"(empty reply)"));});})
    .catch(function(e){setOut(el,"⚠️ Ollama test failed: "+esc(e.message)+"<br>Most likely CORS or mixed-content: set OLLAMA_ORIGINS to allow this site, make sure Ollama is running, and note https pages may block http://localhost.");});};
  status();
});

/* 36 — PDF/Text Drop Analyzer (improved: mega-ai + president file drop exist; drag-drop panel) */
add("his-036","📄","Text Drop Analyzer","AI+","Drop a .txt or .md file — read locally, summarised by AI.",function(el){
  el.innerHTML='<div data-drop style="border:2px dashed var(--line,#5f6368);border-radius:16px;padding:28px;text-align:center">📄 Drag &amp; drop a .txt / .md file here<br><span class="q-label">Read locally in your browser; text is sent to Nexus AI only to summarise.</span></div>'+
  '<div class="q-row"><input class="q-in" data-file type="file" accept=".txt,.md,.markdown,.csv,.json,.log,text/plain">'+
  '<select class="q-in" data-mode><option value="summary">Summarise</option><option value="keypoints">Key points</option><option value="questions">Quiz questions</option></select></div>'+
  '<div class="q-out">Drop a file or pick one. (True PDFs: copy their text into a .txt first — browsers here read text files.)</div>'+
  note("Mega-AI and the + menu already accept dropped files in chat; this is the dedicated Quantum analyzer with modes.");
  var drop=$(el,"[data-drop]");
  function analyze(file){if(!file)return;
    if(!/\.(txt|md|markdown|csv|json|log)$/i.test(file.name)&&file.type.indexOf("text")!==0){
      setOut(el,"⚠️ “"+esc(file.name)+"” is not a text file. Drop a .txt or .md file (for a PDF, copy its text into a .txt first).");return;}
    if(file.size>500000){setOut(el,"⚠️ That file is over 500 KB — drop a smaller one or paste part of it into the TL;DR panel (his-021).");return;}
    busy(el,"Reading "+file.name+" locally…");
    file.text().then(function(text){var mode=$(el,"[data-mode]").value;
      var ask=mode==="keypoints"?"List the key points of this document as bullets:"
        :mode==="questions"?"Write 5 quiz questions (with answers at the end) based on this document:"
        :"Summarise this document: 3 bullets, then a one-line TL;DR:";
      var words=text.trim()?text.trim().split(/\s+/).length:0;
      setOut(el,"📄 <b>"+esc(file.name)+"</b> — "+words.toLocaleString()+" words. Asking Nexus AI…");
      aiAsk(ask+"\n\n"+text.slice(0,10000)).then(function(t){
        setOut(el,"📄 <b>"+esc(file.name)+"</b> — "+words.toLocaleString()+" words<br><br>"+esc(t).replace(/\n/g,"<br>"));})
      .catch(function(e){var sents=text.replace(/\s+/g," ").split(/(?<=[.!?])\s+/).filter(function(s){return s.length>20;});
        setOut(el,"📄 <b>"+esc(file.name)+"</b> — "+words.toLocaleString()+" words<br>⚠️ "+esc(e.message)+
          "<br><br><b>Local preview:</b><br>"+esc(sents.slice(0,3).join(" ").slice(0,600)||text.slice(0,600)));});})
    .catch(function(e){fail(el,e);});}
  ["dragenter","dragover"].forEach(function(ev){drop.addEventListener(ev,function(e){e.preventDefault();drop.style.outline="3px solid var(--accent,#8ab4f8)";});});
  drop.addEventListener("dragleave",function(){drop.style.outline="";});
  drop.addEventListener("drop",function(e){e.preventDefault();drop.style.outline="";analyze(e.dataTransfer&&e.dataTransfer.files&&e.dataTransfer.files[0]);});
  $(el,"[data-file]").addEventListener("change",function(){analyze(this.files&&this.files[0]);this.value="";});
});

/* 37 — Synonym & Rhyming Assistant (new, local lists + AI) */
add("his-037","🔤","Synonym & Rhyming Assistant","AI+","Synonyms and rhymes from built-in lists, with AI for any word.",function(el){
  var SYN={happy:["joyful","glad","cheerful","delighted","content"],sad:["unhappy","gloomy","downcast","blue","sorrowful"],
    fast:["quick","swift","rapid","speedy","brisk"],slow:["unhurried","gradual","sluggish","leisurely"],
    big:["large","huge","enormous","massive","vast"],small:["tiny","little","compact","miniature","petite"],
    smart:["clever","bright","sharp","intelligent","wise"],beautiful:["lovely","pretty","stunning","gorgeous","elegant"],
    strong:["powerful","sturdy","mighty","tough","robust"],good:["great","fine","excellent","superb","solid"],
    bad:["poor","awful","terrible","dreadful","lousy"],love:["adore","cherish","treasure","admire"]};
  var RHYME={cat:["hat","bat","mat","flat","chat"],light:["bright","night","flight","right","sight"],
    day:["way","say","play","stay","ray"],moon:["soon","tune","noon","spoon","lagoon"],
    heart:["start","part","smart","art","chart"],fire:["higher","wire","desire","inspire","tire"],
    dream:["stream","beam","team","gleam","theme"],sky:["fly","high","by","try","butterfly"],
    love:["dove","above","glove","shove"],star:["far","car","guitar","radar","avatar"]};
  el.innerHTML='<div class="q-row"><input class="q-in" data-in type="text" placeholder="A word e.g. happy, light, dream" style="flex:1;min-width:180px">'+
  '<button type="button" class="q-btn" data-local>Look up locally</button><button type="button" class="q-btn" data-ai>Ask AI for more</button></div>'+
  '<div class="q-out">Built-in lists cover common words instantly; AI handles any word.</div>';
  function local(){var w=$(el,"[data-in]").value.trim().toLowerCase();if(!w){setOut(el,"Type a word first.");return null;}
    var syn=SYN[w],rhy=RHYME[w];
    if(!syn&&!rhy){setOut(el,"“"+esc(w)+"” is not in the built-in lists. Tap <b>Ask AI for more</b>.");return w;}
    setOut(el,"<b>"+esc(w)+"</b>"+(syn?"<br>Synonyms: "+esc(syn.join(", ")):"")+(rhy?"<br>Rhymes: "+esc(rhy.join(", ")):""));
    return w;}
  $(el,"[data-local]").onclick=local;onEnter($(el,"[data-in]"),local);
  $(el,"[data-ai]").onclick=function(){var w=$(el,"[data-in]").value.trim().toLowerCase();if(!w){setOut(el,"Type a word first.");return;}
    aiInto(el,"For the word \""+w+"\", give: 8 synonyms, 8 rhyming words, and one example sentence using a synonym. Short lists only.",
      function(){var syn=SYN[w],rhy=RHYME[w];return (syn?"Synonyms: "+esc(syn.join(", "))+"<br>":"")+(rhy?"Rhymes: "+esc(rhy.join(", ")):"Not in built-in lists either.");});};
});

/* 38 — Regex & SQL Builder (improved: mega-apps regex tester exists; this adds describe-to-build) */
add("his-038","🧩","Regex & SQL Builder","AI+","Describe it, get regex or SQL — then test the regex live.",function(el){
  el.innerHTML='<div class="q-row"><select class="q-in" data-kind><option value="regex">Regex</option><option value="sql">SQL</option></select>'+
  '<input class="q-in" data-in type="text" placeholder="Describe e.g. match an email address / top 10 customers by orders" style="flex:1;min-width:220px">'+
  '<button type="button" class="q-btn" data-go>Build it</button></div>'+
  '<label class="q-label">Regex tester — pattern:</label><div class="q-row"><input class="q-in" data-pattern type="text" placeholder="\\b\\w+@\\w+\\.\\w+\\b" style="flex:1;min-width:180px">'+
  '<input class="q-in" data-flags type="text" placeholder="flags e.g. gi" style="width:90px"></div>'+
  '<textarea class="q-in" data-test rows="3" placeholder="Test text — matches highlight live"></textarea>'+
  '<div class="q-out">Describe what you need, or test a pattern above.</div>'+
  note("Mega-apps already has a regex tester with presets; this adds describe-to-build for regex and SQL.");
  function test(){var pat=$(el,"[data-pattern]").value,flags=$(el,"[data-flags]").value.trim()||"g",text=$(el,"[data-test]").value;
    if(!pat||!text)return;
    try{var re=new RegExp(pat,flags.indexOf("g")>=0?flags:flags+"g");
      var matches=text.match(re)||[];
      var html="",last=0,m;re.lastIndex=0;
      while((m=re.exec(text))!==null){html+=esc(text.slice(last,m.index))+'<mark style="background:#ffe58a;color:#202124">'+esc(m[0])+"</mark>";
        last=m.index+m[0].length;if(m[0]==="")re.lastIndex++;}
      html+=esc(text.slice(last));
      setOut(el,"<b>"+matches.length+" match(es):</b> "+esc(matches.slice(0,20).join(" · ")||"none")+"<br><br>"+html);}
    catch(e){setOut(el,"⚠️ Invalid regex: "+esc(e.message));}}
  ["[data-pattern]","[data-flags]","[data-test]"].forEach(function(sel){$(el,sel).addEventListener("input",test);});
  function localBuild(kind,v){if(kind==="sql")return "SELECT *\nFROM your_table\nWHERE condition\nORDER BY created_at DESC\nLIMIT 10;\n-- Adapt table/columns for: "+v;
    if(/email/i.test(v))return "\\b[\\w.+-]+@[\\w-]+\\.[\\w.]\\b";
    if(/phone/i.test(v))return "\\+?\\d[\\d\\s-]{7,}\\d";
    if(/url|link/i.test(v))return "https?://[^\\s]+";
    if(/date/i.test(v))return "\\b\\d{4}-\\d{2}-\\d{2}\\b";
    if(/number|digit/i.test(v))return "\\b\\d+(\\.\\d+)?\\b";
    return "\\b"+v.replace(/[^a-z0-9 ]/gi,"").trim().split(/\s+/).join("\\s+")+"\\b";}
  function run(){var v=$(el,"[data-in]").value.trim(),kind=$(el,"[data-kind]").value;
    if(!v){setOut(el,"Describe what you need first.");return;}
    busy(el,"Building "+kind.toUpperCase()+"…");
    aiAsk(kind==="sql"
      ?"Write a SQL query for: "+v+"\nReply with the query in a code block, then 2 short lines explaining it. Use clear table/column names and note assumptions."
      :"Write a regular expression for: "+v+"\nReply with the pattern on its own line, then 2 short lines explaining it and one example that matches.")
    .then(function(t){setOut(el,esc(t).replace(/\n/g,"<br>"));
      if(kind==="regex"){var m=t.match(/\/([^\/\n]+)\/[gimsuy]*/) || t.match(/`([^`\n]+)`/);
        if(m){$(el,"[data-pattern]").value=m[1];test();}}})
    .catch(function(e){var built=localBuild(kind,v);
      setOut(el,"⚠️ "+esc(e.message)+"<br><br><b>Local starter:</b><br>"+esc(built).replace(/\n/g,"<br>"));
      if(kind==="regex"){$(el,"[data-pattern]").value=built;test();}});}
  $(el,"[data-go]").onclick=run;onEnter($(el,"[data-in]"),run);
});

/* 39 — ELI-Pro Deep Dive (new) */
add("his-039","🎓","ELI-Pro Deep Dive","AI+","Expert-level deep dive: mechanisms, evidence, edge cases, open questions.",function(el){
  aiPanel(el,{placeholder:"Topic e.g. how mRNA vaccines work, transformer attention",btn:"Deep dive",
    hint:"The expert version: how it really works, and where it breaks.",
    prompt:function(v){return "Give an expert deep dive on \""+v+"\" with these sections: Core mechanism; Key evidence/numbers; Edge cases & failure modes; Common misconceptions; Open questions. Be precise and technical; flag uncertainty.";},
    fallback:function(v){return "Deep dive on <b>"+esc(v)+"</b> needs Nexus AI. Meanwhile, search it in his-010 (grid) or fact-check a claim about it in his-031.";}});
});

/* 40 — Smart Bookmark Tagger (new) */
add("his-040","🔖","Smart Bookmark Tagger","AI+","Paste a URL — AI suggests tags, you save a searchable bookmark library.",function(el){
  el.innerHTML='<div class="q-row"><input class="q-in" data-url type="url" placeholder="https://example.com/article" style="flex:1;min-width:200px">'+
  '<input class="q-in" data-title type="text" placeholder="Title (optional)" style="flex:1;min-width:150px">'+
  '<button type="button" class="q-btn" data-tag>🏷 Suggest tags</button></div>'+
  '<div class="q-row"><input class="q-in" data-tags type="text" placeholder="tags, comma, separated" style="flex:1;min-width:180px">'+
  '<button type="button" class="q-btn" data-save>Save bookmark</button></div>'+
  '<div class="q-row"><input class="q-in" data-q type="search" placeholder="Search bookmarks by title, tag or domain…" style="flex:1;min-width:200px"></div>'+
  '<div class="q-out"></div>';
  function bookmarks(){return lsGet(P+"bookmarks",[]);}
  function draw(msg){var needle=$(el,"[data-q]").value.trim().toLowerCase();
    var list=bookmarks().filter(function(b){return !needle||(b.title+" "+b.url+" "+b.tags.join(" ")).toLowerCase().indexOf(needle)>=0;});
    setOut(el,(msg?esc(msg)+"<br><br>":"")+(list.length?list.map(function(b){
      return '<div style="margin:0 0 10px">🔖 <a href="'+esc(cleanLink(b.url))+'" target="_blank" rel="noopener"><b>'+esc(b.title)+"</b></a> "+
      '<span class="q-label">'+esc(domainOf(b.url))+"</span><br>"+b.tags.map(function(t){
        return '<button type="button" class="q-btn" data-tagfilter="'+esc(t)+'">#'+esc(t)+"</button>";}).join(" ")+
      ' <button type="button" class="q-btn" data-del="'+esc(b.url)+'">Remove</button></div>';}).join("")
      :(bookmarks().length?"No bookmark matches that.":"No bookmarks yet — paste a URL above, get tags, save it.")));
    $$(el,"[data-del]").forEach(function(b){b.onclick=function(){lsSet(P+"bookmarks",bookmarks().filter(function(x){return x.url!==b.dataset.del;}));draw("Removed.");};});
    $$(el,"[data-tagfilter]").forEach(function(b){b.onclick=function(){$(el,"[data-q]").value=b.dataset.tagfilter;draw();};});}
  function localTags(url,title){var words=(domainOf(url)+" "+title+" "+url).toLowerCase().replace(/[^a-z0-9 ]/g," ").split(/\s+/)
      .filter(function(w){return w.length>3&&["https","http","www","com","html"].indexOf(w)<0;});
    var seen={},out=[];words.forEach(function(w){if(!seen[w]&&out.length<5){seen[w]=1;out.push(w);}});return out;}
  $(el,"[data-tag]").onclick=function(){var url=safeUrl($(el,"[data-url]").value),title=$(el,"[data-title]").value.trim();
    if(!url){draw("Enter a valid URL first.");return;}
    busy(el,"Asking AI for tags…");
    aiAsk("Suggest 5 short lowercase tags (single words or hyphenated) for this bookmark. Reply with ONLY comma-separated tags.\nURL: "+url+"\nTitle: "+(title||domainOf(url)))
    .then(function(t){var tags=t.toLowerCase().replace(/[^a-z0-9,\- ]/g,"").split(",").map(function(s){return s.trim().replace(/\s+/g,"-");}).filter(Boolean).slice(0,6);
      $(el,"[data-tags]").value=(tags.length?tags:localTags(url,title)).join(", ");draw("Tags suggested — edit them, then Save bookmark.");})
    .catch(function(e){$(el,"[data-tags]").value=localTags(url,title).join(", ");
      draw("AI unavailable ("+e.message+") — local tags from the URL/title filled in instead.");});};
  $(el,"[data-save]").onclick=function(){var url=safeUrl($(el,"[data-url]").value);
    if(!url){draw("Enter a valid URL first.");return;}
    var tags=$(el,"[data-tags]").value.split(",").map(function(s){return s.trim().toLowerCase();}).filter(Boolean);
    if(!tags.length)tags=localTags(url,$(el,"[data-title]").value.trim());
    var list=bookmarks().filter(function(b){return b.url!==url;});
    list.unshift({url:url,title:$(el,"[data-title]").value.trim()||domainOf(url),tags:tags,at:Date.now()});
    lsSet(P+"bookmarks",list.slice(0,200));draw("Saved with tags: "+tags.join(", "));};
  $(el,"[data-q]").addEventListener("input",function(){draw();});
  draw();
});
})();
