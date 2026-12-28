(function () {
  "use strict";
  var C = window.BIN_SULAIMAN || { products: [], missing: [] };
  var KEY = "bin-sulaiman-list-v1", MAX = 999;
  var $ = function (id) { return document.getElementById(id); };
  function el(tag, props, kids) {
    var n = document.createElement(tag);
    Object.keys(props || {}).forEach(function (k) {
      if (k === "text") n.textContent = props[k]; else n.setAttribute(k, props[k]);
    });
    (kids || []).forEach(function (c) { n.appendChild(c); });
    return n;
  }
  // Arabic and Persian digits to 0-9
  function digits(s) {
    return String(s).replace(/[٠-٩]/g, function (d) { return d.charCodeAt(0) - 0x660; })
                    .replace(/[۰-۹]/g, function (d) { return d.charCodeAt(0) - 0x6F0; });
  }

  var wa = digits(C.whatsapp || "").replace(/[\s+()-]/g, "").replace(/^00/, "");
  if (wa && !/^[1-9]\d{7,14}$/.test(wa)) {
    console.warn("config.js: رقم واتساب لازم يكون بالصيغة الدولية، أرقام فقط.");
    wa = "";
  }

  /* list, kept in the browser */
  var list = {}, watchers = [];
  function load() {
    var saved = {};
    try { saved = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) {}
    list = {};
    C.products.forEach(function (p) {
      var q = saved[p.id];
      if (Number.isInteger(q) && q > 0) list[p.id] = Math.min(q, MAX);
    });
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(list)); } catch (e) {} }
  function set(id, q) {
    if (q > 0) list[id] = q; else delete list[id];
    save(); draw();
  }

  /* prices, in whole fils so sums stay exact */
  function fils(p) { return C.showPrices && typeof p.price === "number" ? Math.round(p.price * 1000) : null; }
  function jod(f) { return (f % 1000 ? (f / 1000).toFixed(f % 10 ? 3 : 2) : f / 1000) + " د.أ"; }
  function total() {
    var known = chosen().filter(function (p) { return fils(p) !== null; });
    return { sum: known.reduce(function (s, p) { return s + fils(p) * list[p.id]; }, 0), known: known.length,
             open: chosen().filter(function (p) { return fils(p) === null; }).map(function (p) { return p.name; }) };
  }

  /* products */
  var rows = {};
  C.products.forEach(function (p) {
    var img = el("img", { src: "img/bag-" + p.id + ".webp?v=6", alt: "كيس " + p.name + " من بن سليمان", width: 675, height: 900, loading: "lazy", decoding: "async" });
    var minus = el("button", { type: "button", "aria-label": "نقّصوا " + p.name, text: "−" });
    var plus = el("button", { type: "button", "aria-label": "زيدوا " + p.name, text: "+" });
    var input = el("input", { inputmode: "numeric", autocomplete: "off", maxlength: "6", id: "q-" + p.id,
      "aria-label": "كمية " + p.name + (p.unit ? " (" + p.unit + ")" : ""), "aria-describedby": "qe-" + p.id });
    var err = el("p", { "class": "err qerr", id: "qe-" + p.id, role: "alert" });
    function clear() { err.textContent = ""; input.removeAttribute("aria-invalid"); }
    function step(d) {
      var q = (list[p.id] || 0) + d;
      clear();
      if (q >= 0 && q <= MAX) set(p.id, q);
    }
    minus.onclick = function () { step(-1); };
    plus.onclick = function () { step(1); };
    input.onfocus = function () { input.select(); };
    input.onchange = function () {
      var v = digits(input.value).trim();
      clear();
      if (v === "") return set(p.id, 0);
      if (/^\d+$/.test(v) && +v <= MAX) return set(p.id, +v);
      draw();
      err.textContent = "اكتبوا رقم صحيح من 0 إلى " + MAX + ". رجّعنا الكمية " + (list[p.id] || 0) + ".";
      input.setAttribute("aria-invalid", "true");
    };
    input.onkeydown = function (e) {
      if (e.key === "ArrowUp") { e.preventDefault(); step(1); }
      if (e.key === "ArrowDown") { e.preventDefault(); step(-1); }
      if (e.key === "Enter") { e.preventDefault(); input.onchange(); }
    };
    var qty = el("div", { "class": "qty", role: "group", "aria-label": "كمية " + p.name }, [minus, input, plus]);
    var info = [el("p", { text: p.text })];
    if (p.arabica) info.push(el("div", { "class": "blend", "aria-hidden": "true", style: "--a:" + p.arabica + "%" }));
    if (p.grams) info.push(el("p", { "class": "recipe", text: "للكوب: " + p.grams + " غرام على " + p.milk + " مل حليب. " +
      "ال" + p.unit + " بيعمل حوالي " + Math.floor(p.unitGrams / p.grams) + " كوب." }));
    if (C.showPrices) info.push(el("p", { "class": "price" }, fils(p) === null ? [el("span", { text: "السعر بنأكّده معكم" })]
      : [el("b", { text: jod(fils(p)) }), el("span", { text: p.unit ? " لل" + p.unit : "" })]));
    var li = el("li", { "class": "item" }, [img, el("h4", { text: p.name }), el("div", { "class": "info" }, info), qty, err]);
    $(p.group === "coffee" ? "g-coffee" : "g-powder").appendChild(li);
    rows[p.id] = { input: input, minus: minus, plus: plus };
  });

  function chosen() { return C.products.filter(function (p) { return list[p.id]; }); }
  function amount(p) { return list[p.id] + (p.unit ? " " + p.unit : ""); }

  function draw() {
    C.products.forEach(function (p) {
      var q = list[p.id] || 0, r = rows[p.id];
      r.input.value = q;
      r.minus.setAttribute("aria-disabled", q === 0);
      r.plus.setAttribute("aria-disabled", q === MAX);
    });
    var c = chosen(), ul = $("lines");
    ul.textContent = "";
    c.forEach(function (p) {
      var rm = el("button", { type: "button", "aria-label": "احذفوا " + p.name + " من القائمة", text: "احذفوا" });
      rm.onclick = function () {
        set(p.id, 0);
        ($("lines").querySelector("button") || $("order")).focus();
      };
      ul.appendChild(el("li", {}, [el("span", { text: p.name }), el("b", { text: amount(p) + (fils(p) === null ? "" : "، " + jod(fils(p) * list[p.id])) }), rm]));
    });
    var t = total();
    $("total").hidden = !t.known;
    $("sum").textContent = jod(t.sum);
    $("open-price").textContent = C.showPrices && t.open.length ? "بدون سعر " + t.open.join(" و") + "، بنأكّده معكم." : "";
    $("empty").hidden = c.length > 0;
    $("count").textContent = c.length;
    document.querySelector(".tolist").classList.toggle("has", c.length > 0);
    document.querySelector(".tolist").setAttribute("aria-label", "قائمتي، عدد الأصناف " + c.length);
    if (c.length) $("e-list").textContent = "";
    stale();
    watchers.forEach(function (f) { f(); });
  }

  /* message */
  function clean(id) { return $(id).value.replace(/\s+/g, " ").trim(); }
  function message() {
    var note = $("f-note").value.replace(/\s*\n\s*/g, "\n").trim();
    var t = total(), sums = t.known ? ["", "المجموع: " + jod(t.sum) + (t.open.length ? " (بدون " + t.open.join(" و") + ")" : "")] : [];
    return ["السلام عليكم، بدنا نطلب من بن سليمان:", ""]
      .concat(chosen().map(function (p) { return "- " + p.name + ": " + amount(p) + (fils(p) === null ? "" : "، " + jod(fils(p) * list[p.id])); }))
      .concat(sums)
      .concat(["", "الاسم: " + clean("f-name"), "المقهى أو المحل: " + clean("f-biz")])
      .concat(note ? ["ملاحظات: " + note] : []).join("\n");
  }
  function check(input, errId, empty, wrong) {
    var v = clean(input), bad = !v ? empty : (v.match(/\p{L}/gu) || []).length < 2 ? wrong : "";
    $(errId).textContent = bad;
    if (bad) $(input).setAttribute("aria-invalid", "true"); else $(input).removeAttribute("aria-invalid");
    return !bad;
  }
  var checks = {
    "f-name": function () { return check("f-name", "e-name", "اكتبوا الاسم لنعرف مع مين بنحكي.", "الاسم لازم يكون بالحروف، حرفين أو أكثر."); },
    "f-biz": function () { return check("f-biz", "e-biz", "اكتبوا اسم المقهى أو المحل.", "اسم المحل لازم يكون فيه حرفين أو أكثر."); }
  };
  function valid() {
    var n = checks["f-name"](), b = checks["f-biz"](), l = chosen().length > 0;
    $("e-list").textContent = l ? "" : "القائمة فاضية. اختاروا صنف واحد على الأقل.";
    if (!l) rows[C.products[0].id].plus.focus();
    else if (!n) $("f-name").focus();
    else if (!b) $("f-biz").focus();
    return n && b && l;
  }
  // an old copy must not sit under a changed list
  function stale() { $("status").textContent = ""; $("preview").hidden = true; }

  function legacyCopy() {
    var t = $("msg");
    t.focus(); t.select();
    try { return document.execCommand("copy"); } catch (e) { return false; }
  }
  function copy(btn) {
    if (!valid()) return;
    $("msg").value = message();
    $("preview").hidden = false;
    function done(ok) {
      $("status").textContent = ok ? "انتسخ الطلب. الصقوه وين ما بدكم."
        : "المتصفح منع النسخ. حدّدوا النص اللي تحت وانسخوه بإيدكم.";
      if (ok) btn.focus({ preventScroll: true }); else { $("msg").focus(); $("msg").select(); }
    }
    if (navigator.clipboard && window.isSecureContext)
      navigator.clipboard.writeText($("msg").value).then(function () { done(true); }, function () { done(legacyCopy()); });
    else done(legacyCopy());
  }

  if (wa) { $("send").textContent = "ابعتوا الطلب على واتساب"; $("copy").hidden = false; }
  else $("no-number").hidden = false;

  $("order").onsubmit = function (e) {
    e.preventDefault();
    if (!wa) return copy($("send"));
    if (!valid()) return;
    window.open("https://wa.me/" + wa + "?text=" + encodeURIComponent(message()), "_blank", "noopener");
    $("status").textContent = "فتحنا واتساب والرسالة جاهزة. إذا ما فتح، انسخوا الطلب.";
  };
  $("copy").onclick = function () { copy($("copy")); };
  ["f-name", "f-biz", "f-note"].forEach(function (id) {
    $(id).addEventListener("input", function () {
      stale();
      if ($(id).getAttribute("aria-invalid")) checks[id]();
    });
  });
  window.addEventListener("storage", function (e) { if (e.key === KEY || e.key === null) { load(); draw(); } });

  /* contact */
  var dl = $("contact-list"), soon = [];
  function row(label, value, href) {
    if (!value) return soon.push(label);
    var v = el(href ? "a" : "span", { text: value, dir: "auto" });
    if (href) v.setAttribute("href", href);
    dl.appendChild(el("div", {}, [el("dt", { text: label }), el("dd", {}, [v])]));
  }
  row("واتساب", wa && (/^962/.test(wa) ? wa.replace(/^962/, "0") : "+" + wa), "https://wa.me/" + wa);
  row("الهاتف", C.phone, "tel:" + digits(C.phone || "").replace(/[^\d+]/g, ""));
  row("العنوان", C.address, /^https:\/\//.test(C.mapUrl || "") ? C.mapUrl : "");
  row("ساعات الدوام", C.hours);
  row("إنستغرام", C.instagram, "https://www.instagram.com/" + encodeURIComponent(C.instagram || "") + "/");
  if (soon.length) $("contact-soon").textContent = (dl.children.length ? "وقريبًا كمان: " : "قريبًا بتلاقوا هون: ") + soon.join("، ") + ".";
  else $("contact-soon").hidden = true;

  if (!dl.children.length) $("contact-lead").textContent = "طرق التواصل لسا عم نجهّزها. لهلأ، رتّبوا قائمتكم وانسخوها.";

  /* what the client still owes us */
  if (C.draft) {
    $("draft").hidden = false;
    (C.missing || []).forEach(function (m) { $("missing").appendChild(el("li", { text: m })); });
  }

  if (window.ResizeObserver) new ResizeObserver(function () {
    $("order").style.setProperty("--h", $("order").offsetHeight + "px");
  }).observe($("order"));

  // shared with the showroom and the calculator
  var B = window.BS = window.BS || {};
  B.digits = digits; B.fils = fils; B.jod = jod; B.set = set;
  B.get = function (id) { return list[id] || 0; };
  B.step = function (id, d) { var q = (list[id] || 0) + d; if (q >= 0 && q <= MAX) set(id, q); };
  B.watch = function (f) { watchers.push(f); };

  load(); draw();
})();
