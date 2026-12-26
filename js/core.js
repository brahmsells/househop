/* Home Sweet YEG core: settings, storage, formatting, plain-words search, listing cards,
   saved homes, the free-account gate, lead forms, cookie choices and CREA analytics.
   Every page loads this file. */
const SITE = {
  name: "Home Sweet YEG",
  agent: "Brahm Josan",
  brokerage: "LPT Realty",           // change on the day the licence moves to eXp Realty (logo, legal page too)
  phone: "587-987-0803",
  email: "brahmsells@gmail.com",
  alertsForm: "https://ac36601b.sibforms.com/serve/MUIFADREUGMi0Jidw7oUvo0vW_1N-4B4TWog6z0_4rFUYh-7YhECjz2on0b66aPbpMbrsMdS4gQWCLesW4JmatHQIJ3TAfHDW5zavtOVZUHcr9bB-KNeVylyB0OlNes9G4RX3RKC_51b1nP3UVsXHSyyQvQTRtsOaYiJBh0vPOxjhHj9zUbcf73xQ8YqXrRFrqyXcWspYzaGKDw2GQ",                    // Brevo sign-up form address for automatic alert emails; empty = alerts go to Brahm by email only
  formEndpoint: "https://formspree.io/f/xeakrwbl",   // same inbox as brahmsells.com
  accountsApi: "https://homesweetyeg-admin.brahmsells.workers.dev",   // sign-in codes, two-step sign-in and synced saved homes
  metaPixel: "",                     // Meta Pixel ID (numbers only); empty = no ad cookies, no banner
  googleAds: "",                     // "AW-123456789"
  ga4: "",                           // Google Analytics 4 ID, "G-XXXXXXX": loads only after statistics consent
  clarity: "",                       // Microsoft Clarity project ID (heatmaps): loads only after statistics consent
  googleAdsLeadLabel: "",            // the conversion label for "Lead"
  creaDestinationId: null,           // homesweetyeg.ca's own DDF destination ID, for CREA analytics (rule 5(c))
  rate: 0.045, years: 30             // example used for monthly costs
};
const CITIES = ["Edmonton", "St. Albert", "Sherwood Park", "Strathcona County", "Spruce Grove", "Stony Plain", "Leduc", "Beaumont", "Fort Saskatchewan", "Devon", "Morinville"];
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} if (SYNC_KEYS.includes(k) && window.acctChanged) window.acctChanged(); }
};
const SYNC_KEYS = ["hhSaved", "hhSearches", "hhCompare"];
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const money = n => n == null ? "" : "$" + Math.round(n).toLocaleString("en-CA");
const moneyShort = n => n >= 1e6 ? "$" + (n / 1e6).toFixed(n >= 1e7 ? 0 : 2).replace(/\.?0+$/, "") + "M" : "$" + Math.round(n / 1e3) + "K";
const KIND = { house: "House", attached: "Townhouse or duplex", condo: "Condo" };
const FLAG = { g: "Garage", s: "Suite", w: "Walkout", y: "Big yard", f: "Fireplace", n: "New build" };
const DAY = 864e5;
const age = h => h.d ? Math.max(0, Math.floor((Date.now() - Date.parse(h.d)) / DAY)) : 999;

/* Monthly cost: an estimate added by Brahm (not listing content), shown only when turned on */
const minimumDown = v => v <= 500000 ? v * .05 : v >= 1500000 ? v * .2 : 25000 + (v - 500000) * .1;
function payment(v, rate = SITE.rate, years = SITE.years, down = minimumDown(v)) {
  const share = down / v, premium = share >= .2 ? 0 : (share >= .15 ? .028 : share >= .1 ? .031 : .04);
  const loan = (v - down) * (1 + premium), m = Math.pow(1 + rate / 2, 1 / 6) - 1;
  return loan <= 0 ? 0 : loan * m / (1 - Math.pow(1 + m, -years * 12));
}
const monthly = h => payment(h.p) + (h.f || 0);

/* Quick collections */
const HOPS = [
  { key: "under-350k", name: "Under $350K", test: h => h.p <= 350000 },
  { key: "new-this-week", name: "New this week", test: h => age(h) <= 7 },
  { key: "price-drops", name: "Price drops", test: h => h.w > h.p, needsDrops: true },
  { key: "big-yards", name: "Big yards", test: h => (h.fl || "").includes("y") },
  { key: "suites", name: "Suites", test: h => (h.fl || "").includes("s") },
  { key: "walkouts", name: "Walkouts", test: h => (h.fl || "").includes("w") },
  { key: "new-builds", name: "New builds", test: h => (h.fl || "").includes("n") },
  { key: "open-houses", name: "Open houses", test: h => !!(h.oh && h.oh.length), needsOpen: true },
  { key: "first-home", name: "First-home ready", test: h => h.p <= 450000 && (h.b || 0) >= 2 && (!h.s || h.s >= 750) }
];

/* Plain-words search: turns "3 bed with a garage under $450k in Leduc" into filters.
   Runs in the browser only; nothing is sent anywhere. */
