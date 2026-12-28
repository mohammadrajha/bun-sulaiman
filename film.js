/* The story film. Scroll moves it; holding the bean roasts it. One number, p (0 to END), and one heat, r, drive everything. */
(function () {
  "use strict";
  var S = window.BS, root = document.documentElement, $ = function (id) { return document.getElementById(id); };
  var journey = $("journey"), stage = journey.querySelector(".stage"), panel = journey.querySelector(".panel"), cv = $("film"), g = cv.getContext("2d");
  var words = [0, 1, 2, 3, 4].map(function (i) { return $("w" + i); }), cta = words[0].querySelector("a"), crease = $("crease").firstElementChild;
  var scrim = panel.querySelector(".scrim"), roast = $("roast"), fill = roast.querySelector("i");
  var calm = matchMedia("(prefers-reduced-motion: reduce)"), live = false, END = 7;
  var N = { a: 18, b: 45, c: 36, d: 30, e: 40 };                       // frames of each shot
  var FY = { a: .30, b: .42, c: .481, d: .40, e: .5 };                 // height of the subject, kept in view when the panel crops
  var OUT = [[-218,0],[-220,-39],[-217,-79],[-210,-121],[-198,-166],[-175,-209],[-144,-250],[-104,-285],[-53,-300],[0,-300],[51,-290],[98,-269],[136,-235],[165,-197],[188,-158],[202,-116],[211,-77],[217,-38],[217,0],[213,38],[210,76],[205,118],[192,161],[172,205],[140,243],[99,273],[52,297],[0,305],[-52,295],[-98,268],[-134,231],[-161,192],[-181,152],[-197,114],[-209,76],[-216,38]];
  var COL = { cream: [247,232,214], wine: [96,25,39], sand: [201,174,147], brown: [40,20,16] };
  for (var pass = 0; pass < 4; pass++) OUT = OUT.map(function (o, i, all) {
    var a = all[(i + all.length - 1) % all.length], b = all[(i + 1) % all.length];
    return [(a[0] + 2 * o[0] + b[0]) / 4 * 1.008, (a[1] + 2 * o[1] + b[1]) / 4 * 1.008];
  });
  var W, H, dpr, split, fx, y0, k0, cover, cur = 0, raf = 0, last = 0, heat = 0, holding = false, r = 0, shake = 0, glow = 0, born = 0, open = 0, dirty = true, lists = [];

  // scroll to film: long where the picture moves, short where it only waits
  var PACE = [[0, 0], [1.3, 72], [2.6, 142], [3.35, 176], [4.3, 226], [4.5, 230], [5.42, 276], [6.5, 326], [7, 340]];
  function pace(v, from, to) { for (var i = 1; i < PACE.length - 1 && v > PACE[i][from]; i++); var a = PACE[i - 1], b = PACE[i]; return a[to] + (b[to] - a[to]) * (v - a[from]) / (b[from] - a[from]); }
  S.filmAt = function (p) { return pace(p, 0, 1) / 340; };
  function lin(p, a, b) { return Math.min(1, Math.max(0, (p - a) / (b - a))); }
  function ramp(p, a, b) { p = lin(p, a, b); return p * p * (3 - 2 * p); }
  function mix(a, b, t) { return a + (b - a) * t; }
  function clamp(v, a, b) { return Math.min(b, Math.max(a, v)); }
  function blend(a, b, t) { return "rgb(" + COL[a].map(function (v, i) { return Math.round(mix(v, COL[b][i], t)); }).join(",") + ")"; }

  /* frames: files stay compressed in memory; only the few around the playhead are decoded, off the main thread */
  var pre, file = {}, bmp = {}, order = [], jobs = 0, want = [], web = /^http/.test(location.protocol) && window.createImageBitmap, KEEP = 12;   // small frames are light enough to keep more of them
  function name(s, i) { return "f/" + pre + s + ("00" + (i + 1)).slice(-3) + ".webp"; }
  function load() {
    var queue = [], s = "abcde", busy = 0;
    function add(k, i) { var id = k + i; if (!file[id] && queue.indexOf(id) < 0) queue.push(id); }
    for (var i = 0; i < 18; i += 3) add("a", i);
    [8, 4, 2, 1].forEach(function (st) { for (var q = 0; q < s.length; q++) { for (var j = 0; j < N[s[q]]; j += st) add(s[q], j); add(s[q], N[s[q]] - 1); } });
    function next() {
      while (busy < 8 && queue.length) (function (id) {
        var done = function (f) { if (f) file[id] = f; busy--; dirty = true; wake(); next(); }, url = name(id[0], +id.slice(1)); busy++;
        if (web) fetch(url).then(function (r) { if (!r.ok) throw r; return r.blob(); }).then(done, function () { done(); });
        else { var m = new Image(); m.onload = function () { done(m); }; m.onerror = function () { done(); }; m.src = url; }
      })(queue.shift());
    }
    next();
  }
  function near(set, s, i) { for (var d = 0; d < N[s]; d++) { if (set[s + (i - d)]) return i - d; if (set[s + (i + d)]) return i + d; } return -1; }
  function decode(list) {   // newest wish first; what is no longer wanted is never decoded
    want = list.filter(function (id) { return file[id] && !bmp[id]; }); pump();
    list.forEach(function (id) { var k = order.indexOf(id); if (k >= 0) { order.splice(k, 1); order.push(id); } });
  }
  function pump() {
    while (jobs < 4 && want.length) (function (id) {
      if (bmp[id] || pump[id]) return; pump[id] = true; jobs++;
      var end = function (b) { jobs--; delete pump[id]; if (b) { bmp[id] = b; order.push(id); while (order.length > KEEP) { var o = order.shift(); if (bmp[o].close) bmp[o].close(); delete bmp[o]; } dirty = true; wake(); } pump(); };
      (web ? createImageBitmap(file[id]) : file[id].decode().then(function () { return file[id]; })).then(end, function () { end(); });
    })(want.shift());
  }

  function rect(s, iw, ih, z) {
    var k = Math.max(W / iw, H / ih) * (z || 1);
    return [clamp(W / 2 - .492 * iw * k, W - iw * k, 0), clamp(H * (split ? .5 : .42) - FY[s] * ih * k, H - ih * k, 0), iw * k, ih * k];
  }
  function put(s, f, alpha, smooth, box) {
    if (alpha <= 0) return true;
    var i = clamp(f, 0, N[s] - 1), a = Math.floor(i), w = smooth ? i - a : 0, c = smooth ? a : Math.round(i), dir = cur >= last ? 1 : -1, list = [], k;
    [0, 1, 2, 3, 4, -1].forEach(function (o) { k = near(file, s, clamp(c + o * dir, 0, N[s] - 1)); if (k >= 0 && list.indexOf(s + k) < 0) list.push(s + k); });
    lists = lists.concat(list);
    var n = near(bmp, s, c); if (n < 0) return false;
    var m = bmp[s + n], R = box ? box(m) : rect(s, m.width, m.height, 1 + .012 * shake), dx = shake ? (Math.random() - .5) * 9 * shake : 0;
    g.globalAlpha = alpha; g.drawImage(m, R[0] + dx, R[1] - dx * .6, R[2], R[3]);
    if (w > .01 && n === a && bmp[s + (a + 1)]) { g.globalAlpha = alpha * w; g.drawImage(bmp[s + (a + 1)], R[0] + dx, R[1] - dx * .6, R[2], R[3]); }
    g.globalAlpha = 1; return true;
  }
  function outline(s, cy) {
    var n = OUT.length, d = "", i, a, b, z = OUT[n - 1];
    for (i = 0; i < n; i++) {
      a = OUT[i]; b = OUT[(i + 1) % n];
      if (!i) d = "M" + (fx + (z[0] + a[0]) / 2 * s).toFixed(1) + " " + (cy + (z[1] + a[1]) / 2 * s).toFixed(1);
      d += "Q" + (fx + a[0] * s).toFixed(1) + " " + (cy + a[1] * s).toFixed(1) + " " + (fx + (a[0] + b[0]) / 2 * s).toFixed(1) + " " + (cy + (a[1] + b[1]) / 2 * s).toFixed(1);
    }
    return new Path2D(d + "Z");
  }
  function measure() {
    W = panel.clientWidth; H = panel.clientHeight; split = innerWidth >= innerHeight; dpr = Math.min(devicePixelRatio || 1, 2);
    if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.imageSmoothingQuality = "high"; dirty = true; fx = W / 2;
    var top = 78, bottom = split ? H - 18 : words[0].firstElementChild.getBoundingClientRect().top - stage.getBoundingClientRect().top - 14;
    k0 = Math.max(.2, Math.min((bottom - top) / 624, W * .92 / 440)); y0 = split ? H * .53 : (top + bottom) / 2;
    cover = 1.15 * Math.max(Math.hypot(fx / 190, y0 / 262), Math.hypot(fx / 190, (H - y0) / 262));
    var c = [[14,-262],[-34,-120],[40,40],[-2,262]].map(function (q) { return (fx + q[0] * k0).toFixed(1) + " " + (y0 + q[1] * k0).toFixed(1); });
    crease.setAttribute("d", "M" + c[0] + "C" + c[1] + " " + c[2] + " " + c[3]); crease.setAttribute("pathLength", 1); crease.style.strokeWidth = (17 * k0).toFixed(1);
  }

  var POPS = [[.43, "crack", .9], [.50, "pop1", .5], [.545, "pop2", .4], [.60, "pop3", .55], [.65, "pop1", .35], [.71, "pop2", .5], [.78, "pop3", .35], [.86, "pop1", .3]];
  function warm(to) {
    if (to > r) POPS.forEach(function (o) { if (r < o[0] && to >= o[0]) { S.play(o[1], o[2], .92 + Math.random() * .16, Math.random() - .5); if (o[1] === "crack") { shake = 1; if (navigator.vibrate) navigator.vibrate(28); } else { shake = Math.max(shake, .3); if (holding && navigator.vibrate) navigator.vibrate(8); } } });
    if (to !== r) dirty = true; r = to;
  }
  function cue(a, b, at, n, v) { if ((a < at) !== (b < at)) S.play(n, v); }

  function render(p) {
    var t, s, ok, box; lists = [];
    warm(Math.max(lin(p, 3.35, 4.3), heat));
    cue(last, p, 1.22, "whoosh", .3); cue(last, p, 1.92, "snap", .8); if (p > last) { cue(last, p, 4.5, "shower", .7); cue(last, p, 6.18, "drop", .6); }
    var zoom = ramp(p, .3, 1.05), cut = zoom < 1;
    if (cut) { g.clearRect(0, 0, W, H); g.save(); g.clip(outline(Math.max(.001, k0 * open * Math.pow(cover / k0, zoom)), y0)); }   // cut inside the canvas: no page repaint
    if (p < 1.36) {
      t = ramp(p, .3, 1.05);
      box = function (m) {
        var R = rect("a", m.width, m.height), kw = Math.max(452 * k0 * 1.05 / m.width, 628 * k0 * 1.02 / m.height), h = [fx - m.width * kw / 2, y0 - 318 * k0 - .025 * m.height * kw, m.width * kw, m.height * kw];
        // the photo always reaches past the visible part of the window
        var z = k0 * Math.pow(cover / k0, t), x0 = Math.max(0, fx - 226 * z), x1 = Math.min(W, fx + 226 * z), t0 = Math.max(0, y0 - 312 * z), t1 = Math.min(H, y0 + 316 * z);
        h = h.map(function (v, i) { return mix(v, R[i], t); }); var q = Math.max(1, (x1 - x0) / h[2], (t1 - t0) / h[3]); h[2] *= q; h[3] *= q;
        h[0] = clamp(h[0], x1 - h[2], x0); h[1] = clamp(h[1], t1 - h[3], t0); return h;
      };
      ok = put("a", lin(p, .1, 1.36) * 17, 1, true, box);
    }
    if (cut) g.restore();
    if (p >= 1.26 && p < 2.64) ok = put("b", lin(p, 1.3, 2.62) * 44, lin(p, 1.26, 1.36), false);
    if (p >= 2.5 && p < 4.62) ok = put("c", r * 35, lin(p, 2.5, 2.62), true);
    if (p >= 4.5 && p < 5.42) ok = put("d", lin(p, 4.5, 5.42) * 29, lin(p, 4.5, 4.62), false);
    if (p >= 5.32) ok = put("e", lin(p, 5.32, 6.5) * 39, lin(p, 5.32, 5.42), false);
    if (glow > .01 && p > 2.55 && p < 4.7) {   // heat under the finger
      t = g.createRadialGradient(fx, H * .5, 10, fx, H * .5, Math.max(W, H) * .6); t.addColorStop(0, "rgba(255,120,30," + (.34 * glow).toFixed(3) + ")"); t.addColorStop(1, "rgba(255,60,0,0)");
      g.globalCompositeOperation = "lighter"; g.fillStyle = t; g.fillRect(0, 0, W, H); g.globalCompositeOperation = "source-over";
    }
    crease.style.opacity = 1 - ramp(p, .3, .6);
    stage.style.backgroundColor = p < 2 ? blend("cream", "wine", ramp(p, .45, 1)) : p < 2.9 ? blend("wine", "sand", ramp(p, 2.56, 2.64)) :
      p < 5 ? blend("sand", "brown", ramp(r, .12, .7)) : blend("brown", "wine", ramp(p, 5.3, 5.6));
    words[2].style.color = r > .3 && split ? "#F7E8D6" : "";
    scrim.style.opacity = ramp(p, .75, 1.05);
    var o = [1 - ramp(p, .3, .5), ramp(p, 1.4, 1.55) * (1 - ramp(p, 2.36, 2.54)), ramp(p, 2.66, 2.8) * (1 - ramp(p, 4.1, 4.25)) * (1 - ramp(r, .62, .76)),
      ramp(r, .78, .93) * ramp(p, 2.6, 2.7) * (1 - ramp(p, 4.98, 5.16)), ramp(p, 5.6, 5.8)];
    words.forEach(function (w, i) { w.style.opacity = o[i].toFixed(3); w.style.visibility = o[i] > .01 ? "visible" : "hidden"; w.style.pointerEvents = o[i] > .5 ? "auto" : "none"; });
    cta.style.visibility = p < .5 ? "visible" : "hidden";
    fill.style.transform = "scaleX(" + Math.min(1, r / .7).toFixed(3) + ")";
    decode(lists); return ok;
  }

  function target() { var b = journey.getBoundingClientRect(), room = b.height - stage.clientHeight; return room > 0 ? pace(clamp(-b.top / room, 0, 1) * 340, 1, 0) : 0; }
  var clock = 0;
  function tick(now) {
    var dt = Math.min(.05, (now - clock) / 1000 || .016), t = target(), d = t - cur, more;
    clock = now; last = cur; cur = Math.abs(d) < .002 ? t : cur + d * (1 - Math.pow(.00005, dt));
    if (open < 1) { born += dt; open = 1 - Math.pow(1 - lin(born, .1, 1.25), 3); crease.style.strokeDasharray = ramp(born, .35, 1.3) + " 2"; }
    if (holding) heat = Math.min(1, Math.max(heat, r) + dt / 3.4);
    if (cur < 2.5) heat = 0;
    glow += ((holding ? 1 : 0) - glow) * (1 - Math.pow(.004, dt)); shake = shake > .02 ? shake * Math.pow(.0006, dt) : 0; S.fire(glow * (r < 1 ? 1 : .3));
    more = holding || glow > .01 || shake || open < 1 || cur !== t || dirty; dirty = false;
    render(cur); if (heat >= 1 && holding) release();
    raf = more ? requestAnimationFrame(tick) : 0;
  }
  function wake() { if (live && !raf) { clock = performance.now(); raf = requestAnimationFrame(tick); } }
  function press(e) { if (e) { if (e.button) return; } if (cur < 2.6 || cur > 4.4 || r >= 1) return; holding = true; roast.classList.add("hot"); wake(); }
  function release() { if (!holding) return; holding = false; roast.classList.remove("hot"); wake(); }
  roast.addEventListener("pointerdown", press);
  cv.addEventListener("pointerdown", press);
  ["pointerup", "pointercancel", "blur"].forEach(function (n) { addEventListener(n, release); });
  [roast, cv].forEach(function (n) { n.addEventListener("contextmenu", function (e) { if (cur > 2.5 && cur < 4.6) e.preventDefault(); }); });
  roast.addEventListener("keydown", function (e) { if ((e.key === " " || e.key === "Enter") && !e.repeat) { e.preventDefault(); press(); } });
  roast.addEventListener("keyup", release);

  function start() {
    var was = live; live = !calm.matches; root.classList.add("js"); root.classList.toggle("live", live);
    measure();
    if (live) { if (!was) { pre = W * Math.min(devicePixelRatio || 1, 2) > 800 ? "" : "s"; KEEP = pre ? 30 : 14; load(); cur = last = target(); if (cur > .3) { open = 1; crease.style.strokeDasharray = "none"; } } dirty = true; wake(); }
    else { if (raf) cancelAnimationFrame(raf); raf = 0; [stage, scrim, cta].concat(words).forEach(function (n) { n.removeAttribute("style"); }); }
  }
  addEventListener("scroll", wake, { passive: true });
  addEventListener("resize", function () { if (panel.clientWidth === W && panel.clientHeight === H) return; measure(); wake(); });
  if (calm.addEventListener) calm.addEventListener("change", start);
  if (document.fonts) document.fonts.ready.then(function () { measure(); wake(); });
  start();
})();
