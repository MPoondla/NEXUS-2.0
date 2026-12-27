(function(){var F=window.NexusQuantumFeatures=window.NexusQuantumFeatures||[];function add(id,icon,name,cat,desc,mount){F.push({id:id,icon:icon,name:name,cat:cat,desc:desc,mount:mount});}
function esc(s){return String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');}
function q(el,s){return el.querySelector(s);} function qa(el,s){return Array.prototype.slice.call(el.querySelectorAll(s));}
function num(v,d){var n=parseFloat(v);return isFinite(n)?n:(d||0);}
function fmt(n,d){return Number(n||0).toLocaleString(undefined,{maximumFractionDigits:d==null?2:d,minimumFractionDigits:0});}
function save(k,v){try{localStorage.setItem('nexus2-q3-'+k,JSON.stringify(v));}catch(e){}}
function load(k,d){try{var v=localStorage.getItem('nexus2-q3-'+k);return v?JSON.parse(v):d;}catch(e){return d;}}
function shuffle(a){for(var i=a.length-1;i>0;i--){var j=Math.floor(Math.random()*(i+1));var t=a[i];a[i]=a[j];a[j]=t;}return a;}
var AC=null;function tone(f,dur,delay,type,vol){try{AC=AC||new (window.AudioContext||window.webkitAudioContext)();var t=AC.currentTime+(delay||0),o=AC.createOscillator(),g=AC.createGain();o.type=type||'sine';o.frequency.value=f;g.gain.setValueAtTime(vol||0.12,t);g.gain.exponentialRampToValueAtTime(0.001,t+(dur||0.25));o.connect(g);g.connect(AC.destination);o.start(t);o.stop(t+(dur||0.25)+0.02);}catch(e){}}
function alive(el){return document.body&&document.body.contains(el);}
function gridStyle(cols,gap){return 'display:grid;grid-template-columns:repeat('+cols+',1fr);gap:'+(gap||6)+'px;';}

/* 1 2048 */
add('q3-2048-mini','🔢','2048 Mini','Games','Slide and merge tiles to reach 2048.',function(el){
 el.innerHTML='<div class="q-row"><button class="q-btn" data-a="new">New game</button><span class="q-label" data-r="score"></span></div><div data-r="board" style="'+gridStyle(4,6)+'max-width:320px;margin:10px 0"></div><div class="q-row"><button class="q-btn" data-d="up">↑</button><button class="q-btn" data-d="left">←</button><button class="q-btn" data-d="down">↓</button><button class="q-btn" data-d="right">→</button></div><div class="q-out" data-r="out">Use buttons or arrow keys after clicking here.</div>';
 el.tabIndex=0;var b,score,best=load('2048-best',0),over,won;
 function empty(){var e=[];b.forEach(function(v,i){if(!v)e.push(i);});return e;}
 function spawn(){var e=empty();if(e.length)b[e[Math.floor(Math.random()*e.length)]]=Math.random()<0.9?2:4;}
 function draw(msg){q(el,'[data-r=score]').textContent='Score '+score+' · Best '+best;
  q(el,'[data-r=board]').innerHTML=b.map(function(v){var c=v?('hsl('+(45-Math.log2(v)*12)+' 75% '+(88-Math.min(45,Math.log2(v)*4))+'%)'):'#eee';return '<div style="aspect-ratio:1;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:22px;border-radius:8px;background:'+c+'">'+(v||'')+'</div>';}).join('');
  if(msg)q(el,'[data-r=out]').textContent=msg;}
 function slide(line){var a=line.filter(Boolean),out=[];for(var i=0;i<a.length;i++){if(a[i]===a[i+1]){out.push(a[i]*2);score+=a[i]*2;if(a[i]*2===2048)won=true;i++;}else out.push(a[i]);}while(out.length<4)out.push(0);return out;}
 function move(dir){if(over)return;var old=b.slice();
  for(var i=0;i<4;i++){var idx=[],line=[];for(var j=0;j<4;j++){var k=dir==='left'?i*4+j:dir==='right'?i*4+(3-j):dir==='up'?j*4+i:(3-j)*4+i;idx.push(k);line.push(b[k]);}
   var s=slide(line);idx.forEach(function(k,j){b[k]=s[j];});}
  if(old.join()===b.join()){draw('No move that way.');return;}spawn();
  if(score>best){best=score;save('2048-best',best);}
  over=!empty().length&&!b.some(function(v,i){return (i%4<3&&v===b[i+1])||(i<12&&v===b[i+4]);});
  draw(won?'🎉 You made 2048! Keep going.':over?'Game over — score '+score+'. Start a new game.':'Score '+score);}
 function reset(){b=Array(16).fill(0);score=0;over=false;won=false;spawn();spawn();draw('Merge matching tiles.');}
 qa(el,'[data-d]').forEach(function(x){x.onclick=function(){move(x.dataset.d);};});
 q(el,'[data-a=new]').onclick=reset;
 el.onkeydown=function(e){var m={ArrowUp:'up',ArrowDown:'down',ArrowLeft:'left',ArrowRight:'right'};if(m[e.key]){e.preventDefault();move(m[e.key]);}};
 reset();
});

/* 2 Minesweeper */
add('q3-minesweeper-mini','💣','Minesweeper Mini','Games','Clear the 8×8 field without hitting a mine.',function(el){
 el.innerHTML='<div class="q-row"><button class="q-btn" data-a="new">New</button><button class="q-btn" data-a="flag">🚩 Flag: off</button><span class="q-label" data-r="info"></span></div><div data-r="board" style="'+gridStyle(8,3)+'max-width:340px;margin:10px 0"></div><div class="q-out" data-r="out">First click is always safe. Reveal every safe square to win.</div>';
 var mines,open,flags,started,dead,flagMode=false,N=64,M=10;
 function nb(i){var x=i%8,y=(i/8)|0,r=[];for(var dy=-1;dy<2;dy++)for(var dx=-1;dx<2;dx++){if(!dx&&!dy)continue;var X=x+dx,Y=y+dy;if(X>=0&&X<8&&Y>=0&&Y<8)r.push(Y*8+X);}return r;}
 function count(i){return nb(i).filter(function(j){return mines[j];}).length;}
 function draw(msg){var left=M-flags.filter(Boolean).length;q(el,'[data-r=info]').textContent='Mines left ~'+left+' · Open '+open.filter(Boolean).length+'/54';
  q(el,'[data-r=board]').innerHTML=Array.from({length:N},function(_,i){var t='',bg='#cbd5e1';if(flags[i]&&!open[i])t='🚩';if(open[i]){bg=mines[i]?'#fca5a5':'#f8fafc';t=mines[i]?'💣':(count(i)||'');}return '<button data-i="'+i+'" style="aspect-ratio:1;border:1px solid #94a3b8;border-radius:4px;background:'+bg+';font-weight:800;cursor:pointer;padding:0">'+t+'</button>';}).join('');
  qa(el,'[data-i]').forEach(function(x){x.onclick=function(){click(+x.dataset.i);};x.oncontextmenu=function(e){e.preventDefault();toggleFlag(+x.dataset.i);};});
  if(msg)q(el,'[data-r=out]').textContent=msg;}
 function toggleFlag(i){if(dead||open[i])return;flags[i]=!flags[i];draw();}
 function click(i){if(dead||open[i])return;if(flagMode){toggleFlag(i);return;}
  if(!started){started=true;var safe=nb(i).concat(i);var pool=shuffle(Array.from({length:N},function(_,j){return j;}).filter(function(j){return safe.indexOf(j)<0;}));pool.slice(0,M).forEach(function(j){mines[j]=true;});}
  if(mines[i]){dead=true;mines.forEach(function(m,j){if(m)open[j]=true;});draw('💥 Boom! Game over.');return;}
  (function flood(j){if(open[j]||flags[j])return;open[j]=true;if(!count(j))nb(j).forEach(flood);})(i);
  if(open.filter(Boolean).length===N-M){dead=true;draw('🏆 Field cleared — you win!');}else draw();}
 function reset(){mines=Array(N).fill(false);open=Array(N).fill(false);flags=Array(N).fill(false);started=false;dead=false;draw('First click is always safe.');}
 q(el,'[data-a=new]').onclick=reset;
 q(el,'[data-a=flag]').onclick=function(){flagMode=!flagMode;this.textContent='🚩 Flag: '+(flagMode?'on':'off');};
 reset();
});

/* 3 Memory pairs */
add('q3-memory-pairs','🃏','Memory Pairs','Games','Flip cards and match all eight pairs.',function(el){
 el.innerHTML='<div class="q-row"><button class="q-btn" data-a="new">Shuffle</button><span class="q-label" data-r="info"></span></div><div data-r="board" style="'+gridStyle(4,6)+'max-width:320px;margin:10px 0"></div><div class="q-out" data-r="out">Find every pair in as few moves as you can.</div>';
 var cards,up,matched,moves,lock,best=load('memory-best',0);
 function draw(msg){q(el,'[data-r=info]').textContent='Moves '+moves+' · Pairs '+matched+'/8'+(best?' · Best '+best:'');
  q(el,'[data-r=board]').innerHTML=cards.map(function(c,i){var show=c.done||up.indexOf(i)>-1;return '<button data-i="'+i+'" style="aspect-ratio:1;font-size:30px;border-radius:10px;border:1px solid #94a3b8;background:'+(c.done?'#bbf7d0':show?'#fff':'#334155')+';cursor:pointer">'+(show?c.e:'?')+'</button>';}).join('');
  qa(el,'[data-i]').forEach(function(x){x.onclick=function(){flip(+x.dataset.i);};});if(msg)q(el,'[data-r=out]').textContent=msg;}
 function flip(i){if(lock||cards[i].done||up.indexOf(i)>-1)return;up.push(i);draw();
  if(up.length===2){moves++;var a=up[0],b=up[1];
   if(cards[a].e===cards[b].e){cards[a].done=cards[b].done=true;matched++;up=[];tone(720,0.15);
    if(matched===8){if(!best||moves<best){best=moves;save('memory-best',best);}draw('🏆 All pairs found in '+moves+' moves!');}else draw('Match!');}
   else{lock=true;setTimeout(function(){up=[];lock=false;if(alive(el))draw('No match — remember those spots.');},750);}}}
 function reset(){var em=shuffle(['🍎','🚀','🐢','🎸','🌙','🍕','🦋','⚽']);cards=shuffle(em.concat(em).map(function(e){return{e:e,done:false};}));up=[];matched=0;moves=0;lock=false;draw('Find every pair.');}
 q(el,'[data-a=new]').onclick=reset;reset();
});

/* 4 Reaction */
add('q3-reaction-time','⚡','Reaction Time Test','Games','Wait for green, then click as fast as you can.',function(el){
 el.innerHTML='<button data-r="pad" style="width:100%;height:180px;border:0;border-radius:14px;background:#334155;color:#fff;font-size:22px;font-weight:800;cursor:pointer">Click to start</button><div class="q-out" data-r="out" style="margin-top:8px"></div>';
 var state='idle',t0,timer,times=load('reaction-times',[]);
 function show(){var best=times.length?Math.min.apply(null,times):null,avg=times.length?Math.round(times.reduce(function(a,b){return a+b;},0)/times.length):null;
  q(el,'[data-r=out]').textContent=times.length?('Attempts '+times.length+' · Best '+best+' ms · Average '+avg+' ms · Last '+times[times.length-1]+' ms'):'Your best and average will be saved here.';}
 q(el,'[data-r=pad]').onclick=function(){var pad=this;
  if(state==='idle'||state==='done'){state='wait';pad.style.background='#b91c1c';pad.textContent='Wait for green…';
   timer=setTimeout(function(){if(!alive(el))return;state='go';t0=performance.now();pad.style.background='#16a34a';pad.textContent='CLICK!';},900+Math.random()*2600);}
  else if(state==='wait'){clearTimeout(timer);state='idle';pad.style.background='#334155';pad.textContent='Too soon! Click to retry';}
  else if(state==='go'){var ms=Math.round(performance.now()-t0);times.push(ms);times=times.slice(-30);save('reaction-times',times);state='done';pad.style.background='#334155';pad.textContent=ms+' ms — click to go again';show();}};
 show();
});

/* 5 Aim trainer */
add('q3-aim-trainer','🎯','Aim Trainer','Games','Hit 20 targets as fast and accurately as you can.',function(el){
 el.innerHTML='<div class="q-row"><button class="q-btn" data-a="start">Start</button><span class="q-label" data-r="info">20 targets</span></div><div data-r="arena" style="position:relative;height:240px;background:#0f172a;border-radius:12px;margin:10px 0;overflow:hidden;cursor:crosshair"></div><div class="q-out" data-r="out">Click Start, then click each red target. Misses hurt accuracy.</div>';
 var hits,shots,t0,playing=false,target=null,best=load('aim-best',0);
 function place(){var ar=q(el,'[data-r=arena]');ar.innerHTML='';target=document.createElement('button');var s=34+Math.random()*22;
  target.style.cssText='position:absolute;width:'+s+'px;height:'+s+'px;border-radius:50%;border:4px solid #fff;background:#ef4444;cursor:pointer;padding:0';
  target.style.left=(Math.random()*Math.max(10,ar.clientWidth-s))+'px';target.style.top=(Math.random()*Math.max(10,ar.clientHeight-s))+'px';
  target.onclick=function(e){e.stopPropagation();if(!playing)return;shots++;hits++;tone(600+hits*15,0.08);
   q(el,'[data-r=info]').textContent='Hits '+hits+'/20 · Accuracy '+Math.round(hits/shots*100)+'%';
   if(hits>=20){playing=false;var sec=(performance.now()-t0)/1000;if(!best||sec<best){best=sec;save('aim-best',best);}ar.innerHTML='';q(el,'[data-r=out]').textContent='🏁 '+sec.toFixed(2)+'s · accuracy '+Math.round(hits/shots*100)+'% · best '+best.toFixed(2)+'s';}
   else place();};
  ar.appendChild(target);}
 q(el,'[data-r=arena]').onclick=function(){if(playing){shots++;q(el,'[data-r=info]').textContent='Hits '+hits+'/20 · Accuracy '+Math.round(hits/Math.max(1,shots)*100)+'%';}};
 q(el,'[data-a=start]').onclick=function(){hits=0;shots=0;playing=true;t0=performance.now();q(el,'[data-r=out]').textContent='Go!';place();};
 if(best)q(el,'[data-r=out]').textContent='Best time: '+best.toFixed(2)+'s. Click Start to beat it.';
});

/* 6 Snake */
add('q3-snake','🐍','Snake','Games','Eat apples, grow longer, do not bite yourself.',function(el){
 el.innerHTML='<div class="q-row"><button class="q-btn" data-a="start">Start / restart</button><button class="q-btn" data-a="pause">Pause</button><span class="q-label" data-r="info"></span></div><canvas data-r="cv" width="320" height="320" style="width:min(100%,340px);background:#052e16;border-radius:12px;margin:10px 0;display:block"></canvas><div class="q-row"><button class="q-btn" data-d="0,-1">↑</button><button class="q-btn" data-d="-1,0">←</button><button class="q-btn" data-d="1,0">→</button><button class="q-btn" data-d="0,1">↓</button></div><div class="q-out" data-r="out">Arrow keys work after clicking the game.</div>';
 el.tabIndex=0;var cv=q(el,'[data-r=cv]'),ctx=cv.getContext('2d'),snake,dir,next,food,score,timer=null,best=load('snake-best',0),paused=false;
 function placeFood(){do{food={x:(Math.random()*20)|0,y:(Math.random()*20)|0};}while(snake.some(function(s){return s.x===food.x&&s.y===food.y;}));}
 function draw(){ctx.fillStyle='#052e16';ctx.fillRect(0,0,320,320);ctx.font='15px sans-serif';ctx.fillText('🍎',food.x*16+1,food.y*16+14);
  snake.forEach(function(s,i){ctx.fillStyle=i?'#22c55e':'#bbf7d0';ctx.beginPath();ctx.roundRect(s.x*16+1,s.y*16+1,14,14,4);ctx.fill();});
  q(el,'[data-r=info]').textContent='Score '+score+' · Length '+snake.length+' · Best '+best;}
 function step(){if(!alive(el)){clearInterval(timer);return;}if(paused)return;dir=next;var head={x:snake[0].x+dir.x,y:snake[0].y+dir.y};
  if(head.x<0||head.y<0||head.x>19||head.y>19||snake.some(function(s){return s.x===head.x&&s.y===head.y;})){clearInterval(timer);timer=null;
   if(score>best){best=score;save('snake-best',best);}draw();q(el,'[data-r=out]').textContent='💀 Game over — score '+score+'.';return;}
  snake.unshift(head);if(head.x===food.x&&head.y===food.y){score+=10;tone(800,0.08);placeFood();}else snake.pop();draw();}
 function start(){snake=[{x:10,y:10},{x:9,y:10},{x:8,y:10}];dir={x:1,y:0};next=dir;score=0;paused=false;placeFood();draw();q(el,'[data-r=out]').textContent='Eat the apples!';clearInterval(timer);timer=setInterval(step,140);}
 function turn(x,y){if(dir.x!==-x||dir.y!==-y)next={x:x,y:y};}
 qa(el,'[data-d]').forEach(function(b){b.onclick=function(){var p=b.dataset.d.split(',');turn(+p[0],+p[1]);};});
 el.onkeydown=function(e){var m={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]};if(m[e.key]){e.preventDefault();turn(m[e.key][0],m[e.key][1]);}};
 q(el,'[data-a=start]').onclick=start;
 q(el,'[data-a=pause]').onclick=function(){paused=!paused;this.textContent=paused?'Resume':'Pause';};
 snake=[{x:10,y:10},{x:9,y:10},{x:8,y:10}];dir={x:1,y:0};next=dir;score=0;placeFood();draw();
});

/* 7 Block stacker */
add('q3-block-stacker','🧱','Block Stacker','Games','Tetris-lite: stack falling blocks and clear lines.',function(el){
 el.innerHTML='<div class="q-row"><button class="q-btn" data-a="start">Start / restart</button><span class="q-label" data-r="info"></span></div><canvas data-r="cv" width="200" height="320" style="width:200px;background:#111827;border-radius:10px;margin:10px 0;display:block"></canvas><div class="q-row"><button class="q-btn" data-a="left">←</button><button class="q-btn" data-a="right">→</button><button class="q-btn" data-a="rot">⟳ Rotate</button><button class="q-btn" data-a="down">↓</button><button class="q-btn" data-a="drop">Drop</button></div><div class="q-out" data-r="out">Arrow keys + space also work after clicking here.</div>';
 el.tabIndex=0;var W=10,H=16,cv=q(el,'[data-r=cv]'),ctx=cv.getContext('2d'),board,piece,score,lines,timer=null;
 var SHAPES=[[[1,1,1,1]],[[1,1],[1,1]],[[0,1,0],[1,1,1]],[[1,0,0],[1,1,1]],[[0,0,1],[1,1,1]],[[0,1,1],[1,1,0]],[[1,1,0],[0,1,1]]];
 var COLORS=['#22d3ee','#facc15','#c084fc','#60a5fa','#fb923c','#4ade80','#f87171'];
 function collide(p,dx,dy,shape){shape=shape||p.s;for(var y=0;y<shape.length;y++)for(var x=0;x<shape[y].length;x++)if(shape[y][x]){var X=p.x+x+(dx||0),Y=p.y+y+(dy||0);if(X<0||X>=W||Y>=H||(Y>=0&&board[Y][X]))return true;}return false;}
 function spawn(){var i=(Math.random()*SHAPES.length)|0;piece={s:SHAPES[i].map(function(r){return r.slice();}),x:3,y:-1,c:COLORS[i]};
  if(collide(piece,0,1)){clearInterval(timer);timer=null;q(el,'[data-r=out]').textContent='Game over — score '+score+', lines '+lines+'.';}}
 function draw(){ctx.fillStyle='#111827';ctx.fillRect(0,0,200,320);
  board.forEach(function(row,y){row.forEach(function(v,x){if(v){ctx.fillStyle=v;ctx.fillRect(x*20+1,y*20+1,18,18);}});});
  if(piece)piece.s.forEach(function(row,y){row.forEach(function(v,x){if(v&&piece.y+y>=0){ctx.fillStyle=piece.c;ctx.fillRect((piece.x+x)*20+1,(piece.y+y)*20+1,18,18);}});});
  q(el,'[data-r=info]').textContent='Score '+score+' · Lines '+lines;}
 function lock(){piece.s.forEach(function(row,y){row.forEach(function(v,x){if(v&&piece.y+y>=0)board[piece.y+y][piece.x+x]=piece.c;});});
  var cleared=0;board=board.filter(function(r){if(r.every(Boolean)){cleared++;return false;}return true;});
  while(board.length<H)board.unshift(Array(W).fill(0));lines+=cleared;score+=cleared*cleared*100+10;spawn();draw();}
 function tick(){if(!alive(el)){clearInterval(timer);return;}if(!piece)return;if(collide(piece,0,1))lock();else{piece.y++;draw();}}
 function act(a){if(!piece||!timer)return;
  if(a==='left'&&!collide(piece,-1,0))piece.x--;
  if(a==='right'&&!collide(piece,1,0))piece.x++;
  if(a==='down'){if(collide(piece,0,1))lock();else piece.y++;}
  if(a==='drop'){while(!collide(piece,0,1))piece.y++;lock();return;}
  if(a==='rot'){var s=piece.s[0].map(function(_,i){return piece.s.map(function(r){return r[i];}).reverse();});if(!collide(piece,0,0,s))piece.s=s;}
  draw();}
 qa(el,'[data-a]').forEach(function(b){if(b.dataset.a!=='start')b.onclick=function(){act(b.dataset.a);};});
 el.onkeydown=function(e){var m={ArrowLeft:'left',ArrowRight:'right',ArrowDown:'down',ArrowUp:'rot',' ':'drop'};if(m[e.key]){e.preventDefault();act(m[e.key]);}};
 q(el,'[data-a=start]').onclick=function(){board=Array.from({length:H},function(){return Array(W).fill(0);});score=0;lines=0;spawn();draw();q(el,'[data-r=out]').textContent='Clear full lines!';clearInterval(timer);timer=setInterval(tick,550);};
 board=Array.from({length:H},function(){return Array(W).fill(0);});score=0;lines=0;piece=null;draw();
});

/* 8 Connect Four */
add('q3-connect-four','🔴','Connect Four vs AI','Games','Drop discs and connect four before the computer.',function(el){
 el.innerHTML='<div class="q-row"><button class="q-btn" data-a="new">New game</button><span class="q-label" data-r="info"></span></div><div data-r="board" style="'+gridStyle(7,4)+'max-width:360px;margin:10px 0;background:#1d4ed8;padding:8px;border-radius:12px"></div><div class="q-out" data-r="out">You are red. Click a column to drop.</div>';
 var b,over,wins=load('c4-wins',{you:0,ai:0,draw:0});
 function dropAt(board,col,p){for(var y=5;y>=0;y--)if(!board[y*7+col]){board[y*7+col]=p;return y;}return -1;}
 function winner(board){var dirs=[[1,0],[0,1],[1,1],[1,-1]];
  for(var y=0;y<6;y++)for(var x=0;x<7;x++){var p=board[y*7+x];if(!p)continue;
   for(var d=0;d<4;d++){var ok=true;for(var k=1;k<4;k++){var X=x+dirs[d][0]*k,Y=y+dirs[d][1]*k;if(X<0||X>6||Y<0||Y>5||board[Y*7+X]!==p){ok=false;break;}}if(ok)return p;}}return 0;}
 function draw(msg){q(el,'[data-r=info]').textContent='You '+wins.you+' · AI '+wins.ai+' · Draws '+wins.draw;
  q(el,'[data-r=board]').innerHTML=b.map(function(v,i){return '<button data-c="'+(i%7)+'" style="aspect-ratio:1;border-radius:50%;border:0;background:'+(v===1?'#ef4444':v===2?'#facc15':'#eff6ff')+';cursor:pointer"></button>';}).join('');
  qa(el,'[data-c]').forEach(function(x){x.onclick=function(){play(+x.dataset.c);};});if(msg)q(el,'[data-r=out]').textContent=msg;}
 function finish(w){over=true;if(w===1)wins.you++;else if(w===2)wins.ai++;else wins.draw++;save('c4-wins',wins);
  draw(w===1?'🏆 Four in a row — you win!':w===2?'AI wins this round.':'Draw — board full.');}
 function aiMove(){var cols=[3,2,4,1,5,0,6].filter(function(c){return !b[c];});if(!cols.length)return finish(0);
  var pick=null;
  [2,1].forEach(function(p){if(pick!=null)return;cols.forEach(function(c){if(pick!=null)return;var copy=b.slice();dropAt(copy,c,p);if(winner(copy)===p)pick=c;});});
  if(pick==null)pick=cols[Math.random()<0.65?0:(Math.random()*cols.length)|0];
  dropAt(b,pick,2);var w=winner(b);if(w||b.every(Boolean))finish(w);else draw('Your turn.');}
 function play(c){if(over||b[c])return;dropAt(b,c,1);var w=winner(b);if(w||b.every(Boolean)){finish(w);return;}draw('AI is thinking…');setTimeout(function(){if(alive(el)&&!over)aiMove();},350);}
 function reset(){b=Array(42).fill(0);over=false;draw('You are red. Click a column to drop.');}
 q(el,'[data-a=new]').onclick=reset;reset();
});

/* 9 Checkers lite */
add('q3-checkers-lite','♟️','Checkers Lite','Games','Capture the computer pieces; kings move both ways.',function(el){
 el.innerHTML='<div class="q-row"><button class="q-btn" data-a="new">New game</button><span class="q-label" data-r="info"></span></div><div data-r="board" style="'+gridStyle(8,0)+'max-width:360px;margin:10px 0;border:2px solid #78350f"></div><div class="q-out" data-r="out">You are red (bottom). Click a piece, then a highlighted square.</div>';
 var b,sel,over; // 1 you,2 ai,3 your king,4 ai king
 function owner(v){return v===1||v===3?1:v?2:0;}
 function movesFor(i,board){board=board||b;var v=board[i],x=i%8,y=(i/8)|0,dirs=[];
  if(v===1||v===3||v===4)dirs.push([-1,-1],[1,-1]);if(v===2||v===3||v===4)dirs.push([-1,1],[1,1]);
  var out=[];dirs.forEach(function(d){var X=x+d[0],Y=y+d[1];if(X<0||X>7||Y<0||Y>7)return;var j=Y*8+X;
   if(!board[j])out.push({from:i,to:j,cap:-1});
   else if(owner(board[j])!==owner(v)){var X2=x+d[0]*2,Y2=y+d[1]*2;if(X2>=0&&X2<8&&Y2>=0&&Y2<8&&!board[Y2*8+X2])out.push({from:i,to:Y2*8+X2,cap:j});}});
  return out;}
 function allMoves(p,board){var r=[];(board||b).forEach(function(v,i){if(owner(v)===p)r=r.concat(movesFor(i,board));});return r;}
 function apply(m,board){board=board||b;var v=board[m.from];board[m.from]=0;if(m.cap>=0)board[m.cap]=0;
  var y=(m.to/8)|0;if(v===1&&y===0)v=3;if(v===2&&y===7)v=4;board[m.to]=v;}
 function counts(){return{you:b.filter(function(v){return owner(v)===1;}).length,ai:b.filter(function(v){return owner(v)===2;}).length};}
 function draw(msg){var c=counts(),targets=sel>=0?movesFor(sel).map(function(m){return m.to;}):[];
  q(el,'[data-r=info]').textContent='You '+c.you+' · AI '+c.ai;
  q(el,'[data-r=board]').innerHTML=b.map(function(v,i){var x=i%8,y=(i/8)|0,dark=(x+y)%2===1;
   var piece=v?'<span style="display:inline-flex;width:78%;height:78%;border-radius:50%;align-items:center;justify-content:center;background:'+(owner(v)===1?'#dc2626':'#111827')+';color:#fff;font-size:18px;border:2px solid #fff3">'+(v>2?'♛':'●')+'</span>':'';
   return '<button data-i="'+i+'" style="aspect-ratio:1;border:0;padding:0;background:'+(targets.indexOf(i)>-1?'#86efac':sel===i?'#fde68a':dark?'#b45309':'#fde68a')+';cursor:pointer;display:flex;align-items:center;justify-content:center">'+piece+'</button>';}).join('');
  qa(el,'[data-i]').forEach(function(x){x.onclick=function(){click(+x.dataset.i);};});if(msg)q(el,'[data-r=out]').textContent=msg;}
 function endCheck(){var c=counts();if(!c.ai||!allMoves(2).length){over=true;draw('🏆 You win!');return true;}
  if(!c.you||!allMoves(1).length){over=true;draw('AI wins. Try again!');return true;}return false;}
 function aiTurn(){if(over||endCheck())return;var ms=allMoves(2);var caps=ms.filter(function(m){return m.cap>=0;});
  var m=(caps.length?caps:ms)[(Math.random()*(caps.length?caps.length:ms.length))|0];apply(m);sel=-1;
  if(!endCheck())draw(caps.length?'AI captured a piece. Your turn.':'Your turn.');}
 function click(i){if(over)return;
  if(sel>=0){var m=movesFor(sel).filter(function(x){return x.to===i;})[0];
   if(m){apply(m);sel=-1;draw('AI is thinking…');if(!endCheck())setTimeout(function(){if(alive(el))aiTurn();},400);return;}}
  if(owner(b[i])===1){sel=i;draw(movesFor(i).length?'Now click a green square.':'That piece has no move.');}
  else{sel=-1;draw();}}
 function reset(){b=Array(64).fill(0);sel=-1;over=false;
  for(var y=0;y<8;y++)for(var x=0;x<8;x++)if((x+y)%2===1){if(y<3)b[y*8+x]=2;if(y>4)b[y*8+x]=1;}
  draw('You are red (bottom). Click a piece, then a highlighted square.');}
 q(el,'[data-a=new]').onclick=reset;reset();
});

/* 10 Dice poker */
add('q3-dice-poker','🎲','Dice Poker','Games','Five dice, three rolls, bank the best hand over 5 rounds.',function(el){
 el.innerHTML='<div data-r="dice" class="q-row" style="font-size:44px"></div><div class="q-row"><button class="q-btn" data-a="roll">Roll</button><button class="q-btn" data-a="bank">Bank hand</button><span class="q-label" data-r="info"></span></div><div class="q-out" data-r="out" style="margin-top:8px">Click dice to hold them between rolls.</div>';
 var dice,held,rolls,round,total,best=load('dice-poker-best',0),faces=['','⚀','⚁','⚂','⚃','⚄','⚅'];
 function evaluate(){var c={};dice.forEach(function(d){c[d]=(c[d]||0)+1;});var counts=Object.values(c).sort(function(a,b){return b-a;});
  var uniq=Object.keys(c).map(Number).sort(function(a,b){return a-b;});
  var straight=uniq.length===5&&(uniq[4]-uniq[0]===4);
  if(counts[0]===5)return['Five of a kind',100];if(counts[0]===4)return['Four of a kind',60];
  if(counts[0]===3&&counts[1]===2)return['Full house',50];if(straight)return['Straight',45];
  if(counts[0]===3)return['Three of a kind',30];if(counts[0]===2&&counts[1]===2)return['Two pair',20];
  if(counts[0]===2)return['One pair',10];return['High die '+Math.max.apply(null,dice),Math.max.apply(null,dice)];}
 function draw(msg){q(el,'[data-r=dice]').innerHTML=dice.map(function(d,i){return '<button data-i="'+i+'" title="hold" style="font-size:48px;background:'+(held[i]?'#fde68a':'transparent')+';border:2px solid '+(held[i]?'#d97706':'transparent')+';border-radius:10px;cursor:pointer;padding:0 4px">'+faces[d]+'</button>';}).join('');
  qa(el,'[data-i]').forEach(function(x){x.onclick=function(){if(rolls>0&&rolls<3){held[+x.dataset.i]=!held[+x.dataset.i];draw();}};});
  var ev=rolls?evaluate():null;
  q(el,'[data-r=info]').textContent='Round '+Math.min(round,5)+'/5 · Rolls left '+(3-rolls)+' · Total '+total+(best?' · Best '+best:'');
  q(el,'[data-r=out]').textContent=msg||(ev?('Current: '+ev[0]+' = '+ev[1]+' pts. Hold dice and roll, or bank.'):'Click Roll to start the round.');}
 function newRound(){dice=[1,1,1,1,1];held=[false,false,false,false,false];rolls=0;}
 q(el,'[data-a=roll]').onclick=function(){if(round>5){round=1;total=0;newRound();}
  if(rolls>=3){draw('No rolls left — bank this hand.');return;}
  dice=dice.map(function(d,i){return held[i]&&rolls>0?d:1+((Math.random()*6)|0);});rolls++;tone(400,0.07);draw();};
 q(el,'[data-a=bank]').onclick=function(){if(!rolls){draw('Roll first!');return;}var ev=evaluate();total+=ev[1];
  if(round>=5){round=6;if(total>best){best=total;save('dice-poker-best',best);}draw('🏁 Final total '+total+' (best '+best+'). Click Roll for a new game.');}
  else{round++;newRound();draw('Banked '+ev[0]+' for '+ev[1]+'. Round '+round+' — roll!');}};
 round=1;total=0;newRound();draw();
});

/* 11 Slot machine */
add('q3-slot-machine','🎰','Slot Machine Fun','Games','Play-money slots — match symbols to win credits.',function(el){
 el.innerHTML='<div data-r="reels" style="font-size:64px;text-align:center;letter-spacing:12px;padding:12px;background:#111827;border-radius:14px">🍒🍋⭐</div><div class="q-row" style="margin-top:10px"><label class="q-label">Bet <select class="q-in" data-r="bet"><option>5</option><option selected>10</option><option>25</option><option>50</option></select></label><button class="q-btn" data-a="spin">Spin</button><button class="q-btn" data-a="reset">Reset credits</button><span class="q-label" data-r="info"></span></div><div class="q-out" data-r="out" style="margin-top:8px">Three of a kind pays big. Any pair pays 2×. No real money, ever.</div>';
 var syms=['🍒','🍋','🔔','⭐','🍇','💎','7️⃣'],credits=load('slots-credits',200),spinning=false;
 function info(){q(el,'[data-r=info]').textContent='Credits: '+credits;}
 q(el,'[data-a=reset]').onclick=function(){credits=200;save('slots-credits',credits);info();q(el,'[data-r=out]').textContent='Credits reset to 200.';};
 q(el,'[data-a=spin]').onclick=function(){if(spinning)return;var bet=+q(el,'[data-r=bet]').value;
  if(credits<bet){q(el,'[data-r=out]').textContent='Not enough credits — reset to keep playing.';return;}
  credits-=bet;spinning=true;info();var ticks=0;
  var iv=setInterval(function(){if(!alive(el)){clearInterval(iv);return;}
   var r=[0,0,0].map(function(){return syms[(Math.random()*syms.length)|0];});
   q(el,'[data-r=reels]').textContent=r.join('');ticks++;
   if(ticks>12){clearInterval(iv);spinning=false;var win=0,label='No match.';
    if(r[0]===r[1]&&r[1]===r[2]){var mult=r[0]==='7️⃣'?50:r[0]==='💎'?30:15;win=bet*mult;label='🎉 JACKPOT! Three '+r[0]+' pays '+win+'!';tone(880,0.3);tone(1174,0.3,0.15);}
    else if(r[0]===r[1]||r[1]===r[2]||r[0]===r[2]){win=bet*2;label='Pair! You win '+win+'.';tone(660,0.15);}
    credits+=win;save('slots-credits',credits);info();
    q(el,'[data-r=out]').textContent=label+' Credits: '+credits+(credits===0?' — reset to play again.':'');}},70);};
 info();
});

/* 12 Wheel of names */
add('q3-wheel-of-names','🎡','Wheel of Names','Games','Spin a wheel to pick a fair winner from your list.',function(el){
 el.innerHTML='<textarea class="q-in" data-r="names" rows="4" style="width:100%">Alex\nSam\nJordan\nTaylor\nRiley\nCasey</textarea><div class="q-row" style="margin:8px 0"><button class="q-btn" data-a="spin">Spin the wheel</button><span class="q-label">▼ pointer at top</span></div><canvas data-r="cv" width="320" height="320" style="width:min(100%,340px);display:block"></canvas><div class="q-out" data-r="out">One name per line, then spin.</div>';
 var cv=q(el,'[data-r=cv]'),ctx=cv.getContext('2d'),rot=0,spinning=false;
 function names(){return q(el,'[data-r=names]').value.split('\n').map(function(s){return s.trim();}).filter(Boolean).slice(0,24);}
 function draw(){var ns=names();ctx.clearRect(0,0,320,320);if(!ns.length)return;var seg=Math.PI*2/ns.length;
  ns.forEach(function(n,i){var a=rot+i*seg;ctx.beginPath();ctx.moveTo(160,160);ctx.arc(160,160,150,a,a+seg);ctx.closePath();
   ctx.fillStyle='hsl('+(i*360/ns.length)+' 70% 60%)';ctx.fill();ctx.strokeStyle='#fff';ctx.stroke();
   ctx.save();ctx.translate(160,160);ctx.rotate(a+seg/2);ctx.fillStyle='#111';ctx.font='bold 14px sans-serif';ctx.textAlign='right';ctx.fillText(n.slice(0,14),140,5);ctx.restore();});
  ctx.beginPath();ctx.arc(160,160,26,0,7);ctx.fillStyle='#111827';ctx.fill();
  ctx.fillStyle='#111827';ctx.beginPath();ctx.moveTo(148,2);ctx.lineTo(172,2);ctx.lineTo(160,26);ctx.fill();}
 q(el,'[data-r=names]').oninput=draw;
 q(el,'[data-a=spin]').onclick=function(){var ns=names();if(ns.length<2){q(el,'[data-r=out]').textContent='Add at least two names.';return;}
  if(spinning)return;spinning=true;var start=rot,total=Math.PI*2*(5+Math.random()*3),t0=performance.now();
  (function anim(t){if(!alive(el))return;var p=Math.min(1,(t-t0)/3600),ease=1-Math.pow(1-p,3);rot=start+total*ease;draw();
   if(p<1)requestAnimationFrame(anim);else{spinning=false;var seg=Math.PI*2/ns.length;
    var idx=Math.floor(((-Math.PI/2-rot)%(Math.PI*2)+Math.PI*2)%(Math.PI*2)/seg)%ns.length;
    q(el,'[data-r=out]').textContent='🏆 Winner: '+ns[idx];tone(880,0.25);}})(t0);};
 draw();
});

/* 13 Bingo */
add('q3-bingo-card','🅱️','Bingo Card & Caller','Games','Generate a card, call numbers, mark a line to win.',function(el){
 el.innerHTML='<div class="q-row"><button class="q-btn" data-a="card">New card</button><button class="q-btn" data-a="call">Call number</button><span class="q-label" data-r="info"></span></div><div data-r="board" style="'+gridStyle(5,4)+'max-width:330px;margin:10px 0"></div><div class="q-out" data-r="out">Called numbers glow — click your squares to mark them. Complete any row, column or diagonal.</div>';
 var card,marked,called,last;
 function draw(msg){q(el,'[data-r=info]').textContent='Called '+called.length+'/75'+(last?' · Last: '+'BINGO'[(last-1)/15|0]+last:'');
  var head='BINGO'.split('').map(function(c){return '<div style="text-align:center;font-weight:900;font-size:20px">'+c+'</div>';}).join('');
  q(el,'[data-r=board]').innerHTML=head+card.map(function(n,i){var isCalled=n===0||called.indexOf(n)>-1;
   return '<button data-i="'+i+'" style="aspect-ratio:1;border-radius:8px;border:2px solid '+(isCalled?'#16a34a':'#cbd5e1')+';background:'+(marked[i]?'#16a34a':'#fff')+';color:'+(marked[i]?'#fff':'#111')+';font-weight:800;cursor:pointer">'+(n||'★')+'</button>';}).join('');
  qa(el,'[data-i]').forEach(function(x){x.onclick=function(){var i=+x.dataset.i;
   if(card[i]&&called.indexOf(card[i])<0){draw('That number has not been called yet.');return;}
   marked[i]=!marked[i];check();};});
  if(msg)q(el,'[data-r=out]').textContent=msg;}
 function check(){var lines=[];for(var i=0;i<5;i++){lines.push([0,1,2,3,4].map(function(j){return i*5+j;}));lines.push([0,1,2,3,4].map(function(j){return j*5+i;}));}
  lines.push([0,6,12,18,24],[4,8,12,16,20]);
  if(lines.some(function(L){return L.every(function(i){return marked[i];});})){draw('🎉 BINGO! You completed a line in '+called.length+' calls.');tone(880,0.3);}
  else draw();}
 function newCard(){card=[];for(var c=0;c<5;c++){var pool=shuffle(Array.from({length:15},function(_,i){return c*15+i+1;}));for(var r=0;r<5;r++)card[r*5+c]=pool[r];}
  card[12]=0;marked=Array(25).fill(false);marked[12]=true;called=[];last=null;draw('New card ready. Call numbers!');}
 q(el,'[data-a=card]').onclick=newCard;
 q(el,'[data-a=call]').onclick=function(){if(called.length>=75){draw('All 75 numbers called.');return;}
  do{last=1+((Math.random()*75)|0);}while(called.indexOf(last)>-1);called.push(last);tone(520,0.1);
  draw('Called: '+'BINGO'[(last-1)/15|0]+' '+last+(card.indexOf(last)>-1?' — it is on your card!':''));};
 newCard();
});

/* 14 Crossword clues */
add('q3-crossword-clues','✏️','Crossword Clue Quiz','Games','Solve clues against the clock of your streak.',function(el){
 var BANK=[['Capital of France (5)','PARIS'],['Chemical symbol for gold (2)','AU'],['Largest planet (7)','JUPITER'],['Opposite of hot (4)','COLD'],['First president of the USA, surname (10)','WASHINGTON'],['H2O is commonly called… (5)','WATER'],['Bird that cannot fly, from Antarctica (7)','PENGUIN'],['Colour made by mixing blue and yellow (5)','GREEN'],['Instrument with 88 keys (5)','PIANO'],['Fastest land animal (7)','CHEETAH'],['Month with Halloween (7)','OCTOBER'],['Shape with three sides (8)','TRIANGLE'],['Author of Romeo and Juliet (11)','SHAKESPEARE'],['Metal liquid at room temperature (7)','MERCURY'],['Ocean between Europe and America (8)','ATLANTIC'],['Gas plants absorb (6, two words: CARBON ___)','DIOXIDE'],['Smallest prime number (3)','TWO'],['Frozen water (3)','ICE'],['King of the jungle (4)','LION'],['Device that tells time on your wrist (5)','WATCH']];
 el.innerHTML='<div class="q-out" data-r="clue" style="font-size:18px"></div><div class="q-row" style="margin:10px 0"><input class="q-in" data-r="ans" placeholder="Your answer" style="flex:1;text-transform:uppercase"><button class="q-btn" data-a="check">Check</button><button class="q-btn" data-a="hint">Hint</button><button class="q-btn" data-a="skip">Skip</button></div><div class="q-out" data-r="out"></div>';
 var order=shuffle(BANK.slice()),idx=0,score=0,streak=0,hints=0;
 function show(msg){if(idx>=order.length){order=shuffle(BANK.slice());idx=0;}
  q(el,'[data-r=clue]').textContent='Clue: '+order[idx][0];
  q(el,'[data-r=ans]').value='';hints=0;
  q(el,'[data-r=out]').textContent=msg||('Score '+score+' · Streak '+streak);}
 q(el,'[data-a=check]').onclick=function(){var v=q(el,'[data-r=ans]').value.trim().toUpperCase();
  if(v===order[idx][1]){var pts=Math.max(2,10-hints*3);score+=pts;streak++;idx++;tone(760,0.12);show('✅ Correct! +'+pts+' · Score '+score+' · Streak '+streak);}
  else{streak=0;q(el,'[data-r=out]').textContent='❌ Not quite — try again, take a hint, or skip. Streak reset.';}};
 q(el,'[data-r=ans]').onkeydown=function(e){if(e.key==='Enter')q(el,'[data-a=check]').click();};
 q(el,'[data-a=hint]').onclick=function(){hints++;var a=order[idx][1];
  q(el,'[data-r=out]').textContent='Hint: starts with '+a.slice(0,Math.min(hints,a.length-1))+'… ('+a.length+' letters, worth less now)';};
 q(el,'[data-a=skip]').onclick=function(){var a=order[idx][1];streak=0;idx++;show('It was '+a+'. Next clue — score '+score);};
 show();
});

/* 15 Currency editable */
add('q3-currency-editable','💱','Currency Converter (Editable Rates)','Money','Convert with rates you can edit and save.',function(el){
 var rates=load('fx-rates',{USD:1,EUR:0.92,GBP:0.79,JPY:155,INR:83.5,AUD:1.52,CAD:1.36,CHF:0.88});
 var codes=Object.keys(rates);
 el.innerHTML='<div class="q-row"><input class="q-in" data-r="amt" type="number" value="100" style="width:110px"><select class="q-in" data-r="from">'+codes.map(function(c){return '<option>'+c+'</option>';}).join('')+'</select><button class="q-btn" data-a="swap">⇄</button><select class="q-in" data-r="to">'+codes.map(function(c){return '<option'+(c==='EUR'?' selected':'')+'>'+c+'</option>';}).join('')+'</select></div><div class="q-out" data-r="out" style="margin:10px 0;font-size:18px"></div><div class="q-label">Rates per 1 USD (edit to match today, then they save):</div><div data-r="rates" style="'+gridStyle(2,6)+'margin-top:6px"></div>';
 function drawRates(){q(el,'[data-r=rates]').innerHTML=codes.map(function(c){return '<label class="q-label">'+c+' <input class="q-in" data-rate="'+c+'" type="number" step="any" value="'+rates[c]+'" style="width:100px"></label>';}).join('');
  qa(el,'[data-rate]').forEach(function(inp){inp.oninput=function(){var v=num(inp.value,0);if(v>0){rates[inp.dataset.rate]=v;save('fx-rates',rates);convert();}};});}
 function convert(){var amt=num(q(el,'[data-r=amt]').value),f=q(el,'[data-r=from]').value,t=q(el,'[data-r=to]').value;
  var usd=amt/rates[f],out=usd*rates[t];
  q(el,'[data-r=out]').innerHTML=fmt(amt)+' '+f+' = <b>'+fmt(out)+' '+t+'</b><br><small>1 '+f+' = '+fmt(rates[t]/rates[f],4)+' '+t+' · using your saved rates</small>';}
 ['amt','from','to'].forEach(function(r){q(el,'[data-r='+r+']').oninput=convert;});
 q(el,'[data-a=swap]').onclick=function(){var f=q(el,'[data-r=from]'),t=q(el,'[data-r=to]'),tmp=f.value;f.value=t.value;t.value=tmp;convert();};
 drawRates();convert();
});

/* 16 Rent split */
add('q3-rent-room-split','🏠','Rent Split by Room Size','Money','Split rent fairly by private room area plus shared space.',function(el){
 el.innerHTML='<div class="q-row"><label class="q-label">Total rent <input class="q-in" data-r="rent" type="number" value="2400" style="width:110px"></label><label class="q-label">Shared-space share <input class="q-in" data-r="shared" type="range" min="0" max="100" value="40"> <span data-r="sharedv">40%</span></label></div><textarea class="q-in" data-r="rooms" rows="4" style="width:100%;margin:8px 0">Alex, 180\nSam, 140\nJordan, 110</textarea><div class="q-label">One per line: name, room sq ft</div><div class="q-out" data-r="out" style="margin-top:8px"></div>';
 function calc(){var rent=num(q(el,'[data-r=rent]').value),shared=num(q(el,'[data-r=shared]').value)/100;
  q(el,'[data-r=sharedv]').textContent=Math.round(shared*100)+'%';
  var people=q(el,'[data-r=rooms]').value.split('\n').map(function(l){var p=l.split(',');return{name:(p[0]||'').trim(),sq:num(p[1])};}).filter(function(p){return p.name&&p.sq>0;});
  if(!people.length){q(el,'[data-r=out]').textContent='Add at least one person with a room size.';return;}
  var totalSq=people.reduce(function(a,p){return a+p.sq;},0);
  q(el,'[data-r=out]').innerHTML=people.map(function(p){var pay=rent*shared/people.length+rent*(1-shared)*p.sq/totalSq;
   return esc(p.name)+' ('+p.sq+' sq ft): <b>$'+fmt(pay)+'</b> / month';}).join('<br>')+'<br><small>'+Math.round(shared*100)+'% split equally for shared space, rest by room size.</small>';}
 qa(el,'input,textarea').forEach(function(x){x.oninput=calc;});calc();
});

/* 17 Commute comparer */
add('q3-commute-cost','🚗','Commute Cost Comparer','Money','Compare car, transit and bike costs and time.',function(el){
 el.innerHTML='<div style="'+gridStyle(2,8)+'">'
 +'<label class="q-label">One-way miles <input class="q-in" data-r="miles" type="number" value="12"></label>'
 +'<label class="q-label">Days / week <input class="q-in" data-r="days" type="number" value="5"></label>'
 +'<label class="q-label">Car mpg <input class="q-in" data-r="mpg" type="number" value="32"></label>'
 +'<label class="q-label">Fuel $/gal <input class="q-in" data-r="fuel" type="number" step="0.01" value="3.60"></label>'
 +'<label class="q-label">Parking+tolls $/day <input class="q-in" data-r="park" type="number" value="8"></label>'
 +'<label class="q-label">Transit fare one-way $ <input class="q-in" data-r="fare" type="number" step="0.25" value="2.75"></label>'
 +'<label class="q-label">Car minutes one-way <input class="q-in" data-r="carmin" type="number" value="35"></label>'
 +'<label class="q-label">Transit minutes one-way <input class="q-in" data-r="trmin" type="number" value="50"></label>'
 +'<label class="q-label">Bike minutes one-way <input class="q-in" data-r="bikemin" type="number" value="45"></label>'
 +'<label class="q-label">Wear cost $/mile <input class="q-in" data-r="wear" type="number" step="0.01" value="0.20"></label></div>'
 +'<div class="q-out" data-r="out" style="margin-top:10px"></div>';
 function calc(){var g=function(r){return num(q(el,'[data-r='+r+']').value);};
  var trips=g('days')*2*52,milesYr=g('miles')*trips;
  var carDay=g('miles')*2/g('mpg')*g('fuel')+g('miles')*2*g('wear')+g('park');
  var carYr=carDay*g('days')*52,trYr=g('fare')*trips,bikeYr=milesYr*0.05;
  function hrs(m){return fmt(m*trips/60,0)+' hrs/yr';}
  var rows=[['🚗 Car',carYr,g('carmin')],['🚌 Transit',trYr,g('trmin')],['🚲 Bike',bikeYr,g('bikemin')]].sort(function(a,b){return a[1]-b[1];});
  q(el,'[data-r=out]').innerHTML=rows.map(function(r,i){return (i===0?'🏆 ':'')+r[0]+': <b>$'+fmt(r[1],0)+'/yr</b> ($'+fmt(r[1]/12,0)+'/mo) · '+hrs(r[2]);}).join('<br>')
   +'<br><small>'+fmt(milesYr,0)+' miles/year. Bike assumes $0.05/mile upkeep.</small>';}
 qa(el,'input').forEach(function(x){x.oninput=calc;});calc();
});

/* 18 Freelance rate */
add('q3-freelance-rate','💼','Freelance Rate Calculator','Money','Work backwards from target income to an hourly rate.',function(el){
 el.innerHTML='<div style="'+gridStyle(2,8)+'">'
 +'<label class="q-label">Target take-home $/yr <input class="q-in" data-r="target" type="number" value="80000"></label>'
 +'<label class="q-label">Billable hrs/week <input class="q-in" data-r="hrs" type="number" value="25"></label>'
 +'<label class="q-label">Working weeks/yr <input class="q-in" data-r="weeks" type="number" value="46"></label>'
 +'<label class="q-label">Business expenses $/yr <input class="q-in" data-r="exp" type="number" value="6000"></label>'
 +'<label class="q-label">Tax set-aside % <input class="q-in" data-r="tax" type="number" value="25"></label>'
 +'<label class="q-label">Profit buffer % <input class="q-in" data-r="buffer" type="number" value="10"></label></div>'
 +'<div class="q-out" data-r="out" style="margin-top:10px"></div>';
 function calc(){var g=function(r){return num(q(el,'[data-r='+r+']').value);};
  var billable=g('hrs')*g('weeks');if(billable<=0){q(el,'[data-r=out]').textContent='Enter billable hours and weeks.';return;}
  var gross=(g('target')+g('exp'))/(1-Math.min(90,g('tax'))/100)*(1+g('buffer')/100);
  var hourly=gross/billable;
  q(el,'[data-r=out]').innerHTML='Charge at least <b>$'+fmt(hourly)+'/hour</b> · $'+fmt(hourly*8,0)+' per 8-hour day<br>'
   +'Revenue needed: $'+fmt(gross,0)+'/yr over '+fmt(billable,0)+' billable hours.<br>'
   +'<small>Example projects: 10 hrs = $'+fmt(hourly*10,0)+' · 40 hrs = $'+fmt(hourly*40,0)+'</small>';}
 qa(el,'input').forEach(function(x){x.oninput=calc;});calc();
});

/* 19 Price per use */
add('q3-price-per-use','🏷️','Price-Per-Use Comparer','Money','Is the expensive option actually cheaper per use?',function(el){
 el.innerHTML='<div style="'+gridStyle(2,8)+'">'
 +'<label class="q-label">Option A name <input class="q-in" data-r="na" value="Budget shoes"></label>'
 +'<label class="q-label">Option B name <input class="q-in" data-r="nb" value="Premium shoes"></label>'
 +'<label class="q-label">A price $ <input class="q-in" data-r="pa" type="number" value="60"></label>'
 +'<label class="q-label">B price $ <input class="q-in" data-r="pb" type="number" value="180"></label>'
 +'<label class="q-label">A uses/week <input class="q-in" data-r="ua" type="number" value="3"></label>'
 +'<label class="q-label">B uses/week <input class="q-in" data-r="ub" type="number" value="3"></label>'
 +'<label class="q-label">A lasts (years) <input class="q-in" data-r="ya" type="number" step="0.1" value="1"></label>'
 +'<label class="q-label">B lasts (years) <input class="q-in" data-r="yb" type="number" step="0.1" value="4"></label></div>'
 +'<div class="q-out" data-r="out" style="margin-top:10px"></div>';
 function calc(){var g=function(r){return num(q(el,'[data-r='+r+']').value);};
  var usesA=g('ua')*52*g('ya'),usesB=g('ub')*52*g('yb');
  if(usesA<=0||usesB<=0){q(el,'[data-r=out]').textContent='Enter uses and lifespan for both.';return;}
  var a=g('pa')/usesA,b=g('pb')/usesB,na=esc(q(el,'[data-r=na]').value||'A'),nb=esc(q(el,'[data-r=nb]').value||'B');
  q(el,'[data-r=out]').innerHTML=na+': <b>$'+fmt(a)+'/use</b> ('+fmt(usesA,0)+' uses)<br>'+nb+': <b>$'+fmt(b)+'/use</b> ('+fmt(usesB,0)+' uses)<br>'
   +'🏆 '+(a<b?na:nb)+' wins per use'+(a!==b?', saving $'+fmt(Math.abs(a-b))+' every use.':'.');}
 qa(el,'input').forEach(function(x){x.oninput=calc;});calc();
});

/* 20 Screen time */
add('q3-screen-time-budget','📱','Screen Time Budget','Life','Log today by category and stay inside your budget.',function(el){
 var cats=['Social','Video','Games','News','Work','Other'];
 el.innerHTML='<label class="q-label">Daily budget (minutes) <input class="q-in" data-r="budget" type="number" value="180" style="width:90px"></label>'
 +'<div style="'+gridStyle(2,8)+'margin:10px 0">'+cats.map(function(c){return '<label class="q-label">'+c+' min <input class="q-in" data-cat="'+c+'" type="number" min="0" value="0"></label>';}).join('')+'</div>'
 +'<div class="q-row"><button class="q-btn" data-a="save">Save today</button></div><div class="q-out" data-r="out" style="margin-top:8px"></div>';
 var today=new Date().toISOString().slice(0,10),log=load('screen-log',{});
 if(log[today]){q(el,'[data-r=budget]').value=log[today].budget;cats.forEach(function(c){q(el,'[data-cat='+c+']').value=log[today].cats[c]||0;});}
 function totals(){var t=0,o={};cats.forEach(function(c){o[c]=Math.max(0,num(q(el,'[data-cat='+c+']').value));t+=o[c];});return{total:t,cats:o};}
 function draw(msg){var r=totals(),budget=num(q(el,'[data-r=budget]').value),pct=budget?Math.min(100,r.total/budget*100):0;
  var days=Object.keys(log).sort().slice(-7);
  q(el,'[data-r=out]').innerHTML=(msg?esc(msg)+'<br>':'')+'Today: <b>'+r.total+' min</b> of '+budget+' ('+Math.round(pct)+'%) — '+(r.total<=budget?(budget-r.total)+' min left ✅':(r.total-budget)+' min over ⚠️')
   +'<div style="height:12px;background:#e5e7eb;border-radius:6px;margin:6px 0"><div style="height:12px;width:'+pct+'%;background:'+(r.total<=budget?'#22c55e':'#ef4444')+';border-radius:6px"></div></div>'
   +(days.length?'<small>Recent: '+days.map(function(d){return d.slice(5)+': '+log[d].total+'m';}).join(' · ')+'</small>':'<small>Save today to build your history.</small>');}
 qa(el,'input').forEach(function(x){x.oninput=function(){draw();};});
 q(el,'[data-a=save]').onclick=function(){var r=totals();log[today]={budget:num(q(el,'[data-r=budget]').value),cats:r.cats,total:r.total};save('screen-log',log);draw('Saved for '+today+'.');};
 draw();
});

/* 21 Habit streak */
add('q3-habit-streak','🔥','Habit Streak Tracker','Life','Check in daily and protect your streak.',function(el){
 el.innerHTML='<div class="q-row"><input class="q-in" data-r="name" placeholder="Habit (e.g. Read 10 min)" style="flex:1"><button class="q-btn" data-a="check">✓ Done today</button></div><div class="q-out" data-r="out" style="margin-top:10px"></div>';
 var data=load('habit',{name:'',days:[]});q(el,'[data-r=name]').value=data.name||'';
 function key(d){return d.toISOString().slice(0,10);}
 function draw(msg){var days=data.days.slice().sort(),today=key(new Date());
  var streak=0,d=new Date();if(days.indexOf(today)<0)d.setDate(d.getDate()-1);
  while(days.indexOf(key(d))>-1){streak++;d.setDate(d.getDate()-1);}
  var last14='';for(var i=13;i>=0;i--){var dd=new Date();dd.setDate(dd.getDate()-i);last14+=days.indexOf(key(dd))>-1?'🟩':'⬜';}
  q(el,'[data-r=out]').innerHTML=(msg?esc(msg)+'<br>':'')+'<b>'+esc(data.name||'Your habit')+'</b>: 🔥 '+streak+'-day streak · '+days.length+' total check-ins<br>'
   +'<span style="letter-spacing:2px">'+last14+'</span><br><small>Last 14 days. '+(days.indexOf(today)>-1?'Done today ✅':'Not yet today — check in!')+'</small>';}
 q(el,'[data-r=name]').oninput=function(){data.name=this.value;save('habit',data);draw();};
 q(el,'[data-a=check]').onclick=function(){var today=key(new Date());
  if(data.days.indexOf(today)>-1){draw('Already checked in today.');return;}
  data.days.push(today);data.name=q(el,'[data-r=name]').value;save('habit',data);tone(880,0.15);draw('Checked in! Keep it going.');};
 draw();
});

/* 22 Luggage weight */
add('q3-luggage-weight','🧳','Luggage Weight Checker','Travel','Weigh your bag item by item before the airport.',function(el){
 el.innerHTML='<div class="q-row"><input class="q-in" data-r="item" placeholder="Item" style="flex:1"><input class="q-in" data-r="kg" type="number" step="0.1" placeholder="kg" style="width:80px"><input class="q-in" data-r="qty" type="number" value="1" style="width:60px"><button class="q-btn" data-a="add">Add</button></div>'
 +'<label class="q-label" style="display:block;margin:8px 0">Airline limit (kg) <input class="q-in" data-r="limit" type="number" value="23" style="width:80px"></label>'
 +'<div class="q-out" data-r="out"></div>';
 var items=load('luggage',[{name:'Empty suitcase',kg:3.5,qty:1},{name:'Clothes',kg:6,qty:1}]);
 function draw(){var limit=num(q(el,'[data-r=limit]').value,23),total=items.reduce(function(a,i){return a+i.kg*i.qty;},0);
  q(el,'[data-r=out]').innerHTML=(items.length?items.map(function(i,idx){return esc(i.name)+' — '+fmt(i.kg*i.qty,1)+' kg ('+fmt(i.kg*i.qty*2.205,1)+' lb) <button class="q-btn" data-del="'+idx+'">✕</button>';}).join('<br>'):'No items yet.')
   +'<hr>Total: <b>'+fmt(total,1)+' kg</b> ('+fmt(total*2.205,1)+' lb) of '+limit+' kg — '+(total<=limit?'✅ '+fmt(limit-total,1)+' kg spare':'⚠️ '+fmt(total-limit,1)+' kg OVER');
  qa(el,'[data-del]').forEach(function(b){b.onclick=function(){items.splice(+b.dataset.del,1);save('luggage',items);draw();};});}
 q(el,'[data-a=add]').onclick=function(){var name=q(el,'[data-r=item]').value.trim(),kg=num(q(el,'[data-r=kg]').value),qty=Math.max(1,num(q(el,'[data-r=qty]').value,1));
  if(!name||kg<=0)return;items.push({name:name,kg:kg,qty:qty});save('luggage',items);q(el,'[data-r=item]').value='';q(el,'[data-r=kg]').value='';draw();};
 q(el,'[data-r=limit]').oninput=draw;draw();
});

/* 23 Carry-on checker */
add('q3-carryon-checker','🎒','Carry-On Size Checker','Travel','Check bag dimensions against common cabin limits.',function(el){
 var presets={'Standard (most US airlines)':[22,14,9,10],'Budget airline personal item':[18,14,8,7],'International cabin':[21.5,15.5,9,8],'Small regional jet':[19,14,9,8]};
 el.innerHTML='<label class="q-label">Limit preset <select class="q-in" data-r="preset">'+Object.keys(presets).map(function(k){return '<option>'+k+'</option>';}).join('')+'</select></label>'
 +'<div style="'+gridStyle(4,8)+'margin:10px 0"><label class="q-label">Length in <input class="q-in" data-r="l" type="number" step="0.1" value="21"></label><label class="q-label">Width in <input class="q-in" data-r="w" type="number" step="0.1" value="13.5"></label><label class="q-label">Depth in <input class="q-in" data-r="d" type="number" step="0.1" value="8.5"></label><label class="q-label">Weight kg <input class="q-in" data-r="kg" type="number" step="0.1" value="7"></label></div>'
 +'<div class="q-out" data-r="out"></div>';
 function calc(){var p=presets[q(el,'[data-r=preset]').value],dims=[num(q(el,'[data-r=l]').value),num(q(el,'[data-r=w]').value),num(q(el,'[data-r=d]').value)].sort(function(a,b){return b-a;});
  var lim=p.slice(0,3).sort(function(a,b){return b-a;}),kg=num(q(el,'[data-r=kg]').value);
  var fits=dims.every(function(v,i){return v<=lim[i];}),linear=dims.reduce(function(a,b){return a+b;},0),limLinear=lim.reduce(function(a,b){return a+b;},0);
  q(el,'[data-r=out]').innerHTML=(fits&&kg<=p[3]?'✅ Fits this preset.':'⚠️ Over this preset.')+'<br>'
   +'Your bag: '+dims.join(' × ')+' in ('+fmt(linear,1)+' linear in) · limit '+lim.join(' × ')+' ('+limLinear+' linear in)<br>'
   +'Weight: '+kg+' kg of '+p[3]+' kg<br><small>Presets are typical values — always confirm your airline before flying. Wheels and handles count.</small>';}
 qa(el,'input,select').forEach(function(x){x.oninput=calc;});calc();
});

/* 24 Travel plug */
add('q3-travel-plug','🔌','Travel Plug & Voltage Checker','Travel','Plug type, voltage and adapter advice by country.',function(el){
 var DATA={'United States':['A/B',120,60],'Canada':['A/B',120,60],'Mexico':['A/B',127,60],'United Kingdom':['G',230,50],'Ireland':['G',230,50],'France':['C/E',230,50],'Germany':['C/F',230,50],'Spain':['C/F',230,50],'Italy':['C/F/L',230,50],'Netherlands':['C/F',230,50],'Switzerland':['C/J',230,50],'India':['C/D/M',230,50],'Japan':['A/B',100,50],'Australia':['I',230,50],'New Zealand':['I',230,50],'China':['A/C/I',220,50],'Brazil':['C/N',127,60],'South Africa':['C/M/N',230,50],'UAE':['C/G',230,50],'Thailand':['A/B/C',220,50]};
 el.innerHTML='<div class="q-row"><label class="q-label">Going to <select class="q-in" data-r="dest">'+Object.keys(DATA).map(function(k){return '<option>'+k+'</option>';}).join('')+'</select></label>'
 +'<label class="q-label">My device is from <select class="q-in" data-r="home">'+Object.keys(DATA).map(function(k){return '<option>'+k+'</option>';}).join('')+'</select></label></div>'
 +'<div class="q-out" data-r="out" style="margin-top:10px"></div>';
 function calc(){var d=DATA[q(el,'[data-r=dest]').value],h=DATA[q(el,'[data-r=home]').value];
  var samePlug=d[0].split('/').some(function(p){return h[0].split('/').indexOf(p)>-1;});
  var voltOK=Math.abs(d[1]-h[1])<=20;
  q(el,'[data-r=out]').innerHTML='<b>'+esc(q(el,'[data-r=dest]').value)+'</b>: plug type '+d[0]+', '+d[1]+'V, '+d[2]+'Hz<br>'
   +(samePlug?'✅ Your plug shape should fit.':'🔌 You need a plug adapter (type '+d[0]+').')+'<br>'
   +(voltOK?'✅ Voltage is compatible.':'⚠️ Voltage differs from home ('+h[1]+'V). Check your charger label: if it says 100–240V (most phones/laptops) an adapter alone is fine; hair dryers and similar need a converter or a dual-voltage model.');}
 qa(el,'select').forEach(function(x){x.oninput=calc;});calc();
});

/* 25 Phrasebook */
add('q3-phrasebook','🗣️','Travel Phrasebook Mini','Travel','Essential phrases in five languages, with audio.',function(el){
 var P={Spanish:['Hola','Gracias','Por favor','Perdón','¿Dónde está el baño?','¡Ayuda!','Adiós','Sí / No','¿Cuánto cuesta?'],
  French:['Bonjour','Merci','S’il vous plaît','Pardon','Où sont les toilettes ?','Au secours !','Au revoir','Oui / Non','Combien ça coûte ?'],
  German:['Hallo','Danke','Bitte','Entschuldigung','Wo ist die Toilette?','Hilfe!','Auf Wiedersehen','Ja / Nein','Wie viel kostet das?'],
  Italian:['Ciao','Grazie','Per favore','Scusi','Dov’è il bagno?','Aiuto!','Arrivederci','Sì / No','Quanto costa?'],
  Japanese:['Konnichiwa','Arigatō','Onegaishimasu','Sumimasen','Toire wa doko desu ka?','Tasukete!','Sayōnara','Hai / Iie','Ikura desu ka?']};
 var EN=['Hello','Thank you','Please','Excuse me','Where is the bathroom?','Help!','Goodbye','Yes / No','How much is it?'];
 var LANG={Spanish:'es-ES',French:'fr-FR',German:'de-DE',Italian:'it-IT',Japanese:'ja-JP'};
 el.innerHTML='<label class="q-label">Language <select class="q-in" data-r="lang">'+Object.keys(P).map(function(k){return '<option>'+k+'</option>';}).join('')+'</select></label><div class="q-out" data-r="out" style="margin-top:10px"></div>';
 function draw(){var lang=q(el,'[data-r=lang]').value;
  q(el,'[data-r=out]').innerHTML=EN.map(function(en,i){return '<div class="q-row" style="justify-content:space-between"><span>'+en+': <b>'+esc(P[lang][i])+'</b></span><button class="q-btn" data-say="'+i+'">🔊</button></div>';}).join('');
  qa(el,'[data-say]').forEach(function(b){b.onclick=function(){try{var u=new SpeechSynthesisUtterance(P[lang][+b.dataset.say]);u.lang=LANG[lang];speechSynthesis.speak(u);}catch(e){}};});}
 q(el,'[data-r=lang]').oninput=draw;draw();
});

/* 26 Itinerary */
add('q3-itinerary-day','🗓️','Day Itinerary Planner','Travel','Plan one travel day hour by hour.',function(el){
 el.innerHTML='<div class="q-row"><input class="q-in" data-r="time" type="time" value="09:00"><input class="q-in" data-r="what" placeholder="Activity" style="flex:1"><input class="q-in" data-r="mins" type="number" value="60" style="width:75px" title="minutes"><button class="q-btn" data-a="add">Add</button></div><div class="q-out" data-r="out" style="margin-top:10px"></div>';
 var items=load('itinerary',[{time:'09:00',what:'Breakfast and coffee',mins:45},{time:'10:00',what:'Museum',mins:120}]);
 function endTime(t,mins){var p=t.split(':'),m=(+p[0])*60+(+p[1])+mins;return String(Math.floor(m/60)%24).padStart(2,'0')+':'+String(m%60).padStart(2,'0');}
 function draw(){items.sort(function(a,b){return a.time<b.time?-1:1;});
  var total=items.reduce(function(a,i){return a+i.mins;},0),warn='';
  for(var i=1;i<items.length;i++){if(endTime(items[i-1].time,items[i-1].mins)>items[i].time)warn='⚠️ Overlap before “'+items[i].what+'”.';}
  q(el,'[data-r=out]').innerHTML=(items.length?items.map(function(i,idx){return '<b>'+i.time+'–'+endTime(i.time,i.mins)+'</b> '+esc(i.what)+' ('+i.mins+' min) <button class="q-btn" data-del="'+idx+'">✕</button>';}).join('<br>'):'Nothing planned yet.')
   +'<hr>'+fmt(total/60,1)+' hours planned. '+esc(warn);
  qa(el,'[data-del]').forEach(function(b){b.onclick=function(){items.splice(+b.dataset.del,1);save('itinerary',items);draw();};});}
 q(el,'[data-a=add]').onclick=function(){var what=q(el,'[data-r=what]').value.trim();if(!what)return;
  items.push({time:q(el,'[data-r=time]').value||'09:00',what:what,mins:Math.max(5,num(q(el,'[data-r=mins]').value,60))});
  save('itinerary',items);q(el,'[data-r=what]').value='';draw();};
 draw();
});

/* 27 Recipe density converter */
add('q3-recipe-density','🥄','Recipe Density Converter','Food','Convert cups and spoons to grams by ingredient.',function(el){
 var D={'All-purpose flour':120,'Bread flour':127,'Granulated sugar':200,'Brown sugar (packed)':220,'Powdered sugar':120,'Butter':227,'Cocoa powder':100,'Rolled oats':90,'Long-grain rice (uncooked)':185,'Honey':340,'Milk':240,'Water':240,'Olive oil':218,'Table salt':288,'Cornstarch':128,'Chopped nuts':120,'Grated cheese':113};
 el.innerHTML='<div class="q-row"><input class="q-in" data-r="amt" type="number" step="0.25" value="1" style="width:90px"><select class="q-in" data-r="unit"><option value="cup">cups</option><option value="tbsp">tablespoons</option><option value="tsp">teaspoons</option><option value="ml">ml</option><option value="g">grams</option><option value="oz">ounces</option></select><span class="q-label">of</span><select class="q-in" data-r="ing">'+Object.keys(D).map(function(k){return '<option>'+k+'</option>';}).join('')+'</select></div><div class="q-out" data-r="out" style="margin-top:10px"></div>';
 function calc(){var amt=num(q(el,'[data-r=amt]').value),unit=q(el,'[data-r=unit]').value,ing=q(el,'[data-r=ing]').value,dens=D[ing];
  var cups=unit==='cup'?amt:unit==='tbsp'?amt/16:unit==='tsp'?amt/48:unit==='ml'?amt/240:unit==='g'?amt/dens:amt*28.35/dens;
  var grams=cups*dens;
  q(el,'[data-r=out]').innerHTML='<b>'+fmt(amt)+' '+unit+'</b> '+esc(ing.toLowerCase())+' ≈ <b>'+fmt(grams,0)+' g</b> ('+fmt(grams/28.35)+' oz)<br>'
   +'= '+fmt(cups)+' cups · '+fmt(cups*16,1)+' tbsp · '+fmt(cups*48,0)+' tsp · '+fmt(cups*240,0)+' ml<br><small>Density used: '+dens+' g per cup. Spoon flour into the cup, do not pack, unless noted.</small>';}
 qa(el,'input,select').forEach(function(x){x.oninput=calc;});calc();
});

/* 28 Sourdough planner */
add('q3-sourdough-planner','🍞','Sourdough Starter Planner','Food','Feeding amounts and a bake-day schedule.',function(el){
 el.innerHTML='<div style="'+gridStyle(2,8)+'">'
 +'<label class="q-label">Starter you have (g) <input class="q-in" data-r="have" type="number" value="50"></label>'
 +'<label class="q-label">Levain needed (g) <input class="q-in" data-r="need" type="number" value="200"></label>'
 +'<label class="q-label">Feed ratio 1 : <input class="q-in" data-r="ratio" type="number" value="2" style="width:60px"> : same</label>'
 +'<label class="q-label">Kitchen temp °C <input class="q-in" data-r="temp" type="number" value="22"></label>'
 +'<label class="q-label">Want to mix dough at <input class="q-in" data-r="mix" type="time" value="10:00"></label>'
 +'<label class="q-label">Flour in loaf (g) <input class="q-in" data-r="flour" type="number" value="500"></label></div>'
 +'<div class="q-out" data-r="out" style="margin-top:10px"></div>';
 function calc(){var g=function(r){return num(q(el,'[data-r='+r+']').value);};
  var ratio=Math.max(0.5,g('ratio')),seed=Math.min(g('have'),g('need')/(1+2*ratio));
  var feedFlour=seed*ratio,feedWater=seed*ratio,total=seed+feedFlour+feedWater;
  var peak=Math.max(3,Math.round((10-(g('temp')-18)*0.7)*2)/2);
  var p=(q(el,'[data-r=mix]').value||'10:00').split(':'),mixM=(+p[0])*60+(+p[1]),feedM=mixM-peak*60;
  function hm(m){m=((m%1440)+1440)%1440;return String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0');}
  q(el,'[data-r=out]').innerHTML='Feed <b>'+fmt(seed,0)+' g starter</b> with <b>'+fmt(feedFlour,0)+' g flour + '+fmt(feedWater,0)+' g water</b> → '+fmt(total,0)+' g levain'
   +(total<g('need')?' <small>(short of your target — feed twice or raise the ratio)</small>':'')+'<br>'
   +'At '+g('temp')+'°C it should peak in about <b>'+peak+' hours</b>.<br>'
   +'🕐 Feed at <b>'+hm(feedM)+'</b> → mix dough at <b>'+hm(mixM)+'</b> → bulk ferment roughly '+fmt(Math.max(2.5,6-(g('temp')-20)*0.4),1)+' hrs, shape, cold-proof overnight.<br>'
   +'<small>Levain is '+fmt(g('need')/Math.max(1,g('flour'))*100,0)+'% of your flour weight. Watch the dough, not just the clock.</small>';}
 qa(el,'input').forEach(function(x){x.oninput=calc;});calc();
});

/* 29 Egg timer */
add('q3-egg-timer','🥚','Egg Timer Presets','Food','Perfect boiled eggs by style, size and start temp.',function(el){
 el.innerHTML='<div class="q-row"><select class="q-in" data-r="style"><option value="360">Soft — runny yolk (6:00)</option><option value="450" selected>Jammy (7:30)</option><option value="540">Medium (9:00)</option><option value="660">Hard-boiled (11:00)</option></select>'
 +'<select class="q-in" data-r="size"><option value="-30">Small egg</option><option value="0" selected>Medium egg</option><option value="45">Large egg</option></select>'
 +'<select class="q-in" data-r="start"><option value="0" selected>From fridge</option><option value="-45">Room temperature</option></select></div>'
 +'<div data-r="clock" style="font-size:52px;font-weight:900;text-align:center;margin:12px 0">7:30</div>'
 +'<div class="q-row"><button class="q-btn" data-a="start">Start (eggs in boiling water)</button><button class="q-btn" data-a="stop">Stop</button></div>'
 +'<div class="q-out" data-r="out" style="margin-top:8px">Lower eggs into already-boiling water, then start. Ice bath at the end stops cooking.</div>';
 var timer=null,left=450;
 function show(){q(el,'[data-r=clock]').textContent=Math.floor(left/60)+':'+String(left%60).padStart(2,'0');}
 function preset(){left=+q(el,'[data-r=style]').value+(+q(el,'[data-r=size]').value)+(+q(el,'[data-r=start]').value);show();}
 qa(el,'select').forEach(function(x){x.oninput=preset;});
 q(el,'[data-a=start]').onclick=function(){clearInterval(timer);preset();
  q(el,'[data-r=out]').textContent='Cooking… get the ice bath ready.';
  timer=setInterval(function(){if(!alive(el)){clearInterval(timer);return;}left--;show();
   if(left<=0){clearInterval(timer);q(el,'[data-r=out]').textContent='🔔 Done! Move eggs to an ice bath for 2 minutes, then peel.';tone(880,0.4);tone(880,0.4,0.5);tone(1174,0.5,1);}},1000);};
 q(el,'[data-a=stop]').onclick=function(){clearInterval(timer);preset();q(el,'[data-r=out]').textContent='Stopped.';};
 preset();
});

/* 30 Tea steep */
add('q3-tea-steep','🍵','Tea Steep Timer','Food','Right temperature and time for every tea.',function(el){
 var TEAS={'Green':[80,120],'Black':[100,240],'White':[80,180],'Oolong':[90,180],'Herbal / rooibos':[100,300],'Matcha (whisked)':[80,30],'Chai (simmered)':[100,600]};
 el.innerHTML='<div class="q-row"><select class="q-in" data-r="tea">'+Object.keys(TEAS).map(function(k){return '<option>'+k+'</option>';}).join('')+'</select>'
 +'<select class="q-in" data-r="strength"><option value="0.75">Light</option><option value="1" selected>Regular</option><option value="1.35">Strong</option></select></div>'
 +'<div data-r="clock" style="font-size:52px;font-weight:900;text-align:center;margin:12px 0">2:00</div>'
 +'<div class="q-row"><button class="q-btn" data-a="start">Start steeping</button><button class="q-btn" data-a="stop">Stop</button></div>'
 +'<div class="q-out" data-r="out" style="margin-top:8px"></div>';
 var timer=null,left=120;
 function show(){q(el,'[data-r=clock]').textContent=Math.floor(left/60)+':'+String(left%60).padStart(2,'0');}
 function preset(){var t=TEAS[q(el,'[data-r=tea]').value];left=Math.round(t[1]*num(q(el,'[data-r=strength]').value,1));show();
  q(el,'[data-r=out]').textContent=q(el,'[data-r=tea]').value+' tea: water at '+t[0]+'°C ('+Math.round(t[0]*9/5+32)+'°F), steep '+Math.floor(left/60)+':'+String(left%60).padStart(2,'0')+'.';}
 qa(el,'select').forEach(function(x){x.oninput=preset;});
 q(el,'[data-a=start]').onclick=function(){clearInterval(timer);preset();
  timer=setInterval(function(){if(!alive(el)){clearInterval(timer);return;}left--;show();
   if(left<=0){clearInterval(timer);q(el,'[data-r=out]').textContent='🔔 Tea is ready — remove the leaves so it does not turn bitter.';tone(990,0.4);tone(1320,0.4,0.45);}},1000);};
 q(el,'[data-a=stop]').onclick=function(){clearInterval(timer);preset();};
 preset();
});

/* 31 Pickle brine */
add('q3-pickle-brine','🥒','Pickle Brine Calculator','Food','Salt, vinegar and water ratios for crisp pickles.',function(el){
 el.innerHTML='<div style="'+gridStyle(2,8)+'">'
 +'<label class="q-label">Vegetables (g) <input class="q-in" data-r="veg" type="number" value="500"></label>'
 +'<label class="q-label">Style <select class="q-in" data-r="style"><option value="quick">Quick fridge pickles</option><option value="ferment">Fermented (salt only)</option><option value="sweet">Sweet pickles</option></select></label>'
 +'<label class="q-label">Salt % <input class="q-in" data-r="salt" type="number" step="0.1" value="2.5"></label>'
 +'<label class="q-label">Jar size (ml) <input class="q-in" data-r="jar" type="number" value="1000"></label></div>'
 +'<div class="q-out" data-r="out" style="margin-top:10px"></div>';
 function calc(){var veg=num(q(el,'[data-r=veg]').value),style=q(el,'[data-r=style]').value,saltPct=num(q(el,'[data-r=salt]').value,2.5),jar=num(q(el,'[data-r=jar]').value,1000);
  var brine=Math.max(200,jar-veg*0.55);
  var water,vinegar,sugar=0,note='';
  if(style==='ferment'){water=brine;vinegar=0;note='Keep everything submerged under the brine, loosely covered at room temperature 3–7 days, then refrigerate.';}
  else if(style==='sweet'){water=brine*0.55;vinegar=brine*0.45;sugar=brine*0.12;note='Simmer brine, pour over vegetables, cool, refrigerate. Best after 48 hours.';}
  else{water=brine*0.6;vinegar=brine*0.4;note='Simmer brine, pour over vegetables, cool, refrigerate. Ready in 24 hours, keeps ~2 months.';}
  var salt=(veg+brine)*saltPct/100;
  q(el,'[data-r=out]').innerHTML='For '+fmt(veg,0)+' g vegetables in a '+fmt(jar,0)+' ml jar:<br>'
   +'💧 Water <b>'+fmt(water,0)+' ml</b>'+(vinegar?' · 🍶 Vinegar (5%) <b>'+fmt(vinegar,0)+' ml</b>':'')+'<br>'
   +'🧂 Salt <b>'+fmt(salt,1)+' g</b> ('+saltPct+'% of veg + brine)'+(sugar?' · Sugar <b>'+fmt(sugar,0)+' g</b>':'')+'<br>'
   +'<small>'+note+' Add garlic, dill, mustard seed or chilli to taste. Use non-iodised salt for ferments.</small>';}
 qa(el,'input,select').forEach(function(x){x.oninput=calc;});calc();
});

/* 32 Spice blend */
add('q3-spice-blend','🌶️','Spice Blend Builder','Food','Scale classic blends to any batch size.',function(el){
 var BLENDS={'Taco':{'Chilli powder':3,'Cumin':2,'Paprika':1,'Garlic powder':1,'Onion powder':1,'Oregano':1,'Salt':1},
  'Curry':{'Turmeric':2,'Cumin':2,'Coriander':2,'Garam masala':1,'Chilli powder':1,'Ginger':1},
  'Italian':{'Basil':2,'Oregano':2,'Rosemary':1,'Thyme':1,'Garlic powder':1,'Red pepper flakes':0.5},
  'BBQ rub':{'Brown sugar':4,'Paprika':3,'Salt':2,'Black pepper':1,'Garlic powder':1,'Onion powder':1,'Mustard powder':1,'Cayenne':0.5},
  'Pumpkin spice':{'Cinnamon':3,'Ginger':2,'Nutmeg':1,'Cloves':0.5,'Allspice':0.5},
  'Ranch':{'Dried dill':2,'Parsley':2,'Garlic powder':1,'Onion powder':1,'Salt':1,'Black pepper':0.5}};
 el.innerHTML='<div class="q-row"><select class="q-in" data-r="blend">'+Object.keys(BLENDS).map(function(k){return '<option>'+k+'</option>';}).join('')+'</select>'
 +'<label class="q-label">Make <input class="q-in" data-r="tbsp" type="number" value="8" style="width:70px"> tablespoons total</label></div>'
 +'<div class="q-out" data-r="out" style="margin-top:10px"></div>';
 function calc(){var blend=BLENDS[q(el,'[data-r=blend]').value],total=num(q(el,'[data-r=tbsp]').value,8);
  var parts=Object.values(blend).reduce(function(a,b){return a+b;},0);
  q(el,'[data-r=out]').innerHTML=Object.keys(blend).map(function(k){var tbsp=total*blend[k]/parts;
   var nice=tbsp>=1?fmt(tbsp,1)+' tbsp':fmt(tbsp*3,1)+' tsp';
   return esc(k)+': <b>'+nice+'</b> <small>(~'+fmt(tbsp*7,0)+' g)</small>';}).join('<br>')
   +'<hr><small>Makes ~'+fmt(total,1)+' tbsp. Store airtight away from heat; best within 6 months.</small>';}
 qa(el,'input,select').forEach(function(x){x.oninput=calc;});calc();
});

/* 33 Freezer tracker */
add('q3-freezer-tracker','🧊','Freezer & Leftovers Tracker','Food','Know what is frozen and when to use it by.',function(el){
 var SHELF={'Cooked leftovers':3,'Raw meat':6,'Raw poultry':9,'Fish':4,'Bread':3,'Vegetables':10,'Soup / sauce':4,'Ice cream':2};
 el.innerHTML='<div class="q-row"><input class="q-in" data-r="item" placeholder="Item" style="flex:1"><select class="q-in" data-r="type">'+Object.keys(SHELF).map(function(k){return '<option>'+k+'</option>';}).join('')+'</select><button class="q-btn" data-a="add">Freeze today</button></div><div class="q-out" data-r="out" style="margin-top:10px"></div>';
 var items=load('freezer',[]);
 function draw(){var now=Date.now();
  items.sort(function(a,b){return a.useBy-b.useBy;});
  q(el,'[data-r=out]').innerHTML=items.length?items.map(function(i,idx){var days=Math.round((i.useBy-now)/86400000);
   var badge=days<0?'🔴 past best quality':days<14?'🟠 use soon ('+days+'d)':'🟢 '+days+' days left';
   return '<b>'+esc(i.name)+'</b> ('+esc(i.type)+') — frozen '+new Date(i.added).toISOString().slice(0,10)+', best by '+new Date(i.useBy).toISOString().slice(0,10)+' '+badge+' <button class="q-btn" data-del="'+idx+'">Used</button>';}).join('<br>')
   :'Freezer is empty here. Add items as you freeze them.';
  qa(el,'[data-del]').forEach(function(b){b.onclick=function(){items.splice(+b.dataset.del,1);save('freezer',items);draw();};});}
 q(el,'[data-a=add]').onclick=function(){var name=q(el,'[data-r=item]').value.trim();if(!name)return;
  var type=q(el,'[data-r=type]').value,now=new Date(),useBy=new Date(now);useBy.setMonth(useBy.getMonth()+SHELF[type]);
  items.push({name:name,type:type,added:now.getTime(),useBy:useBy.getTime()});save('freezer',items);
  q(el,'[data-r=item]').value='';draw();};
 draw();
});

/* 34 Interval timer */
add('q3-interval-timer','⏱️','Workout Interval Timer','Health & Fitness','Tabata-style work and rest rounds with beeps.',function(el){
 el.innerHTML='<div class="q-row"><label class="q-label">Work s <input class="q-in" data-r="work" type="number" value="40" style="width:70px"></label><label class="q-label">Rest s <input class="q-in" data-r="rest" type="number" value="20" style="width:70px"></label><label class="q-label">Rounds <input class="q-in" data-r="rounds" type="number" value="8" style="width:70px"></label></div>'
 +'<div data-r="clock" style="font-size:56px;font-weight:900;text-align:center;margin:12px 0">Ready</div>'
 +'<div class="q-row"><button class="q-btn" data-a="start">Start</button><button class="q-btn" data-a="pause">Pause</button><button class="q-btn" data-a="reset">Reset</button></div>'
 +'<div class="q-out" data-r="out" style="margin-top:8px">Presets: Tabata 20/10 ×8 · Classic 40/20 ×8 · EMOM-style 50/10.</div>';
 var timer=null,phase,left,round,paused=false;
 function show(){q(el,'[data-r=clock]').textContent=phase==='done'?'🎉 Done':(phase==='work'?'💪 ':'😮‍💨 ')+left;
  q(el,'[data-r=clock]').style.color=phase==='work'?'#16a34a':phase==='rest'?'#d97706':'inherit';
  if(phase!=='done')q(el,'[data-r=out]').textContent=(phase==='work'?'WORK':'REST')+' — round '+round+' of '+q(el,'[data-r=rounds]').value;}
 function start(){clearInterval(timer);paused=false;round=1;phase='work';left=num(q(el,'[data-r=work]').value,40);show();tone(880,0.2);
  timer=setInterval(function(){if(!alive(el)){clearInterval(timer);return;}if(paused)return;left--;
   if(left<=3&&left>0)tone(600,0.08);
   if(left<=0){if(phase==='work'){phase='rest';left=num(q(el,'[data-r=rest]').value,20);tone(440,0.25);}
    else{round++;if(round>num(q(el,'[data-r=rounds]').value,8)){phase='done';clearInterval(timer);show();q(el,'[data-r=out]').textContent='Workout complete — nice work!';tone(880,0.3);tone(1174,0.4,0.3);return;}
     phase='work';left=num(q(el,'[data-r=work]').value,40);tone(880,0.2);}}
   show();},1000);}
 q(el,'[data-a=start]').onclick=start;
 q(el,'[data-a=pause]').onclick=function(){paused=!paused;this.textContent=paused?'Resume':'Pause';};
 q(el,'[data-a=reset]').onclick=function(){clearInterval(timer);phase='ready';q(el,'[data-r=clock]').textContent='Ready';q(el,'[data-r=out]').textContent='Set work, rest and rounds, then start.';};
});

/* 35 Plank tracker */
add('q3-plank-tracker','🧘','Plank Challenge Tracker','Health & Fitness','Time planks, log them, build a 30-day plan.',function(el){
 el.innerHTML='<div data-r="clock" style="font-size:52px;font-weight:900;text-align:center;margin:8px 0">0.0s</div>'
 +'<div class="q-row"><button class="q-btn" data-a="toggle">Start plank</button><label class="q-label">Day-1 target s <input class="q-in" data-r="base" type="number" value="30" style="width:70px"></label></div>'
 +'<div class="q-out" data-r="out" style="margin-top:10px"></div>';
 var log=load('plank-log',[]),t0=null,iv=null;
 function draw(msg){var best=log.length?Math.max.apply(null,log.map(function(x){return x.sec;})):0;
  var base=num(q(el,'[data-r=base]').value,30),day=Math.min(30,log.length+1),target=Math.round(base+(day-1)*5);
  q(el,'[data-r=out]').innerHTML=(msg?esc(msg)+'<br>':'')+'Sessions: '+log.length+' · Best: '+best.toFixed(1)+'s<br>'
   +'📅 Day '+day+' target: <b>'+target+'s</b> (adds 5s/day, rest every 7th day)<br>'
   +(log.length?'<small>Recent: '+log.slice(-7).map(function(x){return x.date.slice(5)+': '+x.sec.toFixed(0)+'s';}).join(' · ')+'</small>':'<small>Hold a straight line from head to heels; stop if your back sags.</small>');}
 q(el,'[data-r=base]').oninput=function(){draw();};
 q(el,'[data-a=toggle]').onclick=function(){var btn=this;
  if(t0===null){t0=performance.now();btn.textContent='Stop & log';
   iv=setInterval(function(){if(!alive(el)){clearInterval(iv);return;}q(el,'[data-r=clock]').textContent=((performance.now()-t0)/1000).toFixed(1)+'s';},100);}
  else{clearInterval(iv);var sec=(performance.now()-t0)/1000;t0=null;btn.textContent='Start plank';
   log.push({date:new Date().toISOString().slice(0,10),sec:sec});save('plank-log',log);tone(880,0.2);
   draw('Logged '+sec.toFixed(1)+'s plank.');}};
 draw();
});

/* 36 Push-up planner */
add('q3-pushup-planner','💪','Push-Up Progression Planner','Health & Fitness','Turn your max set into a 6-week plan.',function(el){
 el.innerHTML='<div class="q-row"><label class="q-label">Max push-ups in one set <input class="q-in" data-r="max" type="number" value="12" style="width:80px"></label><label class="q-label">Goal <input class="q-in" data-r="goal" type="number" value="50" style="width:80px"></label></div>'
 +'<div class="q-out" data-r="out" style="margin-top:10px"></div>'
 +'<div class="q-row" style="margin-top:8px"><span class="q-label">Today sets done:</span><span data-r="checks"></span></div>';
 var done=load('pushup-done',{});
 function calc(){var max=Math.max(1,num(q(el,'[data-r=max]').value,1)),goal=Math.max(max+1,num(q(el,'[data-r=goal]').value,50));
  var rows='';
  for(var w=1;w<=6;w++){var target=Math.round(max+(goal-max)*w/6);
   var sets=[0.5,0.6,0.45,0.45,0.7].map(function(f){return Math.max(1,Math.round(target*f));});
   rows+='Week '+w+' (3 sessions): sets of <b>'+sets.join(' · ')+'</b> — test max on day 3<br>';}
  q(el,'[data-r=out]').innerHTML=rows+'<small>Rest 60–90s between sets. If a set fails, repeat that week. Elevate hands if form breaks.</small>';
  var today=new Date().toISOString().slice(0,10);
  q(el,'[data-r=checks]').innerHTML=[0,1,2,3,4].map(function(i){return '<label class="q-label"><input type="checkbox" data-set="'+i+'"'+((done[today]||[])[i]?' checked':'')+'> '+(i+1)+'</label>';}).join(' ');
  qa(el,'[data-set]').forEach(function(c){c.onchange=function(){done[today]=done[today]||[];done[today][+c.dataset.set]=c.checked;save('pushup-done',done);};});}
 qa(el,'input[type=number]').forEach(function(x){x.oninput=calc;});calc();
});

/* 37 Chord progression */
add('q3-chord-progression','🎼','Chord Progression Generator','Music','Generate and hear progressions in any key.',function(el){
 var KEYS=['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'];
 var PROGS={'Pop (I–V–vi–IV)':[[0,''],[7,''],[9,'m'],[5,'']],'50s (I–vi–IV–V)':[[0,''],[9,'m'],[5,''],[7,'']],
  'Sad (vi–IV–I–V)':[[9,'m'],[5,''],[0,''],[7,'']],'Jazz (ii–V–I)':[[2,'m7'],[7,'7'],[0,'maj7']],
  'Andalusian (i–VII–VI–V)':[[0,'m'],[10,''],[8,''],[7,'']],'Lo-fi (ii–V–I–vi)':[[2,'m7'],[7,'7'],[0,'maj7'],[9,'m7']],
  'Epic (i–VI–III–VII)':[[0,'m'],[8,''],[3,''],[10,'']]};
 el.innerHTML='<div class="q-row"><label class="q-label">Key <select class="q-in" data-r="key">'+KEYS.map(function(k){return '<option>'+k+'</option>';}).join('')+'</select></label>'
 +'<label class="q-label">Style <select class="q-in" data-r="style">'+Object.keys(PROGS).map(function(k){return '<option>'+k+'</option>';}).join('')+'</select></label>'
 +'<button class="q-btn" data-a="random">🎲 Random</button><button class="q-btn" data-a="play">▶ Play</button></div>'
 +'<div class="q-out" data-r="out" style="margin-top:10px;font-size:20px;text-align:center"></div>';
 function chords(){var root=KEYS.indexOf(q(el,'[data-r=key]').value);
  return PROGS[q(el,'[data-r=style]').value].map(function(c){return{root:root+c[0],name:KEYS[(root+c[0])%12]+c[1],type:c[1]};});}
 function draw(){q(el,'[data-r=out]').innerHTML=chords().map(function(c){return '<b>'+c.name+'</b>';}).join(' → ')
  +'<br><small>One bar each. Try it on piano or guitar, then transpose with the key picker.</small>';}
 qa(el,'select').forEach(function(x){x.oninput=draw;});
 q(el,'[data-a=random]').onclick=function(){q(el,'[data-r=key]').selectedIndex=(Math.random()*12)|0;
  q(el,'[data-r=style]').selectedIndex=(Math.random()*Object.keys(PROGS).length)|0;draw();};
 q(el,'[data-a=play]').onclick=function(){chords().forEach(function(c,i){
  var minor=c.type.indexOf('m')===0&&c.type!=='maj7';
  var ivs=minor?[0,3,7]:[0,4,7];if(c.type==='7'||c.type==='m7')ivs.push(10);if(c.type==='maj7')ivs.push(11);
  ivs.forEach(function(iv){tone(261.63*Math.pow(2,(c.root+iv)/12),0.95,i*1.0,'triangle',0.09);});});};
 draw();
});

/* 38 Melody randomizer */
add('q3-melody-randomizer','🎵','Melody Randomizer','Music','Generate a tune in a scale and play it back.',function(el){
 var SCALES={'C major pentatonic':[0,2,4,7,9,12,14,16],'C minor pentatonic':[0,3,5,7,10,12,15],'C major':[0,2,4,5,7,9,11,12],'C natural minor':[0,2,3,5,7,8,10,12],'Blues':[0,3,5,6,7,10,12],'Whole tone':[0,2,4,6,8,10,12]};
 el.innerHTML='<div class="q-row"><select class="q-in" data-r="scale">'+Object.keys(SCALES).map(function(k){return '<option>'+k+'</option>';}).join('')+'</select>'
 +'<label class="q-label">Notes <input class="q-in" data-r="len" type="number" value="16" min="4" max="32" style="width:65px"></label>'
 +'<label class="q-label">Tempo <input class="q-in" data-r="bpm" type="number" value="112" style="width:70px"></label></div>'
 +'<canvas data-r="cv" width="640" height="160" style="width:100%;background:#111827;border-radius:10px;margin:10px 0"></canvas>'
 +'<div class="q-row"><button class="q-btn" data-a="gen">🎲 Generate</button><button class="q-btn" data-a="play">▶ Play</button></div>'
 +'<div class="q-out" data-r="out" style="margin-top:8px">Generate a melody — it is saved so you can replay it later.</div>';
 var notes=load('melody',[]),cv=q(el,'[data-r=cv]'),ctx=cv.getContext('2d');
 function draw(active){ctx.fillStyle='#111827';ctx.fillRect(0,0,640,160);if(!notes.length)return;
  var w=640/notes.length,max=Math.max.apply(null,notes.concat([12]));
  notes.forEach(function(n,i){var h=20+n/max*120;ctx.fillStyle=i===active?'#facc15':'hsl('+(200+n*8)+' 80% 60%)';
   ctx.beginPath();ctx.roundRect(i*w+2,150-h,w-4,h,4);ctx.fill();});}
 q(el,'[data-a=gen]').onclick=function(){var scale=SCALES[q(el,'[data-r=scale]').value],len=Math.min(32,Math.max(4,num(q(el,'[data-r=len]').value,16)));
  notes=[];var pos=(scale.length/2)|0;
  for(var i=0;i<len;i++){pos=Math.max(0,Math.min(scale.length-1,pos+[-2,-1,-1,0,1,1,2][(Math.random()*7)|0]));notes.push(scale[pos]);}
  save('melody',notes);draw(-1);q(el,'[data-r=out]').textContent='New '+len+'-note melody in '+q(el,'[data-r=scale]').value+'. Press Play.';};
 q(el,'[data-a=play]').onclick=function(){if(!notes.length){q(el,'[data-r=out]').textContent='Generate a melody first.';return;}
  var step=60/Math.max(40,num(q(el,'[data-r=bpm]').value,112));
  notes.forEach(function(n,i){tone(261.63*Math.pow(2,n/12),step*0.95,i*step,'triangle',0.14);
   setTimeout(function(){if(alive(el))draw(i);},i*step*1000);});
  setTimeout(function(){if(alive(el))draw(-1);},notes.length*step*1000);};
 draw(-1);if(notes.length)q(el,'[data-r=out]').textContent='Loaded your saved melody ('+notes.length+' notes). Press Play or generate a new one.';
});

/* 39 Story dice */
add('q3-story-dice','🎲','Story Dice','Creative','Roll six dice for an instant story prompt.',function(el){
 var DICE=[['Hero',['🧙 wizard','🤖 robot','🐱 cat','👩‍🚀 astronaut','🏴‍☠️ pirate','🧛 vampire']],
  ['Setting',['🏰 castle','🚀 space station','🌋 volcano island','🏙️ rainy city','🌲 dark forest','🏜️ desert oasis']],
  ['Object',['🗝️ golden key','📱 mysterious phone','🧭 broken compass','💎 glowing gem','📜 ancient map','⏰ time machine']],
  ['Problem',['🌊 flood is coming','👻 haunted by a ghost','🔒 locked in','🐉 dragon is angry','⏳ time is running out','🕵️ being followed']],
  ['Twist',['🔄 bodies swap','🎭 it was a dream… or was it?','👯 a twin appears','🪞 mirror world','📣 a secret is revealed','🌙 it only happens at night']],
  ['Ending mood',['😂 hilarious','😢 bittersweet','🏆 triumphant','😱 shocking','💖 heartwarming','🤔 ambiguous']]];
 el.innerHTML='<div data-r="dice" style="'+gridStyle(3,8)+'"></div><div class="q-row" style="margin:10px 0"><button class="q-btn" data-a="roll">🎲 Roll all</button></div><div class="q-out" data-r="out">Click a single die to reroll just that one.</div>';
 var picks=DICE.map(function(){return 0;});
 function draw(){q(el,'[data-r=dice]').innerHTML=DICE.map(function(d,i){
   return '<button data-i="'+i+'" style="padding:12px 6px;border-radius:12px;border:1px solid #cbd5e1;background:#fff;cursor:pointer"><div class="q-label">'+d[0]+'</div><div style="font-size:17px;font-weight:700">'+esc(d[1][picks[i]])+'</div></button>';}).join('');
  qa(el,'[data-i]').forEach(function(b){b.onclick=function(){picks[+b.dataset.i]=(Math.random()*6)|0;tone(500,0.07);draw();};});
  q(el,'[data-r=out]').textContent='Story: A '+DICE[0][1][picks[0]].replace(/^\S+ /,'')+' in a '+DICE[1][1][picks[1]].replace(/^\S+ /,'')+' finds a '+DICE[2][1][picks[2]].replace(/^\S+ /,'')+', but '+DICE[3][1][picks[3]].replace(/^\S+ /,'')+'. Twist: '+DICE[4][1][picks[4]].replace(/^\S+ /,'')+'. Ending: '+DICE[5][1][picks[5]].replace(/^\S+ /,'')+'.';}
 q(el,'[data-a=roll]').onclick=function(){picks=picks.map(function(){return (Math.random()*6)|0;});tone(500,0.07);tone(650,0.07,0.08);draw();};
 q(el,'[data-a=roll]').click();
});

/* 40 Limerick helper */
add('q3-limerick-helper','📜','Limerick Helper','Creative','Check syllables and the AABBA rhyme scheme.',function(el){
 var example=['There once was a cat from Peru','Who dreamed of a trip to the zoo','He packed up his hat','And a very small bat','Then sailed off in a bright red canoe'];
 el.innerHTML=[0,1,2,3,4].map(function(i){return '<div class="q-row"><span class="q-label">'+'AABBA'[i]+'</span><input class="q-in" data-line="'+i+'" style="flex:1" placeholder="Line '+(i+1)+'"><span class="q-label" data-syl="'+i+'"></span></div>';}).join('')
 +'<div class="q-row" style="margin:10px 0"><button class="q-btn" data-a="example">Load example</button><button class="q-btn" data-a="clear">Clear</button></div><div class="q-out" data-r="out"></div>';
 function syllables(s){s=s.toLowerCase().replace(/[^a-z ]/g,' ');var n=0;
  s.split(/\s+/).filter(Boolean).forEach(function(w){var m=w.replace(/e$/,'').match(/[aeiouy]+/g);n+=Math.max(1,m?m.length:1);});return n;}
 function ending(s){var w=s.trim().toLowerCase().replace(/[^a-z ]/g,'').split(/\s+/).filter(Boolean);if(!w.length)return '';
  var last=w[w.length-1],m=last.match(/[aeiouy][a-z]*$/);return m?m[0]:last;}
 function check(){var lines=qa(el,'[data-line]').map(function(x){return x.value;});
  var targets=[8,8,5,5,8];
  lines.forEach(function(l,i){q(el,'[data-syl="'+i+'"]').textContent=l?(syllables(l)+' syl (aim ~'+targets[i]+')'):'aim ~'+targets[i];});
  var e=lines.map(ending),filled=lines.every(function(l){return l.trim();});
  var rhymeA=e[0]&&e[0]===e[1]&&e[1]===e[4],rhymeB=e[2]&&e[2]===e[3];
  q(el,'[data-r=out]').innerHTML=!filled?'Lines 1, 2, 5 rhyme (A) and are longer; lines 3, 4 rhyme (B) and are shorter.'
   :'Rhyme A (lines 1,2,5 end “'+esc(e[0])+' / '+esc(e[1])+' / '+esc(e[4])+'”): '+(rhymeA?'✅ matching':'⚠️ not obviously rhyming')
   +'<br>Rhyme B (lines 3,4 end “'+esc(e[2])+' / '+esc(e[3])+'”): '+(rhymeB?'✅ matching':'⚠️ not obviously rhyming')
   +'<br><small>Syllable counts are estimates — read it aloud; limericks should bounce.</small>';}
 qa(el,'[data-line]').forEach(function(x){x.oninput=check;});
 q(el,'[data-a=example]').onclick=function(){qa(el,'[data-line]').forEach(function(x,i){x.value=example[i];});check();};
 q(el,'[data-a=clear]').onclick=function(){qa(el,'[data-line]').forEach(function(x){x.value='';});check();};
 check();
});

/* 41 Doodle pad */
add('q3-doodle-pad','🎨','Doodle Pad','Creative','Draw freely with colours, sizes and undo.',function(el){
 el.innerHTML='<div class="q-row"><input type="color" data-r="color" value="#2563eb"><label class="q-label">Size <input type="range" data-r="size" min="1" max="30" value="5"></label><button class="q-btn" data-a="eraser">Eraser</button><button class="q-btn" data-a="undo">Undo</button><button class="q-btn" data-a="clear">Clear</button><a class="q-btn" data-r="dl" download="doodle.png" style="text-decoration:none">⬇ PNG</a></div>'
 +'<canvas data-r="cv" width="640" height="420" style="width:100%;background:#fff;border:1px solid #cbd5e1;border-radius:12px;margin-top:10px;touch-action:none;cursor:crosshair"></canvas>';
 var cv=q(el,'[data-r=cv]'),ctx=cv.getContext('2d'),drawing=false,last=null,erase=false,history=[];
 ctx.fillStyle='#fff';ctx.fillRect(0,0,640,420);ctx.lineCap='round';ctx.lineJoin='round';
 function pos(e){var r=cv.getBoundingClientRect();return{x:(e.clientX-r.left)*640/r.width,y:(e.clientY-r.top)*420/r.height};}
 function snapshot(){history.push(cv.toDataURL());if(history.length>15)history.shift();q(el,'[data-r=dl]').href=cv.toDataURL();}
 cv.onpointerdown=function(e){drawing=true;last=pos(e);cv.setPointerCapture(e.pointerId);};
 cv.onpointermove=function(e){if(!drawing)return;var p=pos(e);
  ctx.strokeStyle=erase?'#fff':q(el,'[data-r=color]').value;ctx.lineWidth=num(q(el,'[data-r=size]').value,5);
  ctx.beginPath();ctx.moveTo(last.x,last.y);ctx.lineTo(p.x,p.y);ctx.stroke();last=p;};
 cv.onpointerup=cv.onpointercancel=function(){if(drawing){drawing=false;snapshot();}};
 q(el,'[data-a=eraser]').onclick=function(){erase=!erase;this.textContent=erase?'✏️ Pen':'Eraser';};
 q(el,'[data-a=clear]').onclick=function(){ctx.fillStyle='#fff';ctx.fillRect(0,0,640,420);snapshot();};
 q(el,'[data-a=undo]').onclick=function(){if(history.length<2)return;history.pop();var img=new Image();
  img.onload=function(){ctx.clearRect(0,0,640,420);ctx.drawImage(img,0,0);q(el,'[data-r=dl]').href=cv.toDataURL();};
  img.src=history[history.length-1];};
 snapshot();
});

/* 42 Pixel art */
add('q3-pixel-art','👾','Pixel Art Editor','Creative','Paint a 16×16 sprite and export it as PNG.',function(el){
 var palette=['#111827','#ffffff','#ef4444','#f97316','#facc15','#22c55e','#06b6d4','#2563eb','#9333ea','#ec4899','#92400e','#9ca3af'];
 el.innerHTML='<div class="q-row" data-r="palette"></div><div data-r="grid" style="'+gridStyle(16,1)+'max-width:360px;margin:10px 0;border:1px solid #94a3b8"></div>'
 +'<div class="q-row"><button class="q-btn" data-a="fill">Fill background</button><button class="q-btn" data-a="clear">Clear</button><a class="q-btn" data-r="dl" download="pixel-art.png" style="text-decoration:none">⬇ PNG</a></div>';
 var color=palette[7],grid=load('pixel-art',Array(256).fill('#ffffff')),painting=false;
 function drawPalette(){q(el,'[data-r=palette]').innerHTML=palette.map(function(c){return '<button data-c="'+c+'" style="width:30px;height:30px;border-radius:6px;background:'+c+';border:3px solid '+(c===color?'#111':'#e5e7eb')+';cursor:pointer"></button>';}).join('')
  +'<input type="color" data-r="custom" value="'+color+'">';
  qa(el,'[data-c]').forEach(function(b){b.onclick=function(){color=b.dataset.c;drawPalette();};});
  q(el,'[data-r=custom]').oninput=function(){color=this.value;drawPalette();};}
 function exportPNG(){var c=document.createElement('canvas');c.width=c.height=256;var x=c.getContext('2d');
  grid.forEach(function(col,i){x.fillStyle=col;x.fillRect((i%16)*16,((i/16)|0)*16,16,16);});
  q(el,'[data-r=dl]').href=c.toDataURL();}
 function draw(){q(el,'[data-r=grid]').innerHTML=grid.map(function(c,i){return '<div data-i="'+i+'" style="aspect-ratio:1;background:'+c+';cursor:pointer"></div>';}).join('');
  qa(el,'[data-i]').forEach(function(cell){cell.onpointerdown=function(){painting=true;paint(+cell.dataset.i);};
   cell.onpointerenter=function(){if(painting)paint(+cell.dataset.i);};});
  exportPNG();}
 function paint(i){grid[i]=color;save('pixel-art',grid);
  var cell=q(el,'[data-i="'+i+'"]');if(cell)cell.style.background=color;exportPNG();}
 el.onpointerup=function(){painting=false;};
 q(el,'[data-a=fill]').onclick=function(){grid=grid.map(function(){return color;});save('pixel-art',grid);draw();};
 q(el,'[data-a=clear]').onclick=function(){grid=Array(256).fill('#ffffff');save('pixel-art',grid);draw();};
 drawPalette();draw();
});

/* 43 Kaleidoscope */
add('q3-kaleidoscope','🔮','Kaleidoscope Canvas','Creative','Draw once, mirrored into a mandala of colour.',function(el){
 el.innerHTML='<div class="q-row"><label class="q-label">Mirrors <input type="range" data-r="seg" min="4" max="16" step="2" value="8"> <span data-r="segv">8</span></label><button class="q-btn" data-a="clear">Clear</button><a class="q-btn" data-r="dl" download="kaleidoscope.png" style="text-decoration:none">⬇ PNG</a></div>'
 +'<canvas data-r="cv" width="520" height="520" style="width:min(100%,420px);background:#0b1020;border-radius:50%;margin:10px auto;display:block;touch-action:none;cursor:crosshair"></canvas>'
 +'<div class="q-out">Drag inside the circle — colour shifts as you draw.</div>';
 var cv=q(el,'[data-r=cv]'),ctx=cv.getContext('2d'),drawing=false,last=null,hue=(Math.random()*360)|0;
 ctx.fillStyle='#0b1020';ctx.fillRect(0,0,520,520);ctx.lineCap='round';
 function pos(e){var r=cv.getBoundingClientRect();return{x:(e.clientX-r.left)*520/r.width-260,y:(e.clientY-r.top)*520/r.height-260};}
 function segment(p1,p2){var seg=+q(el,'[data-r=seg]').value;ctx.strokeStyle='hsl('+hue+' 90% 65%)';ctx.lineWidth=4;
  for(var i=0;i<seg;i++){var a=i*Math.PI*2/seg,cos=Math.cos(a),sin=Math.sin(a);
   [[p1,p2],[{x:p1.x,y:-p1.y},{x:p2.x,y:-p2.y}]].forEach(function(pair){
    ctx.beginPath();
    ctx.moveTo(260+pair[0].x*cos-pair[0].y*sin,260+pair[0].x*sin+pair[0].y*cos);
    ctx.lineTo(260+pair[1].x*cos-pair[1].y*sin,260+pair[1].x*sin+pair[1].y*cos);
    ctx.stroke();});}}
 cv.onpointerdown=function(e){drawing=true;last=pos(e);cv.setPointerCapture(e.pointerId);};
 cv.onpointermove=function(e){if(!drawing)return;var p=pos(e);hue=(hue+2)%360;segment(last,p);last=p;q(el,'[data-r=dl]').href=cv.toDataURL();};
 cv.onpointerup=cv.onpointercancel=function(){drawing=false;};
 q(el,'[data-r=seg]').oninput=function(){q(el,'[data-r=segv]').textContent=this.value;};
 q(el,'[data-a=clear]').onclick=function(){ctx.fillStyle='#0b1020';ctx.fillRect(0,0,520,520);};
 q(el,'[data-r=dl]').href=cv.toDataURL();
});

/* 44 Fractal tree */
add('q3-fractal-tree','🌳','Fractal Tree Generator','Creative','Grow recursive trees with angle and depth sliders.',function(el){
 el.innerHTML='<div class="q-row"><label class="q-label">Angle <input type="range" data-r="angle" min="5" max="45" value="24"></label><label class="q-label">Depth <input type="range" data-r="depth" min="5" max="12" value="10"></label><label class="q-label">Bend <input type="range" data-r="bend" min="-20" max="20" value="0"></label><button class="q-btn" data-a="grow">🌱 New tree</button></div>'
 +'<canvas data-r="cv" width="640" height="460" style="width:100%;background:linear-gradient(#0f172a,#14532d);border-radius:12px;margin-top:10px"></canvas>';
 var cv=q(el,'[data-r=cv]'),ctx=cv.getContext('2d'),seed=Math.random()*1000;
 function rand(){seed=(seed*9301+49297)%233280;return seed/233280;}
 function branch(x,y,len,ang,depth){if(!depth||len<2){ctx.fillStyle='hsl('+(90+rand()*60)+' 80% 60%)';ctx.beginPath();ctx.arc(x,y,3.5,0,7);ctx.fill();return;}
  var x2=x+Math.cos(ang)*len,y2=y+Math.sin(ang)*len;
  ctx.strokeStyle='hsl(28 45% '+(18+depth*2.4)+'%)';ctx.lineWidth=Math.max(1,depth*0.9);ctx.lineCap='round';
  ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x2,y2);ctx.stroke();
  var spread=num(q(el,'[data-r=angle]').value,24)*Math.PI/180,bend=num(q(el,'[data-r=bend]').value)*Math.PI/180;
  branch(x2,y2,len*(0.72+rand()*0.12),ang-spread*(0.7+rand()*0.6)+bend,depth-1);
  branch(x2,y2,len*(0.72+rand()*0.12),ang+spread*(0.7+rand()*0.6)+bend,depth-1);}
 function draw(){var keep=seed;ctx.clearRect(0,0,640,460);
  branch(320,455,105,-Math.PI/2,+q(el,'[data-r=depth]').value);seed=keep;}
 qa(el,'input').forEach(function(x){x.oninput=draw;});
 q(el,'[data-a=grow]').onclick=function(){seed=Math.random()*1000;draw();};
 draw();
});

/* 45 Mandala */
add('q3-mandala','🪷','Mandala Generator','Creative','Symmetric mandalas from petals, layers and colour.',function(el){
 el.innerHTML='<div class="q-row"><label class="q-label">Petals <input type="range" data-r="petals" min="5" max="24" value="12"></label><label class="q-label">Layers <input type="range" data-r="layers" min="2" max="7" value="5"></label><label class="q-label">Hue <input type="range" data-r="hue" min="0" max="360" value="280"></label><button class="q-btn" data-a="random">🎲 Random</button><a class="q-btn" data-r="dl" download="mandala.png" style="text-decoration:none">⬇ PNG</a></div>'
 +'<canvas data-r="cv" width="560" height="560" style="width:min(100%,440px);background:#111827;border-radius:16px;margin:10px auto;display:block"></canvas>';
 var cv=q(el,'[data-r=cv]'),ctx=cv.getContext('2d');
 function draw(){var petals=+q(el,'[data-r=petals]').value,layers=+q(el,'[data-r=layers]').value,hue=+q(el,'[data-r=hue]').value;
  ctx.fillStyle='#111827';ctx.fillRect(0,0,560,560);
  for(var L=layers;L>=1;L--){var R=L/layers*240;
   for(var i=0;i<petals;i++){var a=i/petals*Math.PI*2+(L%2?Math.PI/petals:0);
    var x=280+Math.cos(a)*R*0.72,y=280+Math.sin(a)*R*0.72;
    ctx.save();ctx.translate(x,y);ctx.rotate(a);
    ctx.beginPath();ctx.ellipse(0,0,R*0.34,R*0.16,0,0,7);
    ctx.strokeStyle='hsl('+((hue+L*32)%360)+' 85% '+(55+L*4)+'%)';ctx.lineWidth=2.5;ctx.stroke();
    ctx.beginPath();ctx.arc(R*0.34,0,Math.max(2,R*0.045),0,7);ctx.fillStyle='hsl('+((hue+180)%360)+' 90% 70%)';ctx.fill();
    ctx.restore();}
   ctx.beginPath();ctx.arc(280,280,R,0,7);ctx.strokeStyle='hsla('+((hue+L*32)%360)+',80%,65%,0.35)';ctx.lineWidth=1.5;ctx.stroke();}
  ctx.beginPath();ctx.arc(280,280,16,0,7);ctx.fillStyle='hsl('+hue+' 90% 70%)';ctx.fill();
  q(el,'[data-r=dl]').href=cv.toDataURL();}
 qa(el,'input').forEach(function(x){x.oninput=draw;});
 q(el,'[data-a=random]').onclick=function(){q(el,'[data-r=petals]').value=5+((Math.random()*20)|0);
  q(el,'[data-r=layers]').value=2+((Math.random()*6)|0);q(el,'[data-r=hue]').value=(Math.random()*360)|0;draw();};
 draw();
});

/* 46 Room layout */
add('q3-room-layout','🛋️','Room Layout Planner','Home','Drag furniture around a scaled floor plan.',function(el){
 var PIECES={'Sofa':[7,3,'#60a5fa'],'Bed':[5,6.5,'#c084fc'],'Table':[5,3,'#f59e0b'],'Desk':[4.5,2,'#34d399'],'Chair':[2,2,'#f87171'],'Rug':[8,5,'#fde68a'],'TV stand':[5,1.5,'#94a3b8'],'Bookshelf':[3,1,'#a16207']};
 el.innerHTML='<div class="q-row"><label class="q-label">Room ft <input class="q-in" data-r="rw" type="number" value="16" style="width:65px"> × <input class="q-in" data-r="rd" type="number" value="12" style="width:65px"></label>'
 +'<select class="q-in" data-r="piece">'+Object.keys(PIECES).map(function(k){return '<option>'+k+'</option>';}).join('')+'</select>'
 +'<button class="q-btn" data-a="add">Add</button><button class="q-btn" data-a="rotate">Rotate selected</button><button class="q-btn" data-a="del">Delete selected</button></div>'
 +'<canvas data-r="cv" width="640" height="480" style="width:100%;background:#fffbeb;border:2px solid #92400e;border-radius:8px;margin-top:10px;touch-action:none"></canvas>'
 +'<div class="q-out" data-r="out" style="margin-top:8px">Drag pieces to move them. Sizes are in feet.</div>';
 var cv=q(el,'[data-r=cv]'),ctx=cv.getContext('2d'),items=load('room-layout',[{name:'Sofa',x:1,y:7,w:7,h:3,c:'#60a5fa'},{name:'Rug',x:2,y:3.5,w:8,h:5,c:'#fde68a'},{name:'TV stand',x:2.5,y:0.5,w:5,h:1.5,c:'#94a3b8'}]),sel=-1,drag=null;
 function scale(){return Math.min(640/Math.max(6,num(q(el,'[data-r=rw]').value,16)),480/Math.max(6,num(q(el,'[data-r=rd]').value,12)));}
 function draw(){var s=scale(),rw=num(q(el,'[data-r=rw]').value,16),rd=num(q(el,'[data-r=rd]').value,12);
  ctx.fillStyle='#fffbeb';ctx.fillRect(0,0,640,480);ctx.strokeStyle='#e7e5e4';
  for(var i=0;i<=rw;i++){ctx.beginPath();ctx.moveTo(i*s,0);ctx.lineTo(i*s,rd*s);ctx.stroke();}
  for(var j=0;j<=rd;j++){ctx.beginPath();ctx.moveTo(0,j*s);ctx.lineTo(rw*s,j*s);ctx.stroke();}
  items.forEach(function(it,i){ctx.fillStyle=it.c;ctx.globalAlpha=it.name==='Rug'?0.55:0.9;
   ctx.beginPath();ctx.roundRect(it.x*s,it.y*s,it.w*s,it.h*s,6);ctx.fill();ctx.globalAlpha=1;
   ctx.strokeStyle=i===sel?'#dc2626':'#57534e';ctx.lineWidth=i===sel?3:1.5;ctx.stroke();
   ctx.fillStyle='#111';ctx.font='bold 13px sans-serif';ctx.fillText(it.name+' '+it.w+'×'+it.h+'ft',it.x*s+6,it.y*s+18);});
  var overlap=false;
  for(var a=0;a<items.length;a++)for(var b=a+1;b<items.length;b++){var A=items[a],B=items[b];
   if(A.name!=='Rug'&&B.name!=='Rug'&&A.x<B.x+B.w&&B.x<A.x+A.w&&A.y<B.y+B.h&&B.y<A.y+A.h)overlap=true;}
  q(el,'[data-r=out]').textContent=(sel>=0?'Selected: '+items[sel].name+'. ':'Drag pieces to move them. ')+(overlap?'⚠️ Some furniture overlaps.':'No overlaps (rugs excluded).');}
 function pos(e){var r=cv.getBoundingClientRect(),s=scale();return{x:(e.clientX-r.left)*640/r.width/s,y:(e.clientY-r.top)*480/r.height/s};}
 cv.onpointerdown=function(e){var p=pos(e);sel=-1;
  for(var i=items.length-1;i>=0;i--){var it=items[i];if(p.x>=it.x&&p.x<=it.x+it.w&&p.y>=it.y&&p.y<=it.y+it.h){sel=i;drag={dx:p.x-it.x,dy:p.y-it.y};break;}}
  cv.setPointerCapture(e.pointerId);draw();};
 cv.onpointermove=function(e){if(sel<0||!drag)return;var p=pos(e),it=items[sel];
  it.x=Math.max(0,Math.min(num(q(el,'[data-r=rw]').value,16)-it.w,p.x-drag.dx));
  it.y=Math.max(0,Math.min(num(q(el,'[data-r=rd]').value,12)-it.h,p.y-drag.dy));draw();};
 cv.onpointerup=function(){drag=null;save('room-layout',items);};
 q(el,'[data-a=add]').onclick=function(){var name=q(el,'[data-r=piece]').value,p=PIECES[name];
  items.push({name:name,x:1,y:1,w:p[0],h:p[1],c:p[2]});sel=items.length-1;save('room-layout',items);draw();};
 q(el,'[data-a=rotate]').onclick=function(){if(sel<0)return;var it=items[sel],t=it.w;it.w=it.h;it.h=t;save('room-layout',items);draw();};
 q(el,'[data-a=del]').onclick=function(){if(sel<0)return;items.splice(sel,1);sel=-1;save('room-layout',items);draw();};
 qa(el,'input').forEach(function(x){x.oninput=draw;});draw();
});

/* 47 Curtain calculator */
add('q3-curtain-calculator','🪟','Curtain Fabric Calculator','Home','Fabric, panels and rod length for any window.',function(el){
 el.innerHTML='<div style="'+gridStyle(2,8)+'">'
 +'<label class="q-label">Window width (in) <input class="q-in" data-r="w" type="number" value="60"></label>'
 +'<label class="q-label">Drop / length (in) <input class="q-in" data-r="drop" type="number" value="84"></label>'
 +'<label class="q-label">Fullness <select class="q-in" data-r="full"><option value="1.5">1.5× flat</option><option value="2" selected>2× classic</option><option value="2.5">2.5× lush</option></select></label>'
 +'<label class="q-label">Fabric width (in) <input class="q-in" data-r="fw" type="number" value="54"></label>'
 +'<label class="q-label">Panels <select class="q-in" data-r="panels"><option>1</option><option selected>2</option></select></label>'
 +'<label class="q-label">Rod extends each side (in) <input class="q-in" data-r="ext" type="number" value="8"></label></div>'
 +'<div class="q-out" data-r="out" style="margin-top:10px"></div>';
 function calc(){var g=function(r){return num(q(el,'[data-r='+r+']').value);};
  var rod=g('w')+2*g('ext'),flatWidth=rod*g('full'),widths=Math.ceil(flatWidth/Math.max(20,g('fw')-2));
  var cutLength=g('drop')+10; // header + hem
  var yards=widths*cutLength/36;
  q(el,'[data-r=out]').innerHTML='Rod length: <b>'+fmt(rod,0)+' in</b> ('+fmt(rod/12,1)+' ft)<br>'
   +'Fabric needed: <b>'+fmt(yards,1)+' yards</b> of '+g('fw')+'-in-wide fabric ('+widths+' width'+(widths>1?'s':'')+' × '+fmt(cutLength,0)+' in cuts)<br>'
   +'Each of '+g('panels')+' panel(s) finishes about '+fmt(flatWidth/g('panels'),0)+' in wide (flat) for '+g('full')+'× fullness.<br>'
   +'<small>Includes 10 in per cut for header and hem. Add extra for pattern matching; hang the rod 4–6 in above the frame.</small>';}
 qa(el,'input,select').forEach(function(x){x.oninput=calc;});calc();
});

/* 48 Lighting lumens */
add('q3-lighting-lumens','💡','Lighting Lumens Planner','Home','How many bulbs a room really needs.',function(el){
 var ROOMS={'Living room':150,'Kitchen':300,'Bedroom':120,'Bathroom':250,'Home office':400,'Hallway':100,'Dining room':200};
 el.innerHTML='<div style="'+gridStyle(2,8)+'">'
 +'<label class="q-label">Room <select class="q-in" data-r="room">'+Object.keys(ROOMS).map(function(k){return '<option>'+k+'</option>';}).join('')+'</select></label>'
 +'<label class="q-label">Area (sq ft) <input class="q-in" data-r="area" type="number" value="180"></label>'
 +'<label class="q-label">Bulb brightness (lumens) <input class="q-in" data-r="bulb" type="number" value="800"></label>'
 +'<label class="q-label">Ceiling height (ft) <input class="q-in" data-r="ceil" type="number" value="9"></label></div>'
 +'<div class="q-out" data-r="out" style="margin-top:10px"></div>';
 function calc(){var lux=ROOMS[q(el,'[data-r=room]').value],area=num(q(el,'[data-r=area]').value),bulb=Math.max(100,num(q(el,'[data-r=bulb]').value,800)),ceil=num(q(el,'[data-r=ceil]').value,9);
  var sqm=area*0.0929,heightFactor=ceil>10?1.25:ceil>9?1.1:1;
  var lumens=lux*sqm*heightFactor,bulbs=Math.ceil(lumens/bulb),watts=bulbs*bulb/90;
  q(el,'[data-r=out]').innerHTML='Target: <b>'+fmt(lumens,0)+' lumens</b> ('+lux+' lux for a '+esc(q(el,'[data-r=room]').value.toLowerCase())+')<br>'
   +'That is about <b>'+bulbs+' × '+fmt(bulb,0)+'-lumen bulbs</b>, roughly '+fmt(watts,0)+' W total with LEDs.<br>'
   +'<small>Spread sources around the room rather than one bright centre light. Warm 2700K suits living spaces; 4000K suits kitchens and desks.</small>';}
 qa(el,'input,select').forEach(function(x){x.oninput=calc;});calc();
});

/* 49 Laundry symbols */
add('q3-laundry-symbols','🧺','Laundry Symbol Decoder','Home','Tap a care symbol to decode it — then quiz yourself.',function(el){
 var SYMS=[['🫧','Wash tub','Machine wash. Dots or numbers inside = temperature (30° gentle, 40° normal, 60° hot). Lines underneath = gentler cycle.'],
  ['✋','Hand wash','Hand wash only, cool water, do not wring hard.'],
  ['🚫💧','Do not wash','Do not wash — specialist dry clean only.'],
  ['△','Bleach allowed','Any bleach may be used.'],
  ['△̸','Do not bleach','No bleach of any kind.'],
  ['▽','Non-chlorine bleach','Oxygen / colour-safe bleach only.'],
  ['◯','Tumble dry','Tumble drying allowed; dots = heat (1 low, 2 medium).'],
  ['⊗','Do not tumble dry','Air dry instead.'],
  ['⬜','Line dry','Hang on a line to dry.'],
  ['▭','Dry flat','Lay flat to dry (knits keep their shape).'],
  ['♨️','Iron','Ironing allowed; dots = heat (1 cool for synthetics, 2 medium, 3 hot for cotton/linen).'],
  ['🚫♨️','Do not iron','Do not iron or steam.'],
  ['Ⓟ','Dry clean (P)','Professional dry clean with perchloroethylene solvent.'],
  ['Ⓕ','Dry clean (F)','Professional dry clean with petroleum solvent.'],
  ['⊗⃝','Do not dry clean','Do not dry clean — wash as directed instead.'],
  ['💧💧','Wring gently','Twisted-rope symbol: wringing allowed; crossed out means do not wring.']];
 el.innerHTML='<div class="q-row"><input class="q-in" data-r="search" placeholder="Search symbols…" style="flex:1"><button class="q-btn" data-a="quiz">Quiz me</button></div>'
 +'<div data-r="grid" style="'+gridStyle(4,6)+'margin:10px 0"></div><div class="q-out" data-r="out">Tap any symbol for what it means.</div>';
 var quizIdx=-1;
 function draw(){var term=q(el,'[data-r=search]').value.toLowerCase();
  q(el,'[data-r=grid]').innerHTML=SYMS.map(function(s,i){if(term&&s[1].toLowerCase().indexOf(term)<0&&s[2].toLowerCase().indexOf(term)<0)return '';
   return '<button data-i="'+i+'" style="padding:12px 4px;border-radius:10px;border:1px solid #cbd5e1;background:#fff;cursor:pointer"><div style="font-size:26px">'+s[0]+'</div><div class="q-label">'+esc(s[1])+'</div></button>';}).join('');
  qa(el,'[data-i]').forEach(function(b){b.onclick=function(){var s=SYMS[+b.dataset.i];
   if(quizIdx>-1){q(el,'[data-r=out]').innerHTML=(+b.dataset.i===quizIdx?'✅ Correct! ':'❌ That is '+esc(s[1])+'. ')+'<b>'+esc(SYMS[quizIdx][1])+'</b>: '+esc(SYMS[quizIdx][2]);quizIdx=-1;}
   else q(el,'[data-r=out]').innerHTML='<b>'+s[0]+' '+esc(s[1])+'</b> — '+esc(s[2]);};});}
 q(el,'[data-r=search]').oninput=draw;
 q(el,'[data-a=quiz]').onclick=function(){quizIdx=(Math.random()*SYMS.length)|0;
  q(el,'[data-r=search]').value='';draw();
  q(el,'[data-r=out]').textContent='Quiz: which symbol means “'+SYMS[quizIdx][1]+'”? Tap it.';};
 draw();
});
})();
