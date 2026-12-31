"use strict";
/* Nexus PWA + offline: installed-app detection, install prompt, offline
   indicator, safe response cache, and a queued-request outbox.
   Honest limits: fresh AI/search/maps/stocks/news need internet. Offline,
   Nexus opens its shell, saved chats/notebooks and recently cached results,
   and queues new AI/search/maps requests to send when connection returns. */
(function () {
  const LS_INSTALLED="nexus-app-installed", LS_QUEUE="nexus-offline-queue-v1",
        LS_CACHE="nexus-offline-cache-v1", LS_RESULTS="nexus-offline-results-v1";
  let deferredPrompt=null, relatedInstalled=false, relatedChecked=false, syncing=false;
  const store=(k,f)=>{try{const v=JSON.parse(localStorage.getItem(k)||"null");return v??f;}catch{return f;}};
  const setStore=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));}catch{}};
  const standalone=()=>["standalone","fullscreen","minimal-ui","window-controls-overlay"]
    .some(m=>window.matchMedia("(display-mode: "+m+")").matches)||navigator.standalone===true;
  /* Installed Nexus auto-opens full page: the manifest asks for fullscreen
     (falling back to standalone), and launch_handler focuses the existing
     app window. When a shortcut/link launches into that focused window,
     launchQueue hands us the target so we navigate there instead of
     opening a duplicate. A browser tab cannot force-launch the installed
     app — that part is honestly left to the app icon. */
  if("launchQueue" in window&&window.launchQueue&&window.launchQueue.setConsumer){
    window.launchQueue.setConsumer(params=>{
      try{
        if(!params||!params.targetURL)return;
        const target=new URL(params.targetURL,location.origin);
        if(target.origin!==location.origin)return;
        const here=location.pathname+location.search+location.hash;
        const there=target.pathname+target.search+target.hash;
        if(there&&there!==here)location.assign(target.href);
        else window.focus();
      }catch{}
    });
  }
  function fullPage(){
    const full=standalone()||/[?&]source=pwa(&|$)/.test(location.search);
    document.documentElement.classList.toggle("nx-fullpage",full);
    if(full&&!document.getElementById("nxFullPageStyle")){
      const s=document.createElement("style"); s.id="nxFullPageStyle";
      s.textContent="html.nx-fullpage,html.nx-fullpage body{min-height:100dvh}"+
        "html.nx-fullpage body{margin:0}";
      (document.head||document.documentElement).appendChild(s);
    }
  }
  const remembered=()=>{try{return localStorage.getItem(LS_INSTALLED)==="1";}catch{return false;}};
  const forgetInstalled=()=>{relatedInstalled=false;try{localStorage.removeItem(LS_INSTALLED);}catch{}};
  /* A live install prompt proves Nexus is NOT installed right now, even if
     an old localStorage flag says it once was (the uninstall case). */
  const installed=()=>standalone()||(!deferredPrompt&&(relatedInstalled||remembered()));
  const queue=()=>store(LS_QUEUE,[]);

  if("serviceWorker" in navigator){
    window.addEventListener("load",()=>{
      navigator.serviceWorker.register("/sw.js").then(reg=>{
        if(reg&&reg.update)reg.update().catch(()=>{});
      }).catch(()=>{});
    });
  }

  function paint(){
    const isStandalone=standalone(), isInstalled=installed();
    document.documentElement.classList.toggle("nx-standalone",isStandalone); fullPage();
    document.documentElement.classList.toggle("nx-installed",isInstalled);
    document.querySelectorAll("[data-install-label]").forEach(el=>{
      const t=isStandalone?"Installed ✓":isInstalled?"Open app":"Install"; if(el.textContent!==t)el.textContent=t;
    });
    document.querySelectorAll("[data-install-nexus]").forEach(b=>{
      b.title=isStandalone?"Nexus is installed and open as an app":
        isInstalled?"Nexus is installed on this device — open it from its app icon":
        "Download / install Nexus";
      b.setAttribute("aria-label",b.title);
    });
    document.querySelectorAll("[data-install-status]").forEach(el=>{
      const t=isStandalone?"✓ Nexus is installed and running as an app on this device.":
        isInstalled?"✓ Nexus is already installed on this device. Open it from its app icon — or keep using it here.":
        deferredPrompt?"Nexus can be installed on this device — tap Install.":
        "Nexus is not installed yet on this device.";
      if(el.textContent!==t)el.textContent=t;
    });
    paintBanner();
  }

  async function detectRelated(){
    try{
      if(navigator.getInstalledRelatedApps){
        const apps=await navigator.getInstalledRelatedApps();
        relatedChecked=true;
        if(Array.isArray(apps)&&apps.length){
          relatedInstalled=true;
          try{localStorage.setItem(LS_INSTALLED,"1");}catch{}
        }else if(!standalone()){
          /* Authoritative empty result = uninstalled: clear the stale flag
             so the button goes back to Install / downloadable. */
          forgetInstalled();
        }
      }
    }catch{}
    paint();
  }
  window.addEventListener("beforeinstallprompt",e=>{
    e.preventDefault(); deferredPrompt=e; forgetInstalled();
    document.documentElement.classList.add("nx-install-ready"); paint();
  });
  window.addEventListener("appinstalled",()=>{
    deferredPrompt=null; relatedInstalled=true;
    try{localStorage.setItem(LS_INSTALLED,"1");}catch{}
    paint(); toast("Nexus installed ✓ Tap its icon — it auto-opens full page.");
  });
  ["standalone","fullscreen","minimal-ui","window-controls-overlay"].forEach(m=>{
    try{window.matchMedia("(display-mode: "+m+")").addEventListener("change",()=>{paint();detectRelated();});}catch{}
  });
  /* Re-detect on return to the tab so uninstalling flips the button back
     to Install without needing a hard refresh. */
  window.addEventListener("pageshow",()=>{paint();detectRelated();});
  window.addEventListener("focus",()=>{detectRelated();});
  document.addEventListener("visibilitychange",()=>{if(!document.hidden)detectRelated();});
  setInterval(()=>{if(!document.hidden)detectRelated();},60000);

  async function install(){
    if(standalone())return{outcome:"already-installed"};
    if(installed())return{outcome:"installed-elsewhere"};
    if(deferredPrompt){
      const promptEvent=deferredPrompt;
      promptEvent.prompt();
      const choice=await promptEvent.userChoice.catch(()=>({outcome:"dismissed"}));
      if(choice.outcome==="accepted"){relatedInstalled=true;try{localStorage.setItem(LS_INSTALLED,"1");}catch{}}
      deferredPrompt=null; paint(); detectRelated(); return choice;
    }
    return{outcome:"unavailable"};
  }
  document.addEventListener("click",async e=>{
    const btn=e.target.closest("[data-install-nexus]"); if(!btn)return;
    e.preventDefault();
    const r=await install();
    if(r.outcome==="already-installed")toast("Nexus is installed and open ✓");
    else if(r.outcome==="installed-elsewhere"){
      toast("Nexus is already installed — open it from its app icon. Browsers can't launch it from this tab.");
      if(!/\/download$/.test(location.pathname))location.href="/download";
    }else if(r.outcome==="unavailable"){
      if(!/\/download$/.test(location.pathname))location.href="/download";
      else{const n=document.getElementById("nxInstallNote"); if(n)n.hidden=false;}
    }
  });
  function downloadShortcut(target){
    const url=new URL(target||"/ai",location.origin).href;
    const name=target==="/"? "Nexus":"Nexus AI";
    const body="[InternetShortcut]\r\nURL="+url+"\r\nIconFile="+
      new URL("/favicon.ico",location.origin).href+"\r\nIconIndex=0\r\n";
    const a=document.createElement("a");
    a.href=URL.createObjectURL(new Blob([body],{type:"application/octet-stream"}));
    a.download=name+".url"; a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),4000);
  }
  document.addEventListener("click",e=>{
    const b=e.target.closest("[data-download-shortcut]");
    if(b)downloadShortcut(b.getAttribute("data-download-shortcut")||"/ai");
  });

  /* ---------- offline banner / toast ---------- */
  let banner=null, toastEl=null, toastTimer=0;
  function ensureUi(){
    if(!document.body)return;
    if(!banner){
      banner=document.createElement("div"); banner.id="nxOfflineBanner";
      banner.setAttribute("role","status");
      banner.style.cssText="position:fixed;left:50%;transform:translateX(-50%);bottom:14px;z-index:2147483000;max-width:min(94vw,560px);padding:10px 16px;border-radius:999px;background:#141a3c;color:#fff;font:600 13.5px/1.4 system-ui,sans-serif;box-shadow:0 12px 34px rgba(20,26,60,.35);text-align:center;display:none";
      document.body.appendChild(banner);
    }
    if(!toastEl){
      toastEl=document.createElement("div"); toastEl.setAttribute("role","status");
      toastEl.style.cssText="position:fixed;left:50%;transform:translateX(-50%);top:14px;z-index:2147483001;max-width:min(94vw,560px);padding:10px 16px;border-radius:14px;background:#141a3c;color:#fff;font:600 13.5px/1.4 system-ui,sans-serif;box-shadow:0 12px 34px rgba(20,26,60,.35);text-align:center;display:none";
      document.body.appendChild(toastEl);
    }
  }
  function toast(msg){
    ensureUi(); if(!toastEl)return;
    toastEl.textContent=msg; toastEl.style.display="block";
    clearTimeout(toastTimer); toastTimer=setTimeout(()=>{toastEl.style.display="none";},5200);
  }
  function paintBanner(){
    ensureUi(); if(!banner)return;
    const n=queue().length;
    if(!navigator.onLine){
      const bt="📴 Offline — saved chats, notebooks & cached results still work."+
        (n?" "+n+" request"+(n===1?"":"s")+" queued to send when you're back.":" New AI/search/maps requests will queue.");
      if(banner.textContent!==bt)banner.textContent=bt; banner.style.display="block";
    }else if(n){
      const bt2="⏳ Back online — sending "+n+" queued request"+(n===1?"":"s")+"…";
      if(banner.textContent!==bt2)banner.textContent=bt2; banner.style.display="block";
    }else banner.style.display="none";
  }

  /* ---------- safe cache + queue around fetch ---------- */
  const nativeFetch=window.fetch.bind(window);
  const CACHE_GET=/^\/api\/(weather|stocks|geocode|suggest|ai\/models)(\?|$)/;
  const QUEUE_POST=/^\/api\/(ai|search)$/;
  const MAPS_ROUTE=/^https:\/\/router\.project-osrm\.org\//;
  function cacheGet(key){const c=store(LS_CACHE,{});return c[key]||null;}
  function cachePut(key,body,contentType){
    if(!body||body.length>900000)return;
    const c=store(LS_CACHE,{}); c[key]={body,contentType:contentType||"application/json",at:Date.now()};
    const keys=Object.keys(c).sort((a,b)=>(c[a].at||0)-(c[b].at||0));
    while(keys.length>60)delete c[keys.shift()];
    setStore(LS_CACHE,c);
  }
  function cachedResponse(hit){
    return new Response(hit.body,{status:200,headers:{
      "Content-Type":hit.contentType||"application/json","X-Nexus-Offline-Cache":String(hit.at||"")}});
  }
  function enqueue(kind,url,body){
    const q=queue();
    q.push({id:Date.now()+"-"+Math.random().toString(36).slice(2,8),kind,url,body,at:Date.now()});
    setStore(LS_QUEUE,q.slice(-30)); paintBanner();
    return q[q.length-1];
  }
  function queuedResponse(kind,bodyObj){
    let payload;
    if(kind==="ai"){
      payload=JSON.stringify({content:"📴 You're offline, so I queued that message. Nexus AI will answer it automatically when your connection returns — the reply is saved under Library / offline results. Saved chats and notebooks still work now."})+"\n";
      return new Response(payload,{status:200,headers:{"Content-Type":"application/x-ndjson","X-Nexus-Queued":"1"}});
    }
    if(kind==="maps"){
      return new Response(JSON.stringify({code:"OfflineQueued",routes:[],
        message:"Offline — route request queued and will sync when connection returns."}),
        {status:200,headers:{"Content-Type":"application/json","X-Nexus-Queued":"1"}});
    }
    const hit=cacheGet("POST /api/search "+JSON.stringify(bodyObj||{}));
    if(hit)return cachedResponse(hit);
    return new Response(JSON.stringify({results:[],queued:true,offline:true,
      message:"Offline — search queued; it will run when connection returns."}),
      {status:200,headers:{"Content-Type":"application/json","X-Nexus-Queued":"1"}});
  }
  window.fetch=async function(input,init){
    const url=typeof input==="string"?input:(input&&input.url)||"";
    const method=((init&&init.method)||(input&&input.method)||"GET").toUpperCase();
    let path=url; try{path=new URL(url,location.origin).pathname;}catch{}
    const sameOrigin=(()=>{try{return new URL(url,location.origin).origin===location.origin;}catch{return false;}})();
    const isCacheGet=sameOrigin&&method==="GET"&&CACHE_GET.test(path+(url.includes("?")?"?":""));
    const isQueuePost=sameOrigin&&method==="POST"&&QUEUE_POST.test(path);
    const isMapsRoute=method==="GET"&&MAPS_ROUTE.test(url);
    const bodyText=init&&typeof init.body==="string"?init.body:null;
    if(!navigator.onLine&&(isQueuePost||isMapsRoute)){
      let bodyObj=null; try{bodyObj=bodyText?JSON.parse(bodyText):null;}catch{}
      enqueue(isMapsRoute?"maps":path==="/api/ai"?"ai":"search",url,bodyText);
      return queuedResponse(isMapsRoute?"maps":path==="/api/ai"?"ai":"search",bodyObj);
    }
    if(!navigator.onLine&&isCacheGet){
      const hit=cacheGet("GET "+url); if(hit)return cachedResponse(hit);
    }
    try{
      const res=await nativeFetch(input,init);
      if(res.ok&&(isCacheGet||(isQueuePost&&path==="/api/search")||isMapsRoute)){
        const key=isQueuePost?"POST /api/search "+(bodyText||""):"GET "+url;
        res.clone().text().then(t=>cachePut(key,t,res.headers.get("content-type"))).catch(()=>{});
      }
      return res;
    }catch(err){
      if(isCacheGet||isMapsRoute){
        const hit=cacheGet("GET "+url); if(hit)return cachedResponse(hit);
      }
      if(isQueuePost||isMapsRoute){
        let bodyObj=null; try{bodyObj=bodyText?JSON.parse(bodyText):null;}catch{}
        enqueue(isMapsRoute?"maps":path==="/api/ai"?"ai":"search",url,bodyText);
        return queuedResponse(isMapsRoute?"maps":path==="/api/ai"?"ai":"search",bodyObj);
      }
      throw err;
    }
  };

  async function syncQueue(){
    if(syncing||!navigator.onLine||!queue().length){paintBanner();return;}
    syncing=true; paintBanner();
    let done=0;
    try{
      while(navigator.onLine&&queue().length){
        const item=queue()[0];
        let res;
        if(item.kind==="maps")res=await nativeFetch(item.url);
        else res=await nativeFetch(item.url,{method:"POST",credentials:"same-origin",
          headers:{"Content-Type":"application/json"},body:item.body||"{}"});
        const text=await res.text().catch(()=>"");
        if(!res.ok)throw new Error("HTTP "+res.status);
        const results=store(LS_RESULTS,[]);
        results.unshift({id:item.id,kind:item.kind,at:Date.now(),queuedAt:item.at,
          request:item.body?String(item.body).slice(0,2000):item.url,
          response:String(text).slice(0,30000)});
        setStore(LS_RESULTS,results.slice(0,30));
        if(item.kind==="search")cachePut("POST /api/search "+(item.body||""),text,"application/json");
        if(item.kind==="maps")cachePut("GET "+item.url,text,"application/json");
        setStore(LS_QUEUE,queue().filter(x=>x.id!==item.id)); done++;
      }
    }catch{/* stays queued; retry next online event */}
    syncing=false; paintBanner();
    if(done){
      toast("✓ Back online — "+done+" queued request"+(done===1?"":"s")+" sent. Replies/results saved in Nexus offline results.");
      window.dispatchEvent(new CustomEvent("nexus-offline-synced",{detail:{count:done}}));
    }
  }
  window.addEventListener("online",()=>{paintBanner();syncQueue();});
  window.addEventListener("offline",paintBanner);

  window.NexusPwa={install,standalone,installed,downloadShortcut,fullPage,
    installReady:()=>!!deferredPrompt,detectRelated,relatedChecked:()=>relatedChecked,forgetInstalled};
  window.NexusOffline={queue,sync:syncQueue,
    results:()=>store(LS_RESULTS,[]),
    clearQueue:()=>{setStore(LS_QUEUE,[]);paintBanner();}};
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",()=>{paint();detectRelated();syncQueue();});
  else{paint();detectRelated();syncQueue();}
  new MutationObserver(()=>paint()).observe(document.documentElement,{childList:true,subtree:true});
})();