function parseWords(text, areaNames = []) {
  const t = " " + String(text || "").toLowerCase().replace(/,(?=\d{3})/g, "").replace(/[“”"]/g, " ") + " ";
  const out = { flags: [] };
  const amount = (n, unit) => { let v = parseFloat(n); if (/^k/.test(unit || "")) v *= 1e3; else if (/^m/.test(unit || "")) v *= 1e6; else if (v < 10000) v *= v < 10 ? 1e6 : 1e3; return Math.round(v); };
  const AMT = "\\$?\\s?(\\d+(?:\\.\\d+)?)\\s?(k|m|thousand|million|mil)?\\b";
  let m;
  if ((m = t.match(new RegExp(`(?:between|from)?\\s*${AMT}\\s*(?:-|–|to|and)\\s*${AMT}`))) && (m[2] || m[4] || /\$/.test(m[0]) || +m[1] > 99)) {
    out.min = amount(m[1], m[2] || m[4]); out.max = amount(m[3], m[4]);
  } else {
    if ((m = t.match(new RegExp(`(?:under|below|less than|max(?:imum)?|up to|<|no more than|cheaper than)\\s*${AMT}`)))) out.max = amount(m[1], m[2]);
    else if ((m = t.match(new RegExp(`${AMT}\\s*(?:or less|or under|max|and under)`)))) out.max = amount(m[1], m[2]);
    if ((m = t.match(new RegExp(`(?:over|above|more than|min(?:imum)?|at least|>|starting at)\\s*${AMT}`)))) out.min = amount(m[1], m[2]);
    if (out.max == null && out.min == null && (m = t.match(/\$\s?(\d+(?:\.\d+)?)\s?(k|m)?\b/))) out.max = amount(m[1], m[2]);
    else if (out.max == null && out.min == null && (m = t.match(/\b(\d+(?:\.\d+)?)\s?(k|m)\b/))) out.max = amount(m[1], m[2]);
  }
  const WORDN = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6 };
  if ((m = t.match(/\b(\d|one|two|three|four|five|six)\s*\+?\s*(?:-|\s)?(?:bed|beds|bedroom|bedrooms|bd|br|bdrm)\b/))) out.beds = WORDN[m[1]] || +m[1];
  if ((m = t.match(/\b(\d(?:\.5)?|one|two|three|four)\s*\+?\s*(?:-|\s)?(?:bath|baths|bathroom|bathrooms|ba)\b/))) out.baths = WORDN[m[1]] || +m[1];
  if (/\b(condo|condos|apartment|apartments|apt|loft)\b/.test(t)) out.kind = "condo";
  else if (/\b(townhouse|townhouses|townhome|townhomes|duplex|duplexes|row ?house|half duplex|attached)\b/.test(t)) out.kind = "attached";
  else if (/\b(detached|bungalows?|single family|acreage)\b/.test(t) || /\bhouses?\b/.test(t.replace(/\bhouses? for sale\b/g, ""))) out.kind = "house";
  if (/\bgarage\b/.test(t)) out.flags.push("g");
  if (/\b(suite|suites|mortgage helper|in-?law|legal suite|basement suite|second kitchen)\b/.test(t)) out.flags.push("s");
  if (/\bwalk ?-?outs?\b/.test(t)) out.flags.push("w");
  if (/\b(big|large|huge|fenced|big back|pie)[- ]?(yard|lot|backyard)s?\b|\byard\b/.test(t)) out.flags.push("y");
  if (/\bfireplace\b/.test(t)) out.flags.push("f");
  if (/\b(new build|new builds|new construction|brand new|newly built|new home)\b/.test(t)) out.flags.push("n");
  const norm = s => s.toLowerCase().replace(/\./g, "").replace(/\s+/g, " ");
  const tt = norm(t);
  const area = [...areaNames].sort((a, b) => b.length - a.length).find(a => a.length > 3 && new RegExp(`\\b${norm(a).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`).test(tt));
  const city = [...CITIES].sort((a, b) => b.length - a.length).find(c => new RegExp(`\\b${norm(c)}\\b`).test(tt) && !(c === "Edmonton" && area));
  if (area) { out.area = area; out.city = "Edmonton"; } else if (city) out.city = city;
  return out;
}
/* Sides of Edmonton, worked out from a home's map position: Central within about 4.5 km of downtown,
   the rest by direction from downtown. Only for homes inside the City of Edmonton. */
const SIDE_NAMES = { central: "Central", north: "North", northeast: "Northeast", southeast: "Southeast", southwest: "Southwest", west: "West" };
function sideOf(h) {
  if (h.c !== "Edmonton" || h.la == null || h.ln == null) return "";
  const dy = (h.la - 53.5444) * 111.2, dx = (h.ln + 113.4909) * 66.2, km = Math.hypot(dx, dy);
  if (km < 4.5) return "central";
  const b = (Math.atan2(dx, dy) * 180 / Math.PI + 360) % 360;
  return b < 20 || b >= 312 ? "north" : b < 105 ? "northeast" : b < 180 ? "southeast" : b < 238 ? "southwest" : "west";
}
/* Open house times, shown in Edmonton time: "Sun 2–4 PM" */
function ohParts(o) {
  const [day, st, en] = o, tz = { timeZone: "America/Edmonton" };
  const d = st && st.includes("T") ? new Date(st) : new Date(day + "T12:00:00-07:00");
  const wd = d.toLocaleDateString("en-CA", { weekday: "short", ...tz }), date = d.toLocaleDateString("en-CA", { month: "short", day: "numeric", ...tz });
  const t = x => x && x.includes("T") ? new Date(x).toLocaleTimeString("en-CA", { hour: "numeric", minute: "2-digit", ...tz }).replace(":00", "").replace(/\s?([ap])\.?m\.?/i, (m, a) => " " + a.toUpperCase() + "M") : "";
  return { wd, date, from: t(st), to: t(en) };
}
function ohShort(o) { const p = ohParts(o); return `${p.wd}${p.from ? " " + p.from.replace(/ [AP]M$/, "") + (p.to ? "–" + p.to : "") : ""}`; }
/* Distances (straight line, km) and the main places people commute to. Approximate points. */
function km(la1, ln1, la2, ln2) { const r = Math.PI / 180, a = Math.sin((la2 - la1) * r / 2) ** 2 + Math.cos(la1 * r) * Math.cos(la2 * r) * Math.sin((ln2 - ln1) * r / 2) ** 2; return 12742 * Math.asin(Math.sqrt(a)); }
const WORKPLACES = {
  downtown: ["Downtown Edmonton", 53.5444, -113.4909], uofa: ["University of Alberta", 53.5232, -113.5263], nait: ["NAIT", 53.5687, -113.5045],
  royalalex: ["Royal Alexandra Hospital", 53.5590, -113.4975], greynuns: ["Grey Nuns Hospital", 53.4625, -113.4300], misericordia: ["Misericordia Hospital", 53.5195, -113.6115],
  wem: ["West Edmonton Mall", 53.5225, -113.6242], airport: ["Edmonton International Airport", 53.3097, -113.5800], nisku: ["Nisku", 53.3370, -113.5260],
  refinery: ["Refinery Row (Strathcona)", 53.5310, -113.3640], acheson: ["Acheson", 53.5490, -113.7650], sherwood: ["Sherwood Park", 53.5412, -113.2957],
  heartland: ["Industrial Heartland (Fort Sask.)", 53.7400, -113.1500], cfb: ["CFB Edmonton (Namao)", 53.6650, -113.4700]
};
const SCHOOL_KM = { "500": 0.5, "1000": 1, "2000": 2 };
let SCHOOLS = null;
const loadSchools = () => SCHOOLS || (SCHOOLS = getJSON("/data/schools.json").then(d => d.schools || []).catch(() => []));
function nearestSchools(la, ln, list, n = 6) { return list.map(s => ({ ...s, d: km(la, ln, s.la, s.ln) })).sort((a, b) => a.d - b.d).slice(0, n); }
function inPoly(la, ln, poly) { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [ai, bi] = poly[i], [aj, bj] = poly[j]; if ((bi > ln) !== (bj > ln) && la < (aj - ai) * (ln - bi) / (bj - bi) + ai) c = !c; } return c; }
let CARD_EXTRA = null;   // a page can add a line to each card (the search page adds distance to work)
function describeFilters(f) {
  const bits = [];
  if (f.min && f.max) bits.push(["min,max", `${moneyShort(f.min)} to ${moneyShort(f.max)}`]);
  else if (f.max) bits.push(["max", `Under ${moneyShort(f.max)}`]);
  else if (f.min) bits.push(["min", `Over ${moneyShort(f.min)}`]);
  if (f.beds) bits.push(["beds", `${f.beds}+ beds`]);
  if (f.baths) bits.push(["baths", `${f.baths}+ baths`]);
  if (f.kind) bits.push(["kind", KIND[f.kind]]);
  if (f.side && SIDE_NAMES[f.side]) bits.push(["side", SIDE_NAMES[f.side] + " Edmonton"]);
  if (f.poly) bits.push(["poly", "Area you drew"]);
  if (f.work && WORKPLACES[f.work]) bits.push(["work", `Within ${f.wkm || 10} km of ${WORKPLACES[f.work][0]}`]);
  if (f.school && SCHOOL_KM[f.school]) bits.push(["school", `School within ${f.school === "500" ? "500 m" : SCHOOL_KM[f.school] + " km"}`]);
  if (f.area) bits.push(["area", f.area]);
  else if (f.city) bits.push(["city", f.city]);
  (f.flags || []).forEach(k => bits.push(["flag:" + k, FLAG[k]]));
  if (f.hop) { const h = HOPS.find(x => x.key === f.hop); if (h) bits.push(["hop", h.name]); }
  return bits;
}

