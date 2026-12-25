/* Area page: draws the newest homes embedded in the page (rebuilt every hour) */
(function () {
  let homes = [];
  try { homes = JSON.parse($("#area-data").textContent); } catch {}
  remember(homes);
  $("#area-cards").innerHTML = homes.length ? homes.map(card).join("") : `<div class="empty">Listings are being refreshed.</div>`;
})();
