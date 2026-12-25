/* Motion: stone that answers your hand, a city that drifts, homes that rise into place.
   Everything here is skipped for people who prefer reduced motion, and on touch where it doesn't apply. */
(function () {
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const fine = matchMedia("(hover: hover) and (pointer: fine)").matches;
  if (calm) return;
  /* Scroll progress, a thin graphite line under the banner */
  const bar = document.createElement("div"); bar.className = "progress"; bar.setAttribute("aria-hidden", "true"); document.body.append(bar);
  let ticking = false;
  const onScroll = () => {
    if (ticking) return; ticking = true;
    requestAnimationFrame(() => {
      const h = document.documentElement.scrollHeight - innerHeight;
      bar.style.transform = `scaleX(${h > 0 ? scrollY / h : 0})`;
      // the hero: the city drifts and slowly pushes in, the words lift away
      const y = scrollY, vh = innerHeight;
      if (y < vh * 1.3) {
        const w = $(".slab .window"), c = $(".slab .slab-copy"), k = Math.min(1, y / vh);
        if (w) w.style.transform = `translate3d(0, ${y * .35}px, 0) scale(${1 + k * .08})`;
        if (c) { c.style.transform = `translate3d(0, ${y * -.12}px, 0)`; c.style.opacity = String(1 - Math.max(0, k - .25) * 1.4); }
      }
      // bands that open up as they arrive
      $$(".grow").forEach(g => {
        const r = g.getBoundingClientRect(); if (r.top > vh || r.bottom < 0) return;
        const t = Math.min(1, Math.max(0, (vh - r.top) / (vh * .75)));
        g.style.setProperty("--g", (.88 + t * .12).toFixed(4)); g.style.setProperty("--gr", (48 - t * 20).toFixed(1) + "px");
      });
      ticking = false;
    });
  };
  addEventListener("scroll", onScroll, { passive: true }); onScroll();
  /* Headlines arrive word by word */
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add("seen"); io.unobserve(e.target); } }), { rootMargin: "0px 0px -12% 0px" });
  $$(".h-xl, .homes-line, .hg-step h2, .roof-rail ~ h2").forEach(h => {
    if (h.closest(".slab") || h.querySelector("*")) return;
    const words = h.textContent.trim().split(/\s+/);
    h.setAttribute("aria-label", h.textContent.trim());
    h.innerHTML = words.map((w, i) => `<span class="w" aria-hidden="true" style="--i:${i}">${w.replace(/&/g, "&amp;").replace(/</g, "&lt;")}</span>`).join(" ");
    h.classList.add("words"); io.observe(h);
  });
  /* Groups of cards rise in, one after another */
  const stagger = el => { [...el.children].forEach((c, i) => c.style.setProperty("--i", Math.min(i, 8))); el.classList.add("stag"); io.observe(el); };
  $$(".sides, .trend, .towns, .tiles, .roof-rail, .pulse .card-w, .homes-photos").forEach(el => {
    if (el.children.length) stagger(el);
    else new MutationObserver((m, o) => { if (el.children.length) { o.disconnect(); stagger(el); } }).observe(el, { childList: true });
  });
  $$(".hoptile[data-reveal]").forEach((t, i) => t.style.setProperty("--d", (i % 4) * .07 + "s"));
  /* The House Guide teaser draws its house when it's on screen */
  $$(".guide-art").forEach(a => io.observe(a));
  /* The report band opens up like a window as you reach it */
  $$(".night").forEach(n => n.classList.add("grow"));
  /* Carved headline: the letters are cut into the stone from left to right */
  $$(".carved").forEach(h => h.classList.add("carve-in"));
  if (!fine) return;
  /* Stone plaques and tiles tilt toward the pointer, with light that follows it */
  const TILT = ".hoptile, .trend a, .town, .tile, .note-card, .window";
  document.addEventListener("pointermove", e => {
    const t = e.target.closest(TILT); if (!t) return;
    const r = t.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
    const max = t.classList.contains("window") ? 3 : 7;
    t.style.setProperty("--rx", ((.5 - y) * max).toFixed(2) + "deg"); t.style.setProperty("--ry", ((x - .5) * max).toFixed(2) + "deg");
    t.style.setProperty("--mx", (x * 100).toFixed(1) + "%"); t.style.setProperty("--my", (y * 100).toFixed(1) + "%");
    t.classList.add("tilting");
  });
  document.addEventListener("pointerout", e => { const t = e.target.closest(TILT); if (t && !t.contains(e.relatedTarget)) { t.classList.remove("tilting"); t.style.removeProperty("--rx"); t.style.removeProperty("--ry"); } });
  /* Primary buttons lean gently toward the cursor */
  document.addEventListener("pointermove", e => {
    $$(".btn.go").forEach(b => {
      const r = b.getBoundingClientRect(), dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2), d = Math.hypot(dx, dy);
      b.style.translate = d < 120 ? `${(dx * .12).toFixed(1)}px ${(dy * .18).toFixed(1)}px` : "";
    });
  }, { passive: true });
})();