/* Listing card. The brokerage and the REALTOR.ca logo (linked to the listing) are on every card. */
const BADGE = "https://www.realtor.ca/images/en-ca/powered_by_realtor.svg";
function badge(url) {
  return `<a class="rca" href="${esc(url)}" target="_blank" rel="noopener" aria-label="See this listing on REALTOR.ca"><img src="${BADGE}" alt="Powered by REALTOR.ca" width="90" height="28" loading="lazy" onerror="this.replaceWith('REALTOR.ca')"></a>`;
}
function facts(h) {
  return [h.b != null && `${h.b} bd`, h.ba && `${h.ba} ba`, h.s && `${h.s.toLocaleString("en-CA")} sq ft`, KIND[h.k] && h.k !== "house" ? KIND[h.k].split(" ")[0] : ""].filter(Boolean).join(" · ");
}
function card(h) {
  const saved = savedIds().includes(h.i);
  const tags = [age(h) <= 7 && `<span class="tag new">New</span>`, h.w > h.p && `<span class="tag drop">Price drop</span>`, h.oh && h.oh[0] && `<span class="tag open">Open ${esc(ohShort(h.oh[0]))}</span>`].filter(Boolean).join("");
  return `<article class="card" data-id="${esc(h.i)}">
    <a href="/home.html?id=${encodeURIComponent(h.i)}">
      <div class="ph">${h.ph ? `<img src="${esc(h.ph)}" alt="" loading="lazy" decoding="async">` : ""}<div class="tags">${tags}</div></div>
      <div class="body"><p class="price">${money(h.p)}${h.w > h.p ? `<span class="was">${money(h.w)}</span>` : ""}</p>
        <p class="facts">${esc(facts(h))}</p><p class="addr">${esc([h.a, h.pl || h.c || (h.n ? h.n + ", Edmonton" : "")].filter(Boolean).join(", ") || "Greater Edmonton")}</p>
        <p class="monthly">About ${money(monthly(h))}/mo* est.</p>${CARD_EXTRA ? CARD_EXTRA(h) : ""}</div>
    </a>
    <button class="save" type="button" data-save="${esc(h.i)}" aria-pressed="${saved}" aria-label="Save ${esc(h.a)}">${saved ? "♥" : "♡"}</button>
    <p class="by"><span>Listed by ${esc(h.o)}</span>${badge(h.u)}</p>
  </article>`;
}

