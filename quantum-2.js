/* Nexus 2.0 — Quantum batch 2: 50 developer / text / data / design / encoding / security / maker mini-tools.
   All client-side, no network requests. Registry: window.NexusQuantumFeatures */
(function(){var F=window.NexusQuantumFeatures=window.NexusQuantumFeatures||[];function add(id,icon,name,cat,desc,mount){F.push({id:id,icon:icon,name:name,cat:cat,desc:desc,mount:mount});}

/* ---------- shared helpers ---------- */
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function q(el,s){return el.querySelector(s);}
function qa(el,s){return Array.prototype.slice.call(el.querySelectorAll(s));}
function live(el,fn){qa(el,'input,select,textarea').forEach(function(n){n.addEventListener('input',fn);n.addEventListener('change',fn);});fn();}
function rnd(n){var a=new Uint32Array(1),lim=Math.floor(4294967296/n)*n;do{crypto.getRandomValues(a);}while(a[0]>=lim);return a[0]%n;}
function pick(a){return a[rnd(a.length)];}
function num(v,d){var n=parseFloat(v);return isFinite(n)?n:d;}
function fmt(n,d){return Number(n).toLocaleString(undefined,{maximumFractionDigits:d==null?2:d});}
function bytesOf(s){return new TextEncoder().encode(s);}
function b64(bytes){var out='',i;for(i=0;i<bytes.length;i+=8192){out+=String.fromCharCode.apply(null,bytes.subarray(i,i+8192));}return btoa(out);}
function b64url(bytes){return b64(bytes).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');}
function hexOf(bytes){return Array.prototype.map.call(bytes,function(b){return b.toString(16).padStart(2,'0');}).join('');}
function parseNums(s){return String(s).split(/[\s,;]+/).filter(Boolean).map(Number).filter(function(n){return isFinite(n);});}
function csvParse(text){var rows=[],row=[],cur='',inQ=false,i,c;for(i=0;i<text.length;i++){c=text[i];
  if(inQ){if(c==='"'){if(text[i+1]==='"'){cur+='"';i++;}else inQ=false;}else cur+=c;}
  else if(c==='"')inQ=true;else if(c===','){row.push(cur);cur='';}
  else if(c==='\n'){row.push(cur);rows.push(row);row=[];cur='';}
  else if(c!=='\r')cur+=c;}
  if(cur!==''||row.length){row.push(cur);rows.push(row);}
  return rows.filter(function(r){return r.some(function(x){return x.trim()!=='';});});}
function table(head,rows){return '<table style="width:100%;border-collapse:collapse;font-size:.92em"><tr>'+head.map(function(h){return '<th style="text-align:left;padding:4px 6px;border-bottom:2px solid currentColor">'+esc(h)+'</th>';}).join('')+'</tr>'+
  rows.map(function(r){return '<tr>'+r.map(function(c){return '<td style="padding:4px 6px;border-bottom:1px solid rgba(128,128,128,.35);vertical-align:top">'+c+'</td>';}).join('')+'</tr>';}).join('')+'</table>';}
function swatch(hex,label,size){size=size||44;return '<span style="display:inline-block;text-align:center;margin:3px;vertical-align:top"><span style="display:block;width:'+size+'px;height:'+size+'px;border-radius:8px;border:1px solid rgba(128,128,128,.5);background:'+esc(hex)+'"></span><span style="font-size:.72em">'+esc(label||hex)+'</span></span>';}
function hexToRgb(h){h=String(h).trim().replace(/^#/,'');if(/^[0-9a-f]{3}$/i.test(h))h=h.split('').map(function(c){return c+c;}).join('');
  if(!/^[0-9a-f]{6}$/i.test(h))return null;var n=parseInt(h,16);return{r:(n>>16)&255,g:(n>>8)&255,b:n&255};}
function rgbToHex(r,g,b){function p(v){return Math.max(0,Math.min(255,Math.round(v))).toString(16).padStart(2,'0');}return '#'+p(r)+p(g)+p(b);}
function rgbToHsl(r,g,b){r/=255;g/=255;b/=255;var mx=Math.max(r,g,b),mn=Math.min(r,g,b),l=(mx+mn)/2,h=0,s=0,d=mx-mn;
  if(d){s=l>0.5?d/(2-mx-mn):d/(mx+mn);if(mx===r)h=((g-b)/d+(g<b?6:0));else if(mx===g)h=(b-r)/d+2;else h=(r-g)/d+4;h*=60;}
  return{h:h,s:s*100,l:l*100};}
function hslToRgb(h,s,l){h=((h%360)+360)%360/360;s/=100;l/=100;if(!s){var v=l*255;return{r:v,g:v,b:v};}
  var q2=l<0.5?l*(1+s):l+s-l*s,p=2*l-q2;function f(t){if(t<0)t+=1;if(t>1)t-=1;if(t<1/6)return p+(q2-p)*6*t;if(t<1/2)return q2;if(t<2/3)return p+(q2-p)*(2/3-t)*6;return p;}
  return{r:f(h+1/3)*255,g:f(h)*255,b:f(h-1/3)*255};}
var TA='class="q-in" style="width:100%;box-sizing:border-box"';
var OUT='class="q-out" style="white-space:pre-wrap;word-break:break-word;margin-top:8px"';

/* ================= DEVELOPER TOOLS ================= */

add('q2-regex-tester','🔍','Regex Tester & Replace','Developer tools','Test a pattern live: highlighted matches, capture groups and replacement preview.',function(el){
  el.innerHTML='<div class="q-row"><label class="q-label">Pattern</label><input class="q-in pat" style="flex:1" value="(\\w+)@(\\w+)\\.com">'+
  '<label class="q-label">Flags</label><input class="q-in flg" style="width:70px" value="gi"></div>'+
  '<label class="q-label">Test text</label><textarea '+TA+' rows="3">Mail ada@example.com or bob@test.com, not carol@other.org</textarea>'+
  '<div class="q-row"><label class="q-label">Replace with</label><input class="q-in rep" style="flex:1" value="$1 at $2"></div>'+
  '<div class="q-out hl" style="white-space:pre-wrap;word-break:break-word;margin-top:8px"></div><div class="info" style="margin-top:6px"></div>'+
  '<label class="q-label">After replace</label><div '+OUT+'></div>';
  var pat=q(el,'.pat'),flg=q(el,'.flg'),txt=q(el,'textarea'),rep=q(el,'.rep'),hl=q(el,'.hl'),info=q(el,'.info'),out=q(el,'.q-out:last-child');
  live(el,function(){var flags=flg.value.replace(/[^dgimsuvy]/g,'');var re;
    try{re=new RegExp(pat.value,flags.indexOf('g')<0?flags+'g':flags);}catch(e){hl.textContent='⚠ Invalid pattern: '+e.message;info.innerHTML='';out.textContent='';return;}
    var s=txt.value,html='',last=0,m,count=0,groups=[];
    while((m=re.exec(s))!==null){count++;html+=esc(s.slice(last,m.index))+'<mark style="background:#ffd54d;color:#111;padding:0 2px;border-radius:3px">'+esc(m[0]||'∅')+'</mark>';
      last=m.index+m[0].length;if(m.length>1&&groups.length<8)groups.push(m.slice(1));
      if(m[0]==='')re.lastIndex++;if(count>500)break;}
    html+=esc(s.slice(last));hl.innerHTML=html||'<em>(empty text)</em>';
    info.innerHTML='<b>'+count+'</b> match'+(count===1?'':'es')+(groups.length?'<br>Groups: '+groups.map(function(g,i){return '#'+(i+1)+' ['+g.map(function(x){return esc(x==null?'—':x);}).join(' | ')+']';}).join(' · '):'');
    try{out.textContent=s.replace(new RegExp(pat.value,flags),rep.value);}catch(e){out.textContent='⚠ '+e.message;}
  });
});

add('q2-json-validator','🧾','JSON Validator & Formatter','Developer tools','Validate JSON with error location, pretty-print, minify, sort keys and stats.',function(el){
  el.innerHTML='<textarea '+TA+' rows="6">{"name":"Nexus","version":2,"features":["tools","ai"],"nested":{"ok":true,"count":42}}</textarea>'+
  '<div class="q-row" style="margin-top:6px"><button type="button" class="q-btn" data-a="pretty">Pretty print</button>'+
  '<button type="button" class="q-btn" data-a="min">Minify</button><button type="button" class="q-btn" data-a="sort">Sort keys</button>'+
  '<label class="q-label">Indent</label><select class="q-in ind"><option>2</option><option>4</option><option value="tab">Tab</option></select></div>'+
  '<div class="stat" style="margin-top:6px"></div><div '+OUT+'></div>';
  var ta=q(el,'textarea'),stat=q(el,'.stat'),out=q(el,'.q-out'),ind=q(el,'.ind');
  function indent(){return ind.value==='tab'?'\t':Number(ind.value);}
  function stats(v,d){var o={keys:0,depth:d||1,items:0};if(Array.isArray(v)){o.items=v.length;v.forEach(function(x){var s=stats(x,(d||1)+1);o.keys+=s.keys;o.depth=Math.max(o.depth,s.depth);o.items+=s.items;});}
    else if(v&&typeof v==='object'){var ks=Object.keys(v);o.keys=ks.length;ks.forEach(function(k){var s=stats(v[k],(d||1)+1);o.keys+=s.keys;o.depth=Math.max(o.depth,s.depth);o.items+=s.items;});}return o;}
  function sorted(v){if(Array.isArray(v))return v.map(sorted);if(v&&typeof v==='object'){var o={};Object.keys(v).sort().forEach(function(k){o[k]=sorted(v[k]);});return o;}return v;}
  function run(){var s=ta.value;if(!s.trim()){stat.textContent='Paste some JSON…';out.textContent='';return null;}
    try{var v=JSON.parse(s),st=stats(v);
      stat.innerHTML='✅ Valid JSON · top-level <b>'+(Array.isArray(v)?'array':typeof v)+'</b> · '+st.keys+' keys · '+st.items+' array items · depth '+st.depth+' · '+bytesOf(s).length+' bytes';
      out.textContent=JSON.stringify(v,null,indent());return v;
    }catch(e){var pos=/position (\d+)/.exec(e.message),where='',p=pos?Number(pos[1]):locateError(s);
      if(p!=null&&p>=0){var before=s.slice(0,p);where=' — line '+(before.split('\n').length)+', column '+(p-before.lastIndexOf('\n'))+' near “'+s.slice(Math.max(0,p-12),p+12).replace(/\n/g,'↵')+'”';}
      stat.innerHTML='❌ Invalid: '+esc(e.message)+esc(where);out.textContent='';return null;}}
  function locateError(s){var i=0;
    function ws(){while(i<s.length&&/\s/.test(s[i]))i++;}
    function fail(){throw i;}
    function str(){i++;while(i<s.length){var c=s[i];
        if(c==='"'){i++;return;}
        if(c==='\\'){i+=2;continue;}
        if(c<' ')fail();i++;}fail();}
    function value(){ws();var c=s[i];
      if(c==='{'){i++;ws();if(s[i]==='}'){i++;return;}
        while(true){ws();if(s[i]!=='"')fail();str();ws();if(s[i]!==':')fail();i++;value();ws();
          if(s[i]===','){i++;continue;}if(s[i]==='}'){i++;return;}fail();}}
      else if(c==='['){i++;ws();if(s[i]===']'){i++;return;}
        while(true){value();ws();if(s[i]===','){i++;continue;}if(s[i]===']'){i++;return;}fail();}}
      else if(c==='"')str();
      else if(s.startsWith('true',i))i+=4;
      else if(s.startsWith('false',i))i+=5;
      else if(s.startsWith('null',i))i+=4;
      else{var m=/^-?(0|[1-9]\d*)(\.\d+)?([eE][+-]?\d+)?/.exec(s.slice(i));
        if(!m)fail();i+=m[0].length;}}
    try{value();ws();return i<s.length?i:null;}catch(pos){return typeof pos==='number'?pos:null;}}
  live(el,run);
  qa(el,'[data-a]').forEach(function(b){b.addEventListener('click',function(){var v=run();if(v===null)return;
    if(b.dataset.a==='pretty')ta.value=JSON.stringify(v,null,indent());
    else if(b.dataset.a==='min')ta.value=JSON.stringify(v);
    else ta.value=JSON.stringify(sorted(v),null,indent());run();});});
});

add('q2-cron-next','⏭','Cron Next Runs','Developer tools','Paste a 5-field cron expression and see the next 8 run times plus a field breakdown.',function(el){
  el.innerHTML='<div class="q-row"><label class="q-label">Expression</label><input class="q-in expr" style="flex:1" value="*/15 9-17 * * 1-5"></div>'+
  '<div class="q-row">'+['* * * * *','0 9 * * 1','30 2 1 * *','0 0 29 2 *','@daily'].map(function(p){return '<button type="button" class="q-btn" data-p="'+p+'">'+p+'</button>';}).join('')+'</div>'+
  '<div '+OUT+'></div>';
  var expr=q(el,'.expr'),out=q(el,'.q-out');
  var MONTHS={jan:1,feb:2,mar:3,apr:4,may:5,jun:6,jul:7,aug:8,sep:9,oct:10,nov:11,dec:12};
  var DAYS={sun:0,mon:1,tue:2,wed:3,thu:4,fri:5,sat:6};
  var ALIAS={'@yearly':'0 0 1 1 *','@annually':'0 0 1 1 *','@monthly':'0 0 1 * *','@weekly':'0 0 * * 0','@daily':'0 0 * * *','@midnight':'0 0 * * *','@hourly':'0 * * * *'};
  function parseField(f,min,max,names){var set={};
    f.split(',').forEach(function(part){var step=1,range=part;
      if(part.indexOf('/')>=0){var sp=part.split('/');range=sp[0];step=parseInt(sp[1],10);if(!(step>0))throw new Error('Bad step in “'+part+'”');}
      function val(x){x=x.toLowerCase();if(names&&x in names)return names[x];var n=parseInt(x,10);if(String(n)!==x&&!/^\d+$/.test(x))throw new Error('Bad value “'+x+'”');return n;}
      var lo,hi;if(range==='*'){lo=min;hi=max;}else if(range.indexOf('-')>0){var r=range.split('-');lo=val(r[0]);hi=val(r[1]);}
      else{lo=val(range);hi=(part.indexOf('/')>=0)?max:lo;}
      if(lo<min||hi>max||lo>hi)throw new Error('Value out of range '+min+'–'+max+' in “'+part+'”');
      for(var i=lo;i<=hi;i+=step)set[i]=true;});
    return Object.keys(set).map(Number).sort(function(a,b){return a-b;});}
  function run(){var raw=expr.value.trim().toLowerCase(),e=ALIAS[raw]||raw,parts=e.split(/\s+/);
    try{if(parts.length!==5)throw new Error('Need 5 fields: minute hour day-of-month month day-of-week (or @daily etc.)');
      var mins=parseField(parts[0],0,59),hrs=parseField(parts[1],0,23),doms=parseField(parts[2],1,31),
          mons=parseField(parts[3],1,12,MONTHS),dows=parseField(parts[4],0,7,DAYS).map(function(d){return d%7;});
      dows=Array.from(new Set(dows));
      var domR=parts[2]!=='*',dowR=parts[4]!=='*',now=new Date(),runs=[],day=new Date(now.getFullYear(),now.getMonth(),now.getDate());
      for(var d=0;d<2000&&runs.length<8;d++){var dt=new Date(day.getFullYear(),day.getMonth(),day.getDate()+d);
        if(mons.indexOf(dt.getMonth()+1)<0)continue;
        var domOk=doms.indexOf(dt.getDate())>=0,dowOk=dows.indexOf(dt.getDay())>=0;
        if(domR&&dowR?( !(domOk||dowOk) ):!(domOk&&dowOk))continue;
        for(var hi=0;hi<hrs.length&&runs.length<8;hi++)for(var mi=0;mi<mins.length&&runs.length<8;mi++){
          var cand=new Date(dt.getFullYear(),dt.getMonth(),dt.getDate(),hrs[hi],mins[mi]);
          if(cand>now)runs.push(cand);}}
      if(!runs.length)throw new Error('No run found in the next 5 years — check the date fields.');
      var dn=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
      out.innerHTML='<b>Next '+runs.length+' runs</b> (your local time)<br>'+runs.map(function(r,i){
        var diff=r-now,rel=diff<3600000?'in '+Math.max(1,Math.round(diff/60000))+' min':diff<86400000?'in '+(diff/3600000).toFixed(1)+' h':'in '+(diff/86400000).toFixed(1)+' days';
        return (i+1)+'. '+dn[r.getDay()]+' '+r.toLocaleString()+' <em>('+rel+')</em>';}).join('<br>')+
        '<br><br>Minutes: '+mins.join(', ')+'<br>Hours: '+hrs.join(', ')+'<br>Day of month: '+(domR?doms.join(', '):'any')+
        '<br>Months: '+mons.join(', ')+'<br>Day of week: '+(dowR?dows.map(function(x){return dn[x];}).join(', '):'any')+
        (domR&&dowR?'<br><em>Note: both day fields are restricted, so cron uses OR logic.</em>':'');
    }catch(err){out.textContent='⚠ '+err.message;}}
  live(el,run);
  qa(el,'[data-p]').forEach(function(b){b.addEventListener('click',function(){expr.value=b.dataset.p;run();});});
});

add('q2-api-builder','📡','API Request Builder','Developer tools','Build a request and get ready-to-paste fetch() and cURL code. Nothing is sent.',function(el){
  el.innerHTML='<div class="q-row"><select class="q-in m"><option>GET</option><option selected>POST</option><option>PUT</option><option>PATCH</option><option>DELETE</option></select>'+
  '<input class="q-in u" style="flex:1" value="https://api.example.com/v1/users"></div>'+
  '<label class="q-label">Headers (one per line, Name: value)</label><textarea '+TA+' rows="2" data-f="h">Content-Type: application/json\nAccept: application/json</textarea>'+
  '<label class="q-label">Body</label><textarea '+TA+' rows="3" data-f="b">{"name":"Ada","role":"admin"}</textarea>'+
  '<div class="q-row"><label class="q-label">Auth</label><select class="q-in auth"><option value="">None</option><option value="bearer" selected>Bearer token</option><option value="basic">Basic (user:pass)</option><option value="key">API key header</option></select>'+
  '<input class="q-in tok" style="flex:1" placeholder="token / user:pass / key" value="demo-token-123"></div>'+
  '<label class="q-label">fetch()</label><div class="q-out fo" style="white-space:pre-wrap;word-break:break-word"></div>'+
  '<label class="q-label">cURL</label><div class="q-out co" style="white-space:pre-wrap;word-break:break-word"></div>'+
  '<div class="note" style="font-size:.85em;margin-top:4px"></div>';
  function shell(s){return "'"+String(s).replace(/'/g,"'\\''")+"'";}
  function run(){var m=q(el,'.m').value,u=q(el,'.u').value.trim(),body=q(el,'[data-f=b]').value,auth=q(el,'.auth').value,tok=q(el,'.tok').value;
    var headers={};q(el,'[data-f=h]').value.split('\n').forEach(function(l){var i=l.indexOf(':');if(i>0)headers[l.slice(0,i).trim()]=l.slice(i+1).trim();});
    if(auth==='bearer'&&tok)headers['Authorization']='Bearer '+tok;
    if(auth==='basic'&&tok)headers['Authorization']='Basic '+b64(bytesOf(tok));
    if(auth==='key'&&tok)headers['X-API-Key']=tok;
    var hasBody=['POST','PUT','PATCH'].indexOf(m)>=0&&body.trim();
    var note='';if(hasBody){try{JSON.parse(body);note='Body is valid JSON ✓';}catch(e){note='⚠ Body is not valid JSON (sent as-is).';}}
    if(m==='GET'&&body.trim())note='⚠ GET requests usually have no body — it is omitted below.';
    var opts={method:m,headers:headers};if(hasBody)opts.body=body;
    q(el,'.fo').textContent='const res = await fetch('+JSON.stringify(u)+', '+JSON.stringify(opts,null,2)+');\nconst data = await res.json();\nconsole.log(res.status, data);';
    var curl='curl -X '+m+' '+shell(u);
    Object.keys(headers).forEach(function(k){curl+=' \\\n  -H '+shell(k+': '+headers[k]);});
    if(hasBody)curl+=' \\\n  -d '+shell(body);
    q(el,'.co').textContent=curl;
    q(el,'.note').textContent=note+' Tokens stay in this page only — nothing is stored or sent.';}
  live(el,run);
});

add('q2-curl-fetch','🌀','cURL → Fetch Converter','Developer tools','Paste a curl command and get equivalent JavaScript fetch() code.',function(el){
  el.innerHTML='<textarea '+TA+' rows="4">curl -X POST https://api.example.com/login -H "Content-Type: application/json" -H "X-Trace: abc" -d \'{"user":"ada","pass":"secret"}\' --compressed</textarea>'+
  '<div '+OUT+'></div>';
  var ta=q(el,'textarea'),out=q(el,'.q-out');
  function tokenize(s){var toks=[],cur='',quote=null,i,c;
    for(i=0;i<s.length;i++){c=s[i];
      if(quote){if(c===quote)quote=null;else if(c==='\\'&&quote==='"'&&i+1<s.length)cur+=s[++i];else cur+=c;}
      else if(c==='"'||c==="'")quote=c;
      else if(c==='\\'){if(s[i+1]==='\n')i++;else if(i+1<s.length)cur+=s[++i];}
      else if(/\s/.test(c)){if(cur){toks.push(cur);cur='';}}
      else cur+=c;}
    if(cur)toks.push(cur);return toks;}
  function run(){var toks=tokenize(ta.value.trim());
    if(toks[0]==='curl')toks.shift();
    var method=null,url='',headers={},body=null,ignored=[];
    for(var i=0;i<toks.length;i++){var t=toks[i],next=function(){return toks[++i]||'';};
      if(t==='-X'||t==='--request')method=next().toUpperCase();
      else if(t==='-H'||t==='--header'){var h=next(),j=h.indexOf(':');if(j>0)headers[h.slice(0,j).trim()]=h.slice(j+1).trim();}
      else if(['-d','--data','--data-raw','--data-binary','--data-ascii'].indexOf(t)>=0){body=next();if(!method)method='POST';}
      else if(t==='--json'){body=next();if(!method)method='POST';headers['Content-Type']=headers['Content-Type']||'application/json';headers['Accept']=headers['Accept']||'application/json';}
      else if(t==='-u'||t==='--user')headers['Authorization']='Basic '+b64(bytesOf(next()));
      else if(t==='-b'||t==='--cookie')headers['Cookie']=next();
      else if(t==='--url')url=next();
      else if(t==='-G'||t==='--get'){method='GET';}
      else if(t.charAt(0)==='-'){ignored.push(t);if(['-o','--output','-A','--user-agent','-e','--referer','--cacert','--cert','--key'].indexOf(t)>=0){var v=next();
          if(t==='-A'||t==='--user-agent')headers['User-Agent']=v;if(t==='-e'||t==='--referer')headers['Referer']=v;}}
      else if(!url)url=t;else ignored.push(t);}
    if(!url){out.textContent='⚠ No URL found. Paste a full curl command, e.g. curl https://example.com';return;}
    method=method||(body?'POST':'GET');
    var opts={method:method};if(Object.keys(headers).length)opts.headers=headers;if(body!=null&&method!=='GET')opts.body=body;
    out.textContent='// '+method+' '+url+'\nconst res = await fetch('+JSON.stringify(url)+', '+JSON.stringify(opts,null,2)+');\nconst data = await res.text();'+
      (ignored.length?'\n\n// Ignored flags (no fetch equivalent needed): '+ignored.join(' '):'');}
  live(el,run);
});

add('q2-nginx','🖥','Nginx Site Generator','Developer tools','Generate an nginx server block for a static site or reverse proxy, with HTTPS options.',function(el){
  el.innerHTML='<div class="q-row"><label class="q-label">Domain</label><input class="q-in dom" style="flex:1" value="example.com">'+
  '<label class="q-label">Type</label><select class="q-in typ"><option value="static">Static site</option><option value="proxy" selected>Reverse proxy</option></select></div>'+
  '<div class="q-row"><label class="q-label">Root / upstream port</label><input class="q-in root" style="flex:1" value="3000">'+
  '<label><input type="checkbox" class="https" checked> HTTPS + redirect</label><label><input type="checkbox" class="spa"> SPA fallback</label>'+
  '<label><input type="checkbox" class="gz" checked> gzip</label></div><div '+OUT+'></div>';
  function run(){var dom=q(el,'.dom').value.trim()||'example.com',typ=q(el,'.typ').value,root=q(el,'.root').value.trim(),
    https=q(el,'.https').checked,spa=q(el,'.spa').checked,gz=q(el,'.gz').checked,warn='';
    if(!/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(dom))warn='# ⚠ Domain looks unusual — check it before deploying.\n';
    var loc;
    if(typ==='proxy'){var port=parseInt(root,10);if(!(port>0&&port<65536)){q(el,'.q-out').textContent='⚠ For a reverse proxy, enter the upstream port (1–65535), e.g. 3000.';return;}
      loc='    location / {\n        proxy_pass http://127.0.0.1:'+port+';\n        proxy_http_version 1.1;\n        proxy_set_header Host $host;\n        proxy_set_header X-Real-IP $remote_addr;\n        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;\n        proxy_set_header X-Forwarded-Proto $scheme;\n        proxy_set_header Upgrade $http_upgrade;\n        proxy_set_header Connection "upgrade";\n    }';}
    else{loc='    root '+(root||'/var/www/'+dom)+';\n    index index.html;\n\n    location / {\n        try_files $uri $uri/ '+(spa?'/index.html':'=404')+';\n    }\n\n    location ~* \\.(css|js|png|jpg|svg|woff2)$ {\n        expires 30d;\n        add_header Cache-Control "public, immutable";\n    }';}
    var main='server {\n    listen '+(https?'443 ssl':'80')+';\n    server_name '+dom+' www.'+dom+';\n'+
      (https?'    ssl_certificate /etc/letsencrypt/live/'+dom+'/fullchain.pem;\n    ssl_certificate_key /etc/letsencrypt/live/'+dom+'/privkey.pem;\n    ssl_protocols TLSv1.2 TLSv1.3;\n':'')+
      (gz?'    gzip on;\n    gzip_types text/css application/javascript application/json image/svg+xml;\n':'')+
      '\n'+loc+'\n}';
    var redir=https?'\n\nserver {\n    listen 80;\n    server_name '+dom+' www.'+dom+';\n    return 301 https://$host$request_uri;\n}':'';
    q(el,'.q-out').textContent=warn+main+redir+'\n\n# Save as /etc/nginx/sites-available/'+dom+', symlink into sites-enabled, then: nginx -t && systemctl reload nginx';}
  live(el,run);
});

add('q2-redirect-map','↪','Redirect Map Converter','Developer tools','Turn a list of old → new paths into nginx, Apache, Netlify or Vercel redirect rules.',function(el){
  el.innerHTML='<label class="q-label">One per line: old-path, new-path (comma, arrow or space separated)</label>'+
  '<textarea '+TA+' rows="4">/old-page, /new-page\n/blog/2020-post -> /blog/post\n/about-us /about</textarea>'+
  '<div class="q-row"><label class="q-label">Format</label><select class="q-in fmt"><option value="nginx">nginx map</option><option value="apache">Apache .htaccess</option><option value="netlify">Netlify _redirects</option><option value="vercel">Vercel JSON</option></select>'+
  '<label class="q-label">Status</label><select class="q-in code"><option>301</option><option>302</option><option>307</option><option>308</option></select></div>'+
  '<div '+OUT+'></div>';
  function run(){var fmt=q(el,'.fmt').value,code=q(el,'.code').value,pairs=[],bad=[];
    q(el,'textarea').value.split('\n').forEach(function(l){l=l.trim();if(!l||l[0]==='#')return;
      var p=l.split(/\s*(?:,|->|=>|\s)\s*/).filter(Boolean);
      if(p.length>=2)pairs.push([p[0],p[1]]);else bad.push(l);});
    if(!pairs.length){q(el,'.q-out').textContent='⚠ No valid pairs found. Example line: /old, /new';return;}
    var out='';
    if(fmt==='nginx')out='map $request_uri $redirect_target {\n'+pairs.map(function(p){return '    '+p[0]+'  '+p[1]+';';}).join('\n')+
      '\n}\n\nserver {\n    # ... your existing server block ...\n    if ($redirect_target) {\n        return '+code+' $redirect_target;\n    }\n}';
    else if(fmt==='apache')out='RewriteEngine On\n'+pairs.map(function(p){return 'Redirect '+code+' '+p[0]+' '+p[1];}).join('\n');
    else if(fmt==='netlify')out=pairs.map(function(p){return p[0]+'  '+p[1]+'  '+code;}).join('\n');
    else out=JSON.stringify({redirects:pairs.map(function(p){return{source:p[0],destination:p[1],statusCode:Number(code)};})},null,2);
    q(el,'.q-out').textContent=out+(bad.length?'\n\n⚠ Skipped '+bad.length+' unparseable line(s): '+bad.join(' · '):'')+
      '\n\n'+pairs.length+' redirect(s). Test old URLs after deploying — chains hurt SEO.';}
  live(el,run);
});

add('q2-glob-tester','🌐','Glob Pattern Tester','Developer tools','Test glob patterns (*, **, ?, {a,b}, [class]) against a list of file paths.',function(el){
  el.innerHTML='<div class="q-row"><label class="q-label">Pattern</label><input class="q-in pat" style="flex:1" value="src/**/*.{js,css}"></div>'+
  '<label class="q-label">Paths (one per line)</label><textarea '+TA+' rows="6">src/app.js\nsrc/lib/util.js\nsrc/styles/main.css\nsrc/readme.md\ntest/app.test.js\nindex.html</textarea>'+
  '<div '+OUT+'></div>';
  function globToRe(pat){var re='',i=0;
    while(i<pat.length){var c=pat[i];
      if(c==='*'){if(pat[i+1]==='*'){if(pat[i+2]==='/'){re+='(?:.*/)?';i+=3;}else{re+='.*';i+=2;}}else{re+='[^/]*';i++;}}
      else if(c==='?'){re+='[^/]';i++;}
      else if(c==='{'){var depth=1,j=i+1;while(j<pat.length&&depth){if(pat[j]==='{')depth++;else if(pat[j]==='}')depth--;j++;}
        if(depth){re+='\\{';i++;}
        else{var inner=pat.slice(i+1,j-1),alts=[],cur='',d2=0;
          for(var k=0;k<inner.length;k++){if(inner[k]==='{')d2++;if(inner[k]==='}')d2--;
            if(inner[k]===','&&!d2){alts.push(cur);cur='';}else cur+=inner[k];}
          alts.push(cur);re+='(?:'+alts.map(globToRe).join('|')+')';i=j;}}
      else if(c==='['){var j2=i+1;if(pat[j2]==='!')j2++;if(pat[j2]===']')j2++;
        while(j2<pat.length&&pat[j2]!==']')j2++;
        if(j2>=pat.length){re+='\\[';i++;}
        else{var cls=pat.slice(i+1,j2);if(cls[0]==='!')cls='^'+cls.slice(1);
          re+='['+cls.replace(/\\/g,'\\\\')+']';i=j2+1;}}
      else{re+=c.replace(/[.+^$()|\\]/g,'\\$&');i++;}}
    return re;}
  function run(){var pat=q(el,'.pat').value.trim(),paths=q(el,'textarea').value.split('\n').map(function(s){return s.trim();}).filter(Boolean);
    if(!pat){q(el,'.q-out').textContent='Enter a pattern, e.g. **/*.test.js';return;}
    var re;try{re=new RegExp('^'+globToRe(pat)+'$');}catch(e){q(el,'.q-out').textContent='⚠ '+e.message;return;}
    var hits=0,lines=paths.map(function(p){var ok=re.test(p);if(ok)hits++;
      return (ok?'✅ ':'⬜ ')+esc(p);});
    q(el,'.q-out').innerHTML='<b>'+hits+' of '+paths.length+'</b> match <code>'+esc(pat)+'</code><br>'+lines.join('<br>')+
      '<br><br><em>Equivalent regex: ^'+esc(globToRe(pat))+'$</em>';}
  live(el,run);
});

add('q2-css-selector','🧲','CSS Selector Tester','Developer tools','Try a CSS selector against sample HTML and see exactly what it matches.',function(el){
  el.innerHTML='<label class="q-label">Sample HTML</label><textarea '+TA+' rows="5"><ul class="menu">\n  <li class="item active">Home</li>\n  <li class="item">About</li>\n  <li class="item special">Contact</li>\n</ul>\n<p class="note">Footer note</p></textarea>'+
  '<div class="q-row"><label class="q-label">Selector</label><input class="q-in sel" style="flex:1" value=".menu .item:not(.active)"></div>'+
  '<div class="prev q-out" style="margin-top:8px"></div><div class="info" style="margin-top:6px"></div>';
  function sanitize(html){var doc=new DOMParser().parseFromString(html,'text/html');
    qa(doc,'script,style,iframe,object,embed,link,meta,form,base').forEach(function(n){n.remove();});
    qa(doc,'*').forEach(function(n){Array.prototype.slice.call(n.attributes).forEach(function(a){
      if(/^on/i.test(a.name)||(/^(href|src|xlink:href)$/i.test(a.name)&&/^\s*javascript:/i.test(a.value)))n.removeAttribute(a.name);});});
    return doc.body.innerHTML;}
  function run(){var prev=q(el,'.prev'),info=q(el,'.info'),sel=q(el,'.sel').value.trim();
    prev.innerHTML=sanitize(q(el,'textarea').value);
    if(!sel){info.textContent='Type a selector…';return;}
    var found;try{found=qa(prev,sel);}catch(e){info.innerHTML='❌ Invalid selector: '+esc(e.message);return;}
    found.forEach(function(n){n.style.outline='2px solid #e91e63';n.style.background='rgba(233,30,99,.15)';});
    info.innerHTML='<b>'+found.length+'</b> match'+(found.length===1?'':'es')+(found.length?': '+found.map(function(n){
      return '&lt;'+n.tagName.toLowerCase()+(n.className?' class="'+esc(n.className)+'"':'')+'&gt; “'+esc(n.textContent.trim().slice(0,40))+'”';}).join(' · '):' — try a simpler selector.');}
  live(el,run);
});

add('q2-a11y-audit','♿','HTML Accessibility Auditor','Developer tools','Paste HTML and get checks for alt text, headings, labels, link text and more.',function(el){
  el.innerHTML='<textarea '+TA+' rows="7"><h1>Shop</h1>\n<h3>Deals</h3>\n<img src="hero.jpg">\n<img src="logo.png" alt="">\n<a href="/sale">click here</a>\n<button></button>\n<input type="email" placeholder="Email">\n<div tabindex="3">Promo</div></textarea>'+
  '<div '+OUT+'></div>';
  function run(){var doc=new DOMParser().parseFromString(q(el,'textarea').value,'text/html'),issues=[],passes=[];
    function issue(sev,msg){issues.push({sev:sev,msg:msg});}
    var imgs=qa(doc,'img'),noAlt=imgs.filter(function(i){return !i.hasAttribute('alt');});
    if(noAlt.length)issue('error',noAlt.length+' image(s) missing alt attribute — screen readers announce the filename.');
    else if(imgs.length)passes.push('All '+imgs.length+' images have alt attributes.');
    var hs=qa(doc,'h1,h2,h3,h4,h5,h6'),prev=0;
    hs.forEach(function(h){var lvl=Number(h.tagName[1]);
      if(prev&&lvl>prev+1)issue('warn','Heading jump h'+prev+' → h'+lvl+' (“'+h.textContent.trim().slice(0,30)+'”) skips a level.');
      prev=lvl;});
    var h1s=qa(doc,'h1').length;
    if(hs.length&&h1s===0)issue('warn','No h1 heading — the page topic is unclear to assistive tech.');
    if(h1s>1)issue('warn',h1s+' h1 headings — usually one main title is clearer.');
    if(hs.length&&!issues.some(function(i){return /Heading|h1/.test(i.msg);}))passes.push('Heading order looks sane.');
    qa(doc,'a').forEach(function(a){var t=a.textContent.trim().toLowerCase();
      if(!t&&!a.getAttribute('aria-label'))issue('error','Link to '+(a.getAttribute('href')||'?')+' has no accessible text.');
      else if(['click here','here','link','more','read more'].indexOf(t)>=0)issue('warn','Vague link text “'+t+'” — describe the destination.');});
    qa(doc,'button').forEach(function(b){if(!b.textContent.trim()&&!b.getAttribute('aria-label'))issue('error','A button has no label (icon-only buttons need aria-label).');});
    qa(doc,'input,select,textarea').forEach(function(inp){var type=(inp.getAttribute('type')||'').toLowerCase();
      if(['hidden','submit','button'].indexOf(type)>=0)return;
      var id=inp.getAttribute('id'),labelled=(id&&doc.querySelector('label[for="'+CSS.escape(id)+'"]'))||inp.closest('label')||inp.getAttribute('aria-label')||inp.getAttribute('aria-labelledby');
      if(!labelled)issue('error','Form field'+(inp.getAttribute('placeholder')?' (placeholder “'+inp.getAttribute('placeholder')+'”)':'')+' has no label — placeholders are not labels.');});
    qa(doc,'[tabindex]').forEach(function(n){if(Number(n.getAttribute('tabindex'))>0)issue('warn','tabindex="'+n.getAttribute('tabindex')+'" on <'+n.tagName.toLowerCase()+'> hijacks natural tab order.');});
    if(!doc.documentElement.getAttribute('lang'))issue('info','No lang attribute on <html> (add lang="en" etc.) so screen readers use the right voice.');
    if(!doc.title)issue('info','No <title> — it is the first thing announced and shown in tabs/search.');
    var score=Math.max(0,100-issues.reduce(function(s,i){return s+(i.sev==='error'?15:i.sev==='warn'?7:3);},0));
    var icon={error:'❌',warn:'⚠️',info:'ℹ️'};
    q(el,'.q-out').innerHTML='<b>Score: '+score+'/100</b> · '+issues.length+' issue(s)<br>'+
      (issues.length?issues.map(function(i){return icon[i.sev]+' '+esc(i.msg);}).join('<br>'):'🎉 No issues found by these checks.')+
      (passes.length?'<br><br>'+passes.map(function(p){return '✅ '+esc(p);}).join('<br>'):'')+
      '<br><br><em>Automated checks catch maybe a third of real barriers — also test keyboard-only and zoom to 200%.</em>';}
  live(el,run);
});

add('q2-semver-range','🏷','Semver Range Checker','Developer tools','Check whether a version satisfies an npm-style range (^, ~, x, hyphen, ||).',function(el){
  el.innerHTML='<div class="q-row"><label class="q-label">Version</label><input class="q-in ver" value="1.4.2" style="width:130px">'+
  '<label class="q-label">Range</label><input class="q-in rng" style="flex:1" value="^1.2.0"></div>'+
  '<div class="q-row">'+['^1.2.0','~1.4.0','>=1.0.0 <2.0.0','1.2.x','1.2.3 - 2.3.4','^2.0.0 || ^1.4.0'].map(function(r){return '<button type="button" class="q-btn" data-r="'+r+'">'+r+'</button>';}).join('')+'</div>'+
  '<div '+OUT+'></div>';
  function parseV(s){var m=/^v?(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?(?:\+.*)?$/.exec(String(s).trim());
    if(!m)return null;return{core:[+m[1],+m[2],+m[3]],pre:m[4]?m[4].split('.'):[]};}
  function cmp(a,b){for(var i=0;i<3;i++)if(a.core[i]!==b.core[i])return a.core[i]<b.core[i]?-1:1;
    if(!a.pre.length&&!b.pre.length)return 0;if(!a.pre.length)return 1;if(!b.pre.length)return -1;
    for(var j=0;j<Math.max(a.pre.length,b.pre.length);j++){var x=a.pre[j],y=b.pre[j];
      if(x===undefined)return -1;if(y===undefined)return 1;
      var xn=/^\d+$/.test(x),yn=/^\d+$/.test(y);
      if(xn&&yn){if(+x!==+y)return +x<+y?-1:1;}else if(xn)return -1;else if(yn)return 1;else if(x!==y)return x<y?-1:1;}
    return 0;}
  function expand(tok){var m;
    if(tok==='*'||tok==='x'||tok==='X'||tok==='')return[];
    if(m=/^\^(.+)$/.exec(tok)){var v=parseV(m[1])||partial(m[1]);if(!v)return null;
      var hi=v.core[0]>0?[v.core[0]+1,0,0]:v.core[1]>0?[0,v.core[1]+1,0]:[0,0,v.core[2]+1];
      return[['>=',v],['<',{core:hi,pre:[]}]];}
    if(m=/^~(.+)$/.exec(tok)){var v2=partial(m[1]);if(!v2)return null;
      var parts=m[1].replace(/^v/,'').split('-')[0].split('.').length;
      var hi2=parts<=1?[v2.core[0]+1,0,0]:[v2.core[0],v2.core[1]+1,0];
      return[['>=',v2],['<',{core:hi2,pre:[]}]];}
    if(m=/^(>=|<=|>|<|=)?(.+)$/.exec(tok)){var op=m[1]||'=',raw=m[2];
      if(/[xX*]/.test(raw)){var p=raw.split('.'),nums=p.map(function(x){return /[xX*]/.test(x)?null:Number(x);});
        if(nums[0]==null)return[];
        if(nums[1]==null)return[['>=',{core:[nums[0],0,0],pre:[]}],['<',{core:[nums[0]+1,0,0],pre:[]}]];
        return[['>=',{core:[nums[0],nums[1],0],pre:[]}],['<',{core:[nums[0],nums[1]+1,0],pre:[]}]];}
      var v3=parseV(raw)||partial(raw);if(!v3)return null;return[[op,v3]];}
    return null;}
  function partial(s){var p=String(s).replace(/^v/,'').split('-')[0].split('.');
    if(p.some(function(x){return !/^\d+$/.test(x);}))return null;
    while(p.length<3)p.push('0');return{core:p.slice(0,3).map(Number),pre:[]};}
  function testSet(ver,set){var comps=[];
    var hy=/^(\S+)\s+-\s+(\S+)$/.exec(set.trim());
    if(hy){var lo=partial(hy[1]),hiP=hy[2].split('.'),hi=partial(hy[2]);
      if(!lo||!hi)return null;
      comps=[['>=',lo]];
      if(hiP.length>=3)comps.push(['<=',hi]);
      else if(hiP.length===2)comps.push(['<',{core:[hi.core[0],hi.core[1]+1,0],pre:[]}]);
      else comps.push(['<',{core:[hi.core[0]+1,0,0],pre:[]}]);}
    else{var toks=set.trim().split(/\s+/),merged=[];
      for(var i=0;i<toks.length;i++){if(/^(>=|<=|>|<|=|\^|~)$/.test(toks[i])&&toks[i+1])merged.push(toks[i]+toks[++i]);else merged.push(toks[i]);}
      for(var j=0;j<merged.length;j++){var ex=expand(merged[j]);if(ex===null)return null;comps=comps.concat(ex);}}
    var details=comps.map(function(c){var r=cmp(ver,c[1]);
      var ok=c[0]==='>='?r>=0:c[0]==='<='?r<=0:c[0]==='>'?r>0:c[0]==='<'?r<0:r===0;
      return{label:c[0]+c[1].core.join('.')+(c[1].pre.length?'-'+c[1].pre.join('.'):''),ok:ok};});
    return{ok:details.every(function(d){return d.ok;}),details:details};}
  function run(){var ver=parseV(q(el,'.ver').value),rng=q(el,'.rng').value.trim(),out=q(el,'.q-out');
    if(!ver){out.textContent='⚠ Version must look like 1.4.2 (optionally -beta.1).';return;}
    if(!rng){out.textContent='Enter a range, e.g. ^1.2.0';return;}
    var sets=rng.split('||'),results=sets.map(function(s){return testSet(ver,s);});
    if(results.some(function(r){return r===null;})){out.textContent='⚠ Could not parse that range. Try ^1.2.0, ~1.4.0, >=1 <2, 1.2.x or 1.2.3 - 2.3.4.';return;}
    var ok=results.some(function(r){return r.ok;});
    out.innerHTML=(ok?'✅ <b>'+esc(q(el,'.ver').value.trim())+' satisfies</b> ':'❌ <b>'+esc(q(el,'.ver').value.trim())+' does not satisfy</b> ')+esc(rng)+'<br>'+
      results.map(function(r,i){return 'Set '+(i+1)+' ('+esc(sets[i].trim())+'): '+(r.details.length?r.details.map(function(d){return (d.ok?'✓ ':'✗ ')+esc(d.label);}).join(' · '):'any version');}).join('<br>')+
      (ver.pre.length?'<br><em>Prerelease versions only match ranges that mention a prerelease in npm — this checker compares them directly.</em>':'');}
  live(el,run);
  qa(el,'[data-r]').forEach(function(b){b.addEventListener('click',function(){q(el,'.rng').value=b.dataset.r;run();});});
});

add('q2-binary-clock','🕐','Binary Clock','Developer tools','A live clock in binary: six digit columns, bits 8-4-2-1. Learn to read it!',function(el){
  el.innerHTML='<div class="q-row"><label><input type="checkbox" class="h12"> 12-hour</label><span class="dig" style="font-weight:700;font-size:1.2em"></span></div>'+
  '<div class="grid" style="margin-top:8px"></div>'+
  '<div style="font-size:.85em;margin-top:6px">Each column is one decimal digit. Lit dots add up: top row = 8, then 4, 2, 1. Example: dots 8+1 lit = digit 9; 4+2 lit = digit 6.</div>';
  var grid=q(el,'.grid'),dig=q(el,'.dig'),h12=q(el,'.h12');
  function tick(){if(!el.isConnected){clearInterval(timer);return;}
    var now=new Date(),h=now.getHours(),suffix='';
    if(h12.checked){suffix=h>=12?' PM':' AM';h=h%12||12;}
    var hh=String(h).padStart(2,'0'),mm=String(now.getMinutes()).padStart(2,'0'),ss=String(now.getSeconds()).padStart(2,'0');
    dig.textContent=hh+':'+mm+':'+ss+suffix;
    var digits=(hh+mm+ss).split('').map(Number),bits=[8,4,2,1],labels=['H','H','M','M','S','S'];
    var html='<table style="border-collapse:separate;border-spacing:6px">';
    bits.forEach(function(bit,r){html+='<tr><td style="font-size:.75em;opacity:.7">'+bit+'</td>'+digits.map(function(d,c){
      var on=(d&bit)!==0;
      return '<td><span title="'+labels[c]+' digit '+d+'" style="display:block;width:26px;height:26px;border-radius:50%;border:2px solid '+(c<2?'#7c4dff':c<4?'#00bfa5':'#ff9100')+';background:'+(on?(c<2?'#7c4dff':c<4?'#00bfa5':'#ff9100'):'transparent')+'"></span></td>';}).join('')+'</tr>';});
    html+='<tr><td></td>'+digits.map(function(d){return '<td style="text-align:center;font-weight:700">'+d+'</td>';}).join('')+'</tr></table>';
    grid.innerHTML=html;}
  var timer=setInterval(tick,250);h12.addEventListener('change',tick);tick();
});

/* ================= TEXT TOOLS ================= */

add('q2-diff','🔀','Diff Checker','Text tools','Compare two texts line by line and see additions, removals and similarity.',function(el){
  el.innerHTML='<label class="q-label">Original</label><textarea '+TA+' rows="4" data-f="a">The quick brown fox\njumps over the lazy dog\nPack my box with five dozen liquor jugs</textarea>'+
  '<label class="q-label">Changed</label><textarea '+TA+' rows="4" data-f="b">The quick red fox\njumps over the lazy dog\nHow vexingly quick daft zebras jump!</textarea>'+
  '<div '+OUT+'></div>';
  function run(){var A=q(el,'[data-f=a]').value.split('\n'),B=q(el,'[data-f=b]').value.split('\n'),out=q(el,'.q-out');
    if(A.length>400||B.length>400){out.textContent='⚠ Please keep each side under 400 lines for a snappy diff.';return;}
    var n=A.length,m=B.length,dp=[],i,j;
    for(i=0;i<=n;i++){dp.push(new Array(m+1).fill(0));}
    for(i=n-1;i>=0;i--)for(j=m-1;j>=0;j--)dp[i][j]=A[i]===B[j]?dp[i+1][j+1]+1:Math.max(dp[i+1][j],dp[i][j+1]);
    var lines=[],added=0,removed=0,same=0;i=0;j=0;
    while(i<n&&j<m){if(A[i]===B[j]){lines.push([' ',A[i]]);same++;i++;j++;}
      else if(dp[i+1][j]>=dp[i][j+1]){lines.push(['-',A[i]]);removed++;i++;}
      else{lines.push(['+',B[j]]);added++;j++;}}
    while(i<n){lines.push(['-',A[i++]]);removed++;}
    while(j<m){lines.push(['+',B[j++]]);added++;}
    var sim=Math.round(100*same/Math.max(n,m,1));
    out.innerHTML='<b>'+added+' added · '+removed+' removed · '+same+' unchanged · '+sim+'% similar</b><br>'+
      lines.map(function(l){var bg=l[0]==='+'?'rgba(46,204,113,.18)':l[0]==='-'?'rgba(231,76,60,.18)':'transparent';
        return '<span style="display:block;background:'+bg+';padding:1px 6px">'+l[0]+' '+esc(l[1]||' ')+'</span>';}).join('');}
  live(el,run);
});

add('q2-markdown','📝','Markdown Preview','Text tools','Write Markdown and see it rendered live (headings, lists, code, quotes, links).',function(el){
  el.innerHTML='<textarea '+TA+' rows="8"># Nexus notes\n\nWrite **bold**, *italic*, `code` and [links](https://example.com).\n\n- First point\n- Second point\n\n1. Step one\n2. Step two\n\n> A wise quote.\n\n```\nconst answer = 42;\n```</textarea>'+
  '<div class="q-out prev" style="margin-top:8px"></div>';
  function inline(s){s=esc(s);
    s=s.replace(/`([^`]+)`/g,'<code style="background:rgba(128,128,128,.25);padding:0 4px;border-radius:4px">$1</code>');
    s=s.replace(/\*\*([^*]+)\*\*/g,'<strong>$1</strong>').replace(/__([^_]+)__/g,'<strong>$1</strong>');
    s=s.replace(/\*([^*]+)\*/g,'<em>$1</em>').replace(/(^|\W)_([^_]+)_/g,'$1<em>$2</em>');
    s=s.replace(/~~([^~]+)~~/g,'<del>$1</del>');
    s=s.replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g,'<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');
    return s;}
  function render(md){var lines=md.split('\n'),html='',i=0;
    while(i<lines.length){var l=lines[i];
      if(/^```/.test(l)){var buf=[];i++;while(i<lines.length&&!/^```/.test(lines[i]))buf.push(lines[i++]);i++;
        html+='<pre style="background:rgba(128,128,128,.18);padding:10px;border-radius:8px;overflow:auto">'+esc(buf.join('\n'))+'</pre>';continue;}
      var h=/^(#{1,6})\s+(.*)$/.exec(l);
      if(h){html+='<h'+h[1].length+' style="margin:.5em 0">'+inline(h[2])+'</h'+h[1].length+'>';i++;continue;}
      if(/^\s*(-{3,}|\*{3,}|_{3,})\s*$/.test(l)){html+='<hr>';i++;continue;}
      if(/^\s*>\s?/.test(l)){var qb=[];while(i<lines.length&&/^\s*>\s?/.test(lines[i]))qb.push(lines[i++].replace(/^\s*>\s?/,'')); 
        html+='<blockquote style="border-left:4px solid rgba(128,128,128,.6);margin:.5em 0;padding:.2em .8em;opacity:.9">'+inline(qb.join(' '))+'</blockquote>';continue;}
      if(/^\s*[-*+]\s+/.test(l)){html+='<ul>';while(i<lines.length&&/^\s*[-*+]\s+/.test(lines[i]))html+='<li>'+inline(lines[i++].replace(/^\s*[-*+]\s+/,''))+'</li>';html+='</ul>';continue;}
      if(/^\s*\d+[.)]\s+/.test(l)){html+='<ol>';while(i<lines.length&&/^\s*\d+[.)]\s+/.test(lines[i]))html+='<li>'+inline(lines[i++].replace(/^\s*\d+[.)]\s+/,''))+'</li>';html+='</ol>';continue;}
      if(!l.trim()){i++;continue;}
      var pb=[l];i++;while(i<lines.length&&lines[i].trim()&&!/^(#{1,6}\s|```|\s*[-*+]\s|\s*\d+[.)]\s|\s*>)/.test(lines[i]))pb.push(lines[i++]);
      html+='<p style="margin:.5em 0">'+inline(pb.join(' '))+'</p>';}
    return html||'<em>Start typing…</em>';}
  live(el,function(){q(el,'.prev').innerHTML=render(q(el,'textarea').value);});
});

add('q2-lorem','📄','Lorem Ipsum Variants','Text tools','Placeholder text in classic, tech or hipster flavour — paragraphs, sentences or words.',function(el){
  el.innerHTML='<div class="q-row"><label class="q-label">Flavour</label><select class="q-in flav"><option value="classic">Classic Latin</option><option value="tech">Tech</option><option value="hipster">Hipster</option></select>'+
  '<label class="q-label">Unit</label><select class="q-in unit"><option value="p">Paragraphs</option><option value="s">Sentences</option><option value="w">Words</option></select>'+
  '<label class="q-label">Count</label><input class="q-in cnt" type="number" value="2" min="1" max="50" style="width:70px">'+
  '<button type="button" class="q-btn gen">↻ Regenerate</button></div><div '+OUT+'></div>';
  var BANKS={
    classic:'lorem ipsum dolor sit amet consectetur adipiscing elit sed do eiusmod tempor incididunt ut labore et dolore magna aliqua enim ad minim veniam quis nostrud exercitation ullamco laboris nisi aliquip ex ea commodo consequat duis aute irure in reprehenderit voluptate velit esse cillum fugiat nulla pariatur excepteur sint occaecat cupidatat non proident sunt culpa qui officia deserunt mollit anim id est laborum perspiciatis unde omnis iste natus error voluptatem accusantium doloremque laudantium totam rem aperiam eaque ipsa quae ab illo inventore veritatis quasi architecto beatae vitae dicta explicabo nemo enim ipsam voluptatem quia voluptas aspernatur odit aut fugit consequuntur magni dolores eos ratione sequi nesciunt neque porro quisquam numquam eius modi tempora incidunt magnam quaerat',
    tech:'server client database cache query latency throughput deploy pipeline container cluster node endpoint payload schema migration rollback uptime bandwidth protocol socket thread async await promise callback compiler runtime kernel buffer stream packet router firewall encryption token session cookie header request response status payload json api rest graphql websocket polling webhook queue worker cron job scheduler monitor alert metric dashboard analytics funnel conversion retention churn onboarding activation feature flag experiment variant cohort segment',
    hipster:'artisanal pour-over vinyl record farmers market sourdough kombucha tote bag fixed-gear bicycle rooftop garden craft brewery small-batch cold brew vintage denim typewriter polaroid succulent terrarium macramé flea market thrift store indie film zine letterpress hand-lettered chalkboard menu avocado toast oat milk latte barista latte art micro-roastery single-origin fair-trade organic locally-sourced farm-to-table pop-up supper club listening bar natural wine orange wine pét-nat amaro aperitivo'};
  function words(flav,n){var bank=BANKS[flav].split(' '),out=[];
    for(var i=0;i<n;i++)out.push(pick(bank));return out;}
  function sentence(flav){var w=words(flav,6+rnd(9));w[0]=w[0][0].toUpperCase()+w[0].slice(1);
    if(w.length>8)w.splice(4+rnd(3),0,',');return w.join(' ').replace(' ,',',')+'.';}
  function run(){var flav=q(el,'.flav').value,unit=q(el,'.unit').value,cnt=Math.max(1,Math.min(50,parseInt(q(el,'.cnt').value,10)||1)),out=[];
    if(unit==='w')out=[words(flav,cnt).join(' ')];
    else if(unit==='s'){for(var i=0;i<cnt;i++)out.push(sentence(flav));out=[out.join(' ')];}
    else{for(var p=0;p<cnt;p++){var s=[];for(var j=0;j<4+rnd(3);j++)s.push(sentence(flav));out.push(s.join(' '));}}
    var text=out.join('\n\n');
    if(flav==='classic')text=text.replace(/^[A-Za-z]+ [A-Za-z]+/,'Lorem ipsum');
    q(el,'.q-out').textContent=text;}
  live(el,run);q(el,'.gen').addEventListener('click',run);
});

add('q2-keyword-density','🔑','Keyword Density Analyser','Text tools','See which words dominate a text, with counts, density and stop-word filtering.',function(el){
  el.innerHTML='<textarea '+TA+' rows="5">Nexus is a personal AI workspace. Nexus helps you build tools, write notes and organise ideas. Good tools make Nexus feel fast, and fast tools make work feel light.</textarea>'+
  '<div class="q-row"><label><input type="checkbox" class="stop" checked> Hide stop words</label>'+
  '<label class="q-label">Min length</label><input class="q-in minl" type="number" value="3" min="1" max="12" style="width:60px"></div>'+
  '<div class="q-out" style="margin-top:8px"></div>';
  var STOP='the a an and or but if then else of at by for with about into through after over between out against during without before under around among is are was were be been being have has had do does did will would shall should can could may might must i you he she it we they this that these those am an as to in on from not no yes so than too very just'.split(' ');
  function run(){var text=q(el,'textarea').value,all=text.toLowerCase().match(/[a-z0-9']+/g)||[];
    var minl=Math.max(1,parseInt(q(el,'.minl').value,10)||1),hide=q(el,'.stop').checked,counts={};
    all.forEach(function(w){w=w.replace(/^'+|'+$/g,'');if(w.length<minl)return;if(hide&&STOP.indexOf(w)>=0)return;counts[w]=(counts[w]||0)+1;});
    var rows=Object.keys(counts).map(function(w){return[w,counts[w]];}).sort(function(a,b){return b[1]-a[1]||a[0].localeCompare(b[0]);}).slice(0,20);
    if(!all.length){q(el,'.q-out').textContent='Paste some text…';return;}
    var max=rows.length?rows[0][1]:1;
    q(el,'.q-out').innerHTML='<b>'+all.length+' words · '+Object.keys(counts).length+' distinct shown</b>'+
      table(['Word','Count','Density',''],rows.map(function(r){return[esc(r[0]),r[1],(100*r[1]/all.length).toFixed(1)+'%',
        '<span style="display:inline-block;height:10px;border-radius:5px;background:#7c4dff;width:'+Math.round(120*r[1]/max)+'px"></span>'];}))+
      '<em>Density above ~3% for one keyword can read as stuffing.</em>';}
  live(el,run);
});

add('q2-column-align','📐','Text Column Aligner','Text tools','Align delimited text into neat monospace columns for READMEs and logs.',function(el){
  el.innerHTML='<textarea '+TA+' rows="5">name, role, city\nAda, engineer, London\nGrace, admiral, New York\nAlan, mathematician, Manchester</textarea>'+
  '<div class="q-row"><label class="q-label">Delimiter</label><input class="q-in delim" value="," style="width:60px">'+
  '<label class="q-label">Align</label><select class="q-in al"><option value="l">Left</option><option value="r">Right</option></select>'+
  '<label class="q-label">Gap</label><input class="q-in gap" type="number" value="2" min="1" max="8" style="width:60px"></div>'+
  '<div class="q-out" style="white-space:pre;overflow:auto;margin-top:8px;font-family:monospace"></div>';
  function run(){var d=q(el,'.delim').value;if(d==='\\t')d='\t';if(!d)d=',';
    var rows=q(el,'textarea').value.split('\n').map(function(l){return l.split(d).map(function(c){return c.trim();});});
    var cols=Math.max.apply(null,rows.map(function(r){return r.length;}).concat([0])),widths=[];
    for(var c=0;c<cols;c++)widths[c]=Math.max.apply(null,rows.map(function(r){return (r[c]||'').length;}).concat([0]));
    var gap=' '.repeat(Math.max(1,parseInt(q(el,'.gap').value,10)||2)),right=q(el,'.al').value==='r';
    q(el,'.q-out').textContent=rows.map(function(r){return r.map(function(cell,c){
      return c===r.length-1&&!right?cell:(right?cell.padStart(widths[c]):cell.padEnd(widths[c]));}).join(gap).trimEnd();}).join('\n');}
  live(el,run);
});

add('q2-transliterate','🔤','Diacritics Remover','Text tools','Strip accents and convert special letters to plain ASCII (é→e, ß→ss, æ→ae).',function(el){
  el.innerHTML='<textarea '+TA+' rows="3">Crème brûlée à la carte — Søren Kierkegaard, Łódź, Straße, æther, œuvre, naïve façade, “smart quotes” and an em—dash…</textarea>'+
  '<div class="q-row"><label><input type="checkbox" class="punct" checked> Also normalise punctuation</label></div>'+
  '<div '+OUT+'></div>';
  var MAP={'ß':'ss','æ':'ae','Æ':'AE','œ':'oe','Œ':'OE','ø':'o','Ø':'O','đ':'d','Đ':'D','ł':'l','Ł':'L','þ':'th','Þ':'TH','ð':'d','Ð':'D','ı':'i','ŋ':'n','ƒ':'f'};
  var PUNCT={'“':'"','”':'"','‘':"'",'’':"'",'—':'-','–':'-','…':'...','•':'*',' ':' '};
  function run(){var s=q(el,'textarea').value,changed=0;
    var out=s.split('').map(function(ch){if(MAP[ch]){changed++;return MAP[ch];}
      if(q(el,'.punct').checked&&PUNCT[ch]){changed++;return PUNCT[ch];}return ch;}).join('');
    out=out.normalize('NFD').replace(/[\u0300-\u036f]/g,function(){changed++;return '';});
    var leftover=Array.from(new Set(out.split('').filter(function(c){return c.charCodeAt(0)>127;})));
    q(el,'.q-out').innerHTML=esc(out)+'<br><br><em>'+changed+' character(s) converted.'+
      (leftover.length?' Still non-ASCII: '+esc(leftover.join(' '))+' (no simple Latin equivalent).':' Output is pure ASCII ✓')+'</em>';}
  live(el,run);
});

/* ================= DATA TOOLS ================= */

add('q2-json-schema','🧬','JSON Schema Inferrer','Data tools','Paste sample JSON and get a draft JSON Schema with types, required fields and formats.',function(el){
  el.innerHTML='<textarea '+TA+' rows="6">[{"id":1,"email":"ada@example.com","name":"Ada","tags":["admin"],"joined":"2024-01-15T09:30:00Z"},{"id":2,"email":"bob@example.com","name":"Bob","tags":[],"nickname":"B"}]</textarea>'+
  '<div '+OUT+'></div>';
  function formatOf(s){if(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s))return 'email';
    if(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(s))return 'date-time';
    if(/^\d{4}-\d{2}-\d{2}$/.test(s))return 'date';
    if(/^https?:\/\//.test(s))return 'uri';
    if(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s))return 'uuid';return null;}
  function infer(v){if(v===null)return{type:'null'};
    if(Array.isArray(v)){var s={type:'array'};if(v.length)s.items=v.map(infer).reduce(merge);return s;}
    if(typeof v==='object'){var props={},req=Object.keys(v);
      req.forEach(function(k){props[k]=infer(v[k]);});
      return{type:'object',properties:props,required:req};}
    if(typeof v==='number')return{type:Number.isInteger(v)?'integer':'number'};
    if(typeof v==='boolean')return{type:'boolean'};
    var s2={type:'string'},f=formatOf(v);if(f)s2.format=f;return s2;}
  function merge(a,b){if(JSON.stringify(a)===JSON.stringify(b))return a;
    if(a.type!==b.type){var types=[].concat(a.type,b.type);
      if(types.indexOf('integer')>=0&&types.indexOf('number')>=0)types=types.filter(function(t){return t!=='integer';});
      return{type:Array.from(new Set(types))};}
    if(a.type==='object'){var props={},keys=Array.from(new Set(Object.keys(a.properties||{}).concat(Object.keys(b.properties||{}))));
      keys.forEach(function(k){props[k]=(a.properties||{})[k]&&(b.properties||{})[k]?merge(a.properties[k],b.properties[k]):(a.properties||b.properties)[k];});
      var req=(a.required||[]).filter(function(k){return (b.required||[]).indexOf(k)>=0;});
      var o={type:'object',properties:props};if(req.length)o.required=req;return o;}
    if(a.type==='array'){var o2={type:'array'};if(a.items&&b.items)o2.items=merge(a.items,b.items);else if(a.items||b.items)o2.items=a.items||b.items;return o2;}
    if(a.type==='string'&&a.format!==b.format)return{type:'string'};
    return a;}
  function run(){var out=q(el,'.q-out');
    try{var v=JSON.parse(q(el,'textarea').value);
      var schema=Object.assign({$schema:'https://json-schema.org/draft/2020-12/schema',title:'Inferred schema'},infer(v));
      out.textContent=JSON.stringify(schema,null,2);
    }catch(e){out.textContent='⚠ Invalid JSON: '+e.message;}}
  live(el,run);
});

add('q2-json-flatten','🗜','JSON Flatten & Unflatten','Data tools','Flatten nested JSON to dot-notation keys, or rebuild nested JSON from flat keys.',function(el){
  el.innerHTML='<div class="q-row"><label class="q-label">Mode</label><select class="q-in mode"><option value="flat">Flatten</option><option value="unflat">Unflatten</option></select></div>'+
  '<textarea '+TA+' rows="6">{"user":{"name":"Ada","roles":["admin","dev"]},"active":true,"score":9.5}</textarea>'+
  '<div '+OUT+'></div>';
  function flatten(v,prefix,out){if(v&&typeof v==='object'){var keys=Object.keys(v);
      if(!keys.length){out[prefix]=Array.isArray(v)?[]:{};return out;}
      keys.forEach(function(k){var key=Array.isArray(v)?prefix+'['+k+']':(prefix?prefix+'.'+k:k);flatten(v[k],key,out);});}
    else out[prefix]=v;return out;}
  function unflatten(obj){var root={};
    Object.keys(obj).forEach(function(key){var parts=key.replace(/\[(\d+)\]/g,'.$1').split('.').filter(Boolean),cur=root;
      parts.forEach(function(p,i){var last=i===parts.length-1,nextIsIdx=/^\d+$/.test(parts[i+1]||'');
        if(last)cur[p]=obj[key];
        else{if(cur[p]==null)cur[p]=nextIsIdx?[]:{};cur=cur[p];}});});
    return root;}
  function run(){var out=q(el,'.q-out');
    try{var v=JSON.parse(q(el,'textarea').value);
      if(q(el,'.mode').value==='flat'){if(!v||typeof v!=='object')throw new Error('Top level must be an object or array to flatten.');
        var flat=flatten(v,'',{});out.textContent=JSON.stringify(flat,null,2)+'\n\n// '+Object.keys(flat).length+' leaf values';}
      else{if(!v||typeof v!=='object'||Array.isArray(v))throw new Error('Unflatten needs a flat object like {"a.b": 1}.');
        out.textContent=JSON.stringify(unflatten(v),null,2);}
    }catch(e){out.textContent='⚠ '+e.message;}}
  live(el,run);
});

add('q2-pivot','📊','Pivot Table Mini','Data tools','Group CSV rows by a column and aggregate another — sum, average, count, min or max.',function(el){
  el.innerHTML='<textarea '+TA+' rows="6">region,product,amount\nNorth,Widget,120\nSouth,Widget,80\nNorth,Gadget,200\nSouth,Gadget,150\nNorth,Widget,60\nEast,Gadget,90</textarea>'+
  '<div class="q-row"><label class="q-label">Group by</label><input class="q-in grp" value="region" style="width:110px">'+
  '<label class="q-label">Value</label><input class="q-in val" value="amount" style="width:110px">'+
  '<label class="q-label">Aggregate</label><select class="q-in agg"><option value="sum">Sum</option><option value="avg">Average</option><option value="count">Count</option><option value="min">Min</option><option value="max">Max</option></select></div>'+
  '<div class="q-out" style="margin-top:8px"></div>';
  function run(){var out=q(el,'.q-out'),rows=csvParse(q(el,'textarea').value);
    if(rows.length<2){out.textContent='⚠ Need a header row plus at least one data row.';return;}
    var head=rows[0].map(function(h){return h.trim();});
    var gi=head.indexOf(q(el,'.grp').value.trim()),vi=head.indexOf(q(el,'.val').value.trim()),agg=q(el,'.agg').value;
    if(gi<0||(agg!=='count'&&vi<0)){out.innerHTML='⚠ Column not found. Available: <b>'+esc(head.join(', '))+'</b>';return;}
    var groups={};
    rows.slice(1).forEach(function(r){var k=(r[gi]||'').trim()||'(blank)';
      groups[k]=groups[k]||[];var n=parseFloat(r[vi]);groups[k].push(isFinite(n)?n:0);});
    var result=Object.keys(groups).map(function(k){var a=groups[k],v;
      v=agg==='count'?a.length:agg==='sum'?a.reduce(function(s,x){return s+x;},0):
        agg==='avg'?a.reduce(function(s,x){return s+x;},0)/a.length:
        agg==='min'?Math.min.apply(null,a):Math.max.apply(null,a);
      return[k,a.length,v];}).sort(function(a,b){return b[2]-a[2];});
    var max=Math.max.apply(null,result.map(function(r){return Math.abs(r[2]);}).concat([1]));
    var total=result.reduce(function(s,r){return s+r[2];},0);
    out.innerHTML=table([head[gi],'Rows',agg+' of '+(head[vi]||'rows'),'Share'],result.map(function(r){
      return[esc(r[0]),r[1],fmt(r[2]),'<span style="display:inline-block;height:10px;border-radius:5px;background:#00bfa5;width:'+Math.round(110*Math.abs(r[2])/max)+'px"></span> '+(agg==='sum'||agg==='count'?(100*r[2]/total).toFixed(1)+'%':'')];}))+
      (agg==='sum'?'<b>Total: '+fmt(total)+'</b>':'');}
  live(el,run);
});

add('q2-correlation','📈','Correlation Calculator','Data tools','Pearson correlation between two number lists, with a scatter plot and trend line.',function(el){
  el.innerHTML='<label class="q-label">X values</label><textarea '+TA+' rows="2" data-f="x">1, 2, 3, 4, 5, 6, 7, 8</textarea>'+
  '<label class="q-label">Y values</label><textarea '+TA+' rows="2" data-f="y">2.1, 3.9, 6.2, 7.8, 10.1, 11.9, 14.2, 15.8</textarea>'+
  '<div class="q-out" style="margin-top:8px"></div>';
  function run(){var out=q(el,'.q-out'),x=parseNums(q(el,'[data-f=x]').value),y=parseNums(q(el,'[data-f=y]').value);
    if(x.length!==y.length||x.length<2){out.textContent='⚠ Both lists need the same count (at least 2 pairs). Got '+x.length+' and '+y.length+'.';return;}
    var n=x.length,mx=x.reduce(function(s,v){return s+v;},0)/n,my=y.reduce(function(s,v){return s+v;},0)/n;
    var sxy=0,sxx=0,syy=0;for(var i=0;i<n;i++){sxy+=(x[i]-mx)*(y[i]-my);sxx+=(x[i]-mx)*(x[i]-mx);syy+=(y[i]-my)*(y[i]-my);}
    if(!sxx||!syy){out.textContent='⚠ One list never changes (zero variance) — correlation is undefined.';return;}
    var r=sxy/Math.sqrt(sxx*syy),slope=sxy/sxx,intercept=my-slope*mx;
    var strength=Math.abs(r)>=0.9?'very strong':Math.abs(r)>=0.7?'strong':Math.abs(r)>=0.5?'moderate':Math.abs(r)>=0.3?'weak':'very weak / none';
    var W=320,H=200,pad=28,minX=Math.min.apply(null,x),maxX=Math.max.apply(null,x),minY=Math.min.apply(null,y),maxY=Math.max.apply(null,y);
    function px(v){return pad+(W-2*pad)*(v-minX)/((maxX-minX)||1);}
    function py(v){return H-pad-(H-2*pad)*(v-minY)/((maxY-minY)||1);}
    var pts=x.map(function(v,i){return '<circle cx="'+px(v).toFixed(1)+'" cy="'+py(y[i]).toFixed(1)+'" r="4" fill="#7c4dff"/>';}).join('');
    var line='<line x1="'+px(minX)+'" y1="'+py(slope*minX+intercept)+'" x2="'+px(maxX)+'" y2="'+py(slope*maxX+intercept)+'" stroke="#ff9100" stroke-width="2" stroke-dasharray="5 4"/>';
    out.innerHTML='<b>r = '+r.toFixed(3)+'</b> ('+strength+(r<0?', negative':', positive')+') · R² = '+(r*r).toFixed(3)+
      ' · trend: y = '+slope.toFixed(3)+'x '+(intercept>=0?'+ ':'− ')+Math.abs(intercept).toFixed(3)+' · n = '+n+'<br>'+
      '<svg width="'+W+'" height="'+H+'" style="max-width:100%;background:rgba(128,128,128,.08);border-radius:8px">'+line+pts+'</svg>'+
      '<br><em>Correlation is not causation — a third factor may drive both.</em>';}
  live(el,run);
});

add('q2-distribution','📊','Distribution Plotter','Data tools','Histogram, box plot and summary stats (quartiles, mean, SD) for a list of numbers.',function(el){
  el.innerHTML='<textarea '+TA+' rows="3">12, 15, 14, 18, 22, 19, 25, 21, 17, 16, 20, 23, 28, 24, 19, 15, 13, 26, 30, 18, 21, 22, 17, 19, 45</textarea>'+
  '<div class="q-row"><label class="q-label">Bins</label><input class="q-in bins" type="range" min="3" max="20" value="8" style="flex:1"><span class="bv"></span></div>'+
  '<div class="q-out" style="margin-top:8px"></div>';
  function quantile(sorted,p){var idx=(sorted.length-1)*p,lo=Math.floor(idx),hi=Math.ceil(idx);
    return sorted[lo]+(sorted[hi]-sorted[lo])*(idx-lo);}
  function run(){var out=q(el,'.q-out'),data=parseNums(q(el,'textarea').value),bins=parseInt(q(el,'.bins').value,10);
    q(el,'.bv').textContent=bins;
    if(data.length<3){out.textContent='⚠ Enter at least 3 numbers.';return;}
    var sorted=data.slice().sort(function(a,b){return a-b;}),n=data.length;
    var mean=data.reduce(function(s,v){return s+v;},0)/n;
    var sd=Math.sqrt(data.reduce(function(s,v){return s+(v-mean)*(v-mean);},0)/n);
    var q1=quantile(sorted,.25),med=quantile(sorted,.5),q3=quantile(sorted,.75),iqr=q3-q1;
    var outliers=data.filter(function(v){return v<q1-1.5*iqr||v>q3+1.5*iqr;});
    var min=sorted[0],max=sorted[n-1],width=(max-min)/bins||1,counts=new Array(bins).fill(0);
    data.forEach(function(v){var i=Math.min(bins-1,Math.floor((v-min)/width));counts[i]++;});
    var maxC=Math.max.apply(null,counts),W=340,H=150,bw=W/bins;
    var bars=counts.map(function(c,i){var h=(H-30)*c/maxC;
      return '<rect x="'+(i*bw+2)+'" y="'+(H-20-h)+'" width="'+(bw-4)+'" height="'+h+'" rx="3" fill="#00bfa5"><title>'+fmt(min+i*width)+'–'+fmt(min+(i+1)*width)+': '+c+'</title></rect>'+
      '<text x="'+(i*bw+bw/2)+'" y="'+(H-22-h)+'" text-anchor="middle" font-size="10" fill="currentColor">'+c+'</text>';}).join('');
    function bx(v){return 10+(W-20)*(v-min)/((max-min)||1);}
    var box='<svg width="'+W+'" height="46" style="max-width:100%">'+
      '<line x1="'+bx(min)+'" y1="23" x2="'+bx(max)+'" y2="23" stroke="currentColor"/>'+
      '<rect x="'+bx(q1)+'" y="10" width="'+Math.max(2,bx(q3)-bx(q1))+'" height="26" fill="rgba(124,77,255,.35)" stroke="#7c4dff"/>'+
      '<line x1="'+bx(med)+'" y1="10" x2="'+bx(med)+'" y2="36" stroke="#7c4dff" stroke-width="2"/>'+
      outliers.map(function(v){return '<circle cx="'+bx(v)+'" cy="23" r="3.5" fill="#e74c3c"/>';}).join('')+'</svg>';
    out.innerHTML='<b>n='+n+' · mean '+fmt(mean)+' · median '+fmt(med)+' · SD '+fmt(sd)+'</b><br>'+
      'min '+fmt(min)+' · Q1 '+fmt(q1)+' · Q3 '+fmt(q3)+' · max '+fmt(max)+' · IQR '+fmt(iqr)+
      (outliers.length?'<br>🔴 Outliers (1.5×IQR rule): '+outliers.map(function(v){return fmt(v);}).join(', '):'<br>No outliers by the 1.5×IQR rule.')+
      '<br><svg width="'+W+'" height="'+H+'" style="max-width:100%">'+bars+
      '<text x="2" y="'+(H-4)+'" font-size="10" fill="currentColor">'+fmt(min)+'</text>'+
      '<text x="'+(W-2)+'" y="'+(H-4)+'" font-size="10" text-anchor="end" fill="currentColor">'+fmt(max)+'</text></svg><br>'+box+
      '<div style="font-size:.82em">Box = middle 50% (Q1–Q3), line inside = median, whiskers = full range, red dots = outliers.</div>';}
  live(el,run);
});

add('q2-id-decoder','🆔','ID Decoder Studio','Data tools','Decode Snowflake, Mongo ObjectId, ULID and UUID v1/v7 IDs to reveal their timestamps.',function(el){
  el.innerHTML='<div class="q-row"><input class="q-in idv" style="flex:1" value="175928847299117063"></div>'+
  '<div class="q-row">'+[['Snowflake','175928847299117063'],['ObjectId','507f1f77bcf86cd799439011'],['ULID','01ARZ3NDEKTSV4RRFFQ69G5FAV'],['UUID v7','017f22e2-79b0-7cc3-98c4-dc0c0c07398f']].map(function(p){
    return '<button type="button" class="q-btn" data-v="'+p[1]+'">'+p[0]+' example</button>';}).join('')+'</div>'+
  '<div '+OUT+'></div>';
  function when(ms){var d=new Date(ms);return isNaN(d)?'invalid date':d.toLocaleString()+' ('+d.toISOString()+')';}
  function run(){var s=q(el,'.idv').value.trim(),out=q(el,'.q-out'),rows=[];
    if(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s)){
      var parts=s.split('-'),ver=parts[2][0],variant=parts[3][0];
      rows.push(['Type','UUID version '+ver]);
      rows.push(['Variant','0x'+variant+' — '+( /^[89ab]$/i.test(variant)?'RFC 4122 / 9562 standard':'non-standard / reserved')]);
      if(ver==='7'){var ms=parseInt(s.replace(/-/g,'').slice(0,12),16);rows.push(['Timestamp (v7)',when(ms)]);}
      else if(ver==='1'){var hex=s.replace(/-/g,'');
        var t=BigInt('0x'+hex.slice(13,16)+hex.slice(8,12)+hex.slice(0,8));
        var ms1=Number(t/10000n)-12219292800000;
        rows.push(['Timestamp (v1)',when(ms1)]);rows.push(['Node / MAC','last 12 hex: '+hex.slice(20)]);}
      else if(ver==='4')rows.push(['Timestamp','None — v4 is random.']);
      else rows.push(['Timestamp','Version '+ver+' does not embed a plain timestamp here.']);
    }else if(/^[0-9a-f]{24}$/i.test(s)){
      rows.push(['Type','MongoDB ObjectId']);
      rows.push(['Timestamp',when(parseInt(s.slice(0,8),16)*1000)]);
      rows.push(['Random value',s.slice(8,18)]);rows.push(['Counter',parseInt(s.slice(18),16)+' (0x'+s.slice(18)+')']);
    }else if(/^[0-9A-HJKMNP-TV-Z]{26}$/i.test(s)){
      var alpha='0123456789ABCDEFGHJKMNPQRSTVWXYZ',ms2=0;
      s.slice(0,10).toUpperCase().split('').forEach(function(c){ms2=ms2*32+alpha.indexOf(c);});
      rows.push(['Type','ULID (Crockford base32)']);rows.push(['Timestamp',when(ms2)]);
      rows.push(['Randomness','80 bits: '+s.slice(10).toUpperCase()]);
    }else if(/^\d{15,20}$/.test(s)){
      var id=BigInt(s),ts=Number(id>>22n);
      rows.push(['Type','Snowflake-style 64-bit ID']);
      rows.push(['As Twitter/X ID',when(ts+1288834974657)]);
      rows.push(['As Discord ID',when(ts+1420070400000)]);
      rows.push(['Worker / process bits',String((id>>12n)&1023n)+' (worker '+String((id>>17n)&31n)+', process '+String((id>>12n)&31n)+' for Discord layout)']);
      rows.push(['Sequence (low 12 bits)',String(id&4095n)]);
    }else{out.innerHTML='⚠ Not recognised. Paste a Snowflake number, 24-hex ObjectId, 26-char ULID or a UUID.';return;}
    out.innerHTML=table(['Field','Value'],rows.map(function(r){return['<b>'+esc(r[0])+'</b>',esc(r[1])];}));}
  live(el,run);
  qa(el,'[data-v]').forEach(function(b){b.addEventListener('click',function(){q(el,'.idv').value=b.dataset.v;run();});});
});

/* ================= DESIGN / CSS ================= */

add('q2-clamp','📏','CSS clamp() Generator','Design / CSS','Fluid type/spacing: generate clamp() from min/max sizes and viewport widths.',function(el){
  el.innerHTML='<div class="q-row"><label class="q-label">Min size px</label><input class="q-in mins" type="number" value="16" style="width:80px">'+
  '<label class="q-label">Max size px</label><input class="q-in maxs" type="number" value="32" style="width:80px"></div>'+
  '<div class="q-row"><label class="q-label">At viewport ≥ px</label><input class="q-in minv" type="number" value="360" style="width:90px">'+
  '<label class="q-label">Up to viewport px</label><input class="q-in maxv" type="number" value="1280" style="width:90px">'+
  '<label class="q-label">Root px</label><input class="q-in root" type="number" value="16" style="width:70px"></div>'+
  '<div class="q-row"><label class="q-label">Property</label><select class="q-in prop"><option>font-size</option><option>padding</option><option>margin</option><option>gap</option><option>width</option></select>'+
  '<label class="q-label">Preview width</label><input class="q-in pv" type="range" min="320" max="1600" value="800" style="flex:1"><span class="pvv"></span></div>'+
  '<div class="q-out code" style="white-space:pre-wrap;word-break:break-word;margin-top:8px"></div>'+
  '<div class="prev" style="margin-top:8px;border:1px dashed rgba(128,128,128,.6);border-radius:8px;padding:10px;overflow:hidden">Fluid preview — resize the slider</div>';
  function run(){var mins=num(q(el,'.mins').value,16),maxs=num(q(el,'.maxs').value,32),
    minv=num(q(el,'.minv').value,360),maxv=num(q(el,'.maxv').value,1280),root=num(q(el,'.root').value,16)||16,
    pv=num(q(el,'.pv').value,800),prop=q(el,'.prop').value;
    q(el,'.pvv').textContent=pv+'px';
    if(maxv<=minv){q(el,'.code').textContent='⚠ Max viewport must be larger than min viewport.';return;}
    var slope=(maxs-mins)/(maxv-minv),intercept=mins-slope*minv;
    var css=prop+': clamp('+(mins/root).toFixed(3)+'rem, '+(intercept/root).toFixed(3)+'rem + '+(slope*100).toFixed(3)+'vw, '+(maxs/root).toFixed(3)+'rem);';
    var atPv=Math.max(mins,Math.min(maxs,intercept+slope*pv));
    q(el,'.code').innerHTML=esc(css)+'<br><br>At a '+pv+'px viewport this computes to <b>'+atPv.toFixed(1)+'px</b> ('+(atPv/root).toFixed(2)+'rem).'+
      '<br><em>Between '+minv+'px and '+maxv+'px it scales smoothly; outside that range it stops at the min/max.</em>';
    var prev=q(el,'.prev');
    if(prop==='font-size')prev.style.fontSize=atPv+'px';
    else prev.style.fontSize='16px';
    prev.style[prop==='font-size'?'padding':prop]=prop==='font-size'?'10px':atPv+'px';
    prev.textContent='Fluid preview — '+prop+' = '+atPv.toFixed(1)+'px at '+pv+'px viewport';}
  live(el,run);
});

add('q2-colour-converter','🎨','Colour Converter Studio','Design / CSS','Convert between HEX, RGB, HSL, HSV and CMYK, with tints, shades and CSS variables.',function(el){
  el.innerHTML='<div class="q-row"><input type="color" class="pick" value="#7c4dff" style="width:56px;height:40px">'+
  '<input class="q-in hex" value="#7c4dff" style="width:120px"><span class="name"></span></div>'+
  '<div class="q-out" style="margin-top:8px"></div>';
  function run(e){var hexIn=q(el,'.hex'),pick=q(el,'.pick');
    if(e&&e.target===pick)hexIn.value=pick.value;
    var rgb=hexToRgb(hexIn.value),out=q(el,'.q-out');
    if(!rgb){out.textContent='⚠ Enter a hex colour like #7c4dff or #f80.';return;}
    var hex=rgbToHex(rgb.r,rgb.g,rgb.b);pick.value=hex;
    var hsl=rgbToHsl(rgb.r,rgb.g,rgb.b);
    var mx=Math.max(rgb.r,rgb.g,rgb.b)/255,mn=Math.min(rgb.r,rgb.g,rgb.b)/255;
    var hsvV=mx*100,hsvS=mx?(mx-mn)/mx*100:0;
    var k=1-mx,cmyk=k>=1?[0,0,0,100]:[(1-rgb.r/255-k)/(1-k)*100,(1-rgb.g/255-k)/(1-k)*100,(1-rgb.b/255-k)/(1-k)*100,k*100];
    var lum=(0.2126*rgb.r+0.7152*rgb.g+0.0722*rgb.b)/255;
    function shade(f){return rgbToHex(rgb.r*f,rgb.g*f,rgb.b*f);}
    function tint(f){return rgbToHex(rgb.r+(255-rgb.r)*f,rgb.g+(255-rgb.g)*f,rgb.b+(255-rgb.b)*f);}
    out.innerHTML=swatch(hex,hex,64)+
      table(['Format','Value'],[
        ['HEX','<code>'+hex+'</code>'],['RGB','<code>rgb('+rgb.r+', '+rgb.g+', '+rgb.b+')</code>'],
        ['HSL','<code>hsl('+Math.round(hsl.h)+' '+Math.round(hsl.s)+'% '+Math.round(hsl.l)+'%)</code>'],
        ['HSV / HSB','<code>'+Math.round(hsl.h)+'°, '+Math.round(hsvS)+'%, '+Math.round(hsvV)+'%</code>'],
        ['CMYK','<code>'+cmyk.map(function(v){return Math.round(v)+'%';}).join(' ')+'</code>'],
        ['Perceived lightness',Math.round(lum*100)+'% — '+(lum>0.6?'use dark text on it':'use light text on it')]])+
      '<div><b>Tints</b><br>'+[0.75,0.5,0.25].map(function(f){return swatch(tint(f));}).join('')+swatch(hex)+'</div>'+
      '<div><b>Shades</b><br>'+swatch(hex)+[0.75,0.5,0.25].map(function(f){return swatch(shade(f));}).join('')+'</div>'+
      '<code>:root { --brand: '+hex+'; --brand-rgb: '+rgb.r+' '+rgb.g+' '+rgb.b+'; }</code>';}
  live(el,run);
});

add('q2-palette-extract','🧺','Palette Extractor','Design / CSS','Paste CSS or a colour list; extract, dedupe and sort every colour into CSS variables.',function(el){
  el.innerHTML='<textarea '+TA+' rows="5">.btn { background: #7c4dff; color: #ffffff; border: 1px solid rgb(0,191,165); }\n.alert { background: hsl(14, 100%, 57%); }\n/* brand: #7C4DFF, #00bfa5, #ff9100, #263238 */</textarea>'+
  '<div class="q-row"><label class="q-label">Sort by</label><select class="q-in sort"><option value="hue">Hue</option><option value="light">Lightness</option><option value="none">Order found</option></select></div>'+
  '<div class="q-out" style="margin-top:8px"></div>';
  function run(){var s=q(el,'textarea').value,found={},order=[];
    function addHex(hex){hex=hex.toLowerCase();if(!found[hex]){found[hex]=true;order.push(hex);}}
    (s.match(/#[0-9a-f]{6}\b|#[0-9a-f]{3}\b/gi)||[]).forEach(function(h){var r=hexToRgb(h);if(r)addHex(rgbToHex(r.r,r.g,r.b));});
    var m,re=/rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)/gi;
    while((m=re.exec(s)))addHex(rgbToHex(+m[1],+m[2],+m[3]));
    re=/hsla?\(\s*([\d.]+)(?:deg)?[,\s]+([\d.]+)%[,\s]+([\d.]+)%/gi;
    while((m=re.exec(s))){var r2=hslToRgb(+m[1],+m[2],+m[3]);addHex(rgbToHex(r2.r,r2.g,r2.b));}
    var out=q(el,'.q-out');
    if(!order.length){out.textContent='⚠ No colours found. Paste CSS containing #hex, rgb() or hsl() values.';return;}
    var mode=q(el,'.sort').value,list=order.slice();
    if(mode!=='none')list.sort(function(a,b){var ra=hexToRgb(a),rb=hexToRgb(b),ha=rgbToHsl(ra.r,ra.g,ra.b),hb=rgbToHsl(rb.r,rb.g,rb.b);
      return mode==='hue'?(ha.h-hb.h)||(hb.l-ha.l):hb.l-ha.l;});
    out.innerHTML='<b>'+list.length+' unique colour(s)</b><br>'+list.map(function(h){return swatch(h);}).join('')+
      '<br><code>:root {\n'+list.map(function(h,i){return '  --colour-'+(i+1)+': '+h+';';}).join('\n')+'\n}</code>';}
  live(el,run);
});

add('q2-oklch','🌈','OKLCH Palette Generator','Design / CSS','Perceptually-even colour ramps with modern oklch() CSS and hex fallbacks.',function(el){
  el.innerHTML='<div class="q-row"><label class="q-label">Hue</label><input class="q-in hue" type="range" min="0" max="360" value="280" style="flex:1"><span class="hv"></span></div>'+
  '<div class="q-row"><label class="q-label">Chroma</label><input class="q-in chr" type="range" min="0" max="0.30" step="0.01" value="0.16" style="flex:1"><span class="cv"></span>'+
  '<label class="q-label">Steps</label><input class="q-in steps" type="number" value="9" min="3" max="15" style="width:64px"></div>'+
  '<div class="q-out" style="margin-top:8px"></div>';
  function oklchToHex(L,C,H){var a=C*Math.cos(H*Math.PI/180),b=C*Math.sin(H*Math.PI/180);
    var l=L+0.3963377774*a+0.2158037573*b,m=L-0.1055613458*a-0.0638541728*b,s=L-0.0894841775*a-1.2914855480*b;
    l=l*l*l;m=m*m*m;s=s*s*s;
    var rgb=[4.0767416621*l-3.3077115913*m+0.2309699292*s,
             -1.2684380046*l+2.6097574011*m-0.3413193965*s,
             -0.0041960863*l-0.7034186147*m+1.7076147010*s];
    var clamped=false;
    var enc=rgb.map(function(v){var g=v<=0.0031308?12.92*v:1.055*Math.pow(Math.max(v,0),1/2.4)-0.055;
      if(g<0||g>1)clamped=true;return Math.max(0,Math.min(1,g))*255;});
    return{hex:rgbToHex(enc[0],enc[1],enc[2]),clamped:clamped};}
  function run(){var hue=num(q(el,'.hue').value,280),chr=num(q(el,'.chr').value,0.16),
    steps=Math.max(3,Math.min(15,parseInt(q(el,'.steps').value,10)||9));
    q(el,'.hv').textContent=hue+'°';q(el,'.cv').textContent=chr.toFixed(2);
    var rows=[],anyClamp=false;
    for(var i=0;i<steps;i++){var L=0.95-(0.80*i/(steps-1));
      var c=oklchToHex(L,chr,hue);if(c.clamped)anyClamp=true;
      rows.push({L:L,hex:c.hex,css:'oklch('+(L*100).toFixed(0)+'% '+chr.toFixed(2)+' '+hue+')'});}
    q(el,'.q-out').innerHTML=rows.map(function(r){return swatch(r.hex,Math.round(r.L*100)+'% '+r.hex,52);}).join('')+
      '<br><code>:root {\n'+rows.map(function(r,i){return '  --brand-'+((i+1)*100)+': '+r.css+'; /* '+r.hex+' */';}).join('\n')+'\n}</code>'+
      '<br><em>Equal lightness steps in OKLCH look evenly spaced to the eye — unlike HSL.'+
      (anyClamp?' Some steps exceed the sRGB gamut; hex fallbacks are clamped (wide-gamut screens show the oklch value).':'')+'</em>';}
  live(el,run);
});

add('q2-svg-path','✒️','SVG Path Playground','Design / CSS','Edit SVG path data with live preview, path length, bounding box and command breakdown.',function(el){
  el.innerHTML='<textarea '+TA+' rows="3">M50 88 C20 60 8 42 8 28 C8 14 18 6 30 6 C40 6 48 12 50 20 C52 12 60 6 70 6 C82 6 92 14 92 28 C92 42 80 60 50 88 Z</textarea>'+
  '<div class="q-row"><button type="button" class="q-btn" data-p="heart">♥ Heart</button><button type="button" class="q-btn" data-p="star">★ Star</button>'+
  '<button type="button" class="q-btn" data-p="wave">〰 Wave</button><button type="button" class="q-btn" data-p="bolt">⚡ Bolt</button>'+
  '<label class="q-label">Stroke</label><input type="color" class="col" value="#e91e63">'+
  '<label class="q-label">Width</label><input class="q-in w" type="range" min="0" max="8" step="0.5" value="2" style="width:90px">'+
  '<label><input type="checkbox" class="fill" checked> Fill</label></div>'+
  '<div class="q-out" style="margin-top:8px;text-align:center"></div><div class="info" style="margin-top:6px"></div>';
  var PRESETS={heart:'M50 88 C20 60 8 42 8 28 C8 14 18 6 30 6 C40 6 48 12 50 20 C52 12 60 6 70 6 C82 6 92 14 92 28 C92 42 80 60 50 88 Z',
    star:'M50 5 L61 38 L96 38 L68 59 L79 92 L50 71 L21 92 L32 59 L4 38 L39 38 Z',
    wave:'M5 50 Q 20 20 35 50 T 65 50 T 95 50',
    bolt:'M55 4 L22 54 L44 54 L38 96 L78 42 L54 42 Z'};
  function run(){var d=q(el,'textarea').value.trim(),col=q(el,'.col').value,w=q(el,'.w').value,fill=q(el,'.fill').checked;
    var out=q(el,'.q-out'),info=q(el,'.info');
    out.innerHTML='<svg viewBox="0 0 100 100" width="220" height="220" style="max-width:100%;background:rgba(128,128,128,.08);border-radius:10px">'+
      '<path d="'+esc(d)+'" fill="'+(fill?col+'55':'none')+'" stroke="'+col+'" stroke-width="'+w+'" stroke-linejoin="round" stroke-linecap="round"/></svg>';
    var path=out.querySelector('path'),len='—',bbox='—';
    try{len=path.getTotalLength().toFixed(1)+' units';var b=path.getBBox();
      bbox='x '+b.x.toFixed(1)+'–'+(b.x+b.width).toFixed(1)+', y '+b.y.toFixed(1)+'–'+(b.y+b.height).toFixed(1)+' ('+b.width.toFixed(1)+'×'+b.height.toFixed(1)+')';
    }catch(e){info.innerHTML='⚠ That path data could not be parsed by the browser.';return;}
    var cmds={};(d.match(/[MLHVCSQTAZmlhvcsqtaz]/g)||[]).forEach(function(c){cmds[c.toUpperCase()]=(cmds[c.toUpperCase()]||0)+1;});
    var NAMES={M:'move',L:'line',H:'h-line',V:'v-line',C:'cubic curve',S:'smooth cubic',Q:'quadratic',T:'smooth quad',A:'arc',Z:'close'};
    info.innerHTML='Length: <b>'+len+'</b> · Bounding box: '+bbox+'<br>Commands: '+
      Object.keys(cmds).map(function(c){return c+' ×'+cmds[c]+' ('+NAMES[c]+')';}).join(' · ')+
      '<br><code>&lt;svg viewBox="0 0 100 100"&gt;&lt;path d="'+esc(d)+'" fill="'+(fill?col:'none')+'" stroke="'+col+'" stroke-width="'+w+'"/&gt;&lt;/svg&gt;</code>';}
  live(el,run);
  qa(el,'[data-p]').forEach(function(b){b.addEventListener('click',function(){q(el,'textarea').value=PRESETS[b.dataset.p];run();});});
});

add('q2-pixel-art','👾','Pixel Art Editor','Design / CSS','Paint pixel art on a grid and export it as SVG or a CSS box-shadow sprite.',function(el){
  el.innerHTML='<div class="q-row"><label class="q-label">Colour</label><input type="color" class="col" value="#7c4dff">'+
  '<label><input type="checkbox" class="erase"> Eraser</label>'+
  '<label class="q-label">Grid</label><select class="q-in size"><option>8</option><option selected>12</option><option>16</option></select>'+
  '<button type="button" class="q-btn" data-a="clear">Clear</button><button type="button" class="q-btn" data-a="fill">Fill</button>'+
  '<button type="button" class="q-btn" data-a="heart">♥ Preset</button></div>'+
  '<div class="grid" style="margin-top:8px;touch-action:none;user-select:none"></div>'+
  '<label class="q-label">Export (SVG)</label><textarea '+TA+' rows="3" data-f="svg" readonly></textarea>'+
  '<label class="q-label">Export (CSS box-shadow, 10px pixels)</label><textarea '+TA+' rows="3" data-f="css" readonly></textarea>';
  var HEART=['............','.XX......XX.','XXXX....XXXX','XXXXXXXXXXXX','XXXXXXXXXXXX','.XXXXXXXXXX.','..XXXXXXXX..','...XXXXXX...','....XXXX....','.....XX.....','............','............'];
  var size=12,cells=[];
  function blank(){cells=new Array(size*size).fill(null);}
  function draw(){var g=q(el,'.grid'),px=size<=8?34:size<=12?26:20;
    g.innerHTML='<div style="display:grid;grid-template-columns:repeat('+size+','+px+'px);gap:1px;width:max-content;max-width:100%">'+
      cells.map(function(c,i){return '<div data-i="'+i+'" style="width:'+px+'px;height:'+px+'px;border-radius:3px;cursor:pointer;background:'+(c||'rgba(128,128,128,.18)')+'"></div>';}).join('')+'</div>';
    qa(g,'[data-i]').forEach(function(cell){
      function paint(){var i=Number(cell.dataset.i);
        cells[i]=q(el,'.erase').checked?null:q(el,'.col').value;
        cell.style.background=cells[i]||'rgba(128,128,128,.18)';exportArt();}
      cell.addEventListener('pointerdown',function(e){e.preventDefault();paint();});
      cell.addEventListener('pointerenter',function(e){if(e.buttons&1)paint();});});
    exportArt();}
  function exportArt(){var rects='',shadows=[];
    cells.forEach(function(c,i){if(!c)return;var x=i%size,y=Math.floor(i/size);
      rects+='<rect x="'+x+'" y="'+y+'" width="1" height="1" fill="'+c+'"/>';
      shadows.push((x*10)+'px '+(y*10)+'px 0 0 '+c);});
    q(el,'[data-f=svg]').value='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+size+' '+size+'" shape-rendering="crispEdges">'+rects+'</svg>';
    q(el,'[data-f=css]').value=shadows.length?'.pixel-art { width:10px; height:10px; box-shadow: '+shadows.join(', ')+'; }':'/* paint something first */';}
  function preset(){size=12;q(el,'.size').value='12';blank();
    HEART.forEach(function(row,y){row.split('').forEach(function(ch,x){if(ch==='X')cells[y*size+x]='#e91e63';});});draw();}
  q(el,'.size').addEventListener('change',function(){size=Number(q(el,'.size').value);blank();draw();});
  qa(el,'[data-a]').forEach(function(b){b.addEventListener('click',function(){
    if(b.dataset.a==='clear'){blank();draw();}
    else if(b.dataset.a==='fill'){cells=cells.map(function(){return q(el,'.col').value;});draw();}
    else preset();});});
  preset();
});

add('q2-specificity','⚖️','CSS Specificity Calculator','Design / CSS','Compare two selectors: IDs, classes and elements, including :is/:not/:where rules.',function(el){
  el.innerHTML='<label class="q-label">Selector A</label><input class="q-in a" style="width:100%;box-sizing:border-box" value="#nav .item:hover">'+
  '<label class="q-label">Selector B</label><input class="q-in b" style="width:100%;box-sizing:border-box" value="ul.menu li.item.active a">'+
  '<div '+OUT+'></div>';
  function splitTop(s){var parts=[],depth=0,cur='';
    for(var i=0;i<s.length;i++){var c=s[i];
      if(c==='('||c==='[')depth++;if(c===')'||c===']')depth--;
      if(c===','&&!depth){parts.push(cur);cur='';}else cur+=c;}
    parts.push(cur);return parts;}
  function spec(sel){var a=0,b=0,c=0,s=sel.trim(),i=0;
    while(i<s.length){var ch=s[i];
      if(ch==='#'){a++;i++;while(i<s.length&&/[\w-]/.test(s[i]))i++;}
      else if(ch==='.'){b++;i++;while(i<s.length&&/[\w-]/.test(s[i]))i++;}
      else if(ch==='['){b++;while(i<s.length&&s[i]!==']')i++;i++;}
      else if(ch===':'){var pseudoEl=s[i+1]===':';i+=pseudoEl?2:1;var name='';
        while(i<s.length&&/[\w-]/.test(s[i]))name+=s[i++];
        name=name.toLowerCase();
        if(s[i]==='('){var depth=1,j=i+1;while(j<s.length&&depth){if(s[j]==='(')depth++;else if(s[j]===')')depth--;j++;}
          var inner=s.slice(i+1,j-1);i=j;
          if(name==='where'){/* zero specificity */}
          else if(['is','not','has','matches'].indexOf(name)>=0){
            var best=splitTop(inner).map(spec).sort(function(x,y){return cmpSpec(y,x);})[0]||[0,0,0];
            a+=best[0];b+=best[1];c+=best[2];}
          else if(name.indexOf('nth')===0){b++;
            var of=/\bof\s+(.+)$/.exec(inner);
            if(of){var best2=splitTop(of[1]).map(spec).sort(function(x,y){return cmpSpec(y,x);})[0]||[0,0,0];
              a+=best2[0];b+=best2[1];c+=best2[2];}}
          else b++;}
        else if(pseudoEl||['before','after','first-line','first-letter','selection','marker','placeholder'].indexOf(name)>=0)c++;
        else b++;}
      else if(/[a-zA-Z]/.test(ch)){c++;while(i<s.length&&/[\w-]/.test(s[i]))i++;}
      else i++;}
    return[a,b,c];}
  function cmpSpec(x,y){for(var i=0;i<3;i++)if(x[i]!==y[i])return x[i]-y[i];return 0;}
  function bestOf(sel){return splitTop(sel).map(function(p){return{sel:p.trim(),sp:spec(p)};})
    .sort(function(x,y){return cmpSpec(y.sp,x.sp);})[0];}
  function run(){var A=bestOf(q(el,'.a').value||'*'),B=bestOf(q(el,'.b').value||'*'),out=q(el,'.q-out');
    function line(label,r){return label+' <code>'+esc(r.sel)+'</code> → <b>('+r.sp.join(', ')+')</b> — '+
      r.sp[0]+' ID, '+r.sp[1]+' class/attr/pseudo-class, '+r.sp[2]+' element/pseudo-element';}
    var cmp=cmpSpec(A.sp,B.sp);
    out.innerHTML=line('A:',A)+'<br>'+line('B:',B)+'<br><br>'+
      (cmp===0?'🤝 <b>Tie</b> — the rule that appears later in the stylesheet wins.':
       '🏆 <b>Selector '+(cmp>0?'A':'B')+' wins</b>, regardless of source order.')+
      '<br><em>Inline styles beat all selectors; !important beats inline styles. :where() adds zero; :is()/:not()/:has() take their most specific argument.</em>';}
  live(el,run);
});

add('q2-keyframes','🎞','Keyframes Builder','Design / CSS','Build a CSS @keyframes animation with a live preview and copy-ready CSS.',function(el){
  el.innerHTML='<div class="q-row"><label class="q-label">Name</label><input class="q-in name" value="fade-up" style="width:120px">'+
  '<label class="q-label">Duration s</label><input class="q-in dur" type="number" value="1.2" step="0.1" min="0.1" style="width:80px">'+
  '<label class="q-label">Timing</label><select class="q-in tim"><option>ease</option><option>ease-in-out</option><option>ease-out</option><option>linear</option><option>cubic-bezier(.34,1.56,.64,1)</option></select>'+
  '<label class="q-label">Repeat</label><select class="q-in rep"><option value="infinite">Infinite</option><option value="1">Once</option><option value="3">3 times</option></select></div>'+
  '<div class="q-row"><label class="q-label">From opacity</label><input class="q-in fo" type="range" min="0" max="1" step="0.05" value="0" style="flex:1">'+
  '<label class="q-label">Move Y px</label><input class="q-in fy" type="range" min="-80" max="80" value="24" style="flex:1"></div>'+
  '<div class="q-row"><label class="q-label">From scale</label><input class="q-in fs" type="range" min="0.5" max="1.5" step="0.05" value="0.95" style="flex:1">'+
  '<label class="q-label">Rotate °</label><input class="q-in fr" type="range" min="-180" max="180" value="0" style="flex:1"></div>'+
  '<div style="text-align:center;padding:18px;border:1px dashed rgba(128,128,128,.6);border-radius:8px;margin-top:8px;overflow:hidden"><span class="box" style="display:inline-block;background:#7c4dff;color:#fff;padding:14px 22px;border-radius:10px;font-weight:700">Preview</span></div>'+
  '<div '+OUT+'></div><style class="kf"></style>';
  function run(){var name=(q(el,'.name').value||'anim').replace(/[^\w-]/g,'-'),
    dur=Math.max(0.1,num(q(el,'.dur').value,1)),tim=q(el,'.tim').value,rep=q(el,'.rep').value,
    fo=num(q(el,'.fo').value,0),fy=num(q(el,'.fy').value,0),fs=num(q(el,'.fs').value,1),fr=num(q(el,'.fr').value,0);
    var from='opacity: '+fo+'; transform: translateY('+fy+'px) scale('+fs+') rotate('+fr+'deg);';
    var css='@keyframes '+name+' {\n  from { '+from+' }\n  to { opacity: 1; transform: translateY(0) scale(1) rotate(0deg); }\n}\n'+
      '.animate-'+name+' {\n  animation: '+name+' '+dur+'s '+tim+' '+(rep==='infinite'?'infinite alternate':rep+' both')+';\n}';
    q(el,'.kf').textContent=css.replace('.animate-'+name,'.q2-kf-preview');
    var box=q(el,'.box');box.classList.remove('q2-kf-preview');void box.offsetWidth;box.classList.add('q2-kf-preview');
    q(el,'.q-out').textContent=css+
      '\n\nTip: respect prefers-reduced-motion — disable non-essential animation for users who ask for it.';}
  live(el,run);
});

add('q2-identicon','👤','Identicon Matrix Art','Design / CSS','Turn any text into a symmetric identicon-style avatar (hash art, not a QR code).',function(el){
  el.innerHTML='<div class="q-row"><label class="q-label">Text / username</label><input class="q-in txt" style="flex:1" value="ada-lovelace">'+
  '<label class="q-label">Grid</label><select class="q-in grid"><option>5</option><option selected>7</option><option>9</option></select></div>'+
  '<div class="q-out" style="margin-top:8px;text-align:center"></div>'+
  '<label class="q-label">SVG code</label><textarea '+TA+' rows="3" readonly></textarea>';
  function hash32(s){var h=0x811c9dc5;for(var i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,0x01000193);}
    return h>>>0;}
  function run(){var s=q(el,'.txt').value||'nexus',n=Number(q(el,'.grid').value),seed=hash32(s);
    var state=seed||1;function next(){state^=state<<13;state^=state>>>17;state^=state<<5;return (state>>>0)/4294967296;}
    var hue=seed%360,fg=hslToRgb(hue,65,45),fgHex=rgbToHex(fg.r,fg.g,fg.b);
    var bgC=hslToRgb(hue,60,92),bgHex=rgbToHex(bgC.r,bgC.g,bgC.b);
    var half=Math.ceil(n/2),rects='';
    for(var y=0;y<n;y++)for(var x=0;x<half;x++){if(next()>0.5){
      rects+='<rect x="'+x+'" y="'+y+'" width="1" height="1"/>';
      if(x!==n-1-x)rects+='<rect x="'+(n-1-x)+'" y="'+y+'" width="1" height="1"/>';}}
    var svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+n+' '+n+'"><rect width="'+n+'" height="'+n+'" fill="'+bgHex+'"/><g fill="'+fgHex+'">'+rects+'</g></svg>';
    q(el,'.q-out').innerHTML='<span style="display:inline-block;width:168px;height:168px;border-radius:16px;overflow:hidden">'+
      svg.replace('<svg ','<svg width="168" height="168" ')+'</span><br><b>'+esc(s)+'</b> · hash <code>'+seed.toString(16).padStart(8,'0')+'</code> · '+fgHex+
      '<br><em>Same text always makes the same avatar. This is decorative hash art — it does not encode data like a QR code.</em>';
    q(el,'textarea').value=svg;}
  live(el,run);
});

/* ================= ENCODING ================= */

add('q2-base58-85','🧬','Base58 & Base85 Studio','Encoding','Encode/decode Bitcoin-style Base58 and Ascii85 — the cousins of Base64.',function(el){
  el.innerHTML='<div class="q-row"><label class="q-label">Encoding</label><select class="q-in enc"><option value="58">Base58 (Bitcoin)</option><option value="85">Base85 (Ascii85)</option></select>'+
  '<label class="q-label">Mode</label><select class="q-in mode"><option value="enc">Encode</option><option value="dec">Decode</option></select></div>'+
  '<textarea '+TA+' rows="3">Hello Nexus!</textarea><div '+OUT+'></div>';
  var A58='123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
  function enc58(bytes){var zeros=0;while(zeros<bytes.length&&bytes[zeros]===0)zeros++;
    var n=0n;bytes.forEach(function(b){n=(n<<8n)+BigInt(b);});
    var s='';while(n>0n){s=A58[Number(n%58n)]+s;n/=58n;}
    return '1'.repeat(zeros)+(s||'');}
  function dec58(str){var zeros=0;while(zeros<str.length&&str[zeros]==='1')zeros++;
    var n=0n;for(var i=0;i<str.length;i++){var idx=A58.indexOf(str[i]);
      if(idx<0)throw new Error('Character “'+str[i]+'” is not in the Base58 alphabet (note: 0, O, I, l are excluded).');
      n=n*58n+BigInt(idx);}
    var bytes=[];while(n>0n){bytes.unshift(Number(n&255n));n>>=8n;}
    return new Uint8Array(new Array(zeros).fill(0).concat(bytes));}
  function enc85(bytes){var s='';
    for(var i=0;i<bytes.length;i+=4){var chunk=bytes.subarray(i,i+4);
      if(chunk.length===4&&chunk.every(function(b){return b===0;})){s+='z';continue;}
      var val=0;for(var j=0;j<4;j++)val=val*256+(chunk[j]||0);
      var chars='';for(var k=0;k<5;k++){chars=String.fromCharCode(33+(val%85))+chars;val=Math.floor(val/85);}
      s+=chars.slice(0,chunk.length+1);}
    return s;}
  function dec85(str){str=str.replace(/\s+/g,'').replace(/^<~/,'').replace(/~>$/,'');
    var out=[],group=[];
    function flush(group,pad){var val=0;group.forEach(function(c){val=val*85+c;});
      if(val>4294967295)throw new Error('Ascii85 group value overflow — input is corrupt.');
      var bytes=[(val>>>24)&255,(val>>>16)&255,(val>>>8)&255,val&255];
      out.push.apply(out,bytes.slice(0,pad?group.length-1:4));}
    for(var i=0;i<str.length;i++){var c=str[i];
      if(c==='z'){if(group.length)throw new Error('“z” is only valid between groups.');
        out.push(0,0,0,0);continue;}
      var code=c.charCodeAt(0)-33;
      if(code<0||code>84)throw new Error('Character “'+c+'” is outside the Ascii85 range (! to u).');
      group.push(code);if(group.length===5){flush(group,false);group=[];}}
    if(group.length===1)throw new Error('Truncated Ascii85 group at the end.');
    if(group.length>1){while(group.length<5)group.push(84);flush(group,true);}
    return new Uint8Array(out);}
  function run(){var out=q(el,'.q-out'),enc=q(el,'.enc').value,mode=q(el,'.mode').value,input=q(el,'textarea').value;
    try{if(mode==='enc'){var bytes=bytesOf(input);
        out.textContent=(enc==='58'?enc58(bytes):enc85(bytes))+
          '\n\n'+bytes.length+' bytes in · '+(enc==='58'?'Base58 has no padding and avoids look-alike characters.':'Ascii85 packs 4 bytes into 5 characters (25% overhead vs 33% for Base64).');}
      else{var decoded=enc==='58'?dec58(input.trim()):dec85(input);
        var text;try{text=new TextDecoder('utf-8',{fatal:true}).decode(decoded);}
        catch(e){text='(not valid UTF-8 text) hex: '+hexOf(decoded);}
        out.textContent=text+'\n\n'+decoded.length+' bytes out.';}
    }catch(e){out.textContent='⚠ '+e.message;}}
  live(el,run);
});

add('q2-hex-dump','🔢','Hex Dump Viewer','Encoding','Classic offset / hex / ASCII dump of any text, like xxd or hexdump.',function(el){
  el.innerHTML='<textarea '+TA+' rows="3">Hello, Nexus! Binary data hides in plain sight.</textarea>'+
  '<div class="q-row"><label class="q-label">Bytes per row</label><select class="q-in per"><option>8</option><option selected>16</option><option>32</option></select>'+
  '<label><input type="checkbox" class="upper"> Uppercase hex</label></div>'+
  '<div class="q-out" style="white-space:pre;overflow:auto;margin-top:8px;font-family:monospace;font-size:.88em"></div>';
  function run(){var bytes=bytesOf(q(el,'textarea').value),per=Number(q(el,'.per').value),upper=q(el,'.upper').checked,lines=[];
    for(var i=0;i<bytes.length;i+=per){var chunk=Array.prototype.slice.call(bytes.subarray(i,i+per));
      var hex=chunk.map(function(b){var h=b.toString(16).padStart(2,'0');return upper?h.toUpperCase():h;});
      var grouped=[];for(var j=0;j<hex.length;j+=2)grouped.push(hex.slice(j,j+2).join(' '));
      var hexPart=grouped.join('  ').padEnd(per*3+Math.ceil(per/2));
      var ascii=chunk.map(function(b){return b>=32&&b<127?String.fromCharCode(b):'·';}).join('');
      lines.push(i.toString(16).padStart(8,'0')+'  '+hexPart+' |'+ascii+'|');}
    q(el,'.q-out').textContent=(lines.join('\n')||'(empty)')+'\n\n'+bytes.length+' bytes total (UTF-8).';}
  live(el,run);
});

add('q2-unicode','🔣','Unicode Inspector','Encoding','Inspect every character: code point, category, UTF-8 bytes and grapheme count.',function(el){
  el.innerHTML='<textarea '+TA+' rows="2">Café 👩‍💻 🇬🇧 é vs é — Ω≈ç√</textarea>'+
  '<div class="q-out" style="margin-top:8px"></div>';
  function category(ch){var tests=[[/\p{L}/u,'Letter'],[/\p{N}/u,'Number'],[/\p{P}/u,'Punctuation'],[/\p{S}/u,'Symbol'],
    [/\p{M}/u,'Mark / accent'],[/\p{Z}/u,'Separator'],[/\p{C}/u,'Control / format']];
    for(var i=0;i<tests.length;i++)if(tests[i][0].test(ch))return tests[i][1];return 'Other';}
  function run(){var s=q(el,'textarea').value,out=q(el,'.q-out');
    var points=Array.from(s),graphemes=points.length;
    try{graphemes=Array.from(new Intl.Segmenter(undefined,{granularity:'grapheme'}).segment(s)).length;}catch(e){}
    var shown=points.slice(0,60);
    out.innerHTML='<b>'+graphemes+' grapheme(s) · '+points.length+' code point(s) · '+s.length+' UTF-16 unit(s) · '+bytesOf(s).length+' UTF-8 byte(s)</b>'+
      table(['Char','Code point','Category','UTF-8 bytes'],shown.map(function(ch){
        var cp=ch.codePointAt(0);
        return['<span style="font-size:1.15em">'+esc(ch===' '?'␣':ch)+'</span>',
          'U+'+cp.toString(16).toUpperCase().padStart(4,'0'),category(ch),
          hexOf(bytesOf(ch)).replace(/(..)/g,'$1 ').trim()];}))+
      (points.length>60?'<em>Showing first 60 of '+points.length+' code points.</em>':'')+
      '<br><em>Emoji sequences (flags, ZWJ families) are several code points but one grapheme — that is why .length lies.</em>';}
  live(el,run);
});

add('q2-data-uri','🔗','Data URI Maker','Encoding','Turn text, HTML, JSON or SVG into a data: URI with a live preview and size report.',function(el){
  el.innerHTML='<div class="q-row"><label class="q-label">Type</label><select class="q-in typ"><option value="image/svg+xml" selected>SVG image</option><option value="text/html">HTML</option><option value="text/plain">Plain text</option><option value="application/json">JSON</option><option value="text/css">CSS</option></select>'+
  '<label class="q-label">Encoding</label><select class="q-in enc"><option value="url">URL-encoded</option><option value="b64">Base64</option></select></div>'+
  '<textarea '+TA+' rows="4"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="42" fill="#7c4dff"/><text x="50" y="58" font-size="28" text-anchor="middle" fill="#fff">N</text></svg></textarea>'+
  '<div class="prev" style="margin-top:8px"></div><div '+OUT+'></div>';
  function run(){var typ=q(el,'.typ').value,enc=q(el,'.enc').value,content=q(el,'textarea').value;
    var uri='data:'+typ+';charset=utf-8'+(enc==='b64'?';base64,'+b64(bytesOf(content)):','+encodeURIComponent(content));
    var prev=q(el,'.prev');
    if(typ==='image/svg+xml')prev.innerHTML='<img alt="SVG preview" style="width:110px;height:110px;border:1px solid rgba(128,128,128,.4);border-radius:10px" src="'+esc(uri)+'">';
    else if(typ==='text/html')prev.innerHTML='<iframe sandbox="" title="HTML preview" style="width:100%;height:130px;border:1px solid rgba(128,128,128,.4);border-radius:10px" srcdoc="'+esc(content)+'"></iframe>';
    else prev.innerHTML='';
    q(el,'.q-out').textContent=uri+'\n\n'+uri.length+' characters for '+bytesOf(content).length+' bytes of content ('+
      (enc==='b64'?'Base64 adds ~33%':'URL-encoding keeps readable text compact')+'). Handy for tiny assets; large files belong in real files.';}
  live(el,run);
});

add('q2-string-escape','🧵','String Escape Studio','Encoding','Escape or unescape strings for JavaScript, JSON, RegExp and SQL.',function(el){
  el.innerHTML='<div class="q-row"><label class="q-label">Format</label><select class="q-in fmt"><option value="js">JavaScript string</option><option value="json">JSON string</option><option value="regex">RegExp literal</option><option value="sql">SQL string</option></select>'+
  '<label class="q-label">Mode</label><select class="q-in mode"><option value="esc">Escape</option><option value="unesc">Unescape</option></select></div>'+
  '<textarea '+TA+' rows="3">It\'s a "test" — line one\nline two, tab\there, price $5.00 (50% off!)</textarea>'+
  '<div '+OUT+'></div>';
  function escJS(s){return s.replace(/\\/g,'\\\\').replace(/'/g,"\\'").replace(/"/g,'\\"')
    .replace(/\n/g,'\\n').replace(/\r/g,'\\r').replace(/\t/g,'\\t').replace(/\0/g,'\\0');}
  function unescJS(s){return s.replace(/\\(x[0-9a-fA-F]{2}|u\{[0-9a-fA-F]+\}|u[0-9a-fA-F]{4}|.)/g,function(m,g){
    if(g[0]==='x')return String.fromCharCode(parseInt(g.slice(1),16));
    if(g[0]==='u'&&g[1]==='{')return String.fromCodePoint(parseInt(g.slice(2,-1),16));
    if(g[0]==='u')return String.fromCharCode(parseInt(g.slice(1),16));
    return{n:'\n',t:'\t',r:'\r',b:'\b',f:'\f',v:'\v',0:'\0'}[g]||g;});}
  function run(){var fmt=q(el,'.fmt').value,mode=q(el,'.mode').value,s=q(el,'textarea').value,out=q(el,'.q-out'),result,note='';
    try{
      if(fmt==='js'){result=mode==='esc'?"'"+escJS(s)+"'":unescJS(s.replace(/^['"`]|['"`]$/g,''));}
      else if(fmt==='json'){result=mode==='esc'?JSON.stringify(s):JSON.parse(s.trim()[0]==='"'?s.trim():JSON.stringify(s));
        if(mode==='unesc'&&s.trim()[0]!=='"')result=unescJS(s);}
      else if(fmt==='regex'){result=mode==='esc'?s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'):s.replace(/\\([.*+?^${}()|[\]\\\/])/g,'$1');
        note='Use with new RegExp(...) or between /…/ slashes.';}
      else{result=mode==='esc'?"'"+s.replace(/'/g,"''")+"'":s.replace(/^'|'$/g,'').replace(/''/g,"'");
        note='Standard SQL doubles single quotes. Prefer parameterised queries over escaping by hand.';}
      out.textContent=result+(note?'\n\n'+note:'');
    }catch(e){out.textContent='⚠ Could not parse that as a '+fmt.toUpperCase()+' string: '+e.message;}}
  live(el,run);
});

add('q2-url-codec','🌍','URL Encode/Decode Studio','Encoding','Percent-encode or decode URLs, components and form data, line by line if needed.',function(el){
  el.innerHTML='<div class="q-row"><label class="q-label">Mode</label><select class="q-in mode"><option value="enc">Encode</option><option value="dec">Decode</option></select>'+
  '<label class="q-label">Scope</label><select class="q-in scope"><option value="component">Component (query value)</option><option value="full">Full URL</option><option value="form">Form data (+ for space)</option></select>'+
  '<label><input type="checkbox" class="perline" checked> Per line</label></div>'+
  '<textarea '+TA+' rows="3">search term: café & croissants?\nuser@example.com</textarea>'+
  '<div '+OUT+'></div>';
  function convert(s,mode,scope){
    if(mode==='enc'){if(scope==='full')return encodeURI(s);
      var e=encodeURIComponent(s);return scope==='form'?e.replace(/%20/g,'+'):e;}
    var d=scope==='form'?s.replace(/\+/g,' '):s;
    return scope==='full'?decodeURI(d):decodeURIComponent(d);}
  function run(){var mode=q(el,'.mode').value,scope=q(el,'.scope').value,s=q(el,'textarea').value,out=q(el,'.q-out');
    try{var result=q(el,'.perline').checked?s.split('\n').map(function(l){return convert(l,mode,scope);}).join('\n'):convert(s,mode,scope);
      out.textContent=result+'\n\n'+(scope==='component'?'Component encoding escapes &, =, ? and / — safe inside a query value.':
        scope==='full'?'Full-URL encoding keeps : / ? & = intact — for whole addresses, not values.':
        'Form encoding is what browsers send from HTML forms (application/x-www-form-urlencoded).');
    }catch(e){out.textContent='⚠ Malformed percent-encoding: '+e.message+' — look for a stray % not followed by two hex digits.';}}
  live(el,run);
});

add('q2-number-base','🔟','Number Base Converter','Encoding','Convert integers between any bases 2–36 with big-integer precision.',function(el){
  el.innerHTML='<div class="q-row"><label class="q-label">Value</label><input class="q-in val" style="flex:1" value="255">'+
  '<label class="q-label">From base</label><input class="q-in from" type="number" value="10" min="2" max="36" style="width:70px">'+
  '<label class="q-label">To base</label><input class="q-in to" type="number" value="16" min="2" max="36" style="width:70px"></div>'+
  '<div class="q-out" style="margin-top:8px"></div>';
  var DIGITS='0123456789abcdefghijklmnopqrstuvwxyz';
  function parseBig(s,base){s=s.trim().toLowerCase().replace(/_/g,'');
    var neg=s[0]==='-';if(neg||s[0]==='+')s=s.slice(1);
    if(base===16&&s.indexOf('0x')===0)s=s.slice(2);
    if(base===2&&s.indexOf('0b')===0)s=s.slice(2);
    if(base===8&&s.indexOf('0o')===0)s=s.slice(2);
    if(!s)throw new Error('Enter a value.');
    var n=0n;for(var i=0;i<s.length;i++){var d=DIGITS.indexOf(s[i]);
      if(d<0||d>=base)throw new Error('Digit “'+s[i]+'” is not valid in base '+base+'.');
      n=n*BigInt(base)+BigInt(d);}
    return neg?-n:n;}
  function toBase(n,base){if(n===0n)return '0';var neg=n<0n;if(neg)n=-n;var s='';
    while(n>0n){s=DIGITS[Number(n%BigInt(base))]+s;n/=BigInt(base);}
    return (neg?'-':'')+s;}
  function run(){var out=q(el,'.q-out'),from=Math.max(2,Math.min(36,parseInt(q(el,'.from').value,10)||10)),
    to=Math.max(2,Math.min(36,parseInt(q(el,'.to').value,10)||16));
    try{var n=parseBig(q(el,'.val').value,from);
      var bin=toBase(n<0n?-n:n,2);
      out.innerHTML='<b style="font-size:1.25em">'+esc(toBase(n,to))+'</b> <span>(base '+to+')</span>'+
        table(['Base','Value'],[[2,toBase(n,2)],[8,toBase(n,8)],[10,toBase(n,10)],[16,toBase(n,16).toUpperCase()],[36,toBase(n,36)]]
          .map(function(r){return[r[0],'<code style="word-break:break-all">'+esc(r[1])+'</code>'];}))+
        'Magnitude needs <b>'+bin.length+' bits</b>. Underscores in the input are ignored (1_000_000 works).';
    }catch(e){out.textContent='⚠ '+e.message;}}
  live(el,run);
});

/* ================= SECURITY ================= */

add('q2-jwt','🔑','JWT Decoder','Security','Decode a JSON Web Token header and payload and check its expiry. Decode only — never trust without verifying the signature.',function(el){
  el.innerHTML='<textarea '+TA+' rows="4">eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkFkYSBMb3ZlbGFjZSIsImFkbWluIjp0cnVlLCJpYXQiOjE1MTYyMzkwMjIsImV4cCI6NDEwMjQ0NDgwMH0.demo-signature-not-verified</textarea>'+
  '<div '+OUT+'></div>';
  function decodePart(p){p=p.replace(/-/g,'+').replace(/_/g,'/');
    while(p.length%4)p+='=';
    var bin=atob(p),bytes=new Uint8Array(bin.length);
    for(var i=0;i<bin.length;i++)bytes[i]=bin.charCodeAt(i);
    return JSON.parse(new TextDecoder().decode(bytes));}
  function run(){var out=q(el,'.q-out'),tok=q(el,'textarea').value.trim(),parts=tok.split('.');
    if(parts.length!==3){out.textContent='⚠ A JWT has 3 dot-separated parts: header.payload.signature. Found '+parts.length+'.';return;}
    var header,payload;
    try{header=decodePart(parts[0]);payload=decodePart(parts[1]);}
    catch(e){out.textContent='⚠ Could not decode: '+e.message+' — parts must be base64url-encoded JSON.';return;}
    var now=Math.floor(Date.now()/1000),notes=[];
    if(header.alg==='none')notes.push('🚨 alg "none" — unsigned tokens must never be accepted by a server.');
    if(payload.exp){var d=new Date(payload.exp*1000);
      notes.push(payload.exp>now?'✅ Not expired — expires '+d.toLocaleString()+' (in '+fmt((payload.exp-now)/86400,1)+' days).'
        :'❌ EXPIRED on '+d.toLocaleString()+'.');}
    else notes.push('⚠️ No exp claim — this token never expires.');
    if(payload.nbf&&payload.nbf>now)notes.push('⏳ Not valid before '+new Date(payload.nbf*1000).toLocaleString()+'.');
    if(payload.iat)notes.push('Issued at '+new Date(payload.iat*1000).toLocaleString()+'.');
    ['iss','aud','sub'].forEach(function(k){if(payload[k])notes.push(k+': '+payload[k]);});
    out.innerHTML='<b>Header</b>\n'+esc(JSON.stringify(header,null,2))+'\n<b>Payload</b>\n'+esc(JSON.stringify(payload,null,2))+
      '\n<b>Signature</b>: '+parts[2].length+' chars (not verified here)\n\n'+notes.map(esc).join('\n')+
      '\n\n<em>Anyone can read a JWT payload — never put secrets in it. Only the signature check on the server makes it trustworthy. Do not paste real production tokens into random websites; this tool runs locally in your browser.</em>';}
  live(el,run);
});

add('q2-password-gen','🔐','Password Generator','Security','Cryptographically-random passwords with length, character sets and entropy estimate.',function(el){
  el.innerHTML='<div class="q-row"><label class="q-label">Length</label><input class="q-in len" type="range" min="8" max="64" value="20" style="flex:1"><span class="lv"></span>'+
  '<label class="q-label">Count</label><input class="q-in cnt" type="number" value="5" min="1" max="20" style="width:64px"></div>'+
  '<div class="q-row"><label><input type="checkbox" class="lower" checked> a-z</label><label><input type="checkbox" class="upper" checked> A-Z</label>'+
  '<label><input type="checkbox" class="digits" checked> 0-9</label><label><input type="checkbox" class="syms" checked> Symbols</label>'+
  '<label><input type="checkbox" class="amb" checked> Exclude look-alikes (l, 1, O, 0)</label>'+
  '<button type="button" class="q-btn gen">↻ Generate</button></div>'+
  '<div '+OUT+'></div>';
  function run(){var len=Number(q(el,'.len').value),cnt=Math.max(1,Math.min(20,parseInt(q(el,'.cnt').value,10)||5));
    q(el,'.lv').textContent=len;
    var amb=q(el,'.amb').checked,sets=[];
    if(q(el,'.lower').checked)sets.push('abcdefghjkmnpqrstuvwxyz'+(amb?'':'il'));
    if(q(el,'.upper').checked)sets.push('ABCDEFGHJKMNPQRSTUVWXYZ'+(amb?'':'IL'));
    if(q(el,'.digits').checked)sets.push('23456789'+(amb?'':'01'));
    if(q(el,'.syms').checked)sets.push('!@#$%^&*()-_=+[]{}<>?');
    var out=q(el,'.q-out');
    if(!sets.length){out.textContent='⚠ Tick at least one character set.';return;}
    var all=sets.join(''),passwords=[];
    for(var p=0;p<cnt;p++){var chars=sets.map(function(s){return s[rnd(s.length)];});
      while(chars.length<len)chars.push(all[rnd(all.length)]);
      for(var i=chars.length-1;i>0;i--){var j=rnd(i+1),t=chars[i];chars[i]=chars[j];chars[j]=t;}
      passwords.push(chars.slice(0,len).join(''));}
    var entropy=len*Math.log2(all.length);
    var label=entropy>=100?'excellent':entropy>=80?'strong':entropy>=60?'good':entropy>=40?'weak':'very weak';
    out.innerHTML=passwords.map(function(p){return '<code style="font-size:1.05em;word-break:break-all">'+esc(p)+'</code>';}).join('<br>')+
      '<br><br>Entropy ≈ <b>'+Math.round(entropy)+' bits</b> ('+label+') from a '+all.length+'-character alphabet.'+
      '<br><em>Generated with crypto.getRandomValues on this device; nothing is stored. Use a password manager and a unique password per site.</em>';}
  live(el,run);q(el,'.gen').addEventListener('click',run);
});

add('q2-passphrase','🗝️','Passphrase Generator','Security','Memorable multi-word passphrases (diceware-style) with honest entropy maths.',function(el){
  el.innerHTML='<div class="q-row"><label class="q-label">Words</label><input class="q-in words" type="range" min="3" max="10" value="5" style="flex:1"><span class="wv"></span>'+
  '<label class="q-label">Separator</label><select class="q-in sep"><option value="-">hyphen -</option><option value=" ">space</option><option value="_">underscore _</option><option value=".">dot .</option></select></div>'+
  '<div class="q-row"><label><input type="checkbox" class="cap" checked> Capitalise</label>'+
  '<label><input type="checkbox" class="digit" checked> Add a number</label>'+
  '<label class="q-label">Count</label><input class="q-in cnt" type="number" value="4" min="1" max="10" style="width:64px">'+
  '<button type="button" class="q-btn gen">↻ Generate</button></div>'+
  '<div '+OUT+'></div>';
  var WORDS=('apple river stone cloud ember forest harbor island jungle kite lemon meadow night ocean piano quartz rocket saddle timber umbrella valley walnut yellow zephyr anchor beacon cinder dolphin engine falcon garden hammer inkwell jacket kernel lantern magnet nectar orchard pebble quiver raven saffron tundra urban velvet willow xenon yarn zenith atlas birch cobalt delta echo fjord glacier hazel ivory juniper kestrel lagoon marble nutmeg onyx prairie quill ridge summit topaz ursula violet wander yonder zinc amber breeze canyon desert elm flint grove heron indigo jasper kelp linden mesa north opal pine quest reed solar thistle umber vine wren yew zinnia alder basalt cedar dune elder fern garnet heath iris jade krill lark maple northstar otter pearl quince rowan sorrel talon umbra vervain wisp yarrow zircon acorn bramble clover damson elderberry fennel gentian hemlock iriswood jonquil knapweed lavender madder nettle orris poppy quaking rue sorrelwood tansy ursine vetch woodruff yarrowroot zephyrine').split(' ');
  function run(){var n=Number(q(el,'.words').value),sep=q(el,'.sep').value,
    cnt=Math.max(1,Math.min(10,parseInt(q(el,'.cnt').value,10)||4));
    q(el,'.wv').textContent=n;
    var phrases=[];
    for(var p=0;p<cnt;p++){var ws=[];
      for(var i=0;i<n;i++){var w=pick(WORDS);if(q(el,'.cap').checked)w=w[0].toUpperCase()+w.slice(1);ws.push(w);}
      var phrase=ws.join(sep);
      if(q(el,'.digit').checked)phrase+=sep+rnd(100);
      phrases.push(phrase);}
    var entropy=n*Math.log2(WORDS.length)+(q(el,'.digit').checked?Math.log2(100):0);
    q(el,'.q-out').innerHTML=phrases.map(function(p){return '<code style="font-size:1.05em">'+esc(p)+'</code>';}).join('<br>')+
      '<br><br>Word list: '+WORDS.length+' words · entropy ≈ <b>'+Math.round(entropy)+' bits</b>.'+
      '<br><em>Length beats complexity: 5 random words resist guessing far better than P@ssw0rd! Never reuse a passphrase across sites.</em>';}
  live(el,run);q(el,'.gen').addEventListener('click',run);
});

add('q2-pkce','🛡️','PKCE & OAuth Helper','Security','Generate a PKCE code verifier/challenge pair and build a safe authorization URL.',function(el){
  el.innerHTML='<div class="q-row"><label class="q-label">Auth endpoint</label><input class="q-in ep" style="flex:1" value="https://accounts.example.com/authorize"></div>'+
  '<div class="q-row"><label class="q-label">Client ID</label><input class="q-in cid" style="flex:1" value="my-app-client-id">'+
  '<label class="q-label">Redirect URI</label><input class="q-in redir" style="flex:1" value="https://myapp.example.com/callback"></div>'+
  '<div class="q-row"><label class="q-label">Scope</label><input class="q-in scope" style="flex:1" value="openid profile email">'+
  '<button type="button" class="q-btn gen">↻ New verifier + state</button></div>'+
  '<div '+OUT+'></div>';
  var verifier='',state='';
  function randomString(len){var chars='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-._~',s='';
    for(var i=0;i<len;i++)s+=chars[rnd(chars.length)];return s;}
  function refresh(){verifier=randomString(64);state=randomString(24);run();}
  function run(){var out=q(el,'.q-out');
    if(!window.crypto||!crypto.subtle){out.textContent='⚠ WebCrypto is unavailable here (needs a secure context: https or localhost).';return;}
    crypto.subtle.digest('SHA-256',bytesOf(verifier)).then(function(buf){
      var challenge=b64url(new Uint8Array(buf));
      var params=new URLSearchParams({response_type:'code',client_id:q(el,'.cid').value,
        redirect_uri:q(el,'.redir').value,scope:q(el,'.scope').value,state:state,
        code_challenge:challenge,code_challenge_method:'S256'});
      out.textContent='code_verifier  = '+verifier+'\ncode_challenge = '+challenge+'  (SHA-256, base64url)\nstate          = '+state+
        '\n\nAuthorization URL:\n'+q(el,'.ep').value+'?'+params.toString()+
        '\n\nHow PKCE protects you:\n1. Your app sends only the hashed challenge when asking for a code.\n2. When exchanging the code for tokens, it proves possession of the original verifier.\n3. An attacker who intercepts the code cannot exchange it without the verifier.\n4. Always verify the returned state matches, to block CSRF.';
    }).catch(function(e){out.textContent='⚠ '+e.message;});}
  qa(el,'input').forEach(function(n){n.addEventListener('input',run);});
  q(el,'.gen').addEventListener('click',refresh);
  refresh();
});

add('q2-hmac','✍️','HMAC Generator','Security','Keyed-hash message authentication codes (SHA-256/384/512) via WebCrypto.',function(el){
  el.innerHTML='<div class="q-row"><label class="q-label">Secret key</label><input class="q-in key" style="flex:1" value="demo-secret-key"></div>'+
  '<label class="q-label">Message</label><textarea '+TA+' rows="2">{"event":"payment.succeeded","amount":4200}</textarea>'+
  '<div class="q-row"><label class="q-label">Algorithm</label><select class="q-in alg"><option>SHA-256</option><option>SHA-384</option><option>SHA-512</option></select></div>'+
  '<div '+OUT+'></div>';
  var seq=0;
  function run(){var out=q(el,'.q-out'),my=++seq;
    if(!window.crypto||!crypto.subtle){out.textContent='⚠ WebCrypto is unavailable here (needs https or localhost).';return;}
    var key=q(el,'.key').value,msg=q(el,'textarea').value,alg=q(el,'.alg').value;
    if(!key){out.textContent='⚠ Enter a secret key (a demo one is fine for learning).';return;}
    crypto.subtle.importKey('raw',bytesOf(key),{name:'HMAC',hash:alg},false,['sign'])
      .then(function(k){return crypto.subtle.sign('HMAC',k,bytesOf(msg));})
      .then(function(sig){if(my!==seq)return;var bytes=new Uint8Array(sig);
        out.textContent='hex:    '+hexOf(bytes)+'\nbase64: '+b64(bytes)+
          '\n\nWebhooks use this to prove a payload really came from the sender and was not tampered with. '+
          'Compare signatures with a constant-time comparison, and never ship the secret in client-side code.';
      }).catch(function(e){if(my===seq)out.textContent='⚠ '+e.message;});}
  live(el,run);
});

add('q2-headers-grader','🧱','Security Headers Grader','Security','Paste HTTP response headers and get a grade plus concrete fixes for each missing header.',function(el){
  el.innerHTML='<textarea '+TA+' rows="6">HTTP/2 200\ncontent-type: text/html; charset=utf-8\nstrict-transport-security: max-age=31536000\nx-content-type-options: nosniff\nset-cookie: session=abc123; Path=/</textarea>'+
  '<div '+OUT+'></div>';
  function run(){var raw=q(el,'textarea').value,headers={},cookies=[];
    raw.split('\n').forEach(function(l){var i=l.indexOf(':');if(i<1)return;
      var name=l.slice(0,i).trim().toLowerCase(),val=l.slice(i+1).trim();
      if(name==='set-cookie')cookies.push(val);else headers[name]=val;});
    var checks=[
      {name:'Content-Security-Policy',ok:!!headers['content-security-policy'],pts:25,
       fix:'Add a CSP, e.g. Content-Security-Policy: default-src \'self\' — the strongest XSS defence.'},
      {name:'Strict-Transport-Security (HSTS)',ok:!!headers['strict-transport-security'],pts:20,
       fix:'Add Strict-Transport-Security: max-age=31536000; includeSubDomains (HTTPS only).'},
      {name:'X-Content-Type-Options',ok:(headers['x-content-type-options']||'').toLowerCase()==='nosniff',pts:10,
       fix:'Add X-Content-Type-Options: nosniff to stop MIME sniffing.'},
      {name:'Clickjacking protection',ok:!!headers['x-frame-options']||/frame-ancestors/.test(headers['content-security-policy']||''),pts:15,
       fix:'Add X-Frame-Options: DENY (or CSP frame-ancestors \'none\') to block iframe embedding.'},
      {name:'Referrer-Policy',ok:!!headers['referrer-policy'],pts:10,
       fix:'Add Referrer-Policy: strict-origin-when-cross-origin to limit URL leakage.'},
      {name:'Permissions-Policy',ok:!!headers['permissions-policy'],pts:10,
       fix:'Add Permissions-Policy: camera=(), microphone=(), geolocation=() to disable unused features.'},
      {name:'Cross-Origin-Opener-Policy',ok:!!headers['cross-origin-opener-policy'],pts:10,
       fix:'Add Cross-Origin-Opener-Policy: same-origin for process isolation.'}];
    var score=checks.reduce(function(s,c){return s+(c.ok?c.pts:0);},0),cookieNotes=[];
    cookies.forEach(function(c){var missing=[];
      if(!/;\s*secure/i.test(c))missing.push('Secure');
      if(!/;\s*httponly/i.test(c))missing.push('HttpOnly');
      if(!/;\s*samesite/i.test(c))missing.push('SameSite');
      cookieNotes.push(missing.length?'🍪 Cookie missing '+missing.join(', ')+': '+c.slice(0,60)+'…':'🍪 Cookie flags look good: '+c.slice(0,60)+'…');
      if(missing.length)score=Math.max(0,score-5);});
    var grade=score>=90?'A':score>=75?'B':score>=60?'C':score>=45?'D':score>=30?'E':'F';
    q(el,'.q-out').innerHTML='<b style="font-size:1.3em">Grade '+grade+' · '+score+'/100</b><br>'+
      checks.map(function(c){return (c.ok?'✅ ':'❌ ')+esc(c.name)+(c.ok?'':'<br>&nbsp;&nbsp;&nbsp;'+esc(c.fix));}).join('<br>')+
      (cookieNotes.length?'<br>'+cookieNotes.map(esc).join('<br>'):'')+
      '<br><br><em>Headers are seatbelts, not armour — they complement secure code, they do not replace it.</em>';}
  live(el,run);
});

add('q2-invisible','👻','Invisible Character Detector','Security','Find zero-width, bidi-control and look-alike characters hiding in text, then clean them.',function(el){
  el.innerHTML='<textarea '+TA+' rows="3"></textarea>'+
  '<div class="q-row"><button type="button" class="q-btn clean">🧹 Replace with cleaned text</button></div>'+
  '<div '+OUT+'></div>';
  var ta=q(el,'textarea');
  ta.value='Hello\u200Bworld, this\u202E text\uFEFF hides\u2060 secrets and a Cyrillic \u0430 in “p\u0430ypal”.';
  var NAMES={'\u200b':'zero-width space','\u200c':'zero-width non-joiner','\u200d':'zero-width joiner',
    '\u2060':'word joiner','\ufeff':'byte-order mark / ZWNBSP','\u00ad':'soft hyphen',
    '\u202a':'bidi embedding (LRE)','\u202b':'bidi embedding (RLE)','\u202c':'bidi pop','\u202d':'bidi override (LRO)',
    '\u202e':'bidi override (RLO) — can disguise file extensions!','\u2066':'bidi isolate (LRI)','\u2067':'bidi isolate (RLI)',
    '\u2068':'bidi isolate (FSI)','\u2069':'bidi isolate pop','\u00a0':'non-breaking space'};
  var LOOKALIKES={'\u0430':'Cyrillic а (looks like a)','\u0435':'Cyrillic е (looks like e)','\u043e':'Cyrillic о (looks like o)',
    '\u0440':'Cyrillic р (looks like p)','\u0441':'Cyrillic с (looks like c)','\u0445':'Cyrillic х (looks like x)',
    '\u0456':'Cyrillic і (looks like i)','\u0458':'Cyrillic ј (looks like j)','\u04bb':'Cyrillic һ (looks like h)',
    '\u03bf':'Greek ο (looks like o)','\u03b1':'Greek α (looks like a)'};
  function analyse(s){var found=[];
    Array.from(s).forEach(function(ch,i){
      if(NAMES[ch])found.push({i:i,ch:ch,what:NAMES[ch]});
      else if(LOOKALIKES[ch])found.push({i:i,ch:ch,what:LOOKALIKES[ch]});
      else if(ch.charCodeAt(0)<32&&ch!=='\n'&&ch!=='\t')found.push({i:i,ch:ch,what:'control character'});});
    return found;}
  function cleaned(s){return s.replace(/[\u200b-\u200d\u2060\ufeff\u00ad\u202a-\u202e\u2066-\u2069]/g,'').replace(/\u00a0/g,' ');}
  function run(){var s=ta.value,found=analyse(s),out=q(el,'.q-out');
    if(!found.length){out.innerHTML='✅ No invisible or look-alike characters found in '+s.length+' characters.';return;}
    out.innerHTML='<b>'+found.length+' suspicious character(s)</b>'+
      table(['Position','Code point','What it is'],found.slice(0,30).map(function(f){
        return[f.i,'U+'+f.ch.codePointAt(0).toString(16).toUpperCase().padStart(4,'0'),esc(f.what)];}))+
      '<b>Cleaned text:</b><br>'+esc(cleaned(s))+
      '<br><em>Zero-width characters can smuggle hidden messages; bidi overrides can make “invoice\u202Efdp.exe” look like a PDF. Look-alikes power phishing domains.</em>';}
  live(el,run);
  q(el,'.clean').addEventListener('click',function(){ta.value=cleaned(ta.value);run();});
});

/* ================= MAKER PRODUCTIVITY ================= */

add('q2-fake-data','🎭','Fake Data Generator','Maker productivity','Realistic test users — names, emails, companies, cities — as a table, CSV or JSON.',function(el){
  el.innerHTML='<div class="q-row"><label class="q-label">Rows</label><input class="q-in cnt" type="number" value="6" min="1" max="100" style="width:70px">'+
  '<label class="q-label">Format</label><select class="q-in fmt"><option value="table">Table</option><option value="csv">CSV</option><option value="json">JSON</option></select>'+
  '<button type="button" class="q-btn gen">↻ Generate</button></div>'+
  '<div class="q-out" style="margin-top:8px;overflow:auto"></div>';
  var FIRST='Ada Grace Alan Margaret Linus Barbara Donald Edsger Radia Katherine Tim Vint Shafi Whitfield James Mary Robert Patricia John Jennifer Michael Linda David Elizabeth Richard Susan Joseph Jessica Thomas Sarah Charles Karen Daniel Nancy Matthew Lisa'.split(' ');
  var LAST='Lovelace Hopper Turing Hamilton Torvalds Liskov Knuth Dijkstra Perlman Johnson Berners-Lee Cerf Goldwasser Diffie Smith Brown Taylor Miller Davis Garcia Wilson Moore Anderson Thomas Jackson White Harris Martin Clark Lewis Walker Hall Allen Young King Wright Scott Torres Nguyen Hill Adams'.split(' ');
  var COMPANY_A='Nexus Quantum Vertex Nimbus Pixel Forge Harbor Summit Cobalt Ember Lumen Atlas Orbit Vector Zephyr Onyx'.split(' ');
  var COMPANY_B='Labs Systems Works Studio Cloud Dynamics Industries Collective Softworks Ventures'.split(' ');
  var CITY=[['London','UK'],['New York','USA'],['Toronto','Canada'],['Berlin','Germany'],['Sydney','Australia'],['Bangalore','India'],['Tokyo','Japan'],['Amsterdam','Netherlands'],['Austin','USA'],['Dublin','Ireland'],['Singapore','Singapore'],['Stockholm','Sweden']];
  var JOB='Engineer|Designer|Product Manager|Data Analyst|DevOps Lead|QA Tester|Support Specialist|Architect|Consultant'.split('|');
  function run(){var cnt=Math.max(1,Math.min(100,parseInt(q(el,'.cnt').value,10)||6)),fmt=q(el,'.fmt').value,rows=[],used={};
    for(var i=0;i<cnt;i++){var first=pick(FIRST),last=pick(LAST);
      var email=(first+'.'+last).toLowerCase().replace(/[^a-z.]/g,'');
      if(used[email])email+=rnd(90)+10;used[email]=true;
      var place=pick(CITY);
      rows.push({id:i+1,name:first+' '+last,email:email+'@example.com',
        company:pick(COMPANY_A)+' '+pick(COMPANY_B),job:pick(JOB),
        city:place[0],country:place[1],
        phone:'+1-555-'+String(100+rnd(900))+'-'+String(1000+rnd(9000))});}
    var out=q(el,'.q-out');
    if(fmt==='json')out.innerHTML='<span style="white-space:pre-wrap">'+esc(JSON.stringify(rows,null,2))+'</span>';
    else if(fmt==='csv'){var head=Object.keys(rows[0]);
      out.innerHTML='<span style="white-space:pre-wrap">'+esc(head.join(',')+'\n'+rows.map(function(r){
        return head.map(function(k){var v=String(r[k]);return /[",]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v;}).join(',');}).join('\n'))+'</span>';}
    else out.innerHTML=table(['#','Name','Email','Company','Job','City','Phone'],rows.map(function(r){
      return[r.id,'<b>'+esc(r.name)+'</b>',esc(r.email),esc(r.company),esc(r.job),esc(r.city)+', '+esc(r.country),esc(r.phone)];}))+
      '<em>All data is invented; emails use example.com and phones use the fictional 555 range.</em>';}
  live(el,run);q(el,'.gen').addEventListener('click',run);
});

add('q2-kanban','📌','Kanban Board Mini','Maker productivity','A tiny three-column board that saves to this browser. Move cards with the arrows.',function(el){
  el.innerHTML='<div class="q-row"><input class="q-in new" style="flex:1" placeholder="New card title…" value="">'+
  '<select class="q-in col"><option value="0">To do</option><option value="1">Doing</option><option value="2">Done</option></select>'+
  '<button type="button" class="q-btn add">＋ Add card</button>'+
  '<button type="button" class="q-btn cleardone">Clear Done</button></div>'+
  '<div class="board" style="display:flex;gap:10px;margin-top:10px;align-items:flex-start;flex-wrap:wrap"></div>'+
  '<div class="note" style="font-size:.85em;margin-top:6px"></div>';
  var KEY='nexus2-q2-kanban',COLS=['📋 To do','🔨 Doing','✅ Done'],cards;
  try{cards=JSON.parse(localStorage.getItem(KEY)||'null');}catch(e){cards=null;}
  if(Array.isArray(cards))cards=cards.filter(function(c){return c&&typeof c.t==='string'&&[0,1,2].indexOf(c.c)>=0;});
  if(!Array.isArray(cards)||!cards.length&&localStorage.getItem(KEY)==null)cards=[{t:'Try the Regex Tester',c:0},{t:'Build something with Nexus',c:1},{t:'Open Quantum tools',c:2}];
  function save(){try{localStorage.setItem(KEY,JSON.stringify(cards));}catch(e){}}
  function render(){save();
    q(el,'.board').innerHTML=COLS.map(function(name,ci){
      var inCol=cards.map(function(card,i){return{card:card,i:i};}).filter(function(x){return x.card.c===ci;});
      return '<div style="flex:1;min-width:150px;background:rgba(128,128,128,.10);border-radius:10px;padding:8px">'+
        '<b>'+name+'</b> <span style="opacity:.7">('+inCol.length+')</span>'+
        inCol.map(function(x){return '<div style="background:rgba(128,128,128,.16);border-radius:8px;padding:7px 9px;margin-top:7px">'+
          '<div>'+esc(x.card.t)+'</div><div style="margin-top:4px">'+
          (ci>0?'<button type="button" class="q-btn" data-move="-1" data-i="'+x.i+'" title="Move left">◀</button> ':'')+
          (ci<2?'<button type="button" class="q-btn" data-move="1" data-i="'+x.i+'" title="Move right">▶</button> ':'')+
          '<button type="button" class="q-btn" data-del="'+x.i+'" title="Delete">✕</button></div></div>';}).join('')+
        (inCol.length?'':'<div style="opacity:.6;margin-top:7px;font-size:.9em">Nothing here</div>')+'</div>';}).join('');
    q(el,'.note').textContent=cards.length+' card(s) · saved in this browser only (localStorage). WIP tip: keep “Doing” small — finishing beats starting.';
    qa(el,'[data-move]').forEach(function(b){b.addEventListener('click',function(){
      cards[Number(b.dataset.i)].c+=Number(b.dataset.move);render();});});
    qa(el,'[data-del]').forEach(function(b){b.addEventListener('click',function(){
      cards.splice(Number(b.dataset.del),1);render();});});}
  function addCard(){var input=q(el,'.new'),t=input.value.trim();if(!t){input.focus();return;}
    cards.push({t:t,c:Number(q(el,'.col').value)});input.value='';render();}
  q(el,'.add').addEventListener('click',addCard);
  q(el,'.new').addEventListener('keydown',function(e){if(e.key==='Enter')addCard();});
  q(el,'.cleardone').addEventListener('click',function(){cards=cards.filter(function(c){return c.c!==2;});render();});
  render();
});

add('q2-ab-test','🧪','A/B Test Sample Size','Maker productivity','How many visitors per variant you need, and how long the test will take.',function(el){
  el.innerHTML='<div class="q-row"><label class="q-label">Baseline conversion %</label><input class="q-in base" type="number" value="5" step="0.1" min="0.01" max="99" style="width:90px">'+
  '<label class="q-label">Minimum lift to detect %</label><input class="q-in mde" type="number" value="20" step="1" min="0.1" style="width:90px"></div>'+
  '<div class="q-row"><label class="q-label">Significance</label><select class="q-in alpha"><option value="0.05">95% (α=0.05)</option><option value="0.01">99% (α=0.01)</option><option value="0.10">90% (α=0.10)</option></select>'+
  '<label class="q-label">Power</label><select class="q-in power"><option value="0.8">80%</option><option value="0.9">90%</option></select>'+
  '<label class="q-label">Visitors / day</label><input class="q-in daily" type="number" value="2000" min="1" style="width:100px"></div>'+
  '<div '+OUT+'></div>';
  var Z_ALPHA={'0.10':1.645,'0.05':1.960,'0.01':2.576},Z_POWER={'0.8':0.842,'0.9':1.282};
  function run(){var out=q(el,'.q-out'),base=num(q(el,'.base').value,5)/100,mde=num(q(el,'.mde').value,20)/100,
    daily=Math.max(1,num(q(el,'.daily').value,2000));
    if(base<=0||base>=1||mde<=0){out.textContent='⚠ Baseline must be between 0% and 100%, and the lift above 0%.';return;}
    var p1=base,p2=Math.min(0.9999,base*(1+mde));
    if(p2<=p1){out.textContent='⚠ That lift pushes conversion past 100% — lower the baseline or lift.';return;}
    var pbar=(p1+p2)/2,za=Z_ALPHA[q(el,'.alpha').value],zb=Z_POWER[q(el,'.power').value];
    var n=Math.pow(za*Math.sqrt(2*pbar*(1-pbar))+zb*Math.sqrt(p1*(1-p1)+p2*(1-p2)),2)/Math.pow(p2-p1,2);
    n=Math.ceil(n);
    var days=Math.ceil(2*n/daily);
    out.innerHTML='Detecting <b>'+(p1*100).toFixed(2)+'% → '+(p2*100).toFixed(2)+'%</b> conversion needs<br>'+
      '<b style="font-size:1.3em">'+fmt(n,0)+' visitors per variant</b> ('+fmt(2*n,0)+' total)<br>'+
      'At '+fmt(daily,0)+' visitors/day split 50/50: <b>≈ '+days+' day'+(days===1?'':'s')+'</b> of runtime.<br>'+
      'Expected conversions: ~'+fmt(Math.round(n*p1),0)+' (control) vs ~'+fmt(Math.round(n*p2),0)+' (variant).'+
      '<br><br><em>Run full weeks to cover weekday/weekend patterns, decide the sample size before starting, and do not peek-and-stop — it inflates false positives. Smaller lifts need dramatically more traffic.</em>';}
  live(el,run);
});

})();
