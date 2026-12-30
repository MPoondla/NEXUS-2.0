/* Nexus Quantum E2 — 130 developer / text / data / design / encoding / time-dev mini-tools.
   All client-side, no network. Registry: window.NexusQuantumFeatures. localStorage prefix nexus2-e2-. */
(function(){var F=window.NexusQuantumFeatures=window.NexusQuantumFeatures||[];function add(id,icon,name,cat,desc,mount){F.push({id:id,icon:icon,name:name,cat:cat,desc:desc,mount:mount});}

/* ---------- shared helpers ---------- */
function esc(s){return String(s==null?"":s).replace(/[&<>\"']/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c];});}
function q(el,s){return el.querySelector(s);}
function qa(el,s){return Array.prototype.slice.call(el.querySelectorAll(s));}
function num(v,d){var n=parseFloat(v);return isFinite(n)?n:(d==null?0:d);}
function clamp(v,a,b){return Math.max(a,Math.min(b,v));}
function fmt(n,d){if(!isFinite(n))return String(n);return Number(n).toLocaleString(undefined,{maximumFractionDigits:d==null?4:d});}
function bytes(s){return new TextEncoder().encode(String(s));}
function unbytes(b){return new TextDecoder().decode(new Uint8Array(b));}
function hexOf(b){return Array.prototype.map.call(b,function(x){return x.toString(16).padStart(2,"0");}).join("");}
function unhex(s){s=String(s).replace(/[^0-9a-f]/gi,"");if(s.length%2)s="0"+s;var a=[];for(var i=0;i<s.length;i+=2)a.push(parseInt(s.substr(i,2),16));return new Uint8Array(a);}
function b64(b){var o="",i;for(i=0;i<b.length;i+=8192)o+=String.fromCharCode.apply(null,b.subarray(i,i+8192));return btoa(o);}
function unb64(s){var bin=atob(String(s).trim().replace(/-/g,"+").replace(/_/g,"/"));var a=new Uint8Array(bin.length);for(var i=0;i<bin.length;i++)a[i]=bin.charCodeAt(i);return a;}
function lsGet(k,d){try{var v=localStorage.getItem("nexus2-e2-"+k);return v==null?d:JSON.parse(v);}catch(e){return d;}}
function lsSet(k,v){try{localStorage.setItem("nexus2-e2-"+k,JSON.stringify(v));}catch(e){}}
function parseNums(s){return String(s).split(/[\s,;]+/).filter(Boolean).map(Number).filter(isFinite);}
function lines(s){return String(s).split(/\r?\n/);}
function words(s){return String(s).toLowerCase().match(/[a-z0-9']+/g)||[];}
function cap(s){return s?s.charAt(0).toUpperCase()+s.slice(1):s;}
function splitId(s){return String(s).replace(/([a-z0-9])([A-Z])/g,"$1 $2").split(/[^A-Za-z0-9]+/).filter(Boolean).map(function(w){return w.toLowerCase();});}
function camel(s){var p=splitId(s);return p.map(function(w,i){return i?cap(w):w;}).join("");}
function pascal(s){return splitId(s).map(cap).join("");}
function snake(s){return splitId(s).join("_");}
function kebab(s){return splitId(s).join("-");}
function csvParse(text,delim){delim=delim||",";var rows=[],row=[],cur="",inQ=false,i,c;
  for(i=0;i<text.length;i++){c=text[i];
    if(inQ){if(c==='"'){if(text[i+1]==='"'){cur+='"';i++;}else inQ=false;}else cur+=c;}
    else if(c==='"'&&cur==="")inQ=true;
    else if(c===delim){row.push(cur);cur="";}
    else if(c==="\n"){row.push(cur);rows.push(row);row=[];cur="";}
    else if(c!=="\r")cur+=c;}
  if(cur!==""||row.length){row.push(cur);rows.push(row);}
  return rows.filter(function(r){return r.some(function(x){return x.trim()!=="";});});}
function csvCell(v,delim){v=String(v==null?"":v);return /["\n\r]/.test(v)||v.indexOf(delim||",")>=0?'"'+v.replace(/"/g,'""')+'"':v;}
function hexRgb(h){h=String(h).trim().replace(/^#/,"");if(/^[0-9a-f]{3}$/i.test(h))h=h.split("").map(function(c){return c+c;}).join("");
  if(!/^[0-9a-f]{6}$/i.test(h))return{r:128,g:128,b:128};var n=parseInt(h,16);return{r:(n>>16)&255,g:(n>>8)&255,b:n&255};}
function rgbHex(r,g,b){function p(v){return clamp(Math.round(v),0,255).toString(16).padStart(2,"0");}return "#"+p(r)+p(g)+p(b);}
function rgbHsl(r,g,b){r/=255;g/=255;b/=255;var mx=Math.max(r,g,b),mn=Math.min(r,g,b),l=(mx+mn)/2,h=0,s=0,d=mx-mn;
  if(d){s=l>0.5?d/(2-mx-mn):d/(mx+mn);if(mx===r)h=(g-b)/d+(g<b?6:0);else if(mx===g)h=(b-r)/d+2;else h=(r-g)/d+4;h*=60;}
  return{h:h,s:s*100,l:l*100};}
function hslRgb(h,s,l){h=((h%360)+360)%360/360;s=clamp(s,0,100)/100;l=clamp(l,0,100)/100;
  if(!s){var v=l*255;return{r:v,g:v,b:v};}
  var q2=l<0.5?l*(1+s):l+s-l*s,p=2*l-q2;
  function f(t){if(t<0)t+=1;if(t>1)t-=1;if(t<1/6)return p+(q2-p)*6*t;if(t<1/2)return q2;if(t<2/3)return p+(q2-p)*(2/3-t)*6;return p;}
  return{r:f(h+1/3)*255,g:f(h)*255,b:f(h-1/3)*255};}
function shade(hex,dl,ds){var c=hexRgb(hex),h=rgbHsl(c.r,c.g,c.b),r=hslRgb(h.h,h.s+(ds||0),h.l+dl);return rgbHex(r.r,r.g,r.b);}
function sw(hex,label){return '<span style="display:inline-block;text-align:center;margin:3px;vertical-align:top"><span style="display:block;width:52px;height:40px;border-radius:8px;border:1px solid rgba(128,128,128,.5);background:'+esc(hex)+'"></span><span style="font-size:.72em">'+esc(label||hex)+"</span></span>";}
function codeBlock(code){return '<pre style="white-space:pre-wrap;word-break:break-word;margin:8px 0 0">'+esc(code)+"</pre>";}
var OUT='class="q-out" style="white-space:pre-wrap;word-break:break-word;margin-top:8px"';
function wireCopy(el){var b=q(el,".e2-copy");if(b)b.addEventListener("click",function(){var o=q(el,".q-out");
  if(navigator.clipboard&&o)navigator.clipboard.writeText(o.innerText||o.textContent||"").then(function(){b.textContent="Copied ✓";setTimeout(function(){b.textContent="Copy output";},1200);});});}
function show(el,r){var o=q(el,".q-out");if(!o)return;
  if(r&&typeof r==="object"&&r.html!=null)o.innerHTML=r.html;else o.textContent=String(r==null?"":r);}
/* textarea -> output tool */
function TA(el,label,def,fn,rows){el.innerHTML='<label class="q-label">'+esc(label)+'</label><textarea class="q-in" rows="'+(rows||4)+'" style="width:100%;box-sizing:border-box">'+esc(def)+'</textarea>'+
  '<div class="q-row" style="margin-top:6px"><button type="button" class="q-btn e2-copy">Copy output</button></div><div '+OUT+'></div>';
  var ta=q(el,"textarea");function run(){try{show(el,fn(ta.value));}catch(e){show(el,"⚠ "+e.message);}}
  ta.addEventListener("input",run);wireCopy(el);run();}
/* fields -> output tool. defs: [key,label,default,type?,options?] type: text|number|color|range|select|textarea|checkbox|date|datetime-local */
function FIELDS(el,defs,fn){var html="";
  defs.forEach(function(d){var k=d[0],lab=d[1],v=d[2],t=d[3]||"text",opts=d[4];
    if(t==="textarea")html+='<label class="q-label">'+esc(lab)+'</label><textarea class="q-in" data-k="'+k+'" rows="4" style="width:100%;box-sizing:border-box">'+esc(v)+"</textarea>";
    else if(t==="select")html+='<div class="q-row"><label class="q-label">'+esc(lab)+'</label><select class="q-in" data-k="'+k+'">'+opts.map(function(o){return '<option'+(String(o)===String(v)?" selected":"")+">"+esc(o)+"</option>";}).join("")+"</select></div>";
    else if(t==="checkbox")html+='<div class="q-row"><label class="q-label"><input type="checkbox" data-k="'+k+'"'+(v?" checked":"")+"> "+esc(lab)+"</label></div>";
    else if(t==="range")html+='<div class="q-row"><label class="q-label">'+esc(lab)+'</label><input type="range" class="q-in" data-k="'+k+'" min="'+opts[0]+'" max="'+opts[1]+'" step="'+(opts[2]||1)+'" value="'+v+'" style="flex:1"><span data-v="'+k+'">'+v+"</span></div>";
    else html+='<div class="q-row"><label class="q-label">'+esc(lab)+'</label><input class="q-in" data-k="'+k+'" type="'+t+'" value="'+esc(v)+'" style="flex:1"></div>';});
  html+='<div class="q-row" style="margin-top:6px"><button type="button" class="q-btn e2-copy">Copy output</button></div><div '+OUT+'></div>';
  el.innerHTML=html;
  function vals(){var o={};qa(el,"[data-k]").forEach(function(n){o[n.getAttribute("data-k")]=n.type==="checkbox"?n.checked:n.value;
    var sp=q(el,'[data-v="'+n.getAttribute("data-k")+'"]');if(sp)sp.textContent=n.value;});return o;}
  function run(){try{var r=fn(vals());if(r&&r.then)r.then(function(x){show(el,x);}).catch(function(e){show(el,"⚠ "+e.message);});else show(el,r);}catch(e){show(el,"⚠ "+e.message);}}
  qa(el,"[data-k]").forEach(function(n){n.addEventListener("input",run);n.addEventListener("change",run);});
  wireCopy(el);run();return run;}
function jsonIn(s){try{return JSON.parse(s);}catch(e){throw new Error("Invalid JSON: "+e.message);}}
function jtype(v,map){if(v===null)return map.null;if(Array.isArray(v))return map.array(v.length?v[0]:"x");
  var t=typeof v;return map[t]||map.string;}

/* ================= ENCODING & HASHING ================= */

/* Punycode (RFC 3492) */
var PC={base:36,tmin:1,tmax:26,skew:38,damp:700,ibias:72,initN:128};
function pcAdapt(delta,nump,first){delta=first?Math.floor(delta/PC.damp):delta>>1;delta+=Math.floor(delta/nump);var k=0;
  while(delta>((PC.base-PC.tmin)*PC.tmax)>>1){delta=Math.floor(delta/(PC.base-PC.tmin));k+=PC.base;}
  return k+Math.floor((PC.base-PC.tmin+1)*delta/(delta+PC.skew));}
function pcDigit(cp){if(cp-48<10)return cp-22;if(cp-65<26)return cp-65;if(cp-97<26)return cp-97;return PC.base;}
function pcEncodeLabel(input){var cps=Array.from(input).map(function(c){return c.codePointAt(0);});
  var out=cps.filter(function(c){return c<128;}).map(function(c){return String.fromCharCode(c);}).join("");
  var b=out.length,h=b;if(b)out+="-";
  var n=PC.initN,delta=0,bias=PC.ibias;
  while(h<cps.length){var m=Infinity;cps.forEach(function(c){if(c>=n&&c<m)m=c;});
    delta+=(m-n)*(h+1);n=m;
    for(var i=0;i<cps.length;i++){var c=cps[i];
      if(c<n)delta++;
      if(c===n){var qq=delta;
        for(var k=PC.base;;k+=PC.base){var t=k<=bias?PC.tmin:(k>=bias+PC.tmax?PC.tmax:k-bias);
          if(qq<t)break;var d=t+(qq-t)%(PC.base-t);
          out+=String.fromCharCode(d+22+75*(d<26?1:0));qq=Math.floor((qq-t)/(PC.base-t));}
        out+=String.fromCharCode(qq+22+75*(qq<26?1:0));
        bias=pcAdapt(delta,h+1,h===b);delta=0;h++;}}
    delta++;n++;}
  return out;}
function pcDecodeLabel(input){var out=[],idx=input.lastIndexOf("-"),i;
  if(idx>=0){for(i=0;i<idx;i++)out.push(input.charCodeAt(i));}
  var rest=idx>=0?input.slice(idx+1):input,n=PC.initN,ii=0,bias=PC.ibias,pos=0;
  while(pos<rest.length){var oldii=ii,w=1;
    for(var k=PC.base;;k+=PC.base){if(pos>=rest.length)throw new Error("Truncated punycode");
      var digit=pcDigit(rest.charCodeAt(pos++));if(digit>=PC.base)throw new Error("Bad punycode digit");
      ii+=digit*w;var t=k<=bias?PC.tmin:(k>=bias+PC.tmax?PC.tmax:k-bias);
      if(digit<t)break;w*=PC.base-t;}
    var outLen=out.length+1;bias=pcAdapt(ii-oldii,outLen,oldii===0);
    n+=Math.floor(ii/outLen);ii%=outLen;out.splice(ii,0,n);ii++;}
  return String.fromCodePoint.apply(null,out);}
add("e2-001","🌐","Punycode / IDNA Domain Codec","Encoding","Encode international domains to xn-- form and decode them back, label by label.",function(el){
  FIELDS(el,[["mode","Mode","Encode to xn--","select",["Encode to xn--","Decode xn--"]],
    ["dom","Domain","münchen.de / bücher.example / 例え.テスト","text"]],function(v){
    return v.dom.split("/").map(function(part){part=part.trim();if(!part)return "";
      var labels=part.split(".").map(function(lab){
        if(v.mode.indexOf("Encode")===0)return /^[\x00-\x7f]*$/.test(lab)?lab:"xn--"+pcEncodeLabel(lab.toLowerCase());
        return lab.toLowerCase().indexOf("xn--")===0?pcDecodeLabel(lab.slice(4)):lab;});
      return part+"  →  "+labels.join(".");}).join("\n")+
      "\n\nNote: full IDNA also applies nameprep/case-folding; this does the punycode step.";});});

add("e2-002","✉️","Quoted-Printable Codec","Encoding","Encode text as MIME quoted-printable (=XX, soft line breaks) and decode it back.",function(el){
  FIELDS(el,[["mode","Mode","Encode","select",["Encode","Decode"]],
    ["txt","Text","Café £5 — naïve résumé, long line that should wrap softly at seventy-five characters or so.","textarea"]],function(v){
    if(v.mode==="Decode"){var s=v.txt.replace(/=\r?\n/g,""),out=[],i;
      for(i=0;i<s.length;i++){if(s[i]==="="&&/^[0-9a-f]{2}$/i.test(s.substr(i+1,2))){out.push(parseInt(s.substr(i+1,2),16));i+=2;}
        else if(s[i]==="_")out.push(32);else out.push(s.charCodeAt(i)&255);}
      return unbytes(out);}
    var b=bytes(v.txt),enc="";
    b.forEach(function(x){var ch=String.fromCharCode(x);
      enc+=(x>=33&&x<=126&&x!==61)?ch:(x===32?" ":"="+x.toString(16).toUpperCase().padStart(2,"0"));});
    var wrapped="",line="";
    enc.split(/(?==[0-9A-F]{2})|(?<=\s)/).forEach(function(tok){if(!tok)return;
      if(line.length+tok.length>74){wrapped+=line.replace(/ $/,"=20")+"=\n";line="";}
      line+=tok;});
    return wrapped+line;});});

add("e2-003","📦","UUencode Codec","Encoding","Classic Unix-to-Unix encoding: 45-byte lines, length character, backtick for zero.",function(el){
  FIELDS(el,[["mode","Mode","Encode","select",["Encode","Decode"]],
    ["name","File name (encode)","hello.txt","text"],
    ["txt","Text / uuencoded block","Hello, uuencode! The quick brown fox jumps over the lazy dog.","textarea"]],function(v){
    function encChar(x){return x===0?"`":String.fromCharCode(x+32);}
    if(v.mode==="Decode"){var out=[];
      lines(v.txt).forEach(function(ln){if(!ln||ln.indexOf("begin ")===0||ln==="end")return;
        var len=ln.charCodeAt(0)-32;if(len<=0||len>45)return;var body=ln.slice(1);
        for(var i=0;i<body.length;i+=4){var g=[0,1,2,3].map(function(j){var c=body.charCodeAt(i+j);return isNaN(c)?0:(c-32)&63;});
          out.push((g[0]<<2)|(g[1]>>4),(g[1]<<4)|(g[2]>>2),(g[2]<<6)|g[3]);}
        out.length-= (Math.ceil(len/3)*3-len);});
      return unbytes(out);}
    var b=bytes(v.txt),out="begin 644 "+(v.name||"file.txt")+"\n";
    for(var i=0;i<b.length;i+=45){var chunk=b.subarray(i,i+45);out+=encChar(chunk.length);
      for(var j=0;j<chunk.length;j+=3){var a=chunk[j],c2=chunk[j+1]||0,d=chunk[j+2]||0;
        out+=encChar(a>>2)+encChar(((a&3)<<4)|(c2>>4))+encChar(((c2&15)<<2)|(d>>6))+encChar(d&63);}
      out+="\n";}
    return out+"`\nend";});});

add("e2-004","🔳","Base45 Codec (QR Alphabet)","Encoding","RFC 9285 Base45 — the compact encoding used in QR codes like EU health certificates.",function(el){
  var AL="0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ $%*+-./:";
  FIELDS(el,[["mode","Mode","Encode","select",["Encode","Decode"]],
    ["txt","Text","Hello!! Base45 packs 2 bytes into 3 chars.","textarea"]],function(v){
    if(v.mode==="Decode"){var s=v.txt.replace(/\s+/g,""),out=[],i;
      for(i=0;i<s.length;i+=3){var g=s.substr(i,3),vals=g.split("").map(function(c){var n=AL.indexOf(c);
          if(n<0)throw new Error("Character not in Base45 alphabet: "+c);return n;});
        if(g.length===3){var x=vals[0]+vals[1]*45+vals[2]*2025;if(x>65535)throw new Error("Invalid Base45 triple");out.push(x>>8,x&255);}
        else if(g.length===2){var y=vals[0]+vals[1]*45;if(y>255)throw new Error("Invalid Base45 pair");out.push(y);}
        else throw new Error("Base45 length cannot end in a single character");}
      return unbytes(out);}
    var b=bytes(v.txt),out="",i;
    for(i=0;i+1<b.length;i+=2){var x=b[i]*256+b[i+1];
      out+=AL[x%45]+AL[Math.floor(x/45)%45]+AL[Math.floor(x/2025)];}
    if(i<b.length)out+=AL[b[i]%45]+AL[Math.floor(b[i]/45)];
    return out+"\n\n"+b.length+" bytes → "+out.length+" chars ("+fmt(out.length/Math.max(1,b.length)*100,0)+"% of raw size)";});});

add("e2-005","🔢","Base62 Number Codec","Encoding","Convert big integers between decimal and Base62 (0-9A-Za-z) — short IDs from numbers.",function(el){
  var AL="0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";
  FIELDS(el,[["mode","Mode","Decimal → Base62","select",["Decimal → Base62","Base62 → Decimal"]],
    ["val","Value","123456789012345678901234567890","text"]],function(v){
    var s=v.val.trim();if(!s)return "Enter a value.";
    if(v.mode.indexOf("Decimal")===0){if(!/^-?\d+$/.test(s))throw new Error("Decimal mode needs an integer");
      var n=BigInt(s),neg=n<0n;if(neg)n=-n;var out=n===0n?"0":"";
      while(n>0n){out=AL[Number(n%62n)]+out;n/=62n;}
      return (neg?"-":"")+out+"\n\n"+s.length+" decimal digits → "+out.length+" Base62 chars";}
    var neg2=s[0]==="-",t=neg2?s.slice(1):s,n2=0n;
    for(var i=0;i<t.length;i++){var d=AL.indexOf(t[i]);if(d<0)throw new Error("Not a Base62 character: "+t[i]);n2=n2*62n+BigInt(d);}
    return (neg2?"-":"")+n2.toString();});});

add("e2-006","🧩","Crockford Base32 Codec","Encoding","Human-friendly Base32 (no I/L/O/U confusion) for text bytes, with optional check symbol.",function(el){
  var AL="0123456789ABCDEFGHJKMNPQRSTVWXYZ";
  FIELDS(el,[["mode","Mode","Encode","select",["Encode","Decode"]],
    ["chk","Append check symbol",true,"checkbox"],
    ["txt","Text","Crockford avoids look-alike letters","textarea"]],function(v){
    if(v.mode==="Decode"){var s=v.txt.toUpperCase().replace(/[\s-]/g,"").replace(/O/g,"0").replace(/[IL]/g,"1");
      var checkNote="";
      if(v.chk&&s.length>1){var body=s.slice(0,-1),n=0n;
        body.split("").forEach(function(c){n=n*32n+BigInt(AL.indexOf(c));});
        checkNote="\nCheck symbol "+s.slice(-1)+" — expected "+(AL+"*~$=U")[Number(n%37n)]+
          ((AL+"*~$=U")[Number(n%37n)]===s.slice(-1)?" ✓":" ✗ MISMATCH");s=body;}
      var lead=0;while(lead<s.length&&s[lead]==="0")lead++;
      var m=0n;s.split("").forEach(function(c){var d=AL.indexOf(c);if(d<0)throw new Error("Bad Crockford char: "+c);m=m*32n+BigInt(d);});
      var hex=m===0n?"":m.toString(16);if(hex.length%2)hex="0"+hex;
      var out=new Uint8Array(lead+hex.length/2);out.set(unhex(hex),lead);
      return unbytes(out)+checkNote;}
    var b=bytes(v.txt),lead2=0;while(lead2<b.length&&b[lead2]===0)lead2++;
    var n2=b.length?BigInt("0x"+(hexOf(b)||"0")):0n,out2=n2===0n?"":"";
    var tmp=n2;while(tmp>0n){out2=AL[Number(tmp%32n)]+out2;tmp/=32n;}
    out2="0".repeat(lead2)+out2;
    if(v.chk)out2+=(AL+"*~$=U")[Number(n2%37n)];
    return out2.replace(/(.{4})/g,"$1-").replace(/-$/,"")+"\n\nGrouped in 4s for reading aloud; hyphens are ignored when decoding.";});});

add("e2-007","🗜️","basE91 Codec","Encoding","High-density binary-to-text encoding (13/14-bit packing, ~23% overhead vs Base64's 33%).",function(el){
  var AL="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!#$%&()*+,./:;<=>?@[]^_`{|}~\"";
  FIELDS(el,[["mode","Mode","Encode","select",["Encode","Decode"]],
    ["txt","Text","basE91 squeezes more bits per character than Base64.","textarea"]],function(v){
    if(v.mode==="Decode"){var rev={};AL.split("").forEach(function(c,i){rev[c]=i;});
      var out=[],val=-1,bits=0,acc=0;
      v.txt.split("").forEach(function(c){if(!(c in rev))return;
        if(val<0)val=rev[c];else{val+=rev[c]*91;acc|=val<<bits;bits+=(val&8191)>88?13:14;
          while(bits>7){out.push(acc&255);acc>>=8;bits-=8;}val=-1;}});
      if(val>=0)out.push((acc|(val<<bits))&255);
      return unbytes(out);}
    var b=bytes(v.txt),out="",acc=0,bits=0;
    b.forEach(function(x){acc|=x<<bits;bits+=8;
      if(bits>13){var val=acc&8191;
        if(val>88){acc>>=13;bits-=13;}else{val=acc&16383;acc>>=14;bits-=14;}
        out+=AL[val%91]+AL[Math.floor(val/91)];}});
    if(bits){out+=AL[acc%91];if(bits>7||acc>90)out+=AL[Math.floor(acc/91)];}
    return out+"\n\n"+b.length+" bytes → "+out.length+" chars (Base64 would be "+(4*Math.ceil(b.length/3))+")";});});

add("e2-008","🎡","ROT47 Cipher Wheel","Encoding","Rotate every printable ASCII character by N (47 = self-inverse), with a frequency hint.",function(el){
  FIELDS(el,[["shift","Shift (1–93)",47,"range",[1,93]],
    ["txt","Text","The quick brown fox! 12345 @#$%","textarea"]],function(v){
    var n=Number(v.shift);
    var out=v.txt.split("").map(function(c){var code=c.charCodeAt(0);
      return code>=33&&code<=126?String.fromCharCode(33+((code-33+n)%94)):c;}).join("");
    return out+"\n\nShift "+n+(n===47?" (ROT47: applying twice restores the original)":" · inverse shift is "+(94-n));});});

add("e2-009","🔑","XOR Cipher Hex Lab","Encoding","XOR text with a repeating key — see hex, try to break it with key-length analysis.",function(el){
  FIELDS(el,[["mode","Mode","Encrypt → hex","select",["Encrypt → hex","Decrypt hex"]],
    ["key","Key","nexus","text"],
    ["txt","Text / hex","Attack at dawn, bring the Nexus plans.","textarea"]],function(v){
    var k=bytes(v.key||"k");
    if(v.mode.indexOf("Decrypt")===0){var b=unhex(v.txt);
      return unbytes(b.map(function(x,i){return x^k[i%k.length];}));}
    var plain=bytes(v.txt),cipher=plain.map(function(x,i){return x^k[i%k.length];});
    var analysis="";
    if(plain.length>=40){var scores=[];
      for(var len=1;len<=12;len++){var match=0,total=0;
        for(var i=0;i+len<cipher.length;i++){total++;if(cipher[i]===cipher[i+len])match++;}
        scores.push([len,total?match/total:0]);}
      scores.sort(function(a,b2){return b2[1]-a[1];});
      analysis="\n\nIndex-of-coincidence key-length guess (top 3): "+
        scores.slice(0,3).map(function(s){return "len "+s[0]+" ("+fmt(s[1]*100,1)+"%)";}).join(", ")+
        "\nTrue key length: "+k.length;}
    return hexOf(cipher)+"\n\n"+plain.length+" bytes, key length "+k.length+analysis;});});

add("e2-010","🔐","AES-GCM Encrypt / Decrypt","Encoding","Password-based AES-256-GCM (PBKDF2, random salt+IV) — everything stays in your browser.",function(el){
  var run=FIELDS(el,[["mode","Mode","Encrypt","select",["Encrypt","Decrypt"]],
    ["pw","Password","correct horse battery staple","text"],
    ["txt","Text / encrypted blob","Secret Nexus note: the launch code is 4242.","textarea"]],function(v){
    return (async function(){
      if(!crypto.subtle)throw new Error("WebCrypto unavailable in this context");
      var enc=new TextEncoder();
      async function keyFor(salt){var base=await crypto.subtle.importKey("raw",enc.encode(v.pw),"PBKDF2",false,["deriveKey"]);
        return crypto.subtle.deriveKey({name:"PBKDF2",salt:salt,iterations:150000,hash:"SHA-256"},base,
          {name:"AES-GCM",length:256},false,["encrypt","decrypt"]);}
      if(v.mode==="Encrypt"){var salt=crypto.getRandomValues(new Uint8Array(16));
        var iv=crypto.getRandomValues(new Uint8Array(12));
        var key=await keyFor(salt);
        var ct=new Uint8Array(await crypto.subtle.encrypt({name:"AES-GCM",iv:iv},key,enc.encode(v.txt)));
        var blob=new Uint8Array(28+ct.length);blob.set(salt,0);blob.set(iv,16);blob.set(ct,28);
        return "NXG1."+b64(blob)+"\n\nCopy this blob, switch to Decrypt, same password. Fresh salt+IV every time, so encrypting twice gives different blobs.";}
      var s=v.txt.trim();if(s.indexOf("NXG1.")!==0)throw new Error("Expected a blob starting with NXG1.");
      var all=unb64(s.slice(5));if(all.length<29)throw new Error("Blob too short");
      var key2=await keyFor(all.subarray(0,16));
      try{var pt=await crypto.subtle.decrypt({name:"AES-GCM",iv:all.subarray(16,28)},key2,all.subarray(28));
        return new TextDecoder().decode(pt);}
      catch(e){throw new Error("Decryption failed — wrong password or corrupted blob (GCM tag mismatch)");}
    })();});
  return run;});

add("e2-011","🧬","Multi-Digest Bench","Encoding","SHA-1, SHA-384 and SHA-512 digests side by side, with a compare-to-expected check.",function(el){
  FIELDS(el,[["txt","Text","Nexus Quantum","textarea"],
    ["expect","Expected hash (optional)","7f83b1657ff1fc53b92dc18148a1d65dfa2d1b1b2b2b2b2b2b2b2b2b2b2b2b2b","text"]],function(v){
    return (async function(){var data=bytes(v.txt),out=[];
      for(var alg of ["SHA-1","SHA-384","SHA-512"]){
        var h=hexOf(new Uint8Array(await crypto.subtle.digest(alg,data)));
        out.push(alg.padEnd(8)+" "+h);}
      var exp=v.expect.trim().toLowerCase();
      if(exp)out.push("\nExpected matches: "+(out.some(function(l){return l.indexOf(exp)>=0;})?"YES ✓":"no — check text/whitespace"));
      out.push("\nInput: "+data.length+" bytes UTF-8. SHA-1 shown for legacy checks only — not collision-safe.");
      return out.join("\n");})();});});

add("e2-012","✅","CRC32 + Adler-32 Checksum Lab","Encoding","ZIP/PNG-style CRC-32 and zlib Adler-32 of any text, plus a bit-flip sensitivity demo.",function(el){
  var table=null;
  function crc32(b){if(!table){table=[];for(var n=0;n<256;n++){var c=n;
      for(var k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;table[n]=c>>>0;}}
    var crc=0xFFFFFFFF;b.forEach(function(x){crc=table[(crc^x)&255]^(crc>>>8);});
    return (crc^0xFFFFFFFF)>>>0;}
  function adler(b){var a=1,bb=0;b.forEach(function(x){a=(a+x)%65521;bb=(bb+a)%65521;});return ((bb<<16)|a)>>>0;}
  TA(el,"Text","123456789",function(s){var b=bytes(s);
    var flipped=b.slice();if(flipped.length)flipped[0]^=1;
    return "CRC-32   0x"+crc32(b).toString(16).toUpperCase().padStart(8,"0")+"  ("+crc32(b)+")\n"+
      "Adler-32 0x"+adler(b).toString(16).toUpperCase().padStart(8,"0")+"  ("+adler(b)+")\n"+
      "Bytes    "+b.length+"\n\n"+
      (b.length?"Flip 1 bit in first byte → CRC-32 0x"+crc32(flipped).toString(16).toUpperCase().padStart(8,"0")+
        " (completely different: good error detection, zero security)\n":"")+
      'Check value: CRC-32 of "123456789" must be 0xCBF43926.';},3);});

add("e2-013","🌊","FNV-1a & djb2 Hash Lab","Encoding","Fast non-crypto string hashes (FNV-1a 32/64, djb2, sdbm, Jenkins) and bucket spread.",function(el){
  FIELDS(el,[["txt","Text","nexus-quantum-feature","text"],
    ["buckets","Hash-table buckets",16,"number"]],function(v){
    var b=bytes(v.txt);
    var fnv=0x811c9dc5;b.forEach(function(x){fnv^=x;fnv=Math.imul(fnv,0x01000193)>>>0;});
    var fnv64=0xcbf29ce484222325n;b.forEach(function(x){fnv64^=BigInt(x);fnv64=(fnv64*0x100000001b3n)&0xFFFFFFFFFFFFFFFFn;});
    var djb=5381;b.forEach(function(x){djb=((djb<<5)+djb+x)>>>0;});
    var sdbm=0;b.forEach(function(x){sdbm=(x+(sdbm<<6)+(sdbm<<16)-sdbm)>>>0;});
    var jen=0;b.forEach(function(x){jen=(jen+x)>>>0;jen=(jen+(jen<<10))>>>0;jen^=jen>>>6;}
      );jen=(jen+(jen<<3))>>>0;jen^=jen>>>11;jen=(jen+(jen<<15))>>>0;
    var nb=Math.max(1,Math.floor(num(v.buckets,16)));
    function row(name,h){return name.padEnd(12)+"0x"+h.toString(16).padStart(8,"0")+"  bucket "+(Number(BigInt(h)%BigInt(nb)))+"/"+nb;}
    return [row("FNV-1a 32",fnv),"FNV-1a 64   0x"+fnv64.toString(16).padStart(16,"0")+"  bucket "+(fnv64%BigInt(nb))+"/"+nb,
      row("djb2",djb),row("sdbm",sdbm),row("Jenkins OAT",jen>>>0),
      "\nGreat for hash tables and checksums; useless against attackers — use SHA-2/3 for that."].join("\n");});});

add("e2-014","📏","LEB128 Varint Codec","Encoding","Protocol Buffers / DWARF variable-length integers: encode signed & unsigned, decode hex.",function(el){
  FIELDS(el,[["mode","Mode","Encode unsigned","select",["Encode unsigned","Encode signed (zigzag)","Decode hex"]],
    ["val","Value / hex bytes","300","text"]],function(v){
    if(v.mode.indexOf("Decode")===0){var b=unhex(v.val),result=0n,shift=0n,used=0;
      for(var i=0;i<b.length;i++){used++;result|=BigInt(b[i]&127)<<shift;shift+=7n;
        if(!(b[i]&128))break;if(i===b.length-1)throw new Error("Truncated varint — last byte still has continuation bit");}
      var zig=(result>>1n)^(-(result&1n));
      return "Unsigned: "+result.toString()+"\nZigzag-decoded signed: "+zig.toString()+
        "\nBytes consumed: "+used+(used<b.length?" ("+(b.length-used)+" trailing bytes ignored)":"");}
    if(!/^-?\d+$/.test(v.val.trim()))throw new Error("Enter an integer");
    var n=BigInt(v.val.trim()),orig=n;
    if(v.mode.indexOf("signed")>=0)n=(n<<1n)^(n>>63n),n=n<0n?-n:n; /* zigzag for display-sized ints */
    if(v.mode.indexOf("signed")>=0){var m=BigInt(v.val.trim());n=m>=0n?m*2n:-m*2n-1n;}
    if(n<0n)throw new Error("Unsigned mode needs a non-negative integer");
    var out=[];do{var byte=Number(n&127n);n>>=7n;if(n>0n)byte|=128;out.push(byte);}while(n>0n);
    return hexOf(new Uint8Array(out)).replace(/(..)/g,"$1 ").trim()+
      "\n\n"+orig.toString()+" in "+out.length+" byte(s) instead of 8 — small numbers stay small.";});});

add("e2-015","🧲","Bencode Codec","Encoding","BitTorrent's bencoding: turn JSON into bencode and parse bencode back to JSON.",function(el){
  FIELDS(el,[["mode","Mode","JSON → bencode","select",["JSON → bencode","Bencode → JSON"]],
    ["txt","Input",'{"announce":"udp://tracker.example:80","info":{"name":"nexus","length":12345,"private":1}}',"textarea"]],function(v){
    function enc(x){if(typeof x==="number"){if(!Number.isInteger(x))throw new Error("Bencode integers only, got "+x);return "i"+x+"e";}
      if(typeof x==="string")return bytes(x).length+":"+x;
      if(Array.isArray(x))return "l"+x.map(enc).join("")+"e";
      if(x&&typeof x==="object")return "d"+Object.keys(x).sort().map(function(k){return enc(k)+enc(x[k]);}).join("")+"e";
      throw new Error("Bencode has no "+typeof x+" (no bool/null/float)");}
    if(v.mode.indexOf("JSON")===0)return enc(jsonIn(v.txt));
    var s=v.txt.trim(),pos=0;
    function parse(){var c=s[pos];
      if(c==="i"){var end=s.indexOf("e",pos);if(end<0)throw new Error("Unterminated integer at "+pos);
        var n=Number(s.slice(pos+1,end));pos=end+1;return n;}
      if(c==="l"||c==="d"){pos++;var arr=[],obj={};
        while(s[pos]!=="e"){if(pos>=s.length)throw new Error("Unterminated "+c);
          if(c==="l")arr.push(parse());else{var k=parse();obj[k]=parse();}}
        pos++;return c==="l"?arr:obj;}
      if(/\d/.test(c)){var colon=s.indexOf(":",pos);var len=Number(s.slice(pos,colon));
        var str=s.substr(colon+1,len);pos=colon+1+len;return str;}
      throw new Error("Unexpected '"+c+"' at position "+pos);}
    var val=parse();
    return JSON.stringify(val,null,2)+(pos<s.length?"\n\n⚠ "+(s.length-pos)+" trailing characters ignored":"");});});

add("e2-016","📨","MessagePack Mini Encoder","Encoding","Encode a JSON value to MessagePack bytes (hex) — see how much smaller than JSON it is.",function(el){
  TA(el,"JSON value",'{"compact":true,"schema":0,"items":[1,2,3],"name":"nexus"}',function(s){
    var v=jsonIn(s),out=[];
    function enc(x){var i;
      if(x===null)out.push(0xc0);
      else if(x===false)out.push(0xc2);
      else if(x===true)out.push(0xc3);
      else if(typeof x==="number"){
        if(Number.isInteger(x)&&x>=0&&x<128)out.push(x);
        else if(Number.isInteger(x)&&x>=-32&&x<0)out.push(0xe0|x);
        else if(Number.isInteger(x)&&x>=0&&x<256)out.push(0xcc,x);
        else if(Number.isInteger(x)&&x>=0&&x<65536)out.push(0xcd,x>>8,x&255);
        else if(Number.isInteger(x)&&x>=-128&&x<128)out.push(0xd0,x&255);
        else{var buf=new DataView(new ArrayBuffer(8));buf.setFloat64(0,x);out.push(0xcb);
          for(i=0;i<8;i++)out.push(buf.getUint8(i));}}
      else if(typeof x==="string"){var b=bytes(x);
        if(b.length<32)out.push(0xa0|b.length);
        else if(b.length<256)out.push(0xd9,b.length);
        else out.push(0xda,b.length>>8,b.length&255);
        b.forEach(function(y){out.push(y);});}
      else if(Array.isArray(x)){if(x.length<16)out.push(0x90|x.length);
        else out.push(0xdc,x.length>>8,x.length&255);x.forEach(enc);}
      else{var ks=Object.keys(x);
        if(ks.length<16)out.push(0x80|ks.length);else out.push(0xde,ks.length>>8,ks.length&255);
        ks.forEach(function(k){enc(k);enc(x[k]);});}}
    enc(v);
    var hex=hexOf(new Uint8Array(out));
    return hex.replace(/(..)/g,"$1 ").trim()+"\n\nMessagePack: "+out.length+" bytes · JSON text: "+bytes(s).length+
      " bytes · saved "+fmt((1-out.length/Math.max(1,bytes(s).length))*100,0)+"%";});});

add("e2-017","🥫","CBOR Mini Encoder","Encoding","Encode JSON to CBOR (RFC 8949, IoT/WebAuthn binary format) as hex with head breakdown.",function(el){
  TA(el,"JSON value",'{"a":1,"b":[2,3],"c":"hi","d":true,"e":null}',function(s){
    var v=jsonIn(s),out=[];
    function head(major,n){var mt=major<<5;
      if(n<24)out.push(mt|n);
      else if(n<256)out.push(mt|24,n);
      else if(n<65536)out.push(mt|25,n>>8,n&255);
      else out.push(mt|26,(n>>>24)&255,(n>>>16)&255,(n>>>8)&255,n&255);}
    function enc(x){var i;
      if(x===null)out.push(0xf6);
      else if(x===false)out.push(0xf4);
      else if(x===true)out.push(0xf5);
      else if(typeof x==="number"){
        if(Number.isInteger(x)&&x>=0)head(0,x);
        else if(Number.isInteger(x))head(1,-1-x);
        else{var buf=new DataView(new ArrayBuffer(8));buf.setFloat64(0,x);out.push(0xfb);
          for(i=0;i<8;i++)out.push(buf.getUint8(i));}}
      else if(typeof x==="string"){var b=bytes(x);head(3,b.length);b.forEach(function(y){out.push(y);});}
      else if(Array.isArray(x)){head(4,x.length);x.forEach(enc);}
      else{var ks=Object.keys(x);head(5,ks.length);ks.forEach(function(k){enc(k);enc(x[k]);});}}
    enc(v);
    return hexOf(new Uint8Array(out)).replace(/(..)/g,"$1 ").trim()+
      "\n\nCBOR: "+out.length+" bytes · JSON: "+bytes(s).length+" bytes"+
      "\nMajor types: 0=uint 1=negint 3=text 4=array 5=map 7=simple/float. First byte 0x"+out[0].toString(16)+
      " = major "+(out[0]>>5)+", info "+(out[0]&31)+".";});});

add("e2-018","🔟","BCD Packed Decimal Codec","Encoding","Binary-coded decimal: pack digits two-per-byte (clocks, calculators, old mainframes).",function(el){
  FIELDS(el,[["mode","Mode","Digits → packed BCD","select",["Digits → packed BCD","Hex bytes → digits"]],
    ["val","Value","20261227","text"]],function(v){
    if(v.mode.indexOf("Hex")===0){var b=unhex(v.val),digits="",bad=[];
      b.forEach(function(x,i){var hi=x>>4,lo=x&15;
        if(hi>9||lo>9)bad.push("byte "+i+" (0x"+x.toString(16)+") has a nibble > 9 — not valid BCD");
        digits+=hi+""+lo;});
      return digits+(bad.length?"\n\n⚠ "+bad.join("\n"):"\n\nAll nibbles valid ✓");}
    var s=v.val.replace(/\D/g,"");if(!s)throw new Error("Enter some digits");
    var padded=s.length%2?"0"+s:s,out=[];
    for(var i=0;i<padded.length;i+=2)out.push((Number(padded[i])<<4)|Number(padded[i+1]));
    return "Packed:  "+hexOf(new Uint8Array(out)).toUpperCase().replace(/(..)/g,"$1 ").trim()+
      "\nUnpacked (1 digit/byte): "+s.split("").map(function(d){return "0"+d;}).join(" ")+
      "\n\n"+s.length+" digits in "+out.length+" bytes packed vs "+s.length+" unpacked.";});});

add("e2-019","🪞","Gray Code Converter","Encoding","Reflected binary Gray code — one bit flips per step (rotary encoders, Karnaugh maps).",function(el){
  FIELDS(el,[["val","Decimal value",13,"number"],["bits","Bits",5,"range",[2,16]]],function(v){
    var n=Math.max(0,Math.floor(num(v.val,0))),bits=Number(v.bits),max=Math.pow(2,bits)-1;
    if(n>max)return "⚠ "+n+" needs more than "+bits+" bits (max "+max+"). Raise the bit width.";
    var gray=n^(n>>1);
    function bin(x){return x.toString(2).padStart(bits,"0");}
    var seq=[];for(var i=0;i<=Math.min(max,31);i++)seq.push(i+":"+bin(i^(i>>1)));
    return "Decimal  "+n+"\nBinary   "+bin(n)+"\nGray     "+bin(gray)+"  (= binary XOR binary>>1)\n"+
      "Gray→bin check: "+(function(g){var r=g;while(g>>=1)r^=g;return r;})(gray)+
      "\n\nSequence 0…"+Math.min(max,31)+":\n"+seq.join("  ")+
      "\n\nNeighbouring Gray codes differ in exactly 1 bit — no glitchy multi-bit jumps.";});});

add("e2-020","➖","Two's Complement Explorer","Encoding","Signed integers at any width: range, sign bit, negation, overflow when adding.",function(el){
  FIELDS(el,[["a","Value A",-42,"number"],["b","Value B (to add)",100,"number"],
    ["bits","Bit width","8","select",["4","8","16","32"]]],function(v){
    var bits=Number(v.bits),mod=Math.pow(2,bits),min=-mod/2,max=mod/2-1;
    function enc(n){var u=((Math.round(n)%mod)+mod)%mod;
      return {u:u,bin:u.toString(2).padStart(bits,"0"),hex:"0x"+u.toString(16).toUpperCase().padStart(bits/4,"0")};}
    function dec(u){return u>=mod/2?u-mod:u;}
    var A=enc(num(v.a)),B=enc(num(v.b)),sumU=(A.u+B.u)%mod,sum=dec(sumU);
    var trueSum=Math.round(num(v.a))+Math.round(num(v.b));
    return bits+"-bit signed range: "+min+" … "+max+"\n\n"+
      "A = "+v.a+"  →  "+A.bin+"  "+A.hex+"  (unsigned "+A.u+")\n"+
      "B = "+v.b+"  →  "+B.bin+"  "+B.hex+"  (unsigned "+B.u+")\n"+
      "−A (flip bits + 1) = "+enc(-Math.round(num(v.a))).bin+"\n\n"+
      "A + B in "+bits+" bits = "+sumU.toString(2).padStart(bits,"0")+" = "+sum+
      (sum!==trueSum?"  ⚠ OVERFLOW (true sum "+trueSum+" is outside "+min+"…"+max+")":"  ✓ no overflow");});});

add("e2-021","🎯","IEEE-754 Float Inspector","Encoding","See sign / exponent / mantissa bits of a double or float, and why 0.1+0.2 ≠ 0.3.",function(el){
  FIELDS(el,[["val","Number","0.1","text"],
    ["prec","Precision","64-bit double","select",["64-bit double","32-bit float"]]],function(v){
    var n=parseFloat(v.val);if(v.val.trim()===""||isNaN(n))throw new Error("Enter a number (try 0.1, 1e308, Infinity, NaN)");
    var is64=v.prec.indexOf("64")===0,buf=new DataView(new ArrayBuffer(8));
    if(is64)buf.setFloat64(0,n);else buf.setFloat32(0,n);
    var hex="",i;for(i=0;i<(is64?8:4);i++)hex+=buf.getUint8(i).toString(16).padStart(2,"0");
    var bits=BigInt("0x"+hex),total=is64?64n:32n,expBits=is64?11n:8n,manBits=total-1n-expBits;
    var sign=bits>>(total-1n),exp=(bits>>manBits)&((1n<<expBits)-1n),man=bits&((1n<<manBits)-1n);
    var bias=is64?1023:127,stored=is64?n:Math.fround(n);
    return "Hex bits   0x"+hex.toUpperCase()+"\n"+
      "Sign       "+sign+" ("+(sign?"negative":"positive")+")\n"+
      "Exponent   raw "+exp+" → "+(Number(exp)-bias)+" (bias "+bias+")"+(exp===0n?"  [subnormal/zero]":exp===(1n<<expBits)-1n?"  [Infinity/NaN]":"")+"\n"+
      "Mantissa   "+man.toString(2).padStart(Number(manBits),"0")+"\n"+
      "Stored     "+stored.toPrecision(17)+"\n"+
      "Exact?     "+(stored===n&&String(stored)===String(n)?"representable exactly":"no — binary fractions can't hold most decimals")+
      "\n\n0.1 + 0.2 = "+(0.1+0.2)+" in every IEEE-754 language.";});});

add("e2-022","🔀","Endianness Byte Swapper","Encoding","Swap byte order of 16/32/64-bit values — network order vs host order, GUID fields.",function(el){
  FIELDS(el,[["val","Hex value","0xDEADBEEF","text"],
    ["width","Width","32-bit","select",["16-bit","32-bit","64-bit"]]],function(v){
    var s=v.val.trim().replace(/^0x/i,"").replace(/[^0-9a-f]/gi,"");
    var bytesN=Number(v.width)/8;
    if(!s)throw new Error("Enter a hex value");
    s=s.padStart(bytesN*2,"0").slice(-bytesN*2);
    var b=unhex(s),rev=Array.from(b).reverse();
    var dec=BigInt("0x"+s),decRev=BigInt("0x"+hexOf(new Uint8Array(rev)));
    return "Input            0x"+s.toUpperCase()+"  ("+dec+")\n"+
      "Bytes            "+Array.from(b).map(function(x){return x.toString(16).padStart(2,"0").toUpperCase();}).join(" ")+"\n"+
      "Byte-swapped     0x"+hexOf(new Uint8Array(rev)).toUpperCase()+"  ("+decRev+")\n\n"+
      "Big-endian (network order) stores most-significant byte first;\n"+
      "little-endian (x86/ARM default) stores least-significant first.\n"+
      "Same "+bytesN+" bytes, read the other way, become the swapped value.";});});

/* ================= DEVELOPER TOOLS ================= */

add("e2-023","🔍","Regex Escaper & Literal Builder","Developer tools","Escape any literal text for safe use inside a RegExp, with a live self-test.",function(el){
  TA(el,"Literal text to match","Price: $5.00 (50% off!) [today only] a+b=c",function(s){
    var escRe=s.replace(/[.*+?^${}()|[\]\\]/g,"\\$&");
    var test=new RegExp(escRe).test(s);
    return "/"+escRe+"/\n\nJavaScript:  new RegExp("+JSON.stringify(escRe)+")\n"+
      "Python:      re.escape("+JSON.stringify(s)+") → "+JSON.stringify(escRe)+"\n"+
      "Self-test (pattern matches the literal): "+(test?"✓ yes":"✗ FAILED")+
      "\n\nEscaped characters: "+(s.match(/[.*+?^${}()|[\]\\]/g)||[]).join(" ")||"(none needed)";},3);});

add("e2-024","🗂️","Glob → RegExp Converter","Developer tools","Turn shell globs (*, ?, **, {a,b}, [a-z]) into anchored regular expressions and test paths.",function(el){
  FIELDS(el,[["glob","Glob pattern","src/**/*.{js,ts}","text"],
    ["paths","Test paths (one per line)","src/app.js\nsrc/deep/nested/util.ts\nsrc/style.css\nlib/app.js","textarea"]],function(v){
    function globToRe(g){var out="",i=0;
      while(i<g.length){var c=g[i];
        if(c==="*"){if(g[i+1]==="*"){if(g[i+2]==="/"){out+="(?:.*/)?";i+=3;}else{out+=".*";i+=2;}}
          else{out+="[^/]*";i++;}}
        else if(c==="?"){out+="[^/]";i++;}
        else if(c==="{"){var end=g.indexOf("}",i);if(end<0){out+="\\{";i++;}
          else{out+="(?:"+g.slice(i+1,end).split(",").map(globToRe).join("|")+")";i=end+1;}}
        else if(c==="["){var end2=g.indexOf("]",i);if(end2<0){out+="\\[";i++;}
          else{var inner=g.slice(i+1,end2);if(inner[0]==="!")inner="^"+inner.slice(1);
            out+="["+inner.replace(/\\/g,"\\\\")+"]";i=end2+1;}}
        else{out+=c.replace(/[.+^$()|\\]/g,"\\$&");i++;}}
      return out;}
    var re=new RegExp("^"+globToRe(v.glob)+"$");
    return "/"+re.source+"/\n\n"+lines(v.paths).filter(function(p){return p.trim();}).map(function(p){
      return (re.test(p.trim())?"✓ ":"✗ ")+p.trim();}).join("\n");});});

add("e2-025","🎨","CSS Identifier Escaper","Developer tools","CSS.escape() for class/ID names with digits, spaces and punctuation — plus manual rules.",function(el){
  TA(el,"Identifier (class, id, custom property…)","123 bad:class.name --weird",function(s){
    return lines(s).filter(function(x){return x.trim();}).map(function(line){
      var id=line.trim(),escaped=(window.CSS&&CSS.escape)?CSS.escape(id):id;
      return id+"\n  → ."+escaped+"\n  → document.querySelector("+JSON.stringify("."+escaped)+")\n"+
        "  Valid unescaped? "+(/^-?[A-Za-z_][A-Za-z0-9_-]*$/.test(id)?"yes":"no — escaping required");}).join("\n\n");},3);});

add("e2-026","🐚","Shell Quote Builder","Developer tools","Safely quote arguments for bash, PowerShell and Windows cmd — no injection surprises.",function(el){
  TA(el,"Argument (one per line)","it's a file with spaces.txt\n$HOME; rm -rf /\nplain-arg",function(s){
    return lines(s).filter(function(x){return x.length;}).map(function(a){
      var bash="'"+a.replace(/'/g,"'\\''")+"'";
      var ps="'"+a.replace(/'/g,"''")+"'";
      var cmd='"'+a.replace(/"/g,'\\"')+'"';
      var safe=/^[A-Za-z0-9_@%+=:,.\/-]+$/.test(a);
      return a+"\n  bash:       "+(safe?a+"  (already safe)":bash)+
        "\n  PowerShell: "+ps+"\n  cmd.exe:    "+cmd;}).join("\n\n")+
      "\n\nRule of thumb: single quotes stop all expansion in bash/PowerShell; cmd has no real quoting — avoid %VAR% in names.";});});

add("e2-027","🗄️","SQL Literal Escaper","Developer tools","Quote strings for SQL dialects and build safe IN-lists — and why parameters beat escaping.",function(el){
  FIELDS(el,[["dialect","Dialect","PostgreSQL / standard","select",
      ["PostgreSQL / standard","MySQL","SQL Server","SQLite"]],
    ["vals","Values (one per line)","O'Brien\nback\\slash\n100%_wild\nplain","textarea"]],function(v){
    function q(s){if(v.dialect==="MySQL")return "'"+s.replace(/\\/g,"\\\\").replace(/'/g,"\\'")+"'";
      if(v.dialect==="SQL Server")return "N'"+s.replace(/'/g,"''")+"'";
      return "'"+s.replace(/'/g,"''")+"'";}
    var vals=lines(v.vals).filter(function(x){return x.length;});
    return vals.map(function(s){return s+"  →  "+q(s);}).join("\n")+
      "\n\nIN list:  WHERE name IN ("+vals.map(q).join(", ")+")"+
      "\nLIKE-safe: "+vals.map(function(s){return q(s.replace(/[%_\\]/g,"\\$&"));}).join(", ")+"  (with ESCAPE '\\')"+
      "\n\n⚠ Escaping is a fallback. Parameterised queries ($1, ?) are the real fix for injection.";});});

add("e2-028","🐍","Python Literal Builder","Developer tools","Turn JSON/text into valid Python literals (repr) — True/None, tuples, raw strings.",function(el){
  FIELDS(el,[["mode","Mode","JSON → Python literal","select",["JSON → Python literal","Text → repr / raw string"]],
    ["txt","Input",'{"name":"Ada","admin":true,"tags":["x","y"],"score":null,"pi":3.14}',"textarea"]],function(v){
    function py(x){if(x===null)return "None";if(x===true)return "True";if(x===false)return "False";
      if(typeof x==="number")return String(x);
      if(typeof x==="string")return "'"+x.replace(/\\/g,"\\\\").replace(/'/g,"\\'").replace(/\n/g,"\\n")+"'";
      if(Array.isArray(x))return "["+x.map(py).join(", ")+"]";
      return "{"+Object.keys(x).map(function(k){return py(k)+": "+py(x[k]);}).join(", ")+"}";}
    if(v.mode.indexOf("JSON")===0)return py(jsonIn(v.txt));
    var s=v.txt;
    return "repr:   '"+s.replace(/\\/g,"\\\\").replace(/'/g,"\\'").replace(/\n/g,"\\n").replace(/\t/g,"\\t")+"'\n"+
      "raw:    r'"+s.replace(/'/g,"\\'")+"'"+"  (raw keeps backslashes literal — great for regex/paths)\n"+
      "bytes:  b'"+s.replace(/[^\x20-\x7e]/g,function(c){return "\\x"+c.charCodeAt(0).toString(16).padStart(2,"0");})+"'";});});

function jsonFields(s){var v=jsonIn(s);
  if(Array.isArray(v))v=v[0]||{};
  if(!v||typeof v!=="object")throw new Error("Paste a JSON object (or array of objects)");
  return v;}
var SAMPLE_JSON='{\n  "id": 42,\n  "user_name": "ada_lovelace",\n  "email": "ada@example.com",\n  "is_admin": true,\n  "score": 98.5,\n  "tags": ["math", "code"],\n  "address": {"city": "London", "zip": "SW1A"},\n  "deleted_at": null\n}';

add("e2-029","🐹","JSON → Go Struct","Developer tools","Generate a Go struct with json tags from a sample JSON object, nested structs included.",function(el){
  FIELDS(el,[["name","Struct name","User","text"],["txt","Sample JSON",SAMPLE_JSON,"textarea"]],function(v){
    var structs=[];
    function goType(x,field){if(x===null)return "interface{}";
      if(typeof x==="boolean")return "bool";
      if(typeof x==="number")return Number.isInteger(x)?"int64":"float64";
      if(typeof x==="string")return /^\d{4}-\d{2}-\d{2}T/.test(x)?"time.Time":"string";
      if(Array.isArray(x))return "[]"+(x.length?goType(x[0],field):"interface{}");
      var name=pascal(field);structs.push([name,x]);return name;}
    function build(name,obj){var body=Object.keys(obj).map(function(k){
        return "\t"+pascal(k)+" "+goType(obj[k],k)+' `json:"'+k+(obj[k]===null?",omitempty":"")+'"`';}).join("\n");
      return "type "+name+" struct {\n"+body+"\n}";}
    var main=build(pascal(v.name||"Root"),jsonFields(v.txt)),extra=[];
    while(structs.length){var s=structs.shift();extra.push(build(s[0],s[1]));}
    return "package main\n\n"+main+(extra.length?"\n\n"+extra.join("\n\n"):"");});});

add("e2-030","🦀","JSON → Rust Struct (serde)","Developer tools","Generate serde-derive Rust structs with rename attributes from sample JSON.",function(el){
  FIELDS(el,[["name","Struct name","User","text"],["txt","Sample JSON",SAMPLE_JSON,"textarea"]],function(v){
    var structs=[];
    function rsType(x,field){if(x===null)return "Option<serde_json::Value>";
      if(typeof x==="boolean")return "bool";
      if(typeof x==="number")return Number.isInteger(x)?(x<0?"i64":"u64"):"f64";
      if(typeof x==="string")return "String";
      if(Array.isArray(x))return "Vec<"+(x.length?rsType(x[0],field):"serde_json::Value")+">";
      var name=pascal(field);structs.push([name,x]);return name;}
    function build(name,obj){var body=Object.keys(obj).map(function(k){
        var field=snake(k);if(/^(type|ref|match|box|move)$/.test(field))field+="r#"+field,field="r#"+snake(k);
        var rename=field.replace(/^r#/,"")!==k?'    #[serde(rename = "'+k+'")]\n':"";
        return rename+"    pub "+field+": "+rsType(obj[k],k)+",";}).join("\n");
      return "#[derive(Debug, Serialize, Deserialize)]\npub struct "+name+" {\n"+body+"\n}";}
    var main=build(pascal(v.name||"Root"),jsonFields(v.txt)),extra=[];
    while(structs.length){var s=structs.shift();extra.push(build(s[0],s[1]));}
    return "use serde::{Deserialize, Serialize};\n\n"+main+(extra.length?"\n\n"+extra.join("\n\n"):"");});});

add("e2-031","☕","JSON → Java Record","Developer tools","Generate a Java 17+ record (with Jackson annotations) from sample JSON.",function(el){
  FIELDS(el,[["name","Record name","User","text"],["txt","Sample JSON",SAMPLE_JSON,"textarea"]],function(v){
    var nested=[];
    function jType(x,field){if(x===null)return "Object";
      if(typeof x==="boolean")return "boolean";
      if(typeof x==="number")return Number.isInteger(x)?"long":"double";
      if(typeof x==="string")return "String";
      if(Array.isArray(x))return "List<"+(x.length?box(jType(x[0],field)):"Object")+">";
      var name=pascal(field);nested.push([name,x]);return name;}
    function box(t){return {long:"Long",double:"Double",boolean:"Boolean"}[t]||t;}
    function build(name,obj){var parts=Object.keys(obj).map(function(k){
        var field=camel(k);
        return (field!==k?'@JsonProperty("'+k+'") ':"")+jType(obj[k],k)+" "+field;});
      return "public record "+name+"("+parts.join(", ")+") {}";}
    var main=build(pascal(v.name||"Root"),jsonFields(v.txt)),extra=[];
    while(nested.length){var s=nested.shift();extra.push(build(s[0],s[1]));}
    return "import com.fasterxml.jackson.annotation.JsonProperty;\nimport java.util.List;\n\n"+
      main+(extra.length?"\n\n"+extra.join("\n"):"");});});

add("e2-032","♯","JSON → C# Class","Developer tools","Generate C# classes with System.Text.Json attributes from sample JSON.",function(el){
  FIELDS(el,[["name","Class name","User","text"],["txt","Sample JSON",SAMPLE_JSON,"textarea"]],function(v){
    var nested=[];
    function csType(x,field){if(x===null)return "object?";
      if(typeof x==="boolean")return "bool";
      if(typeof x==="number")return Number.isInteger(x)?"long":"double";
      if(typeof x==="string")return "string";
      if(Array.isArray(x))return "List<"+(x.length?csType(x[0],field):"object")+">";
      var name=pascal(field);nested.push([name,x]);return name;}
    function build(name,obj){var body=Object.keys(obj).map(function(k){
        return '    [JsonPropertyName("'+k+'")]\n    public '+csType(obj[k],k)+" "+pascal(k)+" { get; set; }"+
          (typeof obj[k]==="string"?' = "";':"");}).join("\n\n");
      return "public class "+name+"\n{\n"+body+"\n}";}
    var main=build(pascal(v.name||"Root"),jsonFields(v.txt)),extra=[];
    while(nested.length){var s=nested.shift();extra.push(build(s[0],s[1]));}
    return "using System.Collections.Generic;\nusing System.Text.Json.Serialization;\n\n"+
      main+(extra.length?"\n\n"+extra.join("\n\n"):"");});});

add("e2-033","🗃️","JSON → SQL CREATE TABLE","Developer tools","Infer column types from sample JSON and emit CREATE TABLE for Postgres/MySQL/SQLite.",function(el){
  FIELDS(el,[["table","Table name","users","text"],
    ["dialect","Dialect","PostgreSQL","select",["PostgreSQL","MySQL","SQLite"]],
    ["txt","Sample JSON (object or array of objects)",
      '[{"id":1,"user_name":"ada","email":"ada@example.com","is_admin":true,"score":98.5,"created_at":"2026-12-27T10:00:00Z","bio":null},'+
      '{"id":2,"user_name":"bob","email":"bob@example.com","is_admin":false,"score":80,"created_at":"2026-12-26T09:00:00Z","bio":"hi"}]',"textarea"]],
    function(v){
    var rows=jsonIn(v.txt);if(!Array.isArray(rows))rows=[rows];
    var cols={};rows.forEach(function(r){Object.keys(r||{}).forEach(function(k){
      (cols[k]=cols[k]||[]).push(r[k]);});});
    function sqlType(vals){var nonNull=vals.filter(function(x){return x!==null&&x!==undefined;});
      if(!nonNull.length)return "TEXT";
      if(nonNull.every(function(x){return typeof x==="boolean";}))
        return v.dialect==="PostgreSQL"?"BOOLEAN":"TINYINT(1)";
      if(nonNull.every(function(x){return typeof x==="number"&&Number.isInteger(x);}))
        return nonNull.some(function(x){return Math.abs(x)>2147483647;})?"BIGINT":"INTEGER";
      if(nonNull.every(function(x){return typeof x==="number";}))
        return v.dialect==="PostgreSQL"?"DOUBLE PRECISION":"DOUBLE";
      if(nonNull.every(function(x){return typeof x==="string"&&/^\d{4}-\d{2}-\d{2}T/.test(x);}))
        return v.dialect==="PostgreSQL"?"TIMESTAMPTZ":"DATETIME";
      if(nonNull.every(function(x){return typeof x==="object";}))
        return v.dialect==="PostgreSQL"?"JSONB":(v.dialect==="MySQL"?"JSON":"TEXT");
      var maxLen=Math.max.apply(null,nonNull.map(function(x){return String(x).length;}));
      return maxLen<=255?"VARCHAR("+Math.max(32,Math.pow(2,Math.ceil(Math.log2(maxLen+1))))+")":"TEXT";}
    var defs=Object.keys(cols).map(function(k){var vals=cols[k];
      var nullable=vals.length<rows.length||vals.some(function(x){return x===null;});
      var pk=k==="id"&&vals.every(function(x){return Number.isInteger(x);});
      return "  "+snake(k)+" "+sqlType(vals)+(pk?" PRIMARY KEY":nullable?"":" NOT NULL");});
    return "CREATE TABLE "+snake(v.table||"my_table")+" (\n"+defs.join(",\n")+"\n);"+
      "\n\nInferred from "+rows.length+" sample row(s). Review VARCHAR sizes and add indexes/foreign keys by hand.";});});

add("e2-034","🛡️","JSON → Zod Schema","Developer tools","Generate a Zod validation schema (with inferred TS type) from sample JSON.",function(el){
  FIELDS(el,[["name","Schema name","userSchema","text"],["txt","Sample JSON",SAMPLE_JSON,"textarea"]],function(v){
    function zod(x,indent){var pad="  ".repeat(indent||0);
      if(x===null)return "z.null()";
      if(typeof x==="boolean")return "z.boolean()";
      if(typeof x==="number")return Number.isInteger(x)?"z.number().int()":"z.number()";
      if(typeof x==="string"){
        if(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(x))return "z.string().email()";
        if(/^https?:\/\//.test(x))return "z.string().url()";
        if(/^\d{4}-\d{2}-\d{2}T/.test(x))return "z.string().datetime()";
        return "z.string()";}
      if(Array.isArray(x))return "z.array("+(x.length?zod(x[0],indent):"z.unknown()")+")";
      var ks=Object.keys(x);
      return "z.object({\n"+ks.map(function(k){
        return pad+"  "+(/^[A-Za-z_$][\w$]*$/.test(k)?k:JSON.stringify(k))+": "+zod(x[k],(indent||0)+1)+",";}).join("\n")+
        "\n"+pad+"})";}
    var name=camel(v.name||"schema");
    return 'import { z } from "zod";\n\nconst '+name+" = "+zod(jsonFields(v.txt),0)+";\n\n"+
      "type "+pascal(name.replace(/Schema$/,""))+" = z.infer<typeof "+name+">;";});});

add("e2-035","◈","JSON → GraphQL Type","Developer tools","Generate GraphQL SDL types from sample JSON, nested types and lists included.",function(el){
  FIELDS(el,[["name","Type name","User","text"],["txt","Sample JSON",SAMPLE_JSON,"textarea"]],function(v){
    var nested=[];
    function gType(x,field){if(x===null)return "String";
      if(typeof x==="boolean")return "Boolean";
      if(typeof x==="number")return Number.isInteger(x)?"Int":"Float";
      if(typeof x==="string")return field==="id"||/_id$/.test(field)?"ID":"String";
      if(Array.isArray(x))return "["+(x.length?gType(x[0],field):"String")+"]";
      var name=pascal(field);nested.push([name,x]);return name;}
    function build(name,obj){return "type "+name+" {\n"+Object.keys(obj).map(function(k){
        return "  "+camel(k)+": "+gType(obj[k],k)+(obj[k]===null?"":"!");}).join("\n")+"\n}";}
    var main=build(pascal(v.name||"Root"),jsonFields(v.txt)),extra=[];
    while(nested.length){var s=nested.shift();extra.push(build(s[0],s[1]));}
    return main+(extra.length?"\n\n"+extra.join("\n\n"):"")+
      "\n\n! = non-null (inferred because the sample had a value — relax where the API can return null).";});});

add("e2-036","📥","CSV → SQL INSERT Generator","Developer tools","Turn CSV rows into batched INSERT statements with type detection and escaping.",function(el){
  FIELDS(el,[["table","Table name","users","text"],["batch","Rows per INSERT",2,"number"],
    ["txt","CSV (with header)","id,name,email,score,active\n1,Ada Lovelace,ada@example.com,98.5,true\n2,Bob O'Brien,bob@example.com,80,false\n3,Cyd,,72.25,true","textarea"]],
    function(v){
    var rows=csvParse(v.txt);if(rows.length<2)throw new Error("Need a header row plus data");
    var head=rows[0].map(function(h){return snake(h.trim());}),data=rows.slice(1);
    function lit(s){s=s.trim();if(s==="")return "NULL";
      if(/^-?\d+(\.\d+)?$/.test(s))return s;
      if(/^(true|false)$/i.test(s))return s.toUpperCase();
      return "'"+s.replace(/'/g,"''")+"'";}
    var batch=Math.max(1,Math.floor(num(v.batch,100))),out=[];
    for(var i=0;i<data.length;i+=batch){
      out.push("INSERT INTO "+snake(v.table||"my_table")+" ("+head.join(", ")+") VALUES\n"+
        data.slice(i,i+batch).map(function(r){return "  ("+head.map(function(_,j){return lit(r[j]||"");}).join(", ")+")";}).join(",\n")+";");}
    return out.join("\n\n")+"\n\n-- "+data.length+" rows, "+head.length+" columns";});});

add("e2-037","📋","SQL WHERE IN List Builder","Developer tools","Paste a messy column of values → clean, deduped, quoted IN (...) list with counts.",function(el){
  FIELDS(el,[["kind","Value type","Auto-detect","select",["Auto-detect","Strings","Numbers"]],
    ["txt","Values (one per line, commas OK)","ada@example.com, bob@example.com\nada@example.com\n'cyd@example.com'\n  dan@example.com  ","textarea"]],
    function(v){
    var raw=v.txt.split(/[\n,;]+/).map(function(s){return s.trim().replace(/^['"]|['"]$/g,"");}).filter(Boolean);
    var seen={},vals=[];raw.forEach(function(s){if(!seen[s]){seen[s]=1;vals.push(s);}});
    var numeric=v.kind==="Numbers"||(v.kind==="Auto-detect"&&vals.every(function(s){return /^-?\d+(\.\d+)?$/.test(s);}));
    var list=vals.map(function(s){return numeric?s:"'"+s.replace(/'/g,"''")+"'";});
    var chunked=[];for(var i=0;i<list.length;i+=8)chunked.push(list.slice(i,i+8).join(", "));
    return "IN (\n  "+chunked.join(",\n  ")+"\n)\n\n"+vals.length+" unique values ("+
      (raw.length-vals.length)+" duplicates removed), treated as "+(numeric?"numbers":"strings")+
      (vals.length>1000?"\n⚠ Over 1000 values — Oracle caps IN lists at 1000; use a temp table / ANY(array).":"");});});

add("e2-038","🚀","REST Endpoint Scaffolder","Developer tools","Generate Express + FastAPI route skeletons with validation and error handling.",function(el){
  FIELDS(el,[["res","Resource (plural)","projects","text"],
    ["ops","Operations","CRUD","select",["CRUD","Read-only (list+get)","Create + list"]],
    ["auth","Require auth",true,"checkbox"]],function(v){
    var res=kebab(v.res||"items"),one=res.replace(/s$/,""),One=pascal(one);
    var auth=v.auth?"requireAuth, ":"";
    var express='// Express\nconst router = require("express").Router();\n';
    express+='router.get("/", '+auth+'async (req, res) => {\n  const items = await db.'+camel(res)+'.findMany({ take: 50 });\n  res.json({ data: items });\n});\n';
    if(v.ops!=="Create + list")express+='router.get("/:id", '+auth+'async (req, res) => {\n  const item = await db.'+camel(res)+'.findUnique({ where: { id: req.params.id } });\n  if (!item) return res.status(404).json({ error: "'+One+' not found" });\n  res.json({ data: item });\n});\n';
    if(v.ops!=="Read-only (list+get)")express+='router.post("/", '+auth+'async (req, res) => {\n  const parsed = '+camel(one)+'Schema.safeParse(req.body);\n  if (!parsed.success) return res.status(422).json({ error: parsed.error.flatten() });\n  const created = await db.'+camel(res)+'.create({ data: parsed.data });\n  res.status(201).json({ data: created });\n});\n';
    if(v.ops==="CRUD")express+='router.patch("/:id", '+auth+'async (req, res) => { /* validate partial, update, 404 if missing */ });\nrouter.delete("/:id", '+auth+'async (req, res) => { /* delete, then res.status(204).end() */ });\n';
    express+="module.exports = router;";
    var fast='# FastAPI\nfrom fastapi import APIRouter, HTTPException'+(v.auth?", Depends":"")+'\nrouter = APIRouter(prefix="/'+res+'", tags=["'+res+'"])\n\n';
    fast+='@router.get("/")\nasync def list_'+snake(res)+'('+(v.auth?"user=Depends(current_user)":"")+'):\n    return {"data": await db.list_'+snake(res)+'()}\n';
    if(v.ops!=="Create + list")fast+='\n@router.get("/{id}")\nasync def get_'+snake(one)+'(id: str'+(v.auth?", user=Depends(current_user)":"")+'):\n    item = await db.get_'+snake(one)+'(id)\n    if not item:\n        raise HTTPException(404, "'+One+' not found")\n    return {"data": item}\n';
    if(v.ops!=="Read-only (list+get)")fast+='\n@router.post("/", status_code=201)\nasync def create_'+snake(one)+'(payload: '+One+'In'+(v.auth?", user=Depends(current_user)":"")+'):\n    return {"data": await db.create_'+snake(one)+'(payload)}\n';
    return express+"\n\n"+fast;});});

add("e2-039","🐳","Dockerfile Linter","Developer tools","Paste a Dockerfile: flag latest tags, root user, apt cache bloat, layer-order mistakes.",function(el){
  TA(el,"Dockerfile","FROM node:latest\nWORKDIR /app\nCOPY . .\nRUN npm install\nRUN apt-get update && apt-get install -y curl\nCMD npm start",function(s){
    var issues=[],ls=lines(s),hasUser=false,copyAll=-1,install=-1;
    ls.forEach(function(ln,i){var t=ln.trim(),n=i+1;
      if(/^FROM\s+\S+:latest/i.test(t)||/^FROM\s+[^\s:]+$/i.test(t)&&!/scratch/i.test(t))
        issues.push("Line "+n+": unpinned base image — pin a version (and ideally a digest) for reproducible builds.");
      if(/^USER\s+(?!root\b)/i.test(t))hasUser=true;
      if(/^COPY\s+\.\s/i.test(t))copyAll=n;
      if(/npm (install|ci)|pip install|yarn install/.test(t))install=n;
      if(/apt-get install/.test(t)&&!/rm -rf \/var\/lib\/apt\/lists/.test(s))
        issues.push("Line "+n+": apt-get install without cleaning /var/lib/apt/lists/* — image bloat.");
      if(/apt-get update/.test(t)&&!/apt-get install/.test(t))
        issues.push("Line "+n+": apt-get update in its own layer goes stale — combine with install in one RUN.");
      if(/^ADD\s+https?:/i.test(t))issues.push("Line "+n+": ADD from URL is opaque — use curl + checksum verification instead.");
      if(/^RUN\s+.*(curl|wget).*\| *(sh|bash)/.test(t))issues.push("Line "+n+": piping a download into a shell — pin and verify the script first.");
      if(/^(ENV|ARG)\s+.*(PASSWORD|SECRET|TOKEN|KEY)=/i.test(t))issues.push("Line "+n+": secret baked into image layers — use build secrets / runtime env.");
      if(/^CMD\s+(?!\[)/.test(t))issues.push("Line "+n+": shell-form CMD — prefer exec form CMD [\"npm\",\"start\"] so signals reach your app.");});
    if(!hasUser)issues.push("No non-root USER — container runs as root. Add: RUN useradd -m app && USER app");
    if(copyAll>0&&install>copyAll)issues.push("COPY . . (line "+copyAll+") before dependency install (line "+install+") busts the cache on every code change — copy package.json/lockfile first, install, then copy source.");
    if(!/HEALTHCHECK/i.test(s))issues.push("No HEALTHCHECK — orchestrators can't tell hung from healthy (optional for batch jobs).");
    return issues.length?"⚠ "+issues.length+" finding(s):\n\n• "+issues.join("\n• "):"✅ No common Dockerfile issues found. Still scan the image (e.g. trivy) before shipping.";});});

add("e2-040","⚙️","GitHub Actions Workflow Builder","Developer tools","Build a CI workflow YAML: triggers, runtime matrix, caching, test command.",function(el){
  FIELDS(el,[["name","Workflow name","CI","text"],
    ["runtime","Runtime","Node.js","select",["Node.js","Python","Go","Rust"]],
    ["versions","Versions (comma list)","20, 22","text"],
    ["cmd","Test command","npm test","text"],
    ["push","Run on push to main",true,"checkbox"],
    ["pr","Run on pull requests",true,"checkbox"]],function(v){
    var vers=v.versions.split(",").map(function(s){return s.trim();}).filter(Boolean);
    var setup={"Node.js":['      - uses: actions/setup-node@v4\n        with:\n          node-version: ${{ matrix.version }}\n          cache: npm',
        "      - run: npm ci"],
      "Python":['      - uses: actions/setup-python@v5\n        with:\n          python-version: ${{ matrix.version }}\n          cache: pip',
        "      - run: pip install -r requirements.txt"],
      "Go":['      - uses: actions/setup-go@v5\n        with:\n          go-version: ${{ matrix.version }}',
        "      - run: go mod download"],
      "Rust":['      - uses: dtolnay/rust-toolchain@stable\n        with:\n          toolchain: ${{ matrix.version }}',
        "      - run: cargo fetch"]}[v.runtime];
    var on=[];if(v.push)on.push("  push:\n    branches: [main]");
    if(v.pr)on.push("  pull_request:");
    if(!on.length)on.push("  workflow_dispatch:");
    return "name: "+v.name+"\n\non:\n"+on.join("\n")+"\n\njobs:\n  test:\n    runs-on: ubuntu-latest\n"+
      "    strategy:\n      fail-fast: false\n      matrix:\n        version: ["+vers.map(function(x){return '"'+x+'"';}).join(", ")+"]\n"+
      "    steps:\n      - uses: actions/checkout@v4\n"+setup[0]+"\n"+setup[1]+"\n      - run: "+v.cmd+"\n";});});

add("e2-041","📘","tsconfig Builder","Developer tools","Pick strictness, module system and target → a sane tsconfig.json with explanations.",function(el){
  FIELDS(el,[["preset","Preset","Strict app (recommended)","select",
      ["Strict app (recommended)","Library (declarations)","Legacy / lenient","Node ESM"]],
    ["target","Target","ES2022","select",["ES2020","ES2022","ESNext"]],
    ["paths","Path alias @/* → src/*",true,"checkbox"]],function(v){
    var o={compilerOptions:{target:v.target,lib:[v.target,"DOM","DOM.Iterable"],
      module:"ESNext",moduleResolution:"bundler",strict:true,noUncheckedIndexedAccess:true,
      exactOptionalPropertyTypes:true,noFallthroughCasesInSwitch:true,
      forceConsistentCasingInFileNames:true,skipLibCheck:true,isolatedModules:true,
      esModuleInterop:true,resolveJsonModule:true,noEmit:true}};
    if(v.preset.indexOf("Library")===0){o.compilerOptions.declaration=true;
      o.compilerOptions.declarationMap=true;o.compilerOptions.sourceMap=true;
      delete o.compilerOptions.noEmit;o.compilerOptions.outDir="dist";}
    if(v.preset.indexOf("Legacy")===0){o.compilerOptions.strict=false;
      delete o.compilerOptions.noUncheckedIndexedAccess;delete o.compilerOptions.exactOptionalPropertyTypes;}
    if(v.preset==="Node ESM"){o.compilerOptions.module="NodeNext";
      o.compilerOptions.moduleResolution="NodeNext";delete o.compilerOptions.lib;}
    if(v.paths){o.compilerOptions.baseUrl=".";o.compilerOptions.paths={"@/*":["src/*"]};}
    o.include=["src"];
    return JSON.stringify(o,null,2)+"\n\nKey flags: strict = the big safety bundle; noUncheckedIndexedAccess makes arr[i] possibly-undefined; skipLibCheck keeps builds fast.";});});

add("e2-042","💅","Prettier Config Builder","Developer tools","Dial in formatting choices and see a live before/after of your style.",function(el){
  FIELDS(el,[["semi","Semicolons",true,"checkbox"],["single","Single quotes",false,"checkbox"],
    ["width","Print width",80,"range",[60,140,10]],["tab","Tab width",2,"select",["2","4"]],
    ["comma","Trailing commas","all","select",["all","es5","none"]],
    ["arrow","Arrow parens","always","select",["always","avoid"]]],function(v){
    var cfg={semi:v.semi,singleQuote:v.single,printWidth:Number(v.width),
      tabWidth:Number(v.tab),trailingComma:v.comma,arrowParens:v.arrow};
    var q2=v.single?"'":'"',semi=v.semi?";":"";
    var sample="const greet = "+(v.arrow==="avoid"?"name":"(name)")+" => {\n"+
      "  return "+q2+"Hello, "+q2+" + name + "+q2+"!"+q2+semi+"\n}"+semi+"\n"+
      "const config = { host: "+q2+"localhost"+q2+", port: 3000"+(v.comma!=="none"?",":"")+" }"+semi;
    return JSON.stringify(cfg,null,2)+"\n\n// .prettierrc.json — sample in your style:\n"+sample;});});

add("e2-043","🧹","ESLint Flat Config Builder","Developer tools","Generate eslint.config.js (flat config) for JS/TS/React with sensible rule tiers.",function(el){
  FIELDS(el,[["lang","Language","TypeScript","select",["JavaScript","TypeScript"]],
    ["react","React",true,"checkbox"],["strict","Strictness","Recommended","select",["Recommended","Strict","Relaxed"]]],function(v){
    var imports=['import js from "@eslint/js";'];
    if(v.lang==="TypeScript")imports.push('import tseslint from "typescript-eslint";');
    if(v.react)imports.push('import reactHooks from "eslint-plugin-react-hooks";');
    var extendsList=["js.configs.recommended"];
    if(v.lang==="TypeScript")extendsList.push(v.strict==="Strict"?"...tseslint.configs.strict":"...tseslint.configs.recommended");
    var rules=[];
    if(v.strict!=="Relaxed"){rules.push('      "no-console": "warn",');
      rules.push('      "eqeqeq": ["error", "always"],');}
    if(v.strict==="Strict"){rules.push('      "@typescript-eslint/no-explicit-any": "error",');
      rules.push('      "complexity": ["warn", 12],');}
    if(v.react)rules.push('      ...reactHooks.configs.recommended.rules,');
    return imports.join("\n")+"\n\nexport default [\n  { ignores: [\"dist/**\", \"node_modules/**\"] },\n"+
      "  "+extendsList.join(",\n  ")+",\n  {\n    files: [\"**/*."+(v.lang==="TypeScript"?"{ts,tsx}":"{js,jsx}")+"\"],\n"+
      "    rules: {\n"+rules.join("\n")+"\n    },\n  },\n];\n\n"+
      "Install: npm i -D eslint @eslint/js"+(v.lang==="TypeScript"?" typescript-eslint":"")+(v.react?" eslint-plugin-react-hooks":"");});});

add("e2-044","📝","Conventional Commit Builder","Developer tools","Build spec-compliant commit messages and preview the changelog / version bump.",function(el){
  FIELDS(el,[["type","Type","feat","select",["feat","fix","docs","style","refactor","perf","test","build","ci","chore","revert"]],
    ["scope","Scope","auth","text"],["desc","Description","add refresh-token rotation","text"],
    ["breaking","Breaking change",false,"checkbox"],
    ["body","Body (optional)","Tokens now rotate on every use; old tokens are revoked after 30s grace.","textarea"]],function(v){
    var desc=v.desc.trim().replace(/\.$/,"");
    var warn=[];
    if(/^[A-Z]/.test(desc))warn.push("description should start lowercase");
    if(desc.length>72)warn.push("description is "+desc.length+" chars (aim ≤72)");
    if(/^(added|fixed|changed|updated)\b/i.test(desc))warn.push("use imperative mood: 'add', not 'added'");
    var header=v.type+(v.scope.trim()?"("+kebab(v.scope)+")":"")+(v.breaking?"!":"")+": "+desc;
    var bump=v.breaking?"MAJOR":v.type==="feat"?"MINOR":(v.type==="fix"||v.type==="perf")?"PATCH":"none (no release)";
    return header+(v.body.trim()?"\n\n"+v.body.trim():"")+
      (v.breaking?"\n\nBREAKING CHANGE: describe what breaks and the migration path.":"")+
      "\n\nSemver bump: "+bump+"\nChangelog section: "+
      ({feat:"✨ Features",fix:"🐛 Bug Fixes",perf:"⚡ Performance",docs:"📚 Documentation",
        refactor:"♻️ Refactoring"}[v.type]||"(usually hidden)")+
      (warn.length?"\n⚠ "+warn.join("; "):"\n✓ Style checks pass");});});

add("e2-045","📬","HTTP Header Parser & Explainer","Developer tools","Paste raw response headers: parsed table, caching/security notes, duplicates flagged.",function(el){
  TA(el,"Raw headers","HTTP/2 200\ncontent-type: text/html; charset=utf-8\ncache-control: public, max-age=3600, stale-while-revalidate=60\nset-cookie: session=abc; HttpOnly; Secure; SameSite=Lax\nx-content-type-options: nosniff\ncontent-length: 12345",function(s){
    var notes={"content-type":"Media type + charset","cache-control":"Caching directives",
      "set-cookie":"Cookie — check HttpOnly/Secure/SameSite","etag":"Validator for conditional requests",
      "strict-transport-security":"Forces HTTPS (HSTS)","content-security-policy":"XSS mitigation policy",
      "access-control-allow-origin":"CORS: who may read this response","retry-after":"Back-off hint (429/503)",
      "x-content-type-options":"nosniff stops MIME sniffing","content-length":"Body size in bytes",
      "location":"Redirect target","www-authenticate":"Auth challenge","vary":"Cache key dimensions"};
    var seen={},out=[],status="";
    lines(s).forEach(function(ln){var m=ln.match(/^HTTP\/[\d.]+\s+(\d+.*)$/);
      if(m){status="Status: "+m[1];return;}
      var i=ln.indexOf(":");if(i<0)return;
      var name=ln.slice(0,i).trim().toLowerCase(),val=ln.slice(i+1).trim();
      seen[name]=(seen[name]||0)+1;
      out.push(name.padEnd(28)+val+(notes[name]?"\n"+" ".repeat(28)+"↳ "+notes[name]:""));});
    var dupes=Object.keys(seen).filter(function(k){return seen[k]>1&&k!=="set-cookie";});
    var missing=["strict-transport-security","content-security-policy","x-content-type-options"]
      .filter(function(h){return !seen[h];});
    return (status?status+"\n\n":"")+out.join("\n")+
      (dupes.length?"\n\n⚠ Duplicated (last usually wins): "+dupes.join(", "):"")+
      (missing.length?"\n\nMissing security headers: "+missing.join(", "):"\n\n✓ Core security headers present");});});

add("e2-046","🍪","Cookie Header Parser & Builder","Developer tools","Parse Set-Cookie / Cookie headers, audit flags, rebuild with safe defaults.",function(el){
  FIELDS(el,[["mode","Mode","Parse Set-Cookie","select",["Parse Set-Cookie","Build Set-Cookie"]],
    ["txt","Header / name=value","session=eyJhbGciOi; Path=/; Max-Age=3600; HttpOnly; SameSite=Lax","text"]],function(v){
    if(v.mode.indexOf("Build")===0){var parts=v.txt.split("=");
      if(parts.length<2)throw new Error("Enter name=value");
      return "Set-Cookie: "+parts[0].trim()+"="+encodeURIComponent(parts.slice(1).join("=").trim())+
        "; Path=/; Max-Age=3600; HttpOnly; Secure; SameSite=Lax"+
        "\n\nHttpOnly blocks JS access · Secure = HTTPS only · SameSite=Lax blocks most CSRF.";}
    var segs=v.txt.replace(/^Set-Cookie:\s*/i,"").split(";").map(function(x){return x.trim();});
    var first=segs[0],eq=first.indexOf("=");
    var attrs={};segs.slice(1).forEach(function(seg){var i=seg.indexOf("=");
      if(i<0)attrs[seg.toLowerCase()]=true;else attrs[seg.slice(0,i).toLowerCase()]=seg.slice(i+1);});
    var audit=[];
    if(!attrs.httponly)audit.push("⚠ No HttpOnly — JavaScript can read this cookie (XSS = session theft)");
    if(!attrs.secure)audit.push("⚠ No Secure — cookie can travel over plain HTTP");
    if(!attrs.samesite)audit.push("⚠ No SameSite — CSRF exposure (browsers default to Lax)");
    if(attrs.samesite&&/none/i.test(attrs.samesite)&&!attrs.secure)audit.push("✗ SameSite=None REQUIRES Secure or browsers reject it");
    if(attrs["max-age"])audit.push("Expires in "+attrs["max-age"]+"s ("+fmt(num(attrs["max-age"])/3600,2)+"h)");
    if(!attrs["max-age"]&&!attrs.expires)audit.push("Session cookie — cleared when the browser closes");
    return "Name:  "+first.slice(0,eq)+"\nValue: "+first.slice(eq+1)+
      "\nAttrs: "+JSON.stringify(attrs)+"\n\n"+(audit.join("\n")||"✓ Flags look solid");});});

add("e2-047","🏷️","MIME Type Lookup","Developer tools","Extension ↔ MIME type both ways, with charset/compressibility guidance.",function(el){
  var MAP={html:"text/html",css:"text/css",js:"text/javascript",mjs:"text/javascript",json:"application/json",
    png:"image/png",jpg:"image/jpeg",jpeg:"image/jpeg",gif:"image/gif",svg:"image/svg+xml",webp:"image/webp",
    avif:"image/avif",ico:"image/x-icon",pdf:"application/pdf",zip:"application/zip",gz:"application/gzip",
    tar:"application/x-tar",mp3:"audio/mpeg",wav:"audio/wav",ogg:"audio/ogg",mp4:"video/mp4",webm:"video/webm",
    txt:"text/plain",md:"text/markdown",csv:"text/csv",xml:"application/xml",wasm:"application/wasm",
    woff:"font/woff",woff2:"font/woff2",ttf:"font/ttf",otf:"font/otf",doc:"application/msword",
    docx:"application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    xlsx:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    pptx:"application/vnd.openxmlformats-officedocument.presentationml.presentation",
    bin:"application/octet-stream",exe:"application/octet-stream",dmg:"application/octet-stream",
    apk:"application/vnd.android.package-archive",ics:"text/calendar",vcf:"text/vcard",
    yaml:"application/yaml",yml:"application/yaml",toml:"application/toml",sh:"application/x-sh",
    py:"text/x-python",rs:"text/rust",go:"text/x-go",java:"text/x-java",c:"text/x-c",cpp:"text/x-c++"};
  TA(el,"File name, extension, or MIME type","photo.webp\narchive.tar.gz\napplication/json\nstyles.css",function(s){
    return lines(s).filter(function(x){return x.trim();}).map(function(line){var t=line.trim();
      if(t.indexOf("/")>0){var exts=Object.keys(MAP).filter(function(k){return MAP[k]===t.toLowerCase();});
        return t+"  →  ."+(exts.join(", .")||"(unknown)");}
      var ext=t.split(".").pop().toLowerCase().replace(/^\./,"");
      var mime=MAP[ext];
      if(!mime)return t+"  →  unknown extension — serve as application/octet-stream";
      var notes=[];
      if(mime.indexOf("text/")===0||mime==="application/json"||mime==="image/svg+xml")
        notes.push("add ; charset=utf-8", "gzip/brotli compresses well");
      if(/^(image\/(png|jpeg|webp|avif)|video|audio|application\/(zip|gzip|pdf))/.test(mime))
        notes.push("already compressed — skip gzip");
      return t+"  →  "+mime+(notes.length?"  ("+notes.join("; ")+")":"");}).join("\n");},4);});

add("e2-048","🪄","Magic Bytes File Identifier","Developer tools","Identify a file type from its first bytes in hex — extensions lie, signatures don't.",function(el){
  var SIGS=[["89504E47","PNG image"],["FFD8FF","JPEG image"],["47494638","GIF image"],
    ["25504446","PDF document"],["504B0304","ZIP archive (also docx/xlsx/jar/apk)"],
    ["1F8B","GZIP archive"],["425A68","BZIP2 archive"],["FD377A585A00","XZ archive"],
    ["377ABCAF271C","7-Zip archive"],["526172211A07","RAR archive"],["4D5A","Windows EXE/DLL (MZ)"],
    ["7F454C46","ELF executable (Linux)"],["CAFEBABE","Java class / Mach-O fat binary"],
    ["FEEDFACE","Mach-O binary"],["494433","MP3 with ID3 tag"],["FFFB","MP3 audio frame"],
    ["52494646","RIFF container (WAV/WebP/AVI — check bytes 8-11)"],
    ["0000001866747970","MP4/MOV (ftyp box)"],["1A45DFA3","WebM / Matroska"],
    ["4F676753","Ogg container"],["774F4646","WOFF font"],["774F4632","WOFF2 font"],
    ["00010000","TrueType font"],["4F54544F","OpenType font (OTTO)"],
    ["53514C69746520666F726D6174203300","SQLite database"],["3C3F786D6C","XML document"],
    ["3C21444F4354595045","HTML document"],["EFBBBF","UTF-8 BOM text"],
    ["FFFE","UTF-16 LE text"],["FEFF","UTF-16 BE text"],["38425053","Photoshop PSD"],
    ["00000100","ICO icon"],["424D","BMP image"],["49492A00","TIFF (little-endian)"],
    ["4D4D002A","TIFF (big-endian)"]];
  TA(el,"Hex bytes (first 16+ bytes)","89 50 4E 47 0D 0A 1A 0A 00 00 00 0D 49 48 44 52",function(s){
    var hex=s.replace(/[^0-9a-f]/gi,"").toUpperCase();
    if(hex.length<4)return "Paste at least 2 bytes of hex (e.g. from: xxd file | head -1).";
    var hits=SIGS.filter(function(sig){return hex.indexOf(sig[0])===0;});
    var ascii="";for(var i=0;i+1<hex.length&&i<64;i+=2){var c=parseInt(hex.substr(i,2),16);
      ascii+=(c>=32&&c<127)?String.fromCharCode(c):".";}
    return (hits.length?hits.map(function(h){return "✓ "+h[1]+"  (signature "+h[0]+")";}).join("\n")
      :"No known signature matched — could be plain text or an uncommon format.")+
      "\n\nASCII view: "+ascii+"\nBytes given: "+(hex.length/2);},3);});

add("e2-049","🌐","DNS Record Builder","Developer tools","Build A / CNAME / MX / TXT / SPF / DMARC records with validation and TTL guidance.",function(el){
  FIELDS(el,[["type","Record type","SPF (TXT)","select",["A","AAAA","CNAME","MX","TXT","SPF (TXT)","DMARC (TXT)"]],
    ["host","Host / name","@","text"],["val","Value","v=spf1 include:_spf.google.com -all","text"],
    ["ttl","TTL (seconds)",3600,"select",["300","3600","14400","86400"]]],function(v){
    var warn=[],host=v.host.trim()||"@",val=v.val.trim();
    if(v.type==="A"&&!/^(\d{1,3}\.){3}\d{1,3}$/.test(val))warn.push("A record value must be an IPv4 address");
    if(v.type==="AAAA"&&val.indexOf(":")<0)warn.push("AAAA value must be an IPv6 address");
    if(v.type==="CNAME"&&host==="@")warn.push("CNAME at the zone apex (@) is illegal — use ALIAS/ANAME or A records");
    if(v.type==="CNAME"&&!/\.$/.test(val))warn.push("CNAME target usually needs a trailing dot in zone files");
    if(v.type==="MX"&&!/^\d+\s+\S+/.test(val))warn.push("MX value format: '10 mail.example.com.' (priority + host)");
    if(v.type.indexOf("SPF")===0){if(val.indexOf("v=spf1")!==0)warn.push("SPF must start with v=spf1");
      if(!/[-~?+]all$/.test(val))warn.push("End SPF with -all (hard fail) or ~all (soft fail)");
      var lookups=(val.match(/include:|redirect=|mx|a[:\s]/g)||[]).length;
      if(lookups>10)warn.push("SPF has "+lookups+" DNS lookups — the limit is 10, receivers will permerror");}
    if(v.type.indexOf("DMARC")===0){host="_dmarc";
      if(val.indexOf("v=DMARC1")!==0)warn.push("DMARC must start with v=DMARC1");
      if(!/p=(none|quarantine|reject)/.test(val))warn.push("DMARC needs a policy: p=none|quarantine|reject");
      if(!/rua=mailto:/.test(val))warn.push("Add rua=mailto:you@example.com to receive aggregate reports");}
    var rtype=v.type.indexOf("TXT")>=0||v.type.indexOf("SPF")===0||v.type.indexOf("DMARC")===0?"TXT":v.type;
    var shown=rtype==="TXT"?'"'+val+'"':val;
    return host.padEnd(12)+String(v.ttl).padEnd(8)+"IN  "+rtype.padEnd(6)+shown+
      "\n\nTTL "+v.ttl+"s = "+(Number(v.ttl)>=3600?fmt(Number(v.ttl)/3600,1)+"h":(Number(v.ttl)/60)+"min")+
      " — lower it to 300 a day before planned changes."+
      (warn.length?"\n\n⚠ "+warn.join("\n⚠ "):"\n✓ Looks valid");});});

add("e2-050","🗺️","Sitemap XML Generator","Developer tools","Turn a URL list into a valid sitemap.xml with lastmod, changefreq and priority.",function(el){
  FIELDS(el,[["freq","Change frequency","weekly","select",["always","hourly","daily","weekly","monthly","yearly","never"]],
    ["prio","Default priority",0.8,"range",[0.1,1,0.1]],
    ["urls","URLs (one per line, optional |priority)","https://example.com/\nhttps://example.com/about|0.6\nhttps://example.com/blog/first-post|0.9","textarea"]],
    function(v){
    var today=new Date().toISOString().slice(0,10),seen={},urls=[];
    lines(v.urls).forEach(function(ln){var parts=ln.split("|"),u=parts[0].trim();
      if(!u||seen[u])return;seen[u]=1;
      urls.push({u:u,p:parts[1]?clamp(num(parts[1],num(v.prio)),0,1):num(v.prio)});});
    if(!urls.length)throw new Error("Add at least one URL");
    var bad=urls.filter(function(x){return !/^https?:\/\//.test(x.u);});
    var xml='<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+
      urls.map(function(x){return "  <url>\n    <loc>"+esc(x.u)+"</loc>\n    <lastmod>"+today+
        "</lastmod>\n    <changefreq>"+v.freq+"</changefreq>\n    <priority>"+x.p.toFixed(1)+"</priority>\n  </url>";}).join("\n")+
      "\n</urlset>";
    return xml+"\n\n"+urls.length+" URLs"+(bad.length?" · ⚠ "+bad.length+" not absolute http(s) URLs (search engines ignore those)":"")+
      (urls.length>50000?"\n⚠ Over the 50,000 URL / 50MB limit — split into a sitemap index.":"");});});

add("e2-051","🔖","JSON-LD Structured Data Builder","Developer tools","Schema.org JSON-LD for articles, products, FAQs and organisations — rich-result ready.",function(el){
  FIELDS(el,[["kind","Type","Article","select",["Article","Product","FAQPage","Organization","BreadcrumbList"]],
    ["name","Name / headline","Nexus Quantum: 130 tiny tools","text"],
    ["url","URL","https://example.com/nexus-quantum","text"],
    ["extra","Extra (author / price / Q&A pairs)","Murali","textarea"]],function(v){
    var o={"@context":"https://schema.org","@type":v.kind,name:v.name,url:v.url};
    if(v.kind==="Article"){o.author={"@type":"Person",name:v.extra.trim()||"Anonymous"};
      o.datePublished=new Date().toISOString().slice(0,10);o.headline=v.name;delete o.name;}
    if(v.kind==="Product"){var price=num(v.extra,0);
      o.offers={"@type":"Offer",priceCurrency:"USD",price:price.toFixed(2),
        availability:"https://schema.org/InStock",url:v.url};}
    if(v.kind==="FAQPage"){delete o.name;delete o.url;
      o.mainEntity=lines(v.extra).filter(Boolean).map(function(ln){var p=ln.split("::");
        return {"@type":"Question",name:(p[0]||"").trim(),
          acceptedAnswer:{"@type":"Answer",text:(p[1]||"").trim()}};});
      if(!o.mainEntity.length)o.mainEntity=[{"@type":"Question",name:"What is this?",
        acceptedAnswer:{"@type":"Answer",text:"Use 'Question :: Answer' lines in Extra."}}];}
    if(v.kind==="BreadcrumbList"){delete o.name;delete o.url;
      o.itemListElement=v.extra.split(">").map(function(part,i){return {"@type":"ListItem",
        position:i+1,name:part.trim()};});}
    return '<script type="application/ld+json">\n'+JSON.stringify(o,null,2)+"\n</scr"+"ipt>"+
      "\n\nExtra field: Article=author · Product=price · FAQ='Q :: A' per line · Breadcrumb='Home > Blog > Post'.";});});

add("e2-052","📱","Web App Manifest Generator","Developer tools","manifest.webmanifest for installable PWAs, with icon-size checklist.",function(el){
  FIELDS(el,[["name","App name","Nexus 2.0","text"],["short","Short name","Nexus","text"],
    ["theme","Theme colour","#6d28d9","color"],["bg","Background colour","#0b0b12","color"],
    ["display","Display","standalone","select",["standalone","fullscreen","minimal-ui","browser"]],
    ["start","Start URL","/","text"]],function(v){
    var m={name:v.name,short_name:v.short,start_url:v.start,scope:"/",display:v.display,
      theme_color:v.theme,background_color:v.bg,
      icons:[192,512].map(function(s){return {src:"/icons/icon-"+s+".png",sizes:s+"x"+s,
        type:"image/png",purpose:"any maskable"};})};
    return JSON.stringify(m,null,2)+
      '\n\nLink it: <link rel="manifest" href="/manifest.webmanifest?v=20261230-favicon2">\n'+
      '<meta name="theme-color" content="'+v.theme+'">\n\n'+
      "Installability checklist: HTTPS ✓ · 192px + 512px icons · service worker with fetch handler · name/short_name · start_url in scope.";});});

/* ================= TEXT TOOLS ================= */
var STOPWORDS={the:1,be:1,to:1,of:1,and:1,a:1,in:1,that:1,it:1,was:1,for:1,on:1,are:1,with:1,as:1,i:1,
  his:1,they:1,at:1,one:1,have:1,this:1,from:1,or:1,had:1,by:1,hot:1,word:1,but:1,what:1,some:1,we:1,
  can:1,out:1,other:1,were:1,all:1,there:1,when:1,up:1,use:1,your:1,how:1,said:1,an:1,each:1,she:1,
  is:1,am:1,do:1,if:1,will:1,my:1,me:1,so:1,no:1,not:1,he:1,her:1,him:1,them:1,then:1,than:1,into:1,
  has:1,been:1,its:1,over:1,also:1,more:1,very:1,just:1,like:1};
function sentences(s){var m=String(s).replace(/\s+/g," ").match(/[^.!?]+[.!?]+["')\]]*|[^.!?]+$/g);
  return (m||[]).map(function(x){return x.trim();}).filter(Boolean);}
function freqMap(arr){var m={};arr.forEach(function(x){m[x]=(m[x]||0)+1;});return m;}
function topEntries(m,n){return Object.keys(m).map(function(k){return [k,m[k]];})
  .sort(function(a,b){return b[1]-a[1]||a[0].localeCompare(b[0]);}).slice(0,n||15);}

add("e2-053","✂️","Sentence Splitter & Stats","Text tools","Split prose into sentences (handles abbreviations) with length distribution.",function(el){
  TA(el,"Text","Dr. Ada Lovelace wrote the first algorithm. It ran on Babbage's Analytical Engine, e.g. computing Bernoulli numbers! Was it ever built? Sadly, no. The notes survived, though — all 7 of them.",function(s){
    var protectedText=s.replace(/\b(Dr|Mr|Mrs|Ms|Prof|Sr|Jr|St|vs|etc|e\.g|i\.e|U\.S|U\.K)\./g,"$1");
    var parts=sentences(protectedText).map(function(x){return x.replace(//g,".");});
    var lens=parts.map(function(p){return words(p).length;});
    var avg=lens.length?lens.reduce(function(a,b){return a+b;},0)/lens.length:0;
    return parts.map(function(p,i){return (i+1)+". ["+lens[i]+" words] "+p;}).join("\n")+
      "\n\n"+parts.length+" sentences · avg "+fmt(avg,1)+" words · longest "+Math.max.apply(null,lens.concat([0]))+
      " · shortest "+Math.min.apply(null,lens.concat([0]))+
      (lens.some(function(l){return l>35;})?"\n⚠ Sentences over 35 words are hard to follow — consider splitting.":"");});});

add("e2-054","📐","Paragraph Rewrapper","Text tools","Re-wrap text to a target column width (greedy or balanced), for READMEs and comments.",function(el){
  FIELDS(el,[["width","Column width",60,"range",[30,120,2]],
    ["mode","Algorithm","Greedy","select",["Greedy","Balanced (even rag)"]],
    ["txt","Text","The Nexus Quantum pack contains one hundred and thirty tiny tools that run entirely in your browser. No servers, no tracking, no network calls — just fast local computation for developers, writers and designers.","textarea"]],
    function(v){
    var width=Number(v.width);
    function wrapGreedy(par){var out=[],line="";
      par.split(/\s+/).forEach(function(w){if(!w)return;
        if(line&&line.length+1+w.length>width){out.push(line);line=w;}
        else line=line?line+" "+w:w;});
      if(line)out.push(line);return out;}
    function wrapBalanced(par){var ws=par.split(/\s+/).filter(Boolean);
      var greedy=wrapGreedy(par),nLines=greedy.length;
      if(nLines<=1)return greedy;
      var total=ws.join(" ").length,target=Math.ceil(total/nLines),out=[],line="";
      ws.forEach(function(w){if(line&&line.length+1+w.length>target&&out.length<nLines-1){out.push(line);line=w;}
        else line=line?line+" "+w:w;});
      if(line)out.push(line);return out;}
    var wrap=v.mode.indexOf("Balanced")===0?wrapBalanced:wrapGreedy;
    return v.txt.split(/\n\s*\n/).map(function(par){return wrap(par.replace(/\s+/g," ")).join("\n");}).join("\n\n")+
      "\n\n"+"-".repeat(width)+"\n(width "+width+", "+v.mode.toLowerCase()+")";});});

add("e2-055","🧵","Line Unwrapper & Dehyphenator","Text tools","Fix hard-wrapped / PDF-copied text: join lines, remove hyphen breaks, keep paragraphs.",function(el){
  TA(el,"Hard-wrapped text","The quick brown fox jumps over the\nlazy dog while the developer debugs\nan inter-\nnationalisation bug at 2am.\n\nSecond para-\ngraph stays separate.",function(s){
    var paras=s.split(/\n\s*\n/).map(function(par){
      return par.replace(/([a-z])-\n([a-z])/g,"$1$2")
        .replace(/\n/g," ").replace(/\s+/g," ").trim();});
    var joined=s.split("\n").length;
    return paras.join("\n\n")+"\n\n— "+joined+" raw lines → "+paras.length+" paragraph(s). "+
      "Hyphenated line-breaks rejoined; paragraph breaks preserved.";});});

add("e2-056","📰","Title-Case Style Studio","Text tools","AP vs Chicago vs sentence case headlines, with the small-word rules shown.",function(el){
  TA(el,"Headline","the lord of the rings and the return of the king: a study in power",function(s){
    var small={a:1,an:1,the:1,and:1,but:1,or:1,nor:1,for:1,so:1,yet:1,at:1,by:1,in:1,into:1,of:1,
      off:1,on:1,onto:1,to:1,up:1,via:1,with:1,as:1,per:1,en:1};
    function titleCase(str,apStyle){var ws=str.trim().split(/\s+/);
      return ws.map(function(w,i){var bare=w.toLowerCase().replace(/[^a-z'-]/g,"");
        var firstOrLast=i===0||i===ws.length-1||/[:—–-]$/.test(ws[i-1]||"");
        if(!firstOrLast&&small[bare]&&(!apStyle||bare.length<4))return w.toLowerCase();
        return w.split("-").map(function(part){return cap(part.toLowerCase());}).join("-");}).join(" ");}
    var t=s.trim();
    return "AP style:      "+titleCase(t,true)+"\n"+
      "Chicago style: "+titleCase(t,false)+"\n"+
      "Sentence case: "+cap(t.toLowerCase())+"\n"+
      "UPPERCASE:     "+t.toUpperCase()+"\n\n"+
      "AP capitalises words of 4+ letters (With, From); Chicago lowercases all prepositions/articles mid-title.";},3);});

add("e2-057","🏷️","Identifier Renamer","Text tools","One name in every convention — camel, Pascal, snake, kebab, SCREAMING, dot.case — with a style audit.",function(el){
  TA(el,"Identifier(s), one per line","userProfileData\nMAX_RETRY_COUNT\nhttp-server-config",function(s){
    return lines(s).filter(function(x){return x.trim();}).map(function(line){var id=line.trim(),p=splitId(id);
      var style=/^[a-z][a-zA-Z0-9]*$/.test(id)?"camelCase":/^[A-Z][a-zA-Z0-9]*$/.test(id)?"PascalCase":
        /^[A-Z][A-Z0-9_]*$/.test(id)?"SCREAMING_SNAKE":/^[a-z][a-z0-9_]*$/.test(id)?"snake_case":
        /^[a-z][a-z0-9-]*$/.test(id)?"kebab-case":"mixed/other";
      return id+"  (currently "+style+")\n"+
        "  camelCase      "+camel(id)+"\n  PascalCase     "+pascal(id)+
        "\n  snake_case     "+snake(id)+"\n  kebab-case     "+kebab(id)+
        "\n  SCREAMING      "+snake(id).toUpperCase()+
        "\n  Train-Case     "+p.map(cap).join("-")+
        "\n  dot.case       "+p.join(".")+
        "\n  path/case      "+p.join("/")+
        (/\b(id|url|api|http|json|xml|sql)\b/.test(p.join(" "))?"\n  ⚠ Acronym present — many style guides prefer Id/Url/Api in PascalCase.":"");}).join("\n\n");},4);});

add("e2-058","🔑","Stop-Word Remover & Keyword Extractor","Text tools","Strip stop-words and rank the meaningful keywords of any passage.",function(el){
  TA(el,"Text","The Nexus Quantum tools run entirely in the browser. Because the tools are local, the tools are fast and private, and the browser never sends your data to a server.",function(s){
    var all=words(s),kept=all.filter(function(w){return !STOPWORDS[w]&&w.length>2;});
    var freq=freqMap(kept),top=topEntries(freq,12);
    return "Cleaned text:\n"+kept.join(" ")+"\n\nTop keywords:\n"+
      top.map(function(e){return "  "+e[0].padEnd(16)+"×"+e[1]+"  "+"█".repeat(Math.min(30,e[1]*3));}).join("\n")+
      "\n\n"+all.length+" words → "+kept.length+" content words ("+
      fmt(all.length?kept.length/all.length*100:0,0)+"% kept)";});});

add("e2-059","📊","TF-IDF Corpus Analyzer","Text tools","Score terms across documents (separate with ---) to find what makes each one distinct.",function(el){
  FIELDS(el,[["term","Term to inspect","quantum","text"],
    ["docs","Documents (separate with a line containing ---)",
      "quantum tools run in the browser quantum fast\n---\nthe browser renders pages and runs scripts\n---\nquantum physics describes particles and waves quantum","textarea"]],
    function(v){
    var docs=v.docs.split(/^\s*---\s*$/m).map(function(d){return words(d).filter(function(w){return !STOPWORDS[w];});})
      .filter(function(d){return d.length;});
    if(docs.length<2)throw new Error("Provide at least 2 documents separated by ---");
    var df={};docs.forEach(function(d){Object.keys(freqMap(d)).forEach(function(w){df[w]=(df[w]||0)+1;});});
    function tfidf(doc,w){var tf=(freqMap(doc)[w]||0)/doc.length;
      var idf=Math.log((docs.length+1)/((df[w]||0)+1))+1;return tf*idf;}
    var term=v.term.trim().toLowerCase();
    var perDoc=docs.map(function(d,i){var top=topEntries(
        Object.keys(freqMap(d)).reduce(function(m,w){m[w]=tfidf(d,w);return m;},{}),4);
      return "Doc "+(i+1)+" ("+d.length+" words) top terms: "+
        top.map(function(e){return e[0]+" "+fmt(e[1],3);}).join(", ")+
        (term?"\n        '"+term+"' TF-IDF = "+fmt(tfidf(d,term),4):"");});
    return perDoc.join("\n")+"\n\nIDF rewards rarity: a term in every doc scores near 0 extra; a term unique to one doc stands out.";});});

add("e2-060","🧱","N-gram Frequency Explorer","Text tools","Most frequent word pairs/triples and character n-grams in your text.",function(el){
  FIELDS(el,[["n","N (words)",2,"select",["2","3","4"]],
    ["txt","Text","to be or not to be that is the question to be or not to be","textarea"]],function(v){
    var n=Number(v.n),ws=words(v.txt),grams=[];
    for(var i=0;i+n<=ws.length;i++)grams.push(ws.slice(i,i+n).join(" "));
    var top=topEntries(freqMap(grams),12);
    var chars=v.txt.toLowerCase().replace(/[^a-z ]/g,""),cgrams=[];
    for(var j=0;j+3<=chars.length;j++)cgrams.push(chars.substr(j,3));
    var ctop=topEntries(freqMap(cgrams),8);
    return "Top word "+n+"-grams ("+grams.length+" total):\n"+
      top.map(function(e){return "  "+e[0].padEnd(28)+"×"+e[1];}).join("\n")+
      "\n\nTop character trigrams:\n"+
      ctop.map(function(e){return "  '"+e[0]+"' ×"+e[1];}).join("   ")+
      "\n\nCharacter n-grams power language detection and fuzzy search indexes.";});});

add("e2-061","🤝","Collocation Finder (PMI)","Text tools","Find word pairs that stick together more than chance predicts (pointwise mutual information).",function(el){
  TA(el,"Text","machine learning models learn from data. deep learning models need more data. machine learning engineers tune models and data pipelines every day.",function(s){
    var ws=words(s).filter(function(w){return !STOPWORDS[w];});
    var uni=freqMap(ws),pairs=[];
    for(var i=0;i+1<ws.length;i++)pairs.push(ws[i]+" "+ws[i+1]);
    var bi=freqMap(pairs),N=ws.length;
    var scored=Object.keys(bi).filter(function(p){return bi[p]>=2;}).map(function(p){
      var parts=p.split(" ");
      var pmi=Math.log2((bi[p]/N)/((uni[parts[0]]/N)*(uni[parts[1]]/N)));
      return [p,bi[p],pmi];}).sort(function(a,b){return b[2]-a[2];}).slice(0,12);
    if(!scored.length)return "No repeated word pairs found — paste a longer passage.";
    return "Strongest collocations (PMI, pairs seen ≥2×):\n"+
      scored.map(function(e){return "  "+e[0].padEnd(28)+"×"+e[1]+"  PMI "+fmt(e[2],2);}).join("\n")+
      "\n\nHigh PMI = the pair occurs far more often than the words' individual frequencies predict.";});});

add("e2-062","🔎","KWIC Concordance Explorer","Text tools","Keyword-in-context lines: every occurrence with surrounding words, sorted by right context.",function(el){
  FIELDS(el,[["kw","Keyword","browser","text"],["width","Context words each side",5,"range",[2,10]],
    ["txt","Text","Tools that run in the browser are fast. A browser tool needs no server. When the browser closes, local tools stop. Every modern browser ships a fast JavaScript engine.","textarea"]],
    function(v){
    var kw=v.kw.trim().toLowerCase(),ws=String(v.txt).split(/\s+/),width=Number(v.width),hits=[];
    ws.forEach(function(w,i){if(w.toLowerCase().replace(/[^a-z0-9']/g,"")===kw){
      hits.push({left:ws.slice(Math.max(0,i-width),i).join(" "),mid:w,
        right:ws.slice(i+1,i+1+width).join(" ")});}});
    if(!hits.length)return "No occurrences of '"+kw+"' found.";
    hits.sort(function(a,b){return a.right.localeCompare(b.right);});
    var pad=Math.max.apply(null,hits.map(function(h){return h.left.length;}));
    return hits.length+" occurrence(s), sorted by following word:\n\n"+
      hits.map(function(h){return h.left.padStart(pad)+"  ["+h.mid+"]  "+h.right;}).join("\n");});});

add("e2-063","🪞","Text Similarity (Jaccard + Cosine)","Text tools","Compare two texts: Jaccard overlap, cosine similarity, shared and unique words.",function(el){
  FIELDS(el,[["a","Text A","the quick brown fox jumps over the lazy dog","textarea"],
    ["b","Text B","a quick brown dog jumps over the lazy fox","textarea"]],function(v){
    var A=words(v.a),B=words(v.b),setA={},setB={};
    A.forEach(function(w){setA[w]=1;});B.forEach(function(w){setB[w]=1;});
    var inter=Object.keys(setA).filter(function(w){return setB[w];});
    var union=Object.keys(Object.assign({},setA,setB));
    var fa=freqMap(A),fb=freqMap(B),dot=0,na=0,nb=0;
    union.forEach(function(w){dot+=(fa[w]||0)*(fb[w]||0);na+=(fa[w]||0)*(fa[w]||0);nb+=(fb[w]||0)*(fb[w]||0);});
    var cos=na&&nb?dot/Math.sqrt(na*nb):0;
    var onlyA=Object.keys(setA).filter(function(w){return !setB[w];});
    var onlyB=Object.keys(setB).filter(function(w){return !setA[w];});
    return "Jaccard similarity:  "+fmt(inter.length/Math.max(1,union.length),3)+
      "  ("+inter.length+" shared / "+union.length+" unique words)\n"+
      "Cosine similarity:   "+fmt(cos,3)+"  (frequency-aware)\n\n"+
      "Shared:  "+inter.sort().join(", ")+"\nOnly A:  "+onlyA.sort().join(", ")+
      "\nOnly B:  "+onlyB.sort().join(", ")+
      "\n\nSame bag of words, different sentence — both scores near 1. Word order is invisible to these metrics.";});});

add("e2-064","🎯","Fuzzy Match Ranker","Text tools","Rank candidates against a query with subsequence scoring (like Cmd-P file finders).",function(el){
  FIELDS(el,[["query","Query","usrprof","text"],
    ["items","Candidates (one per line)","src/user/profile.js\nsrc/users/profiles-list.js\nsrc/utils/props.js\nREADME.md\nsrc/components/UserProfileCard.tsx\nsrc/user/settings.js","textarea"]],
    function(v){
    var query=v.query.trim().toLowerCase();
    function score(item){var s=item.toLowerCase(),qi=0,sc=0,last=-2;
      for(var i=0;i<s.length&&qi<query.length;i++){
        if(s[i]===query[qi]){sc+=1;
          if(i===last+1)sc+=2;                       /* consecutive bonus */
          if(i===0||/[/\-_. ]/.test(s[i-1]))sc+=3;   /* word-boundary bonus */
          if(item[i]===item[i].toUpperCase()&&/[a-z]/i.test(item[i])&&i>0)sc+=1; /* camel hump */
          last=i;qi++;}}
      if(qi<query.length)return null;
      return sc-Math.max(0,s.length-query.length)*0.05;}
    var ranked=lines(v.items).filter(function(x){return x.trim();})
      .map(function(item){return [item.trim(),score(item.trim())];})
      .filter(function(e){return e[1]!==null;})
      .sort(function(a,b){return b[1]-a[1];});
    if(!ranked.length)return "No candidate contains '"+query+"' as a subsequence.";
    return ranked.map(function(e,i){return (i+1)+". "+e[0]+"   (score "+fmt(e[1],1)+")";}).join("\n")+
      "\n\nBonuses: consecutive letters, matches after / - _ . and camelCase humps — the fzf/VS Code recipe.";});});

add("e2-065","🔊","Soundex Phonetic Encoder","Text tools","Soundex codes for names — find sound-alike spellings (Smith/Smyth) like census indexes do.",function(el){
  TA(el,"Names / words (one per line)","Smith\nSmyth\nRobert\nRupert\nAshcraft\nJackson\nEuler\nGauss",function(s){
    var codeMap={b:1,f:1,p:1,v:1,c:2,g:2,j:2,k:2,q:2,s:2,x:2,z:2,d:3,t:3,l:4,m:5,n:5,r:6};
    function soundex(w){w=w.toUpperCase().replace(/[^A-Z]/g,"");if(!w)return "----";
      var first=w[0],prev=codeMap[first.toLowerCase()]||0,out=first;
      for(var i=1;i<w.length&&out.length<4;i++){var c=codeMap[w[i].toLowerCase()]||0;
        if(c&&c!==prev)out+=c;
        if(w[i]!=="H"&&w[i]!=="W")prev=c;}
      return (out+"000").slice(0,4);}
    var groups={};
    var rows=lines(s).filter(function(x){return x.trim();}).map(function(w){
      var code=soundex(w.trim());(groups[code]=groups[code]||[]).push(w.trim());
      return w.trim().padEnd(16)+code;});
    var dupes=Object.keys(groups).filter(function(k){return groups[k].length>1;});
    return rows.join("\n")+(dupes.length?"\n\nSound-alike groups: "+
      dupes.map(function(k){return k+" = "+groups[k].join(" / ");}).join(" · "):"")+
      "\n\nClassic Soundex (1918) still powers genealogy and some database SOUNDEX() functions.";},6);});

add("e2-066","🎵","Syllable Counter & Meter Checker","Text tools","Estimate syllables per line and check haiku / limerick / sonnet line patterns.",function(el){
  TA(el,"Poem / lines","An old silent pond\nA frog jumps into the pond\nSplash! Silence again",function(s){
    function syllables(word){word=word.toLowerCase().replace(/[^a-z]/g,"");if(!word)return 0;
      if(word.length<=3)return 1;
      var groups=word.match(/[aeiouy]+/g)||[];
      var n=groups.length;
      if(/[^aeiouy]e$/.test(word)&&!/[^aeiouy]le$/.test(word))n--;
      return Math.max(1,n);}
    var ls=lines(s).filter(function(x){return x.trim();});
    var counts=ls.map(function(ln){return words(ln).reduce(function(a,w){return a+syllables(w);},0);});
    var pattern=counts.join("-");
    var verdict=pattern==="5-7-5"?"✓ Perfect haiku (5-7-5)":
      pattern==="7-7-5-7-7"?"✓ Tanka pattern":
      counts.length===5?"Limerick-ish (aim 7-10, 7-10, 5-7, 5-7, 7-10)":
      counts.every(function(c){return c>=9&&c<=11;})?"Iambic-pentameter territory (~10/line)":
      "Free verse pattern "+pattern;
    return ls.map(function(ln,i){return String(counts[i]).padStart(3)+"  "+ln;}).join("\n")+
      "\n\nPattern: "+pattern+" — "+verdict+
      "\n(Syllable counts are heuristic; English spelling is chaos.)";});});

add("e2-067","🎤","Rhyme Scheme Labeler","Text tools","Label line endings A/B/C by rhyme sound and spot the scheme (ABAB, AABB…).",function(el){
  TA(el,"Poem","The sun is shining bright\nThe birds begin to sing\nThe world is full of light\nAnd hope is on the wing",function(s){
    function rhymeKey(line){var ws=words(line);if(!ws.length)return "";
      var w=ws[ws.length-1].replace(/e$/,"");
      var m=w.match(/[aeiouy][a-z]*$/);
      return m?m[0]:w.slice(-2);}
    var ls=lines(s).filter(function(x){return x.trim();});
    var seen={},next=0,labels=[];
    var rows=ls.map(function(ln){var key=rhymeKey(ln);
      if(!(key in seen))seen[key]=String.fromCharCode(65+next++);
      labels.push(seen[key]);
      return seen[key]+"  "+ln+"   (…"+key+")";});
    var scheme=labels.join("");
    var known={"ABAB":"alternating rhyme","AABB":"couplets","ABBA":"envelope rhyme",
      "AAAA":"monorhyme","ABCABC":"terza-rima-ish","ABCB":"ballad stanza"};
    return rows.join("\n")+"\n\nScheme: "+scheme+(known[scheme]?" — "+known[scheme]:"")+
      "\n(Heuristic: matches from the last vowel sound; slant rhymes may split.)";});});

add("e2-068","✍️","Passive Voice & Weak-Word Linter","Text tools","Flag passive constructions, filler adverbs and weasel words in your draft.",function(el){
  TA(el,"Draft","The report was written by the team and it was very quickly reviewed. Mistakes were made. The results are being analyzed in order to basically just show that the method is really effective.",function(s){
    var beVerbs="am|is|are|was|were|be|been|being|get|gets|got";
    var passive=new RegExp("\\b("+beVerbs+")\\s+(\\w+ly\\s+)?(\\w+(ed|en))\\b","gi");
    var hits=[],m;
    while((m=passive.exec(s))!==null)hits.push(m[0]);
    var weak=["very","really","just","basically","actually","literally","quite","rather",
      "in order to","due to the fact that","a lot of","things","stuff","utilize","leverage"];
    var weakHits=weak.filter(function(w){return new RegExp("\\b"+w+"\\b","i").test(s);})
      .map(function(w){return w+" ×"+(s.match(new RegExp("\\b"+w+"\\b","gi"))||[]).length;});
    var sents=sentences(s).length;
    return "Passive constructions ("+hits.length+" in "+sents+" sentences):\n"+
      (hits.length?hits.map(function(h){return "  • “"+h+"”";}).join("\n"):"  none found ✓")+
      "\n\nWeak/filler words: "+(weakHits.length?weakHits.join(", "):"none ✓")+
      "\n\nPassive isn't always wrong — but every hit should be a choice, not a habit. "+
      "Try naming the actor: “The team wrote the report.”";});});

add("e2-069","🌊","Sentence Rhythm Analyzer","Text tools","Visualise sentence-length rhythm; flag monotonous or exhausting stretches.",function(el){
  TA(el,"Text","Short. Then a medium sentence follows here. After that comes a much longer sentence that winds through several clauses, adding detail upon detail, until the reader is quite out of breath. Short again. Variety is the spice of prose. It keeps readers awake.",function(s){
    var sents=sentences(s),lens=sents.map(function(x){return words(x).length;});
    var avg=lens.reduce(function(a,b){return a+b;},0)/Math.max(1,lens.length);
    var variance=lens.reduce(function(a,l){return a+Math.pow(l-avg,2);},0)/Math.max(1,lens.length);
    var sd=Math.sqrt(variance);
    var bars=lens.map(function(l,i){return String(i+1).padStart(3)+" "+"█".repeat(Math.min(60,l))+" "+l;}).join("\n");
    var verdict=sd<3?"⚠ Very uniform — rhythm may feel monotonous. Mix in short punches.":
      avg>28?"⚠ Long average — dense going. Break some sentences up.":
      "✓ Healthy variation — long and short sentences alternate.";
    return bars+"\n\n"+lens.length+" sentences · avg "+fmt(avg,1)+" words · σ "+fmt(sd,1)+"\n"+verdict;});});

add("e2-070","📧","Contact Detail Extractor","Text tools","Pull emails, URLs, phone numbers and dates out of messy pasted text.",function(el){
  TA(el,"Messy text","Contact Ada at ada.lovelace@example.co.uk or visit https://example.com/team. Call +1 (415) 555-0132 before 2026-12-31. Backup: bob@test.io, www.example.org/docs, 415.555.0199.",function(s){
    function find(re){var m=s.match(re)||[];var seen={};
      return m.filter(function(x){if(seen[x])return false;seen[x]=1;return true;});}
    var emails=find(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g);
    var urls=find(/(?:https?:\/\/|www\.)[^\s<>"')]+/g);
    var phones=find(/(?:\+\d{1,3}[\s.-]?)?(?:\(\d{3}\)|\d{3})[\s.-]\d{3}[\s.-]\d{4}/g);
    var dates=find(/\b\d{4}-\d{2}-\d{2}\b|\b\d{1,2}\/\d{1,2}\/\d{2,4}\b/g);
    function section(name,arr){return name+" ("+arr.length+"):\n"+
      (arr.length?arr.map(function(x){return "  "+x;}).join("\n"):"  —");}
    return [section("Emails",emails),section("URLs",urls),section("Phones",phones),section("Dates",dates)].join("\n\n");});});

add("e2-071","#️⃣","Hashtag & Mention Extractor","Text tools","Extract, count and clean hashtags/mentions; build a tidy tag block for posting.",function(el){
  TA(el,"Post text","Shipping #NexusQuantum today with @murali and @ada_dev! #BuildInPublic #nexusquantum #100DaysOfCode — thanks @ada_dev for testing.",function(s){
    var tags=(s.match(/#[\p{L}\p{N}_]+/gu)||[]).map(function(t){return t.toLowerCase();});
    var mentions=(s.match(/@[\p{L}\p{N}_.]+/gu)||[]).map(function(t){return t.toLowerCase();});
    var tagFreq=topEntries(freqMap(tags),20),menFreq=topEntries(freqMap(mentions),20);
    var cleaned=s.replace(/#[\p{L}\p{N}_]+/gu,"").replace(/\s+/g," ").trim();
    return "Hashtags: "+(tagFreq.map(function(e){return e[0]+(e[1]>1?" ×"+e[1]:"");}).join(" ")||"—")+
      "\nMentions: "+(menFreq.map(function(e){return e[0]+(e[1]>1?" ×"+e[1]:"");}).join(" ")||"—")+
      "\n\nCleaned post:\n"+cleaned+
      "\n\nTag block:\n"+Object.keys(freqMap(tags)).join(" ")+
      "\n\n"+tags.length+" hashtags ("+Object.keys(freqMap(tags)).length+" unique) — most platforms reward 3–5 relevant tags over 30.";});});

add("e2-072","👹","Zalgo Generator & Cleaner","Text tools","Summon cursed combining-mark text at three intensities — and strip it back to normal.",function(el){
  FIELDS(el,[["mode","Mode","Generate","select",["Generate","Clean zalgo"]],
    ["level","Intensity","2","select",["1","2","3"]],
    ["txt","Text","Nexus Quantum","text"]],function(v){
    if(v.mode.indexOf("Clean")===0)
      return v.txt.normalize("NFD").replace(/[̀-ͯ]/g,"").normalize("NFC")+
        "\n\nAll combining marks stripped.";
    var up="̍̎̄̅̿̑̆̐͒͗͑̇̈̊͂̓̈͊͋͌̃̂̌͐̀́̋̏̒̓̔̽̉ͣͤͥͦͧͨͩͪͫͬͭͮͯ̾͛͆̚";
    var mid="̴̵̶̸̷̡̢̧̨̛̀́̕͘͜͟͢͝͞͠͡҉";
    var down="̖̗̘̙̜̝̞̟̠̤̥̦̩̪̫̬̭̮̯̰̱̲̳̹̺̻̼͇͈͉͍͎͓͔͕͖͙͚̣ͅ";
    var seed=42;function rnd(){seed=(seed*1103515245+12345)%2147483648;return seed/2147483648;}
    var level=Number(v.level),counts=[2,6,14][level-1];
    var out=Array.from(v.txt).map(function(c){if(c===" ")return c;var s=c;
      for(var i=0;i<counts;i++)s+=up[Math.floor(rnd()*up.length)];
      for(var j=0;j<Math.floor(counts/3);j++)s+=mid[Math.floor(rnd()*mid.length)];
      for(var k=0;k<counts;k++)s+=down[Math.floor(rnd()*down.length)];
      return s;}).join("");
    return out+"\n\nLevel "+level+" — screen readers hate this; use sparingly.";});});

add("e2-073","🙃","Upside-Down Text Flipper","Text tools","Flip text 180° with Unicode look-alikes — for playful bios and messages.",function(el){
  TA(el,"Text","Nexus Quantum flips everything!",function(s){
    var map={a:"ɐ",b:"q",c:"ɔ",d:"p",e:"ǝ",f:"ɟ",g:"ƃ",h:"ɥ",i:"ᴉ",j:"ɾ",k:"ʞ",l:"l",m:"ɯ",
      n:"u",o:"o",p:"d",q:"b",r:"ɹ",s:"s",t:"ʇ",u:"n",v:"ʌ",w:"ʍ",x:"x",y:"ʎ",z:"z",
      A:"∀",B:"ᙠ",C:"Ɔ",D:"ᗡ",E:"Ǝ",F:"Ⅎ",G:"⅁",H:"H",I:"I",J:"ſ",K:"ʞ",L:"˥",M:"W",
      N:"N",O:"O",P:"Ԁ",Q:"Ό",R:"ᴚ",S:"S",T:"⊥",U:"∩",V:"Λ",W:"M",X:"X",Y:"⅄",Z:"Z",
      "0":"0","1":"Ɩ","2":"Ƨ","3":"Ɛ","4":"h","5":"Ƽ","6":"9","7":"L","8":"8","9":"6",
      ".":"˙",",":"'","'":",",'"':"„","!":"¡","?":"¿","(" :")",")":"(","[":"]","]":"[",
      "{":"}","}":"{","<":">",">":"<","&":"⅋","_":"‾"};
    return lines(s).map(function(ln){
      return Array.from(ln).reverse().map(function(c){return map[c]||c;}).join("");}).join("\n");},3);});

add("e2-074","🔠","Unicode Style Text Generator","Text tools","Bold, script, fraktur, circled, fullwidth and small-caps variants of your text.",function(el){
  TA(el,"Text","Nexus Quantum 2026",function(s){
    function mathStyle(upperBase,lowerBase,digitBase){return Array.from(s).map(function(c){
      var code=c.codePointAt(0);
      if(code>=65&&code<=90)return String.fromCodePoint(upperBase+code-65);
      if(code>=97&&code<=122)return String.fromCodePoint(lowerBase+code-97);
      if(digitBase&&code>=48&&code<=57)return String.fromCodePoint(digitBase+code-48);
      return c;}).join("");}
    var smallCaps={a:"ᴀ",b:"ʙ",c:"ᴄ",d:"ᴅ",e:"ᴇ",f:"ꜰ",g:"ɢ",h:"ʜ",i:"ɪ",j:"ᴊ",k:"ᴋ",l:"ʟ",
      m:"ᴍ",n:"ɴ",o:"ᴏ",p:"ᴘ",q:"ǫ",r:"ʀ",s:"ꜱ",t:"ᴛ",u:"ᴜ",v:"ᴠ",w:"ᴡ",x:"x",y:"ʏ",z:"ᴢ"};
    var circled=Array.from(s).map(function(c){var code=c.codePointAt(0);
      if(code>=65&&code<=90)return String.fromCodePoint(0x24B6+code-65);
      if(code>=97&&code<=122)return String.fromCodePoint(0x24D0+code-97);
      if(code>=49&&code<=57)return String.fromCodePoint(0x2460+code-49);
      if(code===48)return "⓪";return c;}).join("");
    var full=Array.from(s).map(function(c){var code=c.codePointAt(0);
      if(code===32)return "　";
      if(code>=33&&code<=126)return String.fromCodePoint(0xFF01+code-33);return c;}).join("");
    return "Bold:       "+mathStyle(0x1D400,0x1D41A,0x1D7CE)+"\n"+
      "Italic:     "+mathStyle(0x1D434,0x1D44E,null)+"\n"+
      "Script:     "+mathStyle(0x1D49C,0x1D4B6,null)+"\n"+
      "Fraktur:    "+mathStyle(0x1D504,0x1D51E,null)+"\n"+
      "Double:     "+mathStyle(0x1D538,0x1D552,0x1D7D8)+"\n"+
      "Mono:       "+mathStyle(0x1D670,0x1D68A,0x1D7F6)+"\n"+
      "Small caps: "+Array.from(s.toLowerCase()).map(function(c){return smallCaps[c]||c;}).join("")+"\n"+
      "Circled:    "+circled+"\nFullwidth:  "+full+
      "\n\n⚠ Styled Unicode breaks screen readers and search — decorative use only.";},3);});

add("e2-075","〰️","Combining Marks Studio","Text tools","Strikethrough, underline, overline and slash-through text via combining characters.",function(el){
  TA(el,"Text","deleted draft text",function(s){
    function apply(mark){return Array.from(s).map(function(c){return c===" "?c:c+mark;}).join("");}
    return "Strikethrough: "+apply("̶")+"\nUnderline:     "+apply("̲")+
      "\nDouble under:  "+apply("̳")+"\nOverline:      "+apply("̅")+
      "\nSlash:         "+apply("̸")+"\nDotted:        "+apply("̇")+
      "\nRing above:    "+apply("̊")+"\n\nCombining marks attach to the previous character — they survive copy-paste into most apps.";},3);});

add("e2-076","▦","Polybius Square Cipher","Text tools","Encode letters as row/column digit pairs on a 5×5 grid (tap-code style), and decode.",function(el){
  FIELDS(el,[["mode","Mode","Encode","select",["Encode","Decode"]],
    ["key","Keyword (optional)","NEXUS","text"],
    ["txt","Text / digit pairs","HELLO WORLD","text"]],function(v){
    var seen={},grid=[];
    (v.key.toUpperCase().replace(/J/g,"I")+"ABCDEFGHIKLMNOPQRSTUVWXYZ").split("").forEach(function(c){
      if(/[A-Z]/.test(c)&&!seen[c]){seen[c]=1;grid.push(c);}});
    var gridText="";
    for(var r=0;r<5;r++)gridText+="  "+(r+1)+"  "+grid.slice(r*5,r*5+5).join(" ")+"\n";
    if(v.mode==="Decode"){var digits=v.txt.replace(/\D/g,""),out="";
      for(var i=0;i+1<digits.length;i+=2){var row=Number(digits[i])-1,col=Number(digits[i+1])-1;
        if(row<0||row>4||col<0||col>4)throw new Error("Digits must be 1–5, got "+digits.substr(i,2));
        out+=grid[row*5+col];}
      return out+"\n\nGrid:\n"+gridText;}
    var pairs=v.txt.toUpperCase().replace(/J/g,"I").split("").map(function(c){
      var idx=grid.indexOf(c);if(idx<0)return c===" "?" / ":"";
      return ""+(Math.floor(idx/5)+1)+((idx%5)+1);}).join(" ");
    return pairs+"\n\nGrid (keyword first, J merged into I):\n"+gridText+
      "\nPrisoners tapped these coordinates on pipes — hence 'tap code'.";});});

add("e2-077","🧮","Affine Cipher Lab","Text tools","E(x)=(ax+b) mod 26 with validity checks, inverse key and brute-force breaker.",function(el){
  FIELDS(el,[["mode","Mode","Encrypt","select",["Encrypt","Decrypt","Brute-force break"]],
    ["a","a (coprime with 26)",5,"number"],["b","b (shift)",8,"number"],
    ["txt","Text","AFFINE CIPHER","textarea"]],function(v){
    var a=((Math.floor(num(v.a,1))%26)+26)%26,b=((Math.floor(num(v.b,0))%26)+26)%26;
    function gcd(x,y){return y?gcd(y,x%y):x;}
    if(gcd(a,26)!==1)return "⚠ a="+a+" shares a factor with 26 — not invertible. Valid a: 1,3,5,7,9,11,15,17,19,21,23,25.";
    var aInv=1;while((a*aInv)%26!==1)aInv++;
    function transform(s,fn){return s.split("").map(function(c){var code=c.charCodeAt(0);
      if(code>=65&&code<=90)return String.fromCharCode(65+fn(code-65));
      if(code>=97&&code<=122)return String.fromCharCode(97+fn(code-97));
      return c;}).join("");}
    if(v.mode==="Encrypt")return transform(v.txt,function(x){return (a*x+b)%26;})+
      "\n\nE(x) = ("+a+"x + "+b+") mod 26 · decrypt key a⁻¹="+aInv;
    if(v.mode==="Decrypt")return transform(v.txt,function(y){return ((aInv*(y-b))%26+26)%26;})+
      "\n\nD(y) = "+aInv+"(y − "+b+") mod 26";
    var english="etaoinshrdlcumwfgypbvkjxqz",best=[];
    [1,3,5,7,9,11,15,17,19,21,23,25].forEach(function(aa){
      var inv=1;while((aa*inv)%26!==1)inv++;
      for(var bb=0;bb<26;bb++){var plain=transform(v.txt,function(y){return ((inv*(y-bb))%26+26)%26;});
        var score=words(plain).join("").split("").reduce(function(acc,c){
          var rank=english.indexOf(c);return acc+(rank>=0?26-rank:0);},0);
        best.push([score,aa,bb,plain]);}});
    best.sort(function(x,y){return y[0]-x[0];});
    return "Top candidate plaintexts (frequency-scored):\n"+
      best.slice(0,5).map(function(e){return "  a="+e[1]+" b="+e[2]+"  "+e[3].slice(0,70);}).join("\n")+
      "\n\nOnly 312 possible keys — affine ciphers fall instantly.";});});

/* ================= DATA & ALGORITHMS ================= */

add("e2-078","📜","JSON Lines ↔ JSON Array","Data tools","Convert NDJSON/JSONL streams to a JSON array and back, with per-line error reporting.",function(el){
  FIELDS(el,[["mode","Mode","JSONL → array","select",["JSONL → array","Array → JSONL"]],
    ["txt","Input",'{"id":1,"event":"click"}\n{"id":2,"event":"view"}\n{"id":3,"event":"buy","total":42}',"textarea"]],
    function(v){
    if(v.mode.indexOf("Array")===0){var arr=jsonIn(v.txt);
      if(!Array.isArray(arr))throw new Error("Input must be a JSON array");
      return arr.map(function(x){return JSON.stringify(x);}).join("\n")+
        "\n\n"+arr.length+" lines — streamable, appendable, grep-friendly.";}
    var out=[],errors=[];
    lines(v.txt).forEach(function(ln,i){if(!ln.trim())return;
      try{out.push(JSON.parse(ln));}catch(e){errors.push("Line "+(i+1)+": "+e.message);}});
    return JSON.stringify(out,null,2)+
      (errors.length?"\n\n⚠ Skipped bad lines:\n"+errors.join("\n"):"\n\n✓ All "+out.length+" lines parsed");});});

add("e2-079","⚙️","INI ↔ JSON Converter","Data tools","Parse INI config (sections, comments, typed values) to JSON and emit INI back.",function(el){
  FIELDS(el,[["mode","Mode","INI → JSON","select",["INI → JSON","JSON → INI"]],
    ["txt","Input","[server]\nhost = localhost\nport = 8080\ndebug = true\n\n[database]\nname = nexus\npool = 10","textarea"]],
    function(v){
    function coerce(s){if(/^-?\d+$/.test(s))return Number(s);
      if(/^-?\d*\.\d+$/.test(s))return Number(s);
      if(/^(true|false)$/i.test(s))return s.toLowerCase()==="true";
      return s.replace(/^["']|["']$/g,"");}
    if(v.mode.indexOf("INI →")===0){var root={},cur=root;
      lines(v.txt).forEach(function(ln){var t=ln.trim();
        if(!t||t[0]===";"||t[0]==="#")return;
        var sec=t.match(/^\[(.+)\]$/);if(sec){cur=root[sec[1].trim()]={};return;}
        var i=t.indexOf("=");if(i<0)return;
        cur[t.slice(0,i).trim()]=coerce(t.slice(i+1).trim());});
      return JSON.stringify(root,null,2);}
    var obj=jsonIn(v.txt),out=[];
    Object.keys(obj).forEach(function(k){var val=obj[k];
      if(val&&typeof val==="object"&&!Array.isArray(val)){out.push("["+k+"]");
        Object.keys(val).forEach(function(k2){out.push(k2+" = "+val[k2]);});out.push("");}
      else out.unshift(k+" = "+val);});
    return out.join("\n").trim();});});

add("e2-080","🍅","TOML → JSON (Basic)","Data tools","Parse everyday TOML: tables, arrays, strings, numbers, booleans, datetimes.",function(el){
  TA(el,"TOML",'title = "Nexus"\nversion = 2\nratio = 0.75\ndebug = false\ntags = ["tools", "ai"]\n\n[owner]\nname = "Murali"\n\n[server]\nhost = "localhost"\nports = [8000, 8001]',function(s){
    var root={},cur=root;
    function parseVal(raw){raw=raw.trim();
      if(/^".*"$/.test(raw)||/^'.*'$/.test(raw))return raw.slice(1,-1);
      if(raw==="true")return true;if(raw==="false")return false;
      if(/^-?\d[\d_]*$/.test(raw))return Number(raw.replace(/_/g,""));
      if(/^-?\d[\d_]*(\.\d+)?([eE][+-]?\d+)?$/.test(raw))return Number(raw.replace(/_/g,""));
      if(/^\[.*\]$/.test(raw)){var inner=raw.slice(1,-1).trim();if(!inner)return [];
        var parts=[],depth=0,cur2="",inStr=false;
        inner.split("").forEach(function(c){if(c==='"')inStr=!inStr;
          if(!inStr&&c==="[")depth++;if(!inStr&&c==="]")depth--;
          if(c===","&&depth===0&&!inStr){parts.push(cur2);cur2="";}else cur2+=c;});
        if(cur2.trim())parts.push(cur2);
        return parts.map(parseVal);}
      if(/^\d{4}-\d{2}-\d{2}/.test(raw))return raw; /* datetime kept as string */
      return raw;}
    lines(s).forEach(function(ln){var t=ln.replace(/#.*$/,"").trim();if(!t)return;
      var sec=t.match(/^\[([^\]]+)\]$/);
      if(sec){cur=root;sec[1].split(".").forEach(function(part){
        part=part.trim();cur[part]=cur[part]||{};cur=cur[part];});return;}
      var i=t.indexOf("=");if(i<0)throw new Error("Cannot parse line: "+ln);
      cur[t.slice(0,i).trim()]=parseVal(t.slice(i+1));});
    return JSON.stringify(root,null,2);});});

add("e2-081","☕","Java Properties ↔ JSON","Data tools","Convert .properties files (dotted keys become nested objects) and back.",function(el){
  FIELDS(el,[["mode","Mode","Properties → JSON","select",["Properties → JSON","JSON → Properties"]],
    ["txt","Input","server.host=localhost\nserver.port=8080\nserver.debug=true\napp.name=Nexus","textarea"]],
    function(v){
    if(v.mode.indexOf("Properties")===0){var root={};
      lines(v.txt).forEach(function(ln){var t=ln.trim();
        if(!t||t[0]==="#"||t[0]==="!")return;
        var i=t.search(/[=:]/);if(i<0)return;
        var key=t.slice(0,i).trim(),val=t.slice(i+1).trim();
        var coerced=/^-?\d+$/.test(val)?Number(val):/^(true|false)$/i.test(val)?val.toLowerCase()==="true":val;
        var parts=key.split("."),cur=root;
        parts.forEach(function(p,j){if(j===parts.length-1)cur[p]=coerced;
          else{cur[p]=cur[p]||{};cur=cur[p];}});});
      return JSON.stringify(root,null,2);}
    var obj=jsonIn(v.txt),out=[];
    (function walk(o,prefix){Object.keys(o).forEach(function(k){var val=o[k],key=prefix?prefix+"."+k:k;
      if(val&&typeof val==="object"&&!Array.isArray(val))walk(val,key);
      else out.push(key+"="+(Array.isArray(val)?val.join(","):val));});})(obj,"");
    return out.join("\n");});});

add("e2-082","🔀","CSV Dialect Converter","Data tools","Re-delimit CSV/TSV/semicolon files with correct quoting for the target dialect.",function(el){
  FIELDS(el,[["from","From delimiter","Comma ,","select",["Comma ,","Semicolon ;","Tab","Pipe |"]],
    ["to","To delimiter","Semicolon ;","select",["Comma ,","Semicolon ;","Tab","Pipe |"]],
    ["txt","CSV","name,city,note\nAda,\"London, UK\",\"said \"\"hi\"\"\"\nBob,Paris,plain","textarea"]],function(v){
    var map={"Comma ,":",","Semicolon ;":";","Tab":"\t","Pipe |":"|"};
    var rows=csvParse(v.txt,map[v.from]),target=map[v.to];
    if(!rows.length)throw new Error("No rows parsed — check the source delimiter");
    return rows.map(function(r){return r.map(function(c){return csvCell(c,target);}).join(target);}).join("\n")+
      "\n\n"+rows.length+" rows × "+rows[0].length+" cols. European Excel wants semicolons (comma is the decimal mark there).";});});

add("e2-083","🧹","CSV Sort & Dedupe","Data tools","Sort CSV rows by a column (numeric-aware) and drop exact duplicate rows.",function(el){
  FIELDS(el,[["col","Sort by column (name or #)","score","text"],
    ["dir","Direction","Descending","select",["Ascending","Descending"]],
    ["dedupe","Remove duplicate rows",true,"checkbox"],
    ["txt","CSV","name,score,city\nAda,98,London\nBob,80,Paris\nCyd,98,London\nAda,98,London\nDan,72,Rome","textarea"]],
    function(v){
    var rows=csvParse(v.txt);if(rows.length<2)throw new Error("Need header + rows");
    var head=rows[0],data=rows.slice(1),before=data.length;
    var idx=head.findIndex(function(h){return h.trim().toLowerCase()===v.col.trim().toLowerCase();});
    if(idx<0)idx=clamp(Math.floor(num(v.col,1))-1,0,head.length-1);
    if(v.dedupe){var seen={};data=data.filter(function(r){var k=r.join("");
      if(seen[k])return false;seen[k]=1;return true;});}
    var numeric=data.every(function(r){return r[idx]===""||isFinite(Number(r[idx]));});
    data.sort(function(a,b){var cmp=numeric?Number(a[idx])-Number(b[idx]):
      String(a[idx]).localeCompare(String(b[idx]));
      return v.dir==="Descending"?-cmp:cmp;});
    return [head].concat(data).map(function(r){
      return r.map(function(c){return csvCell(c,",");}).join(",");}).join("\n")+
      "\n\nSorted by '"+head[idx]+"' ("+(numeric?"numeric":"text")+", "+v.dir.toLowerCase()+") · "+
      before+" → "+data.length+" rows";});});

add("e2-084","📏","Fixed-Width Table Parser","Data tools","Parse mainframe-style fixed-width columns by ruler positions into CSV/JSON.",function(el){
  FIELDS(el,[["widths","Column widths (comma list)","10, 8, 12","text"],
    ["txt","Fixed-width text","ADA       98      LONDON\nBOB       80      PARIS\nCYD       72      ROME","textarea"]],
    function(v){
    var widths=parseNums(v.widths).map(function(n){return Math.max(1,Math.floor(n));});
    if(!widths.length)throw new Error("Give column widths like 10, 8, 12");
    var rows=lines(v.txt).filter(function(l){return l.trim();}).map(function(ln){
      var out=[],pos=0;widths.forEach(function(w){out.push(ln.substr(pos,w).trim());pos+=w;});
      if(ln.length>pos)out.push(ln.slice(pos).trim());
      return out;});
    var ruler="",pos2=0;widths.forEach(function(w){ruler+="|"+"-".repeat(w-1);});
    return ruler+"|\n"+v.txt+"\n\nAs CSV:\n"+
      rows.map(function(r){return r.map(function(c){return csvCell(c,",");}).join(",");}).join("\n")+
      "\n\nAs JSON:\n"+JSON.stringify(rows);});});

add("e2-085","🌐","HTML Table Extractor","Data tools","Paste HTML with a table → CSV and JSON (headers detected, entities decoded).",function(el){
  TA(el,"HTML",'<table><tr><th>Name</th><th>Score</th><th>City</th></tr><tr><td>Ada &amp; Co</td><td>98</td><td>London</td></tr><tr><td>Bob</td><td>80</td><td>Paris</td></tr></table>',function(s){
    var doc=new DOMParser().parseFromString(s,"text/html");
    var table=doc.querySelector("table");
    if(!table)throw new Error("No <table> found in that HTML");
    var rows=Array.prototype.map.call(table.querySelectorAll("tr"),function(tr){
      return Array.prototype.map.call(tr.querySelectorAll("th,td"),function(td){
        return td.textContent.trim().replace(/\s+/g," ");});}).filter(function(r){return r.length;});
    if(!rows.length)throw new Error("Table has no rows");
    var head=rows[0],objs=rows.slice(1).map(function(r){var o={};
      head.forEach(function(h,i){var val=r[i]||"";
        o[snake(h)||("col"+(i+1))]=/^-?\d+(\.\d+)?$/.test(val)?Number(val):val;});return o;});
    return "CSV:\n"+rows.map(function(r){return r.map(function(c){return csvCell(c,",");}).join(",");}).join("\n")+
      "\n\nJSON:\n"+JSON.stringify(objs,null,2);});});

add("e2-086","📝","Markdown Table Parser","Data tools","Parse a Markdown table back into CSV/JSON, honouring alignment rows.",function(el){
  TA(el,"Markdown table","| Name | Score | City |\n| :--- | ---: | :---: |\n| Ada | 98 | London |\n| Bob | 80 | Paris |",function(s){
    var rows=lines(s).filter(function(l){return l.indexOf("|")>=0;}).map(function(ln){
      return ln.trim().replace(/^\||\|$/g,"").split("|").map(function(c){return c.trim();});});
    if(rows.length<2)throw new Error("Need at least a header and one row");
    var align=null;
    if(rows[1].every(function(c){return /^:?-{2,}:?$/.test(c);}))align=rows.splice(1,1)[0];
    var head=rows[0],objs=rows.slice(1).map(function(r){var o={};
      head.forEach(function(h,i){var val=r[i]||"";
        o[snake(h)]=/^-?\d+(\.\d+)?$/.test(val)?Number(val):val;});return o;});
    return "CSV:\n"+rows.map(function(r){return r.map(function(c){return csvCell(c,",");}).join(",");}).join("\n")+
      "\n\nJSON:\n"+JSON.stringify(objs,null,2)+
      (align?"\n\nAlignments: "+align.map(function(a){
        return /^:-+:$/.test(a)?"center":/-+:$/.test(a)?"right":"left";}).join(", "):"");});});

add("e2-087","🏷️","XML → JSON Converter","Data tools","Convert XML to JSON: attributes as @keys, repeated elements as arrays, text as #text.",function(el){
  TA(el,"XML",'<library><book id="1" lang="en"><title>Nexus Guide</title><price>42</price></book><book id="2"><title>Quantum Tools</title><price>35</price></book></library>',function(s){
    var doc=new DOMParser().parseFromString(s,"text/xml");
    if(doc.querySelector("parsererror"))throw new Error("XML parse error — check tags are closed and quoted");
    function convert(node){var obj={},has=false;
      Array.prototype.forEach.call(node.attributes||[],function(attr){
        obj["@"+attr.name]=attr.value;has=true;});
      var text="";
      Array.prototype.forEach.call(node.childNodes,function(child){
        if(child.nodeType===3)text+=child.textContent;
        else if(child.nodeType===1){has=true;var val=convert(child);
          if(obj[child.tagName]===undefined)obj[child.tagName]=val;
          else if(Array.isArray(obj[child.tagName]))obj[child.tagName].push(val);
          else obj[child.tagName]=[obj[child.tagName],val];}});
      text=text.trim();
      if(!has)return /^-?\d+(\.\d+)?$/.test(text)?Number(text):text;
      if(text)obj["#text"]=text;
      return obj;}
    var root=doc.documentElement,out={};out[root.tagName]=convert(root);
    return JSON.stringify(out,null,2);});});

add("e2-088","🏷️","JSON → XML Converter","Data tools","Emit XML from JSON: @keys become attributes, arrays repeat elements, proper escaping.",function(el){
  FIELDS(el,[["root","Root element","library","text"],
    ["txt","JSON",'{"book":[{"@id":"1","title":"Nexus & Guide","price":42},{"@id":"2","title":"Quantum <Tools>","price":35}]}',"textarea"]],
    function(v){
    var data=jsonIn(v.txt);
    function escXml(s){return String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;")
      .replace(/>/g,"&gt;").replace(/"/g,"&quot;");}
    function emit(name,val,indent){var pad="  ".repeat(indent);
      if(val===null||val===undefined)return pad+"<"+name+"/>";
      if(typeof val!=="object")return pad+"<"+name+">"+escXml(val)+"</"+name+">";
      if(Array.isArray(val))return val.map(function(item){return emit(name,item,indent);}).join("\n");
      var attrs="",children=[];
      Object.keys(val).forEach(function(k){
        if(k[0]==="@")attrs+=" "+k.slice(1)+'="'+escXml(val[k])+'"';
        else if(k==="#text")children.push(pad+"  "+escXml(val[k]));
        else children.push(emit(k,val[k],indent+1));});
      if(!children.length)return pad+"<"+name+attrs+"/>";
      return pad+"<"+name+attrs+">\n"+children.join("\n")+"\n"+pad+"</"+name+">";}
    return '<?xml version="1.0" encoding="UTF-8"?>\n'+emit(v.root.trim()||"root",data,0);});});

add("e2-089","📄","JSON → YAML Emitter","Data tools","Emit clean YAML from JSON with correct quoting for tricky strings.",function(el){
  TA(el,"JSON",'{"name":"Nexus","version":2,"debug":false,"tags":["tools","ai"],"server":{"host":"localhost","port":8080},"note":"yes: this needs quotes","empty":null}',function(s){
    var data=jsonIn(s);
    function scalar(x){if(x===null)return "null";if(typeof x==="boolean")return String(x);
      if(typeof x==="number")return String(x);
      var str=String(x);
      if(str===""||/^(true|false|null|yes|no|on|off|~)$/i.test(str)||/^-?\d/.test(str)||/[:#\[\]{}&*!|>'"%@`,]/.test(str)||/^\s|\s$/.test(str))
        return JSON.stringify(str);
      return str;}
    function emit(x,indent){var pad="  ".repeat(indent);
      if(Array.isArray(x)){if(!x.length)return "[]";
        return "\n"+x.map(function(item){
          if(item&&typeof item==="object")return pad+"-"+emit(item,indent+1).replace(/^\n/," ");
          return pad+"- "+scalar(item);}).join("\n");}
      if(x&&typeof x==="object"){var ks=Object.keys(x);if(!ks.length)return "{}";
        return "\n"+ks.map(function(k){var val=x[k];
          if(val&&typeof val==="object"&&Object.keys(val).length)
            return pad+k+":"+emit(val,indent+1);
          return pad+k+": "+(val&&typeof val==="object"?(Array.isArray(val)?"[]":"{}"):scalar(val));}).join("\n");}
      return " "+scalar(x);}
    return emit(data,0).replace(/^\n/,"")+
      "\n\nQuoted where YAML would misread the value (yes/no, leading digits, colons).";});});

add("e2-090","🏁","Sorting Algorithm Race","Data tools","Bubble vs insertion vs selection vs quicksort: comparisons, swaps and sorted output.",function(el){
  FIELDS(el,[["nums","Numbers","42, 7, 19, 73, 4, 56, 31, 88, 12, 65, 27, 3","textarea"],
    ["random","Or generate N random (0 = use list)",0,"number"]],function(v){
    var arr=parseNums(v.nums);
    var n=Math.floor(num(v.random,0));
    if(n>0){arr=[];var seed=12345;
      for(var i=0;i<n;i++){seed=(seed*1103515245+12345)%2147483648;arr.push(seed%1000);}}
    if(arr.length<2)throw new Error("Give at least 2 numbers");
    function bubble(a){a=a.slice();var cmp=0,sw=0;
      for(var i=0;i<a.length;i++)for(var j=0;j<a.length-i-1;j++){cmp++;
        if(a[j]>a[j+1]){var t=a[j];a[j]=a[j+1];a[j+1]=t;sw++;}}
      return{cmp:cmp,sw:sw,out:a};}
    function insertion(a){a=a.slice();var cmp=0,moves=0;
      for(var i=1;i<a.length;i++){var key=a[i],j=i-1;
        while(j>=0){cmp++;if(a[j]<=key)break;a[j+1]=a[j];moves++;j--;}
        a[j+1]=key;}
      return{cmp:cmp,sw:moves,out:a};}
    function selection(a){a=a.slice();var cmp=0,sw=0;
      for(var i=0;i<a.length;i++){var min=i;
        for(var j=i+1;j<a.length;j++){cmp++;if(a[j]<a[min])min=j;}
        if(min!==i){var t=a[i];a[i]=a[min];a[min]=t;sw++;}}
      return{cmp:cmp,sw:sw,out:a};}
    function quick(a){a=a.slice();var cmp=0,sw=0;
      (function qs(lo,hi){if(lo>=hi)return;var pivot=a[Math.floor((lo+hi)/2)],i=lo,j=hi;
        while(i<=j){while(true){cmp++;if(a[i]<pivot)i++;else break;}
          while(true){cmp++;if(a[j]>pivot)j--;else break;}
          if(i<=j){var t=a[i];a[i]=a[j];a[j]=t;sw++;i++;j--;}}
        qs(lo,j);qs(i,hi);})(0,a.length-1);
      return{cmp:cmp,sw:sw,out:a};}
    var results=[["Bubble",bubble(arr)],["Insertion",insertion(arr)],
      ["Selection",selection(arr)],["Quicksort",quick(arr)]];
    var maxCmp=Math.max.apply(null,results.map(function(r){return r[1].cmp;}));
    return "n = "+arr.length+"\n\n"+results.map(function(r){
      return r[0].padEnd(11)+"comparisons "+String(r[1].cmp).padStart(6)+"  swaps/moves "+
        String(r[1].sw).padStart(6)+"  "+"█".repeat(Math.max(1,Math.round(r[1].cmp/maxCmp*30)));}).join("\n")+
      "\n\nSorted: "+results[3][1].out.slice(0,40).join(", ")+(arr.length>40?", …":"")+
      "\n\nO(n²) sorts do ~n²/2 comparisons; quicksort averages n·log₂n.";});});

add("e2-091","🔍","Binary Search Step Visualizer","Data tools","Watch binary search halve a sorted list, step by step, with probe count vs linear.",function(el){
  FIELDS(el,[["nums","Sorted numbers","3, 7, 12, 19, 27, 31, 42, 56, 65, 73, 88, 97","textarea"],
    ["target","Target",56,"number"]],function(v){
    var arr=parseNums(v.nums).sort(function(a,b){return a-b;}),target=num(v.target);
    if(!arr.length)throw new Error("Give some numbers");
    var lo=0,hi=arr.length-1,steps=[],found=-1;
    while(lo<=hi){var mid=Math.floor((lo+hi)/2);
      steps.push("lo="+lo+" hi="+hi+" mid="+mid+" value="+arr[mid]+
        (arr[mid]===target?"  ✓ FOUND":arr[mid]<target?"  → target is right":"  → target is left"));
      if(arr[mid]===target){found=mid;break;}
      if(arr[mid]<target)lo=mid+1;else hi=mid-1;}
    var linear=arr.indexOf(target);
    return "Array: ["+arr.join(", ")+"]\nTarget: "+target+"\n\n"+steps.join("\n")+
      "\n\n"+(found>=0?"Found at index "+found:"Not present")+" in "+steps.length+" probe(s)."+
      "\nLinear search would take "+(linear>=0?(linear+1):arr.length)+" probe(s)."+
      "\nWorst case for n="+arr.length+": ⌈log₂(n+1)⌉ = "+Math.ceil(Math.log2(arr.length+1))+" probes.";});});

add("e2-092","🪣","Hash Table Collision Simulator","Data tools","Insert keys into buckets (chaining) and see load factor and collision chains.",function(el){
  FIELDS(el,[["buckets","Buckets",8,"range",[4,32]],
    ["keys","Keys (one per line)","apple\nbanana\ncherry\ndate\nelderberry\nfig\ngrape\nhoneydew\nkiwi\nlemon","textarea"]],
    function(v){
    var nb=Number(v.buckets),table=[];
    for(var i=0;i<nb;i++)table.push([]);
    function hash(s){var h=5381;for(var j=0;j<s.length;j++)h=((h<<5)+h+s.charCodeAt(j))>>>0;return h;}
    var keys=lines(v.keys).map(function(k){return k.trim();}).filter(Boolean);
    keys.forEach(function(k){table[hash(k)%nb].push(k);});
    var collisions=table.reduce(function(a,b){return a+Math.max(0,b.length-1);},0);
    var longest=Math.max.apply(null,table.map(function(b){return b.length;}).concat([0]));
    return table.map(function(b,i){return "["+String(i).padStart(2)+"] "+
      (b.length?b.join(" → "):"·");}).join("\n")+
      "\n\n"+keys.length+" keys · "+nb+" buckets · load factor "+fmt(keys.length/nb,2)+
      " · collisions "+collisions+" · longest chain "+longest+
      "\n\nReal hash tables resize around load factor 0.75 to keep chains short.";});});

add("e2-093","🌳","Binary Tree Traversal Explorer","Data tools","Build a tree from level-order input; get in/pre/post/level-order traversals + shape stats.",function(el){
  TA(el,"Level-order values (use null for gaps)","8, 3, 10, 1, 6, null, 14, null, null, 4, 7, 13",function(s){
    var vals=s.split(",").map(function(x){x=x.trim();
      return /^(null|nil|_|-)$/i.test(x)||x===""?null:(isFinite(Number(x))?Number(x):x);});
    function node(i){if(i>=vals.length||vals[i]===null)return null;
      return{val:vals[i],left:node(2*i+1),right:node(2*i+2)};}
    var root=node(0);if(!root)throw new Error("Empty tree");
    function trav(n,order,acc){if(!n)return acc;
      if(order==="pre")acc.push(n.val);
      trav(n.left,order,acc);
      if(order==="in")acc.push(n.val);
      trav(n.right,order,acc);
      if(order==="post")acc.push(n.val);
      return acc;}
    function height(n){return n?1+Math.max(height(n.left),height(n.right)):0;}
    function count(n){return n?1+count(n.left)+count(n.right):0;}
    function isBST(n,min,max){if(!n)return true;
      if(typeof n.val!=="number")return false;
      return n.val>min&&n.val<max&&isBST(n.left,min,n.val)&&isBST(n.right,n.val,max);}
    var level=vals.filter(function(x){return x!==null;});
    return "In-order:    "+trav(root,"in",[]).join(", ")+"\n"+
      "Pre-order:   "+trav(root,"pre",[]).join(", ")+"\n"+
      "Post-order:  "+trav(root,"post",[]).join(", ")+"\n"+
      "Level-order: "+level.join(", ")+"\n\n"+
      "Nodes: "+count(root)+" · Height: "+height(root)+
      " · Valid BST: "+(isBST(root,-Infinity,Infinity)?"yes ✓ (in-order is sorted)":"no")+
      "\n\nPre-order serialises the tree; post-order deletes it safely (children first).";});});

add("e2-094","🕸️","Graph BFS / DFS Explorer","Data tools","Traverse an edge-list graph breadth-first and depth-first from a start node.",function(el){
  FIELDS(el,[["start","Start node","A","text"],
    ["edges","Edges (one per line, A-B)","A-B\nA-C\nB-D\nB-E\nC-F\nE-F\nD-G","textarea"]],function(v){
    var adj={};
    lines(v.edges).forEach(function(ln){var m=ln.trim().match(/^(.+?)\s*[-—>]\s*(.+)$/);
      if(!m)return;var a=m[1].trim(),b=m[2].trim();
      (adj[a]=adj[a]||[]).push(b);(adj[b]=adj[b]||[]).push(a);});
    Object.keys(adj).forEach(function(k){adj[k].sort();});
    var start=v.start.trim();
    if(!adj[start])throw new Error("Start node '"+start+"' not in graph ("+Object.keys(adj).join(", ")+")");
    function bfs(){var seen={},order=[],queue=[[start,0]];seen[start]=1;var dist={};
      while(queue.length){var item=queue.shift();order.push(item[0]);dist[item[0]]=item[1];
        adj[item[0]].forEach(function(nb){if(!seen[nb]){seen[nb]=1;queue.push([nb,item[1]+1]);}});}
      return{order:order,dist:dist};}
    function dfs(){var seen={},order=[];
      (function visit(n){seen[n]=1;order.push(n);
        adj[n].forEach(function(nb){if(!seen[nb])visit(nb);});})(start);
      return order;}
    var b=bfs(),unreached=Object.keys(adj).filter(function(k){return b.order.indexOf(k)<0;});
    return "Nodes: "+Object.keys(adj).sort().join(", ")+"\n\n"+
      "BFS from "+start+": "+b.order.join(" → ")+"\n"+
      "DFS from "+start+": "+dfs().join(" → ")+"\n\n"+
      "BFS distances: "+b.order.map(function(n){return n+"="+b.dist[n];}).join(", ")+
      (unreached.length?"\nUnreachable: "+unreached.join(", "):"")+
      "\n\nBFS finds shortest paths in unweighted graphs; DFS uses less memory and detects cycles.";});});

add("e2-095","🧭","Dijkstra Shortest Path Mini","Data tools","Weighted shortest paths from a source node, with the full distance table.",function(el){
  FIELDS(el,[["start","Start node","A","text"],
    ["edges","Weighted edges (A-B:cost)","A-B:4\nA-C:2\nC-B:1\nB-D:5\nC-D:8\nC-E:10\nD-E:2\nD-F:6\nE-F:3","textarea"]],
    function(v){
    var adj={};
    lines(v.edges).forEach(function(ln){var m=ln.trim().match(/^(.+?)\s*[-—>]\s*(.+?)\s*:\s*([\d.]+)$/);
      if(!m)return;var a=m[1].trim(),b=m[2].trim(),w=Number(m[3]);
      (adj[a]=adj[a]||[]).push([b,w]);(adj[b]=adj[b]||[]).push([a,w]);});
    var start=v.start.trim();
    if(!adj[start])throw new Error("Start node not in graph");
    var dist={},prev={},visited={};
    Object.keys(adj).forEach(function(k){dist[k]=Infinity;});dist[start]=0;
    while(true){var u=null,best=Infinity;
      Object.keys(dist).forEach(function(k){if(!visited[k]&&dist[k]<best){best=dist[k];u=k;}});
      if(u===null)break;visited[u]=1;
      (adj[u]||[]).forEach(function(e){var alt=dist[u]+e[1];
        if(alt<dist[e[0]]){dist[e[0]]=alt;prev[e[0]]=u;}});}
    function path(to){var p=[],cur=to;
      while(cur!==undefined){p.unshift(cur);if(cur===start)break;cur=prev[cur];}
      return p[0]===start?p.join(" → "):"(unreachable)";}
    return Object.keys(dist).sort().map(function(k){
      return start+" → "+k+":  cost "+(isFinite(dist[k])?dist[k]:"∞")+"   via "+path(k);}).join("\n")+
      "\n\nDijkstra needs non-negative weights; with negatives use Bellman-Ford.";});});

add("e2-096","📏","Levenshtein Edit Distance Matrix","Data tools","Full DP matrix for edit distance, with the alignment operations spelled out.",function(el){
  FIELDS(el,[["a","Word A","kitten","text"],["b","Word B","sitting","text"]],function(v){
    var a=v.a,b=v.b;
    if(a.length>24||b.length>24)throw new Error("Keep words ≤24 chars for a readable matrix");
    var dp=[];for(var i=0;i<=a.length;i++){dp.push([i]);}
    for(var j=1;j<=b.length;j++)dp[0][j]=j;
    for(i=1;i<=a.length;i++)for(j=1;j<=b.length;j++){
      var cost=a[i-1]===b[j-1]?0:1;
      dp[i][j]=Math.min(dp[i-1][j]+1,dp[i][j-1]+1,dp[i-1][j-1]+cost);}
    var header="      "+b.split("").map(function(c){return c.padStart(3);}).join("");
    var rows=dp.map(function(row,i){
      return (i===0?"  ":a[i-1]+" ")+row.map(function(x){return String(x).padStart(3);}).join("");});
    var ops=[],x=a.length,y=b.length;
    while(x>0||y>0){
      if(x>0&&y>0&&a[x-1]===b[y-1]){ops.unshift("keep "+a[x-1]);x--;y--;}
      else if(x>0&&y>0&&dp[x][y]===dp[x-1][y-1]+1){ops.unshift("sub "+a[x-1]+"→"+b[y-1]);x--;y--;}
      else if(x>0&&dp[x][y]===dp[x-1][y]+1){ops.unshift("delete "+a[x-1]);x--;}
      else{ops.unshift("insert "+b[y-1]);y--;}}
    return header+"\n"+rows.join("\n")+"\n\nEdit distance: "+dp[a.length][b.length]+
      "\nOperations: "+ops.join(", ")+
      "\nSimilarity: "+fmt((1-dp[a.length][b.length]/Math.max(a.length,b.length,1))*100,0)+"%";});});

add("e2-097","🎒","Knapsack Solver","Data tools","0/1 knapsack by dynamic programming: best value, chosen items, capacity sweep.",function(el){
  FIELDS(el,[["cap","Capacity",15,"number"],
    ["items","Items (name, weight, value)","laptop, 6, 900\ncamera, 4, 600\nbook, 2, 80\njacket, 3, 150\nsnacks, 1, 40\ntent, 7, 500","textarea"]],
    function(v){
    var cap=Math.max(0,Math.floor(num(v.cap,0)));
    if(cap>500)throw new Error("Capacity ≤500 for the DP table");
    var items=lines(v.items).map(function(ln){var p=ln.split(",");
      return{name:(p[0]||"").trim(),w:Math.max(0,Math.round(num(p[1]))),val:num(p[2])};})
      .filter(function(it){return it.name&&it.w>0;});
    if(!items.length)throw new Error("Add items as: name, weight, value");
    var dp=[];for(var i=0;i<=items.length;i++){dp.push(new Array(cap+1).fill(0));}
    for(i=1;i<=items.length;i++)for(var c=0;c<=cap;c++){
      dp[i][c]=dp[i-1][c];
      if(items[i-1].w<=c)dp[i][c]=Math.max(dp[i][c],dp[i-1][c-items[i-1].w]+items[i-1].val);}
    var chosen=[],cc=cap;
    for(i=items.length;i>0;i--){if(dp[i][cc]!==dp[i-1][cc]){chosen.unshift(items[i-1]);cc-=items[i-1].w;}}
    var totalW=chosen.reduce(function(a,it){return a+it.w;},0);
    var sweep=[];for(var s=0;s<=cap;s+=Math.max(1,Math.floor(cap/10)))sweep.push(s+"→"+dp[items.length][s]);
    return "Best value: "+dp[items.length][cap]+"  (weight "+totalW+"/"+cap+")\nChosen:\n"+
      chosen.map(function(it){return "  • "+it.name+" (w "+it.w+", v "+it.val+
        ", density "+fmt(it.val/it.w,1)+")";}).join("\n")+
      "\n\nValue by capacity: "+sweep.join("  ")+
      "\n\nGreedy-by-density can fail here — DP checks every combination in O(n·capacity).";});});

/* ================= DESIGN / CSS ================= */
function previewBox(inner,style){return '<div style="border:1px dashed rgba(128,128,128,.5);border-radius:10px;padding:14px;margin-bottom:4px;'+(style||"")+'">'+inner+"</div>";}

add("e2-098","🎛️","CSS Variables Theme Builder","Design / CSS","Pick brand colours → a full :root token set with hover/active/disabled states derived.",function(el){
  FIELDS(el,[["primary","Primary","#6d28d9","color"],["accent","Accent","#f59e0b","color"],
    ["bg","Background","#ffffff","color"],["text","Text","#171321","color"],
    ["radius","Radius (px)",10,"range",[0,28]]],function(v){
    var tokens={"--color-primary":v.primary,"--color-primary-hover":shade(v.primary,-8),
      "--color-primary-active":shade(v.primary,-16),"--color-accent":v.accent,
      "--color-bg":v.bg,"--color-surface":shade(v.bg,-4),
      "--color-text":v.text,"--color-text-muted":shade(v.text,32),
      "--color-border":shade(v.bg,-14),"--radius":v.radius+"px",
      "--shadow":"0 8px 24px "+v.primary+"33"};
    var css=":root {\n"+Object.keys(tokens).map(function(k){
      return "  "+k+": "+tokens[k]+";";}).join("\n")+"\n}";
    var preview=previewBox(
      '<div style="background:'+v.bg+';color:'+v.text+';border-radius:'+v.radius+'px;padding:16px;border:1px solid '+tokens["--color-border"]+'">'+
      '<strong style="font-size:1.1em">Nexus card</strong><p style="color:'+tokens["--color-text-muted"]+';margin:6px 0">Muted body text on your background.</p>'+
      '<button style="background:'+v.primary+';color:#fff;border:0;padding:9px 18px;border-radius:'+v.radius+'px;cursor:pointer">Primary</button> '+
      '<button style="background:'+v.accent+';color:#171321;border:0;padding:9px 18px;border-radius:'+v.radius+'px;cursor:pointer">Accent</button></div>');
    return{html:preview+codeBlock(css)};});});

add("e2-099","🌗","Dark Mode Token Deriver","Design / CSS","Feed light-theme tokens, get a dark variant by flipping lightness intelligently.",function(el){
  FIELDS(el,[["bg","Light background","#ffffff","color"],["surface","Light surface","#f4f4f8","color"],
    ["text","Light text","#1a1a2e","color"],["primary","Primary","#6d28d9","color"]],function(v){
    function flip(hex,minL,maxL){var c=hexRgb(hex),h=rgbHsl(c.r,c.g,c.b);
      var l=clamp(100-h.l,minL,maxL);
      var r=hslRgb(h.h,Math.min(h.s,70),l);return rgbHex(r.r,r.g,r.b);}
    var dark={bg:flip(v.bg,6,14),surface:flip(v.surface,10,20),
      text:flip(v.text,86,96),primary:shade(v.primary,14,4)};
    var css=":root {\n  --bg: "+v.bg+"; --surface: "+v.surface+";\n  --text: "+v.text+"; --primary: "+v.primary+";\n}\n"+
      "@media (prefers-color-scheme: dark) {\n  :root {\n    --bg: "+dark.bg+"; --surface: "+dark.surface+
      ";\n    --text: "+dark.text+"; --primary: "+dark.primary+";\n  }\n}";
    function card(bg,surface,text,primary,label){
      return '<div style="flex:1;background:'+bg+';color:'+text+';border-radius:10px;padding:14px">'+
        "<strong>"+label+'</strong><div style="background:'+surface+';border-radius:8px;padding:10px;margin:8px 0">Surface card</div>'+
        '<button style="background:'+primary+';color:#fff;border:0;padding:7px 14px;border-radius:8px">Action</button></div>';}
    return{html:previewBox('<div style="display:flex;gap:12px;flex-wrap:wrap">'+
      card(v.bg,v.surface,v.text,v.primary,"Light")+
      card(dark.bg,dark.surface,dark.text,dark.primary,"Dark (derived)")+"</div>")+codeBlock(css)+
      "<p>Primary is lightened for dark mode — saturated colours vibrate on near-black at full strength.</p>"};});});

add("e2-100","🧪","Color Mixer & Tints Lab","Design / CSS","Mix two colours at any ratio (RGB + linear-light), plus tint/shade/tone scales.",function(el){
  FIELDS(el,[["a","Colour A","#6d28d9","color"],["b","Colour B","#f59e0b","color"],
    ["ratio","% of B",50,"range",[0,100]]],function(v){
    var A=hexRgb(v.a),B=hexRgb(v.b),t=Number(v.ratio)/100;
    function mix(f){return rgbHex(f(A.r,B.r),f(A.g,B.g),f(A.b,B.b));}
    var rgbMix=mix(function(x,y){return x+(y-x)*t;});
    function lin(x){x/=255;return x<=0.04045?x/12.92:Math.pow((x+0.055)/1.055,2.4);}
    function unlin(x){return 255*(x<=0.0031308?12.92*x:1.055*Math.pow(x,1/2.4)-0.055);}
    var linMix=mix(function(x,y){return unlin(lin(x)+(lin(y)-lin(x))*t);});
    var steps=[0,0.25,0.5,0.75,1].map(function(tt){
      return rgbHex(A.r+(B.r-A.r)*tt,A.g+(B.g-A.g)*tt,A.b+(B.b-A.b)*tt);});
    function scale(fn,label){return "<div><strong>"+label+"</strong><br>"+
      [0,20,40,60,80].map(function(p){var c=fn(p);return sw(c,p+"%");}).join("")+"</div>";}
    var html=previewBox("<div>"+steps.map(function(c){return sw(c);}).join("")+"</div>"+
      "<p>RGB mix at "+v.ratio+"%: <strong>"+rgbMix+"</strong> · linear-light mix: <strong>"+linMix+
      "</strong> (brighter, physically correct)</p>"+
      scale(function(p){var c=hexRgb(v.a);return rgbHex(c.r+(255-c.r)*p/100,c.g+(255-c.g)*p/100,c.b+(255-c.b)*p/100);},"Tints of A (+white)")+
      scale(function(p){var c=hexRgb(v.a);return rgbHex(c.r*(1-p/100),c.g*(1-p/100),c.b*(1-p/100));},"Shades of A (+black)")+
      scale(function(p){var c=hexRgb(v.a),g=(c.r+c.g+c.b)/3;
        return rgbHex(c.r+(g-c.r)*p/100,c.g+(g-c.g)*p/100,c.b+(g-c.b)*p/100);},"Tones of A (+grey)"));
    return{html:html+codeBlock("background: color-mix(in oklab, "+v.a+" "+(100-Number(v.ratio))+"%, "+v.b+");")};});});

add("e2-101","🥧","Conic Gradient Pie Chart","Design / CSS","Data in, pure-CSS pie/donut chart out — conic-gradient stops computed for you.",function(el){
  FIELDS(el,[["donut","Donut hole",true,"checkbox"],
    ["data","Slices (label, value, colour)","Tools, 45, #6d28d9\nAI, 30, #f59e0b\nSearch, 15, #10b981\nOther, 10, #64748b","textarea"]],
    function(v){
    var slices=lines(v.data).map(function(ln){var p=ln.split(",");
      return{label:(p[0]||"").trim(),val:num(p[1]),color:(p[2]||"#888").trim()};})
      .filter(function(s){return s.label&&s.val>0;});
    if(!slices.length)throw new Error("Add slices as: label, value, #colour");
    var total=slices.reduce(function(a,s){return a+s.val;},0),acc=0,stops=[];
    slices.forEach(function(s){var start=acc/total*360;acc+=s.val;
      var end=acc/total*360;s.pct=s.val/total*100;
      stops.push(s.color+" "+fmt(start,1)+"deg "+fmt(end,1)+"deg");});
    var grad="conic-gradient("+stops.join(", ")+")";
    var mask=v.donut?"-webkit-mask:radial-gradient(circle, transparent 55%, #000 56%);mask:radial-gradient(circle, transparent 55%, #000 56%);":"";
    var css=".pie {\n  width: 220px; height: 220px; border-radius: 50%;\n  background: "+grad+";\n"+
      (v.donut?"  -webkit-mask: radial-gradient(circle, transparent 55%, #000 56%);\n  mask: radial-gradient(circle, transparent 55%, #000 56%);\n":"")+"}";
    var legend=slices.map(function(s){
      return '<span style="margin-right:14px"><span style="display:inline-block;width:12px;height:12px;border-radius:3px;background:'+
        esc(s.color)+'"></span> '+esc(s.label)+" "+fmt(s.pct,1)+"%</span>";}).join("");
    return{html:previewBox('<div style="width:200px;height:200px;border-radius:50%;background:'+grad+";"+mask+'"></div>'+
      '<p style="margin:10px 0 0">'+legend+"</p>")+codeBlock(css)};});});

add("e2-102","🌈","Mesh Gradient Generator","Design / CSS","Layered radial gradients for that soft aurora/mesh look, colours and positions dialled in.",function(el){
  FIELDS(el,[["base","Base","#0f172a","color"],["c1","Glow 1","#6d28d9","color"],
    ["c2","Glow 2","#ec4899","color"],["c3","Glow 3","#f59e0b","color"],
    ["spread","Glow spread %",60,"range",[30,100]]],function(v){
    var s=v.spread;
    var bg="radial-gradient(at 18% 22%, "+v.c1+" 0px, transparent "+s+"%), "+
      "radial-gradient(at 82% 12%, "+v.c2+" 0px, transparent "+s+"%), "+
      "radial-gradient(at 68% 88%, "+v.c3+" 0px, transparent "+s+"%), "+
      "radial-gradient(at 12% 85%, "+shade(v.c1,18)+" 0px, transparent "+s+"%)";
    var css=".mesh {\n  background-color: "+v.base+";\n  background-image:\n    "+
      bg.split(", radial").join(",\n    radial")+";\n}";
    return{html:previewBox('<div style="height:190px;border-radius:12px;background-color:'+v.base+
      ";background-image:"+bg+'"></div>')+codeBlock(css)};});});

add("e2-103","🧩","CSS Pattern Backgrounds","Design / CSS","Stripes, checkerboard, dots and blueprint grids — pure CSS, size and colours adjustable.",function(el){
  FIELDS(el,[["kind","Pattern","Dot grid","select",["Dot grid","Checkerboard","Diagonal stripes","Blueprint grid","Crosshatch"]],
    ["fg","Foreground","#6d28d9","color"],["bg","Background","#f5f3ff","color"],
    ["size","Tile size (px)",24,"range",[8,64]]],function(v){
    var s=Number(v.size),bgImage,bgSize;
    if(v.kind==="Dot grid"){bgImage="radial-gradient(circle, "+v.fg+" 2px, transparent 2.5px)";bgSize=s+"px "+s+"px";}
    else if(v.kind==="Checkerboard"){bgImage="repeating-conic-gradient("+v.fg+" 0% 25%, "+v.bg+" 0% 50%)";bgSize=(s*2)+"px "+(s*2)+"px";}
    else if(v.kind==="Diagonal stripes"){bgImage="repeating-linear-gradient(45deg, "+v.fg+" 0 "+(s/2)+"px, "+v.bg+" "+(s/2)+"px "+s+"px)";bgSize="auto";}
    else if(v.kind==="Blueprint grid"){
      bgImage="linear-gradient("+v.fg+"33 1px, transparent 1px), linear-gradient(90deg, "+v.fg+"33 1px, transparent 1px), "+
        "linear-gradient("+v.fg+"66 1px, transparent 1px), linear-gradient(90deg, "+v.fg+"66 1px, transparent 1px)";
      bgSize=s+"px "+s+"px, "+s+"px "+s+"px, "+(s*5)+"px "+(s*5)+"px, "+(s*5)+"px "+(s*5)+"px";}
    else{bgImage="repeating-linear-gradient(45deg, "+v.fg+"55 0 2px, transparent 2px "+s+"px), "+
      "repeating-linear-gradient(-45deg, "+v.fg+"55 0 2px, transparent 2px "+s+"px)";bgSize="auto";}
    var css=".pattern {\n  background-color: "+v.bg+";\n  background-image: "+bgImage+";\n  background-size: "+bgSize+";\n}";
    return{html:previewBox('<div style="height:170px;border-radius:12px;background-color:'+v.bg+
      ";background-image:"+bgImage+";background-size:"+bgSize+'"></div>')+codeBlock(css)};});});

add("e2-104","🍮","Claymorphism Generator","Design / CSS","Soft puffy clay UI: layered inner shadows and big radii from one base colour.",function(el){
  FIELDS(el,[["color","Clay colour","#a78bfa","color"],["radius","Radius (px)",28,"range",[8,48]],
    ["label","Label","Clay button","text"]],function(v){
    var light=shade(v.color,26),dark=shade(v.color,-22);
    var shadow="inset 6px 6px 12px "+light+", inset -6px -6px 12px "+dark+", 12px 16px 28px rgba(60,40,120,.28)";
    var css=".clay {\n  background: "+v.color+";\n  border-radius: "+v.radius+"px;\n"+
      "  box-shadow:\n    inset 6px 6px 12px "+light+",\n    inset -6px -6px 12px "+dark+",\n"+
      "    12px 16px 28px rgba(60,40,120,.28);\n  border: 0;\n  padding: 18px 34px;\n  font-weight: 700;\n}";
    return{html:previewBox('<div style="background:'+shade(v.color,42)+';border-radius:14px;padding:28px;text-align:center">'+
      '<button style="background:'+v.color+";border-radius:"+v.radius+"px;box-shadow:"+shadow+
      ';border:0;padding:18px 34px;font-weight:700;font-size:1.05em;cursor:pointer;color:#241b3a">'+esc(v.label)+"</button></div>")+
      codeBlock(css)};});});

add("e2-105","🕹️","3D Pressable Button CSS","Design / CSS","Chunky arcade button with a hard bottom edge that compresses on :active.",function(el){
  FIELDS(el,[["color","Face colour","#22c55e","color"],["depth","Edge depth (px)",6,"range",[2,14]],
    ["label","Label","PLAY","text"]],function(v){
    var edge=shade(v.color,-26),d=Number(v.depth);
    var css=".btn-3d {\n  background: "+v.color+";\n  color: #fff;\n  border: 0;\n"+
      "  border-radius: 14px;\n  padding: 14px 36px;\n  font-weight: 800;\n  letter-spacing: .06em;\n"+
      "  box-shadow: 0 "+d+"px 0 "+edge+";\n  cursor: pointer;\n  transition: transform .06s, box-shadow .06s;\n}\n"+
      ".btn-3d:hover { filter: brightness(1.06); }\n"+
      ".btn-3d:active {\n  transform: translateY("+(d-1)+"px);\n  box-shadow: 0 1px 0 "+edge+";\n}";
    return{html:previewBox('<div style="text-align:center;padding:16px">'+
      '<button style="background:'+v.color+';color:#fff;border:0;border-radius:14px;padding:14px 36px;'+
      "font-weight:800;letter-spacing:.06em;box-shadow:0 "+d+"px 0 "+edge+';cursor:pointer" '+
      'onmousedown="this.style.transform=\'translateY('+(d-1)+'px)\';this.style.boxShadow=\'0 1px 0 '+edge+'\'" '+
      'onmouseup="this.style.transform=\'\';this.style.boxShadow=\'0 '+d+"px 0 "+edge+'\'">'+esc(v.label)+
      "</button><p>Press and hold it ↑</p></div>")+codeBlock(css)};});});

add("e2-106","🎚️","Toggle Switch Generator","Design / CSS","Accessible checkbox toggle with size, colours and on/off labels — HTML + CSS.",function(el){
  FIELDS(el,[["on","On colour","#6d28d9","color"],["size","Size (px)",56,"range",[36,84,2]],
    ["label","Label","Quantum mode","text"],["checked","Start on",true,"checkbox"]],function(v){
    var w=Number(v.size),h=Math.round(w*0.54),knob=h-6,travel=w-knob-6;
    var id="e2toggle"+Math.floor(Math.random()*1e6);
    var css=".switch { position: relative; width: "+w+"px; height: "+h+"px; flex: none; }\n"+
      ".switch input { opacity: 0; width: 100%; height: 100%; margin: 0; cursor: pointer; }\n"+
      ".switch .track { position: absolute; inset: 0; border-radius: 999px; background: #cbd5e1;\n"+
      "  transition: background .2s; pointer-events: none; }\n"+
      ".switch .track::after { content: \"\"; position: absolute; top: 3px; left: 3px;\n"+
      "  width: "+knob+"px; height: "+knob+"px; border-radius: 50%; background: #fff;\n"+
      "  box-shadow: 0 2px 6px rgba(0,0,0,.3); transition: transform .2s; }\n"+
      ".switch input:checked + .track { background: "+v.on+"; }\n"+
      ".switch input:checked + .track::after { transform: translateX("+travel+"px); }\n"+
      ".switch input:focus-visible + .track { outline: 3px solid "+v.on+"66; outline-offset: 2px; }";
    var html='<label style="display:flex;align-items:center;gap:12px;cursor:pointer">'+
      '<span class="switch" style="position:relative;width:'+w+"px;height:"+h+'px;display:inline-block">'+
      '<input type="checkbox" id="'+id+'"'+(v.checked?" checked":"")+
      ' style="opacity:0;width:100%;height:100%;margin:0;cursor:pointer;position:absolute;inset:0;z-index:1">'+
      '<span class="e2-track" style="position:absolute;inset:0;border-radius:999px;background:'+
      (v.checked?v.on:"#cbd5e1")+';transition:background .2s">'+
      '<span class="e2-knob" style="position:absolute;top:3px;left:3px;width:'+knob+"px;height:"+knob+
      "px;border-radius:50%;background:#fff;box-shadow:0 2px 6px rgba(0,0,0,.3);transition:transform .2s;transform:translateX("+
      (v.checked?travel:0)+'px)"></span></span></span><span>'+esc(v.label)+"</span></label>"+
      "<script>(function(){var i=document.getElementById('"+id+"');if(!i)return;"+
      "i.addEventListener('change',function(){var t=i.parentNode.querySelector('.e2-track');"+
      "var k=i.parentNode.querySelector('.e2-knob');t.style.background=i.checked?'"+v.on+"':'#cbd5e1';"+
      "k.style.transform='translateX('+(i.checked?"+travel+":0)+'px)';});})();</scr"+"ipt>";
    return{html:previewBox(html)+codeBlock(
      '<label class="switch-row">\n  <span class="switch">\n    <input type="checkbox"'+(v.checked?" checked":"")+'>\n    <span class="track"></span>\n  </span>\n  '+v.label+"\n</label>\n\n"+css)};});});

add("e2-107","⏳","Spinner / Loader Generator","Design / CSS","Ring, dots, bars and pulse loaders with size/speed/colour controls and keyframes.",function(el){
  FIELDS(el,[["kind","Style","Ring","select",["Ring","Dots","Bars","Pulse ring"]],
    ["color","Colour","#6d28d9","color"],["size","Size (px)",48,"range",[24,96,4]],
    ["speed","Duration (s)",1,"range",[0.4,2.4,0.1]]],function(v){
    var s=Number(v.size),dur=v.speed+"s",css,preview;
    if(v.kind==="Ring"){
      css=".loader {\n  width: "+s+"px; height: "+s+"px; border-radius: 50%;\n"+
        "  border: "+Math.max(3,Math.round(s/9))+"px solid "+v.color+"33;\n"+
        "  border-top-color: "+v.color+";\n  animation: spin "+dur+" linear infinite;\n}\n"+
        "@keyframes spin { to { transform: rotate(360deg); } }";
      preview='<div style="width:'+s+"px;height:"+s+"px;border-radius:50%;border:"+
        Math.max(3,Math.round(s/9))+"px solid "+v.color+"33;border-top-color:"+v.color+
        ';animation:e2spin '+dur+' linear infinite"></div><style>@keyframes e2spin{to{transform:rotate(360deg)}}</style>';}
    else if(v.kind==="Dots"){
      var d=Math.round(s/4);
      css=".loader { display: flex; gap: "+Math.round(d/2)+"px; }\n"+
        ".loader span { width: "+d+"px; height: "+d+"px; border-radius: 50%; background: "+v.color+";\n"+
        "  animation: bounce "+dur+" ease-in-out infinite; }\n"+
        ".loader span:nth-child(2) { animation-delay: .15s; }\n"+
        ".loader span:nth-child(3) { animation-delay: .3s; }\n"+
        "@keyframes bounce { 0%,100% { transform: translateY(0); opacity:.5 } 50% { transform: translateY(-"+d+"px); opacity:1 } }";
      preview='<div style="display:flex;gap:'+Math.round(d/2)+'px">'+[0,0.15,0.3].map(function(delay){
        return '<span style="width:'+d+"px;height:"+d+"px;border-radius:50%;background:"+v.color+
          ";animation:e2bounce "+dur+" ease-in-out "+delay+'s infinite"></span>';}).join("")+
        "</div><style>@keyframes e2bounce{0%,100%{transform:translateY(0);opacity:.5}50%{transform:translateY(-"+d+"px);opacity:1}}</style>";}
    else if(v.kind==="Bars"){
      var bw=Math.round(s/7);
      css=".loader { display: flex; gap: 4px; align-items: flex-end; height: "+s+"px; }\n"+
        ".loader span { width: "+bw+"px; background: "+v.color+"; border-radius: 3px;\n"+
        "  animation: bars "+dur+" ease-in-out infinite; }\n"+
        [1,2,3,4,5].map(function(i){return ".loader span:nth-child("+i+") { animation-delay: "+((i-1)*0.1).toFixed(1)+"s; }";}).join("\n")+
        "\n@keyframes bars { 0%,100% { height: 30% } 50% { height: 100% } }";
      preview='<div style="display:flex;gap:4px;align-items:flex-end;height:'+s+'px">'+
        [0,0.1,0.2,0.3,0.4].map(function(delay){
          return '<span style="width:'+bw+"px;background:"+v.color+";border-radius:3px;animation:e2bars "+
            dur+" ease-in-out "+delay+'s infinite"></span>';}).join("")+
        "</div><style>@keyframes e2bars{0%,100%{height:30%}50%{height:100%}}</style>";}
    else{
      css=".loader {\n  width: "+s+"px; height: "+s+"px; border-radius: 50%;\n"+
        "  border: 3px solid "+v.color+";\n  animation: pulse "+dur+" ease-out infinite;\n}\n"+
        "@keyframes pulse {\n  0% { transform: scale(.4); opacity: 1; }\n"+
        "  100% { transform: scale(1); opacity: 0; }\n}";
      preview='<div style="width:'+s+"px;height:"+s+"px;border-radius:50%;border:3px solid "+v.color+
        ';animation:e2pulse '+dur+' ease-out infinite"></div><style>@keyframes e2pulse{0%{transform:scale(.4);opacity:1}100%{transform:scale(1);opacity:0}}</style>';}
    return{html:previewBox('<div style="display:flex;justify-content:center;padding:18px">'+preview+"</div>")+
      codeBlock(css+'\n\n<!-- Respect motion preferences -->\n@media (prefers-reduced-motion: reduce) {\n  .loader, .loader span { animation-duration: 3s; }\n}')};});});

add("e2-108","🦴","Skeleton Screen Generator","Design / CSS","Shimmering placeholder layout (avatar, lines, image block) while content loads.",function(el){
  FIELDS(el,[["kind","Layout","Card","select",["Card","List row","Article"]],
    ["base","Base colour","#e2e8f0","color"],["shine","Shine colour","#f8fafc","color"]],function(v){
    var anim="background:linear-gradient(100deg,"+v.base+" 40%,"+v.shine+" 50%,"+v.base+" 60%);background-size:200% 100%;animation:e2shimmer 1.4s infinite";
    function block(w,h,r){return '<div style="width:'+w+";height:"+h+"px;border-radius:"+r+"px;"+anim+'"></div>';}
    var inner;
    if(v.kind==="Card")inner=block("100%",150,12)+'<div style="display:flex;gap:12px;margin-top:14px;align-items:center">'+
      block("48px",48,50)+'<div style="flex:1;display:grid;gap:8px">'+block("55%",14,7)+block("35%",12,6)+"</div></div>"+
      '<div style="display:grid;gap:8px;margin-top:14px">'+block("100%",12,6)+block("92%",12,6)+block("70%",12,6)+"</div>";
    else if(v.kind==="List row")inner=[1,2,3].map(function(){
      return '<div style="display:flex;gap:12px;align-items:center;margin-bottom:14px">'+block("44px",44,50)+
        '<div style="flex:1;display:grid;gap:8px">'+block("60%",14,7)+block("40%",12,6)+"</div>"+block("64px",28,8)+"</div>";}).join("");
    else inner=block("75%",30,8)+'<div style="display:grid;gap:9px;margin-top:16px">'+
      block("100%",13,6)+block("100%",13,6)+block("96%",13,6)+block("88%",13,6)+block("60%",13,6)+"</div>"+
      '<div style="margin-top:16px">'+block("100%",180,12)+"</div>";
    var css=".skeleton {\n  background: linear-gradient(100deg, "+v.base+" 40%, "+v.shine+" 50%, "+v.base+" 60%);\n"+
      "  background-size: 200% 100%;\n  animation: shimmer 1.4s infinite;\n  border-radius: 8px;\n}\n"+
      "@keyframes shimmer {\n  from { background-position: 120% 0; }\n  to { background-position: -80% 0; }\n}";
    return{html:previewBox(inner)+
      "<style>@keyframes e2shimmer{from{background-position:120% 0}to{background-position:-80% 0}}</style>"+
      codeBlock(css+'\n\n<!-- aria-busy="true" on the container; hide skeletons from AT with aria-hidden="true" -->')};});});

add("e2-109","💬","Tooltip CSS Generator","Design / CSS","Pure-CSS tooltip (data-tooltip attribute) in four directions with arrow.",function(el){
  FIELDS(el,[["dir","Direction","Top","select",["Top","Bottom","Left","Right"]],
    ["bg","Background","#171321","color"],["text","Tooltip text","Quantum tip!","text"],
    ["label","Trigger label","Hover me","text"]],function(v){
    var pos={Top:"bottom: calc(100% + 10px); left: 50%; transform: translate(-50%, 4px);",
      Bottom:"top: calc(100% + 10px); left: 50%; transform: translate(-50%, -4px);",
      Left:"right: calc(100% + 10px); top: 50%; transform: translate(4px, -50%);",
      Right:"left: calc(100% + 10px); top: 50%; transform: translate(-4px, -50%);"}[v.dir];
    var css="[data-tooltip] { position: relative; }\n"+
      "[data-tooltip]::after {\n  content: attr(data-tooltip);\n  position: absolute;\n  "+pos+"\n"+
      "  background: "+v.bg+"; color: #fff;\n  padding: 6px 10px; border-radius: 8px;\n"+
      "  font-size: 13px; white-space: nowrap;\n  opacity: 0; pointer-events: none;\n"+
      "  transition: opacity .18s, transform .18s;\n  z-index: 20;\n}\n"+
      "[data-tooltip]:hover::after, [data-tooltip]:focus-visible::after {\n  opacity: 1;\n"+
      "  transform: "+(v.dir==="Top"||v.dir==="Bottom"?"translate(-50%, 0)":"translate(0, -50)")+";\n}";
    var inlinePos={Top:"bottom:calc(100% + 10px);left:50%;transform:translateX(-50%)",
      Bottom:"top:calc(100% + 10px);left:50%;transform:translateX(-50%)",
      Left:"right:calc(100% + 10px);top:50%;transform:translateY(-50%)",
      Right:"left:calc(100% + 10px);top:50%;transform:translateY(-50%)"}[v.dir];
    var preview='<div style="text-align:center;padding:34px"><span style="position:relative;display:inline-block" '+
      'onmouseover="this.firstElementChild.style.opacity=1" onmouseout="this.firstElementChild.style.opacity=0">'+
      '<span style="position:absolute;'+inlinePos+";background:"+v.bg+';color:#fff;padding:6px 10px;border-radius:8px;'+
      'font-size:13px;white-space:nowrap;opacity:0;transition:opacity .18s;pointer-events:none;z-index:5">'+esc(v.text)+"</span>"+
      '<button class="q-btn">'+esc(v.label)+"</button></span></div>";
    return{html:previewBox(preview)+codeBlock(
      '<button data-tooltip="'+v.text.replace(/"/g,"&quot;")+'">'+v.label+"</button>\n\n"+css+
      "\n\n/* Keyboard users: trigger must be focusable (button/link) — :focus-visible handles the rest. */")};});});

add("e2-110","🃏","Card Hover Effects Studio","Design / CSS","Lift, tilt, glow and shine-sweep card hovers with transition timing controls.",function(el){
  FIELDS(el,[["effect","Effect","Lift + shadow","select",["Lift + shadow","3D tilt","Glow border","Shine sweep"]],
    ["color","Accent","#6d28d9","color"],["ms","Duration (ms)",250,"range",[100,600,50]]],function(v){
    var dur=(Number(v.ms)/1000)+"s",css,hoverStyle="";
    if(v.effect==="Lift + shadow"){
      css=".card { transition: transform "+dur+" ease, box-shadow "+dur+" ease; }\n"+
        ".card:hover {\n  transform: translateY(-8px);\n  box-shadow: 0 20px 40px rgba(20,10,60,.22);\n}";
      hoverStyle="transform:translateY(-8px);box-shadow:0 20px 40px rgba(20,10,60,.22)";}
    else if(v.effect==="3D tilt"){
      css=".card { transition: transform "+dur+" ease; transform-style: preserve-3d; }\n"+
        ".card:hover { transform: perspective(700px) rotateX(6deg) rotateY(-8deg) scale(1.02); }";
      hoverStyle="transform:perspective(700px) rotateX(6deg) rotateY(-8deg) scale(1.02)";}
    else if(v.effect==="Glow border"){
      css=".card { border: 2px solid transparent; transition: box-shadow "+dur+", border-color "+dur+"; }\n"+
        ".card:hover {\n  border-color: "+v.color+";\n  box-shadow: 0 0 0 4px "+v.color+"33, 0 0 28px "+v.color+"66;\n}";
      hoverStyle="border-color:"+v.color+";box-shadow:0 0 0 4px "+v.color+"33,0 0 28px "+v.color+"66";}
    else{
      css=".card { position: relative; overflow: hidden; }\n"+
        ".card::before {\n  content: \"\"; position: absolute; inset: 0;\n"+
        "  background: linear-gradient(115deg, transparent 30%, rgba(255,255,255,.45) 50%, transparent 70%);\n"+
        "  transform: translateX(-120%); transition: transform "+dur+" ease;\n}\n"+
        ".card:hover::before { transform: translateX(120%); }";
      hoverStyle="";}
    var card='<div style="max-width:280px;margin:8px auto;background:linear-gradient(140deg,'+v.color+","+shade(v.color,22)+
      ');color:#fff;border-radius:16px;padding:22px;border:2px solid transparent;transition:all '+dur+' ease;cursor:pointer" '+
      'onmouseover="this.style.cssText+=\';'+hoverStyle+'\'" '+
      'onmouseout="this.style.transform=\'\';this.style.boxShadow=\'\';this.style.borderColor=\'transparent\'">'+
      "<strong style=\"font-size:1.15em\">Nexus Quantum</strong><p style=\"opacity:.9\">Hover this card — "+
      esc(v.effect.toLowerCase())+" in "+v.ms+"ms.</p></div>";
    return{html:previewBox(card)+codeBlock(css)};});});

add("e2-111","🌫️","CSS Mask Fader","Design / CSS","Fade an element's edge with mask-image gradients (scroll fades, hero blends).",function(el){
  FIELDS(el,[["dir","Fade direction","Bottom","select",["Bottom","Top","Left","Right","Both ends (vertical)"]],
    ["fade","Fade length %",35,"range",[10,80,5]],["color","Artwork colour","#6d28d9","color"]],function(v){
    var f=Number(v.fade),grad;
    if(v.dir==="Bottom")grad="linear-gradient(to bottom, #000 "+(100-f)+"%, transparent 100%)";
    else if(v.dir==="Top")grad="linear-gradient(to top, #000 "+(100-f)+"%, transparent 100%)";
    else if(v.dir==="Left")grad="linear-gradient(to left, #000 "+(100-f)+"%, transparent 100%)";
    else if(v.dir==="Right")grad="linear-gradient(to right, #000 "+(100-f)+"%, transparent 100%)";
    else grad="linear-gradient(to bottom, transparent 0, #000 "+f+"%, #000 "+(100-f)+"%, transparent 100%)";
    var css=".faded {\n  -webkit-mask-image: "+grad+";\n  mask-image: "+grad+";\n}";
    var art="repeating-linear-gradient(45deg,"+v.color+" 0 18px,"+shade(v.color,20)+" 18px 36px)";
    return{html:previewBox('<div style="height:170px;border-radius:12px;background:'+art+
      ";-webkit-mask-image:"+grad+";mask-image:"+grad+'"></div>')+codeBlock(css+
      "\n\nMasks hide pixels without touching layout — perfect for scrollable lists and image-to-background blends.")};});});

add("e2-112","🖱️","Scrollbar Styling Generator","Design / CSS","Thin themed scrollbars for WebKit + Firefox (scrollbar-width/color).",function(el){
  FIELDS(el,[["thumb","Thumb colour","#6d28d9","color"],["track","Track colour","#ece9f7","color"],
    ["width","Width (px)",10,"range",[4,20]],["round","Rounded thumb",true,"checkbox"]],function(v){
    var r=v.round?Math.round(Number(v.width)/2):0;
    var css="/* Firefox */\n.scroller {\n  scrollbar-width: thin;\n  scrollbar-color: "+v.thumb+" "+v.track+";\n}\n\n"+
      "/* Chrome / Edge / Safari */\n.scroller::-webkit-scrollbar { width: "+v.width+"px; height: "+v.width+"px; }\n"+
      ".scroller::-webkit-scrollbar-track { background: "+v.track+"; }\n"+
      ".scroller::-webkit-scrollbar-thumb {\n  background: "+v.thumb+";\n  border-radius: "+r+"px;\n"+
      "  border: 2px solid "+v.track+";\n}\n"+
      ".scroller::-webkit-scrollbar-thumb:hover { background: "+shade(v.thumb,-12)+"; }";
    var uid="e2scroll"+Math.floor(Math.random()*1e6);
    var linesHtml="";for(var i=1;i<=14;i++)linesHtml+="<p style=\"margin:0 0 10px\">Line "+i+" — scroll inside this box to see your scrollbar.</p>";
    return{html:previewBox('<div class="'+uid+'" style="height:150px;overflow-y:auto;padding-right:10px;scrollbar-width:thin;scrollbar-color:'+
      v.thumb+" "+v.track+'">'+linesHtml+"</div>"+
      "<style>."+uid+"::-webkit-scrollbar{width:"+v.width+"px}."+uid+"::-webkit-scrollbar-track{background:"+v.track+
      "}."+uid+"::-webkit-scrollbar-thumb{background:"+v.thumb+";border-radius:"+r+"px;border:2px solid "+v.track+"}</style>")+
      codeBlock(css)};});});

add("e2-113","🎯","Focus Ring Designer","Design / CSS","Visible, on-brand :focus-visible rings that pass WCAG non-text contrast.",function(el){
  FIELDS(el,[["color","Ring colour","#6d28d9","color"],["width","Ring width (px)",3,"range",[1,6]],
    ["offset","Offset (px)",2,"range",[0,6]],["style","Style","Double ring (halo)","select",
      ["Double ring (halo)","Solid outline","Glow shadow"]]],function(v){
    var w=Number(v.width),o=Number(v.offset),css;
    if(v.style.indexOf("Double")===0)
      css=":focus-visible {\n  outline: "+w+"px solid "+v.color+";\n  outline-offset: "+o+"px;\n"+
        "  box-shadow: 0 0 0 "+(w+o+3)+"px "+v.color+"33;\n}";
    else if(v.style.indexOf("Solid")===0)
      css=":focus-visible {\n  outline: "+w+"px solid "+v.color+";\n  outline-offset: "+o+"px;\n}";
    else
      css=":focus-visible {\n  outline: none;\n  box-shadow: 0 0 0 "+w+"px "+v.color+", 0 0 "+(w*6)+"px "+v.color+"88;\n}";
    var ringStyle=v.style.indexOf("Glow")===0?
      "box-shadow:0 0 0 "+w+"px "+v.color+",0 0 "+(w*6)+"px "+v.color+"88":
      "outline:"+w+"px solid "+v.color+";outline-offset:"+o+"px"+
      (v.style.indexOf("Double")===0?";box-shadow:0 0 0 "+(w+o+3)+"px "+v.color+"33":"");
    return{html:previewBox('<div style="display:flex;gap:16px;flex-wrap:wrap;padding:12px">'+
      '<button class="q-btn" style="'+ringStyle+'">Focused button</button>'+
      '<input class="q-in" value="Focused input" style="'+ringStyle+'">'+
      '<a href="#" onclick="return false" style="'+ringStyle+';border-radius:4px">Focused link</a></div>')+
      codeBlock(css+"\n\nNever outline:none without a replacement — keyboard users navigate by this ring. "+
        "Aim for ≥3:1 contrast against adjacent colours (WCAG 2.4.11/1.4.11).")};});});

add("e2-114","📏","Baseline Grid & Vertical Rhythm","Design / CSS","Derive a spacing scale from your line-height so everything sits on the grid.",function(el){
  FIELDS(el,[["font","Base font size (px)",16,"range",[12,22]],
    ["lh","Line-height ratio",1.5,"range",[1.2,1.9,0.05]]],function(v){
    var base=Number(v.font),lh=Number(v.lh),unit=base*lh;
    var scale=[0.25,0.5,1,1.5,2,3,4].map(function(m){
      return "  --space-"+String(m).replace(".","-")+": "+fmt(unit*m,1)+"px; /* "+m+" × baseline */";});
    var css=":root {\n  --baseline: "+fmt(unit,1)+"px;\n"+scale.join("\n")+"}\n\n"+
      "body { font-size: "+base+"px; line-height: "+lh+"; }\n"+
      "h1 { font-size: "+fmt(base*2.5,0)+"px; line-height: "+fmt(unit*2,0)+"px; margin: 0 0 "+fmt(unit,0)+"px; }\n"+
      "p { margin: 0 0 "+fmt(unit,0)+"px; }";
    var preview='<div style="background:repeating-linear-gradient(to bottom, transparent 0, transparent '+
      (unit-1)+'px, rgba(109,40,217,.35) '+(unit-1)+"px, rgba(109,40,217,.35) "+unit+'px);font-size:'+base+
      "px;line-height:"+lh+'"><strong style="font-size:'+fmt(base*1.6,0)+'px">Baseline rhythm</strong>'+
      "<p style=\"margin:0\">Every line of this paragraph lands on the purple grid. Headings and margins use whole multiples of the "+
      fmt(unit,1)+"px unit, so columns of text stay in sync.</p></div>";
    return{html:previewBox(preview)+codeBlock(css)};});});

add("e2-115","📖","Measure & Line-Height Optimizer","Design / CSS","Characters-per-line maths: ideal column width for your font size, and vice versa.",function(el){
  FIELDS(el,[["font","Font size (px)",18,"range",[13,26]],
    ["width","Column width (px)",640,"range",[320,960,20]]],function(v){
    var font=Number(v.font),width=Number(v.width);
    var avgChar=font*0.5; /* average glyph ≈ 0.5em for typical text faces */
    var cpl=width/avgChar;
    var idealMin=45*avgChar,idealMax=75*avgChar,ideal=66*avgChar;
    var verdict=cpl<45?"Too narrow — choppy, hyphenation city.":
      cpl>75?"Too wide — eyes lose the next line start.":
      "✓ In the comfortable 45–75 characters zone.";
    var sample="The quick brown fox jumps over the lazy dog while the designer checks the measure of this column of text carefully.";
    return{html:previewBox('<div style="max-width:'+width+"px;font-size:"+font+
        'px;line-height:1.6;border-left:3px solid #6d28d9;padding-left:14px">'+esc(sample)+"</div>")+
      codeBlock("Font "+font+"px · column "+width+"px → ≈"+fmt(cpl,0)+" characters per line\n"+
        verdict+"\n\nIdeal width at "+font+"px: "+fmt(idealMin,0)+"–"+fmt(idealMax,0)+
        "px (sweet spot ≈"+fmt(ideal,0)+"px for 66 chars)\n\n"+
        ".prose {\n  max-width: 66ch; /* ch = width of '0' — self-adjusting */\n  font-size: "+font+"px;\n"+
        "  line-height: "+(font<=16?"1.6":font<=20?"1.55":"1.45")+";\n}")};});});

add("e2-116","🔤","Variable Font Axis Playground","Design / CSS","font-variation-settings axes (wght/wdth/slnt) with live preview and CSS.",function(el){
  FIELDS(el,[["wght","Weight (wght)",650,"range",[100,900,10]],
    ["wdth","Width (wdth)",100,"range",[62,125]],
    ["slnt","Slant (slnt)",0,"range",[-12,0]],
    ["text","Preview text","Nexus Quantum","text"]],function(v){
    var settings="'wght' "+v.wght+", 'wdth' "+v.wdth+", 'slnt' "+v.slnt;
    var css=".variable {\n  font-family: \"Inter var\", system-ui, sans-serif;\n"+
      "  font-variation-settings: "+settings+";\n  /* Fallbacks for non-variable fonts: */\n"+
      "  font-weight: "+v.wght+";\n  font-stretch: "+v.wdth+"%;\n}";
    return{html:previewBox('<div style="font-size:2.6em;line-height:1.15;font-weight:'+v.wght+
        ";font-stretch:"+v.wdth+"%;font-variation-settings:"+settings+
        ';transform:skewX('+(-Number(v.slnt)*0.6)+'deg)">'+esc(v.text)+"</div>"+
        "<p>Axes only move if the loaded font is variable and exposes them (Inter, Roboto Flex, Fraunces…). "+
        "Weight also maps to plain font-weight, shown here as fallback.</p>")+codeBlock(css)};});});

add("e2-117","🌑","Long Text-Shadow Generator","Design / CSS","Retro layered long shadow for display type, depth and direction controlled.",function(el){
  FIELDS(el,[["color","Shadow colour","#312e81","color"],["text","Text","NEXUS","text"],
    ["depth","Depth (layers)",18,"range",[4,40]],["angle","Angle",45,"select",["45","135","225","315"]]],
    function(v){
    var depth=Number(v.depth),ang=Number(v.angle)*Math.PI/180;
    var dx=Math.round(Math.cos(ang)),dy=Math.round(Math.sin(ang));
    if(dx===0)dx=1;if(dy===0)dy=1;
    var layers=[];for(var i=1;i<=depth;i++)layers.push((dx*i)+"px "+(dy*i)+"px 0 "+v.color);
    var css=".long-shadow {\n  text-shadow:\n    "+layers.join(",\n    ")+";\n}";
    return{html:previewBox('<div style="background:'+shade(v.color,55)+
        ';border-radius:12px;padding:30px;text-align:center;overflow:hidden">'+
        '<span style="font-size:3.4em;font-weight:900;letter-spacing:.04em;color:#fff;text-shadow:'+
        layers.join(",")+'">'+esc(v.text)+"</span></div>")+codeBlock(css)};});});

add("e2-118","✒️","SVG Stroke-Dash Animator","Design / CSS","Line-drawing animation: dasharray/dashoffset maths for check, heart and arrow paths.",function(el){
  FIELDS(el,[["shape","Shape","Check mark","select",["Check mark","Heart","Arrow","Circle"]],
    ["color","Stroke colour","#6d28d9","color"],["dur","Duration (s)",1.6,"range",[0.5,4,0.1]]],function(v){
    var paths={"Check mark":{d:"M14 44 L36 66 L86 18",len:110},
      "Heart":{d:"M50 84 C20 60 8 42 8 28 C8 14 20 6 32 6 C42 6 48 12 50 18 C52 12 58 6 68 6 C80 6 92 14 92 28 C92 42 80 60 50 84 Z",len:290},
      "Arrow":{d:"M8 50 L78 50 M58 28 L80 50 L58 72",len:140},
      "Circle":{d:"M50 6 A44 44 0 1 1 49.9 6",len:277}};
    var p=paths[v.shape];
    var css=".draw path {\n  fill: none;\n  stroke: "+v.color+";\n  stroke-width: 6;\n"+
      "  stroke-linecap: round;\n  stroke-linejoin: round;\n"+
      "  stroke-dasharray: "+p.len+";\n  stroke-dashoffset: "+p.len+";\n"+
      "  animation: draw "+v.dur+"s ease forwards;\n}\n"+
      "@keyframes draw { to { stroke-dashoffset: 0; } }";
    var uid="e2draw"+Math.floor(Math.random()*1e6);
    return{html:previewBox('<div style="text-align:center"><svg class="'+uid+'" viewBox="0 0 100 100" width="170" height="170">'+
        '<path d="'+p.d+'" fill="none" stroke="'+v.color+'" stroke-width="6" stroke-linecap="round" stroke-linejoin="round" '+
        'stroke-dasharray="'+p.len+'" stroke-dashoffset="'+p.len+'"/></svg>'+
        '<br><button class="q-btn" onclick="var p=document.querySelector(\'.'+uid+' path\');'+
        "p.style.animation='none';void p.getBoundingClientRect();p.style.animation='e2drawanim "+v.dur+"s ease forwards'\">Replay</button></div>"+
        "<style>@keyframes e2drawanim{to{stroke-dashoffset:0}}."+uid+" path{animation:e2drawanim "+v.dur+"s ease forwards}</style>")+
      codeBlock(css+"\n\nGet exact lengths in JS: path.getTotalLength() → "+p.len+" here (approx).")};});});

add("e2-119","⭐","SVG Star / Polygon Generator","Design / CSS","Regular polygons and stars as SVG points, with rotation and inner-radius control.",function(el){
  FIELDS(el,[["points","Points / sides",5,"range",[3,16]],
    ["inner","Inner radius % (100 = polygon)",45,"range",[15,100,5]],
    ["color","Fill","#f59e0b","color"],["rotate","Rotation°",-90,"range",[-180,180,5]]],function(v){
    var n=Number(v.points),inner=Number(v.inner)/100,rot=Number(v.rotate)*Math.PI/180;
    var pts=[],total=inner>=1?n:n*2;
    for(var i=0;i<total;i++){var r=inner>=1?46:(i%2===0?46:46*inner);
      var a=rot+i/total*Math.PI*2;
      pts.push(fmt(50+r*Math.cos(a),2)+","+fmt(50+r*Math.sin(a),2));}
    var svg='<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">\n  <polygon points="'+
      pts.join(" ")+'" fill="'+v.color+'"/>\n</svg>';
    return{html:previewBox('<div style="text-align:center"><svg viewBox="0 0 100 100" width="190" height="190">'+
        '<polygon points="'+pts.join(" ")+'" fill="'+v.color+'"/></svg></div>')+
      codeBlock(svg+"\n\n"+(inner>=1?n+"-sided polygon":n+"-point star")+", "+total+" vertices.")};});});

add("e2-120","🍩","SVG Donut Chart Generator","Design / CSS","Stroke-dasharray donut segments with labels — accessible SVG with title/desc.",function(el){
  FIELDS(el,[["data","Segments (label, value, colour)","Desktop, 55, #6d28d9\nMobile, 35, #f59e0b\nTablet, 10, #10b981","textarea"],
    ["thick","Ring thickness",26,"range",[10,44,2]]],function(v){
    var segs=lines(v.data).map(function(ln){var p=ln.split(",");
      return{label:(p[0]||"").trim(),val:num(p[1]),color:(p[2]||"#888").trim()};})
      .filter(function(s){return s.label&&s.val>0;});
    if(!segs.length)throw new Error("Add segments as: label, value, #colour");
    var total=segs.reduce(function(a,s){return a+s.val;},0);
    var r=70,C=2*Math.PI*r,acc=0;
    var circles=segs.map(function(s){var frac=s.val/total;
      var dash=frac*C,offset=-acc*C;acc+=frac;s.pct=frac*100;
      return '<circle cx="90" cy="90" r="'+r+'" fill="none" stroke="'+esc(s.color)+
        '" stroke-width="'+v.thick+'" stroke-dasharray="'+fmt(dash,2)+" "+fmt(C-dash,2)+
        '" stroke-dashoffset="'+fmt(offset,2)+'" transform="rotate(-90 90 90)"/>';}).join("\n  ");
    var svg='<svg viewBox="0 0 180 180" role="img" aria-label="Donut chart">\n  <title>'+
      segs.map(function(s){return esc(s.label)+" "+fmt(s.pct,0)+"%";}).join(", ")+"</title>\n  "+
      circles+"\n</svg>";
    var legend=segs.map(function(s){
      return '<span style="margin-right:14px"><span style="display:inline-block;width:12px;height:12px;border-radius:3px;background:'+
        esc(s.color)+'"></span> '+esc(s.label)+" "+fmt(s.pct,1)+"%</span>";}).join("");
    return{html:previewBox('<div style="text-align:center"><svg viewBox="0 0 180 180" width="210" height="210">'+
        circles+"</svg><p>"+legend+"</p></div>")+codeBlock(svg)};});});

/* ================= TIME / DATE DEV TOOLS ================= */

add("e2-121","⏱️","ISO 8601 Duration Parser & Builder","Time / date dev","Parse P1DT2H30M durations, add them to a start date, and build them from parts.",function(el){
  FIELDS(el,[["dur","ISO 8601 duration","P1DT2H30M","text"],
    ["start","Start (optional)","2026-12-27T16:00","datetime-local"]],function(v){
    var m=v.dur.trim().match(/^P(?:(\d+)Y)?(?:(\d+)M)?(?:(\d+)W)?(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:([\d.]+)S)?)?$/);
    if(!m||v.dur.trim()==="P"||v.dur.trim()==="PT")throw new Error("Format: P[n]Y[n]M[n]W[n]DT[n]H[n]M[n]S — e.g. P1DT2H30M");
    var parts={years:num(m[1]),months:num(m[2]),weeks:num(m[3]),days:num(m[4]),
      hours:num(m[5]),minutes:num(m[6]),seconds:num(m[7])};
    var approxSeconds=((parts.years*365.2425+parts.months*30.4375+parts.weeks*7+parts.days)*24+
      parts.hours)*3600+parts.minutes*60+parts.seconds;
    var out=Object.keys(parts).filter(function(k){return parts[k];})
      .map(function(k){return parts[k]+" "+k;}).join(", ")||"zero duration";
    out+="\n≈ "+fmt(approxSeconds,0)+" seconds · "+fmt(approxSeconds/3600,2)+" hours · "+fmt(approxSeconds/86400,3)+" days"+
      "\n(Years/months approximated — calendar maths needs a start date.)";
    if(v.start){var d=new Date(v.start);
      if(!isNaN(d)){d.setFullYear(d.getFullYear()+parts.years);
        d.setMonth(d.getMonth()+parts.months);
        d.setDate(d.getDate()+parts.weeks*7+parts.days);
        d.setHours(d.getHours()+parts.hours,d.getMinutes()+parts.minutes,
          d.getSeconds()+parts.seconds);
        out+="\n\n"+v.start+" + "+v.dur.trim()+"  =  "+d.toLocaleString()+
          "\nISO: "+d.toISOString();}}
    return out;});});

add("e2-122","📅","HTTP Date / RFC 2822 Formatter","Time / date dev","Format dates for HTTP headers and email, and parse them back to ISO/unix.",function(el){
  FIELDS(el,[["dt","Date & time (local)","2026-12-27T16:30","datetime-local"],
    ["parse","…or parse this header date","Sun, 27 Dec 2026 21:30:00 GMT","text"]],function(v){
    var d=v.dt?new Date(v.dt):new Date();
    if(isNaN(d))throw new Error("Pick a valid date");
    var out="HTTP-date (IMF-fixdate, always GMT):\n  "+d.toUTCString()+
      "\nRFC 2822 (email):\n  "+d.toUTCString().replace("GMT","+0000")+
      "\nISO 8601:\n  "+d.toISOString()+
      "\nUnix seconds:\n  "+Math.floor(d.getTime()/1000);
    if(v.parse.trim()){var p=new Date(v.parse.trim());
      out+="\n\nParsed '"+v.parse.trim()+"':\n  "+
        (isNaN(p)?"⚠ could not parse":"ISO "+p.toISOString()+" · unix "+Math.floor(p.getTime()/1000)+
          " · local "+p.toLocaleString());}
    return out+"\n\nHTTP dates must be GMT — sending local time in Last-Modified breaks caching.";});});

add("e2-123","🔢","Timestamp Unit Detector","Time / date dev","Paste a mystery integer: is it seconds, milliseconds, microseconds or nanoseconds?",function(el){
  TA(el,"Timestamp integer","1798765432100",function(s){
    var raw=s.trim().replace(/[,_ ]/g,"");
    if(!/^-?\d+$/.test(raw))throw new Error("Enter an integer timestamp");
    var n=BigInt(raw),abs=n<0n?-n:n;
    var units=[["seconds",1n],["milliseconds",1000n],["microseconds",1000000n],["nanoseconds",1000000000n]];
    var nowSec=BigInt(Math.floor(Date.now()/1000));
    var rows=units.map(function(u){var sec=n/u[1];
      var date=new Date(Number(sec)*1000);
      var plausible=sec>0n&&sec<4102444800n; /* before 2100 */
      var rel=sec-nowSec;
      var relText=!plausible?"":rel===0n?"now":
        (rel>0n?"in ":"")+fmt(Math.abs(Number(rel))/86400,1)+" days"+(rel<0n?" ago":" from now");
      return u[0].padEnd(14)+(plausible?date.toISOString()+"  ("+relText+")":"implausible date");});
    var digits=abs.toString().length;
    var guess=digits<=11?"seconds":digits<=14?"milliseconds":digits<=17?"microseconds":"nanoseconds";
    return rows.join("\n")+"\n\n"+digits+" digits → almost certainly "+guess+
      " (JS Date.now() = ms, Unix time() = s, Go UnixNano = ns).";},3);});

add("e2-124","🔤","Date Format Token Translator","Time / date dev","Translate format strings between strftime, Day.js/moment, ICU and Go layouts.",function(el){
  FIELDS(el,[["from","From","Day.js / moment","select",["Day.js / moment","strftime (Python/C)","ICU (Java/Intl)","Go layout"]],
    ["fmt","Format string","YYYY-MM-DD HH:mm:ss","text"]],function(v){
    /* canonical token table: [dayjs, strftime, icu, go] */
    var table=[["YYYY","%Y","yyyy","2006"],["YY","%y","yy","06"],
      ["MMMM","%B","MMMM","January"],["MMM","%b","MMM","Jan"],
      ["MM","%m","MM","01"],["M","%-m","M","1"],
      ["DD","%d","dd","02"],["D","%-d","d","2"],
      ["dddd","%A","EEEE","Monday"],["ddd","%a","EEE","Mon"],
      ["HH","%H","HH","15"],["hh","%I","hh","03"],["h","%-I","h","3"],
      ["mm","%M","mm","04"],["ss","%S","ss","05"],["SSS","%f","SSS","000"],
      ["A","%p","a","PM"],["a","%P","a","pm"],
      ["ZZ","%z","Z","-0700"],["Z","%:z","XXX","-07:00"]];
    var srcIdx={"Day.js / moment":0,"strftime (Python/C)":1,"ICU (Java/Intl)":2,"Go layout":3}[v.from];
    var names=["Day.js / moment","strftime","ICU","Go layout"];
    function translate(targetIdx){
      var s=v.fmt,out="",i=0;
      var tokens=table.slice().sort(function(a,b){
        return b[srcIdx].length-a[srcIdx].length;});
      while(i<s.length){var matched=false;
        for(var t=0;t<tokens.length;t++){var tok=tokens[t][srcIdx];
          if(tok&&s.substr(i,tok.length)===tok){out+=tokens[t][targetIdx];i+=tok.length;matched=true;break;}}
        if(!matched){out+=s[i];i++;}}
      return out;}
    return names.map(function(name,i){
      return name.padEnd(18)+(i===srcIdx?v.fmt+"   (input)":translate(i));}).join("\n")+
      "\n\nExample instant 2026-12-27 16:30:05 → check each dialect renders the same."+
      "\n⚠ Go layouts are example-based (Mon Jan 2 15:04:05 2006) — literal numbers in your format can collide.";});});

add("e2-125","💼","Business Days Calculator","Time / date dev","Working days between dates, skipping weekends and your holiday list; add N business days.",function(el){
  FIELDS(el,[["start","Start","2026-12-24","date"],["end","End","2027-01-05","date"],
    ["add","…or add N business days to start",5,"number"],
    ["holidays","Holidays (one YYYY-MM-DD per line)","2026-12-25\n2027-01-01","textarea"]],function(v){
    var hol={};lines(v.holidays).forEach(function(h){if(h.trim())hol[h.trim()]=1;});
    function key(d){return d.toISOString().slice(0,10);}
    function isBiz(d){var day=d.getUTCDay();return day!==0&&day!==6&&!hol[key(d)];}
    var start=new Date(v.start+"T00:00:00Z"),end=new Date(v.end+"T00:00:00Z");
    if(isNaN(start)||isNaN(end))throw new Error("Pick both dates");
    var count=0,cur=new Date(start),guard=0;
    var dir=end>=start?1:-1;
    while((dir>0?cur<=end:cur>=end)&&guard++<4000){
      if(isBiz(cur))count+=dir;
      cur.setUTCDate(cur.getUTCDate()+dir);}
    var addN=Math.floor(num(v.add,0)),d2=new Date(start),remaining=Math.abs(addN),step=addN>=0?1:-1;
    while(remaining>0){d2.setUTCDate(d2.getUTCDate()+step);if(isBiz(d2))remaining--;}
    return "Business days "+v.start+" → "+v.end+" (inclusive): "+count+
      "\nCalendar days: "+Math.round(Math.abs(end-start)/86400000+1)+
      "\nHolidays excluded: "+Object.keys(hol).length+
      "\n\n"+v.start+" + "+addN+" business days = "+key(d2)+
      " ("+d2.toLocaleDateString(undefined,{weekday:"long",timeZone:"UTC"})+")";});});

add("e2-126","🗓️","ISO Week-Date & Ordinal Calculator","Time / date dev","Date ↔ ISO week-date (2026-W52-7) plus ordinal day-of-year, both directions.",function(el){
  FIELDS(el,[["date","Date","2026-12-27","date"],
    ["weekdate","…or ISO week-date","2026-W52-7","text"]],function(v){
    function isoWeek(d){var date=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth(),d.getUTCDate()));
      var dayNum=(date.getUTCDay()+6)%7; /* Mon=0 */
      date.setUTCDate(date.getUTCDate()-dayNum+3); /* Thursday of this week */
      var isoYear=date.getUTCFullYear();
      var firstThu=new Date(Date.UTC(isoYear,0,4));
      var firstDayNum=(firstThu.getUTCDay()+6)%7;
      firstThu.setUTCDate(firstThu.getUTCDate()-firstDayNum+3);
      var week=1+Math.round((date-firstThu)/(7*86400000));
      return{year:isoYear,week:week,day:dayNum+1};}
    var out="";
    if(v.date){var d=new Date(v.date+"T00:00:00Z");
      if(!isNaN(d)){var iw=isoWeek(d);
        var ordinal=Math.floor((d-Date.UTC(d.getUTCFullYear(),0,0))/86400000);
        out+=v.date+"  =  "+iw.year+"-W"+String(iw.week).padStart(2,"0")+"-"+iw.day+
          "  ("+d.toLocaleDateString(undefined,{weekday:"long",timeZone:"UTC"})+")"+
          "  · ordinal "+d.getUTCFullYear()+"-"+String(ordinal).padStart(3,"0")+" (day "+ordinal+")\n";}}
    var m=v.weekdate.trim().match(/^(\d{4})-W(\d{2})-(\d)$/);
    if(m){var year=Number(m[1]),week=Number(m[2]),day=Number(m[3]);
      var jan4=new Date(Date.UTC(year,0,4));
      var jan4Day=(jan4.getUTCDay()+6)%7;
      var monday=new Date(jan4);monday.setUTCDate(jan4.getUTCDate()-jan4Day);
      var result=new Date(monday);
      result.setUTCDate(monday.getUTCDate()+(week-1)*7+(day-1));
      out+=v.weekdate.trim()+"  =  "+result.toISOString().slice(0,10)+
        "  ("+result.toLocaleDateString(undefined,{weekday:"long",timeZone:"UTC"})+")";}
    else if(v.weekdate.trim())out+="⚠ Week-date format: YYYY-Www-D (D: Mon=1 … Sun=7)";
    return out+"\n\nISO weeks start Monday; week 1 contains the year's first Thursday. "+
      "Late-December dates can belong to next year's W01.";});});

add("e2-127","🔭","Julian Date Converter","Time / date dev","Calendar ↔ Julian Date / Modified Julian Date for astronomy and satellite work.",function(el){
  FIELDS(el,[["dt","Date & time (UTC)","2026-12-27T12:00","datetime-local"],
    ["jd","…or Julian Date","2461400.0","text"]],function(v){
    var out="";
    if(v.dt){var d=new Date(v.dt+"Z");
      if(!isNaN(d)){var jd=d.getTime()/86400000+2440587.5;
        out+=v.dt+" UTC\n  Julian Date:          "+jd.toFixed(5)+
          "\n  Modified JD (JD−2400000.5): "+(jd-2400000.5).toFixed(5)+
          "\n  Unix seconds:         "+Math.floor(d.getTime()/1000)+"\n";}}
    var jdIn=parseFloat(v.jd);
    if(isFinite(jdIn)){var back=new Date((jdIn-2440587.5)*86400000);
      out+="\nJD "+jdIn+"  =  "+back.toISOString().replace("T"," ").slice(0,19)+" UTC";}
    return out+"\n\nJD counts days since noon, 1 Jan 4713 BC (proleptic Julian). "+
      "J2000.0 epoch = JD 2451545.0 (1 Jan 2000, 12:00 TT).";});});

add("e2-128","🛰️","GPS / NTP / TAI Time Converter","Time / date dev","Convert Unix time to NTP, GPS and TAI epochs — leap seconds accounted for.",function(el){
  FIELDS(el,[["unix","Unix seconds (blank = now)","","text"]],function(v){
    var unix=v.unix.trim()===""?Math.floor(Date.now()/1000):Math.floor(num(v.unix,0));
    var d=new Date(unix*1000);
    var NTP_OFFSET=2208988800;            /* 1900 → 1970 */
    var GPS_EPOCH_UNIX=315964800;         /* 1980-01-06 */
    var TAI_MINUS_UTC=37;                 /* since 2017-01-01 */
    var GPS_MINUS_UTC=18;                 /* since 2017-01-01 */
    var gpsSeconds=unix-GPS_EPOCH_UNIX+GPS_MINUS_UTC;
    var gpsWeek=Math.floor(gpsSeconds/604800);
    var gpsTow=gpsSeconds%604800;
    return "UTC:        "+d.toISOString()+"\n"+
      "Unix:       "+unix+" s (since 1970-01-01)\n"+
      "NTP:        "+(unix+NTP_OFFSET)+" s (since 1900-01-01; 32-bit era rolls over in 2036)\n"+
      "TAI:        UTC + "+TAI_MINUS_UTC+" s (leap seconds included; TAI never jumps)\n"+
      "GPS:        week "+gpsWeek+", time-of-week "+gpsTow+" s"+
      " (GPS = UTC + "+GPS_MINUS_UTC+" s; week rolls every ~19.7 years)\n"+
      "GPS−TAI:    −19 s (constant)\n\n"+
      "Leap-second table current as of the 2017 insertion; a future leap second would shift TAI/GPS offsets by 1.";});});

add("e2-129","🕐","Schedule Overlap Checker","Time / date dev","Paste time ranges: find clashes, merge busy blocks, list free gaps in the day.",function(el){
  FIELDS(el,[["day","Day window","09:00-17:00","text"],
    ["ranges","Bookings (HH:MM-HH:MM label)","09:00-10:30 Standup + planning\n10:00-11:00 Design review\n13:00-14:00 Lunch\n15:30-16:15 1:1 with Ada","textarea"]],
    function(v){
    function toMin(t){var p=t.split(":");return Number(p[0])*60+Number(p[1]);}
    function toStr(m){return String(Math.floor(m/60)).padStart(2,"0")+":"+
      String(m%60).padStart(2,"0");}
    var items=[];
    lines(v.ranges).forEach(function(ln){
      var m=ln.trim().match(/^(\d{1,2}:\d{2})\s*-\s*(\d{1,2}:\d{2})\s*(.*)$/);
      if(m)items.push({start:toMin(m[1]),end:toMin(m[2]),label:m[3]||"(untitled)"});});
    if(!items.length)throw new Error("Add ranges like 09:00-10:30 Meeting");
    items.sort(function(a,b){return a.start-b.start;});
    var clashes=[];
    for(var i=0;i<items.length;i++)for(var j=i+1;j<items.length;j++)
      if(items[j].start<items[i].end)
        clashes.push("⚠ "+items[i].label+" ("+toStr(items[i].start)+"–"+toStr(items[i].end)+
          ") overlaps "+items[j].label+" ("+toStr(items[j].start)+"–"+toStr(items[j].end)+")");
    var merged=[];
    items.forEach(function(it){var last=merged[merged.length-1];
      if(last&&it.start<=last.end)last.end=Math.max(last.end,it.end);
      else merged.push({start:it.start,end:it.end});});
    var win=v.day.match(/(\d{1,2}:\d{2})\s*-\s*(\d{1,2}:\d{2})/);
    var dayStart=win?toMin(win[1]):0,dayEnd=win?toMin(win[2]):1440;
    var gaps=[],cursor=dayStart;
    merged.forEach(function(b){if(b.start>cursor)gaps.push([cursor,Math.min(b.start,dayEnd)]);
      cursor=Math.max(cursor,b.end);});
    if(cursor<dayEnd)gaps.push([cursor,dayEnd]);
    var busy=merged.reduce(function(a,b){return a+(b.end-b.start);},0);
    return (clashes.length?clashes.join("\n"):"✓ No overlaps")+
      "\n\nBusy blocks: "+merged.map(function(b){return toStr(b.start)+"–"+toStr(b.end);}).join(", ")+
      "\nFree gaps: "+(gaps.filter(function(g){return g[1]>g[0];})
        .map(function(g){return toStr(g[0])+"–"+toStr(g[1])+" ("+(g[1]-g[0])+"m)";}).join(", ")||"none")+
      "\n\nTotal booked: "+Math.floor(busy/60)+"h "+(busy%60)+"m of "+((dayEnd-dayStart)/60)+"h window";});});

add("e2-130","🎬","SMPTE Timecode Converter","Time / date dev","Frames ↔ HH:MM:SS:FF timecode at film/TV rates, drop-frame 29.97 handled.",function(el){
  FIELDS(el,[["fps","Frame rate","29.97 drop-frame","select",
      ["24 (film)","25 (PAL)","29.97 drop-frame","30","59.94 drop-frame","60"]],
    ["frames","Frame count",107892,"number"],
    ["tc","…or timecode HH:MM:SS:FF","01:00:00;00","text"]],function(v){
    var nominal={"24 (film)":24,"25 (PAL)":25,"29.97 drop-frame":30,"30":30,
      "59.94 drop-frame":60,"60":60}[v.fps];
    var drop=v.fps.indexOf("drop")>=0;
    var dropCount=nominal===30?2:4;
    function framesToTc(f){var totalMinutes,frameNumber=f;
      if(drop){var d=Math.floor(f/(nominal*60*10-dropCount*9));
        var m=f%(nominal*60*10-dropCount*9);
        frameNumber+=dropCount*9*d+(m>=dropCount?dropCount*Math.floor((m-dropCount)/(nominal*60-dropCount)):0);}
      var ff=frameNumber%nominal;
      var totalSec=Math.floor(frameNumber/nominal);
      var ss=totalSec%60,mm=Math.floor(totalSec/60)%60,hh=Math.floor(totalSec/3600);
      function p(n){return String(n).padStart(2,"0");}
      return p(hh)+":"+p(mm)+":"+p(ss)+(drop?";":":")+p(ff);}
    function tcToFrames(tc){var m=tc.trim().match(/^(\d+):(\d{2}):(\d{2})[:;](\d{2})$/);
      if(!m)throw new Error("Timecode format HH:MM:SS:FF");
      var hh=Number(m[1]),mm=Number(m[2]),ss=Number(m[3]),ff=Number(m[4]);
      if(ff>=nominal)throw new Error("Frame field must be < "+nominal+" at this rate");
      var totalMinutes=60*hh+mm;
      var f=((hh*3600+mm*60+ss)*nominal)+ff;
      if(drop)f-=dropCount*(totalMinutes-Math.floor(totalMinutes/10));
      return f;}
    var frames=Math.max(0,Math.floor(num(v.frames,0)));
    var realFps={"24 (film)":24,"25 (PAL)":25,"29.97 drop-frame":30000/1001,"30":30,
      "59.94 drop-frame":60000/1001,"60":60}[v.fps];
    var out=frames+" frames @ "+v.fps+"  =  "+framesToTc(frames)+
      "  ("+fmt(frames/realFps,3)+" real seconds)";
    if(v.tc.trim()){var back=tcToFrames(v.tc);
      out+="\n"+v.tc.trim()+"  =  "+back+" frames ("+fmt(back/realFps,3)+" real seconds)";}
    return out+(drop?"\n\nDrop-frame skips frame numbers (not frames) so timecode tracks wall-clock at 29.97fps. "+
      "01:00:00;00 = 107892 frames exactly.":"");});});

})();
