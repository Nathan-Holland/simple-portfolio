/* Christmas snow. Runs only until the end of 26 Dec 2026 and switches itself off from 27 Dec (browser's local date).
   Delete this file and its <script> tags after that.
   Every flake is a six-armed crystal, in three depths: small and sharp far away, mid-size, and a few big blurred
   ones close to the screen. A slow wind swells and fades. */
(function () {
  var now = new Date();
  if (now >= new Date(2026, 11, 27) || now < new Date(2026, 11, 20)) return;
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  var c = document.createElement("canvas"), x = c.getContext("2d");
  c.setAttribute("aria-hidden", "true");
  c.style.cssText = "position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:100";
  document.body.appendChild(c);
  var dark = matchMedia("(prefers-color-scheme: dark)"), W, H, dpr, flakes = [], sprites = {}, t = 0;

  // Pre-render a soft round flake once per (size, colour) so drawing is a cheap drawImage
  function sprite(r, soft, crystal, col) {
    var key = [r, soft, crystal, col].join("|");
    if (sprites[key]) return sprites[key];
    var pad = Math.ceil(r * 2 + soft * 2 + 2), s = pad * 2, cv = document.createElement("canvas"), g = cv.getContext("2d");
    cv.width = cv.height = s * 2; g.scale(2, 2); g.translate(pad, pad);
    if (crystal) {
      g.strokeStyle = "rgba(" + col + ",.9)"; g.lineWidth = Math.max(0.8, r * 0.12); g.lineCap = "round";
      if (soft) g.filter = "blur(" + soft * 0.5 + "px)";
      for (var i = 0; i < 6; i++) {
        g.save(); g.rotate(i * Math.PI / 3);
        g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -r);
        g.moveTo(0, -r * 0.55); g.lineTo(-r * 0.28, -r * 0.8); g.moveTo(0, -r * 0.55); g.lineTo(r * 0.28, -r * 0.8);
        g.stroke(); g.restore();
      }
    } else {
      var gr = g.createRadialGradient(0, 0, 0, 0, 0, r + soft);
      gr.addColorStop(0, "rgba(" + col + ",1)"); gr.addColorStop(Math.max(0, r / (r + soft) - 0.05), "rgba(" + col + ",.9)"); gr.addColorStop(1, "rgba(" + col + ",0)");
      g.fillStyle = gr; g.beginPath(); g.arc(0, 0, r + soft, 0, 6.283); g.fill();
    }
    return (sprites[key] = { cv: cv, half: pad });
  }

  function make(anywhere) {
    var z = Math.random(), layer = z < 0.62 ? 0 : z < 0.93 ? 1 : 2, f;
    if (layer === 0) f = { r: 3 + Math.random() * 1.8, soft: 0, v: 0.45 + Math.random() * 0.35, a: 0.55 + Math.random() * 0.3, sway: 0.25 };
    else if (layer === 1) f = { r: 6 + Math.random() * 3.5, soft: 0.6, v: 0.9 + Math.random() * 0.5, a: 0.6 + Math.random() * 0.3, sway: 0.5 };
    else f = { r: 14 + Math.random() * 10, soft: 5 + Math.random() * 4, v: 1.7 + Math.random() * 0.9, a: 0.3 + Math.random() * 0.25, sway: 0.9 };
    f.crystal = true; f.layer = layer; f.x = Math.random() * W; f.y = anywhere ? Math.random() * H : -30; f.d = Math.random() * 6.28; f.s = 0.4 + Math.random() * 0.8;
    f.rot = Math.random() * 6.28; f.vr = (Math.random() - 0.5) * (layer === 2 ? 0.012 : 0.025); f.vx = 0;
    return f;
  }
  function size() {
    dpr = Math.min(devicePixelRatio || 1, 2); W = innerWidth; H = innerHeight;
    c.width = W * dpr; c.height = H * dpr; x.setTransform(dpr, 0, 0, dpr, 0, 0);
    var n = Math.round(Math.min(120, Math.max(50, W * H / 14000)));
    if (!flakes.length) restore();
    while (flakes.length < n) flakes.push(make(true));
    flakes.length = n;
  }

  // Carry the snowfall across page loads so moving between pages doesn't reset it
  var KEY = "snow-state";
  function restore() {
    try {
      var o = JSON.parse(sessionStorage.getItem(KEY) || "null");
      if (!o || Date.now() - o.at > 6000) return;
      t = o.t; flakes = o.f.map(function (f) { f.x *= W; f.y *= H; return f; });
    } catch (e) {}
  }
  addEventListener("pagehide", function () {
    try {
      sessionStorage.setItem(KEY, JSON.stringify({ at: Date.now(), t: t, f: flakes.map(function (f) {
        return { r: f.r, soft: f.soft, v: f.v, a: f.a, sway: f.sway, layer: f.layer, d: f.d, s: f.s, rot: f.rot, vr: f.vr, vx: f.vx, crystal: true, x: f.x / W, y: f.y / H };
      }) }));
    } catch (e) {}
  });
  var raf;
  function tick() {
    t += 0.008; x.clearRect(0, 0, W, H);
    var col = dark.matches ? "255,255,255" : "105,125,160";
    var wind = Math.sin(t * 0.9) * 0.55 + Math.sin(t * 0.37 + 1.3) * 0.45; // slow gusts, -1..1
    for (var i = 0; i < flakes.length; i++) {
      var f = flakes[i], depth = 0.5 + f.layer * 0.5;
      f.vx += (wind * 0.5 * depth - f.vx) * 0.02;            // ease toward the current wind
      f.x += f.vx + Math.sin(t * 3 * f.s + f.d) * f.sway * 0.45;
      f.y += f.v * (0.85 + wind * 0.15);
      f.rot += f.vr;
      if (f.y > H + 40) { var n = make(false); f.x = n.x; f.y = n.y; f.r = n.r; f.soft = n.soft; f.v = n.v; f.a = n.a; f.crystal = true; f.layer = n.layer; f.sway = n.sway; f.vx = 0; }
      if (f.x > W + 40) f.x = -40; else if (f.x < -40) f.x = W + 40;
      var sp = sprite(f.r, f.soft, !!f.crystal, col), s = sp.half * 2;
      x.globalAlpha = f.a;
      if (f.crystal) { x.save(); x.translate(f.x, f.y); x.rotate(f.rot); x.drawImage(sp.cv, -sp.half, -sp.half, s, s); x.restore(); }
      else x.drawImage(sp.cv, f.x - sp.half, f.y - sp.half, s, s);
    }
    x.globalAlpha = 1;
    raf = requestAnimationFrame(tick);
  }
  document.addEventListener("visibilitychange", function () { if (document.hidden) cancelAnimationFrame(raf); else raf = requestAnimationFrame(tick); });
  addEventListener("resize", size);
  size(); raf = requestAnimationFrame(tick);
})();
