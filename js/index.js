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
