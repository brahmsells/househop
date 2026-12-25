/* Mortgage calculator */
(function () {
  const num = id => +String($(id).value).replace(/[^\d.]/g, "") || 0;
  const q = new URLSearchParams(location.search);
  if (q.get("price")) $("#c-price").value = (+q.get("price")).toLocaleString("en-CA");
  const title = v => 50 + Math.ceil(v / 5000) * 5;   // Alberta: $50 plus $5 per $5,000, on the price and on the mortgage
  function run() {
    const price = num("#c-price"), min = minimumDown(price);
    let down = $("#c-down").value.trim() ? num("#c-down") : min;
    const short = down < min;
    if (short) down = min;
    const rate = num("#c-rate") / 100, years = +$("#c-years").value, fee = num("#c-fee");
    const tax = $("#c-tax").value.trim() ? num("#c-tax") : price * 0.0095;   // rough Edmonton-area estimate when left blank
    const pay = price ? payment(price, rate, years, down) : 0, total = pay + fee + tax / 12;
    const share = price ? down / price : 0, ins = share >= .2 ? 0 : (share >= .15 ? .028 : share >= .1 ? .031 : .04);
    $("#c-total").textContent = money(total) + "/mo";
    $("#c-break").innerHTML = `<div><dt>Mortgage</dt><dd>${money(pay)}</dd></div><div><dt>Property tax</dt><dd>${money(tax / 12)}</dd></div>
      <div><dt>Condo fee</dt><dd>${money(fee)}</dd></div><div><dt>Down payment</dt><dd>${money(down)} (${(share * 100).toFixed(1)}%)</dd></div>
      <div><dt>Alberta land title registration</dt><dd>${money(title(price) + title(price - down + (price - down) * ins))} once</dd></div>
      <div><dt>CMHC insurance</dt><dd>${ins ? money((price - down) * ins) + " added to the loan" : "None (20%+ down)"}</dd></div>`;
    $("#c-down-note").textContent = (short ? "That's below the minimum, so the minimum is used. " : "") +
      `Minimum down payment on ${money(price)}: ${money(min)}. ` + ($("#c-tax").value.trim() ? "" : "Property tax is a rough estimate (about 0.95% a year); check the city's assessment.");
    $("#c-homes").href = `/search.html?max=${Math.round(price / 1000) * 1000}`;
  }
  $$("#calc input, #calc select").forEach(i => i.addEventListener("input", run));
  run();
})();
