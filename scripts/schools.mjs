// Schools in Greater Edmonton from OpenStreetMap (© OpenStreetMap contributors, ODbL), for the map,
// the "near a school" filter and each home's "Schools nearby". Run at publish time; never fails the build.
import { writeFile, mkdir } from "node:fs/promises";
import path from "node:path";
const ROOT = process.env.SITE_OUT || "_site/";
const out = path.join(ROOT, "data", "schools.json");
const bbox = "53.20,-114.10,53.90,-113.05";   // Greater Edmonton, Leduc to Morinville, Stony Plain to Sherwood Park
const query = `[out:json][timeout:90];(node["amenity"="school"](${bbox});way["amenity"="school"](${bbox});relation["amenity"="school"](${bbox}););out center tags;`;
const clean = s => String(s || "").replace(/\s+/g, " ").trim().slice(0, 90);
let schools = [];
for (const host of ["https://overpass-api.de/api/interpreter", "https://overpass.kumi.systems/api/interpreter"]) {
  try {
    const r = await fetch(host, { method: "POST", body: "data=" + encodeURIComponent(query), headers: { "Content-Type": "application/x-www-form-urlencoded", "User-Agent": "homesweetyeg.ca school map" } });
    if (!r.ok) throw new Error("HTTP " + r.status);
    const j = await r.json(), seen = new Set();
    schools = (j.elements || []).map(e => {
      const t = e.tags || {}, la = e.lat ?? e.center?.lat, ln = e.lon ?? e.center?.lon;
      return { n: clean(t.name), la: la != null ? +(+la).toFixed(5) : null, ln: ln != null ? +(+ln).toFixed(5) : null,
        o: clean(t.operator), g: clean(t.grades || t["isced:level"] || t["school:level"] || "") };
    }).filter(s => s.n && s.la != null && !/driving|flight|dance|beauty|massage|language|music|tutor|daycare|college|university|institute/i.test(s.n))
      .filter(s => { const k = s.n.toLowerCase() + Math.round(s.la * 500); if (seen.has(k)) return false; seen.add(k); return true; });
    break;
  } catch (e) { console.log(`Schools: ${host} failed (${e.message})`); }
}
await mkdir(path.dirname(out), { recursive: true });
await writeFile(out, JSON.stringify({ updated: new Date().toISOString(), source: "OpenStreetMap contributors (ODbL)", schools }));
console.log(`Schools: ${schools.length} written.`);
