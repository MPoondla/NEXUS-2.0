(function(){var F=window.NexusQuantumFeatures=window.NexusQuantumFeatures||[];function add(id,icon,name,cat,desc,mount){F.push({id:id,icon:icon,name:name,cat:cat,desc:desc,mount:mount,v2:1});}
function esc(s){return String(s==null?'':s).replace(/[&<>\"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','\"':'&quot;',"'":'&#39;'}[c];});}
function fmt(n,d){if(!isFinite(n))return '—';return Number(n).toLocaleString('en-US',{minimumFractionDigits:d==null?0:d,maximumFractionDigits:d==null?2:d});}
function rad(d){return d*Math.PI/180;}
function havKm(a,b,c,d){var R=6371.0088,p1=rad(a),p2=rad(c),dp=rad(c-a),dl=rad(d-b),h=Math.sin(dp/2)*Math.sin(dp/2)+Math.cos(p1)*Math.cos(p2)*Math.sin(dl/2)*Math.sin(dl/2);return 2*R*Math.asin(Math.min(1,Math.sqrt(h)));}
function bearing(a,b,c,d){var p1=rad(a),p2=rad(c),dl=rad(d-b),y=Math.sin(dl)*Math.cos(p2),x=Math.cos(p1)*Math.sin(p2)-Math.sin(p1)*Math.cos(p2)*Math.cos(dl);return (Math.atan2(y,x)*180/Math.PI+360)%360;}
function compass(deg){var pts=['N','NNE','NE','ENE','E','ESE','SE','SSE','S','SSW','SW','WSW','W','WNW','NW','NNW'];return pts[Math.round(deg/22.5)%16];}
function midpoint(a,b,c,d){var p1=rad(a),p2=rad(c),l1=rad(b),dl=rad(d-b),bx=Math.cos(p2)*Math.cos(dl),by=Math.cos(p2)*Math.sin(dl),p3=Math.atan2(Math.sin(p1)+Math.sin(p2),Math.sqrt((Math.cos(p1)+bx)*(Math.cos(p1)+bx)+by*by)),l3=l1+Math.atan2(by,Math.cos(p1)+bx);var lon=((l3*180/Math.PI+540)%360)-180;return [p3*180/Math.PI,lon];}
function offStr(o){var s=o<0?'−':'+',a=Math.abs(o),h=Math.floor(a),m=Math.round((a-h)*60);if(m===60){h++;m=0;}return 'UTC'+s+h+(m?':'+(m<10?'0':'')+m:'');}
function clock(totalMin){var day=Math.floor(totalMin/1440),t=((totalMin%1440)+1440)%1440,h=Math.floor(t/60),m=Math.floor(t%60);return {text:(h<10?'0':'')+h+':'+(m<10?'0':'')+m,day:day};}
function durText(hours){if(!isFinite(hours)||hours<0)return '—';var mins=Math.round(hours*60),h=Math.floor(mins/60),m=mins%60;return h+' h '+(m<10?'0':'')+m+' min';}
function dayNote(day){return day===0?'same calendar day':(day>0?'+'+day+' day'+(day>1?'s':'')+' (next-day arrival)':day+' day'+(day<-1?'s':'')+' (previous calendar day)');}
/* [city, country, lat, lon, standard UTC offset hours, main airport code]
   Coordinates are approximate city-centre values. Offsets are standard-time
   offsets; daylight saving can shift local time by 1 hour where it applies. */
var CITIES=[
['London','United Kingdom',51.5074,-0.1278,0,'LHR'],['Paris','France',48.8566,2.3522,1,'CDG'],
['Berlin','Germany',52.5200,13.4050,1,'BER'],['Madrid','Spain',40.4168,-3.7038,1,'MAD'],
['Rome','Italy',41.9028,12.4964,1,'FCO'],['Amsterdam','Netherlands',52.3676,4.9041,1,'AMS'],
['Brussels','Belgium',50.8503,4.3517,1,'BRU'],['Vienna','Austria',48.2082,16.3738,1,'VIE'],
['Prague','Czechia',50.0755,14.4378,1,'PRG'],['Warsaw','Poland',52.2297,21.0122,1,'WAW'],
['Budapest','Hungary',47.4979,19.0402,1,'BUD'],['Stockholm','Sweden',59.3293,18.0686,1,'ARN'],
['Oslo','Norway',59.9139,10.7522,1,'OSL'],['Copenhagen','Denmark',55.6761,12.5683,1,'CPH'],
['Helsinki','Finland',60.1699,24.9384,2,'HEL'],['Dublin','Ireland',53.3498,-6.2603,0,'DUB'],
['Lisbon','Portugal',38.7223,-9.1393,0,'LIS'],['Athens','Greece',37.9838,23.7275,2,'ATH'],
['Istanbul','Türkiye',41.0082,28.9784,3,'IST'],['Moscow','Russia',55.7558,37.6173,3,'SVO'],
['Kyiv','Ukraine',50.4501,30.5234,2,'KBP'],['Reykjavik','Iceland',64.1466,-21.9426,0,'KEF'],
['Zurich','Switzerland',47.3769,8.5417,1,'ZRH'],['Barcelona','Spain',41.3874,2.1686,1,'BCN'],
['New York','United States',40.7128,-74.0060,-5,'JFK'],['Los Angeles','United States',34.0522,-118.2437,-8,'LAX'],
['Chicago','United States',41.8781,-87.6298,-6,'ORD'],['Houston','United States',29.7604,-95.3698,-6,'IAH'],
['Miami','United States',25.7617,-80.1918,-5,'MIA'],['San Francisco','United States',37.7749,-122.4194,-8,'SFO'],
['Seattle','United States',47.6062,-122.3321,-8,'SEA'],['Denver','United States',39.7392,-104.9903,-7,'DEN'],
['Atlanta','United States',33.7490,-84.3880,-5,'ATL'],['Boston','United States',42.3601,-71.0589,-5,'BOS'],
['Toronto','Canada',43.6532,-79.3832,-5,'YYZ'],['Vancouver','Canada',49.2827,-123.1207,-8,'YVR'],
['Montreal','Canada',45.5017,-73.5673,-5,'YUL'],['Mexico City','Mexico',19.4326,-99.1332,-6,'MEX'],
['Sao Paulo','Brazil',-23.5505,-46.6333,-3,'GRU'],['Rio de Janeiro','Brazil',-22.9068,-43.1729,-3,'GIG'],
['Buenos Aires','Argentina',-34.6037,-58.3816,-3,'EZE'],['Santiago','Chile',-33.4489,-70.6693,-4,'SCL'],
['Lima','Peru',-12.0464,-77.0428,-5,'LIM'],['Bogota','Colombia',4.7110,-74.0721,-5,'BOG'],
['Cairo','Egypt',30.0444,31.2357,2,'CAI'],['Lagos','Nigeria',6.5244,3.3792,1,'LOS'],
['Nairobi','Kenya',-1.2921,36.8219,3,'NBO'],['Johannesburg','South Africa',-26.2041,28.0473,2,'JNB'],
['Cape Town','South Africa',-33.9249,18.4241,2,'CPT'],['Casablanca','Morocco',33.5731,-7.5898,1,'CMN'],
['Dubai','United Arab Emirates',25.2048,55.2708,4,'DXB'],['Doha','Qatar',25.2854,51.5310,3,'DOH'],
['Riyadh','Saudi Arabia',24.7136,46.6753,3,'RUH'],['Tel Aviv','Israel',32.0853,34.7818,2,'TLV'],
['Tehran','Iran',35.6892,51.3890,3.5,'IKA'],['Mumbai','India',19.0760,72.8777,5.5,'BOM'],
['Delhi','India',28.6139,77.2090,5.5,'DEL'],['Bengaluru','India',12.9716,77.5946,5.5,'BLR'],
['Karachi','Pakistan',24.8608,67.0011,5,'KHI'],['Dhaka','Bangladesh',23.8103,90.4125,6,'DAC'],
['Bangkok','Thailand',13.7563,100.5018,7,'BKK'],['Singapore','Singapore',1.3521,103.8198,8,'SIN'],
['Kuala Lumpur','Malaysia',3.1390,101.6869,8,'KUL'],['Jakarta','Indonesia',-6.2088,106.8456,7,'CGK'],
['Manila','Philippines',14.5995,120.9842,8,'MNL'],['Hong Kong','China',22.3193,114.1694,8,'HKG'],
['Shanghai','China',31.2304,121.4737,8,'PVG'],['Beijing','China',39.9042,116.4074,8,'PEK'],
['Seoul','South Korea',37.5665,126.9780,9,'ICN'],['Tokyo','Japan',35.6762,139.6503,9,'HND'],
['Osaka','Japan',34.6937,135.5023,9,'KIX'],['Taipei','Taiwan',25.0330,121.5654,8,'TPE'],
['Hanoi','Vietnam',21.0278,105.8342,7,'HAN'],['Sydney','Australia',-33.8688,151.2093,10,'SYD'],
['Melbourne','Australia',-37.8136,144.9631,10,'MEL'],['Perth','Australia',-31.9505,115.8605,8,'PER'],
['Brisbane','Australia',-27.4698,153.0251,10,'BNE'],['Auckland','New Zealand',-36.8485,174.7633,12,'AKL'],
['Honolulu','United States',21.3099,-157.8581,-10,'HNL'],['Anchorage','United States',61.2181,-149.9003,-9,'ANC']
];
function header(a,b){
 return '<div style="line-height:1.6;margin-bottom:8px"><b>'+esc(a[0])+'</b> ('+esc(a[1])+', '+esc(a[5])+') '+esc(fmt(a[2],4))+'°, '+esc(fmt(a[3],4))+'° · '+esc(offStr(a[4]))+
 ' &nbsp;↔&nbsp; <b>'+esc(b[0])+'</b> ('+esc(b[1])+', '+esc(b[5])+') '+esc(fmt(b[2],4))+'°, '+esc(fmt(b[3],4))+'° · '+esc(offStr(b[4]))+
 '<br><span style="opacity:.8">Coordinates are approximate city centres. UTC offsets are standard time — daylight saving may shift local time by 1 hour where it applies.</span></div>';
}
function field(label,value,step){return '<span style="flex:1 1 130px"><label class="q-label">'+esc(label)+'</label><input class="q-in" type="number" step="'+esc(step||'any')+'" value="'+esc(value)+'"></span>';}
function mountFor(type,a,b){
 return function(el){
  var inputsHtml='';
  if(type===0){
   inputsHtml=field(a[0]+' latitude',a[2])+field(a[0]+' longitude',a[3])+field(b[0]+' latitude',b[2])+field(b[0]+' longitude',b[3]);
  }else if(type===1){
   inputsHtml=field('Departure hour in '+a[0]+' (0–23)',9,'1')+field('Departure minute',0,'1')+field('Cruise speed (km/h)',850,'10')+field('Taxi / climb allowance (min)',45,'5');
  }else if(type===2){
   inputsHtml=field('Hour in '+a[0]+' (0–23)',9,'1')+field('Minute',0,'1')+field(a[0]+' UTC offset (h)',a[4],'0.5')+field(b[0]+' UTC offset (h)',b[4],'0.5');
  }else{
   inputsHtml=field('Travellers',2,'1')+field('Nights in '+b[0],3,'1')+field('Daily budget per person',120,'5')+field('CO₂ factor (kg / passenger-km)',0.115,'0.005')+field('Cruise speed (km/h)',850,'10');
  }
  el.innerHTML=header(a,b)+
   '<div class="q-row" style="flex-wrap:wrap;gap:8px;align-items:end">'+inputsHtml+
   '<button type="button" class="q-btn">Calculate</button></div>'+
   '<div class="q-out" style="margin-top:10px;line-height:1.7"></div>';
  var ins=Array.prototype.slice.call(el.querySelectorAll('.q-in'));
  var out=el.querySelector('.q-out');
  var btn=el.querySelector('.q-btn');
  function vals(){return ins.map(function(i){return parseFloat(i.value);});}
  function run(){
   var v=vals(),i;
   for(i=0;i<v.length;i++){if(!isFinite(v[i])){out.textContent='Enter a number in every field.';return;}}
   var km,html='';
   if(type===0){
    if(Math.abs(v[0])>90||Math.abs(v[2])>90||Math.abs(v[1])>180||Math.abs(v[3])>180){out.textContent='Latitude must be −90 to 90 and longitude −180 to 180.';return;}
    km=havKm(v[0],v[1],v[2],v[3]);
    var brg=bearing(v[0],v[1],v[2],v[3]),mid=midpoint(v[0],v[1],v[2],v[3]);
    html='Great-circle distance <b>'+esc(a[0])+' ↔ '+esc(b[0])+': '+esc(fmt(km,1))+' km</b> ('+esc(fmt(km*0.621371,1))+' miles · '+esc(fmt(km/1.852,1))+' nautical miles)<br>'+
     'Initial bearing from '+esc(a[0])+': <b>'+esc(fmt(brg,1))+'° ('+esc(compass(brg))+')</b> · reverse bearing '+esc(fmt(bearing(v[2],v[3],v[0],v[1]),1))+'°<br>'+
     'Midpoint: '+esc(fmt(mid[0],4))+'°, '+esc(fmt(mid[1],4))+'° · Standard-time difference: '+esc(fmt(Math.abs(b[4]-a[4]),1))+' h ('+esc(b[0])+' is '+(b[4]===a[4]?'on the same offset as':(b[4]>a[4]?'ahead of':'behind'))+' '+esc(a[0])+(b[4]===a[4]?'':' by '+esc(fmt(Math.abs(b[4]-a[4]),1))+' h')+'; DST may shift by 1 h).<br>'+
     'At 850 km/h cruise that is about '+esc(durText(km/850))+' of flying, before taxi, climb, winds and routing.';
   }else if(type===1){
    if(v[0]<0||v[0]>23||v[1]<0||v[1]>59||v[2]<=0||v[3]<0){out.textContent='Use hour 0–23, minute 0–59, a positive speed and a non-negative allowance.';return;}
    km=havKm(a[2],a[3],b[2],b[3]);
    var flyH=km/v[2],totalH=flyH+v[3]/60;
    var depMin=v[0]*60+v[1],arr=clock(depMin+totalH*60+(b[4]-a[4])*60);
    html='Route '+esc(a[5])+' → '+esc(b[5])+' ('+esc(a[0])+' → '+esc(b[0])+'): <b>'+esc(fmt(km,1))+' km</b> great-circle ('+esc(fmt(km*0.621371,1))+' miles)<br>'+
     'Estimated airborne time at '+esc(fmt(v[2],0))+' km/h: <b>'+esc(durText(flyH))+'</b> · with '+esc(fmt(v[3],0))+' min allowance: <b>'+esc(durText(totalH))+'</b> gate-to-gate estimate<br>'+
     'Depart '+esc(clock(depMin).text)+' '+esc(a[0])+' time → arrive about <b>'+esc(arr.text)+' '+esc(b[0])+' time</b>, '+esc(dayNote(arr.day))+'.<br>'+
     'Estimate only: real schedules add routing, winds, holding and airport time. Standard offsets used ('+esc(offStr(a[4]))+' → '+esc(offStr(b[4]))+'); DST may shift arrival clock time by 1 h.';
   }else if(type===2){
    if(v[0]<0||v[0]>23||v[1]<0||v[1]>59||Math.abs(v[2])>14||Math.abs(v[3])>14){out.textContent='Use hour 0–23, minute 0–59 and UTC offsets between −14 and +14.';return;}
    var diff=v[3]-v[2],res=clock(v[0]*60+v[1]+diff*60),back=clock(v[0]*60+v[1]-diff*60);
    html='When it is <b>'+esc(clock(v[0]*60+v[1]).text)+' in '+esc(a[0])+'</b> ('+esc(offStr(v[2]))+'), it is <b>'+esc(res.text)+' in '+esc(b[0])+'</b> ('+esc(offStr(v[3]))+'), '+esc(dayNote(res.day))+'.<br>'+
     esc(b[0])+' is '+(diff===0?'<b>on the same standard offset</b> as':('<b>'+esc(fmt(Math.abs(diff),1))+' h '+(diff>0?'ahead of':'behind')+'</b>'))+' '+esc(a[0])+'.<br>'+
     'Reverse check: '+esc(clock(v[0]*60+v[1]).text)+' in '+esc(b[0])+' is '+esc(back.text)+' in '+esc(a[0])+', '+esc(dayNote(back.day))+'.<br>'+
     'Offsets are editable for daylight saving — DST may shift the real difference by 1 h in either city.';
   }else{
    if(v[0]<1||v[1]<0||v[2]<0||v[3]<0||v[4]<=0){out.textContent='Use at least 1 traveller, non-negative nights/budget/CO₂ factor and a positive speed.';return;}
    km=havKm(a[2],a[3],b[2],b[3]);
    var oneWayCO2=km*v[3],ground=v[0]*v[1]*v[2];
    html='Trip '+esc(a[0])+' → '+esc(b[0])+' ('+esc(a[5])+' → '+esc(b[5])+'): <b>'+esc(fmt(km,1))+' km</b> each way · '+esc(fmt(km*2,1))+' km return<br>'+
     'Flying time at '+esc(fmt(v[4],0))+' km/h: about <b>'+esc(durText(km/v[4]))+'</b> each way (before taxi/climb and connections) · initial bearing '+esc(fmt(bearing(a[2],a[3],b[2],b[3]),1))+'° ('+esc(compass(bearing(a[2],a[3],b[2],b[3])))+')<br>'+
     'CO₂ estimate: '+esc(fmt(oneWayCO2,1))+' kg per traveller one way · <b>'+esc(fmt(oneWayCO2*2*v[0]/1000,3))+' tonnes</b> return for '+esc(fmt(v[0],0))+' traveller(s) at '+esc(fmt(v[3],3))+' kg/passenger-km (edit the factor to match your source).<br>'+
     'Ground budget: '+esc(fmt(v[0],0))+' × '+esc(fmt(v[1],0))+' nights × '+esc(fmt(v[2],2))+' = <b>'+esc(fmt(ground,2))+'</b> in your chosen currency (flights not included).<br>'+
     'Standard-time difference on arrival: '+esc(fmt(Math.abs(b[4]-a[4]),1))+' h; DST may shift local clocks by 1 h.';
   }
   out.innerHTML=html;
  }
  ins.forEach(function(i){if(i.addEventListener)i.addEventListener('input',run);});
  if(btn&&btn.addEventListener)btn.addEventListener('click',run);
  run();
 };
}
/* All unordered city pairs, deterministically shuffled (seeded LCG) so the
   pack covers a spread of regions; consecutive slices give each tool type
   its own distinct pairs. 80 cities => 3,160 pairs, sliced to exactly 1,800. */
var pairs=[],i,j;
for(i=0;i<CITIES.length;i++)for(j=i+1;j<CITIES.length;j++)pairs.push([i,j]);
var seed=20261228;
function rnd(){seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;}
for(i=pairs.length-1;i>0;i--){j=Math.floor(rnd()*(i+1));var t=pairs[i];pairs[i]=pairs[j];pairs[j]=t;}
var PLAN=[
 {type:0,count:700,icon:'🌍',cat:'World Pairs · Distance',
  name:function(a,b){return a[0]+' ↔ '+b[0]+' Distance Calculator';},
  desc:function(a,b){return 'Great-circle distance, bearing and midpoint between '+a[0]+' ('+a[1]+') and '+b[0]+' ('+b[1]+') from editable coordinates (haversine).';}},
 {type:1,count:500,icon:'✈️',cat:'World Pairs · Flight Time',
  name:function(a,b){return a[0]+' to '+b[0]+' Flight Time Estimator';},
  desc:function(a,b){return 'Estimate '+a[5]+' → '+b[5]+' flight duration and local arrival time from distance, cruise speed and standard UTC offsets (DST may shift by 1 h).';}},
 {type:2,count:400,icon:'🕐',cat:'World Pairs · Time Difference',
  name:function(a,b){return a[0]+' vs '+b[0]+' Time Difference';},
  desc:function(a,b){return 'Convert a local time between '+a[0]+' ('+offStr(a[4])+') and '+b[0]+' ('+offStr(b[4])+') with editable offsets for daylight saving.';}},
 {type:3,count:200,icon:'🧳',cat:'World Pairs · Trip Planner',
  name:function(a,b){return a[0]+' → '+b[0]+' Trip Route Planner';},
  desc:function(a,b){return 'Plan '+a[0]+' to '+b[0]+': distance, flying time, CO₂ estimate and ground budget from your traveller, nights and daily-budget inputs.';}}
];
var cursor=0,n=0;
PLAN.forEach(function(plan){
 for(var k=0;k<plan.count;k++){
  var p=pairs[cursor++],a=CITIES[p[0]],b=CITIES[p[1]];
  if((plan.type===1||plan.type===3)&&k%2===1){var tmp=a;a=b;b=tmp;}
  n++;
  add('s1-'+('0000'+n).slice(-4),plan.icon,plan.name(a,b),plan.cat,plan.desc(a,b),mountFor(plan.type,a,b));
 }
});
})();
