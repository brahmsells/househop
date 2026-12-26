/* Search page: filters (all kept in the address bar), plain-words search, hop collections,
   map and list, saved searches and alerts. Reads data/index.json. */
(async function () {
  const form = $("#filters"), F = form.elements;
  const PAGE = 30;
  let all = [], shown = [], limit = PAGE, map, layer, hasDrops = false, areaNames = [];
  const pins = new Map();
  let litPin = null;
  const light = id => {
    if (litPin) { litPin.setStyle({ radius: 6, weight: 2 }); litPin = null; }
    const m = id && pins.get(id); if (!m) return;
    m.setStyle({ radius: 11, weight: 4 }); m.bringToFront(); litPin = m;
  };
  document.addEventListener("pointerover", e => { const c = e.target.closest("#results .card"); if (c) light(c.dataset.id); });
  document.addEventListener("pointerout", e => { const c = e.target.closest("#results .card"); if (c && !c.contains(e.relatedTarget)) light(null); });
  const state = { hop: "", city: "", area: "", side: "", poly: null };

  // Price choices
  const prices = [100, 150, 200, 250, 300, 350, 400, 450, 500, 550, 600, 650, 700, 800, 900, 1000, 1250, 1500, 2000, 3000].map(k => k * 1000);
  for (const n of ["min", "max"]) prices.forEach(p => F[n].add(new Option(moneyShort(p), p)));

  let data;
  try { data = await getJSON("/data/index.json"); } catch { data = null; }
  if (!data || !fresh(data) || !data.count) {
    $("#count").textContent = "Listings are being refreshed. Please check back in a few minutes.";
    return;
  }
  all = data.homes; hasDrops = !!data.drops; remember(all);
  areaNames = [...new Set(all.filter(h => h.c === "Edmonton" && h.n).map(h => h.n))];

  // Area menu: towns, then Edmonton neighbourhoods with 3+ homes
  const count = {}; all.forEach(h => { count["c:" + h.c] = (count["c:" + h.c] || 0) + 1; if (h.c === "Edmonton" && h.n) count["a:" + h.n] = (count["a:" + h.n] || 0) + 1; });
  const towns = CITIES.filter(c => count["c:" + c]);
  const gT = document.createElement("optgroup"); gT.label = "Cities and towns";
  towns.forEach(c => gT.append(new Option(`${c} (${count["c:" + c]})`, "c:" + c)));
  const gA = document.createElement("optgroup"); gA.label = "Edmonton neighbourhoods";
  areaNames.filter(a => count["a:" + a] >= 3).sort().forEach(a => gA.append(new Option(`${a} (${count["a:" + a]})`, "a:" + a)));
  F.place.append(gT, gA);

  $("#hops").innerHTML = HOPS.filter(h => (!h.needsDrops || hasDrops) && (!h.needsOpen || all.some(x => x.oh))).map(h => `<li><button class="chip" type="button" data-hop="${h.key}" aria-pressed="false">${esc(h.name)}</button></li>`).join("");
  if (!hasDrops) F.sort.querySelector("[value=drop]").remove();

  /* Read filters from the address bar */
  function fromURL() {
    const q = new URLSearchParams(location.search);
    form.reset();
    ["min", "max", "beds", "kind", "sort", "baths", "size", "fee", "built", "days", "q", "work", "wkm", "school"].forEach(k => { if (q.get(k) != null && F[k]) setVal(F[k], q.get(k)); });
    state.poly = null; try { const pp = q.get("poly"); if (pp) { const pts = pp.split("~").map(x => x.split("_").map(Number)); if (pts.length >= 3 && pts.every(p => p.length === 2 && p.every(isFinite))) state.poly = pts; } } catch {}
    $$("[name=fl]", form).forEach(c => c.checked = (q.get("fl") || "").includes(c.value));
    state.city = q.get("city") || ""; state.area = q.get("area") || ""; state.hop = q.get("hop") || ""; state.side = SIDE_NAMES[q.get("side")] ? q.get("side") : "";
    if (q.get("say")) { $("#say").value = q.get("say"); applyWords(q.get("say"), false); }
    syncPlace();
    if (q.get("map") === "1") setMap(true);
  }
  function setVal(sel, v) {
    if (sel.tagName === "SELECT" && ![...sel.options].some(o => o.value === v)) sel.add(new Option(/^\d+$/.test(v) && +v >= 1000 ? moneyShort(+v) : v, v));
    sel.value = v;
  }
  function syncPlace() {
    const v = state.area ? "a:" + state.area : state.city ? "c:" + state.city : "";
    if (v && ![...F.place.options].some(o => o.value === v)) F.place.add(new Option(state.area || state.city, v));
    F.place.value = v;
  }
  function toURL() {
    const q = new URLSearchParams();
    if (state.area) { q.set("area", state.area); q.set("city", "Edmonton"); } else if (state.city) q.set("city", state.city);
    ["min", "max", "beds", "kind", "baths", "size", "fee", "built", "days", "q", "work", "school"].forEach(k => { if (F[k].value) q.set(k, F[k].value); });
    if (F.work.value && F.wkm.value !== "10") q.set("wkm", F.wkm.value);
    if (state.poly) q.set("poly", state.poly.map(p => p.map(v => v.toFixed(4)).join("_")).join("~"));
    if (F.sort.value !== "new") q.set("sort", F.sort.value);
    const fl = $$("[name=fl]:checked", form).map(c => c.value).join(""); if (fl) q.set("fl", fl);
    if (state.hop) q.set("hop", state.hop);
    if (state.side) q.set("side", state.side);
    if ($("#split").classList.contains("map-on")) q.set("map", "1");
    history.replaceState(null, "", "?" + q.toString());
    return q;
  }
  const current = () => ({
    city: state.city, area: state.area, min: +F.min.value || 0, max: +F.max.value || 0, beds: +F.beds.value || 0, kind: F.kind.value,
    baths: +F.baths.value || 0, flags: $$("[name=fl]:checked", form).map(c => c.value), hop: state.hop, side: state.side,
    poly: state.poly, work: F.work.value, wkm: +F.wkm.value || 10, school: F.school.value
  });

  /* Plain words → filters, shown as chips that can be removed */
  function applyWords(text, run = true) {
    const w = parseWords(text, areaNames);
    if (w.min) setVal(F.min, String(w.min));
    if (w.max) setVal(F.max, String(w.max));
    if (w.beds) F.beds.value = String(Math.min(w.beds, 5));
    if (w.baths) setVal(F.baths, String(w.baths));
    if (w.kind) F.kind.value = w.kind;
    if (w.area) { state.area = w.area; state.city = "Edmonton"; } else if (w.city) { state.city = w.city; state.area = ""; }
    w.flags.forEach(k => { const c = $(`[name=fl][value=${k}]`, form); if (c) c.checked = true; });
    syncPlace();
    if (run) update(true);
  }
  function chipsUnderstood() {
    const bits = describeFilters(current());
    $("#understood").innerHTML = bits.map(([k, label]) => `<button class="chip" type="button" data-clear="${esc(k)}" aria-label="Remove ${esc(label)}">${esc(label)} <span class="x" aria-hidden="true">×</span></button>`).join("");
    $$("#hops [data-hop]").forEach(b => b.setAttribute("aria-pressed", b.dataset.hop === state.hop));
  }
  $("#results").addEventListener("click", e => {
    const b = e.target.closest("[data-unclear]"); if (!b) return;
    $(`#understood [data-clear="${CSS.escape(b.dataset.unclear)}"]`)?.click();
  });
  $("#understood").addEventListener("click", e => {
    const b = e.target.closest("[data-clear]"); if (!b) return;
    const k = b.dataset.clear;
    if (k === "min,max") { F.min.value = ""; F.max.value = ""; }
    else if (k.startsWith("flag:")) $(`[name=fl][value=${k.slice(5)}]`, form).checked = false;
    else if (k === "area" || k === "city") { state.area = ""; state.city = ""; syncPlace(); }
    else if (k === "hop") state.hop = "";
    else if (k === "side") state.side = "";
    else if (k === "poly") { state.poly = null; drawPoly(); }
    else if (k === "work") F.work.value = "";
    else if (k === "school") F.school.value = "";
    else F[k].value = "";
    update(true);
  });

  /* Filter and sort */
  function match(h, f) {
    if (f.side && sideOf(h) !== f.side) return false;
    if (f.poly && !(h.la != null && inPoly(h.la, h.ln, f.poly))) return false;
    if (f.work && WORKPLACES[f.work]) { const w = WORKPLACES[f.work]; if (h.la == null || km(h.la, h.ln, w[1], w[2]) > f.wkm) return false; }
    if (f.school && SCHOOL_KM[f.school] && schoolList) { if (h.la == null || !nearSchool(h, SCHOOL_KM[f.school])) return false; }
    if (f.area && h.n !== f.area) return false;
    if (!f.area && f.city && h.c !== f.city) return false;
    if (f.min && h.p < f.min) return false;
    if (f.max && h.p > f.max) return false;
    if (f.beds && (h.b || 0) < f.beds) return false;
    if (f.baths && (h.ba || 0) < f.baths) return false;
    if (f.kind && h.k !== f.kind) return false;
    if (F.size.value && (h.s || 0) < +F.size.value) return false;
    if (F.fee.value !== "" && (h.f || 0) > +F.fee.value) return false;
    if (F.built.value && (h.y || 0) < +F.built.value) return false;
    if (F.days.value && age(h) > +F.days.value) return false;
    if (f.flags.some(k => !(h.fl || "").includes(k))) return false;
    if (f.hop) { const hop = HOPS.find(x => x.key === f.hop); if (hop && !hop.test(h)) return false; }
    const kw = F.q.value.trim().toLowerCase();
    if (kw && !`${h.a} ${h.n} ${h.c} ${h.t} ${h.m || ""}`.toLowerCase().includes(kw.replace(/^mls[®#:\s]*/i, ""))) return false;
    return true;
  }
  const SORTS = {
    new: (a, b) => (b.d || "").localeCompare(a.d || "") || b.p - a.p,
    low: (a, b) => a.p - b.p, high: (a, b) => b.p - a.p, size: (a, b) => (b.s || 0) - (a.s || 0),
    drop: (a, b) => ((b.w || b.p) - b.p) / b.p - ((a.w || a.p) - a.p) / a.p
  };
  let signalled = false;
  function update(resetLimit) {
    if (resetLimit) limit = PAGE;
    const f = current();
    shown = all.filter(h => match(h, f)).sort(SORTS[F.sort.value] || SORTS.new);
    const q = toURL();
    chipsUnderstood();
    $("#count").innerHTML = `<span class="hh-tag" style="margin:0 8px 0 0;vertical-align:1px">Home Sweet YEG</span>${shown.length.toLocaleString("en-CA")} ${shown.length === 1 ? "home" : "homes"}`;
    const ctaCard = `<div class="inline-cta glass"><div><b>Like what you see? Get the next one first.</b><span style="color:var(--soft)">We send new homes matching this search as they come up.</span></div><a class="btn go" href="#alerts">Email me new matches</a></div>`;
    $("#results").innerHTML = shown.length ? shown.slice(0, limit).map((h, i) => card(h) + (i === 8 ? ctaCard : "")).join("")
      : `<div class="empty"><p><b>No homes match all of that.</b></p><p>Drop one of these to see more:</p><p class="fix">${$$("#understood [data-clear]").map(c => `<button class="chip" type="button" data-unclear="${esc(c.dataset.clear)}">${esc(c.textContent.replace("×", "").trim())} <span class="x" aria-hidden="true">×</span></button>`).join("")}<a class="chip" href="/search.html">Start fresh</a></p></div>`;
    $("#show-more").hidden = shown.length <= limit;
    const sum = describeFilters(f).map(x => x[1]).join(", ") || "Homes in Greater Edmonton";
    $("#alert-sum").textContent = "Search: " + sum;
    $("#alert-search").value = `${sum} · https://homesweetyeg.ca/search.html?${q}`;
    if (map) drawMap();
    if (!signalled && resetLimit) { signalled = true; adSignal("Search", "Home Sweet YEG search"); }
  }

  /* Map: every matching home as a dot (canvas, so thousands stay fast) */
  function ensureMap() {
    if (map || !window.L) return;
    map = L.map("map", { preferCanvas: true, scrollWheelZoom: true, dragging: !L.Browser.mobile, tap: !L.Browser.mobile }).setView([53.5461, -113.4938], 10);
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' }).addTo(map);
    layer = L.layerGroup().addTo(map);
    hookDraw(); setTimeout(drawPoly, 0);
  }
  function drawMap() {
    ensureMap(); if (!map) return;
    layer.clearLayers();
    const pts = shown.filter(h => h.la && h.ln);
    const dot = getComputedStyle(document.documentElement).getPropertyValue("--slab").trim() || "#2B2C2D";
    pins.clear();
    pts.forEach(h => {
      const m = L.circleMarker([h.la, h.ln], { radius: 6, weight: 2, color: "#fff", fillColor: h.w > h.p ? "#46604F" : dot, fillOpacity: 1 });
      pins.set(h.i, m);
      m.on("click", () => { const c = $(`.card[data-id="${CSS.escape(h.i)}"]`); if (c) { $$(".card.lit").forEach(x => x.classList.remove("lit")); c.classList.add("lit"); } });
      m
        .bindPopup(() => `<div class="pop"><a href="/home.html?id=${encodeURIComponent(h.i)}">${h.ph ? `<img src="${esc(h.ph)}" alt="">` : ""}<b>${money(h.p)}</b></a><br>${esc(facts(h))}<br>${esc(h.a)}<br><small>Listed by ${esc(h.o)}</small><br>${badge(h.u)}</div>`)
        .addTo(layer);
    });
    map.invalidateSize();
    // Zoom to where most of the homes are: a pin placed far from the rest (a listing's own map error) doesn't pull the view out
    const mid = a => { const v = [...a].sort((x, y) => x - y); return v[v.length >> 1]; };
    const cla = mid(pts.map(h => h.la)), cln = mid(pts.map(h => h.ln));
    const near = pts.filter(h => Math.abs(h.la - cla) < .35 && Math.abs(h.ln - cln) < .55);
    const fit = near.length >= Math.max(1, pts.length * .6) ? near : pts;
    if (fit.length) map.fitBounds(L.latLngBounds(fit.map(h => [h.la, h.ln])).pad(0.08), { maxZoom: 15, animate: false });
    setTimeout(() => map.invalidateSize(), 50);
  }
  function setMap(on) {
    $("#split").classList.toggle("map-on", on);
    $("#map-toggle").setAttribute("aria-pressed", on);
    $("#map-toggle").textContent = on ? "List" : "Map";
    if (on) drawMap();
  }
  const _ensure = ensureMap;

  /* Events */
  form.addEventListener("change", e => {
    if (e.target === F.place) { const v = F.place.value; state.city = v.startsWith("c:") ? v.slice(2) : v.startsWith("a:") ? "Edmonton" : ""; state.area = v.startsWith("a:") ? v.slice(2) : ""; }
    update(true);
  });
  F.q.addEventListener("input", () => update(true));
  form.addEventListener("submit", e => e.preventDefault());
  $("#ask").addEventListener("submit", e => { e.preventDefault(); applyWords($("#say").value); });
  $("#hops").addEventListener("click", e => { const b = e.target.closest("[data-hop]"); if (!b) return; state.hop = state.hop === b.dataset.hop ? "" : b.dataset.hop; update(true); });
  const phone = matchMedia("(max-width: 900px)").matches;
  const moreLabel = o => phone ? (o ? "Hide filters" : "Filters") : (o ? "Fewer filters" : "More filters");
  $("#more").textContent = moreLabel(false);
  $("#more").addEventListener("click", () => { const o = form.classList.toggle("open"); $("#more").setAttribute("aria-expanded", o); $("#more").textContent = moreLabel(o); });
  $("#reset").addEventListener("click", () => { form.reset(); state.city = state.area = state.hop = ""; $("#say").value = ""; syncPlace(); update(true); });
  $("#show-more").addEventListener("click", () => { limit += PAGE; update(false); });
  $("#map-toggle").addEventListener("click", () => { setMap(!$("#split").classList.contains("map-on")); toURL(); });
  $("#save-search").addEventListener("click", () => {
    const list = store.get("hhSearches", []), qs = location.search.slice(1);
    const label = describeFilters(current()).map(x => x[1]).join(", ") || "All homes";
    if (!list.some(s => s.q === qs)) list.unshift({ q: qs, label, at: Date.now() });
    store.set("hhSearches", list.slice(0, 20));
    $("#save-search").textContent = "Saved ✓ (see My homes)";
  });

  /* Close to work */
  Object.entries(WORKPLACES).forEach(([k, w]) => F.work.add(new Option(w[0], k)));
  CARD_EXTRA = h => {
    const w = WORKPLACES[F.work.value]; if (!w || h.la == null) return "";
    return `<p class="commute">${km(h.la, h.ln, w[1], w[2]).toFixed(1)} km to ${esc(w[0])}</p>`;
  };
  /* Schools: a coarse grid so thousands of homes can be checked against hundreds of schools quickly */
  let schoolList = null, grid = null;
  const cell = (la, ln) => Math.floor(la / .02) + ":" + Math.floor(ln / .03);
  function nearSchool(h, r) {
    const cla = Math.floor(h.la / .02), cln = Math.floor(h.ln / .03);
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const s of grid[(cla + a) + ":" + (cln + b)] || []) if (km(h.la, h.ln, s.la, s.ln) <= r) return true;
    return false;
  }
  async function needSchools() {
    if (schoolList) return schoolList;
    schoolList = await loadSchools(); grid = {};
    schoolList.forEach(s => (grid[cell(s.la, s.ln)] ||= []).push(s));
    return schoolList;
  }
  F.school.addEventListener("change", async () => { if (F.school.value) { await needSchools(); update(true); } });
  F.wkm.addEventListener("change", () => { if (!F.work.value) return; });

  /* Draw an area on the map */
  let polyLayer = null, drawing = false, path = [], trace = null, schoolLayer = null;
  function drawPoly() {
    if (!map) return;
    if (polyLayer) { polyLayer.remove(); polyLayer = null; }
    if (state.poly) polyLayer = L.polygon(state.poly, { color: "#B8975A", weight: 2, fillColor: "#B8975A", fillOpacity: .08, interactive: false }).addTo(map);
    $("#draw-clear").hidden = !state.poly;
  }
  function setDraw(on) {
    drawing = on; $("#draw-btn").setAttribute("aria-pressed", on); $("#draw-btn").textContent = on ? "Cancel drawing" : "Draw an area";
    $("#draw-hint").hidden = !on; $("#map").classList.toggle("drawing", on);
    if (!map) return;
    on ? (map.dragging.disable(), map.boxZoom && map.boxZoom.disable()) : (!L.Browser.mobile && map.dragging.enable());
  }
  function hookDraw() {
    const el = map.getContainer();
    el.addEventListener("pointerdown", e => {
      if (!drawing) return; e.preventDefault(); el.setPointerCapture(e.pointerId);
      path = [map.mouseEventToLatLng(e)];
      trace = L.polyline(path, { color: "#B8975A", weight: 3 }).addTo(map);
    });
    el.addEventListener("pointermove", e => {
      if (!drawing || !trace) return;
      const p = map.mouseEventToLatLng(e), last = path[path.length - 1];
      if (map.latLngToContainerPoint(p).distanceTo(map.latLngToContainerPoint(last)) > 6) { path.push(p); trace.setLatLngs(path); }
    });
    const finish = () => {
      if (!drawing || !trace) return;
      trace.remove(); trace = null;
      if (path.length >= 3) {
        const step = Math.max(1, Math.ceil(path.length / 40));
        state.poly = path.filter((_, i) => i % step === 0).map(p => [p.lat, p.lng]);
        stat("tool/draw");
      }
      path = []; setDraw(false); drawPoly(); update(true);
    };
    el.addEventListener("pointerup", finish); el.addEventListener("pointercancel", finish);
  }
  $("#draw-btn").addEventListener("click", () => { if (!$("#split").classList.contains("map-on") && !matchMedia("(min-width: 961px)").matches) setMap(true); setDraw(!drawing); });
  $("#draw-clear").addEventListener("click", () => { state.poly = null; drawPoly(); update(true); });
  $("#school-btn").addEventListener("click", async () => {
    const on = $("#school-btn").getAttribute("aria-pressed") !== "true";
    $("#school-btn").setAttribute("aria-pressed", on);
    if (schoolLayer) { schoolLayer.remove(); schoolLayer = null; }
    if (!on || !map) return;
    const list = await needSchools();
    schoolLayer = L.layerGroup(list.map(sc => L.circleMarker([sc.la, sc.ln], { radius: 5, weight: 1.5, color: "#fff", fillColor: "#3B6EA8", fillOpacity: 1 })
      .bindPopup(`<b>${esc(sc.n)}</b>${sc.g ? `<br>${esc(sc.g)}` : ""}${sc.o ? `<br><small>${esc(sc.o)}</small>` : ""}`))).addTo(map);
    stat("tool/schools");
  });

  fromURL();
  if ([...form.querySelectorAll(".more-f select:not([name=wkm]), .more-f input:not([type=checkbox])")].some(x => x.value) || $$("[name=fl]:checked", form).length) $("#more").click();
  if (F.school.value) await needSchools();
  update(true);
  if (matchMedia("(min-width: 961px)").matches) drawMap();
})();
