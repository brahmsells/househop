// Home Sweet YEG automatic alerts. Runs once a day (about 7 am Edmonton time) inside the hourly publish.
// For each confirmed subscriber on the Brevo alert list, counts the homes that are NEW on Home Sweet YEG since the
// last alert run and match their saved search, and emails them a short note with a link back to homesweetyeg.ca.
// The email holds only a count and the person's own search words: no listing photos, addresses or prices
// leave Home Sweet YEG, and every home is seen on homesweetyeg.ca with its listing brokerage and REALTOR.ca link.
// Needs the repository secrets BREVO_API_KEY and BREVO_LIST_ID, and the settings below. Without them it does nothing.
import fs from "node:fs";

const FROM = { name: "Brahm Josan, Home Sweet YEG", email: process.env.ALERTS_FROM || "" }; // a sender verified in Brevo
const REPLY = "brahmsells@gmail.com";
const MAILING_ADDRESS = process.env.ALERTS_ADDRESS || "";  // CASL: the brokerage's mailing address (required)
const BROKERAGE = "LPT Realty";
const KEY = process.env.BREVO_API_KEY, LIST = process.env.BREVO_LIST_ID;
const SEEN = process.env.ALERT_SEEN || ".hhcache/alert-seen.json";
const INDEX = (process.env.SITE_OUT || "_site/") + "data/index.json";
const MAX_SEND = 280; // Brevo free plan: 300 a day

const hourOK = new Date().getUTCHours() === 14 || process.env.FORCE_ALERTS === "1";
if (!hourOK) process.exit(0);
const homes = JSON.parse(fs.readFileSync(INDEX, "utf8")).homes || [];
if (!homes.length) { console.log("Alerts: no homes in this build, skipped."); process.exit(0); }
const ids = homes.map(h => h.i);
let seen = null;
try { seen = new Set(JSON.parse(fs.readFileSync(SEEN, "utf8"))); } catch {}
const save = () => { fs.mkdirSync(SEEN.replace(/[^/]+$/, ""), { recursive: true }); fs.writeFileSync(SEEN, JSON.stringify(ids)); };
if (!seen) { save(); console.log("Alerts: first run, remembered today's homes. Alerts start tomorrow."); process.exit(0); }
const fresh = homes.filter(h => !seen.has(h.i));
if (!KEY || !LIST || !FROM.email || !MAILING_ADDRESS) {
  save(); console.log(`Alerts: ${fresh.length} new homes today. Not switched on yet (Brevo key, list, sender or mailing address missing).`); process.exit(0);
}

