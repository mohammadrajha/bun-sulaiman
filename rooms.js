/* The showroom: one real-time set (wall, floor, window light), a room for every product, a camera on a dolly. */
(function () {
  "use strict";
  var S = window.BS, C = window.BIN_SULAIMAN, sec = document.getElementById("gallery"), cv = document.getElementById("set"), bc = document.getElementById("beans"), q = bc.getContext("2d");
  var $ = function (id) { return document.getElementById(id); }, calm = matchMedia("(prefers-reduced-motion: reduce)");
  var P = {}; C.products.forEach(function (p) { P[p.id] = p; });
  var ROOMS = [
    { tab: "إسبريسو", title: "إسبريسو", ids: ["espresso-70", "espresso-80", "espresso-100"], labels: ["70/30", "80/20", "100%"], at: 0, col: [242, 180, 103], ink: 0 },
    { tab: "تركية", ids: ["turkish"], at: 0, col: [122, 28, 44], ink: 1 },
    { tab: "أميركية", ids: ["american"], at: 0, col: [181, 104, 58], ink: 1 },
    { tab: "سحلب", ids: ["sahlab"], at: 0, col: [233, 207, 192], ink: 0 },
    { tab: "كرك", title: "باودر شاي كرك", ids: ["karak", "karak-hail"], labels: ["عادي", "بالهيل"], at: 0, col: [217, 131, 36], ink: 0 },
    { tab: "شوكليت", title: "باودر هوت شوكليت", ids: ["chocolate", "chocolate-dark"], labels: ["عادي", "دارك"], at: 0, col: [122, 74, 50], ink: 1 }
  ].filter(function (r) { r.ids = r.ids.filter(function (i) { return P[i]; }); return r.ids.length; });
  var NR = ROOMS.length, LAYER = {}, gl, U = {}, W, H, ready = false, seen = false, raf = 0, cur = 0, room = -1, clock = 0, time = 0, scale = 1, slow = .016, low = 0, eased = 0, rest = 0, skip = 0, fell = 0, sharp = false;
  var lens = {}, light = [.5, .62], aim = [.5, .62], drop = ROOMS.map(function () { return 0; }), swap = null, jolt = 0, beans = [], sheet, dark;
  function lin(p, a, b) { return Math.min(1, Math.max(0, (p - a) / (b - a))); }
  function ramp(p, a, b) { p = lin(p, a, b); return p * p * (3 - 2 * p); }

  var FS = "#version 300 es\nprecision highp float;precision highp sampler2DArray;out vec4 o;const int NR=" + NR + ";" +
  "uniform vec2 R,sh,L;uniform float f,hz,eye,cam,sp,T,ww,wy;uniform vec3 pal[NR];uniform float ink[NR],lay[NR],dy[NR],row[NR];uniform sampler2DArray bag;uniform sampler2D nrm,wrd,nz;" +
  "const float Zb=3.,Zw=4.,Hs=1.11304,Bw=.78261,mb=.05652;" +
  "float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}" +
  "float ns(vec2 p){vec2 i=floor(p),u=p-i;return texture(nz,(i+u*u*(3.-2.*u)+.5)/128.).r;}" +
  // light through a window with a tree outside: same rule for wall, floor and bag, so the beams bend at the corner by themselves
  "float gobo(vec3 p){vec2 g=p.xy-vec2(L.x,-L.y)*(p.z-Zw);g.x=mod(g.x+g.y*.32+sp*.5+.35,sp)-sp*.5;vec2 a=vec2(g.x/.62,(g.y-.95)/.72);vec2 c=abs(fract(a)-.5);float s=.055;" +
  " float m=smoothstep(.5,.5-s*1.6,max(c.x+.035,c.y+.035));m*=smoothstep(1.62,1.5,abs(a.x-.0))*smoothstep(2.1,1.9,abs(a.y));" +
  " vec2 b=g*mat2(.86,.5,-.5,.86)*vec2(2.1,5.2)+vec2(sin(T*.5)*.16+sin(T*.83)*.07,sin(T*.63)*.10);float l=smoothstep(.50,.66,ns(b)*.72+ns(b*2.1+7.)*.28);return m*(1.-.62*l);}" +
  "vec4 smp(int k,vec2 p,float lod){vec2 u=vec2((p.x+float(k)*sp)/Bw+.5,1.-(p.y-dy[k]+mb)/Hs);if(u.x<0.||u.x>1.||u.y<0.||u.y>1.)return vec4(0);return textureLod(bag,vec3(u,lay[k]),lod);}" +
  "float shade(int k,vec2 p,float lod,float r){float a=0.;a+=smp(k,p+vec2(r,r*.4),lod).a+smp(k,p+vec2(-r,-r*.5),lod).a+smp(k,p+vec2(-r*.4,r),lod).a+smp(k,p+vec2(r*.5,-r),lod).a+smp(k,p,lod).a;return a*.2;}" +
  "void main(){vec2 uv=gl_FragCoord.xy/R.y-vec2(R.x/R.y*.5,0.)-sh;vec3 d=vec3(uv.x/f,(uv.y-hz)/f,1.),fg=vec3(0),c=vec3(0);float ba=0.;" +
  " vec2 B=vec2(cam,eye)+d.xy*Zb;float kb=clamp(floor(-B.x/sp+.5),0.,float(NR-1));int j=int(kb);vec2 u=vec2((B.x+kb*sp)/Bw+.5,1.-(B.y-dy[j]+mb)/Hs);" +
  " if(u.x>0.&&u.x<1.&&u.y>0.&&u.y<1.){vec4 t=texture(bag,vec3(u,lay[j]),-.5);vec3 al=pow(t.rgb,vec3(2.2));vec3 n=texture(nrm,u).xyz;float foil=n.z;n=vec3(n.xy*2.-1.,0.);n.z=-sqrt(max(.05,1.-dot(n.xy,n.xy)));" +
  "  vec3 l=normalize(vec3(-L.x*1.5,L.y*1.1,-1.));vec3 hv=normalize(l+vec3(-d.x*.6,-d.y*.6,-1.));float di=max(dot(n,l),0.),nh=max(dot(n,hv),0.),gb=.62+.5*gobo(vec3(B,Zb));" +
  "  float pr=max(smoothstep(.10,.34,max(al.r,max(al.g,al.b))),smoothstep(.012,.06,al.r-al.b));vec3 rf=reflect(normalize(vec3(d.xy*.6,1.)),n);float sb=smoothstep(.30,.0,abs(rf.x+L.x*.9))*smoothstep(.75,.1,abs(rf.y-.12));float cr=pow(clamp(di,0.,1.),2.6);vec3 s=mix(al*(.10+1.55*cr),al*(.62+.62*di)*(1.+.75*foil),max(1.-foil,pr))*gb+foil*(1.-pr)*vec3(1.,.90,.78)*(pow(nh,60.)*.34+pow(nh,12.)*.05+sb*.030)*gb+(1.-foil)*pow(nh,26.)*.05;fg=s;ba=smoothstep(.12,.9,t.a);}" +
  " if(ba<.995){vec3 p=vec3(cam,eye,0.)+d*Zw;bool fl=p.y<0.;if(fl)p=vec3(cam,eye,0.)+d*(-eye/d.y);" +
  " float x=-p.x/sp;float kf=clamp(floor(x+.5),0.,float(NR-1));int k=int(kf);c=pal[k];float e=fract(x+.5),w=fwidth(x)*1.2;if(k>0)c=mix(mix(pal[k-1],c,.5),c,smoothstep(0.,w,e));if(k<NR-1)c=mix(c,mix(c,pal[k+1],.5),smoothstep(1.-w,1.,e));" +
  " float tex=ns(p.xy*34.+p.z*21.)*.5+ns(p.xy*9.+p.z*5.)*.5;c*=.965+.07*tex;" +
  " vec2 wv=vec2((p.x+kf*sp)/ww+.5,(p.y-wy)/(ww/3.2)+.5);if(!fl&&wv.x>0.&&wv.x<1.&&wv.y>.02&&wv.y<.98){float a=texture(wrd,vec2(wv.x,(row[k]+1.-wv.y)/6.)).r;a=smoothstep(.3,.7,a);c=mix(c,(ink[k]>.5?vec3(.90,.79,.65):vec3(.0044,.0044,.0052))*(.94+.1*tex),a);}" +
  " float lt=gobo(p),amb=.50;float cor=fl?Zw-p.z:p.y;amb*=.70+.30*smoothstep(0.,.55,cor);if(fl)amb*=1.08;" +
  " float bs=0.;if(p.z>Zb+.001&&abs(p.x+kf*sp-L.x*(p.z-Zb))<.62&&p.y<Hs+.5){float z=p.z-Zb;bs=shade(k,p.xy-vec2(L.x,-L.y)*z,2.4+z*1.5,.012+.045*z);}" +
  " float bx=p.x+kf*sp,up=clamp(1.-dy[k]*1.6,0.,1.);float ct=fl?exp(-pow(abs(bx)/.30,6.)-pow((p.z-Zb-.02)/.055,2.))*.85*up+exp(-pow(abs(bx)/.36,4.)-pow((p.z-Zb-.05)/.26,2.))*.42*up:0.;" +
  " c*=(amb*(1.-.45*bs)+lt*.92*(1.-bs))*(1.-ct);" +
  " if(fl&&p.z<Zb){float z=Zb-p.z;vec2 m=vec2(p.x+d.x*z,-d.y*z);vec4 b=smp(k,m,2.6+z*3.);c=mix(c,pow(b.rgb,vec3(2.2))*.8,b.a*.20*exp(-z*1.2));}" +
  " }"+
  " c=mix(c,fg,ba);vec2 v=gl_FragCoord.xy/R-.5;c*=1.-.42*dot(v,v)*1.5;c=c/(1.+max(c-.72,0.)*.55);c=pow(max(c,0.),vec3(1./2.2));c+=(h1(gl_FragCoord.xy+fract(T)*61.)-.5)*.014;o=vec4(c,1.);}";

  // everything heavy is spread over many frames, so the page keeps scrolling while the rooms get ready
  function breath() { return new Promise(function (ok) { requestAnimationFrame(function () { setTimeout(ok, 0); }); setTimeout(ok, 120); }); }
  function image(src) {
    if (!window.createImageBitmap || !window.fetch) return plain(src);
    return fetch(src).then(function (r) { return r.blob(); }).then(function (b) { return createImageBitmap(b, { premultiplyAlpha: "none", colorSpaceConversion: "none" }); }).catch(function () { return plain(src); });
  }
  function plain(src) { return new Promise(function (ok, no) { var m = new Image(); m.onload = function () { ok(m); }; m.onerror = no; m.src = src; }); }
  async function build(imgs) {
    function sh(type, src) { var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; }
    var pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, "#version 300 es\nin vec2 a;void main(){gl_Position=vec4(a,0,1);}")); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr);
    var par = gl.getExtension("KHR_parallel_shader_compile"); for (var w8 = 0; par && w8 < 200 && !gl.getProgramParameter(pr, par.COMPLETION_STATUS_KHR); w8++) await new Promise(function (ok) { setTimeout(ok, 30); });
    await breath();
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr) || "shader");
    gl.useProgram(pr); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    var a = gl.getAttribLocation(pr, "a"); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    "R sh L f hz eye cam sp T ww wy pal ink lay dy row bag nrm wrd nz".split(" ").forEach(function (n) { U[n] = gl.getUniformLocation(pr, n); });
    var ids = Object.keys(LAYER);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D_ARRAY, gl.createTexture()); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 11, gl.RGBA8, 720, 1024, ids.length);
    for (var n = 0; n < ids.length; n++) { await breath(); gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, LAYER[ids[n]], 720, 1024, 1, gl.RGBA, gl.UNSIGNED_BYTE, imgs[ids[n]]); }
    await breath(); gl.generateMipmap(gl.TEXTURE_2D_ARRAY); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    var two = [["nrm", imgs.normal], ["wrd", imgs.words]];
    for (var i = 0; i < 2; i++) { var t = two[i]; await breath();
      gl.activeTexture(gl.TEXTURE1 + i); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, t[1]); gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T].forEach(function (w) { gl.texParameteri(gl.TEXTURE_2D, w, gl.CLAMP_TO_EDGE); }); gl.uniform1i(U[t[0]], 1 + i);
    }
    await breath();
    var nz = new Uint8Array(128 * 128).map(function () { return Math.random() * 256; });
    gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 128, 128, 0, gl.RED, gl.UNSIGNED_BYTE, nz);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.uniform1i(U.nz, 3); gl.uniform1i(U.bag, 0);
    gl.uniform3fv(U.pal, [].concat.apply([], ROOMS.map(function (r) { return r.col.map(function (v) { return Math.pow(v / 255, 2.2); }); })));
    gl.uniform1fv(U.ink, ROOMS.map(function (r) { return r.ink; }));
    gl.uniform1fv(U.row, ROOMS.map(function (r) { return { "إسبريسو": 0, "تركية": 1, "سحلب": 2, "كرك": 3, "شوكليت": 4, "أميركية": 5 }[r.tab]; }));
  }
  function size() {
    W = cv.clientWidth; H = cv.clientHeight; if (!W || !H) return;
    var d = Math.min(devicePixelRatio || 1, rest > .25 ? 1.6 : 1.25) * scale; cv.width = Math.round(W * d); cv.height = Math.round(H * d);
    d = Math.min(devicePixelRatio || 1, 2); bc.width = Math.round(W * d); bc.height = Math.round(H * d); q.setTransform(d, 0, 0, d, 0, 0);
    var wide = W >= H, as = W / H, card = wide ? 0 : $("card").offsetHeight / H, eye = .75, base = wide ? .13 : card + .065, tall = wide ? Math.min(.60, as * .36) : Math.min(.80 - base, as * .95), F = tall * 3;
    lens = { eye: eye, f: F, hz: base + eye * tall, sx: wide ? as * .15 : 0, sp: Math.max(2.5, (wide ? 1.35 : 1.15) * as / (F / 4)), ww: Math.min(2.05, (wide ? .52 : .88) * as / (F / 4)) };
    var top = base + tall, sky = 1 - 62 / H; lens.wy = eye + ((top + sky) / 2 + .004 - lens.hz) / (F / 4); lens.wide = Math.min(1, as * .9 / (F / 2.7) / 1.06); lens.ww = Math.min(lens.ww, (sky - top) / (F / 4) * 3.2 * 1.18);
  }
  function at(x, y, z) { var k = lens.f / z * H; return [W / 2 + lens.sx * H + (x - lens.cam) * k, H - lens.hz * H - (y - lens.eye) * k, k]; }

  /* ten beans on the floor: each one is ten percent of the blend */
  function mixBeans(first) {
    fell = time;
    var a = Math.round(P[ROOMS[0].ids[ROOMS[0].at]].arabica / 10), i, n = 0;
    for (i = 0; i < 10; i++) { var kind = i < a ? 0 : 1, b = beans[i];
      if (first || !b || b.kind !== kind) { beans[i] = { kind: kind, old: first ? null : b, t: time + (first ? .1 : .16) + n * .07, x: .47 - i * .104 +  (i < a ? 0 : -.03) + Math.sin(i * 7.7) * .012, z: 2.70 + Math.sin(i * 4.1) * .035, r: Math.sin(i * 12.9) * .5, s: [0, 3, 2, 1][i % 4], hit: 0 }; n++; } }
  }
  function drawBeans() {
    q.clearRect(0, 0, W, H); if (!sheet || Math.abs(lens.cam) > lens.sp * 1.1) return;
    beans.forEach(function (b) {
      function one(b, y, al, ang) {
        var c = at(b.x * lens.wide, y, b.z), g = at(b.x * lens.wide, 0, b.z), w = (b.kind ? .092 : .112) * c[2] * (.3 + .7 * lens.wide), h = w * (b.kind ? .72 : .64);
        if (c[0] < -60 || c[0] > W + 60) return;
        q.globalAlpha = al * .5 * Math.max(0, 1 - y * 2.2); q.fillStyle = "#120406"; q.beginPath(); q.ellipse(g[0] + w * .10, g[1] + h * .34, w * (.52 + y * .3), h * (.24 + y * .2), .03, 0, 7); q.fill();
        q.save(); q.globalAlpha = al; q.translate(c[0], c[1]); q.rotate(ang); q.drawImage(b.kind ? dark : sheet, b.s * 220 + 2, 0, 216, 138, -w * .62, -h * .60, w * 1.24, h * 1.2); q.restore(); q.globalAlpha = 1;
      }
      var t = time - b.t, G = 9.2, fall = .42;
      if (b.old) { var u = time - (b.t - .16); if (u < .32) one(b.old, 1.9 * u, 1 - u / .32, b.old.r + u * 7); else b.old = null; }
      if (t < 0) return;
      if (t < fall) return one(b, .5 * G * (fall * fall - t * t), Math.min(1, t * 12), b.r + (fall - t) * 9);
      if (!b.hit) { b.hit = 1; S.play(b.kind ? "bean2" : "bean1", .4, .9 + Math.random() * .25, b.x); }
      t -= fall; var y = 0, v = .95, q0 = 0; while (v > .12 && t > q0 + 2 * v / G) { q0 += 2 * v / G; v *= .42; } if (v > .12) y = v * (t - q0) - .5 * G * (t - q0) * (t - q0);
      one(b, Math.max(0, y), 1, b.r + (y > 0 ? Math.sin(t * 22) * .12 * Math.exp(-t * 6) : 0));
    });
  }

  /* the card under the bag */
  var tabs = ROOMS.map(function (r, i) { var b = document.createElement("button"); b.type = "button"; b.textContent = r.tab; b.onclick = function () { go(i); }; $("tabs").appendChild(b); return b; });
  function now() { var r = ROOMS[room]; return P[r.ids[r.at]]; }
  function paint() {
    if (room < 0) return; var r = ROOMS[room], p = now(), f = S.fils(p);
    $("c-name").textContent = r.title && r.ids.length > 1 ? r.title : p.name; $("c-text").textContent = p.grams ? (p.id === "sahlab" ? p.text + " " : "") + "للكوب: " + p.grams + " غرام على " + p.milk + " مل حليب." : p.text;
    $("c-price").textContent = !C.showPrices ? "" : f === null ? "السعر بنأكّده معكم" : S.jod(f) + (p.unit ? " لل" + p.unit : "");
    $("c-qty").textContent = S.get(p.id); $("c-minus").setAttribute("aria-disabled", !S.get(p.id));
    $("c-minus").setAttribute("aria-label", "نقّصوا " + p.name); $("c-plus").setAttribute("aria-label", "زيدوا " + p.name);
    var v = $("c-kinds"); v.textContent = ""; v.hidden = r.ids.length < 2;
    if (r.labels && r.ids.length > 1) r.ids.forEach(function (id, i) { var b = document.createElement("button"); b.type = "button"; b.textContent = r.labels[i]; b.setAttribute("aria-pressed", i === r.at); b.onclick = function () { pick(i); $("c-kinds").children[i].focus({ preventScroll: true }); }; v.appendChild(b); });
    var m = $("c-mix"); m.hidden = !p.arabica; if (p.arabica) m.textContent = p.arabica === 100 ? "كل الحبّات أربيكا" : "من كل 10 حبّات: " + p.arabica / 10 + " أربيكا و" + (10 - p.arabica / 10) + " روبوستا";
    tabs.forEach(function (b, i) { if (i === room) b.setAttribute("aria-current", "true"); else b.removeAttribute("aria-current"); });
  }
  function pick(i) {
    var r = ROOMS[room]; if (r.at === i || swap) return; r.at = i; swap = { room: room, t: 0, id: r.ids[i] }; S.play("whoosh", .25, 1.2); if (room === 0) mixBeans(false); paint();
  }
  $("c-plus").onclick = function () { S.step(now().id, 1); S.play("bean1", .5); };
  $("c-minus").onclick = function () { S.step(now().id, -1); S.play("bean2", .4); };
  S.watch(paint);

  function span() { return sec.offsetHeight - $("room").offsetHeight; }
  function go(i) { var y = sec.getBoundingClientRect().top + scrollY + span() * i / Math.max(1, NR - 1) + 1; scrollTo({ top: y, behavior: "smooth" }); }
  function target() { var u = Math.min(1, Math.max(0, -sec.getBoundingClientRect().top / Math.max(1, span()))) * (NR - 1), b = Math.floor(u); return b + ramp(u - b, .1, .9); }

  function frame(t) {
    raf = 0; if (!seen || document.hidden) return;
    var dt = Math.min(.05, (t - clock) / 1000 || .016); clock = t; time += dt;
    var g = target(), d = g - cur; cur = Math.abs(d) < .0005 ? g : cur + d * (1 - Math.pow(.0009, dt));
    // weak graphics: softer while moving, full sharpness again the moment it rests (and then a calmer frame rate)
    rest = cur === g && !swap && !jolt && (aim[2] || 0) > .35 && time - fell > 1.6 ? rest + dt : 0;
    if (!rest || !low) { slow = slow * .94 + Math.min(dt, .05) * .06; if (slow > .023 && time > .6 && low < 2 && time - eased > .6) { low++; eased = time; slow = .016; } }
    var sc = rest > .25 ? 1 : [1, .8, .62][low], still = rest > .25; if (sc !== scale || (still !== sharp && devicePixelRatio > 1.25)) { scale = sc; size(); } sharp = still;
    if (low && rest > .3 && (skip = (skip + 1) % 4)) { aim[2] = (aim[2] || 0) + dt; raf = requestAnimationFrame(frame); return; }
    var k = Math.round(cur); if (k !== room) { if (room >= 0) S.play("whoosh", .3); room = k; paint(); S.play("r" + [0, 1, 1, 2, 3, 4][k], .5); if (k === 0 && !beans.length) mixBeans(true); }
    if (swap) { swap.t += dt; var s = swap.t, i = swap.room;
      if (s < .30) drop[i] = 9 * s * s * 2.2; else { if (swap.id) { ROOMS[i].layer = LAYER[swap.id]; swap.id = null; } var y = 1.9 - .5 * 26 * (s - .30) * (s - .30); if (y <= 0) { drop[i] = 0; swap = null; jolt = 1; S.play("thud", .8); } else drop[i] = y; } }
    jolt = jolt > .01 ? jolt * Math.pow(.0004, dt) : 0;
    aim[2] = (aim[2] || 0) + dt; var idle = Math.max(0, Math.min(1, (aim[2] - 2) / 2));
    for (var n = 0; n < 2; n++) { var to = aim[n] * (1 - idle) + idle * (n ? .62 + .05 * Math.sin(time * .31) : .5 + .16 * Math.sin(time * .37)); light[n] += (to - light[n]) * (1 - Math.pow(.02, dt)); }
    draw(); drawBeans();
    raf = requestAnimationFrame(frame);
  }
  function draw() {
    lens.cam = -cur * lens.sp + (light[0] - .5) * .10;
    gl.viewport(0, 0, cv.width, cv.height); gl.uniform2f(U.R, cv.width, cv.height); gl.uniform2f(U.sh, lens.sx, jolt * .006 * Math.sin(time * 70)); gl.uniform2f(U.L, light[0], light[1]);
    gl.uniform1f(U.f, lens.f); gl.uniform1f(U.hz, lens.hz); gl.uniform1f(U.eye, lens.eye); gl.uniform1f(U.cam, lens.cam); gl.uniform1f(U.sp, lens.sp); gl.uniform1f(U.T, time % 500); gl.uniform1f(U.ww, lens.ww); gl.uniform1f(U.wy, lens.wy);
    gl.uniform1fv(U.dy, drop); gl.uniform1fv(U.lay, ROOMS.map(function (r) { return r.layer; })); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  function run() { if (ready && seen && !raf && !document.hidden) { clock = performance.now(); raf = requestAnimationFrame(frame); } }

  function fail(e) { if (e) console.warn("showroom off:", e.message || e); document.documentElement.classList.remove("rooms"); ready = false; }
  function begin() {
    if (ready || calm.matches) return;
    gl = cv.getContext("webgl2", { alpha: false, antialias: false, powerPreference: "high-performance" }); if (!gl) return fail(new Error("no WebGL2"));
    document.documentElement.classList.add("rooms");
    var ids = [].concat.apply([], ROOMS.map(function (r) { return r.ids; })); ids.forEach(function (id, i) { LAYER[id] = i; }); ROOMS.forEach(function (r) { r.layer = LAYER[r.ids[0]]; });
    room = 0; paint(); room = -1;
    var begun = false, io = new IntersectionObserver(function (e) { if (e[0].isIntersecting) prepare(); }, { rootMargin: "150% 0px" }); io.observe(sec);
    // get ready early, while the first picture is still being looked at
    if (document.readyState === "complete") setTimeout(prepare, 900); else addEventListener("load", function () { setTimeout(prepare, 900); });
    function prepare() {
      if (begun) return; begun = true; io.disconnect();
      S.pack().then(function (p) { var need = ids.concat(["normal", "words", "beans"]); return Promise.all(need.map(function (n) { return image(p.img[n]); })).then(function (m) { var o = {}; need.forEach(function (n, i) { o[n] = m[i]; }); return o; }); })
        .then(function (o) {
          sheet = o.beans; dark = document.createElement("canvas"); dark.width = sheet.width; dark.height = sheet.height; var c = dark.getContext("2d"); c.drawImage(sheet, 0, 0); c.globalCompositeOperation = "source-atop"; c.fillStyle = "rgba(16,5,3,.58)"; c.fillRect(0, 0, dark.width, dark.height);
          return build(o);
        }).then(function () { size(); cur = target(); return breath(); })
        .then(function () { time = 1; draw(); return breath(); }).then(function () { time = 0; ready = true; cv.classList.add("on"); run(); }).catch(fail);   // one hidden picture first: the graphics card finishes its own preparation here
    }
    new IntersectionObserver(function (e) { seen = e[0].isIntersecting; run(); }).observe(sec);
    new ResizeObserver(function () { if (ready) size(); }).observe(cv);
    cv.addEventListener("webglcontextlost", function (e) { e.preventDefault(); fail(new Error("context lost")); });
  }
  $("room").addEventListener("pointermove", function (e) { var b = cv.getBoundingClientRect(); aim = [.5 + ((e.clientX - b.left) / b.width - .5) * -1.1, .62 + (.5 - (e.clientY - b.top) / b.height) * .5, 0]; });
  var tx, ty; $("room").addEventListener("touchstart", function (e) { tx = e.touches[0].clientX; ty = e.touches[0].clientY; }, { passive: true });
  $("room").addEventListener("touchend", function (e) { var dx = e.changedTouches[0].clientX - tx, dy = e.changedTouches[0].clientY - ty; if (Math.abs(dx) > 46 && Math.abs(dx) > Math.abs(dy) * 1.6 && room >= 0) go(Math.max(0, Math.min(NR - 1, room + (dx > 0 ? 1 : -1)))); });
  document.addEventListener("visibilitychange", run);
  try { begin(); } catch (e) { fail(e); }
})();
