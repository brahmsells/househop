# Builds css/dark.css from css/hop.css: the same granite, relit.
# Every rule that paints a light surface, dark text or a pale border gets a dark-granite twin
# under html[data-theme=dark]. Hand-tuned rules follow at the end. Run: python3 scripts/dark.py
import re, pathlib

SRC = pathlib.Path("css/hop.css").read_text()
P = 'html[data-theme="dark"]'

def strip_comments(s): return re.sub(r"/\*.*?\*/", "", s, flags=re.S)

def rules(css):
    """Yield (media, selector, body) for flat rules, one level of @media deep."""
    i, n = 0, len(css)
    def block(start):
        depth, j = 0, start
        while j < n:
            if css[j] == "{": depth += 1
            elif css[j] == "}":
                depth -= 1
                if depth == 0: return j
            j += 1
        return n
    while i < n:
        b = css.find("{", i)
        if b < 0: break
        head = css[i:b].strip()
        end = block(b)
        inner = css[b + 1:end]
        if head.startswith("@media") or head.startswith("@supports"):
            for _, sel, body in rules(inner): yield head, sel, body
        elif head.startswith("@"):
            pass  # keyframes, font-face
        else:
            yield None, head, inner
        i = end + 1

def hexrgb(h):
    h = h.lstrip("#")
    if len(h) == 3: h = "".join(c * 2 for c in h)
    if len(h) == 8: h = h[:6]
    return tuple(int(h[k:k + 2], 16) for k in (0, 2, 4))

def lum(rgb):
    r, g, b = (c / 255 for c in rgb)
    return 0.2126 * r + 0.7152 * g + 0.0722 * b

COLOR = r"#[0-9A-Fa-f]{3,8}\b|rgba?\([^)]*\)|\bwhite\b"
def parse(c):
    c = c.strip()
    if c == "white": return (255, 255, 255), 1
    if c.startswith("#"): return hexrgb(c), 1
    nums = re.findall(r"[\d.]+%?", c)
    if len(nums) < 3: return None, 1
    rgb = tuple(float(x.rstrip("%")) for x in nums[:3])
    a = 1
    if len(nums) > 3:
        a = float(nums[3].rstrip("%")) / (100 if nums[3].endswith("%") else 1)
    return rgb, a

def colors_in(v): return [parse(m) for m in re.findall(COLOR, v)]

def scope(sel):
    out = []
    for s in sel.split(","):
        s = s.strip()
        if not s: continue
        if s in (":root", "html"): out.append(P)
        elif s.startswith("html"): out.append(P + s[4:])
        elif s.startswith("body"): out.append(P + " " + s)
        else: out.append(P + " " + s)
    return ", ".join(out)

SKIP = re.compile(r"\.hero-guide|\.hg-end|\.cond\b|\.gate|\.hg|\.hb\b|\.roof|\.guide-|\.free-toast|\.words|\.stag|\.progress|\.slab \.window|\.doors|\.flag|\.night|\.photo|\.window-photo|\.credit|\.cityphoto|\.viewer|\.ph\b|\.ph |leaflet|\.logo|logo-svg|\.badge|realtor|\.skip|\.to-sky|\.sky-in|\.bunny|hop-loader|\.cmpbar i")
out = []
for media, sel, body in rules(strip_comments(SRC)):
    if SKIP.search(sel): continue
    decls = [d.strip() for d in body.split(";") if d.strip() and ":" in d]
    new = []
    for d in decls:
        prop, val = [x.strip() for x in d.split(":", 1)]
        imp = " !important" if "!important" in val else ""
        p = prop.lower()
        if p in ("background", "background-color"):
            if "url(" in val or "var(" in val: continue
            cs = [c for c in colors_in(val) if c[0]]
            if not cs: continue
            if all(lum(rgb) > .78 for rgb, _ in cs):
                a = min(a for _, a in cs)
                hover = ":hover" in sel or "aria-current" in sel or ":checked" in sel or "pressed" in sel
                base = "var(--card-hi)" if hover else "var(--card)"
                new.append(f"background: {base}{imp}" if a > .9 else f"background: color-mix(in srgb, {base} {round(a*100)}%, transparent){imp}")
        elif p == "color":
            cs = [c for c in colors_in(val) if c[0]]
            if len(cs) == 1:
                l = lum(cs[0][0])
                if l < .16: new.append(f"color: var(--ink){imp}")
                elif l < .5: new.append(f"color: var(--soft){imp}")
        elif p.startswith("border") and "radius" not in p and "width" not in p and "collapse" not in p:
            cs = [c for c in colors_in(val) if c[0]]
            if cs and all(lum(rgb) > .7 for rgb, _ in cs):
                new.append(f"{prop}: {re.sub(COLOR, 'var(--line)', val.replace('!important','').strip())}{imp}")
        elif p == "fill" or p == "stroke":
            cs = [c for c in colors_in(val) if c[0]]
            if len(cs) == 1 and lum(cs[0][0]) < .16: new.append(f"{prop}: var(--ink){imp}")
    if new:
        r = f"{scope(sel)} {{ {'; '.join(new)}; }}"
        out.append(f"{media} {{ {r} }}" if media else r)

