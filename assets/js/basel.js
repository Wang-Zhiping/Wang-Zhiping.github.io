// Basel page: language switcher, intro animation (globe → Switzerland → Basel → Roche Tower),
// and the "Z Basel a mym Rhy" player.
(function () {
  // ---------------------------------------------------------------- Language
  var titles = {
    "en": "Basel, the Greatest City",
    "zh-CN": "最伟大的城市 Basel",
    "de": "Basel, die grossartigste Stadt",
    "it": "Basilea, la città più grandiosa",
    "fr": "Bâle, la plus grandiose des villes"
  };
  var siteName = document.title.split(" | ").slice(1).join(" | ");
  var buttons = document.querySelectorAll("[data-set-lang]");

  function setLang(lang) {
    if (!titles[lang]) lang = "en";
    var root = document.documentElement;
    root.setAttribute("data-lang", lang);
    root.setAttribute("lang", lang);
    document.title = titles[lang] + (siteName ? " | " + siteName : "");
    for (var i = 0; i < buttons.length; i++) {
      buttons[i].setAttribute("aria-pressed", buttons[i].getAttribute("data-set-lang") === lang ? "true" : "false");
    }
    try { localStorage.setItem("basel-lang", lang); } catch (e) {}
    return lang;
  }
  for (var i = 0; i < buttons.length; i++) {
    buttons[i].addEventListener("click", function () { setLang(this.getAttribute("data-set-lang")); });
  }
  var saved = null;
  try { saved = localStorage.getItem("basel-lang"); } catch (e) {}
  var lang = setLang(saved || "en");

  // ---------------------------------------------------------------- Contents
  // Highlight the section currently being read in the sidebar.
  var sideLinks = document.querySelectorAll(".basel-side a[data-sec]");
  if (sideLinks.length && "IntersectionObserver" in window) {
    var visible = {};
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { visible[e.target.id] = e.isIntersecting; });
      var current = null;
      for (var k = 0; k < sideLinks.length; k++) {
        var id = sideLinks[k].getAttribute("data-sec");
        if (visible[id]) { current = id; break; }
      }
      if (!current) return;
      for (var m = 0; m < sideLinks.length; m++) {
        sideLinks[m].classList.toggle("active", sideLinks[m].getAttribute("data-sec") === current);
      }
    }, { rootMargin: "-20% 0px -60% 0px" });
    document.querySelectorAll(".basel-article section[id]").forEach(function (sec) { io.observe(sec); });
  }

  // ---------------------------------------------------------------- Song
  // The iframe asks YouTube to autoplay. Browsers that block sound until the visitor interacts
  // get another try on the first click, tap or key press anywhere on the page (skipping the intro counts).
  var player = null, playerReady = false;
  function isPlaying() { return player && player.getPlayerState && player.getPlayerState() === 1; }
  function tryPlay() { if (playerReady && !isPlaying()) player.playVideo(); }
  var gestureEvents = ["pointerdown", "keydown", "touchend"];
  function onGesture() {
    gestureEvents.forEach(function (e) { document.removeEventListener(e, onGesture, true); });
    tryPlay();
  }
  gestureEvents.forEach(function (e) { document.addEventListener(e, onGesture, true); });

  window.onYouTubeIframeAPIReady = function () {
    player = new YT.Player("basel-song", {
      events: { onReady: function () { playerReady = true; player.playVideo(); } }
    });
  };
  var api = document.createElement("script");
  api.src = "https://www.youtube.com/iframe_api";
  document.head.appendChild(api);

  // ---------------------------------------------------------------- Intro
  // The intro is always in English, whatever language the page is set to.
  var INTRO = { skip: "Skip ›", ch: "Switzerland", chSub: "In the heart of Europe", basel: "Basel", baselSub: "Where Switzerland, France and Germany meet", roche: "Roche Tower · 205 m", rocheSub: "Switzerland's tallest building", city: "47.56° N · 7.59° E · on the Rhine" };
  var BASEL = [7.5886, 47.5596];
  var SWISS_CENTER = [8.23, 46.8];
  var START = [105, 30];

  function runIntro() {
    var el = document.getElementById("basel-intro");
    if (!el) return;
    if (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    var t = INTRO;
    var root = document.documentElement;
    el.hidden = false;
    root.style.overflow = "hidden";

    el.querySelector(".bi-skip").textContent = t.skip;
    var setText = function (id, text) { var n = document.getElementById(id); if (n) n.textContent = text; };
    setText("bi-roche-t", t.roche);
    setText("bi-roche-s", t.rocheSub);
    setText("bi-city-sub", t.city);

    var sky = el.querySelector(".bi-skyline");
    function fitSkyline() {
      // Keep the towers in frame on narrow screens: centre the crop on them.
      sky.setAttribute("preserveAspectRatio", "xMidYMid slice");
      sky.setAttribute("viewBox", innerWidth / innerHeight < 1 ? "320 0 1000 1066" : "0 0 1600 1066");
    }
    fitSkyline();

    var cap = el.querySelector(".bi-caption"), capB = cap.querySelector("b"), capS = cap.querySelector("span");
    function caption(b, s) { capB.textContent = b; capS.textContent = s; cap.classList.add("on"); }

    var done = false, stage = "wait", timers = [], raf = 0;
    function later(fn, ms) { timers.push(setTimeout(fn, ms)); }
    function finish() {
      if (done) return;
      done = true;
      timers.forEach(clearTimeout);
      cancelAnimationFrame(raf);
      el.classList.add("out");
      setTimeout(function () { el.hidden = true; root.style.overflow = ""; }, 850);
    }
    el.addEventListener("click", finish);
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") finish(); });

    function skylineStage() {
      if (done || stage === "sky") return;
      stage = "sky";
      cancelAnimationFrame(raf);
      cap.classList.remove("on");
      el.classList.add("sky");
      later(function () { el.classList.add("grow"); }, 500);
      later(finish, 4600);
    }

    if (!window.d3 || !window.topojson || !window.fetch) { skylineStage(); return; }

    // If the map data is slow, go straight to the skyline.
    later(function () { if (stage === "wait") skylineStage(); }, 3500);

    fetch("https://cdn.jsdelivr.net/npm/world-atlas@2.0.2/countries-50m.json")
      .then(function (r) { return r.json(); })
      .then(function (topo) { if (stage === "wait" && !done) globeStage(topo); })
      .catch(function () { skylineStage(); });

    function globeStage(topo) {
      stage = "globe";
      var canvas = el.querySelector("canvas"), ctx = canvas.getContext("2d");
      var W, H, dpr = Math.min(window.devicePixelRatio || 1, 2);
      function size() {
        W = innerWidth; H = innerHeight;
        canvas.width = W * dpr; canvas.height = H * dpr;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        fitSkyline();
      }
      size();
      addEventListener("resize", size);

      var countries = topojson.feature(topo, topo.objects.countries);
      var borders = topojson.mesh(topo, topo.objects.countries, function (a, b) { return a !== b; });
      var swiss = countries.features.filter(function (f) { return f.id === "756" || (f.properties && f.properties.name === "Switzerland"); })[0];
      var grat = d3.geoGraticule10();
      var proj = d3.geoOrthographic().clipAngle(90).precision(0.4);
      var path = d3.geoPath(proj, ctx);
      var spin = d3.geoInterpolate(START, SWISS_CENTER);
      var ease = d3.easeCubicInOut;

      function draw(center, scale, swissAlpha, pinT) {
        ctx.clearRect(0, 0, W, H);
        proj.translate([W / 2, H / 2]).scale(scale).rotate([-center[0], -center[1]]);

        var g = ctx.createRadialGradient(W / 2 - scale * 0.3, H / 2 - scale * 0.3, scale * 0.1, W / 2, H / 2, scale);
        g.addColorStop(0, "#245a86"); g.addColorStop(1, "#0c2338");
        ctx.beginPath(); path({ type: "Sphere" }); ctx.fillStyle = g; ctx.fill();
        ctx.beginPath(); path(grat); ctx.strokeStyle = "rgba(255,255,255,0.08)"; ctx.lineWidth = 0.6; ctx.stroke();
        ctx.beginPath(); path(countries); ctx.fillStyle = "#3f7a62"; ctx.fill();
        ctx.beginPath(); path(borders); ctx.strokeStyle = "rgba(255,255,255,0.28)"; ctx.lineWidth = 0.6; ctx.stroke();
        if (swiss && swissAlpha > 0) {
          ctx.beginPath(); path(swiss);
          ctx.fillStyle = "rgba(213,43,30," + swissAlpha + ")"; ctx.fill();
          ctx.strokeStyle = "rgba(255,255,255," + swissAlpha + ")"; ctx.lineWidth = 2; ctx.stroke();
        }
        if (pinT > 0) {
          var p = proj(BASEL);
          if (p) {
            for (var k = 0; k < 3; k++) {
              var phase = (pinT * 1.6 + k / 3) % 1;
              ctx.beginPath(); ctx.arc(p[0], p[1], 6 + phase * 46, 0, 2 * Math.PI);
              ctx.strokeStyle = "rgba(255,211,138," + (1 - phase) * Math.min(1, pinT * 3) + ")"; ctx.lineWidth = 2; ctx.stroke();
            }
            ctx.beginPath(); ctx.arc(p[0], p[1], 8, 0, 2 * Math.PI);
            ctx.fillStyle = "#ffd38a"; ctx.fill();
            ctx.lineWidth = 3; ctx.strokeStyle = "#fff"; ctx.stroke();
            ctx.globalAlpha = Math.min(1, pinT * 3);
            ctx.font = "800 " + Math.round(Math.max(18, Math.min(W, H) * 0.035)) + "px Inter, Arial, sans-serif";
            ctx.fillStyle = "#fff";
            ctx.shadowColor = "rgba(0,0,0,0.6)"; ctx.shadowBlur = 8;
            ctx.fillText(t.basel, p[0] + 16, p[1] - 12);
            ctx.shadowBlur = 0; ctx.globalAlpha = 1;
          }
        }
      }

      // Timeline (ms): spin 0–4500, zoom to Switzerland 4500–7500, Basel pin 7500–10200, then the photo.
      var R0 = Math.min(innerWidth, innerHeight) * 0.42;
      var R1 = Math.min(innerWidth, innerHeight) * 0.75 / 0.055;
      var t0 = performance.now();
      later(function () { caption(t.ch, t.chSub); }, 5900);
      later(function () { caption(t.basel, t.baselSub); }, 7800);
      later(skylineStage, 10200);

      (function frame(now) {
        if (done || stage !== "globe") return;
        var ms = now - t0;
        var center, scale, swissAlpha = 0, pinT = 0;
        if (ms < 4500) {
          center = spin(ease(ms / 4500)); scale = R0;
        } else if (ms < 7500) {
          var z = ease((ms - 4500) / 3000);
          center = SWISS_CENTER; scale = R0 * Math.pow(R1 / R0, z); swissAlpha = z;
        } else {
          center = SWISS_CENTER; scale = R1; swissAlpha = 1; pinT = (ms - 7500) / 2700;
        }
        draw(center, scale, swissAlpha, pinT);
        raf = requestAnimationFrame(frame);
      })(t0);
    }
  }
  runIntro();
})();
