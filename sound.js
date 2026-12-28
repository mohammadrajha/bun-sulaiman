/* Sound is off until someone asks for it. pack.js carries the textures and sounds, loaded only when needed. */
(function () {
  "use strict";
  var S = window.BS = window.BS || {}, btn = document.getElementById("sound"), ctx, out, buf = {}, wait;
  S.pack = function () {
    return wait || (wait = new Promise(function (ok, no) {
      var s = document.createElement("script"); s.src = "pack.js?v=4"; s.async = true;
      s.onload = function () { ok(window.BS_PACK); }; s.onerror = function () { wait = null; no(new Error("pack.js")); };
      document.head.appendChild(s);
    }));
  };
  S.sound = false;
  function decode(p) {
    Object.keys(p.snd).forEach(function (n) {
      if (buf[n]) return;
      var b = atob(p.snd[n]), a = new Uint8Array(b.length), i;
      for (i = 0; i < b.length; i++) a[i] = b.charCodeAt(i);
      ctx.decodeAudioData(a.buffer, function (d) { buf[n] = d; }, function () {});
    });
  }
  S.play = function (n, gain, rate, pan) {
    if (!S.sound || !buf[n] || document.hidden) return;
    var s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = buf[n]; s.playbackRate.value = rate || 1; g.gain.value = gain == null ? .6 : gain;
    s.connect(g);
    if (pan && ctx.createStereoPanner) { var p = ctx.createStereoPanner(); p.pan.value = pan; g.connect(p); p.connect(out); } else g.connect(out);
    s.start();
  };
  var fire;   // the roasting fire, faded with the heat
  S.fire = function (v) {
    if (!S.sound || !buf.fire) return;
    if (!fire) { var s = ctx.createBufferSource(); fire = ctx.createGain(); s.buffer = buf.fire; s.loop = true; fire.gain.value = 0; s.connect(fire); fire.connect(out); s.start(); }
    fire.gain.setTargetAtTime(v * .8, ctx.currentTime, .12);
  };
  if (!(window.AudioContext || window.webkitAudioContext)) { btn.hidden = true; return; }
  btn.onclick = function () {
    if (!ctx) {
      ctx = new (window.AudioContext || window.webkitAudioContext)(); out = ctx.createDynamicsCompressor(); out.threshold.value = -14; out.ratio.value = 4; out.connect(ctx.destination);
      S.pack().then(decode, function () { S.sound = true; btn.click(); });
    }
    S.sound = !S.sound; btn.setAttribute("aria-pressed", S.sound);
    if (S.sound) ctx.resume(); else ctx.suspend();
  };
})();
