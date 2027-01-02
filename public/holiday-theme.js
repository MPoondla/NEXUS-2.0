"use strict";
/* Nexus silent holiday theme — NO cursor trail, sparkles or click bursts.
   Auto-detects the holiday/season/date, applies matching accent colors and
   theme-color with no picker or prompt, and flips at midnight / tab return.
   The homepage doodle itself lives in clean-home.js (gold 26→27 at New Year,
   pumpkin at Halloween, tree at Christmas, heart at Valentine's, fireworks
   July 4, etc.); this file keeps AI/Messages on the same silent theme.
   Preview any date with ?doodle=YYYY-MM-DD. */
(function () {
  function easterSunday(y){var a=y%19,b=Math.floor(y/100),c=y%100,d=Math.floor(b/4),e=b%4,f=Math.floor((b+8)/25),g=Math.floor((b-f+1)/3),h=(19*a+b-d-g+15)%30,i=Math.floor(c/4),k=c%4,l=(32+2*e+2*i-h-k)%7,m=Math.floor((a+11*h+22*l)/451),mo=Math.floor((h+l-7*m+114)/31),da=((h+l-7*m+114)%31)+1;return new Date(y,mo-1,da);}
  function nthWeekday(y,mo,wd,n){var d=new Date(y,mo,1),off=(wd-d.getDay()+7)%7;return new Date(y,mo,1+off+(n-1)*7);}
  function lastWeekday(y,mo,wd){var d=new Date(y,mo+1,0);return new Date(y,mo,d.getDate()-((d.getDay()-wd+7)%7));}
  function sameDay(a,b){return a.getFullYear()===b.getFullYear()&&a.getMonth()===b.getMonth()&&a.getDate()===b.getDate();}
  function daysBetween(a,b){return Math.round((new Date(b.getFullYear(),b.getMonth(),b.getDate())-new Date(a.getFullYear(),a.getMonth(),a.getDate()))/864e5);}

  /* Same ids/windows as clean-home.js doodleForDate(). */
  function holidayIdForDate(now){
    var y=now.getFullYear(),mo=now.getMonth(),da=now.getDate(),md=(mo+1)*100+da;
    if(md>=1226||md<=107)return "new-year";
    if(md>=1201&&md<=1225)return "christmas";
    if(md>=1025&&md<=1031)return "halloween";
    if(md>=207&&md<=214)return "valentine";
    if(Math.abs(daysBetween(easterSunday(y),now))<=2)return "easter";
    var thanks=nthWeekday(y,10,4,4);
    if(daysBetween(now,thanks)>=0&&daysBetween(now,thanks)<=3)return "thanksgiving";
    if(sameDay(now,nthWeekday(y,4,0,2)))return "mothers-day";
    if(sameDay(now,nthWeekday(y,5,0,3)))return "fathers-day";
    if(sameDay(now,lastWeekday(y,4,1)))return "memorial-day";
    if(sameDay(now,nthWeekday(y,8,1,1)))return "labor-day";
    if(md>=701&&md<=704)return "july-4";
    if(md===619)return "juneteenth";
    if(md>=315&&md<=317)return "st-patricks";
    if(md===422)return "earth-day";
    if(md===314)return "pi-day";
    if(md===401)return "april-fools";
    if(md===504)return "may-4th";
    var season=(mo>=2&&mo<=4)?"spring":(mo>=5&&mo<=7)?"summer":(mo>=8&&mo<=10)?"autumn":"winter";
    var daily=["space","ocean","music","markets","ai","nature","books","sports",
      "movies","food","travel","science","weather","art"];
    var dayOfYear=Math.floor((now-new Date(y,0,0))/864e5);
    return season+"-"+daily[dayOfYear%daily.length];
  }
  var COLORS={
    "new-year":["#d99a16","#8a5a00"],"christmas":["#178a4c","#c62828"],
    "halloween":["#e65100","#4a148c"],"valentine":["#e91e63","#ad1457"],
    "easter":["#6d5df6","#ec407a"],"thanksgiving":["#b25f16","#7a3b06"],
    "mothers-day":["#ec407a","#8e24aa"],"fathers-day":["#1565c0","#37474f"],
    "memorial-day":["#283593","#c62828"],"labor-day":["#455a64","#1565c0"],
    "july-4":["#283593","#c62828"],"juneteenth":["#1b7a43","#c62828"],
    "st-patricks":["#178a4c","#0b5d2e"],"earth-day":["#178a4c","#1565c0"],
    "pi-day":["#6a1b9a","#1565c0"],"april-fools":["#fb8c00","#6a1b9a"],
    "may-4th":["#263238","#f9a825"],
    spring:["#ec407a","#0e9594"],summer:["#fb8c00","#039be5"],
    autumn:["#e65100","#8d5a2b"],winter:["#039be5","#5e35b1"]
  };
  function themeForDate(now){
    var id=null,a=null,b=null;
    if(typeof window!=="undefined"&&typeof window.NexusDoodleForDate==="function"){
      try{var d=window.NexusDoodleForDate(now);if(d){id=d.id;a=d.a;b=d.b;}}catch(e){}
    }
    if(!id)id=holidayIdForDate(now);
    if(!a){var c=COLORS[id]||COLORS[String(id).split("-")[0]]||COLORS.winter;a=c[0];b=c[1];}
    return {id:id,a:a,b:b};
  }
  if(typeof window!=="undefined"){
    window.NexusHolidayThemeForDate=themeForDate;
    window.NexusHolidayIdForDate=holidayIdForDate;
  }
  function previewDate(){
    var m=/[?&]doodle=(\d{4})-(\d{2})-(\d{2})/.exec(location.search||"");
    return m?new Date(+m[1],+m[2]-1,+m[3]):null;
  }
  var theme=themeForDate(previewDate()||new Date());
  function apply(){
    if(!document.body)return;
    document.body.dataset.holidayTheme=theme.id;
    delete document.body.dataset.cursorTheme;
    document.body.style.setProperty("--holiday-a",theme.a);
    document.body.style.setProperty("--holiday-b",theme.b);
    if(document.documentElement){
      document.documentElement.style.setProperty("--holiday-a",theme.a);
      document.documentElement.style.setProperty("--holiday-b",theme.b);
    }
    var meta=document.querySelector&&document.querySelector('meta[name="theme-color"]');
    if(meta)meta.setAttribute("content",theme.a);
    if(document.head&&!document.getElementById("nxHolidayThemeStyle")){
      var st=document.createElement("style");st.id="nxHolidayThemeStyle";
      st.textContent="body::before{content:\"\";position:fixed;top:0;left:0;right:0;height:3px;"+
        "z-index:9997;pointer-events:none;background:linear-gradient(90deg,var(--holiday-a),var(--holiday-b))}"+
        "::selection{background:color-mix(in srgb,var(--holiday-a) 30%,transparent)}";
      document.head.appendChild(st);
    }
  }
  function refresh(){
    var next=themeForDate(previewDate()||new Date());
    if(next.id!==theme.id)theme=next;
    apply();
  }
  refresh();
  setInterval(refresh,60000);
  document.addEventListener("visibilitychange",function(){
    if(!document.hidden)refresh();
  });
})();
