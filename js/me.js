/* My homes: saved homes, compare, saved searches, recently viewed, privacy */
(async function () {
  const p = store.get("hhProfile", {});
  if (!joined()) { $("#join").hidden = false; const f = $("#join form"); f.addEventListener("submit", () => {}, { once: true }); }
  document.addEventListener("submit", e => { if (e.target.closest("#join")) setTimeout(() => { if ($("#join .status").dataset.tone === "ok") store.set("hhJoined", true); }, 1500); });
  if (p.name) $("#me-hi").textContent = `Hi ${p.name.split(" ")[0]}`;
  let live = null;
  try { const d = await getJSON("/data/index.json"); if (fresh(d)) live = new Map(d.homes.map(h => [h.i, h])); } catch {}
  const data = store.get("hhSavedData", {});
  const get = id => live?.get(id) || null;   // only homes still for sale are shown

  function renderSaved() {
    const ids = savedIds(), homes = ids.map(get).filter(Boolean);
    remember(homes);
    const gone = ids.length - homes.length;
    $("#me-saved").innerHTML = homes.length ? homes.map(card).join("") : `<div class="empty">No saved homes yet. Tap ♡ on any home to keep it here. <a href="/search.html">Start searching</a>.</div>`;
    if (gone > 0) $("#me-saved").insertAdjacentHTML("beforeend", `<p class="note" style="grid-column:1/-1">${gone} saved ${gone === 1 ? "home is" : "homes are"} no longer on the market.</p>`);
  }
  renderSaved();
  document.addEventListener("click", e => { if (e.target.closest("#me-saved [data-save]")) setTimeout(renderSaved, 0); });

  async function renderCompare() {
    const ids = store.get("hhCompare", []).filter(get);
    if (!ids.length) { $("#me-compare").innerHTML = `<div class="empty">Nothing to compare yet.</div>`; return; }
    const full = (await Promise.all(ids.map(id => getJSON(`/data/home/${encodeURIComponent(id)}.json`).catch(() => null)))).filter(Boolean);
    const rows = [["Price", l => money(l.price)], ["Where", l => `${esc(l.address)}<br>${esc(l.place)}`], ["Beds", l => l.beds ?? "–"], ["Baths", l => l.baths ?? "–"],
      ["Size", l => l.size ? l.size.toLocaleString("en-CA") + " sq ft" : "–"], ["Type", l => esc(KIND[l.kind] || l.type)], ["Built", l => l.year || "–"],
      ["Condo fee", l => l.fee ? money(l.fee) + "/mo" : "None listed"], ["Price per sq ft", l => l.size ? money(l.price / l.size) : "–"],
      ["Mentioned", l => [...(l.flags || "")].map(k => FLAG[k]).join(", ") || "–"], ["Listed by", l => esc(l.office) + "<br>" + badge(l.url)]];
    $("#me-compare").innerHTML = `<table class="cmp"><thead><tr><th></th>${full.map(l => `<td><a href="/home.html?id=${encodeURIComponent(l.id)}">${l.photos[0] ? `<img src="${esc(l.photos[0])}" alt="" style="width:100%;max-width:240px;aspect-ratio:4/3;object-fit:cover;border-radius:10px">` : "Open"}</a></td>`).join("")}</tr></thead>
      <tbody>${rows.map(([k, f]) => `<tr><th>${k}</th>${full.map(l => `<td>${f(l)}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
  }
  renderCompare();
  $("#cmp-clear").onclick = () => { store.set("hhCompare", []); renderCompare(); };

  function renderSearches() {
    const list = store.get("hhSearches", []);
    $("#me-searches").innerHTML = list.length ? list.map((s, i) => `<div class="tile"><a href="/search.html?${esc(s.q)}"><b>${esc(s.label)}</b></a><span>Saved ${new Date(s.at).toLocaleDateString("en-CA", { month: "short", day: "numeric" })} · <button class="chip" style="min-height:30px" type="button" data-rm="${i}">Remove</button></span></div>`).join("")
      : `<div class="empty">No saved searches. Use "Save this search" on the search page.</div>`;
  }
  renderSearches();
  $("#me-searches").addEventListener("click", e => { const b = e.target.closest("[data-rm]"); if (!b) return; const l = store.get("hhSearches", []); l.splice(+b.dataset.rm, 1); store.set("hhSearches", l); renderSearches(); });

  const recent = store.get("hhViewed", []).map(h => get(h.i)).filter(Boolean);
  remember(recent);
  $("#me-recent").innerHTML = recent.length ? recent.map(card).join("") : `<div class="empty">Homes you open will show here.</div>`;

  $("#me-clear").onclick = () => {
    if (!confirm("Clear your saved homes, searches, account details and choices from this device?")) return;
    Object.keys(localStorage).filter(k => k.startsWith("hh")).forEach(k => localStorage.removeItem(k));
    $("#me-status").textContent = "Cleared. To have Brahm delete anything you sent through a form, email brahmsells@gmail.com.";
    renderSaved(); renderCompare(); renderSearches(); $("#me-recent").innerHTML = "";
  };
})();
