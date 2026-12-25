/* Work page. Wide screens: a stepped project index (scroll, arrow keys or click) with all of the
   active project's images laid out on the right in a loose grid, each numbered Fig. 01, 02…
   Narrow screens: a plain list with each project's images under its name.
   A project's images are its data-gallery list (or data-img) plus any extras added in the admin
   editor (/api/projects, matched by data-cms). */
(function () {
  var root = document.documentElement, list = document.querySelector("ul.wheel");
  if (!list) return;
  var rows = [].slice.call(list.children);
  var peek = document.getElementById("peek"), count = document.getElementById("count");
  var wide = matchMedia("(min-width: 1200px)"), motion = matchMedia("(prefers-reduced-motion: no-preference)");
  var active = 0, wheelOn = false, boards = new Map();
  /* "Hidden project" rows stand in for the locked projects until the password is entered */
  function isHidden(li) { return li.hasAttribute("data-hidden"); }

  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function isVideo(src) { return /\.(mp4|webm|mov)(\?|$)/i.test(src); }
  function mediaEl(src, alt) {
    var el;
    if (isVideo(src)) { el = document.createElement("video"); el.muted = true; el.loop = true; el.autoplay = true; el.playsInline = true; el.setAttribute("playsinline", ""); el.preload = "auto"; el.src = src; }
    else { el = new Image(); el.alt = alt; el.decoding = "async"; el.src = src; }
    return el;
  }
  function ready(el) { return el.tagName === "VIDEO" ? el.readyState >= 1 : el.complete && el.naturalWidth > 0; }
  function whenReady(el) {
    return new Promise(function (res) {
      if (ready(el)) return res();
      el.addEventListener(el.tagName === "VIDEO" ? "loadedmetadata" : "load", res, { once: true });
      el.addEventListener("error", res, { once: true });
    });
  }
  function ratio(el) { var w = el.naturalWidth || el.videoWidth, h = el.naturalHeight || el.videoHeight; return w && h ? w / h : 4 / 3; }

  /* ---- Each project's images ---- */
  var cms = null;
  function loadCms() {
    if (!cms) cms = fetch("/api/projects").then(function (r) { return r.json(); }).then(function (d) { return Array.isArray(d.projects) ? d.projects : []; }).catch(function () { return []; });
    return cms;
  }
  function sourcesOf(li) {
    if (li._srcs) return li._srcs;
    var base = (li.dataset.gallery || li.dataset.img || "").split("|").filter(Boolean), key = li.dataset.cms;
    li._srcs = !key ? Promise.resolve(base) : loadCms().then(function (all) {
      var p = all.filter(function (x) { return (x.id + " " + (x.title || "") + " " + (x.client || "")).toLowerCase().indexOf(key) > -1; })[0];
      if (!p) return base;
      var extra = (p.media || []).slice(1).concat.apply([], (p.gallery || []).map(function (row) { return row.items || []; }));
      return base.concat(extra.filter(function (it) { return it && it.url; }).map(function (it) { return it.url; }));
    });
    return li._srcs;
  }
  function figure(src, k, alt, li) {
    var f = document.createElement("figure"), m = mediaEl(src, alt), c = document.createElement("figcaption");
    f.className = "fig"; m.className = "m"; f.style.setProperty("--k", k); f._li = li;
    f.tabIndex = 0; f.setAttribute("role", "button"); f.setAttribute("aria-label", "View " + alt + ", figure " + (k + 1));
    c.textContent = "Fig. " + pad(k + 1);
    // A project can give a figure its own caption: data-notes='{"4":"Featured in [Offcuts](https://…)"}'
    var note = li && li.dataset.notes ? (function () { try { return JSON.parse(li.dataset.notes)[k + 1]; } catch (e) { return null; } })() : null;
    if (note) {
      c.textContent = "";
      note.split(/(\[[^\]]+\]\([^)]+\))/).forEach(function (part) {
        var m2 = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(part);
        if (m2) { var a = document.createElement("a"); a.href = m2[2]; a.textContent = m2[1]; a.target = "_blank"; a.rel = "noopener"; c.appendChild(a); }
        else if (part) c.appendChild(document.createTextNode(part));
      });
    }
    f.appendChild(m); f.appendChild(c);
    return f;
  }

  /* ---- Wide screens: the board ----
     The images share the stage frame in a grid sized so they all fit. Some cells stay empty and each
     image sits at its own scale and spot within its cell, picked from a random sequence seeded by the
     project's name, so a project always lays out the same way. */
  function seeded(str) {
    var h = 2166136261;
    for (var i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619);
    return function () { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
  }
  var GAP = 28, CAP = 22;
  function layout(board) {
    var figs = [].slice.call(board.children), n = figs.length;
    if (!n) return;
    var W = peek.clientWidth, H = peek.clientHeight, as = figs.map(function (f) { return ratio(f.firstChild); });
    if (!W || !H) return; // the board is hidden (narrow screens); it is laid out again when it shows
    // A video always leads: it takes a 2 x 2 block of cells and shows at full size, so it is the biggest thing there
    var vid = -1;
    figs.forEach(function (f, i) { if (vid < 0 && f.firstChild.tagName === "VIDEO") vid = i; });
    var big = vid > -1 && n > 1;
    // Columns: whichever count gives the images the most room, with a spare cell or two once there are several
    var spare = n > 2 ? Math.max(1, Math.round(n / 5)) : 0, need = n + spare + (big ? 3 : 0), best = null;
    for (var c = big ? 2 : 1; c <= need; c++) {
      var r = Math.max(big ? 2 : 1, Math.ceil(need / c));
      var cw = (W - GAP * (c - 1)) / c, ch = (H - GAP * (r - 1)) / r - CAP;
      if (cw <= 0 || ch <= 0) continue;
      var area = as.reduce(function (sum, a, i) {
        var bw = big && i === vid ? cw * 2 + GAP : cw, bh = big && i === vid ? ch * 2 + GAP + CAP : ch;
        var w = Math.min(bw, bh * a); return sum + w * w / a * (big && i === vid ? 3 : 1);
      }, 0);
      if (!best || area > best.area) best = { c: c, r: r, cw: cw, ch: ch, area: area, cells: c * r };
    }
    if (!best) return;
    var rnd = seeded(board.dataset.key), used = {}, slots = [], C = best.c;
    if (big) {
      var vc = Math.floor(rnd() * (C - 1)), vr = Math.floor(rnd() * (best.r - 1)), v0 = vr * C + vc;
      [v0, v0 + 1, v0 + C, v0 + C + 1].forEach(function (x) { used[x] = 1; });
    }
    var free = best.cells - Object.keys(used).length, emptyN = free - (n - (big ? 1 : 0));
    for (var e = 0; e < emptyN; e++) { var pick; do { pick = Math.floor(rnd() * best.cells); } while (used[pick]); used[pick] = 2; }
    for (var q = 0; q < best.cells; q++) if (!used[q]) slots.push(q);
    var si = 0;
    figs.forEach(function (f, i) {
      var a = as[i], isBig = big && i === vid;
      var bw = isBig ? best.cw * 2 + GAP : best.cw, bh = isBig ? best.ch * 2 + GAP + CAP : best.ch;
      var cell = isBig ? v0 : slots[si++];
      var sc = n === 1 || isBig ? 1 : big ? 0.55 + rnd() * 0.3 : 0.62 + rnd() * 0.38;
      var w = Math.min(bw, bh * a) * sc, h = w / a;
      var col = cell % C, row = Math.floor(cell / C);
      var fx = n === 1 || isBig ? 0.5 : rnd(), fy = n === 1 || isBig ? 0.5 : rnd();
      f.style.left = col * (best.cw + GAP) + (bw - w) * fx + "px";
      f.style.top = row * (best.ch + CAP + GAP) + (bh - h) * fy + "px";
      f.style.width = w + "px"; f.firstChild.style.height = h + "px";
    });
    // Centre the whole arrangement in the frame
    var maxR = 0, maxB = 0, minL = 1e9, minT = 1e9;
    figs.forEach(function (f) { var l = parseFloat(f.style.left), t = parseFloat(f.style.top); minL = Math.min(minL, l); minT = Math.min(minT, t); maxR = Math.max(maxR, l + parseFloat(f.style.width)); maxB = Math.max(maxB, t + parseFloat(f.firstChild.style.height) + CAP); });
    var dx = (W - (maxR - minL)) / 2 - minL, dy = (H - (maxB - minT)) / 2 - minT;
    figs.forEach(function (f) { f.style.left = parseFloat(f.style.left) + dx + "px"; f.style.top = parseFloat(f.style.top) + dy + "px"; });
  }
  function boardOf(li) {
    if (boards.has(li)) return boards.get(li);
    var b = document.createElement("div");
    b.className = "board"; b.dataset.key = li.dataset.title + rows.indexOf(li) + (li.dataset.seed || "");
    peek.appendChild(b);
    var p = sourcesOf(li).then(function (srcs) {
      srcs.forEach(function (src, k) { b.appendChild(figure(src, k, li.dataset.title, li)); });
      return Promise.all([].map.call(b.children, function (f) { return whenReady(f.firstChild); }));
    }).then(function () { layout(b); return b; });
    boards.set(li, p);
    return p;
  }
  function showBoard() {
    var li = rows[active];
    peek.classList.toggle("can-open", isHidden(li));
    boards.forEach(function (p, k) { if (k !== li) p.then(function (b) { b.classList.remove("on"); pauseIn(b); }); });
    boardOf(li).then(function (b) {
      if (rows[active] !== li || !wheelOn) return;
      b.offsetWidth; b.classList.add("on");
      [].forEach.call(b.querySelectorAll("video"), function (v) { v.play().catch(function () {}); });
    });
    // Have the neighbours ready before they're needed
    [active - 1, active + 1].forEach(function (i) { boardOf(rows[mod(i, rows.length)]); });
  }
  function pauseIn(el) { [].forEach.call(el.querySelectorAll("video"), function (v) { v.pause(); }); }
  function relayout() { boards.forEach(function (p) { p.then(layout); }); }
  var rt = null;
  window.addEventListener("resize", function () { clearTimeout(rt); rt = setTimeout(relayout, 80); });

  /* ---- Narrow screens: each project's images under its name ---- */
  function stripOf(li) {
    if (li._strip) return;
    var s = document.createElement("div");
    s.className = "strip"; li._strip = s; li.appendChild(s);
    sourcesOf(li).then(function (srcs) {
      srcs.forEach(function (src, k) { var f = figure(src, k, li.dataset.title, li); if (f.firstChild.tagName === "IMG") f.firstChild.loading = "lazy"; s.appendChild(f); });
    });
  }

  /* ---- The index as an endless dial (wide screens) ----
     Every row turns about a pivot to its left, so the names run along an arc and tilt as they move away
     from the centre line; the selected one steps out beside the marker dot. The list repeats round the
     dial: copies of the rows (hidden from screen readers) fill the arc, and "pos" counts steps without
     limit, so scrolling past the last project carries on into the first. */
  var STEP = 4.6, REACH = 9; // degrees between rows; rows shown either side of the centre
  var pos = 0, dial = [];
  function mod(a, n) { return ((a % n) + n) % n; }
  function buildDial() {
    dial.forEach(function (d) { if (d.c) d.el.remove(); });
    dial = [];
    if (!wheelOn) { rows.forEach(function (li) { li.style.opacity = ""; li.style.transform = ""; li.classList.remove("active"); }); return; }
    var n = rows.length, copies = Math.max(3, Math.ceil((REACH * 2 + 3) / n));
    for (var c = 0; c < copies; c++) rows.forEach(function (li, k) {
      var el = li;
      if (c) {
        el = li.cloneNode(true); el.removeAttribute("tabindex"); el.removeAttribute("role"); el.setAttribute("aria-hidden", "true");
        var st = el.querySelector(".strip"); if (st) st.remove();
        el.addEventListener("click", function () { step(el._off); });
        list.appendChild(el);
      }
      dial.push({ el: el, k: k, c: c, span: copies * n });
    });
  }
  function step(by) { if (isHidden(rows[active]) && by === 0) askPassword(); else setActive(pos + by); }
  function setActive(p, quiet) {
    var n = rows.length;
    pos = p; active = mod(pos, n);
    if (wheelOn) dial.forEach(function (d) {
      var off = mod(d.k + d.c * n - pos, d.span); if (off >= d.span / 2) off -= d.span;
      var el = d.el, a = Math.abs(off), jump = el._off !== undefined && Math.abs(off - el._off) > n;
      el._off = off;
      // A row wrapping from one end of the dial to the other jumps straight there, out of sight
      if (jump) el.style.transition = "none";
      el.classList.toggle("active", off === 0);
      el.style.opacity = off === 0 ? 1 : a > REACH ? 0 : Math.max(0, 0.55 - (a - 1) * 0.065);
      el.style.pointerEvents = a > REACH ? "none" : "";
      el.style.transform = "rotate(" + off * STEP + "deg)" + (off === 0 ? " translateX(28px)" : "");
      if (jump) { el.offsetWidth; el.style.transition = ""; }
    });
    rows.forEach(function (li, k) { if (k === active) li.setAttribute("aria-current", "true"); else li.removeAttribute("aria-current"); });
    count.textContent = pad(active + 1) + " / " + pad(n);
    if (wheelOn && !quiet) showBoard();
  }

  /* ---- Gallery view: click any image to see it full-screen. Arrows or Prev / Next step through the
     project's images; click the picture to zoom in to its full detail (it then follows the pointer);
     Escape, Close or clicking the backdrop goes back. ---- */
  var lb = document.createElement("div");
  lb.className = "lb"; lb.setAttribute("role", "dialog"); lb.setAttribute("aria-modal", "true"); lb.setAttribute("aria-label", "Image viewer"); lb.hidden = true;
  lb.innerHTML = '<div class="lb-stage"></div><div class="lb-bar"><p class="lb-cap"></p><div class="lb-nav">' +
    '<button type="button" class="lb-prev">Prev</button><button type="button" class="lb-next">Next</button><button type="button" class="lb-close">Close</button></div></div>';
  document.body.appendChild(lb);
  var lbStage = lb.querySelector(".lb-stage"), lbCap = lb.querySelector(".lb-cap"), lbPrev = lb.querySelector(".lb-prev"), lbNext = lb.querySelector(".lb-next"), lbClose = lb.querySelector(".lb-close");
  var lbSrcs = [], lbIdx = 0, lbTitle = "", lbFrom = null, lbEl = null;
  function lbOpen() { return !lb.hidden; }
  function viewer(li, k, fromFig) {
    sourcesOf(li).then(function (srcs) {
      lbSrcs = srcs; lbTitle = li.dataset.title; lbFrom = fromFig;
      lb.hidden = false; root.classList.add("lb-on"); lb.offsetWidth; lb.classList.add("open");
      lbShow(k);
      lbClose.focus({ preventScroll: true });
    });
  }
  function lbShow(k) {
    lbIdx = (k + lbSrcs.length) % lbSrcs.length;
    var src = lbSrcs[lbIdx], el = mediaEl(src, lbTitle + ", figure " + (lbIdx + 1));
    el.className = "lb-m";
    if (lbEl) { var old = lbEl; old.classList.add("out"); setTimeout(function () { old.remove(); }, 550); }
    lbEl = el; lbStage.appendChild(el);
    lbCap.innerHTML = ""; var t = document.createElement("span"); t.textContent = lbTitle; lbCap.appendChild(t);
    lbCap.appendChild(document.createTextNode("Fig. " + pad(lbIdx + 1) + " / " + pad(lbSrcs.length)));
    var many = lbSrcs.length > 1; lbPrev.hidden = !many; lbNext.hidden = !many;
  }
  function lbHide() {
    lb.classList.remove("open"); root.classList.remove("lb-on");
    pauseIn(lb);
    setTimeout(function () { if (!lb.classList.contains("open")) { lb.hidden = true; lbStage.innerHTML = ""; lbEl = null; } }, 750);
    if (lbFrom) lbFrom.focus({ preventScroll: true });
  }
  lbPrev.addEventListener("click", function () { lbShow(lbIdx - 1); });
  lbNext.addEventListener("click", function () { lbShow(lbIdx + 1); });
  lbClose.addEventListener("click", lbHide);
  /* The picture fills the stage with object-fit: contain, so work out where it actually shows */
  function onPicture(e) {
    if (!lbEl || e.target !== lbEl) return false;
    if (lbEl.classList.contains("zoom")) return true;
    var r = lbEl.getBoundingClientRect(), a = ratio(lbEl), w = Math.min(r.width, r.height * a), h = w / a;
    var x = r.left + (r.width - w) / 2, y = r.top + (r.height - h) / 2;
    return e.clientX >= x && e.clientX <= x + w && e.clientY >= y && e.clientY <= y + h;
  }
  lb.addEventListener("click", function (e) {
    if (e.target.closest("button")) return;
    if (!onPicture(e)) { lbHide(); return; }
    if (lbEl.tagName !== "IMG") return;
    var z = !lbEl.classList.contains("zoom");
    lbEl.classList.toggle("zoom", z);
    if (z) pan(e); else lbEl.style.transformOrigin = "";
  });
  function pan(e) {
    if (!lbEl || !lbEl.classList.contains("zoom")) return;
    var r = lbStage.getBoundingClientRect();
    lbEl.style.transformOrigin = ((e.clientX - r.left) / r.width * 100) + "% " + ((e.clientY - r.top) / r.height * 100) + "%";
  }
  lbStage.addEventListener("mousemove", function (e) { pan(e); if (lbEl && !lbEl.classList.contains("zoom")) lbEl.style.cursor = onPicture(e) ? "" : "default"; });
  /* A figure opens the viewer at that image (a hidden project's picture asks for the password instead) */
  function figClick(e) {
    if (e.target.closest("figcaption a")) { e.stopPropagation(); return; }
    var f = e.target.closest(".fig"); if (!f) return;
    var li = f._li; if (!li) return;
    e.stopPropagation();
    if (isHidden(li)) { askPassword(); return; }
    viewer(li, +f.style.getPropertyValue("--k"), f);
  }
  peek.addEventListener("click", figClick);
  list.addEventListener("click", function (e) { if (e.target.closest(".strip")) figClick(e); });
  peek.addEventListener("keydown", function (e) { if ((e.key === "Enter" || e.key === " ") && e.target.closest(".fig")) { e.preventDefault(); figClick(e); } });

  /* ---- Input ---- */
  function choose(li) {
    if (!wheelOn) { if (isHidden(li)) askPassword(); return; }
    step(li._off || 0);
  }
  function bindRow(li) {
    li.addEventListener("click", function (e) { if (!e.target.closest(".strip")) choose(li); });
    li.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); choose(li); } });
  }
  rows.forEach(bindRow);
  

  /* One swipe or wheel notch moves one project. A trackpad swipe keeps sending events while it
     coasts, so after a step everything is ignored until the events stop, unless the speed
     clearly picks up again (a second, deliberate swipe). */
  var locked = false, lastAbs = 0, lastStep = 0, idle = null;
  window.addEventListener("wheel", function (e) {
    if (!wheelOn || lbOpen()) return;
    var abs = Math.abs(e.deltaY), now = Date.now();
    if (abs < 2) return;
    clearTimeout(idle); idle = setTimeout(function () { locked = false; lastAbs = 0; }, 160);
    var fresh = !locked || (now - lastStep > 300 && abs > lastAbs * 1.6 + 8);
    lastAbs = abs;
    if (!fresh) return;
    locked = true; lastStep = now;
    setActive(pos + (e.deltaY > 0 ? 1 : -1));
  }, { passive: true });
  document.addEventListener("keydown", function (e) {
    if (lbOpen()) {
      if (e.key === "Escape") lbHide();
      else if (e.key === "ArrowLeft" && lbSrcs.length > 1) lbShow(lbIdx - 1);
      else if (e.key === "ArrowRight" && lbSrcs.length > 1) lbShow(lbIdx + 1);
      else if (e.key === "Tab") { var b = [].filter.call(lb.querySelectorAll("button"), function (x) { return !x.hidden; }), i = b.indexOf(document.activeElement); e.preventDefault(); b[(i + (e.shiftKey ? -1 : 1) + b.length) % b.length].focus(); }
      return;
    }
    if (!wheelOn || (e.target.closest && e.target.closest("form"))) return;
    if (e.key === "ArrowDown") { e.preventDefault(); setActive(pos + 1); }
    if (e.key === "ArrowUp") { e.preventDefault(); setActive(pos - 1); }
  });
  var touchY = null;
  window.addEventListener("touchstart", function (e) { touchY = wheelOn && !lbOpen() ? e.touches[0].clientY : null; }, { passive: true });
  window.addEventListener("touchmove", function (e) {
    if (touchY === null) return;
    var dy = touchY - e.touches[0].clientY;
    if (Math.abs(dy) >= 40) { setActive(pos + (dy > 0 ? 1 : -1)); touchY = e.touches[0].clientY; }
  }, { passive: true });

  function apply() {
    wheelOn = wide.matches;
    root.classList.toggle("wheel-on", wheelOn);
    if (wheelOn) relayout(); else { boards.forEach(function (p) { p.then(function (b) { b.classList.remove("on"); pauseIn(b); }); }); rows.forEach(stripOf); }
    buildDial();
    setActive(active);
  }
  if (wide.addEventListener) wide.addEventListener("change", apply); else wide.addListener(apply);
  // Some browsers miss the media-query change event on a resize, so check there too
  window.addEventListener("resize", function () { if (wide.matches !== wheelOn) apply(); });

  /* ---- Locked projects: not in the page at all. They live in /locked/projects.json, behind the portfolio
     password (middleware.js), and are added to the top of the list once this browser has it. ---- */
  var form = document.getElementById("unlock"), pw = document.getElementById("unlockPw"), msg = document.getElementById("unlockMsg");
  function row(p) {
    var li = document.createElement("li");
    li.dataset.title = p.title; li.dataset.gallery = p.gallery; li.tabIndex = 0; li.setAttribute("role", "button");
    li.innerHTML = '<div class="line"><span class="dot" aria-hidden="true"></span><span class="name"></span></div>';
    li.querySelector(".name").textContent = p.title;
    return li;
  }
  function askPassword() {
    if (!form || form.hidden) return;
    form.classList.remove("nudge"); form.offsetWidth; form.classList.add("nudge");
    pw.focus({ preventScroll: wheelOn });
  }
  function addLocked(list2) {
    var cur = rows[active];
    // The stand-in rows give way to the real projects
    if (isHidden(cur)) cur = null;
    rows.filter(isHidden).forEach(function (li) { li.remove(); if (boards.has(li)) { boards.get(li).then(function (b) { b.remove(); }); boards.delete(li); } });
    var first = list.firstChild;
    list2.forEach(function (p) { if (p && p.title && p.gallery) { var li = row(p); list.insertBefore(li, first); bindRow(li); if (!wheelOn) stripOf(li); } });
    dial.forEach(function (d) { if (d.c) d.el.remove(); }); dial = [];
    rows = [].slice.call(list.children);
    if (form) form.hidden = true;
    buildDial();
    setActive(cur ? rows.indexOf(cur) : 0);
  }
  /* Resolves with the locked projects, or null when this browser doesn't have the password
     (the request is then redirected to the login page, which isn't JSON) */
  function loadLocked() {
    return fetch("/locked/projects.json", { cache: "no-store", redirect: "manual" })
      .then(function (r) { return r.ok && /json/.test(r.headers.get("content-type") || "") ? r.json() : null; })
      .then(function (d) { return Array.isArray(d) ? d : null; }, function () { return null; });
  }
  function wrong(text) {
    msg.textContent = text;
    var f = form.querySelector(".gate-form"); f.classList.remove("shake"); f.offsetWidth; f.classList.add("shake");
    pw.focus();
  }
  if (form) form.addEventListener("submit", function (e) {
    e.preventDefault();
    if (!pw.value || form.classList.contains("checking")) return;
    form.classList.add("checking"); pw.disabled = true;
    fetch("/api/login", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ password: pw.value, realm: "portfolio" }) })
      .then(function (r) { return r.ok; }, function () { return false; })
      .then(function (ok) { return ok ? loadLocked() : false; })
      .then(function (projects) {
        form.classList.remove("checking"); pw.disabled = false; pw.value = "";
        if (projects) { addLocked(projects); setActive(0); return; }
        wrong(projects === false ? "That password didn’t work." : "Couldn’t load the projects. Try again.");
      });
  });
  if (pw) pw.addEventListener("input", function () { msg.textContent = ""; });
  // Signed in already (this browser entered the password before)? Then show them straight away.
  if (!document.body.hasAttribute("data-no-locked")) loadLocked().then(function (projects) { if (projects) addLocked(projects); else if (form) form.hidden = false; intro(); });

  /* On load the dial spins into place: it starts a few steps back, out of sight, and turns to the first project. */
  var introDone = false;
  function intro() {
    if (introDone) return; introDone = true;
    root.classList.remove("spin-wait");
    if (!wheelOn || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    var t = pos, s = Math.min(8, rows.length - 1);
    root.classList.add("spin-snap");
    setActive(t - s, true); list.offsetWidth;
    root.classList.remove("spin-snap"); root.classList.add("spin");
    setActive(t);
    setTimeout(function () { root.classList.remove("spin"); }, 2400);
  }
  root.classList.add("spin-wait");
  setTimeout(intro, 1500);
  apply();
  if (document.body.hasAttribute("data-no-locked")) intro();
})();
