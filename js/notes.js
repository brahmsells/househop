/* Home Notes: Brahm's blog, shared with brahmsells.com (posts live there, so nothing is duplicated). Newest first. */
const NOTES = [
  { no: 1, date: "2026-12-24", title: "I Have Been Designing Houses Since Before I Could Spell \u201cHouse\u201d",
    blurb: "A two-year-old who only drew houses, four years behind a bank counter, and the leap of faith in between.",
    url: "https://brahmsells.com/key-notes-1.html" }
];
function renderNotes(el, max = 3) {
  if (!el) return;
  el.innerHTML = NOTES.slice(0, max).map(n => `<a class="note-card glass" data-reveal href="${n.url}" rel="noopener">
    <span class="eyebrow">Home Notes · No. ${n.no} · ${new Date(n.date + "T12:00").toLocaleDateString("en-CA", { month: "long", day: "numeric", year: "numeric" })}</span>
    <b>${esc(n.title)}</b><span>${esc(n.blurb)}</span><i>Read on brahmsells.com ↗</i></a>`).join("");
}
document.addEventListener("DOMContentLoaded", () => { $$("[data-notes]").forEach(el => renderNotes(el, +el.dataset.notes || 3)); reveal(); });
