// Builds the site's pages from src/*.html, so the header, footer, brokerage line and
// legal notices are the same on every page. Run: node scripts/pages.mjs
// Each src file starts with one line: <!-- title | description | script1,script2 | options -->
import { readFile, writeFile, readdir, mkdir } from "node:fs/promises";
const root = new URL("../", import.meta.url).pathname;
const V = new Date().toISOString().replace(/\D/g, "").slice(0, 12);   // new on every build, so browsers load fresh styles and scripts
const esc = s => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;");

const LOGO = `<svg class="logo-svg" viewBox="0 0 268 48" aria-hidden="true">
  <defs>
    <filter id="cut" x="-10%" y="-30%" width="120%" height="160%">
      <feFlood flood-color="#23272C" flood-opacity=".75"/><feComposite in2="SourceAlpha" operator="out"/>
      <feOffset dy="2.2"/><feGaussianBlur stdDeviation="1.1" result="sh"/><feComposite in="sh" in2="SourceAlpha" operator="in" result="inner"/>
      <feFlood flood-color="#fff" flood-opacity=".95"/><feComposite in2="SourceAlpha" operator="in"/><feOffset dy="1.2" result="lip"/>
      <feComposite in="lip" in2="SourceAlpha" operator="out" result="edge"/>
      <feMerge><feMergeNode in="edge"/><feMergeNode in="SourceGraphic"/><feMergeNode in="inner"/></feMerge>
    </filter>
    <linearGradient id="floor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8E9196"/><stop offset="1" stop-color="#B9BCC0"/></linearGradient>
    <linearGradient id="glint" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".55"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
    <clipPath id="letters"><path d="M2 21.5L21 5.5l19 16v5.2L21 10.9 2 26.7z M6.5 25.5h5v18.5h-5z M18.5 18.2h5V44h-5z M30.5 25.5h5v18.5h-5z M11.5 31.5h7v4h-7z M23.5 31.5h7v4h-7z"/><text x="48" y="36" font-family="Inter, Arial, sans-serif" font-weight="800" font-size="27" letter-spacing="3.2">HOUSEHOP</text></clipPath>
  </defs>
  <g filter="url(#cut)" fill="url(#floor)">
    <path d="M2 21.5L21 5.5l19 16v5.2L21 10.9 2 26.7z M6.5 25.5h5v18.5h-5z M18.5 18.2h5V44h-5z M30.5 25.5h5v18.5h-5z M11.5 31.5h7v4h-7z M23.5 31.5h7v4h-7z"/>
    <text x="48" y="36" font-family="Inter, Arial, sans-serif" font-weight="800" font-size="27" letter-spacing="3.2">HOUSEHOP</text>
  </g>
  <g clip-path="url(#letters)"><rect class="glint" x="-80" y="0" width="60" height="48" fill="url(#glint)"/></g>
</svg>`;
const SCHEMA_HOME = `<script type="application/ld+json">${JSON.stringify({ "@context": "https://schema.org", "@graph": [
  { "@type": "WebSite", "name": "HouseHop", "url": "https://househop.ca/", "potentialAction": { "@type": "SearchAction", "target": "https://househop.ca/search.html?say={search_term_string}", "query-input": "required name=search_term_string" } },
  { "@type": "RealEstateAgent", "name": "Brahm Josan, LPT Realty", "url": "https://househop.ca/", "telephone": "+1-587-987-0803", "email": "brahmsells@gmail.com", "parentOrganization": { "@type": "Organization", "name": "LPT Realty" },
    "areaServed": ["Edmonton", "St. Albert", "Sherwood Park", "Spruce Grove", "Stony Plain", "Leduc", "Beaumont", "Fort Saskatchewan", "Devon", "Morinville"].map(n => ({ "@type": "City", "name": n })), "sameAs": ["https://brahmsells.com"] }
] })}</script>\n`;
const SCHEMA_AREA = `<script type="application/ld+json">{"@context":"https://schema.org","@type":"BreadcrumbList","itemListElement":[{"@type":"ListItem","position":1,"name":"HouseHop","item":"https://househop.ca/"},{"@type":"ListItem","position":2,"name":"Edmonton","item":"https://househop.ca/city.html"},{"@type":"ListItem","position":3,"name":"{{name}}","item":"https://househop.ca/area/{{slug}}/"}]}</script>\n`;
const header = `<a class="skip" href="#main">Skip to content</a>
<header class="top"><div class="wrap">
  <a class="logo" href="/" aria-label="HouseHop home">${LOGO}</a>
  <span class="brk" title="Brokerage">Brahm Josan<br><b>{{brokerage}}</b></span>
  <button class="menu-btn" type="button" aria-expanded="false" aria-controls="nav">Menu</button>
  <nav class="nav" id="nav" aria-label="Main">
    <a href="/search.html">Search</a><a href="/city.html">Edmonton</a><a href="/report.html">Hop Report</a><a href="/guide.html">House Guide</a>
    <a href="/value.html">Home value</a><a href="/me.html">My homes</a><a href="https://brahmsells.com" target="_blank" rel="noopener">Your agent ↗</a><a class="join" href="/me.html#join">Create free account</a>
  </nav>
</div></header>`;