/* Saved homes (kept in this browser) */
const savedIds = () => store.get("hhSaved", []);
function toggleSave(h) {
  const ids = savedIds(), data = store.get("hhSavedData", {});
  const on = !ids.includes(h.i);
  if (on) { ids.unshift(h.i); data[h.i] = h; } else { ids.splice(ids.indexOf(h.i), 1); delete data[h.i]; }
  store.set("hhSaved", ids); store.set("hhSavedData", data);
  $$(`[data-save="${CSS.escape(h.i)}"]`).forEach(b => { b.setAttribute("aria-pressed", on); b.textContent = b.classList.contains("save") ? (on ? "♥" : "♡") : (on ? "♥ Saved" : "♡ Save"); });
  return on;
}
const HOMES_BY_ID = new Map();
function remember(list) { list.forEach(h => HOMES_BY_ID.set(h.i, h)); }
document.addEventListener("click", e => {
  const b = e.target.closest("[data-save]"); if (!b) return;
  e.preventDefault();
  const h = HOMES_BY_ID.get(b.dataset.save) || store.get("hhSavedData", {})[b.dataset.save];
  if (h) { toggleSave(h); if (savedIds().includes(h.i)) savedToast(); }
});
function freeToast(n) {
  const t = document.createElement("div"); t.className = "saved-toast free-toast"; t.setAttribute("role", "status");
  t.innerHTML = `${n} free ${n === 1 ? "home" : "homes"} left. <button type="button">Unlock all, free</button>`;
  $("button", t).onclick = () => { t.remove(); openGate(null, "soft"); };
  document.body.append(t); setTimeout(() => t.remove(), 7000);
}
function savedToast() {
  $(".saved-toast")?.remove();
  const t = document.createElement("div"); t.className = "saved-toast"; t.setAttribute("role", "status");
  t.innerHTML = `♥ Saved. <a href="/me.html">See my homes</a>`;
  document.body.append(t); setTimeout(() => t.remove(), 3500);
}
/* Back to top, and "/" jumps to search */
document.addEventListener("DOMContentLoaded", () => {
  const up = document.createElement("button"); up.className = "to-top"; up.type = "button"; up.setAttribute("aria-label", "Back to top"); up.textContent = "↑";
  up.onclick = () => scrollTo({ top: 0, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  document.body.append(up);
  addEventListener("scroll", () => up.classList.toggle("on", scrollY > innerHeight * 1.5), { passive: true });
});
document.addEventListener("keydown", e => {
  if (e.key !== "/" || e.metaKey || e.ctrlKey || /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName)) return;
  const box = $("#q") || $('input[name="q"]');
  e.preventDefault(); if (box) box.focus(); else location.href = "/search.html";
});

/* Recently viewed + the free account: 2 homes free, a skippable welcome on the 3rd, required from the 6th */
const GATE_AFTER = 2, GATE_HARD = 5;
function viewed(h) {
  const v = store.get("hhViewed", []).filter(x => x.i !== h.i);
  v.unshift(h); store.set("hhViewed", v.slice(0, 30));
}
const joined = () => !!store.get("hhJoined", false);
function mustJoin(id) {
  if (joined()) return false;
  const seen = store.get("hhViewed", []);
  if (seen.some(x => x.i === id) || seen.length < GATE_AFTER) return false;
  if (seen.length >= GATE_HARD) return "hard";
  return store.get("hhSkipped", false) ? false : "soft";
}
function freeLeft() { return joined() ? null : Math.max(0, GATE_HARD - store.get("hhViewed", []).length); }

/* Estimated monthly payments: added information, shown only when turned on */
function monthlyToggle() {
  const on = v => { document.documentElement.classList.toggle("show-monthly", v); $$("[data-monthly]").forEach(x => x.setAttribute("aria-pressed", v)); store.set("hhMonthly", v); };
  $$("[data-monthly]").forEach(b => b.addEventListener("click", () => on(b.getAttribute("aria-pressed") !== "true")));
  on(store.get("hhMonthly", true));
}

/* CREA Analytics (DDF® rule 5(c)): a "view" event when a listing is opened */
function logView(id) {
  const dest = SITE.creaDestinationId;
  if (!dest || !/^\d+$/.test(String(id))) return;
  let uid = store.get("hhUuid", "");
  if (!uid) { uid = (crypto.randomUUID ? crypto.randomUUID() : String(Math.random()).slice(2) + Date.now()) + "-" + dest; store.set("hhUuid", uid); }
  const q = new URLSearchParams({ ListingID: id, DestinationID: dest, EventType: "view", UUID: uid, ReferralURL: location.href, LanguageId: 1 });
  new Image().src = `https://analytics.crea.ca/LogEvents.svc/LogEvents?${q}`;
}

/* Lead source: which ad or site brought the visitor, added to every form. Kept 90 days, in this browser only. */
const leadSource = (() => {
  const q = new URLSearchParams(location.search), keys = ["utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content", "gclid", "gbraid", "wbraid", "fbclid"];
  const now = {}; keys.forEach(k => { if (q.get(k)) now[k] = q.get(k).slice(0, 120); });
  let saved = store.get("hhSrc", null);
  if (saved && Date.now() - saved.at > 90 * DAY) saved = null;
  const ref = document.referrer && !document.referrer.includes(location.hostname) ? new URL(document.referrer).hostname : "";
  if (Object.keys(now).length || (!saved && ref)) { saved = { at: Date.now(), page: location.pathname, ref, ...now }; store.set("hhSrc", saved); }
  if (!saved) return "Direct or unknown";
  const ad = saved.gclid || saved.gbraid || saved.wbraid ? "Google Ads" : saved.fbclid ? "Meta (Facebook/Instagram)" : "";
  return [ad, saved.utm_source && `source ${saved.utm_source}`, saved.utm_medium && `medium ${saved.utm_medium}`, saved.utm_campaign && `campaign ${saved.utm_campaign}`,
    saved.utm_term && `keyword ${saved.utm_term}`, !ad && !saved.utm_source && saved.ref && `from ${saved.ref}`, `first page ${saved.page}`].filter(Boolean).join(", ");
})();

/* Forms: every form[data-send] goes to the same inbox as brahmsells.com, marked "Source: Home Sweet YEG" */
function wireForm(form, onDone) {
  if (form.dataset.wired) return; form.dataset.wired = "1";
  for (const [name, label, value] of [["site", "Source", "Home Sweet YEG (homesweetyeg.ca)"], ["lead_source", "Lead source", leadSource], ["page", "Page", location.pathname + location.search]]) {
    const i = document.createElement("input"); i.type = "hidden"; i.name = name; i.dataset.label = label; i.value = value; form.append(i);
  }
  const p = store.get("hhProfile", {});
  ["name", "email", "phone"].forEach(k => { const el = form.elements.namedItem(k); if (el && !el.value && p[k]) el.value = p[k]; });
  form.addEventListener("submit", async e => {
    e.preventDefault();
    const status = $(".status", form);
    const say = (text, tone = "ok") => { status.dataset.tone = tone; status.textContent = text; };
    if (form.elements.company?.value) return;
    $$("[aria-invalid]", form).forEach(i => i.removeAttribute("aria-invalid"));
    const bad = $$("input, select, textarea", form).find(i => !i.checkValidity());
    if (bad) { bad.setAttribute("aria-invalid", "true"); bad.focus(); return say(bad.dataset.need || "Please check this field.", "error"); }
    const oneOf = $$("[data-oneof]", form);
    if (oneOf.length && !oneOf.some(i => i.value.trim())) { oneOf[0].setAttribute("aria-invalid", "true"); oneOf[0].focus(); return say(oneOf[0].dataset.need, "error"); }
    const data = new FormData(form); data.delete("company");
    const button = $("button[type=submit]", form); button.disabled = true; say("Sending…");
    try {
      const who = [data.get("name"), data.get("phone") || data.get("email")].filter(Boolean).join(" · ");
      const via = { tiktok: "TikTok", "facebook-marketplace": "Marketplace", facebook: "Facebook", instagram: "Instagram", youtube: "YouTube", google: "Google" }[(store.get("hhSrc", {}) || {}).utm_source] || ((store.get("hhSrc", {}) || {}).gclid ? "Google Ads" : "");
      const subj = `${form.dataset.send}${who ? " · " + who : ""} (Home Sweet YEG${via ? " · via " + via : ""})`;
      data.append("subject", subj); data.append("_subject", subj);
      const r = await fetch(SITE.formEndpoint, { method: "POST", body: data, headers: { Accept: "application/json" } });
      if (!r.ok) throw new Error(r.status);
      const prof = { ...store.get("hhProfile", {}) };
      ["name", "email", "phone"].forEach(k => { const v = data.get(k); if (v) prof[k] = String(v); });
      store.set("hhProfile", prof);
      const alertSignup = /alert/i.test(form.dataset.send || "") && SITE.alertsForm;
      if (alertSignup) sendToAlerts(form, data);
      say((form.dataset.done || "Sent. We'll be in touch soon.") + (alertSignup ? " Check your inbox and tap the confirm link. Your alerts start the next morning." : ""));
      adEvent(form.hasAttribute("data-newsletter") ? "CompleteRegistration" : "Lead", data); stat("lead/" + (form.dataset.send || "form").toLowerCase().replace(/\W+/g, "-"));
      if (form.dataset.file) {
        $(".ready", form)?.remove();
        const box = document.createElement("div"); box.className = "ready panel"; box.tabIndex = -1;
        box.innerHTML = `<b>Your download is ready.</b> <a class="btn small" href="${form.dataset.file}" download target="_blank" rel="noopener">Download the ${esc(form.dataset.fileName || "guide")} (PDF)</a>`;
        status.before(box); box.focus();
      }
      onDone && onDone(data);
    } catch { say(`That didn't go through. Try again, or text ${SITE.phone}.`, "error"); }
    button.disabled = false;
  });
}

/* Automatic alerts: the sign-up also goes to the alert list (Brevo), with the search written as plain filters.
   Brevo sends a confirmation email first (double opt-in), so only people who confirm get alerts. */
function alertQuery(form, data) {
  const s = String(data.get("search") || "");
  if (s.includes("?")) return s.slice(s.indexOf("?") + 1);
  const q = new URLSearchParams();
  const area = String(data.get("area") || "");
  if (area && !/anywhere/i.test(area)) q.set("place", /edmonton/i.test(area) ? "Edmonton" : area.split(/\s*\/\s*/).join("|"));
  else if (s && !/home page/i.test(s)) {
    // Plain words from the "Tell me what you're looking for" box become real alert filters
    const w = parseWords(s);
    const where = w.area || w.city;
    if (where) q.set("place", where);
    if (w.min) q.set("min", w.min); if (w.max) q.set("max", w.max);
    if (w.beds) q.set("beds", w.beds); if (w.baths) q.set("baths", w.baths); if (w.kind) q.set("kind", w.kind);
    if (w.flags.length) q.set("fl", w.flags.join(""));
    q.set("note", s.slice(0, 160));
  }
  const budget = String(data.get("budget") || "").replace(/[^\d]/g, "");
  if (budget && !/over/i.test(data.get("budget"))) q.set("max", budget);
  const beds = String(data.get("beds") || "").replace(/\D/g, ""); if (beds) q.set("beds", beds);
  const type = String(data.get("type") || "");
  if (/house$/i.test(type) || /^house/i.test(type)) q.set("kind", "house"); else if (/town|duplex|attached/i.test(type)) q.set("kind", "attached"); else if (/condo|apartment/i.test(type)) q.set("kind", "condo");
  return q.toString();
}
function sendToAlerts(form, data) {
  const b = new FormData();
  b.append("EMAIL", data.get("email") || ""); b.append("FIRSTNAME", String(data.get("name") || "").split(" ")[0]);
  b.append("SEARCH", alertQuery(form, data)); b.append("SITE", "homesweetyeg"); b.append("email_address_check", ""); b.append("locale", "en"); b.append("html_type", "simple");
  fetch(SITE.alertsForm, { method: "POST", body: b, mode: "no-cors" }).catch(() => {});
}

/* After someone confirms their alert email, Brevo sends them to homesweetyeg.ca/?alerts=confirmed */
document.addEventListener("DOMContentLoaded", () => {
  if (new URLSearchParams(location.search).get("alerts") !== "confirmed") return;
  const t = document.createElement("div"); t.className = "saved-toast"; t.setAttribute("role", "status");
  t.innerHTML = `✓ You're confirmed. New matching homes will come to your inbox each morning. <a href="/search.html">Keep searching</a>`;
  document.body.append(t); setTimeout(() => t.remove(), 9000);
  history.replaceState(null, "", location.pathname);
  stat("alerts/confirmed");
});

function wireGate() {
  const g = $("#gate"), form = g && $("form.gate-step1", g); if (!form || form.dataset.gateWired) return; form.dataset.gateWired = 1;
  const finish = () => { store.set("hhJoined", true); g.classList.add("done"); setTimeout(() => { g._close && g._close(); g._after && g._after(); }, 1100); };
  getJSON("/data/summary.json").then(s => { $$("[data-gl=count]", g).forEach(e => e.textContent = s.count.toLocaleString("en-CA")); $$("[data-gl=new]", g).forEach(e => e.textContent = s.newWeek.toLocaleString("en-CA")); }).catch(() => {});
  const two = $("form.gate-step2", g);
  let email = "";
  wireForm(form, async data => {
    if (data && data.get && data.get("consent")) { try { sendToAlerts(form, data); } catch {} }
    email = String(data?.get?.("email") || "");
    // A real account: email a code. If the account service isn't available, the free account still works on this device.
    try {
      await ACCT.api("/start", { email, name: String(data.get("name") || ""), phone: String(data.get("phone") || "") });
      $("[data-gate-to]", g).textContent = email; form.hidden = true; two.hidden = false; setTimeout(() => $("#g-code").focus(), 60);
    } catch { finish(); }
  });
  const code = $("#g-code");
  code.addEventListener("input", () => { code.value = code.value.replace(/\D/g, "").slice(0, 6); if (code.value.length === 6) two.requestSubmit(); });
  two.addEventListener("submit", async e => {
    e.preventDefault(); const st = $(".status", two);
    st.textContent = "Checking…"; st.dataset.tone = "";
    try {
      const r = await ACCT.api("/verify", { email, code: code.value });
      if (r.need2fa) { location.href = "/login.html?next=" + encodeURIComponent(location.pathname + location.search); return; }
      await ACCT.signedIn(r.token, r.user); stat("account/created"); if (r.isNew) adEvent("CompleteRegistration", null); finish();
    } catch (err) { st.textContent = err.message; st.dataset.tone = "err"; code.select(); }
  });
  $("[data-gate-skip]", g).onclick = finish;
}
document.addEventListener("DOMContentLoaded", wireGate);
/* Free account dialog: a welcome, not a wall. Soft: "Maybe later" keeps you browsing. Hard: required to see more homes. */
function openGate(after, mode = "hard") {
  const g = $("#gate"); if (!g) return after && after();
  g.dataset.mode = mode; g.hidden = false; document.documentElement.classList.add("gated");
  requestAnimationFrame(() => g.classList.add("open"));
  const left = $("[data-left]", g); if (left) left.textContent = mode === "soft" ? `You can look at ${GATE_HARD - GATE_AFTER - 1} more homes without one.` : "";
  const close = () => { g.classList.remove("open"); setTimeout(() => { g.hidden = true; document.documentElement.classList.remove("gated"); }, 380); };
  g._after = after; g._close = close;
  wireGate();
  stat("gate/" + mode);
  setTimeout(() => $("input[name=email]", g)?.focus({ preventScroll: true }), 420);
  g.onkeydown = e => { if (e.key === "Escape" && g.dataset.mode === "soft") $("[data-gate-back]", g).click(); };
  const gx = $(".gate-x", g); if (gx) gx.onclick = () => $("[data-gate-back]", g).click();
  $("[data-gate-back]", g).onclick = () => { if (g.dataset.mode === "soft") { store.set("hhSkipped", true); stat("gate/skip"); close(); after && after(); } else location.href = "/search.html"; };
}

/* Ads only after consent (same rules as brahmsells.com) */
function consent() { return store.get("hhAds", null); }
/* With advertising consent only: on a lead, Meta Advanced Matching and Google enhanced conversions get the
   email and phone the visitor just typed (the tags hash them before sending) so the ad that brought them
   can be credited. Disclosed in the privacy and cookie policy. Never listing details. */
function adEvent(name, data) {
  if (consent() !== "yes") return;
  const em = String(data?.get?.("email") || "").trim().toLowerCase(), ph = String(data?.get?.("phone") || "").replace(/\D/g, "");
  const phone = ph ? (ph.length === 10 ? "1" + ph : ph) : "";
  const id = String(SITE.metaPixel || "").replace(/\D/g, "");
  if (window.fbq) {
    if (id && (em || phone)) window.fbq("init", id, { ...(em && { em }), ...(phone && { ph: phone }) });
    window.fbq("track", name, { content_category: "Home Sweet YEG" });
  }
  const g = SITE.googleAds.trim(), label = SITE.googleAdsLeadLabel.trim();
  if (window.gtag) {
    if (em || phone) window.gtag("set", "user_data", { ...(em && { email: em }), ...(phone && { phone_number: "+" + phone }) });
    if (g && label && name === "Lead") window.gtag("event", "conversion", { send_to: `${g}/${label}` });
  }
}
function adSignal(name, category) {
  if (consent() !== "yes") return;
  if (window.fbq) window.fbq("track", name, category ? { content_category: category } : {});
  if (window.gtag) window.gtag("event", name === "Search" ? "search" : name === "Contact" ? "contact" : "view_item_list", category ? { item_list_name: category } : {});
}
(function ads() {
  return;   // replaced by js/consent.js (statistics and advertising choices)
  const id = String(SITE.metaPixel || "").replace(/\D/g, ""), gid = /^AW-\d+$/.test(SITE.googleAds.trim()) ? SITE.googleAds.trim() : "";
  const load = () => {
    if (id && !window.fbq) {
      !function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};
      if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version="2.0";n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;
      s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,"script","https://connect.facebook.net/en_US/fbevents.js");
      window.fbq("init", id); window.fbq("track", "PageView");
    }
    if (gid && !window.gtag) {
      const t = document.createElement("script"); t.async = true; t.src = `https://www.googletagmanager.com/gtag/js?id=${gid}`; document.head.append(t);
      window.dataLayer = window.dataLayer || []; window.gtag = function () { window.dataLayer.push(arguments); };
      window.gtag("consent", "default", { ad_storage: "granted", ad_user_data: "granted", ad_personalization: "granted", analytics_storage: "denied" });
      window.gtag("js", new Date()); window.gtag("config", gid, { allow_enhanced_conversions: true });
    }
    if (/search|area/.test(location.pathname)) adSignal("ViewContent", "Home Sweet YEG search");
    document.addEventListener("click", e => { if (e.target.closest('a[href^="tel:"], a[href^="sms:"]')) adSignal("Contact", "Home Sweet YEG"); });
  };
  function ask(manage) {
    $(".cookie-ask")?.remove();
    const box = document.createElement("div");
    box.className = "cookie-ask"; box.setAttribute("role", "dialog"); box.setAttribute("aria-label", "Cookie choices");
    box.innerHTML = `<p class="cookie-t">Your privacy, your choice</p>
      <p>Essential storage keeps Home Sweet YEG working, and we count visits without cookies. With your OK, Google and Meta advertising cookies let us show you homes and tips you'd actually want on Google, Facebook and Instagram, and see which ads help. You can change this anytime. <a href="/legal.html#cookies">Cookie policy</a></p>
      <div class="cookie-prefs" hidden>
        <label class="cookie-row"><span><b>Essential</b>Saved homes, your account and this choice. Always on.</span><input type="checkbox" checked disabled aria-label="Essential, always on"></label>
        <label class="cookie-row"><span><b>Statistics</b>Visit counts by GoatCounter, with no cookies and no profile of you. Always on.</span><input type="checkbox" checked disabled aria-label="Statistics, always on"></label>
        <label class="cookie-row"><span><b>Advertising</b>Google and Meta. Off unless you turn it on.</span><input type="checkbox" class="cookie-ads"></label>
      </div>
      <div class="cookie-actions"><button type="button" class="cookie-manage">Manage choices</button><button type="button" class="cookie-save" hidden>Save choices</button>
        <button type="button" class="cookie-no">Essential only</button><button type="button" class="cookie-yes">Accept all</button></div><button class="pop-x" type="button" aria-label="Close: essential cookies only"></button>`;
    const decide = v => { const had = consent() === "yes"; store.set("hhAds", v); box.remove(); if (v === "yes") load(); else if (had) location.reload(); };
    const prefs = $(".cookie-prefs", box), chk = $(".cookie-ads", box);
    chk.checked = consent() === "yes";
    const open = () => { prefs.hidden = false; $(".cookie-manage", box).hidden = true; $(".cookie-save", box).hidden = false; };
    $(".cookie-manage", box).onclick = open;
    $(".cookie-save", box).onclick = () => decide(chk.checked ? "yes" : "no");
    $(".cookie-yes", box).onclick = () => decide("yes");
    $(".cookie-no", box).onclick = () => decide("no");
    $(".pop-x", box).onclick = () => decide("no");
    document.body.append(box); if (manage) open();
  }
  window.cookieChoices = () => (id || gid) ? ask(true) : alert("Home Sweet YEG uses no advertising cookies right now. Only essential storage and cookie-free visit counts.");
  if (!id && !gid) return;
  const c = consent(); if (c === "yes") load(); else if (c !== "no") ask();
})();

