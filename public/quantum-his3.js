/* Nexus Quantum his3 — Murali list items 86-120. Free, local-first; server
   pieces (rooms/PWA/OpenSearch/status) are probed and degrade honestly. */
(function(){var F=window.NexusQuantumFeatures=window.NexusQuantumFeatures||[];function add(id,icon,name,cat,desc,mount){F.push({id:id,icon:icon,name:name,cat:cat,desc:desc,mount:mount});}
function esc(s){return String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');}
function q(el,s){return el.querySelector(s);}function qa(el,s){return Array.prototype.slice.call(el.querySelectorAll(s));}
function save(k,v){try{localStorage.setItem('nexus2-his-'+k,JSON.stringify(v));}catch(e){}}
function load(k,d){try{var v=localStorage.getItem('nexus2-his-'+k);return v?JSON.parse(v):d;}catch(e){return d;}}
function alive(el){return document.body&&document.body.contains(el);}
function today(){return new Date().toISOString().slice(0,10);}
var AC=null;function tone(f,dur,type,vol){try{AC=AC||new (window.AudioContext||window.webkitAudioContext)();if(AC.state==='suspended')AC.resume();var t=AC.currentTime,o=AC.createOscillator(),g=AC.createGain();o.type=type||'sine';o.frequency.value=f;g.gain.setValueAtTime(vol||0.12,t);g.gain.exponentialRampToValueAtTime(0.001,t+(dur||0.2));o.connect(g);g.connect(AC.destination);o.start(t);o.stop(t+(dur||0.2)+0.02);}catch(e){}}
function note(el,msg){var o=q(el,'[data-r=out]');if(o)o.innerHTML=msg;}
function safeUrl(u){u=String(u||'').trim();if(!u)return '';if(!/^https?:\/\//i.test(u))u='https://'+u;try{var x=new URL(u);return (x.protocol==='http:'||x.protocol==='https:')?x.href:'';}catch(e){return '';}}
function apiSearch(query){return fetch('/api/search',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({q:query,type:'web'})}).then(function(r){return r.json().then(function(d){if(!r.ok)throw new Error(d.error||('HTTP '+r.status));return d.results||[];});});}
function resultsHtml(list){if(!list.length)return 'No results came back. Try different words.';return list.slice(0,10).map(function(r){var u=safeUrl(r.url||r.link||'');return '<div style="margin:8px 0"><a href="'+esc(u)+'" rel="noopener"><b>'+esc(r.title||u)+'</b></a><br><span style="opacity:.75;font-size:13px">'+esc(u)+'</span><br>'+esc(r.snippet||r.description||'')+'</div>';}).join('');}
function aiAsk(messages,onChunk){return fetch('/api/ai',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({messages:messages})}).then(function(r){
 if(!r.ok||!r.body)return r.text().then(function(t){var m=t;try{m=JSON.parse(t).error||t;}catch(e){}throw new Error(m||('HTTP '+r.status));});
 var reader=r.body.getReader(),dec=new TextDecoder(),buf='',acc='';
 function pump(){return reader.read().then(function(x){if(x.done)return acc;buf+=dec.decode(x.value,{stream:true});var lines=buf.split('\n');buf=lines.pop();
  lines.forEach(function(line){if(!line.trim())return;try{var o=JSON.parse(line);if(o.content){acc+=o.content;onChunk(acc);}if(o.error)throw new Error(o.error);}catch(e){if(e.message&&e.message.length>3&&line.indexOf('error')>-1)throw e;}});return pump();});}
 return pump();});}
function download(name,text,type){var a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type:type||'text/plain'}));a.download=name;document.body.appendChild(a);a.click();setTimeout(function(){URL.revokeObjectURL(a.href);a.remove();},400);}

/* 86 Retro Arcade Drawer */
add('his-086','🕹️','Retro Arcade Drawer','Games','Snake, Tetris-lite, 2048 and Minesweeper in one drawer — all playable, with saved best scores.',function(el){
 el.innerHTML='<div class="q-row">'+['snake','tetris','g2048','mines'].map(function(g,i){return '<button class="q-btn" data-g="'+g+'">'+['🐍 Snake','🧱 Tetris-lite','🔢 2048','💣 Minesweeper'][i]+'</button>';}).join('')+'</div><div data-r=stage></div><div class="q-out" data-r=out>Pick a game. Arrow keys / WASD work after clicking the game area; on-screen buttons work on touch.</div>';
 var stage=q(el,'[data-r=stage]'),timers=[];
 function stop(){timers.forEach(clearInterval);timers=[];}
 function info(t){note(el,t);}
 qa(el,'[data-g]').forEach(function(b){b.onclick=function(){stop();({snake:snake,tetris:tetris,g2048:g2048,mines:mines})[b.dataset.g]();};});
 function pad(fn){return '<div class="q-row"><button class="q-btn" data-d="left">◀</button><button class="q-btn" data-d="up">▲</button><button class="q-btn" data-d="down">▼</button><button class="q-btn" data-d="right">▶</button></div>';}
 function bindPad(fn){qa(stage,'[data-d]').forEach(function(b){b.onclick=function(){fn(b.dataset.d);};});}
 function keys(fn){stage.tabIndex=0;stage.onkeydown=function(e){var m={ArrowLeft:'left',a:'left',ArrowRight:'right',d:'right',ArrowUp:'up',w:'up',ArrowDown:'down',s:'down',' ':'drop'};var d=m[e.key]||m[e.key.toLowerCase()];if(d){e.preventDefault();fn(d);}};stage.focus();}
 function snake(){stage.innerHTML='<canvas width="320" height="320" style="background:#0b1220;border-radius:12px;max-width:100%"></canvas><div class="q-row"><button class="q-btn" data-a=start>▶ Start</button></div>'+pad();
  var cv=q(stage,'canvas'),ctx=cv.getContext('2d'),sn,dir,next,food,score=0,best=load('arcade-snake-best',0);
  function place(){do{food={x:(Math.random()*20)|0,y:(Math.random()*20)|0};}while(sn.some(function(s){return s.x===food.x&&s.y===food.y;}));}
  function draw(){ctx.fillStyle='#0b1220';ctx.fillRect(0,0,320,320);ctx.fillStyle='#f43f5e';ctx.fillRect(food.x*16+2,food.y*16+2,12,12);sn.forEach(function(s,i){ctx.fillStyle=i?'#22c55e':'#bbf7d0';ctx.fillRect(s.x*16+1,s.y*16+1,14,14);});info('🐍 Score '+score+' · Best '+best);}
  function step(){if(!alive(el)){stop();return;}dir=next;var h={x:sn[0].x+dir.x,y:sn[0].y+dir.y};
   if(h.x<0||h.y<0||h.x>19||h.y>19||sn.some(function(s){return s.x===h.x&&s.y===h.y;})){stop();if(score>best){best=score;save('arcade-snake-best',best);}info('💀 Game over — score '+score+' · Best '+best);return;}
   sn.unshift(h);if(h.x===food.x&&h.y===food.y){score+=10;tone(800,0.07);place();}else sn.pop();draw();}
  function turn(d){var m={left:{x:-1,y:0},right:{x:1,y:0},up:{x:0,y:-1},down:{x:0,y:1}}[d];if(m&&!(m.x===-dir.x&&m.y===-dir.y))next=m;}
  sn=[{x:10,y:10},{x:9,y:10},{x:8,y:10}];dir={x:1,y:0};next=dir;place();draw();bindPad(turn);keys(turn);
  q(stage,'[data-a=start]').onclick=function(){stop();sn=[{x:10,y:10},{x:9,y:10},{x:8,y:10}];dir={x:1,y:0};next=dir;score=0;place();draw();timers.push(setInterval(step,130));stage.focus();};}
 function tetris(){stage.innerHTML='<canvas width="200" height="320" style="background:#0b1220;border-radius:12px;max-width:100%"></canvas><div class="q-row"><button class="q-btn" data-a=start>▶ Start</button><button class="q-btn" data-a=rot>⟳ Rotate</button><button class="q-btn" data-a=drop>⤓ Drop</button></div>'+pad();
  var cv=q(stage,'canvas'),ctx=cv.getContext('2d'),W=10,H=16,grid,piece,score=0,best=load('arcade-tetris-best',0);
  var SHAPES=[[[1,1,1,1]],[[1,1],[1,1]],[[0,1,0],[1,1,1]],[[1,0,0],[1,1,1]],[[0,0,1],[1,1,1]],[[0,1,1],[1,1,0]],[[1,1,0],[0,1,1]]];
  var COLS=['#22d3ee','#facc15','#a78bfa','#60a5fa','#fb923c','#4ade80','#f87171'];
  function spawn(){var i=(Math.random()*SHAPES.length)|0;piece={s:SHAPES[i].map(function(r){return r.slice();}),x:3,y:0,c:i};if(hit(piece.s,piece.x,piece.y)){stop();if(score>best){best=score;save('arcade-tetris-best',best);}info('🧱 Stack topped out — score '+score+' · Best '+best);}}
  function hit(s,x,y){for(var r=0;r<s.length;r++)for(var c=0;c<s[r].length;c++)if(s[r][c]){var gx=x+c,gy=y+r;if(gx<0||gx>=W||gy>=H)return true;if(gy>=0&&grid[gy][gx])return true;}return false;}
  function draw(){ctx.fillStyle='#0b1220';ctx.fillRect(0,0,200,320);for(var y=0;y<H;y++)for(var x=0;x<W;x++)if(grid[y][x]){ctx.fillStyle=COLS[grid[y][x]-1];ctx.fillRect(x*20+1,y*20+1,18,18);}
   if(piece)piece.s.forEach(function(row,r){row.forEach(function(v,c){if(v){ctx.fillStyle=COLS[piece.c];ctx.fillRect((piece.x+c)*20+1,(piece.y+r)*20+1,18,18);}});});
   info('🧱 Score '+score+' · Best '+best+' · ◀ ▶ move, ▲ rotate, ▼ soft-drop, Space hard-drop');}
  function lock(){piece.s.forEach(function(row,r){row.forEach(function(v,c){if(v&&piece.y+r>=0)grid[piece.y+r][piece.x+c]=piece.c+1;});});
   var cleared=0;grid=grid.filter(function(row){if(row.every(Boolean)){cleared++;return false;}return true;});while(grid.length<H)grid.unshift(Array(W).fill(0));
   score+=[0,100,300,500,800][cleared]||0;if(cleared)tone(700+cleared*80,0.1);spawn();draw();}
  function move(d){if(!piece)return;if(d==='left'&&!hit(piece.s,piece.x-1,piece.y))piece.x--;else if(d==='right'&&!hit(piece.s,piece.x+1,piece.y))piece.x++;
   else if(d==='up'){var rot=piece.s[0].map(function(_,i){return piece.s.map(function(r){return r[i];}).reverse();});if(!hit(rot,piece.x,piece.y))piece.s=rot;}
   else if(d==='down'){if(!hit(piece.s,piece.x,piece.y+1)){piece.y++;score+=1;}else{lock();return;}}
   else if(d==='drop'){while(!hit(piece.s,piece.x,piece.y+1)){piece.y++;score+=2;}lock();return;}draw();}
  grid=Array.from({length:H},function(){return Array(W).fill(0);});spawn();draw();bindPad(move);keys(move);
  q(stage,'[data-a=rot]').onclick=function(){move('up');};q(stage,'[data-a=drop]').onclick=function(){move('drop');};
  q(stage,'[data-a=start]').onclick=function(){stop();grid=Array.from({length:H},function(){return Array(W).fill(0);});score=0;spawn();draw();timers.push(setInterval(function(){if(!alive(el)){stop();return;}move('down');},550));stage.focus();};}
 function g2048(){stage.innerHTML='<div data-r=board style="display:grid;grid-template-columns:repeat(4,64px);gap:6px"></div><div class="q-row"><button class="q-btn" data-a=new>↺ New game</button></div>'+pad();
  var b,score,best=load('arcade-2048-best',0);
  function addTile(){var empty=[];b.forEach(function(v,i){if(!v)empty.push(i);});if(empty.length)b[empty[(Math.random()*empty.length)|0]]=Math.random()<0.9?2:4;}
  function draw(){q(stage,'[data-r=board]').innerHTML=b.map(function(v){return '<div style="height:64px;display:flex;align-items:center;justify-content:center;border-radius:10px;font-weight:800;font-size:20px;background:'+(v?'hsl('+(210-Math.log2(v)*12)+' 70% 38%)':'#1e293b')+';color:#fff">'+(v||'')+'</div>';}).join('');
   info('🔢 Score '+score+' · Best '+best+(b.indexOf(2048)>-1?' · 🎉 You made 2048!':''));}
  function slide(line){var a=line.filter(Boolean),out=[];for(var i=0;i<a.length;i++){if(a[i]===a[i+1]){out.push(a[i]*2);score+=a[i]*2;i++;}else out.push(a[i]);}while(out.length<4)out.push(0);return out;}
  function move(d){var before=b.join(','),nb=Array(16).fill(0);
   for(var i=0;i<4;i++){var line=[];for(var j=0;j<4;j++){var idx=d==='left'?i*4+j:d==='right'?i*4+(3-j):d==='up'?j*4+i:(3-j)*4+i;line.push(b[idx]);}
    var out=slide(line);for(var k=0;k<4;k++){var idx2=d==='left'?i*4+k:d==='right'?i*4+(3-k):d==='up'?k*4+i:(3-k)*4+i;nb[idx2]=out[k];}}
   if(nb.join(',')!==before){b=nb;addTile();if(score>best){best=score;save('arcade-2048-best',best);}}draw();}
  function reset(){b=Array(16).fill(0);score=0;addTile();addTile();draw();}
  reset();bindPad(move);keys(move);q(stage,'[data-a=new]').onclick=reset;}
 function mines(){stage.innerHTML='<div class="q-row"><button class="q-btn" data-a=new>↺ New field</button><button class="q-btn" data-a=flag>🚩 Flag mode: off</button></div><div data-r=board style="display:grid;grid-template-columns:repeat(8,38px);gap:4px"></div>';
  var N=8,MINES=10,cells,flagMode=false,started=0,best=load('arcade-mines-best',0),done=false;
  function reset(){cells=Array.from({length:N*N},function(){return{mine:false,open:false,flag:false,n:0};});done=false;started=Date.now();
   var placed=0;while(placed<MINES){var i=(Math.random()*N*N)|0;if(!cells[i].mine){cells[i].mine=true;placed++;}}
   cells.forEach(function(c,i){var x=i%N,y=(i/N)|0;c.n=neighbors(x,y).filter(function(j){return cells[j].mine;}).length;});draw('💣 8×8, 10 mines. Click to reveal'+(best?' · Best clear '+best+'s':''));}
  function neighbors(x,y){var out=[];for(var dy=-1;dy<=1;dy++)for(var dx=-1;dx<=1;dx++){if(!dx&&!dy)continue;var nx=x+dx,ny=y+dy;if(nx>=0&&ny>=0&&nx<N&&ny<N)out.push(ny*N+nx);}return out;}
  function draw(msg){q(stage,'[data-r=board]').innerHTML=cells.map(function(c,i){return '<button data-i="'+i+'" style="height:38px;border-radius:8px;border:1px solid #334155;background:'+(c.open?'#0f172a':'#334155')+';color:#e2e8f0;font-weight:700;cursor:pointer">'+(c.flag?'🚩':c.open?(c.mine?'💣':(c.n||'')):'')+'</button>';}).join('');
   qa(stage,'[data-i]').forEach(function(btn){btn.onclick=function(){click(+btn.dataset.i);};});if(msg)info(msg);}
  function reveal(i){var c=cells[i];if(c.open||c.flag)return;c.open=true;if(!c.n&&!c.mine)neighbors(i%N,(i/N)|0).forEach(reveal);}
  function click(i){if(done)return;var c=cells[i];
   if(flagMode){c.flag=!c.flag;draw();return;}
   if(c.mine){done=true;cells.forEach(function(x){if(x.mine)x.open=true;});draw('💥 Boom! That was a mine. New field to retry.');tone(140,0.3,'sawtooth');return;}
   reveal(i);var opened=cells.filter(function(x){return x.open;}).length;
   if(opened===N*N-MINES){done=true;var secs=Math.round((Date.now()-started)/1000);if(!best||secs<best){best=secs;save('arcade-mines-best',best);}draw('🏆 Field cleared in '+secs+'s · Best '+best+'s');tone(880,0.2);}
   else draw('💣 Revealed '+opened+' / '+(N*N-MINES)+' safe squares');}
  q(stage,'[data-a=new]').onclick=reset;
  q(stage,'[data-a=flag]').onclick=function(){flagMode=!flagMode;this.textContent='🚩 Flag mode: '+(flagMode?'on':'off');};
  reset();}
 snake();
});

