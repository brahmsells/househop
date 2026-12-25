/* Ad landing pages: show a few of the newest homes under the form */
(async function () {
  const el = $("#newest"); if (!el) return;
  try { const s = await getJSON("/data/summary.json"); if (!fresh(s) || !s.count) throw 0; remember(s.newest); el.innerHTML = s.newest.slice(0, 8).map(card).join(""); }
  catch { el.innerHTML = `<p class="empty">New homes are added every hour. <a href="/search.html">Search all listings</a>.</p>`; }
})();
