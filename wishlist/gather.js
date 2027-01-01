// The app's calendar and rolling total. Saving plans follow the iPhone app: equal whole-euro
// payments in each month before the item is ready (three months from the day it was added,
// unless another length was chosen).
window.Gather = (() => {
  const addMonths = (d, n) => {
    const out = new Date(d.getFullYear(), d.getMonth() + n, 1);
    out.setDate(Math.min(d.getDate(), new Date(out.getFullYear(), out.getMonth() + 1, 0).getDate()));
    return out;
  };
  const index = (d) => d.getFullYear() * 12 + d.getMonth();
  const planOf = (i) => {
    const date = i.plan?.date ? new Date(i.plan.date) : addMonths(i.added ? new Date(i.added) : new Date(), 3);
    return { months: Math.max(1, i.plan?.months || 3), date };
  };
  const short = (d) => d.toLocaleDateString("en-IE", { day: "numeric", month: "short" });
  const long = (d) => `${d.toLocaleDateString("en-IE", { weekday: "long" })}, ${short(d)}`;

  // What can be bought comes only from `covered`, the logged savings; a plan's date passing is
  // not enough. Affordable items show from this month on, then that month's payments, then
  // anything whose plan has run out without the money.
  function rows(items, month, covered, money) {
    const ready = [], paying = [], owing = [];
    const now = index(new Date()), shown = index(month);
    for (const item of items.filter((i) => !i.bought)) {
      const plan = planOf(item), left = index(plan.date) - shown, share = covered.get(item.id) || 0;
      const price = Number(item.price) || 0;
      if (share >= 1) {
        if (shown >= now) ready.push({ item, ready: true, share: 1, note: "Your savings cover this" });
      } else if (left >= 1 && left <= plan.months && price > 0) {
        const day = addMonths(plan.date, -left);
        paying.push({ item, day, share, note: long(day), payment: Math.ceil(price / plan.months) });
      } else if (left <= 0 && shown >= now) {
        owing.push({ item, share, note: price ? `${money(Math.ceil(price * (1 - share)))} still to save` : "No price yet" });
      }
    }
    return [...ready, ...paying.sort((a, b) => a.day - b.day), ...owing];
  }

  const svg = (d, cls = "") => `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
  const TICK = '<path d="m5 12.5 4.5 4.5L19 7.5"/>';

  function calendar({ head, body, items, canEdit, covered, money, esc, image, open, buy }) {
    let month = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
    let segment = "Upcoming";

    const thumb = (i) => `<span class="thumb">${i.image ? `<img src="${esc(image(i.image))}" alt="" onerror="this.remove()">` : esc((i.brand || "Item").slice(0, 6))}</span>`;
    const ring = (r) => {
      const circle = (extra = "") => `<circle cx="22" cy="22" r="19.5" pathLength="100" ${extra}/>`;
      const full = !!r.ready, percent = Math.floor(r.share * 100);
      const art = `<svg viewBox="0 0 44 44">${circle()}${circle(`style="stroke-dashoffset:${100 - 100 * r.share}"`)}</svg>`;
      return full
        ? `<button type="button" class="ring" data-buy="${esc(r.item.id)}" ${canEdit() ? "" : "disabled"} aria-label="Ready to buy. Mark ${esc(r.item.name)} as bought">${art}${svg(TICK, "tick")}</button>`
        : `<span class="ring" aria-label="${percent} percent saved">${art}<span><b>${percent}</b><em>%</em></span></span>`;
    };
    const row = (r) => `<div class="plan-row"><button type="button" class="plan-open" data-open="${esc(r.item.id)}">${thumb(r.item)}
        <span><strong>${esc(r.item.name)}</strong><small>${r.payment ? `${money(r.payment)} · ` : ""}${r.note}</small></span></button>${ring(r)}</div>`;

    function draw(melt) {
      const all = items(), name = month.toLocaleDateString("en-GB", { month: "long" });
      const first = new Date(month.getFullYear(), month.getMonth(), 1 - ((month.getDay() + 6) % 7));
      const today = new Date().toDateString();
      const paid = covered();
      let days = "";
      for (let n = 0; n < 42; n++) {
        const d = new Date(first.getFullYear(), first.getMonth(), first.getDate() + n);
        const out = d.getMonth() !== month.getMonth();
        // A thumbnail means the money is there now, so it goes on today.
        const due = out || d.toDateString() !== today ? [] : all.filter((i) => !i.bought && paid.get(i.id) >= 1);
        days += `<div class="cal-day${out ? " out" : ""}${d.toDateString() === today ? " today" : ""}"><span class="num">${d.getDate()}</span>${due.length
          ? `<div class="due">${due.slice(0, 3).map((i) => `<button type="button" data-open="${esc(i.id)}" title="${esc(i.name)}" aria-label="${esc(i.name)}, you can buy this">${thumb(i)}</button>`).join("")}${due.length > 3 ? `<em>+${due.length - 3}</em>` : ""}</div>`
          : ""}</div>`;
      }
      head.innerHTML = `<div class="cal-title"><h1>${name} <span>${month.getFullYear()}</span></h1>
        <div class="cal-nav"><button type="button" data-step="-1" aria-label="Previous month">${svg('<path d="m15 5-7 7 7 7"/>')}</button><button type="button" data-step="1" aria-label="Next month">${svg('<path d="m9 5 7 7-7 7"/>')}</button></div></div>
        <div class="cal-grid${melt ? " melt" : ""}">${["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => `<div class="cal-dow">${d}</div>`).join("")}${days}</div>`;

      let list;
      if (segment === "Bought") {
        list = all.filter((i) => i.bought).map((i) => `<div class="plan-row"><button type="button" class="plan-open" data-open="${esc(i.id)}">${thumb(i)}<span><strong>${esc(i.name)}</strong></span></button><span class="plan-price">${money(i.price)}</span></div>`).join("")
          || `<p class="note">Nothing bought yet.</p>`;
      } else {
        const ready = segment === "Affordable";
        list = rows(all, month, paid, money).filter((r) => !!r.ready === ready).map(row).join("")
          || `<p class="note">${ready ? "Nothing affordable yet" : "Nothing to save for"} in ${name}.</p>`;
      }
      const total = rows(all, month, paid, money).reduce((sum, r) => sum + (r.payment || 0), 0);
      body.innerHTML = `<div class="agenda-head"><p>To put aside in ${name}</p><strong>${money(total)}</strong></div><div class="seg3">${["Upcoming", "Affordable", "Bought"].map((s) => `<button type="button" aria-pressed="${s === segment}" data-seg="${s}">${s}</button>`).join("")}</div>
        <div class="rows${melt ? " melt" : ""}">${list}</div>`;
    }

    const turn = (n) => { month = addMonths(month, n); draw(true); };
    const click = (e) => {
      const t = e.target.closest("[data-step],[data-seg],[data-open],[data-buy]");
      if (!t) return;
      if (t.dataset.step) turn(Number(t.dataset.step));
      else if (t.dataset.seg) { segment = t.dataset.seg; draw(true); }
      else if (t.dataset.buy) buy(t.dataset.buy);
      else open(t.dataset.open);
    };
    head.addEventListener("click", click);
    body.addEventListener("click", click);
    let from = null;
    head.addEventListener("pointerdown", (e) => (from = e.clientX));
    head.addEventListener("pointerup", (e) => {
      if (from !== null && Math.abs(e.clientX - from) > 60) turn(e.clientX < from ? 1 : -1);
      from = null;
    });
    return { draw };
  }

  // Digits that roll from the last figure shown to the new one.
  let last = "";
  function roll(el, text) {
    const old = [...last].reverse(), now = [...text];
    el.setAttribute("aria-label", text);
    el.innerHTML = `<span class="roll" aria-hidden="true">${now.map((c, n) => {
      if (!/\d/.test(c)) return `<span>${c}</span>`;
      const was = old[now.length - 1 - n];
      return `<span><i data-to="${c}" style="translate:0 -${/\d/.test(was) ? was : 0}em">${[0,1,2,3,4,5,6,7,8,9].map((d) => `<b>${d}</b>`).join("")}</i></span>`;
    }).join("")}</span>`;
    last = text;
    void el.offsetWidth;
    el.querySelectorAll("i").forEach((i) => (i.style.translate = `0 -${i.dataset.to}em`));
  }

  return { calendar, planOf, addMonths, roll, forget: () => (last = "") };
})();
