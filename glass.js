/* The last window: steam on glass. Wipe it with a finger and the cup is behind it; leave it and it slowly fogs again. */
(function () {
  "use strict";
  var S = window.BS, sec = document.getElementById("glass"), cv = document.getElementById("pane"), g = cv.getContext("2d"), hint = document.getElementById("glass-hint");
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) { sec.classList.add("clear"); return; }
  var img, W, H, d, back, fog, veil, drops = [], raf = 0, seen = false, touched = false, ghost = -1, lx, ly, clock = 0, acc = 0, said = 0;
  function layer() { var c = document.createElement("canvas"); c.width = cv.width; c.height = cv.height; return c; }
  function cover(c, m, w, h, blow) { var k = Math.max(w / m.width, h / m.height) * (blow || 1); c.drawImage(m, (w - m.width * k) / 2, w > h ? (h - m.height * k) * .60 : (h - m.height * k) / 2, m.width * k, m.height * k); }
  function setup() {
    W = cv.clientWidth; H = cv.clientHeight; if (!W || !img) return; d = Math.min(devicePixelRatio || 1, W > 900 ? 1.25 : 2); cv.width = Math.round(W * d); cv.height = Math.round(H * d);
    back = layer(); var c = back.getContext("2d"); c.imageSmoothingQuality = "high"; cover(c, img, cv.width, cv.height);
    // breath on glass: the same picture through many tiny drops
    var tiny = document.createElement("canvas"); tiny.width = 26; tiny.height = Math.max(8, Math.round(26 * H / W)); var t = tiny.getContext("2d"); t.imageSmoothingQuality = "high"; var mid = document.createElement("canvas"); mid.width = 104; mid.height = tiny.height * 4; var mc = mid.getContext("2d"); mc.imageSmoothingQuality = "high"; mc.drawImage(back, 0, 0, mid.width, mid.height); t.drawImage(mid, 0, 0, tiny.width, tiny.height); mc.drawImage(tiny, 0, 0, mid.width, mid.height);
    veil = layer(); var v = veil.getContext("2d"); v.imageSmoothingQuality = "high"; v.drawImage(mid, 0, 0, veil.width, veil.height);
    var gr = v.createLinearGradient(0, 0, 0, veil.height); gr.addColorStop(0, "rgba(226,205,184,.50)"); gr.addColorStop(1, "rgba(206,176,150,.42)"); v.fillStyle = gr; v.fillRect(0, 0, veil.width, veil.height);
    var tile = document.createElement("canvas"), z = tile.width = tile.height = Math.round(300 * d), tc = tile.getContext("2d"); for (var i = 0; i < 950; i++) { var x = Math.random() * z, y = Math.random() * z, r = (.35 + Math.pow(Math.random(), 7) * 2.6) * d; tc.fillStyle = Math.random() < .5 ? "rgba(255,246,235,.17)" : "rgba(60,30,20,.10)"; tc.beginPath(); tc.arc(x, y, r, 0, 7); tc.fill(); }
    v.fillStyle = v.createPattern(tile, "repeat"); v.fillRect(0, 0, veil.width, veil.height);
    fog = layer(); fog.getContext("2d").drawImage(veil, 0, 0); drops = []; paint();
  }
  function wipe(x0, y0, x1, y1, r) {
    var c = fog.getContext("2d"), n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / (r * .22))), i; c.globalCompositeOperation = "destination-out";
    for (i = 1; i <= n; i++) { var x = (x0 + (x1 - x0) * i / n) * d, y = (y0 + (y1 - y0) * i / n) * d, R = r * d, q = c.createRadialGradient(x, y, R * .55, x, y, R); q.addColorStop(0, "rgba(0,0,0,.85)"); q.addColorStop(1, "rgba(0,0,0,0)"); c.fillStyle = q; c.fillRect(x - R, y - R, 2 * R, 2 * R); }
    c.globalCompositeOperation = "source-over";
    if (Math.random() < .10 && drops.length < 26) drops.push({ x: x1 + (Math.random() - .5) * r * 1.2, y: y1 + r * .8, r: 1.6 + Math.random() * 2.6, v: 0, wait: .3 + Math.random() * 1.6, w: Math.random() * 7 });
  }
  function paint() {
    g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(back, 0, 0); g.drawImage(fog, 0, 0); g.setTransform(d, 0, 0, d, 0, 0);
    drops.forEach(function (o) { var q = g.createRadialGradient(o.x - o.r * .3, o.y - o.r * .5, 0, o.x, o.y, o.r * 1.25); q.addColorStop(0, "rgba(255,250,240,.75)"); q.addColorStop(.35, "rgba(150,90,50,.28)"); q.addColorStop(1, "rgba(30,12,6,.55)"); g.fillStyle = q; g.beginPath(); g.ellipse(o.x, o.y, o.r, o.r * 1.35, 0, 0, 7); g.fill(); });
  }
  function frame(t) {
    raf = 0; if (!seen || document.hidden || !fog) return; var dt = Math.min(.05, (t - clock) / 1000 || .016); clock = t;
    if (ghost >= 0 && ghost < 1 && !touched) {   // shows how, once
      var a = ghost; ghost = Math.min(1, ghost + dt / 1.9); var R = Math.min(W * .34, 320), f = function (u) { return [W / 2 + R * (1 - 2 * u), H * (W > H ? .50 : .52) + Math.sin(u * 9.4) * R * .34]; }, p = f(a), n = f(ghost); wipe(p[0], p[1], n[0], n[1], Math.min(64, W * .12));
    }
    acc += dt; if (acc > .12) { var c = fog.getContext("2d"); c.globalAlpha = Math.min(1, acc * .075); c.drawImage(veil, 0, 0); c.globalAlpha = 1; acc = 0; }
    drops = drops.filter(function (o) { if ((o.wait -= dt) > 0) return true; o.v = Math.min(o.v + dt * (70 + o.r * 40), 60 + o.r * 45) * (Math.random() < .03 ? .3 : 1); var y = o.y; o.y += o.v * dt; o.x += Math.sin(o.y * .06 + o.w) * .18; wipe(o.x, y, o.x, o.y, o.r * 1.5); return o.y < H + 10; });
    paint(); raf = requestAnimationFrame(frame);
  }
  function run() { if (seen && back && !raf) { clock = performance.now(); raf = requestAnimationFrame(frame); if (ghost < 0) ghost = 0; } }
  function pos(e) { var b = cv.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; }
  cv.addEventListener("pointerdown", function (e) { if (!fog) return; var p = pos(e); lx = p[0]; ly = p[1]; });
  cv.addEventListener("pointermove", function (e) {
    if (!fog) return; var p = pos(e); if (lx == null || (e.pointerType === "mouse" && Math.hypot(p[0] - lx, p[1] - ly) > 260)) { lx = p[0]; ly = p[1]; return; }
    touched = true; hint.classList.add("gone"); wipe(lx, ly, p[0], p[1], e.pointerType === "mouse" ? 44 : 34); if (e.timeStamp - said > 260) { said = e.timeStamp; S.play("wipe", .3, .9 + Math.random() * .2); } lx = p[0]; ly = p[1];
  });
  cv.addEventListener("pointerleave", function () { lx = null; });
  new IntersectionObserver(function (e, io) { if (!e[0].isIntersecting) return; io.disconnect(); var m = new Image(); m.onload = function () { (m.decode ? m.decode().catch(function () {}) : Promise.resolve()).then(function () { requestAnimationFrame(function () { img = m; setup(); run(); }); }); }; m.src = "img/glass.webp"; }, { rootMargin: "200% 0px" }).observe(sec);
  new IntersectionObserver(function (e) { seen = e[0].isIntersecting; run(); }, { threshold: .35 }).observe(sec);
  new ResizeObserver(function () { if (img && (cv.clientWidth !== W || cv.clientHeight !== H)) setup(); }).observe(cv); document.addEventListener("visibilitychange", run);
})();
