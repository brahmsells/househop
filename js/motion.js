/* Motion: the city drifts behind the hero, a thin scroll line, groups that rise in once, the guide drawing itself.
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
      // the hero: the city drifts and slowly pushes in as you scroll, the words lift away
      const y = scrollY, vh = innerHeight;
      if (y < vh * 1.3) {
        const w = $(".slab .window"), c = $(".slab .slab-copy"), k = Math.min(1, y / vh);
        if (w) w.style.transform = `translate3d(0, ${(y * .3).toFixed(1)}px, 0) scale(${(1 + k * .06).toFixed(4)})`;
        if (c) { c.style.transform = `translate3d(0, ${(y * -.08).toFixed(1)}px, 0)`; c.style.opacity = String(Math.max(0, 1 - Math.max(0, k - .3) * 1.4)); }
      }
      ticking = false;
    });
  };
  addEventListener("scroll", onScroll, { passive: true }); onScroll();
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add("seen"); io.unobserve(e.target); } }), { rootMargin: "0px 0px -12% 0px" });
  /* Groups of cards rise in, one after another */
  const stagger = el => { [...el.children].forEach((c, i) => c.style.setProperty("--i", Math.min(i, 8))); el.classList.add("stag"); io.observe(el); };
  $$(".sides, .trend, .towns, .tiles, .roof-rail, .pulse .card-w, .homes-photos").forEach(el => {
    if (el.children.length) stagger(el);
    else new MutationObserver((m, o) => { if (el.children.length) { o.disconnect(); stagger(el); } }).observe(el, { childList: true });
  });
  $$(".hoptile[data-reveal]").forEach((t, i) => t.style.setProperty("--d", (i % 4) * .05 + "s"));
  /* Section headlines arrive word by word, once */
  $$(".h-xl").forEach(h => {
    if (h.closest(".slab") || h.querySelector("*")) return;
    const words = h.textContent.trim().split(/\s+/);
    h.setAttribute("aria-label", h.textContent.trim());
    h.innerHTML = words.map((w, i) => `<span class="w" aria-hidden="true" style="--i:${Math.min(i, 8)}">${w.replace(/&/g, "&amp;").replace(/</g, "&lt;")}</span>`).join(" ");
    h.classList.add("words"); io.observe(h);
  });
  if (fine) {
    /* Tiles and cards lean a touch toward the pointer, with a soft light that follows it */
    const TILT = ".hoptile, .trend a, .town, .card, .hero-stats";
    document.addEventListener("pointermove", e => {
      const t = e.target.closest(TILT); if (!t) return;
      const r = t.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
      t.style.setProperty("--tx", ((.5 - y) * 3).toFixed(2) + "deg"); t.style.setProperty("--ty", ((x - .5) * 3).toFixed(2) + "deg");
      t.style.setProperty("--mx", (x * 100).toFixed(1) + "%"); t.style.setProperty("--my", (y * 100).toFixed(1) + "%");
      t.classList.add("lean");
    }, { passive: true });
    document.addEventListener("pointerout", e => { const t = e.target.closest(TILT); if (t && !t.contains(e.relatedTarget)) t.classList.remove("lean"); });
  }
  /* The House Guide teaser draws its house when it's on screen */
  $$(".guide-art").forEach(a => io.observe(a));
})();
