/* Fades the page out before following an internal link, so moving between pages isn't an instant cut. */
(function () {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  addEventListener("pageshow", function (e) { if (e.persisted) document.documentElement.classList.remove("leaving"); });
  document.addEventListener("click", function (e) {
    if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var a = e.target.closest && e.target.closest("a[href]");
    if (!a || a.target || a.hasAttribute("download") || a.hasAttribute("data-copy-email")) return;
    var u = new URL(a.href, location.href);
    if (u.origin !== location.origin || (u.pathname === location.pathname && u.search === location.search)) return;
    e.preventDefault();
    document.documentElement.classList.add("leaving");
    setTimeout(function () { location.href = u.href; }, 200);
  });
})();
