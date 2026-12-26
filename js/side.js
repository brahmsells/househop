/* Area guide for one side of Edmonton: live numbers from the hourly listings, plus the guide text in city.js */
(async function () {
  const id = new URLSearchParams(location.search).get("s");
  const x = SIDES.find(s => s.id === id) || SIDES[0];
  const name = `${x.name} Edmonton`;
  document.title = `${name}: homes for sale, prices and neighbourhoods · Home Sweet YEG`;
  $('meta[name="description"]')?.setAttribute("content", `${name} homes for sale: live counts, price ranges, neighbourhoods, perks and what's nearby. Updated every hour.`);
  $("#side-hero").style.setProperty("--ph", `url(/assets/photos/${x.photo})`);
  $(".side-hero-ph").setAttribute("aria-label", x.alt);
  $("#sh-crumb").textContent = name;
  $("#sh-tag").textContent = x.tag;
  $("#sh-title").textContent = name;
  $("#sh-lead").textContent = x.text;
  $("#sh-perks-h").textContent = `Why ${x.name} Edmonton`;
  $("#sh-perks").innerHTML = x.perks.map(p => `<li>${esc(p)}</li>`).join("");
  $("#sh-fit").textContent = x.fit;
  $("#sh-near").innerHTML = x.nearby.map(([n, d]) => `<div class="near" data-reveal><b>${esc(n)}</b><span>${esc(d)}</span></div>`).join("");
  $("#sh-move").textContent = x.moves;
  $("#sh-new-h").textContent = `Newest homes in ${name}`;
  $("#sh-alert-h").textContent = `Looking in ${name}? Tell me what you need.`;
  $("#sa-what").placeholder = `e.g. 3 bed with a garage in ${x.name} Edmonton, under $500K`;
  $("#sa-what").value = `${name}: `;
  $("#sh-sell-h").textContent = `Selling in ${name}?`;
  const searchURL = (extra = "") => `/search.html?city=Edmonton&side=${x.id}${extra}`;
  $("#sh-see").href = searchURL(); $("#sh-all").href = searchURL("&sort=new");
  $("#sh-others").innerHTML = SIDES.filter(s => s.id !== x.id).map(s => `<a class="side-other" href="/side.html?s=${s.id}" style="--ph:url(/assets/photos/${s.photo})"><b>${s.name} Edmonton</b><span>${esc(s.tag)}</span></a>`).join("");
  reveal();

  let d = null, sum = null;
  try { [d, sum] = await Promise.all([getJSON("/data/index.json"), getJSON("/data/summary.json").catch(() => null)]); } catch {}
  if (!d || !d.homes) { $("#sh-newest").innerHTML = `<p class="empty">Homes are loading slowly. <a href="${searchURL()}">Open the search</a>.</p>`; return; }
  const homes = d.homes.filter(h => sideOf(h) === x.id);
  const n = homes.length, now = Date.now();
  const newWeek = homes.filter(h => h.d && now - Date.parse(h.d) < 7 * DAY).length;
  const drops = homes.filter(h => h.w && h.w > h.p).length;
  const q = (arr, p) => { if (!arr.length) return null; const s = [...arr].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.max(0, Math.round((s.length - 1) * p)))]; };
  const days = homes.filter(h => h.d).map(h => Math.max(0, Math.round((now - Date.parse(h.d)) / DAY)));
  countUp($("#st-count"), n); countUp($("#st-new"), newWeek);
  if (d.homes.some(h => h.w)) countUp($("#st-drops"), drops);
  else { $("#st-drops").previousElementSibling.textContent = "Neighbourhoods"; countUp($("#st-drops"), new Set(homes.map(h => h.n).filter(Boolean)).size); }
  $("#st-median").textContent = n ? moneyShort(q(homes.map(h => h.p), .5)) : "–";
  $("#st-days").textContent = days.length ? `${q(days, .5)} days` : "–";
  $("#sh-see").textContent = `See ${n.toLocaleString("en-CA")} homes in ${name}`;

  /* Price ranges by type: the middle 80% of asking prices, and the median */
  const rows = Object.entries(KIND).map(([k, label]) => {
    const p = homes.filter(h => h.k === k).map(h => h.p);
    return p.length ? `<tr><td><a href="${searchURL("&kind=" + k)}" data-hop-to><b>${esc(label)}</b></a><span class="t">${p.length.toLocaleString("en-CA")} for sale</span></td><td class="n">${moneyShort(q(p, .1))} – ${moneyShort(q(p, .9))}</td><td class="n"><b>${moneyShort(q(p, .5))}</b></td></tr>` : "";
  }).join("");
  $("#sh-prices").innerHTML = rows ? `<table class="side-tbl"><thead><tr><th>Type</th><th class="n">Most homes</th><th class="n">Median</th></tr></thead><tbody>${rows}</tbody></table><p class="figs-note">"Most homes" is the middle 80% of asking prices.</p>` : `<p class="empty">No homes listed here right now.</p>`;
  const bars = (list, total) => list.map(([label, c, link]) => `<a class="sb" href="${link}" data-hop-to><span>${esc(label)}</span><i style="--w:${total ? Math.max(2, c / Math.max(...list.map(l => l[1])) * 100) : 0}%"></i><b>${c.toLocaleString("en-CA")}</b></a>`).join("");
  const B = [[0, 300e3, "Under $300K"], [300e3, 400e3, "$300K–$400K"], [400e3, 500e3, "$400K–$500K"], [500e3, 700e3, "$500K–$700K"], [700e3, 1e6, "$700K–$1M"], [1e6, 1e12, "$1M+"]];
  $("#sh-bands").innerHTML = bars(B.map(([lo, hi, l]) => [l, homes.filter(h => h.p >= lo && h.p < hi).length, searchURL((lo ? "&min=" + lo : "") + (hi < 1e12 ? "&max=" + hi : ""))]), n);
  $("#sh-beds").innerHTML = bars([1, 2, 3, 4, 5].map(b => [b === 5 ? "5+ beds" : `${b} bed${b > 1 ? "s" : ""}`, homes.filter(h => b === 5 ? (h.b || 0) >= 5 : h.b === b).length, searchURL("&beds=" + b)]), n);

  /* Newest homes */
  const newest = [...homes].sort((a, b) => (b.d || "").localeCompare(a.d || "")).slice(0, 12);
  remember(newest);
  $("#sh-newest").innerHTML = newest.length ? newest.map(card).join("") : `<p class="empty">No homes listed here right now. <a href="#side-alert">Get the next one by email</a>.</p>`;
  $$("[data-rail]").forEach(b => b.addEventListener("click", () => $("#sh-newest").scrollBy({ left: +b.dataset.rail * $("#sh-newest").clientWidth * .8, behavior: "smooth" })));

  /* Neighbourhoods inside this side */
  const areas = new Map((sum?.areas || []).map(a => [a.name, a]));
  const by = {}; homes.forEach(h => { if (h.n) (by[h.n] ||= []).push(h.p); });
  const hoods = Object.entries(by).sort((a, b) => b[1].length - a[1].length);
  $("#sh-hoods").innerHTML = hoods.length ? `<table class="side-tbl"><thead><tr><th>Neighbourhood</th><th class="n">For sale</th><th class="n">Median</th></tr></thead><tbody>${hoods.slice(0, 40).map(([h, p], i) => {
    const a = areas.get(`${h}, Edmonton`) || areas.get(h);
    const link = a ? `/area/${a.slug}/` : `/search.html?area=${encodeURIComponent(h)}&city=Edmonton`;
    return `<tr${i >= 12 ? " hidden data-x" : ""}><td><a href="${link}"><b>${esc(h)}</b></a></td><td class="n">${p.length}</td><td class="n">${moneyShort(q(p, .5))}</td></tr>`;
  }).join("")}</tbody></table>${hoods.length > 12 ? `<button class="btn small ghost" type="button" id="sh-more">Show all ${hoods.length} neighbourhoods</button>` : ""}` : `<p class="empty">No neighbourhood data yet.</p>`;
  $("#sh-more")?.addEventListener("click", e => { $$("#sh-hoods [data-x]").forEach(r => r.hidden = false); e.currentTarget.remove(); });

  /* Map */
  if (window.L && $("#sh-map")) {
    const pts = homes.filter(h => h.la != null);
    const map = L.map("sh-map", { preferCanvas: true, scrollWheelZoom: false, dragging: !L.Browser.mobile, tap: !L.Browser.mobile });
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' }).addTo(map);
    const gold = getComputedStyle(document.documentElement).getPropertyValue("--gold").trim() || "#B8975A";
    pts.forEach(h => L.circleMarker([h.la, h.ln], { radius: 5, weight: 1, color: "#1A2A3A", fillColor: gold, fillOpacity: .9 })
      .bindPopup(() => `<div class="pop"><a href="/home.html?id=${encodeURIComponent(h.i)}"><b>${money(h.p)}</b><br>${esc(h.a)}</a><br>${esc(facts(h))}<br><small>Listed by ${esc(h.o)}</small> ${badge(h.u)}</div>`).addTo(map));
    if (pts.length) map.fitBounds(L.latLngBounds(pts.map(h => [h.la, h.ln])), { padding: [20, 20] }); else map.setView([53.5461, -113.4938], 11);
  }
})();
