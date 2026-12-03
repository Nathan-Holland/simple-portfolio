/* Work page. Wide screens: a stepped project index (scroll, arrow keys or click) with the active
   project's image on the right; clicking the active project opens its images in a right-hand
   panel. Narrow screens: a plain list, and tapping a project opens its images full-screen. */
(function () {
  var root = document.documentElement, list = document.querySelector("ul.wheel");
  if (!list) return;
  var rows = [].slice.call(list.children);
  var peek = document.getElementById("peek"), count = document.getElementById("count");
  var gal = document.getElementById("gal"), box = document.getElementById("galImgs"), title = document.getElementById("galTitle"), closeBtn = document.getElementById("galClose");
  var wide = matchMedia("(min-width: 1200px)"), motion = matchMedia("(prefers-reduced-motion: no-preference)");
  var active = 0, wheelOn = false, stage = [], last = null;
  function galleryOf(li) { return li.dataset.gallery || ""; }
  /* "Hidden project" rows stand in for the locked projects until the password is entered */
  function isHidden(li) { return li.hasAttribute("data-hidden"); }

  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function isVideo(src) { return /\.(mp4|webm|mov)(\?|$)/i.test(src); }
  /* A muted, looping video or an image, for the stage and the gallery panel */
  function mediaEl(src, alt) {
    var el;
    if (isVideo(src)) { el = document.createElement("video"); el.muted = true; el.loop = true; el.autoplay = true; el.playsInline = true; el.setAttribute("playsinline", ""); el.preload = "auto"; el.src = src; }
    else { el = new Image(); el.alt = alt; el.decoding = "async"; el.src = src; }
    return el;
  }
  function ready(el) { return el.tagName === "VIDEO" ? el.readyState >= 2 : el.complete; }
  function onReady(el, fn) { el.addEventListener(el.tagName === "VIDEO" ? "loadeddata" : "load", fn, { once: true }); }
  function isOpen() { return gal.classList.contains("open"); }

  /* ---- Stage: the active project's picture (or its name, when there is no picture yet) ---- */
  function stageEl(i) {
    if (!stage[i]) {
      var li = rows[i], el;
      /* The stage is as big as the gallery, so it shows the gallery's first picture at full quality
         (data-img is only a fallback for projects with no gallery). The browser then reuses it when the gallery opens. */
      var src = galleryOf(li) ? galleryOf(li).split("|")[0] : li.dataset.img;
      if (isHidden(li)) {
        // A blurred copy of the locked picture, with the label on top
        el = document.createElement("div"); el.className = "ph ph-hidden";
        el.innerHTML = '<img alt=""><p><span>Hidden project</span><small>Enter the password below to view.</small></p>';
        if (li.dataset.img) el.firstChild.src = li.dataset.img; else el.firstChild.remove();
      }
      else if (src) { el = mediaEl(src, ""); el.style.objectFit = "contain"; }
      else { el = document.createElement("div"); el.className = "ph"; el.textContent = li.dataset.title; }
      peek.appendChild(el); stage[i] = el; fit(el);
    }
    return stage[i];
  }
  /* Size a stage picture to fit the stage at its own shape: as big as it can be, centred both ways */
  function fit(el) {
    var m = el.tagName === "DIV" ? el.querySelector("img") : el;
    var w0 = m ? m.naturalWidth || m.videoWidth : 4, h0 = m ? m.naturalHeight || m.videoHeight : 3;
    if (!w0 || !h0) { onReady(m, function () { fit(el); }); return; }
    var W = peek.clientWidth, H = peek.clientHeight, w = Math.min(W, H * w0 / h0), h = w * h0 / w0;
    el.style.width = w + "px"; el.style.height = h + "px"; el.style.left = (W - w) / 2 + "px"; el.style.top = (H - h) / 2 + "px";
  }
  function fitAll() { stage.forEach(function (el) { if (el) fit(el); }); }
  window.addEventListener("resize", fitAll);
  function showStage() {
    stage.forEach(function (el, i) { if (el && i !== active) el.classList.remove("on"); });
    var el = stageEl(active);
    function on() { if (stage[active] === el && wheelOn) { el.offsetWidth; el.classList.add("on"); } }
    if ((el.tagName !== "IMG" && el.tagName !== "VIDEO") || ready(el)) on(); else onReady(el, on);
    peek.classList.toggle("can-open", !!galleryOf(rows[active]) || isHidden(rows[active]));
  }

  function setActive(i, fromUser) {
    active = Math.max(0, Math.min(rows.length - 1, i));
    rows.forEach(function (li, k) {
      var d = Math.abs(k - active);
      li.classList.toggle("active", wheelOn && k === active);
      li.style.opacity = wheelOn ? (d === 0 ? 1 : Math.max(0.14, 0.5 - (d - 1) * 0.12)) : "";
      li.style.transform = wheelOn ? "translateX(" + d * d * 2.5 + "px)" : "";
    });
    list.style.setProperty("--i", wheelOn ? active : 0);
    count.textContent = pad(active + 1) + " / " + pad(rows.length);
    if (wheelOn) showStage();
    if (fromUser && isOpen()) { if (galleryOf(rows[active])) open(rows[active], false); else close(); }
  }

  /* ---- Gallery panel ---- */
  var projects = null;
  function loadProjects() {
    if (!projects) projects = fetch("/api/projects").then(function (r) { return r.json(); }).then(function (d) { return Array.isArray(d.projects) ? d.projects : []; }).catch(function () { return []; });
    return projects;
  }
  function media(item, alt) {
    var el;
    if (item.type === "video") { el = document.createElement("video"); el.muted = true; el.loop = true; el.autoplay = true; el.playsInline = true; el.src = item.url; }
    else { el = new Image(); el.src = item.url; el.alt = alt; el.loading = "lazy"; }
    return el;
  }
  /* More images from the project editor (/api/projects): anything after the hero goes below the first image */
  function addExtras(li) {
    var key = li.dataset.cms; if (!key) return;
    loadProjects().then(function (all) {
      if (last !== li || !isOpen()) return;
      var p = all.filter(function (x) { return (x.id + " " + (x.title || "") + " " + (x.client || "")).toLowerCase().indexOf(key) > -1; })[0];
      if (!p) return;
      var items = (p.media || []).slice(1);
      (p.gallery || []).forEach(function (row) { (row.items || []).forEach(function (it) { if (it) items.push(it); }); });
      items.forEach(function (it) { if (it && it.url) box.appendChild(media(it, li.dataset.title)); });
    });
  }
  function open(li, animate) {
    title.textContent = li.dataset.title;
    box.innerHTML = "";
    galleryOf(li).split("|").forEach(function (src) { box.appendChild(mediaEl(src, li.dataset.title)); });
    gal.scrollTop = 0;
    if (last) last.classList.remove("current");
    last = li; li.classList.add("current");
    var pk = animate && wheelOn && motion.matches && matchMedia("(min-width: 1100px)").matches ? peek.querySelector("img.on, video.on") : null;
    gal.classList.toggle("instant", !!pk);
    gal.classList.add("open"); gal.setAttribute("aria-hidden", "false");
    if (pk) { var first = box.firstChild; if (ready(first) && (first.naturalWidth || first.videoWidth)) flip(pk, first); else onReady(first, function () { flip(pk, first); }); }
    addExtras(li);
    closeBtn.focus({ preventScroll: true });
  }
  /* The stage picture grows into the first image of the panel */
  function flip(pk, img) {
    var P = pk.getBoundingClientRect(), F = img.getBoundingClientRect();
    if (!P.width || !F.width) return;
    var a = (img.naturalWidth || img.videoWidth) / (img.naturalHeight || img.videoHeight), pa = P.width / P.height, sc, cx = 0, cy = 0, tx, ty;
    if (pk.style.objectFit === "contain") {
      sc = Math.min(P.width / F.width, P.height / F.height);
      tx = P.left + (P.width - F.width * sc) / 2 - F.left; ty = P.top + (P.height - F.height * sc) / 2 - F.top;
    } else {
      if (a >= pa) { sc = P.height / F.height; cx = (F.width - F.height * pa) / 2; } else { sc = P.width / F.width; cy = (F.height - F.width / pa) / 2; }
      tx = P.left - F.left - cx * sc; ty = P.top - F.top - cy * sc;
    }
    pk.style.transition = "none"; pk.classList.remove("on");
    img.style.transition = "none"; img.style.transformOrigin = "0 0";
    img.style.transform = "translate(" + tx + "px," + ty + "px) scale(" + sc + ")";
    img.style.clipPath = "inset(" + cy + "px " + cx + "px)";
    img.getBoundingClientRect();
    requestAnimationFrame(function () { requestAnimationFrame(function () {
      img.style.transition = "transform .7s cubic-bezier(.4,0,.2,1), clip-path .7s cubic-bezier(.4,0,.2,1)";
      img.style.transform = "none"; img.style.clipPath = "inset(0px 0px)";
      pk.style.transition = "";
      setTimeout(function () { img.style.cssText = ""; }, 800);
    }); });
  }
  function close() {
    gal.classList.remove("instant"); gal.classList.remove("open"); gal.setAttribute("aria-hidden", "true");
    [].forEach.call(box.querySelectorAll("video"), function (v) { v.pause(); });
    if (last) { last.classList.remove("current"); last.focus({ preventScroll: true }); }
    if (wheelOn) showStage();
  }

  /* ---- Input ---- */
  function choose(li) {
    var i = rows.indexOf(li);
    if (!wheelOn) { if (isHidden(li)) askPassword(); else if (galleryOf(li)) open(li, false); return; }
    if (i !== active) setActive(i, true);
    else if (isHidden(li)) askPassword();
    else if (galleryOf(li)) open(li, true);
  }
  function bindRow(li) {
    li.addEventListener("click", function () { choose(li); });
    li.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); choose(li); } });
  }
  rows.forEach(bindRow);
  peek.addEventListener("click", function () {
    if (!wheelOn) return;
    if (isHidden(rows[active])) askPassword(); else if (galleryOf(rows[active])) open(rows[active], true);
  });
  closeBtn.addEventListener("click", close);

  /* One swipe or wheel notch moves one project. A trackpad swipe keeps sending events while it
     coasts, so after a step everything is ignored until the events stop, unless the speed
     clearly picks up again (a second, deliberate swipe). */
  var locked = false, lastAbs = 0, lastStep = 0, idle = null;
  window.addEventListener("wheel", function (e) {
    if (!wheelOn || (e.target.closest && e.target.closest(".gal"))) return;
    var abs = Math.abs(e.deltaY), now = Date.now();
    if (abs < 2) return;
    clearTimeout(idle); idle = setTimeout(function () { locked = false; lastAbs = 0; }, 160);
    var fresh = !locked || (now - lastStep > 300 && abs > lastAbs * 1.6 + 8);
    lastAbs = abs;
    if (!fresh) return;
    locked = true; lastStep = now;
    setActive(active + (e.deltaY > 0 ? 1 : -1), true);
  }, { passive: true });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && isOpen()) { close(); return; }
    if (!wheelOn || isOpen() || (e.target.closest && e.target.closest("form"))) return;
    if (e.key === "ArrowDown") { e.preventDefault(); setActive(active + 1, true); }
    if (e.key === "ArrowUp") { e.preventDefault(); setActive(active - 1, true); }
  });
  var touchY = null;
  window.addEventListener("touchstart", function (e) { touchY = wheelOn && !(e.target.closest && e.target.closest(".gal")) ? e.touches[0].clientY : null; }, { passive: true });
  window.addEventListener("touchmove", function (e) {
    if (touchY === null) return;
    var dy = touchY - e.touches[0].clientY;
    if (Math.abs(dy) >= 40) { setActive(active + (dy > 0 ? 1 : -1), true); touchY = e.touches[0].clientY; }
  }, { passive: true });

  function apply() {
    wheelOn = wide.matches;
    root.classList.toggle("wheel-on", wheelOn);
    if (!wheelOn) stage.forEach(function (el) { if (el) el.classList.remove("on"); });
    setActive(active, false);
    fitAll();
  }
  if (wide.addEventListener) wide.addEventListener("change", apply); else wide.addListener(apply);

  /* ---- Locked projects: not in the page at all. They live in /locked/projects.json, behind the portfolio
     password (middleware.js), and are added to the top of the list once this browser has it. ---- */
  var form = document.getElementById("unlock"), pw = document.getElementById("unlockPw"), msg = document.getElementById("unlockMsg");
  var intro = msg ? msg.innerHTML : "";
  function row(p) {
    var li = document.createElement("li");
    li.dataset.title = p.title; li.dataset.gallery = p.gallery; li.tabIndex = 0; li.setAttribute("role", "button");
    li.innerHTML = '<div class="line"><span class="dot" aria-hidden="true"></span><span class="name"></span><span class="desc"></span></div>';
    li.querySelector(".name").textContent = p.title; li.querySelector(".desc").textContent = p.desc || "";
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
    rows.filter(isHidden).forEach(function (li) { li.remove(); });
    var first = list.firstChild;
    list2.forEach(function (p) { if (p && p.title && p.gallery) { var li = row(p); list.insertBefore(li, first); bindRow(li); } });
    // Row positions changed, so the stage starts afresh with the same project still selected
    stage.forEach(function (el) { if (el) el.remove(); }); stage = [];
    rows = [].slice.call(list.children);
    if (form) form.hidden = true;
    setActive(cur ? rows.indexOf(cur) : 0, false); fitAll();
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
        if (projects) { addLocked(projects); setActive(0, false); return; }
        wrong(projects === false ? "That password didn’t work." : "Couldn’t load the projects. Try again.");
      });
  });
  if (pw) pw.addEventListener("input", function () { if (msg.innerHTML !== intro) msg.innerHTML = intro; });
  // Signed in already (this browser entered the password before)? Then show them straight away.
  loadLocked().then(function (projects) { if (projects) addLocked(projects); else if (form) form.hidden = false; });

  apply();
})();