/* Page chrome: menu, footer cookie button, forms on the page */
document.addEventListener("DOMContentLoaded", () => {
  const btn = $(".menu-btn"), nav = $(".nav");
  // Phone menu: the Menu button turns into an × in the top right corner while it's open; Esc, a tap outside or a link closes it
  const setMenu = o => { nav.classList.toggle("open", o); btn.setAttribute("aria-expanded", o); btn.classList.toggle("is-x", o); btn.setAttribute("aria-label", o ? "Close menu" : "Open menu"); btn.textContent = o ? "" : "Menu"; document.documentElement.classList.toggle("menu-on", o); };
  btn?.addEventListener("click", () => setMenu(!nav.classList.contains("open")));
  if (btn && nav) {
    document.addEventListener("keydown", e => { if (e.key === "Escape" && nav.classList.contains("open")) { setMenu(false); btn.focus(); } });
    document.addEventListener("click", e => { if (nav.classList.contains("open") && !e.target.closest(".nav, .menu-btn")) setMenu(false); });
    nav.addEventListener("click", e => { if (e.target.closest("a")) setMenu(false); });
  }
  $$("[data-cookies]").forEach(b => b.addEventListener("click", () => window.cookieChoices()));
  $$("form[data-send]").forEach(f => { if (!f.closest("#gate")) wireForm(f); });
  monthlyToggle();
  const cur = location.pathname.replace(/index\.html$/, "");
  $$(".nav a").forEach(a => { if (a.getAttribute("href") === cur) a.setAttribute("aria-current", "page"); });
});
async function getJSON(url) { const r = await fetch(url, { cache: "no-cache" }); if (!r.ok) throw new Error(r.status); return r.json(); }
/* Listings older than 24 hours are hidden (CREA DDF® refresh rule) */
const fresh = d => d && Date.now() - Date.parse(d.updated) < DAY + 3 * 36e5;

