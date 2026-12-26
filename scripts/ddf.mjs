// Home Sweet YEG: pulls every Greater Edmonton listing from the REALTOR.ca DDF® Web API
// (homesweetyeg.ca's own National Shared Pool feed) and writes, into the published copy only:
//   data/index.json      every home, short form, for search and the map
//   data/home/<id>.json  one file per home, with all photos and the full remarks
//   data/summary.json    counts and newest homes for the home page
//   area/<slug>/         one static page per neighbourhood or town (for Google)
//   sitemap.xml
// Runs every hour on GitHub Actions. Node 20+, no packages.
//
// Credentials come only from the repository secrets DDF_USERNAME and DDF_PASSWORD.
// They are never written to a file or printed. Listings are never saved in git.
// CREA DDF® display rules supported here: every listing keeps its listing brokerage
// and REALTOR.ca link, listings that may not be shown online are left out, data is
// refreshed at least every 24 hours, and remarks are never shortened or changed.

import { writeFile, readFile, mkdir } from "node:fs/promises";
import path from "node:path";

const TOKEN_URL = "https://identity.crea.ca/connect/token";
const API = "https://ddfapi.realtor.ca/odata/v1";
const CITIES = [
  "Edmonton", "St. Albert", "Sherwood Park", "Strathcona County", "Spruce Grove",
  "Stony Plain", "Leduc", "Beaumont", "Fort Saskatchewan", "Devon", "Morinville"
];
const cityFromUrl = u => { const s = String(u || "").toLowerCase(); return CITIES.find(c => s.includes("-" + c.toLowerCase().replace(/[^a-z]+/g, "-") + "-") || s.endsWith("-" + c.toLowerCase().replace(/[^a-z]+/g, "-"))) || ""; };
const MAX_READ = 12000, MAX_AREAS = 90, MIN_AREA = 5;
const SITE_URL = "https://homesweetyeg.ca";

const ROOT = process.env.SITE_OUT || new URL("../_site/", import.meta.url).pathname;
const DATA = path.join(ROOT, "data");

