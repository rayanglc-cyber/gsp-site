/* ===== Configuration ===== */
// Set this to your form-handling endpoint (e.g. Formspree, Netlify Forms, Cloudflare Worker, own API).
// Leave empty ("") to fall back to opening the visitor's email app addressed to FALLBACK_EMAIL.
const FORM_ENDPOINT = "";
const FALLBACK_EMAIL = "rayan@sarahics.in";

(function () {
  "use strict";
  document.getElementById("yr").textContent = new Date().getFullYear();

  // mobile menu
  const burger = document.querySelector(".burger"), menu = document.getElementById("menu");
  burger.addEventListener("click", () => {
    const open = menu.classList.toggle("open");
    burger.setAttribute("aria-expanded", open);
  });
  menu.querySelectorAll("a").forEach(a => a.addEventListener("click", () => { menu.classList.remove("open"); burger.setAttribute("aria-expanded", false); }));

  // "Request a pilot" buttons preselect the solution
  const sel = document.getElementById("solution");
  document.querySelectorAll("[data-need]").forEach(b => b.addEventListener("click", () => {
    const v = b.dataset.need;
    [...sel.options].forEach(o => { if (o.text === v) sel.value = o.value || o.text; });
  }));

  // form
  const form = document.getElementById("lead"), status = form.querySelector(".status"), btn = form.querySelector("button");
  const rules = {
    name: v => v.trim().length >= 2 || "Please enter your full name.",
    org: v => v.trim().length >= 2 || "Please enter your organization.",
    country: v => v.trim().length >= 2 || "Please enter your country.",
    email: v => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim()) || "Please enter a valid email address.",
    need: v => v.trim().length >= 20 || "Please describe the need in at least 20 characters."
  };
  function validate() {
    let ok = true;
    Object.keys(rules).forEach(id => {
      const el = document.getElementById(id), box = el.closest(".f"), r = rules[id](el.value);
      box.classList.toggle("bad", r !== true);
      box.querySelector(".err").textContent = r === true ? "" : r;
      if (r !== true) ok = false;
    });
    return ok;
  }
  form.addEventListener("input", e => { if (e.target.id in rules) { const b = e.target.closest(".f"); if (b.classList.contains("bad") && rules[e.target.id](e.target.value) === true) { b.classList.remove("bad"); b.querySelector(".err").textContent = ""; } } });

  form.addEventListener("submit", async e => {
    e.preventDefault();
    status.className = "status"; status.textContent = "";
    if (!validate()) { const first = form.querySelector(".bad input,.bad textarea"); first && first.focus(); return; }
    const data = Object.fromEntries(new FormData(form).entries());
    if (data._gotcha) return; // honeypot
    delete data._gotcha;
    data.submittedAt = new Date().toISOString();

    if (FORM_ENDPOINT) {
      btn.disabled = true; btn.textContent = "Sending…";
      try {
        const res = await fetch(FORM_ENDPOINT, { method: "POST", headers: { "Content-Type": "application/json", "Accept": "application/json" }, body: JSON.stringify(data) });
        if (!res.ok) throw new Error("HTTP " + res.status);
        status.className = "status ok"; status.textContent = "Thank you — your pilot request has been received. We'll reply to " + data.email + ".";
        form.reset();
      } catch (err) {
        status.className = "status warn"; status.textContent = "We couldn't send that automatically. Opening your email app instead…";
        mailto(data);
      } finally { btn.disabled = false; btn.textContent = "Send pilot request"; }
    } else {
      status.className = "status ok"; status.textContent = "Opening your email app with the request pre-filled — just press send.";
      mailto(data);
    }
  });

  function mailto(d) {
    const body = ["Name: " + d.name, "Organization: " + d.organization, "Country: " + d.country, "Email: " + d.email, "Area of interest: " + (d.interest || "—"), "", "Need:", d.need].join("\n");
    window.location.href = "mailto:" + FALLBACK_EMAIL + "?subject=" + encodeURIComponent("Pilot request — " + d.organization) + "&body=" + encodeURIComponent(body);
  }
})();
