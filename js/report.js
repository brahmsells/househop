/* The Edmonton Market Report: numbers from today's listings, plus a shareable image */
(async function () {
  let d;
  try { d = await getJSON("/data/index.json"); } catch { d = null; }
  if (!d || !fresh(d) || !d.count) { $("#r-asof").textContent = "Listings are being refreshed. Please check back in a few minutes."; return; }
  const H = d.homes;
  const median = v => { v = v.filter(x => x != null).sort((a, b) => a - b); const m = v.length >> 1; return !v.length ? null : v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2; };
  const date = new Date(d.updated).toLocaleDateString("en-CA", { month: "long", day: "numeric", year: "numeric" });
  $("#r-asof").textContent = `As of ${date}. Worked out from all ${H.length.toLocaleString("en-CA")} homes for sale on Home Sweet YEG.`;
  const stats = [
    [H.length.toLocaleString("en-CA"), "homes for sale"],
    [moneyShort(median(H.map(h => h.p))), "median asking price"],
    [H.filter(h => age(h) <= 7).length.toLocaleString("en-CA"), "new in the last 7 days"],
    d.drops ? [H.filter(h => h.w > h.p).length.toLocaleString("en-CA"), "with a price drop"] : [Math.round(median(H.map(h => h.d ? age(h) : null))) + " days", "median time on the market"]
  ];
  $("#r-stats").innerHTML = stats.map(([b, s]) => `<div><b>${b}</b><span>${s}</span></div>`).join("");

  const bars = (el, rows, fmt) => {
    const top = Math.max(...rows.map(r => r.n));
    $(el).innerHTML = rows.map(r => `<div class="r"><span>${esc(r.label)}</span><span class="t"><i style="width:${(r.n / top * 100).toFixed(1)}%"></i></span><span class="num">${fmt(r)}</span></div>`).join("");
  };
  const byKind = ["house", "attached", "condo"].map(k => { const v = H.filter(h => h.k === k); return { label: KIND[k], n: v.length, m: median(v.map(h => h.p)) }; }).filter(r => r.n);
  bars("#r-kind", byKind, r => `${r.n} · ${moneyShort(r.m)}`);
  const byCity = CITIES.map(c => { const v = H.filter(h => h.c === c); return { label: c, n: v.length, m: median(v.map(h => h.p)) }; }).filter(r => r.n).sort((a, b) => b.n - a.n);
  bars("#r-city", byCity, r => `${r.n} · ${moneyShort(r.m)}`);
  const bands = [[0, 250e3, "Under $250K"], [250e3, 350e3, "$250K–$350K"], [350e3, 450e3, "$350K–$450K"], [450e3, 600e3, "$450K–$600K"], [600e3, 800e3, "$600K–$800K"], [800e3, 1e6, "$800K–$1M"], [1e6, 1e12, "$1M and up"]]
    .map(([a, b, label]) => ({ label, n: H.filter(h => h.p >= a && h.p < b).length }));
  bars("#r-price", bands, r => r.n.toLocaleString("en-CA"));

  // Share image: granite slab, four numbers, who runs Home Sweet YEG (RECA: brokerage on every ad)
  const c = $("#r-card"), g = c.getContext("2d");
  await document.fonts.ready;
  const grad = g.createLinearGradient(0, 0, 1080, 1080); grad.addColorStop(0, "#3C3E40"); grad.addColorStop(.6, "#2B2C2D"); grad.addColorStop(1, "#1E1F20");
  g.fillStyle = grad; g.fillRect(0, 0, 1080, 1080);
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 9000; i++) { g.fillStyle = rnd() > .5 ? `rgba(255,255,255,${rnd() * .09})` : `rgba(0,0,0,${rnd() * .25})`; g.fillRect(rnd() * 1080, rnd() * 1080, 1 + rnd() * 2.2, 1 + rnd() * 2.2); }
  const carve = (text, x, y, size, weight = 800) => {
    g.font = `${weight} ${size}px Inter, sans-serif`;
    g.fillStyle = "rgba(255,255,255,.22)"; g.fillText(text, x, y + 2);
    g.fillStyle = "rgba(0,0,0,.65)"; g.fillText(text, x, y - 2);
    g.fillStyle = "#1A1B1C"; g.fillText(text, x, y);
  };
  carve("HOME SWEET YEG", 80, 150, 64);
  g.fillStyle = "#ECEAE6"; g.font = "700 46px Inter, sans-serif"; g.fillText("Edmonton Market Report", 80, 250);
  g.fillStyle = "#B9B6B0"; g.font = "400 32px Inter, sans-serif"; g.fillText(date, 80, 300);
  stats.forEach(([b, s], i) => {
    const x = 80 + (i % 2) * 470, y = 440 + Math.floor(i / 2) * 230;
    g.fillStyle = "#ECEAE6"; g.font = "800 88px Inter, sans-serif"; g.fillText(b, x, y);
    g.fillStyle = "#B9B6B0"; g.font = "400 32px Inter, sans-serif"; g.fillText(s, x, y + 52);
  });
  g.fillStyle = "#ECEAE6"; g.font = "600 30px Inter, sans-serif"; g.fillText("homesweetyeg.ca", 80, 930);
  g.fillStyle = "#A9A6A0"; g.font = "400 24px Inter, sans-serif";
  g.fillText("Brahm Josan, real estate associate with LPT Realty · 587-987-0803", 80, 975);
  g.fillText("Asking prices of active listings. Not sold prices.", 80, 1012);
  const blob = () => new Promise(r => c.toBlob(r, "image/png"));
  $("#r-dl").onclick = async () => { const a = document.createElement("a"); a.href = URL.createObjectURL(await blob()); a.download = `edmonton-market-report-${d.updated.slice(0, 10)}.png`; a.click(); };
  $("#r-share").onclick = async () => {
    const file = new File([await blob()], "edmonton-market-report.png", { type: "image/png" });
    try { if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], title: "Edmonton Market Report", url: "https://homesweetyeg.ca/report.html" }); else await navigator.clipboard.writeText("https://homesweetyeg.ca/report.html"), $("#r-share").textContent = "Link copied"; } catch {}
  };
})();
