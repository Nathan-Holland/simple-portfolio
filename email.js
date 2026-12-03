/* Email links copy the address instead of opening a mail app; the label changes for a second. */
(function () {
  document.querySelectorAll("a[data-copy-email]").forEach(function (a) {
    var email = a.getAttribute("href").replace(/^mailto:/, ""), label = a.textContent, timer = null;
    function done() {
      a.style.display = "inline-block"; a.style.minWidth = a.offsetWidth + "px";
      a.textContent = "Email copied";
      clearTimeout(timer);
      timer = setTimeout(function () { a.textContent = label; a.style.minWidth = ""; a.style.display = ""; }, 1200);
    }
    function legacy() {
      var t = document.createElement("textarea"); t.value = email; t.style.position = "fixed"; t.style.opacity = "0";
      document.body.appendChild(t); t.select();
      try { document.execCommand("copy"); done(); } catch (e) { location.href = "mailto:" + email; }
      t.remove();
    }
    a.addEventListener("click", function (e) {
      e.preventDefault();
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(email).then(done, legacy);
      else legacy();
    });
  });
})();
