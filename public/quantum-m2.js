/* Nexus Quantum M2 — data-driven widgets: site search shortcuts, AI prompt tools,
   and parameterized text/encoder variants. Registers into window.NexusQuantumFeatures. */
(function(){var F=window.NexusQuantumFeatures=window.NexusQuantumFeatures||[];function add(id,icon,name,cat,desc,mount){F.push({id:id,icon:icon,name:name,cat:cat,desc:desc,mount:mount});}
var seq=0;function nid(){seq++;var s=String(seq);while(s.length<4)s='0'+s;return 'm2-'+s;}
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function copyBtn(out){return function(btn){var t=out.textContent||'';if(!t)return;function done(){var o=btn.textContent;btn.textContent='Copied ✓';setTimeout(function(){btn.textContent=o;},1200);}
  if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(t).then(done,function(){});}
  else{var ta=document.createElement('textarea');ta.value=t;document.body.appendChild(ta);ta.select();try{document.execCommand('copy');done();}catch(e){}document.body.removeChild(ta);}};}

/* ================= A. SITE SEARCH SHORTCUTS =================
   Data lines: Name|Category|bang|target
   target containing {q} = a real, well-known search URL template for that site.
   target without {q} = the site's domain only; the widget then honestly uses a
   DuckDuckGo site: search as fallback and labels it as such (no invented URL). */
var SITE_ICON={'Search Engines':'🔎','Shopping':'🛒','Video':'▶️','Music':'🎵','Social':'💬','News':'📰','Reference':'📚','Coding':'💻','Travel':'✈️','Food':'🍔','Sports':'🏟️','Finance':'📈','Health':'🩺','Education':'🎓','Gaming':'🎮','Jobs':'💼','Real Estate':'🏠','Autos':'🚗','Weather & Maps':'🌦️','Images & Design':'🎨','Books':'📖','Movies & TV':'🎬','Science':'🔬','Government':'🏛️','Tech & Productivity':'🧰','Local & Services':'📍'};
var SITE_DATA=`
Google|Search Engines|g|https://www.google.com/search?q={q}
DuckDuckGo|Search Engines|ddg|https://duckduckgo.com/?q={q}
Bing|Search Engines|bing|https://www.bing.com/search?q={q}
Brave Search|Search Engines|brave|https://search.brave.com/search?q={q}
Ecosia|Search Engines|ecosia|https://www.ecosia.org/search?q={q}
Startpage|Search Engines|startpage|https://www.startpage.com/sp/search?query={q}
Mojeek|Search Engines|mojeek|https://www.mojeek.com/search?q={q}
Yandex|Search Engines|yandex|https://yandex.com/search/?text={q}
Baidu|Search Engines|baidu|https://www.baidu.com/s?wd={q}
Naver|Search Engines|naver|https://search.naver.com/search.naver?query={q}
Yahoo Search|Search Engines|yahoo|https://search.yahoo.com/search?p={q}
Kagi|Search Engines|kagi|kagi.com
Qwant|Search Engines|qwant|https://www.qwant.com/?q={q}
Marginalia|Search Engines|marginalia|https://search.marginalia.nu/search?query={q}
SearXNG Public Instances|Search Engines|searx|searx.space
WolframAlpha|Search Engines|wa|https://www.wolframalpha.com/input?i={q}
Internet Archive|Search Engines|archive|https://archive.org/search?query={q}
Wayback Machine|Search Engines|wayback|https://web.archive.org/web/*/{q}
Amazon|Shopping|amz|https://www.amazon.com/s?k={q}
eBay|Shopping|ebay|https://www.ebay.com/sch/i.html?_nkw={q}
Etsy|Shopping|etsy|https://www.etsy.com/search?q={q}
Walmart|Shopping|walmart|https://www.walmart.com/search?q={q}
Target|Shopping|target|https://www.target.com/s?searchTerm={q}
Best Buy|Shopping|bestbuy|https://www.bestbuy.com/site/searchpage.jsp?st={q}
Home Depot|Shopping|homedepot|https://www.homedepot.com/s/{q}
Lowe's|Shopping|lowes|https://www.lowes.com/search?searchTerm={q}
IKEA|Shopping|ikea|https://www.ikea.com/us/en/search/?q={q}
Costco|Shopping|costco|https://www.costco.com/CatalogSearch?keyword={q}
Wayfair|Shopping|wayfair|https://www.wayfair.com/keyword.php?keyword={q}
Chewy|Shopping|chewy|https://www.chewy.com/s?query={q}
Newegg|Shopping|newegg|https://www.newegg.com/p/pl?d={q}
B&H Photo|Shopping|bh|https://www.bhphotovideo.com/c/search?q={q}
Adorama|Shopping|adorama|https://www.adorama.com/l/?searchinfo={q}
REI|Shopping|rei|https://www.rei.com/search?q={q}
Nike|Shopping|nike|https://www.nike.com/w?q={q}
Adidas|Shopping|adidas|https://www.adidas.com/us/search?q={q}
H&M|Shopping|hm|https://www2.hm.com/en_us/search-results.html?q={q}
ASOS|Shopping|asos|https://www.asos.com/us/search/?q={q}
Nordstrom|Shopping|nordstrom|https://www.nordstrom.com/sr?keyword={q}
Macy's|Shopping|macys|https://www.macys.com/shop/featured/{q}
Kohl's|Shopping|kohls|https://www.kohls.com/search.jsp?search={q}
AliExpress|Shopping|aliexpress|https://www.aliexpress.com/wholesale?SearchText={q}
Alibaba|Shopping|alibaba|https://www.alibaba.com/trade/search?SearchText={q}
Temu|Shopping|temu|https://www.temu.com/search_result.html?search_key={q}
SHEIN|Shopping|shein|https://us.shein.com/pdsearch/{q}/
Wish|Shopping|wish|https://www.wish.com/search/{q}
Facebook Marketplace|Shopping|fbm|https://www.facebook.com/marketplace/search/?query={q}
Craigslist|Shopping|craigslist|craigslist.org
OfferUp|Shopping|offerup|offerup.com
Mercari|Shopping|mercari|https://www.mercari.com/search/?keyword={q}
Poshmark|Shopping|poshmark|https://poshmark.com/search?query={q}
Depop|Shopping|depop|https://www.depop.com/search/?q={q}
StockX|Shopping|stockx|https://stockx.com/search?s={q}
GOAT|Shopping|goat|goat.com
Grailed|Shopping|grailed|https://www.grailed.com/shop?query={q}
Zappos|Shopping|zappos|https://www.zappos.com/search?term={q}
DSW|Shopping|dsw|dsw.com
Sephora|Shopping|sephora|https://www.sephora.com/search?keyword={q}
Ulta Beauty|Shopping|ulta|https://www.ulta.com/search?searchTerm={q}
CVS|Shopping|cvs|https://www.cvs.com/search?searchTerm={q}
Walgreens|Shopping|walgreens|https://www.walgreens.com/search/results.jsp?Ntt={q}
Dick's Sporting Goods|Shopping|dicks|https://www.dickssportinggoods.com/search/SearchDisplay?searchTerm={q}
Academy Sports|Shopping|academy|https://www.academy.com/search?searchTerm={q}
Bass Pro Shops|Shopping|basspro|https://www.basspro.com/SearchDisplay?searchTerm={q}
Cabela's|Shopping|cabelas|cabelas.com
Tractor Supply|Shopping|tractorsupply|https://www.tractorsupply.com/tsc/search/{q}
Ace Hardware|Shopping|ace|https://www.acehardware.com/search?query={q}
Harbor Freight|Shopping|harborfreight|https://www.harborfreight.com/catalogsearch/result?q={q}
Micro Center|Shopping|microcenter|https://www.microcenter.com/search/search_results.aspx?Ntt={q}
GameStop|Shopping|gamestop|https://www.gamestop.com/search/?q={q}
Petco|Shopping|petco|https://www.petco.com/search?query={q}
PetSmart|Shopping|petsmart|https://www.petsmart.com/search/?q={q}
Staples|Shopping|staples|https://www.staples.com/search?query={q}
Office Depot|Shopping|officedepot|https://www.officedepot.com/search/search?q={q}
Dollar General|Shopping|dollargeneral|dollargeneral.com
Dollar Tree|Shopping|dollartree|dollartree.com
Five Below|Shopping|fivebelow|fivebelow.com
Big Lots|Shopping|biglots|biglots.com
TJ Maxx|Shopping|tjmaxx|tjmaxx.tjx.com
Marshalls|Shopping|marshalls|marshalls.com
Ross Dress for Less|Shopping|ross|rossstores.com
Old Navy|Shopping|oldnavy|https://oldnavy.gap.com/browse/search.do?searchText={q}
Gap|Shopping|gap|https://www.gap.com/browse/search.do?searchText={q}
Uniqlo|Shopping|uniqlo|https://www.uniqlo.com/us/en/search?q={q}
Zara|Shopping|zara|zara.com
Lululemon|Shopping|lululemon|https://shop.lululemon.com/search?Ntt={q}
Patagonia|Shopping|patagonia|https://www.patagonia.com/search/?q={q}
The North Face|Shopping|tnf|https://www.thenorthface.com/en-us/search?search={q}
Williams Sonoma|Shopping|williamssonoma|https://www.williams-sonoma.com/search/results.html?words={q}
Crate & Barrel|Shopping|cratebarrel|https://www.crateandbarrel.com/search?query={q}
Pottery Barn|Shopping|potterybarn|https://www.potterybarn.com/search/results.html?words={q}
West Elm|Shopping|westelm|https://www.westelm.com/search/results.html?words={q}
Overstock|Shopping|overstock|https://www.overstock.com/search?keywords={q}
QVC|Shopping|qvc|https://www.qvc.com/catalog/search.html?keyword={q}
HSN|Shopping|hsn|hsn.com
Samsung Store|Shopping|samsungshop|https://www.samsung.com/us/search/searchMain/?searchTerm={q}
Apple Store|Shopping|applestore|https://www.apple.com/us/search/{q}
Dell|Shopping|dell|https://www.dell.com/en-us/search/{q}
HP Store|Shopping|hpstore|https://www.hp.com/us-en/shop/search.aspx?q={q}
Lenovo|Shopping|lenovo|https://www.lenovo.com/us/en/search?text={q}
YouTube|Video|yt|https://www.youtube.com/results?search_query={q}
Vimeo|Video|vimeo|https://vimeo.com/search?q={q}
Dailymotion|Video|dailymotion|https://www.dailymotion.com/search/{q}
Twitch|Video|twitch|https://www.twitch.tv/search?term={q}
TikTok|Video|tiktok|https://www.tiktok.com/search?q={q}
Rumble|Video|rumble|https://rumble.com/search/all?q={q}
Odysee|Video|odysee|https://odysee.com/$/search?q={q}
TED Talks|Video|ted|https://www.ted.com/search?q={q}
Netflix|Video|netflix|https://www.netflix.com/search?q={q}
Hulu|Video|hulu|hulu.com
Disney Plus|Video|disneyplus|disneyplus.com
Max|Video|max|max.com
Peacock|Video|peacock|peacocktv.com
Paramount Plus|Video|paramountplus|paramountplus.com
Apple TV Plus|Video|appletv|tv.apple.com
Amazon Prime Video|Video|primevideo|https://www.amazon.com/s?k={q}&i=instant-video
Crunchyroll|Video|crunchyroll|https://www.crunchyroll.com/search?q={q}
Funimation|Video|funimation|funimation.com
Tubi|Video|tubi|https://tubitv.com/search/{q}
Pluto TV|Video|plutotv|pluto.tv
Roku Channel|Video|roku|therokuchannel.roku.com
Plex|Video|plex|plex.tv
Spotify|Music|spotify|https://open.spotify.com/search/{q}
Apple Music|Music|applemusic|https://music.apple.com/us/search?term={q}
YouTube Music|Music|ytmusic|https://music.youtube.com/search?q={q}
SoundCloud|Music|soundcloud|https://soundcloud.com/search?q={q}
Bandcamp|Music|bandcamp|https://bandcamp.com/search?q={q}
Genius Lyrics|Music|genius|https://genius.com/search?q={q}
AZLyrics|Music|azlyrics|https://search.azlyrics.com/search.php?q={q}
Musixmatch|Music|musixmatch|https://www.musixmatch.com/search/{q}
Discogs|Music|discogs|https://www.discogs.com/search/?q={q}
AllMusic|Music|allmusic|https://www.allmusic.com/search/all/{q}
Last.fm|Music|lastfm|https://www.last.fm/search?q={q}
Pandora|Music|pandora|pandora.com
Tidal|Music|tidal|tidal.com
Deezer|Music|deezer|https://www.deezer.com/search/{q}
Amazon Music|Music|amazonmusic|https://music.amazon.com/search/{q}
Shazam|Music|shazam|shazam.com
Songkick|Music|songkick|https://www.songkick.com/search?query={q}
Bandsintown|Music|bandsintown|https://www.bandsintown.com/search?query={q}
Setlist.fm|Music|setlist|https://www.setlist.fm/search?query={q}
Ultimate Guitar|Music|ultimateguitar|https://www.ultimate-guitar.com/search.php?search_type=title&value={q}
Musicnotes|Music|musicnotes|https://www.musicnotes.com/search/go?searchterm={q}
Splice Sounds|Music|splice|splice.com
Loopmasters|Music|loopmasters|loopmasters.com
Freesound|Music|freesound|https://freesound.org/search/?q={q}
Reddit|Social|reddit|https://www.reddit.com/search/?q={q}
X (Twitter)|Social|x|https://x.com/search?q={q}
Facebook|Social|facebook|https://www.facebook.com/search/top/?q={q}
Instagram|Social|instagram|instagram.com
Pinterest|Social|pinterest|https://www.pinterest.com/search/pins/?q={q}
LinkedIn|Social|linkedin|https://www.linkedin.com/search/results/all/?keywords={q}
Quora|Social|quora|https://www.quora.com/search?q={q}
Medium|Social|medium|https://medium.com/search?q={q}
Substack|Social|substack|https://substack.com/search/{q}
Bluesky|Social|bluesky|https://bsky.app/search?q={q}
Mastodon|Social|mastodon|mastodon.social
Threads|Social|threads|threads.net
Snapchat|Social|snapchat|snapchat.com
Discord|Social|discord|discord.com
Telegram|Social|telegram|telegram.org
WhatsApp|Social|whatsapp|whatsapp.com
Tumblr|Social|tumblr|https://www.tumblr.com/search/{q}
Flickr|Social|flickr|https://www.flickr.com/search/?text={q}
Nextdoor|Social|nextdoor|nextdoor.com
Meetup|Social|meetup|https://www.meetup.com/find/?keywords={q}
Eventbrite|Social|eventbrite|https://www.eventbrite.com/d/online/{q}/
Letterboxd|Social|letterboxd|https://letterboxd.com/search/{q}/
Goodreads|Social|goodreads|https://www.goodreads.com/search?q={q}
Strava|Social|strava|strava.com
MyFitnessPal|Social|myfitnesspal|myfitnesspal.com
`;
SITE_DATA+=`
BBC News|News|bbc|https://www.bbc.co.uk/search?q={q}
CNN|News|cnn|https://edition.cnn.com/search?q={q}
NPR|News|npr|https://www.npr.org/search?query={q}
Reuters|News|reuters|https://www.reuters.com/site-search/?query={q}
Associated Press|News|ap|https://apnews.com/search?q={q}
The Guardian|News|guardian|https://www.theguardian.com/search?q={q}
New York Times|News|nyt|https://www.nytimes.com/search?query={q}
Washington Post|News|wapo|https://www.washingtonpost.com/search/?query={q}
Wall Street Journal|News|wsj|https://www.wsj.com/search?query={q}
Bloomberg|News|bloomberg|https://www.bloomberg.com/search?query={q}
Financial Times|News|ft|https://www.ft.com/search?q={q}
The Economist|News|economist|https://www.economist.com/search?q={q}
Al Jazeera|News|aljazeera|https://www.aljazeera.com/search/{q}
Fox News|News|foxnews|https://www.foxnews.com/search-results/search?q={q}
MSNBC|News|msnbc|msnbc.com
ABC News|News|abcnews|https://abcnews.go.com/search?searchtext={q}
CBS News|News|cbsnews|https://www.cbsnews.com/search/?q={q}
NBC News|News|nbcnews|https://www.nbcnews.com/search/?q={q}
USA Today|News|usatoday|https://www.usatoday.com/search/?q={q}
Los Angeles Times|News|latimes|https://www.latimes.com/search?q={q}
Chicago Tribune|News|chicagotribune|chicagotribune.com
Boston Globe|News|bostonglobe|bostonglobe.com
The Atlantic|News|atlantic|https://www.theatlantic.com/search/?q={q}
The New Yorker|News|newyorker|https://www.newyorker.com/search/q/{q}
Wired|News|wired|https://www.wired.com/search/?q={q}
The Verge|News|verge|https://www.theverge.com/search?q={q}
TechCrunch|News|techcrunch|https://techcrunch.com/search/{q}/
Ars Technica|News|arstechnica|https://arstechnica.com/search/?query={q}
Hacker News|News|hn|https://hn.algolia.com/?q={q}
Slashdot|News|slashdot|https://slashdot.org/index2.pl?fhfilter={q}
Engadget|News|engadget|https://www.engadget.com/search/?q={q}
CNET|News|cnet|https://www.cnet.com/search/?q={q}
PCMag|News|pcmag|https://www.pcmag.com/search/results?query={q}
Tom's Hardware|News|tomshardware|https://www.tomshardware.com/search?searchTerm={q}
The Register|News|theregister|https://www.theregister.com/search/?q={q}
Politico|News|politico|https://www.politico.com/search?q={q}
Axios|News|axios|https://www.axios.com/search?q={q}
Vox|News|vox|https://www.vox.com/search?q={q}
Slate|News|slate|https://slate.com/search?q={q}
Salon|News|salon|salon.com
HuffPost|News|huffpost|https://www.huffpost.com/search?keywords={q}
Business Insider|News|businessinsider|https://www.businessinsider.com/s?q={q}
Forbes|News|forbes|https://www.forbes.com/search/?q={q}
Fortune|News|fortune|https://fortune.com/search/?q={q}
Fast Company|News|fastcompany|https://www.fastcompany.com/search?q={q}
Inc. Magazine|News|inc|https://www.inc.com/search?q={q}
Scientific American|News|sciam|https://www.scientificamerican.com/search/?q={q}
National Geographic|News|natgeo|https://www.nationalgeographic.com/search?q={q}
Smithsonian Magazine|News|smithsonianmag|https://www.smithsonianmag.com/search/?q={q}
Time Magazine|News|time|https://time.com/search/?q={q}
Newsweek|News|newsweek|https://www.newsweek.com/search/site/{q}
The Hill|News|thehill|https://thehill.com/?s={q}
Roll Call|News|rollcall|rollcall.com
ProPublica|News|propublica|https://www.propublica.org/search?q={q}
Wikipedia|Reference|wiki|https://en.wikipedia.org/w/index.php?search={q}
Wiktionary|Reference|wiktionary|https://en.wiktionary.org/w/index.php?search={q}
Britannica|Reference|britannica|https://www.britannica.com/search?query={q}
Merriam-Webster|Reference|merriam|https://www.merriam-webster.com/dictionary/{q}
Dictionary.com|Reference|dictionary|https://www.dictionary.com/browse/{q}
Thesaurus.com|Reference|thesaurus|https://www.thesaurus.com/browse/{q}
Cambridge Dictionary|Reference|cambridge|https://dictionary.cambridge.org/us/dictionary/english/{q}
Oxford Learner's Dictionaries|Reference|oxfordlearners|https://www.oxfordlearnersdictionaries.com/us/definition/english/{q}
Collins Dictionary|Reference|collins|https://www.collinsdictionary.com/us/dictionary/english/{q}
Urban Dictionary|Reference|urban|https://www.urbandictionary.com/define.php?term={q}
Etymology Online|Reference|etymology|https://www.etymonline.com/search?q={q}
Wordnik|Reference|wordnik|https://www.wordnik.com/words/{q}
Vocabulary.com|Reference|vocabulary|https://www.vocabulary.com/dictionary/{q}
HowStuffWorks|Reference|howstuffworks|https://www.howstuffworks.com/search.php?terms={q}
WikiHow|Reference|wikihow|https://www.wikihow.com/wikiHowTo?search={q}
Snopes|Reference|snopes|https://www.snopes.com/search/{q}/
FactCheck.org|Reference|factcheck|factcheck.org
PolitiFact|Reference|politifact|https://www.politifact.com/search/?q={q}
Google Books|Reference|googlebooks|https://www.google.com/search?tbm=bks&q={q}
Project Gutenberg|Reference|gutenberg|https://www.gutenberg.org/ebooks/search/?query={q}
Open Library|Reference|openlibrary|https://openlibrary.org/search?q={q}
WorldCat|Reference|worldcat|https://search.worldcat.org/search?q={q}
Library of Congress|Reference|loc|https://www.loc.gov/search/?q={q}
National Archives Catalog|Reference|archivescatalog|catalog.archives.gov
Smithsonian Open Access|Reference|smithsonian|https://www.si.edu/search/collection-images?edan_q={q}
Met Museum Collection|Reference|metmuseum|https://www.metmuseum.org/art/collection/search?q={q}
MoMA Collection|Reference|moma|https://www.moma.org/search/?q={q}
British Museum Collection|Reference|britishmuseum|britishmuseum.org
Google Arts & Culture|Reference|artsandculture|https://artsandculture.google.com/search?q={q}
Encyclopedia.com|Reference|encyclopedia|https://www.encyclopedia.com/searchresults?q={q}
Infoplease|Reference|infoplease|https://www.infoplease.com/search/{q}
CIA World Factbook|Reference|factbook|cia.gov
GitHub|Coding|github|https://github.com/search?q={q}
GitLab|Coding|gitlab|https://gitlab.com/search?search={q}
Bitbucket|Coding|bitbucket|bitbucket.org
Stack Overflow|Coding|stackoverflow|https://stackoverflow.com/search?q={q}
Stack Exchange|Coding|stackexchange|https://stackexchange.com/search?q={q}
MDN Web Docs|Coding|mdn|https://developer.mozilla.org/en-US/search?q={q}
npm|Coding|npm|https://www.npmjs.com/search?q={q}
PyPI|Coding|pypi|https://pypi.org/search/?q={q}
crates.io|Coding|crates|https://crates.io/search?q={q}
RubyGems|Coding|rubygems|https://rubygems.org/search?query={q}
NuGet|Coding|nuget|https://www.nuget.org/packages?q={q}
Docker Hub|Coding|dockerhub|https://hub.docker.com/search?q={q}
Packagist|Coding|packagist|https://packagist.org/?query={q}
Maven Central|Coding|maven|https://central.sonatype.com/search?q={q}
Go Packages|Coding|gopackages|https://pkg.go.dev/search?q={q}
Hex.pm|Coding|hexpm|https://hex.pm/packages?search={q}
CocoaPods|Coding|cocoapods|https://cocoapods.org/?q={q}
Homebrew Formulae|Coding|homebrew|https://formulae.brew.sh/formula/{q}
Arch User Repository|Coding|aur|https://aur.archlinux.org/packages?K={q}
Debian Packages|Coding|debianpkgs|https://packages.debian.org/search?keywords={q}
Ubuntu Packages|Coding|ubuntupkgs|https://packages.ubuntu.com/search?keywords={q}
dev.to|Coding|devto|https://dev.to/search?q={q}
Hashnode|Coding|hashnode|hashnode.com
freeCodeCamp|Coding|freecodecamp|https://www.freecodecamp.org/news/search/?query={q}
CSS-Tricks|Coding|csstricks|https://css-tricks.com/?s={q}
Smashing Magazine|Coding|smashing|https://www.smashingmagazine.com/search/?q={q}
SitePoint|Coding|sitepoint|https://www.sitepoint.com/?s={q}
DigitalOcean Tutorials|Coding|digitalocean|https://www.digitalocean.com/community/tutorials?q={q}
Python Docs|Coding|pythondocs|https://docs.python.org/3/search.html?q={q}
Node.js Docs|Coding|nodedocs|nodejs.org
React Docs|Coding|reactdocs|react.dev
Vue Docs|Coding|vuedocs|vuejs.org
Angular Docs|Coding|angulardocs|angular.dev
Rust Docs|Coding|rustdocs|https://doc.rust-lang.org/std/?search={q}
Java Docs|Coding|javadocs|docs.oracle.com
Microsoft Learn|Coding|mslearn|https://learn.microsoft.com/en-us/search/?terms={q}
AWS Documentation|Coding|awsdocs|https://docs.aws.amazon.com/search/doc-search.html?searchPath=documentation&searchQuery={q}
Google Cloud Docs|Coding|gcpdocs|https://cloud.google.com/s/results?q={q}
Kubernetes Docs|Coding|k8sdocs|https://kubernetes.io/search/?q={q}
Can I Use|Coding|caniuse|https://caniuse.com/?search={q}
Regex101|Coding|regex101|regex101.com
LeetCode|Coding|leetcode|https://leetcode.com/problemset/?search={q}
HackerRank|Coding|hackerrank|hackerrank.com
Codewars|Coding|codewars|codewars.com
Exercism|Coding|exercism|exercism.org
Kaggle|Coding|kaggle|https://www.kaggle.com/search?q={q}
Hugging Face|Coding|huggingface|https://huggingface.co/models?search={q}
CodePen|Coding|codepen|https://codepen.io/search/pens?q={q}
JSFiddle|Coding|jsfiddle|jsfiddle.net
Replit|Coding|replit|replit.com
Glitch|Coding|glitch|https://glitch.com/search?q={q}
Product Hunt|Coding|producthunt|https://www.producthunt.com/search?q={q}
Hacker News Jobs|Coding|hnjobs|news.ycombinator.com
Lobsters|Coding|lobsters|https://lobste.rs/search?q={q}
`;
SITE_DATA+=`
Airbnb|Travel|airbnb|https://www.airbnb.com/s/{q}/homes
Booking.com|Travel|booking|https://www.booking.com/searchresults.html?ss={q}
Expedia|Travel|expedia|https://www.expedia.com/Hotel-Search?destination={q}
Hotels.com|Travel|hotels|https://www.hotels.com/search.do?q-destination={q}
Kayak|Travel|kayak|kayak.com
Skyscanner|Travel|skyscanner|skyscanner.com
Google Flights|Travel|googleflights|https://www.google.com/travel/flights?q={q}
Google Hotels|Travel|googlehotels|https://www.google.com/travel/hotels?q={q}
Tripadvisor|Travel|tripadvisor|https://www.tripadvisor.com/Search?q={q}
Vrbo|Travel|vrbo|https://www.vrbo.com/search?destination={q}
Hostelworld|Travel|hostelworld|hostelworld.com
Agoda|Travel|agoda|https://www.agoda.com/search?q={q}
Priceline|Travel|priceline|priceline.com
Orbitz|Travel|orbitz|orbitz.com
Travelocity|Travel|travelocity|travelocity.com
CheapOair|Travel|cheapoair|cheapoair.com
Hopper|Travel|hopper|hopper.com
Rome2Rio|Travel|rome2rio|https://www.rome2rio.com/s/{q}
Amtrak|Travel|amtrak|amtrak.com
Greyhound|Travel|greyhound|greyhound.com
FlixBus|Travel|flixbus|flixbus.com
Trainline|Travel|trainline|thetrainline.com
Seat61|Travel|seat61|seat61.com
Lonely Planet|Travel|lonelyplanet|https://www.lonelyplanet.com/search?q={q}
Rick Steves|Travel|ricksteves|ricksteves.com
Nomadic Matt|Travel|nomadicmatt|nomadicmatt.com
The Points Guy|Travel|pointsguy|https://thepointsguy.com/search/?q={q}
One Mile at a Time|Travel|onemileatatime|onemileatatime.com
Cruise Critic|Travel|cruisecritic|cruisecritic.com
Royal Caribbean|Travel|royalcaribbean|royalcaribbean.com
Carnival Cruise|Travel|carnival|carnival.com
Norwegian Cruise Line|Travel|ncl|ncl.com
Disney Cruise Line|Travel|disneycruise|disneycruise.disney.go.com
Enterprise Rent-A-Car|Travel|enterprise|enterprise.com
Hertz|Travel|hertz|hertz.com
Avis|Travel|avis|avis.com
Budget Car Rental|Travel|budget|budget.com
Turo|Travel|turo|https://turo.com/us/en/search?location={q}
Getaround|Travel|getaround|getaround.com
Delta Air Lines|Travel|delta|delta.com
United Airlines|Travel|united|united.com
American Airlines|Travel|americanairlines|aa.com
Southwest Airlines|Travel|southwest|southwest.com
JetBlue|Travel|jetblue|jetblue.com
Alaska Airlines|Travel|alaskaair|alaskaair.com
British Airways|Travel|britishairways|britishairways.com
Lufthansa|Travel|lufthansa|lufthansa.com
Air France|Travel|airfrance|airfrance.com
Emirates|Travel|emirates|emirates.com
Qatar Airways|Travel|qatarairways|qatarairways.com
Singapore Airlines|Travel|singaporeair|singaporeair.com
Yelp|Food|yelp|https://www.yelp.com/search?find_desc={q}
OpenTable|Food|opentable|https://www.opentable.com/s?term={q}
Resy|Food|resy|resy.com
DoorDash|Food|doordash|https://www.doordash.com/search/store/{q}
Uber Eats|Food|ubereats|https://www.ubereats.com/search?q={q}
Grubhub|Food|grubhub|https://www.grubhub.com/search?queryText={q}
Instacart|Food|instacart|https://www.instacart.com/store/s?k={q}
Allrecipes|Food|allrecipes|https://www.allrecipes.com/search?q={q}
Food Network|Food|foodnetwork|https://www.foodnetwork.com/search/{q}-
Serious Eats|Food|seriouseats|https://www.seriouseats.com/search?q={q}
Bon Appetit|Food|bonappetit|https://www.bonappetit.com/search?q={q}
Epicurious|Food|epicurious|https://www.epicurious.com/search/{q}
NYT Cooking|Food|nytcooking|https://cooking.nytimes.com/search?q={q}
BBC Good Food|Food|bbcgoodfood|https://www.bbcgoodfood.com/search?q={q}
Taste of Home|Food|tasteofhome|https://www.tasteofhome.com/search/?q={q}
Delish|Food|delish|https://www.delish.com/search/?q={q}
The Kitchn|Food|thekitchn|https://www.thekitchn.com/search?q={q}
Budget Bytes|Food|budgetbytes|https://www.budgetbytes.com/?s={q}
Minimalist Baker|Food|minimalistbaker|https://minimalistbaker.com/?s={q}
Sally's Baking Addiction|Food|sallysbaking|https://sallysbakingaddiction.com/?s={q}
King Arthur Baking|Food|kingarthur|https://www.kingarthurbaking.com/search?query={q}
America's Test Kitchen|Food|atk|americastestkitchen.com
Cook's Illustrated|Food|cooksillustrated|cooksillustrated.com
Zagat|Food|zagat|zagat.com
Eater|Food|eater|https://www.eater.com/search?q={q}
The Infatuation|Food|infatuation|theinfatuation.com
Michelin Guide|Food|michelin|guide.michelin.com
Starbucks|Food|starbucks|https://www.starbucks.com/search?query={q}
McDonald's|Food|mcdonalds|mcdonalds.com
Chipotle|Food|chipotle|chipotle.com
Domino's Pizza|Food|dominos|dominos.com
Pizza Hut|Food|pizzahut|pizzahut.com
ESPN|Sports|espn|https://www.espn.com/search/results?q={q}
BBC Sport|Sports|bbcsport|https://www.bbc.co.uk/search?q={q}&scope=sport
Sky Sports|Sports|skysports|https://www.skysports.com/search?q={q}
The Athletic|Sports|theathletic|theathletic.com
Bleacher Report|Sports|bleacherreport|https://bleacherreport.com/search?q={q}
CBS Sports|Sports|cbssports|https://www.cbssports.com/search/?q={q}
Fox Sports|Sports|foxsports|foxsports.com
NBC Sports|Sports|nbcsports|nbcsports.com
Yahoo Sports|Sports|yahoosports|sports.yahoo.com
Sports Illustrated|Sports|si|https://www.si.com/search?q={q}
The Ringer|Sports|theringer|https://www.theringer.com/search?q={q}
Pro Football Reference|Sports|pfr|https://www.pro-football-reference.com/search/search.fcgi?search={q}
Baseball Reference|Sports|baseballref|https://www.baseball-reference.com/search/search.fcgi?search={q}
Basketball Reference|Sports|basketballref|https://www.basketball-reference.com/search/search.fcgi?search={q}
Hockey Reference|Sports|hockeyref|https://www.hockey-reference.com/search/search.fcgi?search={q}
FBref|Sports|fbref|https://fbref.com/search/search.fcgi?search={q}
Stathead|Sports|stathead|stathead.com
NFL|Sports|nfl|https://www.nfl.com/search/?query={q}
NBA|Sports|nba|https://www.nba.com/search?query={q}
MLB|Sports|mlb|https://www.mlb.com/search?q={q}
NHL|Sports|nhl|https://www.nhl.com/search?q={q}
Premier League|Sports|premierleague|https://www.premierleague.com/search?q={q}
UEFA|Sports|uefa|uefa.com
FIFA|Sports|fifa|fifa.com
Olympics|Sports|olympics|https://www.olympics.com/en/search?q={q}
Formula 1|Sports|f1|formula1.com
NASCAR|Sports|nascar|nascar.com
PGA Tour|Sports|pgatour|pgatour.com
ATP Tour Tennis|Sports|atptour|atptour.com
WTA Tennis|Sports|wtatennis|wtatennis.com
UFC|Sports|ufc|https://www.ufc.com/search?query={q}
WWE|Sports|wwe|wwe.com
Transfermarkt|Sports|transfermarkt|https://www.transfermarkt.com/schnellsuche/ergebnis/schnellsuche?query={q}
Flashscore|Sports|flashscore|flashscore.com
Sofascore|Sports|sofascore|sofascore.com
Yahoo Finance|Finance|yahoofinance|https://finance.yahoo.com/quote/{q}
Google Finance|Finance|googlefinance|https://www.google.com/finance/search?q={q}
MarketWatch|Finance|marketwatch|https://www.marketwatch.com/search?q={q}
Investopedia|Finance|investopedia|https://www.investopedia.com/search?q={q}
Morningstar|Finance|morningstar|https://www.morningstar.com/search?query={q}
Seeking Alpha|Finance|seekingalpha|https://seekingalpha.com/search/?q={q}
The Motley Fool|Finance|fool|https://www.fool.com/search/solr.aspx?q={q}
Benzinga|Finance|benzinga|https://www.benzinga.com/search?q={q}
CNBC|Finance|cnbc|https://www.cnbc.com/search/?query={q}
Barron's|Finance|barrons|https://www.barrons.com/search?query={q}
Investor's Business Daily|Finance|ibd|investors.com
TradingView|Finance|tradingview|https://www.tradingview.com/symbols/{q}/
Finviz|Finance|finviz|https://finviz.com/quote.ashx?t={q}
StockAnalysis.com|Finance|stockanalysis|https://stockanalysis.com/stocks/{q}/
CompaniesMarketCap|Finance|companiesmarketcap|companiesmarketcap.com
Macrotrends|Finance|macrotrends|macrotrends.net
Wisesheets|Finance|wisesheets|wisesheets.io
Koyfin|Finance|koyfin|koyfin.com
Simply Wall St|Finance|simplywallst|simplywall.st
Zacks Investment Research|Finance|zacks|https://www.zacks.com/search.php?q={q}
TipRanks|Finance|tipranks|tipranks.com
Crunchbase|Finance|crunchbase|crunchbase.com
PitchBook|Finance|pitchbook|pitchbook.com
AngelList|Finance|angellist|angellist.com
SEC EDGAR|Finance|edgar|https://www.sec.gov/cgi-bin/browse-edgar?company={q}&action=getcompany
FRED Economic Data|Finance|fred|https://fred.stlouisfed.org/searchresults/?st={q}
Bureau of Labor Statistics|Finance|bls|https://www.bls.gov/search/query.htm?query={q}
CoinMarketCap|Finance|coinmarketcap|https://coinmarketcap.com/search/?q={q}
CoinGecko|Finance|coingecko|https://www.coingecko.com/en/search?query={q}
Coinbase|Finance|coinbase|coinbase.com
Binance|Finance|binance|binance.com
Kraken|Finance|kraken|kraken.com
Robinhood|Finance|robinhood|robinhood.com
Fidelity|Finance|fidelity|fidelity.com
Charles Schwab|Finance|schwab|schwab.com
Vanguard|Finance|vanguard|vanguard.com
E*TRADE|Finance|etrade|etrade.com
Interactive Brokers|Finance|interactivebrokers|interactivebrokers.com
NerdWallet|Finance|nerdwallet|https://www.nerdwallet.com/search?q={q}
Bankrate|Finance|bankrate|https://www.bankrate.com/search/?q={q}
Credit Karma|Finance|creditkarma|creditkarma.com
Experian|Finance|experian|experian.com
AnnualCreditReport|Finance|annualcreditreport|annualcreditreport.com
`;
SITE_DATA+=`
Mayo Clinic|Health|mayoclinic|https://www.mayoclinic.org/search/search-results?q={q}
WebMD|Health|webmd|https://www.webmd.com/search/search_results/default.aspx?query={q}
Healthline|Health|healthline|https://www.healthline.com/search?q1={q}
Medical News Today|Health|medicalnewstoday|https://www.medicalnewstoday.com/search?q={q}
Cleveland Clinic|Health|clevelandclinic|https://my.clevelandclinic.org/search?q={q}
Johns Hopkins Medicine|Health|hopkinsmedicine|https://www.hopkinsmedicine.org/search?q={q}
NHS Conditions|Health|nhs|https://www.nhs.uk/search/results/?q={q}
MedlinePlus|Health|medlineplus|https://medlineplus.gov/search.html?query={q}
PubMed|Health|pubmed|https://pubmed.ncbi.nlm.nih.gov/?term={q}
CDC|Health|cdc|https://search.cdc.gov/search/?query={q}
WHO|Health|who|https://www.who.int/search?query={q}
Drugs.com|Health|drugs|https://www.drugs.com/search.php?searchterm={q}
GoodRx|Health|goodrx|https://www.goodrx.com/search?query={q}
Psychology Today|Health|psychtoday|https://www.psychologytoday.com/us/search?query={q}
Verywell Health|Health|verywellhealth|https://www.verywellhealth.com/search?q={q}
Verywell Mind|Health|verywellmind|https://www.verywellmind.com/search?q={q}
Health.com|Health|healthdotcom|https://www.health.com/search?q={q}
Prevention Magazine|Health|prevention|https://www.prevention.com/search/?q={q}
Men's Health|Health|menshealth|https://www.menshealth.com/search/?q={q}
Women's Health|Health|womenshealth|https://www.womenshealthmag.com/search/?q={q}
Runner's World|Health|runnersworld|https://www.runnersworld.com/search/?q={q}
Outside Magazine|Health|outside|https://www.outsideonline.com/search/?q={q}
Zocdoc|Health|zocdoc|zocdoc.com
Healthgrades|Health|healthgrades|healthgrades.com
US News Doctors|Health|usnewsdoctors|health.usnews.com
ClinicalTrials.gov|Health|clinicaltrials|https://clinicaltrials.gov/search?term={q}
FDA|Health|fda|https://www.fda.gov/search?s={q}
Khan Academy|Education|khan|https://www.khanacademy.org/search?page_search_query={q}
Coursera|Education|coursera|https://www.coursera.org/search?query={q}
Udemy|Education|udemy|https://www.udemy.com/courses/search/?q={q}
edX|Education|edx|https://www.edx.org/search?q={q}
Udacity|Education|udacity|https://www.udacity.com/catalog/all/any-school/any-skill/any-difficulty/any-duration/any-type/page-1?search={q}
Skillshare|Education|skillshare|https://www.skillshare.com/en/search?query={q}
LinkedIn Learning|Education|linkedinlearning|linkedin.com
Pluralsight|Education|pluralsight|https://www.pluralsight.com/search?q={q}
Codecademy|Education|codecademy|https://www.codecademy.com/search?query={q}
Duolingo|Education|duolingo|duolingo.com
Memrise|Education|memrise|memrise.com
Babbel|Education|babbel|babbel.com
Rosetta Stone|Education|rosettastone|rosettastone.com
Quizlet|Education|quizlet|https://quizlet.com/search?query={q}&type=all
Chegg|Education|chegg|https://www.chegg.com/search?q={q}
Course Hero|Education|coursehero|coursehero.com
Brainly|Education|brainly|https://brainly.com/app/ask?q={q}
Wolfram MathWorld|Education|mathworld|https://mathworld.wolfram.com/search/?query={q}
Brilliant|Education|brilliant|brilliant.org
MIT OpenCourseWare|Education|mitocw|https://ocw.mit.edu/search/?q={q}
Harvard Online|Education|harvardonline|harvard.edu
Stanford Online|Education|stanfordonline|stanford.edu
Yale Courses|Education|yalecourses|yale.edu
OpenStax|Education|openstax|https://openstax.org/search?query={q}
CK-12|Education|ck12|https://www.ck12.org/search/?q={q}
Common Sense Media|Education|commonsensemedia|https://www.commonsensemedia.org/search/{q}
Teachers Pay Teachers|Education|tpt|https://www.teacherspayteachers.com/Browse/Search:{q}
Education.com|Education|educationdotcom|https://www.education.com/search/?q={q}
Scholastic|Education|scholastic|https://www.scholastic.com/search?query={q}
National Geographic Kids|Education|natgeokids|kids.nationalgeographic.com
PBS LearningMedia|Education|pbslearning|pbslearningmedia.org
CrashCourse|Education|crashcourse|thecrashcourse.com
SciShow|Education|scishow|scishow.com
Numberphile|Education|numberphile|numberphile.com
3Blue1Brown|Education|3blue1brown|3blue1brown.com
Veritasium|Education|veritasium|veritasium.com
Kurzgesagt|Education|kurzgesagt|kurzgesagt.org
Steam|Gaming|steam|https://store.steampowered.com/search/?term={q}
Epic Games Store|Gaming|epicgames|https://store.epicgames.com/en-US/browse?q={q}
GOG|Gaming|gog|https://www.gog.com/en/games?query={q}
itch.io|Gaming|itchio|https://itch.io/search?q={q}
Nintendo Store|Gaming|nintendo|https://www.nintendo.com/us/search/#q={q}
PlayStation Store|Gaming|playstation|https://store.playstation.com/en-us/search/{q}
Xbox Store|Gaming|xbox|https://www.xbox.com/en-US/search?q={q}
IGN|Gaming|ign|https://www.ign.com/search?q={q}
GameSpot|Gaming|gamespot|https://www.gamespot.com/search/?q={q}
Polygon|Gaming|polygon|https://www.polygon.com/search?q={q}
Kotaku|Gaming|kotaku|https://kotaku.com/search?q={q}
Eurogamer|Gaming|eurogamer|https://www.eurogamer.net/search?q={q}
PC Gamer|Gaming|pcgamer|https://www.pcgamer.com/search/?searchTerm={q}
Rock Paper Shotgun|Gaming|rps|https://www.rockpapershotgun.com/search?q={q}
Metacritic|Gaming|metacritic|https://www.metacritic.com/search/{q}/
OpenCritic|Gaming|opencritic|opencritic.com
HowLongToBeat|Gaming|howlongtobeat|https://howlongtobeat.com/?q={q}
GameFAQs|Gaming|gamefaqs|https://gamefaqs.gamespot.com/search?game={q}
BoardGameGeek|Gaming|boardgamegeek|https://boardgamegeek.com/geeksearch.php?action=search&q={q}
Chess.com|Gaming|chesscom|https://www.chess.com/search?q={q}
Lichess|Gaming|lichess|lichess.org
Roblox|Gaming|roblox|https://www.roblox.com/discover/?Keyword={q}
Minecraft Wiki|Gaming|minecraftwiki|minecraft.wiki
Fandom|Gaming|fandom|https://www.fandom.com/?s={q}
Speedrun.com|Gaming|speedrun|https://www.speedrun.com/search?q={q}
Nexus Mods|Gaming|nexusmods|https://www.nexusmods.com/search/?q={q}
Mod DB|Gaming|moddb|https://www.moddb.com/search?q={q}
Indeed|Jobs|indeed|https://www.indeed.com/jobs?q={q}
Glassdoor|Jobs|glassdoor|https://www.glassdoor.com/Search/results.htm?keyword={q}
LinkedIn Jobs|Jobs|linkedinjobs|https://www.linkedin.com/jobs/search/?keywords={q}
ZipRecruiter|Jobs|ziprecruiter|https://www.ziprecruiter.com/jobs-search?search={q}
Monster Jobs|Jobs|monster|https://www.monster.com/jobs/search?q={q}
CareerBuilder|Jobs|careerbuilder|https://www.careerbuilder.com/jobs?keywords={q}
Dice Tech Jobs|Jobs|dice|https://www.dice.com/jobs?q={q}
Wellfound Jobs|Jobs|wellfound|wellfound.com
Hired|Jobs|hired|hired.com
Otta Jobs|Jobs|otta|otta.com
Levels.fyi|Jobs|levelsfyi|https://www.levels.fyi/?search={q}
Blind Workplace|Jobs|blind|teamblind.com
USAJOBS|Jobs|usajobs|https://www.usajobs.gov/Search/Results?k={q}
SimplyHired|Jobs|simplyhired|https://www.simplyhired.com/search?q={q}
Snagajob|Jobs|snagajob|snagajob.com
FlexJobs|Jobs|flexjobs|flexjobs.com
Remote OK|Jobs|remoteok|https://remoteok.com/remote-{q}-jobs
We Work Remotely|Jobs|weworkremotely|weworkremotely.com
Working Nomads|Jobs|workingnomads|workingnomads.com
Upwork|Jobs|upwork|https://www.upwork.com/search/profiles/?q={q}
Fiverr|Jobs|fiverr|https://www.fiverr.com/search/gigs?query={q}
Freelancer.com|Jobs|freelancer|https://www.freelancer.com/search/users/?q={q}
Toptal|Jobs|toptal|toptal.com
Guru Freelance|Jobs|guru|guru.com
PeoplePerHour|Jobs|peopleperhour|peopleperhour.com
Zillow|Real Estate|zillow|https://www.zillow.com/homes/{q}_rb/
Redfin|Real Estate|redfin|https://www.redfin.com/search?query={q}
Realtor.com|Real Estate|realtor|https://www.realtor.com/realestateandhomes-search/{q}
Trulia|Real Estate|trulia|https://www.trulia.com/forsale/{q}/
Homes.com|Real Estate|homesdotcom|homes.com
Apartments.com|Real Estate|apartments|https://www.apartments.com/{q}/
Zumper|Real Estate|zumper|https://www.zumper.com/apartments-for-rent/{q}
PadMapper|Real Estate|padmapper|padmapper.com
LoopNet|Real Estate|loopnet|loopnet.com
Crexi|Real Estate|crexi|crexi.com
CoStar|Real Estate|costar|costar.com
Rightmove|Real Estate|rightmove|rightmove.co.uk
Zoopla|Real Estate|zoopla|zoopla.co.uk
Domain Australia|Real Estate|domainau|domain.com.au
Realtor.ca|Real Estate|realtorca|realtor.ca
Compass Real Estate|Real Estate|compass|compass.com
Coldwell Banker|Real Estate|coldwellbanker|coldwellbanker.com
RE/MAX|Real Estate|remax|remax.com
Keller Williams|Real Estate|kw|kw.com
Century 21|Real Estate|century21|century21.com
Sotheby's Realty|Real Estate|sothebysrealty|sothebysrealty.com
Walk Score|Real Estate|walkscore|walkscore.com
GreatSchools|Real Estate|greatschools|https://www.greatschools.org/search/search.page?q={q}
Niche Places|Real Estate|niche|https://www.niche.com/search/?q={q}
CarGurus|Autos|cargurus|cargurus.com
AutoTrader|Autos|autotrader|autotrader.com
Cars.com|Autos|carsdotcom|https://www.cars.com/shopping/results/?keyword={q}
Carvana|Autos|carvana|https://www.carvana.com/cars/{q}
CarMax|Autos|carmax|https://www.carmax.com/cars?search={q}
Edmunds|Autos|edmunds|https://www.edmunds.com/search/?q={q}
Kelley Blue Book|Autos|kbb|https://www.kbb.com/search/?q={q}
TrueCar|Autos|truecar|truecar.com
CarsDirect|Autos|carsdirect|carsdirect.com
Bring a Trailer|Autos|bringatrailer|https://bringatrailer.com/search/?s={q}
Cars & Bids|Autos|carsandbids|https://carsandbids.com/search?q={q}
Hemmings|Autos|hemmings|hemmings.com
AutoZone|Autos|autozone|https://www.autozone.com/searchresult?searchText={q}
O'Reilly Auto Parts|Autos|oreilly|https://www.oreillyauto.com/search?q={q}
Advance Auto Parts|Autos|advanceauto|https://shop.advanceautoparts.com/web/SearchResults?searchTerm={q}
NAPA Auto Parts|Autos|napa|https://www.napaonline.com/en/search?text={q}
RockAuto|Autos|rockauto|rockauto.com
Tire Rack|Autos|tirerack|https://www.tirerack.com/content/tirerack/desktop/en/search.html?query={q}
Discount Tire|Autos|discounttire|discounttire.com
Car and Driver|Autos|caranddriver|https://www.caranddriver.com/search/?q={q}
MotorTrend|Autos|motortrend|https://www.motortrend.com/search/?q={q}
Top Gear|Autos|topgear|https://www.topgear.com/search?search={q}
Tesla|Autos|tesla|tesla.com
Ford|Autos|ford|ford.com
Toyota|Autos|toyota|toyota.com
Honda|Autos|honda|honda.com
`;
SITE_DATA+=`
Weather.com|Weather & Maps|weather|https://weather.com/search/enhancedlocalsearch?where={q}
AccuWeather|Weather & Maps|accuweather|https://www.accuweather.com/en/search-locations?query={q}
Weather Underground|Weather & Maps|wunderground|https://www.wunderground.com/search?q={q}
National Weather Service|Weather & Maps|nws|weather.gov
Windy|Weather & Maps|windy|windy.com
Ventusky|Weather & Maps|ventusky|ventusky.com
Timeanddate|Weather & Maps|timeanddate|https://www.timeanddate.com/search/results.html?query={q}
Google Maps|Weather & Maps|googlemaps|https://www.google.com/maps/search/{q}
Apple Maps|Weather & Maps|applemaps|maps.apple.com
OpenStreetMap|Weather & Maps|openstreetmap|https://www.openstreetmap.org/search?query={q}
Bing Maps|Weather & Maps|bingmaps|https://www.bing.com/maps?q={q}
MapQuest|Weather & Maps|mapquest|https://www.mapquest.com/search/results?query={q}
Waze|Weather & Maps|waze|waze.com
AllTrails|Weather & Maps|alltrails|https://www.alltrails.com/search?q={q}
Gaia GPS|Weather & Maps|gaiagps|gaiagps.com
PeakFinder|Weather & Maps|peakfinder|peakfinder.com
Earthquake USGS|Weather & Maps|usgsquake|earthquake.usgs.gov
NOAA|Weather & Maps|noaa|https://www.noaa.gov/search?query={q}
Unsplash|Images & Design|unsplash|https://unsplash.com/s/photos/{q}
Pexels|Images & Design|pexels|https://www.pexels.com/search/{q}/
Pixabay|Images & Design|pixabay|https://pixabay.com/images/search/{q}/
Shutterstock|Images & Design|shutterstock|https://www.shutterstock.com/search/{q}
Getty Images|Images & Design|getty|https://www.gettyimages.com/search/2/image?phrase={q}
Adobe Stock|Images & Design|adobestock|https://stock.adobe.com/search?k={q}
iStock|Images & Design|istock|https://www.istockphoto.com/search/2/image?phrase={q}
Dreamstime|Images & Design|dreamstime|https://www.dreamstime.com/search.php?srh_field={q}
Freepik|Images & Design|freepik|https://www.freepik.com/search?query={q}
Flaticon|Images & Design|flaticon|https://www.flaticon.com/search?word={q}
Iconfinder|Images & Design|iconfinder|https://www.iconfinder.com/search?q={q}
The Noun Project|Images & Design|nounproject|https://thenounproject.com/search/icons/?q={q}
Font Awesome Icons|Images & Design|fontawesome|https://fontawesome.com/search?q={q}
Google Fonts|Images & Design|googlefonts|https://fonts.google.com/?query={q}
DaFont|Images & Design|dafont|https://www.dafont.com/search.php?q={q}
Behance|Images & Design|behance|https://www.behance.net/search/projects?search={q}
Dribbble|Images & Design|dribbble|https://dribbble.com/search/{q}
ArtStation|Images & Design|artstation|https://www.artstation.com/search?query={q}
DeviantArt|Images & Design|deviantart|https://www.deviantart.com/search?q={q}
Canva Templates|Images & Design|canva|https://www.canva.com/templates/search/{q}/
Figma Community|Images & Design|figma|https://www.figma.com/community/search?query={q}
Coolors Palettes|Images & Design|coolors|https://coolors.co/palettes/trending/{q}
Color Hunt|Images & Design|colorhunt|https://colorhunt.co/palettes/{q}
Giphy|Images & Design|giphy|https://giphy.com/search/{q}
Tenor GIFs|Images & Design|tenor|https://tenor.com/search/{q}
Imgur|Images & Design|imgur|https://imgur.com/search?q={q}
Wallhaven|Images & Design|wallhaven|https://wallhaven.cc/search?q={q}
Openverse|Images & Design|openverse|https://wordpress.org/openverse/search/?q={q}
Wikimedia Commons|Images & Design|commons|https://commons.wikimedia.org/w/index.php?search={q}
NASA Image Library|Images & Design|nasaimages|https://images.nasa.gov/search-results?q={q}
Amazon Books|Books|amazonbooks|https://www.amazon.com/s?k={q}&i=stripbooks
Barnes & Noble|Books|barnesnoble|https://www.barnesandnoble.com/s/{q}
Bookshop.org|Books|bookshop|https://bookshop.org/search?keywords={q}
ThriftBooks|Books|thriftbooks|https://www.thriftbooks.com/browse/?b.search={q}
AbeBooks|Books|abebooks|https://www.abebooks.com/servlet/SearchResults?kn={q}
Alibris|Books|alibris|https://www.alibris.com/booksearch?keyword={q}
Better World Books|Books|betterworldbooks|https://www.betterworldbooks.com/search/results?q={q}
Powell's Books|Books|powells|https://www.powells.com/searchresults?keyword={q}
Strand Book Store|Books|strand|https://www.strandbooks.com/search/?q={q}
Waterstones|Books|waterstones|https://www.waterstones.com/books/search/term/{q}
Foyles|Books|foyles|foyles.co.uk
Audible|Books|audible|https://www.audible.com/search?keywords={q}
Libro.fm|Books|librofm|https://libro.fm/search?q={q}
Libby Library App|Books|libby|libbyapp.com
Hoopla Digital|Books|hoopla|hoopladigital.com
Internet Archive Books|Books|archivebooks|https://archive.org/search?query={q}&and[]=mediatype%3A%22texts%22
Standard Ebooks|Books|standardebooks|https://standardebooks.org/ebooks?query={q}
ManyBooks|Books|manybooks|https://manybooks.net/search-book?search={q}
Smashwords|Books|smashwords|smashwords.com
Kobo|Books|kobo|https://www.kobo.com/us/en/search?query={q}
Apple Books|Books|applebooks|books.apple.com
Google Play Books|Books|googleplaybooks|https://play.google.com/store/search?q={q}&c=books
StoryGraph|Books|storygraph|app.thestorygraph.com
LibraryThing|Books|librarything|https://www.librarything.com/search.php?search={q}
Fantastic Fiction|Books|fantasticfiction|https://www.fantasticfiction.com/search/?q={q}
Publishers Weekly|Books|publishersweekly|publishersweekly.com
Kirkus Reviews|Books|kirkus|https://www.kirkusreviews.com/search/?q={q}
IMDb|Movies & TV|imdb|https://www.imdb.com/find/?q={q}
Rotten Tomatoes|Movies & TV|rottentomatoes|https://www.rottentomatoes.com/search?search={q}
TMDB|Movies & TV|tmdb|https://www.themoviedb.org/search?query={q}
Trakt|Movies & TV|trakt|https://trakt.tv/search?query={q}
JustWatch|Movies & TV|justwatch|https://www.justwatch.com/us/search?q={q}
Reelgood|Movies & TV|reelgood|reelgood.com
Box Office Mojo|Movies & TV|boxofficemojo|https://www.boxofficemojo.com/search/?q={q}
The Numbers Box Office|Movies & TV|thenumbers|https://www.the-numbers.com/search?searchterm={q}
AFI Catalog|Movies & TV|afi|catalog.afi.com
BFI Collections|Movies & TV|bfi|bfi.org.uk
Criterion Collection|Movies & TV|criterion|https://www.criterion.com/search?q={q}
Turner Classic Movies|Movies & TV|tcm|tcm.com
AllMovie|Movies & TV|allmovie|https://www.allmovie.com/search/all/{q}
TV Guide|Movies & TV|tvguide|https://www.tvguide.com/search/?q={q}
Variety|Movies & TV|variety|https://variety.com/results/#?q={q}
Hollywood Reporter|Movies & TV|hollywoodreporter|https://www.hollywoodreporter.com/search/?q={q}
Deadline Hollywood|Movies & TV|deadline|https://deadline.com/results/#?q={q}
IndieWire|Movies & TV|indiewire|https://www.indiewire.com/search/?q={q}
RogerEbert.com|Movies & TV|rogerebert|https://www.rogerebert.com/search?q={q}
Anime News Network|Movies & TV|animenewsnetwork|animenewsnetwork.com
MyAnimeList|Movies & TV|myanimelist|https://myanimelist.net/search/all?q={q}
AniList|Movies & TV|anilist|https://anilist.co/search/anime?search={q}
Kitsu Anime|Movies & TV|kitsu|kitsu.app
arXiv|Science|arxiv|https://arxiv.org/search/?query={q}&searchtype=all
Google Scholar|Science|scholar|https://scholar.google.com/scholar?q={q}
Semantic Scholar|Science|semanticscholar|https://www.semanticscholar.org/search?q={q}
ResearchGate|Science|researchgate|researchgate.net
Crossref|Science|crossref|https://search.crossref.org/search/works?q={q}
NASA|Science|nasa|https://www.nasa.gov/search/?q={q}
ESA|Science|esa|https://www.esa.int/esasearch?q={q}
CERN|Science|cern|cern.ch
Nature Journal|Science|nature|https://www.nature.com/search?q={q}
Science Magazine|Science|sciencemag|https://www.science.org/search?query={q}
PLOS ONE|Science|plos|https://journals.plos.org/plosone/search?q={q}
bioRxiv|Science|biorxiv|https://www.biorxiv.org/search/{q}
medRxiv|Science|medrxiv|https://www.medrxiv.org/search/{q}
SSRN|Science|ssrn|ssrn.com
JSTOR|Science|jstor|https://www.jstor.org/action/doBasicSearch?Query={q}
ScienceDirect|Science|sciencedirect|sciencedirect.com
SpringerLink|Science|springer|https://link.springer.com/search?query={q}
Wiley Online Library|Science|wiley|https://onlinelibrary.wiley.com/action/doSearch?AllField={q}
IEEE Xplore|Science|ieee|ieeexplore.ieee.org
ACM Digital Library|Science|acm|https://dl.acm.org/action/doSearch?AllField={q}
ORCID|Science|orcid|https://orcid.org/orcid-search/search?searchQuery={q}
OpenAlex|Science|openalex|https://openalex.org/works?search={q}
CORE Research|Science|core|https://core.ac.uk/search?q={q}
BASE Search|Science|base|base-search.net
Europe PMC|Science|europepmc|https://europepmc.org/search?query={q}
ChemSpider|Science|chemspider|chemspider.com
PubChem|Science|pubchem|https://pubchem.ncbi.nlm.nih.gov/#query={q}
UniProt|Science|uniprot|https://www.uniprot.org/uniprotkb?query={q}
NCBI|Science|ncbi|https://www.ncbi.nlm.nih.gov/search/all/?term={q}
USGS|Science|usgs|https://www.usgs.gov/search?search_api_fulltext={q}
Smithsonian Institution|Science|smithsonianinst|https://www.si.edu/search?edan_q={q}
USA.gov|Government|usagov|https://www.usa.gov/search?query={q}
White House|Government|whitehouse|https://www.whitehouse.gov/?s={q}
Congress.gov|Government|congress|https://www.congress.gov/search?q={q}
GovInfo|Government|govinfo|https://www.govinfo.gov/search?query={q}
Federal Register|Government|federalregister|https://www.federalregister.gov/documents/search?conditions%5Bterm%5D={q}
Regulations.gov|Government|regulations|https://www.regulations.gov/search?searchTerm={q}
IRS|Government|irs|https://www.irs.gov/search?q={q}
Social Security Administration|Government|ssa|https://www.ssa.gov/search/?query={q}
Medicare.gov|Government|medicare|medicare.gov
HealthCare.gov|Government|healthcaregov|healthcare.gov
State Department|Government|statedept|https://www.state.gov/?s={q}
Department of Defense|Government|dod|https://www.defense.gov/Search/?q={q}
FBI|Government|fbi|https://www.fbi.gov/search?SearchableText={q}
CIA|Government|cia|https://www.cia.gov/search/?q={q}
FTC|Government|ftc|https://www.ftc.gov/search?search={q}
Consumer Financial Protection Bureau|Government|cfpb|https://www.consumerfinance.gov/search/?q={q}
EPA|Government|epa|https://www.epa.gov/search?query={q}
Department of Education|Government|edgov|https://www.ed.gov/search?q={q}
Department of Labor|Government|dol|https://www.dol.gov/search?query={q}
OSHA|Government|osha|https://www.osha.gov/search?search_api_fulltext={q}
Patent Search USPTO|Government|uspto|uspto.gov
Google Patents|Government|googlepatents|https://patents.google.com/?q={q}
CourtListener|Government|courtlistener|https://www.courtlistener.com/?q={q}
Justia Law|Government|justia|https://law.justia.com/search?q={q}
Cornell Legal Information Institute|Government|cornelllii|https://www.law.cornell.edu/search/site/{q}
`;
SITE_DATA+=`
Notion Templates|Tech & Productivity|notion|https://www.notion.com/templates/search?query={q}
Google Drive Help|Tech & Productivity|googledrivehelp|support.google.com
Microsoft Support|Tech & Productivity|microsoftsupport|https://support.microsoft.com/en-us/search/results?query={q}
Apple Support|Tech & Productivity|applesupport|https://support.apple.com/kb/index?page=search&q={q}
Samsung Support|Tech & Productivity|samsungsupport|samsung.com
Dell Support|Tech & Productivity|dellsupport|dell.com
HP Support|Tech & Productivity|hpsupport|hp.com
Lenovo Support|Tech & Productivity|lenovosupport|lenovo.com
iFixit|Tech & Productivity|ifixit|https://www.ifixit.com/Search?query={q}
Tom's Guide|Tech & Productivity|tomsguide|https://www.tomsguide.com/search?searchTerm={q}
PCWorld|Tech & Productivity|pcworld|https://www.pcworld.com/search?q={q}
How-To Geek|Tech & Productivity|howtogeek|https://www.howtogeek.com/search/?q={q}
Lifehacker|Tech & Productivity|lifehacker|https://lifehacker.com/search?q={q}
MakeUseOf|Tech & Productivity|makeuseof|https://www.makeuseof.com/search/?q={q}
Android Central|Tech & Productivity|androidcentral|https://www.androidcentral.com/search?query={q}
9to5Mac|Tech & Productivity|9to5mac|https://9to5mac.com/?s={q}
MacRumors|Tech & Productivity|macrumors|https://www.macrumors.com/search/?q={q}
Windows Central|Tech & Productivity|windowscentral|https://www.windowscentral.com/search?query={q}
XDA Developers|Tech & Productivity|xda|https://www.xda-developers.com/search/{q}/
GSMArena|Tech & Productivity|gsmarena|https://www.gsmarena.com/results.php3?sQuickSearch=yes&sName={q}
PhoneArena|Tech & Productivity|phonearena|https://www.phonearena.com/search?term={q}
RTINGS|Tech & Productivity|rtings|https://www.rtings.com/search?q={q}
Wirecutter|Tech & Productivity|wirecutter|https://www.nytimes.com/wirecutter/search/?q={q}
Consumer Reports|Tech & Productivity|consumerreports|consumerreports.org
AlternativeTo|Tech & Productivity|alternativeto|https://alternativeto.net/browse/search/?q={q}
Slant Comparisons|Tech & Productivity|slant|slant.co
Similarweb|Tech & Productivity|similarweb|similarweb.com
BuiltWith|Tech & Productivity|builtwith|builtwith.com
Whois Lookup|Tech & Productivity|whois|who.is
DownDetector|Tech & Productivity|downdetector|downdetector.com
Have I Been Pwned|Tech & Productivity|hibp|haveibeenpwned.com
VirusTotal|Tech & Productivity|virustotal|virustotal.com
Speedtest by Ookla|Tech & Productivity|speedtest|speedtest.net
Zapier Apps|Tech & Productivity|zapier|https://zapier.com/apps/search?q={q}
IFTTT Applets|Tech & Productivity|ifttt|https://ifttt.com/search/query/{q}
Airtable Universe|Tech & Productivity|airtable|airtable.com
Trello Templates|Tech & Productivity|trello|trello.com
Asana Templates|Tech & Productivity|asana|asana.com
Monday.com Templates|Tech & Productivity|monday|monday.com
Angi Home Services|Local & Services|angi|https://www.angi.com/search?query={q}
Thumbtack|Local & Services|thumbtack|https://www.thumbtack.com/k/{q}/near-me/
Taskrabbit|Local & Services|taskrabbit|taskrabbit.com
HomeAdvisor|Local & Services|homeadvisor|homeadvisor.com
Yellow Pages|Local & Services|yellowpages|https://www.yellowpages.com/search?search_terms={q}
Whitepages|Local & Services|whitepages|whitepages.com
Foursquare City Guide|Local & Services|foursquare|foursquare.com
Viator Tours|Local & Services|viator|https://www.viator.com/search/{q}
GetYourGuide|Local & Services|getyourguide|https://www.getyourguide.com/s/?q={q}
Klook Activities|Local & Services|klook|https://www.klook.com/en-US/search/result/?query={q}
Ticketmaster|Local & Services|ticketmaster|https://www.ticketmaster.com/search?q={q}
StubHub|Local & Services|stubhub|https://www.stubhub.com/search?q={q}
SeatGeek|Local & Services|seatgeek|https://seatgeek.com/search?q={q}
Vivid Seats|Local & Services|vividseats|vividseats.com
AXS Tickets|Local & Services|axs|axs.com
Charity Navigator|Local & Services|charitynavigator|https://www.charitynavigator.org/search?q={q}
GoFundMe|Local & Services|gofundme|https://www.gofundme.com/s?q={q}
Kickstarter|Local & Services|kickstarter|https://www.kickstarter.com/discover/advanced?term={q}
Indiegogo|Local & Services|indiegogo|https://www.indiegogo.com/explore/all?project_type=all&project_timing=all&sort=trending&q={q}
Patreon Creators|Local & Services|patreon|https://www.patreon.com/search?q={q}
`;
(function(){
  var lines=SITE_DATA.split('\n');
  for(var i=0;i<lines.length;i++){
    var line=lines[i].trim();if(!line)continue;
    var p=line.split('|');if(p.length!==4)continue;
    (function(name,cat,bang,target){
      var direct=target.indexOf('{q}')!==-1;
      var domain=direct?target.replace(/^https?:\/\//,'').split('/')[0]:target;
      var desc=direct?('Search '+name+' ('+domain+') in a new tab. Bang label: !'+bang+'.')
                     :('Search '+name+' via a DuckDuckGo site:'+domain+' search in a new tab (fallback, because no direct search URL is used here). Bang label: !'+bang+'.');
      add(nid(),SITE_ICON[cat]||'🔎','Search '+name,'Site Search · '+cat,desc,function(el){
        el.innerHTML='<label class="q-label">Search '+esc(name)+' &nbsp;·&nbsp; !'+esc(bang)+(direct?'':' &nbsp;·&nbsp; via DuckDuckGo site: search')+'</label>'
          +'<div class="q-row" style="gap:8px;flex-wrap:wrap"><input class="q-in" type="text" placeholder="Type a query for '+esc(name)+'…" style="flex:1 1 220px">'
          +'<button class="q-btn" type="button">Open search ↗</button></div>'
          +'<div class="q-out" style="margin-top:10px;word-break:break-all"></div>';
        var inp=el.querySelector('.q-in'),btn=el.querySelector('.q-btn'),out=el.querySelector('.q-out');
        function url(){var q=inp.value.trim();if(!q)return '';
          return direct?target.split('{q}').join(encodeURIComponent(q))
                       :'https://duckduckgo.com/?q='+encodeURIComponent('site:'+domain+' '+q);}
        function preview(){var u=url();out.textContent=u?('Destination: '+u):'Type a query, then press Enter or Open search.';}
        function go(){var u=url();if(!u){out.textContent='Please type a query first.';inp.focus();return;}
          window.open(u,'_blank','noopener');}
        inp.addEventListener('input',preview);
        inp.addEventListener('keydown',function(e){if(e.key==='Enter')go();});
        btn.addEventListener('click',go);preview();
      });
    })(p[0],p[1],p[2],p[3]);
  }
})();
var COUNT_A=seq;

/* ================= B. AI PROMPT TOOLS =================
   Data lines: Title|Category|Input label|Prompt template using {input} and {extra}.
   Each task is crossed with 8 output styles below, giving distinct named tools.
   Answers stream from POST /api/ai as NDJSON lines of {content}. */
var AI_ICON={'Writing':'✍️','Coding':'💻','Business':'💼','Marketing':'📣','Study':'🎓','Career':'🧭','Creative':'🎨','Data':'📊','Communication':'💬','Productivity':'⏱️','Research':'🔍','Health Info':'🩺','Legal Info':'⚖️','Finance Info':'💵','Home & Life':'🏡'};
var AI_STYLES=[
 ['Concise','Keep the answer concise and direct; cut filler and repetition.','a concise, no-filler result'],
 ['Detailed','Be thorough and detailed; cover the important nuances and edge cases.','a thorough, detailed result'],
 ['Step-by-Step','Present the answer as clear numbered steps in the order they should be done.','a numbered step-by-step result'],
 ['Beginner-Friendly','Explain for a complete beginner; define jargon in plain words and avoid assuming background knowledge.','a beginner-friendly result with jargon explained'],
 ['With Examples','Include concrete worked examples that show exactly what good output looks like.','a result illustrated with concrete examples'],
 ['Checklist Format','Present the answer mainly as a tickable checklist grouped under short headings.','a grouped checklist you can tick off'],
 ['Table Format','Use a Markdown table where it genuinely helps comparison or structure; if a table does not fit, use short headed sections instead.','a table-structured result where a table fits'],
 ['Action Plan','End with a prioritized action plan: what to do first, next, and later, with rough time estimates.','a result ending in a prioritized action plan']];
var AI_DATA=`
Blog Post Writer|Writing|Blog topic and target reader|Write an engaging blog post about {input}. Open with a hook, use clear subheadings, and end with a takeaway. Extra details: {extra}
Essay Outline Builder|Writing|Essay question or thesis|Create a strong essay outline for {input}, with a thesis statement, topic sentences, and evidence ideas for each paragraph. Extra details: {extra}
Story Opening Writer|Writing|Genre, setting, and main character|Write a gripping opening scene (about 400 words) for a story with these ingredients: {input}. Extra details: {extra}
Poem Writer|Writing|Subject, mood, and preferred form|Write an original poem about {input} in the requested form and mood, with vivid imagery and no cliches. Extra details: {extra}
Speech Writer|Writing|Occasion, audience, and key message|Write a speech for {input}. Make it warm, memorable, and about 3 minutes when spoken aloud unless told otherwise. Extra details: {extra}
Cover Letter Writer|Writing|Job title, company, and your experience|Write a tailored cover letter for {input}. Sound confident and specific, not generic, and keep it to one page. Extra details: {extra}
Resume Bullet Improver|Writing|Your current resume bullet points|Rewrite these resume bullets to be quantified and achievement-focused: {input}. Extra details: {extra}
Product Description Writer|Writing|Product name, features, and buyer|Write a persuasive product description for {input}, leading with benefits and handling the main buyer objection. Extra details: {extra}
Headline Generator|Writing|Topic and audience|Generate 15 varied headlines about {input}, ranging from clear to curiosity-driven, and note which style each uses. Extra details: {extra}
Paraphraser|Writing|Text to paraphrase|Paraphrase this text so it says the same thing in fresh wording and a natural voice: {input}. Extra details: {extra}
Grammar & Clarity Fixer|Writing|Text to fix|Correct grammar, punctuation, and clarity in this text, then briefly list the main changes you made: {input}. Extra details: {extra}
Summarizer|Writing|Text to summarize|Summarize this text faithfully, preserving key facts, numbers, and conclusions: {input}. Extra details: {extra}
Email Drafter|Writing|Who it is to and what you need to say|Draft a polished email about {input}, with a clear subject line and a specific call to action. Extra details: {extra}
Apology Letter Writer|Writing|What happened and who it affected|Write a sincere apology for {input} that takes responsibility, explains the fix, and does not make excuses. Extra details: {extra}
Thank-You Note Writer|Writing|Who you are thanking and why|Write a warm, specific thank-you note for {input}. Extra details: {extra}
Book Blurb Writer|Writing|Book premise, genre, and audience|Write a back-cover blurb for a book described as: {input}. Hook fast and end on a question or tension. Extra details: {extra}
Code Explainer|Coding|Code snippet and language|Explain what this code does, line by line where it matters, and flag any bugs or risks: {input}. Extra details: {extra}
Bug Debugger|Coding|Code plus the error message or wrong behavior|Debug this problem: {input}. Identify the likely root cause first, then give the fixed code and how to verify the fix. Extra details: {extra}
Function Writer|Coding|What the function should do and the language|Write a clean, well-tested function that does this: {input}. Include usage examples and edge cases. Extra details: {extra}
Regex Builder|Coding|Pattern you want to match, with examples|Build a regular expression for {input}, explain each part, and give matching and non-matching examples. Extra details: {extra}
SQL Query Writer|Coding|Tables, columns, and what you want to retrieve|Write an SQL query for {input}, explain the joins and filters, and note performance considerations. Extra details: {extra}
API Design Helper|Coding|Resource and operations needed|Design a REST API for {input}, with endpoints, request and response examples, status codes, and error format. Extra details: {extra}
Code Reviewer|Coding|Code to review|Review this code for correctness, readability, performance, and security; rank findings by severity: {input}. Extra details: {extra}
Refactoring Coach|Coding|Code to refactor|Refactor this code for clarity without changing behavior, and explain each change: {input}. Extra details: {extra}
Unit Test Writer|Coding|Function or module to test|Write thorough unit tests for {input}, covering happy paths, boundaries, and failure cases. Extra details: {extra}
Algorithm Chooser|Coding|Problem and input size constraints|Recommend an algorithm and data structure for {input}, with time and space complexity and trade-offs. Extra details: {extra}
Git Command Helper|Coding|What you want to do in Git|Give the exact Git commands to {input}, explain what each does, and warn about anything destructive. Extra details: {extra}
Shell Script Writer|Coding|Task to automate and operating system|Write a safe shell script to {input}, with error handling and a dry-run option where sensible. Extra details: {extra}
CSS Layout Helper|Coding|Layout you want to build|Write modern CSS (flexbox or grid) to build this layout: {input}. Explain the key properties. Extra details: {extra}
Accessibility Auditor|Coding|HTML or UI description|Audit this interface for accessibility issues (labels, contrast, keyboard, focus order) and give fixes: {input}. Extra details: {extra}
Performance Optimizer|Coding|Slow code or page description|Diagnose likely performance bottlenecks in {input} and give prioritized optimizations with expected impact. Extra details: {extra}
Documentation Writer|Coding|Code or feature to document|Write clear developer documentation for {input}, with overview, examples, parameters, and common pitfalls. Extra details: {extra}
Business Plan Outliner|Business|Business idea, customer, and revenue model|Create a business plan outline for {input}, covering market, offer, pricing, channels, costs, and milestones. Extra details: {extra}
SWOT Analyzer|Business|Company or product to analyze|Produce a SWOT analysis for {input} with specific, evidence-based points rather than generic ones. Extra details: {extra}
Competitor Comparison|Business|Your offer and main competitors|Compare {input} on positioning, pricing, strengths, and gaps, and suggest where to differentiate. Extra details: {extra}
Pricing Strategy Helper|Business|Product, costs, and target customer|Suggest pricing tiers and a pricing rationale for {input}, including anchoring and discount guardrails. Extra details: {extra}
Meeting Agenda Builder|Business|Meeting purpose, attendees, and duration|Build a timed meeting agenda for {input}, with owners, decisions needed, and pre-reads. Extra details: {extra}
Meeting Notes Summarizer|Business|Raw meeting notes or transcript|Turn these notes into decisions, action items with owners, and open questions: {input}. Extra details: {extra}
Pitch Deck Outline|Business|Startup idea and audience|Outline a pitch deck for {input}, slide by slide, with the one message each slide must land. Extra details: {extra}
Elevator Pitch Writer|Business|What you do and for whom|Write three elevator pitches (10, 30, and 60 seconds) for {input}. Extra details: {extra}
Customer Persona Builder|Business|Product and who buys it|Build two or three realistic customer personas for {input}, with goals, pains, objections, and buying triggers. Extra details: {extra}
Risk Register Builder|Business|Project or venture description|List the main risks for {input} with likelihood, impact, early warning signs, and mitigations. Extra details: {extra}
OKR Writer|Business|Team goal for the quarter|Write measurable OKRs for {input}, with an objective and 3 to 5 key results that are outcomes, not tasks. Extra details: {extra}
Process Improver|Business|Current process description|Redesign this process to remove bottlenecks and handoffs, and estimate the time saved: {input}. Extra details: {extra}
Negotiation Prep|Business|What you are negotiating and with whom|Prepare a negotiation plan for {input}: interests, BATNA, opening, concessions to trade, and phrases to use. Extra details: {extra}
Vendor Evaluation|Business|Vendors and selection criteria|Create a vendor evaluation scorecard and questions to ask for {input}. Extra details: {extra}
`;
AI_DATA+=`
Social Post Writer|Marketing|Product or message and platform|Write 5 scroll-stopping social posts about {input}, each with a different hook and a call to action. Extra details: {extra}
Ad Copy Writer|Marketing|Offer, audience, and main benefit|Write ad copy variants for {input}: three headlines, three primary texts, and one call to action each. Extra details: {extra}
SEO Keyword Planner|Marketing|Topic, site type, and audience|Suggest keyword clusters for {input} grouped by search intent, with content ideas for each cluster. Extra details: {extra}
SEO Title & Meta Writer|Marketing|Page topic and target keyword|Write 8 SEO title tags and meta descriptions for {input}, within sensible character limits. Extra details: {extra}
Email Campaign Writer|Marketing|Campaign goal, audience, and offer|Write a 3-email campaign for {input} with subject lines, preview text, body, and one clear call to action per email. Extra details: {extra}
Landing Page Copywriter|Marketing|Offer, audience, and proof points|Write landing page copy for {input}: headline, subhead, benefits, social proof placeholders, FAQ, and call to action. Extra details: {extra}
Brand Voice Definer|Marketing|Brand, audience, and personality words|Define a brand voice for {input} with do and do-not examples of the same message written both ways. Extra details: {extra}
Content Calendar Planner|Marketing|Niche, platforms, and posting frequency|Plan a 4-week content calendar for {input} with themes, formats, and hooks. Extra details: {extra}
Hashtag Strategist|Marketing|Post topic and platform|Suggest hashtag groups for {input} by reach size and explain how to rotate them. Extra details: {extra}
Video Script Writer|Marketing|Video topic, length, and platform|Write a video script about {input} with a 3-second hook, beats with timestamps, and an end-screen call to action. Extra details: {extra}
Podcast Outline Writer|Marketing|Episode topic and guest if any|Outline a podcast episode on {input} with segments, questions, and listener takeaways. Extra details: {extra}
Press Release Writer|Marketing|Announcement, company, and key facts|Write a press release for {input} in standard format with a quotable spokesperson line. Extra details: {extra}
Concept Explainer|Study|Concept you want to understand|Explain {input} clearly, starting with the intuition, then the formal definition, then a real-world example. Extra details: {extra}
Flashcard Maker|Study|Topic or pasted notes|Create flashcards (question then answer) covering the key facts in {input}. Extra details: {extra}
Quiz Maker|Study|Topic and difficulty level|Create a quiz on {input} with questions first and an answer key with explanations at the end. Extra details: {extra}
Study Plan Builder|Study|Subject, exam date, and hours per day|Build a realistic study plan for {input} using spaced repetition and active recall, with daily sessions. Extra details: {extra}
Math Problem Solver|Study|Math problem|Solve this math problem step by step, showing the systematic method rather than guessing: {input}. Extra details: {extra}
Essay Feedback Coach|Study|Your essay draft|Give constructive feedback on this essay: argument, structure, evidence, and style, with example rewrites: {input}. Extra details: {extra}
Language Tutor|Study|Language, your level, and goal|Teach me {input} with a mini-lesson, useful phrases with pronunciation hints, and a short practice exercise. Extra details: {extra}
Vocabulary Builder|Study|Topic or word list|Teach the most useful vocabulary for {input} with meanings, example sentences, and memory hooks. Extra details: {extra}
History Timeline Builder|Study|Event, era, or person|Build an annotated timeline for {input} explaining causes and consequences, not just dates. Extra details: {extra}
Science Experiment Designer|Study|Question you want to test|Design a safe experiment to test {input}, with hypothesis, variables, controls, and how to analyze results. Extra details: {extra}
Book Summary & Lessons|Study|Book title and author|Summarize the key ideas and practical lessons of {input}, and note who should read it. Extra details: {extra}
Exam Answer Coach|Study|Exam question and your draft answer|Improve this exam answer: {input}. Show what markers reward and rewrite it to score higher. Extra details: {extra}
Mnemonic Maker|Study|List or facts to memorize|Create memorable mnemonics for {input} and explain how each one encodes the facts. Extra details: {extra}
Socratic Tutor|Study|Topic you want to learn by questioning|Tutor me on {input} Socratically: ask one question at a time, wait for my answer, and correct misconceptions gently. Extra details: {extra}
Interview Prep Coach|Career|Role, company, and your background|Prepare me for an interview for {input}: likely questions, strong answer frameworks, and questions to ask them. Extra details: {extra}
STAR Story Builder|Career|A work achievement or challenge|Turn this experience into a STAR interview story with measurable results: {input}. Extra details: {extra}
Career Change Planner|Career|Current role and target role|Plan a career change from {input}, mapping transferable skills, gaps, and a 90-day learning plan. Extra details: {extra}
Salary Negotiation Script|Career|Role, offer details, and your target|Write a salary negotiation script for {input} that is firm, polite, and based on market value. Extra details: {extra}
LinkedIn Profile Improver|Career|Your current headline and summary|Rewrite this LinkedIn profile to attract recruiters for the target role: {input}. Extra details: {extra}
Performance Review Writer|Career|Your accomplishments this period|Write a self-review based on {input}, tying achievements to business impact and naming growth areas honestly. Extra details: {extra}
Promotion Case Builder|Career|Current role, target level, and evidence|Build a promotion case for {input} structured around scope, impact, and leadership evidence. Extra details: {extra}
Networking Message Writer|Career|Who you want to reach and why|Write a short, non-spammy networking message for {input} with a specific, easy-to-answer ask. Extra details: {extra}
Job Description Writer|Career|Role, team, and must-have skills|Write an inclusive job description for {input} with outcomes for the first 6 months. Extra details: {extra}
Skills Gap Analyzer|Career|Target job description and your skills|Analyze the gap between my skills and this role: {input}. Prioritize what to learn first. Extra details: {extra}
Character Creator|Creative|Genre and role in the story|Create a memorable character for {input} with wants, wounds, voice, and a contradiction that drives scenes. Extra details: {extra}
World Builder|Creative|Setting idea and tone|Build a fictional world around {input}: geography, rules, factions, conflicts, and story hooks. Extra details: {extra}
Plot Outline Writer|Creative|Premise and genre|Outline a plot for {input} with act structure, turning points, and a satisfying ending setup. Extra details: {extra}
Dialogue Writer|Creative|Characters, situation, and subtext|Write a dialogue scene for {input} where the subtext differs from what is said aloud. Extra details: {extra}
Song Lyric Writer|Creative|Theme, genre, and mood|Write original song lyrics about {input} with verse, chorus, and bridge structure. Extra details: {extra}
Joke & Comedy Writer|Creative|Topic and audience|Write clean, original jokes about {input} in varied styles, and mark the strongest three. Extra details: {extra}
Name Generator|Creative|What needs naming and the vibe|Generate 25 name ideas for {input}, grouped by style, with a note on connotations. Extra details: {extra}
Slogan Generator|Creative|Brand or cause and key promise|Generate 20 slogans for {input}, from literal to playful, and pick the top three with reasons. Extra details: {extra}
Image Prompt Writer|Creative|Subject, style, and mood|Write a detailed image-generation prompt for {input}, covering composition, lighting, lens or medium, and negative prompts. Extra details: {extra}
Video Idea Generator|Creative|Channel niche and audience|Generate 15 video ideas for {input} with titles, hooks, and why each would perform. Extra details: {extra}
Game Design Brainstorm|Creative|Genre, platform, and core mechanic|Brainstorm a game concept around {input}: core loop, progression, art direction, and monetization that respects players. Extra details: {extra}
Recipe Inventor|Creative|Ingredients you have and dietary needs|Invent a tasty recipe using {input}, with quantities, timings, and substitutions. Extra details: {extra}
`;
AI_DATA+=`
Data Insight Finder|Data|Pasted data or description of dataset|Analyze this data and surface the most important patterns, outliers, and caveats: {input}. Extra details: {extra}
Chart Chooser|Data|Variables and message you want to show|Recommend the best chart type for {input}, with axis, labeling, and accessibility advice. Extra details: {extra}
Spreadsheet Formula Helper|Data|What the formula should calculate and sheet layout|Write spreadsheet formulas (Excel and Google Sheets) to {input}, and explain each function used. Extra details: {extra}
Statistics Explainer|Data|Statistical concept or result to interpret|Explain and interpret {input} in plain language, including what it does not prove. Extra details: {extra}
Survey Designer|Data|What you want to learn and from whom|Design a survey for {input} with unbiased questions, sensible scales, and an analysis plan. Extra details: {extra}
A/B Test Planner|Data|Change you want to test and primary metric|Plan an A/B test for {input}: hypothesis, sample size reasoning, duration, and decision rule. Extra details: {extra}
Data Cleaning Plan|Data|Dataset description and quality problems|Give a step-by-step data cleaning plan for {input}, including validation checks. Extra details: {extra}
KPI Definer|Data|Team or product and its goals|Define a small set of KPIs for {input} with exact formulas, targets, and anti-gaming guardrails. Extra details: {extra}
Forecast Sanity Checker|Data|Forecast, assumptions, and history|Stress-test this forecast: {input}. Identify fragile assumptions and give a range-based alternative. Extra details: {extra}
Dashboard Spec Writer|Data|Audience and decisions the dashboard supports|Write a dashboard specification for {input}: metrics, filters, layout, and refresh cadence. Extra details: {extra}
Difficult Conversation Coach|Communication|Situation and relationship|Help me plan a difficult conversation about {input}: opening line, key points, likely reactions, and de-escalation phrases. Extra details: {extra}
Feedback Giver|Communication|Behavior to address and context|Draft constructive feedback about {input} using observation, impact, and request, without attacking character. Extra details: {extra}
Boundary Setter|Communication|Boundary you need to set|Write a kind but firm message setting this boundary: {input}. Offer a short and a fuller version. Extra details: {extra}
Conflict Mediator|Communication|Both sides of a disagreement|Mediate this conflict fairly: {input}. Summarize each side, find shared interests, and propose options. Extra details: {extra}
Customer Support Reply|Communication|Customer message and your policy|Draft a helpful support reply to {input} that solves the problem and keeps trust. Extra details: {extra}
Complaint Letter Writer|Communication|Company, problem, and resolution wanted|Write a firm, factual complaint letter about {input} with a specific remedy and deadline. Extra details: {extra}
Decline Politely Writer|Communication|Invitation or request to decline|Write graceful ways to decline {input} without burning the relationship. Extra details: {extra}
Follow-Up Message Writer|Communication|What you are following up on and with whom|Write a polite, effective follow-up about {input} that adds value rather than just checking in. Extra details: {extra}
Text Message Polisher|Communication|Draft message and relationship|Polish this message so it lands as intended, and offer a warmer and a firmer variant: {input}. Extra details: {extra}
Toast & Tribute Writer|Communication|Person, occasion, and memories|Write a heartfelt toast for {input} that is personal, funny in one spot, and ends memorably. Extra details: {extra}
Day Planner|Productivity|Tasks, deadlines, and available hours|Plan my day around {input}, sequencing deep work, breaks, and admin realistically. Extra details: {extra}
Priority Sorter|Productivity|Your task list|Sort these tasks by impact and urgency, flag what to drop or delegate, and justify the top three: {input}. Extra details: {extra}
Habit Builder|Productivity|Habit you want and current routine|Design a habit plan for {input} using cues, tiny starting steps, and a recovery plan for missed days. Extra details: {extra}
Focus Session Coach|Productivity|Task you keep avoiding|Help me start {input} with a 25-minute focus plan, first physical step, and distraction defenses. Extra details: {extra}
Inbox Triage Helper|Productivity|Pasted email subjects or summaries|Triage these emails into reply now, schedule, delegate, and archive, with draft replies for the urgent ones: {input}. Extra details: {extra}
Goal Setter|Productivity|Goal area and timeframe|Turn {input} into SMART goals with milestones, leading indicators, and weekly reviews. Extra details: {extra}
Decision Maker|Productivity|Decision and options you are weighing|Help me decide {input}: criteria, weighted scoring, risks, and what would change the answer. Extra details: {extra}
Weekly Review Coach|Productivity|What happened this week|Run a weekly review based on {input}: wins, lessons, unfinished items, and next week priorities. Extra details: {extra}
Research Question Refiner|Research|Broad topic of interest|Refine {input} into researchable questions with scope, variables, and feasible methods. Extra details: {extra}
Literature Review Outliner|Research|Topic and key papers if known|Outline a literature review on {input}, organized by themes and debates rather than paper by paper. Extra details: {extra}
Source Evaluator|Research|Source or claim to evaluate|Evaluate the credibility of {input}: author, evidence, incentives, corroboration, and red flags. Extra details: {extra}
Argument Mapper|Research|Claim or debate topic|Map the strongest arguments for and against {input}, steelmanning each side with evidence quality notes. Extra details: {extra}
Fact-Check Helper|Research|Claim you want checked|Assess this claim carefully: {input}. Separate what is known, uncertain, and false, and say what evidence would settle it. Extra details: {extra}
Interview Question Designer|Research|Topic and who you will interview|Design interview questions about {input} that avoid leading and draw out stories. Extra details: {extra}
Trend Analyzer|Research|Industry or technology trend|Analyze the trend {input}: drivers, evidence, who benefits, risks, and plausible futures. Extra details: {extra}
Compare & Contrast|Research|Two things to compare|Compare and contrast {input} on the dimensions that actually matter for a decision. Extra details: {extra}
Symptom Information Guide|Health Info|Symptoms and duration|Give general information about possible causes of {input}, red-flag symptoms that need urgent care, and questions a clinician may ask. This is general information, not medical advice. Extra details: {extra}
Healthy Meal Planner|Health Info|Dietary needs, budget, and cooking time|Plan a week of balanced meals for {input} with a shopping list and prep steps. Extra details: {extra}
Workout Plan Builder|Health Info|Fitness level, equipment, and goal|Build a safe weekly workout plan for {input} with progression and rest days. Extra details: {extra}
Sleep Improvement Coach|Health Info|Sleep problem and current routine|Suggest evidence-based ways to improve sleep for {input}, ordered by likely impact. Extra details: {extra}
Stress Management Coach|Health Info|Main stressors and what you have tried|Suggest practical stress-management strategies for {input}, including a 10-minute daily routine. Extra details: {extra}
Doctor Visit Prep|Health Info|Concern and medical history summary|Help me prepare for a doctor visit about {input}: symptom timeline, medication list format, and questions to ask. Extra details: {extra}
Nutrition Label Decoder|Health Info|Nutrition label values|Explain what this nutrition label means for health and how it compares to daily needs: {input}. Extra details: {extra}
Medication Information Guide|Health Info|Medication name|Give general information about {input}: what it is for, how it is typically taken, common side effects, and warnings. This is general information, not medical advice. Extra details: {extra}
Contract Clause Explainer|Legal Info|Contract clause text|Explain this clause in plain language, what it obliges each side to do, and what to watch for: {input}. This is general information, not legal advice. Extra details: {extra}
Legal Term Explainer|Legal Info|Legal term or concept|Explain {input} in plain language with an everyday example. This is general information, not legal advice. Extra details: {extra}
Tenant Rights Overview|Legal Info|Location and rental situation|Give a general overview of tenant rights and options for {input}, and where to get local help. This is general information, not legal advice. Extra details: {extra}
Small Claims Overview|Legal Info|Dispute and amount involved|Explain generally how small claims works for {input}, typical steps, and alternatives like mediation. This is general information, not legal advice. Extra details: {extra}
Copyright Basics Guide|Legal Info|Work you created or want to use|Explain the copyright basics relevant to {input}, including fair use factors. This is general information, not legal advice. Extra details: {extra}
Will & Estate Basics|Legal Info|Family and asset situation|Explain estate-planning basics for {input} and questions to bring to an attorney. This is general information, not legal advice. Extra details: {extra}
Budget Builder|Finance Info|Income, expenses, and goals|Build a realistic monthly budget from {input} and flag the three biggest savings levers. Extra details: {extra}
Debt Payoff Planner|Finance Info|Debts, balances, rates, and extra payment|Compare avalanche and snowball payoff plans for {input} with timelines. Extra details: {extra}
Savings Goal Planner|Finance Info|Goal, amount, and deadline|Make a savings plan for {input} with monthly amounts and automation steps. Extra details: {extra}
Investing Basics Tutor|Finance Info|Investing topic or question|Explain {input} for a beginner, including risks and what diversification does. This is education, not financial advice. Extra details: {extra}
Mortgage Explainer|Finance Info|Home price, down payment, and rate|Explain the mortgage numbers for {input}: payment breakdown, total interest, and trade-offs of term length. Extra details: {extra}
Tax Concept Explainer|Finance Info|Tax topic or situation|Explain {input} in plain language with a numeric example. This is general information, not tax advice. Extra details: {extra}
Insurance Chooser|Finance Info|What you need to insure and risks|Explain how to choose insurance for {input}: coverage types, deductibles, and questions for an agent. Extra details: {extra}
Retirement Readiness Checker|Finance Info|Age, savings, income, and target retirement|Assess retirement readiness for {input} with rough math and levers to improve it. This is education, not financial advice. Extra details: {extra}
Trip Itinerary Planner|Home & Life|Destination, dates, and interests|Plan a day-by-day itinerary for {input} balancing highlights, downtime, and travel time between stops. Extra details: {extra}
Packing List Maker|Home & Life|Trip type, weather, and duration|Make a packing list for {input} grouped by bag, with items people commonly forget. Extra details: {extra}
Home Cleaning Schedule|Home & Life|Home size, occupants, and time available|Create a realistic cleaning schedule for {input} with daily, weekly, and monthly tasks. Extra details: {extra}
Decluttering Coach|Home & Life|Room or category to declutter|Coach me through decluttering {input} with decision rules and a timed session plan. Extra details: {extra}
Garden Planner|Home & Life|Climate zone, space, and what you want to grow|Plan a garden for {input} with planting calendar, spacing, and watering needs. Extra details: {extra}
Pet Care Guide|Home & Life|Pet type, age, and concern|Give practical care guidance for {input}, including when to see a vet. Extra details: {extra}
Gift Idea Generator|Home & Life|Recipient, occasion, and budget|Generate thoughtful gift ideas for {input} at several price points, with why each fits. Extra details: {extra}
Party Planner|Home & Life|Occasion, guest count, and budget|Plan a party for {input}: theme, menu, timeline, shopping list, and music vibe. Extra details: {extra}
`;
(function(){
  var lines=AI_DATA.split('\n');
  for(var i=0;i<lines.length;i++){
    var line=lines[i].trim();if(!line)continue;
    var p=line.split('|');if(p.length!==4)continue;
    for(var s=0;s<AI_STYLES.length;s++){
      (function(title,cat,label,tpl,style){
        var name=title+' — '+style[0];
        var desc='Ask Nexus AI for '+style[2]+' from this '+cat.toLowerCase()+' tool. You enter: '+label.toLowerCase()+'.';
        add(nid(),AI_ICON[cat]||'🤖',name,'AI Prompt Tools · '+cat,desc,function(el){
          el.innerHTML='<label class="q-label">'+esc(label)+'</label>'
            +'<textarea class="q-in" rows="4" placeholder="'+esc(label)+'…" style="width:100%"></textarea>'
            +'<label class="q-label" style="margin-top:8px">Extra details (optional: audience, tone, length, constraints)</label>'
            +'<input class="q-in" type="text" placeholder="Optional extra details…" style="width:100%">'
            +'<div class="q-row" style="gap:8px;margin-top:10px;flex-wrap:wrap"><button class="q-btn" type="button">Ask Nexus AI</button>'
            +'<button class="q-btn" type="button">Copy answer</button></div>'
            +'<div class="q-out" style="margin-top:10px;white-space:pre-wrap;line-height:1.55"></div>'
            +'<details style="margin-top:8px"><summary class="q-label">Prompt that will be sent</summary><div class="q-out" style="white-space:pre-wrap"></div></details>';
          var fields=el.querySelectorAll('.q-in'),main=fields[0],extra=fields[1];
          var btns=el.querySelectorAll('.q-btn'),ask=btns[0],copy=btns[1];
          var outs=el.querySelectorAll('.q-out'),out=outs[0],promptOut=outs[1];
          function buildPrompt(){
            var v=main.value.trim(),x=extra.value.trim()||'none provided';
            return tpl.split('{input}').join(v||'(nothing entered yet)').split('{extra}').join(x)
              +' Output style: '+style[1];
          }
          function refresh(){promptOut.textContent=buildPrompt();}
          main.addEventListener('input',refresh);extra.addEventListener('input',refresh);refresh();
          copy.addEventListener('click',function(){copyBtn(out)(copy);});
          ask.addEventListener('click',function(){
            if(!main.value.trim()){out.textContent='Please enter something in the first field first.';main.focus();return;}
            var prompt=buildPrompt();refresh();
            var disclaimer=(cat==='Health Info'||cat==='Legal Info'||cat==='Finance Info')
              ?' Give general information only, not professional advice, and say so briefly.':'';
            var messages=[
              {role:'system',content:'You are Nexus AI, a helpful assistant inside the Nexus app. Answer directly and usefully.'+disclaimer},
              {role:'user',content:prompt}];
            ask.disabled=true;var old=ask.textContent;ask.textContent='Asking…';out.textContent='';
            function fail(msg){out.textContent='Nexus AI is unavailable right now: '+msg+'\n\nYou can copy the prompt below (under “Prompt that will be sent”) and use it in any AI chat instead.';}
            function handleLine(line,acc){
              line=line.trim();if(!line)return acc;
              var o;try{o=JSON.parse(line);}catch(e){return acc;}
              if(o.error)throw new Error(typeof o.error==='string'?o.error:(o.error.message||'AI request failed.'));
              if(o.content){acc+=o.content;out.textContent=acc;}
              return acc;
            }
            fetch('/api/ai',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({messages:messages})})
            .then(function(res){
              if(!res.ok)return res.text().then(function(t){
                var msg='HTTP '+res.status;try{var d=JSON.parse(t);if(d.error)msg=typeof d.error==='string'?d.error:(d.error.message||msg);}catch(e){}
                throw new Error(msg);});
              if(res.body&&res.body.getReader){
                var reader=res.body.getReader(),dec=new TextDecoder(),buf='',acc='';
                function pump(){return reader.read().then(function(r){
                  if(r.done){acc=handleLine(buf,acc);return acc;}
                  buf+=dec.decode(r.value,{stream:true});
                  var parts=buf.split('\n');buf=parts.pop()||'';
                  for(var k=0;k<parts.length;k++)acc=handleLine(parts[k],acc);
                  return pump();});}
                return pump();
              }
              return res.text().then(function(t){
                var acc='',parts=t.split('\n');
                for(var k=0;k<parts.length;k++)acc=handleLine(parts[k],acc);
                if(!acc&&t.trim()){out.textContent=t.trim();acc=t.trim();}
                return acc;});
            })
            .then(function(acc){if(!acc)fail('the AI returned an empty answer.');})
            .catch(function(err){fail(err&&err.message?err.message:String(err));})
            .then(function(){ask.disabled=false;ask.textContent=old;});
          });
        });
      })(p[0],p[1],p[2],p[3],AI_STYLES[s]);
    }
  }
})();
var COUNT_B=seq-COUNT_A;

/* ================= C. TEXT / ENCODER VARIANTS =================
   Parameterized transforms generated from datasets (cipher shifts, keys, base
   pairs, widths, counts…) plus a named transform library. All run locally. */
function utf8Bytes(str){if(typeof TextEncoder!=='undefined')return Array.from(new TextEncoder().encode(str));
  var s=unescape(encodeURIComponent(str)),a=[];for(var i=0;i<s.length;i++)a.push(s.charCodeAt(i));return a;}
function bytesUtf8(bytes){if(typeof TextDecoder!=='undefined')return new TextDecoder().decode(new Uint8Array(bytes));
  var s='';for(var i=0;i<bytes.length;i++)s+=String.fromCharCode(bytes[i]);return decodeURIComponent(escape(s));}
function bytesToB64(bytes){var s='';for(var i=0;i<bytes.length;i++)s+=String.fromCharCode(bytes[i]);return btoa(s);}
function b64ToBytes(str){var s=atob(str.replace(/\s+/g,''));var a=[];for(var i=0;i<s.length;i++)a.push(s.charCodeAt(i));return a;}
function caesarText(t,shift){return t.replace(/[a-z]/gi,function(c){var base=c<='Z'?65:97;
  return String.fromCharCode(base+((c.charCodeAt(0)-base+shift)%26+26)%26);});}
function vigenereText(t,key,decode){var k=key.toLowerCase().replace(/[^a-z]/g,''),j=0;
  return t.replace(/[a-z]/gi,function(c){var base=c<='Z'?65:97,s=k.charCodeAt(j++%k.length)-97;
    if(decode)s=-s;return String.fromCharCode(base+((c.charCodeAt(0)-base+s)%26+26)%26);});}
function affineText(t,a,b,decode){var inv=1;for(var i=1;i<26;i++)if((a*i)%26===1)inv=i;
  return t.replace(/[a-z]/gi,function(c){var base=c<='Z'?65:97,x=c.charCodeAt(0)-base;
    var y=decode?(((x-b)*inv)%26+26)%26:(a*x+b)%26;return String.fromCharCode(base+y);});}
function baseConvert(t,from,to){var s=t.trim().replace(/[\s_]/g,'');if(!s)throw new Error('Enter a number to convert.');
  var neg=false;if(s[0]==='-'){neg=true;s=s.slice(1);}if(s[0]==='+')s=s.slice(1);
  var digits='0123456789abcdefghijklmnopqrstuvwxyz',val=0n;
  for(var i=0;i<s.length;i++){var d=digits.indexOf(s[i].toLowerCase());
    if(d<0||d>=from)throw new Error('“'+s[i]+'” is not a valid base-'+from+' digit.');
    val=val*BigInt(from)+BigInt(d);}
  if(val===0n)return '0';var out='';
  while(val>0n){out=digits[Number(val%BigInt(to))]+out;val=val/BigInt(to);}
  return (neg?'-':'')+out.toUpperCase();}
function wrapText(t,width){return t.split('\n').map(function(line){
  var words=line.split(/\s+/).filter(Boolean);if(!words.length)return '';
  var lines=[],cur='';
  words.forEach(function(w){while(w.length>width){if(cur){lines.push(cur);cur='';}lines.push(w.slice(0,width));w=w.slice(width);}
    if(!cur)cur=w;else if((cur+' '+w).length<=width)cur+=' '+w;else{lines.push(cur);cur=w;}});
  if(cur)lines.push(cur);return lines.join('\n');}).join('\n');}
var B32='ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
function base32Enc(bytes){var out='',bits=0,val=0;
  bytes.forEach(function(b){val=(val<<8)|b;bits+=8;while(bits>=5){out+=B32[(val>>>(bits-5))&31];bits-=5;val&=(1<<bits)-1;}});
  if(bits>0)out+=B32[(val<<(5-bits))&31];while(out.length%8)out+='=';return out;}
function base32Dec(str){var s=str.toUpperCase().replace(/[\s=]/g,''),out=[],bits=0,val=0;
  for(var i=0;i<s.length;i++){var d=B32.indexOf(s[i]);if(d<0)throw new Error('Invalid Base32 character: '+s[i]);
    val=(val<<5)|d;bits+=5;if(bits>=8){out.push((val>>>(bits-8))&255);bits-=8;val&=(1<<bits)-1;}}return out;}
var MORSE={A:'.-',B:'-...',C:'-.-.',D:'-..',E:'.',F:'..-.',G:'--.',H:'....',I:'..',J:'.---',K:'-.-',L:'.-..',M:'--',N:'-.',O:'---',P:'.--.',Q:'--.-',R:'.-.',S:'...',T:'-',U:'..-',V:'...-',W:'.--',X:'-..-',Y:'-.--',Z:'--..','0':'-----','1':'.----','2':'..---','3':'...--','4':'....-','5':'.....','6':'-....','7':'--...','8':'---..','9':'----.','.':'.-.-.-',',':'--..--','?':'..--..',"'":'.----.','!':'-.-.--','/':'-..-.','(':'-.--.',')':'-.--.-',':':'---...','-':'-....-','@':'.--.-.'};
var NATO={A:'Alfa',B:'Bravo',C:'Charlie',D:'Delta',E:'Echo',F:'Foxtrot',G:'Golf',H:'Hotel',I:'India',J:'Juliett',K:'Kilo',L:'Lima',M:'Mike',N:'November',O:'Oscar',P:'Papa',Q:'Quebec',R:'Romeo',S:'Sierra',T:'Tango',U:'Uniform',V:'Victor',W:'Whiskey',X:'X-ray',Y:'Yankee',Z:'Zulu','0':'Zero','1':'One','2':'Two','3':'Three','4':'Four','5':'Five','6':'Six','7':'Seven','8':'Eight','9':'Nine'};
var BRAILLE={a:'⠁',b:'⠃',c:'⠉',d:'⠙',e:'⠑',f:'⠋',g:'⠛',h:'⠓',i:'⠊',j:'⠚',k:'⠅',l:'⠇',m:'⠍',n:'⠝',o:'⠕',p:'⠏',q:'⠟',r:'⠗',s:'⠎',t:'⠞',u:'⠥',v:'⠧',w:'⠺',x:'⠭',y:'⠽',z:'⠵'};
function crc32(bytes){var table=crc32.t;if(!table){table=crc32.t=[];for(var n=0;n<256;n++){var c=n;
  for(var k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;table[n]=c>>>0;}}
  var crc=0xFFFFFFFF;bytes.forEach(function(b){crc=table[(crc^b)&255]^(crc>>>8);});return (crc^0xFFFFFFFF)>>>0;}
function hash32(algo,bytes){var h,i;
  if(algo==='fnv1a'){h=0x811c9dc5;bytes.forEach(function(b){h^=b;h=Math.imul(h,0x01000193);});return h>>>0;}
  if(algo==='fnv1'){h=0x811c9dc5;bytes.forEach(function(b){h=Math.imul(h,0x01000193);h^=b;});return h>>>0;}
  if(algo==='djb2'){h=5381;bytes.forEach(function(b){h=(Math.imul(h,33)+b)|0;});return h>>>0;}
  if(algo==='sdbm'){h=0;bytes.forEach(function(b){h=(b+Math.imul(h,65599))|0;});return h>>>0;}
  if(algo==='jenkins'){h=0;bytes.forEach(function(b){h=(h+b)|0;h=(h+(h<<10))|0;h^=h>>>6;});
    h=(h+(h<<3))|0;h^=h>>>11;h=(h+(h<<15))|0;return h>>>0;}
  if(algo==='crc32')return crc32(bytes);
  if(algo==='adler32'){var a=1,b2=0;bytes.forEach(function(x){a=(a+x)%65521;b2=(b2+a)%65521;});
    return ((b2<<16)|a)>>>0;}
  if(algo==='bytesum'){h=0;bytes.forEach(function(b){h=(h+b)>>>0;});return h>>>0;}
  throw new Error('Unknown hash: '+algo);}
function formatHash32(v,fmt){var hex=('0000000'+v.toString(16)).slice(-8);
  if(fmt==='hex')return hex;if(fmt==='HEX')return hex.toUpperCase();
  if(fmt==='decimal')return String(v);
  if(fmt==='binary')return ('00000000000000000000000000000000'+v.toString(2)).slice(-32);
  if(fmt==='base64')return bytesToB64([(v>>>24)&255,(v>>>16)&255,(v>>>8)&255,v&255]);
  return hex;}
function wordsOf(t){return t.trim()?t.trim().split(/\s+/):[];}
function linesOf(t){return t.split('\n');}
function titleCase(t){return t.toLowerCase().replace(/\b[a-z]/g,function(c){return c.toUpperCase();});}
function slugify(t,sep){return t.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'')
  .replace(/[^a-z0-9]+/g,sep).replace(new RegExp('^\\'+sep+'+|\\'+sep+'+$','g'),'');}
function parseCsv(t){var rows=[],row=[],cur='',q=false;
  for(var i=0;i<t.length;i++){var c=t[i];
    if(q){if(c==='"'){if(t[i+1]==='"'){cur+='"';i++;}else q=false;}else cur+=c;}
    else if(c==='"')q=true;else if(c===','){row.push(cur);cur='';}
    else if(c==='\n'){row.push(cur);rows.push(row);row=[];cur='';}
    else if(c!=='\r')cur+=c;}
  if(cur!==''||row.length){row.push(cur);rows.push(row);}return rows;}
function syllables(w){w=w.toLowerCase().replace(/[^a-z]/g,'');if(!w)return 0;
  var m=w.replace(/e$/,'').match(/[aeiouy]+/g);return Math.max(1,m?m.length:1);}
function applyTransform(kind,param,t){
  var bytes,i;
  switch(kind){
    case 'caesar':return caesarText(t,param);
    case 'vigenere':return vigenereText(t,param[0],param[1]);
    case 'affine':return affineText(t,param[0],param[1],param[2]);
    case 'base':return baseConvert(t,param[0],param[1]);
    case 'xorHex':return utf8Bytes(t).map(function(b){return ('0'+(b^param).toString(16)).slice(-2);}).join('');
    case 'xorFromHex':{var hx=t.replace(/[^0-9a-fA-F]/g,'');if(hx.length%2)throw new Error('Hex input must have an even number of digits.');
      bytes=[];for(i=0;i<hx.length;i+=2)bytes.push(parseInt(hx.slice(i,i+2),16)^param);return bytesUtf8(bytes);}
    case 'repeat':return t.repeat(param);
    case 'repeatLines':return linesOf(t).map(function(l){return l.repeat(param);}).join('\n');
    case 'wrap':return wrapText(t,param);
    case 'indent':return linesOf(t).map(function(l){return param+l;}).join('\n');
    case 'pad':return linesOf(t).map(function(l){if(l.length>=param[0])return l;
      var total=param[0]-l.length;
      if(param[1]==='left')return param[2].repeat(total)+l;
      if(param[1]==='right')return l+param[2].repeat(total);
      var left=Math.floor(total/2);return param[2].repeat(left)+l+param[2].repeat(total-left);}).join('\n');
    case 'firstChars':return t.slice(0,param);
    case 'lastChars':return t.slice(-param);
    case 'truncate':return t.length<=param?t:t.slice(0,Math.max(0,param-1))+'…';
    case 'firstWords':return wordsOf(t).slice(0,param).join(' ');
    case 'lastWords':return wordsOf(t).slice(-param).join(' ');
    case 'firstLines':return linesOf(t).slice(0,param).join('\n');
    case 'lastLines':return linesOf(t).slice(-param).join('\n');
    case 'rotate':{if(!t)return t;var n=((param%t.length)+t.length)%t.length;return t.slice(n)+t.slice(0,n);}
    case 'chunk':{var src=param[0]==='text'?t:param[0]==='hex'?utf8Bytes(t).map(function(b){return ('0'+b.toString(16)).slice(-2);}).join('')
        :param[0]==='binary'?utf8Bytes(t).map(function(b){return ('0000000'+b.toString(2)).slice(-8);}).join('')
        :bytesToB64(utf8Bytes(t));
      var parts=[];for(i=0;i<src.length;i+=param[1])parts.push(src.slice(i,i+param[1]));return parts.join(' ');}
    case 'hash32':return formatHash32(hash32(param[0],utf8Bytes(t)),param[1]);
    case 'sha':{
      if(!(typeof crypto!=='undefined'&&crypto.subtle&&crypto.subtle.digest))
        throw new Error('SHA hashing needs a secure browser context (crypto.subtle is unavailable here).');
      return crypto.subtle.digest(param[0],new TextEncoder().encode(t)).then(function(buf){
        var b=Array.from(new Uint8Array(buf));
        if(param[1]==='base64')return bytesToB64(b);
        var hex=b.map(function(x){return ('0'+x.toString(16)).slice(-2);}).join('');
        return param[1]==='HEX'?hex.toUpperCase():hex;});}
    /* ---- case & style ---- */
    case 'upper':return t.toUpperCase();
    case 'lower':return t.toLowerCase();
    case 'title':return titleCase(t);
    case 'sentence':return t.toLowerCase().replace(/(^\s*[a-z])|([.!?]\s+[a-z])/g,function(m){return m.toUpperCase();});
    case 'capitalizeFirst':return t.charAt(0).toUpperCase()+t.slice(1);
    case 'swapCase':return t.replace(/[a-z]/gi,function(c){return c===c.toUpperCase()?c.toLowerCase():c.toUpperCase();});
    case 'alternating':{var j=0;return t.replace(/[a-z]/gi,function(c){return (j++%2)?c.toUpperCase():c.toLowerCase();});}
    case 'camel':return slugify(t,' ').split(' ').map(function(w,idx){return idx?w.charAt(0).toUpperCase()+w.slice(1):w;}).join('');
    case 'pascal':return slugify(t,' ').split(' ').map(function(w){return w.charAt(0).toUpperCase()+w.slice(1);}).join('');
    case 'snake':return slugify(t,'_');
    case 'kebab':return slugify(t,'-');
    case 'constant':return slugify(t,'_').toUpperCase();
    case 'dotCase':return slugify(t,'.');
    case 'slashCase':return slugify(t,'/');
    case 'slug':return slugify(t,param||'-');
    case 'spaced':return t.split('').join(param||' ');
    case 'vertical':return t.split('').join('\n');
    case 'reverseChars':return Array.from(t).reverse().join('');
    case 'reverseWords':return wordsOf(t).reverse().join(' ');
    case 'reverseEachWord':return t.replace(/\S+/g,function(w){return Array.from(w).reverse().join('');});
    case 'reverseLines':return linesOf(t).reverse().join('\n');
    case 'leet':{var maps=[{a:'4',e:'3',i:'1',o:'0',s:'5',t:'7'},
        {a:'4',b:'8',e:'3',g:'6',i:'1',l:'1',o:'0',s:'5',t:'7',z:'2'},
        {a:'@',b:'|3',c:'(',d:'|)',e:'3',f:'|=',g:'6',h:'#',i:'!',k:'|<',l:'1',m:'|\\/\\',n:'|\\|',o:'0',p:'|>',q:'0_',r:'|2',s:'$',t:'7',u:'|_|',v:'\\/',w:'\\/\\/',x:'><',y:'`/',z:'2'}];
      var map=maps[(param||1)-1];return t.replace(/[a-z]/gi,function(c){return map[c.toLowerCase()]||c;});}
    case 'fullwidth':return t.replace(/[!-~]/g,function(c){return String.fromCharCode(c.charCodeAt(0)+0xFEE0);}).replace(/ /g,'　');
    case 'circled':return t.replace(/[a-zA-Z0-9]/g,function(c){
      if(c>='A'&&c<='Z')return String.fromCodePoint(0x24B6+c.charCodeAt(0)-65);
      if(c>='a'&&c<='z')return String.fromCodePoint(0x24D0+c.charCodeAt(0)-97);
      if(c==='0')return '⓪';return String.fromCodePoint(0x2460+c.charCodeAt(0)-49);});
    case 'squared':return t.replace(/[a-zA-Z]/g,function(c){return String.fromCodePoint(0x1F130+c.toUpperCase().charCodeAt(0)-65);});
    case 'parenthesized':return t.replace(/[a-zA-Z]/g,function(c){return String.fromCodePoint(0x249C+c.toLowerCase().charCodeAt(0)-97);});
    case 'mathStyle':{var off={bold:[0x1D400,0x1D41A,0x1D7CE],monospace:[0x1D670,0x1D68A,0x1D7F6],
        sans:[0x1D5A0,0x1D5BA,0x1D7E2],sansBold:[0x1D5D4,0x1D5EE,0x1D7EC]}[param];
      return t.replace(/[a-zA-Z0-9]/g,function(c){
        if(c>='A'&&c<='Z')return String.fromCodePoint(off[0]+c.charCodeAt(0)-65);
        if(c>='a'&&c<='z')return String.fromCodePoint(off[1]+c.charCodeAt(0)-97);
        return String.fromCodePoint(off[2]+c.charCodeAt(0)-48);});}
    case 'smallCaps':{var sc={a:'ᴀ',b:'ʙ',c:'ᴄ',d:'ᴅ',e:'ᴇ',f:'ꜰ',g:'ɢ',h:'ʜ',i:'ɪ',j:'ᴊ',k:'ᴋ',l:'ʟ',m:'ᴍ',n:'ɴ',o:'ᴏ',p:'ᴘ',q:'ǫ',r:'ʀ',s:'ꜱ',t:'ᴛ',u:'ᴜ',v:'ᴠ',w:'ᴡ',x:'x',y:'ʏ',z:'ᴢ'};
      return t.replace(/[a-z]/gi,function(c){return sc[c.toLowerCase()]||c;});}
    case 'superscript':{var sup={'0':'⁰','1':'¹','2':'²','3':'³','4':'⁴','5':'⁵','6':'⁶','7':'⁷','8':'⁸','9':'⁹','+':'⁺','-':'⁻','=':'⁼','(':'⁽',')':'⁾',a:'ᵃ',b:'ᵇ',c:'ᶜ',d:'ᵈ',e:'ᵉ',f:'ᶠ',g:'ᵍ',h:'ʰ',i:'ⁱ',j:'ʲ',k:'ᵏ',l:'ˡ',m:'ᵐ',n:'ⁿ',o:'ᵒ',p:'ᵖ',r:'ʳ',s:'ˢ',t:'ᵗ',u:'ᵘ',v:'ᵛ',w:'ʷ',x:'ˣ',y:'ʸ',z:'ᶻ'};
      return t.replace(/./g,function(c){return sup[c.toLowerCase()]||c;});}
    case 'subscript':{var sub={'0':'₀','1':'₁','2':'₂','3':'₃','4':'₄','5':'₅','6':'₆','7':'₇','8':'₈','9':'₉','+':'₊','-':'₋','=':'₌','(':'₍',')':'₎',a:'ₐ',e:'ₑ',h:'ₕ',i:'ᵢ',j:'ⱼ',k:'ₖ',l:'ₗ',m:'ₘ',n:'ₙ',o:'ₒ',p:'ₚ',r:'ᵣ',s:'ₛ',t:'ₜ',u:'ᵤ',v:'ᵥ',x:'ₓ'};
      return t.replace(/./g,function(c){return sub[c.toLowerCase()]||c;});}
    case 'upsideDown':{var up={a:'ɐ',b:'q',c:'ɔ',d:'p',e:'ǝ',f:'ɟ',g:'ƃ',h:'ɥ',i:'ᴉ',j:'ɾ',k:'ʞ',l:'l',m:'ɯ',n:'u',o:'o',p:'d',q:'b',r:'ɹ',s:'s',t:'ʇ',u:'n',v:'ʌ',w:'ʍ',x:'x',y:'ʎ',z:'z','?':'¿','!':'¡','.':'˙',',':"'",A:'∀',E:'Ǝ',F:'Ⅎ',H:'H',I:'I',L:'˥',M:'W',N:'N',S:'S',T:'⊥',U:'∩',V:'Λ',W:'M',Y:'⅄'};
      return Array.from(t).reverse().map(function(c){return up[c]||c;}).join('');}
    case 'strike':return t.split('').map(function(c){return c==='\n'?c:c+'̶';}).join('');
    case 'underline':return t.split('').map(function(c){return c==='\n'?c:c+'̲';}).join('');
    case 'zalgo':{var marks=['̍','̎','̄','̅','̿','̑','̆','̐','͒','͗','͑','̇','̈','̊','͂','̓','̈','͊','͋','͌','̃','̂','̌','͐','̀','́','̋','̏','̒','̓','̔','̽','̉','ͣ','ͤ','ͥ','ͦ','ͧ','ͨ','ͩ','ͪ','ͫ','ͬ','ͭ','ͮ','ͯ','̾','͛','͆','̚'];
      return t.split('').map(function(c,idx){if(c===' '||c==='\n')return c;
        return c+marks[idx%marks.length]+marks[(idx*7+3)%marks.length];}).join('');}
    case 'pigLatin':return t.replace(/[a-z]+/gi,function(w){
      var m=w.match(/^([^aeiouAEIOU]+)(.*)$/);if(!m)return w+'way';
      var out=m[2]+m[1].toLowerCase()+'ay';
      return w[0]===w[0].toUpperCase()?out.charAt(0).toUpperCase()+out.slice(1):out;});
    case 'acronym':return wordsOf(t).map(function(w){return w[0].toUpperCase();}).join('');
    case 'initials':return wordsOf(t).map(function(w){return w[0].toUpperCase()+'.';}).join(' ');
    /* ---- encoding ---- */
    case 'b64enc':return bytesToB64(utf8Bytes(t));
    case 'b64dec':try{return bytesUtf8(b64ToBytes(t));}catch(e){throw new Error('That is not valid Base64.');}
    case 'b64urlEnc':return bytesToB64(utf8Bytes(t)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
    case 'b64urlDec':{var s=t.trim().replace(/-/g,'+').replace(/_/g,'/');while(s.length%4)s+='=';
      try{return bytesUtf8(b64ToBytes(s));}catch(e){throw new Error('That is not valid Base64URL.');}}
    case 'b32enc':return base32Enc(utf8Bytes(t));
    case 'b32dec':return bytesUtf8(base32Dec(t));
    case 'hexEnc':return utf8Bytes(t).map(function(b){return ('0'+b.toString(16)).slice(-2);}).join(param||'');
    case 'hexDec':{var h2=t.replace(/[^0-9a-fA-F]/g,'');if(h2.length%2)throw new Error('Hex input must have an even number of digits.');
      bytes=[];for(i=0;i<h2.length;i+=2)bytes.push(parseInt(h2.slice(i,i+2),16));return bytesUtf8(bytes);}
    case 'binaryEnc':return utf8Bytes(t).map(function(b){return ('0000000'+b.toString(2)).slice(-8);}).join(param||' ');
    case 'binaryDec':{var groups=t.trim().split(/\s+/);bytes=groups.map(function(g){
        if(!/^[01]{1,8}$/.test(g))throw new Error('Each group must be 1–8 binary digits: '+g);
        return parseInt(g,2);});return bytesUtf8(bytes);}
    case 'octalEnc':return utf8Bytes(t).map(function(b){return b.toString(8).padStart(3,'0');}).join(' ');
    case 'octalDec':return bytesUtf8(t.trim().split(/\s+/).map(function(g){
      if(!/^[0-7]{1,3}$/.test(g))throw new Error('Invalid octal group: '+g);return parseInt(g,8);}));
    case 'decimalBytes':return utf8Bytes(t).join(' ');
    case 'codepoints':return Array.from(t).map(function(c){return 'U+'+c.codePointAt(0).toString(16).toUpperCase().padStart(4,'0');}).join(' ');
    case 'fromCodepoints':return t.trim().split(/[\s,]+/).filter(Boolean).map(function(x){
      var n=parseInt(x.replace(/^U\+/i,''),16);if(isNaN(n))throw new Error('Invalid codepoint: '+x);
      return String.fromCodePoint(n);}).join('');
    case 'urlEnc':return encodeURIComponent(t);
    case 'urlDec':try{return decodeURIComponent(t.trim());}catch(e){throw new Error('That is not valid percent-encoding.');}
    case 'urlFullEnc':return encodeURI(t);
    case 'htmlEnc':return esc(t);
    case 'htmlDec':{var ta=document.createElement('textarea');ta.innerHTML=t;return ta.value;}
    case 'morseEnc':return t.toUpperCase().split('').map(function(c){
      if(c===' ')return '/';return MORSE[c]||'';}).filter(Boolean).join(' ');
    case 'morseDec':{var rev={};Object.keys(MORSE).forEach(function(k){rev[MORSE[k]]=k;});
      return t.trim().split(/\s+/).map(function(g){return g==='/'?' ':(rev[g]||'?');}).join('')
        .replace(/ ([A-Z0-9])/g,' $1');}
    case 'nato':return t.toUpperCase().split('').map(function(c){
      if(c===' ')return '/';return NATO[c]||c;}).join(' ');
    case 'brailleEnc':return t.toLowerCase().split('').map(function(c){return c===' '?' ':BRAILLE[c]||c;}).join('');
    case 'brailleDec':{var br={};Object.keys(BRAILLE).forEach(function(k){br[BRAILLE[k]]=k;});
      return t.split('').map(function(c){return c===' '?' ':br[c]||c;}).join('');}
    case 'a1z26Enc':return t.toUpperCase().split('').map(function(c){
      return c>='A'&&c<='Z'?String(c.charCodeAt(0)-64):c===' '?' / ':'';}).filter(Boolean).join('-').replace(/- \/ -/g,' / ');
    case 'a1z26Dec':return t.split('/').map(function(part){
      return part.trim().split(/[\s-]+/).filter(Boolean).map(function(n){
        var v=parseInt(n,10);if(!(v>=1&&v<=26))throw new Error('Numbers must be 1–26: '+n);
        return String.fromCharCode(64+v);}).join('');}).join(' ');
    case 'baconEnc':return t.toUpperCase().replace(/[^A-Z ]/g,'').split('').map(function(c){
      if(c===' ')return '/';var v=c.charCodeAt(0)-65,s='';
      for(var k=4;k>=0;k--)s+=((v>>k)&1)?'B':'A';return s;}).join(' ');
    case 'baconDec':return t.toUpperCase().split('/').map(function(part){
      return part.trim().split(/\s+/).filter(Boolean).map(function(g){
        if(!/^[AB]{5}$/.test(g))throw new Error('Bacon groups must be 5 A/B letters: '+g);
        var v=0;for(var k=0;k<5;k++)v=v*2+(g[k]==='B'?1:0);
        if(v>25)throw new Error('Bacon group out of range: '+g);
        return String.fromCharCode(65+v);}).join('');}).join(' ');
    case 'rot13':return caesarText(t,13);
    case 'rot47':return t.replace(/[!-~]/g,function(c){return String.fromCharCode(33+((c.charCodeAt(0)-33+47)%94));});
    case 'atbash':return t.replace(/[a-z]/gi,function(c){var base=c<='Z'?65:97;
      return String.fromCharCode(base+25-(c.charCodeAt(0)-base));});
    case 'caesarBrute':{var out=[];for(i=1;i<26;i++)out.push('Shift '+i+': '+caesarText(t,i));return out.join('\n');}
    case 'jsonPretty':try{return JSON.stringify(JSON.parse(t),null,param||2);}
      catch(e){throw new Error('That is not valid JSON: '+e.message);}
    case 'jsonMinify':try{return JSON.stringify(JSON.parse(t));}
      catch(e){throw new Error('That is not valid JSON: '+e.message);}
    case 'csvToJson':{var rows=parseCsv(t.trim());if(rows.length<2)throw new Error('Paste CSV with a header row plus at least one data row.');
      var head=rows[0];return JSON.stringify(rows.slice(1).map(function(r){var o={};
        head.forEach(function(h,idx){o[h]=r[idx]==null?'':r[idx];});return o;}),null,2);}
    case 'jsonToCsv':{var data;try{data=JSON.parse(t);}catch(e){throw new Error('That is not valid JSON: '+e.message);}
      if(!Array.isArray(data)||!data.length||typeof data[0]!=='object')throw new Error('Paste a JSON array of objects.');
      var keys=[];data.forEach(function(o){Object.keys(o).forEach(function(k){if(keys.indexOf(k)<0)keys.push(k);});});
      function cell(v){v=v==null?'':String(v);return /[",\n]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v;}
      return [keys.join(',')].concat(data.map(function(o){return keys.map(function(k){return cell(o[k]);}).join(',');})).join('\n');}
    case 'xmlEscape':return esc(t);
    case 'romanEnc':{var num=parseInt(t.trim(),10);
      if(!(num>=1&&num<=3999))throw new Error('Enter a whole number from 1 to 3999.');
      var table=[[1000,'M'],[900,'CM'],[500,'D'],[400,'CD'],[100,'C'],[90,'XC'],[50,'L'],[40,'XL'],[10,'X'],[9,'IX'],[5,'V'],[4,'IV'],[1,'I']],r='';
      table.forEach(function(p){while(num>=p[0]){r+=p[1];num-=p[0];}});return r;}
    case 'romanDec':{var s2=t.trim().toUpperCase();if(!/^[IVXLCDM]+$/.test(s2))throw new Error('Enter a Roman numeral using IVXLCDM.');
      var vals={I:1,V:5,X:10,L:50,C:100,D:500,M:1000},total=0;
      for(i=0;i<s2.length;i++){var cur=vals[s2[i]],nxt=vals[s2[i+1]]||0;total+=cur<nxt?-cur:cur;}
      return String(total);}
    case 'numberWords':{var n3=parseInt(t.trim().replace(/,/g,''),10);
      if(isNaN(n3)||Math.abs(n3)>999999999999)throw new Error('Enter a whole number up to 999,999,999,999.');
      if(n3===0)return 'zero';var ones=['','one','two','three','four','five','six','seven','eight','nine','ten','eleven','twelve','thirteen','fourteen','fifteen','sixteen','seventeen','eighteen','nineteen'];
      var tens=['','','twenty','thirty','forty','fifty','sixty','seventy','eighty','ninety'];
      function under1000(x){var p=[];if(x>=100){p.push(ones[Math.floor(x/100)]+' hundred');x%=100;}
        if(x>=20){p.push(tens[Math.floor(x/10)]+(x%10?'-'+ones[x%10]:''));}
        else if(x>0)p.push(ones[x]);return p.join(' ');}
      var scales=[[1000000000,'billion'],[1000000,'million'],[1000,'thousand'],[1,'']],parts=[];
      var abs=Math.abs(n3);
      scales.forEach(function(sc){var q=Math.floor(abs/sc[0]);if(q){parts.push(under1000(q)+(sc[1]?' '+sc[1]:''));abs%=sc[0];}});
      return (n3<0?'minus ':'')+parts.join(' ');}
    case 'luhnCheck':{var d=t.replace(/\D/g,'');if(d.length<2)throw new Error('Enter at least 2 digits.');
      var sum=0;for(i=0;i<d.length;i++){var dig=Number(d[d.length-1-i]);
        if(i%2===1){dig*=2;if(dig>9)dig-=9;}sum+=dig;}
      return (sum%10===0?'✓ Passes the Luhn checksum.':'✗ Fails the Luhn checksum.')+' (digit sum '+sum+', '+d.length+' digits)';}
    case 'luhnDigit':{var d2=t.replace(/\D/g,'');if(!d2)throw new Error('Enter the digits without the check digit.');
      for(var cand=0;cand<10;cand++){var full=d2+cand,s3=0;
        for(i=0;i<full.length;i++){var dg=Number(full[full.length-1-i]);
          if(i%2===1){dg*=2;if(dg>9)dg-=9;}s3+=dg;}
        if(s3%10===0)return 'Check digit: '+cand+'\nFull number: '+full;}
      throw new Error('No check digit found.');}
    case 'isbnCheckDigit':{var d3=t.replace(/[^0-9Xx]/g,'');
      if(d3.length===9){var s4=0;for(i=0;i<9;i++)s4+=(10-i)*Number(d3[i]);
        var chk=(11-(s4%11))%11;return 'ISBN-10 check digit: '+(chk===10?'X':chk)+'\nFull ISBN-10: '+d3+(chk===10?'X':chk);}
      if(d3.length===12){var s5=0;for(i=0;i<12;i++)s5+=Number(d3[i])*(i%2?3:1);
        var chk2=(10-(s5%10))%10;return 'ISBN-13 check digit: '+chk2+'\nFull ISBN-13: '+d3+chk2;}
      throw new Error('Enter the first 9 digits (ISBN-10) or first 12 digits (ISBN-13).');}
    case 'cardGroups':{var d4=t.replace(/\D/g,'');var g=[];for(i=0;i<d4.length;i+=4)g.push(d4.slice(i,i+4));return g.join(' ');}
    default:break;
  }
  return applyTransform2(kind,param,t);
}
function applyTransform2(kind,param,t){
  var lines=linesOf(t),words=wordsOf(t),i;
  switch(kind){
    /* ---- lines & lists ---- */
    case 'sortLinesAsc':return lines.slice().sort(function(a,b){return a.localeCompare(b);}).join('\n');
    case 'sortLinesDesc':return lines.slice().sort(function(a,b){return b.localeCompare(a);}).join('\n');
    case 'sortLinesLength':return lines.slice().sort(function(a,b){return a.length-b.length||a.localeCompare(b);}).join('\n');
    case 'sortLinesLengthDesc':return lines.slice().sort(function(a,b){return b.length-a.length||a.localeCompare(b);}).join('\n');
    case 'sortWordsAsc':return words.slice().sort(function(a,b){return a.localeCompare(b);}).join(' ');
    case 'sortWordsLength':return words.slice().sort(function(a,b){return a.length-b.length||a.localeCompare(b);}).join(' ');
    case 'sortLetters':return t.replace(/\s/g,'').split('').sort().join('');
    case 'dedupeLines':{var seen={},out=[];lines.forEach(function(l){if(!seen[l]){seen[l]=1;out.push(l);}});return out.join('\n');}
    case 'dedupeLinesCI':{var seen2={},out2=[];lines.forEach(function(l){var k=l.toLowerCase();
      if(!seen2[k]){seen2[k]=1;out2.push(l);}});return out2.join('\n');}
    case 'dedupeWords':{var seen3={},out3=[];words.forEach(function(w){var k=w.toLowerCase();
      if(!seen3[k]){seen3[k]=1;out3.push(w);}});return out3.join(' ');}
    case 'duplicateLinesOnly':{var counts={};lines.forEach(function(l){counts[l]=(counts[l]||0)+1;});
      return Object.keys(counts).filter(function(l){return counts[l]>1;})
        .map(function(l){return l+'  ×'+counts[l];}).join('\n')||'(no duplicate lines)';}
    case 'numberLines':return lines.map(function(l,idx){
      var n=param==='pad'?String(idx+1).padStart(2,'0'):String(idx+1);
      if(param==='paren')return '('+n+') '+l;
      if(param==='bracket')return '['+n+'] '+l;
      if(param==='hash')return '#'+n+' '+l;
      return n+'. '+l;}).join('\n');
    case 'bulletLines':return lines.map(function(l){return param+' '+l;}).join('\n');
    case 'quoteLines':return lines.map(function(l){return '> '+l;}).join('\n');
    case 'wrapLines':return lines.map(function(l){return param[0]+l+param[1];}).join('\n');
    case 'wrapWhole':return param[0]+t+param[1];
    case 'joinLines':return lines.map(function(l){return l.trim();}).filter(Boolean).join(param);
    case 'splitToLines':return t.split(param).map(function(x){return x.trim();}).filter(Boolean).join('\n');
    case 'trimLines':return lines.map(function(l){return l.trim();}).join('\n');
    case 'removeBlankLines':return lines.filter(function(l){return l.trim();}).join('\n');
    case 'shuffleLinesSeeded':{var arr=lines.slice(),seed=hash32('fnv1a',utf8Bytes(t))||1;
      function rnd(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}
      for(i=arr.length-1;i>0;i--){var j=Math.floor(rnd()*(i+1));var tmp=arr[i];arr[i]=arr[j];arr[j]=tmp;}
      return arr.join('\n');}
    case 'longestLine':return lines.reduce(function(a,b){return b.length>a.length?b:a;},'');
    case 'shortestLine':{var nz=lines.filter(function(l){return l.trim();});
      return nz.length?nz.reduce(function(a,b){return b.length<a.length?b:a;}):'';}
    case 'prefixLines':return lines.map(function(l){return param+l;}).join('\n');
    case 'suffixLines':return lines.map(function(l){return l+param;}).join('\n');
    case 'everyNthLine':return lines.filter(function(_,idx){return idx%param===0;}).join('\n');
    case 'linesContaining':{var needle=(param||'').toLowerCase();
      return lines.filter(function(l){return l.toLowerCase().indexOf(needle)!==-1;}).join('\n');}
    /* ---- cleanup & extract ---- */
    case 'removeVowels':return t.replace(/[aeiouAEIOU]/g,'');
    case 'removeConsonants':return t.replace(/[bcdfghjklmnpqrstvwxyzBCDFGHJKLMNPQRSTVWXYZ]/g,'');
    case 'removeSpaces':return t.replace(/\s+/g,'');
    case 'collapseSpaces':return t.replace(/[ \t]+/g,' ').replace(/\n{3,}/g,'\n\n').trim();
    case 'removePunctuation':return t.replace(/[^\w\s]/g,'');
    case 'removeDigits':return t.replace(/\d/g,'');
    case 'removeLetters':return t.replace(/[a-zA-Z]/g,'');
    case 'keepDigits':return t.replace(/\D/g,'');
    case 'removeDuplicateChars':return t.replace(/(.)\1+/g,'$1');
    case 'removeAllDuplicateChars':{var seen4={},out4='';t.split('').forEach(function(c){
      if(!seen4[c]){seen4[c]=1;out4+=c;}});return out4;}
    case 'removeHtmlTags':return t.replace(/<[^>]*>/g,'');
    case 'removeUrls':return t.replace(/https?:\/\/\S+/g,'').replace(/[ \t]{2,}/g,' ');
    case 'removeEmails':return t.replace(/[\w.+-]+@[\w-]+\.[\w.]+/g,'').replace(/[ \t]{2,}/g,' ');
    case 'removeStopwords':{var stop={the:1,a:1,an:1,and:1,or:1,but:1,if:1,of:1,at:1,by:1,for:1,with:1,to:1,in:1,on:1,is:1,are:1,was:1,were:1,be:1,been:1,it:1,this:1,that:1,as:1,from:1};
      return words.filter(function(w){return !stop[w.toLowerCase().replace(/[^a-z]/g,'')];}).join(' ');}
    case 'extractEmails':{var m=t.match(/[\w.+-]+@[\w-]+\.[\w.]+/g)||[];
      return m.length?Array.from(new Set(m)).join('\n'):'(no email addresses found)';}
    case 'extractUrls':{var m2=t.match(/https?:\/\/[^\s<>"']+/g)||[];
      return m2.length?Array.from(new Set(m2)).join('\n'):'(no URLs found)';}
    case 'extractNumbers':{var m3=t.match(/-?\d[\d,]*(?:\.\d+)?/g)||[];
      return m3.length?m3.join('\n'):'(no numbers found)';}
    case 'extractHashtags':{var m4=t.match(/#[\w]+/g)||[];
      return m4.length?Array.from(new Set(m4)).join('\n'):'(no hashtags found)';}
    case 'extractMentions':{var m5=t.match(/@[\w]+/g)||[];
      return m5.length?Array.from(new Set(m5)).join('\n'):'(no @mentions found)';}
    case 'extractCapitalized':{var m6=t.match(/\b[A-Z][a-z]+\b/g)||[];
      return m6.length?Array.from(new Set(m6)).join('\n'):'(no capitalized words found)';}
    case 'extractQuoted':{var m7=[],re=/"([^"]+)"|'([^']+)'/g,mm;
      while((mm=re.exec(t)))m7.push(mm[1]||mm[2]);
      return m7.length?m7.join('\n'):'(no quoted text found)';}
    case 'filenameSafe':return t.trim().replace(/[\\/:*?"<>|]/g,'-').replace(/\s+/g,'-').replace(/-+/g,'-');
    case 'trimEachWord':return words.join(' ');
    case 'fixDoublePunctuation':return t.replace(/([.!?,;:])\1+/g,'$1').replace(/\s+([.!?,;:])/g,'$1');
    case 'smartQuotes':return t.replace(/"([^"]*)"/g,'“$1”').replace(/'([^']*)'/g,'‘$1’')
      .replace(/(\w)'(\w)/g,'$1’$2').replace(/--/g,'—').replace(/\.\.\./g,'…');
    case 'plainQuotes':return t.replace(/[“”]/g,'"').replace(/[‘’]/g,"'").replace(/—/g,'--').replace(/…/g,'...');
    /* ---- count & analyze ---- */
    case 'countAll':{var chars=t.length,noSpace=t.replace(/\s/g,'').length;
      var sentences=(t.match(/[.!?]+(\s|$)/g)||[]).length;
      var paras=t.trim()?t.trim().split(/\n\s*\n/).length:0;
      return 'Characters: '+chars+'\nCharacters (no spaces): '+noSpace+'\nWords: '+words.length
        +'\nSentences: '+sentences+'\nLines: '+lines.length+'\nParagraphs: '+paras
        +'\nAverage word length: '+(words.length?(noSpace/words.length).toFixed(2):'0')+' characters'
        +'\nReading time: '+Math.max(1,Math.round(words.length/200))+' min at 200 wpm';}
    case 'countVowels':return 'Vowels: '+(t.match(/[aeiou]/gi)||[]).length
      +'\nConsonants: '+(t.match(/[bcdfghjklmnpqrstvwxyz]/gi)||[]).length
      +'\nDigits: '+(t.match(/\d/g)||[]).length+'\nSpaces: '+(t.match(/ /g)||[]).length;
    case 'wordFrequency':{var freq={};words.forEach(function(w){
        var k=w.toLowerCase().replace(/[^a-z0-9']/g,'');if(k)freq[k]=(freq[k]||0)+1;});
      var sorted=Object.keys(freq).sort(function(a,b){return freq[b]-freq[a]||a.localeCompare(b);});
      return sorted.slice(0,param||30).map(function(w){return w+': '+freq[w];}).join('\n')||'(no words)';}
    case 'letterFrequency':{var lf={},total=0;t.toLowerCase().replace(/[^a-z]/g,'').split('')
        .forEach(function(c){lf[c]=(lf[c]||0)+1;total++;});
      return Object.keys(lf).sort(function(a,b){return lf[b]-lf[a];})
        .map(function(c){return c.toUpperCase()+': '+lf[c]+' ('+(total?(lf[c]/total*100).toFixed(1):'0')+'%)';})
        .join('\n')||'(no letters)';}
    case 'uniqueWords':{var set={};words.forEach(function(w){set[w.toLowerCase()]=1;});
      var uniq=Object.keys(set);
      return 'Unique words: '+uniq.length+' of '+words.length+' total ('
        +(words.length?Math.round(uniq.length/words.length*100):0)+'% unique)\n\n'
        +uniq.sort().join(', ');}
    case 'longestWords':{var sorted2=Array.from(new Set(words.map(function(w){return w.replace(/[^\w'-]/g,'');})))
        .filter(Boolean).sort(function(a,b){return b.length-a.length;});
      return sorted2.slice(0,15).map(function(w){return w+' ('+w.length+')';}).join('\n')||'(no words)';}
    case 'readability':{var sent=Math.max(1,(t.match(/[.!?]+(\s|$)/g)||[]).length);
      var syl=words.reduce(function(s,w){return s+syllables(w);},0);
      if(!words.length)throw new Error('Enter some text to analyze.');
      var flesch=206.835-1.015*(words.length/sent)-84.6*(syl/words.length);
      var grade=0.39*(words.length/sent)+11.8*(syl/words.length)-15.59;
      return 'Flesch Reading Ease: '+flesch.toFixed(1)+' (higher = easier; 60–70 is plain English)'
        +'\nFlesch–Kincaid grade level: '+Math.max(0,grade).toFixed(1)
        +'\nWords: '+words.length+' · Sentences: '+sent+' · Syllables: '+syl
        +'\nAverage sentence: '+(words.length/sent).toFixed(1)+' words';}
    case 'palindromeCheck':{var clean=t.toLowerCase().replace(/[^a-z0-9]/g,'');
      var rev=clean.split('').reverse().join('');
      return clean&&clean===rev?'✓ Yes — ignoring case, spaces, and punctuation, this is a palindrome.'
        :'✗ Not a palindrome.\nCleaned: '+clean+'\nReversed: '+rev;}
    case 'anagramCheck':{var parts=t.split('\n');if(parts.length<2)throw new Error('Put one phrase per line (two lines).');
      function norm(s){return s.toLowerCase().replace(/[^a-z]/g,'').split('').sort().join('');}
      return norm(parts[0])===norm(parts[1])&&norm(parts[0])
        ?'✓ Yes — the two lines are anagrams of each other.'
        :'✗ Not anagrams.\nLine 1 letters: '+norm(parts[0])+'\nLine 2 letters: '+norm(parts[1]);}
    case 'diffLines':{var parts2=t.split(/\n---\n/);
      if(parts2.length<2)throw new Error('Separate the two versions with a line containing only ---');
      var aSet={},bSet={};parts2[0].split('\n').forEach(function(l){aSet[l]=1;});
      parts2[1].split('\n').forEach(function(l){bSet[l]=1;});
      var onlyA=Object.keys(aSet).filter(function(l){return !bSet[l];});
      var onlyB=Object.keys(bSet).filter(function(l){return !aSet[l];});
      return 'Only in first version ('+onlyA.length+'):\n'+(onlyA.join('\n')||'(none)')
        +'\n\nOnly in second version ('+onlyB.length+'):\n'+(onlyB.join('\n')||'(none)');}
    default:throw new Error('Unknown transform: '+kind);
  }
}
var TEXT_ICON={'Ciphers':'🔐','Base Conversion':'🔢','Encoding':'🧬','Hash & Checksum':'#️⃣','Case & Style':'Aa','Lines & Lists':'☰','Cleanup & Extract':'🧹','Count & Analyze':'📊','Wrap, Pad & Repeat':'📐','Format & Convert':'🔁'};
function regText(name,cat,desc,kind,param,sample){
  add(nid(),TEXT_ICON[cat]||'🔤',name,'Text Tools · '+cat,desc,function(el){
    el.innerHTML='<label class="q-label">Input</label>'
      +'<textarea class="q-in" rows="4" style="width:100%">'+esc(sample==null?'Hello, Nexus Quantum! The quick brown fox jumps over 13 lazy dogs.':sample)+'</textarea>'
      +'<div class="q-row" style="gap:8px;margin-top:8px"><button class="q-btn" type="button">Copy result</button></div>'
      +'<label class="q-label" style="margin-top:10px">Result</label>'
      +'<div class="q-out" style="white-space:pre-wrap;word-break:break-word;line-height:1.55"></div>';
    var inp=el.querySelector('.q-in'),out=el.querySelector('.q-out'),btn=el.querySelector('.q-btn');
    var runId=0;
    function run(){var my=++runId;
      try{var r=applyTransform(kind,param,inp.value);
        if(r&&typeof r.then==='function'){out.textContent='Working…';
          r.then(function(v){if(my===runId)out.textContent=v;},
                 function(e){if(my===runId)out.textContent=e.message;});}
        else out.textContent=r;}
      catch(e){out.textContent=e.message;}}
    inp.addEventListener('input',run);
    btn.addEventListener('click',function(){copyBtn(out)(btn);});
    run();
  });
}
(function(){
  var i,j;
  for(i=1;i<=25;i++){
    regText('Caesar Cipher Encode — Shift '+i,'Ciphers','Shift every letter forward by '+i+' place'+(i===1?'':'s')+' (Caesar cipher). Digits and punctuation are unchanged.','caesar',i);
    regText('Caesar Cipher Decode — Shift '+i,'Ciphers','Undo a Caesar cipher that was encoded with a forward shift of '+i+' by shifting letters back '+i+'.','caesar',-i,
      caesarText('Meet me at the Nexus at dawn',i));
  }
  var keys=['nexus','quantum','secret','cipher','orbit','planet','galaxy','rocket','harbor','willow','falcon','ember','velvet','cobalt','saffron','meadow','onyx','zephyr','quartz','lantern','mosaic','harvest','tempest','voyager'];
  keys.forEach(function(key){
    regText('Vigenère Cipher Encode — Key “'+key+'”','Ciphers','Encrypt text with the Vigenère polyalphabetic cipher using the key “'+key+'”.','vigenere',[key,false]);
    regText('Vigenère Cipher Decode — Key “'+key+'”','Ciphers','Decrypt Vigenère ciphertext that was encoded with the key “'+key+'”.','vigenere',[key,true],
      vigenereText('Meet me at the Nexus at dawn',key,false));
  });
  var aVals=[1,3,5,7,9,11,15,17,19,21,23,25],bVals=[0,3,7,11,15,19,23];
  aVals.forEach(function(a){bVals.forEach(function(b){
    regText('Affine Cipher Encode — a='+a+', b='+b,'Ciphers','Affine cipher E(x) = ('+a+'x + '+b+') mod 26 applied to every letter.','affine',[a,b,false]);
    regText('Affine Cipher Decode — a='+a+', b='+b,'Ciphers','Decode affine ciphertext that was encoded with a='+a+', b='+b+'.','affine',[a,b,true],
      affineText('Meet me at the Nexus at dawn',a,b,false));
  });});
  var bases=[2,3,4,5,6,7,8,9,10,11,12,16,20,32,36];
  var baseNames={2:'Binary',8:'Octal',10:'Decimal',16:'Hexadecimal'};
  bases.forEach(function(from){bases.forEach(function(to){if(from===to)return;
    regText('Base '+from+' to Base '+to+' Converter','Base Conversion',
      'Convert a '+(baseNames[from]||('base-'+from))+' number to '+(baseNames[to]||('base-'+to))
      +'. Handles arbitrarily large integers exactly (BigInt).',
      'base',[from,to],baseConvert('255',10,from));
  });});
  var xorKeys=[1,2,3,5,7,11,13,17,19,23,29,31,37,42,64,90,99,128,170,255];
  xorKeys.forEach(function(k){
    regText('XOR Encode to Hex — Key '+k,'Ciphers','XOR every UTF-8 byte of the text with key byte '+k+' and show the result as hex. Same key decodes it.','xorHex',k);
    regText('XOR Decode from Hex — Key '+k,'Ciphers','Decode hex produced by XOR-ing text bytes with key byte '+k+'.','xorFromHex',k,
      applyTransform('xorHex',k,'Hello Nexus'));
  });
  for(i=2;i<=30;i++)regText('Repeat Text ×'+i,'Wrap, Pad & Repeat','Repeat the whole input '+i+' times with no separator.','repeat',i,'Nexus! ');
  [20,25,30,35,40,45,50,55,60,65,70,75,80,85,90,95,100,105,110,115,120].forEach(function(w){
    regText('Word Wrap at '+w+' Characters','Wrap, Pad & Repeat','Wrap text to lines of at most '+w+' characters, breaking on word boundaries.','wrap',w,
      'Nexus Quantum is a collection of small tools that run entirely in your browser, so your text never leaves this page while you transform it.');
  });
  for(i=1;i<=16;i++)regText('Indent Lines by '+i+' Space'+(i===1?'':'s'),'Wrap, Pad & Repeat','Add '+i+' space'+(i===1?'':'s')+' to the start of every line.','indent',' '.repeat(i),'first line\nsecond line\nthird line');
  for(i=1;i<=4;i++)regText('Indent Lines by '+i+' Tab'+(i===1?'':'s'),'Wrap, Pad & Repeat','Add '+i+' tab character'+(i===1?'':'s')+' to the start of every line.','indent','\t'.repeat(i),'first line\nsecond line\nthird line');
  [10,20,30,40,50,60,80,100].forEach(function(w){
    [['left','Left-Pad'],['right','Right-Pad'],['center','Center-Pad']].forEach(function(al){
      [['0','Zeros'],['*','Asterisks'],['-','Dashes']].forEach(function(pc){
        regText(al[1]+' Lines to '+w+' with '+pc[1],'Wrap, Pad & Repeat',
          'Pad each line with '+pc[1].toLowerCase()+' ('+pc[0]+') until it is '+w+' characters wide, aligned '+al[0]+'.',
          'pad',[w,al[0],pc[0]],'Nexus\nQuantum\n42');
      });
    });
  });
  [5,10,15,20,25,30,40,50,60,80,100,150,200].forEach(function(n){
    regText('First '+n+' Characters','Wrap, Pad & Repeat','Keep only the first '+n+' characters of the input.','firstChars',n);
    regText('Last '+n+' Characters','Wrap, Pad & Repeat','Keep only the last '+n+' characters of the input.','lastChars',n);
    regText('Truncate to '+n+' Characters with Ellipsis','Wrap, Pad & Repeat','Shorten text to at most '+n+' characters, ending with … if anything was cut.','truncate',n);
  });
  [1,2,3,5,10,20,50].forEach(function(n){
    regText('First '+n+' Word'+(n===1?'':'s'),'Wrap, Pad & Repeat','Keep only the first '+n+' word'+(n===1?'':'s')+' of the input.','firstWords',n);
    regText('Last '+n+' Word'+(n===1?'':'s'),'Wrap, Pad & Repeat','Keep only the last '+n+' word'+(n===1?'':'s')+' of the input.','lastWords',n);
    regText('First '+n+' Line'+(n===1?'':'s'),'Wrap, Pad & Repeat','Keep only the first '+n+' line'+(n===1?'':'s')+' of the input.','firstLines',n,
      'alpha\nbravo\ncharlie\ndelta\necho\nfoxtrot\ngolf\nhotel');
    regText('Last '+n+' Line'+(n===1?'':'s'),'Wrap, Pad & Repeat','Keep only the last '+n+' line'+(n===1?'':'s')+' of the input.','lastLines',n,
      'alpha\nbravo\ncharlie\ndelta\necho\nfoxtrot\ngolf\nhotel');
  });
  for(i=1;i<=10;i++){
    regText('Rotate Text Left by '+i,'Case & Style','Move the first '+i+' character'+(i===1?'':'s')+' to the end of the text.','rotate',i,'NexusQuantum');
    regText('Rotate Text Right by '+i,'Case & Style','Move the last '+i+' character'+(i===1?'':'s')+' to the start of the text.','rotate',-i,'NexusQuantum');
  }
  [['text','Plain Text'],['hex','Hex Encoding'],['binary','Binary Encoding'],['base64','Base64 Encoding']].forEach(function(src){
    [2,4,6,8,10,16].forEach(function(size){
      regText('Group '+src[1]+' in Chunks of '+size,'Encoding',
        'Encode the input as '+src[1].toLowerCase()+' and split it into space-separated groups of '+size+' characters for readability.',
        'chunk',[src[0],size],'Hello Nexus Quantum');
    });
  });
  var hashAlgos=[['fnv1a','FNV-1a 32-bit'],['fnv1','FNV-1 32-bit'],['djb2','djb2'],['sdbm','sdbm'],
    ['jenkins','Jenkins One-at-a-Time'],['crc32','CRC-32'],['adler32','Adler-32']];
  var hashFmts=[['hex','Hex'],['HEX','Uppercase Hex'],['decimal','Decimal'],['binary','Binary'],['base64','Base64']];
  hashAlgos.forEach(function(al){hashFmts.forEach(function(fm){
    regText(al[1]+' Hash — '+fm[1]+' Output','Hash & Checksum',
      'Compute the '+al[1]+' checksum/hash of the UTF-8 text and show it in '+fm[1].toLowerCase()+' form. Fast non-cryptographic hash, good for change detection.',
      'hash32',[al[0],fm[0]],'Hello Nexus Quantum');
  });});
  [['SHA-1','SHA-1'],['SHA-256','SHA-256'],['SHA-384','SHA-384'],['SHA-512','SHA-512']].forEach(function(al){
    [['hex','Hex'],['HEX','Uppercase Hex'],['base64','Base64']].forEach(function(fm){
      regText(al[1]+' Hash — '+fm[1]+' Output','Hash & Checksum',
        'Compute the cryptographic '+al[1]+' digest of the text (Web Crypto) and show it in '+fm[1].toLowerCase()+' form.',
        'sha',[al[0],fm[0]],'Hello Nexus Quantum');
    });
  });
})();
/* Named transform library: [name, category, description, kind, param, sample?] */
var TEXT_LIB=[
['UPPERCASE Converter','Case & Style','Convert all letters to uppercase.','upper'],
['lowercase Converter','Case & Style','Convert all letters to lowercase.','lower'],
['Title Case Converter','Case & Style','Capitalize the first letter of every word.','title'],
['Sentence Case Converter','Case & Style','Capitalize the first letter of each sentence and lowercase the rest.','sentence'],
['Capitalize First Letter','Case & Style','Capitalize only the very first character.','capitalizeFirst'],
['Swap Case (tOGGLE)','Case & Style','Flip uppercase to lowercase and vice versa.','swapCase'],
['AlTeRnAtInG CaSe','Case & Style','Alternate lower and upper case letter by letter.','alternating'],
['camelCase Converter','Case & Style','Convert words to camelCase, as used for JavaScript variables.','camel',null,'nexus quantum features rock'],
['PascalCase Converter','Case & Style','Convert words to PascalCase, as used for class names.','pascal',null,'nexus quantum features'],
['snake_case Converter','Case & Style','Convert words to snake_case, as used in Python.','snake',null,'Nexus Quantum Features'],
['kebab-case Converter','Case & Style','Convert words to kebab-case, as used in URLs and CSS.','kebab',null,'Nexus Quantum Features'],
['CONSTANT_CASE Converter','Case & Style','Convert words to CONSTANT_CASE for constants.','constant',null,'max retry count'],
['dot.case Converter','Case & Style','Join words with dots.','dotCase',null,'Nexus Quantum Features'],
['slash/case Converter','Case & Style','Join words with slashes, like a path.','slashCase',null,'Nexus Quantum Features'],
['URL Slug Generator','Case & Style','Make a clean URL slug: lowercase, hyphens, accents stripped.','slug','-','Héllo Wörld! This is Nexus #2'],
['Underscore Slug Generator','Case & Style','Make a slug joined with underscores instead of hyphens.','slug','_','Héllo Wörld! This is Nexus'],
['Spaced Out Letters','Case & Style','Put a space between every character.','spaced',' ','NEXUS'],
['Dotted Letters','Case & Style','Put a dot between every character.','spaced','.','NEXUS'],
['Vertical Text','Case & Style','Put every character on its own line.','vertical',null,'NEXUS'],
['Reverse Text','Case & Style','Reverse the order of all characters.','reverseChars'],
['Reverse Word Order','Case & Style','Reverse the order of words, keeping each word intact.','reverseWords'],
['Reverse Each Word','Case & Style','Reverse the letters inside every word.','reverseEachWord'],
['Reverse Line Order','Case & Style','Reverse the order of lines.','reverseLines',null,'first\nsecond\nthird'],
['Leetspeak — Light','Case & Style','Replace a few letters with look-alike digits (4, 3, 1, 0…).','leet',1,'elite hacker status'],
['Leetspeak — Medium','Case & Style','Heavier leetspeak substitutions.','leet',2,'elite hacker status'],
['Leetspeak — Extreme','Case & Style','Maximum ASCII-art leetspeak.','leet',3,'elite hacker'],
['Fullwidth Text','Case & Style','Convert ASCII to ｆｕｌｌｗｉｄｔｈ characters.','fullwidth',null,'Nexus Quantum 123'],
['Circled Letters','Case & Style','Convert letters and digits to circled forms ⒩ⓔⓧⓤⓢ.','circled',null,'Nexus 123'],
['Squared Letters','Case & Style','Convert letters to squared emoji-style forms.','squared',null,'Nexus'],
['Parenthesized Letters','Case & Style','Convert letters to parenthesized forms ⒩⒠⒳⒰⒮.','parenthesized',null,'Nexus'],
['Bold Unicode Text','Case & Style','Mathematical bold letters that work in plain text.','mathStyle','bold','Nexus Quantum 123'],
['Monospace Unicode Text','Case & Style','Mathematical monospace letters for plain text.','mathStyle','monospace','Nexus Quantum 123'],
['Sans-Serif Unicode Text','Case & Style','Mathematical sans-serif letters for plain text.','mathStyle','sans','Nexus Quantum 123'],
['Sans Bold Unicode Text','Case & Style','Mathematical sans-serif bold letters for plain text.','mathStyle','sansBold','Nexus Quantum 123'],
['Small Caps Text','Case & Style','Convert to Unicode small capital letters.','smallCaps',null,'Nexus Quantum'],
['Superscript Text','Case & Style','Raise letters and digits to superscript where Unicode allows.','superscript',null,'E = mc2'],
['Subscript Text','Case & Style','Lower letters and digits to subscript where Unicode allows.','subscript',null,'H2O and CO2'],
['Upside-Down Text','Case & Style','Flip text upside down with Unicode look-alikes.','upsideDown',null,'Nexus Quantum'],
['Strikethrough Text','Case & Style','Add a combining strikethrough to every character.','strike',null,'crossed out'],
['Underlined Text','Case & Style','Add a combining underline to every character.','underline',null,'underlined words'],
['Zalgo Glitch Text','Case & Style','Add deterministic combining glitch marks to every character.','zalgo',null,'Nexus Quantum'],
['Pig Latin Translator','Case & Style','Translate English words into Pig Latin.','pigLatin',null,'Hello Nexus, this is a test'],
['Acronym Maker','Case & Style','Take the first letter of every word to form an acronym.','acronym',null,'National Aeronautics and Space Administration'],
['Initials Maker','Case & Style','Turn a name into dotted initials.','initials',null,'Ada Lovelace Byron'],
['Base64 Encode','Encoding','Encode UTF-8 text as Base64.','b64enc',null,'Hello Nexus Quantum!'],
['Base64 Decode','Encoding','Decode Base64 back to UTF-8 text.','b64dec',null,'SGVsbG8gTmV4dXMgUXVhbnR1bSE='],
['Base64URL Encode','Encoding','URL-safe Base64 without padding, as used in JWTs.','b64urlEnc',null,'Hello Nexus? Quantum/42'],
['Base64URL Decode','Encoding','Decode URL-safe Base64 (padding optional).','b64urlDec',null,'SGVsbG8gTmV4dXM_'],
['Base32 Encode','Encoding','Encode text as RFC 4648 Base32.','b32enc',null,'Hello Nexus'],
['Base32 Decode','Encoding','Decode RFC 4648 Base32 back to text.','b32dec',null,'JBSWY3DPEBHGK6DVOM======'],
['Hex Encode','Encoding','Encode UTF-8 bytes as continuous hexadecimal.','hexEnc','','Hello Nexus'],
['Hex Encode with Spaces','Encoding','Encode UTF-8 bytes as space-separated hex pairs.','hexEnc',' ','Hello Nexus'],
['Hex Decode','Encoding','Decode hexadecimal bytes back to UTF-8 text.','hexDec',null,'48656c6c6f204e65787573'],
['Binary Encode','Encoding','Encode each UTF-8 byte as 8 binary digits.','binaryEnc',' ','Hi Nexus'],
['Binary Decode','Encoding','Decode space-separated binary byte groups back to text.','binaryDec',null,'01001000 01101001'],
['Octal Encode','Encoding','Encode each UTF-8 byte as a 3-digit octal number.','octalEnc',null,'Hi Nexus'],
['Octal Decode','Encoding','Decode space-separated octal byte groups back to text.','octalDec',null,'110 151'],
['Decimal Byte Values','Encoding','Show the decimal UTF-8 byte value of every character.','decimalBytes',null,'Hi Nexus'],
['Unicode Codepoints','Encoding','Show U+ codepoints for every character, including emoji.','codepoints',null,'Nexus 🚀 é'],
['From Unicode Codepoints','Encoding','Turn U+ codepoints back into characters.','fromCodepoints',null,'U+004E U+0065 U+0078 U+0075 U+0073 U+0020 U+1F680'],
['URL Percent-Encode','Encoding','Percent-encode text for safe use in a URL query value.','urlEnc',null,'nexus quantum & friends?'],
['URL Percent-Decode','Encoding','Decode percent-encoded URL text.','urlDec',null,'nexus%20quantum%20%26%20friends%3F'],
['URL Encode (Full URI)','Encoding','Encode a full URI while keeping : / ? & = intact.','urlFullEnc',null,'https://example.com/a b?x=1&y=two words'],
['HTML Entity Encode','Encoding','Escape < > & and quotes as HTML entities.','htmlEnc',null,'<b>Nexus & "Quantum"</b>'],
['HTML Entity Decode','Encoding','Turn HTML entities back into characters.','htmlDec',null,'&lt;b&gt;Nexus &amp; &quot;Quantum&quot;&lt;/b&gt;'],
['Morse Code Encode','Encoding','Translate text to Morse code (words separated by /).','morseEnc',null,'SOS Nexus 123'],
['Morse Code Decode','Encoding','Translate Morse code back to text.','morseDec',null,'... --- ... / -. . -..- ..- ...'],
['NATO Phonetic Alphabet','Encoding','Spell text in the NATO phonetic alphabet.','nato',null,'Nexus 42'],
['Braille Encode (Grade 1)','Encoding','Convert letters to Unicode Braille patterns.','brailleEnc',null,'nexus quantum'],
['Braille Decode','Encoding','Convert Unicode Braille patterns back to letters.','brailleDec',null,'⠝⠑⠭⠥⠎'],
['A1Z26 Encode','Encoding','Replace letters with their alphabet positions (A=1 … Z=26).','a1z26Enc',null,'NEXUS'],
['A1Z26 Decode','Encoding','Turn alphabet-position numbers back into letters.','a1z26Dec',null,'14-5-24-21-19'],
['Bacon Cipher Encode','Encoding','Encode letters as 5-symbol A/B Bacon cipher groups.','baconEnc',null,'NEXUS'],
['Bacon Cipher Decode','Encoding','Decode Bacon cipher A/B groups back to letters.','baconDec',null,'ABBAB AABAA BABBB BABAA BAABA'],
['ROT13 Cipher','Encoding','The classic ROT13 letter rotation; applying it twice restores the text.','rot13',null,'Hello Nexus'],
['ROT47 Cipher','Encoding','Rotate all printable ASCII characters by 47.','rot47',null,'Hello Nexus! 123'],
['Atbash Cipher','Encoding','Mirror the alphabet: A↔Z, B↔Y, C↔X…','atbash',null,'Hello Nexus'],
['Caesar Brute Force — All 25 Shifts','Encoding','Show every Caesar shift at once to crack an unknown shift.','caesarBrute',null,'Khoor Qhaxv'],
['JSON Pretty Printer (2 spaces)','Format & Convert','Validate and pretty-print JSON with 2-space indent.','jsonPretty',2,'{"name":"Nexus","tools":[1,2,3],"ok":true}'],
['JSON Pretty Printer (4 spaces)','Format & Convert','Validate and pretty-print JSON with 4-space indent.','jsonPretty',4,'{"name":"Nexus","tools":[1,2,3]}'],
['JSON Pretty Printer (Tabs)','Format & Convert','Validate and pretty-print JSON with tab indent.','jsonPretty','\t','{"name":"Nexus","tools":[1,2,3]}'],
['JSON Minifier','Format & Convert','Validate JSON and strip all unnecessary whitespace.','jsonMinify',null,'{\n  "name": "Nexus",\n  "ok": true\n}'],
['CSV to JSON Converter','Format & Convert','Convert CSV with a header row into a JSON array of objects.','csvToJson',null,'name,score\nNexus,42\nQuantum,99'],
['JSON to CSV Converter','Format & Convert','Convert a JSON array of objects into CSV.','jsonToCsv',null,'[{"name":"Nexus","score":42},{"name":"Quantum","score":99}]'],
['XML Escape','Format & Convert','Escape text for safe inclusion in XML.','xmlEscape',null,'<tag attr="x">Nexus & Quantum</tag>'],
['Number to Roman Numerals','Format & Convert','Convert a number from 1 to 3999 into Roman numerals.','romanEnc',null,'2026'],
['Roman Numerals to Number','Format & Convert','Convert Roman numerals back into a decimal number.','romanDec',null,'MMXXVI'],
['Number to English Words','Format & Convert','Spell out a whole number in English words.','numberWords',null,'1234567'],
['Luhn Checksum Validator','Hash & Checksum','Check whether a card-style number passes the Luhn checksum.','luhnCheck',null,'4242424242424242'],
['Luhn Check Digit Finder','Hash & Checksum','Find the Luhn check digit for a partial number.','luhnDigit',null,'424242424242424'],
['ISBN Check Digit Finder','Hash & Checksum','Compute the ISBN-10 or ISBN-13 check digit from the first 9 or 12 digits.','isbnCheckDigit',null,'978030640615'],
['Card Number Grouper','Format & Convert','Group digits in blocks of four for readability.','cardGroups',null,'4242424242424242'],
];
TEXT_LIB.push(
['Sort Lines A to Z','Lines & Lists','Sort lines alphabetically, ascending.','sortLinesAsc',null,'banana\napple\ncherry'],
['Sort Lines Z to A','Lines & Lists','Sort lines alphabetically, descending.','sortLinesDesc',null,'banana\napple\ncherry'],
['Sort Lines by Length (Shortest First)','Lines & Lists','Sort lines from shortest to longest.','sortLinesLength',null,'watermelon\nfig\nbanana\nkiwi'],
['Sort Lines by Length (Longest First)','Lines & Lists','Sort lines from longest to shortest.','sortLinesLengthDesc',null,'watermelon\nfig\nbanana\nkiwi'],
['Sort Words A to Z','Lines & Lists','Sort the words in the text alphabetically.','sortWordsAsc',null,'banana apple cherry date'],
['Sort Words by Length','Lines & Lists','Sort words from shortest to longest.','sortWordsLength',null,'watermelon fig banana kiwi'],
['Sort Letters','Lines & Lists','Sort every letter alphabetically (anagram signature).','sortLetters',null,'nexus quantum'],
['Remove Duplicate Lines','Lines & Lists','Keep the first copy of each line, drop repeats.','dedupeLines',null,'apple\nbanana\napple\ncherry\nbanana'],
['Remove Duplicate Lines (Ignore Case)','Lines & Lists','Dedupe lines treating Apple and apple as the same.','dedupeLinesCI',null,'Apple\napple\nBanana\nBANANA'],
['Remove Duplicate Words','Lines & Lists','Keep each word once, in first-seen order.','dedupeWords',null,'the quick brown fox jumps over the lazy dog'],
['Find Duplicate Lines','Lines & Lists','List lines that appear more than once, with counts.','duplicateLinesOnly',null,'apple\nbanana\napple\ncherry\nbanana\nbanana'],
['Number Lines (1. 2. 3.)','Lines & Lists','Prefix each line with its number and a dot.','numberLines','dot','alpha\nbravo\ncharlie'],
['Number Lines (01 02 03)','Lines & Lists','Prefix each line with a zero-padded number.','numberLines','pad','alpha\nbravo\ncharlie'],
['Number Lines ((1) (2))','Lines & Lists','Prefix each line with a parenthesized number.','numberLines','paren','alpha\nbravo\ncharlie'],
['Number Lines ([1] [2])','Lines & Lists','Prefix each line with a bracketed number.','numberLines','bracket','alpha\nbravo\ncharlie'],
['Number Lines (#1 #2)','Lines & Lists','Prefix each line with a hash number.','numberLines','hash','alpha\nbravo\ncharlie'],
['Bullet Lines with Dashes','Lines & Lists','Turn lines into a dash-bulleted list.','bulletLines','-','alpha\nbravo\ncharlie'],
['Bullet Lines with Bullets','Lines & Lists','Turn lines into a • bulleted list.','bulletLines','•','alpha\nbravo\ncharlie'],
['Bullet Lines with Stars','Lines & Lists','Turn lines into a star-bulleted list.','bulletLines','*','alpha\nbravo\ncharlie'],
['Bullet Lines with Checkmarks','Lines & Lists','Turn lines into a ✓ checklist.','bulletLines','✓','alpha\nbravo\ncharlie'],
['Quote Lines (Markdown)','Lines & Lists','Prefix lines with > for a Markdown blockquote.','quoteLines',null,'To be, or not to be\nThat is the question'],
['Wrap Lines in Double Quotes','Lines & Lists','Put double quotes around every line.','wrapLines',['"','"'],'alpha\nbravo'],
['Wrap Lines in Single Quotes','Lines & Lists','Put single quotes around every line.','wrapLines',["'","'"],'alpha\nbravo'],
['Wrap Lines in Brackets','Lines & Lists','Put square brackets around every line.','wrapLines',['[',']'],'alpha\nbravo'],
['Wrap Lines in Parentheses','Lines & Lists','Put parentheses around every line.','wrapLines',['(',')'],'alpha\nbravo'],
['Wrap Text in Quotes','Lines & Lists','Put double quotes around the whole text.','wrapWhole',['"','"'],'Nexus Quantum'],
['Join Lines with Commas','Lines & Lists','Join lines into one comma-separated line.','joinLines',', ','alpha\nbravo\ncharlie'],
['Join Lines with Semicolons','Lines & Lists','Join lines into one semicolon-separated line.','joinLines','; ','alpha\nbravo\ncharlie'],
['Join Lines with Pipes','Lines & Lists','Join lines with pipe separators.','joinLines',' | ','alpha\nbravo\ncharlie'],
['Join Lines with Spaces','Lines & Lists','Join lines into a single flowing line.','joinLines',' ','alpha bravo\ncharlie delta'],
['Split Commas into Lines','Lines & Lists','Split comma-separated values onto separate lines.','splitToLines',',','alpha, bravo, charlie, delta'],
['Split Semicolons into Lines','Lines & Lists','Split semicolon-separated values onto separate lines.','splitToLines',';','alpha; bravo; charlie'],
['Split Pipes into Lines','Lines & Lists','Split pipe-separated values onto separate lines.','splitToLines','|','alpha | bravo | charlie'],
['Trim Every Line','Lines & Lists','Remove leading and trailing spaces from each line.','trimLines',null,'  alpha  \n   bravo\ncharlie   '],
['Remove Blank Lines','Lines & Lists','Delete empty and whitespace-only lines.','removeBlankLines',null,'alpha\n\nbravo\n   \ncharlie'],
['Shuffle Lines (Seeded)','Lines & Lists','Shuffle lines deterministically: same input always gives the same order.','shuffleLinesSeeded',null,'alpha\nbravo\ncharlie\ndelta\necho\nfoxtrot'],
['Longest Line Finder','Lines & Lists','Show the longest line in the input.','longestLine',null,'short\na much longer line here\nmedium line'],
['Shortest Line Finder','Lines & Lists','Show the shortest non-empty line in the input.','shortestLine',null,'short\na much longer line here\nmedium line'],
['Prefix Lines with TODO:','Lines & Lists','Add “TODO: ” to the start of every line.','prefixLines','TODO: ','write docs\nship it'],
['Suffix Lines with Semicolon','Lines & Lists','Add a semicolon to the end of every line.','suffixLines',';','alpha\nbravo'],
['Every 2nd Line','Lines & Lists','Keep every second line, starting with the first.','everyNthLine',2,'one\ntwo\nthree\nfour\nfive\nsix'],
['Every 3rd Line','Lines & Lists','Keep every third line, starting with the first.','everyNthLine',3,'one\ntwo\nthree\nfour\nfive\nsix\nseven'],
['Remove Vowels','Cleanup & Extract','Strip all vowels (a e i o u) from the text.','removeVowels'],
['Remove Consonants','Cleanup & Extract','Strip all consonants, leaving vowels and punctuation.','removeConsonants'],
['Remove All Spaces','Cleanup & Extract','Remove every whitespace character.','removeSpaces'],
['Collapse Extra Spaces','Cleanup & Extract','Squeeze repeated spaces and blank lines down to one.','collapseSpaces',null,'Too    many     spaces\n\n\n\nand blank lines'],
['Remove Punctuation','Cleanup & Extract','Strip punctuation, keeping letters, digits, and spaces.','removePunctuation'],
['Remove Digits','Cleanup & Extract','Strip all digits from the text.','removeDigits'],
['Remove Letters','Cleanup & Extract','Strip all letters, keeping digits and punctuation.','removeLetters'],
['Keep Only Digits','Cleanup & Extract','Extract just the digits, e.g. to clean a phone number.','keepDigits',null,'Call (555) 123-4567 ext. 89'],
['Remove Repeated Characters','Cleanup & Extract','Collapse runs of the same character to one (sooo → so).','removeDuplicateChars',null,'soooo   goood!!!'],
['Remove All Duplicate Characters','Cleanup & Extract','Keep each distinct character only once.','removeAllDuplicateChars',null,'mississippi'],
['Strip HTML Tags','Cleanup & Extract','Remove HTML tags, keeping the text content.','removeHtmlTags',null,'<p>Hello <b>Nexus</b> &amp; friends</p>'],
['Remove URLs','Cleanup & Extract','Delete http/https links from the text.','removeUrls',null,'See https://example.com/page for details and https://nexus.example too'],
['Remove Email Addresses','Cleanup & Extract','Delete email addresses from the text.','removeEmails',null,'Contact ada@example.com or grace@test.org today'],
['Remove Stopwords','Cleanup & Extract','Remove common English stopwords (the, and, of…).','removeStopwords',null,'the quick brown fox jumps over the lazy dog'],
['Extract Email Addresses','Cleanup & Extract','Pull every email address out of the text, deduped.','extractEmails',null,'Write to ada@example.com, grace@test.org, or ada@example.com again'],
['Extract URLs','Cleanup & Extract','Pull every http/https URL out of the text, deduped.','extractUrls',null,'See https://example.com/a and https://nexus.example/b today'],
['Extract Numbers','Cleanup & Extract','Pull every number out of the text, one per line.','extractNumbers',null,'I have 3 cats, 12.5 kg of food, and -4 degrees outside'],
['Extract Hashtags','Cleanup & Extract','Pull every #hashtag out of the text, deduped.','extractHashtags',null,'Loving #Nexus and #quantum tools #Nexus'],
['Extract @Mentions','Cleanup & Extract','Pull every @mention out of the text, deduped.','extractMentions',null,'Thanks @ada and @grace for the help'],
['Extract Capitalized Words','Cleanup & Extract','List capitalized words, a quick proper-noun finder.','extractCapitalized',null,'Ada Lovelace met Charles Babbage in London'],
['Extract Quoted Text','Cleanup & Extract','Pull the contents of every quoted string.','extractQuoted',null,'She said "hello Nexus" and then \'goodbye\''],
['Filename-Safe Name','Cleanup & Extract','Replace characters that are illegal in filenames with dashes.','filenameSafe',null,'My Report: Q1/Q2 *final*?.docx'],
['Normalize Whitespace','Cleanup & Extract','Trim and collapse all whitespace runs to single spaces.','trimEachWord',null,'  hello \n\n  nexus \t quantum  '],
['Fix Double Punctuation','Cleanup & Extract','Collapse !! and .. and remove spaces before punctuation.','fixDoublePunctuation',null,'Wait.. what ?! Really !!'],
['Smart Quotes & Dashes','Cleanup & Extract','Convert straight quotes to curly, -- to em dash, ... to ellipsis.','smartQuotes',null,'"Hello," she said -- it\'s Nexus...'],
['Plain Quotes & Dashes','Cleanup & Extract','Convert curly quotes and dashes back to plain ASCII.','plainQuotes',null,'“Hello,” she said — it’s Nexus…'],
['Word & Character Counter','Count & Analyze','Count characters, words, sentences, lines, paragraphs, and reading time.','countAll'],
['Vowel & Consonant Counter','Count & Analyze','Count vowels, consonants, digits, and spaces.','countVowels'],
['Word Frequency — Top 10','Count & Analyze','Show the 10 most frequent words with counts.','wordFrequency',10,'the cat sat on the mat and the cat purred'],
['Word Frequency — Top 30','Count & Analyze','Show the 30 most frequent words with counts.','wordFrequency',30],
['Word Frequency — Top 100','Count & Analyze','Show the 100 most frequent words with counts.','wordFrequency',100],
['Letter Frequency Analyzer','Count & Analyze','Frequency of each letter, useful for cipher cracking.','letterFrequency'],
['Unique Word Analyzer','Count & Analyze','Count distinct words and list them alphabetically.','uniqueWords'],
['Longest Words Finder','Count & Analyze','List the 15 longest distinct words with lengths.','longestWords'],
['Readability Analyzer','Count & Analyze','Flesch Reading Ease and grade level for the text.','readability'],
['Palindrome Checker','Count & Analyze','Check whether text reads the same forwards and backwards.','palindromeCheck',null,'A man, a plan, a canal: Panama'],
['Anagram Checker','Count & Analyze','Check whether two lines (one per line) are anagrams.','anagramCheck',null,'listen\nsilent'],
['Line Difference Finder','Count & Analyze','Compare two versions separated by a --- line; show lines unique to each.','diffLines',null,'apple\nbanana\ncherry\n---\napple\ndate\ncherry']
);
TEXT_LIB.forEach(function(e){regText(e[0],e[1],e[2],e[3],e[4],e[5]);});
var COUNT_C=seq-COUNT_A-COUNT_B;
/* Exposed for verification and debugging. */
window.NexusQuantumM2={sites:COUNT_A,aiPromptTools:COUNT_B,textTools:COUNT_C,total:seq,transform:applyTransform};
})();