/* 87 Text Adventure Engine */
add('his-087','📜','Text Adventure Engine','Games','Zork-style parser adventure in a built-in mini world, plus an optional AI dungeon master mode.',function(el){
 el.innerHTML='<div class="q-out" data-r=log style="max-height:300px;overflow:auto"></div><div class="q-row"><input class="q-in" data-r=cmd placeholder="go north · take key · look · inventory · use key" style="flex:1;min-width:200px"><button class="q-btn" data-a=go>↵ Do it</button><button class="q-btn" data-a=restart>↺ Restart</button></div><label class="q-label"><input type="checkbox" data-r=ai> 🤖 AI dungeon mode (uses Nexus AI — needs AI configured on the host)</label><div class="q-out" data-r=out>Commands: go &lt;dir&gt; / n s e w · look · take &lt;item&gt; · drop · use &lt;item&gt; · inventory · help</div>';
 var log=q(el,'[data-r=log]'),input=q(el,'[data-r=cmd]'),aiMode=q(el,'[data-r=ai]'),aiHistory=[];
 var ROOMS={dock:{name:'Starlight Dock',desc:'A creaking dock over black water. A brass KEY glints between the planks.',exits:{north:'market',east:'lighthouse'},items:['key']},
  market:{name:'Night Market',desc:'Stalls of glowing fruit. A merchant eyes your pockets. A LANTERN hangs for sale — free to a hero, she says.',exits:{south:'dock',east:'alley'},items:['lantern']},
  alley:{name:'Whisper Alley',desc:'Narrow walls covered in chalk maps. A locked IRON GATE blocks the way north.',exits:{west:'market',north:'vault'},items:[]},
  lighthouse:{name:'Lighthouse Steps',desc:'Spiral steps, gull feathers, and a view of the whole bay. A ROPE coils here.',exits:{west:'dock'},items:['rope']},
  vault:{name:'Sunken Vault',desc:'Gold light spills from an open chest. You found the Starlight Treasure!',exits:{south:'alley'},items:['treasure']}};
 var state;
 function reset(){state={room:'dock',inv:[],gateOpen:false,won:false,rooms:JSON.parse(JSON.stringify(ROOMS))};aiHistory=[];log.innerHTML='';say('📜 <b>The Starlight Treasure</b> — find a way into the vault north of Whisper Alley.');look();}
 function say(html){log.innerHTML+='<div style="margin:6px 0">'+html+'</div>';log.scrollTop=log.scrollHeight;}
 function look(){var r=state.rooms[state.room];say('<b>'+esc(r.name)+'</b><br>'+esc(r.desc)+(r.items.length?'<br>You see: <b>'+esc(r.items.join(', '))+'</b>':'')+'<br>Exits: '+esc(Object.keys(r.exits).join(', ')));}
 function parser(raw){var words=raw.toLowerCase().trim().split(/\s+/),verb=words[0],rest=words.slice(1).join(' ');
  var dirs={n:'north',s:'south',e:'east',w:'west',north:'north',south:'south',east:'east',west:'west'};
  if(verb==='help')return say('Try: go north · take key · use key (at the gate) · inventory · look · drop lantern');
  if(verb==='look'||verb==='l')return look();
  if(verb==='inventory'||verb==='i'||verb==='inv')return say('🎒 You carry: '+(state.inv.length?esc(state.inv.join(', ')):'nothing'));
  if(dirs[verb]||verb==='go'){var d=dirs[verb]||dirs[rest];if(!d)return say('Go where? north, south, east or west.');
   var r=state.rooms[state.room];if(!r.exits[d])return say('You can’t go '+d+' from here.');
   if(state.room==='alley'&&d==='north'&&!state.gateOpen)return say('🔒 The iron gate is locked. Something brass might open it…');
   state.room=r.exits[d];look();
   if(state.room==='vault'&&!state.won){state.won=true;say('🏆 <b>You win!</b> Take the treasure, or restart and speedrun it.');tone(880,0.25);}return;}
  if(verb==='take'||verb==='get'||verb==='grab'){var r2=state.rooms[state.room],i=r2.items.indexOf(rest);
   if(i<0)return say('There is no “'+esc(rest)+'” here.');r2.items.splice(i,1);state.inv.push(rest);return say('Taken: <b>'+esc(rest)+'</b>');}
  if(verb==='drop'){var j=state.inv.indexOf(rest);if(j<0)return say('You don’t carry that.');state.inv.splice(j,1);state.rooms[state.room].items.push(rest);return say('Dropped '+esc(rest)+'.');}
  if(verb==='use'||verb==='unlock'||verb==='open'){
   if(rest.indexOf('key')>-1){if(state.inv.indexOf('key')<0)return say('You need the brass key first (check the dock).');
    if(state.room==='alley'){state.gateOpen=true;return say('🗝️ Click! The iron gate swings open to the north.');}return say('Nothing here needs a key.');}
   if(rest.indexOf('lantern')>-1)return say(state.inv.indexOf('lantern')>-1?'🏮 The lantern flares — chalk arrows in the alley point north.':'You don’t have a lantern. The market had one…');
   if(rest.indexOf('rope')>-1)return say('You tie a heroic knot. It looks great. It changes nothing.');
   return say('Use what? Try “use key” at the gate.');}
  if(verb==='xyzzy')return say('✨ A hollow voice says: “Nice try. The gate still needs a key.”');
  say('I don’t understand “'+esc(raw)+'”. Type <b>help</b>.');}
 function run(){var raw=input.value.trim();if(!raw)return;input.value='';say('<span style="opacity:.7">&gt; '+esc(raw)+'</span>');
  if(aiMode.checked){say('🤖 The dungeon master is thinking…');var slot=log.lastChild;
   aiHistory.push({role:'user',content:raw});
   var msgs=[{role:'system',content:'You are a text-adventure dungeon master running "The Starlight Treasure": a dock, night market, whisper alley with a locked iron gate, lighthouse, and a vault. Track location and inventory consistently. Reply in 2-4 sentences, end with exits. Never break character.'}].concat(aiHistory.slice(-12));
   aiAsk(msgs,function(acc){slot.innerHTML='🤖 '+esc(acc);log.scrollTop=log.scrollHeight;})
    .then(function(acc){aiHistory.push({role:'assistant',content:acc});})
    .catch(function(e){slot.innerHTML='⚠️ AI mode failed: '+esc(e.message)+' — untick AI mode for the built-in parser world.';});
  }else parser(raw);}
 q(el,'[data-a=go]').onclick=run;input.onkeydown=function(e){if(e.key==='Enter')run();};
 q(el,'[data-a=restart]').onclick=reset;reset();
});

/* 88 Multiplayer Live Search Rooms */
add('his-088','👥','Multiplayer Live Search Rooms','Social','Create or join a room code to share chat and search links live with friends.',function(el){
 el.innerHTML='<div class="q-row"><input class="q-in" data-r=name placeholder="Your name" maxlength="24"><input class="q-in" data-r=roomname placeholder="Room name (to create)" maxlength="40"><button class="q-btn" data-a=create>➕ Create room</button></div>'
 +'<div class="q-row"><input class="q-in" data-r=code placeholder="Room code to join" maxlength="12" style="text-transform:uppercase"><button class="q-btn" data-a=join>🚪 Join</button><button class="q-btn" data-a=leave>Leave</button></div>'
 +'<div class="q-out" data-r=out>Rooms are in-memory on the Nexus server: they reset when the free host restarts, and anyone with the code can join — don’t share secrets here.</div>'
 +'<div class="q-out" data-r=log style="max-height:240px;overflow:auto" hidden></div>'
 +'<div class="q-row"><input class="q-in" data-r=msg placeholder="Message…" maxlength="500" style="flex:1;min-width:160px"><button class="q-btn" data-a=send>Send</button></div>'
 +'<div class="q-row"><input class="q-in" data-r=shareq placeholder="Search to share with the room…" style="flex:1;min-width:160px"><button class="q-btn" data-a=share>🔎 Share search</button></div>';
 var code=load('room-code',''),poll=null;
 q(el,'[data-r=name]').value=load('room-name','');
 function name(){var n=q(el,'[data-r=name]').value.trim()||'Guest';save('room-name',n);return n;}
 function fail(e){note(el,'⚠️ '+esc(e.message)+' — if this says 404, the rooms server piece isn’t deployed on this host yet. Everything else in Nexus still works.');}
 function render(d){var log=q(el,'[data-r=log]');log.hidden=false;
  var msgs=(d.messages||[]).map(function(m){return '<div><b>'+esc(m.name||'?')+'</b> <span style="opacity:.6;font-size:12px">'+esc(m.at?new Date(m.at).toLocaleTimeString():'')+'</span><br>'+esc(m.text||'')+'</div>';}).join('');
  var links=(d.links||[]).map(function(l){var u=safeUrl(l.url);return '<div>🔗 <b>'+esc(l.name||'?')+'</b> shared <a href="'+esc(u)+'" rel="noopener">'+esc(l.title||u)+'</a></div>';}).join('');
  log.innerHTML=(msgs||'<i>No messages yet.</i>')+(links?'<hr>'+links:'');log.scrollTop=log.scrollHeight;}
 function refresh(){if(!code)return;fetch('/api/rooms/'+encodeURIComponent(code)).then(function(r){return r.json().then(function(d){if(!r.ok)throw new Error(d.error||('HTTP '+r.status));return d;});})
  .then(function(d){note(el,'👥 In room <b>'+esc(code)+'</b> — share this code. Polling every 3s.');render(d);}).catch(function(e){stopPoll();fail(e);});}
 function startPoll(){stopPoll();refresh();poll=setInterval(function(){if(!alive(el)){stopPoll();return;}refresh();},3000);}
 function stopPoll(){if(poll)clearInterval(poll);poll=null;}
 function post(path,body){return fetch(path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}).then(function(r){return r.json().then(function(d){if(!r.ok)throw new Error(d.error||('HTTP '+r.status));return d;});});}
 q(el,'[data-a=create]').onclick=function(){post('/api/rooms',{name:q(el,'[data-r=roomname]').value.trim()||name()+'’s room'})
  .then(function(d){code=String(d.code||'').toUpperCase();save('room-code',code);q(el,'[data-r=code]').value=code;startPoll();}).catch(fail);};
 q(el,'[data-a=join]').onclick=function(){code=q(el,'[data-r=code]').value.trim().toUpperCase();if(!code)return note(el,'Type a room code first.');save('room-code',code);startPoll();};
 q(el,'[data-a=leave]').onclick=function(){stopPoll();code='';save('room-code','');q(el,'[data-r=log]').hidden=true;note(el,'Left the room.');};
 function sendMsg(){var t=q(el,'[data-r=msg]').value.trim();if(!code)return note(el,'Create or join a room first.');if(!t)return;
  q(el,'[data-r=msg]').value='';post('/api/rooms/'+encodeURIComponent(code)+'/messages',{name:name(),text:t}).then(refresh).catch(fail);}
 q(el,'[data-a=send]').onclick=sendMsg;q(el,'[data-r=msg]').onkeydown=function(e){if(e.key==='Enter')sendMsg();};
 q(el,'[data-a=share]').onclick=function(){var query=q(el,'[data-r=shareq]').value.trim();if(!code)return note(el,'Create or join a room first.');if(!query)return;
  note(el,'🔎 Searching “'+esc(query)+'” to share the top result…');
  apiSearch(query).then(function(list){var top=list[0];if(!top)throw new Error('No results to share.');
   return post('/api/rooms/'+encodeURIComponent(code)+'/links',{name:name(),url:top.url||top.link,title:top.title||query});})
  .then(function(){note(el,'✅ Shared with room '+esc(code)+'.');refresh();}).catch(fail);};
 if(code){q(el,'[data-r=code]').value=code;startPoll();}
});

