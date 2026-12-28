/* Nexus 2.0 Quantum pack s2 — Math Drills (2,000 parameterized interactive drills).
   Each entry: a specific problem, answer input, Check (correct/incorrect + worked
   explanation), New similar problem, and score/streak saved in localStorage.
   Answers are computed from the parameters, never hard-coded per entry. */
(function(){var F=window.NexusQuantumFeatures=window.NexusQuantumFeatures||[];function add(id,icon,name,cat,desc,mount){F.push({id:id,icon:icon,name:name,cat:cat,desc:desc,mount:mount,v2:1});}

/* ---------- helpers ---------- */
function esc(s){return String(s==null?'':s).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];});}
function mulberry32(seed){return function(){seed|=0;seed=seed+0x6D2B79F5|0;var t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}
function R(rng,lo,hi){return lo+Math.floor(rng()*(hi-lo+1));}
function pick(rng,arr){return arr[Math.floor(rng()*arr.length)];}
function gcd(a,b){a=Math.abs(a);b=Math.abs(b);while(b){var t=a%b;a=b;b=t;}return a||1;}
function lcm(a,b){return a/gcd(a,b)*b;}
function fmt(n){if(!isFinite(n))return '—';if(Math.round(n)===n)return n.toLocaleString('en-US');return String(Math.round(n*10000)/10000);}
function fracStr(n,d){return d===1?fmt(n):fmt(n)+'/'+fmt(d);}
function simplify(n,d){var g=gcd(n,d);if(d<0){n=-n;d=-d;}return[n/g,d/g];}

/* ---------- drill engine ----------
   spec: {name,q,ans,expl} for numeric answers (optional tol), or
         {name,q,frac:[num,den],expl} for simplest-form fraction answers.
   make(rng) returns a fresh spec of the same kind for "New similar problem". */
function parseAnswer(raw){
  var s=String(raw==null?'':raw).trim().replace(/,/g,'').replace(/[$%]/g,'').replace(/\s+/g,' ');
  if(!s)return null;
  var m=s.match(/^(-?\d+)\s+(\d+)\/(\d+)$/); /* mixed number, e.g. 1 1/2 */
  if(m){var whole=parseInt(m[1],10),sgn=whole<0?-1:1;return{num:whole*parseInt(m[3],10)+sgn*parseInt(m[2],10),den:parseInt(m[3],10)};}
  m=s.match(/^(-?\d+(?:\.\d+)?)\/(-?\d+(?:\.\d+)?)$/);
  if(m){var dn=parseFloat(m[2]);if(!dn)return null;return{num:parseFloat(m[1]),den:dn};}
  var v=parseFloat(s);
  if(!isFinite(v)||!/^-?\d*\.?\d+$/.test(s))return null;
  return{num:v,den:1};
}
function judge(spec,raw){
  var p=parseAnswer(raw);
  if(!p)return{state:'invalid',msg:'Please enter an answer first — a number'+(spec.frac?' or a fraction like 3/4':'')+'.'};
  if(spec.frac){
    var want=spec.frac,val=p.num/p.den,wantVal=want[0]/want[1];
    if(Math.abs(val-wantVal)>1e-9)return{state:'wrong',msg:'Not quite. The answer is '+fracStr(want[0],want[1])+'. '+spec.expl};
    var isSimplest=(Math.round(p.num)===p.num&&Math.round(p.den)===p.den&&p.den>0&&gcd(p.num,p.den)===1);
    if(!isSimplest)return{state:'wrong',msg:'That value is right, but not in simplest form. The answer is '+fracStr(want[0],want[1])+'. '+spec.expl};
    return{state:'right',msg:'Correct! '+fracStr(want[0],want[1])+'. '+spec.expl};
  }
  var tol=spec.tol==null?0.001:spec.tol;
  if(Math.abs(p.num/p.den-spec.ans)<=tol)return{state:'right',msg:'Correct! '+fmt(spec.ans)+'. '+spec.expl};
  return{state:'wrong',msg:'Not quite. The answer is '+fmt(spec.ans)+'. '+spec.expl};
}
function mountFor(id,spec,make){
  return function(el){
    var key='nexus2-s2-'+id,cur=spec,answered=false;
    var st={score:0,attempts:0,streak:0,best:0};
    try{var saved=JSON.parse(localStorage.getItem(key)||'null');if(saved&&typeof saved.score==='number')st=saved;}catch(e){}
    el.innerHTML=
      '<div class="q-row"><span class="q-label">Problem</span><strong class="s2-q" style="font-size:20px"></strong></div>'+
      '<div class="q-row" style="margin-top:8px"><input class="q-in" type="text" inputmode="decimal" autocomplete="off" placeholder="Your answer" aria-label="Your answer">'+
      '<button class="q-btn" type="button">Check</button><button class="q-btn" type="button">New similar problem</button></div>'+
      '<div class="q-label s2-score" style="margin-top:6px"></div>'+
      '<div class="q-out">Work it out, type your answer, then press Check. Your score and streak are saved on this device.</div>';
    var qEl=el.querySelector('.s2-q'),input=el.querySelector('.q-in'),out=el.querySelector('.q-out'),
        scoreEl=el.querySelector('.s2-score'),btns=el.querySelectorAll('.q-btn');
    function showScore(){scoreEl.textContent='Score: '+st.score+' correct · Attempts: '+st.attempts+' · Streak: '+st.streak+' · Best streak: '+st.best;}
    function save(){try{localStorage.setItem(key,JSON.stringify(st));}catch(e){}}
    function showProblem(){qEl.textContent=cur.q;showScore();}
    function check(){
      if(answered){out.textContent='Already checked — press “New similar problem” for another one.';return;}
      var r=judge(cur,input.value);
      if(r.state==='invalid'){out.textContent=r.msg;return;}
      answered=true;st.attempts++;
      if(r.state==='right'){st.score++;st.streak++;if(st.streak>st.best)st.best=st.streak;}
      else st.streak=0;
      save();showScore();out.textContent=(r.state==='right'?'✅ ':'❌ ')+r.msg;
    }
    function next(){
      cur=make(Math.random);answered=false;input.value='';
      out.textContent='New problem ready — same kind, fresh numbers.';
      showProblem();try{input.focus();}catch(e){}
    }
    btns[0].addEventListener('click',check);
    btns[1].addEventListener('click',next);
    input.addEventListener('keydown',function(e){if(e.key==='Enter')check();});
    showProblem();
  };
}

/* ---------- problem makers (initial problem + endless similar ones) ---------- */
function makeMul(rng){
  var a=R(rng,12,99),b=R(rng,6,49),tens=Math.floor(b/10)*10,ones=b-tens;
  var expl=tens?fmt(a)+' × '+fmt(b)+' = '+fmt(a)+' × '+fmt(tens)+' + '+fmt(a)+' × '+fmt(ones)+' = '+fmt(a*tens)+' + '+fmt(a*ones)+' = '+fmt(a*b)+'.'
               :fmt(a)+' × '+fmt(b)+' is '+fmt(a)+' added '+fmt(b)+' times = '+fmt(a*b)+'.';
  return{name:fmt(a)+' × '+fmt(b)+' Multiplication Drill',q:fmt(a)+' × '+fmt(b)+' = ?',ans:a*b,expl:expl};
}
function makeDiv(rng){
  var d=R(rng,6,49),q=R(rng,12,99),n=d*q;
  return{name:fmt(n)+' ÷ '+fmt(d)+' Division Drill',q:fmt(n)+' ÷ '+fmt(d)+' = ?',ans:q,
    expl:'Check by multiplying back: '+fmt(d)+' × '+fmt(q)+' = '+fmt(n)+', so '+fmt(n)+' ÷ '+fmt(d)+' = '+fmt(q)+'.'};
}
function makeSquare(rng){
  var n=R(rng,16,115),t=Math.floor(n/10)*10,o=n-t;
  return{name:'Square of '+fmt(n)+' Drill',q:fmt(n)+'² = ?',ans:n*n,
    expl:fmt(n)+'² = ('+fmt(t)+' + '+fmt(o)+')² = '+fmt(t*t)+' + 2×'+fmt(t)+'×'+fmt(o)+' + '+fmt(o*o)+' = '+fmt(t*t)+' + '+fmt(2*t*o)+' + '+fmt(o*o)+' = '+fmt(n*n)+'.'};
}
function makeCube(rng){
  var n=R(rng,6,55);
  return{name:'Cube of '+fmt(n)+' Drill',q:fmt(n)+'³ = ?',ans:n*n*n,
    expl:fmt(n)+'³ = '+fmt(n)+'² × '+fmt(n)+' = '+fmt(n*n)+' × '+fmt(n)+' = '+fmt(n*n*n)+'.'};
}
function makeDiffSq(rng){
  var a=R(rng,25,90),b=R(rng,11,a-6);
  return{name:'Difference of Squares '+fmt(a)+'² − '+fmt(b)+'² Drill',q:fmt(a)+'² − '+fmt(b)+'² = ?',ans:a*a-b*b,
    expl:'Use a² − b² = (a − b)(a + b): ('+fmt(a)+' − '+fmt(b)+') × ('+fmt(a)+' + '+fmt(b)+') = '+fmt(a-b)+' × '+fmt(a+b)+' = '+fmt(a*a-b*b)+'.'};
}
function makeSumSq(rng){
  var a=R(rng,13,60),b=R(rng,7,45);if(b===a)b++;
  return{name:'Sum of Squares '+fmt(a)+'² + '+fmt(b)+'² Drill',q:fmt(a)+'² + '+fmt(b)+'² = ?',ans:a*a+b*b,
    expl:fmt(a)+'² = '+fmt(a*a)+' and '+fmt(b)+'² = '+fmt(b*b)+', so the sum is '+fmt(a*a)+' + '+fmt(b*b)+' = '+fmt(a*a+b*b)+'.'};
}
var PERCENTS=[5,8,10,12,15,16,18,20,24,25,30,35,40,45,55,60,65,75,80,85,90,95,120,150];
function makePercent(rng){
  var p=pick(rng,PERCENTS),base=R(rng,4,48)*10,ans=p*base/100;
  return{name:fmt(p)+'% of '+fmt(base)+' Percent Drill',q:'What is '+fmt(p)+'% of '+fmt(base)+'?',ans:ans,tol:0.01,
    expl:fmt(p)+'% means '+fmt(p)+'/100, so '+fmt(p)+'/100 × '+fmt(base)+' = '+fmt(p)+' × '+fmt(base/100)+' = '+fmt(ans)+'.'};
}
function makeSimplify(rng){
  var a,b;do{a=R(rng,2,15);b=R(rng,3,18);}while(a>=b||gcd(a,b)!==1);
  var k=R(rng,2,12),n=a*k,d=b*k;
  return{name:'Simplify '+fmt(n)+'/'+fmt(d)+' Fraction Drill',q:'Simplify '+fmt(n)+'/'+fmt(d)+' to simplest form = ?',frac:[a,b],
    expl:'The greatest common divisor of '+fmt(n)+' and '+fmt(d)+' is '+fmt(k)+'. Divide top and bottom by '+fmt(k)+': '+fmt(n)+'÷'+fmt(k)+' = '+fmt(a)+' and '+fmt(d)+'÷'+fmt(k)+' = '+fmt(b)+', giving '+fracStr(a,b)+'.'};
}
function fracAddSpec(a,b,c,d,sign){
  var L=lcm(b,d),n1=a*(L/b),n2=c*(L/d),raw=sign>0?n1+n2:n1-n2,s=simplify(raw,L);
  var verb=sign>0?'Add':'Subtract',op=sign>0?'+':'−';
  var expl='Common denominator '+fmt(L)+': '+fmt(a)+'/'+fmt(b)+' = '+fmt(n1)+'/'+fmt(L)+' and '+fmt(c)+'/'+fmt(d)+' = '+fmt(n2)+'/'+fmt(L)+'. '+
    fmt(n1)+' '+op+' '+fmt(n2)+' = '+fmt(raw)+', so the result is '+fmt(raw)+'/'+fmt(L)+
    (raw===s[0]&&L===s[1]?', already in simplest form.':' = '+fracStr(s[0],s[1])+' in simplest form.');
  return{name:verb+' Fractions '+fmt(a)+'/'+fmt(b)+' '+op+' '+fmt(c)+'/'+fmt(d)+' Drill',
    q:fmt(a)+'/'+fmt(b)+' '+op+' '+fmt(c)+'/'+fmt(d)+' = ? (simplest form)',frac:s,expl:expl};
}
function makeFracAdd(rng){
  var b=R(rng,3,12),d=R(rng,3,12),a=R(rng,1,b-1),c=R(rng,1,d-1);
  return fracAddSpec(a,b,c,d,1);
}
function makeFracSub(rng){
  var b=R(rng,3,12),d=R(rng,3,12),a=R(rng,1,b-1),c=R(rng,1,d-1);
  if(a/b<c/d){var ta=a,tb=b;a=c;b=d;c=ta;d=tb;}
  if(a/b===c/d)a=Math.min(b-1,a+1);
  return fracAddSpec(a,b,c,d,-1);
}
var POWERS=[];(function(){for(var b=2;b<=30;b++)for(var e=2;e<=10;e++)if(Math.pow(b,e)<=1e9)POWERS.push([b,e]);})();
function makePower(rng){
  var be=pick(rng,POWERS),base=be[0],exp=be[1],ans=Math.pow(base,exp),expl;
  if(exp<=6){var parts=[];for(var i=0;i<exp;i++)parts.push(fmt(base));expl=fmt(base)+' to the power of '+fmt(exp)+' means '+parts.join(' × ')+' = '+fmt(ans)+'.';}
  else expl=fmt(base)+' to the power of '+fmt(exp)+' = '+fmt(base)+' to the power of '+fmt(exp-1)+' × '+fmt(base)+' = '+fmt(Math.pow(base,exp-1))+' × '+fmt(base)+' = '+fmt(ans)+'.';
  return{name:fmt(base)+' to the Power of '+fmt(exp)+' Drill',q:fmt(base)+' to the power of '+fmt(exp)+' = ?',ans:ans,expl:expl};
}
function makeSqrt(rng){
  var r=R(rng,31,120);
  return{name:'Square Root of '+fmt(r*r)+' Drill',q:'√'+fmt(r*r)+' = ?',ans:r,
    expl:fmt(r)+' × '+fmt(r)+' = '+fmt(r*r)+', so √'+fmt(r*r)+' = '+fmt(r)+'.'};
}
function makeCubeRoot(rng){
  var r=R(rng,11,50);
  return{name:'Cube Root of '+fmt(r*r*r)+' Drill',q:'Cube root of '+fmt(r*r*r)+' = ?',ans:r,
    expl:fmt(r)+'³ = '+fmt(r*r)+' × '+fmt(r)+' = '+fmt(r*r*r)+', so the cube root of '+fmt(r*r*r)+' is '+fmt(r)+'.'};
}
function makeSqrtApprox(rng){
  var n=R(rng,10,500),root=Math.sqrt(n);
  if(Math.round(root)===root)n++;
  root=Math.sqrt(n);var lo=Math.floor(root),ans=Math.round(root*100)/100;
  return{name:'Square Root of '+fmt(n)+' to 2 Decimal Places Drill',q:'√'+fmt(n)+' = ? (to 2 decimal places)',ans:ans,tol:0.011,
    expl:fmt(lo)+'² = '+fmt(lo*lo)+' and '+fmt(lo+1)+'² = '+fmt((lo+1)*(lo+1))+', so √'+fmt(n)+' lies between '+fmt(lo)+' and '+fmt(lo+1)+'. More precisely √'+fmt(n)+' ≈ '+root.toFixed(4)+', which rounds to '+ans.toFixed(2)+'.'};
}
function makeProportion(rng){
  var a=R(rng,2,12),b=R(rng,3,15);if(a===b)b++;
  var k=R(rng,3,12),den=b*k,x=a*k;
  return{name:'Proportion '+fmt(a)+'/'+fmt(b)+' = x/'+fmt(den)+' Ratio Drill',q:'If '+fmt(a)+'/'+fmt(b)+' = x/'+fmt(den)+', what is x?',ans:x,
    expl:'The denominator grew from '+fmt(b)+' to '+fmt(den)+', a factor of '+fmt(k)+' ('+fmt(b)+' × '+fmt(k)+' = '+fmt(den)+'). Scale the numerator the same way: x = '+fmt(a)+' × '+fmt(k)+' = '+fmt(x)+'.'};
}
function makeShare(rng){
  var r1=R(rng,2,9),r2=R(rng,3,11);if(r1===r2)r2++;
  var part=R(rng,1,12)*5,total=(r1+r2)*part,larger=Math.max(r1,r2)*part;
  return{name:'Share '+fmt(total)+' in Ratio '+fmt(r1)+':'+fmt(r2)+' Larger Share Drill',
    q:'Share '+fmt(total)+' in the ratio '+fmt(r1)+':'+fmt(r2)+'. What is the larger share?',ans:larger,
    expl:'There are '+fmt(r1)+' + '+fmt(r2)+' = '+fmt(r1+r2)+' parts, so one part is '+fmt(total)+' ÷ '+fmt(r1+r2)+' = '+fmt(part)+'. The larger share is '+fmt(Math.max(r1,r2))+' × '+fmt(part)+' = '+fmt(larger)+'.'};
}
function makeMentalAdd(rng){
  var a=R(rng,147,989),b=R(rng,128,876),h=Math.floor(b/100)*100,t=Math.floor((b-h)/10)*10,o=b-h-t;
  return{name:'Mental Addition '+fmt(a)+' + '+fmt(b)+' Drill',q:fmt(a)+' + '+fmt(b)+' = ?',ans:a+b,
    expl:'Add in chunks: '+fmt(a)+' + '+fmt(h)+' = '+fmt(a+h)+', then + '+fmt(t)+' = '+fmt(a+h+t)+', then + '+fmt(o)+' = '+fmt(a+b)+'.'};
}
function makeMentalSub(rng){
  var a=R(rng,312,998),b=R(rng,127,a-89),h=Math.floor(b/100)*100,t=Math.floor((b-h)/10)*10,o=b-h-t;
  return{name:'Mental Subtraction '+fmt(a)+' − '+fmt(b)+' Drill',q:fmt(a)+' − '+fmt(b)+' = ?',ans:a-b,
    expl:'Subtract in chunks: '+fmt(a)+' − '+fmt(h)+' = '+fmt(a-h)+', then − '+fmt(t)+' = '+fmt(a-h-t)+', then − '+fmt(o)+' = '+fmt(a-b)+'.'};
}
function makeMentalMul(rng){
  var a=R(rng,13,96),m=pick(rng,[5,9,11,15,25,50,99]),ans=a*m,expl;
  if(m===5)expl='×5 is ×10 ÷ 2: '+fmt(a)+' × 10 = '+fmt(a*10)+', halved is '+fmt(ans)+'.';
  else if(m===9)expl='×9 is ×10 − itself: '+fmt(a*10)+' − '+fmt(a)+' = '+fmt(ans)+'.';
  else if(m===11)expl='×11 is ×10 + itself: '+fmt(a*10)+' + '+fmt(a)+' = '+fmt(ans)+'.';
  else if(m===15)expl='×15 is ×10 + ×5: '+fmt(a*10)+' + '+fmt(a*5)+' = '+fmt(ans)+'.';
  else if(m===25)expl='×25 is ×100 ÷ 4: '+fmt(a)+' × 100 = '+fmt(a*100)+', divided by 4 is '+fmt(ans)+'.';
  else if(m===50)expl='×50 is ×100 ÷ 2: '+fmt(a)+' × 100 = '+fmt(a*100)+', halved is '+fmt(ans)+'.';
  else expl='×99 is ×100 − itself: '+fmt(a*100)+' − '+fmt(a)+' = '+fmt(ans)+'.';
  return{name:'Mental Multiply '+fmt(a)+' × '+fmt(m)+' Drill',q:fmt(a)+' × '+fmt(m)+' = ? (use a mental shortcut)',ans:ans,expl:expl};
}
function makeDoubleAdd(rng){
  var a=R(rng,127,489),add=R(rng,17,98);
  return{name:'Double '+fmt(a)+' Then Add '+fmt(add)+' Mental Drill',q:'Double '+fmt(a)+', then add '+fmt(add)+' = ?',ans:2*a+add,
    expl:'Double '+fmt(a)+' is '+fmt(a)+' + '+fmt(a)+' = '+fmt(2*a)+'. Then '+fmt(2*a)+' + '+fmt(add)+' = '+fmt(2*a+add)+'.'};
}
function makeRound(rng){
  var place=pick(rng,[[10,'Ten'],[100,'Hundred'],[1000,'Thousand']]);
  var n=R(rng,1234,98765),ans=Math.round(n/place[0])*place[0];
  var digit=Math.floor(n/(place[0]/10))%10;
  return{name:'Round '+fmt(n)+' to Nearest '+place[1]+' Mental Drill',q:'Round '+fmt(n)+' to the nearest '+place[1].toLowerCase()+' = ?',ans:ans,
    expl:'Look at the digit just right of the '+place[1].toLowerCase()+'s place in '+fmt(n)+': it is '+fmt(digit)+', so round '+(digit>=5?'up':'down')+' to '+fmt(ans)+'.'};
}

/* ---------- registry: exactly 2,000 entries ---------- */
var SUBS=[
  {cat:'Math Drills · Multiplication',icon:'✖️',count:320,make:makeMul},
  {cat:'Math Drills · Division',icon:'➗',count:200,make:makeDiv},
  {cat:'Math Drills · Squares & Cubes',icon:'🔲',count:100,make:makeSquare},
  {cat:'Math Drills · Squares & Cubes',icon:'🧊',count:50,make:makeCube},
  {cat:'Math Drills · Squares & Cubes',icon:'🔲',count:25,make:makeDiffSq},
  {cat:'Math Drills · Squares & Cubes',icon:'🔲',count:25,make:makeSumSq},
  {cat:'Math Drills · Percent Of',icon:'💯',count:200,make:makePercent},
  {cat:'Math Drills · Fraction Simplify',icon:'🍰',count:140,make:makeSimplify},
  {cat:'Math Drills · Fraction Add & Subtract',icon:'🍕',count:70,make:makeFracAdd},
  {cat:'Math Drills · Fraction Add & Subtract',icon:'🍕',count:70,make:makeFracSub},
  {cat:'Math Drills · Powers',icon:'⚡',count:160,make:makePower},
  {cat:'Math Drills · Roots',icon:'√',count:90,make:makeSqrt},
  {cat:'Math Drills · Roots',icon:'√',count:40,make:makeCubeRoot},
  {cat:'Math Drills · Roots',icon:'√',count:30,make:makeSqrtApprox},
  {cat:'Math Drills · Ratio & Proportion',icon:'⚖️',count:80,make:makeProportion},
  {cat:'Math Drills · Ratio & Proportion',icon:'⚖️',count:80,make:makeShare},
  {cat:'Math Drills · Mental Math',icon:'🧠',count:80,make:makeMentalAdd},
  {cat:'Math Drills · Mental Math',icon:'🧠',count:80,make:makeMentalSub},
  {cat:'Math Drills · Mental Math',icon:'🧠',count:60,make:makeMentalMul},
  {cat:'Math Drills · Mental Math',icon:'🧠',count:50,make:makeDoubleAdd},
  {cat:'Math Drills · Mental Math',icon:'🧠',count:50,make:makeRound}
];
var specs=[];
SUBS.forEach(function(s,si){
  var rng=mulberry32(20261228+si*99991),seen={},got=0,guard=0;
  while(got<s.count&&guard++<300000){
    var sp=s.make(rng);
    if(seen[sp.name])continue;
    seen[sp.name]=1;sp.cat=s.cat;sp.icon=s.icon;sp.make=s.make;
    specs.push(sp);got++;
  }
});
specs.slice(0,2000).forEach(function(sp,i){
  var id='s2-'+('0000'+(i+1)).slice(-4);
  var desc='Interactive drill: '+sp.q+' Type your answer, press Check for instant feedback with a worked explanation, then try a new similar problem. Score and streak are saved on this device.';
  add(id,sp.icon,sp.name,sp.cat,desc,mountFor(id,sp,sp.make));
});
})();
