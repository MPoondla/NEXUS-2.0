/* ▶️ Nexus official-embed resolver — shared by viewer.html and server.js.
   Turns watch/page URLs for providers with official embeds into playable
   embeds inside Nexus (YouTube nocookie, Vimeo, Dailymotion, Spotify,
   SoundCloud, CodePen, Google Maps). No autoplay. */
(function (root, factory) {
  "use strict";
  var api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.NexusEmbed = api;
})(typeof window !== "undefined" ? window : globalThis, function () {
  "use strict";
  var COMMON_DOMAINS = {
    youtube: "www.youtube.com", google: "www.google.com", bing: "www.bing.com",
    duckduckgo: "duckduckgo.com", wikipedia: "www.wikipedia.org", github: "github.com",
    reddit: "www.reddit.com", amazon: "www.amazon.com", facebook: "www.facebook.com",
    instagram: "www.instagram.com", tiktok: "www.tiktok.com", twitter: "x.com", x: "x.com",
    netflix: "www.netflix.com", spotify: "open.spotify.com", twitch: "www.twitch.tv",
    discord: "discord.com", whatsapp: "www.whatsapp.com", linkedin: "www.linkedin.com",
    pinterest: "www.pinterest.com", yahoo: "www.yahoo.com", apple: "www.apple.com",
    microsoft: "www.microsoft.com", openai: "openai.com", chatgpt: "chatgpt.com"
  };
  function validHostname(hostname) {
    var h = String(hostname || "").toLowerCase().replace(/\.$/, "");
    if (!h || h.length > 253 || h.indexOf("..") >= 0) return false;
    if (/^\d+\.\d+\.\d+\.\d+$/.test(h)) return h.split(".").every(function (n) { return Number(n) >= 0 && Number(n) <= 255; });
    var labels = h.split(".");
    if (h === "localhost" || /\.local$/.test(h) || /\.internal$/.test(h)) return true; // server blocks these plainly
    if (labels.length < 2) return false;
    if (!labels.every(function (label) { return /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(label); })) return false;
    return /^[a-z]{2,63}$/.test(labels[labels.length - 1]);
  }
  /* Friendly URL cleanup shared by the viewer and server:
     www.youtube. / www.youtube / youtube -> https://www.youtube.com/
     Adds https:// to domain-like text and rejects spaces/bad labels before
     any DNS/fetch work happens. Returns "" when it is not a web address. */
  function normalize(raw) {
    var text = String(raw || "").trim().replace(/^["']|["']$/g, "").trim();
    if (!text || /\s/.test(text)) return "";
    if (/^\/\//.test(text)) text = "https:" + text;
    else if (/^[a-z0-9.-]+:\d+(?:[/?#]|$)/i.test(text)) text = "https://" + text;
    else if (!/^[a-z][a-z0-9+.-]*:/i.test(text)) text = "https://" + text;
    var u;
    try { u = new URL(text); } catch (e) { return ""; }
    if (!/^https?:$/.test(u.protocol)) return "";
    var hostname = u.hostname.toLowerCase().replace(/\.+$/, "");
    var labels = hostname.split(".").filter(Boolean);
    var bare = labels[0] === "www" ? labels.slice(1) : labels;
    if (hostname === "localhost" || /\.local$/.test(hostname) || /\.internal$/.test(hostname)) { /* keep; blocked later */ }
    else if (bare.length === 1 && COMMON_DOMAINS[bare[0]]) hostname = COMMON_DOMAINS[bare[0]];
    else if (bare.length === 1 && /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/.test(bare[0])) {
      hostname = (labels[0] === "www" ? "www." : "") + bare[0] + ".com";
    }
    if (!validHostname(hostname)) return "";
    u.hostname = hostname;
    return u.toString();
  }
  function friendlyError(err) {
    var parts = [], seen = err;
    while (seen && parts.length < 4) {
      parts.push(String(seen.code || seen.message || seen || ""));
      seen = seen.cause;
    }
    var message = parts.join(" ");
    if (/ENOTFOUND|EAI_AGAIN|getaddrinfo|dns/i.test(message)) return "That website address could not be found. Check the spelling and try again.";
    if (/timed?\s*out|timeout|abort/i.test(message)) return "That website took too long to answer. Try again in a moment.";
    if (/certificate|ssl|tls/i.test(message)) return "That website has a security certificate problem, so Nexus could not open it safely.";
    if (/blocked (private|local)|private address|local address/i.test(message)) return "That address is private, so Nexus cannot open it.";
    if (/only http|invalid|bad url|missing url|complete website address/i.test(message)) return "That does not look like a complete website address. Try something like youtube.com.";
    if (/redirect/i.test(message)) return "That website sent Nexus in circles. Try opening it directly.";
    return "Nexus could not open that page. Check the address and try again.";
  }
  function parse(raw) {
    try {
      var normalized = normalize(raw);
      if (!normalized) return null;
      var u = new URL(normalized);
      if (!/^https?:$/.test(u.protocol)) return null;
      return u;
    } catch (e) { return null; }
  }
  function host(u) { return u.hostname.toLowerCase().replace(/^www\./, ""); }
  function seg(u) { return u.pathname.split("/").filter(Boolean).map(function (s) { try { return decodeURIComponent(s); } catch (e) { return s; } }); }
  function startSeconds(u) {
    var t = u.searchParams.get("t") || u.searchParams.get("start") || "";
    if (/^\d+$/.test(t)) return Number(t);
    var m = t.match(/(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?/);
    if (m && (m[1] || m[2] || m[3])) return Number(m[1] || 0) * 3600 + Number(m[2] || 0) * 60 + Number(m[3] || 0);
    return 0;
  }
  function make(provider, label, kind, embedUrl, thumbnail) {
    return { provider: provider, label: label, kind: kind, embedUrl: embedUrl, thumbnail: thumbnail || "" };
  }

  function youtube(u) {
    var h = host(u), s = seg(u), id = "";
    if (h === "youtu.be") id = s[0] || "";
    else if (["youtube.com", "m.youtube.com", "music.youtube.com", "youtube-nocookie.com"].indexOf(h) >= 0) {
      if (s[0] === "watch") id = u.searchParams.get("v") || "";
      else if (["shorts", "live", "embed", "v"].indexOf(s[0]) >= 0) id = s[1] || "";
      else if (s[0] === "playlist" && u.searchParams.get("list")) {
        return make("youtube", "YouTube playlist", "video",
          "https://www.youtube-nocookie.com/embed/videoseries?list=" + encodeURIComponent(u.searchParams.get("list")) + "&rel=0", "");
      }
    } else return null;
    if (!/^[\w-]{6,20}$/.test(id)) return null;
    var q = "?rel=0&playsinline=1";
    var start = startSeconds(u);
    if (start > 0) q += "&start=" + start;
    var list = u.searchParams.get("list");
    if (list && /^[\w-]+$/.test(list)) q += "&list=" + encodeURIComponent(list);
    return make("youtube", "YouTube", "video",
      "https://www.youtube-nocookie.com/embed/" + id + q,
      "https://i.ytimg.com/vi/" + id + "/hqdefault.jpg");
  }
  function vimeo(u) {
    var h = host(u), s = seg(u), id = "";
    if (h === "player.vimeo.com" && s[0] === "video") id = s[1] || "";
    else if (h === "vimeo.com") {
      if (/^\d+$/.test(s[0] || "")) id = s[0];
      else if (s[0] === "channels" && /^\d+$/.test(s[2] || "")) id = s[2];
      else if (s[0] === "groups" && s[2] === "videos" && /^\d+$/.test(s[3] || "")) id = s[3];
      else if (s[0] === "album" && /^\d+$/.test(s[2] || "")) id = s[2];
    } else return null;
    if (!/^\d+$/.test(id)) return null;
    var hash = u.searchParams.get("h");
    return make("vimeo", "Vimeo", "video",
      "https://player.vimeo.com/video/" + id + (hash && /^[\w-]+$/.test(hash) ? "?h=" + encodeURIComponent(hash) : ""), "");
  }
  function dailymotion(u) {
    var h = host(u), s = seg(u), id = "";
    if (h === "dai.ly") id = s[0] || "";
    else if (h === "dailymotion.com") {
      if (s[0] === "video") id = (s[1] || "").split("_")[0];
      else if (s[0] === "embed" && s[1] === "video") id = s[2] || "";
    } else return null;
    if (!/^[a-z0-9]{5,12}$/i.test(id)) return null;
    return make("dailymotion", "Dailymotion", "video",
      "https://www.dailymotion.com/embed/video/" + id,
      "https://www.dailymotion.com/thumbnail/video/" + id);
  }
  function spotify(u) {
    if (host(u) !== "open.spotify.com") return null;
    var s = seg(u);
    if (/^intl-[a-z-]+$/i.test(s[0] || "")) s = s.slice(1);
    if (s[0] === "embed") s = s.slice(1);
    var types = ["track", "album", "playlist", "episode", "show", "artist"];
    if (types.indexOf(s[0]) < 0 || !/^[A-Za-z0-9]{10,40}$/.test(s[1] || "")) return null;
    return make("spotify", "Spotify", s[0] === "track" || s[0] === "episode" ? "audio" : "audio-tall",
      "https://open.spotify.com/embed/" + s[0] + "/" + s[1] + "?utm_source=generator", "");
  }
  function soundcloud(u) {
    var h = host(u), s = seg(u);
    if (h === "w.soundcloud.com" && s[0] === "player") {
      var inner = u.searchParams.get("url");
      return inner ? soundcloud(parse(inner) || u) : null;
    }
    if (h !== "soundcloud.com" && h !== "m.soundcloud.com") return null;
    var reserved = ["discover", "stream", "search", "upload", "you", "settings", "pages", "people", "tags", "charts"];
    if (s.length < 2 || reserved.indexOf(s[0].toLowerCase()) >= 0) return null;
    var page = "https://soundcloud.com/" + s.slice(0, s[1] === "sets" ? 3 : 2).map(encodeURIComponent).join("/");
    return make("soundcloud", "SoundCloud", "audio-tall",
      "https://w.soundcloud.com/player/?url=" + encodeURIComponent(page) + "&color=%238ab4f8&auto_play=false&hide_related=true&show_comments=false&show_user=true&show_reposts=false&show_teaser=false&visual=true", "");
  }
  function codepen(u) {
    if (host(u) !== "codepen.io") return null;
    var s = seg(u);
    if (s.length >= 3 && ["pen", "full", "details", "embed", "debug"].indexOf(s[1]) >= 0 && /^[\w-]+$/.test(s[0]) && /^[\w-]+$/.test(s[2])) {
      return make("codepen", "CodePen", "app",
        "https://codepen.io/" + encodeURIComponent(s[0]) + "/embed/" + encodeURIComponent(s[2]) + "?default-tab=result&theme-id=dark", "");
    }
    return null;
  }
  function googleMaps(u) {
    var h = host(u), s = seg(u);
    var isGoogle = /(^|\.)google\.[a-z.]+$/.test(h) || h === "maps.google.com";
    if (!isGoogle || s[0] !== "maps") return null;
    if (s[1] === "embed") return make("maps", "Google Maps", "app", u.toString(), "");
    var q = u.searchParams.get("q") || u.searchParams.get("query") || u.searchParams.get("destination") || "";
    if (s[1] === "place" && s[2]) q = s[2].replace(/\+/g, " ");
    else if (s[1] === "search" && s[2]) q = s[2].replace(/\+/g, " ");
    else if (s[1] === "dir" && s.length >= 3) {
      var from = (s[2] || "").replace(/\+/g, " "), to = (s[3] || "").replace(/\+/g, " ");
      if (to) return make("maps", "Google Maps directions", "app",
        "https://www.google.com/maps?saddr=" + encodeURIComponent(from) + "&daddr=" + encodeURIComponent(to) + "&output=embed", "");
      q = from;
    }
    var at = u.pathname.match(/@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)(?:,(\d+(?:\.\d+)?)z)?/);
    if (!q && at) q = at[1] + "," + at[2];
    if (!q) return null;
    var zoom = at && at[3] ? "&z=" + Math.round(Number(at[3])) : "";
    return make("maps", "Google Maps", "app",
      "https://www.google.com/maps?q=" + encodeURIComponent(q) + zoom + "&output=embed", "");
  }

  function resolve(raw) {
    var u = parse(raw);
    if (!u) return null;
    return youtube(u) || vimeo(u) || dailymotion(u) || spotify(u) || soundcloud(u) || codepen(u) || googleMaps(u);
  }
  return { resolve: resolve, normalize: normalize, validHostname: validHostname, friendlyError: friendlyError };
});