/* 89 3D Spatial Web Galaxy View */
add('his-089','🌌','3D Spatial Web Galaxy View','Explore','A rotating node-galaxy demo that deep-links into the full Nexus Thought-Map.',function(el){
 el.innerHTML='<div class="q-row"><input class="q-in" data-r=topic placeholder="Topic, e.g. black holes" style="flex:1;min-width:180px"><button class="q-btn" data-a=demo>🌌 Preview galaxy</button><button class="q-btn" data-a=open>🧠 Open Thought-Map</button></div>'
 +'<canvas width="560" height="300" style="width:100%;background:#050816;border-radius:14px"></canvas><div class="q-out" data-r=out>Type a topic: the mini galaxy orbits related ideas here, and “Open Thought-Map” launches the full 4D map at /thoughtmap with your topic.</div>';
 var cv=q(el,'canvas'),ctx=cv.getContext('2d'),nodes=[],angle=0,raf=null,center='Nexus';
 function build(topic){center=topic||'Nexus';var seeds=['history','science','people','future','how it works','debates','examples','news','origins','impact'];
  nodes=seeds.map(function(s,i){return{label:topic?topic+' · '+s:s,r:60+ (i%3)*38,speed:0.15+ (i%4)*0.07,phase:i*(Math.PI*2/seeds.length),tilt:0.35+ (i%3)*0.18,hue:200+i*14};});}
 function draw(){if(!alive(el)){cancelAnimationFrame(raf);return;}angle+=0.008;ctx.fillStyle='#050816';ctx.fillRect(0,0,560,300);
  var cx=280,cy=150;ctx.strokeStyle='rgba(120,160,255,.25)';
  nodes.forEach(function(n){ctx.beginPath();ctx.ellipse(cx,cy,n.r,n.r*n.tilt,0,0,Math.PI*2);ctx.stroke();});
  nodes.forEach(function(n){var a=n.phase+angle*n.speed*4,x=cx+Math.cos(a)*n.r,y=cy+Math.sin(a)*n.r*n.tilt,depth=(Math.sin(a)+1)/2;
   ctx.strokeStyle='rgba(140,180,255,'+(0.15+depth*0.4)+')';ctx.beginPath();ctx.moveTo(cx,cy);ctx.lineTo(x,y);ctx.stroke();
   ctx.fillStyle='hsl('+n.hue+' 85% '+(45+depth*25)+'%)';ctx.beginPath();ctx.arc(x,y,4+depth*5,0,Math.PI*2);ctx.fill();
   ctx.fillStyle='rgba(230,240,255,'+(0.45+depth*0.55)+')';ctx.font=(10+depth*3)+'px sans-serif';ctx.textAlign='center';ctx.fillText(n.label,x,y-12);});
  ctx.fillStyle='#facc15';ctx.beginPath();ctx.arc(cx,cy,11,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#fff';ctx.font='bold 15px sans-serif';ctx.textAlign='center';ctx.fillText(center,cx,cy+30);
  raf=requestAnimationFrame(draw);}
 build('');draw();
 q(el,'[data-a=demo]').onclick=function(){var t=q(el,'[data-r=topic]').value.trim();build(t);note(el,'🌌 Orbiting ideas around <b>'+esc(t||'Nexus')+'</b>. Open the Thought-Map for the real AI-built map.');};
 q(el,'[data-a=open]').onclick=function(){var t=q(el,'[data-r=topic]').value.trim();window.open('/thoughtmap'+(t?'?topic='+encodeURIComponent(t):''),"_self",'noopener');};
});

/* 90 EmulatorJS Ready Hub */
add('his-090','🎮','EmulatorJS Ready Hub','Games','Launch retro emulators in your browser via EmulatorJS — bring your own legally-owned ROM files.',function(el){
 var systems=[['🕹️','Arcade / MAME','Arcade classics'],['🍄','NES','Nintendo Entertainment System'],['⭐','SNES','Super Nintendo'],['👾','Game Boy / GBC','Handheld classics'],['🎲','GBA','Game Boy Advance'],['🦔','Sega Genesis','Mega Drive / Genesis'],['💿','PlayStation','PS1 discs you own'],['🔺','Nintendo 64','N64 cartridges you own']];
 el.innerHTML='<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px">'
  +systems.map(function(s){return '<button class="q-btn" data-sys="'+esc(s[1])+'" style="text-align:left;border-radius:14px">'+s[0]+' <b>'+esc(s[1])+'</b><br><span style="font-weight:400;font-size:13px">'+esc(s[2])+'</span></button>';}).join('')+'</div>'
  +'<div class="q-row"><label class="q-label">Check a ROM file you own (stays on your device, nothing uploads):</label><input class="q-in" type="file" data-r=rom></div>'
  +'<div class="q-out" data-r=out>Honest limits: Nexus does <b>not</b> bundle ROMs or BIOS files and can’t run them itself — these cards open the free <b>EmulatorJS</b> site in a new window, where you load a game file you legally own. EmulatorJS runs entirely in your browser.</div>';
 qa(el,'[data-sys]').forEach(function(b){b.onclick=function(){note(el,'🎮 Opening EmulatorJS for <b>'+esc(b.dataset.sys)+'</b> in a new window — pick that system there and load your own file.');window.open('https://demo.emulatorjs.org/',"_self",'noopener');};});
 q(el,'[data-r=rom]').onchange=function(){var f=this.files[0];if(!f)return;
  note(el,'📁 <b>'+esc(f.name)+'</b> ('+Math.round(f.size/1024)+' KB) is ready on your device. Open EmulatorJS above and select this same file there — Nexus never uploads it.');};
});

/* 91 Gaming Wiki Quick-Lookup */
add('his-091','📖','Gaming Wiki Quick-Lookup','Games','Search Fandom and wiki.gg game wikis instantly, then open the best page.',function(el){
 el.innerHTML='<div class="q-row"><input class="q-in" data-r=q placeholder="e.g. Minecraft creeper, Elden Ring Malenia" style="flex:1;min-width:200px"><select class="q-in" data-r=src><option value="both">Fandom + wiki.gg</option><option value="fandom">Fandom only</option><option value="wikigg">wiki.gg only</option></select><button class="q-btn" data-a=go>🔎 Look up</button></div><div class="q-out" data-r=out>Searches are filtered to gaming wikis (site:fandom.com / site:wiki.gg) through Nexus search.</div>';
 function run(){var query=q(el,'[data-r=q]').value.trim();if(!query)return;var src=q(el,'[data-r=src]').value;
  var filter=src==='fandom'?'site:fandom.com':src==='wikigg'?'site:wiki.gg':'(site:fandom.com OR site:wiki.gg)';
  note(el,'🔎 Searching gaming wikis for “'+esc(query)+'”…');
  apiSearch(query+' '+filter).then(function(list){
   var wiki=list.filter(function(r){return /fandom\.com|wiki\.gg/i.test(r.url||r.link||'');});
   note(el,(wiki.length?resultsHtml(wiki):'No wiki pages in the top results — showing everything Nexus found:<br>'+resultsHtml(list)));})
  .catch(function(e){note(el,'⚠️ '+esc(e.message));});}
 q(el,'[data-a=go]').onclick=run;q(el,'[data-r=q]').onkeydown=function(e){if(e.key==='Enter')run();};
});

/* 92 FPS / Aim Trainer */
add('his-092','🎯','FPS Aim Trainer — 30s','Games','Click targets as fast as you can for 30 seconds: hits, accuracy and reaction time.',function(el){
 el.innerHTML='<div class="q-row"><button class="q-btn" data-a=start>▶ Start 30s</button><span class="q-label" data-r=hud>Best: '+(load('aim-best',0)||'—')+' hits</span></div>'
 +'<canvas width="560" height="300" style="width:100%;background:#0b1220;border-radius:14px;cursor:crosshair"></canvas><div class="q-out" data-r=out>Targets shrink as you hit them. Misses count against accuracy.</div>';
 var cv=q(el,'canvas'),ctx=cv.getContext('2d'),target=null,hits=0,shots=0,reactions=[],endAt=0,timer=null,spawnedAt=0;
 function spawn(){var r=Math.max(14,34-hits);target={x:r+Math.random()*(560-2*r),y:r+Math.random()*(300-2*r),r:r};spawnedAt=Date.now();draw();}
 function draw(){ctx.fillStyle='#0b1220';ctx.fillRect(0,0,560,300);
  if(target){[[1,'#f43f5e'],[0.66,'#fff'],[0.33,'#f43f5e']].forEach(function(ring){ctx.fillStyle=ring[1];ctx.beginPath();ctx.arc(target.x,target.y,target.r*ring[0],0,Math.PI*2);ctx.fill();});}}
 function hud(left){q(el,'[data-r=hud]').textContent='⏱ '+left+'s · Hits '+hits+' · Shots '+shots+' · Accuracy '+(shots?Math.round(hits/shots*100):100)+'%';}
 function finish(){clearInterval(timer);timer=null;target=null;draw();
  var avg=reactions.length?Math.round(reactions.reduce(function(a,b){return a+b;},0)/reactions.length):0;
  var best=load('aim-best',0);if(hits>best){best=hits;save('aim-best',best);}
  note(el,'🏁 <b>'+hits+' hits</b> in 30s · Accuracy '+(shots?Math.round(hits/shots*100):0)+'% · Avg reaction '+avg+'ms · Best '+best+' hits');}
 cv.onclick=function(e){if(!timer||!target)return;var rect=cv.getBoundingClientRect();
  var x=(e.clientX-rect.left)*(560/rect.width),y=(e.clientY-rect.top)*(300/rect.height);shots++;
  if(Math.hypot(x-target.x,y-target.y)<=target.r){hits++;reactions.push(Date.now()-spawnedAt);tone(900,0.05);spawn();}
  else tone(200,0.06,'square',0.05);hud(Math.max(0,Math.ceil((endAt-Date.now())/1000)));};
 q(el,'[data-a=start]').onclick=function(){hits=0;shots=0;reactions=[];endAt=Date.now()+30000;spawn();hud(30);
  note(el,'🎯 Go! Click the targets.');
  clearInterval(timer);timer=setInterval(function(){if(!alive(el)){clearInterval(timer);return;}
   var left=Math.ceil((endAt-Date.now())/1000);hud(Math.max(0,left));if(left<=0)finish();},200);};
 draw();
});

/* 93 Soundboard & Synth Pad */
add('his-093','🎹','Soundboard & Synth Pad','Creative','WebAudio sound effects plus a keyboard-playable synth with waveform choices.',function(el){
 var pads=[['🥁 Kick',90,'sine'],['👏 Clap',1200,'square'],['🔔 Bell',1568,'sine'],['🚀 Laser',1400,'sawtooth'],['🪙 Coin',988,'square'],['💥 Boom',60,'sawtooth'],['🐦 Chirp',2400,'sine'],['🎺 Horn',392,'sawtooth']];
 el.innerHTML='<div class="q-row">'+pads.map(function(p,i){return '<button class="q-btn" data-pad="'+i+'">'+p[0]+'</button>';}).join('')+'</div>'
 +'<div class="q-row"><label class="q-label">Waveform</label><select class="q-in" data-r=wave><option>sine</option><option>triangle</option><option>square</option><option>sawtooth</option></select><span class="q-label">Play keys A W S E D F T G Y H U J K (click here first)</span></div>'
 +'<div data-r=keys style="display:flex;gap:4px" tabindex="0"></div><div class="q-out" data-r=out>All sounds are synthesized live with WebAudio — no audio files, works offline.</div>';
 qa(el,'[data-pad]').forEach(function(b){b.onclick=function(){var p=pads[+b.dataset.pad];
  if(p[0].indexOf('Laser')>-1){try{AC=AC||new (window.AudioContext||window.webkitAudioContext)();var o=AC.createOscillator(),g=AC.createGain();o.type='sawtooth';o.frequency.setValueAtTime(1400,AC.currentTime);o.frequency.exponentialRampToValueAtTime(120,AC.currentTime+0.35);g.gain.value=0.1;o.connect(g);g.connect(AC.destination);o.start();o.stop(AC.currentTime+0.4);}catch(e){}}
  else if(p[0].indexOf('Coin')>-1){tone(988,0.09,'square',0.08);setTimeout(function(){tone(1319,0.25,'square',0.08);},90);}
  else tone(p[1],p[1]<100?0.4:0.22,p[2],0.14);};});
 var notes=[['C',261.6,'a'],['C#',277.2,'w'],['D',293.7,'s'],['D#',311.1,'e'],['E',329.6,'d'],['F',349.2,'f'],['F#',370,'t'],['G',392,'g'],['G#',415.3,'y'],['A',440,'h'],['A#',466.2,'u'],['B',493.9,'j'],['C5',523.3,'k']];
 var keysEl=q(el,'[data-r=keys]');
 keysEl.innerHTML=notes.map(function(n,i){var black=n[0].indexOf('#')>-1;
  return '<button data-note="'+i+'" style="flex:1;height:90px;border-radius:0 0 8px 8px;border:1px solid #334155;background:'+(black?'#111827':'#f8fafc')+';color:'+(black?'#fff':'#111')+';cursor:pointer;font-size:11px">'+n[0]+'<br>'+n[2].toUpperCase()+'</button>';}).join('');
 function play(i){tone(notes[i][1],0.5,q(el,'[data-r=wave]').value,0.14);note(el,'🎵 '+notes[i][0]+' · '+notes[i][1]+' Hz · '+esc(q(el,'[data-r=wave]').value));}
 qa(el,'[data-note]').forEach(function(b){b.onclick=function(){play(+b.dataset.note);};});
 keysEl.onkeydown=function(e){var i=notes.findIndex(function(n){return n[2]===e.key.toLowerCase();});if(i>-1)play(i);};
});

/* 94 Achievement & XP System */
add('his-094','🏆','Achievement & XP System','Profile','Earn XP for opening Quantum features, level up, and unlock badges and theme names.',function(el){
 function state(){return load('xp',{xp:0,opens:{},daily:''});}
 function level(xp){return Math.floor(Math.sqrt(xp/50))+1;}
 function render(msg){var s=state(),lv=level(s.xp),next=Math.pow(lv,2)*50,opened=Object.keys(s.opens).length;
  var themes=[[1,'🌑 Midnight'],[2,'🌊 Ocean'],[3,'🌲 Forest'],[5,'🌅 Sunset'],[8,'👑 Royal Gold'],[12,'🌌 Galaxy']];
  var badges=[[opened>=1,'🌱 First Steps — open 1 feature'],[opened>=10,'🧭 Explorer — open 10 features'],[opened>=35,'🗺️ Cartographer — open 35 features'],[s.xp>=500,'⚡ Power User — 500 XP'],[s.xp>=2000,'🔥 Legend — 2000 XP']];
  note(el,(msg?esc(msg)+'<br>':'')+'<b>Level '+lv+'</b> · '+s.xp+' XP · '+opened+' features opened<br>'
   +'<div style="height:12px;background:#1e293b;border-radius:99px;margin:8px 0"><div style="height:12px;border-radius:99px;background:#facc15;width:'+Math.min(100,Math.round(s.xp/next*100))+'%"></div></div>'
   +'Next level at '+next+' XP<br><b>Badges:</b> '+badges.map(function(b){return (b[0]?'✅ ':'🔒 ')+esc(b[1]);}).join(' · ')
   +'<br><b>Theme names unlocked:</b> '+themes.filter(function(t){return lv>=t[0];}).map(function(t){return esc(t[1]);}).join(', ')
   +'<br><span style="opacity:.75">XP is awarded automatically (+10) the first time each Quantum card is opened, tracked in this browser only.</span>');}
 el.innerHTML='<div class="q-row"><button class="q-btn" data-a=daily>🎁 Claim daily +25 XP</button><button class="q-btn" data-a=refresh>↻ Refresh</button></div><div class="q-out" data-r=out></div>';
 q(el,'[data-a=daily]').onclick=function(){var s=state();
  if(s.daily===today())return render('Already claimed today — come back tomorrow.');
  s.daily=today();s.xp+=25;save('xp',s);tone(880,0.15);render('🎁 Daily +25 XP claimed.');};
 q(el,'[data-a=refresh]').onclick=function(){render();};
 render();
});
/* XP listener: award once per Quantum card opened (installed once). */
if(!window.__nexusHisXp){window.__nexusHisXp=true;
 document.addEventListener('click',function(e){var card=e.target.closest&&e.target.closest('.quantum-card[data-qid]');if(!card)return;
  try{var s=JSON.parse(localStorage.getItem('nexus2-his-xp')||'{"xp":0,"opens":{},"daily":""}');
   if(!s.opens[card.dataset.qid]){s.opens[card.dataset.qid]=Date.now();s.xp+=10;localStorage.setItem('nexus2-his-xp',JSON.stringify(s));}}catch(err){}});}

/* 95 Daily Trivia & Riddle */
add('his-095','🧠','Daily Trivia & Riddle','Games','A new date-seeded question every day from a 60+ question bank, with streaks.',function(el){
 var BANK=[['What planet is known as the Red Planet?','Mars',['Venus','Mars','Jupiter','Mercury']],
 ['How many sides does a hexagon have?','6',['5','6','7','8']],
 ['What is the chemical symbol for gold?','Au',['Ag','Fe','Au','Gd']],
 ['Which ocean is the largest?','Pacific',['Atlantic','Indian','Arctic','Pacific']],
 ['Who painted the Mona Lisa?','Leonardo da Vinci',['Picasso','Van Gogh','Leonardo da Vinci','Rembrandt']],
 ['What is 15% of 200?','30',['20','25','30','35']],
 ['Which gas do plants absorb?','Carbon dioxide',['Oxygen','Nitrogen','Carbon dioxide','Helium']],
 ['How many minutes are in 2.5 hours?','150',['125','140','150','160']],
 ['What is the capital of Japan?','Tokyo',['Kyoto','Osaka','Tokyo','Nagoya']],
 ['Which animal is called man’s best friend?','Dog',['Cat','Horse','Dog','Parrot']],
 ['Riddle: I speak without a mouth and hear without ears. What am I?','An echo',['A shadow','An echo','A mirror','The wind']],
 ['What force keeps us on the ground?','Gravity',['Magnetism','Friction','Gravity','Inertia']],
 ['How many continents are there?','7',['5','6','7','8']],
 ['What is the fastest land animal?','Cheetah',['Lion','Horse','Cheetah','Gazelle']],
 ['Which instrument measures temperature?','Thermometer',['Barometer','Thermometer','Altimeter','Hygrometer']],
 ['What is H2O commonly called?','Water',['Salt','Water','Hydrogen','Oxygen']],
 ['In computing, what does CPU stand for?','Central Processing Unit',['Computer Personal Unit','Central Processing Unit','Central Program Utility','Core Processing Utility']],
 ['Which country built the Great Wall?','China',['Japan','China','Mongolia','Korea']],
 ['How many legs does a spider have?','8',['6','8','10','12']],
 ['What color do you get mixing blue and yellow paint?','Green',['Purple','Green','Orange','Brown']],
 ['Riddle: The more of me you take, the more you leave behind. What am I?','Footsteps',['Time','Footsteps','Photos','Breath']],
 ['What is the largest mammal?','Blue whale',['Elephant','Blue whale','Giraffe','Hippo']],
 ['Which metal is liquid at room temperature?','Mercury',['Iron','Mercury','Copper','Aluminium']],
 ['How many days are in a leap year?','366',['364','365','366','367']],
 ['What do bees produce?','Honey',['Milk','Silk','Honey','Wax only']],
 ['Which shape has three sides?','Triangle',['Square','Triangle','Circle','Pentagon']],
 ['What is the main language of Brazil?','Portuguese',['Spanish','Portuguese','French','Italian']],
 ['Which organ pumps blood?','Heart',['Liver','Brain','Heart','Lung']],
 ['What is 9 × 8?','72',['64','72','81','69']],
 ['Which season follows summer?','Autumn',['Winter','Spring','Autumn','Monsoon']],
 ['Riddle: I’m tall when I’m young and short when I’m old. What am I?','A candle',['A tree','A candle','A shadow','A pencil']],
 ['What is the smallest prime number?','2',['0','1','2','3']],
 ['Which bird cannot fly but swims?','Penguin',['Eagle','Penguin','Owl','Falcon']],
 ['What is the freezing point of water in Celsius?','0°C',['0°C','10°C','32°C','-10°C']],
 ['Who wrote Romeo and Juliet?','William Shakespeare',['Charles Dickens','William Shakespeare','Jane Austen','Mark Twain']],
 ['Which planet is closest to the Sun?','Mercury',['Venus','Earth','Mercury','Mars']],
 ['How many hours are in two days?','48',['24','36','48','72']],
 ['What do caterpillars turn into?','Butterflies',['Bees','Butterflies','Beetles','Moths only']],
 ['Which sense do you use to hear?','Hearing',['Sight','Smell','Hearing','Taste']],
 ['What is the capital of France?','Paris',['London','Paris','Rome','Berlin']],
 ['Riddle: What has keys but can’t open a lock?','A piano',['A map','A piano','A door','A keyboard only']],
 ['Which material do magnets attract?','Iron',['Wood','Plastic','Iron','Glass']],
 ['What is 100 divided by 4?','25',['20','24','25','40']],
 ['Which fruit keeps the doctor away, in the saying?','Apple',['Banana','Apple','Orange','Grape']],
 ['How many wheels does a bicycle have?','2',['1','2','3','4']],
 ['What is the tallest land animal?','Giraffe',['Elephant','Giraffe','Horse','Camel']],
 ['Which device do you use to see distant stars?','Telescope',['Microscope','Telescope','Periscope','Stethoscope']],
 ['What gas do humans need to breathe?','Oxygen',['Carbon dioxide','Oxygen','Nitrogen','Argon']],
 ['In which month is Halloween?','October',['September','October','November','December']],
 ['Riddle: What gets wetter the more it dries?','A towel',['A sponge','A towel','Rain','Ice']],
 ['What is the square root of 81?','9',['7','8','9','11']],
 ['Which country is home to kangaroos?','Australia',['India','Australia','Brazil','Canada']],
 ['What is the main ingredient in guacamole?','Avocado',['Tomato','Avocado','Onion','Pepper']],
 ['How many colors are in a rainbow?','7',['5','6','7','9']],
 ['Which tool is used to measure angles?','Protractor',['Ruler','Protractor','Compass','Scale']],
 ['What do you call a baby frog?','Tadpole',['Froglet only','Tadpole','Pup','Cub']],
 ['Which star is closest to Earth?','The Sun',['Proxima Centauri','The Sun','Sirius','Polaris']],
 ['What is 7 + 8 × 2?','23',['30','23','26','15']],
 ['Riddle: I have cities but no houses, forests but no trees, rivers without water. What am I?','A map',['A dream','A map','A book','A globe only']],
 ['Which vitamin does sunlight help your body make?','Vitamin D',['Vitamin A','Vitamin C','Vitamin D','Vitamin B12']],
 ['What is the largest desert in the world?','Antarctic desert',['Sahara','Antarctic desert','Gobi','Arabian']],
 ['How many strings does a standard guitar have?','6',['4','5','6','7']],
 ['Which continent is Egypt in?','Africa',['Asia','Africa','Europe','South America']],
 ['What is the past tense of “run”?','Ran',['Runned','Ran','Running','Runs']]];
 var dayNum=Math.floor(Date.now()/864e5),idx=dayNum%BANK.length,item=BANK[idx];
 var st=load('trivia',{last:'',streak:0,correct:0,total:0,answeredDay:''});
 el.innerHTML='<div class="q-label">📅 Daily question · 🔥 streak '+st.streak+' · Score '+st.correct+'/'+st.total+'</div>'
  +'<div class="q-out"><b>'+esc(item[0])+'</b></div><div class="q-row">'
  +item[2].map(function(o){return '<button class="q-btn" data-opt="'+esc(o)+'">'+esc(o)+'</button>';}).join('')
  +'</div><div class="q-row"><button class="q-btn" data-a=extra>🎲 Practice question (doesn’t affect streak)</button></div><div class="q-out" data-r=out>'+(st.answeredDay===today()?'You already answered today’s question — practice mode is open.':'Pick an answer. One scored try per day.')+'</div>';
 function answer(opt,isDaily,correct){var right=opt===correct;
  if(isDaily){if(st.answeredDay===today())return note(el,'Already answered today. Answer was <b>'+esc(correct)+'</b>.');
   st.answeredDay=today();st.total++;
   if(right){st.correct++;st.streak=(st.last===new Date(Date.now()-864e5).toISOString().slice(0,10))?st.streak+1:1;}
   else st.streak=0;
   st.last=today();save('trivia',st);}
  note(el,(right?'✅ Correct!':'❌ Not quite — the answer is <b>'+esc(correct)+'</b>.')+(isDaily?' 🔥 Streak '+st.streak+' · Score '+st.correct+'/'+st.total:''));tone(right?880:220,0.15);}
 qa(el,'[data-opt]').forEach(function(b){b.onclick=function(){answer(b.dataset.opt,true,item[1]);};});
 q(el,'[data-a=extra]').onclick=function(){var p=BANK[(Math.random()*BANK.length)|0];
  note(el,'🎲 <b>'+esc(p[0])+'</b><br>'+p[2].map(function(o){return '<button class="q-btn" data-practice="'+esc(o)+'">'+esc(o)+'</button>';}).join(' '));
  qa(el,'[data-practice]').forEach(function(b){b.onclick=function(){answer(b.dataset.practice,false,p[1]);};});};
});

/* 96 Easter Egg Commands */
add('his-096','🥚','Easter Egg Commands','Fun','Barrel roll, matrix rain and gravity — reversible page tricks, also try typing them in Nexus search.',function(el){
 el.innerHTML='<div class="q-row"><button class="q-btn" data-a=roll>🌀 Do a barrel roll</button><button class="q-btn" data-a=matrix>💚 Matrix rain</button><button class="q-btn" data-a=gravity>🍎 Gravity drop</button><button class="q-btn" data-a=stop>⏹ Stop / undo all</button></div>'
 +'<div class="q-out" data-r=out>Try these in the Nexus search box too: <b>do a barrel roll</b> · <b>matrix</b> · <b>gravity</b> — if the search box doesn’t know them yet, these buttons always work. Everything here reverses itself.</div>';
 var saved=[];
 function stopAll(){var m=document.getElementById('nexus-his-matrix');if(m)m.remove();
  document.body.style.transition='';document.body.style.transform='';
  saved.forEach(function(s){s.el.style.transform=s.transform;s.el.style.transition=s.transition;});saved=[];
  note(el,'⏹ All tricks undone. Page restored.');}
 q(el,'[data-a=roll]').onclick=function(){document.body.style.transition='transform 1.2s ease';document.body.style.transform='rotate(360deg)';
  setTimeout(function(){document.body.style.transition='';document.body.style.transform='';},1300);note(el,'🌀 Barrel roll! (It spins back automatically.)');};
 q(el,'[data-a=matrix]').onclick=function(){stopAll();
  var cv=document.createElement('canvas');cv.id='nexus-his-matrix';cv.width=innerWidth;cv.height=innerHeight;
  cv.style.cssText='position:fixed;inset:0;z-index:99999;pointer-events:none;background:rgba(0,0,0,.82)';
  document.body.appendChild(cv);var ctx=cv.getContext('2d'),cols=Math.floor(cv.width/16),drops=Array(cols).fill(0);
  var iv=setInterval(function(){if(!document.body.contains(cv)){clearInterval(iv);return;}
   ctx.fillStyle='rgba(0,0,0,.08)';ctx.fillRect(0,0,cv.width,cv.height);ctx.fillStyle='#22ff88';ctx.font='16px monospace';
   drops.forEach(function(y,i){ctx.fillText('アイウエオカキクケコ01'[((Math.random()*14)|0)],i*16,y*16);
    drops[i]=(y*16>cv.height&&Math.random()>0.975)?0:y+1;});},50);
  setTimeout(function(){cv.remove();},8000);note(el,'💚 Matrix rain for 8 seconds — or press Stop.');};
 q(el,'[data-a=gravity]').onclick=function(){stopAll();
  var els=Array.prototype.slice.call(document.querySelectorAll('section, .quantum-card, h1, h2')).slice(0,40);
  els.forEach(function(node,i){saved.push({el:node,transform:node.style.transform,transition:node.style.transition});
   node.style.transition='transform '+(0.7+Math.random()*0.6)+'s cubic-bezier(.5,0,1,1) '+(i*30)+'ms';
   node.style.transform='translateY('+(120+Math.random()*260)+'px) rotate('+(Math.random()*14-7)+'deg)';});
  setTimeout(stopAll,3500);note(el,'🍎 Gravity! Everything drops, then floats back in a few seconds.');};
 q(el,'[data-a=stop]').onclick=stopAll;
});

/* 97 Speed-Typing Test 60s */
add('his-097','⌨️','Speed-Typing Test — 60s','Learn','60-second WPM test with accuracy and a live WPM-over-time graph.',function(el){
 var TEXTS=['the quick brown fox jumps over the lazy dog while the sun rises over the quiet hills and the river runs cold and clear through the valley below the old stone bridge',
 'typing well is a quiet superpower practice a little every day and your fingers will learn the map of the keyboard without your eyes ever leaving the screen',
 'search is a conversation with the whole web ask a sharp question read the best answers and follow the links that earn your trust one click at a time'];
 el.innerHTML='<div class="q-out" data-r=target style="font-size:18px;line-height:1.7"></div>'
 +'<textarea class="q-in" data-r=input rows="3" placeholder="Start typing here — the 60s clock starts on your first keystroke…" autocomplete="off" autocapitalize="off"></textarea>'
 +'<div class="q-row"><button class="q-btn" data-a=new>↺ New text</button><span class="q-label" data-r=hud>Best: '+(load('typing-best',0)||'—')+' WPM</span></div>'
 +'<canvas width="560" height="120" style="width:100%;background:#0b1220;border-radius:12px"></canvas><div class="q-out" data-r=out>Net WPM counts only correct characters. The graph plots your WPM every second.</div>';
 var target='',started=0,samples=[],timer=null,done=false;
 var input=q(el,'[data-r=input]'),cv=q(el,'canvas'),ctx=cv.getContext('2d');
 function paint(){var v=input.value;
  q(el,'[data-r=target]').innerHTML=target.split('').map(function(ch,i){
   var color=i>=v.length?'inherit':(v[i]===ch?'#4ade80':'#f87171');
   return '<span style="color:'+color+'">'+esc(ch)+'</span>';}).join('');}
 function stats(){var v=input.value,correct=0;for(var i=0;i<v.length;i++)if(v[i]===target[i])correct++;
  var mins=Math.max((Date.now()-started)/60000,1/600);
  return{wpm:Math.round((correct/5)/mins),acc:v.length?Math.round(correct/v.length*100):100,correct:correct};}
 function graph(){ctx.fillStyle='#0b1220';ctx.fillRect(0,0,560,120);if(samples.length<2)return;
  var max=Math.max.apply(null,samples.concat([40]));
  ctx.strokeStyle='#38bdf8';ctx.lineWidth=2;ctx.beginPath();
  samples.forEach(function(w,i){var x=i/(59)*540+10,y=110-(w/max)*95;i?ctx.lineTo(x,y):ctx.moveTo(x,y);});ctx.stroke();
  ctx.fillStyle='#e2e8f0';ctx.font='12px sans-serif';ctx.fillText('WPM over time (peak scale '+max+')',10,16);}
 function finish(reason){if(done)return;done=true;clearInterval(timer);input.disabled=true;
  var s=stats(),best=load('typing-best',0);if(s.wpm>best){best=s.wpm;save('typing-best',best);}
  note(el,'🏁 '+esc(reason)+' <b>'+s.wpm+' WPM</b> · Accuracy '+s.acc+'% · '+s.correct+' correct chars · Best '+best+' WPM');}
 function reset(){target=TEXTS[(Math.random()*TEXTS.length)|0];started=0;samples=[];done=false;
  input.value='';input.disabled=false;clearInterval(timer);paint();graph();
  q(el,'[data-r=hud]').textContent='Best: '+(load('typing-best',0)||'—')+' WPM';input.focus();}
 input.addEventListener('input',function(){paint();
  if(!started&&input.value){started=Date.now();
   timer=setInterval(function(){if(!alive(el)){clearInterval(timer);return;}
    var left=60-Math.floor((Date.now()-started)/1000),s=stats();samples.push(s.wpm);graph();
    q(el,'[data-r=hud]').textContent='⏱ '+Math.max(0,left)+'s · '+s.wpm+' WPM · '+s.acc+'% accuracy';
    if(left<=0)finish('Time!');},1000);}
  if(input.value.length>=target.length)finish('Finished the text early!');});
 q(el,'[data-a=new]').onclick=reset;reset();
});

/* 98 Pixel Art Sprite Editor */
add('his-098','👾','Pixel Art Sprite Editor 16×16','Creative','Paint a 16×16 sprite with palette, fill and eraser — download a scaled PNG.',function(el){
 var palette=['#000000','#ffffff','#ef4444','#f97316','#facc15','#22c55e','#06b6d4','#3b82f6','#8b5cf6','#ec4899','#92400e','#64748b'];
 el.innerHTML='<div class="q-row">'+palette.map(function(c){return '<button data-color="'+c+'" title="'+c+'" style="width:30px;height:30px;border-radius:8px;border:2px solid #334155;background:'+c+';cursor:pointer"></button>';}).join('')
 +'<input type="color" class="q-in" data-r=custom value="#22c55e" style="width:52px;padding:2px"></div>'
 +'<div class="q-row"><button class="q-btn" data-a=fill>🪣 Fill background</button><button class="q-btn" data-a=clear>🧹 Clear</button><button class="q-btn" data-a=download>⬇ Download PNG (512×512)</button></div>'
 +'<div data-r=grid style="display:grid;grid-template-columns:repeat(16,24px);gap:1px;touch-action:none"></div><div class="q-out" data-r=out>Click or drag to paint. Your sprite auto-saves in this browser.</div>';
 var color='#22c55e',grid=load('pixel',Array(256).fill('#ffffff')),painting=false;
 if(!Array.isArray(grid)||grid.length!==256)grid=Array(256).fill('#ffffff');
 function draw(){q(el,'[data-r=grid]').innerHTML=grid.map(function(c,i){return '<div data-i="'+i+'" style="width:24px;height:24px;background:'+esc(c)+';border:1px solid rgba(128,128,128,.25);cursor:crosshair"></div>';}).join('');
  qa(el,'[data-i]').forEach(function(cell){cell.onpointerdown=function(e){e.preventDefault();painting=true;paint(+cell.dataset.i);};
   cell.onpointerenter=function(){if(painting)paint(+cell.dataset.i);};});}
 function paint(i){grid[i]=color;save('pixel',grid);var cell=q(el,'[data-i="'+i+'"]');if(cell)cell.style.background=color;}
 document.addEventListener('pointerup',function(){painting=false;});
 qa(el,'[data-color]').forEach(function(b){b.onclick=function(){color=b.dataset.color;q(el,'[data-r=custom]').value=color;note(el,'🎨 Color '+esc(color));};});
 q(el,'[data-r=custom]').oninput=function(){color=this.value;};
 q(el,'[data-a=fill]').onclick=function(){grid=grid.map(function(){return color;});save('pixel',grid);draw();};
 q(el,'[data-a=clear]').onclick=function(){grid=Array(256).fill('#ffffff');save('pixel',grid);draw();};
 q(el,'[data-a=download]').onclick=function(){var cv=document.createElement('canvas');cv.width=cv.height=512;var ctx=cv.getContext('2d');
  grid.forEach(function(c,i){ctx.fillStyle=c;ctx.fillRect((i%16)*32,((i/16)|0)*32,32,32);});
  var a=document.createElement('a');a.href=cv.toDataURL('image/png');a.download='nexus-sprite.png';a.click();
  note(el,'⬇ Sprite downloaded as a 512×512 PNG (each pixel scaled ×32, crisp edges).');};
 draw();
});

/* 99 Chess & Checkers vs Bot */
add('his-099','♟️','Chess & Checkers vs Bot','Games','Full checkers vs a bot, plus simple chess (legal moves, captures, promotion) vs a greedy bot.',function(el){
 el.innerHTML='<div class="q-row"><button class="q-btn" data-a=checkers>🔴 Checkers vs bot</button><button class="q-btn" data-a=chess>♟️ Chess vs bot</button></div><div data-r=stage></div><div class="q-out" data-r=out>Pick a game. You play the light pieces at the bottom.</div>';
 var stage=q(el,'[data-r=stage]');
 function boardHtml(cells,cols,size){return '<div style="display:grid;grid-template-columns:repeat('+cols+','+size+'px);gap:0;border-radius:10px;overflow:hidden;width:fit-content">'+cells+'</div>';}
 /* ---- Checkers ---- */
 function checkers(){var b,sel=-1,over=false;
  function reset(){b=Array(64).fill(0);over=false;sel=-1;
   for(var y=0;y<8;y++)for(var x=0;x<8;x++){if((x+y)%2===1){if(y<3)b[y*8+x]=2;if(y>4)b[y*8+x]=1;}}draw('🔴 Your move — click a red piece, then a highlighted square. Captures are forced; multi-jumps continue.');}
  function movesFor(i,board){var p=board[i];if(!p)return[];var x=i%8,y=(i/8)|0,side=p===1||p===3?1:2,king=p>=3,out=[];
   var dirs=king?[[-1,-1],[1,-1],[-1,1],[1,1]]:(side===1?[[-1,-1],[1,-1]]:[[-1,1],[1,1]]);
   dirs.forEach(function(d){var nx=x+d[0],ny=y+d[1];
    if(nx<0||nx>7||ny<0||ny>7)return;var j=ny*8+nx;
    if(!board[j])out.push({to:j,cap:-1});
    else{var q2=board[j],qs=q2===1||q2===3?1:2;
     if(qs!==side){var lx=x+2*d[0],ly=y+2*d[1];if(lx>=0&&lx<8&&ly>=0&&ly<8&&!board[ly*8+lx])out.push({to:ly*8+lx,cap:j});}}});
   return out;}
  function allMoves(side,board){var caps=[],plain=[];
   board.forEach(function(p,i){if(!p)return;var s=p===1||p===3?1:2;if(s!==side)return;
    movesFor(i,board).forEach(function(m){(m.cap>-1?caps:plain).push({from:i,to:m.to,cap:m.cap});});});
   return caps.length?caps:plain;}
  function apply(board,m){var nb=board.slice();nb[m.to]=nb[m.from];nb[m.from]=0;if(m.cap>-1)nb[m.cap]=0;
   var y=(m.to/8)|0;if(nb[m.to]===1&&y===0)nb[m.to]=3;if(nb[m.to]===2&&y===7)nb[m.to]=4;return nb;}
  function draw(msg){var legal=sel>-1?allMoves(1,b).filter(function(m){return m.from===sel;}):[];
   var cells=b.map(function(p,i){var x=i%8,y=(i/8)|0,dark=(x+y)%2===1;
    var hl=legal.some(function(m){return m.to===i;});
    var piece=p===1?'🔴':p===3?'👑':p===2?'⚫':p===4?'♚':'';
    return '<button data-i="'+i+'" style="width:44px;height:44px;border:none;font-size:24px;cursor:pointer;background:'+(hl?'#facc15':dark?'#7c4a2d':'#e8cfa8')+';outline:'+(i===sel?'3px solid #38bdf8':'none')+'">'+piece+'</button>';}).join('');
   stage.innerHTML=boardHtml(cells,8,44);
   qa(stage,'[data-i]').forEach(function(btn){btn.onclick=function(){click(+btn.dataset.i);};});
   if(msg)note(el,msg);}
  function endCheck(){var reds=b.filter(function(p){return p===1||p===3;}).length,blacks=b.filter(function(p){return p===2||p===4;}).length;
   if(!blacks||!allMoves(2,b).length){over=true;draw('🏆 You win checkers!');return true;}
   if(!reds||!allMoves(1,b).length){over=true;draw('🤖 Bot wins checkers. Rematch?');return true;}return false;}
  function bot(){if(endCheck())return;var ms=allMoves(2,b);
   ms.sort(function(a,c){return (c.cap>-1)-(a.cap>-1);});
   var m=ms[(Math.random()*Math.min(ms.length,ms[0].cap>-1?ms.filter(function(x){return x.cap>-1;}).length:ms.length))|0];
   b=apply(b,m);
   if(m.cap>-1){var again=movesFor(m.to,b).filter(function(x){return x.cap>-1;});
    if(again.length&&!endCheck()){setTimeout(function(){b=apply(b,{from:m.to,to:again[0].to,cap:again[0].cap});draw('🤖 Bot multi-jumped. Your move.');endCheck();},450);draw('🤖 Bot captured…');return;}}
   draw('🤖 Bot moved. Your move.');endCheck();}
  function click(i){if(over)return;var p=b[i];
   if(sel>-1){var m=allMoves(1,b).filter(function(x){return x.from===sel&&x.to===i;})[0];
    if(m){b=apply(b,m);var wasCap=m.cap>-1;sel=-1;
     if(wasCap){var again=movesFor(i,b).filter(function(x){return x.cap>-1;});
      if(again.length){sel=i;draw('🔥 Multi-jump! Capture again with the same piece.');return;}}
     draw('…');if(!endCheck())setTimeout(bot,400);return;}}
   if(p===1||p===3){sel=i;draw('Selected. '+(allMoves(1,b).some(function(m){return m.cap>-1;})?'A capture is available — you must take it.':'Pick a highlighted square.'));}
   else{sel=-1;draw('Click one of your red pieces.');}}
  reset();}
 /* ---- Chess (legal-move-lite) ---- */
 function chess(){var GLYPH={K:'♔',Q:'♕',R:'♖',B:'♗',N:'♘',P:'♙',k:'♚',q:'♛',r:'♜',b:'♝',n:'♞',p:'♟'};
  var VAL={p:1,n:3,b:3,r:5,q:9,k:100},b,sel=-1,over=false;
  function reset(){b=('rnbqkbnr'+'pppppppp'+'........'+'........'+'........'+'........'+'PPPPPPPP'+'RNBQKBNR').split('');sel=-1;over=false;
   draw('♟️ Your move (white). Honest limits: no castling, no en passant, and check/checkmate is announced but not enforced — capture the king to win.');}
  function isWhite(p){return p&&p===p.toUpperCase();}
  function movesFor(i,board){var p=board[i];if(!p||p==='.')return[];var x=i%8,y=(i/8)|0,white=isWhite(p),out=[];
   function add(nx,ny){if(nx<0||nx>7||ny<0||ny>7)return false;var j=ny*8+nx,t=board[j];
    if(t==='.'){out.push(j);return true;}if(isWhite(t)!==white)out.push(j);return false;}
   var kind=p.toLowerCase();
   if(kind==='p'){var dir=white?-1:1,start=white?6:1;
    var one=(y+dir)*8+x;if(y+dir>=0&&y+dir<8&&board[one]==='.')out.push(one);
    var two=(y+2*dir)*8+x;if(y===start&&board[one]==='.'&&board[two]==='.')out.push(two);
    [-1,1].forEach(function(dx){var nx=x+dx,ny=y+dir;if(nx<0||nx>7||ny<0||ny>7)return;var t=board[ny*8+nx];
     if(t!=='.'&&isWhite(t)!==white)out.push(ny*8+nx);});}
   else if(kind==='n'){[[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]].forEach(function(d){add(x+d[0],y+d[1]);});}
   else if(kind==='k'){for(var dy=-1;dy<=1;dy++)for(var dx=-1;dx<=1;dx++)if(dx||dy)add(x+dx,y+dy);}
   else{var dirs=kind==='b'?[[-1,-1],[1,-1],[-1,1],[1,1]]:kind==='r'?[[-1,0],[1,0],[0,-1],[0,1]]:[[-1,-1],[1,-1],[-1,1],[1,1],[-1,0],[1,0],[0,-1],[0,1]];
    dirs.forEach(function(d){var nx=x,ny=y;while(true){nx+=d[0];ny+=d[1];if(!add(nx,ny))break;}});}
   return out;}
  function apply(board,from,to){var nb=board.slice();var p=nb[from];nb[to]=p;nb[from]='.';
   var y=(to/8)|0;if(p==='P'&&y===0)nb[to]='Q';if(p==='p'&&y===7)nb[to]='q';return nb;}
  function draw(msg){var legal=sel>-1?movesFor(sel,b):[];
   var cells=b.map(function(p,i){var x=i%8,y=(i/8)|0,dark=(x+y)%2===1;
    return '<button data-i="'+i+'" style="width:44px;height:44px;border:none;font-size:28px;cursor:pointer;color:'+(isWhite(p)?'#fff':'#111')+';text-shadow:0 1px 2px rgba(0,0,0,.6);background:'+(legal.indexOf(i)>-1?'#facc15':dark?'#769656':'#eeeed2')+';outline:'+(i===sel?'3px solid #38bdf8':'none')+'">'+(p==='.'?'':GLYPH[p])+'</button>';}).join('');
   stage.innerHTML=boardHtml(cells,8,44)+'<div class="q-row"><button class="q-btn" data-a=reset>↺ New chess game</button></div>';
   qa(stage,'[data-i]').forEach(function(btn){btn.onclick=function(){click(+btn.dataset.i);};});
   q(stage,'[data-a=reset]').onclick=reset;if(msg)note(el,msg);}
  function bot(){var options=[];
   b.forEach(function(p,i){if(p==='.'||isWhite(p))return;movesFor(i,b).forEach(function(to){
    var score=(b[to]==='.'?0:VAL[b[to].toLowerCase()]*10)+Math.random()*2;
    if(p==='p'&&(to/8|0)===7)score+=80;options.push({from:i,to:to,score:score});});});
   if(!options.length){over=true;draw('🏆 Bot has no moves — you win!');return;}
   options.sort(function(a,c){return c.score-a.score;});
   var m=options[0],captured=b[m.to];b=apply(b,m.from,m.to);
   if(captured==='K'){over=true;draw('🤖 Bot captured your king. Rematch?');return;}
   draw('🤖 Bot moved'+(captured!=='.'?' and captured your '+GLYPH[captured]:'')+'. Your move.');}
  function click(i){if(over)return;var p=b[i];
   if(sel>-1&&movesFor(sel,b).indexOf(i)>-1){var captured=b[i];b=apply(b,sel,i);sel=-1;
    if(captured==='k'){over=true;draw('🏆 You captured the black king — you win!');return;}
    draw('…');setTimeout(bot,400);return;}
   if(p!=='.'&&isWhite(p)){sel=i;draw('Selected '+GLYPH[p]+' — pick a highlighted square.');}
   else{sel=-1;draw('Click one of your white pieces.');}}
  reset();}
 q(el,'[data-a=checkers]').onclick=checkers;q(el,'[data-a=chess]').onclick=chess;checkers();
});

/* 100 Web-Proxy / Safe Frame Reader */
add('his-100','🛡️','Safe Frame Reader','Browse','View a page in a sandboxed frame, or read Nexus search snippets about it.',function(el){
 el.innerHTML='<div class="q-row"><input class="q-in" data-r=url placeholder="https://example.com" style="flex:1;min-width:200px"><button class="q-btn" data-a=frame>🖼️ Frame it</button><button class="q-btn" data-a=reader>📄 Reader snippets</button><button class="q-btn" data-a=open>↗ Open in new window</button></div>'
 +'<div data-r=stage></div><div class="q-out" data-r=out>Honest limits: this is <b>not</b> a proxy — Nexus never fetches arbitrary sites for you. The frame is sandboxed (no scripts from the framed page run with Nexus privileges), and many sites (Google, YouTube, banks…) refuse framing entirely and will show blank. Reader mode shows Nexus search snippets about the URL instead.</div>';
 function url(){return safeUrl(q(el,'[data-r=url]').value);}
 q(el,'[data-a=frame]').onclick=function(){var u=url();if(!u)return note(el,'Enter a valid URL first.');
  q(el,'[data-r=stage]').innerHTML='<iframe sandbox="allow-forms allow-popups" referrerpolicy="no-referrer" src="'+esc(u)+'" style="width:100%;height:420px;border:1px solid #334155;border-radius:12px;background:#fff"></iframe>';
  note(el,'🖼️ Framing <b>'+esc(u)+'</b> sandboxed. Blank? That site blocks framing — use “Open in new window” or Reader snippets.');};
 q(el,'[data-a=reader]').onclick=function(){var u=url();if(!u)return note(el,'Enter a valid URL first.');
  note(el,'📄 Fetching Nexus search snippets about '+esc(u)+'…');
  apiSearch(u).then(function(list){note(el,'<b>Reader snippets for '+esc(u)+'</b><br>'+resultsHtml(list));})
   .catch(function(e){note(el,'⚠️ '+esc(e.message));});};
 q(el,'[data-a=open]').onclick=function(){var u=url();if(u)window.open(u,"_self",'noopener');};
});

/* 101 Community Hub Directory */
add('his-101','🏘️','Community Hub Directory','Explore','Indie games, tools and communities worth visiting — add your own cards.',function(el){
 var BUILTIN=[['itch.io','https://itch.io','Indie games from thousands of small creators — many free.'],
 ['Newgrounds','https://www.newgrounds.com','Classic home of indie games, animation and music.'],
 ['Cool Math Games','https://www.coolmathgames.com','Brain games that sneaked into every school computer lab.'],
 ['Kongregate','https://www.kongregate.com','Browser games and achievements since 2006.'],
 ['Hacker News','https://news.ycombinator.com','Tech news and discussion, famously minimal.'],
 ['Product Hunt','https://www.producthunt.com','New apps and tools launched daily.'],
 ['itch.io game jams','https://itch.io/jams','Make a game in a weekend with strangers.'],
 ['OpenGameArt','https://opengameart.org','Free game art, music and sound effects.'],
 ['Scratch','https://scratch.mit.edu','Make games and animations with blocks — great first code.'],
 ['Internet Archive','https://archive.org','Free books, music, software and the Wayback Machine.']];
 el.innerHTML='<div data-r=cards style="display:grid;grid-template-columns:repeat(auto-fill,minmax(190px,1fr));gap:8px"></div>'
 +'<div class="q-row"><input class="q-in" data-r=name placeholder="Site name"><input class="q-in" data-r=url placeholder="https://…" style="flex:1;min-width:160px"><input class="q-in" data-r=desc placeholder="Why it’s good" style="flex:1;min-width:140px"><button class="q-btn" data-a=add>➕ Add card</button></div>'
 +'<div class="q-out" data-r=out>Cards open in a new window. Your added cards are saved in this browser only.</div>';
 function render(){var mine=load('community',[]);
  q(el,'[data-r=cards]').innerHTML=BUILTIN.concat(mine).map(function(c,i){
   return '<div class="q-out" style="margin:0"><b>'+esc(c[0])+'</b><br><span style="font-size:14px">'+esc(c[2])+'</span><br><a href="'+esc(safeUrl(c[1]))+'" rel="noopener">Visit ↗</a>'
    +(i>=BUILTIN.length?' · <button class="q-btn" data-del="'+(i-BUILTIN.length)+'" style="padding:2px 10px">Remove</button>':'')+'</div>';}).join('');
  qa(el,'[data-del]').forEach(function(b){b.onclick=function(){var m=load('community',[]);m.splice(+b.dataset.del,1);save('community',m);render();};});}
 q(el,'[data-a=add]').onclick=function(){var name=q(el,'[data-r=name]').value.trim(),u=safeUrl(q(el,'[data-r=url]').value),d=q(el,'[data-r=desc]').value.trim();
  if(!name||!u)return note(el,'Give your card a name and a valid URL.');
  var mine=load('community',[]);mine.push([name,u,d||'Added by you']);save('community',mine);render();note(el,'✅ Added <b>'+esc(name)+'</b> to your directory.');};
 render();
});

/* 102 Live Radio / Lo-Fi Stream Player */
add('his-102','📻','Live Radio & Lo-Fi Player','Media','Free SomaFM internet radio — click to play, nothing autoplays.',function(el){
 var STATIONS=[['🌊 Groove Salad','Ambient beats','https://ice1.somafm.com/groovesalad-128-mp3'],
 ['🎧 Drone Zone','Deep ambient space','https://ice1.somafm.com/dronezone-128-mp3'],
 ['🌙 Lush','Mellow female vocals','https://ice1.somafm.com/lush-128-mp3'],
 ['🎷 Sonic Universe','Nu-jazz & avant-garde','https://ice1.somafm.com/sonicuniverse-128-mp3'],
 ['🕹️ DEF CON Radio','Hacker-conference beats','https://ice1.somafm.com/defcon-128-mp3'],
 ['🎸 Left Coast 70s','Mellow 70s rock','https://ice1.somafm.com/seventies-128-mp3'],
 ['🌴 Fluid','Instrumental hip-hop & soul','https://ice1.somafm.com/fluid-128-mp3'],
 ['🚀 Mission Control','NASA comms + ambient','https://ice1.somafm.com/missioncontrol-128-mp3']];
 el.innerHTML='<div class="q-row">'+STATIONS.map(function(s,i){return '<button class="q-btn" data-st="'+i+'">'+s[0]+'</button>';}).join('')+'</div>'
 +'<div class="q-row"><button class="q-btn" data-a=stop>⏹ Stop</button><label class="q-label">Volume</label><input type="range" class="q-in" data-r=vol min="0" max="100" value="70"></div>'
 +'<audio data-r=audio preload="none"></audio><div class="q-out" data-r=out>Free listener-supported streams from SomaFM. Click a station to play — if a stream is blocked by your network or browser, try another station.</div>';
 var audio=q(el,'[data-r=audio]');audio.volume=0.7;
 qa(el,'[data-st]').forEach(function(b){b.onclick=function(){var s=STATIONS[+b.dataset.st];
  audio.src=s[2];note(el,'📻 Tuning in to <b>'+esc(s[0])+'</b> — '+esc(s[1])+'…');
  var playPromise=audio.play();(playPromise&&playPromise.then?playPromise:Promise.resolve()).then(function(){note(el,'▶️ Now playing <b>'+esc(s[0])+'</b> ('+esc(s[1])+') via SomaFM.');})
   .catch(function(e){note(el,'⚠️ Stream blocked or unavailable ('+esc(e.message)+'). Try another station — some networks block radio streams.');});};});
 q(el,'[data-a=stop]').onclick=function(){audio.pause();audio.removeAttribute('src');audio.load();note(el,'⏹ Stopped.');};
 q(el,'[data-r=vol]').oninput=function(){audio.volume=this.value/100;};
 audio.onerror=function(){if(audio.src)note(el,'⚠️ That stream failed to load. Try another station.');};
});

/* 103 Custom App Dock */
add('his-103','🚀','Custom App Dock','Customize','A Mac-style bottom dock with magnification — pin your favourite Nexus apps.',function(el){
 var APPS=[['search','🔎','Search','/#search'],['ai','🤖','AI','/#ai'],['media','🎬','Media','/#media'],['quantum','⚛️','Quantum','/#quantum'],
 ['thoughtmap','🧠','Thought-Map','/thoughtmap'],['agent','🕵️','Agent','/agent'],['memory','💭','Memory','/memory'],['api','🔑','API','/developers'],
 ['tools','🧰','Tools','/tools'],['game','🎮','Game','/game']];
 el.innerHTML='<div class="q-row">'+APPS.map(function(a){return '<button class="q-btn" data-pin="'+a[0]+'">'+a[1]+' '+a[2]+'</button>';}).join('')+'</div>'
 +'<div class="q-row"><button class="q-btn" data-a=toggle>👁️ Show / hide dock</button><button class="q-btn" data-a=reset>↺ Reset pins</button></div>'
 +'<div class="q-out" data-r=out>Click an app above to pin or unpin it. The dock floats at the bottom of the page with Mac-style magnification on hover, and your pins persist in this browser.</div>';
 function pins(){return load('dock',['search','ai','quantum','thoughtmap','tools']);}
 function renderDock(){var old=document.getElementById('nexus-his-dock');if(old)old.remove();
  if(load('dock-hidden',false))return;
  var dock=document.createElement('nav');dock.id='nexus-his-dock';
  dock.style.cssText='position:fixed;left:50%;transform:translateX(-50%);bottom:14px;z-index:99998;display:flex;gap:6px;padding:8px 12px;border-radius:22px;background:rgba(20,24,38,.78);backdrop-filter:blur(14px);border:1px solid rgba(255,255,255,.18);box-shadow:0 12px 40px rgba(0,0,0,.45)';
  dock.innerHTML=pins().map(function(id){var a=APPS.filter(function(x){return x[0]===id;})[0];if(!a)return '';
   return '<a href="'+a[3]+'" title="'+esc(a[2])+'" data-dock-app="'+a[0]+'" style="font-size:26px;text-decoration:none;display:inline-block;transition:transform .15s;transform-origin:bottom center">'+a[1]+'</a>';}).join('');
  document.body.appendChild(dock);
  Array.prototype.forEach.call(dock.children,function(icon,i){
   icon.onmouseenter=function(){Array.prototype.forEach.call(dock.children,function(other,j){
    var dist=Math.abs(i-j);other.style.transform='scale('+(dist===0?1.55:dist===1?1.25:1)+') translateY('+(dist===0?-8:dist===1?-3:0)+'px)';});};
   icon.onmouseleave=function(){Array.prototype.forEach.call(dock.children,function(o){o.style.transform='';});};});}
 function status(){note(el,'🚀 Dock pinned: <b>'+esc(pins().join(', ')||'nothing')+'</b>'+(load('dock-hidden',false)?' · currently hidden':' · visible at the bottom of the page — hover it!'));}
 qa(el,'[data-pin]').forEach(function(b){b.onclick=function(){var p=pins(),id=b.dataset.pin;
  p=p.indexOf(id)>-1?p.filter(function(x){return x!==id;}):p.concat([id]);save('dock',p);save('dock-hidden',false);renderDock();status();};});
 q(el,'[data-a=toggle]').onclick=function(){save('dock-hidden',!load('dock-hidden',false));renderDock();status();};
 q(el,'[data-a=reset]').onclick=function(){save('dock',['search','ai','quantum','thoughtmap','tools']);save('dock-hidden',false);renderDock();status();};
 renderDock();status();
});

/* 104 Split-Screen YouTube / Study Player */
add('his-104','📺','Split-Screen YouTube & Study','Media','Watch a YouTube video beside auto-saving study notes.',function(el){
 el.innerHTML='<div class="q-row"><input class="q-in" data-r=url placeholder="YouTube URL or video ID" style="flex:1;min-width:200px"><button class="q-btn" data-a=load>▶ Load video</button></div>'
 +'<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:10px"><div data-r=stage><div class="q-out" style="margin:0">Paste a YouTube link — the player embeds here using YouTube’s privacy-enhanced domain.</div></div>'
 +'<textarea class="q-in" data-r=notes rows="10" placeholder="Study notes — auto-saved in this browser as you type…" style="min-height:220px"></textarea></div>'
 +'<div class="q-out" data-r=out>Notes save locally on every keystroke. Some videos disable embedding — YouTube will say so in the player.</div>';
 var notes=q(el,'[data-r=notes]');notes.value=load('study-notes','');
 notes.addEventListener('input',function(){save('study-notes',notes.value);});
 function videoId(v){v=v.trim();var m=v.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{6,})/);if(m)return m[1];
  return /^[A-Za-z0-9_-]{6,}$/.test(v)?v:'';}
 q(el,'[data-a=load]').onclick=function(){var id=videoId(q(el,'[data-r=url]').value);
  if(!id)return note(el,'That doesn’t look like a YouTube URL or video ID.');
  q(el,'[data-r=stage]').innerHTML='<iframe src="https://www.youtube-nocookie.com/embed/'+esc(id)+'" title="YouTube player" allow="accelerometer; autoplay; encrypted-media; picture-in-picture" allowfullscreen referrerpolicy="strict-origin-when-cross-origin" style="width:100%;aspect-ratio:16/9;border:0;border-radius:12px;background:#000"></iframe>';
  save('study-video',id);note(el,'▶️ Loaded. Take notes on the right — they auto-save.');};
 var last=load('study-video','');if(last){q(el,'[data-r=url]').value=last;q(el,'[data-a=load]').click();}
});

