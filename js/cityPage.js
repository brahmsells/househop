/* City guide page */
(async function () {
  cityGuide($("#sides"), $("#towns"));
  try {
    const s = await getJSON("/data/summary.json");
    $("#all-areas").innerHTML = s.areas.map(a => `<a class="tile glass" data-reveal href="/area/${esc(a.slug)}/"><b>${esc(a.name)}</b><span>${a.count} homes · median ${moneyShort(a.median)}</span></a>`).join("");
    reveal();
  } catch {}
})();
