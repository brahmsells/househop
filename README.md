# HouseHop (househop.ca)

Greater Edmonton home search, operated by Brahm Josan, real estate associate with LPT Realty.
Content © Josan Realty Group Ltd. Granite theme.

## How it works
- `src/*.html` are the page bodies. Run `node scripts/pages.mjs` to rebuild the pages in the root
  (same header, footer, brokerage line and CREA notices on every page). Edit `src/`, not the root pages.
- `.github/workflows/publish.yml` runs every hour: copies the site, adds the LPT Realty logo,
  runs `scripts/ddf.mjs` (CREA DDF® National Shared Pool feed for househop.ca), publishes to GitHub Pages.
  Listings go only into the published copy, never into git.
- `scripts/ddf.mjs` writes `data/index.json` (all homes, short form), `data/home/<id>.json` (one per home),
  `data/summary.json`, an area page per neighbourhood/town (`area/<slug>/`, from `templates/area.html`) and `sitemap.xml`.
- Settings are at the top of `js/core.js` (`SITE`): brokerage name, Formspree inbox (same as brahmsells.com),
  Meta Pixel, Google Ads, CREA destination ID.

## Reused from brahmsells.com
Lead source tracking, Formspree forms, cookie choices (Essential / Statistics / Advertising) with ads only after
consent, free account after 2 homes, saved homes and searches, My homes, showing day/time picker, monthly cost
estimate (off until turned on), mortgage calculator with Alberta land title fee, home value form, government
incentives, Home Buying Playbook instant download, CREA analytics, 24-hour freshness rule, legal page.

## Brahm's to-do before launch
1. CREA: add a National Shared Pool feed for househop.ca; put its username/password in this repo's secrets
   DDF_USERNAME and DDF_PASSWORD; give the destination ID for `creaDestinationId` in js/core.js.
2. Buy househop.ca; point DNS at GitHub Pages (A records 185.199.108.153, .109.153, .110.153, .111.153; CNAME www → brahmsells.github.io).
3. GoatCounter: create the site "househop" (househop.goatcounter.com).
4. On the eXp start date: change `brokerage` in js/core.js and `{{brokerage}}` in scripts/pages.mjs, the logo step
   in the workflow, and the legal page; rebuild.
