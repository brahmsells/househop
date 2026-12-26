/* Motion: a thin scroll line, groups that rise in once, the guide drawing itself. No parallax, no tilt.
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
  /* The House Guide teaser draws its house when it's on screen */
  $$(".guide-art").forEach(a => io.observe(a));
})();
