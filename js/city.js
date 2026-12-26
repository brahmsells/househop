/* Edmonton city guide data: sides of town and nearby communities (general, stable facts) */
const SIDES = [
  { id: "central", name: "Central", photo: "side-central.jpg", alt: "Downtown Edmonton's towers above green parkland",
    hoods: ["Downtown", "Oliver", "Garneau", "Strathcona", "Westmount", "Glenora", "Ritchie", "Queen Alexandra"],
    text: "Condos, older character homes and the river valley at your door. Whyte Avenue, the university and the LRT are close by.",
    tag: "Walk, bike or take the LRT",
    perks: ["Walk to restaurants, coffee, groceries and the river valley trails", "The most condo choice in the city, often the lowest entry price", "Character homes on mature, tree-lined streets in Glenora, Westmount and Garneau", "Capital Line, Metro Line and Valley Line LRT stations"],
    nearby: [["Ice District and Rogers Place", "arena, events and dining downtown"], ["Whyte Avenue and Old Strathcona", "shops, theatres and the Old Strathcona Farmers' Market"], ["University of Alberta", "campus, hospital and the Garneau neighbourhood"], ["River valley", "Kinsmen, Hawrelak Park and kilometres of trails"], ["Alberta Legislature", "grounds, fountains and the High Level Bridge"], ["124 Street", "galleries, cafés and local shops in Oliver and Westmount"]],
    moves: "Under 15 minutes to most of the city centre. Most homes are a short walk from an LRT stop or a frequent bus.",
    fit: "First-time buyers who want a condo, people who don't want to drive, and anyone who wants older homes with character." },
  { id: "southwest", name: "Southwest", photo: "side-southwest.jpg", alt: "Aerial view of a suburban Edmonton neighbourhood",
    hoods: ["Windermere", "Terwillegar Towne", "Heritage Valley", "Riverbend", "Rutherford", "Glenridding Heights", "Keswick", "Chappelle"],
    text: "Newer family communities and big shopping centres, with quick access to the Anthony Henday ring road.",
    tag: "Newer family homes near the Henday",
    perks: ["Many homes built in the last 20 years, with attached garages", "Big-box shopping at Windermere and South Edmonton Common", "Close to the Anthony Henday, Whitemud Drive and the airport", "Ravine and river valley trails in Terwillegar, Riverbend and Whitemud Creek"],
    nearby: [["Terwillegar Community Recreation Centre", "pools, rinks, fitness and a library"], ["The Currents of Windermere", "shopping, dining and a cinema"], ["Century Park LRT", "south end of the Capital Line, with park and ride"], ["Fort Edmonton Park", "Canada's largest living history museum"], ["Edmonton International Airport", "south along Highway 2"], ["Snow Valley and Rainbow Valley", "ski hill and campground in the river valley"]],
    moves: "Quick on-ramps to the Henday and Whitemud. The LRT ends at Century Park, so many people drive or take a bus to it.",
    fit: "Growing families who want a newer house, a garage and room to grow, with schools and rec centres nearby." },
  { id: "southeast", name: "Southeast", photo: "side-southeast.jpg", alt: "Green parkland beside a calm lake",
    hoods: ["Mill Woods", "Summerside", "The Meadows", "Charlesworth", "Laurel", "Ellerslie", "Walker", "Silver Berry"],
    text: "Established and newer neighbourhoods. The Valley Line LRT runs to Mill Woods, and Summerside has its own lake.",
    tag: "Value, the Valley Line and a lake",
    perks: ["Often more house for the money than the southwest", "Valley Line LRT from Mill Woods to downtown", "Summerside's private residents' lake, with a beach and skating", "Large, established parks and many schools in Mill Woods"],
    nearby: [["Mill Woods Town Centre", "shopping, the transit centre and the Valley Line"], ["The Meadows Community Recreation Centre", "pools, arenas and a library"], ["Grey Nuns Community Hospital", "in Mill Woods"], ["South Edmonton Common", "one of the largest outdoor shopping areas in Canada"], ["Whitemud Drive and the Henday", "routes across the city and out of town"], ["Sherwood Park", "a short drive east along Highway 14"]],
    moves: "The Valley Line LRT reaches downtown from Mill Woods. Whitemud Drive and the Henday make driving across the city straightforward.",
    fit: "Buyers stretching a budget, families who want space and transit, and anyone who'd like to live by a lake inside the city." },
  { id: "west", name: "West", photo: "side-west.jpg", alt: "Two people walking along an Edmonton sidewalk",
    hoods: ["Lewis Farms", "The Hamptons", "Rosenthal", "Callingwood", "Webber Greens", "Secord", "Cameron Heights", "Jasper Park"],
    text: "Newer homes near West Edmonton Mall, with easy routes out along Stony Plain Road and Highway 16.",
    tag: "Near West Edmonton Mall and the highway west",
    perks: ["West Edmonton Mall's shops, waterpark and rinks close by", "New communities like Rosenthal, Secord and Cameron Heights", "Fast routes west to Spruce Grove, Stony Plain and the mountains", "The Valley Line West LRT is being built toward Lewis Farms"],
    nearby: [["West Edmonton Mall", "shopping, World Waterpark and Galaxyland"], ["Misericordia Community Hospital", "on 87 Avenue"], ["Edmonton Valley Zoo and Laurier Park", "family days by the river"], ["Wolf Willow and Wedgewood ravines", "trails and the river valley"], ["Anthony Henday Drive and Highway 16", "routes across the city and west to Jasper"], ["Lewis Farms Transit Centre", "buses now, the LRT once Valley Line West opens"]],
    moves: "The Henday, Whitemud and Stony Plain Road cover most trips. Valley Line West is under construction from downtown toward Lewis Farms.",
    fit: "Families who want a newer home, people who commute west, and anyone who wants big shopping and easy weekend trips to the mountains." },
  { id: "north", name: "North", photo: "side-north.jpg", alt: "Yellow autumn leaves on a tree in Edmonton",
    hoods: ["Griesbach", "Castle Downs", "Starling", "Rapperswill", "Lauderdale", "Blatchford", "Kensington", "Carlton"],
    text: "A mix of established areas and newer communities near the Henday. Griesbach was built on a former military base.",
    tag: "Established streets and newer communities",
    perks: ["Good-value starter homes in established areas", "Griesbach's parks and trails on a former military base", "Blatchford, a new sustainable community on the old City Centre Airport lands", "Quick access to St. Albert and the Henday"],
    nearby: [["Kingsway Mall", "large indoor mall near NAIT"], ["NAIT and the Metro Line LRT", "campus and trains to downtown"], ["Royal Alexandra Hospital", "north of downtown"], ["Castle Downs Family YMCA", "fitness, pools and programs"], ["St. Albert", "shops and trails just to the northwest"], ["Anthony Henday Drive", "routes across the city"]],
    moves: "The Metro Line LRT runs from Blatchford and NAIT to downtown. 97 Street, 127 Street and the Henday handle most drives.",
    fit: "First-time buyers who want a house rather than a condo, and families who want to be near St. Albert or NAIT." },
  { id: "northeast", name: "Northeast", photo: "side-northeast.jpg", alt: "A bridge over the North Saskatchewan River",
    hoods: ["Clareview", "Belvedere", "Hairsine", "Fraser", "Cy Becker", "McConachie", "Brintnell", "Kirkness"],
    text: "Established neighbourhoods and starter homes. Clareview sits at the north end of the Capital Line LRT.",
    tag: "Starter homes and the Capital Line",
    perks: ["Some of the lowest house prices in Edmonton", "The Capital Line LRT from Clareview straight downtown", "Newer communities like Cy Becker, McConachie and Brintnell", "Close to the Yellowhead for Sherwood Park and Fort Saskatchewan"],
    nearby: [["Clareview Recreation Centre", "pools, fitness and a library"], ["Manning Town Centre", "shopping and dining"], ["Rundle Park and Hermitage Park", "river valley parks with trails"], ["Edmonton EXPO Centre", "events and trade shows"], ["Yellowhead Trail and the Henday", "routes east to Sherwood Park and the industrial heartland"], ["Fort Saskatchewan", "a short drive northeast"]],
    moves: "Clareview LRT gets you downtown in about 20 minutes. Manning Drive and the Yellowhead lead out of the city.",
    fit: "Buyers who want the most house for the money, people who work in the northeast industrial areas, and LRT commuters." }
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
  if (sideEl) sideEl.innerHTML = SIDES.map(x => `<article class="side-card glass has-photo" id="${x.id}" data-reveal>
    <a class="side-ph" href="/side.html?s=${x.id}" aria-label="${x.name} Edmonton guide"><img src="/assets/photos/${x.photo}" alt="${esc(x.alt)}" loading="lazy" onerror="this.parentNode.classList.add('nophoto');this.remove()"><span class="side-tag">${esc(x.tag)}</span></a>
    <p class="kicker">${x.name} Edmonton</p><p>${esc(x.text)}</p><p class="hoods">${x.hoods.slice(0, 4).map(hoodLink).join("")}</p>
    <a class="side-more" href="/side.html?s=${x.id}">Explore ${x.name} Edmonton</a></article>`).join("");
  if (townEl) townEl.innerHTML = Object.entries(TOWNS).map(([t, note]) => {
    const a = areas.get(slugify(t));
    return `<a class="town glass" data-reveal href="${a ? `/area/${a.slug}/` : `/search.html?city=${encodeURIComponent(t)}`}"><b>${esc(t)}</b><span>${esc(note)}</span>${a ? `<em>${a.count} homes · median ${moneyShort(a.median)}</em>` : ""}</a>`;
  }).join("");
  reveal();
}
