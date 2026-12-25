/* Edmonton city guide data: sides of town and nearby communities (general, stable facts) */
const SIDES = [
  { id: "central", name: "Central", hoods: ["Downtown", "Oliver", "Garneau", "Strathcona"], text: "Condos, older character homes and the river valley at your door. Whyte Avenue, the university and the LRT are close by." },
  { id: "southwest", name: "Southwest", hoods: ["Windermere", "Terwillegar Towne", "Heritage Valley", "Riverbend"], text: "Newer family communities and big shopping centres, with quick access to the Anthony Henday ring road." },
  { id: "southeast", name: "Southeast", hoods: ["Mill Woods", "Summerside", "The Meadows", "Charlesworth"], text: "Established and newer neighbourhoods. The Valley Line LRT runs to Mill Woods, and Summerside has its own lake." },
  { id: "west", name: "West", hoods: ["Lewis Farms", "The Hamptons", "Rosenthal", "Glenridding"], text: "Newer homes near West Edmonton Mall, with easy routes out along Stony Plain Road and Highway 16." },
  { id: "north", name: "North", hoods: ["Griesbach", "Castle Downs", "Starling", "Cy Becker"], text: "A mix of established areas and newer communities near the Henday. Griesbach was built on a former military base." },
  { id: "northeast", name: "Northeast", hoods: ["Clareview", "Belvedere", "Hairsine", "Fraser"], text: "Established neighbourhoods and starter homes. Clareview sits at the north end of the Capital Line LRT." }
];
const TOWNS = {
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
const slugify = s => s.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/&/g, " and ").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
async function cityGuide(sideEl, townEl) {
  let s = null; try { s = await getJSON("/data/summary.json"); } catch {}
  const areas = new Map((s?.areas || []).map(a => [a.slug, a]));
  const hoodLink = h => { const a = areas.get(slugify(h + ", Edmonton")); return a ? `<a href="/area/${a.slug}/">${esc(h)}</a>` : `<a href="/search.html?area=${encodeURIComponent(h)}&city=Edmonton">${esc(h)}</a>`; };
  if (sideEl) sideEl.innerHTML = SIDES.map(x => `<article class="side-card glass" id="${x.id}" data-reveal><p class="kicker">${x.name} Edmonton</p><p>${esc(x.text)}</p><p class="hoods">${x.hoods.map(hoodLink).join("")}</p></article>`).join("");
  if (townEl) townEl.innerHTML = Object.entries(TOWNS).map(([t, note]) => {
    const a = areas.get(slugify(t));
    return `<a class="town glass" data-reveal href="${a ? `/area/${a.slug}/` : `/search.html?city=${encodeURIComponent(t)}`}"><b>${esc(t)}</b><span>${esc(note)}</span>${a ? `<em>${a.count} homes · median ${moneyShort(a.median)}</em>` : ""}</a>`;
  }).join("");
  reveal();
}
