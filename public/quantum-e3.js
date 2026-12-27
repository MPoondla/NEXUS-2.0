(function(){var F=window.NexusQuantumFeatures=window.NexusQuantumFeatures||[];function add(id,icon,name,cat,desc,mount){F.push({id:id,icon:icon,name:name,cat:cat,desc:desc,mount:mount});}
function esc(s){return String(s==null?'':s).replace(/[&<>\"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function fmt(n,d){if(!isFinite(n))return'—';return Number(n.toFixed(d==null?2:d)).toLocaleString('en-US',{maximumFractionDigits:d==null?2:d});}
function money(n){return (n<0?'-$':'$')+fmt(Math.abs(n),2);}
function clamp(n,a,b){return Math.max(a,Math.min(b,n));}
function ri(a,b){return a+Math.floor(Math.random()*(b-a+1));}
function pick(a){return a[Math.floor(Math.random()*a.length)];}
function shuffle(a){a=a.slice();for(var i=a.length-1;i>0;i--){var j=Math.floor(Math.random()*(i+1));var t=a[i];a[i]=a[j];a[j]=t;}return a;}
function lsGet(k,d){try{var v=localStorage.getItem('nexus2-e3-'+k);return v==null?d:JSON.parse(v);}catch(e){return d;}}
function lsSet(k,v){try{localStorage.setItem('nexus2-e3-'+k,JSON.stringify(v));}catch(e){}}
function fld(l,n,val,step){return'<label class="q-label">'+esc(l)+'</label><input class="q-in" name="'+n+'" type="number" step="'+(step||'any')+'" value="'+esc(val)+'">';}
function txt(l,n,val){return'<label class="q-label">'+esc(l)+'</label><input class="q-in" name="'+n+'" type="text" value="'+esc(val)+'">';}
function area(l,n,val,rows){return'<label class="q-label">'+esc(l)+'</label><textarea class="q-in" name="'+n+'" rows="'+(rows||4)+'">'+esc(val)+'</textarea>';}
function sel(l,n,opts,val){var h='<label class="q-label">'+esc(l)+'</label><select class="q-in" name="'+n+'">';opts.forEach(function(o){h+='<option value="'+esc(o[0])+'"'+(String(o[0])===String(val)?' selected':'')+'>'+esc(o[1])+'</option>';});return h+'</select>';}
function v(el,n){var e=el.querySelector('[name="'+n+'"]');return e?parseFloat(e.value):NaN;}
function s(el,n){var e=el.querySelector('[name="'+n+'"]');return e?e.value:'';}
function need(){for(var i=0;i<arguments.length;i++)if(!isFinite(arguments[i]))throw new Error('Please enter valid numbers in every field.');}
function rng(x,a,b,label){if(!(x>=a&&x<=b))throw new Error((label||'Value')+' must be between '+a+' and '+b+'.');}
function ui(el,html,calc){el.innerHTML=html+'<div class="q-out"></div>';var o=el.querySelector('.q-out');function run(){try{o.innerHTML=calc(el);}catch(e){o.textContent=e.message;}}el.addEventListener('input',run);el.addEventListener('change',run);run();}
function act(el,html,label,fn,init){el.innerHTML=html+'<div class="q-row"><button type="button" class="q-btn" data-act="1">'+esc(label)+'</button></div><div class="q-out"></div>';var o=el.querySelector('.q-out');el.querySelector('[data-act]').addEventListener('click',function(){try{fn(el,o);}catch(e){o.textContent=e.message;}});if(init)try{init(el,o);}catch(e){o.textContent=e.message;}}
function shell(el,html){el.innerHTML=html+'<div class="q-out"></div>';return el.querySelector('.q-out');}
var AC=null;function tone(freq,dur,type,delay,vol){try{AC=AC||new(window.AudioContext||window.webkitAudioContext)();if(AC.state==='suspended')AC.resume();var t=AC.currentTime+(delay||0),o=AC.createOscillator(),g=AC.createGain();o.type=type||'sine';o.frequency.value=freq;g.gain.setValueAtTime(vol||0.16,t);g.gain.exponentialRampToValueAtTime(0.001,t+(dur||0.5));o.connect(g);g.connect(AC.destination);o.start(t);o.stop(t+(dur||0.5)+0.05);}catch(e){}}
function noteFreq(midi){return 440*Math.pow(2,(midi-69)/12);}
var NOTE_NAMES=['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'];
function canvas(el,w,h){el.innerHTML='<canvas width="'+w+'" height="'+h+'" style="max-width:100%;border-radius:12px;background:#14161a"></canvas><div class="q-row"></div><div class="q-out"></div>';return{c:el.querySelector('canvas'),ctx:el.querySelector('canvas').getContext('2d'),row:el.querySelector('.q-row'),out:el.querySelector('.q-out')};}
function mkBtn(row,label,fn){var b=document.createElement('button');b.type='button';b.className='q-btn';b.textContent=label;b.addEventListener('click',fn);row.appendChild(b);return b;}
function gridBtn(txt2,style){return'<button type="button" class="q-btn" style="min-width:42px;padding:8px 6px;margin:2px;'+(style||'')+'">'+esc(txt2)+'</button>';}

/* ===== GAMES 001-020 ===== */
add('e3-001','🎯','Mastermind Code Breaker','Games','Crack a hidden 4-colour code in 10 guesses with black/white peg feedback.',function(el){
var cols=['🔴','🟠','🟡','🟢','🔵','🟣'],secret,left,hist;
function reset(){secret=[ri(0,5),ri(0,5),ri(0,5),ri(0,5)];left=10;hist=[];draw('New code set. Pick 4 colours and guess.');}
function draw(msg){var h='<div class="q-row">';for(var i=0;i<4;i++){h+='<select class="q-in" name="g'+i+'">';cols.forEach(function(c,j){h+='<option value="'+j+'">'+c+'</option>';});h+='</select>';}
h+='<button type="button" class="q-btn" data-go="1">Guess</button><button type="button" class="q-btn" data-new="1">New code</button></div><div class="q-out">'+esc(msg)+(hist.length?'\n'+hist.map(esc).join('\n'):'')+'</div>';el.innerHTML=h;
el.querySelector('[data-new]').addEventListener('click',reset);
el.querySelector('[data-go]').addEventListener('click',function(){if(left<=0)return;var g=[0,1,2,3].map(function(i){return +s(el,'g'+i);});var black=0,sc={},gc={};
for(var i=0;i<4;i++){if(g[i]===secret[i])black++;else{sc[secret[i]]=(sc[secret[i]]||0)+1;gc[g[i]]=(gc[g[i]]||0)+1;}}
var white=0;Object.keys(gc).forEach(function(k){white+=Math.min(gc[k],sc[k]||0);});left--;
hist.push(g.map(function(x){return cols[x];}).join(' ')+'  ⚫×'+black+' ⚪×'+white);
if(black===4)draw('🎉 Cracked it with '+(left)+' guesses to spare!');else if(left===0)draw('Out of guesses. Code was '+secret.map(function(x){return cols[x];}).join(' '));else draw(left+' guesses left. ⚫ = right colour+place, ⚪ = right colour, wrong place.');});}
reset();});
add('e3-002','🗼','Tower of Hanoi','Games','Move the whole tower to the right peg — never place a bigger disc on a smaller one.',function(el){
var pegs,selPeg,moves,N=4;
function reset(){pegs=[[4,3,2,1],[],[]];selPeg=-1;moves=0;draw();}
function draw(){var h='<div class="q-row">';pegs.forEach(function(p,i){h+='<button type="button" class="q-btn" data-p="'+i+'" style="min-width:110px;min-height:110px;white-space:pre-line;'+(selPeg===i?'outline:3px solid #fff;':'')+'">Peg '+(i+1)+'\n'+(p.length?p.slice().reverse().map(function(d){return'▬'.repeat(d*2)+' '+d;}).join('\n'):'·')+'</button>';});
h+='<button type="button" class="q-btn" data-r="1">Reset</button></div><div class="q-out">Moves: '+moves+' · Minimum possible: 15. '+(pegs[2].length===N?'🎉 Solved!':selPeg<0?'Tap a peg to pick up its top disc.':'Tap a destination peg.')+'</div>';el.innerHTML=h;
el.querySelector('[data-r]').addEventListener('click',reset);
el.querySelectorAll('[data-p]').forEach(function(b){b.addEventListener('click',function(){var i=+b.getAttribute('data-p');
if(selPeg<0){if(pegs[i].length)selPeg=i;}
else if(selPeg===i)selPeg=-1;
else{var d=pegs[selPeg][pegs[selPeg].length-1],top=pegs[i][pegs[i].length-1];if(top===undefined||d<top){pegs[i].push(pegs[selPeg].pop());moves++;}selPeg=-1;}
draw();});});}
reset();});
add('e3-003','▦','Nonogram Picture Puzzle','Games','Fill the 5×5 grid so each row/column matches its run-length clues.',function(el){
var sol=[[0,1,1,1,0],[1,0,1,0,1],[1,1,1,1,1],[0,1,0,1,0],[0,0,1,0,0]],grid;
function clues(line){var r=[],c=0;line.forEach(function(x){if(x)c++;else if(c){r.push(c);c=0;}});if(c)r.push(c);return r.length?r.join('-'):'0';}
function reset(){grid=Array.from({length:5},function(){return[0,0,0,0,0];});draw();}
function draw(){var colC=[0,1,2,3,4].map(function(c){return clues(sol.map(function(r){return r[c];}));});
var h='<div class="q-out" style="margin-bottom:8px">Column clues: '+colC.join(' · ')+'</div>';
grid.forEach(function(row,r){h+='<div class="q-row"><span class="q-label" style="min-width:44px">'+clues(sol[r])+'</span>';row.forEach(function(x,c){h+=gridBtn(x?'⬛':'⬜','background:'+(x?'#8ab4f8':'#3c4043'));});h+='</div>';});
var won=grid.every(function(row,r){return row.every(function(x,c){return x===sol[r][c];});});
h+='<div class="q-row"><button type="button" class="q-btn" data-r="1">Clear</button></div><div class="q-out">'+(won?'🎉 Picture complete — it is a little house with a chimney heart!':'Tap cells to fill. Numbers = lengths of consecutive filled runs.')+'</div>';el.innerHTML=h;
el.querySelector('[data-r]').addEventListener('click',reset);
var btns=el.querySelectorAll('.q-row .q-btn');var idx=0;grid.forEach(function(row,r){row.forEach(function(x,c){var b=btns[idx++];if(b)b.addEventListener('click',function(){grid[r][c]=grid[r][c]?0:1;draw();});});});}
reset();});
add('e3-004','🚢','Battleship vs Computer','Games','Sink the computer fleet on an 8×8 sea before it sinks yours. Tap to fire.',function(el){
var N=8,ships=[3,3,2],enemy,mine,shots,foeShots,over;
function place(){var b=Array.from({length:N},function(){return Array(N).fill(0);});ships.forEach(function(len){var ok=false;while(!ok){var horiz=Math.random()<0.5,r=ri(0,N-1),c=ri(0,N-1);ok=true;for(var i=0;i<len;i++){var rr=r+(horiz?0:i),cc=c+(horiz?i:0);if(rr>=N||cc>=N||b[rr][cc])ok=false;}if(ok)for(var j=0;j<len;j++)b[r+(horiz?0:j)][c+(horiz?j:0)]=1;}});return b;}
function reset(){enemy=place();mine=place();shots={};foeShots={};over=false;draw('Fire at the enemy sea (top). Your fleet is below.');}
function board(b,shot,show){var h='';for(var r=0;r<N;r++){h+='<div class="q-row" style="gap:0">';for(var c=0;c<N;c++){var k=r+','+c,t='🌊';if(shot[k])t=b[r][c]?'💥':'✖';else if(show&&b[r][c])t='🚢';h+='<button type="button" class="q-btn" data-cell="'+k+'" style="min-width:36px;padding:5px 2px;margin:1px;background:#2b3a4a;color:#fff">'+t+'</button>';}h+='</div>';}return h;}
function alive(b,shot){var n=0;b.forEach(function(row,r){row.forEach(function(x,c){if(x&&!shot[r+','+c])n++;});});return n;}
function draw(msg){el.innerHTML='<div class="q-label">Enemy sea — tap to fire</div>'+board(enemy,shots,false)+'<div class="q-label" style="margin-top:8px">Your fleet</div>'+board(mine,foeShots,true)+'<div class="q-row"><button type="button" class="q-btn" data-r="1">New battle</button></div><div class="q-out">'+esc(msg)+'\nEnemy hull left: '+alive(enemy,shots)+' · Yours: '+alive(mine,foeShots)+'</div>';
el.querySelector('[data-r]').addEventListener('click',reset);
el.querySelectorAll('[data-cell]').forEach(function(b,idx){if(idx>=N*N)return;b.addEventListener('click',function(){if(over)return;var k=b.getAttribute('data-cell');if(shots[k])return;shots[k]=1;var p=k.split(','),hit=enemy[+p[0]][+p[1]];
if(alive(enemy,shots)===0){over=true;draw('🏆 You sank the whole enemy fleet!');return;}
var fk;do{fk=ri(0,N-1)+','+ri(0,N-1);}while(foeShots[fk]);foeShots[fk]=1;var fp=fk.split(','),fhit=mine[+fp[0]][+fp[1]];
if(alive(mine,foeShots)===0){over=true;draw('💀 Your fleet is sunk. Rematch?');return;}
draw((hit?'💥 Hit! ':'Miss. ')+(fhit?'Enemy hit your ship!':'Enemy missed.'));});});}
reset();});
add('e3-005','⚫','Reversi Othello Mini','Games','Flip discs by sandwiching them. You are black; the computer plays white greedily.',function(el){
var N=6,b,over;
function reset(){b=Array.from({length:N},function(){return Array(N).fill(0);});b[2][2]=2;b[3][3]=2;b[2][3]=1;b[3][2]=1;over=false;draw('Your move (⚫). Legal squares glow.');}
function flips(r,c,p){if(b[r][c])return[];var out=[],dirs=[[0,1],[0,-1],[1,0],[-1,0],[1,1],[1,-1],[-1,1],[-1,-1]];
dirs.forEach(function(d){var line=[],rr=r+d[0],cc=c+d[1];while(rr>=0&&rr<N&&cc>=0&&cc<N&&b[rr][cc]===3-p){line.push([rr,cc]);rr+=d[0];cc+=d[1];}if(line.length&&rr>=0&&rr<N&&cc>=0&&cc<N&&b[rr][cc]===p)out=out.concat(line);});return out;}
function moves(p){var m=[];for(var r=0;r<N;r++)for(var c=0;c<N;c++){var f=flips(r,c,p);if(f.length)m.push({r:r,c:c,f:f});}return m;}
function apply(m,p){b[m.r][m.c]=p;m.f.forEach(function(x){b[x[0]][x[1]]=p;});}
function counts(){var a=0,w=0;b.forEach(function(row){row.forEach(function(x){if(x===1)a++;if(x===2)w++;});});return[a,w];}
function draw(msg){var legal={};moves(1).forEach(function(m){legal[m.r+','+m.c]=1;});var h='';
for(var r=0;r<N;r++){h+='<div class="q-row" style="gap:0">';for(var c=0;c<N;c++){var t=b[r][c]===1?'⚫':b[r][c]===2?'⚪':legal[r+','+c]?'·':' ';h+='<button type="button" class="q-btn" data-cell="'+r+','+c+'" style="min-width:44px;padding:9px 2px;margin:1px;background:#1e6b3a;color:#fff">'+t+'</button>';}h+='</div>';}
var ct=counts();h+='<div class="q-row"><button type="button" class="q-btn" data-r="1">New game</button></div><div class="q-out">⚫ '+ct[0]+' · ⚪ '+ct[1]+'\n'+esc(msg)+'</div>';el.innerHTML=h;
el.querySelector('[data-r]').addEventListener('click',reset);
el.querySelectorAll('[data-cell]').forEach(function(btn){btn.addEventListener('click',function(){if(over)return;var p=btn.getAttribute('data-cell').split(','),r=+p[0],c=+p[1],f=flips(r,c,1);if(!f.length)return;apply({r:r,c:c,f:f},1);
var cm=moves(2);if(cm.length){cm.sort(function(x,y){return y.f.length-x.f.length;});apply(cm[0],2);}
if(!moves(1).length&&!moves(2).length){over=true;var k=counts();draw(k[0]>k[1]?'🏆 You win!':k[0]<k[1]?'Computer wins.':'Draw!');}
else if(!moves(1).length){var cm2=moves(2);if(cm2.length)apply(cm2[0],2);draw('No move for you — computer played again.');}
else draw('Your move (⚫).');});});}
reset();});
add('e3-006','⚪','Gomoku Five in a Row','Games','Get five stones in a line on a 9×9 board against a blocking computer.',function(el){
var N=9,b,over;
function reset(){b=Array.from({length:N},function(){return Array(N).fill(0);});over=false;draw('You are ⚫. Five in a row wins.');}
function line(r,c,p){var dirs=[[0,1],[1,0],[1,1],[1,-1]];for(var d=0;d<4;d++){var n=1;for(var sgn=-1;sgn<=1;sgn+=2){var rr=r,cc=c;while(true){rr+=dirs[d][0]*sgn;cc+=dirs[d][1]*sgn;if(rr<0||rr>=N||cc<0||cc>=N||b[rr][cc]!==p)break;n++;}}if(n>=5)return true;}return false;}
function score(r,c,p){if(b[r][c])return-1;b[r][c]=p;var dirs=[[0,1],[1,0],[1,1],[1,-1]],best=0;dirs.forEach(function(d){var n=1;for(var sgn=-1;sgn<=1;sgn+=2){var rr=r,cc=c;while(true){rr+=d[0]*sgn;cc+=d[1]*sgn;if(rr<0||rr>=N||cc<0||cc>=N||b[rr][cc]!==p)break;n++;}}best=Math.max(best,n);});b[r][c]=0;return best;}
function draw(msg){var h='';for(var r=0;r<N;r++){h+='<div class="q-row" style="gap:0">';for(var c=0;c<N;c++){h+='<button type="button" class="q-btn" data-cell="'+r+','+c+'" style="min-width:34px;padding:6px 2px;margin:1px;background:#c9a86a;color:#222">'+(b[r][c]===1?'⚫':b[r][c]===2?'⚪':'·')+'</button>';}h+='</div>';}
h+='<div class="q-row"><button type="button" class="q-btn" data-r="1">New game</button></div><div class="q-out">'+esc(msg)+'</div>';el.innerHTML=h;
el.querySelector('[data-r]').addEventListener('click',reset);
el.querySelectorAll('[data-cell]').forEach(function(btn){btn.addEventListener('click',function(){if(over)return;var p=btn.getAttribute('data-cell').split(','),r=+p[0],c=+p[1];if(b[r][c])return;b[r][c]=1;
if(line(r,c,1)){over=true;draw('🏆 Five in a row — you win!');return;}
var best=-1,br=-1,bc=-1;for(var i=0;i<N;i++)for(var j=0;j<N;j++){if(b[i][j])continue;var sc=Math.max(score(i,j,2)*2,score(i,j,1)*1.9)+Math.random()*0.3;if(sc>best){best=sc;br=i;bc=j;}}
if(br<0){over=true;draw('Board full — draw.');return;}b[br][bc]=2;
if(line(br,bc,2)){over=true;draw('Computer got five. Rematch?');return;}draw('Your move (⚫).');});});}
reset();});
add('e3-007','🫘','Mancala Kalah','Games','Sow stones around the pits, capture opposite pits, fill your store. Vs computer.',function(el){
var pits,over; /*0-5 you,6 your store,7-12 foe,13 foe store*/
function reset(){pits=[4,4,4,4,4,4,0,4,4,4,4,4,4,0];over=false;draw('Tap one of your pits (bottom row).');}
function sow(start,player){var stones=pits[start];pits[start]=0;var i=start;while(stones>0){i=(i+1)%14;if(player===0&&i===13)continue;if(player===1&&i===6)continue;pits[i]++;stones--;}
var ownStore=player===0?6:13,again=i===ownStore;
if(!again&&pits[i]===1&&((player===0&&i<6)||(player===1&&i>6&&i<13))){var opp=12-i;if(pits[opp]>0){pits[ownStore]+=pits[opp]+1;pits[opp]=0;pits[i]=0;}}
return again;}
function sideEmpty(p){var a=p===0?[0,1,2,3,4,5]:[7,8,9,10,11,12];return a.every(function(i){return pits[i]===0;});}
function finish(){if(sideEmpty(0)||sideEmpty(1)){for(var i=0;i<6;i++){pits[6]+=pits[i];pits[i]=0;}for(var j=7;j<13;j++){pits[13]+=pits[j];pits[j]=0;}over=true;return true;}return false;}
function foeTurn(){var guard=0;while(!over&&guard++<10){var opts=[7,8,9,10,11,12].filter(function(i){return pits[i]>0;});if(!opts.length)break;var choice=pick(opts);var again=sow(choice,1);if(finish())break;if(!again)break;}}
function draw(msg){function pit(i,label){return'<button type="button" class="q-btn" data-p="'+i+'" style="min-width:52px">'+label+'<br>'+pits[i]+'</button>';}
var h='<div class="q-row"><span class="q-label">Foe store '+pits[13]+'</span>';[12,11,10,9,8,7].forEach(function(i){h+=pit(i,'·');});h+='</div><div class="q-row"><span class="q-label">Your store '+pits[6]+'</span>';[0,1,2,3,4,5].forEach(function(i){h+=pit(i,'▲');});h+='</div>';
h+='<div class="q-row"><button type="button" class="q-btn" data-r="1">New game</button></div><div class="q-out">'+esc(msg)+(over?'\nFinal: you '+pits[6]+' · foe '+pits[13]+(pits[6]>pits[13]?' 🏆 You win!':pits[6]<pits[13]?' Foe wins.':' Draw!'):'')+'</div>';el.innerHTML=h;
el.querySelector('[data-r]').addEventListener('click',reset);
el.querySelectorAll('[data-p]').forEach(function(btn){btn.addEventListener('click',function(){if(over)return;var i=+btn.getAttribute('data-p');if(i>5||pits[i]===0)return;var again=sow(i,0);if(finish()){draw('Game over.');return;}
if(again){draw('Last stone in your store — go again!');return;}foeTurn();draw(over?'Game over.':'Your move.');});});}
reset();});
add('e3-008','🎲','Yahtzee Scorecard Roller','Games','Roll five dice, hold any, score 13 categories. Full solo Yahtzee scoring.',function(el){
var dice,held,rollsLeft,scores,cats=[['Ones',function(d){return sumOf(d,1);}],['Twos',function(d){return sumOf(d,2);}],['Threes',function(d){return sumOf(d,3);}],['Fours',function(d){return sumOf(d,4);}],['Fives',function(d){return sumOf(d,5);}],['Sixes',function(d){return sumOf(d,6);}],['Three of a kind',function(d){return kind(d,3)?total(d):0;}],['Four of a kind',function(d){return kind(d,4)?total(d):0;}],['Full house',function(d){var c=counts(d);return(c.indexOf(3)>=0&&c.indexOf(2)>=0)||c.indexOf(5)>=0?25:0;}],['Small straight',function(d){var u=[...new Set(d)].join('');return/1234|2345|3456/.test(u)?30:0;}],['Large straight',function(d){var u=[...new Set(d)].sort().join('');return(u==='12345'||u==='23456')?40:0;}],['Yahtzee',function(d){return kind(d,5)?50:0;}],['Chance',function(d){return total(d);}]];
function counts(d){var c=[0,0,0,0,0,0,0];d.forEach(function(x){c[x]++;});return c;}
function sumOf(d,n){return d.filter(function(x){return x===n;}).reduce(function(a,b){return a+b;},0);}
function total(d){return d.reduce(function(a,b){return a+b;},0);}
function kind(d,n){return Math.max.apply(null,counts(d))>=n;}
function reset(){dice=[1,2,3,4,5];held=[0,0,0,0,0];rollsLeft=3;scores={};draw('Roll to start your turn.');}
function roll(){if(rollsLeft<=0)return;dice=dice.map(function(d,i){return held[i]?d:ri(1,6);});rollsLeft--;draw(rollsLeft?rollsLeft+' rolls left — tap dice to hold, or score below.':'No rolls left — pick a category.');}
function draw(msg){var faces=['⚀','⚁','⚂','⚃','⚄','⚅'];var h='<div class="q-row">';dice.forEach(function(d,i){h+='<button type="button" class="q-btn" data-d="'+i+'" style="font-size:30px;'+(held[i]?'outline:3px solid #ffd54f;':'')+'">'+faces[d-1]+'</button>';});
h+='<button type="button" class="q-btn" data-roll="1">Roll ('+rollsLeft+')</button><button type="button" class="q-btn" data-r="1">New game</button></div><div class="q-row">';
cats.forEach(function(c,i){var used=scores[i]!==undefined;h+='<button type="button" class="q-btn" data-cat="'+i+'" '+(used?'disabled style="opacity:.45"':'')+'>'+esc(c[0])+': '+(used?scores[i]:c[1](dice))+'</button>';});
var upper=[0,1,2,3,4,5].reduce(function(a,i){return a+(scores[i]||0);},0);var grand=Object.keys(scores).reduce(function(a,k){return a+scores[k];},0)+(upper>=63?35:0);
h+='</div><div class="q-out">'+esc(msg)+'\nUpper section: '+upper+'/63'+(upper>=63?' (+35 bonus!)':'')+' · Total so far: '+grand+(Object.keys(scores).length===13?'\n🏁 Final score: '+grand:'')+'</div>';el.innerHTML=h;
el.querySelector('[data-roll]').addEventListener('click',roll);el.querySelector('[data-r]').addEventListener('click',reset);
el.querySelectorAll('[data-d]').forEach(function(b){b.addEventListener('click',function(){var i=+b.getAttribute('data-d');held[i]=held[i]?0:1;draw(held[i]?'Die held.':'Die released.');});});
el.querySelectorAll('[data-cat]').forEach(function(b){b.addEventListener('click',function(){var i=+b.getAttribute('data-cat');if(scores[i]!==undefined||rollsLeft===3)return;scores[i]=cats[i][1](dice);held=[0,0,0,0,0];rollsLeft=3;draw('Scored '+scores[i]+' in '+cats[i][0]+'. Roll for next turn.');});});}
reset();});
add('e3-009','🂡','Blackjack Table Trainer','Games','Play hands vs the dealer with a chip stack and basic-strategy hints.',function(el){
var deck,player,dealer,chips=lsGet('bj-chips',500),bet=25,phase='bet',msg='Place a bet and deal.';
function newDeck(){deck=[];['♠','♥','♦','♣'].forEach(function(su){['A','2','3','4','5','6','7','8','9','10','J','Q','K'].forEach(function(r){deck.push(r+su);});});deck=shuffle(deck);}
function val(hand){var t=0,aces=0;hand.forEach(function(c){var r=c.slice(0,-1);if(r==='A'){aces++;t+=11;}else if('JQK'.indexOf(r)>=0)t+=10;else t+=+r;});while(t>21&&aces){t-=10;aces--;}return t;}
function hint(){var p=val(player),up=dealer[0].slice(0,-1),u=up==='A'?11:'JQK'.indexOf(up)>=0?10:+up;
if(p<=11)return'Hint: always hit '+p+'.';if(p>=17)return'Hint: stand on '+p+'.';
if(p>=13&&u<=6)return'Hint: stand — dealer is weak ('+up+').';if(p===12&&u>=4&&u<=6)return'Hint: stand vs '+up+'.';return'Hint: hit '+p+' vs '+up+'.';}
function settle(){while(val(dealer)<17)dealer.push(deck.pop());var p=val(player),d=val(dealer);
if(p>21){msg='Bust with '+p+'. Dealer wins.';}else if(d>21){chips+=bet*2;msg='Dealer busts with '+d+' — you win '+money(bet)+'!';}
else if(p>d){chips+=bet*2;msg='You '+p+' beat dealer '+d+' — win '+money(bet)+'!';}
else if(p<d){msg='Dealer '+d+' beats your '+p+'.';}else{chips+=bet;msg='Push at '+p+' — bet returned.';}
if(player.length===2&&p===21&&d!==21){chips+=Math.round(bet*0.5);msg='🂡 Blackjack! Pays 3:2.';}
lsSet('bj-chips',chips);phase='bet';}
function draw(){var h='<div class="q-row"><span class="q-label">Chips: '+money(chips)+'</span>'+sel('Bet','bet',[[10,'$10'],[25,'$25'],[50,'$50'],[100,'$100']],bet);
if(phase==='bet')h+='<button type="button" class="q-btn" data-deal="1">Deal</button>';
else h+='<button type="button" class="q-btn" data-hit="1">Hit</button><button type="button" class="q-btn" data-stand="1">Stand</button><button type="button" class="q-btn" data-double="1">Double</button>';
h+='<button type="button" class="q-btn" data-reset="1">Reset chips</button></div><div class="q-out">';
if(player)h+='Dealer: '+(phase==='play'?dealer[0]+' 🂠':dealer.join(' ')+' ('+val(dealer)+')')+'\nYou: '+player.join(' ')+' ('+val(player)+')\n';
h+=esc(msg)+(phase==='play'?'\n'+hint():'')+'</div>';el.innerHTML=h;
var bs=el.querySelector('[name="bet"]');if(bs)bs.addEventListener('change',function(){bet=+bs.value;});
function on(a,fn){var b=el.querySelector('[data-'+a+']');if(b)b.addEventListener('click',fn);}
on('reset',function(){chips=500;lsSet('bj-chips',500);msg='Chips reset to $500.';draw();});
on('deal',function(){bet=+s(el,'bet');if(bet>chips){msg='Not enough chips — reset or lower the bet.';draw();return;}chips-=bet;newDeck();player=[deck.pop(),deck.pop()];dealer=[deck.pop(),deck.pop()];phase='play';msg='Your move.';if(val(player)===21)settle();draw();});
on('hit',function(){player.push(deck.pop());if(val(player)>=21)settle();else msg='Your move.';draw();});
on('stand',function(){settle();draw();});
on('double',function(){if(chips<bet){msg='Not enough chips to double.';draw();return;}chips-=bet;bet*=2;player.push(deck.pop());settle();draw();});}
draw();});
add('e3-010','🃏','Higher or Lower Streak','Games','Guess if the next card is higher or lower. Build the longest streak.',function(el){
var deck,cur,streak=0,best=lsGet('hl-best',0),over=false;
function rank(c){return c.r;}
function drawCard(){if(!deck.length)deck=shuffle(Array.from({length:52},function(_,i){return{r:(i%13)+2,su:'♠♥♦♣'[Math.floor(i/13)]};}));return deck.pop();}
function label(c){return({11:'J',12:'Q',13:'K',14:'A'}[c.r]||c.r)+c.su;}
function reset(){deck=[];cur=drawCard();streak=0;over=false;draw('Current card: '+label(cur)+'. Next card higher or lower? (Aces high)');}
function draw(msg){el.innerHTML='<div class="q-row"><span style="font-size:44px">'+label(cur)+'</span><button type="button" class="q-btn" data-h="1">▲ Higher</button><button type="button" class="q-btn" data-l="1">▼ Lower</button><button type="button" class="q-btn" data-r="1">Restart</button></div><div class="q-out">Streak: '+streak+' · Best: '+best+'\n'+esc(msg)+'</div>';
el.querySelector('[data-r]').addEventListener('click',reset);
function guess(dir){if(over)return;var nxt=drawCard();var ok=dir>0?nxt.r>cur.r:nxt.r<cur.r;var tie=nxt.r===cur.r;cur=nxt;
if(tie)draw('Same rank — streak survives! Card: '+label(cur));
else if(ok){streak++;if(streak>best){best=streak;lsSet('hl-best',best);}draw('✅ Correct! Card: '+label(cur)+'. Keep going?');}
else{over=true;draw('❌ Wrong — it was '+label(cur)+'. Streak ended at '+streak+'.');}}
el.querySelector('[data-h]').addEventListener('click',function(){guess(1);});
el.querySelector('[data-l]').addEventListener('click',function(){guess(-1);});}
reset();});
add('e3-011','🔢','Digit Span Memory','Games','Watch a number flash, then type it back. Length grows each round.',function(el){
var len=3,seq='',phase='ready',score=0;
function draw(msg){var h='<div class="q-row"><button type="button" class="q-btn" data-go="1">'+(phase==='ready'?'Show number':'Next')+'</button></div>';
if(phase==='input')h+='<div class="q-row"><input class="q-in" name="ans" type="text" inputmode="numeric" placeholder="Type the digits"><button type="button" class="q-btn" data-check="1">Check</button></div>';
h+='<div class="q-out">Length: '+len+' · Rounds cleared: '+score+'\n'+esc(msg)+'</div>';el.innerHTML=h;
el.querySelector('[data-go]').addEventListener('click',function(){seq='';for(var i=0;i<len;i++)seq+=ri(0,9);phase='show';draw('Memorise: '+seq);
setTimeout(function(){if(phase==='show'){phase='input';draw('Now type it back.');var inp=el.querySelector('[name="ans"]');if(inp)inp.focus();}},1200+len*350);});
var chk=el.querySelector('[data-check]');if(chk)chk.addEventListener('click',function(){var a=s(el,'ans').trim();phase='ready';
if(a===seq){score++;len++;draw('✅ Correct! Length up to '+len+'.');}else{draw('❌ It was '+seq+'. You cleared '+score+' rounds; length resets to 3.');len=3;score=0;}});}
draw('Press Show number, memorise the flash, type it back.');});
add('e3-012','👀','Odd One Out Spotter','Games','One tile differs from the rest. Spot it fast — grids grow as you score.',function(el){
var score=0,size=3,start=0;
function round(){size=Math.min(7,3+Math.floor(score/3));var base=pick(['🍎','⭐','🔵','🐶','🌸','⚽']),odd=pick(['🍏','🌟','🔴','🐱','🌼','🏀'].filter(function(x){return x!==base;}));
var oddIdx=ri(0,size*size-1);start=Date.now();var h='<div class="q-label">Tap the odd one out</div>';
for(var r=0;r<size;r++){h+='<div class="q-row" style="gap:0">';for(var c=0;c<size;c++){var i=r*size+c;h+='<button type="button" class="q-btn" data-i="'+i+'" style="min-width:46px;font-size:22px;margin:2px">'+(i===oddIdx?odd:base)+'</button>';}h+='</div>';}
h+='<div class="q-out">Score: '+score+' · Grid: '+size+'×'+size+'</div>';el.innerHTML=h;
el.querySelectorAll('[data-i]').forEach(function(b){b.addEventListener('click',function(){var i=+b.getAttribute('data-i');
if(i===oddIdx){score++;var t=((Date.now()-start)/1000).toFixed(1);round();el.querySelector('.q-out').textContent='✅ Found in '+t+'s! Score: '+score;}
else{score=Math.max(0,score-1);el.querySelector('.q-out').textContent='❌ Not that one. Score: '+score;}});});}
round();});
add('e3-013','📍','Peg Solitaire','Games','Jump pegs over neighbours into empty holes. Leave as few pegs as you can.',function(el){
var b,selCell;
function reset(){b=[];for(var r=0;r<7;r++){b.push([]);for(var c=0;c<7;c++){var corner=(r<2||r>4)&&(c<2||c>4);b[r].push(corner?-1:1);}}b[3][3]=0;selCell=null;draw();}
function pegs(){var n=0;b.forEach(function(row){row.forEach(function(x){if(x===1)n++;});});return n;}
function anyMove(){for(var r=0;r<7;r++)for(var c=0;c<7;c++){if(b[r][c]!==1)continue;var dirs=[[0,1],[0,-1],[1,0],[-1,0]];for(var d=0;d<4;d++){var mr=r+dirs[d][0],mc=c+dirs[d][1],tr=r+2*dirs[d][0],tc=c+2*dirs[d][1];if(tr>=0&&tr<7&&tc>=0&&tc<7&&b[mr][mc]===1&&b[tr][tc]===0)return true;}}return false;}
function draw(){var h='';for(var r=0;r<7;r++){h+='<div class="q-row" style="gap:0">';for(var c=0;c<7;c++){var x=b[r][c];h+='<button type="button" class="q-btn" data-cell="'+r+','+c+'" style="min-width:40px;margin:1px;visibility:'+(x===-1?'hidden':'visible')+';'+(selCell&&selCell[0]===r&&selCell[1]===c?'outline:3px solid #ffd54f;':'')+'">'+(x===1?'●':'○')+'</button>';}h+='</div>';}
var n=pegs();h+='<div class="q-row"><button type="button" class="q-btn" data-r="1">Reset</button></div><div class="q-out">Pegs left: '+n+'. '+(n===1?'🏆 Perfect — one peg!':!anyMove()?'No moves left. '+(n<=4?'Great result!':'Try again!'):selCell?'Now tap an empty hole two away to jump.':'Tap a peg, then the hole beyond its neighbour.')+'</div>';el.innerHTML=h;
el.querySelector('[data-r]').addEventListener('click',reset);
el.querySelectorAll('[data-cell]').forEach(function(btn){btn.addEventListener('click',function(){var p=btn.getAttribute('data-cell').split(','),r=+p[0],c=+p[1];
if(b[r][c]===1){selCell=[r,c];draw();return;}
if(b[r][c]===0&&selCell){var sr=selCell[0],sc=selCell[1],dr=r-sr,dc=c-sc;
if((Math.abs(dr)===2&&dc===0)||(Math.abs(dc)===2&&dr===0)){var mr=sr+dr/2,mc=sc+dc/2;if(b[mr][mc]===1){b[sr][sc]=0;b[mr][mc]=0;b[r][c]=1;selCell=null;draw();return;}}}
selCell=null;draw();});});}
reset();});
add('e3-014','🔤','Word Scramble Race','Games','Unscramble the word against the clock. Hints cost points.',function(el){
var words=[['planet','It orbits a star'],['guitar','Six strings'],['ocean','Vast salt water'],['bridge','Crosses a river'],['kitchen','Where meals are made'],['diamond','Hardest gem'],['journey','A long trip'],['lantern','Portable light'],['penguin','Flightless Antarctic bird'],['rainbow','After rain, in the sky'],['volcano','Erupts lava'],['library','Books live here'],['compass','Points north'],['harvest','Gathering crops'],['mystery','Something unexplained']];
var cur,score=0,roundN=0,start;
function next(){cur=pick(words);var scr=shuffle(cur[0].split('')).join('');if(scr===cur[0])scr=scr.split('').reverse().join('');start=Date.now();
el.innerHTML='<div style="font-size:30px;letter-spacing:4px;margin:8px 0">'+esc(scr.toUpperCase())+'</div><div class="q-row"><input class="q-in" name="ans" type="text" placeholder="Your guess"><button type="button" class="q-btn" data-check="1">Guess</button><button type="button" class="q-btn" data-hint="1">Hint (-2)</button><button type="button" class="q-btn" data-skip="1">Skip</button></div><div class="q-out">Score: '+score+' · Round '+(roundN+1)+'</div>';
el.querySelector('[data-check]').addEventListener('click',function(){var a=s(el,'ans').trim().toLowerCase();
if(a===cur[0]){var secs=(Date.now()-start)/1000,pts=Math.max(2,12-Math.floor(secs/3));score+=pts;roundN++;next();el.querySelector('.q-out').textContent='✅ +'+pts+' pts ('+secs.toFixed(1)+'s). Score: '+score;}
else el.querySelector('.q-out').textContent='❌ Not it — try again. Score: '+score;});
el.querySelector('[data-hint]').addEventListener('click',function(){score=Math.max(0,score-2);el.querySelector('.q-out').textContent='💡 '+cur[1]+' · Score: '+score;});
el.querySelector('[data-skip]').addEventListener('click',function(){roundN++;var w=cur[0];next();el.querySelector('.q-out').textContent='It was "'+w+'". Score: '+score;});}
next();});
add('e3-015','🏷️','Letter Categories Sprint','Games','A letter and 6 categories — name one of each before time runs out, then self-score.',function(el){
var cats=['Animal','City','Food','Movie','Job','Thing in a kitchen','Sport','Colour','Famous person','Plant'],letter,timer=null,left=0;
function start(){letter=pick('ABCDEFGHJKLMNPRSTW'.split(''));var chosen=shuffle(cats).slice(0,6);left=60;
var h='<div style="font-size:34px">Letter: <b>'+letter+'</b></div>';chosen.forEach(function(c,i){h+='<div class="q-row"><span class="q-label" style="min-width:150px">'+esc(c)+'</span><input class="q-in" name="a'+i+'" type="text" placeholder="Starts with '+letter+'…"></div>';});
h+='<div class="q-row"><button type="button" class="q-btn" data-score="1">Score me</button><button type="button" class="q-btn" data-new="1">New letter</button></div><div class="q-out">⏱ 60s — go!</div>';el.innerHTML=h;
clearInterval(timer);timer=setInterval(function(){left--;var o=el.querySelector('.q-out');if(!o){clearInterval(timer);return;}if(left<=0){clearInterval(timer);o.textContent='⏰ Time! Press Score me.';}else if(o.textContent.indexOf('⏱')===0)o.textContent='⏱ '+left+'s left';},1000);
el.querySelector('[data-new]').addEventListener('click',function(){clearInterval(timer);start();});
el.querySelector('[data-score]').addEventListener('click',function(){clearInterval(timer);var pts=0,lines=[];
chosen.forEach(function(c,i){var a=s(el,'a'+i).trim();var ok=a&&a[0].toUpperCase()===letter;if(ok)pts+=10;lines.push((ok?'✅':'❌')+' '+c+': '+(a||'(blank)'));});
el.querySelector('.q-out').innerHTML=lines.map(esc).join('\n')+'\n<b>Score: '+pts+'/60</b> — be honest, no repeats allowed!';});}
start();});
add('e3-016','🐷','Pig Dice Duel','Games','Roll to build a turn total, bank before rolling a 1. First to 100 beats the computer.',function(el){
var you=0,foe=0,turn=0,over=false;
function draw(msg){el.innerHTML='<div class="q-row"><button type="button" class="q-btn" data-roll="1">🎲 Roll</button><button type="button" class="q-btn" data-bank="1">🏦 Bank '+turn+'</button><button type="button" class="q-btn" data-r="1">New game</button></div><div class="q-out">You: '+you+' · Computer: '+foe+' · Turn total: '+turn+'\n'+esc(msg)+'</div>';
el.querySelector('[data-r]').addEventListener('click',function(){you=0;foe=0;turn=0;over=false;draw('First to 100. Roll or bank?');});
el.querySelector('[data-roll]').addEventListener('click',function(){if(over)return;var d=ri(1,6);
if(d===1){turn=0;foeGo('🐷 Rolled a 1 — turn lost!');}else{turn+=d;draw('Rolled '+d+'. Turn total '+turn+'. Roll again or bank?');}});
el.querySelector('[data-bank]').addEventListener('click',function(){if(over||turn===0)return;you+=turn;turn=0;
if(you>=100){over=true;draw('🏆 You reached '+you+' and win!');return;}foeGo('Banked. You are on '+you+'.');});}
function foeGo(msg){var ft=0,log=[];while(ft<20&&foe+ft<100){var d=ri(1,6);if(d===1){ft=0;log.push('rolled 1, lost turn');break;}ft+=d;log.push('rolled '+d);}
foe+=ft;if(foe>=100){over=true;draw(msg+'\nComputer: '+log.join(', ')+' → '+foe+'. Computer wins!');return;}
draw(msg+'\nComputer: '+log.join(', ')+' → banked, now '+foe+'. Your turn.');}
draw('First to 100. Rolling a 1 wipes your turn total.');});
add('e3-017','🪵','Nim Sticks vs Computer','Games','Take 1–3 sticks from a heap; whoever takes the last stick wins.',function(el){
var heaps,over;
function reset(){heaps=[3,5,7];over=false;draw('Three heaps. Tap a heap, choose how many to take. Last stick wins.');}
function draw(msg){var h='<div class="q-row">';heaps.forEach(function(n,i){h+='<span class="q-label">Heap '+(i+1)+': '+'🪵'.repeat(n)+' ('+n+')</span>';});
h+='</div><div class="q-row">'+sel('Heap','heap',[[0,'Heap 1'],[1,'Heap 2'],[2,'Heap 3']],0)+sel('Take','take',[[1,'1'],[2,'2'],[3,'3']],1)+'<button type="button" class="q-btn" data-go="1">Take</button><button type="button" class="q-btn" data-r="1">New game</button></div><div class="q-out">'+esc(msg)+'</div>';el.innerHTML=h;
el.querySelector('[data-r]').addEventListener('click',reset);
el.querySelector('[data-go]').addEventListener('click',function(){if(over)return;var hi=+s(el,'heap'),take=+s(el,'take');
if(heaps[hi]<take){draw('That heap only has '+heaps[hi]+'.');return;}heaps[hi]-=take;
if(heaps.every(function(n){return n===0;})){over=true;draw('🏆 You took the last stick — you win!');return;}
var x=heaps[0]^heaps[1]^heaps[2],moved=false;
for(var i=0;i<3&&!moved;i++){var target=heaps[i]^x;if(target<heaps[i]&&heaps[i]-target<=3&&heaps[i]-target>=1){var t=heaps[i]-target;heaps[i]=target;moved=true;var note='Computer took '+t+' from heap '+(i+1)+'.';}}
if(!moved){var opts=heaps.map(function(n,i){return i;}).filter(function(i){return heaps[i]>0;});var ci=pick(opts);heaps[ci]-=1;note='Computer took 1 from heap '+(ci+1)+'.';}
if(heaps.every(function(n){return n===0;})){over=true;draw(note+' Computer took the last stick and wins.');return;}
draw(note+' Your move.');});}
reset();});
add('e3-018','🧮','Make 24 Arithmetic Puzzle','Games','Use all four numbers with + − × ÷ and brackets to make exactly 24.',function(el){
var nums,solved=0;
function solvable(a){if(a.length===1)return Math.abs(a[0]-24)<1e-9;for(var i=0;i<a.length;i++)for(var j=0;j<a.length;j++){if(i===j)continue;var rest=a.filter(function(_,k){return k!==i&&k!==j;});
var vals=[a[i]+a[j],a[i]-a[j],a[i]*a[j]];if(a[j]!==0)vals.push(a[i]/a[j]);
for(var v=0;v<vals.length;v++)if(solvable(rest.concat([vals[v]])))return true;}return false;}
function next(){do{nums=[ri(1,9),ri(1,9),ri(1,9),ri(1,9)];}while(!solvable(nums.slice()));
el.innerHTML='<div style="font-size:32px;letter-spacing:6px">'+nums.join('  ')+'</div><div class="q-row"><input class="q-in" name="expr" type="text" placeholder="e.g. (8-2)*(3+1)" style="min-width:220px"><button type="button" class="q-btn" data-check="1">Check</button><button type="button" class="q-btn" data-new="1">New numbers</button></div><div class="q-out">Solved: '+solved+'. Use each number exactly once.</div>';
el.querySelector('[data-new]').addEventListener('click',next);
el.querySelector('[data-check]').addEventListener('click',function(){var e=s(el,'expr').trim();
if(!/^[0-9+\-*/().\s]+$/.test(e)){el.querySelector('.q-out').textContent='Only digits, + - * / and brackets please.';return;}
var used=(e.match(/\d+/g)||[]).map(Number).sort(function(a,b){return a-b;});var want=nums.slice().sort(function(a,b){return a-b;});
if(JSON.stringify(used)!==JSON.stringify(want)){el.querySelector('.q-out').textContent='You must use exactly: '+want.join(', ');return;}
var val;try{val=Function('"use strict";return('+e+')')();}catch(err){el.querySelector('.q-out').textContent='That expression does not parse.';return;}
if(Math.abs(val-24)<1e-9){solved++;next();el.querySelector('.q-out').textContent='🎉 24! Solved: '+solved+'. New numbers above.';}
else el.querySelector('.q-out').textContent='That makes '+fmt(val,3)+', not 24. Keep trying!';});}
next();});
add('e3-019','🔠','Latin Square Puzzle','Games','Place 1–4 so every row and column contains each number exactly once.',function(el){
var sol,grid,given;
function makeSol(){var base=[1,2,3,4];var rows=shuffle([0,1,2,3]),cols=shuffle([0,1,2,3]),sym=shuffle(base);
return rows.map(function(r){return cols.map(function(c){return sym[(r+c)%4];});});}
function reset(){sol=makeSol();grid=Array.from({length:4},function(){return[0,0,0,0];});given={};
var cells=shuffle(Array.from({length:16},function(_,i){return i;})).slice(0,6);
cells.forEach(function(i){var r=Math.floor(i/4),c=i%4;grid[r][c]=sol[r][c];given[i]=1;});draw();}
function draw(){var h='';for(var r=0;r<4;r++){h+='<div class="q-row" style="gap:0">';for(var c=0;c<4;c++){var i=r*4+c;h+='<button type="button" class="q-btn" data-cell="'+i+'" style="min-width:48px;margin:2px;'+(given[i]?'background:#5f6368;color:#fff;':'')+'">'+(grid[r][c]||'·')+'</button>';}h+='</div>';}
var full=grid.every(function(row){return row.every(function(x){return x>0;});});
var ok=full&&[0,1,2,3].every(function(i){var row=new Set(grid[i]),col=new Set(grid.map(function(r){return r[i];}));return row.size===4&&col.size===4;});
h+='<div class="q-row"><button type="button" class="q-btn" data-r="1">New puzzle</button></div><div class="q-out">'+(ok?'🎉 Perfect Latin square!':full?'Filled, but a row/column repeats a number.':'Tap a cell to cycle 1→2→3→4→blank. Grey cells are clues.')+'</div>';el.innerHTML=h;
el.querySelector('[data-r]').addEventListener('click',reset);
el.querySelectorAll('[data-cell]').forEach(function(b){b.addEventListener('click',function(){var i=+b.getAttribute('data-cell');if(given[i])return;var r=Math.floor(i/4),c=i%4;grid[r][c]=(grid[r][c]+1)%5;draw();});});}
reset();});
add('e3-020','♞','Knight Tour Challenge','Games','Move the knight to visit as many squares as possible without revisiting.',function(el){
var N=6,pos,visited,over;
function reset(){pos=[0,0];visited={'0,0':1};over=false;draw();}
function movesFrom(r,c){return[[1,2],[2,1],[-1,2],[-2,1],[1,-2],[2,-1],[-1,-2],[-2,-1]].map(function(d){return[r+d[0],c+d[1]];}).filter(function(p){return p[0]>=0&&p[0]<N&&p[1]>=0&&p[1]<N&&!visited[p[0]+','+p[1]];});}
function draw(){var legal={};movesFrom(pos[0],pos[1]).forEach(function(p){legal[p[0]+','+p[1]]=1;});
if(!Object.keys(legal).length)over=true;var h='';
for(var r=0;r<N;r++){h+='<div class="q-row" style="gap:0">';for(var c=0;c<N;c++){var k=r+','+c,t=(pos[0]===r&&pos[1]===c)?'♞':visited[k]?'✓':legal[k]?'·':'';
h+='<button type="button" class="q-btn" data-cell="'+k+'" style="min-width:44px;margin:1px;background:'+(((r+c)%2)?'#8a6d3b':'#e8dcc0')+';color:#222;'+(legal[k]?'outline:2px solid #8ab4f8;':'')+'">'+t+'</button>';}h+='</div>';}
var n=Object.keys(visited).length;h+='<div class="q-row"><button type="button" class="q-btn" data-r="1">Restart</button></div><div class="q-out">Visited '+n+'/'+(N*N)+' squares. '+(over?(n===N*N?'🏆 Full tour!':'No moves left — '+(n>=25?'excellent!':n>=18?'good run!':'try Warnsdorff: head to squares with fewest exits.')):'Tap a highlighted square.')+'</div>';el.innerHTML=h;
el.querySelector('[data-r]').addEventListener('click',reset);
el.querySelectorAll('[data-cell]').forEach(function(b){b.addEventListener('click',function(){var k=b.getAttribute('data-cell');if(!legal[k])return;pos=k.split(',').map(Number);visited[k]=1;draw();});});}
reset();});

/* ===== MONEY 021-038 ===== */
add('e3-021','⏳','Rule of 72 Doubling Time','Money','How long money takes to double, triple or halve at any rate.',function(el){ui(el,
fld('Annual rate %','r',7)+fld('Starting amount $','a',10000)+sel('Goal','g',[['2','Double (×2)'],['3','Triple (×3)'],['4','Quadruple (×4)'],['0.5','Halve (inflation)']],'2'),
function(e){var r=v(e,'r'),a=v(e,'a'),g=+s(e,'g');need(r,a);rng(r,-50,100,'Rate');if(r===0)throw new Error('Rate cannot be zero.');
var exact=Math.log(g)/Math.log(1+Math.abs(r)/100),rule=(g===2?72:g===3?114:g===4?144:72)/Math.abs(r);
return '<b>Exact: '+fmt(exact,2)+' years</b> · Rule-of-thumb: '+fmt(rule,2)+' years<br>'+money(a)+' → '+money(a*g)+' at '+fmt(r,2)+'% a year. The 72 rule is closest around 6–10%.';});});
add('e3-022','🏠','Mortgage Extra Payment Saver','Money','See how extra monthly payments cut interest and years off a mortgage.',function(el){ui(el,
fld('Loan amount $','p',350000)+fld('Interest rate % /yr','r',6.25)+fld('Term (years)','y',30)+fld('Extra payment $/month','x',300),
function(e){var p=v(e,'p'),r=v(e,'r')/1200,y=v(e,'y'),x=v(e,'x');need(p,r,y,x);rng(p,1,1e8,'Loan');rng(y,1,50,'Term');rng(x,0,1e6,'Extra');
function amort(extra){var bal=p,pay=r>0?p*r/(1-Math.pow(1+r,-y*12)):p/(y*12),interest=0,months=0;while(bal>0.005&&months<1200){var i=bal*r;interest+=i;bal-=Math.min(bal,pay+extra-i);months++;}return{pay:pay,interest:interest,months:months};}
var base=amort(0),fast=amort(x);
return 'Standard payment: <b>'+money(base.pay)+'/mo</b>, total interest '+money(base.interest)+' over '+fmt(base.months/12,1)+' yrs.<br>With +'+money(x)+'/mo: interest '+money(fast.interest)+' over '+fmt(fast.months/12,1)+' yrs.<br><b>You save '+money(base.interest-fast.interest)+' and finish '+fmt((base.months-fast.months)/12,1)+' years early.</b>';});});
add('e3-023','💳','Credit Card Minimum Payment Trap','Money','What paying only the minimum really costs vs a fixed payment.',function(el){ui(el,
fld('Card balance $','b',4000)+fld('APR %','r',24.99)+fld('Minimum payment % of balance','m',2.5)+fld('Fixed payment alternative $/mo','f',200),
function(e){var b=v(e,'b'),r=v(e,'r')/1200,m=v(e,'m')/100,f=v(e,'f');need(b,r,m,f);rng(b,1,1e7,'Balance');rng(f,1,1e6,'Fixed payment');
function sim(mode){var bal=b,interest=0,months=0;while(bal>0.005&&months<1200){var i=bal*r;interest+=i;var pay=mode==='min'?Math.max(25,bal*m):f;if(pay<=i&&mode==='fixed')return null;bal-=Math.min(bal,pay-i);months++;}return{interest:interest,months:months};}
var mn=sim('min'),fx=sim('fixed');if(!fx)throw new Error('Fixed payment does not cover monthly interest — increase it.');
return 'Minimum only: <b>'+fmt(mn.months/12,1)+' years</b>, interest '+money(mn.interest)+'.<br>Fixed '+money(f)+'/mo: <b>'+fmt(fx.months/12,1)+' years</b>, interest '+money(fx.interest)+'.<br><b>Fixed payments save '+money(mn.interest-fx.interest)+'.</b>';});});
add('e3-024','🔁','APR to APY Converter','Money','Convert nominal APR to effective APY for any compounding frequency.',function(el){ui(el,
fld('Nominal APR %','r',5)+sel('Compounding','n',[['1','Yearly'],['2','Half-yearly'],['4','Quarterly'],['12','Monthly'],['52','Weekly'],['365','Daily']],'12')+fld('Deposit $','a',10000),
function(e){var r=v(e,'r')/100,n=+s(e,'n'),a=v(e,'a');need(r,a);rng(r*100,-50,200,'APR');
var apy=Math.pow(1+r/n,n)-1,cont=Math.exp(r)-1;
return '<b>APY: '+fmt(apy*100,4)+'%</b> (continuous compounding would be '+fmt(cont*100,4)+'%)<br>'+money(a)+' earns '+money(a*apy)+' in a year at this rate, vs '+money(a*r)+' with simple interest.';});});
add('e3-025','📜','Bond Price and Yield Solver','Money','Price a bond from its yield, or find yield to maturity from its price.',function(el){ui(el,
fld('Face value $','f',1000)+fld('Coupon rate % /yr','c',5)+fld('Years to maturity','y',10)+fld('Market yield % /yr','r',6)+fld('…or market price $ (for YTM)','p',926),
function(e){var f=v(e,'f'),c=v(e,'c')/100,y=v(e,'y'),r=v(e,'r')/100,p=v(e,'p');need(f,c,y,r,p);rng(y,0.1,60,'Years');rng(p,1,1e7,'Price');
var coupon=f*c/2,n=Math.round(y*2),price=0;for(var i=1;i<=n;i++)price+=coupon/Math.pow(1+r/2,i);price+=f/Math.pow(1+r/2,n);
var lo=-0.4,hi=2;for(var k=0;k<80;k++){var mid=(lo+hi)/2,pr=0;for(var j=1;j<=n;j++)pr+=coupon/Math.pow(1+mid/2,j);pr+=f/Math.pow(1+mid/2,n);if(pr>p)lo=mid;else hi=mid;}
return 'At '+fmt(r*100,2)+'% yield the bond is worth <b>'+money(price)+'</b> ('+(price>f?'premium':price<f?'discount':'par')+').<br>At a market price of '+money(p)+', yield to maturity ≈ <b>'+fmt((lo+hi)/2*100,3)+'%</b>. Semi-annual coupons assumed.';});});
add('e3-026','📉','Stock Average-Down Calculator','Money','New average cost and break-even move after buying more shares.',function(el){ui(el,
fld('Shares owned','n1',100)+fld('Average cost $','p1',80)+fld('Shares to add','n2',50)+fld('Price to add at $','p2',55)+fld('Current price $','cur',58),
function(e){var n1=v(e,'n1'),p1=v(e,'p1'),n2=v(e,'n2'),p2=v(e,'p2'),cur=v(e,'cur');need(n1,p1,n2,p2,cur);rng(n1,0,1e9,'Shares');rng(n2,0,1e9,'Shares to add');if(n1+n2===0)throw new Error('Enter some shares.');
var avg=(n1*p1+n2*p2)/(n1+n2),cost=(n1+n2)*avg,value=(n1+n2)*cur;
return 'New average cost: <b>'+money(avg)+'</b> over '+fmt(n1+n2,0)+' shares (total cost '+money(cost)+').<br>At '+money(cur)+' the position is worth '+money(value)+' ('+(value>=cost?'+':'')+money(value-cost)+', '+fmt((cur/avg-1)*100,2)+'%).<br>Price must rise '+fmt(Math.max(0,(avg/cur-1)*100),2)+'% to break even. Averaging down lowers break-even but concentrates risk.';});});
add('e3-027','🌱','Dividend Reinvestment Projector','Money','Project DRIP growth: dividends buying more shares year after year.',function(el){ui(el,
fld('Starting shares','n',100)+fld('Share price $','p',50)+fld('Dividend yield %','y',3.5)+fld('Price growth % /yr','g',5)+fld('Dividend growth % /yr','dg',4)+fld('Years','t',20),
function(e){var n=v(e,'n'),p=v(e,'p'),y=v(e,'y')/100,g=v(e,'g')/100,dg=v(e,'dg')/100,t=v(e,'t');need(n,p,y,g,dg,t);rng(t,1,60,'Years');rng(p,0.01,1e6,'Price');
var shares=n,price=p,yieldNow=y,dividends=0,rows=[];
for(var yr=1;yr<=t;yr++){var div=shares*price*yieldNow;dividends+=div;shares+=div/price;price*=1+g;yieldNow*=1+dg;if(yr%5===0||yr===t)rows.push('Year '+yr+': '+fmt(shares,1)+' shares worth '+money(shares*price));}
return '<b>After '+t+' years: '+fmt(shares,2)+' shares worth '+money(shares*price)+'</b><br>Total dividends reinvested: '+money(dividends)+' (started with '+money(n*p)+').<br>'+rows.join('<br>')+'<br>Hypothetical — yields and prices are not guaranteed.';});});
add('e3-028','🧾','Capital Gains Tax Estimator','Money','Estimate short vs long-term capital gains tax and the cost of selling early.',function(el){ui(el,
fld('Sale proceeds $','s',60000)+fld('Cost basis $','b',40000)+fld('Other taxable income $','inc',80000)+sel('Filing status','fs',[['single','Single'],['joint','Married filing jointly']],'single'),
function(e){var s2=v(e,'s'),b=v(e,'b'),inc=v(e,'inc'),fs=s(e,'fs');need(s2,b,inc);var gain=s2-b;
if(gain<=0)return 'No gain — this is a capital loss of '+money(-gain)+'. Up to $3,000/yr can offset ordinary income; the rest carries forward.';
var brackets=fs==='single'?[[47025,0],[518900,0.15],[Infinity,0.20]]:[[94050,0],[583750,0.15],[Infinity,0.20]];
var remaining=gain,tax=0,lower=inc;
for(var i=0;i<brackets.length;i++){var cap=brackets[i][0],rate=brackets[i][1];var room=Math.max(0,cap-lower);var chunk=Math.min(remaining,room);tax+=chunk*rate;remaining-=chunk;lower+=chunk;if(remaining<=0)break;}
var shortRate=inc>100000?0.24:inc>47000?0.22:0.12;
return 'Gain: <b>'+money(gain)+'</b><br>Long-term (held >1 yr) federal tax ≈ <b>'+money(tax)+'</b> ('+fmt(tax/gain*100,1)+'% effective).<br>Short-term at an assumed '+fmt(shortRate*100,0)+'% bracket ≈ '+money(gain*shortRate)+'.<br><b>Waiting for long-term could save ≈ '+money(gain*shortRate-tax)+'.</b> 2024 US thresholds, excludes state tax & NIIT — estimate only.';});});
add('e3-029','🏖️','Retirement 4 Percent Rule Planner','Money','Nest egg needed for a target income, and safe withdrawal from savings.',function(el){ui(el,
fld('Desired yearly spending in retirement $','spend',60000)+fld('Current savings $','save',400000)+fld('Withdrawal rate %','w',4)+fld('Expected return % /yr','r',6)+fld('Years until retirement','t',20)+fld('Monthly contribution $','m',800),
function(e){var spend=v(e,'spend'),save=v(e,'save'),w=v(e,'w')/100,r=v(e,'r')/100,t=v(e,'t'),m=v(e,'m');need(spend,save,w,r,t,m);rng(w*100,0.5,15,'Withdrawal rate');
var needed=spend/w,fv=save*Math.pow(1+r,t)+m*12*((Math.pow(1+r,t)-1)/(r||1e-9));
return 'Nest egg for '+money(spend)+'/yr at '+fmt(w*100,1)+'%: <b>'+money(needed)+'</b>.<br>Projected savings in '+t+' yrs: <b>'+money(fv)+'</b> — '+(fv>=needed?'✅ on track, with '+money(fv-needed)+' to spare.':'short by '+money(needed-fv)+'.')+'<br>That pot supports about '+money(fv*w)+'/yr. The 4% rule is a historical guideline, not a guarantee.';});});
add('e3-030','🎓','College Fund Growth Planner','Money','Monthly saving needed to hit a future college cost with tuition inflation.',function(el){ui(el,
fld('College cost today (total) $','c',120000)+fld('Years until college','t',12)+fld('Tuition inflation % /yr','inf',4)+fld('Investment return % /yr','r',6)+fld('Already saved $','have',15000),
function(e){var c=v(e,'c'),t=v(e,'t'),inf=v(e,'inf')/100,r=v(e,'r')/100,have=v(e,'have');need(c,t,inf,r,have);rng(t,0.1,40,'Years');
var future=c*Math.pow(1+inf,t),grown=have*Math.pow(1+r,t),gap=Math.max(0,future-grown);
var mr=r/12,n=t*12,monthly=mr>0?gap*mr/(Math.pow(1+mr,n)-1):gap/n;
return 'Future cost: <b>'+money(future)+'</b>. Current savings grow to '+money(grown)+'.<br>Gap: '+money(gap)+' → save <b>'+money(monthly)+'/month</b> for '+t+' years at '+fmt(r*100,1)+'%.';});});
add('e3-031','🚗','Car Lease vs Buy Comparer','Money','Total cost of leasing vs buying the same car over the same period.',function(el){ui(el,
fld('Car price $','p',38000)+fld('Lease payment $/mo','lp',420)+fld('Lease due at signing $','due',3000)+fld('Years compared','y',6)+fld('Buy: loan APR %','r',7)+fld('Buy: resale value after period $','resale',15000),
function(e){var p=v(e,'p'),lp=v(e,'lp'),due=v(e,'due'),y=v(e,'y'),r=v(e,'r')/1200,resale=v(e,'resale');need(p,lp,due,y,r,resale);rng(y,1,15,'Years');
var leaseTotal=due+lp*12*y;var n=y*12,pay=r>0?p*r/(1-Math.pow(1+r,-n)):p/n;var buyTotal=pay*n-resale;
return 'Leasing '+y+' yrs: <b>'+money(leaseTotal)+'</b> total, own nothing at the end.<br>Buying: '+money(pay)+'/mo loan, '+money(pay*n)+' paid, minus '+money(resale)+' resale = <b>'+money(buyTotal)+'</b> net.<br><b>'+(buyTotal<leaseTotal?'Buying wins by '+money(leaseTotal-buyTotal):'Leasing wins by '+money(buyTotal-leaseTotal))+'</b> over this period (excludes insurance, maintenance, mileage penalties).';});});
add('e3-032','💼','True Hourly Wage Calculator','Money','Your real hourly rate after commuting, unpaid overtime and work costs.',function(el){ui(el,
fld('Annual salary $','sal',75000)+fld('Paid hours / week','h',40)+fld('Unpaid extra hours / week','extra',5)+fld('Commute hours / week','comm',5)+fld('Work costs $/year (clothes, lunch…)','costs',4000)+fld('Weeks worked / year','wks',48),
function(e){var sal=v(e,'sal'),h=v(e,'h'),extra=v(e,'extra'),comm=v(e,'comm'),costs=v(e,'costs'),wks=v(e,'wks');need(sal,h,extra,comm,costs,wks);rng(h,1,100,'Hours');
var nominal=sal/(h*wks),real=(sal-costs)/((h+extra+comm)*wks);
return 'Nominal rate: <b>'+money(nominal)+'/hr</b>.<br>True rate after '+fmt(extra+comm,1)+' unpaid hrs/week and '+money(costs)+' costs: <b>'+money(real)+'/hr</b> — '+fmt((1-real/nominal)*100,1)+'% less than it looks.<br>Cutting the commute in half would lift it to '+money((sal-costs)/((h+extra+comm/2)*wks))+'/hr.';});});
add('e3-033','🧮','Sales Tax Reverse Calculator','Money','Work backwards from a tax-inclusive price to the pre-tax amount.',function(el){ui(el,
fld('Price paid (tax included) $','total',107.99)+fld('Sales tax rate %','r',8.25)+fld('Quantity','q',3),
function(e){var total=v(e,'total'),r=v(e,'r')/100,q=v(e,'q');need(total,r,q);rng(r*100,0,60,'Tax rate');rng(q,1,100000,'Quantity');
var pre=total/(1+r),tax=total-pre;
return 'Pre-tax price: <b>'+money(pre)+'</b> · Tax inside it: <b>'+money(tax)+'</b>.<br>For '+fmt(q,0)+' items: pre-tax '+money(pre*q)+', tax '+money(tax*q)+', total '+money(total*q)+'.';});});
add('e3-034','💱','Exchange Fee True Cost Comparer','Money','Compare two currency-exchange offers including fees and rate markups.',function(el){ui(el,
fld('Amount to exchange $','a',1000)+fld('Mid-market rate (foreign per $1)','mid',0.92)+fld('Offer A rate','ra',0.89)+fld('Offer A fee $','fa',5)+fld('Offer B rate','rb',0.905)+fld('Offer B fee $','fb',25),
function(e){var a=v(e,'a'),mid=v(e,'mid'),ra=v(e,'ra'),fa=v(e,'fa'),rb=v(e,'rb'),fb=v(e,'fb');need(a,mid,ra,fa,rb,fb);
var ideal=a*mid,getA=(a-fa)*ra,getB=(a-fb)*rb;
function line(name,got){return name+': you receive <b>'+fmt(got,2)+'</b> foreign units — true cost '+money(a-got/mid)+' ('+fmt((1-got/ideal)*100,2)+'% vs mid-market).';}
return line('Offer A',getA)+'<br>'+line('Offer B',getB)+'<br><b>'+(getA>getB?'Offer A wins by '+fmt(getA-getB,2)+' units.':getB>getA?'Offer B wins by '+fmt(getB-getA,2)+' units.':'Dead heat.')+'</b>';});});
add('e3-035','💳','Annual Fee Card Break-Even','Money','How much you must spend for a cashback card fee to pay for itself.',function(el){ui(el,
fld('Annual fee $','fee',95)+fld('Cashback with fee card %','cb',3)+fld('Cashback with free card %','free',1.5)+fld('Your yearly card spend $','spend',18000)+fld('Sign-up bonus value $','bonus',200),
function(e){var fee=v(e,'fee'),cb=v(e,'cb')/100,free=v(e,'free')/100,spend=v(e,'spend'),bonus=v(e,'bonus');need(fee,cb,free,spend,bonus);
if(cb<=free)throw new Error('Fee card cashback must beat the free card.');
var breakeven=fee/(cb-free),net=spend*(cb-free)-fee;
return 'Break-even spend: <b>'+money(breakeven)+'/year</b>.<br>At '+money(spend)+' spend the fee card nets <b>'+money(net)+'/year</b> vs the free card'+(bonus>0?', plus a one-off '+money(bonus)+' bonus in year one':'')+'.<br>'+(net>0?'✅ Fee is worth it at your spend.':'❌ The free card wins at your spend.');});});
add('e3-036','🎁','Cashback Rewards Optimizer','Money','Split monthly spending across cards to maximise yearly rewards.',function(el){ui(el,
fld('Groceries $/mo','g',600)+fld('Dining $/mo','d',300)+fld('Travel $/mo','t',250)+fld('Everything else $/mo','o',900),
function(e){var g=v(e,'g'),d=v(e,'d'),t=v(e,'t'),o=v(e,'o');need(g,d,t,o);
var cats=[['Groceries',g,6,'Grocery card (6%)'],['Dining',d,4,'Dining card (4%)'],['Travel',t,5,'Travel card (5%)'],['Everything else',o,2,'Flat 2% card']];
var best=0,flat=0,lines=cats.map(function(c){best+=c[1]*12*c[2]/100;flat+=c[1]*12*0.015;return c[0]+': '+money(c[1])+'/mo → '+c[3]+' earns '+money(c[1]*12*c[2]/100)+'/yr';});
return lines.join('<br>')+'<br><b>Optimised: '+money(best)+'/year</b> vs '+money(flat)+' on a single 1.5% card — <b>'+money(best-flat)+' extra</b>. Watch category caps and annual fees.';});});
add('e3-037','⏰','Invoice Late Fee Calculator','Money','Late fees and interest owed on an overdue invoice, by the day.',function(el){ui(el,
fld('Invoice amount $','a',2500)+fld('Days overdue','d',47)+fld('Late fee % per month','r',1.5)+fld('Flat late fee $','flat',25)+sel('Compounding','c',[['simple','Simple'],['compound','Compound monthly']],'compound'),
function(e){var a=v(e,'a'),d=v(e,'d'),r=v(e,'r')/100,flat=v(e,'flat'),c=s(e,'c');need(a,d,r,flat);rng(d,0,3650,'Days overdue');
var months=d/30.44,interest=c==='compound'?a*(Math.pow(1+r,months)-1):a*r*months;
return 'Interest ('+fmt(r*100,2)+'%/mo, '+c+'): <b>'+money(interest)+'</b> + flat fee '+money(flat)+'.<br><b>Total now due: '+money(a+interest+flat)+'</b> ('+money((a+interest+flat)/Math.max(d,1))+' extra per day overdue).';});});
add('e3-038','📊','Price Elasticity Revenue Tester','Money','Will raising or cutting your price grow revenue? Test elasticity scenarios.',function(el){ui(el,
fld('Current price $','p',49)+fld('Units sold / month','q',800)+fld('Price elasticity of demand (e.g. -1.4)','e',-1.4)+fld('Unit cost $','cost',22),
function(e){var p=v(e,'p'),q=v(e,'q'),el2=v(e,'e'),cost=v(e,'cost');need(p,q,el2,cost);rng(p,0.01,1e7,'Price');
var rows=[-20,-10,-5,5,10,20].map(function(pc){var np=p*(1+pc/100),nq=Math.max(0,q*(1+el2*pc/100));return (pc>0?'+':'')+pc+'% → '+money(np)+', ~'+fmt(nq,0)+' units, revenue '+money(np*nq)+', profit '+money((np-cost)*nq);});
return 'Now: revenue '+money(p*q)+', profit '+money((p-cost)*q)+'/mo. Demand is '+(Math.abs(el2)>1?'<b>elastic</b> — price cuts grow revenue':'<b>inelastic</b> — price rises grow revenue')+'.<br>'+rows.join('<br>');});});

/* ===== FOOD 039-056 ===== */
add('e3-039','🍞','Bakers Percentage Calculator','Food','Scale any bread formula by flour weight using baker percentages.',function(el){ui(el,
fld('Flour weight (g)','f',500)+fld('Water %','w',68)+fld('Salt %','salt',2)+fld('Yeast %','y',1.2)+fld('Oil/butter %','oil',3)+fld('Sugar %','sugar',4),
function(e){var f=v(e,'f'),w=v(e,'w'),salt=v(e,'salt'),y=v(e,'y'),oil=v(e,'oil'),sugar=v(e,'sugar');need(f,w,salt,y,oil,sugar);rng(f,1,100000,'Flour');
function row(name,pc){return name+': <b>'+fmt(f*pc/100,1)+' g</b> ('+fmt(pc,1)+'%)';}
var total=f*(1+(w+salt+y+oil+sugar)/100);
return row('Flour',100)+'<br>'+row('Water',w)+'<br>'+row('Salt',salt)+'<br>'+row('Yeast',y)+'<br>'+row('Oil/butter',oil)+'<br>'+row('Sugar',sugar)+'<br><b>Total dough: '+fmt(total,0)+' g</b> — hydration '+fmt(w,0)+'%'+(w<60?' (stiff, bagel-like)':w>75?' (wet, open crumb)':' (classic sandwich range)')+'.';});});
add('e3-040','🥧','Baking Pan Size Converter','Food','Convert recipes between round, square and rectangular pans by area.',function(el){ui(el,
sel('From pan','from',[['r8','Round 8 in'],['r9','Round 9 in'],['r10','Round 10 in'],['s8','Square 8×8 in'],['s9','Square 9×9 in'],['r913','Rect 9×13 in'],['r88','Rect 8×8 in']],'r9')+
sel('To pan','to',[['r8','Round 8 in'],['r9','Round 9 in'],['r10','Round 10 in'],['s8','Square 8×8 in'],['s9','Square 9×9 in'],['r913','Rect 9×13 in'],['r88','Rect 8×8 in']],'r913')+fld('Bake time in original pan (min)','t',35),
function(e){var areas={r8:50.3,r9:63.6,r10:78.5,s8:64,s9:81,r913:117,r88:64};var from=areas[s(e,'from')],to=areas[s(e,'to')],t=v(e,'t');need(t);
var ratio=to/from,newTime=t*Math.sqrt(from/to);
return 'Multiply every ingredient by <b>×'+fmt(ratio,2)+'</b>.<br>Batter depth changes by ×'+fmt(1/ratio,2)+' — start checking doneness at about <b>'+fmt(newTime,0)+' min</b> (vs '+fmt(t,0)+' min). '+(ratio>1.3?'Much bigger pan: consider splitting into two.':ratio<0.75?'Much smaller pan: watch for overflow, fill max ⅔.':'Similar size — minor time tweak only.');});});
add('e3-041','🌡️','Fan Oven and Gas Mark Converter','Food','Conventional °C/°F to fan oven and gas mark, with common dish presets.',function(el){ui(el,
fld('Conventional temperature °C','c',200),
function(e){var c=v(e,'c');need(c);rng(c,50,300,'Temperature');
var f=c*9/5+32,fan=c-20,gas=Math.round((c-121)/14*2)/2;
var presets=[[150,'Slow roast / meringue'],[170,'Sponge cakes'],[180,'Cookies & muffins'],[200,'Roast veg & pastry'],[220,'Pizza & bread'],[240,'Sourdough blast']];
var near=presets.reduce(function(a,b){return Math.abs(b[0]-c)<Math.abs(a[0]-c)?b:a;});
return '<b>'+fmt(c,0)+'°C conventional = '+fmt(f,0)+'°F</b><br>Fan oven: <b>'+fmt(fan,0)+'°C</b> · Gas mark: <b>'+(gas<1?'¼–½':fmt(gas,1))+'</b><br>Nearest classic setting: '+near[0]+'°C — '+near[1]+'.';});});
add('e3-042','🧫','Yeast Conversion Calculator','Food','Convert fresh, active dry and instant yeast amounts accurately.',function(el){ui(el,
fld('Amount (g)','a',7)+sel('You have','from',[['instant','Instant / fast-action'],['active','Active dry'],['fresh','Fresh / cake yeast']],'instant'),
function(e){var a=v(e,'a'),from=s(e,'from');need(a);rng(a,0.1,1000,'Amount');
var instant=from==='instant'?a:from==='active'?a*0.75:a/3;
return '<b>Instant yeast: '+fmt(instant,2)+' g</b> (≈ '+fmt(instant/3.1,2)+' tsp)<br>Active dry: '+fmt(instant/0.75,2)+' g · Fresh: '+fmt(instant*3,1)+' g<br>Active dry should be bloomed in warm water first; instant goes straight into flour.';});});
add('e3-043','🍝','Pasta Portion and Water Planner','Food','Dry pasta, water and salt per person for any shape and appetite.',function(el){ui(el,
fld('People','n',4)+sel('Appetite','app',[['light','Light / starter (70 g)'],['main','Main course (100 g)'],['hungry','Hungry (130 g)']],'main')+sel('Shape','shape',[['long','Spaghetti / linguine'],['short','Penne / fusilli'],['fresh','Fresh pasta'],['filled','Ravioli / tortellini']],'short'),
function(e){var n=v(e,'n'),per={light:70,main:100,hungry:130}[s(e,'app')],shape=s(e,'shape');need(n);rng(n,1,200,'People');
if(shape==='fresh')per*=1.4;if(shape==='filled')per*=1.5;
var dry=per*n,water=Math.max(2,dry/100*1),salt=water*10;
return '<b>'+fmt(dry,0)+' g '+(shape==='fresh'||shape==='filled'?'fresh':'dry')+' pasta</b> for '+fmt(n,0)+' people ('+fmt(per,0)+' g each).<br>Water: <b>'+fmt(water,1)+' litres</b> · Salt: <b>'+fmt(salt,0)+' g</b> (about '+fmt(salt/18,1)+' tbsp) — "as salty as the sea".<br>Reserve a mug of pasta water before draining; its starch glues sauce to pasta.';});});
add('e3-044','🍚','Rice Ratio Cooker','Food','Water ratios and resting times for eight kinds of rice.',function(el){ui(el,
sel('Rice type','type',[['basmati','Basmati'],['jasmine','Jasmine'],['long','Long grain white'],['brown','Brown rice'],['sushi','Sushi / short grain'],['arborio','Arborio (risotto)'],['wild','Wild rice'],['cauli','Cauliflower rice']],'basmati')+fld('Dry rice (g)','g',300),
function(e){var data={basmati:[1.5,12,10,'Rinse until clear; soak 20 min for longest grains.'],jasmine:[1.25,15,10,'Do not rinse much — you want some starch.'],long:[1.5,18,5,'Leave lid on while resting.'],brown:[2,40,10,'Bran layer needs the extra water and time.'],sushi:[1.1,18,10,'Season warm with vinegar, sugar, salt.'],arborio:[3.5,18,0,'Add stock gradually, stir — this is total liquid.'],wild:[3,45,5,'Grains split open when done.'],cauli:[0.2,5,0,'Sauté, barely any water — it steams itself.']};
var d=data[s(e,'type')],g=v(e,'g');need(g);rng(g,10,10000,'Rice');
return '<b>'+fmt(g,0)+' g rice + '+fmt(g*d[0],0)+' ml water</b> (ratio 1 : '+d[0]+')<br>Simmer covered '+d[1]+' min, rest off heat '+d[2]+' min, then fluff.<br>'+d[3]+'<br>Cooked yield ≈ '+fmt(g*2.6,0)+' g.';});});
add('e3-045','🥩','Meat Resting and Carryover Planner','Food','Pull temperature and resting time so meat lands exactly at target.',function(el){ui(el,
sel('Meat','meat',[['steak','Steak'],['roast','Beef/lamb roast'],['pork','Pork loin'],['chicken','Whole chicken'],['turkey','Turkey']],'steak')+fld('Weight (kg)','w',0.3)+fld('Target final temp °C','t',54),
function(e){var meat=s(e,'meat'),w=v(e,'w'),t=v(e,'t');need(w,t);rng(w,0.05,30,'Weight');rng(t,40,95,'Target');
var carry={steak:3,roast:6,pork:4,chicken:4,turkey:5}[meat];if(w>2)carry+=2;
var rest=clamp(Math.round(w*10),5,45);
return 'Pull from heat at <b>'+fmt(t-carry,0)+'°C</b> — carryover cooking adds about '+carry+'°C.<br>Rest <b>'+rest+' minutes</b> tented loosely in foil (about 10 min per kg, min 5).<br>Cutting early can spill up to 20% of juices; resting lets fibres reabsorb them.';});});
add('e3-046','🧄','Marinade Ratio Builder','Food','Build a balanced marinade: oil, acid, salt, sweet and aromatics by weight.',function(el){ui(el,
fld('Meat/veg weight (g)','w',800)+sel('Style','style',[['classic','Classic herb'],['asian','Soy-ginger'],['med','Mediterranean lemon'],['bbq','Sweet BBQ'],['tandoori','Yogurt tandoori']],'classic')+fld('Marinating time available (hours)','h',4),
function(e){var w=v(e,'w'),style=s(e,'style'),h=v(e,'h');need(w,h);rng(w,50,20000,'Weight');
var base=w*0.25;var recipes={classic:'Oil '+fmt(base*0.5,0)+' ml, lemon/vinegar '+fmt(base*0.25,0)+' ml, salt '+fmt(w*0.01,0)+' g, garlic 3 cloves, herbs 2 tbsp, black pepper 1 tsp',
asian:'Soy sauce '+fmt(base*0.4,0)+' ml, oil '+fmt(base*0.3,0)+' ml, honey '+fmt(base*0.15,0)+' ml, grated ginger 1 tbsp, garlic 3 cloves, sesame oil 1 tsp',
med:'Olive oil '+fmt(base*0.6,0)+' ml, lemon juice '+fmt(base*0.3,0)+' ml, oregano 1 tbsp, garlic 2 cloves, salt '+fmt(w*0.01,0)+' g',
bbq:'Ketchup '+fmt(base*0.4,0)+' ml, brown sugar '+fmt(base*0.2,0)+' g, vinegar '+fmt(base*0.15,0)+' ml, smoked paprika 2 tsp, mustard 1 tbsp, salt '+fmt(w*0.01,0)+' g',
tandoori:'Yogurt '+fmt(base*0.7,0)+' g, lemon '+fmt(base*0.1,0)+' ml, garam masala 2 tbsp, turmeric 1 tsp, salt '+fmt(w*0.012,0)+' g, grated ginger 1 tbsp'};
var advice=h<0.5?'Under 30 min: mostly surface flavour — score the surface.':h<=8?'Sweet spot for most marinades.':h<=24?'Fine for yogurt/oil marinades; acidic ones can turn texture mushy.':'Over 24 h risks mushy texture — freeze in marinade instead.';
return 'For '+fmt(w,0)+' g: <b>'+recipes[style]+'</b>.<br>'+advice+'<br>Golden ratio: 3 parts oil : 1 part acid : salt at 1% of food weight.';});});
add('e3-047','🥗','Salad Dressing Ratio Builder','Food','Vinaigrettes and creamy dressings scaled to your salad size.',function(el){ui(el,
fld('Servings','n',4)+sel('Dressing','type',[['vin','Classic vinaigrette'],['honey','Honey mustard'],['caesar','Caesar-style'],['ranch','Herb ranch'],['asian','Sesame ginger']],'vin'),
function(e){var n=v(e,'n'),type=s(e,'type');need(n);rng(n,1,100,'Servings');var per=30,total=n*per;
var r={vin:'Oil '+fmt(total*0.75,0)+' ml, vinegar '+fmt(total*0.25,0)+' ml, Dijon 1 tsp per 100 ml, salt & pepper, pinch of sugar',
honey:'Oil '+fmt(total*0.55,0)+' ml, cider vinegar '+fmt(total*0.2,0)+' ml, honey '+fmt(total*0.15,0)+' ml, Dijon '+fmt(total*0.1,0)+' ml',
caesar:'Mayo '+fmt(total*0.5,0)+' g, Greek yogurt '+fmt(total*0.25,0)+' g, lemon '+fmt(total*0.1,0)+' ml, parmesan '+fmt(total*0.15,0)+' g, garlic, anchovy or Worcestershire',
ranch:'Buttermilk '+fmt(total*0.45,0)+' ml, mayo '+fmt(total*0.35,0)+' g, sour cream '+fmt(total*0.2,0)+' g, chives, dill, garlic powder',
asian:'Rice vinegar '+fmt(total*0.3,0)+' ml, neutral oil '+fmt(total*0.45,0)+' ml, soy '+fmt(total*0.15,0)+' ml, honey '+fmt(total*0.1,0)+' ml, sesame oil 1 tsp, grated ginger'};
return 'About <b>'+fmt(total,0)+' ml</b> total (30 ml per serving).<br><b>'+r[type]+'</b>.<br>Whisk acid + salt first, then stream oil in slowly for a stable emulsion.';});});
add('e3-048','🥤','Smoothie Builder Nutrition','Food','Pick a base, fruit and boosts — see calories, protein and sugar.',function(el){ui(el,
sel('Base (250 ml)','base',[['milk','Milk'],['yogurt','Greek yogurt'],['oat','Oat milk'],['water','Water/coconut water'],['juice','Orange juice']],'yogurt')+
sel('Fruit (150 g)','fruit',[['banana','Banana'],['berries','Mixed berries'],['mango','Mango'],['apple','Apple'],['pine','Pineapple']],'banana')+
sel('Boost','boost',[['none','None'],['protein','Protein powder (1 scoop)'],['pb','Peanut butter (1 tbsp)'],['oats','Oats (40 g)'],['chia','Chia seeds (1 tbsp)']],'protein'),
function(e){var bases={milk:[150,8,12],yogurt:[145,15,9],oat:[120,3,14],water:[45,0,9],juice:[112,2,26]};
var fruits={banana:[134,2,18],berries:[86,1,10],mango:[90,1,20],apple:[78,0,15],pine:[75,1,15]};
var boosts={none:[0,0,0],protein:[120,24,2],pb:[95,4,2],oats:[150,5,1],chia:[58,2,0]};
var b=bases[s(e,'base')],f=fruits[s(e,'fruit')],bo=boosts[s(e,'boost')];
var cal=b[0]+f[0]+bo[0],pro=b[1]+f[1]+bo[1],sugar=b[2]+f[2]+bo[2];
return '<b>'+cal+' kcal · '+pro+' g protein · '+sugar+' g sugar</b> in about 450 ml.<br>'+(pro>=25?'💪 Solid post-workout smoothie.':sugar>35?'⚠️ Sugar is dessert-level — swap juice for water/yogurt.':'Balanced snack smoothie.')+'<br>Add ice last and blend 45–60 seconds.';});});
add('e3-049','🍲','Soup Stock Yield and Dilution','Food','How much stock from bones/veg, and diluting concentrate to strength.',function(el){ui(el,
fld('Bones + veg (kg)','kg',1.5)+fld('Water to start (litres)','w',3)+fld('Simmer hours','h',4)+fld('Concentrate on hand (ml)','conc',250)+sel('Dilution ratio','ratio',[['2','1 : 2 (rich)'],['3','1 : 3 (standard)'],['4','1 : 4 (light)']],'3'),
function(e){var kg=v(e,'kg'),w=v(e,'w'),h=v(e,'h'),conc=v(e,'conc'),ratio=+s(e,'ratio');need(kg,w,h,conc);rng(kg,0.1,50,'Weight');
var evap=w*Math.min(0.45,0.08*h),yieldL=Math.max(0.2,w-evap-kg*0.15);
return 'Expected stock yield: <b>'+fmt(yieldL,2)+' litres</b> after '+fmt(h,1)+' h simmer (evaporation ≈ '+fmt(evap,2)+' L).<br>Your '+fmt(conc,0)+' ml concentrate at 1:'+ratio+' makes <b>'+fmt(conc*(ratio+1),0)+' ml</b> ready stock — add '+fmt(conc*ratio,0)+' ml water.<br>Chill fast in shallow containers; stock keeps 4 days fridge, 6 months freezer.';});});
add('e3-050','🍓','Jam Sugar and Pectin Calculator','Food','Sugar, lemon and pectin for a reliable jam set from any fruit weight.',function(el){ui(el,
fld('Prepared fruit (g)','f',1000)+sel('Fruit pectin level','p',[['high','High (apple, citrus, blackcurrant)'],['med','Medium (raspberry, apricot)'],['low','Low (strawberry, peach, cherry)']],'low')+sel('Sweetness','sweet',[['classic','Classic (65% sugar)'],['reduced','Reduced sugar (45%)']],'classic'),
function(e){var f=v(e,'f'),p=s(e,'p'),sweet=s(e,'sweet');need(f);rng(f,100,20000,'Fruit');
var sugar=f*(sweet==='classic'?0.65:0.45),lemon=f*0.03,pectin=p==='high'?0:p==='med'?f*0.005:f*0.01;
if(sweet==='reduced'&&p!=='high')pectin=Math.max(pectin,f*0.012);
return '<b>Fruit '+fmt(f,0)+' g + sugar '+fmt(sugar,0)+' g + lemon juice '+fmt(lemon,0)+' ml</b>'+(pectin>0?' + <b>pectin '+fmt(pectin,0)+' g</b>':' — no added pectin needed')+'.<br>Cook to 104.5°C / wrinkle test on a cold plate. Yield ≈ '+fmt((f+sugar)*0.85,0)+' g jam (about '+fmt((f+sugar)*0.85/340,1)+' standard jars).';});});
add('e3-051','🍦','Ice Cream Base Calculator','Food','Cream, milk, sugar and yolks for custard ice cream by batch size.',function(el){ui(el,
fld('Batch size (ml)','ml',1000)+sel('Style','style',[['custard','French custard'],['philly','Philadelphia (no egg)'],['gelato','Gelato (more milk)'],['sorbet','Fruit sorbet']],'custard'),
function(e){var ml=v(e,'ml'),style=s(e,'style');need(ml);rng(ml,200,10000,'Batch');
var r={custard:'Double cream '+fmt(ml*0.4,0)+' ml, whole milk '+fmt(ml*0.35,0)+' ml, sugar '+fmt(ml*0.16,0)+' g, egg yolks '+fmt(ml/180,1)+', vanilla, pinch salt',
philly:'Double cream '+fmt(ml*0.45,0)+' ml, milk '+fmt(ml*0.4,0)+' ml, sugar '+fmt(ml*0.15,0)+' g, vanilla',
gelato:'Whole milk '+fmt(ml*0.6,0)+' ml, cream '+fmt(ml*0.2,0)+' ml, sugar '+fmt(ml*0.18,0)+' g, egg yolks '+fmt(ml/350,1)+', cornflour 1 tbsp',
sorbet:'Fruit purée '+fmt(ml*0.65,0)+' ml, water '+fmt(ml*0.2,0)+' ml, sugar '+fmt(ml*0.22,0)+' g, lemon juice 2 tbsp'};
return '<b>'+r[style]+'</b><br>Sugar is about 16–18% — that is what keeps it scoopable, not just sweet. Chill base 4+ hours, churn, then freeze 2 hours to firm. Overrun adds ~25% volume: expect ≈ '+fmt(ml*1.25,0)+' ml finished.';});});
add('e3-052','🥛','Yogurt Culture Incubation Planner','Food','Starter amount, incubation temperature and time by yogurt style.',function(el){ui(el,
fld('Milk (litres)','l',1)+sel('Style','style',[['regular','Regular set yogurt'],['greek','Greek (strained)'],['skyr','Skyr-style'],['drink','Drinking yogurt']],'regular'),
function(e){var l=v(e,'l'),style=s(e,'style');need(l);rng(l,0.25,20,'Milk');
var starter=l*60,temp=43,hours={regular:'6–8',greek:'8–10, then strain 2–4 h',skyr:'10–12, then strain 4+ h',drink:'4–5'}[style];
return 'Heat milk to 82°C, cool to <b>'+temp+'°C</b>, stir in <b>'+fmt(starter,0)+' ml live yogurt starter</b> (about '+fmt(starter/15,0)+' tbsp).<br>Incubate undisturbed at 42–44°C for <b>'+hours+' hours</b>. Longer = tangier and firmer.<br>Yield ≈ '+fmt(l*(style==='greek'||style==='skyr'?0.55:0.95),2)+' litres. Save 60 ml as next starter.';});});
add('e3-053','🥬','Kraut Ferment Salt Planner','Food','Exact salt percentage for sauerkraut and vegetable ferments.',function(el){ui(el,
fld('Vegetables (g)','veg',1000)+fld('Water for brine (ml, 0 if dry-salted)','water',0)+fld('Salt % (2–2.5 typical)','pct',2.25)+fld('Room temperature °C','temp',20),
function(e){var veg=v(e,'veg'),water=v(e,'water'),pct=v(e,'pct'),temp=v(e,'temp');need(veg,water,pct,temp);rng(pct,1,5,'Salt %');
var salt=(veg+water)*pct/100,days=temp>=24?'7–14':temp>=19?'14–28':temp>=15?'28–42':'42+ (very slow — move somewhere warmer)';
return 'Salt needed: <b>'+fmt(salt,1)+' g</b> ('+fmt(pct,2)+'% of total weight).<br>At '+fmt(temp,0)+'°C expect <b>'+days+' days</b> to full tang; taste from day 5.<br>Keep everything submerged under brine, burp the jar daily in week one. Below 2% salt risks spoilage; above 3% stalls fermentation.';});});
add('e3-054','☕','Espresso Extraction Yield','Food','Extraction percentage from dose, yield and TDS — dial in your shot.',function(el){ui(el,
fld('Coffee dose in (g)','dose',18)+fld('Espresso yield out (g)','out',36)+fld('TDS % (refractometer, optional)','tds',9.5)+fld('Shot time (seconds)','time',28),
function(e){var dose=v(e,'dose'),out=v(e,'out'),tds=v(e,'tds'),time=v(e,'time');need(dose,out,tds,time);rng(dose,5,40,'Dose');
var ratio=out/dose,ext=out*(tds/100)/dose*100;
var verdict=ext<18?'Under-extracted — sour/salty. Grind finer or extend time.':ext>22?'Over-extracted — bitter/dry. Grind coarser or shorten.':'In the sweet zone (18–22%).';
return 'Brew ratio <b>1 : '+fmt(ratio,2)+'</b> in '+fmt(time,0)+'s.<br>Extraction yield: <b>'+fmt(ext,2)+'%</b> — '+verdict+'<br>Classic target: 1:2 ratio, 25–32 seconds, 18–22% extraction.';});});
add('e3-055','🍸','Cocktail ABV and Dilution Calculator','Food','Final strength of a cocktail after shaking or stirring dilution.',function(el){ui(el,
fld('Spirit volume (ml)','v1',60)+fld('Spirit ABV %','a1',40)+fld('Other liquids (ml)','v2',30)+fld('Other liquids ABV %','a2',0)+sel('Method','m',[['stirred','Stirred (~22% dilution)'],['shaken','Shaken (~30% dilution)'],['built','Built over ice (~15%)'],['neat','Neat (no dilution)']],'stirred'),
function(e){var v1=v(e,'v1'),a1=v(e,'a1'),v2=v(e,'v2'),a2=v(e,'a2'),dil={stirred:0.22,shaken:0.30,built:0.15,neat:0}[s(e,'m')];need(v1,a1,v2,a2);
var before=v1+v2,alcohol=v1*a1/100+v2*a2/100,water=before*dil,finalVol=before+water;
return 'Before ice: '+fmt(before,0)+' ml at '+fmt(alcohol/before*100,1)+'% ABV.<br>After dilution (+'+fmt(water,0)+' ml melt water): <b>'+fmt(finalVol,0)+' ml at '+fmt(alcohol/finalVol*100,1)+'% ABV</b> — about '+fmt(alcohol/14,1)+' standard drinks (14 g alcohol each ≈ '+fmt(alcohol*0.789,1)+' g).';});});
add('e3-056','🎉','Party Food Quantity Planner','Food','How much food and drink to buy per guest for any party length.',function(el){ui(el,
fld('Guests','n',20)+fld('Party length (hours)','h',4)+sel('Meal situation','meal',[['snacks','Snacks only'],['light','Light meal'],['full','Full meal']],'light'),
function(e){var n=v(e,'n'),h=v(e,'h'),meal=s(e,'meal');need(n,h);rng(n,1,1000,'Guests');rng(h,0.5,24,'Hours');
var mains={snacks:0,light:0.6,full:1}[meal],snackPer=meal==='snacks'?120:60;
var drinks=n*(1+h*0.7),ice=n*0.45*(h/4);
return 'For '+fmt(n,0)+' guests over '+fmt(h,1)+' h:<br>• Main food: <b>'+fmt(n*mains*0.45,1)+' kg</b> total ('+fmt(mains*450,0)+' g/person)<br>• Snacks/sides: <b>'+fmt(n*snackPer/1000,1)+' kg</b><br>• Drinks: <b>'+fmt(drinks,0)+' servings</b> (about '+fmt(drinks*0.33,0)+' litres) — make 1 in 3 non-alcoholic<br>• Ice: <b>'+fmt(ice,1)+' kg</b><br>• Dessert: '+fmt(n*1.2,0)+' portions<br>Add 10% buffer for big eaters; leftovers beat running out.';});});

/* ===== TRAVEL 057-074 ===== */
add('e3-057','🛬','Layover Risk Checker','Travel','Is your connection time safe? Risk score by airport, terminals and bags.',function(el){ui(el,
fld('Layover minutes','m',75)+sel('Connection type','type',[['dom','Domestic → domestic'],['intl','International → domestic (immigration)'],['intl2','International → international'],['self','Self-transfer (separate tickets)']],'intl')+
sel('Bags','bags',[['carry','Carry-on only'],['checked','Checked through'],['recheck','Must recheck bags']],'checked')+sel('Terminal change','term',[['same','Same terminal'],['change','Change terminal']],'same'),
function(e){var m=v(e,'m'),type=s(e,'type'),bags=s(e,'bags'),term=s(e,'term');need(m);rng(m,10,2000,'Layover');
var needMin={dom:45,intl:120,intl2:75,self:180}[type]+(bags==='recheck'?40:bags==='checked'?10:0)+(term==='change'?25:0);
var slack=m-needMin,verdict=slack>=60?'🟢 Comfortable':slack>=20?'🟡 Workable, little slack':slack>=0?'🟠 Tight — one delay and you misconnect':'🔴 Risky — below minimum sensible time';
return 'Recommended minimum for this connection: <b>'+needMin+' min</b>. You have '+fmt(m,0)+' min (slack '+fmt(slack,0)+' min).<br><b>'+verdict+'</b><br>Tips: sit near the front, check the inbound flight delay history, and know the next flight to your destination before you travel.';});});
add('e3-058','💺','Seat Pitch Legroom Comparer','Travel','Compare airline seat pitch and width against your height.',function(el){ui(el,
fld('Your height (cm)','h',178)+fld('Seat pitch (inches)','pitch',31)+fld('Seat width (inches)','width',17.5)+fld('Flight hours','hrs',7),
function(e){var h=v(e,'h'),pitch=v(e,'pitch'),width=v(e,'width'),hrs=v(e,'hrs');need(h,pitch,width,hrs);rng(h,120,220,'Height');
var legroom=pitch*2.54-12,kneeNeed=h*0.28,score=clamp(Math.round(50+(legroom-kneeNeed)*4+(width-17)*8),5,98);
var label=pitch<29?'ultra-tight budget':pitch<31?'standard economy':pitch<34?'roomy economy / extra-legroom':'premium economy territory';
return 'Pitch '+fmt(pitch,1)+' in ('+fmt(pitch*2.54,1)+' cm) = '+label+'.<br>Estimated knee space ≈ '+fmt(legroom,0)+' cm vs your leg need ≈ '+fmt(kneeNeed,0)+' cm.<br><b>Comfort score for '+fmt(hrs,1)+' h: '+score+'/100</b>'+(score<45?' — an extra-legroom seat or aisle is worth it.':score>75?' — you will be fine.':' — manageable; aisle seat helps.')+'<br>Reference: 28 in budget, 31 in typical economy, 34 in extra-legroom, 38 in premium.';});});
add('e3-059','🔌','EV Road Trip Charging Planner','Travel','Charging stops, time and cost for an electric road trip.',function(el){ui(el,
fld('Trip distance (km)','d',650)+fld('Usable battery (kWh)','bat',58)+fld('Consumption (kWh/100 km)','cons',17)+fld('Charger speed (kW)','kw',120)+fld('Electricity price $/kWh','price',0.45)+fld('Start charge %','start',90),
function(e){var d=v(e,'d'),bat=v(e,'bat'),cons=v(e,'cons'),kw=v(e,'kw'),price=v(e,'price'),start=v(e,'start');need(d,bat,cons,kw,price,start);rng(start,10,100,'Start charge');
var totalKwh=d*cons/100,rangeFull=bat/cons*100,usableWindow=0.7; /* charge 10-80% */
var firstLeg=rangeFull*(start-10)/100,legKm=rangeFull*usableWindow;
var stops=d<=firstLeg?0:Math.ceil((d-firstLeg)/legKm);
var chargeKwh=Math.max(0,totalKwh-bat*start/100+bat*0.15),chargeMins=chargeKwh/kw*60*1.25;
return 'Full-charge range ≈ <b>'+fmt(rangeFull,0)+' km</b>; practical legs (10–80%) ≈ '+fmt(legKm,0)+' km.<br><b>'+stops+' charging stop'+(stops===1?'':'s')+'</b>, about '+fmt(chargeMins,0)+' min total charging (with taper).<br>Energy: '+fmt(totalKwh,1)+' kWh · Cost ≈ <b>'+money(totalKwh*price)+'</b>. Cold weather or motorway speed can cut range 20–30%.';});});
add('e3-060','🗺️','Multi-City Route Order Optimizer','Travel','Enter city coordinates; get the shortest visiting order (nearest neighbour + 2-opt).',function(el){
act(el,area('Cities, one per line: Name, x, y (any units)','cities','Paris, 2, 49\nBerlin, 13, 52\nRome, 12, 42\nMadrid, -4, 40\nAmsterdam, 5, 52\nVienna, 16, 48',7),'Optimize route',function(e,o){
var pts=s(e,'cities').split('\n').map(function(l){var p=l.split(',');return{name:(p[0]||'').trim(),x:parseFloat(p[1]),y:parseFloat(p[2])};}).filter(function(p){return p.name&&isFinite(p.x)&&isFinite(p.y);});
if(pts.length<3)throw new Error('Enter at least 3 cities as Name, x, y.');
function dist(a,b){return Math.hypot(a.x-b.x,a.y-b.y);}
function tourLen(t){var L=0;for(var i=0;i<t.length;i++)L+=dist(t[i],t[(i+1)%t.length]);return L;}
var unvisited=pts.slice(1),tour=[pts[0]];
while(unvisited.length){var last=tour[tour.length-1],bi=0,bd=1e18;unvisited.forEach(function(p,i){var d=dist(last,p);if(d<bd){bd=d;bi=i;}});tour.push(unvisited.splice(bi,1)[0]);}
var improved=true,guard=0;
while(improved&&guard++<50){improved=false;for(var i=1;i<tour.length-1;i++)for(var j=i+1;j<tour.length;j++){var cand=tour.slice(0,i).concat(tour.slice(i,j+1).reverse(),tour.slice(j+1));if(tourLen(cand)<tourLen(tour)-1e-9){tour=cand;improved=true;}}}
o.innerHTML='<b>'+tour.map(function(p){return esc(p.name);}).join(' → ')+' → '+esc(tour[0].name)+'</b><br>Total loop distance: '+fmt(tourLen(tour),1)+' units (vs '+fmt(tourLen(pts),1)+' in listed order).';},
function(e,o){o.textContent='Uses nearest-neighbour then 2-opt improvement. Coordinates can be lat/lon or map grid units.';});});
add('e3-061','🏨','Hotel Points Value Calculator','Travel','Cents-per-point value of a hotel award night vs paying cash.',function(el){ui(el,
fld('Cash price per night $','cash',220)+fld('Points per night','pts',25000)+fld('Taxes/fees on award $','fee',0)+fld('Nights','n',4)+sel('Free-night benefit','free',[['0','None'],['1','5th night free (pay 4 of 5)']],'1'),
function(e){var cash=v(e,'cash'),pts=v(e,'pts'),fee=v(e,'fee'),n=v(e,'n'),free=s(e,'free')==='1';need(cash,pts,fee,n);rng(n,1,60,'Nights');
var paidNights=free?n-Math.floor(n/5):n,totalPts=pts*paidNights,totalCash=cash*n,fees=fee*n;
var cpp=(totalCash-fees)/totalPts*100;
return 'Cash total: '+money(totalCash)+' · Points total: '+fmt(totalPts,0)+' + '+money(fees)+' fees.<br><b>Value: '+fmt(cpp,2)+'¢ per point</b> — '+(cpp>=1?'🟢 good use of points (hotel points are typically worth 0.5–0.8¢).':cpp>=0.6?'🟡 fair, around typical value.':'🔴 poor value — pay cash and save points.')+(free&&n>=5?'<br>Includes free night(s): paying points for '+paidNights+' of '+fmt(n,0)+' nights.':'');});});
add('e3-062','✈️','Flight Carbon Footprint Estimator','Travel','CO₂ per passenger for a flight, with train comparison.',function(el){ui(el,
fld('Flight distance (km, one way)','d',5500)+sel('Cabin','cabin',[['econ','Economy'],['prem','Premium economy'],['biz','Business'],['first','First']],'econ')+sel('Trip','trip',[['1','One way'],['2','Return']],'2'),
function(e){var d=v(e,'d'),mult={econ:1,prem:1.6,biz:2.9,first:4}[s(e,'cabin')],trip=+s(e,'trip');need(d);rng(d,50,20000,'Distance');
var perKm=d<1500?0.18:d<4000?0.13:0.11;var co2=d*perKm*mult*trip;
var train=d*0.04*trip,car=d*0.17*trip;
return '<b>≈ '+fmt(co2,0)+' kg CO₂ per passenger</b> ('+fmt(perKm*1000,0)+' g/km economy base, cabin ×'+mult+').<br>Same distance by train ≈ '+fmt(train,0)+' kg · by solo car ≈ '+fmt(car,0)+' kg.<br>That flight equals about '+fmt(co2/21,0)+' days of an average person\'s total footprint (global avg ~4.7 t/yr), or '+fmt(co2/0.4,0)+' beef burgers. Estimates include a radiative-forcing uplift only partially — treat as order-of-magnitude.';});});
add('e3-063','🛡️','Travel Insurance Cost Estimator','Travel','Rough premium estimate by trip cost, age, length and activities.',function(el){ui(el,
fld('Trip cost to insure $','cost',3500)+fld('Trip days','days',14)+fld('Traveller age','age',38)+sel('Activities','act',[['standard','Standard sightseeing'],['adventure','Adventure sports'],['ski','Ski / winter sports'],['cruise','Cruise']],'standard')+sel('Medical cover level','med',[['basic','Basic'],['high','High ($1M+)']],'high'),
function(e){var cost=v(e,'cost'),days=v(e,'days'),age=v(e,'age'),act=s(e,'act'),med=s(e,'med');need(cost,days,age);rng(days,1,365,'Days');rng(age,0,100,'Age');
var base=cost*0.05+days*2.2,ageMult=age<30?0.85:age<50?1:age<65?1.45:age<75?2.1:3;
var actMult={standard:1,adventure:1.35,ski:1.5,cruise:1.25}[act],medMult=med==='high'?1.2:1;
var est=base*ageMult*actMult*medMult;
return 'Estimated premium: <b>'+money(est*0.8)+' – '+money(est*1.25)+'</b> (midpoint '+money(est)+', about '+fmt(est/cost*100,1)+'% of trip cost).<br>Typical policies run 4–8% of trip cost. Medical cover matters most abroad — a US hospital day can exceed $10,000 uninsured. Estimate only; compare real quotes.';});});
add('e3-064','🛂','Schengen 90/180 Day Counter','Travel','Check visa-free Schengen stays against the rolling 90-in-180 rule.',function(el){
act(el,area('Past trips, one per line: YYYY-MM-DD to YYYY-MM-DD','trips','2026-06-01 to 2026-06-20\n2026-09-10 to 2026-10-05',4)+fld('Planned entry date (days from today, 0 = today)','offset',0)+fld('Planned stay length (days)','stay',30),'Check allowance',function(e,o){
var trips=s(e,'trips').split('\n').map(function(l){var m=l.match(/(\d{4}-\d{2}-\d{2})\s*(?:to|-)\s*(\d{4}-\d{2}-\d{2})/);return m?[Date.parse(m[1]),Date.parse(m[2])]:null;}).filter(Boolean);
var offset=v(e,'offset'),stay=v(e,'stay');need(offset,stay);rng(stay,1,365,'Stay');
var day=86400000,entry=new Date();entry.setHours(0,0,0,0);entry=new Date(entry.getTime()+offset*day);
function usedOn(date){var from=date.getTime()-179*day,used=0;trips.forEach(function(t){var a=Math.max(t[0],from),b=Math.min(t[1],date.getTime());if(b>=a)used+=Math.round((b-a)/day)+1;});return used;}
var usedAtEntry=usedOn(entry),allowed=Math.max(0,90-usedAtEntry);
var exit=new Date(entry.getTime()+(stay-1)*day),usedAtExit=usedOn(exit)+stay;
o.innerHTML='Days used in the 180 days up to entry: <b>'+usedAtEntry+'</b> → you may stay up to <b>'+allowed+' days</b> from '+entry.toISOString().slice(0,10)+'.<br>Planned '+fmt(stay,0)+'-day stay ending '+exit.toISOString().slice(0,10)+' would put you at about '+usedAtExit+'/90 — '+(stay<=allowed&&usedAtExit<=90?'🟢 within the limit.':'🔴 over the limit — shorten the trip or delay entry.')+'<br>Entry and exit days both count. This is a planning aid, not legal advice.';},
function(e,o){o.textContent='Enter past Schengen trips; the counter checks the rolling 180-day window.';});});
add('e3-065','📘','Passport Validity Checker','Travel','Check the 6-month passport rule and blank-page needs for your trip.',function(el){ui(el,
fld('Months until passport expires','m',14)+fld('Months until departure','dep',2)+fld('Trip length (months)','trip',1)+fld('Blank pages left','pages',4)+sel('Destination rule','rule',[['6','6 months validity required'],['3','3 months required'],['stay','Valid for stay only']],'6'),
function(e){var m=v(e,'m'),dep=v(e,'dep'),trip=v(e,'trip'),pages=v(e,'pages'),rule=+s(e,'rule');need(m,dep,trip,pages);
var validAtReturn=m-dep-trip,needMonths=rule===6?6:rule===3?3:0;
var ok=validAtReturn>=needMonths- (rule===0?0:0) && m-dep>=needMonths;
return 'Passport expires in '+fmt(m,1)+' months; at departure you will have '+fmt(m-dep,1)+' months left, at return '+fmt(validAtReturn,1)+' months.<br><b>'+(ok?'🟢 Meets the '+(rule?rule+'-month':'valid-for-stay')+' rule.':'🔴 Does NOT meet the '+rule+'-month rule — renew before travelling.')+'</b><br>Blank pages: '+fmt(pages,0)+' — '+(pages>=2?'fine for most trips (some visas need 2 blank pages).':'⚠️ many countries/visas require 1–2 fully blank pages; consider renewal.');});});
add('e3-066','🏔️','Altitude Acclimatization Planner','Travel','Safe ascent schedule and altitude-sickness risk by sleeping altitude.',function(el){ui(el,
fld('Starting altitude (m)','start',1400)+fld('Target sleeping altitude (m)','target',3800)+fld('Days available','days',6),
function(e){var start=v(e,'start'),target=v(e,'target'),days=v(e,'days');need(start,target,days);rng(target,0,8848,'Altitude');
var gain=Math.max(0,target-start),perDay=target>3000?400:600,idealDays=gain===0?0:Math.ceil(gain/perDay)+Math.floor(gain/1000);
var risk=target<2500?'Low':target<3500?'Moderate — headache/nausea possible':target<5500?'High — acclimatize carefully':'Very high — expedition territory';
var rows=[];var alt=start;for(var d=1;d<=Math.min(days,14);d++){alt=Math.min(target,alt+perDay);rows.push('Day '+d+': sleep ≤ '+fmt(alt,0)+' m'+(d%3===0&&alt<target?' (rest day recommended)':''));if(alt>=target)break;}
return 'Gain: '+fmt(gain,0)+' m · Risk at '+fmt(target,0)+' m: <b>'+risk+'</b>.<br>Ideal acclimatization: about <b>'+idealDays+' days</b> (you have '+fmt(days,0)+') — '+(days>=idealDays?'🟢 enough.':'🟠 tight; consider an extra day or lower sleeping altitude.')+'<br>'+rows.join('<br>')+'<br>Golden rules: climb high, sleep low; never ascend with symptoms; descend if they worsen.';});});
add('e3-067','🚙','Driving Side and Road Rules Reference','Travel','Which side of the road, speed limits and quirks for popular destinations.',function(el){ui(el,
sel('Country','c',[['uk','United Kingdom'],['ireland','Ireland'],['france','France'],['germany','Germany'],['italy','Italy'],['spain','Spain'],['usa','United States'],['japan','Japan'],['australia','Australia'],['india','India'],['thailand','Thailand'],['iceland','Iceland']],'japan'),
function(e){var data={uk:['Left','30 mph towns · 60 single carriageway · 70 motorway','Roundabouts clockwise; no right turn on red.'],ireland:['Left','50 km/h towns · 80 rural · 120 motorway','Narrow rural roads — yield to oncoming in passing places.'],france:['Right','50 towns · 80 rural · 130 motorway (110 wet)','Priorité à droite in some towns; carry hi-vis vest.'],germany:['Right','50 towns · 100 rural · derestricted autobahn sections','130 km/h advisory; winter tyres mandatory in winter conditions.'],italy:['Right','50 towns · 90 rural · 130 motorway','ZTL restricted zones in historic centres — fines by camera.'],spain:['Right','50 towns · 90 rural · 120 motorway','Two warning triangles required; 30 km/h on single-lane urban streets.'],usa:['Right','Varies by state; 25 mph residential typical','Right turn on red usually allowed after stopping.'],japan:['Left','40–60 km/h general · 100 expressway','Zero alcohol tolerance; IDP required for most visitors.'],australia:['Left','50 km/h urban · 100–110 highway','Watch for wildlife at dawn/dusk in rural areas.'],india:['Left','Varies; 40–80 km/h typical','Expect mixed traffic; horn use is communication, not anger.'],thailand:['Left','50–90 km/h · 120 motorway','International licence required; motorcycles everywhere.'],iceland:['Right','50 towns · 80 gravel · 90 paved','Single-lane bridges; never stop on the road for photos.']};
var d=data[s(e,'c')];return 'Drives on the: <b>'+d[0]+'</b><br>Typical limits: '+d[1]+'<br>Quirk: '+d[2];});});
add('e3-068','📱','Travel Data eSIM Planner','Travel','Estimate trip data usage and the eSIM plan size you need.',function(el){ui(el,
fld('Trip days','days',10)+fld('Maps/navigation hours per day','maps',2)+fld('Social/photos MB per day','social',300)+fld('Video streaming hours per day','video',0.5)+fld('Video calls minutes per day','calls',15),
function(e){var days=v(e,'days'),maps=v(e,'maps'),social=v(e,'social'),video=v(e,'video'),calls=v(e,'calls');need(days,maps,social,video,calls);
var perDay=maps*15+social+video*700+calls*8+50,total=perDay*days/1000;
var plan=total<=1?'1 GB':total<=3?'3 GB':total<=5?'5 GB':total<=10?'10 GB':total<=20?'20 GB':'unlimited / 50 GB';
return 'Estimated use: <b>'+fmt(perDay,0)+' MB/day</b> → <b>'+fmt(total,2)+' GB</b> for '+fmt(days,0)+' days.<br>Buy at least a <b>'+plan+' plan</b> (includes 50 MB/day background).<br>Download offline maps and music on Wi-Fi to cut usage by half. Video is the big eater: ~700 MB/hour in HD.';});});
add('e3-069','⏰','Airport Arrival Buffer Planner','Travel','What time to leave home for your flight, working backwards.',function(el){ui(el,
sel('Flight type','type',[['dom','Domestic'],['intl','International'],['intl2','International + visa check']],'intl')+fld('Drive/transit to airport (min)','travel',55)+fld('Bag drop needed? (1=yes 0=no)','bag',1)+fld('Departure hour (24h, e.g. 14.5 = 14:30)','dep',14.5)+sel('Airport size','size',[['small','Small / regional'],['med','Medium'],['hub','Major hub']],'hub'),
function(e){var type=s(e,'type'),travel=v(e,'travel'),bag=v(e,'bag'),dep=v(e,'dep'),size=s(e,'size');need(travel,bag,dep);rng(dep,0,23.99,'Departure');
var atAirport=type==='dom'?90:type==='intl'?180:210;atAirport+=size==='hub'?30:size==='small'?-20:0;if(bag)atAirport+=0;else atAirport-=20;
var leaveMins=dep*60-atAirport-travel,arriveMins=dep*60-atAirport;
function hm(mins){mins=((mins%1440)+1440)%1440;var hh=Math.floor(mins/60),mm=Math.round(mins%60);return (hh<10?'0':'')+hh+':'+(mm<10?'0':'')+mm;}
return 'Be at the airport by <b>'+hm(arriveMins)+'</b> ('+atAirport+' min before departure).<br><b>Leave home by '+hm(leaveMins)+'</b> allowing '+fmt(travel,0)+' min travel.<br>Add 30 min if travelling at rush hour or the flight is the last of the day.';});});
add('e3-070','🧳','Baggage Fee Optimizer','Travel','Cheapest combination of checked bags vs paying overweight fees.',function(el){ui(el,
fld('Total luggage weight (kg)','w',38)+fld('Carry-on included (kg)','carry',7)+fld('First checked bag fee $ (23 kg)','f1',35)+fld('Second checked bag fee $','f2',45)+fld('Overweight fee $ (23–32 kg)','over',100),
function(e){var w=v(e,'w'),carry=v(e,'carry'),f1=v(e,'f1'),f2=v(e,'f2'),over=v(e,'over');need(w,carry,f1,f2,over);
var checked=Math.max(0,w-carry),options=[];
if(checked===0)options.push(['Carry-on only',0]);
if(checked<=23)options.push(['1 checked bag',f1]);
if(checked<=32)options.push(['1 overweight bag',f1+over]);
if(checked<=46)options.push(['2 checked bags',f1+f2]);
if(checked<=55)options.push(['2 bags, one overweight',f1+f2+over]);
if(!options.length)options.push(['Ship excess or add a third bag',f1+f2+150]);
options.sort(function(a,b){return a[1]-b[1];});
return 'Checked weight needed: <b>'+fmt(checked,1)+' kg</b>.<br>'+options.map(function(o){return '• '+o[0]+': '+money(o[1]);}).join('<br>')+'<br><b>Cheapest: '+options[0][0]+' at '+money(options[0][1])+'.</b> Prepaying bags online is usually 20–50% cheaper than at the airport.';});});
add('e3-071','🏧','ATM Withdrawal Fee Planner','Travel','Optimal withdrawal size abroad given fixed ATM and bank fees.',function(el){ui(el,
fld('Cash needed for trip (local currency)','need',600)+fld('ATM fixed fee per withdrawal','fee',5)+fld('Your bank % fee','pct',1)+fld('ATM max per withdrawal','max',300)+fld('Exchange rate (local per $1)','rate',0.92),
function(e){var needAmt=v(e,'need'),fee=v(e,'fee'),pct=v(e,'pct')/100,max=v(e,'max'),rate=v(e,'rate');need(needAmt,fee,pct,max,rate);rng(max,10,10000,'Max withdrawal');
var rows=[100,200,300,400,500].filter(function(a){return a<=max;}).map(function(a){var n=Math.ceil(needAmt/a),cost=n*fee+needAmt*pct;return 'Withdraw '+a+' × '+n+': fees '+fmt(cost,2)+' local ('+fmt(cost/needAmt*100,2)+'% overhead)';});
var bestN=Math.ceil(needAmt/max),bestCost=bestN*fee+needAmt*pct;
return rows.join('<br>')+'<br><b>Fewest, largest withdrawals win:</b> '+bestN+' × up to '+fmt(max,0)+' costs '+fmt(bestCost,2)+' local ≈ '+money(bestCost/rate)+'.<br>Always decline ATM conversion ("pay in local currency") — that markup is typically 5–12%.';});});
add('e3-072','🚶','Sightseeing Day Pace Planner','Travel','Fit sights, walking and breaks into a realistic sightseeing day.',function(el){ui(el,
fld('Sights to visit','n',5)+fld('Average time per sight (min)','per',60)+fld('Total walking distance (km)','km',6)+fld('Day start hour (24h)','start',9)+fld('Meal breaks (min total)','meals',75),
function(e){var n=v(e,'n'),per=v(e,'per'),km=v(e,'km'),start=v(e,'start'),meals=v(e,'meals');need(n,per,km,start,meals);
var walkMins=km/4.2*60,total=n*per+walkMins+meals+ n*10,end=start+total/60;
function hm(h){var hh=Math.floor(h)%24,mm=Math.round((h%1)*60);return (hh<10?'0':'')+hh+':'+(mm<10?'0':'')+mm;}
return 'Sights '+fmt(n*per,0)+' min + walking '+fmt(walkMins,0)+' min ('+fmt(km,1)+' km at sightseeing pace) + meals '+fmt(meals,0)+' min + queues/buffer '+fmt(n*10,0)+' min = <b>'+fmt(total/60,1)+' hours</b>.<br>Start '+hm(start)+' → finish about <b>'+hm(end)+'</b>. '+(total>600?'⚠️ Over 10 hours — drop a sight or split across days.':total>480?'Full but doable day.':'Comfortable pace with slack for serendipity.');});});
add('e3-073','🏕️','Campsite Gear Weight Splitter','Travel','Split shared camping gear fairly by each hiker capacity.',function(el){
act(el,area('Gear, one per line: Name, kg','gear','Tent, 2.4\nStove + fuel, 0.8\nFood bag, 3.5\nWater filter, 0.3\nFirst aid, 0.5\nTarp, 0.9',6)+fld('Hikers','n',3),'Split the load',function(e,o){
var items=s(e,'gear').split('\n').map(function(l){var p=l.split(',');return{name:(p[0]||'').trim(),kg:parseFloat(p[1])};}).filter(function(x){return x.name&&isFinite(x.kg)&&x.kg>0;});
var n=Math.round(v(e,'n'));need(n);rng(n,1,12,'Hikers');if(!items.length)throw new Error('Add gear as Name, kg per line.');
items.sort(function(a,b){return b.kg-a.kg;});var loads=Array.from({length:n},function(){return{items:[],kg:0};});
items.forEach(function(it){var lightest=loads.reduce(function(a,b){return b.kg<a.kg?b:a;});lightest.items.push(it.name+' ('+it.kg+' kg)');lightest.kg+=it.kg;});
var total=items.reduce(function(a,x){return a+x.kg;},0);
o.innerHTML=loads.map(function(l,i){return '<b>Hiker '+(i+1)+' — '+fmt(l.kg,2)+' kg:</b> '+l.items.map(esc).join(', ');}).join('<br>')+'<br>Total shared gear: '+fmt(total,2)+' kg ('+fmt(total/n,2)+' kg each if perfect).';},
function(e,o){o.textContent='Greedy split: heaviest item goes to whoever currently carries least.';});});
add('e3-074','🛍️','Duty-Free Savings Checker','Travel','Is duty-free actually cheaper once allowances and home prices count?',function(el){ui(el,
fld('Duty-free price $','df',68)+fld('Home retail price $','home',85)+fld('Duty/tax if over allowance %','duty',20)+sel('Within your allowance?','allow',[['yes','Yes, within allowance'],['no','No, over allowance']],'yes'),
function(e){var df=v(e,'df'),home=v(e,'home'),duty=v(e,'duty')/100,allow=s(e,'allow');need(df,home,duty);
var trueCost=allow==='yes'?df:df*(1+duty),saving=home-trueCost;
return 'True cost: <b>'+money(trueCost)+'</b> vs '+money(home)+' at home.<br>'+(saving>0?'✅ You save <b>'+money(saving)+' ('+fmt(saving/home*100,1)+'%)</b>.':'❌ Duty-free costs <b>'+money(-saving)+' more</b> — buy at home.')+'<br>Typical allowances: 1 L spirits, 200 cigarettes, goods ~$800 (US) / £390 (UK) — check your country. Airport "duty-free" prices often include high airport rent markups.';});});

/* ===== MUSIC 075-092 ===== */
add('e3-075','⭕','Circle of Fifths Explorer','Music','Tap a key to hear its tonic chord and see its sharps, flats and relative minor.',function(el){
var keys=[['C',0,'0'],['G',7,'1♯'],['D',2,'2♯'],['A',9,'3♯'],['E',4,'4♯'],['B',11,'5♯'],['F#',6,'6♯'],['F',5,'1♭'],['Bb',10,'2♭'],['Eb',3,'3♭'],['Ab',8,'4♭'],['Db',1,'5♭']];
var o=shell(el,'<div class="q-row">'+keys.map(function(k,i){return'<button type="button" class="q-btn" data-k="'+i+'" style="min-width:52px">'+k[0]+'</button>';}).join('')+'</div>');
o.textContent='Tap a major key. Clockwise = up a fifth, one more sharp.';
el.querySelectorAll('[data-k]').forEach(function(b){b.addEventListener('click',function(){var k=keys[+b.getAttribute('data-k')];
[0,4,7,12].forEach(function(iv,i){tone(noteFreq(60+k[1]+iv),0.9,'triangle',i*0.12);});
var relMinor=NOTE_NAMES[(k[1]+9)%12]+' minor';
o.innerHTML='<b>Key of '+k[0]+' major</b> — '+k[2]+' in key signature.<br>Relative minor: '+relMinor+' · Dominant (V): '+NOTE_NAMES[(k[1]+7)%12]+' · Subdominant (IV): '+NOTE_NAMES[(k[1]+5)%12]+'<br>Neighbours on the circle share almost all notes — smoothest key changes.';});});});
add('e3-076','🎼','Key Signature Trainer','Music','Quiz: name the major key from its sharps or flats.',function(el){
var data=[['0 sharps/flats','C'],['1 sharp (F#)','G'],['2 sharps (F# C#)','D'],['3 sharps','A'],['4 sharps','E'],['5 sharps','B'],['1 flat (Bb)','F'],['2 flats (Bb Eb)','Bb'],['3 flats','Eb'],['4 flats','Ab'],['5 flats','Db'],['6 flats','Gb']];
var cur,score=0,total=0;
function next(){cur=pick(data);var opts=shuffle([cur[1]].concat(shuffle(data.filter(function(d){return d[1]!==cur[1];})).slice(0,3).map(function(d){return d[1];})));
el.innerHTML='<div style="font-size:22px;margin:8px 0">Key signature: <b>'+esc(cur[0])+'</b></div><div class="q-row">'+opts.map(function(o){return'<button type="button" class="q-btn" data-o="'+esc(o)+'">'+esc(o)+' major</button>';}).join('')+'</div><div class="q-out">Score: '+score+'/'+total+'</div>';
el.querySelectorAll('[data-o]').forEach(function(b){b.addEventListener('click',function(){total++;var ok=b.getAttribute('data-o')===cur[1];if(ok)score++;
var ans=cur[1];next();el.querySelector('.q-out').textContent=(ok?'✅ Correct!':'❌ It was '+ans+' major.')+' Score: '+score+'/'+total;});});}
next();});
add('e3-077','🎺','Transposing Instrument Helper','Music','Written vs concert pitch for Bb, Eb, F and A instruments.',function(el){ui(el,
sel('Instrument','inst',[['bb','Bb (trumpet, clarinet, tenor sax)'],['eb','Eb (alto sax)'],['f','F (French horn)'],['a','A (clarinet in A)']],'bb')+
sel('Concert key (what the band plays)','key',NOTE_NAMES.map(function(n,i){return[i,n];}),0),
function(e){var inst=s(e,'inst'),key=+s(e,'key');var shift={bb:2,eb:9,f:7,a:3}[inst];
var written=(key+shift)%12,sounding=(key-shift+12)%12;
return 'Band in concert <b>'+NOTE_NAMES[key]+'</b> → you read/write in <b>'+NOTE_NAMES[written]+'</b>.<br>Check the other way: if your part says '+NOTE_NAMES[key]+', you sound concert '+NOTE_NAMES[sounding]+'.<br>'+{bb:'Bb instruments sound a major 2nd below written.',eb:'Eb instruments sound a major 6th below written.',f:'Horn in F sounds a perfect 5th below written.',a:'Clarinet in A sounds a minor 3rd below written.'}[inst];});});
add('e3-078','🎸','Guitar Capo Transposer','Music','Capo position and chord shapes to play any song in any key.',function(el){ui(el,
sel('Song key','song',NOTE_NAMES.map(function(n,i){return[i,n];}),7)+sel('Chord shapes you like','shape',NOTE_NAMES.map(function(n,i){return[i,n+' shapes'];}),0),
function(e){var song=+s(e,'song'),shape=+s(e,'shape');var capo=(song-shape+12)%12;
var prog=[0,7,9,5].map(function(iv){return NOTE_NAMES[(shape+iv)%12];});
var sounding=[0,7,9,5].map(function(iv){return NOTE_NAMES[(song+iv)%12];});
return capo===0?'No capo needed — play '+NOTE_NAMES[shape]+' shapes directly.':'<b>Capo on fret '+capo+'</b>, play '+NOTE_NAMES[shape]+' shapes to sound in '+NOTE_NAMES[song]+'.'+
'<br>Example I–V–vi–IV: shapes '+prog.join(' – ')+' → sounds '+sounding.join(' – ')+'.'+(capo>7?'<br>⚠️ Capo above fret 7 gets cramped — try different shapes.':'');});});
add('e3-079','🪕','Ukulele Chord Diagrams','Music','Finger diagrams for 12 essential ukulele chords (G-C-E-A tuning).',function(el){
var chords={C:[0,0,0,3],G:[0,2,3,2],Am:[2,0,0,0],F:[2,0,1,0],Dm:[2,2,1,0],Em:[0,4,3,2],A:[2,1,0,0],D:[2,2,2,0],E:[4,4,4,2],Bm:[4,2,2,2],G7:[0,2,1,2],C7:[0,0,0,1]};
var names=Object.keys(chords);
var o=shell(el,'<div class="q-row">'+names.map(function(n){return'<button type="button" class="q-btn" data-c="'+n+'">'+n+'</button>';}).join('')+'</div>');
function show(name){var frets=chords[name],strings=['G','C','E','A'],lines=[];
for(var f=1;f<=4;f++){var row='Fret '+f+': ';frets.forEach(function(fr,i){row+=(fr===f?'●':'│')+'  ';});lines.push(row);}
var open='Open:  '+frets.map(function(fr){return fr===0?'○':'✕';}).join('  ');
o.innerHTML='<b>'+esc(name)+'</b> — strings '+strings.join(' ')+' (left to right)\n'+open+'\n'+lines.join('\n')+'\nFrets per string: '+frets.join('-');
var openNotes=[67,60,64,69];frets.forEach(function(fr,i){tone(noteFreq(openNotes[i]+fr),0.8,'triangle',i*0.09);});}
o.textContent='Tap a chord to see fingering and hear it strummed.';
el.querySelectorAll('[data-c]').forEach(function(b){b.addEventListener('click',function(){show(b.getAttribute('data-c'));});});});
add('e3-080','🎸','Bass Guitar Note Trainer','Music','Quiz: name the note at a fret on E-A-D-G bass strings.',function(el){
var strings=[['E',4],['A',9],['D',2],['G',7]],cur,score=0,total=0;
function next(){var st=pick(strings),fret=ri(0,12);cur=NOTE_NAMES[(st[1]+fret)%12];
var opts=shuffle([cur].concat(shuffle(NOTE_NAMES.filter(function(n){return n!==cur;})).slice(0,3)));
el.innerHTML='<div style="font-size:22px;margin:8px 0">'+st[0]+' string, fret <b>'+fret+'</b> = ?</div><div class="q-row">'+opts.map(function(o){return'<button type="button" class="q-btn" data-o="'+esc(o)+'">'+esc(o)+'</button>';}).join('')+'<button type="button" class="q-btn" data-play="1">🔊 Hear it</button></div><div class="q-out">Score: '+score+'/'+total+'</div>';
el.querySelector('[data-play]').addEventListener('click',function(){var base={E:40,A:45,D:50,G:55}[st[0]];tone(noteFreq(base+fret),0.9,'triangle');});
el.querySelectorAll('[data-o]').forEach(function(b){b.addEventListener('click',function(){total++;var ok=b.getAttribute('data-o')===cur;if(ok)score++;var ans=cur;next();
el.querySelector('.q-out').textContent=(ok?'✅ Correct!':'❌ It was '+ans+'.')+' Score: '+score+'/'+total+' · Tip: fret 5 = next open string, fret 12 = octave.';});});}
next();});
add('e3-081','🎵','Sight-Reading Note Quiz','Music','Name the note on the treble staff — lines, spaces and ledger lines.',function(el){
var notes=[['C',-2],['D',-1],['E',0],['F',1],['G',2],['A',3],['B',4],['C',5],['D',6],['E',7],['F',8]]; /* staff steps above bottom line E */
var cur,score=0,total=0;
function next(){cur=pick(notes);
var cv=canvas(el,320,200),ctx=cv.ctx;ctx.strokeStyle='#e8eaed';ctx.lineWidth=2;
for(var i=0;i<5;i++){var y=60+i*20;ctx.beginPath();ctx.moveTo(30,y);ctx.lineTo(290,y);ctx.stroke();}
ctx.fillStyle='#e8eaed';ctx.font='64px serif';ctx.fillText('𝄞',36,132);
var step=cur[1],y=140-step*10; /* bottom line y=140 */
if(step<0){ctx.beginPath();ctx.moveTo(150,160);ctx.lineTo(200,160);ctx.stroke();}
if(step>8){ctx.beginPath();ctx.moveTo(150,40);ctx.lineTo(200,40);ctx.stroke();}
ctx.beginPath();ctx.ellipse(175,y,13,9,-0.3,0,Math.PI*2);ctx.fillStyle='#ffd54f';ctx.fill();
var opts=shuffle([cur[0]].concat(shuffle(['A','B','C','D','E','F','G'].filter(function(n){return n!==cur[0];})).slice(0,3)));
opts.forEach(function(o){mkBtn(cv.row,o,function(){total++;var ok=o===cur[0];if(ok)score++;var ans=cur[0];
tone(noteFreq(64+step),0.6,'triangle');next();el.querySelector('.q-out').textContent=(ok?'✅ Correct!':'❌ It was '+ans+'.')+' Score: '+score+'/'+total+' · Lines E-G-B-D-F, spaces F-A-C-E.';});});
cv.out.textContent='Name the yellow note. Score: '+score+'/'+total;}
next();});
add('e3-082','🥁','Rhythm Counting Trainer','Music','Hear a bar of rhythms and identify the pattern that was played.',function(el){
var patterns=[['Four quarters',[0,1,2,3]],['Eighth notes',[0,0.5,1,1.5,2,2.5,3,3.5]],['Syncopated',[0,0.5,1.5,2,3]],['Half + quarters',[0,2,3]],['Triplet feel',[0,0.667,1.333,2,2.667,3.333]],['Rest on 2',[0,2,2.5,3]]];
var cur,score=0,total=0,bpm=90;
function play(){var beat=60/bpm;for(var i=0;i<4;i++)tone(i===0?1200:800,0.07,'square',i*beat,0.06);
cur[1].forEach(function(b){tone(440,0.25,'triangle',b*beat,0.2);});}
function next(){cur=pick(patterns);
var opts=shuffle([cur[0]].concat(shuffle(patterns.filter(function(p){return p[0]!==cur[0];})).slice(0,3).map(function(p){return p[0];})));
el.innerHTML='<div class="q-row"><button type="button" class="q-btn" data-play="1">▶ Play the bar ('+bpm+' BPM)</button></div><div class="q-row">'+opts.map(function(o){return'<button type="button" class="q-btn" data-o="'+esc(o)+'">'+esc(o)+'</button>';}).join('')+'</div><div class="q-out">Low clicks = beats 1-2-3-4. Which rhythm did the notes play? Score: '+score+'/'+total+'</div>';
el.querySelector('[data-play]').addEventListener('click',play);
el.querySelectorAll('[data-o]').forEach(function(b){b.addEventListener('click',function(){total++;var ok=b.getAttribute('data-o')===cur[0];if(ok)score++;var ans=cur[0];next();
el.querySelector('.q-out').textContent=(ok?'✅ Correct!':'❌ It was "'+ans+'".')+' Score: '+score+'/'+total;});});}
next();});
add('e3-083','🔀','Polyrhythm Player','Music','Hear 3 against 4, 2 against 3 and more — two rhythms in one bar.',function(el){
var timer=null;
var o=shell(el,'<div class="q-row">'+sel('Polyrhythm','poly',[['3-4','3 against 4'],['2-3','2 against 3'],['4-5','4 against 5'],['3-5','3 against 5'],['5-7','5 against 7']],'3-4')+fld('Bar length (seconds)','bar',2.4)+'<button type="button" class="q-btn" data-play="1">▶ Play 4 bars</button><button type="button" class="q-btn" data-stop="1">■ Stop</button></div>');
o.textContent='High tone = first number, low tone = second. They only meet on beat 1.';
el.querySelector('[data-stop]').addEventListener('click',function(){clearInterval(timer);o.textContent='Stopped.';});
el.querySelector('[data-play]').addEventListener('click',function(){var parts=s(el,'poly').split('-').map(Number),bar=clamp(v(el,'bar')||2.4,0.8,6);
clearInterval(timer);var barN=0;
function playBar(){if(barN>=4){clearInterval(timer);o.textContent='Done. Count "pass-the-butter" for 3:4!';return;}
for(var i=0;i<parts[0];i++)tone(880,0.18,'sine',i*bar/parts[0],0.18);
for(var j=0;j<parts[1];j++)tone(440,0.18,'triangle',j*bar/parts[1],0.18);
o.textContent='Bar '+(barN+1)+' of 4 — '+parts[0]+' high vs '+parts[1]+' low.';barN++;}
playBar();timer=setInterval(playBar,bar*1000);});});
add('e3-084','🕉️','Drone Tone Practice','Music','A rich tanpura-style drone in any key for singing or instrument practice.',function(el){
var timer=null,playing=false;
var o=shell(el,'<div class="q-row">'+sel('Key','key',NOTE_NAMES.map(function(n,i){return[i,n];}),2)+sel('Drone type','type',[['tanpura','Tanpura (Sa Pa Sa)'],['fifth','Root + fifth'],['octave','Root octaves'],['major','Major triad pad']],'tanpura')+'<button type="button" class="q-btn" data-toggle="1">▶ Start drone</button></div>');
o.textContent='Sing scales against the drone — notes that lock in will feel like they glow.';
el.querySelector('[data-toggle]').addEventListener('click',function(){var btn=this;
if(playing){clearInterval(timer);playing=false;btn.textContent='▶ Start drone';o.textContent='Drone stopped.';return;}
var key=+s(el,'key'),type=s(el,'type'),root=48+key;
var notes={tanpura:[0,7,12,12],fifth:[0,7],octave:[0,12],major:[0,4,7]}[type];
playing=true;btn.textContent='■ Stop drone';o.textContent='Drone in '+NOTE_NAMES[key]+' playing…';
function cycle(){notes.forEach(function(iv,i){tone(noteFreq(root+iv),2.2,'triangle',i*0.9,0.13);tone(noteFreq(root+iv)*2,1.6,'sine',i*0.9,0.04);});}
cycle();timer=setInterval(cycle,notes.length*900);});});
add('e3-085','🎤','Vocal Range Finder','Music','Find your lowest and highest comfortable notes with reference tones.',function(el){
var low=null,high=null;
var o=shell(el,'<div class="q-label">Tap notes and hum along. Mark the lowest and highest you can sing comfortably (not squeak).</div><div class="q-row" data-notes="1"></div><div class="q-row"><button type="button" class="q-btn" data-low="1">Set as my lowest</button><button type="button" class="q-btn" data-high="1">Set as my highest</button></div>');
var lastMidi=57,row=el.querySelector('[data-notes]');
for(var m=41;m<=77;m+=1){(function(midi){var b=document.createElement('button');b.type='button';b.className='q-btn';b.style.cssText='min-width:44px;padding:7px 4px;margin:2px'+(NOTE_NAMES[midi%12].indexOf('#')>=0?';background:#3c4043;color:#fff':'');
b.textContent=NOTE_NAMES[midi%12]+(Math.floor(midi/12)-1);b.addEventListener('click',function(){lastMidi=midi;tone(noteFreq(midi),1.1,'triangle');report('Playing '+b.textContent+' ('+fmt(noteFreq(midi),1)+' Hz).');});row.appendChild(b);})(m);}
function name(m){return NOTE_NAMES[m%12]+(Math.floor(m/12)-1);}
function report(msg){var txt=msg;if(low!=null&&high!=null&&high>low){var semis=high-low,oct=(semis/12).toFixed(2);
var type=high<65?'Bass / contralto range':low>57?'Soprano / tenor range':'Baritone / mezzo range';
txt+='\nYour range: '+name(low)+' – '+name(high)+' = '+semis+' semitones ('+oct+' octaves). '+type+'.';}
o.textContent=txt;}
el.querySelector('[data-low]').addEventListener('click',function(){low=lastMidi;report('Lowest set to '+name(low)+'.');});
el.querySelector('[data-high]').addEventListener('click',function(){high=lastMidi;report('Highest set to '+name(high)+'.');});
o.textContent='Start around A2–A3 and work outwards.';});
add('e3-086','🎛️','Tempo Delay Time Calculator','Music','Millisecond delay and reverb times synced to your song tempo.',function(el){ui(el,
fld('Tempo (BPM)','bpm',122),
function(e){var bpm=v(e,'bpm');need(bpm);rng(bpm,30,300,'BPM');var beat=60000/bpm;
var rows=[['Whole note',4],['Half note',2],['Quarter note',1],['Dotted eighth',0.75],['Eighth note',0.5],['Sixteenth',0.25],['Eighth triplet',1/3]];
return rows.map(function(r){return r[0]+': <b>'+fmt(beat*r[1],1)+' ms</b> ('+fmt(1000/(beat*r[1]),2)+' Hz LFO)';}).join('<br>')+'<br>Dotted-eighth delay ('+fmt(beat*0.75,0)+' ms) is the classic U2 / ambient guitar trick. Set reverb pre-delay to a sixteenth ('+fmt(beat*0.25,0)+' ms) for clarity.';});});
add('e3-087','🎤','Setlist Key and Energy Planner','Music','Order songs by key compatibility and energy arc for a live set.',function(el){
act(el,area('Songs, one per line: Title, Key, Energy 1-10','songs','Opening Song, G, 7\nBallad, C, 3\nRock Number, A, 9\nAcoustic, D, 4\nFinale, E, 10',6),'Plan setlist',function(e,o){
var songs=s(e,'songs').split('\n').map(function(l){var p=l.split(',');return{title:(p[0]||'').trim(),key:(p[1]||'C').trim(),energy:clamp(parseFloat(p[2])||5,1,10)};}).filter(function(x){return x.title;});
if(songs.length<2)throw new Error('Add at least 2 songs.');
var keyIdx=function(k){var i=NOTE_NAMES.indexOf(k.replace('m',''));return i<0?0:i;};
var remaining=songs.slice(),ordered=[remaining.splice(remaining.reduce(function(bi,x,i){return x.energy>remaining[bi].energy?i:bi;},0),1)[0]];
while(remaining.length){var last=ordered[ordered.length-1],targetEnergy=ordered.length===songs.length-1?10:5+Math.sin(ordered.length/songs.length*Math.PI)*3;
var bi=0,bs=1e9;remaining.forEach(function(x,i){var keyDist=Math.min(Math.abs(keyIdx(x.key)-keyIdx(last.key)),12-Math.abs(keyIdx(x.key)-keyIdx(last.key)));
var score=keyDist*1.5+Math.abs(x.energy-targetEnergy);if(score<bs){bs=score;bi=i;}});
ordered.push(remaining.splice(bi,1)[0]);}
o.innerHTML=ordered.map(function(x,i){return (i+1)+'. <b>'+esc(x.title)+'</b> ('+esc(x.key)+', energy '+x.energy+')';}).join('<br>')+'<br>Opens strong, arcs energy, keeps adjacent keys close on the circle of fifths.';},
function(e,o){o.textContent='Heuristic ordering: strong opener, energy wave, compatible keys.';});});
add('e3-088','📈','Instrument Practice Minutes Planner','Music','Split practice time across skills and project your weekly total.',function(el){ui(el,
fld('Minutes per session','mins',45)+fld('Sessions per week','sess',5)+sel('Focus','focus',[['balanced','Balanced'],['technique','Technique-heavy'],['repertoire','Repertoire-heavy'],['exam','Exam / performance prep']],'balanced'),
function(e){var mins=v(e,'mins'),sess=v(e,'sess'),focus=s(e,'focus');need(mins,sess);rng(mins,5,600,'Minutes');
var splits={balanced:[['Warm-up & scales',0.2],['Technique',0.25],['Repertoire',0.4],['Ear / theory',0.15]],
technique:[['Warm-up & scales',0.3],['Technique drills',0.4],['Repertoire',0.2],['Ear / theory',0.1]],
repertoire:[['Warm-up',0.1],['Technique',0.15],['Repertoire',0.65],['Run-throughs',0.1]],
exam:[['Warm-up',0.1],['Scales/arpeggios',0.25],['Pieces (sections)',0.4],['Mock performance',0.25]]}[focus];
var rows=splits.map(function(x){return x[0]+': <b>'+fmt(mins*x[1],0)+' min</b>';});
return rows.join('<br>')+'<br>Weekly total: <b>'+fmt(mins*sess/60,1)+' hours</b> · Yearly: '+fmt(mins*sess*52/60,0)+' hours.<br>Five focused 45-min sessions beat one marathon — spacing consolidates motor memory.';});});
add('e3-089','👂','Chord Quality Ear Trainer','Music','Hear a chord and identify major, minor, diminished or augmented.',function(el){
var qualities=[['Major',[0,4,7]],['Minor',[0,3,7]],['Diminished',[0,3,6]],['Augmented',[0,4,8]],['Dominant 7th',[0,4,7,10]],['Major 7th',[0,4,7,11]]];
var cur,root,score=0,total=0;
function play(){cur[1].forEach(function(iv,i){tone(noteFreq(root+iv),1.4,'triangle',i*0.07,0.15);});}
function next(){cur=pick(qualities);root=55+ri(0,11);
var opts=shuffle([cur[0]].concat(shuffle(qualities.filter(function(q){return q[0]!==cur[0];})).slice(0,3).map(function(q){return q[0];})));
el.innerHTML='<div class="q-row"><button type="button" class="q-btn" data-play="1">▶ Play chord</button></div><div class="q-row">'+opts.map(function(o){return'<button type="button" class="q-btn" data-o="'+esc(o)+'">'+esc(o)+'</button>';}).join('')+'</div><div class="q-out">Score: '+score+'/'+total+'</div>';
el.querySelector('[data-play]').addEventListener('click',play);
el.querySelectorAll('[data-o]').forEach(function(b){b.addEventListener('click',function(){total++;var ok=b.getAttribute('data-o')===cur[0];if(ok)score++;var ans=cur[0]+' (root '+NOTE_NAMES[root%12]+')';next();
el.querySelector('.q-out').textContent=(ok?'✅ Correct!':'❌ It was '+ans+'.')+' Score: '+score+'/'+total;});});}
next();});
add('e3-090','🎧','Melodic Dictation Mini','Music','Hear four notes from a major scale and tap them back in order.',function(el){
var seq,guess,score=0,rounds=0,scale=[0,2,4,5,7,9,11,12],labels=['Do','Re','Mi','Fa','Sol','La','Ti','Do′'];
function playSeq(){seq.forEach(function(n,i){tone(noteFreq(60+scale[n]),0.55,'triangle',i*0.55);});}
function next(){seq=[0,ri(1,7),ri(0,7),ri(0,4)];guess=[];
el.innerHTML='<div class="q-row"><button type="button" class="q-btn" data-play="1">▶ Play melody</button><button type="button" class="q-btn" data-clear="1">Clear guess</button></div><div class="q-row">'+labels.map(function(l,i){return'<button type="button" class="q-btn" data-n="'+i+'">'+l+'</button>';}).join('')+'</div><div class="q-out">Melodies correct: '+score+'/'+rounds+'. First note is always Do.</div>';
el.querySelector('[data-play]').addEventListener('click',playSeq);
el.querySelector('[data-clear]').addEventListener('click',function(){guess=[];el.querySelector('.q-out').textContent='Guess cleared.';});
el.querySelectorAll('[data-n]').forEach(function(b){b.addEventListener('click',function(){var n=+b.getAttribute('data-n');tone(noteFreq(60+scale[n]),0.4,'triangle');guess.push(n);
var o=el.querySelector('.q-out');o.textContent='Your guess: '+guess.map(function(g){return labels[g];}).join(' ');
if(guess.length===4){rounds++;var ok=JSON.stringify(guess)===JSON.stringify(seq);if(ok)score++;
var ans=seq.map(function(g){return labels[g];}).join(' ');next();
el.querySelector('.q-out').textContent=(ok?'🎉 Perfect dictation!':'❌ It was '+ans+'.')+' Score: '+score+'/'+rounds;}});});}
next();});
add('e3-091','𝄞','Music Symbols Quiz','Music','What do dynamics, tempo and articulation marks actually mean?',function(el){
var data=[['𝄞','Treble clef'],['𝄢','Bass clef'],['♩','Quarter note / crotchet'],['♪','Eighth note / quaver'],['𝄽','Quarter rest'],['♯','Sharp — raise semitone'],['♭','Flat — lower semitone'],['♮','Natural — cancel sharp/flat'],['𝄞 pp','Pianissimo — very soft'],['ff','Fortissimo — very loud'],['sfz','Sforzando — sudden accent'],['𝄐','Fermata — hold the note'],['𝄋','Segno — repeat from the sign'],['𝄌','Coda — the tail ending'],['𝄆 𝄇','Repeat barlines']];
var cur,score=0,total=0;
function next(){cur=pick(data);var opts=shuffle([cur[1]].concat(shuffle(data.filter(function(d){return d[1]!==cur[1];})).slice(0,3).map(function(d){return d[1];})));
el.innerHTML='<div style="font-size:44px;margin:8px 0">'+esc(cur[0])+'</div><div class="q-row">'+opts.map(function(o){return'<button type="button" class="q-btn" data-o="'+esc(o)+'">'+esc(o)+'</button>';}).join('')+'</div><div class="q-out">Score: '+score+'/'+total+'</div>';
el.querySelectorAll('[data-o]').forEach(function(b){b.addEventListener('click',function(){total++;var ok=b.getAttribute('data-o')===cur[1];if(ok)score++;var ans=cur[1];next();
el.querySelector('.q-out').textContent=(ok?'✅ Correct!':'❌ It means: '+ans+'.')+' Score: '+score+'/'+total;});});}
next();});
add('e3-092','💿','Vinyl Side Timing Planner','Music','Fit album tracks onto vinyl sides without hurting sound quality.',function(el){
act(el,area('Track lengths, one per line (m:ss)','tracks','3:42\n4:15\n2:58\n5:01\n3:33\n4:44\n3:19\n4:02',8)+sel('Format','fmt',[['lp','LP 12 inch (ideal ≤22 min/side)'],['ep','EP 12 inch (ideal ≤15 min/side)'],['single','7 inch single (≤4:30/side)']],'lp'),'Plan sides',function(e,o){
var tracks=s(e,'tracks').split('\n').map(function(l){var m=l.trim().match(/^(\d+):([0-5]\d)$/);return m?+m[1]*60+ +m[2]:null;}).filter(function(x){return x!=null;});
if(tracks.length<2)throw new Error('Enter track lengths as m:ss, one per line.');
var total=tracks.reduce(function(a,b){return a+b;},0),bestSplit=1,bestDiff=1e18,run=0;
for(var i=0;i<tracks.length-1;i++){run+=tracks[i];var diff=Math.abs(total-2*run);if(diff<bestDiff){bestDiff=diff;bestSplit=i+1;}}
var sideA=tracks.slice(0,bestSplit).reduce(function(a,b){return a+b;},0),sideB=total-sideA;
var ideal={lp:22*60,ep:15*60,single:270}[s(e,'fmt')];
function ms(sec){return Math.floor(sec/60)+':'+('0'+(sec%60)).slice(-2);}
o.innerHTML='Total runtime: <b>'+ms(total)+'</b><br>Side A: tracks 1–'+bestSplit+' = <b>'+ms(sideA)+'</b><br>Side B: tracks '+(bestSplit+1)+'–'+tracks.length+' = <b>'+ms(sideB)+'</b><br>'+(Math.max(sideA,sideB)<=ideal?'🟢 Both sides within ideal length — full volume and bass.':'🟠 A side exceeds the ideal — expect lower level / less bass, or split across more sides.');},
function(e,o){o.textContent='Finds the split point that balances both sides.';});});

/* ===== CREATIVE 093-112 ===== */
add('e3-093','✍️','Six-Word Story Builder','Creative','Write a complete story in exactly six words, with spark prompts.',function(el){
var sparks=['A locked door, a familiar key.','The last lighthouse keeper receives mail.','Grandma\'s recipe box hides a map.','The robot learns to keep secrets.','Two strangers, one umbrella, heavy rain.','The moon landing footage has extra frames.','A wedding ring found in the garden.','The train stops where no station exists.'];
act(el,txt('Your six-word story','story','For sale: baby shoes, never worn.')+'<div class="q-row"><button type="button" class="q-btn" data-spark="1">💡 New spark</button></div>','Check my story',function(e,o){
var words=s(e,'story').trim().split(/\s+/).filter(Boolean);
o.innerHTML=words.length===6?'<b>✅ Exactly six words.</b> "'+esc(s(e,'story').trim())+'"<br>Does it imply a before and an after? That is the whole trick.':'You have <b>'+words.length+' words</b> — '+(words.length<6?'add '+(6-words.length)+' more.':'cut '+(words.length-6)+'.')+' Constraint is the creativity.';
},function(e,o){o.textContent='Spark: '+pick(sparks)+' Famous example pre-filled — beat it.';
el.querySelector('[data-spark]').addEventListener('click',function(){o.textContent='Spark: '+pick(sparks);});});});
add('e3-094','⚡','Microfiction Prompt Mixer','Creative','Genre + object + constraint + a 10-minute writing sprint timer.',function(el){
var genres=['Noir detective','Space opera','Folk tale','Horror','Romance','Cyberpunk','Historical','Magical realism'],objects=['a brass key','a melting clock','a one-way ticket','a talking mirror','an unsigned letter','a glass of seawater','a spare heartbeat','a map with one road'],twists=['Told backwards','Only dialogue','Second person','The narrator is lying','Ends mid-sentence','No letter E in the last line','Everything happens in one room','The object is never named'],timer=null;
var o=shell(el,'<div class="q-row"><button type="button" class="q-btn" data-mix="1">🎲 Mix a prompt</button><button type="button" class="q-btn" data-timer="1">⏱ Start 10-min sprint</button></div>'+area('Write here','draft','',6));
function mix(){o.innerHTML='<b>'+pick(genres)+'</b> · featuring <b>'+pick(objects)+'</b> · constraint: <b>'+pick(twists)+'</b>';}
mix();
el.querySelector('[data-mix]').addEventListener('click',mix);
el.querySelector('[data-timer]').addEventListener('click',function(){var left=600;clearInterval(timer);
timer=setInterval(function(){left--;var words=(s(el,'draft').trim().match(/\S+/g)||[]).length;
o.textContent='⏱ '+Math.floor(left/60)+':'+('0'+(left%60)).slice(-2)+' left · '+words+' words ('+fmt(words/Math.max(1,(600-left)/60),0)+' wpm)';
if(left<=0){clearInterval(timer);o.textContent='🏁 Sprint done! '+words+' words. Edit tomorrow, not today.';}},1000);});});
add('e3-095','📜','Sonnet Rhyme Scheme Helper','Creative','Check your 14 lines against Shakespearean or Petrarchan rhyme schemes.',function(el){
act(el,area('Your sonnet lines (one per line)','lines','Shall I compare thee to a summer\'s day?\nThou art more lovely and more temperate:\nRough winds do shake the darling buds of May,\nAnd summer\'s lease hath all too short a date:',8)+sel('Scheme','scheme',[['shake','Shakespearean ABAB CDCD EFEF GG'],['petr','Petrarchan ABBA ABBA CDE CDE']],'shake'),'Analyse rhyme',function(e,o){
var lines=s(e,'lines').split('\n').map(function(l){return l.trim();}).filter(Boolean);
if(!lines.length)throw new Error('Paste at least one line.');
var scheme=s(e,'scheme')==='shake'?'ABABCDCD EFEFGG'.replace(' ',''):'ABBAABBACDECDE';
function endWord(l){var w=l.toLowerCase().replace(/[^a-z\s]/g,'').trim().split(/\s+/);return w[w.length-1]||'';}
function rhymeKey(w){var m=w.match(/[aeiouy][a-z]*$/);return m?m[0]:w.slice(-3);}
var groups={};lines.forEach(function(l,i){var letter=scheme[i]||'?';groups[letter]=groups[letter]||[];groups[letter].push(endWord(l));});
var report=lines.map(function(l,i){return (i+1)+'. ['+(scheme[i]||'?')+'] …'+esc(endWord(l));}).join('<br>');
var checks=Object.keys(groups).map(function(k){var keys=groups[k].map(rhymeKey);var ok=new Set(keys).size===1;
return k+': '+groups[k].map(esc).join(' / ')+' '+(groups[k].length<2?'(waiting for its pair)':ok?'✅ rhymes':'⚠️ endings differ — check slant rhyme');}).join('<br>');
o.innerHTML=report+'<br><br>'+checks+'<br>'+(lines.length===14?'✅ 14 lines — full sonnet length.':'You have '+lines.length+'/14 lines.');},
function(e,o){o.textContent='Pre-filled with Shakespeare\'s opening quatrain. Rhyme detection is approximate (vowel endings).';});});
add('e3-096','🔁','Villanelle Refrain Planner','Creative','Structure a 19-line villanelle around your two refrains.',function(el){
act(el,txt('Refrain 1 (line 1)','r1','Do not go gentle into that good night')+txt('Refrain 2 (line 3)','r2','Rage, rage against the dying of the light'),'Build skeleton',function(e,o){
var r1=s(e,'r1').trim(),r2=s(e,'r2').trim();if(!r1||!r2)throw new Error('Enter both refrains.');
var out=[],line=1;
for(var stanza=0;stanza<5;stanza++){out.push('— Tercet '+(stanza+1)+' —');
out.push(line+++'. '+(stanza===0?r1:stanza%2===1?r1:'[A rhyme line]'));
out.push(line+++'. [B rhyme line]');
out.push(line+++'. '+(stanza===0?r2:stanza%2===0?r2:'[A rhyme line]'));}
out.push('— Final quatrain —');out.push(line+++'. [A rhyme line]');out.push(line+++'. [B rhyme line]');
out.push(line+++'. '+r1);out.push(line+++'. '+r2);
o.innerHTML=out.map(esc).join('\n')+'\n\nRefrains alternate ending each tercet, then close together. A-lines rhyme with your refrains; B-lines share their own rhyme.';},
function(e,o){o.textContent='Dylan Thomas example pre-filled. Swap in your own refrains.';});});
add('e3-097','🎭','Character Arc Planner','Creative','Want vs need, flaw, wound and the beats of a transformation arc.',function(el){
act(el,txt('Character name','name','Mara')+txt('What they want (external goal)','want','Win the regatta')+txt('What they need (internal truth)','need','Trust her crew')+txt('Flaw that blocks them','flaw','Controls everything')+txt('Old wound','wound','Father\'s boat sank on her watch'),'Build arc',function(e,o){
var n=s(e,'name').trim()||'Your character',want=s(e,'want'),need=s(e,'need'),flaw=s(e,'flaw'),wound=s(e,'wound');
o.innerHTML='<b>'+esc(n)+'\'s arc</b>\n1. Ordinary world: '+esc(n)+' pursues "'+esc(want)+'" using the flaw — '+esc(flaw)+'.\n2. Wound revealed: '+esc(wound)+'. It explains the flaw.\n3. Midpoint false victory: the want seems won, but the flaw costs something precious.\n4. Dark night: '+esc(n)+' must choose — cling to control, or accept "'+esc(need)+'".\n5. Climax: '+esc(n)+' acts on the need, not the want — and that is how the want is truly won (or honourably lost).\n6. New world: same goal, transformed person.\nTest: if you delete the flaw, does the plot collapse? If not, deepen it.';},
function(e,o){o.textContent='Fill the five fields; get a six-beat transformation arc.';});});
add('e3-098','🪐','Worldbuilding Planet Builder','Creative','Generate a story-ready planet with climate, culture and a conflict hook.',function(el){
var o=shell(el,'<div class="q-row"><button type="button" class="q-btn" data-gen="1">🪐 Generate planet</button></div>');
var starts=['Keth','Vora','Syl','Dra','Omi','Thal','Ner','Astra','Bel','Cor'],ends=['ara','ion','eth','os','une','ia','or','ax'];
function gen(){var name=pick(starts)+pick(ends),gravity=pick(['0.6g — tall, willowy natives','0.9g — near Earth-normal','1.3g — stocky, strong-boned people','1.8g — cities built low and wide']);
var climate=pick(['tidally locked: eternal dawn ring between fire and ice','monsoon world: cities on stilts','desert with underground seas','perpetual autumn, red forests','ocean world, floating island-cities','two suns, double shadows at noon']);
var culture=pick(['memory is currency; forgetting is bankruptcy','names are earned, never given','the dead are consulted via garden shrines','lying is physically impossible — politics is brutal','children are raised by the whole street','art is law: buildings must be beautiful']);
var hook=pick(['the planet\'s orbit is decaying','a signal repeats from the deep ocean','the oldest city just woke up','gravity flickers for one hour each year','the second moon is not a moon','every map is wrong in the same place']);
o.innerHTML='<b>'+name+'</b>\nGravity: '+gravity+'\nClimate: '+climate+'\nCulture: '+culture+'\nStory hook: '+hook+'\nDay length: '+ri(9,40)+' hours · Moons: '+ri(0,5)+' · Population: '+fmt(ri(1,900),0)+' million';}
gen();el.querySelector('[data-gen]').addEventListener('click',gen);});
add('e3-099','✨','Magic System Generator','Creative','A magic system with source, cost, limits and a story-breaking flaw.',function(el){
var o=shell(el,'<div class="q-row"><button type="button" class="q-btn" data-gen="1">✨ Generate magic system</button></div>');
function gen(){var source=pick(['borrowed from the dead, who collect later','drawn from your own memories','sung into existence — pitch matters','written: ink made from ground starlight','inherited through bloodlines, diluting each generation','stolen from storms and stored in bottles']);
var cost=pick(['each spell ages you a day','you forget something equal in weight','your shadow grows heavier','someone else feels the pain','it works only while you tell the truth','metal rusts around you afterwards']);
var limit=pick(['cannot affect anything you have named','fails in direct sunlight','only works on things you have touched','words must rhyme — improvisation is dangerous','one spell per person per day','cannot create, only transform']);
var flaw=pick(['the cost can be outsourced — and the rich do','a child discovered a loophole','the source is running out','using it attracts something hungry','the guild has been lying about the limit','it is getting stronger every year']);
o.innerHTML='<b>Source:</b> Magic is '+source+'.\n<b>Cost:</b> '+cost+'.\n<b>Hard limit:</b> It '+limit+'.\n<b>Story flaw:</b> '+flaw+'.\nSanderson check: can your reader predict solutions? Cost + limit make magic solve problems fairly.';}
gen();el.querySelector('[data-gen]').addEventListener('click',gen);});
add('e3-100','📐','Plot Beat Sheet Calculator','Creative','Page targets for 15 story beats at any novel or screenplay length.',function(el){ui(el,
fld('Total length (pages or minutes)','total',320)+sel('Format','fmt',[['novel','Novel (pages)'],['film','Screenplay (minutes)'],['short','Short story (pages)']],'novel'),
function(e){var total=v(e,'total');need(total);rng(total,5,2000,'Length');
var beats=[['Opening image',0],['Theme stated',0.05],['Setup complete',0.1],['Catalyst',0.12],['Debate',0.15],['Break into two',0.25],['B-story begins',0.27],['Fun and games',0.35],['Midpoint',0.5],['Bad guys close in',0.62],['All is lost',0.75],['Dark night of the soul',0.78],['Break into three',0.85],['Finale',0.9],['Final image',1]];
return beats.map(function(b){return b[0]+': <b>'+fmt(Math.max(1,Math.round(total*b[1])),0)+'</b> ('+fmt(b[1]*100,0)+'%)';}).join('<br>')+'<br>Save-the-Cat style percentages — signposts, not laws.';});});
add('e3-101','💬','Dialogue Subtext Helper','Creative','Turn flat dialogue into subtext: say one thing, mean another.',function(el){
act(el,txt('What the character actually means','mean','I am still angry you left')+sel('Situation','sit',[['kitchen','Making tea together'],['car','Driving somewhere'],['work','At work, others nearby'],['party','At a party']],'kitchen'),'Generate subtext lines',function(e,o){
var mean=s(e,'mean').trim(),sit=s(e,'sit');if(!mean)throw new Error('Enter the hidden meaning first.');
var lines={kitchen:['"You still take two sugars?" (I remember everything about you.)','"This mug was yours." (I kept it. I kept everything.)','"Careful, it\'s hot." (I am not talking about the tea.)'],
car:['"You missed the turn." (You always leave.)','"I can drive, if you\'re tired." (I don\'t trust you with this.)','"Nice song." (It was ours.)'],
work:['"Per my last email…" (You never listen.)','"Happy to help." (I am keeping score.)','"Let\'s circle back." (Never.)'],
party:['"Great party." (I only came to see you.)','"You look well." (You look happy without me.)','"I should find my coat." (Ask me to stay.)']}[sit];
o.innerHTML='Hidden meaning: "'+esc(mean)+'"\nTry instead:\n'+lines.map(esc).join('\n')+'\nRule: characters rarely say the true thing directly — they talk around it, and readers lean in.';},
function(e,o){o.textContent='Subtext = the gap between words and meaning.';});});
add('e3-102','🎵','Poetry Meter Counter','Creative','Syllables per line and stress pattern estimate for verse.',function(el){
act(el,area('Poem lines','poem','Shall I compare thee to a summer\'s day?\nThou art more lovely and more temperate',6),'Count meter',function(e,o){
var lines=s(e,'poem').split('\n').filter(function(l){return l.trim();});
if(!lines.length)throw new Error('Paste some lines.');
function syllables(word){word=word.toLowerCase().replace(/[^a-z]/g,'');if(!word)return 0;if(word.length<=3)return 1;
word=word.replace(/(?:[^laeiouy]e|ed|es)$/,'');var m=word.match(/[aeiouy]{1,2}/g);return m?m.length:1;}
var counts=lines.map(function(l){return l.split(/\s+/).reduce(function(a,w){return a+syllables(w);},0);});
var common=counts.slice().sort(function(a,b){return counts.filter(function(x){return x===b;}).length-counts.filter(function(x){return x===a;}).length;})[0];
o.innerHTML=lines.map(function(l,i){return (i+1)+'. <b>'+counts[i]+' syllables</b> — '+esc(l.trim());}).join('<br>')+
'<br>Most common line length: '+common+' syllables'+(common===10?' — iambic pentameter territory (sonnets, blank verse).':common===8?' — ballad/hymn meter.':common===5||common===7?' — haiku/tanka lengths.':'.')+' Syllable counting is approximate.';},
function(e,o){o.textContent='Counts vowel groups per word, adjusted for silent endings.';});});
add('e3-103','🅰️','Alliteration Sentence Generator','Creative','Alliterative sentences for tongue twisters, titles and poems.',function(el){
var bank={a:['amber','ancient','agile'],b:['brave','bouncing','brilliant'],c:['curious','crimson','clever'],d:['daring','dancing','drowsy'],f:['fearless','floating','frosty'],g:['gentle','golden','giggling'],h:['happy','humble','howling'],j:['jolly','jumping','jazzy'],k:['kind','keen','kicking'],l:['lazy','lucky','luminous'],m:['mighty','merry','moonlit'],p:['proud','playful','purple'],r:['rapid','roaring','rustic'],s:['silent','sparkling','stubborn'],t:['tiny','towering','tireless'],w:['wild','whispering','wobbly']};
var nouns={a:['aardvark','astronaut','apple'],b:['badger','balloon','baker'],c:['cat','captain','cactus'],d:['dragon','dancer','duck'],f:['fox','farmer','firefly'],g:['goat','gardener','ghost'],h:['hippo','hunter','harpist'],j:['jaguar','juggler','jellyfish'],k:['koala','knight','kite'],l:['lion','librarian','lemur'],m:['mouse','magician','mermaid'],p:['penguin','pirate','panda'],r:['rabbit','ranger','robot'],s:['snake','sailor','squirrel'],t:['tiger','teacher','turtle'],w:['wolf','wizard','whale']};
var verbs={a:['ate','admired','arranged'],b:['bounced','baked','balanced'],c:['chased','caught','carried'],d:['danced','dug','dreamed'],f:['followed','found','fed'],g:['gathered','greeted','guarded'],h:['hugged','hid','herded'],j:['juggled','jumped','joined'],k:['kicked','kept','kissed'],l:['lifted','loved','led'],m:['met','moved','marched'],p:['painted','pushed','planted'],r:['raced','rescued','rolled'],s:['sang','spotted','shared'],t:['tossed','tracked','taught'],w:['watched','waved','wrapped']};
var o=shell(el,'<div class="q-row">'+sel('Letter','letter',Object.keys(bank).map(function(k){return[k,k.toUpperCase()];}),'s')+'<button type="button" class="q-btn" data-gen="1">Generate</button></div>');
function gen(){var L=s(el,'letter');var sent=pick(bank[L])+' '+pick(nouns[L])+' '+pick(verbs[L])+' '+pick(bank[L])+' '+pick(nouns[L])+'s';
o.innerHTML='<b style="font-size:20px">'+esc(sent.charAt(0).toUpperCase()+sent.slice(1))+'.</b><br>Say it five times fast!';}
gen();el.querySelector('[data-gen]').addEventListener('click',gen);});
add('e3-104','🎨','Abstract Art Pattern Studio','Creative','Seeded generative art: arcs, bars and dots in harmonious palettes.',function(el){
var cv=canvas(el,420,320),seed=ri(1,99999);
function rng2(){seed=(seed*1103515245+12345)%2147483648;return seed/2147483648;}
var palettes=[['#264653','#2a9d8f','#e9c46a','#f4a261','#e76f51'],['#0f2027','#203a43','#2c5364','#f9d976','#f39f86'],['#355070','#6d597a','#b56576','#e56b6f','#eaac8b'],['#22223b','#4a4e69','#9a8c98','#c9ada7','#f2e9e4']];
function draw(){var pal=pick(palettes),ctx=cv.ctx;ctx.fillStyle=pal[0];ctx.fillRect(0,0,420,320);
for(var i=0;i<46;i++){ctx.fillStyle=pal[1+Math.floor(rng2()*4)];ctx.globalAlpha=0.55+rng2()*0.45;var kind=rng2(),x=rng2()*420,y=rng2()*320;
if(kind<0.4){ctx.beginPath();ctx.arc(x,y,8+rng2()*46,rng2()*6.28,rng2()*6.28+2);ctx.lineWidth=4+rng2()*10;ctx.strokeStyle=ctx.fillStyle;ctx.stroke();}
else if(kind<0.7){ctx.fillRect(x,y,20+rng2()*110,8+rng2()*26);}
else{ctx.beginPath();ctx.arc(x,y,4+rng2()*26,0,6.29);ctx.fill();}}
ctx.globalAlpha=1;cv.out.textContent='Seed '+seed+' — every piece is unique. Screenshot to keep it.';}
mkBtn(cv.row,'🎲 New artwork',function(){seed=ri(1,99999);draw();});
draw();});
add('e3-105','🌀','Spirograph Pattern Generator','Creative','Hypotrochoid curves — the classic spirograph maths, live on canvas.',function(el){
var o=shell(el,'<canvas width="380" height="340" style="max-width:100%;border-radius:12px;background:#101216"></canvas><div class="q-row">'+fld('Outer ring R','R',120)+fld('Inner gear r','r',45)+fld('Pen offset d','d',70)+'</div>');
var ctx=el.querySelector('canvas').getContext('2d');
function draw(){var R=clamp(v(el,'R')||120,40,160),r=clamp(v(el,'r')||45,5,150),d=clamp(v(el,'d')||70,0,160);
ctx.fillStyle='#101216';ctx.fillRect(0,0,380,340);ctx.lineWidth=1.6;
var hue=ri(0,360);ctx.strokeStyle='hsl('+hue+',85%,68%)';ctx.beginPath();
for(var t=0;t<=Math.PI*2*40;t+=0.02){var x=190+(R-r)*Math.cos(t)+d*Math.cos((R-r)/r*t),y=170+(R-r)*Math.sin(t)-d*Math.sin((R-r)/r*t);
if(t===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);}
ctx.stroke();o.textContent='R='+R+' r='+r+' d='+d+' — try R=120, r=35, d=90 for flowers; r close to R for tight stars.';}
el.addEventListener('input',draw);draw();});
add('e3-106','🧩','Truchet Tile Pattern Generator','Creative','Quarter-circle tiles that weave into endless flowing patterns.',function(el){
var cv=canvas(el,400,320);
function draw(){var ctx=cv.ctx,size=40;ctx.fillStyle='#14161a';ctx.fillRect(0,0,400,320);
var cols=['#8ab4f8','#f9ab78','#81c995','#f28b82'];
for(var y=0;y<8;y++)for(var x=0;x<10;x++){var rot=ri(0,3),cx=x*size,cy=y*size;ctx.save();ctx.translate(cx+size/2,cy+size/2);ctx.rotate(rot*Math.PI/2);
ctx.strokeStyle=cols[(x+y)%4];ctx.lineWidth=9;ctx.beginPath();ctx.arc(-size/2,-size/2,size/2,0,Math.PI/2);ctx.stroke();
ctx.beginPath();ctx.arc(size/2,size/2,size/2,Math.PI,Math.PI*1.5);ctx.stroke();ctx.restore();}
cv.out.textContent='Each tile is identical — randomness of rotation creates the flow. Regenerate for a new weave.';}
mkBtn(cv.row,'🔀 Regenerate',draw);draw();});
add('e3-107','🔷','Voronoi Art Generator','Creative','Stained-glass cells from scattered seed points, coloured by distance.',function(el){
var cv=canvas(el,400,300);
function draw(){var ctx=cv.ctx,pts=[];for(var i=0;i<26;i++)pts.push({x:Math.random()*400,y:Math.random()*300,h:ri(0,360)});
var img=ctx.createImageData(400,300);
for(var y=0;y<300;y++)for(var x=0;x<400;x++){var best=1e18,bi=0;pts.forEach(function(p,i){var d=(x-p.x)*(x-p.x)+(y-p.y)*(y-p.y);if(d<best){best=d;bi=i;}});
var idx=(y*400+x)*4,h=pts[bi].h,light=clamp(62-Math.sqrt(best)/3.2,26,62);
var c=hsl(h,65,light);img.data[idx]=c[0];img.data[idx+1]=c[1];img.data[idx+2]=c[2];img.data[idx+3]=255;}
ctx.putImageData(img,0,0);ctx.fillStyle='#fff';pts.forEach(function(p){ctx.beginPath();ctx.arc(p.x,p.y,2.4,0,6.29);ctx.fill();});
cv.out.textContent='Every pixel takes the colour of its nearest seed — nature uses this for giraffe spots and dragonfly wings.';}
function hsl(h,s2,l){s2/=100;l/=100;var k=function(n){return (n+h/30)%12;};var a=s2*Math.min(l,1-l);
var f=function(n){return l-a*Math.max(-1,Math.min(k(n)-3,Math.min(9-k(n),1)));};return[Math.round(f(0)*255),Math.round(f(8)*255),Math.round(f(4)*255)];}
mkBtn(cv.row,'🔷 New cells',draw);draw();});
add('e3-108','🌌','Constellation Inventor','Creative','Connect random stars into your own constellation with a myth.',function(el){
var cv=canvas(el,420,300);
function draw(){var ctx=cv.ctx;ctx.fillStyle='#070b1a';ctx.fillRect(0,0,420,300);
for(var i=0;i<130;i++){ctx.fillStyle='rgba(255,255,255,'+(0.25+Math.random()*0.75)+')';ctx.beginPath();ctx.arc(Math.random()*420,Math.random()*300,Math.random()*1.4+0.3,0,6.29);ctx.fill();}
var n=ri(5,8),stars=[],x=60,y=150;
for(var j=0;j<n;j++){stars.push([x,y]);x+=ri(28,62);y=clamp(y+ri(-70,70),36,264);}
ctx.strokeStyle='rgba(138,180,248,0.85)';ctx.lineWidth=1.6;ctx.beginPath();
stars.forEach(function(p,i){if(i===0)ctx.moveTo(p[0],p[1]);else ctx.lineTo(p[0],p[1]);});ctx.stroke();
stars.forEach(function(p){ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(p[0],p[1],3.4,0,6.29);ctx.fill();
ctx.fillStyle='rgba(255,213,79,0.35)';ctx.beginPath();ctx.arc(p[0],p[1],8,0,6.29);ctx.fill();});
var name=pick(['The Lantern Keeper','The Wandering Fox','The Broken Crown','The River Serpent','The Night Baker','The Lost Compass','The Singing Whale']);
var myth=pick(['placed in the sky for guiding travellers home','banished there for stealing the moon\'s reflection','a hero\'s tool, hung up after the last battle','forever chasing the winter sun','watching over sailors who sing at night']);
cv.out.innerHTML='<b>'+name+'</b> — '+n+' stars, '+myth+'. Visible best in '+pick(['winter','spring','summer','autumn'])+'.';}
mkBtn(cv.row,'✨ New constellation',draw);draw();});
add('e3-109','💥','Comic Strip Panel Planner','Creative','Plan a 4-panel comic: setup, escalation, twist, punchline.',function(el){
act(el,txt('Character','char','A cat')+txt('Goal','goal','steal the fish')+txt('Obstacle','obs','a very alert dog')+sel('Tone','tone',[['silly','Silly'],['dry','Dry / deadpan'],['wholesome','Wholesome'],['chaotic','Chaotic']],'silly'),'Plan panels',function(e,o){
var c=s(e,'char')||'Hero',goal=s(e,'goal'),obs=s(e,'obs'),tone=s(e,'tone');
var punch={silly:'The plan works — but backwards, and everyone is wearing hats.',dry:'"Well," says '+c+'. "That happened."',wholesome:'They share the prize instead. '+obs+' becomes a friend.',chaotic:'Everything explodes into confetti. Nobody knows why. Roll credits.'}[tone];
o.innerHTML='<b>Panel 1 — Setup:</b> '+esc(c)+' spots the prize: to '+esc(goal)+'. Caption: "Today is the day."\n<b>Panel 2 — Plan:</b> '+esc(c)+' prepares an overcomplicated scheme. Visual gag: blueprints, disguise, dramatic music.\n<b>Panel 3 — Twist:</b> '+esc(obs)+' appears at the worst moment. Beat of silence.\n<b>Panel 4 — Punchline:</b> '+esc(punch)+'\nTip: panel 3 silence makes panel 4 land. Keep dialogue under 15 words per panel.';},
function(e,o){o.textContent='Four panels, one joke. Fill the fields.';});});
add('e3-110','📚','Book Title Generator','Creative','Title formulas by genre, with subtitle ideas.',function(el){
var o=shell(el,'<div class="q-row">'+sel('Genre','genre',[['fantasy','Fantasy'],['scifi','Sci-fi'],['mystery','Mystery'],['romance','Romance'],['self','Self-help'],['memoir','Memoir']],'fantasy')+'<button type="button" class="q-btn" data-gen="1">Generate titles</button></div>');
var parts={fantasy:{a:['The Ashen','The Ninth','The Hollow','The Ember','The Thorn'],b:['Crown','Kingdom','Prophecy','Blade','Throne'],sub:['A Novel of the Shattered Realm','Book One of the Ember Cycle']},
scifi:{a:['The Last','The Silent','The Orbital','The Glass','The Signal'],b:['Terraformers','Archive','Meridian','Drift','Protocol'],sub:['A Novel','First Contact Was a Mistake']},
mystery:{a:['The Vanishing','The Widow\'s','The Glass','The Final','The Quiet'],b:['Alibi','Guest','Confession','Photograph','Room'],sub:['A Detective Novel','Everyone Is Lying']},
romance:{a:['Love in','Letters from','One Summer in','The Bookshop on','Meet Me at'],b:['Lisbon','Willow Lane','the Night Market','Harbor Street','Midnight'],sub:['A Novel','Second Chances, First Kisses']},
self:{a:['The 1%','Atomic','Deep','Tiny','Radical'],b:['Habits','Focus','Calm','Momentum','Clarity'],sub:['Small Changes, Remarkable Results','A Practical Guide']},
memoir:{a:['Becoming','Notes from','The Year of','Finding','After'],b:['Myself','the Edge','Yes','Home','the Storm'],sub:['A Memoir','Essays on Starting Over']}};
function gen(){var p=parts[s(el,'genre')],titles=[];
for(var i=0;i<5;i++)titles.push(pick(p.a)+' '+pick(p.b));
o.innerHTML=titles.map(function(t){return '📖 <b>'+esc(t)+'</b>';}).join('\n')+'\nSubtitle idea: '+esc(pick(p.sub));}
gen();el.querySelector('[data-gen]').addEventListener('click',gen);});
add('e3-111','💿','Album Cover Art Generator','Creative','Procedural album covers: shapes, palette and band typography.',function(el){
var cv=canvas(el,360,360);
function draw(){var ctx=cv.ctx,pal=pick([['#111','#f4d35e','#ee964b','#f95738'],['#0d1b2a','#e0e1dd','#778da9','#415a77'],['#22223b','#f2e9e4','#c9ada7','#9a8c98'],['#073b4c','#ffd166','#06d6a0','#ef476f']]);
ctx.fillStyle=pal[0];ctx.fillRect(0,0,360,360);
var style=ri(0,2);
if(style===0){for(var i=0;i<7;i++){ctx.fillStyle=pal[1+i%3];ctx.beginPath();ctx.arc(180,165,140-i*18,0,6.29);ctx.globalAlpha=0.85;ctx.fill();}ctx.globalAlpha=1;}
else if(style===1){for(var j=0;j<9;j++){ctx.fillStyle=pal[1+j%3];ctx.fillRect(0,j*40,360,20);}}
else{for(var k=0;k<26;k++){ctx.fillStyle=pal[1+k%3];ctx.save();ctx.translate(Math.random()*360,Math.random()*300);ctx.rotate(Math.random()*3);ctx.fillRect(-34,-8,68,16);ctx.restore();}}
var band=pick(['VELVET STATIC','THE MIDNIGHT CARTOGRAPHERS','GLASS ANIMALS CLUB','NEON HARVEST','PAPER MOONS','THE QUIET ENGINE']);
var album=pick(['Songs for a Dying Star','Low Light','Cartography of Us','Static Bloom','Halfway to Morning','The Long Exposure']);
ctx.fillStyle=pal[1];ctx.font='bold 25px sans-serif';ctx.textAlign='center';ctx.fillText(band,180,322);
ctx.font='italic 18px serif';ctx.fillText(album,180,346);
cv.out.innerHTML='<b>'+band+'</b> — <i>'+album+'</i>. Regenerate for a new cover.';}
mkBtn(cv.row,'🎲 New cover',draw);draw();});
add('e3-112','🧱','Mosaic Pattern Maker','Creative','Roman-style mosaic medallions from concentric patterned rings.',function(el){
var cv=canvas(el,380,340);
function draw(){var ctx=cv.ctx;ctx.fillStyle='#1a1a1e';ctx.fillRect(0,0,380,340);
var pal=pick([['#c1443c','#e9c46a','#2a9d8f','#f4f1de'],['#264653','#e76f51','#f4a261','#e9c46a'],['#5f0f40','#9a031e','#fb8b24','#e36414']]);
var cx=190,cy=170;
for(var ring=6;ring>=1;ring--){var radius=ring*25,tiles=ring*8;
for(var i=0;i<tiles;i++){var ang=i/tiles*Math.PI*2+(ring%2)*0.2;
ctx.save();ctx.translate(cx+Math.cos(ang)*radius,cy+Math.sin(ang)*radius);ctx.rotate(ang+Math.PI/2);
ctx.fillStyle=pal[(i+ring)%4];ctx.fillRect(-9,-9,18,18);ctx.restore();}}
ctx.fillStyle=pal[1];ctx.beginPath();ctx.arc(cx,cy,17,0,6.29);ctx.fill();
ctx.fillStyle='#1a1a1e';ctx.font='bold 17px serif';ctx.textAlign='center';ctx.fillText('✦',cx,cy+6);
cv.out.textContent='Tesserae laid in rings, grout lines showing — just like a Roman floor. Regenerate for new colours.';}
mkBtn(cv.row,'🧱 New mosaic',draw);draw();});

/* ===== LIFE 113-130 ===== */
add('e3-113','🛋️','Furniture Doorway Fit Checker','Life','Will that sofa fit through the door and around the corner?',function(el){ui(el,
fld('Furniture length (cm)','l',210)+fld('Furniture depth (cm)','d',95)+fld('Furniture height (cm)','h',85)+fld('Doorway width (cm)','dw',80)+fld('Doorway height (cm)','dh',200),
function(e){var l=v(e,'l'),d=v(e,'d'),h=v(e,'h'),dw=v(e,'dw'),dh=v(e,'dh');need(l,d,h,dw,dh);
var diag=Math.hypot(d,h),straight=d<=dw&&h<=dh,tilted=diag<=dh&&Math.min(d,h)<=dw;
var verdict=straight?'🟢 Fits straight through.':tilted?'🟡 Fits tilted on its side (diagonal '+fmt(diag,0)+' cm vs door height '+fmt(dh,0)+' cm).':'🔴 Will not fit this doorway — remove legs/doors, or choose another route.';
return verdict+'<br>Smallest face: '+fmt(Math.min(d,h),0)+' × '+fmt(Math.max(d,h),0)+' cm vs doorway '+fmt(dw,0)+' × '+fmt(dh,0)+' cm.<br>Length '+fmt(l,0)+' cm matters at hallway corners — pivot space needed is roughly the diagonal of length × depth ('+fmt(Math.hypot(l,d),0)+' cm). Measure twice, carry once.';});});
add('e3-114','📚','Bookshelf Sag Estimator','Life','How much a shelf will bow under books, and the span that stays flat.',function(el){ui(el,
fld('Shelf span (cm)','span',90)+fld('Shelf thickness (cm)','thick',2)+fld('Shelf depth (cm)','depth',25)+fld('Load on shelf (kg)','load',25)+sel('Material','mat',[['pine','Pine / softwood'],['oak','Oak / hardwood'],['mdf','MDF'],['ply','Plywood']],'pine'),
function(e){var span=v(e,'span')/100,thick=v(e,'thick')/100,depth=v(e,'depth')/100,load=v(e,'load'),mat=s(e,'mat');need(span,thick,depth,load);
var E={pine:9e9,oak:12e9,mdf:3.5e9,ply:10e9}[mat];var I=depth*Math.pow(thick,3)/12;
var sag=5*load*9.81*Math.pow(span,4)/(384*E*I)*1000; /* mm, uniform load approx */
var verdict=sag<2?'🟢 Stays flat.':sag<5?'🟡 Slight bow over time.':'🔴 Visible sag — add a centre support or thicker shelf.';
return 'Estimated sag: <b>'+fmt(sag,1)+' mm</b> — '+verdict+'<br>Sag grows with span⁴: halving the span cuts sag 16×. Books weigh about 20–25 kg per metre of shelf. Doubling thickness cuts sag 8×.';});});
add('e3-115','🪵','Firewood Cord Calculator','Life','Stack volume, cords and how long your woodpile will heat the house.',function(el){ui(el,
fld('Stack length (m)','l',3.6)+fld('Stack height (m)','h',1.2)+fld('Log length (m)','d',0.4)+fld('Wood burned per week (kg)','burn',60),
function(e){var l=v(e,'l'),h=v(e,'h'),d=v(e,'d'),burn=v(e,'burn');need(l,h,d,burn);
var vol=l*h*d,cords=vol/3.62,kg=vol*420,weeks=kg/Math.max(burn,1);
return 'Stack volume: <b>'+fmt(vol,2)+' m³</b> = <b>'+fmt(cords,2)+' cords</b> (1 cord = 3.62 m³ stacked).<br>Weight ≈ '+fmt(kg,0)+' kg seasoned hardwood → about <b>'+fmt(weeks,1)+' weeks</b> of fires at '+fmt(burn,0)+' kg/week.<br>Season split wood 6–12 months; burn below 20% moisture for heat, not smoke.';});});
add('e3-116','🌧️','Rain Barrel Harvest Planner','Life','Litres you can harvest from your roof and the tank size you need.',function(el){ui(el,
fld('Roof area draining to barrel (m²)','roof',60)+fld('Annual rainfall (mm)','rain',800)+fld('Garden watering need (L/week)','need',120)+fld('Dry spell to cover (weeks)','dry',4),
function(e){var roof=v(e,'roof'),rain=v(e,'rain'),needL=v(e,'need'),dry=v(e,'dry');need(roof,rain,needL,dry);
var yearly=roof*rain*0.85,tank=needL*dry;
return 'Harvest potential: <b>'+fmt(yearly,0)+' litres/year</b> (85% runoff efficiency).<br>Tank to cover a '+fmt(dry,0)+'-week dry spell: <b>'+fmt(tank,0)+' litres</b>.<br>One 10 mm shower on this roof yields '+fmt(roof*10*0.85,0)+' L — a standard 200 L barrel fills fast. Fit a first-flush diverter and mesh lid against mosquitoes.';});});
add('e3-117','♻️','Compost Green Brown Mixer','Life','Balance nitrogen greens and carbon browns for a hot, fast compost pile.',function(el){ui(el,
fld('Greens available (kg: grass, scraps)','g',10)+fld('Browns available (kg: leaves, cardboard)','b',10)+fld('Pile volume (litres)','vol',300),
function(e){var g=v(e,'g'),b=v(e,'b'),vol=v(e,'vol');need(g,b,vol);
var ratio=b>0?g/b:99,verdict=ratio>1.4?'Too green — slimy and smelly. Add '+(fmt(g/0.7-b,1))+' kg more browns.':ratio<0.4?'Too brown — slow and dry. Add '+fmt(b*0.7-g,1)+' kg more greens.':'🟢 In the sweet zone.';
return 'Green:brown ratio <b>'+fmt(ratio,2)+' : 1</b> by weight (target ≈ 1 : 1.5–2 by volume, roughly 0.7:1 by weight).<br>'+verdict+'<br>A '+fmt(vol,0)+' L pile '+(vol>=250?'can heat up properly (55–65°C).':'is small — insulation or a bigger pile helps it heat.')+' Turn weekly; finished in 2–4 months when hot.';});});
add('e3-118','🐠','Aquarium Stocking Planner','Life','Tank volume, safe fish load and heater/filter sizing.',function(el){ui(el,
fld('Tank length (cm)','l',80)+fld('Tank width (cm)','w',35)+fld('Tank height (cm)','h',40)+fld('Total adult fish length (cm)','fish',60),
function(e){var l=v(e,'l'),w=v(e,'w'),h=v(e,'h'),fish=v(e,'fish');need(l,w,h,fish);
var litres=l*w*h/1000*0.9,capacity=litres*1.0,loadPct=fish/capacity*100;
var heater=Math.round(litres*1.2/10)*10,filter=litres*5;
return 'Usable volume ≈ <b>'+fmt(litres,0)+' litres</b> ('+fmt(litres*0.264,1)+' US gal).<br>Classic rule ≈ 1 cm adult fish per litre → capacity ~'+fmt(capacity,0)+' cm; your '+fmt(fish,0)+' cm is <b>'+fmt(loadPct,0)+'% stocked</b> '+(loadPct>100?'🔴 overstocked.':loadPct>80?'🟡 near full — weekly water changes essential.':'🟢 comfortable.')+'<br>Heater ≈ '+heater+' W · Filter flow ≈ '+fmt(filter,0)+' L/h (5× volume). Rules bend for messy fish like goldfish — they need far more.';});});
add('e3-119','🐶','Dog Portion Planner','Life','Daily calories and grams of food by weight, age and activity.',function(el){ui(el,
fld('Dog weight (kg)','w',18)+sel('Life stage / activity','stage',[['puppy','Puppy (growing)'],['neutered','Adult neutered'],['active','Adult active / working'],['senior','Senior / weight loss']],'neutered')+fld('Food energy (kcal per 100 g)','kcal',350),
function(e){var w=v(e,'w'),stage=s(e,'stage'),kcal=v(e,'kcal');need(w,kcal);rng(w,0.5,120,'Weight');
var rer=70*Math.pow(w,0.75),factor={puppy:2.5,neutered:1.6,active:2.2,senior:1.2}[stage];
var mer=rer*factor,grams=mer/(kcal/100);
return 'Resting energy: '+fmt(rer,0)+' kcal/day → daily need ≈ <b>'+fmt(mer,0)+' kcal</b>.<br>Food amount: <b>'+fmt(grams,0)+' g/day</b> at '+fmt(kcal,0)+' kcal/100 g, split into '+(stage==='puppy'?'3–4':'2')+' meals.<br>Treats should stay under 10% of calories ('+fmt(mer*0.1,0)+' kcal). Adjust ±10% if ribs get hard/easy to feel. Vet advice beats any calculator.';});});
add('e3-120','🪴','Houseplant Light Checker','Life','Light level at your plant spot and which plants will thrive there.',function(el){ui(el,
sel('Window direction','dir',[['south','South-facing'],['east','East-facing'],['west','West-facing'],['north','North-facing']],'east')+fld('Distance from window (m)','dist',1.5)+sel('Obstructions','obs',[['none','None'],['sheer','Sheer curtain'],['building','Building/tree shade']],'none'),
function(e){var dir=s(e,'dir'),dist=v(e,'dist'),obs=s(e,'obs');need(dist);rng(dist,0,15,'Distance');
var base={south:100,east:70,west:70,north:35}[dir],factor=Math.pow(0.55,dist)*(obs==='sheer'?0.6:obs==='building'?0.45:1);
var score=Math.round(base*factor);
var level=score>=55?'Bright direct/indirect':score>=28?'Bright indirect':score>=13?'Medium light':'Low light';
var plants=score>=55?'Cacti, succulents, olive, citrus, fiddle-leaf fig':score>=28?'Monstera, pothos, philodendron, peace lily, most herbs':score>=13?'Snake plant, ZZ plant, spider plant, calathea':'ZZ plant, snake plant, pothos (slow), cast-iron plant';
return 'Light score: <b>'+score+'/100 — '+level+'</b> (northern hemisphere).<br>Happy here: '+plants+'.<br>Light halves roughly every metre from the window — moving a plant 1 m closer beats any grow-light gadget.';});});
add('e3-121','🚿','Shower Cost and Water Saver','Life','Water, energy and money per shower — and savings from shorter ones.',function(el){ui(el,
fld('Shower minutes','mins',9)+fld('Flow rate (L/min)','flow',9)+fld('Water + sewer $/1000 L','waterCost',4)+fld('Energy price $/kWh','energy',0.28)+fld('Showers per week (household)','perWeek',14),
function(e){var mins=v(e,'mins'),flow=v(e,'flow'),wc=v(e,'waterCost'),energy=v(e,'energy'),perWeek=v(e,'perWeek');need(mins,flow,wc,energy,perWeek);
var litres=mins*flow,kwh=litres*35*4.186/3600,cost=litres/1000*wc+kwh*energy;
var yearly=cost*perWeek*52,savedPerMin=(flow/1000*wc+flow*35*4.186/3600*energy)*perWeek*52;
return 'One shower: <b>'+fmt(litres,0)+' litres, '+fmt(kwh,2)+' kWh, '+money(cost)+'</b>.<br>Household yearly: <b>'+money(yearly)+'</b> and '+fmt(litres*perWeek*52/1000,1)+' m³ of water.<br>Cutting 1 minute off every shower saves <b>'+money(savedPerMin)+'/year</b>. A 7 L/min head vs 12 L/min saves about 40%.';});});
add('e3-122','🧽','Stain Removal Guide Finder','Life','First-aid for stains by type and fabric — what to do in minute one.',function(el){ui(el,
sel('Stain','stain',[['wine','Red wine'],['coffee','Coffee / tea'],['oil','Oil / grease'],['blood','Blood'],['ink','Ink'],['grass','Grass'],['chocolate','Chocolate'],['sweat','Sweat yellowing']],'wine')+
sel('Fabric','fabric',[['cotton','Cotton / linen'],['delicate','Wool / silk'],['synthetic','Synthetic'],['carpet','Carpet / upholstery']],'cotton'),
function(e){var stain=s(e,'stain'),fabric=s(e,'fabric');
var guides={wine:'Blot (never rub), cover with salt or baking soda 10 min, rinse cold from the back, wash with oxygen bleach.',
coffee:'Rinse cold, dab with diluted white vinegar, wash warm. Old stains: oxygen bleach soak.',
oil:'Cover with cornstarch/talc 30 min to draw oil out, brush off, dish soap on the spot, wash warm.',
blood:'COLD water only — heat sets it. Soak in cold salt water, hydrogen peroxide on whites, wash cold.',
ink:'Dab with rubbing alcohol on a cloth underneath; milk soak also works. Do not rub — it spreads.',
grass:'Rub with white vinegar or alcohol, then oxygen bleach wash. Enzyme detergent helps.',
chocolate:'Scrape solids, rinse cold from back, dish soap, wash warm.',
sweat:'Soak in warm water + baking soda paste or white vinegar 30 min, wash warm. Sunlight bleaches whites.'};
var caution=fabric==='delicate'?'⚠️ Delicate fabric: skip hot water, bleach and rubbing alcohol; test hidden area first, consider dry cleaner.':fabric==='carpet'?'⚠️ Carpet: blot upward, minimal liquid, work from outside in.':fabric==='synthetic'?'Synthetics hold oil stains — pre-treat longer, avoid high dryer heat until stain is gone.':'Cotton is forgiving — oxygen bleach and warm washes are fine.';
return '<b>Do this:</b> '+guides[stain]+'<br>'+caution+'<br>Golden rule: treat fast, blot never rub, check before tumble-drying (heat sets stains permanently).';});});
add('e3-123','🧵','Sewing Fabric Yardage Estimator','Life','Fabric needed for garments and home projects with shrinkage allowance.',function(el){ui(el,
sel('Project','proj',[['shirt','Shirt / top'],['dress','Dress'],['trousers','Trousers'],['skirt','Skirt'],['curtains','Curtain pair'],['quilt','Quilt top (single)']],'dress')+sel('Fabric width','width',[['115','115 cm (45 in)'],['150','150 cm (60 in)']],'150')+sel('Pattern matching','match',[['plain','Plain fabric'],['stripe','Stripes / checks (+15%)'],['large','Large print (+25%)']],'plain'),
function(e){var proj=s(e,'proj'),width=+s(e,'width'),match=s(e,'match');
var base={shirt:[2.2,1.7],dress:[3.2,2.4],trousers:[2.4,1.8],skirt:[1.8,1.4],curtains:[5.5,4.2],quilt:[4.5,3.4]}[proj][width===115?0:1];
var extra=match==='stripe'?1.15:match==='large'?1.25:1,total=base*extra*1.05;
return 'Buy <b>'+fmt(total,2)+' metres</b> ('+fmt(total*1.094,2)+' yards) of '+width+' cm fabric.<br>Includes pattern-matching and 5% shrinkage allowance. Pre-wash natural fibres before cutting. When in doubt, an extra 0.3 m saves a second trip and dye-lot mismatch.';});});
add('e3-124','🧶','Knitting Gauge and Yarn Calculator','Life','Stitches, rows and yarn balls from your gauge swatch.',function(el){ui(el,
fld('Gauge: stitches per 10 cm','sts',22)+fld('Gauge: rows per 10 cm','rows',30)+fld('Finished width (cm)','w',50)+fld('Finished length (cm)','l',60)+fld('Yarn ball length (m)','ball',120),
function(e){var sts=v(e,'sts'),rows=v(e,'rows'),w=v(e,'w'),l=v(e,'l'),ball=v(e,'ball');need(sts,rows,w,l,ball);
var castOn=Math.round(sts*w/10),rowCount=Math.round(rows*l/10);
var metres=(castOn*rowCount)*(2.8/(sts/10))/100; /* approx yarn per stitch */
var balls=Math.ceil(metres/ball*1.1);
return 'Cast on <b>'+castOn+' stitches</b>, work <b>'+rowCount+' rows</b> for '+fmt(w,0)+'×'+fmt(l,0)+' cm.<br>Yarn estimate ≈ <b>'+fmt(metres,0)+' m</b> → buy <b>'+balls+' balls</b> of '+fmt(ball,0)+' m (includes 10% spare, same dye lot!).<br>Always swatch: 1 stitch per 10 cm off-gauge changes width by ~5%.';});});
add('e3-125','🕯️','Candle Making Wax Calculator','Life','Wax, fragrance load and wick size for container candles.',function(el){ui(el,
fld('Jar volume (ml)','ml',250)+fld('Number of candles','n',6)+fld('Fragrance load %','load',8)+fld('Jar diameter (cm)','dia',8),
function(e){var ml=v(e,'ml'),n=v(e,'n'),load=v(e,'load'),dia=v(e,'dia');need(ml,n,load,dia);rng(load,0,15,'Fragrance load');
var waxPerJar=ml*0.86*0.9,fragPerJar=waxPerJar*load/100;
var wick=dia<6?'small (e.g. CD-6 / ECO 4)':dia<8?'medium (CD-10 / ECO 8)':dia<10?'large (CD-16 / ECO 12) or double-wick':'double or triple wick';
return 'Per candle: <b>'+fmt(waxPerJar,0)+' g wax + '+fmt(fragPerJar,1)+' g fragrance</b>.<br>Batch of '+fmt(n,0)+': <b>'+fmt(waxPerJar*n,0)+' g wax, '+fmt(fragPerJar*n,0)+' g fragrance</b>.<br>Wick for '+fmt(dia,1)+' cm jar: '+wick+'.<br>Add fragrance at ~85°C (soy) / 80°C, pour at 60–65°C, cure 1–2 weeks before burning for best scent throw.';});});
add('e3-126','🧼','Soap Making Lye Calculator','Life','Sodium hydroxide and water for cold-process soap by oil blend.',function(el){ui(el,
fld('Olive oil (g)','olive',400)+fld('Coconut oil (g)','coconut',250)+fld('Palm oil / shea butter (g)','palm',250)+fld('Castor oil (g)','castor',50)+fld('Superfat %','sf',5),
function(e){var olive=v(e,'olive'),coconut=v(e,'coconut'),palm=v(e,'palm'),castor=v(e,'castor'),sf=v(e,'sf');need(olive,coconut,palm,castor,sf);rng(sf,0,15,'Superfat');
var oils=olive+coconut+palm+castor;if(oils<=0)throw new Error('Enter some oils.');
var naoh=(olive*0.135+coconut*0.183+palm*0.141+castor*0.128)*(1-sf/100);
var water=naoh*2.2;
return 'Total oils: '+fmt(oils,0)+' g<br><b>NaOH (lye): '+fmt(naoh,1)+' g</b> at '+fmt(sf,0)+'% superfat<br><b>Water: '+fmt(water,0)+' g</b> (2.2:1 water:lye)<br>⚠️ Always add lye to water (never reverse), wear goggles/gloves, ventilate. Cure bars 4–6 weeks. SAP values: olive .135, coconut .183, palm .141, castor .128. Double-check with a dedicated lye calculator before making.';});});
add('e3-127','🏆','Board Game Night Scorekeeper','Life','Track rounds and totals for up to 6 players — saved between visits.',function(el){
var state=lsGet('scorekeeper',{names:['Ana','Ben','Cleo'],scores:[[10,15],[20,5],[12,18]]});
function save(){lsSet('scorekeeper',state);}
function draw(){var h='<div class="q-row"><input class="q-in" name="names" type="text" value="'+esc(state.names.join(', '))+'" style="min-width:240px"><button type="button" class="q-btn" data-names="1">Set players</button><button type="button" class="q-btn" data-add="1">+ Round</button><button type="button" class="q-btn" data-clear="1">Clear scores</button></div>';
h+='<div class="q-out">';
state.scores.forEach(function(round,r){h+='Round '+(r+1)+': '+state.names.map(function(n,i){return esc(n)+' <input class="q-in" data-score="'+r+','+i+'" type="number" value="'+(round[i]||0)+'" style="width:64px;padding:5px">';}).join(' · ')+'\n';});
var totals=state.names.map(function(n,i){return{name:n,total:state.scores.reduce(function(a,r){return a+(+r[i]||0);},0)};});
var sorted=totals.slice().sort(function(a,b){return b.total-a.total;});
h+='\n🏆 Standings: '+sorted.map(function(t,i){return (i+1)+'. '+esc(t.name)+' '+t.total;}).join(' · ')+'</div>';
el.innerHTML=h;
el.querySelector('[data-names]').addEventListener('click',function(){var names=s(el,'names').split(',').map(function(x){return x.trim();}).filter(Boolean).slice(0,6);
if(names.length){state.names=names;state.scores=state.scores.map(function(r){return names.map(function(_,i){return r[i]||0;});});save();draw();}});
el.querySelector('[data-add]').addEventListener('click',function(){state.scores.push(state.names.map(function(){return 0;}));save();draw();});
el.querySelector('[data-clear]').addEventListener('click',function(){state.scores=[state.names.map(function(){return 0;})];save();draw();});
el.querySelectorAll('[data-score]').forEach(function(inp){inp.addEventListener('change',function(){var p=inp.getAttribute('data-score').split(',');state.scores[+p[0]][+p[1]]=parseFloat(inp.value)||0;save();draw();});});}
draw();});
add('e3-128','🧊','Party Drink Ice Planner','Life','Ice for drinks, chilling and food safety — bags to buy.',function(el){ui(el,
fld('Guests','n',25)+fld('Party hours','h',5)+sel('Weather','wx',[['mild','Mild'],['hot','Hot day'],['heat','Heatwave']],'hot')+fld('Ice bag size (kg)','bag',2),
function(e){var n=v(e,'n'),h=v(e,'h'),wx=s(e,'wx'),bag=v(e,'bag');need(n,h,bag);
var perGuestHour=wx==='heat'?0.28:wx==='hot'?0.2:0.13;
var drinkIce=n*h*perGuestHour,chillIce=n*0.25,total=drinkIce+chillIce;
return 'Drink ice: '+fmt(drinkIce,1)+' kg + chilling bottles/food: '+fmt(chillIce,1)+' kg = <b>'+fmt(total,1)+' kg total</b>.<br>Buy <b>'+Math.ceil(total/bag)+' bags</b> of '+fmt(bag,1)+' kg.<br>Rule of thumb: 0.5 kg per guest for a short party, 1 kg+ for a long hot one. Keep a separate bag for drinks vs food chilling.';});});
add('e3-129','🎁','Gift Wrapping Paper Calculator','Life','Paper and ribbon needed for any box, with pattern-matching allowance.',function(el){ui(el,
fld('Box length (cm)','l',30)+fld('Box width (cm)','w',22)+fld('Box height (cm)','h',12)+fld('Gifts to wrap','n',3),
function(e){var l=v(e,'l'),w=v(e,'w'),h=v(e,'h'),n=v(e,'n');need(l,w,h,n);
var paperL=2*(w+h)+6,paperW=l+2*h+4,area=paperL*paperW/10000,ribbon=2*(l+w)+2*h+40;
return 'Per gift: cut paper <b>'+fmt(paperL,0)+' × '+fmt(paperW,0)+' cm</b> ('+fmt(area,2)+' m²), ribbon ≈ <b>'+fmt(ribbon,0)+' cm</b> including bow.<br>For '+fmt(n,0)+' gifts: '+fmt(area*n*1.1,2)+' m² paper (with 10% waste) and '+fmt(ribbon*n/100,1)+' m ribbon.<br>A standard 70×200 cm roll wraps about '+fmt(1.4/area,0)+' gifts this size.';});});
add('e3-130','📦','Storage Unit Size Estimator','Life','Which storage unit fits your stuff, from rooms to cubic metres.',function(el){ui(el,
fld('Rooms of furniture','rooms',2)+fld('Boxes','boxes',25)+sel('Big items','big',[['none','None'],['sofa','Sofa + mattress'],['piano','Piano / large appliances'],['car','Motorbike / car']],'sofa'),
function(e){var rooms=v(e,'rooms'),boxes=v(e,'boxes'),big=s(e,'big');need(rooms,boxes);
var vol=rooms*6+boxes*0.12+{none:0,sofa:3,piano:5,car:12}[big];
var units=[[3,'3 m² (small locker)'],[5,'5 m² (1-bed flat)'],[7.5,'7.5 m² (2-bed flat)'],[10,'10 m² (small house)'],[15,'15 m² (house + garage items)'],[20,'20 m²+ (large house)']];
var fit=units.filter(function(u){return u[0]*2.4>=vol;})[0]||units[units.length-1];
return 'Estimated volume: <b>'+fmt(vol,1)+' m³</b>.<br>Recommended unit: <b>'+fit[1]+'</b> (stacked ~2.4 m high).<br>Packing dense and dismantling furniture can drop you a size — storage is priced by floor area, so stack high and leave a walkway only if you visit often.';});});
})();
