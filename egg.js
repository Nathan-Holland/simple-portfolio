/* Easter egg: hold the pointer on the "Work" heading for two seconds (or long-press it on a phone) and the
   counter turns into a link to the hidden playground. */
(function () {
  var label = document.getElementById("wk"), count = document.getElementById("count");
  if (!label || !count) return;
  var timer, shown = false;
  function reveal() {
    if (shown) return; shown = true;
    var a = document.createElement("a");
    a.className = "egg"; a.href = "/playground.html"; a.textContent = "12 / 11";
    a.setAttribute("aria-label", "Playground");
    count.after(a); label.classList.add("egg-on");
  }
  function start(ms) { clearTimeout(timer); timer = setTimeout(reveal, ms); }
  function stop() { clearTimeout(timer); }
  label.addEventListener("mouseenter", function () { start(2000); });
  label.addEventListener("mouseleave", stop);
  label.addEventListener("touchstart", function () { start(700); }, { passive: true });
  ["touchend", "touchcancel", "touchmove"].forEach(function (t) { label.addEventListener(t, stop, { passive: true }); });
  label.addEventListener("contextmenu", function (e) { if (timer) e.preventDefault(); });
})();
