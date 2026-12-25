/* Home page: collections, live counts, newest homes and area tiles from data/summary.json */
(async function () {
  let s;
  try { s = await getJSON("/data/summary.json"); } catch { s = null; }
  const ok = s && fresh(s) && s.count;
  cityGuide($("#sides"), $("#towns"));
  $("#hop-chips").innerHTML = HOPS.filter(h => !h.needsDrops || (s && s.hasDrops))
    .map(h => `<li><a class="chip" data-hop-to href="/search.html?hop=${h.key}">${esc(h.name)}</a></li>`).join("");
  if (!ok) {
    $("#newest").innerHTML = `<p class="empty">Listings are being refreshed. Please check back in a few minutes.</p>`;
    return;
  }
  countUp($("#s-count"), s.count);
  countUp($("#s-new"), s.newWeek);
  countUp($("#s-median"), s.median, n => moneyShort(Math.max(n, 1000)));
  countUp($("#s-areas"), s.areas.length);
  remember(s.newest);
  $("#newest").innerHTML = s.newest.map(card).join("");
  $("#area-tiles").insertAdjacentHTML("afterend", `<p style="margin-top:14px"><a href="/search.html">${s.areas.length} areas in all: search them on the map</a></p>`);
  $("#area-tiles").innerHTML = s.areas.slice(0, 20).map(a =>
    `<a class="tile glass" data-reveal href="/area/${esc(a.slug)}/"><b>${esc(a.name)}</b><span>${a.count} homes · median ${moneyShort(a.median)}</span></a>`).join("");
  reveal();
})();