/* 105 Interactive Physics Sandbox */
add('his-105','🧲','Interactive Physics Sandbox','Play','Balls and blocks with gravity, bouncing and collisions — click to spawn.',function(el){
 el.innerHTML='<div class="q-row"><label class="q-label">Gravity</label><input type="range" class="q-in" data-r=grav min="0" max="200" value="90">'
 +'<button class="q-btn" data-a=balls>⚪ Drop 10 balls</button><button class="q-btn" data-a=blocks>🟦 Drop 5 blocks</button><button class="q-btn" data-a=clear>🧹 Clear</button></div>'
 +'<canvas width="560" height="320" style="width:100%;background:#0b1220;border-radius:14px;cursor:pointer"></canvas>'
 +'<div class="q-out" data-r=out>Click the canvas to spawn a ball there. Drag the gravity slider to float on the Moon or crush on Jupiter.</div>';
 var cv=q(el,'canvas'),ctx=cv.getContext('2d'),bodies=[],raf=null;
 function spawn(x,y,block){bodies.push({x:x,y:y,vx:(Math.random()-0.5)*3,vy:0,r:block?16:10+Math.random()*10,block:!!block,
  hue:(Math.random()*360)|0});if(bodies.length>90)bodies.splice(0,bodies.length-90);}
 function step(){if(!alive(el)){cancelAnimationFrame(raf);return;}
  var g=q(el,'[data-r=grav]').value/100*0.35;
  bodies.forEach(function(b){b.vy+=g;b.x+=b.vx;b.y+=b.vy;
   if(b.x<b.r){b.x=b.r;b.vx*=-0.82;}if(b.x>560-b.r){b.x=560-b.r;b.vx*=-0.82;}
   if(b.y>320-b.r){b.y=320-b.r;b.vy*=-0.78;b.vx*=0.96;if(Math.abs(b.vy)<0.4)b.vy=0;}
   if(b.y<b.r){b.y=b.r;b.vy*=-0.82;}});
  for(var i=0;i<bodies.length;i++)for(var j=i+1;j<bodies.length;j++){var a=bodies[i],c=bodies[j];
   var dx=c.x-a.x,dy=c.y-a.y,dist=Math.hypot(dx,dy),min=a.r+c.r;
   if(dist>0&&dist<min){var push=(min-dist)/2,nx=dx/dist,ny=dy/dist;
    a.x-=nx*push;a.y-=ny*push;c.x+=nx*push;c.y+=ny*push;
    var tvx=a.vx,tvy=a.vy;a.vx=c.vx*0.9;a.vy=c.vy*0.9;c.vx=tvx*0.9;c.vy=tvy*0.9;}}
  ctx.fillStyle='#0b1220';ctx.fillRect(0,0,560,320);
  bodies.forEach(function(b){ctx.fillStyle='hsl('+b.hue+' 80% 60%)';
   if(b.block)ctx.fillRect(b.x-b.r,b.y-b.r,b.r*2,b.r*2);
   else{ctx.beginPath();ctx.arc(b.x,b.y,b.r,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='rgba(255,255,255,.55)';ctx.beginPath();ctx.arc(b.x-b.r*0.3,b.y-b.r*0.3,b.r*0.28,0,Math.PI*2);ctx.fill();}});
  raf=requestAnimationFrame(step);}
 cv.onclick=function(e){var rect=cv.getBoundingClientRect();
  spawn((e.clientX-rect.left)*(560/rect.width),(e.clientY-rect.top)*(320/rect.height),e.shiftKey);
  note(el,'🧲 '+bodies.length+' bodies. Shift-click spawns a block.');};
 q(el,'[data-a=balls]').onclick=function(){for(var i=0;i<10;i++)spawn(40+Math.random()*480,20+Math.random()*60,false);};
 q(el,'[data-a=blocks]').onclick=function(){for(var i=0;i<5;i++)spawn(40+Math.random()*480,20+Math.random()*60,true);};
 q(el,'[data-a=clear]').onclick=function(){bodies=[];note(el,'🧹 Cleared.');};
 for(var i=0;i<8;i++)spawn(60+i*60,30,false);
 step();
});

/* 106 JSON Profile Export / Import */
add('his-106','💾','1-Click JSON Profile Export / Import','Profile','Download every nexus2-* setting as one JSON file, or restore from one.',function(el){
 el.innerHTML='<div class="q-row"><button class="q-btn" data-a=export>⬇ Export profile JSON</button>'
 +'<label class="q-btn" style="cursor:pointer">⬆ Import profile<input type="file" accept="application/json" data-r=file hidden></label></div>'
 +'<div class="q-out" data-r=out>Exports all <b>nexus2-*</b> keys from this browser (settings, scores, notes, pins…). ⚠️ Warning: the file can contain personal notes and history — keep it private, and never share a profile file publicly. Keys that look like secrets (password/token/key/secret) are excluded automatically.</div>';
 function collect(){var out={},skipped=[];
  for(var i=0;i<localStorage.length;i++){var k=localStorage.key(i);
   if(!k||k.indexOf('nexus2-')!==0)continue;
   if(/pass|token|secret|api[-_]?key|credential/i.test(k)){skipped.push(k);continue;}
   out[k]=localStorage.getItem(k);}
  return{data:out,skipped:skipped};}
 q(el,'[data-a=export]').onclick=function(){var c=collect();
  download('nexus-profile-'+today()+'.json',JSON.stringify({app:'Nexus 2.0',exportedAt:new Date().toISOString(),keys:c.data},null,2),'application/json');
  note(el,'⬇ Exported <b>'+Object.keys(c.data).length+' keys</b>'+(c.skipped.length?' · excluded '+c.skipped.length+' secret-looking key(s): '+esc(c.skipped.join(', ')):'')+'. Keep the file private.');};
 q(el,'[data-r=file]').onchange=function(){var f=this.files[0];if(!f)return;
  f.text().then(function(text){var parsed=JSON.parse(text),keys=parsed.keys||parsed;
   var names=Object.keys(keys).filter(function(k){return k.indexOf('nexus2-')===0;});
   if(!names.length)throw new Error('No nexus2-* keys found in that file.');
   if(!confirm('Restore '+names.length+' Nexus settings from this file? Current settings with the same names will be overwritten.'))return;
   names.forEach(function(k){localStorage.setItem(k,String(keys[k]));});
   note(el,'✅ Imported '+names.length+' keys. Reload the page to see everything restored.');})
  .catch(function(e){note(el,'⚠️ Import failed: '+esc(e.message));});};
});

/* 107 Zero-Account Local Storage */
add('his-107','🔐','Zero-Account Local Storage','Profile','See exactly what Nexus stores in your browser — and delete any of it.',function(el){
 el.innerHTML='<div class="q-out">Nexus needs <b>no account</b> for your settings: themes, scores, notes and history live in <b>this browser’s localStorage</b>, not on a server profile. The Nexus password sign-in still protects the site itself. Clearing below only affects this browser.</div>'
 +'<div data-r=list></div><div class="q-row"><button class="q-btn" data-a=refresh>↻ Refresh inventory</button><button class="q-btn" data-a=wipe>🗑️ Delete ALL nexus2-* data</button></div><div class="q-out" data-r=out></div>';
 function render(){var rows=[],total=0;
  for(var i=0;i<localStorage.length;i++){var k=localStorage.key(i);if(!k||k.indexOf('nexus2')!==0)continue;
   var size=(localStorage.getItem(k)||'').length;total+=size;rows.push([k,size]);}
  rows.sort(function(a,b){return b[1]-a[1];});
  q(el,'[data-r=list]').innerHTML=rows.length?rows.map(function(r){
   return '<div class="q-row" style="justify-content:space-between;border-bottom:1px solid rgba(128,128,128,.2);padding:4px 0"><span><code>'+esc(r[0])+'</code> · '+(r[1]<1024?r[1]+' B':(r[1]/1024).toFixed(1)+' KB')+'</span><button class="q-btn" data-del="'+esc(r[0])+'" style="padding:2px 12px">Delete</button></div>';}).join('')
   :'<div class="q-out">No Nexus data stored yet in this browser.</div>';
  qa(el,'[data-del]').forEach(function(b){b.onclick=function(){localStorage.removeItem(b.dataset.del);render();note(el,'🗑️ Deleted <code>'+esc(b.dataset.del)+'</code>.');};});
  note(el,'📦 '+rows.length+' Nexus keys · '+(total/1024).toFixed(1)+' KB total, all on this device.');}
 q(el,'[data-a=refresh]').onclick=render;
 q(el,'[data-a=wipe]').onclick=function(){if(!confirm('Delete ALL Nexus data in this browser (settings, scores, notes)? This cannot be undone.'))return;
  var keys=[];for(var i=0;i<localStorage.length;i++){var k=localStorage.key(i);if(k&&k.indexOf('nexus2')===0)keys.push(k);}
  keys.forEach(function(k){localStorage.removeItem(k);});render();note(el,'🗑️ Deleted '+keys.length+' keys. Reload for a factory-fresh Nexus.');};
 render();
});

/* 108 PWA Installable */
add('his-108','📱','PWA Installable','Platform','Install Nexus like an app — checks the manifest, service worker and install prompt.',function(el){
 el.innerHTML='<div class="q-row"><button class="q-btn" data-a=install>⬇ Install Nexus</button><button class="q-btn" data-a=check>↻ Re-check status</button></div><div class="q-out" data-r=out>Checking…</div>';
 var deferred=window.__nexusHisInstallPrompt||null;
 if(!window.__nexusHisInstallHook){window.__nexusHisInstallHook=true;
  window.addEventListener('beforeinstallprompt',function(e){e.preventDefault();window.__nexusHisInstallPrompt=e;});}
 function check(){var lines=[];
  var standalone=window.matchMedia&&window.matchMedia('(display-mode: standalone)').matches;
  lines.push(standalone?'✅ Running as an installed app right now.':'ℹ️ Running in a browser tab (not installed yet).');
  var manifestLink=document.querySelector('link[rel="manifest"]');
  lines.push(manifestLink?'✅ Manifest linked: '+esc(manifestLink.getAttribute('href')):'⚠️ No manifest link on this page yet.');
  var jobs=[fetch('/manifest.webmanifest?v=20261230-favicon2').then(function(r){lines.push(r.ok?'✅ /manifest.webmanifest?v=20261230-favicon2 reachable ('+r.status+').':'⚠️ /manifest.webmanifest?v=20261230-favicon2 returned '+r.status+' — the PWA server piece may not be deployed yet.');})
    .catch(function(){lines.push('⚠️ Could not fetch /manifest.webmanifest?v=20261230-favicon2.');}),
   fetch('/sw.js').then(function(r){lines.push(r.ok?'✅ /sw.js reachable ('+r.status+').':'⚠️ /sw.js returned '+r.status+' — service worker not deployed yet.');})
    .catch(function(){lines.push('⚠️ Could not fetch /sw.js.');})];
  if('serviceWorker' in navigator){jobs.push(navigator.serviceWorker.getRegistration().then(function(reg){
    lines.push(reg?'✅ Service worker registered (scope '+esc(reg.scope)+').':'ℹ️ No service worker registered for this page yet.');}).catch(function(){}));}
  else lines.push('⚠️ This browser does not support service workers.');
  Promise.all(jobs).then(function(){deferred=window.__nexusHisInstallPrompt||deferred;
   lines.push(deferred?'✅ Install prompt is ready — tap “Install Nexus”.':'ℹ️ No install prompt captured yet (browsers offer it when criteria are met).');
   lines.push('<b>Manual install:</b> 📱 iPhone Safari → Share → Add to Home Screen · 🤖 Android Chrome → ⋮ → Install app · 💻 Desktop Chrome/Edge → install icon in the address bar.');
   note(el,lines.join('<br>'));});}
 q(el,'[data-a=install]').onclick=function(){deferred=window.__nexusHisInstallPrompt||deferred;
  if(deferred){deferred.prompt();deferred.userChoice.then(function(c){note(el,c.outcome==='accepted'?'🎉 Installing Nexus…':'Install dismissed — you can retry any time.');window.__nexusHisInstallPrompt=null;deferred=null;});}
  else note(el,'ℹ️ The browser hasn’t offered an install prompt. Use the manual steps below — iPhone: Share → Add to Home Screen; Android/desktop Chrome: ⋮ → Install app.');};
 q(el,'[data-a=check]').onclick=check;check();
});

/* 109 OpenSearch XML Support */
add('his-109','🧭','OpenSearch — Nexus as Default Search','Platform','Add Nexus to your browser’s search engines via OpenSearch XML.',function(el){
 var origin=location.origin;
 el.innerHTML='<div class="q-row"><button class="q-btn" data-a=test>🧪 Test /opensearch.xml</button><a class="q-btn" href="/opensearch.xml" rel="noopener" style="text-decoration:none">↗ View the XML</a></div>'
 +'<div class="q-out" data-r=out>OpenSearch lets Chrome, Edge and Firefox offer Nexus as a search engine. '
 +'<br><b>Chrome:</b> Settings → Search engine → Manage search engines → Add → Name: Nexus · Keyword: nexus · URL: <code>'+esc(origin)+'/?q=%s</code>'
 +'<br><b>Edge:</b> Settings → Privacy, search and services → Address bar and search → Manage search engines → Add (same URL).'
 +'<br><b>Firefox:</b> visit Nexus, then click the address-bar search icon / “Add search engine” if offered, or Settings → Search → Add.'
 +'<br>Once added, type <b>nexus</b> + Tab in the address bar to search Nexus directly.</div>';
 q(el,'[data-a=test]').onclick=function(){note(el,'🧪 Fetching /opensearch.xml…');
  fetch('/opensearch.xml').then(function(r){return r.text().then(function(t){
   if(!r.ok)throw new Error('HTTP '+r.status+' — the OpenSearch server piece may not be deployed on this host yet. You can still add Nexus manually with the steps above.');
   note(el,'✅ OpenSearch XML is live ('+t.length+' bytes):<br><code style="white-space:pre-wrap">'+esc(t.slice(0,600))+'</code>');});})
  .catch(function(e){note(el,'⚠️ '+esc(e.message));});};
});

/* 110 Custom Search Engine Builder */
add('his-110','🔎','Custom Search Engine Builder','Search','Build a niche engine (name + bang + sites), use it, and share it as a link.',function(el){
 el.innerHTML='<div class="q-row"><input class="q-in" data-r=name placeholder="Engine name, e.g. Recipe Hunter"><input class="q-in" data-r=bang placeholder="Bang, e.g. recipe" maxlength="16"></div>'
 +'<div class="q-row"><input class="q-in" data-r=sites placeholder="Sites, comma-separated: allrecipes.com, seriouseats.com" style="flex:1;min-width:220px"><button class="q-btn" data-a=save>💾 Save engine</button></div>'
 +'<div data-r=list></div><div class="q-out" data-r=out>Saved engines also register into Nexus custom engines (<code>nexus2-engines</code>), so typing <b>!yourbang query</b> in the main Nexus search runs a site-filtered search.</div>';
 function engines(){return load('engines',[]);}
 function render(){var list=engines();
  q(el,'[data-r=list]').innerHTML=list.length?list.map(function(e,i){
   return '<div class="q-out" style="margin:6px 0"><b>'+esc(e.name)+'</b> · <code>!'+esc(e.bang)+'</code> · '+esc(e.sites.join(', '))
    +'<div class="q-row"><input class="q-in" data-use-q="'+i+'" placeholder="Search with !'+esc(e.bang)+'…"><button class="q-btn" data-use="'+i+'">🔎 Search</button>'
    +'<button class="q-btn" data-share="'+i+'">🔗 Copy share link</button><button class="q-btn" data-del="'+i+'">Delete</button></div></div>';}).join('')
   :'<div class="q-out">No custom engines yet — build your first above.</div>';
  qa(el,'[data-use]').forEach(function(b){b.onclick=function(){var e=engines()[+b.dataset.use];
   var query=q(el,'[data-use-q="'+b.dataset.use+'"]').value.trim();if(!query)return note(el,'Type a query for !'+esc(e.bang)+' first.');
   var filter=e.sites.map(function(s){return 'site:'+s;}).join(' OR ');
   note(el,'🔎 Searching '+esc(e.sites.join(', '))+' for “'+esc(query)+'”…');
   apiSearch(query+' ('+filter+')').then(function(list){note(el,resultsHtml(list));})
    .catch(function(err){note(el,'⚠️ '+esc(err.message));});};});
  qa(el,'[data-share]').forEach(function(b){b.onclick=function(){var e=engines()[+b.dataset.share];
   var link=location.origin+location.pathname+'#engine='+encodeURIComponent(btoa(unescape(encodeURIComponent(JSON.stringify(e)))));
   if(navigator.clipboard)navigator.clipboard.writeText(link);
   note(el,'🔗 Share link copied (the engine travels inside the link):<br><code style="word-break:break-all">'+esc(link)+'</code>');};});
  qa(el,'[data-del]').forEach(function(b){b.onclick=function(){var list2=engines();list2.splice(+b.dataset.del,1);save('engines',list2);render();};});}
 q(el,'[data-a=save]').onclick=function(){var name=q(el,'[data-r=name]').value.trim();
  var bang=q(el,'[data-r=bang]').value.trim().toLowerCase().replace(/[^a-z0-9]/g,'');
  var sites=q(el,'[data-r=sites]').value.split(',').map(function(s){return s.trim().replace(/^https?:\/\//,'').replace(/\/.*$/,'');}).filter(Boolean);
  if(!name||!bang||!sites.length)return note(el,'Give it a name, a bang (letters/numbers) and at least one site.');
  var list=engines().filter(function(e){return e.bang!==bang;});list.push({name:name,bang:bang,sites:sites});save('engines',list);
  try{var core=JSON.parse(localStorage.getItem('nexus2-engines')||'[]');
   core=core.filter(function(e){return e.bang!==bang;});
   core.push({name:name,bang:bang,url:'https://duckduckgo.com/?q=%s+('+sites.map(function(s){return 'site%3A'+encodeURIComponent(s);}).join('+OR+')+')'});
   localStorage.setItem('nexus2-engines',JSON.stringify(core));}catch(e){}
  render();note(el,'✅ Saved <b>'+esc(name)+'</b> — try <code>!'+esc(bang)+' your query</code> in the main Nexus search box.');};
 var shared=location.hash.match(/#engine=([^&]+)/);
 if(shared){try{var e=JSON.parse(decodeURIComponent(escape(atob(decodeURIComponent(shared[1])))));
  if(e&&e.bang&&e.sites){var list2=engines().filter(function(x){return x.bang!==e.bang;});list2.push(e);save('engines',list2);
   note(el,'📥 Imported shared engine <b>'+esc(e.name)+'</b> (!'+esc(e.bang)+').');}}catch(err){}}
 render();
});

/* 111 URL Shortener & Expander */
add('his-111','🔗','URL Shortener & Expander','Tools','Local short codes for long links, plus a destination previewer for any URL.',function(el){
 el.innerHTML='<div class="q-row"><input class="q-in" data-r=url placeholder="Long URL to shorten, or any URL to inspect" style="flex:1;min-width:220px"><button class="q-btn" data-a=shorten>✂️ Shorten (local)</button><button class="q-btn" data-a=inspect>🔍 Inspect / expand</button></div>'
 +'<div data-r=list></div><div class="q-out" data-r=out>Short codes are stored <b>in this browser</b> and work as <code>#/s/code</code> links on this device — honest limit: they are not a public shortener service, so they won’t resolve on someone else’s phone. Inspecting shows the real domain and parameters before you click.</div>';
 function links(){return load('shortlinks',{});}
 function render(){var map=links(),codes=Object.keys(map);
  q(el,'[data-r=list]').innerHTML=codes.length?codes.map(function(c){
   return '<div class="q-row" style="justify-content:space-between;border-bottom:1px solid rgba(128,128,128,.2);padding:4px 0"><span><code>#/s/'+esc(c)+'</code> → '+esc(map[c])+'</span><span><button class="q-btn" data-open="'+esc(c)+'" style="padding:2px 12px">Open</button><button class="q-btn" data-del="'+esc(c)+'" style="padding:2px 12px">Delete</button></span></div>';}).join(''):'';
  qa(el,'[data-open]').forEach(function(b){b.onclick=function(){window.open(links()[b.dataset.open],"_self",'noopener');};});
  qa(el,'[data-del]').forEach(function(b){b.onclick=function(){var m=links();delete m[b.dataset.del];save('shortlinks',m);render();};});}
 q(el,'[data-a=shorten]').onclick=function(){var u=safeUrl(q(el,'[data-r=url]').value);if(!u)return note(el,'Enter a valid URL first.');
  var code=Math.random().toString(36).slice(2,7),map=links();map[code]=u;save('shortlinks',map);render();
  var link=location.origin+location.pathname+'#/s/'+code;
  if(navigator.clipboard)navigator.clipboard.writeText(link);
  note(el,'✂️ Short link (copied): <code>'+esc(link)+'</code><br>Works in this browser; opening it resolves to '+esc(u));};
 q(el,'[data-a=inspect]').onclick=function(){var u=safeUrl(q(el,'[data-r=url]').value);if(!u)return note(el,'Enter a valid URL first.');
  var parsed=new URL(u),params=[];
  parsed.searchParams.forEach(function(v,k){params.push(k+' = '+v);});
  var local=links(),codeMatch=u.match(/#\/s\/([a-z0-9]+)/i);
  note(el,'🔍 <b>Domain:</b> '+esc(parsed.hostname)+'<br><b>Path:</b> '+esc(parsed.pathname)
   +'<br><b>Parameters:</b> '+(params.length?esc(params.join(' · ')):'none')
   +(parsed.hostname.indexOf('xn--')>-1?'<br>⚠️ Punycode domain — possible look-alike trick, check carefully.':'')
   +(codeMatch&&local[codeMatch[1]]?'<br>↪️ Local short code resolves to: '+esc(local[codeMatch[1]]):'')
   +'<br>Trying a live expand (many sites block this with CORS)…');
  fetch(u,{method:'HEAD',redirect:'follow'}).then(function(r){
   note(el,'🔍 <b>'+esc(parsed.hostname)+'</b>'+esc(parsed.pathname)+' · Parameters: '+(params.length?esc(params.join(' · ')):'none')
    +'<br>↪️ Final destination after redirects: '+esc(r.url||u)+' (HTTP '+r.status+')');})
  .catch(function(){note(el,'🔍 <b>'+esc(parsed.hostname)+'</b>'+esc(parsed.pathname)+' · Parameters: '+(params.length?esc(params.join(' · ')):'none')
   +'<br>⚠️ Live expand blocked by CORS (normal for most shorteners) — the domain/parameter preview above is what can be verified safely.');});};
 var hashMatch=location.hash.match(/^#\/s\/([a-z0-9]+)/i);
 if(hashMatch&&links()[hashMatch[1]])note(el,'↪️ Short code <code>'+esc(hashMatch[1])+'</code> points to '+esc(links()[hashMatch[1]])+' — use Open in the list below.');
 render();
});

/* 112 Webhook & API Tester */
add('his-112','🧪','Webhook & API Tester (mini-Postman)','Dev','Send GET/POST requests with headers and body; see status, timing and pretty JSON.',function(el){
 el.innerHTML='<div class="q-row"><select class="q-in" data-r=method><option>GET</option><option>POST</option><option>PUT</option><option>DELETE</option></select>'
 +'<input class="q-in" data-r=url value="/api/status" style="flex:1;min-width:200px"><button class="q-btn" data-a=send>🚀 Send</button></div>'
 +'<div class="q-row"><button class="q-btn" data-preset="/health">Preset: /health</button><button class="q-btn" data-preset="/api/status">Preset: /api/status</button><button class="q-btn" data-preset="https://api.github.com/zen">Preset: GitHub Zen</button></div>'
 +'<label class="q-label">Headers (one per line, Name: value)</label><textarea class="q-in" data-r=headers rows="2" placeholder="Content-Type: application/json"></textarea>'
 +'<label class="q-label">Body (POST/PUT)</label><textarea class="q-in" data-r=body rows="3" placeholder="{&quot;hello&quot;:&quot;nexus&quot;}"></textarea>'
 +'<div class="q-out" data-r=out>⚠️ Browser CORS rules apply: many third-party APIs will refuse direct calls from a web page. Nexus endpoints and CORS-friendly APIs work. Never paste secret keys into a tester on a page you don’t trust.</div>';
 qa(el,'[data-preset]').forEach(function(b){b.onclick=function(){q(el,'[data-r=url]').value=b.dataset.preset;q(el,'[data-r=method]').value='GET';};});
 q(el,'[data-a=send]').onclick=function(){var method=q(el,'[data-r=method]').value,url=q(el,'[data-r=url]').value.trim();
  if(!url)return note(el,'Enter a URL first.');
  var headers={};q(el,'[data-r=headers]').value.split('\n').forEach(function(line){var i=line.indexOf(':');
   if(i>0)headers[line.slice(0,i).trim()]=line.slice(i+1).trim();});
  var opts={method:method,headers:headers};
  if(method==='POST'||method==='PUT'){opts.body=q(el,'[data-r=body]').value;
   if(!headers['Content-Type']&&opts.body.trim().charAt(0)==='{')headers['Content-Type']='application/json';}
  var started=Date.now();note(el,'🚀 Sending '+method+' '+esc(url)+'…');
  fetch(url,opts).then(function(r){return r.text().then(function(text){
   var pretty=text;try{pretty=JSON.stringify(JSON.parse(text),null,2);}catch(e){}
   note(el,'<b>'+method+' '+esc(url)+'</b> → HTTP '+r.status+' '+esc(r.statusText)+' · '+(Date.now()-started)+'ms · '+text.length+' bytes'
    +'<pre style="white-space:pre-wrap;word-break:break-word;max-height:300px;overflow:auto">'+esc(pretty.slice(0,6000))+'</pre>');});})
  .catch(function(e){note(el,'⚠️ Request failed in '+(Date.now()-started)+'ms: '+esc(e.message)+'<br>Most likely CORS — the target API doesn’t allow browser calls from this origin, or the URL is unreachable.');});};
});

/* 113 QR / Link Share Across Devices */
add('his-113','📲','Beam to Phone (QR Share)','Share','Turn a search or link into a QR code your phone camera can open.',function(el){
 el.innerHTML='<div class="q-row"><input class="q-in" data-r=text placeholder="Search query or URL to beam…" style="flex:1;min-width:200px"><button class="q-btn" data-a=qr>🔳 Make QR</button><button class="q-btn" data-a=share>📤 Share…</button></div>'
 +'<canvas data-r=canvas width="264" height="264" style="background:#fff;border-radius:12px;max-width:100%"></canvas><div class="q-out" data-r=out>Point your phone camera at the QR. Queries beam as a Nexus search link; URLs beam directly. QR is generated locally in your browser.</div>';
 function payload(){var v=q(el,'[data-r=text]').value.trim();if(!v)return '';
  if(/^https?:\/\//i.test(v)||/^[\w-]+\.[a-z]{2,}(\/|$)/i.test(v))return safeUrl(v);
  return location.origin+'/?q='+encodeURIComponent(v);}
 q(el,'[data-a=qr]').onclick=function(){var p=payload();if(!p)return note(el,'Type a query or URL first.');
  var cv=q(el,'[data-r=canvas]');
  if(typeof window.drawQr==='function'){try{window.drawQr(cv,p);
    note(el,'📲 Scan to open:<br><code style="word-break:break-all">'+esc(p)+'</code>');return;}
   catch(e){note(el,'⚠️ QR failed ('+esc(e.message)+') — use the link instead:<br><code style="word-break:break-all">'+esc(p)+'</code>');return;}}
  note(el,'ℹ️ The local QR generator isn’t loaded on this page. Copy this link to your phone instead:<br><code style="word-break:break-all">'+esc(p)+'</code>');};
 q(el,'[data-a=share]').onclick=function(){var p=payload();if(!p)return note(el,'Type a query or URL first.');
  if(navigator.share)navigator.share({title:'Nexus',url:p}).catch(function(){});
  else if(navigator.clipboard){navigator.clipboard.writeText(p);note(el,'📋 Link copied:<br><code style="word-break:break-all">'+esc(p)+'</code>');}};
 var current=new URLSearchParams(location.search).get('q');
 if(current){q(el,'[data-r=text]').value=current;q(el,'[data-a=qr]').click();}
});

/* 114 Keyboard-Only Navigation J/K */
add('his-114','⌨️','Keyboard-Only Navigation (J/K)','Accessibility','J/K to move through cards and results, Enter to open, / to search.',function(el){
 el.innerHTML='<div class="q-row"><button class="q-btn" data-a=toggle></button></div>'
 +'<div class="q-out" data-r=out><b>Keys:</b> <code>J</code> next · <code>K</code> previous · <code>Enter</code> open highlighted · <code>/</code> focus Nexus search · <code>Esc</code> clear highlight. Keys are ignored while you type in a field. Nexus already supports <code>/</code>, <code>?</code> and <code>g</code>-shortcuts; this adds J/K card walking.</div>';
 function enabled(){return load('jk-nav',false);}
 function label(){q(el,'[data-a=toggle]').textContent=enabled()?'⏸ Disable J/K navigation':'▶ Enable J/K navigation';}
 q(el,'[data-a=toggle]').onclick=function(){save('jk-nav',!enabled());label();
  note(el,enabled()?'⌨️ J/K navigation ON — press J to highlight the first card.':'⌨️ J/K navigation OFF.');};
 label();
});
if(!window.__nexusHisJk){window.__nexusHisJk=true;var jkIndex=-1;
 function jkItems(){return Array.prototype.slice.call(document.querySelectorAll('.quantum-card, a[href^="http"]')).filter(function(n){return n.offsetParent!==null;});}
 function jkPaint(items){items.forEach(function(n,i){n.style.outline=i===jkIndex?'3px solid #38bdf8':'';});
  if(items[jkIndex])items[jkIndex].scrollIntoView({block:'center',behavior:'smooth'});}
 document.addEventListener('keydown',function(e){
  try{if(!JSON.parse(localStorage.getItem('nexus2-his-jk-nav')||'false'))return;}catch(err){return;}
  var t=e.target;if(t&&(t.tagName==='INPUT'||t.tagName==='TEXTAREA'||t.tagName==='SELECT'||t.isContentEditable))return;
  if(e.ctrlKey||e.metaKey||e.altKey)return;
  var items=jkItems();if(!items.length)return;
  if(e.key==='j'||e.key==='J'){jkIndex=Math.min(items.length-1,jkIndex+1);jkPaint(items);}
  else if(e.key==='k'||e.key==='K'){jkIndex=Math.max(0,jkIndex-1);jkPaint(items);}
  else if(e.key==='Enter'&&jkIndex>-1&&items[jkIndex]){items[jkIndex].click();}
  else if(e.key==='Escape'){jkIndex=-1;jkPaint(items);}});}

/* 115 Multi-Tab Workspace Saver */
add('his-115','🗂️','Multi-Tab Workspace Saver','Productivity','Save sets of URLs as workspaces and reopen them all in one click.',function(el){
 el.innerHTML='<div class="q-row"><input class="q-in" data-r=name placeholder="Workspace name, e.g. Morning research"></div>'
 +'<textarea class="q-in" data-r=urls rows="4" placeholder="One URL per line…"></textarea>'
 +'<div class="q-row"><button class="q-btn" data-a=save>💾 Save workspace</button><button class="q-btn" data-a=current>📍 Add this page</button></div>'
 +'<div data-r=list></div><div class="q-out" data-r=out>Workspaces live in this browser. “Open all” may need pop-up permission — browsers block bulk tabs until you allow them for Nexus.</div>';
 function spaces(){return load('workspaces',[]);}
 function render(){var list=spaces();
  q(el,'[data-r=list]').innerHTML=list.length?list.map(function(w,i){
   return '<div class="q-out" style="margin:6px 0"><b>'+esc(w.name)+'</b> · '+w.urls.length+' tabs<br><span style="font-size:13px;opacity:.8">'+esc(w.urls.join(' · '))+'</span>'
    +'<div class="q-row"><button class="q-btn" data-open="'+i+'">↗ Open all</button><button class="q-btn" data-del="'+i+'">Delete</button></div></div>';}).join('')
   :'<div class="q-out">No workspaces saved yet.</div>';
  qa(el,'[data-open]').forEach(function(b){b.onclick=function(){var w=spaces()[+b.dataset.open],blocked=0;
   w.urls.forEach(function(u){if(!window.open(u,"_self",'noopener'))blocked++;});
   note(el,blocked?'⚠️ '+blocked+' tab(s) blocked by the pop-up blocker — allow pop-ups for Nexus, then retry.':'↗ Opened '+w.urls.length+' tabs for <b>'+esc(w.name)+'</b>.');};});
  qa(el,'[data-del]').forEach(function(b){b.onclick=function(){var l=spaces();l.splice(+b.dataset.del,1);save('workspaces',l);render();};});}
 q(el,'[data-a=current]').onclick=function(){var ta=q(el,'[data-r=urls]');ta.value=(ta.value?ta.value+'\n':'')+location.href;};
 q(el,'[data-a=save]').onclick=function(){var name=q(el,'[data-r=name]').value.trim()||'Workspace '+(spaces().length+1);
  var urls=q(el,'[data-r=urls]').value.split('\n').map(safeUrl).filter(Boolean);
  if(!urls.length)return note(el,'Add at least one valid URL (one per line).');
  var list=spaces();list.push({name:name,urls:urls});save('workspaces',list);render();
  note(el,'💾 Saved <b>'+esc(name)+'</b> with '+urls.length+' tabs.');};
 render();
});

/* 116 Changelog & What's New */
add('his-116','🆕','Changelog & What’s New','Platform','What changed across the 269-update Nexus build — highlights in one modal.',function(el){
 var ENTRIES=[['Quantum packs','149 Quantum tools in the first pack, then city/galaxy/facility worlds, chameleon moods and the Edge OS agent, memory and API pages.'],
 ['His list 1–85','Search superpowers, AI studio tools, media, study, dev and life panels added as clickable Quantum features.'],
 ['His list 86–120 (this pack)','Retro arcade, text adventure, live search rooms, aim trainer, synth pad, XP system, daily trivia, easter eggs, chess & checkers, radio, dock, physics sandbox, PWA/OpenSearch panels, API tester, QR beam, J/K navigation, workspaces, status badge and more.'],
 ['Search core','Bangs (!yt, !gh…), custom engines, split-screen mini apps, streaks and badges, holiday doodles and easter eggs (try “confetti”).'],
 ['AI & memory','Streaming Nexus AI with live search, twin memory, agent tasks and a public API with keys.'],
 ['Hosting','Free cloud hosting with a backup host; rooms and status are in-memory and reset on restart — the panels say so honestly.']];
 el.innerHTML='<div class="q-row"><button class="q-btn" data-a=open>🆕 Open What’s New</button></div><div class="q-out" data-r=out>Nexus 2.0 · 269 updates and counting. Open the modal for highlights.</div>';
 q(el,'[data-a=open]').onclick=function(){
  var overlay=document.createElement('div');
  overlay.style.cssText='position:fixed;inset:0;z-index:99999;background:rgba(0,0,0,.66);display:flex;align-items:center;justify-content:center;padding:18px';
  overlay.innerHTML='<div role="dialog" aria-label="What is new in Nexus" style="max-width:620px;max-height:85vh;overflow:auto;background:#171b2a;color:#e8ecf8;border:1px solid rgba(255,255,255,.16);border-radius:18px;padding:22px">'
   +'<h2 style="margin-top:0">🆕 What’s New in Nexus 2.0</h2><p style="opacity:.8">269 updates · version his-86–120 pack</p>'
   +ENTRIES.map(function(e){return '<h3 style="margin-bottom:4px">'+esc(e[0])+'</h3><p style="margin-top:0;line-height:1.55">'+esc(e[1])+'</p>';}).join('')
   +'<button class="q-btn" data-close>Close</button></div>';
  document.body.appendChild(overlay);
  function close(){overlay.remove();}
  overlay.onclick=function(e){if(e.target===overlay)close();};
  overlay.querySelector('[data-close]').onclick=close;};
});

/* 117 Public Status & Uptime Badge */
add('his-117','📡','Public Status & Uptime Badge','Platform','Ping Nexus health, measure search speed, and copy a status badge.',function(el){
 el.innerHTML='<div class="q-row"><button class="q-btn" data-a=check>📡 Check status now</button><button class="q-btn" data-a=speed>⚡ Time a search</button><button class="q-btn" data-a=badge>🏷️ Copy badge HTML</button></div><div class="q-out" data-r=out>Measures real latency from your browser. /api/status needs admin on some hosts, so /health is the public fallback.</div>';
 function fmtUptime(s){if(s==null)return 'unknown';var d=Math.floor(s/86400),h=Math.floor(s%86400/3600),m=Math.floor(s%3600/60);
  return (d?d+'d ':'')+(h?h+'h ':'')+m+'m';}
 q(el,'[data-a=check]').onclick=function(){note(el,'📡 Pinging…');var started=Date.now();
  fetch('/health').then(function(r){return r.json().then(function(d){
   var ms=Date.now()-started;
   note(el,(r.ok?'🟢 <b>Nexus is up</b>':'🔴 Health check HTTP '+r.status)+' · latency '+ms+'ms · uptime '+fmtUptime(d.uptimeSeconds!=null?d.uptimeSeconds:d.uptimeSec)
    +(d.app?' · '+esc(d.app):'')+'<br>Checking /api/status too…');
   return fetch('/api/status').then(function(r2){return r2.json().then(function(d2){
    note(el,(r.ok?'🟢 <b>Nexus is up</b>':'🔴 Health HTTP '+r.status)+' · /health latency '+ms+'ms · uptime '+fmtUptime(d.uptimeSeconds!=null?d.uptimeSeconds:d.uptimeSec)
     +'<br>'+(r2.ok?'📊 /api/status: uptime '+fmtUptime(d2.uptimeSeconds!=null?d2.uptimeSeconds:d2.uptimeSec)+(d2.host?' · host '+esc(d2.host):'')
      :'ℹ️ /api/status returned '+r2.status+' (admin-only or not deployed) — /health numbers above are the public truth.'));});});
  });}).catch(function(e){note(el,'🔴 Could not reach /health: '+esc(e.message));});};
 q(el,'[data-a=speed]').onclick=function(){var started=Date.now();note(el,'⚡ Timing a real Nexus search…');
  apiSearch('nexus status check').then(function(list){note(el,'⚡ Search round-trip: <b>'+(Date.now()-started)+'ms</b> · '+list.length+' results. Free-host cold starts can make the first search much slower.');})
  .catch(function(e){note(el,'⚠️ Search timing failed: '+esc(e.message));});};
 q(el,'[data-a=badge]').onclick=function(){var badge='<a href="'+location.origin+'"><img alt="Nexus status" src="https://img.shields.io/badge/Nexus-live-22c55e"></a>';
  if(navigator.clipboard)navigator.clipboard.writeText(badge);
  note(el,'🏷️ Badge HTML copied:<br><code style="word-break:break-all">'+esc(badge)+'</code><br>Honest note: the badge image is static text — link it to Nexus and check live status here.');};
});

/* 118 Plugin / Snippet Marketplace */
add('his-118','🧩','Plugin & Snippet Marketplace','Customize','Toggle Quantum categories and homepage widgets — a local, honest marketplace.',function(el){
 var cats=[];(window.NexusQuantumFeatures||[]).forEach(function(f){if(cats.indexOf(f.cat)<0)cats.push(f.cat);});
 var widgets=[['dock','🚀 App dock (his-103)'],['jk','⌨️ J/K navigation (his-114)'],['xp','🏆 XP tracking (his-094)']];
 el.innerHTML='<div class="q-label">Quantum categories (hiding a category filters its cards on next reload)</div><div data-r=cats></div>'
 +'<div class="q-label" style="margin-top:10px">Homepage widgets</div><div data-r=widgets></div>'
 +'<div class="q-out" data-r=out>Honest scope: this is a <b>local</b> marketplace — toggles persist in this browser only, nothing is downloaded or installed from a store, and no third-party code runs.</div>';
 function render(){var hidden=load('hidden-cats',[]),wstate=load('widgets',{});
  q(el,'[data-r=cats]').innerHTML=cats.map(function(c){
   return '<label class="q-row" style="gap:6px"><input type="checkbox" data-cat="'+esc(c)+'" '+(hidden.indexOf(c)<0?'checked':'')+'> '+esc(c)+'</label>';}).join('');
  qa(el,'[data-cat]').forEach(function(box){box.onchange=function(){var h=load('hidden-cats',[]);
   h=box.checked?h.filter(function(x){return x!==box.dataset.cat;}):h.concat([box.dataset.cat]);
   save('hidden-cats',h);applyCats();note(el,'🧩 Category <b>'+esc(box.dataset.cat)+'</b> '+(box.checked?'shown':'hidden')+'.');};});
  q(el,'[data-r=widgets]').innerHTML=widgets.map(function(w){
   return '<label class="q-row" style="gap:6px"><input type="checkbox" data-widget="'+w[0]+'" '+(wstate[w[0]]!==false?'checked':'')+'> '+esc(w[1])+'</label>';}).join('');
  qa(el,'[data-widget]').forEach(function(box){box.onchange=function(){var s=load('widgets',{});s[box.dataset.widget]=box.checked;save('widgets',s);
   if(box.dataset.widget==='jk')save('jk-nav',box.checked);
   if(box.dataset.widget==='dock'){save('dock-hidden',!box.checked);var d=document.getElementById('nexus-his-dock');if(d&&!box.checked)d.remove();}
   note(el,'🧩 Widget '+(box.checked?'enabled':'disabled')+' — some widgets fully apply on reload.');};});}
 function applyCats(){var hidden=load('hidden-cats',[]);
  qa(document,'.quantum-card[data-qid]').forEach(function(card){
   var f=(window.NexusQuantumFeatures||[]).filter(function(x){return x.id===card.dataset.qid;})[0];
   if(f)card.style.display=hidden.indexOf(f.cat)>-1?'none':'';});}
 render();applyCats();
});

/* 119 Ultra-Fast Static Core */
add('his-119','⚡','Ultra-Fast Static Core','Platform','Real measured sizes of Nexus core assets, fetched live from this host.',function(el){
 el.innerHTML='<div class="q-row"><button class="q-btn" data-a=measure>⚡ Measure core assets</button></div><div class="q-out" data-r=out>Fetches each core file and reports its true transfer size from this host — no made-up numbers. Quantum packs load as plain static JS; there is no build step or framework bundle.</div>';
 var ASSETS=['/','/styles.css','/quantum.css','/app.js','/quantum-1.js','/quantum-2.js','/quantum-3.js','/quantum-his3.js','/quantum.js'];
 q(el,'[data-a=measure]').onclick=function(){note(el,'⚡ Measuring…');var rows=[],total=0,done=0;
  ASSETS.forEach(function(path){var started=Date.now();
   fetch(path,{cache:'no-store'}).then(function(r){return r.blob().then(function(blob){
    rows.push([path,r.status,blob.size,Date.now()-started]);total+=blob.size;});})
   .catch(function(){rows.push([path,'failed',0,Date.now()-started]);})
   .then(function(){done++;if(done<ASSETS.length)return;
    rows.sort(function(a,b){return ASSETS.indexOf(a[0])-ASSETS.indexOf(b[0]);});
    note(el,'<table style="width:100%;border-collapse:collapse"><tr><th align="left">Asset</th><th>Status</th><th>Size</th><th>Fetch</th></tr>'
     +rows.map(function(r){return '<tr><td><code>'+esc(r[0])+'</code></td><td align="center">'+esc(r[1])+'</td><td align="right">'+(r[2]/1024).toFixed(1)+' KB</td><td align="right">'+r[3]+'ms</td></tr>';}).join('')
     +'</table><b>Total core: '+(total/1024).toFixed(1)+' KB</b> uncompressed as served. Honest note: feature packs are separate static files, so the browser caches them individually; first visit on a sleeping free host is dominated by cold start, not bytes.');});});};
});

/* 120 Open-Source Modular Architecture */
add('his-120','🏗️','Open-Source Modular Architecture','Platform','The Nexus module map, how widget blocks work, and a downloadable summary.',function(el){
 var MODULES=[['server.js','Node server: auth, /api/search, /api/ai streaming, stocks, weather, memory, agent, admin tools.'],
 ['public/app.js','Search core: bangs, custom engines, split-screen, streaks/badges, local QR generator, doodles.'],
 ['public/mega-*.js','Mega packs: search extras, AI tools, apps, fun (Tetris/Minesweeper/2048/gravity).'],
 ['public/ultra.js','Ultra tools: typing test, trivia, text utilities.'],
 ['public/galaxy.js · city.js · facility.js','Explorable worlds that host tool doors and scenes.'],
 ['public/thoughtmap.js','4D Thought-Map: AI concept graph over time (/thoughtmap).'],
 ['public/quantum-1/2/3.js + quantum-his*.js','Quantum feature packs: each registers {id, icon, name, cat, desc, mount(el)} blocks.'],
 ['public/quantum.js + quantum.css','Quantum shell: search, category filters, card grid, panel mounting.'],
 ['public/agent.html · memory.html · api.html','Agent, twin memory and developer API pages.']];
 el.innerHTML='<div class="q-out" style="margin-top:0">'+MODULES.map(function(m){return '<div style="margin:6px 0"><code>'+esc(m[0])+'</code><br>'+esc(m[1])+'</div>';}).join('')+'</div>'
 +'<div class="q-out"><b>How a widget block works:</b> a pack file pushes feature objects into <code>window.NexusQuantumFeatures</code> via <code>add(id, icon, name, cat, desc, mount)</code>. The shell renders a card per feature; clicking mounts the feature’s UI into a panel. Features use shared classes (<code>q-in, q-btn, q-out, q-row, q-label</code>), keep state in localStorage under their own prefix, escape user text, and call <code>/api/search</code> or <code>/api/ai</code> only when needed — so a new pack is just one more static JS file, no build step.</div>'
 +'<div class="q-row"><button class="q-btn" data-a=download>⬇ Download architecture summary (.md)</button></div><div class="q-out" data-r=out></div>';
 q(el,'[data-a=download]').onclick=function(){
  var md='# Nexus 2.0 — Modular Architecture\n\nGenerated '+new Date().toISOString()+'\n\n## Modules\n\n'
   +MODULES.map(function(m){return '- **'+m[0]+'** — '+m[1];}).join('\n')
   +'\n\n## Widget blocks\n\nEach Quantum pack registers features with `add(id, icon, name, cat, desc, mount)` into `window.NexusQuantumFeatures`. The shell (quantum.js) renders cards and mounts the clicked feature into a panel. Features share q-* classes, store state in localStorage under their own prefix, escape user text, and use `/api/search` / `/api/ai` on demand. Adding a pack = adding one static JS file; no build step.\n\n## Honest limits\n\nFree hosting sleeps and cold-starts; in-memory pieces (rooms, status) reset on restart; browser storage is per-device unless exported (his-106).\n';
  download('nexus-architecture.md',md,'text/markdown');
  note(el,'⬇ Architecture summary downloaded.');};
});
})();
