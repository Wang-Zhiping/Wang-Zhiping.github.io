// Basel page: language switcher, intro animation (globe → Switzerland → Basel → Roche Tower),
// and the "Z Basel a mym Rhy" player.
(function () {
  // ---------------------------------------------------------------- Language
  var titles = {
    "en": "Basel, the Greatest City",
    "zh-CN": "最伟大的城市 Basel"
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
  // World map data, shared by the intro and the rail map (fetched once).
  var atlasPromise = null;
  function loadAtlas() {
    if (!atlasPromise) {
      atlasPromise = fetch("https://cdn.jsdelivr.net/npm/world-atlas@2.0.2/countries-50m.json").then(function (r) {
        if (!r.ok) throw new Error("atlas " + r.status);
        return r.json();
      });
    }
    return atlasPromise;
  }
  var BASEL = [7.5886, 47.5596];
  var SWISS_CENTER = [8.23, 46.8];
  var EUROPE = [9, 48.5];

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

    loadAtlas()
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
      var glide = d3.geoInterpolate(EUROPE, SWISS_CENTER);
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

      // Timeline (ms): Europe 0–1800 (drawn once), zoom to Switzerland 1800–4800, Basel pin 4800–7300, then the photo.
      var R0 = Math.min(innerWidth, innerHeight) * 1.1;  // close enough that Europe fills the screen
      var R1 = Math.min(innerWidth, innerHeight) * 0.75 / 0.055;
      var t0 = performance.now(), drawnStatic = false;
      later(function () { caption(t.ch, t.chSub); }, 3400);
      later(function () { caption(t.basel, t.baselSub); }, 5000);
      later(skylineStage, 7300);

      (function frame(now) {
        if (done || stage !== "globe") return;
        var ms = now - t0;
        var center, scale, swissAlpha = 0, pinT = 0;
        if (ms < 1800) {
          // Static view of Europe: draw it once, then just wait.
          if (!drawnStatic) { draw(EUROPE, R0, 0, 0); drawnStatic = true; }
          raf = requestAnimationFrame(frame);
          return;
        } else if (ms < 4800) {
          var z = ease((ms - 1800) / 3000);
          center = glide(z); scale = R0 * Math.pow(R1 / R0, z); swissAlpha = z;
        } else {
          center = SWISS_CENTER; scale = R1; swissAlpha = 1; pinT = (ms - 4800) / 2500;
        }
        draw(center, scale, swissAlpha, pinT);
        raf = requestAnimationFrame(frame);
      })(t0);
    }
  }
  runIntro();

  // ---------------------------------------------------------------- Rail map
  // Cities reachable from Basel by train within 1, 2, 3 and 4 hours, drawn as coloured zones.
  function drawRailMap() {
    var host = document.getElementById("rail-map");
    var dataEl = document.getElementById("rail-data");
    if (!host || !dataEl || !window.d3 || !window.topojson || !window.fetch) return;
    var data = JSON.parse(dataEl.textContent);
    var BANDS = [
      { h: 4, color: "#8a6fb8" },
      { h: 3, color: "#d9973a" },
      { h: 2, color: "#3f86b5" },
      { h: 1, color: "#167153" }
    ];
    function band(min) { return min <= 60 ? 1 : min <= 120 ? 2 : min <= 180 ? 3 : 4; }
    function colorOf(min) { var b = band(min); return BANDS.filter(function (x) { return x.h === b; })[0].color; }
    function fmt(min) { var h = Math.floor(min / 60), m = min % 60; return h ? h + " h " + (m < 10 ? "0" : "") + m : m + " min"; }

    loadAtlas().then(function (topo) {
      var W = 800, H = 640;
      var countries = topojson.feature(topo, topo.objects.countries);
      var borders = topojson.mesh(topo, topo.objects.countries, function (a, b) { return a !== b; });
      var proj = d3.geoMercator().fitExtent([[10, 10], [W - 10, H - 10]], {
        type: "MultiPoint", coordinates: [[data.extent[0], data.extent[1]], [data.extent[2], data.extent[3]]]
      });
      var path = d3.geoPath(proj);

      var svg = d3.select(host).append("svg")
        .attr("viewBox", "0 0 " + W + " " + H)
        .attr("role", "img")
        .attr("aria-label", "Map of cities reachable by train from Basel within one to four hours");
      svg.append("defs").append("clipPath").attr("id", "rail-clip")
        .append("rect").attr("width", W).attr("height", H).attr("rx", 10);
      var g = svg.append("g").attr("clip-path", "url(#rail-clip)");
      g.append("rect").attr("width", W).attr("height", H).attr("fill", "#dfeaf2");
      g.append("path").datum(countries).attr("d", path).attr("fill", "#f6f8f4");
      g.append("path").datum(borders).attr("d", path).attr("fill", "none").attr("stroke", "#a8b5ae").attr("stroke-width", 1).attr("stroke-dasharray", "4 3");

      // Zones: rounded hull around Basel and every city within each band (outer bands first).
      var basel = proj([data.basel.lon, data.basel.lat]);
      BANDS.forEach(function (b) {
        var pts = [];
        function ring(p, r) { for (var a = 0; a < 16; a++) pts.push([p[0] + r * Math.cos(a * Math.PI / 8), p[1] + r * Math.sin(a * Math.PI / 8)]); }
        ring(basel, 26);
        data.cities.forEach(function (c) { if (!c.nozone && band(c.min) <= b.h) ring(proj([c.lon, c.lat]), 22); });
        var hull = d3.polygonHull(pts);
        if (!hull) return;
        g.append("path")
          .attr("d", d3.line().curve(d3.curveCatmullRomClosed.alpha(0.5))(hull))
          .attr("fill", b.color).attr("fill-opacity", 0.2)
          .attr("stroke", b.color).attr("stroke-width", 1.5).attr("stroke-opacity", 0.55);
      });

      // Rail routes into Italy (drawn under the cities).
      (data.routes || []).forEach(function (r) {
        var pts = r.coords.map(function (c) { return proj(c); });
        g.append("path").attr("d", d3.line().curve(d3.curveCatmullRom.alpha(0.5))(pts))
          .attr("fill", "none").attr("stroke", "#fff").attr("stroke-width", 8).attr("stroke-linecap", "round").attr("stroke-opacity", 0.8);
        g.append("path").attr("d", d3.line().curve(d3.curveCatmullRom.alpha(0.5))(pts))
          .attr("fill", "none").attr("stroke", r.color).attr("stroke-width", 4).attr("stroke-linecap", "round");
      });

      // Comparison routes to Dijon.
      if (data.compare) {
        data.compare.forEach(function (r) {
          var a = proj([r.from.lon, r.from.lat]), d = proj([r.to.lon, r.to.lat]);
          g.append("path")
            .attr("d", "M" + a + "Q" + ((a[0] + d[0]) / 2) + "," + (Math.min(a[1], d[1]) - 40) + " " + d)
            .attr("fill", "none").attr("stroke", r.color).attr("stroke-width", 4.5)
            .attr("stroke-dasharray", r.dash ? "7 5" : null).attr("stroke-linecap", "round");
        });
      }

      // Cities.
      var labels = g.append("g").attr("font-family", "Inter, Arial, sans-serif");
      data.cities.forEach(function (c) {
        var p = proj([c.lon, c.lat]);
        var col = c.nozone ? "#5b4a7a" : colorOf(c.min);
        if (c.hl) labels.append("circle").attr("cx", p[0]).attr("cy", p[1]).attr("r", 13).attr("fill", "none").attr("stroke", col).attr("stroke-width", 3);
        labels.append("circle").attr("cx", p[0]).attr("cy", p[1]).attr("r", c.hl ? 8 : 5.5).attr("fill", col).attr("stroke", "#fff").attr("stroke-width", 1.5);
        var dx = c.dx != null ? c.dx : 9, anchor = dx < 0 ? "end" : "start";
        var t = labels.append("text").attr("x", p[0] + dx).attr("y", p[1] + (c.dy || 4))
          .attr("text-anchor", anchor)
          .attr("font-size", c.hl ? 22 : 15.5).attr("font-weight", c.hl ? 800 : 600)
          .attr("fill", c.hl ? "#13241f" : "#33443d")
          .attr("paint-order", "stroke").attr("stroke", "#ffffff").attr("stroke-width", 4).attr("stroke-linejoin", "round");
        t.append("tspan").text(c.name);
        t.append("tspan").attr("dx", 5).attr("font-weight", 600).attr("font-size", c.hl ? 16 : 12.5).attr("fill", col).text(fmt(c.min));
      });

      // Border crossings into Italy.
      (data.gateways || []).forEach(function (gw) {
        var p = proj([gw.lon, gw.lat]);
        labels.append("rect").attr("x", p[0] - 7).attr("y", p[1] - 7).attr("width", 14).attr("height", 14)
          .attr("transform", "rotate(45 " + p[0] + " " + p[1] + ")")
          .attr("fill", gw.color).attr("stroke", "#fff").attr("stroke-width", 2);
        var t = labels.append("text").attr("x", p[0] + (gw.dx || 12)).attr("y", p[1] + (gw.dy || 5))
          .attr("text-anchor", (gw.dx || 12) < 0 ? "end" : "start")
          .attr("font-size", 15).attr("font-weight", 800).attr("fill", gw.color)
          .attr("paint-order", "stroke").attr("stroke", "#fff").attr("stroke-width", 4).attr("stroke-linejoin", "round");
        t.append("tspan").text(gw.name);
        t.append("tspan").attr("x", p[0] + (gw.dx || 12)).attr("dy", 17).attr("font-size", 12.5).attr("font-weight", 600).text(gw.note);
      });

      // Basel.
      labels.append("circle").attr("cx", basel[0]).attr("cy", basel[1]).attr("r", 11).attr("fill", "#d52b1e").attr("stroke", "#fff").attr("stroke-width", 3);
      labels.append("text").attr("x", basel[0] - 16).attr("y", basel[1] + 30).attr("text-anchor", "end")
        .attr("font-size", 30).attr("font-weight", 900).attr("fill", "#d52b1e")
        .attr("paint-order", "stroke").attr("stroke", "#fff").attr("stroke-width", 5).attr("stroke-linejoin", "round")
        .text("Basel");
    }).catch(function () { host.classList.add("map-failed"); });
  }
  drawRailMap();

  // ---------------------------------------------------------------- Store map
  function drawStoreMap() {
    var host = document.getElementById("store-map");
    var dataEl = document.getElementById("store-data");
    if (!host || !dataEl || !window.d3 || !window.topojson || !window.fetch) return;
    var data = JSON.parse(dataEl.textContent);
    loadAtlas().then(function (topo) {
      var W = 800, H = 520;
      var countries = topojson.feature(topo, topo.objects.countries);
      var ch = countries.features.filter(function (f) { return f.id === "756"; })[0];
      var proj = d3.geoMercator().fitExtent([[24, 24], [W - 24, H - 24]], ch);
      var path = d3.geoPath(proj);
      var svg = d3.select(host).append("svg").attr("viewBox", "0 0 " + W + " " + H)
        .attr("role", "img").attr("aria-label", "Map of KFC, Starbucks and Apple Store locations in Switzerland");
      svg.append("defs").append("clipPath").attr("id", "store-clip").append("rect").attr("width", W).attr("height", H).attr("rx", 10);
      var g = svg.append("g").attr("clip-path", "url(#store-clip)");
      g.append("rect").attr("width", W).attr("height", H).attr("fill", "#e8eeea");
      g.append("path").datum(countries).attr("d", path).attr("fill", "#f3f5f1").attr("stroke", "#c3cec8").attr("stroke-width", 1);
      g.append("path").datum(ch).attr("d", path).attr("fill", "#ffffff").attr("stroke", "#8a9a92").attr("stroke-width", 1.5);

      data.cities.forEach(function (c) {
        var p = proj([c.lon, c.lat]);
        if (c.all4) g.append("circle").attr("cx", p[0]).attr("cy", p[1]).attr("r", 30).attr("fill", "#167153").attr("fill-opacity", 0.1).attr("stroke", "#167153").attr("stroke-width", 2).attr("stroke-dasharray", "5 4");
      });
      data.starbucks.forEach(function (d) {
        var p = proj([d[1], d[0]]);
        g.append("circle").attr("cx", p[0]).attr("cy", p[1]).attr("r", 4.5).attr("fill", "#00704a").attr("fill-opacity", 0.75).attr("stroke", "#fff").attr("stroke-width", 1);
      });
      data.kfc.forEach(function (d) {
        var p = proj([d[1], d[0]]);
        g.append("circle").attr("cx", p[0]).attr("cy", p[1]).attr("r", 6).attr("fill", "#c8102e").attr("stroke", "#fff").attr("stroke-width", 1.5);
      });
      data.apple.forEach(function (d) {
        var p = proj([d[1], d[0]]);
        g.append("rect").attr("x", p[0] - 7).attr("y", p[1] - 7).attr("width", 14).attr("height", 14).attr("rx", 3)
          .attr("fill", "#1d1d1f").attr("stroke", "#fff").attr("stroke-width", 2);
      });
      data.cities.forEach(function (c) {
        var p = proj([c.lon, c.lat]);
        g.append("text").attr("x", p[0]).attr("y", p[1] - (c.all4 ? 36 : 12)).attr("text-anchor", "middle")
          .attr("font-family", "Inter, Arial, sans-serif").attr("font-size", c.all4 ? 19 : 14).attr("font-weight", c.all4 ? 800 : 600)
          .attr("fill", c.all4 ? "#167153" : "#5f6d66")
          .attr("paint-order", "stroke").attr("stroke", "#fff").attr("stroke-width", 4).attr("stroke-linejoin", "round")
          .text(c.all4 ? c.name + " ✓" : c.name);
      });
    }).catch(function () { host.classList.add("map-failed"); });
  }
  drawStoreMap();

  // ---------------------------------------------------------------- Route map
  function drawRouteMap() {
    var host = document.getElementById("route-map");
    var dataEl = document.getElementById("route-data");
    if (!host || !dataEl || !window.d3 || !window.topojson || !window.fetch) return;
    var routes = JSON.parse(dataEl.textContent);
    var BSL = [7.53, 47.59];
    loadAtlas().then(function (topo) {
      var W = 800, H = 620;
      var countries = topojson.feature(topo, topo.objects.countries);
      var borders = topojson.mesh(topo, topo.objects.countries, function (a, b) { return a !== b; });
      var onMap = routes.filter(function (r) { return r.lon > -30 && r.lon < 50 && r.lat > 22 && r.lat < 68; });
      var proj = d3.geoAzimuthalEqualArea().rotate([-10, -48]);
      proj.fitExtent([[30, 30], [W - 30, H - 30]], { type: "MultiPoint", coordinates: onMap.map(function (r) { return [r.lon, r.lat]; }).concat([BSL]) });
      var path = d3.geoPath(proj);
      var svg = d3.select(host).append("svg").attr("viewBox", "0 0 " + W + " " + H)
        .attr("role", "img").attr("aria-label", "Map of direct flights from Basel");
      svg.append("defs").append("clipPath").attr("id", "route-clip").append("rect").attr("width", W).attr("height", H).attr("rx", 10);
      var g = svg.append("g").attr("clip-path", "url(#route-clip)");
      g.append("rect").attr("width", W).attr("height", H).attr("fill", "#dfeaf2");
      g.append("path").datum(countries).attr("d", path).attr("fill", "#f6f8f4");
      g.append("path").datum(borders).attr("d", path).attr("fill", "none").attr("stroke", "#c3cec8").attr("stroke-width", 0.7);

      function arc(r) { return path({ type: "LineString", coordinates: [BSL, [r.lon, r.lat]] }); }
      var normal = onMap.filter(function (r) { return !r.u && !r.kef; });
      var special = onMap.filter(function (r) { return r.u || r.kef; });
      normal.forEach(function (r) {
        g.append("path").attr("d", arc(r)).attr("fill", "none").attr("stroke", "#426b94").attr("stroke-width", 1.1).attr("stroke-opacity", 0.35);
      });
      normal.forEach(function (r) {
        var p = proj([r.lon, r.lat]);
        g.append("circle").attr("cx", p[0]).attr("cy", p[1]).attr("r", 2.6).attr("fill", "#426b94").attr("fill-opacity", 0.7);
      });
      special.forEach(function (r) {
        var col = "#e0a019";
        g.append("path").attr("d", arc(r)).attr("fill", "none").attr("stroke", "#fff").attr("stroke-width", 6).attr("stroke-opacity", 0.8);
        g.append("path").attr("d", arc(r)).attr("fill", "none").attr("stroke", col).attr("stroke-width", 3.2);
      });
      var labels = g.append("g").attr("font-family", "Inter, Arial, sans-serif");
      special.forEach(function (r) {
        var p = proj([r.lon, r.lat]);
        labels.append("circle").attr("cx", p[0]).attr("cy", p[1]).attr("r", r.kef ? 7 : 5).attr("fill", "#e0a019").attr("stroke", "#fff").attr("stroke-width", 2);
      });
      // Label a selection of the gold destinations; the full list is printed under the map.
      special.forEach(function (r) {
        if (!r.lbl) return;
        var p = proj([r.lon, r.lat]);
        var off = { "Vienna": [8, -8], "Warsaw–Chopin": [8, -6], "Wrocław": [-8, -8], "Zagreb": [-8, 14], "Sofia": [9, 5],
                    "Skiathos": [9, 12], "Bucharest–Băneasa": [9, 6], "Montpellier": [-9, 12], "Biarritz": [-9, 5], "Dublin": [-9, 5] }[r.n] || [9, 5];
        var name = r.kef ? "Reykjavík · easyJet" : r.n.replace("–Chopin", "").replace("–Băneasa", "");
        labels.append("text").attr("x", p[0] + off[0]).attr("y", p[1] + off[1]).attr("text-anchor", off[0] < 0 ? "end" : "start")
          .attr("font-size", r.kef ? 17 : 13.5).attr("font-weight", 800).attr("fill", "#a66f05")
          .attr("paint-order", "stroke").attr("stroke", "#fff").attr("stroke-width", 4).attr("stroke-linejoin", "round")
          .text(name);
      });
      var b = proj(BSL);
      labels.append("circle").attr("cx", b[0]).attr("cy", b[1]).attr("r", 9).attr("fill", "#d52b1e").attr("stroke", "#fff").attr("stroke-width", 3);
      labels.append("text").attr("x", b[0] - 12).attr("y", b[1] - 10).attr("text-anchor", "end")
        .attr("font-size", 24).attr("font-weight", 900).attr("fill", "#d52b1e")
        .attr("paint-order", "stroke").attr("stroke", "#fff").attr("stroke-width", 5).attr("stroke-linejoin", "round").text("Basel");
    }).catch(function () { host.classList.add("map-failed"); });
  }
  drawRouteMap();
})();
