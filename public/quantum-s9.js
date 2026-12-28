/* Nexus Quantum S9 — Years & Days Explorer (1000 entries: 700 years 1327-2026 + 300 days).
   Calendar facts are computed live (proleptic Gregorian calendar); milestone and
   observance text is curated. External links open in a new window. */
(function(){
"use strict";
var F=window.NexusQuantumFeatures=window.NexusQuantumFeatures||[];
function add(id,icon,name,cat,desc,mount){F.push({id:id,icon:icon,name:name,cat:cat,desc:desc,mount:mount,v2:1});}
function esc(s){return String(s==null?"":s).replace(/[&<>"']/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c];});}
var WD=["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"];
var MON=["January","February","March","April","May","June","July","August","September","October","November","December"];
var MLEN=[31,28,31,30,31,30,31,31,30,31,30,31];
var ANIMALS=["Rat","Ox","Tiger","Rabbit","Dragon","Snake","Horse","Goat","Monkey","Rooster","Dog","Pig"];
var MILESTONES={"1337": "The Hundred Years' War between England and France begins.", "1346": "English longbowmen defeat the French at the Battle of Crécy.", "1347": "The Black Death reaches Europe, beginning a devastating pandemic.", "1356": "The Golden Bull fixes the election of the Holy Roman Emperor by seven electors.", "1368": "The Ming dynasty is founded in China.", "1381": "The Peasants' Revolt erupts in England.", "1399": "Henry IV takes the English throne from Richard II.", "1405": "Zheng He sets sail on the first of his great treasure voyages.", "1415": "Henry V wins the Battle of Agincourt in France.", "1429": "Joan of Arc lifts the siege of Orléans.", "1431": "Joan of Arc is executed at Rouen.", "1440": "Johannes Gutenberg develops movable-type printing in Mainz (around this year).", "1453": "Constantinople falls to the Ottoman Empire.", "1455": "The Gutenberg Bible, the first major book printed with movable type, is completed.", "1485": "Henry VII wins the Battle of Bosworth Field, ending the Wars of the Roses.", "1488": "Bartolomeu Dias rounds the Cape of Good Hope.", "1492": "Christopher Columbus reaches the Americas.", "1494": "The Treaty of Tordesillas divides the New World between Spain and Portugal.", "1498": "Vasco da Gama reaches India by sea.", "1500": "Pedro Álvares Cabral lands in Brazil.", "1509": "Henry VIII becomes King of England.", "1513": "Vasco Núñez de Balboa sights the Pacific Ocean from Panama.", "1517": "Martin Luther posts his Ninety-five Theses, sparking the Reformation.", "1519": "Ferdinand Magellan's expedition sets sail to circumnavigate the globe.", "1521": "Tenochtitlan falls to Hernán Cortés and his allies.", "1526": "Babur wins the First Battle of Panipat, founding the Mughal Empire.", "1533": "Francisco Pizarro executes the Inca emperor Atahualpa.", "1534": "The Act of Supremacy makes Henry VIII head of the Church of England.", "1543": "Copernicus publishes his heliocentric model of the universe.", "1545": "The Council of Trent opens, launching the Counter-Reformation.", "1558": "Elizabeth I becomes Queen of England.", "1564": "William Shakespeare is born in Stratford-upon-Avon.", "1571": "The Holy League defeats the Ottoman fleet at Lepanto.", "1582": "The Gregorian calendar is introduced by Pope Gregory XIII.", "1588": "England defeats the Spanish Armada.", "1600": "The English East India Company is founded; Tokugawa Ieyasu wins at Sekigahara.", "1603": "James VI of Scotland becomes James I of England; the Tokugawa shogunate begins.", "1607": "Jamestown, the first permanent English settlement in America, is founded.", "1609": "Galileo builds his first telescope and turns it to the sky.", "1616": "William Shakespeare dies.", "1618": "The Thirty Years' War begins in Europe.", "1620": "The Mayflower lands at Plymouth in North America.", "1633": "Galileo is tried by the Roman Inquisition.", "1642": "The English Civil War begins.", "1644": "The Qing dynasty takes Beijing and rules China.", "1648": "The Peace of Westphalia ends the Thirty Years' War.", "1649": "Charles I of England is executed.", "1653": "The Taj Mahal is completed in Agra (around this year).", "1665": "The Great Plague ravages London.", "1666": "The Great Fire of London destroys much of the city.", "1683": "Vienna is relieved from the Ottoman siege.", "1687": "Isaac Newton publishes the Principia Mathematica.", "1688": "The Glorious Revolution brings William and Mary to the English throne.", "1692": "The Salem witch trials take place in Massachusetts.", "1707": "The Acts of Union create the Kingdom of Great Britain.", "1714": "George I becomes the first Hanoverian King of Great Britain.", "1732": "George Washington is born in Virginia.", "1755": "A massive earthquake devastates Lisbon, Portugal.", "1756": "The Seven Years' War begins.", "1763": "The Seven Years' War ends with the Treaty of Paris.", "1768": "Captain James Cook sets sail on his first voyage of exploration.", "1769": "James Watt patents his improved steam engine.", "1773": "The Boston Tea Party protests British taxation.", "1775": "The American Revolutionary War begins at Lexington and Concord.", "1776": "The United States declares independence on July 4.", "1781": "The British surrender at Yorktown; William Herschel discovers Uranus.", "1783": "The Treaty of Paris ends the American Revolutionary War.", "1787": "The United States Constitution is drafted in Philadelphia.", "1789": "The French Revolution begins; George Washington becomes the first US President.", "1791": "The Haitian Revolution begins in Saint-Domingue.", "1793": "Louis XVI of France is executed.", "1796": "Edward Jenner pioneers smallpox vaccination.", "1799": "Napoleon Bonaparte seizes power in France in the Coup of 18 Brumaire.", "1801": "Great Britain and Ireland unite as the United Kingdom.", "1803": "The United States buys Louisiana from France.", "1804": "Napoleon crowns himself Emperor; Haiti declares independence.", "1805": "Nelson wins the Battle of Trafalgar and dies in the victory.", "1807": "Britain abolishes the slave trade.", "1812": "Napoleon invades Russia; the War of 1812 begins in North America.", "1815": "Napoleon is defeated at Waterloo.", "1819": "Singapore is founded as a British trading post.", "1821": "The Greek War of Independence begins.", "1825": "The Stockton and Darlington Railway, the first public steam railway, opens.", "1830": "The July Revolution overthrows Charles X of France.", "1831": "Michael Faraday discovers electromagnetic induction; Darwin sails on the Beagle.", "1832": "Britain's Reform Act expands the right to vote.", "1833": "Britain passes the Slavery Abolition Act.", "1837": "Victoria becomes Queen of the United Kingdom.", "1839": "The First Opium War begins between Britain and China.", "1840": "The Treaty of Waitangi is signed in New Zealand.", "1842": "The Treaty of Nanking ends the First Opium War and cedes Hong Kong to Britain.", "1844": "Samuel Morse sends the first long-distance telegraph message.", "1845": "The Great Famine begins in Ireland.", "1848": "Revolutions sweep Europe; the Seneca Falls Convention meets in New York.", "1851": "The Great Exhibition opens in London's Crystal Palace.", "1853": "Commodore Perry's fleet arrives in Japan, opening it to trade.", "1854": "The Crimean War begins.", "1857": "The Indian Rebellion erupts against British rule.", "1859": "Charles Darwin publishes On the Origin of Species.", "1860": "Abraham Lincoln is elected President of the United States.", "1861": "The American Civil War begins; Italy is unified under Victor Emmanuel II.", "1863": "The Emancipation Proclamation takes effect; the Battle of Gettysburg is fought.", "1865": "The American Civil War ends; Abraham Lincoln is assassinated.", "1867": "Canada becomes a self-governing dominion; the US purchases Alaska.", "1869": "The Suez Canal opens and America's transcontinental railroad is completed.", "1870": "The Franco-Prussian War begins.", "1871": "The German Empire is proclaimed at Versailles.", "1876": "Alexander Graham Bell patents the telephone.", "1879": "Thomas Edison demonstrates a practical incandescent light bulb.", "1883": "The Krakatoa eruption devastates the Sunda Strait.", "1884": "The Berlin Conference partitions Africa among European powers.", "1885": "Karl Benz builds the first practical automobile.", "1889": "The Eiffel Tower opens in Paris.", "1890": "The Wounded Knee massacre takes place in South Dakota.", "1893": "New Zealand becomes the first country to grant women the vote.", "1895": "Wilhelm Röntgen discovers X-rays; the Lumière brothers show the first films.", "1896": "The first modern Olympic Games are held in Athens.", "1898": "The Spanish-American War is fought.", "1900": "The Boxer Rebellion erupts in China; Max Planck introduces quantum theory.", "1901": "Queen Victoria dies; Australia becomes a federation.", "1902": "The Second Boer War ends in South Africa.", "1903": "The Wright brothers make the first powered airplane flight.", "1904": "The Russo-Japanese War begins.", "1905": "Einstein publishes special relativity; revolution shakes Russia.", "1906": "A great earthquake and fire devastate San Francisco.", "1908": "Ford introduces the Model T automobile.", "1910": "The Mexican Revolution begins.", "1911": "Roald Amundsen reaches the South Pole; revolution overthrows China's Qing dynasty.", "1912": "The RMS Titanic sinks on its maiden voyage.", "1914": "World War I begins; the Panama Canal opens.", "1915": "The Gallipoli campaign is fought and the Lusitania is sunk.", "1917": "The Russian Revolution topples the Tsar; the United States enters World War I.", "1918": "World War I ends; the influenza pandemic sweeps the world.", "1919": "The Treaty of Versailles is signed.", "1920": "The League of Nations is founded; US women win the vote with the 19th Amendment.", "1922": "Tutankhamun's tomb is discovered; the Soviet Union is formed.", "1923": "The Great Kantō earthquake devastates Tokyo and Yokohama.", "1924": "Vladimir Lenin dies.", "1927": "Charles Lindbergh flies solo across the Atlantic.", "1928": "Alexander Fleming discovers penicillin.", "1929": "The Wall Street Crash begins the Great Depression.", "1930": "Mahatma Gandhi leads the Salt March in India.", "1933": "Adolf Hitler becomes Chancellor of Germany.", "1934": "The Long March begins in China.", "1936": "The Spanish Civil War begins; the Berlin Olympics are held.", "1937": "The airship Hindenburg is destroyed by fire.", "1938": "The Munich Agreement hands the Sudetenland to Germany.", "1939": "World War II begins with Germany's invasion of Poland.", "1940": "The Dunkirk evacuation and the Battle of Britain are fought.", "1941": "Japan attacks Pearl Harbor and the United States enters World War II.", "1942": "The US Navy wins the Battle of Midway.", "1943": "German forces surrender at Stalingrad.", "1944": "Allied forces land in Normandy on D-Day.", "1945": "World War II ends; atomic bombs fall on Hiroshima and Nagasaki; the United Nations is founded.", "1946": "ENIAC, one of the first general-purpose electronic computers, is unveiled.", "1947": "India and Pakistan gain independence from Britain.", "1948": "Israel is founded; Britain's NHS begins; the Universal Declaration of Human Rights is adopted.", "1949": "The People's Republic of China is founded; NATO is established.", "1950": "The Korean War begins.", "1953": "The DNA double helix is described; Everest is first summited; the Korean armistice is signed.", "1954": "Brown v. Board of Education ends school segregation in US law; France falls at Dien Bien Phu.", "1955": "Rosa Parks sparks the Montgomery bus boycott.", "1956": "The Suez Crisis and the Hungarian uprising shake the world.", "1957": "The Soviet Union launches Sputnik, the first artificial satellite.", "1958": "NASA is founded in the United States.", "1959": "The Cuban Revolution brings Fidel Castro to power.", "1960": "John F. Kennedy is elected President of the United States.", "1961": "Yuri Gagarin becomes the first human in space; the Berlin Wall is built.", "1962": "The Cuban Missile Crisis brings the world to the brink of nuclear war.", "1963": "President Kennedy is assassinated; Martin Luther King Jr. delivers his 'I Have a Dream' speech.", "1964": "The US Civil Rights Act is signed into law.", "1966": "China's Cultural Revolution begins.", "1967": "The Six-Day War is fought; the first human heart transplant is performed.", "1968": "Martin Luther King Jr. and Robert F. Kennedy are assassinated; Apollo 8 orbits the Moon.", "1969": "Apollo 11 lands the first humans on the Moon.", "1970": "Apollo 13's crew survives an explosion on the way to the Moon.", "1971": "Intel releases the 4004, the first commercial microprocessor; Bangladesh gains independence.", "1972": "Terrorists attack the Munich Olympics.", "1973": "The Yom Kippur War triggers a global oil crisis.", "1974": "Richard Nixon resigns as President of the United States.", "1975": "The Vietnam War ends with the fall of Saigon.", "1976": "Apple Computer is founded; Mao Zedong dies.", "1977": "NASA launches the Voyager probes toward the outer planets.", "1978": "The Camp David Accords are signed by Egypt and Israel.", "1979": "The Iranian Revolution topples the Shah; Margaret Thatcher becomes UK Prime Minister.", "1980": "John Lennon is assassinated; CNN launches as the first 24-hour news channel.", "1981": "The first Space Shuttle flies; IBM launches its personal computer.", "1982": "The Falklands War is fought between Britain and Argentina.", "1984": "The Bhopal gas disaster occurs; Indira Gandhi is assassinated.", "1985": "Live Aid concerts raise funds for famine relief; Mikhail Gorbachev leads the USSR.", "1986": "The Chernobyl disaster occurs; the Space Shuttle Challenger is lost.", "1987": "Black Monday crashes stock markets worldwide.", "1989": "The Berlin Wall falls; pro-democracy protests fill Tiananmen Square.", "1990": "Germany is reunified; the Hubble Space Telescope is launched.", "1991": "The Soviet Union dissolves; the Gulf War liberates Kuwait.", "1992": "The Barcelona Olympic Games are held.", "1993": "The Maastricht Treaty creates the European Union; the Oslo Accords are signed.", "1994": "Nelson Mandela becomes President of South Africa; genocide ravages Rwanda.", "1995": "The Oklahoma City bombing occurs; Windows 95 is released.", "1996": "Dolly the sheep, the first cloned mammal, is born.", "1997": "Hong Kong is handed over to China; Princess Diana dies.", "1998": "The Good Friday Agreement is signed in Northern Ireland; Google is founded.", "1999": "The euro is launched; NATO intervenes in Kosovo.", "2000": "The Y2K transition passes smoothly; the Sydney Olympics are held.", "2001": "The September 11 attacks strike the United States; Wikipedia is launched.", "2002": "Euro banknotes and coins enter circulation.", "2003": "The United States and allies invade Iraq.", "2004": "A tsunami devastates Indian Ocean coasts; Facebook is founded.", "2005": "Hurricane Katrina floods New Orleans; YouTube is founded.", "2006": "Pluto is reclassified as a dwarf planet.", "2007": "Apple launches the iPhone.", "2008": "A global financial crisis erupts; Barack Obama is elected US President.", "2009": "The H1N1 influenza pandemic spreads worldwide.", "2010": "A devastating earthquake strikes Haiti.", "2011": "The Fukushima nuclear disaster follows Japan's tsunami; the Arab Spring spreads; Osama bin Laden is killed.", "2012": "The Higgs boson is discovered at CERN; the London Olympics are held.", "2013": "Nelson Mandela dies.", "2014": "Russia annexes Crimea; an Ebola epidemic ravages West Africa.", "2015": "The Paris Agreement on climate change is adopted; Paris suffers terrorist attacks.", "2016": "Britain votes to leave the EU; Donald Trump is elected US President.", "2017": "The #MeToo movement goes global; a total solar eclipse crosses the United States.", "2018": "Twelve boys and their coach are rescued from a flooded cave in Thailand.", "2019": "The first image of a black hole is released; fire guts Notre-Dame Cathedral in Paris.", "2020": "The COVID-19 pandemic is declared and spreads worldwide.", "2021": "COVID-19 vaccines roll out worldwide; the US Capitol is attacked on January 6.", "2022": "Russia invades Ukraine; Queen Elizabeth II dies after a 70-year reign.", "2023": "A huge earthquake strikes Türkiye and Syria; India's Chandrayaan-3 lands near the Moon's south pole.", "2024": "The Paris Olympic Games are held."};
var HOLIDAYS={"1-1": "New Year's Day", "1-6": "Epiphany", "1-25": "Burns Night (Scotland)", "1-26": "Australia Day · India Republic Day", "2-2": "Groundhog Day · Candlemas", "2-6": "Waitangi Day (New Zealand)", "2-11": "National Foundation Day (Japan)", "2-14": "Valentine's Day", "2-21": "International Mother Language Day", "3-1": "St David's Day (Wales)", "3-8": "International Women's Day", "3-14": "Pi Day (3.14)", "3-17": "St Patrick's Day", "3-20": "Around the March equinox (exact day varies by year)", "3-22": "World Water Day", "4-1": "April Fools' Day", "4-7": "World Health Day", "4-22": "Earth Day", "4-23": "St George's Day · World Book Day", "4-25": "ANZAC Day (Australia & New Zealand)", "4-27": "Freedom Day (South Africa)", "5-1": "May Day · International Workers' Day", "5-3": "World Press Freedom Day", "5-4": "Star Wars Day ('May the Fourth')", "5-5": "Cinco de Mayo", "5-8": "VE Day (Victory in Europe, 1945)", "5-9": "Europe Day", "5-17": "Constitution Day (Norway)", "5-25": "Africa Day", "6-5": "World Environment Day", "6-6": "National Day of Sweden · D-Day anniversary (1944)", "6-8": "World Oceans Day", "6-12": "Russia Day · Philippines Independence Day", "6-19": "Juneteenth (United States)", "6-21": "Around the June solstice (exact day varies by year)", "7-1": "Canada Day", "7-4": "Independence Day (United States)", "7-9": "Independence Day (Argentina)", "7-14": "Bastille Day (France)", "7-18": "Nelson Mandela International Day", "7-20": "Moon Landing Day (Apollo 11, 1969)", "8-6": "Hiroshima anniversary (1945)", "8-9": "National Day (Singapore)", "8-12": "International Youth Day", "8-14": "Independence Day (Pakistan)", "8-15": "Independence Day (India) · Assumption Day", "8-17": "Independence Day (Indonesia)", "9-7": "Independence Day (Brazil)", "9-8": "International Literacy Day", "9-11": "Patriot Day (United States)", "9-16": "Independence Day (Mexico)", "9-18": "Independence Day (Chile)", "9-21": "International Day of Peace", "9-22": "Around the September equinox (exact day varies by year)", "10-2": "Gandhi Jayanti · International Day of Non-Violence", "10-3": "German Unity Day", "10-16": "World Food Day", "10-24": "United Nations Day", "10-31": "Halloween", "11-1": "All Saints' Day", "11-2": "Day of the Dead · All Souls' Day", "11-5": "Guy Fawkes Night (Britain)", "11-11": "Remembrance Day · Veterans Day", "11-20": "World Children's Day", "11-30": "St Andrew's Day (Scotland)", "12-1": "World AIDS Day", "12-3": "International Day of Persons with Disabilities", "12-6": "Independence Day (Finland) · St Nicholas Day", "12-10": "Human Rights Day", "12-21": "Around the December solstice (exact day varies by year)", "12-24": "Christmas Eve", "12-25": "Christmas Day", "12-26": "Boxing Day", "12-31": "New Year's Eve"};
var STONES=["Garnet","Amethyst","Aquamarine","Diamond","Emerald","Pearl","Ruby","Peridot","Sapphire","Opal","Topaz","Turquoise"];
var FLOWERS=["Carnation","Violet","Daffodil","Daisy","Lily of the valley","Rose","Larkspur","Gladiolus","Aster","Marigold","Chrysanthemum","Narcissus (paperwhite)"];
function isLeap(y){return (y%4===0&&y%100!==0)||y%400===0;}
function jan1Weekday(y){return new Date(Date.UTC(y,0,1)).getUTCDay();}
function ordinal(n){var s=["th","st","nd","rd"],v=n%100;return n+(s[(v-20)%10]||s[v]||s[0]);}
function generation(y){
  if(y>=2025)return"Generation Beta (born 2025 onward)";
  if(y>=2013)return"Generation Alpha (born 2013-2024)";
  if(y>=1997)return"Generation Z (born 1997-2012)";
  if(y>=1981)return"Millennial (born 1981-1996)";
  if(y>=1965)return"Generation X (born 1965-1980)";
  if(y>=1946)return"Baby Boomer (born 1946-1964)";
  if(y>=1928)return"Silent Generation (born 1928-1945)";
  if(y>=1901)return"Greatest Generation (born 1901-1927)";
  if(y>=1883)return"Lost Generation (born 1883-1900)";
  return"Before the modern named generations";
}
function zodiacSign(m,d){
  var z=[["Capricorn",19],["Aquarius",18],["Pisces",20],["Aries",19],["Taurus",20],["Gemini",20],
         ["Cancer",22],["Leo",22],["Virgo",22],["Libra",22],["Scorpio",21],["Sagittarius",21]];
  return d<=z[m-1][1]?z[m-1][0]:z[m%12][0];
}
function dayOfYear(m,d,leap){var t=d;for(var i=0;i<m-1;i++)t+=MLEN[i]+(i===1&&leap?1:0);return t;}
function row(k,v){return '<div class="q-row" style="justify-content:space-between;gap:12px;padding:4px 0"><span class="q-label">'+esc(k)+'</span><b style="text-align:right">'+esc(v)+'</b></div>';}
function links(wikiUrl,searchQ,label){
  return '<div class="q-row" style="flex-wrap:wrap;gap:8px;margin-top:12px">'
    +'<a class="q-btn" href="'+esc(wikiUrl)+'" target="_blank" rel="noopener">📖 Wikipedia</a>'
    +'<a class="q-btn" href="https://www.google.com/search?q='+encodeURIComponent(searchQ)+'" target="_blank" rel="noopener">🔎 '+esc(label)+'</a></div>';
}
function wire(el,fn){
  try{
    var inp=el.querySelector?el.querySelector(".q-in"):null;
    var out=el.querySelector?el.querySelector(".q-out"):null;
    if(inp&&out&&inp.addEventListener){var run=function(){out.innerHTML=fn(inp.value);};inp.addEventListener("input",run);inp.addEventListener("change",run);run();}
  }catch(e){}
}
function yearMount(y){
  return function(el){
    var now=new Date(),curY=now.getFullYear(),leap=isLeap(y),diff=curY-y;
    var ago=diff===0?"This is the current year":(diff>0?diff+" year"+(diff===1?"":"s")+" ago":(-diff)+" year"+(diff===-1?"":"s")+" from now");
    var mile=MILESTONES[y];
    var html='<div class="q-out" style="line-height:1.5">'
      +row("Year",String(y))+row("Leap year?",leap?"Yes — 366 days":"No — 365 days")
      +row("January 1 fell on",WD[jan1Weekday(y)]+" (proleptic Gregorian)")
      +row("December 31 falls on",WD[new Date(Date.UTC(y,11,31)).getUTCDay()])
      +row("Distance from "+curY,ago)
      +row("Century",ordinal(Math.floor((y-1)/100)+1)+" century")
      +row("Decade",String(Math.floor(y/10)*10)+"s")
      +row("Chinese zodiac animal","Year of the "+ANIMALS[((y-4)%12+12)%12])
      +row("If born in "+y,generation(y))
      +row("Age turned in "+curY,diff>=0?String(diff):"Not born yet")
      +'</div>';
    if(mile)html+='<p style="margin-top:12px;line-height:1.6">🏛️ <b>Milestone:</b> '+esc(mile)+'</p>';
    else html+='<p class="q-label" style="display:block;margin-top:12px;line-height:1.6">No single curated milestone for '+y+' — use the search button below to explore its events, births and headlines.</p>';
    if(y<1582)html+='<p class="q-label" style="display:block;margin-top:8px;line-height:1.6">Note: weekday and leap facts use the proleptic Gregorian calendar; the Gregorian calendar itself was introduced in 1582, so dates before then were recorded under the Julian calendar.</p>';
    html+='<div class="q-row" style="flex-wrap:wrap;gap:8px;margin-top:12px;align-items:end"><span style="flex:1 1 180px"><label class="q-label">Compare with another year</label>'
      +'<input class="q-in" type="number" step="1" value="'+curY+'"></span></div><div class="q-out q-cmp" style="margin-top:8px;line-height:1.6"></div>';
    html+=links("https://en.wikipedia.org/wiki/"+y,"year "+y+" events history","Search this year");
    el.innerHTML=html;
    try{
      var inp=el.querySelector?el.querySelector(".q-in"):null;
      var out=el.querySelector?el.querySelector(".q-cmp"):null;
      if(inp&&out&&inp.addEventListener){
        var run=function(){
          var o=parseInt(inp.value,10);
          if(!isFinite(o)){out.textContent="Enter a year to compare.";return;}
          var d=Math.abs(o-y);
          out.innerHTML=esc(o)+" is <b>"+d+" year"+(d===1?"":"s")+"</b> "+(o===y?"— the same year":(o>y?"after "+y:"before "+y))
            +" · "+esc(o)+" is "+(isLeap(o)?"a leap year":"not a leap year")+", starting on a "+WD[jan1Weekday(o)]
            +" · Year of the "+ANIMALS[((o-4)%12+12)%12]+".";
        };
        inp.addEventListener("input",run);inp.addEventListener("change",run);run();
      }
    }catch(e){}
  };
}
function dayMount(m,d){
  return function(el){
    var now=new Date(),curY=now.getFullYear();
    var doyN=dayOfYear(m,d,false),doyL=dayOfYear(m,d,true);
    var today=new Date(now.getFullYear(),now.getMonth(),now.getDate());
    var next=new Date(curY,m-1,d);
    if(next<today)next=new Date(curY+1,m-1,d);
    var inDays=Math.round((next-today)/86400000);
    var hol=HOLIDAYS[m+"-"+d];
    var html='<div class="q-out" style="line-height:1.5">'
      +row("Date",MON[m-1]+" "+d)
      +row("Day of year (non-leap year)","Day "+doyN+" of 365")
      +row("Day of year (leap year)","Day "+doyL+" of 366")
      +row("Days remaining after it",(365-doyN)+" in a non-leap year · "+(366-doyL)+" in a leap year")
      +row("Share of the year elapsed",(doyN/365*100).toFixed(1)+"% by this date (non-leap)")
      +row("Zodiac sign",zodiacSign(m,d))
      +row("Birthstone ("+MON[m-1]+")",STONES[m-1])
      +row("Birth flower ("+MON[m-1]+")",FLOWERS[m-1])
      +row("Weekday in "+curY,WD[new Date(Date.UTC(curY,m-1,d)).getUTCDay()])
      +row("Next occurrence",inDays===0?"Today! 🎉":"In "+inDays+" day"+(inDays===1?"":"s")+" ("+MON[next.getMonth()]+" "+next.getDate()+", "+next.getFullYear()+")")
      +'</div>';
    if(hol)html+='<p style="margin-top:12px;line-height:1.6">🎉 <b>Observance:</b> '+esc(hol)+'</p>';
    else html+='<p class="q-label" style="display:block;margin-top:12px;line-height:1.6">No major fixed-date observance curated for '+MON[m-1]+' '+d+' — search below for its history, famous birthdays and events.</p>';
    html+='<div class="q-row" style="flex-wrap:wrap;gap:8px;margin-top:12px;align-items:end"><span style="flex:1 1 180px"><label class="q-label">Weekday in which year?</label>'
      +'<input class="q-in" type="number" step="1" value="'+curY+'"></span></div><div class="q-out q-cmp" style="margin-top:8px;line-height:1.6"></div>';
    html+=links("https://en.wikipedia.org/wiki/"+MON[m-1]+"_"+d,MON[m-1]+" "+d+" holidays history famous birthdays","Search this day");
    el.innerHTML=html;
    try{
      var inp=el.querySelector?el.querySelector(".q-in"):null;
      var out=el.querySelector?el.querySelector(".q-cmp"):null;
      if(inp&&out&&inp.addEventListener){
        var run=function(){
          var o=parseInt(inp.value,10);
          if(!isFinite(o)){out.textContent="Enter a year.";return;}
          out.innerHTML=esc(MON[m-1]+" "+d+", "+o)+" falls on a <b>"+WD[new Date(Date.UTC(o,m-1,d)).getUTCDay()]+"</b>"
            +" · day "+dayOfYear(m,d,isLeap(o))+" of "+(isLeap(o)?"366 (leap year)":"365")+".";
        };
        inp.addEventListener("input",run);inp.addEventListener("change",run);run();
      }
    }catch(e){}
  };
}
var E=[];
var YICONS=["📅","🗓️","⏳","🏛️"];
for(var y=1327;y<=2026;y++){
  (function(yy){
    E.push({id:"s9-"+String(yy-1326).padStart(3,"0"),icon:YICONS[yy%4],
      name:"Year "+yy+" — Calendar & Milestones",cat:"Time · Year Explorer",
      desc:"Leap year, Jan 1 weekday, zodiac animal, generation and milestones for "+yy+".",
      mount:yearMount(yy)});
  })(y);
}
/* 300 distinct month/day combos: every curated observance date is included,
   the rest are spread evenly across the remaining days of a non-leap year. */
var all=[],m2,d2;
for(m2=1;m2<=12;m2++)for(d2=1;d2<=MLEN[m2-1];d2++)all.push([m2,d2]);
var chosen={},chosenList=[];
all.forEach(function(p){if(HOLIDAYS[p[0]+"-"+p[1]]){chosen[p[0]+"-"+p[1]]=1;chosenList.push(p);}});
var rest=all.filter(function(p){return !chosen[p[0]+"-"+p[1]];});
var need=300-chosenList.length;
for(var i=0;i<need;i++){var p2=rest[Math.floor(i*rest.length/need)];chosen[p2[0]+"-"+p2[1]]=1;chosenList.push(p2);}
chosenList.sort(function(a,b){return dayOfYear(a[0],a[1],false)-dayOfYear(b[0],b[1],false);});
var DICONS=["🌅","☀️","🌙","⭐","🌸","🍂"];
chosenList.forEach(function(p,idx){
  E.push({id:"s9-"+String(701+idx).padStart(3,"0"),icon:DICONS[p[0]%6],
    name:"Day Explorer: "+MON[p[0]-1]+" "+p[1],cat:"Time · Day Explorer",
    desc:"Day-of-year, zodiac sign, birthstone, observances and countdown for "+MON[p[0]-1]+" "+p[1]+".",
    mount:dayMount(p[0],p[1])});
});
E.slice(0,1000).forEach(function(e){add(e.id,e.icon,e.name,e.cat,e.desc,e.mount);});
})();
