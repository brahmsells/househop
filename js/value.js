/* Seller page: where a home sits against similar homes for sale now, the take-home from a sale, and a get-ready checklist.
   Runs on the visitor's device. Nothing is sent unless they ask for an estimate. */
(async function () {
  const F = id => document.getElementById(id);
  const num = s => +String(s ?? "").replace(/[^\d.]/g, "") || 0;
  const round5 = n => Math.round(n / 5000) * 5000;
  const FLAG_ADJ = { g: .035, s: .05, w: .03, y: .02, f: .01 };     // rough value of each feature, as a share of price
  const PLURAL = { house: "houses", attached: "townhouses and duplexes", condo: "condos" };
  const FLAG_NAME = { g: "garage", s: "basement suite", w: "walkout", y: "big yard", f: "fireplace" };

  /* ---- Take-home calculator: works even if the listings don't load ---- */
  const netIds = ["n-price", "n-comm", "n-mort", "n-pen", "n-legal", "n-rpr", "n-move"];
  const fmtIn = el => { if (el.type === "text") { const v = num(el.value); el.value = v ? v.toLocaleString("en-CA") : "0"; } };
  function net() {
    const price = num(F("n-price").value), rate = Math.min(10, Math.max(0, +F("n-comm").value || 0)) / 100;
    const comm = price * rate, gst = comm * .05;
    const parts = [["Commission", comm, "c1"], ["GST on commission", gst, "c2"], ["Mortgage payout", num(F("n-mort").value), "c3"], ["Mortgage penalty", num(F("n-pen").value), "c4"],
      ["Lawyer", num(F("n-legal").value), "c5"], ["Real Property Report", num(F("n-rpr").value), "c6"], ["Moving and other", num(F("n-move").value), "c7"]].filter(p => p[1] > 0);
    const costs = parts.reduce((a, p) => a + p[1], 0), take = price - costs;
    F("net-total").textContent = price ? (take < 0 ? "−" : "") + money(Math.abs(take)) : "–";
    F("net-total").classList.toggle("neg", take < 0);
    const segs = [...parts, ["You keep", Math.max(0, take), "keep"]];
    F("net-split").innerHTML = price ? segs.map(([l, v, c]) => `<i class="${c}" style="flex:${Math.max(0, v)}" title="${esc(l)}"></i>`).join("") : "";
    F("net-lines").innerHTML = price ? `<li><span>Sale price</span><b>${money(price)}</b></li>` + parts.map(([l, v, c]) => `<li><span><i class="${c}"></i>${esc(l)}</span><b>−${money(v)}</b></li>`).join("") : "";
    const nextMax = take > 20000 ? Math.floor(take / .2 / 10000) * 10000 : 0;
    F("net-next").innerHTML = nextMax ? `<b>Buying next?</b> As a 20% down payment, ${moneyShort(take)} is enough for a home up to about <b>${moneyShort(nextMax)}</b>, if a lender approves the mortgage. <a href="/search.html?max=${nextMax}" data-hop-to>See homes up to ${moneyShort(nextMax)}</a>` : "";
  }
  netIds.forEach(id => { const el = F(id); el.addEventListener("input", net); el.addEventListener("blur", () => { fmtIn(el); net(); }); });
  net();

  /* ---- Get-ready checklist, saved on this device ---- */
  const KEY = "hhPrep";
  let done = []; try { done = JSON.parse(localStorage.getItem(KEY) || "[]"); } catch {}
  const boxes = [...document.querySelectorAll("#prep input")];
  const prepLeft = () => { const n = boxes.filter(b => b.checked).length; F("prep-left").textContent = n === boxes.length ? "All done. You're ready to list." : `${n} of ${boxes.length} done.`; };
  boxes.forEach(b => { b.checked = done.includes(b.value); b.addEventListener("change", () => { try { localStorage.setItem(KEY, JSON.stringify(boxes.filter(x => x.checked).map(x => x.value))); } catch {} prepLeft(); }); });
  prepLeft();
  reveal();

  /* ---- The estimate ---- */
  let d; try { d = await getJSON("/data/index.json"); } catch {}
  const all = (d && d.homes || []).filter(h => h.p > 0 && h.la && h.ln);
  if (!all.length) { F("est-empty").innerHTML = `<b>Listings are refreshing.</b><span>Try again in a few minutes, or <a href="#sell-form">ask Brahm for an estimate</a>.</span>`; return; }

  /* Neighbourhood list with a centre point for each */
  const hoods = new Map();
  all.forEach(h => { if (!h.n) return; const k = `${h.n}, ${h.c}`; const o = hoods.get(k) || { n: h.n, c: h.c, la: [], ln: [] }; o.la.push(h.la); o.ln.push(h.ln); hoods.set(k, o); });
  const mid = a => { const s = [...a].sort((x, y) => x - y); return s[s.length >> 1]; };
  hoods.forEach(o => { o.cla = mid(o.la); o.cln = mid(o.ln); o.count = o.la.length; });
  F("e-hoods").innerHTML = [...hoods.keys()].sort().map(k => `<option value="${esc(k)}">`).join("");
  const findHood = v => {
    v = v.trim().toLowerCase(); if (!v) return null;
    for (const [k, o] of hoods) if (k.toLowerCase() === v) return [k, o];
    const hit = [...hoods].filter(([k]) => k.toLowerCase().startsWith(v) || k.toLowerCase().split(",")[0] === v.replace(/,.*/, ""));
    return hit.length ? hit.sort((a, b) => b[1].count - a[1].count)[0] : null;
  };

  /* Fill from the address bar: /value.html?n=Windermere&k=house */
  const q = new URLSearchParams(location.search);
  if (q.get("n")) { const f = findHood(q.get("n")); if (f) F("e-hood").value = f[0]; }
  if (KIND[q.get("k")]) F("e-kind").value = q.get("k");

  const wq = (pairs, p) => {   // weighted quantile of [value, weight]
    const s = [...pairs].sort((a, b) => a[0] - b[0]), tot = s.reduce((a, x) => a + x[1], 0); let acc = 0;
    for (const [v, w] of s) { acc += w; if (acc >= tot * p) return v; } return s.at(-1)[0];
  };

  let counted = false, last = null;
  function run() {
    const f = findHood(F("e-hood").value);
    F("e-hood-note").textContent = F("e-hood").value.trim() && !f ? "No homes listed there right now. Try a nearby neighbourhood." : "";
    if (!f) { F("est-empty").hidden = false; F("est-full").hidden = true; F("comp-band").hidden = true; return; }
    const [hoodKey, hood] = f;
    const me = { k: F("e-kind").value, s: num(F("e-size").value), b: +F("e-beds").value, ba: +F("e-baths").value, y: num(F("e-year").value),
      fl: [...document.querySelectorAll(".sell-flags input:checked")].map(c => c.value), cond: +F("e-cond").value };
    if (me.s && (me.s < 300 || me.s > 12000)) me.s = 0;
    if (me.y && (me.y < 1880 || me.y > 2027)) me.y = 0;

    /* Score every home of the same type: closer, similar size, beds, age and features count more */
    let pool = all.filter(h => h.k === me.k).map(h => {
      const dist = km(hood.cla, hood.cln, h.la, h.ln);
      let w = Math.exp(-dist / 2.5) * (h.n === hood.n && h.c === hood.c ? 1.6 : 1);
      if (me.s && h.s) w *= Math.exp(-Math.abs(h.s - me.s) / (me.s * .22)); else if (me.s) w *= .35;
      w *= Math.pow(.7, Math.abs((h.b || me.b) - me.b));
      if (me.y && h.y) w *= Math.exp(-Math.abs(h.y - me.y) / 22);
      return { h, dist, w };
    }).filter(x => x.dist <= 12 && x.w > 0);
    pool.sort((a, b) => b.w - a.w);
    const comps = pool.slice(0, 14).filter((x, i) => i < 6 || x.w > pool[0].w * .08);
    if (comps.length < 3) {
      F("est-empty").hidden = false; F("est-full").hidden = true; F("comp-band").hidden = true;
      F("est-empty").innerHTML = `<b>Not enough similar homes for sale near ${esc(hood.n)} right now.</b><span>Brahm can still price it from recent sales. <a href="#sell-form">Ask for an estimate</a>.</span>`;
      return;
    }

    /* Bring each one to your home: size, features, condition */
    const adj = comps.map(({ h, w }) => {
      let v = me.s && h.s ? h.p / h.s * me.s * Math.pow(h.s / me.s, .18) : h.p;   // bigger homes cost less per foot
      const hf = h.fl || "";
      for (const k in FLAG_ADJ) { const mine = me.fl.includes(k), theirs = hf.includes(k); if (mine && !theirs) v *= 1 + FLAG_ADJ[k]; if (!mine && theirs) v /= 1 + FLAG_ADJ[k]; }
      v *= 1 + me.cond;
      return [v, w];
    });
    let lo = wq(adj, .25), md = wq(adj, .5), hi = wq(adj, .75);
    lo = Math.min(lo, md * .96); hi = Math.max(hi, md * 1.04);
    lo = round5(lo); hi = round5(hi); md = round5(md);
    const spread = (hi - lo) / md, maxDist = Math.max(...comps.map(c => c.dist)), inHood = comps.filter(c => c.h.n === hood.n).length;
    const conf = comps.length >= 8 && spread < .2 && maxDist < 5 ? ["Strong", "good"] : comps.length >= 5 && spread < .32 ? ["Fair", "ok"] : ["Rough", "thin"];

    F("est-empty").hidden = true; F("est-full").hidden = false;
    F("r-lo").textContent = moneyShort(lo); F("r-hi").textContent = moneyShort(hi); F("r-mid").textContent = money(md);
    F("r-psf").textContent = me.s ? `$${Math.round(md / me.s)}` : "Add size";
    F("r-conf").innerHTML = `<span class="conf ${conf[1]}">${conf[0]}</span>`;
    const raw = comps.map(c => c.h.p), pmin = Math.min(...raw, lo), pmax = Math.max(...raw, hi), pos = v => ((v - pmin) / (pmax - pmin || 1) * 100).toFixed(1);
    F("r-strip").innerHTML = `<i class="sell-strip-band" style="left:${pos(lo)}%;right:${100 - pos(hi)}%"></i>` + comps.map(c => `<s style="left:${pos(c.h.p)}%"></s>`).join("") + `<em style="left:${pos(md)}%"></em>`;
    F("r-min").textContent = moneyShort(pmin); F("r-max").textContent = moneyShort(pmax);
    F("r-basis").textContent = `Based on ${comps.length} similar ${PLURAL[me.k]} for sale${inHood ? `, ${inHood} in ${hood.n}` : ""}, all within ${maxDist < 1 ? "1" : maxDist.toFixed(1)} km.` + (me.s ? "" : " Add the size for a tighter range.");
    F("n-price").value = md.toLocaleString("en-CA"); net();
    last = { hood: hoodKey, me, lo, hi, md, n: comps.length };
    F("v-tool").value = `${hoodKey}; ${KIND[me.k]}; ${me.b} bed, ${me.ba} bath${me.s ? `, ${me.s} sq ft` : ""}${me.y ? `, built ${me.y}` : ""}${me.fl.length ? "; " + me.fl.map(k => FLAG_NAME[k]).join(", ") : ""}; ${F("e-cond").selectedOptions[0].text}. Similar homes asking ${moneyShort(lo)}–${moneyShort(hi)} (${comps.length} homes).`;
    if (F("e-addr").value.trim() && !F("v-addr").value) F("v-addr").value = F("e-addr").value.trim();
    F("v-type").value = KIND[me.k];
    if (!counted) { counted = true; stat("tool/value", "Home value tool"); }

    /* Competition */
    const shown = [...comps].sort((a, b) => b.w - a.w).map(c => c.h);
    remember(shown);
    F("comp-band").hidden = false;
    F("comp-h").textContent = `${shown.length} homes you'd compete with near ${hood.n}`;
    F("comps").innerHTML = shown.map(card).join("");
    F("comp-all").href = `/search.html?city=${encodeURIComponent(hood.c)}&area=${encodeURIComponent(hood.n)}&kind=${me.k}`;
    const now = Date.now(), days = all.filter(h => h.k === me.k && h.d && km(hood.cla, hood.cln, h.la, h.ln) < 3).map(h => (now - Date.parse(h.d)) / DAY);
    const near = all.filter(h => h.k === me.k && km(hood.cla, hood.cln, h.la, h.ln) < 3);
    const newWk = near.filter(h => h.d && now - Date.parse(h.d) < 7 * DAY).length;
    const hasDrops = all.some(h => h.w), drops = near.filter(h => h.w && h.w > h.p).length;
    const medDays = days.length ? Math.round(mid(days)) : null;
    F("pulse").innerHTML = `<h3 class="side-h3">Within 3 km of ${esc(hood.n)}</h3><dl class="side-stats">
      <div><dt>${PLURAL[me.k][0].toUpperCase() + PLURAL[me.k].slice(1)} for sale</dt><dd>${near.length.toLocaleString("en-CA")}</dd></div>
      <div><dt>New in 7 days</dt><dd>${newWk}</dd></div>
      ${hasDrops ? `<div><dt>Cut their price</dt><dd>${near.length ? Math.round(drops / near.length * 100) : 0}%</dd></div>` : ""}
      <div><dt>Typical time listed</dt><dd>${medDays == null ? "–" : medDays + " days"}</dd></div>
      <div><dt>Median asking</dt><dd>${near.length ? moneyShort(mid(near.map(h => h.p))) : "–"}</dd></div></dl>
      <p class="figs-note">Live from REALTOR.ca listings, updated every hour. Time listed counts days since each home came on the market.</p>`;
    $$("[data-rail]").forEach(b => b.onclick = () => F("comps").scrollBy({ left: +b.dataset.rail * F("comps").clientWidth * .8, behavior: "smooth" }));
  }
  let t; const soon = () => { clearTimeout(t); t = setTimeout(run, 180); };
  F("est-form").addEventListener("input", soon); F("est-form").addEventListener("change", soon);
  run();
})();
