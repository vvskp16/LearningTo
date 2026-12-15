// Review-only helper: pick the learner state from the URL hash (#new, #due, #lapsed, #caught-up)
// and show the matching [data-state-only] blocks. Also draws stage glyphs and wires the skill choice.
(function () {
  const states = (document.body.dataset.states || "new due lapsed caught-up").split(" ");
  function apply() {
    const s = states.includes(location.hash.slice(1)) ? location.hash.slice(1) : document.body.dataset.default || states[1] || states[0];
    document.querySelectorAll("[data-state-only]").forEach((el) => {
      el.hidden = !el.dataset.stateOnly.split(" ").includes(s);
    });
    document.querySelectorAll(".review-bar a").forEach((a) => a.toggleAttribute("aria-current", a.hash === "#" + s));
  }
  const bar = document.createElement("div");
  bar.className = "review-bar";
  bar.setAttribute("aria-hidden", "true");
  bar.innerHTML = "mockup state: " + states.map((s) => `<a href="#${s}" tabindex="-1">${s}</a>`).join(" ");
  document.body.appendChild(bar);
  window.addEventListener("hashchange", apply);
  apply();

  const art = {
    seed: '<ellipse cx="10" cy="12" rx="5" ry="3.6" fill="#b9874f"/><path d="M10 8.5c0-2 1-3 2.5-3.5" stroke="#4f9a6e" stroke-width="1.6" fill="none" stroke-linecap="round"/>',
    leaf: '<path d="M4 15C4 8 9 4 16 4c0 7-4 12-12 11z" fill="#4f9a6e"/><path d="M5 14l8-7" stroke="#e7f3ec" stroke-width="1.2"/>',
    blossom: '<g fill="#e7a2b8"><circle cx="10" cy="5.5" r="3.2"/><circle cx="14.3" cy="9" r="3.2"/><circle cx="12.6" cy="14" r="3.2"/><circle cx="7.4" cy="14" r="3.2"/><circle cx="5.7" cy="9" r="3.2"/></g><circle cx="10" cy="10" r="2.4" fill="#f5c84c"/>',
    green: '<circle cx="10" cy="11.5" r="6.2" fill="#8dbb3c"/><path d="M10 5.5c0-1.5.8-2.6 2-3" stroke="#6b4a2b" stroke-width="1.5" fill="none"/>',
    ripe: '<circle cx="10" cy="11.5" r="6.2" fill="#d4553a"/><path d="M10 5.5c0-1.5.8-2.6 2-3" stroke="#6b4a2b" stroke-width="1.5" fill="none"/>',
    open: '<circle cx="10" cy="10" r="5" fill="none" stroke="#66797e" stroke-width="1.5" stroke-dasharray="2 2"/>',
  };
  document.querySelectorAll("[data-glyph]").forEach((el) => {
    el.classList.add("glyph");
    el.setAttribute("aria-hidden", "true");
    el.innerHTML = `<svg viewBox="0 0 20 20">${art[el.dataset.glyph] || ""}</svg>`;
  });

  document.querySelectorAll("[data-skill-choice]").forEach((form) => {
    const btn = form.querySelector("[data-start]");
    form.addEventListener("change", () => {
      const picked = form.querySelector("input:checked");
      if (!picked) return;
      btn.removeAttribute("aria-disabled");
      btn.textContent = "Start " + picked.value;
    });
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      if (btn.getAttribute("aria-disabled") === "true") form.querySelector("[data-hint]").hidden = false;
      else location.href = "session.html#practice";
    });
  });
})();
