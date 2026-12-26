/* Cookie choices. Three kinds: essential (always), statistics with cookies (Google Analytics 4, Microsoft Clarity)
   and advertising (Google Ads, Meta). Nothing that sets cookies loads until the visitor says yes.
   Cookie-free GoatCounter counts always run. IDs live in SITE (core.js); empty IDs mean nothing loads and no banner shows. */
(function consentChoices() {
  const id = String(SITE.metaPixel || "").replace(/\D/g, ""), gid = /^AW-\d+$/.test(String(SITE.googleAds || "").trim()) ? SITE.googleAds.trim() : "";
  const ga4 = /^G-[A-Z0-9]+$/.test(String(SITE.ga4 || "").trim()) ? SITE.ga4.trim() : "";
  const clar = /^[a-z0-9]{6,14}$/.test(String(SITE.clarity || "").trim()) ? SITE.clarity.trim() : "";
  const hasAds = !!(id || gid), hasStats = !!(ga4 || clar);
  const stats = () => store.get("hhStats", null);
  const gtagBase = () => {
    if (window.gtag) return;
    window.dataLayer = window.dataLayer || []; window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag("consent", "default", { ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied", analytics_storage: "denied", wait_for_update: 500 });
    const t = document.createElement("script"); t.async = true; t.src = `https://www.googletagmanager.com/gtag/js?id=${ga4 || gid}`; document.head.append(t);
    window.gtag("js", new Date());
  };
  const load = () => {
    const ads = consent() === "yes", st = stats() === "yes";
    if ((ads && gid) || (st && ga4)) {
      gtagBase();
      window.gtag("consent", "update", { ad_storage: ads ? "granted" : "denied", ad_user_data: ads ? "granted" : "denied", ad_personalization: ads ? "granted" : "denied", analytics_storage: st ? "granted" : "denied" });
      if (st && ga4 && !window.__ga4) { window.__ga4 = 1; window.gtag("config", ga4); }
      if (ads && gid && !window.__aw) { window.__aw = 1; window.gtag("config", gid, { allow_enhanced_conversions: true }); }
    }
    if (st && clar && !window.clarity) {
      (function (c, l, a, r, i, t, y) { c[a] = c[a] || function () { (c[a].q = c[a].q || []).push(arguments); }; t = l.createElement(r); t.async = 1; t.src = "https://www.clarity.ms/tag/" + i; y = l.getElementsByTagName(r)[0]; y.parentNode.insertBefore(t, y); })(window, document, "clarity", "script", clar);
      window.clarity("consent");
    }
    if (ads && id && !window.fbq) {
      !function (f, b, e, v, n, t, s) { if (f.fbq) return; n = f.fbq = function () { n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments); };
        if (!f._fbq) f._fbq = n; n.push = n; n.loaded = !0; n.version = "2.0"; n.queue = []; t = b.createElement(e); t.async = !0; t.src = v;
        s = b.getElementsByTagName(e)[0]; s.parentNode.insertBefore(t, s); }(window, document, "script", "https://connect.facebook.net/en_US/fbevents.js");
      window.fbq("init", id); window.fbq("track", "PageView");
    }
    if (ads) {
      if (/search|area|side/.test(location.pathname)) adSignal("ViewContent", "Home Sweet YEG search");
      if (!window.__adClick) { window.__adClick = 1; document.addEventListener("click", e => { if (e.target.closest('a[href^="tel:"], a[href^="sms:"]')) adSignal("Contact", "Home Sweet YEG"); }); }
    }
  };
  function ask(manage) {
    $(".cookie-ask")?.remove();
    const box = document.createElement("div");
    box.className = "cookie-ask"; box.setAttribute("role", "dialog"); box.setAttribute("aria-label", "Cookie choices");
    box.innerHTML = `<p class="cookie-t">Your privacy, your choice</p>
      <p>Essential storage keeps Home Sweet YEG working, and we count visits without cookies. With your OK, we also use cookies to see how the site is used so we can improve it${hasAds ? ", and to show you homes and tips you'd actually want on Google, Facebook and Instagram" : ""}. Change this anytime. <a href="/legal.html#cookies">Cookie policy</a></p>
      <div class="cookie-prefs" hidden>
        <label class="cookie-row"><span><b>Essential</b>Saved homes, your account and this choice. Always on.</span><input type="checkbox" checked disabled aria-label="Essential, always on"></label>
        <label class="cookie-row"><span><b>Visit counts</b>GoatCounter, with no cookies and no profile of you. Always on.</span><input type="checkbox" checked disabled aria-label="Visit counts, always on"></label>
        ${hasStats ? `<label class="cookie-row"><span><b>Statistics</b>${[ga4 && "Google Analytics", clar && "Microsoft Clarity (how pages are scrolled and tapped)"].filter(Boolean).join(" and ")}. Off unless you turn it on.</span><input type="checkbox" class="cookie-stats"></label>` : ""}
        ${hasAds ? `<label class="cookie-row"><span><b>Advertising</b>${[gid && "Google", id && "Meta"].filter(Boolean).join(" and ")}. Off unless you turn it on.</span><input type="checkbox" class="cookie-ads"></label>` : ""}
      </div>
      <div class="cookie-actions"><button type="button" class="cookie-manage">Manage choices</button><button type="button" class="cookie-save" hidden>Save choices</button>
        <button type="button" class="cookie-no">Essential only</button><button type="button" class="cookie-yes">Accept all</button></div><button class="pop-x" type="button" aria-label="Close: essential cookies only"></button>`;
    const decide = (a, st) => {
      const had = consent() === "yes" || stats() === "yes";
      store.set("hhAds", a); store.set("hhStats", st); box.remove();
      stat(`consent/${a === "yes" ? "ads" : "no-ads"}-${st === "yes" ? "stats" : "no-stats"}`);
      if (a === "yes" || st === "yes") load(); else if (had) location.reload();
    };
    const prefs = $(".cookie-prefs", box), ca = $(".cookie-ads", box), cs = $(".cookie-stats", box);
    if (ca) ca.checked = consent() === "yes";
    if (cs) cs.checked = stats() === "yes";
    const open = () => { prefs.hidden = false; $(".cookie-manage", box).hidden = true; $(".cookie-save", box).hidden = false; };
    $(".cookie-manage", box).onclick = open;
    $(".cookie-save", box).onclick = () => decide(ca && ca.checked ? "yes" : "no", cs && cs.checked ? "yes" : "no");
    $(".cookie-yes", box).onclick = () => decide("yes", "yes");
    $(".cookie-no", box).onclick = () => decide("no", "no");
    $(".pop-x", box).onclick = () => decide("no", "no");
    document.body.append(box); if (manage) open();
  }
  window.cookieChoices = () => (hasAds || hasStats) ? ask(true) : alert("Home Sweet YEG uses no cookies for statistics or advertising right now. Only essential storage and cookie-free visit counts.");
  if (!hasAds && !hasStats) return;
  if (consent() === "yes" || stats() === "yes") load();
  if ((hasAds && consent() == null) || (hasStats && stats() == null)) ask();
})();

/* Cookie-free insight (GoatCounter events, counts only, no names or emails): how far people read,
   how long they stay, what they search for (as filter types, never the words typed), and which links they leave by. */
(function insight() {
  const page = location.pathname.replace(/\.html$/, "").replace(/^\/$/, "/home").replace(/\/$/, "") || "/home";
  const key = page.replace(/^\//, "").replace(/\//g, "-").slice(0, 40);
  // Scroll depth, once per page view
  const marks = [50, 90], hit = new Set();
  addEventListener("scroll", () => {
    const pct = (scrollY + innerHeight) / Math.max(1, document.documentElement.scrollHeight) * 100;
    marks.forEach(m => { if (pct >= m && !hit.has(m)) { hit.add(m); stat(`read/${key}/${m}`); } });
  }, { passive: true });
  // Engaged time: counted only while the tab is visible
  let seen = 0, last = Date.now(); const steps = [30, 120, 300], done = new Set();
  const tick = () => { if (document.visibilityState === "visible") seen += (Date.now() - last) / 1000; last = Date.now(); steps.forEach(t => { if (seen >= t && !done.has(t)) { done.add(t); stat(`time/${key}/${t < 60 ? t + "s" : t / 60 + "m"}`); } }); };
  setInterval(tick, 5000); document.addEventListener("visibilitychange", () => { last = Date.now(); });
  // Leaving to REALTOR.ca, a brokerage, Google Maps or social
  document.addEventListener("click", e => {
    const a = e.target.closest("a[href^='http']"); if (!a) return;
    try { const h = new URL(a.href).host.replace(/^www\./, ""); if (h !== location.host.replace(/^www\./, "")) stat("out/" + h.slice(0, 40)); } catch {}
  });
  // What people search for: the kinds of filters in use (price band, beds, type, area), not the words they typed
  let lastQ = "";
  const searchSeen = () => {
    if (!/search/.test(page)) return;
    const q = new URLSearchParams(location.search); if (q.toString() === lastQ) return; lastQ = q.toString();
    const band = v => v < 300e3 ? "under-300k" : v < 400e3 ? "300-400k" : v < 500e3 ? "400-500k" : v < 700e3 ? "500-700k" : v < 1e6 ? "700k-1m" : "1m-plus";
    if (q.get("max")) stat("want/max-" + band(+q.get("max")));
    if (q.get("beds")) stat("want/beds-" + q.get("beds"));
    if (q.get("kind")) stat("want/type-" + q.get("kind"));
    const place = q.get("area") || q.get("city"); if (place) stat("want/place-" + place.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 30));
    if (q.get("side")) stat("want/side-" + q.get("side"));
    (q.get("fl") || "").split("").forEach(f => FLAG[f] && stat("want/feature-" + FLAG[f].toLowerCase().replace(/\s+/g, "-")));
    if (q.get("work")) stat("want/near-work-" + q.get("work"));
    if (q.get("school")) stat("want/near-school");
    if (q.get("poly")) stat("want/drawn-area");
  };
  let t = null; const debounced = () => { clearTimeout(t); t = setTimeout(searchSeen, 4000); };
  const rs = history.replaceState; history.replaceState = function () { const r = rs.apply(this, arguments); debounced(); return r; };
  addEventListener("load", debounced);
  // A page that wasn't found
  if (/404/.test(document.title) || document.querySelector("[data-404]")) stat("broken/" + (location.pathname + location.search).slice(0, 60));
})();