const gate = `<div class="gate" id="gate" hidden role="dialog" aria-modal="true" aria-labelledby="gate-t">
  <div class="gate-sheet">
    <div class="gate-top">${LOGO}<span class="gate-free">Free</span></div>
    <h2 id="gate-t">Unlock every home in Edmonton.</h2>
    <p class="gate-sub">One free account opens up all of HouseHop. About 10 seconds, no password to remember.</p>
    <ul class="gate-perks">
      <li><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7h18v12H3zM8 7l2-3h4l2 3M12 16a3 3 0 1 0 0-6 3 3 0 0 0 0 6"/></svg><b>Every home, every photo</b><span>No limits on listings or galleries.</span></li>
      <li><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/></svg><b>Save and compare</b><span>Keep favourites, line up 3 side by side.</span></li>
      <li><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16v12H4zM4 7l8 6 8-6"/></svg><b>New matches each morning</b><span>Only if you want them. Stop anytime.</span></li>
      <li><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 21V10l8-6 8 6v11M9 21v-6h6v6"/></svg><b>The House Guide</b><span>How a home is built and what to check before you buy.</span></li>
      <li><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3v3M17 3v3M4 8h16v12H4zM8 13h3v3H8z"/></svg><b>Showings in two taps</b><span>Pick the times that suit you.</span></li>
      <li><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 19h16M7 16V9M12 16V5M17 16v-4"/></svg><b>Local numbers</b><span>The Hop Report and our estimates on every home.</span></li>
    </ul>
    <form class="form" method="post" action="#" data-send="Free account" data-done="You're in. Everything is unlocked.">
      <div class="row2"><div class="field"><label for="g-name">Name</label><input id="g-name" name="name" data-label="Name" autocomplete="name" required data-need="Please add your name."></div>
      <div class="field"><label for="g-email">Email</label><input id="g-email" name="email" type="email" data-label="Email" autocomplete="email" inputmode="email" required data-need="Please add an email address."></div></div>
      <div class="field"><label for="g-phone">Phone <i>optional, for showing times</i></label><input id="g-phone" name="phone" type="tel" data-label="Phone" autocomplete="tel" inputmode="tel"></div>
      <label class="consent"><input type="checkbox" name="consent" value="Yes" data-label="Email consent">Yes, email me new matching homes and market updates from Brahm Josan ({{brokerage}}). Optional. Unsubscribe anytime by replying "stop".</label>
      <input class="hp" name="company" tabindex="-1" autocomplete="off" aria-hidden="true">
      <button class="btn go gate-go" type="submit">Unlock HouseHop, free</button>
      <p class="status" role="status"></p>
      <p class="gate-left" data-left></p>
      <button class="gate-later" type="button" data-gate-back><span class="soft-only">Maybe later</span><span class="hard-only">Back to the search</span></button>
      <p class="small-print">Your details go only to Brahm Josan, real estate associate with {{brokerage}}. Never sold. <a href="/legal.html#privacy">Privacy</a> · <a href="/legal.html#account">How accounts work</a></p>
    </form>
    <div class="gate-done" aria-hidden="true"><span></span><b>You're in.</b></div>
  </div>
</div>`;

