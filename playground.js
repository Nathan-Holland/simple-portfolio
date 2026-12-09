/* Playground: the same scattered "board" the Work page uses, but one board for everything and no captions.
   Each .fig holds one .m (an <img> or <video>; until the real pieces arrive, a grey block with data-r = width / height).
   The images share the frame in a grid sized so they all fit; some cells stay empty and each image sits at its own
   scale and spot within its cell, from a random sequence seeded by data-key, so the layout is stable. Change the key
   to shuffle it. */
(function () {
  var board = document.querySelector(".board"); if (!board) return;
  var narrow = matchMedia("(max-width: 720px)"), GAP = 28;
  function seeded(str) {
    var h = 2166136261;
    for (var i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619);
    return function () { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
  }
  function ratioOf(m) {
    if (m.dataset.r) return parseFloat(m.dataset.r);
    var w = m.naturalWidth || m.videoWidth, h = m.naturalHeight || m.videoHeight;
    return w && h ? w / h : 1;
  }
  function layout() {
    var figs = [].slice.call(board.children), n = figs.length;
    board.classList.toggle("flow", narrow.matches);
    figs.forEach(function (f) { f.style.cssText = ""; f.firstChild.style.height = ""; });
    if (!n || narrow.matches) return;
    var W = board.clientWidth, H = board.clientHeight, as = figs.map(function (f) { return ratioOf(f.firstChild); });
    if (!W || !H) return;
    var spare = n > 2 ? Math.max(1, Math.round(n / 5)) : 0, need = n + spare, best = null;
    for (var c = 1; c <= need; c++) {
      var r = Math.ceil(need / c), cw = (W - GAP * (c - 1)) / c, ch = (H - GAP * (r - 1)) / r;
      if (cw <= 0 || ch <= 0) continue;
      var area = as.reduce(function (s, a) { var w = Math.min(cw, ch * a); return s + w * w / a; }, 0);
      if (!best || area > best.area) best = { c: c, r: r, cw: cw, ch: ch, area: area, cells: c * r };
    }
    if (!best) return;
    var rnd = seeded(board.dataset.key || "playground"), used = {}, slots = [];
    for (var e = 0; e < best.cells - n; e++) { var pick; do { pick = Math.floor(rnd() * best.cells); } while (used[pick]); used[pick] = 1; }
    for (var q = 0; q < best.cells; q++) if (!used[q]) slots.push(q);
    figs.forEach(function (f, i) {
      var a = as[i], cell = slots[i], sc = n === 1 ? 1 : 0.62 + rnd() * 0.38;
      var w = Math.min(best.cw, best.ch * a) * sc, h = w / a, fx = n === 1 ? .5 : rnd(), fy = n === 1 ? .5 : rnd();
      f.style.left = (cell % best.c) * (best.cw + GAP) + (best.cw - w) * fx + "px";
      f.style.top = Math.floor(cell / best.c) * (best.ch + GAP) + (best.ch - h) * fy + "px";
      f.style.width = w + "px"; f.firstChild.style.height = h + "px";
    });
    var maxR = 0, maxB = 0, minL = 1e9, minT = 1e9;
    figs.forEach(function (f) { var l = parseFloat(f.style.left), t = parseFloat(f.style.top); minL = Math.min(minL, l); minT = Math.min(minT, t); maxR = Math.max(maxR, l + parseFloat(f.style.width)); maxB = Math.max(maxB, t + parseFloat(f.firstChild.style.height)); });
    var dx = (W - (maxR - minL)) / 2 - minL, dy = (H - (maxB - minT)) / 2 - minT;
    figs.forEach(function (f) { f.style.left = parseFloat(f.style.left) + dx + "px"; f.style.top = parseFloat(f.style.top) + dy + "px"; });
  }
  var rt; window.addEventListener("resize", function () { clearTimeout(rt); rt = setTimeout(layout, 80); });
  [].forEach.call(board.querySelectorAll("img"), function (im) { if (!im.complete) im.addEventListener("load", layout); });
  layout();
  requestAnimationFrame(function () { board.classList.add("on"); });
})();
