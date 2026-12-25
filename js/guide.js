/* The House Guide: the house builds itself as you scroll. Stages 1 and 2 are open to everyone;
   the rest unlock with a free account. The drawing keeps building either way, so people see what's ahead. */
(function () {
  const steps = $$(".hg-step"), svg = $(".hb"), groups = svg ? $$(".s", svg) : [];
  const hudN = $("[data-hud-n]"), hudT = $("[data-hud-t]"), hudBar = $("[data-hud-bar]");
  const FREE = 2;
  const lockUp = () => {
    const locked = !joined();
    document.documentElement.classList.toggle("hg-locked", locked);
    const u = $(".hg-unlock"); if (u) u.hidden = !locked;
  };
  lockUp();
  $$("[data-unlock]").forEach(b => b.addEventListener("click", () => openGate(lockUp, "soft")));
  // after the account is made anywhere on the page, open the guide
  document.addEventListener("submit", () => setTimeout(lockUp, 1400));

  let cur = 0;
  const set = n => {
    if (n === cur) return; cur = n;
    groups.forEach((g, i) => g.classList.toggle("on", i < n));
    const st = steps[n - 1]; if (!st) return;
    hudN.textContent = String(n).padStart(2, "0");
    hudT.textContent = $("h2", st).textContent;
    hudBar.style.transform = `scaleX(${n / steps.length})`;
    steps.forEach((s, i) => s.classList.toggle("now", i === n - 1));
    svg.classList.toggle("lit", n >= 9);
    document.documentElement.classList.toggle("hg-past-free", n > 2);
  };
  const io = new IntersectionObserver(es => {
    es.forEach(e => { if (e.isIntersecting) set(+e.target.dataset.step); });
  }, { rootMargin: "-45% 0px -45% 0px" });
  steps.forEach(s => io.observe(s));
  set(1);

  // roofs draw themselves when they come into view
  const ro = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add("drawn"); ro.unobserve(e.target); } }), { threshold: .4 });
  $$(".roof").forEach(r => ro.observe(r));

  // the headline lines rise one after the other
  requestAnimationFrame(() => document.documentElement.classList.add("hg-ready"));
  stat("guide/open");
})();
