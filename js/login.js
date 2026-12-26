/* Sign in or join with a one-time email code, then the optional authenticator step */
(function () {
  const q = new URLSearchParams(location.search), admin = q.get("admin") === "1";
  const next = (q.get("next") || "").startsWith("/") && !q.get("next").startsWith("//") ? q.get("next") : "";
  let email = "", ticket = "";
  const show = id => { $$(".auth-step").forEach(s => s.hidden = s.id !== id); const f = $("#" + id + " input"); setTimeout(() => f?.focus({ preventScroll: true }), 60); };
  const say = (form, msg, tone) => { const s = $(".status", form); s.textContent = msg || ""; s.dataset.tone = tone || ""; };
  const busy = (form, on) => { const b = $("button[type=submit]", form); b.disabled = on; b.classList.toggle("busy", on); };
  if (admin) { $("#a-title").textContent = "Admin sign in"; $("#a-sub").textContent = "Sign in with the admin account's email. You'll get a 6-digit code, then your authenticator code if two-step sign-in is on."; }
  if (q.get("join") === "1") { $(".auth-new").hidden = false; $("#a-title").textContent = "Join Home Sweet YEG, free"; }
  getJSON("/data/summary.json").then(s => { countUp($("#al-count"), s.count); countUp($("#al-new"), s.newWeek); }).catch(() => $(".auth-live")?.remove());
  if (ACCT.token() && !admin) ACCT.api("/me").then(({ user }) => done(user, false)).catch(() => {});

  async function start(form) {
    email = $("#a-em").value.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return say(form, "Please check the email address.", "err");
    busy(form, true); say(form, "Sending your code…");
    try {
      const r = await ACCT.api("/start", { email, name: $("#a-name").value.trim() });
      $("#a-to").textContent = email; show("a-code"); say(form, "");
      if (typeof stat === "function") stat(r.isNew ? "account/code-new" : "account/code");
    } catch (e) { say(form, e.message, "err"); }
    busy(form, false);
  }
  $("#a-email").addEventListener("submit", e => { e.preventDefault(); start(e.target); });
  $("#a-em").addEventListener("input", () => { if (!$(".auth-new").hidden || !q.get("join")) return; });
  $("[data-back]").onclick = () => show("a-email");
  $("[data-resend]").onclick = () => { show("a-email"); start($("#a-email")); };

  const codeIn = $("#a-c");
  codeIn.addEventListener("input", () => { codeIn.value = codeIn.value.replace(/\D/g, "").slice(0, 6); if (codeIn.value.length === 6) $("#a-code").requestSubmit(); });
  $("#a-code").addEventListener("submit", async e => {
    e.preventDefault(); const form = e.target;
    if (codeIn.value.length !== 6) return say(form, "Enter all 6 digits.", "err");
    busy(form, true); say(form, "Checking…");
    try {
      const r = await ACCT.api("/verify", { email, code: codeIn.value });
      if (r.need2fa) { ticket = r.ticket; show("a-2fa"); }
      else { await ACCT.signedIn(r.token, r.user); done(r.user, r.isNew); }
      say(form, "");
    } catch (err) { say(form, err.message, "err"); codeIn.select(); }
    busy(form, false);
  });
  $("#a-2fa").addEventListener("submit", async e => {
    e.preventDefault(); const form = e.target;
    busy(form, true); say(form, "Checking…");
    try { const r = await ACCT.api("/verify2", { ticket, code: $("#a-t").value }); await ACCT.signedIn(r.token, r.user); done(r.user, false); }
    catch (err) { say(form, err.message, "err"); if (/Start again/.test(err.message)) setTimeout(() => show("a-email"), 1600); }
    busy(form, false);
  });
  async function done(user, isNew) {
    show("a-done");
    $("#a-done-h").textContent = isNew ? "Your account is ready." : `Welcome back${user.name ? ", " + user.name.split(" ")[0] : ""}.`;
    if (user.twofa) $("#a-tip").textContent = "Two-step sign-in is on for this account.";
    if (typeof stat === "function") stat(isNew ? "account/created" : "account/signed-in");
    if (isNew && typeof adEvent === "function") adEvent("CompleteRegistration", null);
    if (next) $("#a-next").href = next;
    if (user.admin) {
      $("#a-done-p").textContent = "You're signed in as the admin.";
      $("#a-next").textContent = "Open the admin dashboard"; $("#a-next").href = "#";
      $("#a-next").onclick = async ev => { ev.preventDefault(); try { const { url } = await ACCT.api("/admin-link", {}); location.href = url; } catch (err) { alert(err.message); } };
      if (admin) $("#a-next").click();
    } else if (next) setTimeout(() => location.href = next, 1200);
  }
})();
