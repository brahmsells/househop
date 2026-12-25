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
      // the framed city drifts slower than the page, the live card a little faster
      const w = $(".window-photo"), c = $(".window-card");
      if (w && scrollY < innerHeight * 1.2) { w.style.transform = `translate3d(0, ${scrollY * .08}px, 0) scale(1.06)`; if (c) c.style.translate = `0 ${scrollY * -.06}px`; }
      ticking = false;
    });
  };
  addEventListener("scroll", onScroll, { passive: true }); onScroll();
  /* Carved headline: the letters are cut into the stone from left to right */
  $$(".carved").forEach(h => h.classList.add("carve-in"));
  /* Listing photos open like a window as cards arrive */
  if ("IntersectionObserver" in window) {
    const io = new IntersectionObserver(list => list.forEach(x => { if (x.isIntersecting) { x.target.classList.add("in"); io.unobserve(x.target); } }), { rootMargin: "0px 0px -6% 0px" });
    const ready = img => img.classList.add("ld");
    document.addEventListener("load", e => { if (e.target.closest?.(".card .ph")) ready(e.target); }, true);
    document.addEventListener("error", e => { if (e.target.closest?.(".card .ph")) e.target.style.visibility = "hidden"; }, true);
    const watch = () => $$(".card:not([data-watch])").forEach((c, i) => { c.dataset.watch = 1; const img = c.querySelector(".ph img"); if (img?.complete && img.naturalWidth) ready(img); c.style.setProperty("--d", (i % 6) * 70 + "ms"); io.observe(c); });
    watch(); new MutationObserver(watch).observe(document.body, { childList: true, subtree: true });
  }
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
