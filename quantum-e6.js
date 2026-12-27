(function(){var F=window.NexusQuantumFeatures=window.NexusQuantumFeatures||[];function add(id,icon,name,cat,desc,mount){F.push({id:id,icon:icon,name:name,cat:cat,desc:desc,mount:mount});}

function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function fmt(x,d){if(!isFinite(x))return '—';return Number(x.toFixed(d==null?2:d)).toLocaleString('en-US',{maximumFractionDigits:d==null?2:d});}
function today(){return new Date().toISOString().slice(0,10);}
function load(id,def){try{var v=JSON.parse(localStorage.getItem('nexus2-e6-'+id));return v==null?def:v;}catch(e){return def;}}
function save(id,v){try{localStorage.setItem('nexus2-e6-'+id,JSON.stringify(v));}catch(e){}}
function pos(){for(var i=0;i<arguments.length;i++)if(!(arguments[i]>0))throw new Error('Please enter values greater than zero.');}

function tracker(id,unit,example,goal,goalLabel,valueLabel){
 return function(el){
  var entries=load(id,[]);
  el.innerHTML='<div class="q-row"><span style="flex:1"><label class="q-label">Date</label><input class="q-in" name="d" type="date" value="'+today()+'"></span>'
   +'<span style="flex:1"><label class="q-label">'+esc(valueLabel)+' ('+esc(unit)+')</label><input class="q-in" name="v" type="number" step="any" placeholder="e.g. 10"></span></div>'
   +'<label class="q-label">Note</label><input class="q-in" name="note" type="text" placeholder="'+esc(example)+'">'
   +'<div class="q-row" style="margin-top:8px"><button class="q-btn" data-act="add">Log entry</button><button class="q-btn" data-act="clear">Clear all</button></div>'
   +'<div class="q-out" style="margin-top:10px;line-height:1.55"></div><div class="q-list"></div>';
  var out=el.querySelector('.q-out'),list=el.querySelector('.q-list');
  function render(){
   save(id,entries);
   if(!entries.length){out.innerHTML='No entries yet. Log your first '+esc(valueLabel.toLowerCase())+' above — entries save on this device.';list.innerHTML='';return;}
   var sorted=entries.slice().sort(function(a,b){return a.d<b.d?1:-1;});
   var total=entries.reduce(function(s,e){return s+e.v;},0);
   var weekAgo=new Date(Date.now()-6*864e5).toISOString().slice(0,10);
   var week=entries.filter(function(e){return e.d>=weekAgo;});
   var weekTotal=week.reduce(function(s,e){return s+e.v;},0);
   var days={};entries.forEach(function(e){days[e.d]=1;});
   var streak=0,cur=new Date();if(!days[today()])cur=new Date(Date.now()-864e5);
   while(days[cur.toISOString().slice(0,10)]){streak++;cur=new Date(cur.getTime()-864e5);}
   var html='<b>'+entries.length+' entries</b> · Total '+fmt(total)+' '+esc(unit)+' · Average '+fmt(total/entries.length)+' '+esc(unit)
    +'<br>Last 7 days: '+fmt(weekTotal)+' '+esc(unit)+' ('+week.length+' entries) · Latest: '+fmt(sorted[0].v)+' '+esc(unit)+' on '+esc(sorted[0].d)
    +'<br>Day streak: <b>'+streak+'</b>';
   if(goal>0){var pct=Math.min(100,Math.round(sorted[0].v/goal*100));
    html+='<br>'+esc(goalLabel)+': '+fmt(goal)+' '+esc(unit)+' — latest entry is '+pct+'% of goal.'
     +'<div style="background:rgba(127,127,127,.25);border-radius:6px;height:10px;margin-top:4px"><div style="width:'+pct+'%;height:10px;border-radius:6px;background:#2e9e6b"></div></div>';}
   out.innerHTML=html;
   list.innerHTML=sorted.slice(0,30).map(function(e){
    return '<div class="q-row" style="align-items:center;margin-top:6px"><span style="flex:1">'+esc(e.d)+' — <b>'+fmt(e.v)+' '+esc(unit)+'</b>'+(e.note?' · '+esc(e.note):'')+'</span><button class="q-btn" data-del="'+e.ts+'">Delete</button></div>';
   }).join('');
   list.querySelectorAll('[data-del]').forEach(function(b){b.onclick=function(){entries=entries.filter(function(e){return String(e.ts)!==b.getAttribute('data-del');});render();};});
  }
  el.querySelector('[data-act="add"]').onclick=function(){
   var d=el.querySelector('[name="d"]').value||today();
   var v=parseFloat(el.querySelector('[name="v"]').value);
   if(!isFinite(v)){out.textContent='Enter a numeric '+valueLabel.toLowerCase()+' first.';return;}
   entries.push({d:d,v:v,note:el.querySelector('[name="note"]').value.trim(),ts:Date.now()+Math.random()});
   el.querySelector('[name="v"]').value='';el.querySelector('[name="note"]').value='';render();
  };
  el.querySelector('[data-act="clear"]').onclick=function(){entries=[];render();};
  render();
 };
}

function planner(id,steps,defWeeks,defSessions,defMins){
 return function(el){
  var st=load(id,{start:today(),weeks:defWeeks,sessions:defSessions,mins:defMins,done:[]});
  el.innerHTML='<div class="q-row"><span style="flex:1"><label class="q-label">Start date</label><input class="q-in" name="start" type="date" value="'+esc(st.start)+'"></span>'
   +'<span style="flex:1"><label class="q-label">Weeks</label><input class="q-in" name="weeks" type="number" min="1" max="52" value="'+st.weeks+'"></span></div>'
   +'<div class="q-row"><span style="flex:1"><label class="q-label">Sessions / week</label><input class="q-in" name="sessions" type="number" min="1" max="7" value="'+st.sessions+'"></span>'
   +'<span style="flex:1"><label class="q-label">Minutes / session</label><input class="q-in" name="mins" type="number" min="5" max="600" value="'+st.mins+'"></span></div>'
   +'<div class="q-out" style="margin-top:10px;line-height:1.55"></div>';
  var out=el.querySelector('.q-out');
  function render(){
   st.start=el.querySelector('[name="start"]').value||today();
   st.weeks=Math.max(1,Math.min(52,parseInt(el.querySelector('[name="weeks"]').value)||defWeeks));
   st.sessions=Math.max(1,Math.min(7,parseInt(el.querySelector('[name="sessions"]').value)||defSessions));
   st.mins=Math.max(5,Math.min(600,parseInt(el.querySelector('[name="mins"]').value)||defMins));
   save(id,st);
   var total=st.weeks*st.sessions,start=new Date(st.start+'T12:00:00');
   if(isNaN(start)){out.textContent='Pick a valid start date.';return;}
   var doneCount=st.done.filter(function(x){return x<total;}).length;
   var html='<b>'+total+' sessions</b> · '+fmt(total*st.mins/60,1)+' hours total · '+doneCount+' done ('+Math.round(doneCount/total*100)+'%)<br>';
   for(var i=0;i<Math.min(total,84);i++){
    var offset=Math.floor(i/st.sessions)*7+Math.round((i%st.sessions)*7/st.sessions);
    var d=new Date(start.getTime()+offset*864e5);
    var step=steps[i%steps.length],cycle=Math.floor(i/steps.length)+1;
    html+='<label style="display:block;margin-top:5px"><input type="checkbox" data-i="'+i+'"'+(st.done.indexOf(i)>=0?' checked':'')+'> '
     +d.toLocaleDateString('en-GB',{weekday:'short',day:'numeric',month:'short'})+' — '+esc(step)+(cycle>1?' (round '+cycle+')':'')+' · '+st.mins+' min</label>';
   }
   if(total>84)html+='<br>Showing first 84 sessions of '+total+'.';
   out.innerHTML=html;
   out.querySelectorAll('input[type="checkbox"]').forEach(function(cb){cb.onchange=function(){
    var i=parseInt(cb.getAttribute('data-i'));
    if(cb.checked&&st.done.indexOf(i)<0)st.done.push(i);
    if(!cb.checked)st.done=st.done.filter(function(x){return x!==i;});
    render();
   };});
  }
  el.addEventListener('input',render);render();
 };
}

function checklist(id,items){
 return function(el){
  var st=load(id,{checked:[],custom:[]});
  el.innerHTML='<div class="q-out" style="line-height:1.55"></div><div class="q-list"></div>'
   +'<div class="q-row" style="margin-top:8px"><input class="q-in" name="add" type="text" placeholder="Add your own item" style="flex:1"><button class="q-btn" data-act="add">Add</button><button class="q-btn" data-act="reset">Untick all</button></div>';
  var out=el.querySelector('.q-out'),list=el.querySelector('.q-list');
  function all(){return items.concat(st.custom);}
  function render(){
   save(id,st);
   var a=all(),done=a.filter(function(x){return st.checked.indexOf(x)>=0;}).length;
   var pct=a.length?Math.round(done/a.length*100):0;
   out.innerHTML='<b>'+done+' / '+a.length+' packed or done ('+pct+'%)</b>'
    +'<div style="background:rgba(127,127,127,.25);border-radius:6px;height:10px;margin:4px 0 8px"><div style="width:'+pct+'%;height:10px;border-radius:6px;background:#2e9e6b"></div></div>'
    +(pct===100?'All done — nothing left on the list.':'Still to do: '+a.filter(function(x){return st.checked.indexOf(x)<0;}).slice(0,3).map(esc).join(', ')+(a.length-done>3?'…':''));
   list.innerHTML=a.map(function(x){
    var custom=st.custom.indexOf(x)>=0;
    return '<div class="q-row" style="align-items:center;margin-top:5px"><label style="flex:1"><input type="checkbox" data-item="'+esc(x)+'"'+(st.checked.indexOf(x)>=0?' checked':'')+'> '+esc(x)+'</label>'
     +(custom?'<button class="q-btn" data-del="'+esc(x)+'">Delete</button>':'')+'</div>';
   }).join('');
   list.querySelectorAll('input[type="checkbox"]').forEach(function(cb){cb.onchange=function(){
    var x=cb.getAttribute('data-item');
    if(cb.checked&&st.checked.indexOf(x)<0)st.checked.push(x);
    if(!cb.checked)st.checked=st.checked.filter(function(y){return y!==x;});
    render();
   };});
   list.querySelectorAll('[data-del]').forEach(function(b){b.onclick=function(){
    var x=b.getAttribute('data-del');
    st.custom=st.custom.filter(function(y){return y!==x;});
    st.checked=st.checked.filter(function(y){return y!==x;});render();
   };});
  }
  el.querySelector('[data-act="add"]').onclick=function(){
   var inp=el.querySelector('[name="add"]'),x=inp.value.trim();
   if(x&&all().indexOf(x)<0){st.custom.push(x);inp.value='';render();}
  };
  el.querySelector('[data-act="reset"]').onclick=function(){st.checked=[];render();};
  render();
 };
}

function calc(fields,fn){
 return function(el){
  var html=fields.map(function(f){
   if(f[3])return '<label class="q-label">'+esc(f[1])+'</label><select class="q-in" name="'+f[0]+'">'
    +f[3].map(function(o){return '<option value="'+o[0]+'"'+(String(o[0])===String(f[2])?' selected':'')+'>'+esc(o[1])+'</option>';}).join('')+'</select>';
   return '<label class="q-label">'+esc(f[1])+'</label><input class="q-in" name="'+f[0]+'" type="number" step="any" value="'+f[2]+'">';
  }).join('');
  el.innerHTML=html+'<div class="q-out" style="margin-top:10px;line-height:1.55"></div>';
  var out=el.querySelector('.q-out');
  function run(){
   var v={};
   fields.forEach(function(f){v[f[0]]=parseFloat(el.querySelector('[name="'+f[0]+'"]').value);});
   try{
    for(var k in v)if(!isFinite(v[k]))throw new Error('Please enter valid numbers in every field.');
    out.innerHTML=fn(v);
   }catch(e){out.textContent=e.message;}
  }
  el.addEventListener('input',run);el.addEventListener('change',run);run();
 };
}

function timer(phases,presets){
 return function(el){
  var total=phases.reduce(function(s,p){return s+p[1];},0);
  var remaining=total,interval=null,running=false;
  el.innerHTML='<div class="q-out" style="text-align:center;line-height:1.5"><div data-clock style="font-size:2em;font-weight:700"></div><div data-phase></div><div data-round></div></div>'
   +'<div class="q-row" style="margin-top:8px;flex-wrap:wrap"><button class="q-btn" data-act="toggle">Start</button><button class="q-btn" data-act="reset">Reset</button>'
   +presets.map(function(p){return '<button class="q-btn" data-preset="'+p+'">'+Math.round(p/60*10)/10+' min total</button>';}).join('')+'</div>'
   +'<div style="margin-top:8px;line-height:1.55">'+phases.map(function(p){return esc(p[0])+' — '+p[1]+'s';}).join(' · ')+'</div>';
  var clock=el.querySelector('[data-clock]'),phaseEl=el.querySelector('[data-phase]'),roundEl=el.querySelector('[data-round]'),toggle=el.querySelector('[data-act="toggle"]');
  function mmss(s){s=Math.max(0,Math.ceil(s));return Math.floor(s/60)+':'+String(s%60).padStart(2,'0');}
  function phaseAt(elapsed){
   var cycle=elapsed%total,acc=0;
   for(var i=0;i<phases.length;i++){if(cycle<acc+phases[i][1])return{label:phases[i][0],left:acc+phases[i][1]-cycle,round:Math.floor(elapsed/total)+1};acc+=phases[i][1];}
   return{label:phases[0][0],left:phases[0][1],round:1};
  }
  function draw(){
   clock.textContent=mmss(remaining);
   if(remaining<=0){phaseEl.innerHTML='<b>Done.</b> Nice work.';roundEl.textContent='';return;}
   var p=phaseAt(total-remaining);
   phaseEl.innerHTML='<b>'+esc(p.label)+'</b> — '+Math.ceil(p.left)+'s left in this phase';
   roundEl.textContent=phases.length>1?'Round '+p.round:'';
  }
  function stop(){running=false;toggle.textContent='Start';if(interval)clearInterval(interval);interval=null;}
  function beep(){try{var ctx=new (window.AudioContext||window.webkitAudioContext)();var o=ctx.createOscillator(),g=ctx.createGain();o.connect(g);g.connect(ctx.destination);o.frequency.value=880;g.gain.value=0.08;o.start();o.stop(ctx.currentTime+0.35);}catch(e){}}
  toggle.onclick=function(){
   if(running){stop();return;}
   if(remaining<=0)remaining=total;
   running=true;toggle.textContent='Pause';
   var lastPhase=phaseAt(total-remaining).label;
   interval=setInterval(function(){
    if(!document.contains(el)){stop();return;}
    remaining-=0.25;
    var p=remaining>0?phaseAt(total-remaining):null;
    if(p&&p.label!==lastPhase){lastPhase=p.label;beep();}
    if(remaining<=0){remaining=0;stop();beep();}
    draw();
   },250);
  };
  el.querySelector('[data-act="reset"]').onclick=function(){stop();remaining=total;draw();};
  el.querySelectorAll('[data-preset]').forEach(function(b){b.onclick=function(){
   stop();var target=parseInt(b.getAttribute('data-preset'));
   var rounds=Math.max(1,Math.round(target/phases.reduce(function(s,p){return s+p[1];},0)));
   total=phases.reduce(function(s,p){return s+p[1];},0)*rounds;remaining=total;draw();
  };});
  draw();
 };
}

function scorer(kind,deflt,formatLine){
 return function(el){
  el.innerHTML='<label class="q-label">One per line — '+esc(formatLine)+'</label>'
   +'<textarea class="q-in" name="rows" rows="5">'+esc(deflt)+'</textarea>'
   +'<div class="q-out" style="margin-top:10px;line-height:1.55"></div>';
  var out=el.querySelector('.q-out');
  function score(nums){
   if(kind==='rice'){if(nums.length<4||nums[3]<=0)return null;return{score:nums[0]*nums[1]*nums[2]/nums[3],note:'RICE score'};}
   if(kind==='ice'){if(nums.length<3)return null;return{score:nums[0]*nums[1]*nums[2],note:'ICE score'};}
   if(kind==='impactEffort'){if(nums.length<2||nums[1]<=0)return null;var q=nums[0]>=6&&nums[1]<=5?'quick win':nums[0]>=6?'major project':nums[1]<=5?'fill-in task':'thankless task';return{score:nums[0]/nums[1],note:q};}
   if(kind==='meeting'){if(nums.length<3)return null;var s=nums[0]*2+nums[1]*2-nums[2];return{score:s,note:s>=22?'keep the meeting':s>=12?'shrink it: fewer people, shorter, agenda first':'make it async — a written update will do'};}
   if(kind==='sayNo'){if(nums.length<3)return null;var s2=nums[0]*2+nums[2]*2-nums[1]*1.5;return{score:s2,note:s2>=20?'say yes':s2>=8?'yes, but timebox it':'say no, or defer politely'};}
   return null;
  }
  function run(){
   var lines=el.querySelector('[name="rows"]').value.split('\n').map(function(x){return x.trim();}).filter(Boolean);
   var rows=[];
   lines.forEach(function(line){
    var parts=line.split('|').map(function(x){return x.trim();});
    var nums=parts.slice(1).map(Number);
    if(!parts[0]||nums.some(function(x){return !isFinite(x);})){rows.push({name:parts[0]||line,bad:true});return;}
    var r=score(nums);
    if(!r){rows.push({name:parts[0],bad:true});return;}
    rows.push({name:parts[0],score:r.score,note:r.note});
   });
   var good=rows.filter(function(r){return !r.bad;}).sort(function(a,b){return b.score-a.score;});
   var bad=rows.filter(function(r){return r.bad;});
   if(!good.length){out.textContent='Add lines in the format shown above to get a ranking.';return;}
   out.innerHTML='<b>Ranking</b><br>'+good.map(function(r,i){
    return (i+1)+'. <b>'+esc(r.name)+'</b> — '+fmt(r.score,1)+' ('+esc(r.note)+')';
   }).join('<br>')+(bad.length?'<br>Could not parse: '+bad.map(function(r){return esc(r.name);}).join(', '):'');
  }
  el.addEventListener('input',run);run();
 };
}

function matcher(id){
 return function(el){
  var st=load(id,{energy:'low',mins:30,tasks:'Reply to emails | low | 15\nWrite project proposal | high | 60\nTidy desk | low | 10\nPlan sprint | medium | 30\nCall supplier | medium | 10'});
  el.innerHTML='<div class="q-row"><span style="flex:1"><label class="q-label">Energy now</label><select class="q-in" name="energy">'
   +['low','medium','high'].map(function(x){return '<option value="'+x+'"'+(st.energy===x?' selected':'')+'>'+x+'</option>';}).join('')+'</select></span>'
   +'<span style="flex:1"><label class="q-label">Minutes available</label><input class="q-in" name="mins" type="number" min="1" value="'+st.mins+'"></span></div>'
   +'<label class="q-label">Tasks — Name | energy needed (low/medium/high) | minutes</label>'
   +'<textarea class="q-in" name="tasks" rows="5">'+esc(st.tasks)+'</textarea>'
   +'<div class="q-out" style="margin-top:10px;line-height:1.55"></div>';
  var out=el.querySelector('.q-out'),rank={low:1,medium:2,high:3};
  function run(){
   st.energy=el.querySelector('[name="energy"]').value;
   st.mins=Math.max(1,parseInt(el.querySelector('[name="mins"]').value)||30);
   st.tasks=el.querySelector('[name="tasks"]').value;save(id,st);
   var tasks=st.tasks.split('\n').map(function(line){
    var p=line.split('|').map(function(x){return x.trim();});
    return{name:p[0],energy:(p[1]||'low').toLowerCase(),mins:parseInt(p[2])||15};
   }).filter(function(t){return t.name&&rank[t.energy];});
   var fit=tasks.filter(function(t){return rank[t.energy]<=rank[st.energy]&&t.mins<=st.mins;})
    .sort(function(a,b){return rank[b.energy]-rank[a.energy]||b.mins-a.mins;});
   var later=tasks.filter(function(t){return fit.indexOf(t)<0;});
   out.innerHTML=fit.length?'<b>Do now:</b> '+esc(fit[0].name)+' ('+fit[0].mins+' min, '+esc(fit[0].energy)+' energy)'
     +(fit.length>1?'<br>Also fits: '+fit.slice(1).map(function(t){return esc(t.name);}).join(', '):'')
     :'<b>Nothing fits</b> this energy and time — rest, or break a bigger task into a 10-minute first step.';
   if(later.length)out.innerHTML+='<br>Save for later: '+later.map(function(t){return esc(t.name);}).join(', ');
  }
  el.addEventListener('input',run);el.addEventListener('change',run);run();
 };
}

function moscow(id){
 return function(el){
  var st=load(id,{rows:'User login | must\nPassword reset | must\nDark mode | should\nSocial sharing | could\nNative mobile app | wont'});
  el.innerHTML='<label class="q-label">One per line — Name | must / should / could / wont</label>'
   +'<textarea class="q-in" name="rows" rows="6">'+esc(st.rows)+'</textarea>'
   +'<div class="q-out" style="margin-top:10px;line-height:1.55"></div>';
  var out=el.querySelector('.q-out');
  function run(){
   st.rows=el.querySelector('[name="rows"]').value;save(id,st);
   var groups={must:[],should:[],could:[],wont:[]},bad=[];
   st.rows.split('\n').map(function(x){return x.trim();}).filter(Boolean).forEach(function(line){
    var p=line.split('|').map(function(x){return x.trim();});
    var key=(p[1]||'').toLowerCase().replace(/[^a-z]/g,'');
    if(groups[key]&&p[0])groups[key].push(p[0]);else bad.push(line);
   });
   var total=groups.must.length+groups.should.length+groups.could.length+groups.wont.length;
   var mustPct=total?Math.round(groups.must.length/total*100):0;
   out.innerHTML=['must','should','could','wont'].map(function(k){
     return '<b>'+k.toUpperCase()+'</b> ('+groups[k].length+'): '+(groups[k].map(esc).join(', ')||'—');
    }).join('<br>')
    +'<br>Must-haves are '+mustPct+'% of scope'+(mustPct>60?' — that is heavy; challenge what is truly must.':' — a healthy balance.')
    +(bad.length?'<br>Could not parse: '+bad.map(esc).join('; '):'');
  }
  el.addEventListener('input',run);run();
 };
}

add("e6-001","🩺","Blood Pressure Log","Trackers","Log systolic readings with diastolic in the note; see average and trend.",tracker('e6-001',"mmHg","120/80 morning",120,"target systolic","Systolic"));
add("e6-002","🩸","Blood Glucose Log","Trackers","Log glucose readings with meal context and weekly average.",tracker('e6-002',"mg/dL","fasting, before breakfast",100,"fasting target","Glucose"));
add("e6-003","⚖️","Body Weight Trend Log","Trackers","Log weigh-ins and see 7-day average instead of daily noise.",tracker('e6-003',"kg","morning weigh-in",0,"","Weight"));
add("e6-004","📏","Waist Measurement Log","Trackers","Track waist circumference over time with change from first entry.",tracker('e6-004',"cm","at navel, relaxed",0,"","Waist"));
add("e6-005","❤️","Resting Heart Rate Log","Trackers","Log morning resting heart rate and watch fitness trend.",tracker('e6-005',"bpm","on waking",60,"target bpm","Resting HR"));
add("e6-006","👟","Daily Steps Log","Trackers","Log daily steps, streaks toward your step goal and weekly total.",tracker('e6-006',"steps","walk to work + evening",8000,"daily step goal","Steps"));
add("e6-007","🏃","Active Minutes Log","Trackers","Log moderate-to-vigorous active minutes per day.",tracker('e6-007',"min","brisk walk + cycling",30,"daily active goal","Active minutes"));
add("e6-008","📖","Reading Pages Log","Trackers","Log pages read each day and build a reading streak.",tracker('e6-008',"pages","chapter 4-5",20,"daily page goal","Pages"));
add("e6-009","🗣️","Language Practice Log","Trackers","Log minutes of language practice by skill in the note.",tracker('e6-009',"min","Spanish listening",25,"daily practice goal","Minutes"));
add("e6-010","🎹","Instrument Practice Log","Trackers","Log practice minutes and what you worked on.",tracker('e6-010',"min","scales + new piece",30,"daily practice goal","Minutes"));
add("e6-011","💻","Coding Practice Log","Trackers","Log coding minutes and the topic or project.",tracker('e6-011',"min","arrays drills",45,"daily coding goal","Minutes"));
add("e6-012","✏️","Sketch-a-Day Log","Trackers","Log sketches completed and keep the drawing streak alive.",tracker('e6-012',"sketches","hands study",1,"daily sketch goal","Sketches"));
add("e6-013","🧘","Meditation Minutes Log","Trackers","Log meditation sessions, minutes and weekly total.",tracker('e6-013',"min","breath focus, morning",10,"daily meditation goal","Minutes"));
add("e6-014","🌳","Outdoor Time Log","Trackers","Log minutes spent outdoors in daylight.",tracker('e6-014',"min","park lunch walk",60,"daily outdoor goal","Minutes"));
add("e6-015","📵","Screen-Free Evening Log","Trackers","Log screen-free hours each evening.",tracker('e6-015',"hours","books and board game",2,"evening goal (hours)","Screen-free hours"));
add("e6-016","💸","No-Spend Savings Log","Trackers","Log money not spent on no-spend days and watch it add up.",tracker('e6-016',"$","skipped takeaway coffee",10,"daily saved goal ($)","Amount saved"));
add("e6-017","⛽","Fuel Fill-Up Log","Trackers","Log litres per fill-up with odometer in the note.",tracker('e6-017',"litres","odometer 84210 km",0,"","Litres"));
add("e6-018","🚗","Car Mileage Log","Trackers","Log odometer readings to see distance between entries.",tracker('e6-018',"km","after road trip",0,"","Odometer"));
add("e6-019","🪴","Plant Watering Log","Trackers","Log watering amount per session; note which plants.",tracker('e6-019',"ml","monstera + fern",500,"typical watering (ml)","Water given"));
add("e6-020","🐾","Pet Weight Log","Trackers","Log your pet's weight at vet visits or home weigh-ins.",tracker('e6-020',"kg","vet check-up",0,"","Pet weight"));
add("e6-021","🐕","Dog Walk Log","Trackers","Log dog walk minutes and route in the note.",tracker('e6-021',"min","river loop",45,"daily walk goal","Walk minutes"));
add("e6-022","😊","Energy Level Log","Trackers","Rate daily energy 1-10 and spot patterns in notes.",tracker('e6-022',"/10","good sleep, gym day",8,"energy goal (/10)","Energy rating"));
add("e6-023","🤕","Symptom Severity Log","Trackers","Rate symptom severity 1-10 with triggers in the note.",tracker('e6-023',"/10","headache, bright light",0,"","Severity"));
add("e6-024","🤧","Allergy Symptom Log","Trackers","Rate allergy symptoms 1-10 with pollen or exposure notes.",tracker('e6-024',"/10","high pollen, park",0,"","Allergy rating"));
add("e6-025","🎓","Finals Week Revision Planner","Planners","Spread revision topics, past papers and rest across finals week.",planner('e6-025',["Active recall: weakest topic", "Past paper under timed conditions", "Mark paper and log mistakes", "Flashcard sweep of errors", "Teach-back: explain topic aloud", "Light review and early night"],2,6,90));
add("e6-026","🗣️","Language Fluency 12-Week Planner","Planners","Rotate listening, speaking, reading and writing toward fluency.",planner('e6-026',["Listening: podcast + transcript", "Speaking: 1-on-1 conversation", "Reading: graded reader chapter", "Writing: journal + corrections", "Vocabulary review (spaced)", "Immersion: film or series episode"],12,5,30));
add("e6-027","🏃","Marathon Base-Building Planner","Planners","Build aerobic base with easy runs, long run and strides.",planner('e6-027',["Easy aerobic run", "Recovery run + mobility", "Tempo run at threshold effort", "Easy run with strides", "Long slow run (build 10%/week)", "Rest or cross-training"],12,5,60));
add("e6-028","👟","Couch-to-5K Run Planner","Planners","Walk-run intervals progressing to a continuous 5K.",planner('e6-028',["Walk-run intervals 1:2", "Walk-run intervals 2:2", "Continuous easy jog, short", "Walk-run intervals 3:1", "Easy jog + 4 strides", "Longest session of the week"],8,3,30));
add("e6-029","🏋️","Push-Pull-Legs Strength Planner","Planners","Rotate push, pull and leg sessions with progressive overload.",planner('e6-029',["Push: press, dips, lateral raises", "Pull: rows, pull-ups, curls", "Legs: squat pattern + calves", "Push: overhead focus", "Pull: deadlift pattern + face pulls", "Legs: hinge + single-leg work"],8,6,60));
add("e6-030","🤸","Mobility & Flexibility Planner","Planners","Rotate hips, spine, shoulders and ankles mobility work.",planner('e6-030',["Hip openers and 90/90 switches", "Thoracic spine rotations", "Shoulder dislocates and hangs", "Ankle dorsiflexion drills", "Hamstring and calf sequence", "Full-body flow, slow breathing"],6,4,20));
add("e6-031","🥗","Meal-Prep Sunday Planner","Planners","Batch-cook proteins, grains and vegetables for the week.",planner('e6-031',["Plan menu and shopping list", "Batch-cook two proteins", "Cook grains and roast vegetables", "Portion into containers and label", "Prep sauces and dressings", "Freeze extras, clean and store"],4,1,150));
add("e6-032","🍗","High-Protein Meal-Prep Planner","Planners","Prep protein-first meals hitting a daily protein target.",planner('e6-032',["Pick 3 protein anchors for the week", "Marinate and batch-cook proteins", "Prep high-protein breakfasts", "Portion lunches with protein per box", "Stock Greek yogurt / cottage cheese snacks", "Check weekly protein totals"],4,2,90));
add("e6-033","🌱","Garden Sowing Calendar Planner","Planners","Schedule sowings, transplanting and harvest checks by week.",planner('e6-033',["Sow fast crops indoors", "Direct-sow hardy vegetables", "Transplant seedlings out", "Succession-sow salad leaves", "Feed and mulch beds", "Harvest check and re-sow gaps"],16,2,45));
add("e6-034","🌿","Herb Garden Planner","Planners","Plan herb sowing, pruning and harvesting rotations.",planner('e6-034',["Sow basil and coriander", "Prune mint and oregano", "Harvest thyme and rosemary", "Feed potted herbs", "Dry or freeze surplus herbs", "Re-sow short-lived herbs"],12,2,30));
add("e6-035","🪴","Houseplant Care Rotation Planner","Planners","Rotate watering checks, feeding, dusting and repotting.",planner('e6-035',["Check soil moisture, water as needed", "Rotate pots for even light", "Dust leaves and inspect for pests", "Feed during growing season", "Prune leggy growth", "Repot root-bound plants"],12,2,25));
add("e6-036","🧹","Deep-Clean Room-by-Room Planner","Planners","One room per session: a full-home deep clean without burnout.",planner('e6-036',["Kitchen: degrease, oven, fridge", "Bathroom: descale, grout, mirrors", "Bedrooms: wash bedding, declutter", "Living room: upholstery and skirting", "Hallway and stairs: walls and rails", "Windows inside and out"],6,2,90));
add("e6-037","📦","Moving House Countdown Planner","Planners","Week-by-week tasks from decluttering to moving day.",planner('e6-037',["Declutter and donate", "Book movers and order boxes", "Pack non-essentials, label rooms", "Notify utilities and change address", "Pack essentials box", "Final clean and meter readings"],6,3,120));
add("e6-038","💍","Wedding Countdown Planner","Planners","Plan venue, vendors, outfits and the final-week run sheet.",planner('e6-038',["Book venue and registrar", "Choose outfits and fittings", "Book photographer and music", "Send invitations, track RSVPs", "Finalise menu and seating plan", "Confirm vendors and day timeline"],24,2,60));
add("e6-039","👶","Baby Arrival Prep Planner","Planners","Prepare nursery, hospital bag, paperwork and support rota.",planner('e6-039',["Set up nursery and safe sleep space", "Pack hospital bag", "Stock nappies, wipes and basics", "Install and check car seat", "Plan meals and visitor boundaries", "Paperwork: registration and leave"],8,2,60));
add("e6-040","💼","Job Search Sprint Planner","Planners","Daily applications, networking and interview prep in sprints.",planner('e6-040',["Tailor CV for target roles", "Apply to 3 matched roles", "Network: message 2 contacts", "Interview prep: STAR stories", "Portfolio or skills practice", "Review pipeline and follow up"],6,5,60));
add("e6-041","🎨","Portfolio Project Planner","Planners","Plan, build and polish portfolio pieces week by week.",planner('e6-041',["Pick project and write brief", "Research references and sketch", "Build first version", "Get feedback and iterate", "Polish visuals and write case study", "Publish and share"],8,4,90));
add("e6-042","✍️","Novel Writing Planner","Planners","Draft a novel with scene goals and weekly word targets.",planner('e6-042',["Outline next three scenes", "Draft scene: opening beat", "Draft scene: complication", "Draft scene: turning point", "Dialogue pass on drafted scenes", "Weekly word-count review"],12,5,60));
add("e6-043","📱","Content Calendar Planner","Planners","Batch ideas, filming, editing and posting across the week.",planner('e6-043',["Brainstorm 10 content ideas", "Script top 3 ideas", "Film or photograph batch", "Edit and write captions", "Schedule posts", "Review analytics, note winners"],8,4,60));
add("e6-044","🎻","Music Practice Planner","Planners","Structured practice: technique, repertoire and ear training.",planner('e6-044',["Scales and arpeggios", "Technique drills for weak spots", "Repertoire: slow practice", "Sight-reading new material", "Ear training intervals", "Play-through and record yourself"],10,5,40));
add("e6-045","🏕️","Camping Trip Checklist","Checklists","Tent, sleep, cooking and safety essentials for camping.",checklist('e6-045',["Tent and pegs", "Sleeping bags and mats", "Torch or headlamp", "Stove, fuel and lighter", "Pots, plates and cutlery", "Water container and bottles", "First aid kit", "Insect repellent and sunscreen", "Warm layers and waterproofs", "Bin bags and toilet roll"]));
add("e6-046","🏖️","Beach Day Checklist","Checklists","Everything for a beach day without the return trip.",checklist('e6-046',["Swimwear and towels", "Sunscreen SPF 30+", "Hat and sunglasses", "Water and snacks", "Beach umbrella or shade", "Dry bag for phone and keys", "Spare clothes", "Sandals or water shoes", "Book or games", "Bag for wet things"]));
add("e6-047","🚗","Winter Car Emergency Checklist","Checklists","Keep in the boot for winter breakdowns.",checklist('e6-047',["Ice scraper and de-icer", "Warm blanket", "Torch and spare batteries", "Jump leads", "Phone charger or power bank", "Water and long-life snacks", "Hi-vis vest and warning triangle", "Shovel and cat litter for grip", "First aid kit", "Spare warm hat and gloves"]));
add("e6-048","⛑️","First Aid Kit Checklist","Checklists","Stock and check a home or travel first aid kit.",checklist('e6-048',["Adhesive plasters, assorted", "Sterile gauze and tape", "Antiseptic wipes", "Tweezers and small scissors", "Elastic bandage", "Instant cold pack", "Paracetamol and ibuprofen", "Antihistamines", "Disposable gloves", "Emergency contact card"]));
add("e6-049","🐶","New Puppy Checklist","Checklists","First-week essentials for a new puppy.",checklist('e6-049',["Puppy food and bowls", "Collar, lead and ID tag", "Crate or bed", "Training pads", "Chew toys", "Enzyme cleaner for accidents", "Vet registration and vaccinations", "Microchip details updated", "Grooming brush and nail clippers", "Puppy training class booked"]));
add("e6-050","🐱","New Kitten Checklist","Checklists","First-week essentials for a new kitten.",checklist('e6-050',["Kitten food and bowls", "Litter tray and litter", "Scratching post", "Carrier for vet trips", "Toys: wand and balls", "Bed or blanket", "Vet registration and vaccinations", "Microchip details updated", "Brush and nail clippers", "Safe room set up"]));
add("e6-051","🏠","House Viewing Checklist","Checklists","What to check and ask at a house viewing.",checklist('e6-051',["Roof and gutters condition", "Damp, mould or fresh paint hiding it", "Windows and doors open/close", "Water pressure and boiler age", "Electrics: consumer unit age", "Storage space in each room", "Noise from road or neighbours", "Parking and garden orientation", "Ask: why selling, chain status", "Ask: council tax band and bills"]));
add("e6-052","🔑","Rental Move-In Checklist","Checklists","Protect your deposit from day one.",checklist('e6-052',["Photograph every room and meter", "Record meter readings", "Test heating, hot water, appliances", "Check inventory against reality", "Report existing damage in writing", "Locate stopcock and fuse box", "Test smoke and CO alarms", "Change or rekey locks if allowed", "Set up council tax and utilities", "Keep deposit protection certificate"]));
add("e6-053","🖥️","Home Office Ergonomics Checklist","Checklists","Set up a desk that does not hurt by Friday.",checklist('e6-053',["Screen at eye level, arm's length", "Chair: feet flat, knees 90 degrees", "Elbows at 90 degrees typing", "Lumbar support in chair curve", "Keyboard and mouse close together", "Glare check on screen", "20-20-20 eye breaks planned", "Stand or walk every 30-45 min", "Headset for long calls", "Desk height checked with tape"]));
add("e6-054","🔐","Home Cybersecurity Checklist","Checklists","Lock down home network and accounts.",checklist('e6-054',["Router firmware updated", "Default router password changed", "WPA3 or WPA2 encryption on", "Unique passwords in a manager", "Two-factor authentication on email", "Two-factor on banking and socials", "Devices auto-update enabled", "Guest Wi-Fi for visitors", "Backups: 3-2-1 rule started", "Phishing check: sender domains"]));
add("e6-055","🧳","Baby Hospital Bag Checklist","Checklists","For parent, baby and partner.",checklist('e6-055',["Birth plan and hospital notes", "Comfortable clothes and nightwear", "Toiletries and lip balm", "Phone charger, long cable", "Snacks and drinks", "Baby: 3 outfits and hat", "Baby: nappies and cotton wool", "Baby blanket", "Car seat ready at home", "Going-home outfit for parent"]));
add("e6-056","🎒","Gym Bag Checklist","Checklists","Never arrive missing the essentials.",checklist('e6-056',["Workout clothes and trainers", "Water bottle", "Towel", "Padlock for locker", "Headphones", "Resistance band", "Post-workout snack", "Shower kit and deodorant", "Spare socks", "Membership card or app"]));
add("e6-057","🥾","Hiking Daypack Checklist","Checklists","Safety basics for a day on the trail.",checklist('e6-057',["Map and compass or offline GPS", "Water: 1L per 2 hours", "Food plus emergency snack", "Waterproof jacket", "Warm layer and hat", "Headtorch", "First aid and blister plasters", "Sun protection", "Whistle and emergency blanket", "Tell someone your route"]));
add("e6-058","📸","Photography Shoot Checklist","Checklists","Gear and settings before you leave.",checklist('e6-058',["Camera body and charged batteries", "Memory cards formatted", "Lenses cleaned", "Tripod and remote release", "Filters and lens cloth", "Shoot list or mood board", "Location permissions checked", "Weather and light times checked", "Backup card and reader", "Gaffer tape and multitool"]));
add("e6-059","🎙️","Podcast Recording Checklist","Checklists","Clean audio, every episode.",checklist('e6-059',["Microphone positioned a fist away", "Headphones on, monitoring live", "Room quiet: windows and fans off", "Record 10s room tone", "Levels peaking around -12dB", "Backup recording running", "Episode outline open", "Water nearby", "Phone on silent", "Clap sync if multi-cam"]));
add("e6-060","🤝","Job Interview Day Checklist","Checklists","Arrive calm, prepared and on time.",checklist('e6-060',["Research company and interviewers", "Print or save CV copies", "Prepare 3 STAR stories", "Prepare questions to ask", "Outfit laid out night before", "Route and travel time checked", "Arrive 10 minutes early", "Notebook and pen", "Water and breath mints", "Thank-you email drafted"]));
add("e6-061","🚲","Bike Commute Checklist","Checklists","Ride to work without the walk of shame.",checklist('e6-061',["Tyre pressure checked", "Chain lubed, brakes tested", "Lights charged", "Helmet and hi-vis", "Lock and key", "Repair kit: tube, levers, pump", "Work clothes packed", "Water bottle", "Phone and wallet in dry bag", "Weather check before leaving"]));
add("e6-062","🍖","BBQ Hosting Checklist","Checklists","Food, fuel and shade for a smooth cookout.",checklist('e6-062',["Charcoal or gas checked", "Meat and veggie options", "Marinades and sauces", "Buns, salads and sides", "Drinks and ice", "Plates, cutlery, napkins", "Tongs and meat thermometer", "Shade and seating", "Music and outdoor lighting", "Bin and recycling bags"]));
add("e6-063","📐","Waist-to-Height Ratio","Health","Waist divided by height: keep waist under half your height.",calc([["w", "Waist (cm)", 85], ["h", "Height (cm)", 175]],function(v){pos(v.w,v.h);var r=v.w/v.h;var c=r<0.4?'underweight range':r<0.5?'healthy range':r<0.6?'increased risk range':'high risk range';return '<b>Ratio: '+fmt(r,3)+'</b> — '+c+'.<br>Healthy waist for your height: under '+fmt(v.h/2,1)+' cm. You are '+fmt(Math.abs(v.w-v.h/2),1)+' cm '+(v.w<v.h/2?'under':'over')+' that line.';}));
add("e6-064","📏","Waist-to-Hip Ratio","Health","Waist-to-hip ratio with sex-specific risk bands.",calc([["w", "Waist (cm)", 85], ["hip", "Hip (cm)", 100], ["sex", "Sex", 1, [[1, "Male"], [0, "Female"]]]],function(v){pos(v.w,v.hip);var r=v.w/v.hip;var t=v.sex==1?[0.9,1.0]:[0.8,0.85];var c=r<t[0]?'low risk':r<t[1]?'moderate risk':'high risk';return '<b>Ratio: '+fmt(r,3)+'</b> — '+c+' band.<br>Low-risk ceiling for you: '+t[0]+' (waist under '+fmt(t[0]*v.hip,1)+' cm at current hips).';}));
add("e6-065","❤️","Karvonen Target Heart Rate","Health","Target heart rate using heart-rate reserve, not just age.",calc([["age", "Age", 35], ["rest", "Resting heart rate (bpm)", 62], ["pct", "Intensity (% of reserve)", 70]],function(v){pos(v.age,v.rest,v.pct);var mx=220-v.age;var t=v.rest+(mx-v.rest)*v.pct/100;return '<b>Target: '+fmt(t,0)+' bpm</b> at '+fmt(v.pct,0)+'% of reserve.<br>Estimated max HR: '+fmt(mx,0)+' bpm · Reserve: '+fmt(mx-v.rest,0)+' bpm.<br>Zone guide: 50-60% recovery, 60-70% aerobic base, 70-80% tempo, 80-90% threshold.';}));
add("e6-066","🫁","VO2 Max Estimate (Cooper Test)","Health","Estimate VO2 max from distance covered in 12 minutes.",calc([["d", "Distance in 12 min (metres)", 2400]],function(v){pos(v.d);var vo=(v.d-504.9)/45;var c=vo<35?'below average':vo<42?'fair':vo<50?'good':vo<57?'excellent':'superior';return '<b>VO2 max ≈ '+fmt(vo,1)+' ml/kg/min</b> ('+c+' for a general adult).<br>Pace held: '+fmt(12000/v.d,2)+' min/km · Speed: '+fmt(v.d/200,2)+' km/h.';}));
add("e6-067","👟","Running Cadence & Stride","Health","Stride length from speed and cadence; check the 170-180 zone.",calc([["sp", "Speed (km/h)", 10], ["cad", "Cadence (steps/min)", 172]],function(v){pos(v.sp,v.cad);var stride=v.sp*1000/60/v.cad;return '<b>Stride length: '+fmt(stride,2)+' m</b> per step.<br>At 180 spm same speed needs '+fmt(v.sp*1000/60/180,2)+' m strides. '+(v.cad<160?'Cadence is low — shorter, quicker steps often reduce impact.':v.cad<=185?'Cadence is in the commonly coached zone.':'Very high cadence — check you are not shuffling.');}));
add("e6-068","🚴","Cycling Power-to-Weight","Health","Watts per kilo with rider category bands.",calc([["p", "FTP / sustained power (W)", 220], ["w", "Body weight (kg)", 72]],function(v){pos(v.p,v.w);var r=v.p/v.w;var c=r<2?'recreational':r<3?'trained':r<4?'strong club rider':r<5?'elite amateur':'pro level';return '<b>'+fmt(r,2)+' W/kg</b> — '+c+'.<br>For 4 W/kg you need '+fmt(4*v.w,0)+' W at current weight, or '+fmt(v.p/4,1)+' kg at current power.';}));
add("e6-069","🏊","Swim Pace & SWOLF","Health","SWOLF score and pace per 100 m from one length.",calc([["t", "Time per length (sec)", 28], ["st", "Strokes per length", 18], ["pool", "Pool length (m)", 25]],function(v){pos(v.t,v.st,v.pool);var sw=v.t+v.st;return '<b>SWOLF: '+fmt(sw,0)+'</b> (time + strokes; lower is more efficient).<br>Pace: '+fmt(v.t*100/v.pool,0)+' sec per 100 m · Strokes per 100 m: '+fmt(v.st*100/v.pool,0)+'.<br>Try holding pace while dropping 1-2 strokes per length.';}));
add("e6-070","💦","Sweat Rate Calculator","Health","Measure fluid loss per hour to plan drinking on long efforts.",calc([["pre", "Weight before (kg)", 72], ["post", "Weight after (kg)", 70.8], ["drink", "Fluid drank (litres)", 0.75], ["hrs", "Duration (hours)", 1.5]],function(v){pos(v.pre,v.post,v.hrs);if(v.drink<0)throw new Error('Fluid drank cannot be negative.');var loss=(v.pre-v.post)+v.drink;var rate=loss/v.hrs;return '<b>Sweat rate: '+fmt(rate,2)+' L/hour</b> (total loss '+fmt(loss,2)+' L).<br>Replace roughly '+fmt(rate*1000*0.8,0)+'-'+fmt(rate*1000,0)+' ml/hour during similar efforts; do not drink faster than you sweat.';}));
add("e6-071","🧒","Child Height Predictor","Health","Mid-parental height estimate with the usual ± range.",calc([["f", "Father height (cm)", 178], ["m", "Mother height (cm)", 165], ["sex", "Child sex", 1, [[1, "Boy"], [0, "Girl"]]]],function(v){pos(v.f,v.m);var mid=(v.f+v.m)/2+(v.sex==1?6.5:-6.5);return '<b>Predicted adult height: '+fmt(mid,1)+' cm</b><br>Usual range: '+fmt(mid-8.5,1)+' to '+fmt(mid+8.5,1)+' cm. Genetics is only part of it — nutrition and health matter too.';}));
add("e6-072","🍺","Blood Alcohol Estimator","Health","Widmark estimate from standard drinks. Never a drive/don't-drive test.",calc([["dr", "Standard drinks (10g alcohol each)", 3], ["w", "Body weight (kg)", 72], ["sex", "Sex", 1, [[1, "Male"], [0, "Female"]]], ["hrs", "Hours since first drink", 2]],function(v){pos(v.w);if(v.dr<0||v.hrs<0)throw new Error('Drinks and hours cannot be negative.');var r=v.sex==1?0.68:0.55;var bac=Math.max(0,(v.dr*10)/(v.w*r*10)-0.015*v.hrs);return '<b>Estimated BAC: '+fmt(bac,3)+'%</b> ('+fmt(bac*10,2)+' g/L).<br>Rough time to near zero: '+fmt(bac/0.015,1)+' more hours. This is an estimate only — <b>do not drive on it</b>; food, meds and tolerance change everything.';}));
add("e6-073","🎯","Weight Change Timeline","Health","Weeks to target weight at a chosen weekly rate, with daily deficit.",calc([["cur", "Current weight (kg)", 82], ["tar", "Target weight (kg)", 74], ["rate", "Change per week (kg)", 0.5]],function(v){pos(v.cur,v.tar,v.rate);var diff=Math.abs(v.cur-v.tar);var wks=diff/v.rate;var d=new Date(Date.now()+wks*7*864e5);return '<b>'+fmt(wks,1)+' weeks</b> to change '+fmt(diff,1)+' kg — around '+d.toDateString()+'.<br>That pace ≈ '+fmt(v.rate*7700/7,0)+' kcal/day '+(v.tar<v.cur?'deficit':'surplus')+'. Rates above ~1% of body weight/week are hard to sustain.';}));
add("e6-074","🌾","Fibre Intake Estimator","Health","Daily fibre target from calories (14 g per 1000 kcal).",calc([["cal", "Daily calories (kcal)", 2200], ["now", "Current fibre (g/day)", 18]],function(v){pos(v.cal);if(v.now<0)throw new Error('Current fibre cannot be negative.');var t=v.cal*14/1000;return '<b>Target: '+fmt(t,0)+' g fibre/day</b>.<br>You are at '+fmt(v.now,0)+' g — gap of '+fmt(Math.max(0,t-v.now),0)+' g. One cup of lentils ≈ 15 g, an apple ≈ 4 g, oats 40 g ≈ 4 g. Increase gradually with water.';}));
add("e6-075","🫁","Box Breathing Timer","Health","4-4-4-4 breathing cycles for calm focus.",timer([["Breathe in", 4], ["Hold", 4], ["Breathe out", 4], ["Hold", 4]],[60, 180, 300]));
add("e6-076","🌙","4-7-8 Breathing Timer","Health","In 4, hold 7, out 8 — a wind-down breathing pattern.",timer([["Breathe in", 4], ["Hold", 7], ["Breathe out slowly", 8]],[76, 152, 228]));
add("e6-077","👀","Eye Rest 20-20-20 Timer","Health","Every 20 minutes, look 20 feet away for 20 seconds.",timer([["Work — look at screen", 1200], ["Look 20 feet away", 20]],[1220, 2440]));
add("e6-078","🧊","Cold Shower Progression Timer","Health","Build cold exposure in short, controlled rounds.",timer([["Warm shower", 60], ["Cold — breathe slowly", 30], ["Warm again", 60], ["Cold — round 2", 45]],[195, 390]));
add("e6-079","🧘","Foam Rolling Routine Timer","Health","Timed holds per muscle group, both sides.",timer([["Calves", 45], ["Quads", 45], ["Hamstrings", 45], ["Glutes", 45], ["Upper back", 45], ["Lats — side 1", 30], ["Lats — side 2", 30]],[285, 570]));
add("e6-080","✋","Dead Hang Timer","Health","Grip and shoulder hang holds with rest rounds.",timer([["Hang", 30], ["Rest", 60], ["Hang", 30], ["Rest", 60], ["Hang — final", 30]],[210, 420]));
add("e6-081","🚿","Household Water Usage Estimator","Home","Estimate daily and monthly household water use and cost.",calc([["p", "People in home", 3], ["sh", "Showers per person/day", 1], ["mins", "Minutes per shower", 7], ["price", "Water price ($ per 1000 L)", 2.5]],function(v){pos(v.p,v.price);if(v.sh<0||v.mins<0)throw new Error('Showers and minutes cannot be negative.');var shower=v.p*v.sh*v.mins*9;var other=v.p*55;var day=shower+other;return '<b>≈ '+fmt(day,0)+' L/day</b> ('+fmt(day*30/1000,1)+' kL/month, about $'+fmt(day*30/1000*v.price,2)+'/month).<br>Showers: '+fmt(shower,0)+' L/day · Toilets, laundry, kitchen ≈ '+fmt(other,0)+' L/day. Cutting 2 min off each shower saves '+fmt(v.p*v.sh*2*9*30,0)+' L/month.';}));
add("e6-082","🌧️","Rainwater Harvesting Estimator","Home","Litres collectable from a roof for a given rainfall.",calc([["roof", "Roof area (m²)", 90], ["rain", "Rainfall (mm)", 25], ["eff", "Runoff efficiency (%)", 85]],function(v){pos(v.roof,v.rain,v.eff);var l=v.roof*v.rain*v.eff/100;return '<b>≈ '+fmt(l,0)+' litres</b> from '+fmt(v.rain,0)+' mm of rain.<br>That fills a '+fmt(l/200,1)+' × 200 L barrel equivalent. A 1000 L tank needs about '+fmt(1000/(v.roof*v.eff/100),1)+' mm of rain on this roof.';}));
add("e6-083","🍂","Compost Greens & Browns Ratio","Home","Balance nitrogen greens and carbon browns in the compost bin.",calc([["g", "Greens: scraps, clippings (kg)", 4], ["b", "Browns: leaves, cardboard (kg)", 6]],function(v){pos(v.g,v.b);var r=v.b/v.g;var advice=r<2?'Too many greens — add browns or it will smell and go slimy.':r>4?'Too many browns — add greens and water; it will be slow.':'In the sweet spot (roughly 2-4 parts browns to 1 part greens by weight).';return '<b>Browns:greens = '+fmt(r,1)+' : 1</b><br>'+advice+'<br>For '+fmt(v.g,1)+' kg greens, aim for '+fmt(v.g*3,1)+' kg browns.';}));
add("e6-084","🪵","Mulch & Soil Volume Calculator","Home","Cubic metres and bags needed to cover a bed at a depth.",calc([["a", "Area (m²)", 12], ["d", "Depth (cm)", 7], ["bag", "Bag size (litres)", 50]],function(v){pos(v.a,v.d,v.bag);var vol=v.a*v.d/100;return '<b>'+fmt(vol,2)+' m³</b> needed ('+fmt(vol*1000,0)+' litres).<br>That is '+fmt(Math.ceil(vol*1000/v.bag),0)+' × '+fmt(v.bag,0)+' L bags. Add ~10% for settling: '+fmt(Math.ceil(vol*1100/v.bag),0)+' bags.';}));
add("e6-085","🌻","Fertilizer NPK Calculator","Home","Product needed and actual nitrogen applied at a spread rate.",calc([["a", "Area (m²)", 60], ["rate", "Spread rate (g/m²)", 35], ["n", "Nitrogen % on bag (N)", 20]],function(v){pos(v.a,v.rate,v.n);var prod=v.a*v.rate/1000;return '<b>'+fmt(prod,2)+' kg of product</b> for '+fmt(v.a,0)+' m².<br>Nitrogen applied: '+fmt(prod*v.n/100,2)+' kg total = '+fmt(v.rate*v.n/100,1)+' g N/m². Water in after spreading and keep off paths and drains.';}));
add("e6-086","🌾","Lawn Seed Calculator","Home","Seed quantity for new lawns versus overseeding.",calc([["a", "Lawn area (m²)", 80], ["mode", "Job", 1, [[1, "New lawn (35 g/m²)"], [0, "Overseed (20 g/m²)"]]]],function(v){pos(v.a);var rate=v.mode==1?35:20;var kg=v.a*rate/1000;return '<b>'+fmt(kg,2)+' kg of seed</b> at '+rate+' g/m².<br>Buy '+fmt(Math.ceil(kg*1.15*2)/2,1)+' kg to allow ~15% extra for edges and thin spots. Keep seed moist until germination.';}));
add("e6-087","🐠","Aquarium Water Change Calculator","Home","Litres to change and a sensible schedule by stocking level.",calc([["tank", "Tank volume (litres)", 120], ["pct", "Change per session (%)", 25], ["load", "Stocking level", 1, [[0, "Light"], [1, "Medium"], [2, "Heavy"]]]],function(v){pos(v.tank,v.pct);var l=v.tank*v.pct/100;var freq=['every 2 weeks','weekly','twice weekly'][v.load];return '<b>Change '+fmt(l,1)+' litres</b> per session, '+freq+' at this stocking.<br>Match temperature within 1-2°C and dechlorinate new water. Test nitrate: aim to keep it under 20-40 ppm.';}));
add("e6-088","🐕","Dog Food Portion Calculator","Home","Daily calories and cups from weight and activity (RER based).",calc([["w", "Dog weight (kg)", 18], ["act", "Activity / status", 1, [[0, "Neutered, calm (×1.6)"], [1, "Active adult (×1.8)"], [2, "Very active / working (×2.2)"], [3, "Weight loss (×1.0)"]]], ["cup", "Food energy (kcal per cup)", 350]],function(v){pos(v.w,v.cup);var f=[1.6,1.8,2.2,1.0][v.act];var kcal=70*Math.pow(v.w,0.75)*f;return '<b>≈ '+fmt(kcal,0)+' kcal/day</b> = '+fmt(kcal/v.cup,2)+' cups/day.<br>Split into 2 meals of '+fmt(kcal/v.cup/2,2)+' cups. Treats should stay under 10% of daily calories. Adjust by body condition, not just the bag.';}));
add("e6-089","🐱","Cat Food Portion Calculator","Home","Daily calories and grams from weight and status (RER based).",calc([["w", "Cat weight (kg)", 4.5], ["act", "Status", 1, [[0, "Neutered indoor (×1.2)"], [1, "Active indoor/outdoor (×1.4)"], [2, "Kitten under 1y (×2.0)"], [3, "Weight loss (×0.8)"]]], ["dens", "Food energy (kcal per 100 g)", 380]],function(v){pos(v.w,v.dens);var f=[1.2,1.4,2.0,0.8][v.act];var kcal=70*Math.pow(v.w,0.75)*f;return '<b>≈ '+fmt(kcal,0)+' kcal/day</b> = '+fmt(kcal/v.dens*100,0)+' g/day of this food.<br>Split into 2-3 meals. Weigh monthly; ribs should be felt easily under a thin fat layer.';}));
add("e6-090","🐾","Pet Age in Human Years","Home","Approximate human-equivalent age for dogs and cats.",calc([["sp", "Species", 1, [[1, "Dog"], [0, "Cat"]]], ["age", "Pet age (years)", 6]],function(v){pos(v.age);var h;if(v.age<=1)h=v.age*15;else if(v.age<=2)h=15+(v.age-1)*9;else h=24+(v.age-2)*(v.sp==1?5:4);var stage=h<18?'youngster':h<40?'prime adult':h<60?'middle-aged':'senior — vet checks twice a year';return '<b>≈ '+fmt(h,0)+' human years</b> — '+stage+'.<br>Large dog breeds age faster than this average; small breeds slower.';}));
add("e6-091","🔌","Appliance Lifespan Planner","Home","Expected remaining life and replacement year by appliance type.",calc([["app", "Appliance", 0, [[0, "Fridge (13y)"], [1, "Washing machine (11y)"], [2, "Dishwasher (10y)"], [3, "Oven (15y)"], [4, "Boiler / furnace (15y)"], [5, "Water heater (11y)"], [6, "Microwave (9y)"], [7, "Tumble dryer (13y)"]]], ["age", "Current age (years)", 7]],function(v){if(v.age<0)throw new Error('Age cannot be negative.');var life=[13,11,10,15,15,11,9,13][v.app];var left=life-v.age;var yr=new Date().getFullYear()+Math.max(0,Math.round(left));return left>0?'<b>≈ '+fmt(left,0)+' years of typical life left</b> — budget to replace around '+yr+'.<br>Start a sinking fund: replacement cost ÷ '+fmt(Math.max(1,left*12),0)+' months.':'<b>Past typical lifespan ('+life+'y).</b> It may run for years, but budget for replacement now and watch energy use and repair bills.';}));
add("e6-092","🔥","Home Heating Cost Estimator","Home","Rough daily heating energy from size, insulation and temperature gap.",calc([["a", "Heated area (m²)", 95], ["ins", "Insulation", 1, [[0, "Poor (older, draughty)"], [1, "Average"], [2, "Good (modern, sealed)"]]], ["dt", "Inside-outside difference (°C)", 14], ["price", "Energy price ($/kWh)", 0.28]],function(v){pos(v.a,v.dt,v.price);var coeff=[2.2,1.4,0.8][v.ins];var kwh=v.a*coeff*v.dt/10;return '<b>≈ '+fmt(kwh,1)+' kWh/day</b> ≈ $'+fmt(kwh*v.price,2)+'/day, $'+fmt(kwh*v.price*30,0)+' over a cold month.<br>Dropping the thermostat 1°C saves roughly '+fmt(kwh/v.dt*v.price*30,0)+' $/month in this estimate. Draught-proofing moves you toward the next insulation band.';}));
add("e6-093","🛡️","Home Warranty Expiry Tracker","Home","Log warranty length in months per item; note the item and purchase date.",tracker('e6-093',"months","fridge, bought 2024-03",0,"","Warranty length"));
add("e6-094","💨","Filter Replacement Tracker","Home","Log filter changes (HVAC, water, vacuum) with days since last in summary.",tracker('e6-094',"filters","HVAC filter, 20x25x1",1,"filters per change","Filters changed"));
add("e6-095","🏠","Gutter & Exterior Maintenance Planner","Home","Seasonal exterior jobs: gutters, roof, paint and drains.",planner('e6-095',["Clear gutters and downpipes", "Check roof tiles and flashing", "Wash windows and frames", "Touch up exterior paint", "Clear drains and gullies", "Inspect fences, gates and paths"],12,1,90));
add("e6-096","🚨","Smoke & CO Alarm Safety Checklist","Home","Test, date-check and place alarms correctly.",checklist('e6-096',["Smoke alarm on every level", "Alarm inside or near each bedroom", "Test button pressed this month", "Alarm age under 10 years (check date)", "CO alarm near boiler / gas appliances", "CO alarm near sleeping areas", "Batteries replaced or sealed unit checked", "Escape routes clear and known", "Fire extinguisher or blanket in kitchen", "Torches by beds for night escape"]));
add("e6-097","🎯","Deep Work Sprint Timer","Productivity","50 minutes deep work, 10 minutes real break. Not a pomodoro.",timer([["Deep work — one task only", 3000], ["Break — leave the desk", 600]],[3600, 7200]));
add("e6-098","🌊","Ultradian Focus Timer","Productivity","90-minute focus block aligned to natural energy cycles, then 20 off.",timer([["Focus block", 5400], ["Recovery — walk, daylight", 1200]],[6600]));
add("e6-099","⚡","Two-Minute Task Timer","Productivity","If it takes under two minutes, do it now — against the clock.",timer([["Do the tiny task now", 120]],[120, 240, 360]));
add("e6-100","✍️","Writing Sprint Timer","Productivity","Timed writing sprints with word-target pace in the label.",timer([["Write — no editing", 1500], ["Rest and shake out hands", 300], ["Write — next scene", 1500]],[3300, 1800]));
add("e6-101","📊","RICE Prioritizer","Productivity","Rank features by Reach × Impact × Confidence ÷ Effort.",scorer("rice","Onboarding revamp | 800 | 2 | 0.8 | 3\nDark mode | 500 | 1 | 0.9 | 2\nReferral program | 300 | 3 | 0.5 | 5","Name | Reach | Impact (0.25-3) | Confidence (0-1) | Effort (person-weeks)"));
add("e6-102","🧊","ICE Scoring Prioritizer","Productivity","Rank ideas by Impact × Confidence × Ease, each 1-10.",scorer("ice","Landing page test | 7 | 8 | 9\nNew pricing tier | 9 | 5 | 4\nEmail win-back | 6 | 7 | 8","Name | Impact 1-10 | Confidence 1-10 | Ease 1-10"));
add("e6-103","⚖️","Impact-Effort Ranker","Productivity","Quick wins first: impact divided by effort, with quadrant labels.",scorer("impactEffort","Fix signup bug | 9 | 2\nRewrite help centre | 6 | 8\nAdd keyboard shortcuts | 5 | 3","Name | Impact 1-10 | Effort 1-10"));
add("e6-104","🗓️","Meeting Necessity Scorer","Productivity","Score whether a meeting should exist, shrink, or become async.",scorer("meeting","Weekly status | 4 | 3 | 8\nDesign crit | 8 | 9 | 5\nFYI announcement | 2 | 2 | 12","Name | Decision needed? 1-10 | Discussion value 1-10 | Attendees"));
add("e6-105","🔀","Context Switch Cost Calculator","Productivity","Hours lost weekly to task-switching and refocus time.",calc([["sw", "Switches per day", 14], ["ref", "Refocus minutes each", 9], ["days", "Workdays per week", 5]],function(v){if(v.sw<0||v.ref<0)throw new Error('Values cannot be negative.');pos(v.days);var wk=v.sw*v.ref*v.days/60;return '<b>≈ '+fmt(wk,1)+' hours/week</b> spent refocusing ('+fmt(wk*52,0)+' hours/year).<br>Halving switches saves about '+fmt(wk/2,1)+' h/week. Batch messages and protect two no-switch blocks daily.';}));
add("e6-106","🎯","Daily Focus Score Calculator","Productivity","Score a day by deep work versus meetings and distractions.",calc([["deep", "Deep work (hours)", 3.5], ["meet", "Meetings (hours)", 2], ["dist", "Distractions (count)", 11]],function(v){if(v.deep<0||v.meet<0||v.dist<0)throw new Error('Values cannot be negative.');var score=Math.max(0,Math.min(100,Math.round(v.deep*18-v.meet*4-v.dist*1.5+25)));var c=score>=75?'deep day':score>=50?'solid day':score>=30?'fragmented day':'reactive day';return '<b>Focus score: '+score+'/100</b> — '+c+'.<br>Biggest lever: '+(v.dist>10?'cut distractions (phone in another room).':v.deep<3?'protect one 90-minute deep block.':'keep the system; review weekly.');}));
add("e6-107","⏳","Decision Deadline Calculator","Productivity","How long to deliberate, based on reversibility and impact.",calc([["rev", "Reversibility", 1, [[1, "Easily reversible (two-way door)"], [0, "Hard to reverse (one-way door)"]]], ["imp", "Impact 1-10", 6], ["opts", "Options being compared", 3]],function(v){pos(v.imp,v.opts);var days=v.rev==1?Math.max(1,Math.round(v.imp/3)):Math.round(v.imp*2+v.opts);return '<b>Decide within about '+days+' day'+(days==1?'':'s')+'.</b><br>'+(v.rev==1?'Reversible decisions reward speed: pick, learn, adjust.':'One-way doors deserve the slower, written analysis — but set the deadline now so it does not drift.');}));
add("e6-108","🔋","Energy-Based Task Matcher","Productivity","Match tasks to your current energy and available minutes.",matcher('e6-108'));
add("e6-109","🗂️","MoSCoW Scope Sorter","Productivity","Sort scope into Must, Should, Could and Won't — with counts.",moscow('e6-109'));
add("e6-110","🕘","Time-Blocking Week Planner","Productivity","Plan the week as named blocks instead of a to-do pile.",planner('e6-110',["Deep work block (hardest task)", "Admin and email batch", "Meetings block", "Learning or skill block", "Exercise and daylight walk", "Weekly planning and shutdown"],4,5,120));
add("e6-111","🔭","Weekly Review Planner","Productivity","Close the week and set up the next in one sitting.",planner('e6-111',["Clear inboxes to zero", "Review calendar: what actually happened", "Check goals and project list", "Capture loose ends and ideas", "Pick top 3 outcomes for next week", "Schedule deep blocks first"],12,1,45));
add("e6-112","📱","Distraction Log Tracker","Productivity","Log distractions per day and note the trigger to design them out.",tracker('e6-112','distractions','phone buzz during writing',5,'daily distraction ceiling','Distractions'));
})();