const api = async (path, opt = {}) => {
  const r = await fetch("https://api.brevo.com/v3" + path, { ...opt, headers: { "api-key": KEY, accept: "application/json", "content-type": "application/json" } });
  if (!r.ok) throw new Error(`Brevo ${path.split("?")[0]} answered ${r.status}`);
  return r.status === 204 ? null : r.json();
};
const KIND = { house: "houses", attached: "townhouses and duplexes", condo: "condos" };
const money = n => n >= 1e6 ? `$${(n / 1e6).toFixed(n % 1e6 ? 1 : 0)}M` : `$${Math.round(n / 1e3)}K`;
function match(h, q) {
  const place = q.get("place") || q.get("area") || (q.get("area") ? "" : q.get("city")) || "";
  if (place) { const ok = place.toLowerCase().split("|").some(p => [h.n, h.c, h.pl].some(x => (x || "").toLowerCase() === p)); if (!ok) return false; }
  if (q.get("area") && q.get("city") && (h.c || "") !== q.get("city")) return false;
  const n = k => +q.get(k) || 0;
  if (n("min") && h.p < n("min")) return false;
  if (n("max") && h.p > n("max")) return false;
  if (n("beds") && (h.b || 0) < n("beds")) return false;
  if (n("baths") && (h.ba || 0) < n("baths")) return false;
  if (q.get("kind") && h.k !== q.get("kind")) return false;
  if (n("size") && (h.s || 0) < n("size")) return false;
  if (q.get("fee") && (h.f || 0) > n("fee")) return false;
  if (n("built") && (h.y || 0) < n("built")) return false;
  if ([...(q.get("fl") || "")].some(k => !(h.fl || "").includes(k))) return false;
  const kw = (q.get("q") || "").trim().toLowerCase();
  if (kw && !`${h.a} ${h.n} ${h.c} ${h.t}`.toLowerCase().includes(kw)) return false;
  return true;
}
function words(q) {
  const w = [];
  if (n(q, "beds")) w.push(`${n(q, "beds")}+ beds`);
  if (q.get("kind")) w.push(KIND[q.get("kind")] || "");
  if (n(q, "min") && n(q, "max")) w.push(`${money(n(q, "min"))} to ${money(n(q, "max"))}`); else if (n(q, "max")) w.push(`under ${money(n(q, "max"))}`); else if (n(q, "min")) w.push(`over ${money(n(q, "min"))}`);
  const place = q.get("place") || q.get("area") || q.get("city");
  return (w.filter(Boolean).join(", ") || "homes") + (place ? ` in ${place.split("|").join(" or ")}` : " in Greater Edmonton");
}
const n = (q, k) => +q.get(k) || 0;
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
function link(q) {
  const u = new URLSearchParams(q); const place = u.get("place"); u.delete("place");
  if (place && !place.includes("|")) u.set("say", place);
  u.set("utm_source", "alert"); u.set("utm_medium", "email");
  return "https://homesweetyeg.ca/search.html?" + u.toString();
}
function email(first, count, q, site) {
  const from = site === "brahmsells" ? `You signed up on brahmsells.com. These homes are on Home Sweet YEG, Brahm's Greater Edmonton home search.` : "";
  const what = words(q);
  const subject = `${count} new ${count === 1 ? "home matches" : "homes match"} your Home Sweet YEG search`;
  const html = `<div style="font-family:Arial,Helvetica,sans-serif;max-width:560px;margin:0 auto;color:#1A1E23">
  <p style="font-size:13px;letter-spacing:.2em;font-weight:700;color:#4B535C">HOME SWEET YEG</p>
  <h1 style="font-size:24px;margin:0 0 10px">${count} new ${count === 1 ? "home" : "homes"} for you${first ? ", " + esc(first) : ""}</h1>
  <p style="font-size:16px;line-height:1.5">Since yesterday, ${count} ${count === 1 ? "home has" : "homes have"} come up on Home Sweet YEG that ${count === 1 ? "matches" : "match"} your search: <b>${esc(what)}</b>.</p>
  <p><a href="${esc(link(q))}" style="display:inline-block;background:#1A1E23;color:#fff;padding:13px 22px;border-radius:10px;text-decoration:none;font-weight:700">See the new homes</a></p>
  ${from ? `<p style="font-size:14px;line-height:1.5;color:#4B535C">${from}</p>` : ""}
  <p style="font-size:15px;line-height:1.5">Want to see one in person? Reply to this email or text Brahm at 587-987-0803.</p>
  <hr style="border:0;border-top:1px solid #D9DEE3;margin:24px 0">
  <p style="font-size:12px;line-height:1.5;color:#4B535C">You're getting this because you asked for home alerts on ${site === "brahmsells" ? "brahmsells.com" : "homesweetyeg.ca"} and confirmed your email. To stop, reply "stop" or email ${REPLY}, and you'll be removed within 10 business days.<br>
  Sent by Brahm Josan, real estate associate, ${BROKERAGE}. ${esc(MAILING_ADDRESS)}. Each home on Home Sweet YEG shows its listing brokerage. Listing data is provided under copyright by the Canadian Real Estate Association.</p></div>`;
  return { subject, html };
}

let sent = 0, contacts = [];
for (let offset = 0; ; offset += 500) {
  const page = await api(`/contacts/lists/${encodeURIComponent(LIST)}/contacts?limit=500&offset=${offset}`);
  contacts.push(...(page.contacts || []));
  if (!page.contacts || page.contacts.length < 500) break;
}
for (const c of contacts) {
  if (sent >= MAX_SEND) break;
  if (c.emailBlacklisted || !c.attributes) continue;
  const q = new URLSearchParams(String(c.attributes.SEARCH || ""));
  const count = fresh.filter(h => match(h, q)).length;
  if (!count) continue;
  const { subject, html } = email(String(c.attributes.FIRSTNAME || "").trim(), count, q, String(c.attributes.SITE || "homesweetyeg"));
  try {
    await api("/smtp/email", { method: "POST", body: JSON.stringify({ sender: FROM, to: [{ email: c.email }], replyTo: { email: REPLY, name: "Brahm Josan" }, subject, htmlContent: html, tags: ["home-alert"] }) });
    sent++;
  } catch (e) { console.log("Alerts: one email failed:", e.message); }
}
save();
console.log(`Alerts: ${fresh.length} new homes, ${contacts.length} subscribers, ${sent} alert emails sent.`);
