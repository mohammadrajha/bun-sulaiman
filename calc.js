/* How many kilos does the café need? Powder doses come from config.js; the espresso dose is the barista's own number. */
(function () {
  "use strict";
  var S = window.BS, C = window.BIN_SULAIMAN, $ = function (id) { return document.getElementById(id); };
  var can = C.products.filter(function (p) { return p.unit && (p.unitGrams || p.arabica); }), sel = $("k-what"), cups = $("k-cups"), days = $("k-days"), dose = $("k-dose"), pile = $("k-pile"), need = 1, shown = -1, last = "";
  if (!can.length) { $("supply").hidden = true; return; }
  can.forEach(function (p) { var o = document.createElement("option"); o.value = p.id; o.textContent = p.name.replace("باودر ", ""); sel.appendChild(o); });
  function product() { return can.filter(function (p) { return p.id === sel.value; })[0]; }
  function num(i, lo, hi, def) { var v = parseInt(S.digits(i.value), 10); return v >= lo && v <= hi ? v : def; }
  function draw() {
    var p = product(), free = !p.grams; dose.disabled = !free;
    if (last !== (free ? "f" : p.id)) { dose.value = free ? 18 : p.grams; last = free ? "f" : p.id; }
    $("k-tip").textContent = free ? "18 غرام للكوب رقم للبداية. غيّروه حسب ماكينتكم." : "المقدار ثابت من وصفة المنتج: " + p.grams + " غرام على " + p.milk + " مل حليب.";
    var c = +cups.value, d = num(days, 1, 31, 26), g = free ? num(dose, 5, 40, 18) : p.grams, kg = c * d * g / (p.unitGrams || 1000), f = S.fils(p);
    need = Math.min(999, Math.max(1, Math.ceil(kg - 1e-9)));
    $("k-out").textContent = c; $("k-kg").textContent = need; $("k-unit").textContent = p.unit + " بالشهر";
    cups.style.setProperty("--v", (c - cups.min) / (cups.max - cups.min) * 100 + "%");
    $("k-exact").textContent = "الحساب بالزبط " + (Math.round(kg * 10) / 10) + " كيلو، وقرّبناه لكيلو كامل.";
    $("k-money").textContent = f === null ? "" : S.jod(f * need) + " بالشهر، يعني حوالي " + Math.round(f * g / (p.unitGrams || 1000)) + " فلس للكوب " + (free ? "بدون حليب." : "بدون الحليب.");
    $("k-add").textContent = "حطّوا " + need + " " + p.unit + " بالقائمة";
    var n = Math.min(need, 40), key = p.id + n; if (key !== shown) {
      var had = pile.dataset.id === p.id ? pile.children.length : 0; pile.dataset.id = p.id; if (!had) pile.textContent = "";
      while (pile.children.length > n) pile.lastChild.remove();
      while (pile.children.length < n) { var m = document.createElement("img"); m.src = "img/mini-" + p.id + ".webp?v=5"; m.alt = ""; m.width = 120; m.height = 219; m.style.animationDelay = Math.min(pile.children.length - had, 14) * 28 + "ms"; pile.appendChild(m); }
      pile.style.setProperty("--n", n); shown = key;
    }
    $("k-more").textContent = need > 40 ? "و" + (need - 40) + " كيس كمان" : ""; $("k-done").textContent = "";
  }
  [sel, cups, days, dose].forEach(function (i) { i.addEventListener("input", draw); });
  [[days, 1, 31, 26], [dose, 5, 40, 18]].forEach(function (a) { a[0].addEventListener("change", function () { if (!a[0].disabled) a[0].value = num.apply(null, a); draw(); }); });
  $("k-add").onclick = function () { S.set(sel.value, need); S.play("thud", .7); $("k-done").textContent = "صارت القائمة فيها " + need + " " + product().unit + " " + product().name + "."; };
  draw();
})();