/* The hop between pages: granite doors close with the engraved logo, the next page loads,
   and the doors open onto the sky as the homes float in. Skipped for reduced motion. */
const LOGO_MARK = () => ($(".logo .logo-svg")?.outerHTML || "");
function doors(state) {
  let d = $(".doors");
  if (!d) { d = document.createElement("div"); d.className = "doors"; d.setAttribute("aria-hidden", "true"); d.innerHTML = `<i class="l"></i><i class="r"></i><div class="mark">${LOGO_MARK()}</div>`; document.body.append(d); }
  return d;
}
(function () {
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let arriving = false;
  try { if (sessionStorage.getItem("hhRise")) { sessionStorage.removeItem("hhRise"); arriving = !calm; document.documentElement.classList.add("rise"); } } catch {}
  if (arriving) document.addEventListener("DOMContentLoaded", () => {
    const d = doors(); d.classList.add("shut");
    requestAnimationFrame(() => setTimeout(() => { d.classList.add("opening"); d.classList.remove("shut"); setTimeout(() => d.remove(), 1500); }, 560));
  });
  function hop(url) {
    if (calm) { location.href = url; return; }
    try { sessionStorage.setItem("hhRise", "1"); } catch {}
    const d = doors(); void d.offsetWidth; d.classList.add("shut");
    setTimeout(() => { location.href = url; }, 980);
  }
  document.addEventListener("click", e => {
    const a = e.target.closest("a[data-hop-to]");
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
    e.preventDefault(); hop(a.href);
  });
  document.addEventListener("submit", e => {
    const f = e.target.closest("form[data-hop-to]"); if (!f) return;
    e.preventDefault(); hop(f.action + "?" + new URLSearchParams(new FormData(f)).toString());
  });
  addEventListener("pageshow", e => { if (e.persisted) $$(".doors").forEach(v => v.remove()); });
})();

/* Scroll reveal and count-up. Elements with data-reveal float in when they reach the screen. */
function reveal() {
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const els = $$("[data-reveal]:not(.seen)");
  if (calm || !("IntersectionObserver" in window)) { els.forEach(e => e.classList.add("seen")); return; }
  const io = reveal.io ||= new IntersectionObserver(list => list.forEach(x => {
    if (!x.isIntersecting) return;
    const el = x.target, sibs = [...el.parentElement.children].filter(c => c.hasAttribute("data-reveal"));
    el.style.transitionDelay = Math.min(sibs.indexOf(el), 8) * 60 + "ms";
    el.classList.add("seen"); io.unobserve(el);
  }), { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });
  els.forEach(e => io.observe(e));
}
function countUp(el, to, fmt = n => Math.round(n).toLocaleString("en-CA")) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) { el.textContent = fmt(to); return; }
  const t0 = performance.now(), dur = 1100;
  const step = t => { const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3); el.textContent = fmt(to * e); if (k < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}
document.addEventListener("DOMContentLoaded", () => { reveal(); document.documentElement.classList.add("loaded"); });

