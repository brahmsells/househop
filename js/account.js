/* Account and security: details, optional two-step sign-in with recovery codes, devices, delete */
(async function () {
  if (!ACCT.token()) { location.replace("/login.html?next=/account.html"); return; }
  const say = (el, msg, tone) => { const s = $(".status", el.closest(".acct-card")); s.textContent = msg || ""; s.dataset.tone = tone || ""; };
  let u;
  try { u = (await ACCT.api("/me")).user; } catch { location.replace("/login.html?next=/account.html"); return; }
  function paint() {
    $("#ac-h").textContent = u.name ? `Hi ${u.name.split(" ")[0]}` : "Account and security";
    $("#ac-lead").textContent = `Signed in as ${u.email}. Member since ${new Date(u.created).toLocaleDateString("en-CA", { month: "long", year: "numeric" })}.`;
    $("#ac-email").textContent = u.email; $("#ac-name").value = u.name || ""; $("#ac-phone").value = u.phone || "";
    $("#ac-admin").hidden = !u.admin;
    $("#tf-state").textContent = u.twofa ? "On" : "Off"; $("#tf-state").classList.toggle("on", u.twofa);
    $("#tf-off").hidden = u.twofa; $("#tf-on").hidden = !u.twofa;
    $("#tf-left").textContent = `Two-step sign-in is on. ${u.recoveryLeft} recovery code${u.recoveryLeft === 1 ? "" : "s"} left. Enter a current code from your app to make new recovery codes or turn it off.`;
    $("#ac-sess").textContent = `Signed in on ${u.sessions} device${u.sessions === 1 ? "" : "s"}.`;
  }
  paint();
  $("#ac-dash").onclick = async () => { try { location.href = (await ACCT.api("/admin-link", {})).url; } catch (e) { alert(e.message); } };
  $("#tf-start").onclick = async e => {
    e.target.disabled = true;
    try { const r = await ACCT.api("/2fa/start", {}); $("#tf-key").textContent = r.secret; $("#tf-link").href = r.uri; $("#tf-setup").hidden = false; $("#tf-off").hidden = true; $("#tf-c").focus(); }
    catch (err) { say(e.target, err.message, "err"); }
    e.target.disabled = false;
  };
  $("#tf-copy").onclick = () => navigator.clipboard?.writeText($("#tf-key").textContent.replace(/\s/g, ""));
  const showCodes = codes => {
    $("#tf-list").textContent = codes.join("\n"); $("#tf-codes").hidden = false;
    $("#tf-cp").onclick = () => navigator.clipboard?.writeText(codes.join("\n"));
    $("#tf-dl").onclick = () => { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([`Home Sweet YEG recovery codes for ${u.email}\nEach code works once.\n\n${codes.join("\n")}\n`], { type: "text/plain" })); a.download = "homesweetyeg-recovery-codes.txt"; a.click(); };
  };
  $("#tf-confirm").addEventListener("submit", async e => {
    e.preventDefault();
    try { const r = await ACCT.api("/2fa/confirm", { code: $("#tf-c").value }); u = r.user; $("#tf-setup").hidden = true; paint(); showCodes(r.recovery); if (typeof stat === "function") stat("account/2fa-on"); }
    catch (err) { say(e.target, err.message, "err"); }
  });
  $("#tf-manage").addEventListener("submit", async e => {
    e.preventDefault(); const act = e.submitter?.value;
    try {
      if (act === "off") { if (!confirm("Turn off two-step sign-in? You'll sign in with the email code only.")) return; u = (await ACCT.api("/2fa/off", { code: $("#tf-m").value })).user; $("#tf-codes").hidden = true; paint(); say(e.target, "Two-step sign-in is off.", "ok"); }
      else { const r = await ACCT.api("/2fa/recovery", { code: $("#tf-m").value }); u = r.user; paint(); showCodes(r.recovery); say(e.target, "New recovery codes made. The old ones no longer work.", "ok"); }
      $("#tf-m").value = "";
    } catch (err) { say(e.target, err.message, "err"); }
  });
  $("#ac-prof").addEventListener("submit", async e => {
    e.preventDefault();
    try { u = (await ACCT.api("/profile", { name: $("#ac-name").value.trim(), phone: $("#ac-phone").value.trim() })).user; paint(); ACCT.header(u); say(e.target, "Saved.", "ok"); } catch (err) { say(e.target, err.message, "err"); }
  });
  const out = async everywhere => { try { await ACCT.api("/logout", { everywhere }); } catch {} ACCT.setToken(""); location.href = "/"; };
  $("#ac-out").onclick = () => out(false);
  $("#ac-out-all").onclick = () => out(true);
  $("#ac-del").addEventListener("submit", async e => {
    e.preventDefault();
    if (!confirm("Delete your account? This can't be undone.")) return;
    try { await ACCT.api("/delete", { email: $("#ac-del-em").value }); ACCT.setToken(""); location.href = "/?account=deleted"; } catch (err) { say(e.target, err.message, "err"); }
  });
})();