const footer = `<footer class="foot"><div class="wrap">
  <div class="newsletter">
    <div><b>The Hop Notes newsletter</b><span>New listings worth seeing, Edmonton market numbers and buying tips from Brahm Josan, real estate associate with {{brokerage}}. Free, about twice a month.</span></div>
    <form class="form" data-send="Newsletter sign-up" data-newsletter data-done="You're subscribed. Watch your inbox.">
      <div class="oneline"><label class="sr" for="nl-email">Email</label><input id="nl-email" name="email" type="email" placeholder="you@email.com" autocomplete="email" required data-need="Please add an email address."><input type="hidden" name="consent" value="Yes: subscribed to the Hop Notes newsletter" data-label="Email consent"><button class="btn go" type="submit">Subscribe</button></div>
      <p class="small-print" style="text-align:left">By subscribing you agree to receive the newsletter from Brahm Josan ({{brokerage}}), 587-987-0803. Unsubscribe anytime by replying "stop". <a href="/legal.html#consent">Details</a></p>
      <input class="hp" name="company" tabindex="-1" autocomplete="off" aria-hidden="true">
      <p class="status" role="status"></p>
    </form>
  </div>
  <div class="cols">
    <div>
      <p class="op">HouseHop is operated by Brahm Josan, real estate associate with {{brokerage}}, a member of The Canadian Real Estate Association (CREA). {{brokerage}} is responsible for this website.</p>
      <p><a href="tel:+15879870803">587-987-0803</a> · <a href="mailto:brahmsells@gmail.com">brahmsells@gmail.com</a> · <a href="https://brahmsells.com">brahmsells.com</a></p>
    </div>
    <div class="brokerage"><img src="/assets/lpt-realty-logo.png" alt="LPT Realty" onerror="this.replaceWith(Object.assign(document.createElement('b'),{textContent:'LPT Realty'}))"></div>
  </div>
  <ul>
    <li><a href="/search.html">Search homes</a></li><li><a href="/city.html">Edmonton city guide</a></li><li><a href="https://brahmsells.com">Brahm Josan, your agent</a></li><li><a href="/report.html">Hop Report</a></li><li><a href="/report.html#notes">Hop Notes</a></li>
    <li><a href="/calculator.html">Mortgage calculator</a></li><li><a href="/value.html">Home value</a></li><li><a href="/guide.html">The House Guide</a></li><li><a href="/about.html">Who runs HouseHop</a></li><li><a href="/collaborate.html">Collaborate</a></li>
    <li><a href="/legal.html">Terms and privacy</a></li><li><button type="button" data-cookies>Cookie choices</button></li>
  </ul>
  <p class="fine" style="margin-top:18px">Information on HouseHop is general, not legal, tax, mortgage, insurance or financial advice. Statements, estimates, figures and programs are subject to conditions and can change. <a href="/legal.html#statements">Conditions apply</a>.</p>
      <p class="fine" style="margin-top:18px">Listing data comes from REALTOR.ca through CREA's Data Distribution Facility (DDF®). It is deemed reliable but is not guaranteed and should be confirmed independently. Each listing shows the brokerage that listed it. Brahm Josan and {{brokerage}} are not the listing brokerage unless stated. Not intended to solicit buyers or sellers currently under contract with a brokerage.</p>
  <p class="fine">REALTOR®, REALTORS®, and the REALTOR® logo are certification marks that are owned by REALTOR® Canada Inc. and licensed exclusively to The Canadian Real Estate Association (CREA). These certification marks identify real estate professionals who are members of CREA and who must abide by CREA's By-Laws, Rules, and the REALTOR® Code. The MLS® trademark and the MLS® logo are owned by CREA and identify the quality of services provided by real estate professionals who are members of CREA.</p>
  <p class="fine">The information contained on this site is based in whole or in part on information that is provided by members of The Canadian Real Estate Association (CREA), who are responsible for its accuracy. CREA reproduces and distributes this information as a service for its members and assumes no responsibility for its accuracy. Data is deemed reliable but is not guaranteed accurate by the REALTORS® Association of Edmonton.</p>
  <p class="fine">© 2026 Josan Realty Group Ltd. All rights reserved. HouseHop™ is a trademark of Josan Realty Group Ltd. Josan Realty Group Ltd. is not a brokerage. <a href="/legal.html">Terms of use</a></p>
</div></footer>`;