/* The Home Sweet YEG house: the logo mark, bobbing gently while things load. */
const BUNNY = `<svg class="bunny" viewBox="0 4 100 86" aria-hidden="true"><path fill="currentColor" d="M6 42 L50 10 L94 42 L89 48 L50 20 L11 48 Z M29 38.1 L38 31.6 V84 H29 Z M62 31.6 L71 38.1 V84 H62 Z M38 52.5 H44 V58.5 H38Z M56 52.5 H62 V58.5 H56Z"/><path fill="#C9973A" d="M50.00 53.34C50.00 48.78 42.02 48.02 42.02 53.72C42.02 57.90 46.58 60.56 50.00 63.60C53.42 60.56 57.98 57.90 57.98 53.72C57.98 48.02 50.00 48.78 50.00 53.34Z"/></svg>`;
const hopLoader = (text = "Searching Edmonton listings…") => `<div class="hop-loader" role="status"><div class="hop-ring"><span class="hop-spin">${BUNNY}</span></div><p>${esc(text)}</p></div>`;
document.addEventListener("DOMContentLoaded", () => {
  $$("[data-loader]").forEach(el => { el.innerHTML = hopLoader(el.dataset.loader); });
});
/* Tapping a home: a little bunny runs in circles while the page loads */
document.addEventListener("click", e => {
  const a = e.target.closest('a[href^="/home.html"]');
  if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.button || e.target.closest("[data-save]")) return;
  $(".hop-toast")?.remove();
  const t = document.createElement("div"); t.className = "hop-toast"; t.setAttribute("role", "status");
  t.innerHTML = `<span class="hop-ring small"><span class="hop-spin">${BUNNY}</span></span> Opening…`;
  document.body.append(t);
});
addEventListener("pageshow", () => $(".hop-toast")?.remove());

/* Listing terms of use (CREA DDF® rule 6(d), enhanced browse-wrap): on the first visit a notice
   links to the terms and asks the visitor to agree or dismiss before carrying on. */
(function () {
  if (store.get("hhTerms", false)) return;
  const show = () => {
    if ($(".terms-ask")) return;
    const box = document.createElement("div");
    box.className = "terms-ask"; box.setAttribute("role", "dialog"); box.setAttribute("aria-label", "Terms of use");
    box.innerHTML = `<p><b>Before you start.</b> Home Sweet YEG shows listings from REALTOR.ca under CREA's rules. They're for your personal, non-commercial use, and copying or scraping them isn't allowed. By using this site you agree to the <a href="/legal.html#listings">Terms of Use</a>.</p>
      <div class="terms-actions"><a class="btn small ghost" href="/legal.html#listings">Read the terms</a><button class="btn small" type="button" data-ok>I agree</button></div><button class="pop-x" type="button" aria-label="Close"></button>`;
    box.querySelector("[data-ok]").onclick = () => { store.set("hhTerms", true); box.remove(); };
    box.querySelector(".pop-x").onclick = () => { store.set("hhTerms", true); box.remove(); };
    document.body.append(box);
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", show); else show();
})();

/* Cookie-free statistics (GoatCounter events): which searches, collections and buttons people use.
   Counts only: no cookies, no names, no emails, no listing details. Always on, disclosed in the cookie policy. */
function stat(path, title) {
  try { if (window.goatcounter?.count) window.goatcounter.count({ path: "event/" + path, title: title || path, event: true }); } catch {}
}
/* Which homes people open: one event per listing, titled with its public address */
if (/\/home\.html$/.test(location.pathname)) {
  const id = new URLSearchParams(location.search).get("id");
  if (id) { const go = () => { const t = (document.title || "").split(" · ")[0]; stat("home/" + id.replace(/[^\w-]/g, "").slice(0, 40), t); }; addEventListener("load", () => setTimeout(go, 1500)); }
}
document.addEventListener("click", e => {
  const a = e.target.closest("[data-hop], .chip[data-hop], a.btn, button.btn, .hoptile, .finder .tabs a, [data-save], a[href^='tel:'], a[href^='sms:'], .note-card, .town, .trend a");
  if (!a) return;
  const label = a.dataset.hop ? "collection/" + a.dataset.hop : a.matches("[data-save]") ? "save-home" : a.matches("a[href^='tel:']") ? "call" : a.matches("a[href^='sms:']") ? "text"
    : "click/" + (a.textContent || "").trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 40);
  stat(label);
});
let statSearch = 0;
document.addEventListener("change", e => { if (e.target.closest("#filters") && statSearch++ < 5) stat("filter/" + (e.target.name || "x")); });
document.addEventListener("submit", e => { if (e.target.closest("#ask, .finder form, .ask, form.say")) stat("search/plain-words"); });
document.addEventListener("focusin", e => { const f = e.target.closest("form[data-send]"); if (f && !f.dataset.started) { f.dataset.started = 1; stat("form-start/" + (f.dataset.send || "form").toLowerCase().replace(/\W+/g, "-")); } });

/* A gentle nudge: only on listings, search and area pages, after real interest (60% of the page), offer new-listing alerts once a week.
   Never on top of the free-account box, never for people who already signed up. */
(function () {
  if (!/home\.html|search\.html|\/area\//.test(location.pathname) || store.get("hhJoined", false) || store.get("hhNudged", 0) > Date.now() - 7 * DAY) return;
  let shown = false;
  const show = () => {
    if (shown || $("#gate:not([hidden])") || $(".terms-ask")) return; shown = true; store.set("hhNudged", Date.now());
    const n = document.createElement("div"); n.className = "nudge welcome panel"; n.setAttribute("role", "dialog"); n.setAttribute("aria-label", "New listing alerts");
    n.innerHTML = `<button class="x" type="button" aria-label="Close">×</button><div class="inner"><b>Want the next great home first?</b><p>We send new listings that match what you're after. Free, stop anytime.</p>
      <form class="form" data-send="Home alert (pop-up)" data-done="You're set. Matching homes will come to your inbox."><input type="hidden" name="search" data-label="Search" value="${esc(location.pathname + location.search)}">
      <div class="oneline"><input name="email" type="email" placeholder="you@email.com" autocomplete="email" required aria-label="Email" data-need="Please add an email address."><button class="btn go" type="submit">Send me homes</button></div>
      <label class="consent"><input type="checkbox" name="consent" value="Yes" data-label="Email consent">Also send the Home Notes newsletter from Brahm Josan (LPT Realty). Optional.</label>
      <input class="hp" name="company" tabindex="-1" autocomplete="off" aria-hidden="true"><p class="status" role="status"></p></form></div>`;
    document.body.append(n); wireForm($("form", n)); $(".x", n).onclick = () => n.remove(); stat("nudge/shown");
  };
  addEventListener("scroll", () => { if (scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight) > .6) show(); }, { passive: true });
})();

/* Cream (default) and royal navy. Cream is the default; a choice is remembered across pages and visits. */
(() => {
  const root = document.documentElement, KEY = "hhTheme2";
  const get = () => { try { return localStorage.getItem(KEY); } catch { return null; } };
  const meta = () => document.querySelector('meta[name="theme-color"]');
  const apply = (dark, animate) => {
    if (animate) { root.classList.add("theme-shift"); setTimeout(() => root.classList.remove("theme-shift"), 360); }
    if (dark) root.dataset.theme = "dark"; else delete root.dataset.theme;
    meta()?.setAttribute("content", dark ? "#0B1424" : "#F7F4EF");
  };
  apply(get() === "dark", false);
  document.addEventListener("DOMContentLoaded", () => {
    const b = document.createElement("button");
    b.type = "button"; b.className = "theme-disc";
    const label = () => { const d = root.dataset.theme === "dark"; b.setAttribute("aria-label", d ? "Switch to light mode" : "Switch to dark mode"); b.setAttribute("aria-pressed", String(d)); b.title = d ? "Light mode" : "Dark mode"; };
    label();
    b.addEventListener("click", () => {
      const dark = root.dataset.theme !== "dark";
      b.classList.add("turn");
      setTimeout(() => { apply(dark, true); label(); b.classList.remove("turn"); }, 140);
      try { localStorage.setItem(KEY, dark ? "dark" : "light"); } catch {}
      if (typeof stat === "function") stat(dark ? "theme/dark" : "theme/light");
    });
    document.body.append(b);
    // On phones the round button is hidden (it sat over the search), so the menu carries the switch
    const nav = $("#nav");
    if (nav) {
      const m = document.createElement("button"); m.type = "button"; m.className = "nav-theme";
      const ml = () => { const d = root.dataset.theme === "dark"; m.textContent = d ? "Light mode" : "Dark mode"; m.setAttribute("aria-pressed", String(d)); };
      ml(); m.addEventListener("click", () => { b.click(); setTimeout(ml, 160); });
      b.addEventListener("click", () => setTimeout(ml, 160));
      nav.append(m);
    }
    // A quiet hint, once, for people whose device prefers dark
    if (false) {
      let seen = false; try { seen = !!localStorage.getItem("hhThemeHint"); } catch {}
      if (!seen) {
        const h = document.createElement("div"); h.className = "theme-hint"; h.setAttribute("role", "status"); h.textContent = "Dark mode is here";
        document.body.append(h);
        setTimeout(() => h.classList.add("on"), 2200);
        setTimeout(() => { h.classList.remove("on"); setTimeout(() => h.remove(), 500); }, 7800);
        try { localStorage.setItem("hhThemeHint", "1"); } catch {}
      }
    }
  });
})();