const { DDF_USERNAME: id, DDF_PASSWORD: secret } = process.env;
async function write(file, text) { await mkdir(path.dirname(file), { recursive: true }); await writeFile(file, text); }
if (!id || !secret) {
  // Emergency stop: with either secret deleted, publish the site with no listings at all.
  const stamp = new Date().toISOString();
  await write(path.join(DATA, "index.json"), JSON.stringify({ updated: stamp, count: 0, homes: [] }));
  await write(path.join(DATA, "summary.json"), JSON.stringify({ updated: stamp, count: 0, newWeek: 0, drops: 0, newest: [], areas: [] }));
  const basic = ["", "search.html", "city.html", "report.html", "calculator.html", "value.html", "about.html", "guide.html", "collaborate.html", "legal.html"];
  await write(path.join(ROOT, "sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
    basic.map(p => `  <url><loc>${SITE_URL}/${p}</loc><lastmod>${stamp.slice(0, 10)}</lastmod></url>`).join("\n") + "\n</urlset>\n");
  console.log("DDF secrets missing: publishing without listings.");
  process.exit(0);
}
function fail(msg) { console.error("::error::" + msg); process.exit(1); }

async function token() {
  const body = new URLSearchParams({ client_id: id, client_secret: secret, grant_type: "client_credentials", scope: "DDFApi_Read" });
  const r = await fetch(TOKEN_URL, { method: "POST", body, headers: { "Content-Type": "application/x-www-form-urlencoded" } });
  if (!r.ok) fail(`CREA sign-in was refused (HTTP ${r.status}). Check the feed is active and the secrets are correct.`);
  return (await r.json()).access_token;
}
async function get(url, bearer) {
  for (let attempt = 1; attempt <= 3; attempt++) {
    const r = await fetch(url, { headers: { Authorization: `Bearer ${bearer}`, Accept: "application/json" } });
    if (r.ok) return r.json();
    if (r.status === 429 || r.status >= 500) { await new Promise(res => setTimeout(res, 2000 * attempt)); continue; }
    throw new Error(`HTTP ${r.status} for ${url.replace(API, "")}: ${(await r.text()).slice(0, 300)}`);
  }
  throw new Error(`Gave up on ${url.replace(API, "")}`);
}

const q = s => `'${s.replace(/'/g, "''")}'`;
const cityFilter = CITIES.map(c => `City eq ${q(c)}`).join(" or ");
const FIELDS = [
  "ListingKey", "ListingId", "ListPrice", "UnparsedAddress", "UnitNumber", "StreetNumber", "StreetName", "StreetSuffix",
  "City", "StateOrProvince", "PostalCode", "SubdivisionName", "CityRegion", "BedroomsTotal", "BathroomsTotalInteger",
  "BathroomsPartial", "LivingArea", "LivingAreaUnits", "PropertySubType", "StandardStatus", "YearBuilt", "PublicRemarks",
  "ListOfficeKey", "ListingURL", "Latitude", "Longitude", "OriginalEntryTimestamp", "ModificationTimestamp",
  "InternetEntireListingDisplayYN", "AssociationFee", "AssociationFeeFrequency", "Media"
];

async function readAll(bearer, fields) {
  const start = `${API}/Property?$filter=${encodeURIComponent(`StateOrProvince eq 'Alberta' and (${cityFilter})`)}` +
    `&$orderby=${encodeURIComponent("OriginalEntryTimestamp desc")}&$top=100`;
  let url = fields ? `${start}&$select=${fields.join(",")}` : start, rows = [];
  while (url && rows.length < MAX_READ) {
    const page = await get(url, bearer);
    rows = rows.concat(page.value || []);
    url = page["@odata.nextLink"] || null;
  }
  return rows;
}
async function readProperties(bearer) {
  // Price drops need the original asking price. Ask for it only if this feed has it.
  let fields = FIELDS;
  try { await get(`${API}/Property?$top=1&$select=ListingKey,OriginalListPrice`, bearer); fields = [...FIELDS, "OriginalListPrice"]; }
  catch (e) { console.log("This feed has no OriginalListPrice: the Price drops collection stays hidden.", e.message.slice(0, 160)); }
  try { return await readAll(bearer, fields); }
  catch (e) { console.log("Retrying without $select:", e.message); return readAll(bearer, null); }
}
async function officeNames(keys, bearer) {
  const names = {}, list = [...new Set(keys.filter(Boolean))];
  let i = 0;
  async function worker() {
    while (i < list.length) {
      const key = list[i++];
      try { names[key] = (await get(`${API}/Office/${encodeURIComponent(key)}?$select=OfficeName`, bearer)).OfficeName || ""; }
      catch { names[key] = ""; }
    }
  }
  await Promise.all(Array.from({ length: 6 }, worker));
  return names;
}

const address = p => p.UnparsedAddress ? p.UnparsedAddress.replace(/\s+/g, " ").trim()
  : [p.UnitNumber ? `#${p.UnitNumber}` : "", [p.StreetNumber, p.StreetName, p.StreetSuffix].filter(Boolean).join(" ")].filter(Boolean).join(" ");
function photos(p, max) {
  const m = (p.Media || []).filter(x => x && x.MediaURL && (!x.MediaCategory || /photo/i.test(x.MediaCategory)));
  m.sort((a, b) => (b.PreferredPhotoYN === true) - (a.PreferredPhotoYN === true) || (a.Order ?? 999) - (b.Order ?? 999));
  return m.slice(0, max).map(x => x.MediaURL);
}
function cleanUrl(u) {
  if (!u) return "";
  if (!/^https?:\/\//i.test(u)) u = "https://" + u.replace(/^\/+/, "");
  try { const x = new URL(u); [...x.searchParams.keys()].filter(k => k.startsWith("utm_")).forEach(k => x.searchParams.delete(k)); return x.toString(); }
  catch { return ""; }
}
const sqft = p => !p.LivingArea ? 0 : Math.round(/met|m2|m²/i.test(p.LivingAreaUnits || "") ? p.LivingArea * 10.7639 : p.LivingArea);
const kind = p => {
  const text = `${p.UnparsedAddress || ""} ${p.PropertySubType || ""} ${p.PublicRemarks || ""}`;
  if (p.UnitNumber || /^#/.test(p.UnparsedAddress || "") || /\b(apartment|condo(minium)? unit)\b/i.test(text)) return "condo";
  if (/\b(town ?house|town ?home|row ?house|half[- ]duplex|duplex|attached home|villa)\b/i.test(text)) return "attached";
  return "house";
};
const feeMonthly = p => {
  const f = +p.AssociationFee || 0; if (!f) return 0;
  const s = (p.AssociationFeeFrequency || "monthly").toLowerCase();
  return Math.round(s.startsWith("ann") || s.startsWith("year") ? f / 12 : s.startsWith("quart") ? f / 3 : f);
};
// Features found in the listing's own words. Shown as filters, never as claims.
const thisYear = new Date().getFullYear();
const RX = {
  g: [/\b(attached|detached|double|single|oversized|heated|tandem|triple)[- ](car )?garage\b|\bgarage\b/i, /\bno garage\b|\bgarage (pad|potential)\b|\broom for a garage\b/i],
  s: [/\b(legal|secondary|basement|garden|in-law|nanny|mortgage helper) suite\b|\bseparate (side |rear )?entrance\b|\btwo kitchens\b|\bsecond kitchen\b/i],
  w: [/\bwalk[- ]?out\b/i],
  y: [/\b(huge|large|big|oversized|massive|pie[- ]shaped|deep|private|fenced) (back ?yard|yard|lot)\b|\bpie lot\b/i],
  f: [/\bfireplace\b/i],
  n: [/\b(new construction|newly built|brand[- ]new (home|build|house|townhouse|condo|duplex)|new build|never (been )?lived in|builder'?s? warranty|new home warranty|to be built|under construction|pre-?construction)\b/i]
};
const flags = p => {
  const t = p.PublicRemarks || "";
  let f = Object.entries(RX).filter(([, [yes, no]]) => yes.test(t) && !(no && no.test(t))).map(([k]) => k).join("");
  if (!f.includes("n") && p.YearBuilt && p.YearBuilt >= thisYear - 1) f += "n";
  return f;
};
const clean = s => (s || "").trim();
const areaOf = p => [p.SubdivisionName, p.CityRegion].map(clean).find(a => a && !/^(none|n\/a|unknown|other)$/i.test(a))?.replace(/\s*\((edmonton|st\.? albert|sherwood park|leduc)\)\s*$/i, "") || "";
const slug = s => s.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/&/g, " and ").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/* ---------- read ---------- */
const bearer = await token();
const rows = await readProperties(bearer);
console.log(`Read ${rows.length} records from DDF.`);
if (!rows.length) {
  // Help diagnose an empty result: is the feed empty, or just not carrying these cities?
  try {
    const sample = await get(`${API}/Property?$top=50&$select=City,StateOrProvince`, bearer);
    const seen = [...new Set((sample.value || []).map(p => `${p.City} (${p.StateOrProvince})`))];
    console.log(`Feed sample: ${(sample.value || []).length} records. Cities: ${seen.join(", ") || "none"}`);
  } catch (e) { console.log("Sample check failed:", e.message); }
}
// Residential only (Brahm is a residential real estate associate). CREA's DDF® gives each listing a
// PropertySubType: only "Single Family" (houses, townhouses, duplexes, condos) is kept. Commercial,
// business, industrial, office, retail, farm, vacant land, parking, recreational and multi-family
// buildings are all left out. A listing with no type is left out too.
const RESIDENTIAL = /^single[- ]family$/i;
const COMMERCIAL_WORDS = /\b(business for sale|turn-?key business|franchise opportunity|restaurant for sale|commercial (property|building) for sale|industrial (property|building|bay|land)|warehouse for sale|zoned (commercial|industrial))\b/i;
const typeCount = {};
rows.forEach(p => { const t = p.PropertySubType || "(none)"; typeCount[t] = (typeCount[t] || 0) + 1; });
console.log("Property types in the feed: " + Object.entries(typeCount).sort((a, b) => b[1] - a[1]).map(([t, n]) => `${t} ${n}`).join(", "));
const eligible = rows
  .filter(p => RESIDENTIAL.test((p.PropertySubType || "").trim()) && !COMMERCIAL_WORDS.test(p.PublicRemarks || ""))
  .filter(p => p.InternetEntireListingDisplayYN !== false)
  .filter(p => !p.StandardStatus || /active/i.test(p.StandardStatus))
  .filter(p => p.ListPrice >= 30000 && p.ListingURL);   // for sale only: rentals (monthly rent as the price) are left out
const offices = await officeNames(eligible.map(p => p.ListOfficeKey), bearer);

const full = eligible.map(p => ({
  id: String(p.ListingKey), mls: p.ListingId || "", url: cleanUrl(p.ListingURL),
  price: p.ListPrice, was: p.OriginalListPrice > p.ListPrice ? p.OriginalListPrice : null,
  address: address(p), city: clean(p.City) || cityFromUrl(p.ListingURL), area: areaOf(p), postal: clean(p.PostalCode).slice(0, 3),
  beds: p.BedroomsTotal ?? null,
  baths: (p.BathroomsTotalInteger ?? 0) + (p.BathroomsPartial ? p.BathroomsPartial * 0.5 : 0) || null,
  size: sqft(p) || null, type: p.PropertySubType || "", kind: kind(p), year: p.YearBuilt || null,
  fee: feeMonthly(p) || null, flags: flags(p), photos: photos(p, 40), office: offices[p.ListOfficeKey] || "",
  remarks: p.PublicRemarks || "", lat: p.Latitude ?? null, lng: p.Longitude ?? null,
  listed: (p.OriginalEntryTimestamp || "").slice(0, 10), modified: p.ModificationTimestamp || ""
})).filter(l => l.office && l.url && /^[\w-]+$/.test(l.id));   // never show a listing without its brokerage
if (!full.length) {
  // If the live site already has homes, stop here so they stay up. If it has none yet
  // (a brand-new feed that CREA hasn't filled), publish the empty site quietly instead of failing every hour.
  let live = 0;
  try { live = (await (await fetch(`${SITE_URL}/data/summary.json`, { cache: "no-store" })).json()).count || 0; } catch {}
  if (live) fail("No listings came back. Nothing was published, so the last good version stays up.");
  const stamp0 = new Date().toISOString();
  await write(path.join(DATA, "index.json"), JSON.stringify({ updated: stamp0, count: 0, homes: [] }));
  await write(path.join(DATA, "summary.json"), JSON.stringify({ updated: stamp0, count: 0, newWeek: 0, drops: 0, newest: [], areas: [] }));
  console.log("::warning::The CREA feed returned no listings yet. Publishing without homes; the next hourly run will try again.");
  process.exit(0);
}

/* Price history: Home Sweet YEG remembers each active listing's asking prices between hourly runs, in a private
   build cache (PRICE_CACHE), never in git. Homes no longer in the feed are dropped from it at once. */
const PRICE_CACHE = process.env.PRICE_CACHE || "";
let book = {};
if (PRICE_CACHE) { try { book = JSON.parse(await readFile(PRICE_CACHE, "utf8")); } catch {} }
const today = new Date().toISOString().slice(0, 10);
const nextBook = {};
for (const l of full) {
  const h = book[l.id] || { first: today, prices: [[today, l.price]] };
  const last = h.prices[h.prices.length - 1];
  if (last[1] !== l.price) h.prices.push([today, l.price]);
  h.prices = h.prices.slice(-12);
  nextBook[l.id] = h;
  const peak = Math.max(...h.prices.map(x => x[1]));
  if (!l.was && peak > l.price) { l.was = peak; }
  if (h.prices.length > 1) {
    const prev = h.prices[h.prices.length - 2];
    l.change = { from: prev[1], on: h.prices[h.prices.length - 1][0] };
  }
  l.history = h.prices;
  l.tracked = h.first;
}
if (PRICE_CACHE) { await mkdir(path.dirname(PRICE_CACHE), { recursive: true }); await writeFile(PRICE_CACHE, JSON.stringify(nextBook)); }
console.log(`Price history: ${Object.values(nextBook).filter(h => h.prices.length > 1).length} homes with a price change.`);

/* Open houses from the DDF® OpenHouse resource, the next 14 days only. If this feed has none, nothing changes. */
try {
  const ids = new Set(full.map(l => l.id)), byKey = {};
  const todayISO = new Date().toISOString().slice(0, 10), until = new Date(Date.now() + 14 * 864e5).toISOString().slice(0, 10);
  let url = `${API}/OpenHouse?$filter=${encodeURIComponent(`OpenHouseDate ge ${todayISO}`)}&$top=100`, n = 0, pages = 0;
  while (url && pages++ < 60) {
    const page = await get(url, bearer);
    for (const o of page.value || []) {
      const key = String(o.ListingKey || ""); if (!ids.has(key)) continue;
      const day = String(o.OpenHouseDate || o.OpenHouseStartTime || "").slice(0, 10);
      if (!day || day < todayISO || day > until || /cancel/i.test(o.OpenHouseStatus || "")) continue;
      (byKey[key] ||= []).push([day, o.OpenHouseStartTime || "", o.OpenHouseEndTime || ""]); n++;
    }
    url = page["@odata.nextLink"] || null;
  }
  for (const l of full) if (byKey[l.id]) l.openHouses = byKey[l.id].sort((a, b) => (a[1] || a[0]).localeCompare(b[1] || b[0])).slice(0, 4);
  console.log(`Open houses: ${n} in the next 14 days.`);
} catch (e) { console.log("Open houses not available from this feed:", String(e.message).slice(0, 200)); }

/* How each home's asking price per square foot compares with similar homes in the same place (added information) */
const ppsfGroups = {};
const keyOf = l => `${l.city === "Edmonton" && l.area ? l.area + ", Edmonton" : l.city}|${l.kind}`;
full.forEach(l => { if (l.size >= 400) (ppsfGroups[keyOf(l)] ||= []).push(l.price / l.size); });
const med = v => { const s2 = [...v].sort((a, b) => a - b), m = s2.length >> 1; return s2.length % 2 ? s2[m] : (s2[m - 1] + s2[m]) / 2; };
full.forEach(l => { const g = ppsfGroups[keyOf(l)]; if (l.size >= 400 && g && g.length >= 5) l.compare = { ppsf: Math.round(l.price / l.size), median: Math.round(med(g)), n: g.length }; });

/* Areas: Edmonton by neighbourhood, every other community as a whole */
const placeOf = l => l.city === "Edmonton" && l.area ? `${l.area}, Edmonton` : l.city;
const short = l => ({
  i: l.id, m: l.mls, u: l.url, p: l.price, w: l.was, a: l.address, c: l.city, n: l.area, pl: placeOf(l), b: l.beds, ba: l.baths, s: l.size,
  k: l.kind, t: l.type, y: l.year, f: l.fee, fl: l.flags, ph: l.photos[0] || "", np: l.photos.length, o: l.office,
  la: l.lat != null ? +(+l.lat).toFixed(5) : null, ln: l.lng != null ? +(+l.lng).toFixed(5) : null, d: l.listed,
  ...(l.openHouses ? { oh: l.openHouses.slice(0, 2) } : {})
});
const homes = full.map(short);

const median = v => { if (!v.length) return null; const s = [...v].sort((a, b) => a - b), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const now = Date.now(), DAY = 864e5;
const daysOn = h => h.d ? Math.max(0, Math.round((now - Date.parse(h.d)) / DAY)) : null;
const groups = {};
homes.forEach(h => (groups[h.pl] ||= []).push(h));
const areas = Object.entries(groups).filter(([name, v]) => name && v.length >= MIN_AREA)
  .sort((a, b) => b[1].length - a[1].length).slice(0, MAX_AREAS)
  .map(([name, v]) => {
    const kinds = { house: 0, attached: 0, condo: 0 }; v.forEach(h => kinds[h.k]++);
    return {
      name, slug: slug(name), city: v[0].c, count: v.length, median: median(v.map(h => h.p)),
      beds: median(v.map(h => h.b).filter(Boolean)), dom: median(v.map(daysOn).filter(x => x != null)),
      newWeek: v.filter(h => daysOn(h) != null && daysOn(h) <= 7).length, kinds,
      homes: [...v].sort((a, b) => (b.d || "").localeCompare(a.d || "")).slice(0, 24)
    };
  });

/* ---------- write ---------- */
const stamp = new Date().toISOString();
await write(path.join(DATA, "index.json"), JSON.stringify({ updated: stamp, count: homes.length, drops: homes.some(h => h.w), homes }));
await mkdir(path.join(DATA, "home"), { recursive: true });
for (const l of full) await writeFile(path.join(DATA, "home", `${l.id}.json`), JSON.stringify({ ...l, place: placeOf(l), updated: stamp }));
// Live counts for each Hop collection (same rules as js/core.js HOPS)
const dayAge = h => h.d ? Math.floor((now - Date.parse(h.d)) / DAY) : 999;
const HOP_RULES = {
  "under-350k": h => h.p <= 350000, "new-this-week": h => dayAge(h) <= 7, "price-drops": h => h.w > h.p,
  "big-yards": h => (h.fl || "").includes("y"), "suites": h => (h.fl || "").includes("s"), "walkouts": h => (h.fl || "").includes("w"),
  "new-builds": h => (h.fl || "").includes("n"), "open-houses": h => !!(h.oh && h.oh.length), "first-home": h => h.p <= 450000 && (h.b || 0) >= 2 && (!h.s || h.s >= 750)
};
const hopCounts = Object.fromEntries(Object.entries(HOP_RULES).map(([k, f]) => [k, homes.filter(f).length]));
const newest = [...homes].filter(h => h.ph).sort((a, b) => (b.d || "").localeCompare(a.d || "")).slice(0, 12);
await write(path.join(DATA, "summary.json"), JSON.stringify({
  updated: stamp, count: homes.length, median: median(homes.map(h => h.p)),
  newWeek: homes.filter(h => daysOn(h) != null && daysOn(h) <= 7).length,
  drops: homes.filter(h => h.w).length, hasDrops: homes.some(h => h.w), hasOpen: homes.some(h => h.oh), newest, hopCounts,
  dom: median(homes.map(daysOn).filter(x => x != null)),
  areas: areas.map(({ homes, ...a }) => a)
}));

// Static area pages, built from templates/area.html
const tpl = await readFile(new URL("../templates/area.html", import.meta.url), "utf8");
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const money = n => n == null ? "" : "$" + Math.round(n).toLocaleString("en-CA");
const KIND = { house: "houses", attached: "townhouses and duplexes", condo: "condos" };
const TOWNS = {
  "Edmonton": "Alberta's capital, on both sides of the North Saskatchewan River.",
  "St. Albert": "Its own city on Edmonton's northwest edge, along the Sturgeon River.",
  "Sherwood Park": "The main urban area of Strathcona County, just east of Edmonton.",
  "Strathcona County": "The county east of Edmonton: Sherwood Park plus acreage country.",
  "Spruce Grove": "A growing city west of Edmonton along Highway 16.",
  "Stony Plain": "A town just west of Spruce Grove, known for its outdoor murals.",
  "Leduc": "South of Edmonton, right next to Edmonton International Airport.",
  "Beaumont": "A city southeast of Edmonton with French-Canadian roots.",
  "Fort Saskatchewan": "Northeast on the North Saskatchewan River, in Alberta's Industrial Heartland.",
  "Devon": "A small town southwest of Edmonton on the North Saskatchewan River.",
  "Morinville": "A town north of St. Albert along Highway 2."
};
for (const a of areas) {
  const mix = Object.entries(a.kinds).filter(([, n]) => n).sort((x, y) => y[1] - x[1]).map(([k, n]) => `${n} ${KIND[k]}`).join(", ");
  const title = `${a.name} homes for sale: ${a.count} listings | Home Sweet YEG`;
  const desc = `${a.count} homes for sale in ${a.name}, updated every hour. Median asking price ${money(a.median)}. See photos, prices and maps.`;
  const note = a.name.includes(",") ? `A neighbourhood in Edmonton. ${TOWNS.Edmonton}` : TOWNS[a.name] || "";
  const blurb = `${note ? note + " " : ""}Right now ${a.name} has ${a.count} homes for sale: ${mix}. The median asking price is ${money(a.median)}` +
    (a.beds ? `, and a typical home here has ${Math.round(a.beds)} bedrooms` : "") + `. ${a.newWeek ? `${a.newWeek} came on the market in the last 7 days.` : "None came on the market in the last 7 days."}`;
  const filter = a.city === "Edmonton" && a.name.includes(",") ? `area=${encodeURIComponent(a.name.split(",")[0])}&city=Edmonton` : `city=${encodeURIComponent(a.city)}`;
  const html = tpl
    .replaceAll("{{title}}", esc(title)).replaceAll("{{desc}}", esc(desc)).replaceAll("{{name}}", esc(a.name))
    .replaceAll("{{slug}}", a.slug).replaceAll("{{count}}", a.count).replaceAll("{{median}}", esc(money(a.median)))
    .replaceAll("{{dom}}", a.dom != null ? Math.round(a.dom) : "–").replaceAll("{{newweek}}", a.newWeek)
    .replaceAll("{{blurb}}", esc(blurb)).replaceAll("{{search}}", `../../search.html?${filter}`)
    .replaceAll("{{homes}}", JSON.stringify(a.homes).replace(/</g, "\\u003c")).replaceAll("{{updated}}", stamp);
  await write(path.join(ROOT, "area", a.slug, "index.html"), html);
}
const pages = ["", "search.html", "city.html", "report.html", "calculator.html", "value.html", "about.html", "guide.html", "collaborate.html", "legal.html", ...areas.map(a => `area/${a.slug}/`)];
await write(path.join(ROOT, "sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
  pages.map(p => `  <url><loc>${SITE_URL}/${p}</loc><lastmod>${stamp.slice(0, 10)}</lastmod></url>`).join("\n") + "\n</urlset>\n");
console.log(`Wrote ${homes.length} homes and ${areas.length} area pages.`);