HAND = r"""
/* ===== Dark granite: the same stone under evening light ===== */
html[data-theme="dark"] {
  color-scheme: dark;
  --bg: #1E1E1C; --surface: #262624; --raised: #2A2A28; --card: #2A2A28; --card-hi: #34332F;
  --ink: #F2EAD8; --head: #FAF6EC; --soft: #C3BBA8; --line: #4E4A42; --line-strong: #8A8578;
  --accent: #6E9BC0; --accent-ink: #12110F; --tag: #34332F; --warn: #E3957F;
  --stone: #1F1F1D; --carve: #F2EAD8; --granite: url(../assets/stone-dark.jpg);
  --sheen: linear-gradient(115deg, rgb(255 248 230 / .05), rgb(255 248 230 / 0) 40%, rgb(255 248 230 / .025) 62%, rgb(255 248 230 / 0) 82%);
  --sky-top: #252523; --sky-mid: #21211F; --sky-low: #1E1E1C;
  --shadow: 0 1px 2px rgb(0 0 0 / .4), 0 10px 28px rgb(0 0 0 / .35);
}
html[data-theme="dark"] body { background: var(--bg) var(--granite); color: var(--ink); }
html[data-theme="dark"] h1, html[data-theme="dark"] h2, html[data-theme="dark"] h3 { color: var(--head); }
html[data-theme="dark"] .lead, html[data-theme="dark"] .kicker, html[data-theme="dark"] .note { color: var(--soft); }
/* Carved lettering stays carved: ivory light catches the lower lip of each cut */
html[data-theme="dark"] .carved, html[data-theme="dark"] .engraved, html[data-theme="dark"] .hoptile b {
  background: linear-gradient(180deg, rgb(250 246 236 / .92), rgb(242 234 216 / .78) 55%, rgb(214 204 184 / .7)), url(../assets/engrave-light.png) !important;
  -webkit-background-clip: text !important; background-clip: text !important; color: transparent !important;
  filter: drop-shadow(0 -1px 0 rgb(0 0 0 / .85)) drop-shadow(0 1px 0 rgb(255 248 230 / .14)) !important; }
/* The one strong button: ivory on dark stone, the mirror of graphite on light stone */
html[data-theme="dark"] .btn, html[data-theme="dark"] .btn.go { background-color: #F2EAD8 !important; color: #191816 !important; border-color: #F2EAD8 !important; box-shadow: 0 8px 22px rgb(0 0 0 / .45) !important; }
html[data-theme="dark"] .btn:hover, html[data-theme="dark"] .btn.go:hover { background-color: #FFF9EC !important; }
html[data-theme="dark"] .btn.ghost { background-color: rgb(255 248 230 / .06) !important; color: var(--ink) !important; border-color: var(--line-strong) !important; }
html[data-theme="dark"] .btn.ghost:hover { background-color: rgb(255 248 230 / .12) !important; }
html[data-theme="dark"] .tag.drop, html[data-theme="dark"] .chip[aria-pressed=true], html[data-theme="dark"] .days label:has(:checked), html[data-theme="dark"] .times label:has(:checked) {
  background-color: #F2EAD8 !important; color: #191816 !important; border-color: #F2EAD8 !important; }
html[data-theme="dark"] .nav a { color: var(--soft); }
html[data-theme="dark"] .nav a:hover, html[data-theme="dark"] .nav a[aria-current] { color: var(--head); background: rgb(255 248 230 / .08); }
html[data-theme="dark"] .nav .join, html[data-theme="dark"] .menu-btn { color: var(--head); border-color: var(--line-strong); background: rgb(255 248 230 / .05); }
html[data-theme="dark"] .top { box-shadow: 0 1px 0 rgb(0 0 0 / .5), 0 6px 18px rgb(0 0 0 / .3); border-bottom-color: #34322D; }
html[data-theme="dark"] input, html[data-theme="dark"] select, html[data-theme="dark"] textarea { background-color: var(--card); color: var(--ink); border-color: var(--line); }
html[data-theme="dark"] input::placeholder, html[data-theme="dark"] textarea::placeholder { color: #8F887A; }
html[data-theme="dark"] .window { background: rgb(255 248 230 / .05); box-shadow: inset 0 2px 6px rgb(0 0 0 / .5), 0 1px 0 rgb(255 248 230 / .06), 0 30px 70px rgb(0 0 0 / .5); }
html[data-theme="dark"] .slab::before { background: linear-gradient(105deg, transparent 44%, rgb(255 248 230 / .06) 50%, transparent 56%); }
html[data-theme="dark"] .card, html[data-theme="dark"] .panel { box-shadow: 0 1px 0 rgb(255 248 230 / .04) inset, 0 12px 30px rgb(0 0 0 / .35); }
html[data-theme="dark"] .card.lit { outline-color: #F2EAD8; }
html[data-theme="dark"] .card .ph { background-color: #2E2D2A; }
html[data-theme="dark"] .mini-head { background: rgb(30 30 28 / .92); border-bottom-color: #34322D; }
html[data-theme="dark"] .saved-toast { background: #F2EAD8; color: #191816; }
html[data-theme="dark"] .saved-toast a { color: #191816; }
html[data-theme="dark"] .to-top { background: rgb(42 42 40 / .95); color: var(--ink); border-color: var(--line); }
html[data-theme="dark"] .hh-tag { color: var(--soft); }
html[data-theme="dark"] .leaflet-container { background: #262624; }
html[data-theme="dark"] .leaflet-tile-pane { filter: brightness(.78) contrast(1.05) saturate(.8); }
html[data-theme="dark"] .foot a { color: var(--ink); }
html[data-theme="dark"] .foot .bs-link, html[data-theme="dark"] .foot a[href*="brahmsells.com"] { color: inherit; }
html[data-theme="dark"] hr { border-color: var(--line); }
html[data-theme="dark"] ::selection { background: #F2EAD8; color: #191816; }

/* Relit, not repainted: everything changes together over 300 ms, only while switching */
html.theme-shift, html.theme-shift *, html.theme-shift *::before, html.theme-shift *::after {
  transition: background-color .3s ease, color .3s ease, border-color .3s ease, fill .3s ease, box-shadow .3s ease, filter .3s ease !important; }

/* The switch: a small engraved granite disc, bottom right */
.theme-disc { position: fixed; right: 18px; bottom: calc(18px + env(safe-area-inset-bottom)); z-index: 41; width: 44px; height: 44px; border-radius: 50%; padding: 0; cursor: pointer;
  border: 1px solid rgb(0 0 0 / .12); background: #ECEBE8 url(../assets/stone.jpg) center / 180px;
  box-shadow: inset 0 1px 0 rgb(255 255 255 / .8), inset 0 -2px 3px rgb(0 0 0 / .18), 0 4px 14px rgb(30 34 40 / .22); transition: transform .25s cubic-bezier(.16, 1, .3, 1), box-shadow .3s; }
.theme-disc::before { content: ""; position: absolute; inset: 11px; background: #3A3F45; -webkit-mask: var(--disc-icon) center / contain no-repeat; mask: var(--disc-icon) center / contain no-repeat;
  filter: drop-shadow(0 1px 0 rgb(255 255 255 / .9)) drop-shadow(0 -1px 0 rgb(0 0 0 / .35)); transition: filter .3s, transform .45s cubic-bezier(.16, 1, .3, 1); }
.theme-disc:hover { transform: translateY(-1px); box-shadow: inset 0 1px 0 rgb(255 255 255 / .8), inset 0 -3px 5px rgb(0 0 0 / .26), 0 8px 20px rgb(30 34 40 / .26); }
.theme-disc:hover::before { filter: drop-shadow(0 1.5px 0 rgb(255 255 255 / .95)) drop-shadow(0 -1.5px 0 rgb(0 0 0 / .5)); }
.theme-disc:active { transform: scale(.94); }
.theme-disc.turn::before { transform: rotate(-120deg) scale(.6); }
html[data-theme="dark"] .theme-disc { background: #1F1F1D url(../assets/stone-dark.jpg) center / 180px; border-color: rgb(255 248 230 / .1);
  box-shadow: inset 0 1px 0 rgb(255 248 230 / .08), inset 0 -2px 4px rgb(0 0 0 / .6), 0 4px 16px rgb(0 0 0 / .5); }
html[data-theme="dark"] .theme-disc::before { background: #E9E0CB; filter: drop-shadow(0 -1px 0 rgb(0 0 0 / .9)) drop-shadow(0 1px 0 rgb(255 248 230 / .12)); }
html[data-theme="dark"] .theme-disc:hover::before { background: #FFF9EC; }
.theme-disc { --disc-icon: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Ccircle cx='12' cy='12' r='4.6'/%3E%3Cg stroke='%23000' stroke-width='2.2' stroke-linecap='round'%3E%3Cpath d='M12 1.8v2.6M12 19.6v2.6M1.8 12h2.6M19.6 12h2.6M4.8 4.8l1.8 1.8M17.4 17.4l1.8 1.8M4.8 19.2l1.8-1.8M17.4 6.6l1.8-1.8'/%3E%3C/g%3E%3C/svg%3E"); }
html[data-theme="dark"] .theme-disc { --disc-icon: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath d='M20.5 14.6A8.6 8.6 0 0 1 9.4 3.5a8.8 8.8 0 1 0 11.1 11.1z'/%3E%3C/svg%3E"); }
body.has-dock .theme-disc { bottom: calc(88px + env(safe-area-inset-bottom)); }
.to-top { bottom: calc(74px + env(safe-area-inset-bottom)) !important; }
body.has-dock .to-top { bottom: calc(144px + env(safe-area-inset-bottom)) !important; }
@media (min-width: 961px) { body.has-dock .theme-disc { bottom: 18px; } body.has-dock .to-top { bottom: 74px !important; } }
.theme-hint { position: fixed; right: 72px; bottom: calc(24px + env(safe-area-inset-bottom)); z-index: 41; background: #1A1E23; color: #F7F9FA; font-size: 13px; font-weight: 600; padding: 8px 12px; border-radius: 999px;
  box-shadow: 0 8px 20px rgb(0 0 0 / .2); opacity: 0; transform: translateX(8px); transition: opacity .4s, transform .4s cubic-bezier(.16, 1, .3, 1); pointer-events: none; white-space: nowrap; }
.theme-hint.on { opacity: 1; transform: none; }
body.has-dock .theme-hint { bottom: calc(94px + env(safe-area-inset-bottom)); }
@media (min-width: 961px) { body.has-dock .theme-hint { bottom: 24px; } }
@media (prefers-reduced-motion: reduce) { html.theme-shift * { transition: none !important; } .theme-disc, .theme-disc::before { transition: none; } }
@media print { .theme-disc, .theme-hint { display: none; } }

/* Timeless navy night: replaces the dark granite texture */
html[data-theme="dark"] { --granite: none; --sheen: none; --stone: #101B2E; --bg: #0B1424; --surface: #13203A; --raised: #172642; --card: #172642; --card-hi: #1E3050;
  --ink: #F3EDE2; --head: #FBF7F0; --soft: #B9B3A6; --line: #2A3A57; --gold: #D9AE5C;
  --sky-top: #0B1424; --sky-mid: #0D182B; --sky-low: #0B1424; }
html[data-theme="dark"] body { background: var(--bg); }
html[data-theme="dark"] .top { background-color: rgb(11 20 36 / .9) !important; box-shadow: 0 1px 0 #22324E !important; }
html[data-theme="dark"] .foot, html[data-theme="dark"] .stone, html[data-theme="dark"] .slab, html[data-theme="dark"] .welcome .plate, html[data-theme="dark"] .gate-sheet, html[data-theme="dark"] .gate-done, html[data-theme="dark"] .hg-intro { background-color: var(--stone) !important; }
html[data-theme="dark"] .carved, html[data-theme="dark"] .engraved, html[data-theme="dark"] .hoptile b { color: var(--head) !important; background: none !important; }
html[data-theme="dark"] .btn, html[data-theme="dark"] .btn.go { background-color: #F3EDE2 !important; border-color: #F3EDE2 !important; color: #14233B !important; }
html[data-theme="dark"] .btn.ghost { background-color: transparent !important; color: var(--ink) !important; border-color: #3A4B6A !important; }
html[data-theme="dark"] .nav a { color: #C9C2B4; } html[data-theme="dark"] .nav a:hover, html[data-theme="dark"] .nav a[aria-current] { color: #fff; background: #172642; }
html[data-theme="dark"] .tile.dark, html[data-theme="dark"] .hoptile, html[data-theme="dark"] .t1, html[data-theme="dark"] .t2, html[data-theme="dark"] .t3, html[data-theme="dark"] .t4, html[data-theme="dark"] .t5, html[data-theme="dark"] .t6, html[data-theme="dark"] .t7 { background-color: #172642 !important; border-color: #2A3A57 !important; }
html[data-theme="dark"] .doors i, html[data-theme="dark"] .veil { background-color: #101B2E !important; }
html[data-theme="dark"] { --bg: #0B1424; --surface: #13203A; --raised: #172642; --ink: #F3EDE2; --soft: #A7B0BF; --line: #22314F; --cta: #F3EDE2; --cta-ink: #14233B; }
html[data-theme="dark"] .btn:hover, html[data-theme="dark"] .btn.go:hover, html[data-theme="dark"] .btn.primary:hover { background: #FFFFFF !important; border-color: #FFFFFF !important; }
html[data-theme="dark"] .chip[aria-pressed="true"], html[data-theme="dark"] .chip.on { background: #F3EDE2 !important; border-color: #F3EDE2 !important; color: #14233B !important; }
html[data-theme="dark"] .say-row, html[data-theme="dark"] .hoptile, html[data-theme="dark"] .card { background: #13203A !important; border-color: #22314F !important; }
html[data-theme="dark"] .slab { background: transparent !important; }
html[data-theme="dark"] .hero-links a:hover { background-image: linear-gradient(#F3EDE2, #F3EDE2); }
html[data-theme="dark"] .mbar a.go { background: #F3EDE2; color: #14233B; border-color: #F3EDE2; }
html[data-theme="dark"] .chip:hover, html[data-theme="dark"] .hoptile:hover, html[data-theme="dark"] .btn.ghost:hover { border-color: #F3EDE2 !important; }
html[data-theme="dark"] .btn.ghost { color: var(--ink) !important; border-color: #3A4B6A !important; }
html[data-theme="dark"] .mbar { background: rgb(11 20 36 / .94); }
html[data-theme="dark"] .mbar a { border-color: #3A4B6A; }
html[data-theme="dark"] .card { border-color: #22314F; }
html[data-theme="dark"] .top { background-color: rgb(11 20 36 / .9) !important; }
html[data-theme="dark"] #tell .what { background: #13203A; border-color: #2A3A57; }
html[data-theme="dark"] .doors i { background: #101B2E !important; }
html[data-theme="dark"] .hunt-sheet { background: radial-gradient(120% 60% at 50% 0%, #1D2E4A 0%, #0E1A2F 45%, #0B1424 100%); }
html[data-theme="dark"] .hunt-head { background: linear-gradient(#0E1A2F 78%, rgb(14 26 47 / 0)); }
html[data-theme="dark"] .hunt-x { background: #13203A; border-color: #3A4B6A; }
html[data-theme="dark"] .hunt-x span::before, html[data-theme="dark"] .hunt-x span::after { background: var(--ink); }
html[data-theme="dark"] .ghost-card .ph, html[data-theme="dark"] .ghost-card .body i { background: #172642; }
html[data-theme="dark"] .hunt .chip[aria-pressed="true"] { background: #F3EDE2 !important; color: #14233B !important; }
html[data-theme="dark"] body { background: radial-gradient(120% 60% at 50% 0%, #1D2E4A 0%, #0E1A2F 45%, #0B1424 100%) fixed; }
html[data-theme="dark"] .theme-disc { background: #172642; }
"""

pathlib.Path("css/dark.css").write_text("/* Home Sweet YEG dark granite. Generated by scripts/dark.py from hop.css: edit that script, not this file. */\n" + "\n".join(out) + "\n" + HAND)
print(len(out), "derived rules")