/* "Create free account" anywhere opens the welcome sheet in place, instead of leaving the page */
document.addEventListener("click", e => {
  const a = e.target.closest('a.join, a[href="/me.html#join"], [data-join]');
  if (!a || joined() || !$("#gate")) return;
  e.preventDefault(); openGate(null, "soft");
});


/* ===== Accounts: sign in with an emailed code, optional two-step sign-in, saved homes synced across devices.
   The account service runs at SITE.accountsApi. Only a random sign-in token is kept in this browser. ===== */
const ACCT = {
  token() { try { return localStorage.getItem("hhAuth") || ""; } catch { return ""; } },
  setToken(t) { try { t ? localStorage.setItem("hhAuth", t) : localStorage.removeItem("hhAuth"); } catch {} },
  async api(path, body, method) {
    const r = await fetch(SITE.accountsApi + "/auth" + path, { method: method || (body ? "POST" : "GET"), headers: { "content-type": "application/json", ...(ACCT.token() ? { Authorization: "Bearer " + ACCT.token() } : {}) }, body: body ? JSON.stringify(body) : undefined });
    const j = await r.json().catch(() => ({ error: "Something went wrong. Please try again." }));
    if (r.status === 401 && ACCT.token() && path !== "/verify" && path !== "/verify2") { ACCT.setToken(""); ACCT.header(null); }
    if (!r.ok) throw Object.assign(new Error(j.error || "Something went wrong."), { status: r.status });
    return j;
  },
  user: null,
  header(u) {
    $$("[data-signin]").forEach(a => { a.textContent = u ? (u.name ? u.name.split(" ")[0] : "Account") : "Sign in"; a.href = u ? "/account.html" : "/login.html"; a.classList.toggle("is-in", !!u); });
    if (u) { $$("a.join").forEach(a => a.hidden = true); store.set("hhJoined", true); }
  },
  // Only listing numbers, saved searches and the compare list go to the account; listing details stay in this browser (CREA DDF rules)
  local() { return { saved: store.get("hhSaved", []), searches: store.get("hhSearches", []), compare: store.get("hhCompare", []) }; },
  merge(server) {
    const l = ACCT.local(), s = server || {};
    const saved = [...new Set([...(s.saved || []), ...l.saved])].slice(0, 300);

    const seen = new Set(), searches = [...l.searches, ...(s.searches || [])].filter(x => x && !seen.has(x.q) && seen.add(x.q)).slice(0, 30);
    const compare = [...new Set([...l.compare, ...(s.compare || [])])].slice(0, 3);
    return { saved, searches, compare };
  },
  apply(d) { const was = window.acctChanged; window.acctChanged = null; store.set("hhSaved", d.saved); store.set("hhSearches", d.searches); store.set("hhCompare", d.compare); window.acctChanged = was; },
  async signedIn(token, user) {
    ACCT.setToken(token); ACCT.user = user; ACCT.header(user);
    const d = ACCT.merge(user.data); ACCT.apply(d);
    try { await ACCT.api("/data", { data: d }, "PUT"); } catch {}
    const p = store.get("hhProfile", {}); if (user.name && !p.name) store.set("hhProfile", { ...p, name: user.name, email: user.email });
  }
};
(function () {
  let t = null;
  window.acctChanged = () => { if (!ACCT.token()) return; clearTimeout(t); t = setTimeout(() => ACCT.api("/data", { data: ACCT.local() }, "PUT").catch(() => {}), 1500); };
  document.addEventListener("DOMContentLoaded", async () => {
    if (!ACCT.token()) return;
    ACCT.header({ name: store.get("hhProfile", {}).name || "" });
    try {
      const { user } = await ACCT.api("/me");
      ACCT.user = user; ACCT.header(user);
      const d = ACCT.merge(user.data);
      if (JSON.stringify(d) !== JSON.stringify(ACCT.local())) ACCT.apply(d);
      if (JSON.stringify(d) !== JSON.stringify(user.data || {})) ACCT.api("/data", { data: d }, "PUT").catch(() => {});
      document.dispatchEvent(new CustomEvent("acct", { detail: user }));
    } catch {}
  });
})();

/* ===== The app: install Home Sweet YEG on a phone's home screen ===== */
(function () {
  if ("serviceWorker" in navigator && location.protocol === "https:") addEventListener("load", () => navigator.serviceWorker.register("/sw.js").catch(() => {}));
  const standalone = matchMedia("(display-mode: standalone)").matches || navigator.standalone;
  if (standalone) { document.documentElement.classList.add("in-app"); if (!sessionStorage.getItem("hhAppSeen")) { sessionStorage.setItem("hhAppSeen", 1); stat("app/open"); } return; }
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) && !/crios|fxios/i.test(navigator.userAgent);
  let prompt = null;
  const show = () => $$("[data-app]").forEach(b => b.hidden = false);
  addEventListener("beforeinstallprompt", e => { e.preventDefault(); prompt = e; show(); });
  addEventListener("appinstalled", () => { stat("app/installed"); $$("[data-app]").forEach(b => b.hidden = true); });
  document.addEventListener("DOMContentLoaded", () => {
    const nav = $("#nav"); if (!nav) return;
    const b = document.createElement("button"); b.type = "button"; b.className = "nav-app"; b.dataset.app = ""; b.hidden = true; b.textContent = "Get the app";
    nav.append(b);
    if (ios) show();
    b.addEventListener("click", async () => {
      stat("app/tap");
      if (prompt) { prompt.prompt(); const r = await prompt.userChoice.catch(() => null); prompt = null; if (r && r.outcome === "accepted") b.hidden = true; return; }
      const box = document.createElement("div"); box.className = "app-how"; box.setAttribute("role", "dialog"); box.setAttribute("aria-label", "Add Home Sweet YEG to your home screen");
      box.innerHTML = `<button class="pop-x" type="button" aria-label="Close"></button><b>Add Home Sweet YEG to your home screen</b>
        <ol><li>Tap the <b>Share</b> button at the bottom of Safari (the square with an arrow).</li><li>Choose <b>Add to Home Screen</b>.</li><li>Tap <b>Add</b>. It opens like an app, full screen.</li></ol>`;
      document.body.append(box); $(".pop-x", box).onclick = () => box.remove();
    });
  });
})();
