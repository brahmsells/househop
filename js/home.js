/* One home: data/home/<id>.json. Full remarks, all photos, brokerage and REALTOR.ca link,
   showing picker, monthly cost (added info, off until turned on), similar homes. */
(async function () {
  const id = new URLSearchParams(location.search).get("id") || "";
  const fail = msg => { $("#loading").innerHTML = msg; };
  if (!/^[\w-]+$/.test(id)) return fail(`That home wasn't found. <a href="/search.html">Search all homes</a>.`);
  let l;
  try { l = await getJSON(`/data/home/${encodeURIComponent(id)}.json`); } catch { l = null; }
  if (!l || !fresh(l)) return fail(`This home is no longer on the market, or listings are being refreshed. <a href="/search.html">Search all homes</a>.`);
  const h = { i: l.id, u: l.url, p: l.price, w: l.was, a: l.address, c: l.city, n: l.area, pl: l.place, b: l.beds, ba: l.baths, s: l.size, k: l.kind, t: l.type, y: l.year, f: l.fee, fl: l.flags, ph: l.photos[0] || "", o: l.office, la: l.lat, ln: l.lng, d: l.listed };
  if (h.n) { const sell = $("#h-sell"); sell.hidden = false; sell.innerHTML = `Own a ${h.k === "condo" ? "condo" : "home"} in ${esc(h.n)}? <a href="/value.html?n=${encodeURIComponent(h.n + ", " + h.c)}&k=${h.k}">See where yours would sit against homes like this one</a>`; }
  remember([h]);

  const show = () => {
    viewed(h); logView(l.id);
    $("#loading").hidden = true; $("#home").hidden = false;
  };
  document.title = `${l.address}, ${l.place}: ${money(l.price)} · Home Sweet YEG`;
  $('meta[name=description]').content = `${money(l.price)} · ${facts(h)} · ${l.address}, ${l.place}. Listed by ${l.office}.`;

  // Photos
  const P = l.photos;
  $("#gallery").innerHTML = P.length ? P.slice(0, 3).map((src, i) => `<img src="${esc(src)}" alt="Photo ${i + 1} of ${esc(l.address)}" data-i="${i}" ${i ? 'loading="lazy"' : 'fetchpriority="high"'}>`).join("") +
    (P.length > 1 ? `<div class="all"><button class="btn small" type="button" data-i="0">See all ${P.length} photos</button></div>` : "") : `<div class="empty">No photos yet.</div>`;
  if (P.length === 2) $("#gallery").style.gridTemplateRows = "1fr";
  if (P.length > 1) {
    const strip = document.createElement("div"); strip.className = "swipe"; strip.setAttribute("aria-label", "Photos, swipe to see more");
    strip.innerHTML = P.slice(0, 20).map((src, i) => `<img src="${esc(src)}" alt="Photo ${i + 1} of ${esc(l.address)}" data-i="${i}" ${i > 1 ? 'loading="lazy"' : ""}>`).join("") ;
    const count = document.createElement("span"); count.className = "swipe-count"; count.textContent = `1 / ${Math.min(P.length, 20)}`;
    $("#gallery").after(strip); strip.after(count);
    strip.addEventListener("scroll", () => { count.textContent = `${Math.round(strip.scrollLeft / strip.clientWidth) + 1} / ${Math.min(P.length, 20)}`; }, { passive: true });
    strip.addEventListener("click", e => { const t = e.target.closest("[data-i]"); if (t) { view(+t.dataset.i); $("#viewer").hidden = false; } });
  }
  let vi = 0;
  const view = i => { vi = (i + P.length) % P.length; $("#v-img").src = P[vi]; $("#v-img").alt = `Photo ${vi + 1} of ${l.address}`; $("#v-count").textContent = `${vi + 1} / ${P.length}`; };
  $("#gallery").addEventListener("click", e => { const t = e.target.closest("[data-i]"); if (!t) return; view(+t.dataset.i); $("#viewer").hidden = false; $("#v-close").focus(); });
  $("#v-close").onclick = () => { $("#viewer").hidden = true; };
  let tx = null;
  $("#viewer").addEventListener("touchstart", e => { tx = e.touches[0].clientX; }, { passive: true });
  $("#viewer").addEventListener("touchend", e => { if (tx == null) return; const dx = e.changedTouches[0].clientX - tx; tx = null; if (Math.abs(dx) > 40) view(vi + (dx < 0 ? 1 : -1)); });
  $("#v-img").addEventListener("load", () => [1, -1].forEach(d => { new Image().src = P[(vi + d + P.length) % P.length]; }));
  $("#v-prev").onclick = () => view(vi - 1); $("#v-next").onclick = () => view(vi + 1);
  document.addEventListener("keydown", e => { if ($("#viewer").hidden) return; if (e.key === "Escape") $("#viewer").hidden = true; if (e.key === "ArrowLeft") view(vi - 1); if (e.key === "ArrowRight") view(vi + 1); });

  // Facts
  $("#h-price").innerHTML = money(l.price) + (l.was ? ` <span style="font-size:18px;color:var(--soft);text-decoration:line-through">${money(l.was)}</span>` : "");
  $("#h-addr").textContent = l.address;
  $("#h-place").textContent = l.place + (l.postal ? ` · ${l.postal}` : "");
  $("#h-facts").innerHTML = [l.beds != null && `${l.beds} <span>beds</span>`, l.baths && `${l.baths} <span>baths</span>`, l.size && `${l.size.toLocaleString("en-CA")} <span>sq ft</span>`, KIND[l.kind] && `<span>${KIND[l.kind]}</span>`].filter(Boolean).join("");
  // Getting around: straight-line distances (not driving times)
  if (l.lat && l.lng) {
    const km = (a, b) => { const r = Math.PI / 180, x = (b[1] - a[1]) * r * Math.cos((a[0] + b[0]) * r / 2), y = (b[0] - a[0]) * r; return 6371 * Math.hypot(x, y); };
    const here = [l.lat, l.lng];
    const spots = [["Downtown Edmonton", [53.5444, -113.4909]], ["Edmonton International Airport", [53.3097, -113.5800]], ["University of Alberta", [53.5232, -113.5263]], ["West Edmonton Mall", [53.5225, -113.6242]]];
    const row = spots.map(([n, p]) => { const d = km(here, p); return `<li><b>${d < 10 ? d.toFixed(1) : Math.round(d)} km</b><span>${n}</span></li>`; }).join("");
    $("#h-facts").insertAdjacentHTML("afterend", `<div class="around"><p class="hh-tag">Home Sweet YEG · Getting around</p><ul>${row}</ul><p class="note">Straight-line distance, not driving distance. <a href="https://www.google.com/maps/dir/?api=1&destination=${l.lat},${l.lng}" target="_blank" rel="noopener">Plan a route ↗</a></p></div>`);
  }
  $("#h-office").textContent = `Listed by ${l.office}`;
  $("#h-badge").innerHTML = badge(l.url);
  $("#h-remarks").textContent = l.remarks || "The listing has no description.";
  // Open houses (from the listing feed), in Edmonton time
  if (l.openHouses && l.openHouses.length) {
    $("#h-open").hidden = false;
    $("#h-open").innerHTML = `<b>Open house</b>` + l.openHouses.map(o => { const p = ohParts(o); return `<span>${esc(p.wd)} ${esc(p.date)}${p.from ? `, ${esc(p.from)}${p.to ? "–" + esc(p.to) : ""}` : ""}</span>`; }).join("") +
      `<a class="btn small ghost" href="#book">Go with Brahm</a>`;
  }
  // Schools nearby and distance to work
  if (l.lat != null) {
    loadSchools().then(list => {
      const near = nearestSchools(+l.lat, +l.lng, list, 6);
      $("#h-schools").innerHTML = near.length ? near.map(sc => `<li><b>${esc(sc.n)}</b><span>${sc.d < 1 ? Math.round(sc.d * 1000 / 10) * 10 + " m" : sc.d.toFixed(1) + " km"}${sc.g ? " · " + esc(sc.g) : ""}${sc.o ? " · " + esc(sc.o) : ""}</span></li>`).join("") : `<li class="note">No school data for this spot yet.</li>`;
    });
    Object.entries(WORKPLACES).forEach(([k, w]) => $("#h-work").add(new Option(w[0], k)));
    const saved = store.get("hhWork", ""); if (WORKPLACES[saved]) $("#h-work").value = saved;
    const showWork = () => { const w = WORKPLACES[$("#h-work").value]; $("#h-work-out").innerHTML = w ? `<b>${km(+l.lat, +l.lng, w[1], w[2]).toFixed(1)} km</b> straight-line to ${esc(w[0])}. <a href="https://www.google.com/maps/dir/?api=1&origin=${+l.lat},${+l.lng}&destination=${w[1]},${w[2]}" target="_blank" rel="noopener">See drive and transit times</a>` : ""; };
    $("#h-work").addEventListener("change", () => { store.set("hhWork", $("#h-work").value); showWork(); stat("tool/commute"); });
    showWork();
  } else $("#h-near").hidden = true;
  const rows = [["Type", l.type], ["Built", l.year], ["Condo fee", l.fee ? money(l.fee) + "/mo" : ""], ["Listed", l.listed ? new Date(l.listed + "T12:00").toLocaleDateString("en-CA", { month: "long", day: "numeric", year: "numeric" }) : ""],
    ["Days on Home Sweet YEG", l.listed ? age(h) : ""], ["MLS® number", l.mls], ["Mentioned in the listing", [...(l.flags || "")].map(k => FLAG[k]).filter(Boolean).join(", ")]];
  $("#h-table").innerHTML = rows.filter(r => r[1] !== "" && r[1] != null).map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join("");
  const down = minimumDown(l.price), pay = payment(l.price);
  $("#h-cost").innerHTML = `<dl class="facts-table" style="margin-bottom:0"><div><dt>Mortgage (est.)</dt><dd>${money(pay)}/mo</dd></div><div><dt>Minimum down</dt><dd>${money(down)}</dd></div>${l.fee ? `<div><dt>Condo fee</dt><dd>${money(l.fee)}/mo</dd></div>` : ""}<div><dt>Total (est.)</dt><dd>${money(pay + (l.fee || 0))}/mo</dd></div></dl>
    <p class="note" style="margin-top:8px">Minimum down payment, CMHC insurance where needed, 4.5% over 30 years. Property tax and utilities not included. Not a quote. <a href="/calculator.html?price=${l.price}">Change the numbers</a></p>`;
  // How this price compares (added information): price per sq ft vs similar homes nearby, and Home Sweet YEG's price history
  const kindWord = { house: "houses", attached: "townhouses and duplexes", condo: "condos" }[l.kind] || "homes";
  if (l.compare || (l.history && l.history.length > 1)) {
    $("#h-insight").hidden = false;
    if (l.compare) {
      const c = l.compare, diff = Math.round((c.ppsf - c.median) / c.median * 100);
      const pos = Math.max(4, Math.min(96, 50 + diff * 1.5));
      $("#h-compare-bar").innerHTML = `<p style="margin:0 0 8px;font-weight:700;font-size:17px">${money(c.ppsf)} per sq ft · ${diff === 0 ? "right at" : Math.abs(diff) + "% " + (diff < 0 ? "below" : "above")} the median</p>
        <div class="cmpbar" aria-hidden="true"><span style="left:50%" class="mid"></span><i style="left:${pos}%"></i></div>
        <p class="note" style="margin:6px 0 14px">Compared with the median asking price per sq ft of ${c.n} ${kindWord} for sale in ${esc(l.place)} (${money(c.median)}). Size, age, lot and condition all affect value.</p>`;
    }
    if (l.history && l.history.length > 1) {
      const d = x => new Date(x + "T12:00").toLocaleDateString("en-CA", { month: "short", day: "numeric", year: "numeric" });
      $("#h-history").innerHTML = `<h3 style="margin:6px 0 8px">Price history on Home Sweet YEG</h3><ol class="hist">${[...l.history].reverse().map(([day, p], i, a) => {
        const prev = a[i + 1]; const delta = prev ? p - prev[1] : 0;
        return `<li><span>${d(day)}</span><b>${money(p)}</b><em>${prev ? (delta < 0 ? "Reduced " : "Raised ") + money(Math.abs(delta)) : "First seen on Home Sweet YEG"}</em></li>`; }).join("")}</ol>
        <p class="note" style="margin:6px 0 0">Asking prices Home Sweet YEG has seen since ${d(l.tracked)}. Earlier changes may not show.</p>`;
    }
  }
  const css = document.createElement("style"); css.textContent = ".monthly-box{display:none}.show-monthly .monthly-box{display:block}"; document.head.append(css);

  // Save, compare, share, showing form
  const sv = $("#h-save"); sv.dataset.save = h.i;
  const on = savedIds().includes(h.i); sv.setAttribute("aria-pressed", on); sv.textContent = on ? "♥ Saved" : "♡ Save";
  $("#h-compare").onclick = () => {
    const c = store.get("hhCompare", []).filter(x => x !== h.i); c.unshift(h.i); store.set("hhCompare", c.slice(0, 3));
    const d = store.get("hhSavedData", {}); d[h.i] ||= h; store.set("hhSavedData", d);
    $("#h-compare").textContent = "Added ✓ (see My homes)";
  };
  $("#h-share").onclick = async () => {
    const data = { title: `${l.address} on Home Sweet YEG`, url: location.href };
    try { if (navigator.share) await navigator.share(data); else { await navigator.clipboard.writeText(location.href); $("#h-share").textContent = "Link copied"; } } catch {}
  };
  $("#b-home").value = `${l.address}, ${l.place} · ${money(l.price)} · MLS® ${l.mls} · https://homesweetyeg.ca/home.html?id=${l.id}`;
  document.body.classList.add("has-dock");
  const mini = document.createElement("div"); mini.className = "mini-head"; mini.setAttribute("aria-hidden", "true");
  mini.innerHTML = `<div class="wrap"><b>${money(l.price)}</b><span>${esc(l.address)} · ${esc(facts(h))}</span><a class="btn go small" href="#book" tabindex="-1">Book a showing</a></div>`;
  document.body.append(mini);
  addEventListener("scroll", () => mini.classList.toggle("on", scrollY > ($("#h-price")?.getBoundingClientRect().top + scrollY || 600)), { passive: true });
  $("#dock-sms").href = `sms:+15879870803?&body=${encodeURIComponent(`Hi Brahm, I'm interested in ${l.address}. `)}`;
  $("#h-sms").href = `sms:+15879870803?&body=${encodeURIComponent(`Hi Brahm, I saw ${l.address} on Home Sweet YEG. `)}`;
  const days = []; for (let i = 0; i < 7; i++) { const d = new Date(Date.now() + i * DAY); days.push(d); }
  $("#b-days").innerHTML = days.map((d, i) => `<label><input type="checkbox" name="days" value="${d.toLocaleDateString("en-CA", { weekday: "long", month: "short", day: "numeric" })}"${i ? "" : ' data-label="Days"'}>${d.toLocaleDateString("en-CA", { weekday: "short" })}<b>${d.getDate()}</b></label>`).join("");

  // Map
  if (window.L && l.lat && l.lng) {
    const m = L.map("minimap", { scrollWheelZoom: false }).setView([l.lat, l.lng], 15);
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: "&copy; OpenStreetMap" }).addTo(m);
    L.circleMarker([l.lat, l.lng], { radius: 9, weight: 3, color: "#fff", fillColor: "#2B2C2D", fillOpacity: 1 }).addTo(m);
  } else $("#minimap").outerHTML = `<p class="note">No map position in this listing.</p>`;

  // Similar homes: same area or city, same type, price within 15%
  getJSON("/data/index.json").then(d => {
    const sim = d.homes.filter(x => x.i !== h.i && x.k === h.k && (h.n ? x.n === h.n : x.c === h.c) && Math.abs(x.p - h.p) <= h.p * .15).slice(0, 6);
    remember(sim);
    $("#similar").innerHTML = sim.length ? sim.map(card).join("") : `<p class="note">No close matches right now. <a href="/search.html?city=${encodeURIComponent(h.c)}">See all homes in ${esc(h.c)}</a>.</p>`;
  }).catch(() => {});

  // The free account: 2 homes free, a skippable welcome on the 3rd, required from the 6th. The home shows behind it.
  const gate = mustJoin(h.i);
  if (gate === "hard") { show(); openGate(null, "hard"); }
  else if (gate === "soft") { show(); openGate(null, "soft"); }
  else { show(); const n = freeLeft(); if (n !== null && n > 0 && n <= 2) freeToast(n); }
})();
