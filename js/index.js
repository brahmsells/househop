/* Home page: collections, live counts, newest homes and area tiles from data/summary.json */
(async function () {
  let s;
  try { s = await getJSON("/data/summary.json"); } catch { s = null; }
  const ok = s && fresh(s) && s.count;
  cityGuide($("#sides"), $("#towns"));
  if (!(s && s.hasDrops)) { $('[data-hop="price-drops"]')?.remove(); $("#tab-drops")?.remove(); }
  if (s?.hopCounts) $$("[data-count]").forEach(el => { const n = s.hopCounts[el.dataset.count]; if (n != null) el.textContent = `See ${n.toLocaleString("en-CA")} ${n === 1 ? "home" : "homes"} →`; });
  if (!ok) {
    $("#newest").innerHTML = `<p class="empty">Homes are on their way. Listings from REALTOR.ca are being connected, so check back soon.</p>`;
    $(".pulse")?.setAttribute("hidden", "");
    $(".window-card")?.setAttribute("hidden", "");
    $(".night .nums")?.setAttribute("hidden", "");
    $("#trend").closest(".wrap").querySelector(".head-row").setAttribute("hidden", "");
    $("#trend").setAttribute("hidden", "");
    return;
  }
  countUp($("#s-count"), s.count);
  countUp($("#w-count"), s.count);
  countUp($("#h-count"), s.count);
  countUp($("#s-new"), s.newWeek);
  countUp($("#s-median"), s.median, n => moneyShort(Math.max(n, 1000)));
  countUp($("#s-areas"), s.areas.length);
  remember(s.newest);
  // Returning visitors: homes they viewed or saved that are still for sale (kept in their own browser)
  getJSON("/data/index.json").then(d => {
    const live = new Map(d.homes.map(h => [h.i, h]));
    const ids = [...new Set([...savedIds(), ...store.get("hhViewed", []).map(x => x.i)])];
    const back = ids.map(i => live.get(i)).filter(Boolean).slice(0, 10);
    if (back.length >= 2) { remember(back); $("#resume-rail").innerHTML = back.map(card).join(""); $("#resume").hidden = false; }
  }).catch(() => {});
  $("#newest").innerHTML = s.newest.map(card).join("");
  countUp($("#n-median"), s.median, n => moneyShort(Math.max(n, 1000)));
  countUp($("#n-new"), s.newWeek);
  if (s.dom != null) countUp($("#n-dom"), s.dom); else $("#n-dom").parentElement.remove();
  $("#trend").innerHTML = [...s.areas].sort((a, b) => b.newWeek - a.newWeek || b.count - a.count).slice(0, 12).map(a =>
    `<a data-reveal href="/area/${esc(a.slug)}/"><b>${esc(a.name)}</b><span>${a.count} homes · median ${moneyShort(a.median)}</span>${a.newWeek ? `<i>${a.newWeek} new this week</i>` : ""}</a>`).join("");
  $$("[data-rail]").forEach(b => b.addEventListener("click", () => $("#newest").scrollBy({ left: +b.dataset.rail * $("#newest").clientWidth * .8, behavior: "smooth" })));
  reveal();
})();

/* The hunt: a premium reveal. Two cream panels slide in from the sides, carrying the logo,
   then part to uncover the live homes. Close with ×, Esc or the back button.
   With reduced motion the homes simply fade in. Links still go to /search.html without JS. */