function page(meta, body, path) {
  const [title, desc, scripts = "", opts = ""] = meta.split("|").map(s => s.trim());
  const canon = path === "index.html" ? "" : path === "area" ? "area/{{slug}}/" : path;
  const js = ["core", "notes", "motion", ...scripts.split(",").map(s => s.trim()).filter(Boolean)];
  const leaflet = /leaflet/.test(opts);
  return `<!doctype html>
<html lang="en-CA">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${title}</title>
<meta name="description" content="${esc(desc)}">
${/noindex/.test(opts) ? '<meta name="robots" content="noindex">\n' : ""}<link rel="canonical" href="https://househop.ca/${canon}">
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:type" content="website">
<meta property="og:url" content="https://househop.ca/${canon}"><meta property="og:image" content="https://househop.ca/assets/og.png">
<meta name="theme-color" content="#ECEBE8">
<link rel="manifest" href="/manifest.webmanifest">
<link rel="icon" href="/assets/icon.svg" type="image/svg+xml"><link rel="apple-touch-icon" href="/assets/icon-180.png">
<link rel="preload" href="/fonts/inter-extrabold.woff" as="font" type="font/woff" crossorigin>
<link rel="preload" href="/assets/stone.jpg" as="image">
<link rel="stylesheet" href="/css/hop.css?v=${V}">
<link rel="stylesheet" href="/css/dark.css?v=${V}">
<script>try{if(localStorage.getItem("hhTheme")==="dark"){document.documentElement.dataset.theme="dark";document.querySelector('meta[name=theme-color]')?.setAttribute("content","#1F1F1D")}}catch(e){}</script>
${leaflet ? '<link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css">\n' : ""}${path === "index.html" ? SCHEMA_HOME : path === "area" ? SCHEMA_AREA : ""}</head>
<body>
${header}
${path === "index.html" || path === "guide.html" ? "" : '<div class="sky-in" aria-hidden="true"></div>\n'}<main id="main">
${body.trim()}
</main>
${gate}
${footer}
${leaflet ? '<script src="https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js"></script>\n' : ""}${js.map(s => `<script src="/js/${s}.js?v=${V}"></script>`).join("\n")}
<script data-goatcounter="https://househop.goatcounter.com/count" async src="//gc.zgo.at/count.js"></script>
</body>
</html>
`.replaceAll("{{brokerage}}", "LPT Realty");
}

const files = (await readdir(root + "src")).filter(f => f.endsWith(".html"));
await mkdir(root + "templates", { recursive: true });
for (const f of files) {
  const src = await readFile(root + "src/" + f, "utf8");
  const m = src.match(/^<!--([\s\S]*?)-->\n/);
  const out = page(m[1], src.slice(m[0].length), f === "area.html" ? "area" : f);
  await writeFile(f === "area.html" ? root + "templates/area.html" : root + f, out);
}
console.log("Built", files.length, "pages");
