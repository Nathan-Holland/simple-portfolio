// Password page. The password is never checked here: it's POSTed to /api/login, the only
// place the real value lives, which sets an HttpOnly cookie that middleware.js checks.
(function () {
  var params = new URLSearchParams(window.location.search);
  // ?area=private when the page asked for is one of Nate's private pages (see middleware.js)
  var AREA = params.get("area") === "private" ? "private" : "portfolio";
  var form = document.getElementById("gateForm");
  var input = document.getElementById("gatePassword");
  var msg = document.getElementById("gateMsg");

  if (AREA === "private") {
    document.getElementById("gateLabel").textContent = "Private";
    document.getElementById("gateIntro").textContent = "This part of the site is private.";
    input.placeholder = "Private password";
  } else {
    // The work page is what sent people here, so Work stays highlighted in the nav
    document.getElementById("navWork").setAttribute("aria-current", "page");
  }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    if (form.classList.contains("checking") || !input.value) return;
    check();
  });
  input.addEventListener("input", function () { msg.textContent = ""; });

  async function check() {
    form.classList.add("checking");
    input.disabled = true;
    msg.textContent = "";
    try {
      var res = await fetch("/api/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ password: input.value, realm: AREA }),
      });
      if (res.ok) return succeed();
      if (res.status === 503) return fail(AREA === "private" ? "The private password isn’t set up yet." : "The password isn’t set up yet.");
      return fail("That password didn’t work.");
    } catch (err) {
      return fail("Couldn’t check the password. Try again.");
    }
  }

  function succeed() {
    form.classList.remove("checking");
    form.classList.add("ok");
    msg.textContent = "Opening…";
    // Only ever return to a page on this site (never another domain)
    var raw = params.get("next") || (AREA === "private" ? "/home" : "/work.html");
    var next = raw.charAt(0) === "/" && raw.slice(0, 2) !== "//" && raw.slice(0, 2) !== "/\\" ? raw : "/";
    setTimeout(function () { window.location.href = next; }, 250);
  }

  function fail(text) {
    form.classList.remove("checking");
    input.disabled = false;
    input.value = "";
    msg.textContent = text;
    form.classList.remove("shake"); void form.offsetWidth; form.classList.add("shake");
    input.focus();
  }
})();