(function () {
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let box, data, last, filter = "", opening = false;
  const CHIPS = [["", "All homes"], ...HOPS.filter(h => !h.needsDrops).map(h => [h.key, h.name])];
  const homes = () => data || (data = getJSON("/data/index.json").then(d => [...d.homes].sort((a, b) => (b.d || "").localeCompare(a.d || ""))));
  function build() {
    box = document.createElement("div");
    box.className = "hunt"; box.hidden = true;
    box.setAttribute("role", "dialog"); box.setAttribute("aria-modal", "true"); box.setAttribute("aria-labelledby", "hunt-t");
    box.innerHTML = `<div class="hunt-panels" aria-hidden="true"><i class="l"></i><i class="r"></i><div class="hunt-mark">${LOGO_MARK()}</div></div>
      <div class="hunt-sheet">
        <div class="hunt-head wrap"><div><span class="eyebrow">Live · updated hourly</span><h2 id="hunt-t">Homes for sale across Greater Edmonton</h2></div>
          <button class="hunt-x" type="button" aria-label="Close and go back"><span aria-hidden="true"></span></button></div>
        <div class="wrap"><div class="hunt-chips" role="group" aria-label="Collections">${CHIPS.map(([k, n]) => `<button class="chip" type="button" data-hunt-k="${k}" aria-pressed="${k === ""}">${esc(n)}</button>`).join("")}</div>
          <div class="hunt-grid" aria-live="polite"></div>
          <div class="hunt-foot"><a class="btn" href="/search.html" data-more>See every home, with filters and the map</a><a class="btn ghost" href="#tell" data-tell>Get these by email</a></div>
          <p class="hunt-fine">Listings from REALTOR.ca, shown under CREA's rules. Monthly figures are estimates added by Home Sweet YEG.</p></div>
      </div>`;
    document.body.append(box);
    box.querySelector(".hunt-x").addEventListener("click", () => close());
    box.addEventListener("click", e => {
      const c = e.target.closest("[data-hunt-k]");
      if (c) { filter = c.dataset.huntK; $$("[data-hunt-k]", box).forEach(b => b.setAttribute("aria-pressed", b === c)); fill(); if (typeof stat === "function") stat("hunt/chip/" + (filter || "all")); }
      if (e.target.closest("[data-tell]")) { close(true); }
      const more = e.target.closest("[data-more]");
      if (more) more.href = "/search.html" + (filter ? "?hop=" + filter : "");
    });
    box.addEventListener("keydown", e => {
      if (e.key === "Escape") { e.preventDefault(); close(); }
      if (e.key === "Tab") { const f = $$("button, a[href], input", box).filter(x => x.offsetParent); const a = f[0], z = f[f.length - 1];
        if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); } }
    });
  }
  async function fill() {
    const g = $(".hunt-grid", box);
    g.innerHTML = Array.from({ length: 8 }, () => `<div class="card ghost-card" aria-hidden="true"><div class="ph"></div><div class="body"><i></i><i></i><i></i></div></div>`).join("");
    let list;
    try { list = await homes(); } catch { g.innerHTML = `<p class="empty">Homes are loading slowly. <a href="/search.html">Open the full search</a>.</p>`; return; }
    const hop = HOPS.find(h => h.key === filter), pick = (hop ? list.filter(hop.test) : list).slice(0, 24);
    remember(pick);
    const TITLE = { "under-350k": "homes under $350K", "new-this-week": "homes new this week", "price-drops": "homes with a price drop", "big-yards": "homes with a big yard",
      suites: "homes with a suite", walkouts: "homes with a walkout", "new-builds": "new builds", "first-home": "first-home ready homes" };
    const n = (hop ? list.filter(hop.test).length : list.length).toLocaleString("en-CA");
    $("#hunt-t", box).textContent = `${n} ${hop ? TITLE[hop.key] || hop.name.toLowerCase() : "homes for sale across Greater Edmonton"}`;
    g.innerHTML = pick.map(card).join("");
    $$(".card", g).forEach((c, i) => c.style.setProperty("--ci", Math.min(i, 11)));
  }
  function open(from) {
    if (opening) return; opening = true; last = from || document.activeElement;
    if (!box) build();
    box.hidden = false; document.documentElement.classList.add("hunt-on");
    fill();
    if (location.hash !== "#hunt") history.pushState({ hunt: 1 }, "", "#hunt");
    requestAnimationFrame(() => {
      box.classList.add(calm ? "shown" : "closing");
      if (calm) { done(); return; }
      setTimeout(() => { box.classList.add("shown"); box.classList.remove("closing"); box.classList.add("parting"); }, 520);
      setTimeout(done, 1350);
    });
    function done() { opening = false; box.classList.remove("parting"); $(".hunt-x", box).focus({ preventScroll: true }); }
    if (typeof stat === "function") stat("hunt/open");
  }
  function close(toTell) {
    if (!box || box.hidden) return;
    box.classList.add("leaving");
    setTimeout(() => {
      box.hidden = true; box.className = "hunt"; document.documentElement.classList.remove("hunt-on");
      if (location.hash === "#hunt") history.replaceState(null, "", location.pathname + location.search);
      if (toTell) { $("#tell")?.scrollIntoView({ behavior: calm ? "auto" : "smooth" }); setTimeout(() => $("#cta-what")?.focus({ preventScroll: true }), 500); }
      else last?.focus?.({ preventScroll: true });
    }, calm ? 0 : 340);
  }
  document.addEventListener("click", e => {
    const a = e.target.closest("[data-hunt]");
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
    e.preventDefault(); e.stopImmediatePropagation(); open(a);
  }, true);
  addEventListener("popstate", () => { if (box && !box.hidden && location.hash !== "#hunt") close(); });
  if (location.hash === "#hunt") setTimeout(() => open(), 300);
  // Warm the listings up when someone heads for the button
  document.addEventListener("pointerover", e => { if (e.target.closest?.("[data-hunt]")) homes(); }, { passive: true });
})();
