/* How We Work: interactive process timeline. Shared by the public Home page and the admin live preview.
   Content lives in content.home.howWeWork (edited in Admin > How We Work). */
(() => {
  "use strict";
  const DEFAULTS = {"visible": true, "layout": "horizontal", "eyebrow": "Our Process", "heading": "How We Work", "subheading": "A Simple Process. A Clear Focus. Better Customer Acquisition.", "description": "We follow a structured process to understand your business, attract the right audience and turn more opportunities into customer enquiries.", "steps": [{"id": "hw-discover", "number": "01", "label": "Discover", "title": "Understand Your Business", "description": "We learn about your services, ideal customers, business goals and current marketing challenges.", "activities": ["Understand your business model.", "Identify your target audience.", "Review your existing online presence.", "Understand your marketing goals."], "icon": "search", "image": "", "visible": true, "order": 1}, {"id": "hw-strategise", "number": "02", "label": "Strategise", "title": "Build the Right Marketing Strategy", "description": "We identify opportunities, study your target audience and create a marketing plan based on your business objectives.", "activities": ["Research customer needs and search intent.", "Analyse competitors.", "Identify the right marketing channels.", "Plan the customer acquisition journey."], "icon": "compass", "image": "", "visible": true, "order": 2}, {"id": "hw-build", "number": "03", "label": "Build", "title": "Create Your Conversion System", "description": "We create or improve your website and landing pages, set up campaigns and make it easier for potential customers to contact you.", "activities": ["Website and landing page development.", "Conversion-focused design.", "Google Ads and Meta Ads setup.", "Lead tracking and follow-up setup."], "icon": "wrench", "image": "", "visible": true, "order": 3}, {"id": "hw-launch", "number": "04", "label": "Launch & Track", "title": "Launch Campaigns and Measure Performance", "description": "We launch your campaigns and track important actions such as calls, WhatsApp clicks and form submissions.", "activities": ["Campaign launch.", "Conversion tracking.", "Performance monitoring.", "Lead source analysis."], "icon": "rocket", "image": "", "visible": true, "order": 4}, {"id": "hw-optimise", "number": "05", "label": "Optimise", "title": "Analyse, Improve and Grow", "description": "We review performance, identify what's working and make data-driven improvements to help your business generate relevant enquiries.", "activities": ["Analyse campaign performance.", "Identify weak points.", "Improve landing pages and campaigns.", "Refine targeting and conversion tracking."], "icon": "trending", "image": "", "visible": true, "order": 5}], "closingHeadline": "Ready to Get Started?", "closingText": "Let's understand your business and find opportunities to improve your customer acquisition.", "ctaText": "Book a Free Discovery Call", "ctaLink": "contact.html", "design": {"bgColor": "", "textColor": "", "indicatorStyle": "filled", "iconStyle": "soft", "spacing": "normal", "animations": true}};
  const ICONS = {
    search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5"/>',
    compass: '<circle cx="12" cy="12" r="9"/><path d="m15.5 8.5-2 5-5 2 2-5 5-2Z"/>',
    wrench: '<path d="M14.5 6.5a4 4 0 0 0-5 5L4 17l3 3 5.5-5.5a4 4 0 0 0 5-5l-2.5 2.5-2.5-.5-.5-2.5 2.5-2.5Z"/>',
    rocket: '<path d="M14 4c3.5-.5 6-.3 6-.3s.2 2.5-.3 6L14 15.7 8.3 10 14 4Z"/><path d="M8.3 10 5 11l-2 2 4 1M14 15.7 13 19l-2 2-1-4"/><circle cx="15" cy="9" r="1.4"/>',
    trending: '<path d="m3 17 6-6 4 4 8-8"/><path d="M15 7h6v6"/>',
    target: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1" fill="currentColor"/>',
    users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.5-4 2.6-6 6.5-6s6 2 6.5 6M16 5a3.2 3.2 0 0 1 0 6.2M18.5 14.2c1.8.7 2.8 2.5 3 5.3"/>',
    layers: '<path d="m12 3 9 5-9 5-9-5 9-5Z"/><path d="m3 12.5 9 5 9-5M3 16.5l9 5 9-5"/>',
    chart: '<path d="M4 20V10m6 10V4m6 16v-7m4 7H3"/>',
    refresh: '<path d="M20 11a8 8 0 0 0-14.5-3.6L4 9m0-5v5h5M4 13a8 8 0 0 0 14.5 3.6L20 15m0 5v-5h-5"/>',
    chat: '<path d="M4 5h16v11H9l-5 4V5Z"/><path d="M8 9.5h8M8 12.5h5"/>',
    phone: '<path d="M6.5 3h3l1.5 4.5-2 1.3a11 11 0 0 0 5.2 5.2l1.3-2L20 13.5v3A2.5 2.5 0 0 1 17.5 19 14.5 14.5 0 0 1 5 6.5 2.5 2.5 0 0 1 6.5 3Z"/>',
    shield: '<path d="M12 3 4.5 6v5.5c0 4.6 3.1 8 7.5 9.5 4.4-1.5 7.5-4.9 7.5-9.5V6L12 3Z"/><path d="m8.8 12 2.4 2.4 4-4.4"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.3 2.5 3.5 5.5 3.5 9S14.3 18.5 12 21c-2.3-2.5-3.5-5.5-3.5-9S9.7 5.5 12 3Z"/>',
    spark: '<path d="m12 3 1.7 5.3L19 10l-5.3 1.7L12 17l-1.7-5.3L5 10l5.3-1.7L12 3Z"/><path d="m19 16 .7 2.3L22 19l-2.3.7L19 22l-.7-2.3L16 19l2.3-.7L19 16Z"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/>',
    check: '<circle cx="12" cy="12" r="9"/><path d="m8 12.4 2.6 2.6L16 9.5"/>'
  };
  const ICON_NAMES = Object.keys(ICONS);
  const LAYOUTS = ["horizontal", "vertical"];
  const SPACING = { compact: "72px", normal: "112px", spacious: "148px" };
  const IND = ["filled", "outline", "soft"];
  const ICON_STYLES = ["soft", "outline", "solid", "plain"];

  const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const href = (v, fb = "contact.html") => {
    const s = String(v ?? "").trim();
    if (!s || /^\s*(javascript|data|vbscript):/i.test(s)) return fb;
    return /^(https?:\/\/|mailto:|tel:|\/|#|[a-z0-9_\-./?=&#%]+$)/i.test(s) ? s : fb;
  };
  const img = (v) => { const s = String(v ?? "").trim(); return /^(\/?assets\/|https:\/\/)/i.test(s) && !s.includes("..") ? s : ""; };
  const color = (v) => (/^#[0-9a-f]{3,8}$/i.test(String(v ?? "").trim()) ? String(v).trim() : "");
  const pick = (v, list, fb) => (list.includes(v) ? v : fb);
  const icon = (name) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ICONS.spark}</svg>`;
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const defaults = () => clone(DEFAULTS);
  const numOf = (s, i) => String(s.number || "").trim() || String(i + 1).padStart(2, "0");

  function normalize(cfg) {
    const w = cfg && typeof cfg === "object" ? cfg : defaults();
    const steps = (Array.isArray(w.steps) ? w.steps : []).filter((x) => x && x.visible !== false && String(x.title || "").trim())
      .sort((a, b) => (Number(a.order) || 0) - (Number(b.order) || 0));
    return { w, steps, design: w.design || {} };
  }

  function panelHTML(s, i) {
    const acts = (Array.isArray(s.activities) ? s.activities : []).filter((a) => String(a || "").trim());
    const src = img(s.image);
    return `<div class="hw-panel-grid"><div class="hw-panel-main"><span class="hw-ico">${icon(s.icon)}</span><p class="hw-kicker">Step ${esc(numOf(s, i))}${s.label ? ` · ${esc(s.label)}` : ""}</p><h3>${esc(s.title)}</h3><p class="hw-text">${esc(s.description)}</p></div>${(acts.length || src) ? `<div class="hw-panel-side">${src ? `<img class="hw-pic" src="${esc(src)}" alt="" loading="lazy" decoding="async">` : ""}${acts.length ? `<p class="hw-act-title">Key activities</p><ul class="hw-acts">${acts.map((a) => `<li><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12.5 4.2 4.2L19 7"/></svg><span>${esc(a)}</span></li>`).join("")}</ul>` : ""}</div>` : ""}</div>`;
  }

  function buildInner(w, steps, mode, active) {
    const n = steps.length;
    const lis = steps.map((s, i) => {
      const on = i === active;
      const cls = `hw-step hw-reveal${on ? " is-active" : ""}${i < active ? " is-done" : ""}`;
      const btn = `<button class="hw-node" type="button" id="hw-btn-${i}" data-i="${i}" aria-expanded="${on}" aria-controls="hw-panel-${i}"><span class="hw-kicker-s">Step ${esc(numOf(s, i))}</span><span class="hw-badge">${icon(s.icon)}</span><span class="hw-name">${esc(s.label || s.title)}</span></button>`;
      const inline = mode === "vertical" ? `<div class="hw-collapse"><div class="hw-collapse-in"><div class="hw-panel" id="hw-panel-${i}" role="region" aria-labelledby="hw-btn-${i}"${on ? "" : " inert aria-hidden=\"true\""}>${panelHTML(s, i)}</div></div></div>` : "";
      return `<li class="${cls}" style="--i:${i}">${btn}${inline}</li>`;
    }).join("");
    const detail = mode === "horizontal" ? `<div class="hw-detail"><div class="hw-panel" id="hw-panel-${active}" role="region" aria-labelledby="hw-btn-${active}">${panelHTML(steps[active], active)}</div></div>` : "";
    const closing = (w.closingHeadline || w.ctaText) ? `<div class="hw-closing hw-reveal"><div><h3>${esc(w.closingHeadline)}</h3>${w.closingText ? `<p>${esc(w.closingText)}</p>` : ""}</div>${w.ctaText ? `<a class="button button--primary" href="${esc(href(w.ctaLink))}">${esc(w.ctaText)}<svg aria-hidden="true" viewBox="0 0 24 24" fill="none"><path d="M5 12h14m-5-5 5 5-5 5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg></a>` : ""}</div>` : "";
    return `<div class="container"><div class="hw-head hw-reveal"><div>${w.eyebrow ? `<p class="eyebrow">${esc(w.eyebrow)}</p>` : ""}<h2 id="hw-title">${esc(w.heading)}</h2>${w.subheading ? `<p class="hw-sub">${esc(w.subheading)}</p>` : ""}</div>${w.description ? `<p class="hw-desc">${esc(w.description)}</p>` : ""}</div><div class="hw-timeline" data-mode="${mode}" style="--hw-n:${n};--hw-arrow:${((active + 0.5) / n) * 100}%"><ol class="hw-steps">${lis}</ol>${detail}</div>${closing}</div>`;
  }

  let observer;
  function watchReveals(root, on) {
    const els = [...root.querySelectorAll(".hw-reveal")];
    if (!on || !("IntersectionObserver" in window)) { els.forEach((e) => e.classList.add("is-in")); return; }
    observer?.disconnect();
    observer = new IntersectionObserver((entries) => entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("is-in"); observer.unobserve(e.target); } }), { threshold: 0.12, rootMargin: "0px 0px -6% 0px" });
    els.forEach((e) => observer.observe(e));
  }

  function setActive(root, i, focus) {
    const st = root._hw; const steps = st.steps; if (i < 0 || i >= steps.length) return;
    st.active = i;
    root.querySelectorAll(".hw-step").forEach((li, k) => {
      li.classList.toggle("is-active", k === i); li.classList.toggle("is-done", k < i);
      const b = li.querySelector(".hw-node"); b.setAttribute("aria-expanded", String(k === i));
      const p = li.querySelector(".hw-panel"); if (p) { if (k === i) { p.removeAttribute("inert"); p.removeAttribute("aria-hidden"); } else { p.setAttribute("inert", ""); p.setAttribute("aria-hidden", "true"); } }
    });
    const tl = root.querySelector(".hw-timeline"); tl.style.setProperty("--hw-arrow", `${((i + 0.5) / steps.length) * 100}%`);
    const detail = root.querySelector(".hw-detail");
    if (detail) {
      detail.innerHTML = `<div class="hw-panel hw-swap" id="hw-panel-${i}" role="region" aria-labelledby="hw-btn-${i}">${panelHTML(steps[i], i)}</div>`;
    }
    if (focus) root.querySelector(`#hw-btn-${i}`)?.focus();
  }

  function render(root, cfg, opts = {}) {
    const { w, steps, design } = normalize(cfg);
    root._hwCfg = cfg; root._hwOpts = opts;
    if (!steps.length || w.visible === false) { root.hidden = true; root.style.display = "none"; root.innerHTML = ""; return false; }
    root.hidden = false; root.style.display = "";
    const st = root._hw || (root._hw = { active: 0, mq: matchMedia("(min-width: 861px)") });
    st.steps = steps; if (st.active >= steps.length) st.active = 0;
    const layout = pick(w.layout, LAYOUTS, "horizontal");
    const mode = layout === "horizontal" && st.mq.matches ? "horizontal" : "vertical";
    const anim = design.animations !== false && !matchMedia("(prefers-reduced-motion: reduce)").matches;
    root.className = `section hw-section${opts.preview ? " is-preview" : ""}${color(design.textColor) ? " hw-custom-text" : ""}`;
    root.id = root.id || "how-we-work";
    root.setAttribute("aria-labelledby", "hw-title");
    root.dataset.indicator = pick(design.indicatorStyle, IND, "filled");
    root.dataset.icons = pick(design.iconStyle, ICON_STYLES, "soft");
    root.dataset.anim = anim ? "on" : "off";
    root.style.cssText = [color(design.bgColor) && `--hw-bg:${color(design.bgColor)}`, color(design.textColor) && `--hw-text:${color(design.textColor)}`, `--hw-pad:${SPACING[design.spacing] || SPACING.normal}`].filter(Boolean).join(";");
    root.innerHTML = buildInner(w, steps, mode, st.active);
    if (!root._hwBound) {
      root._hwBound = true;
      root.addEventListener("click", (e) => { const b = e.target.closest(".hw-node"); if (b) setActive(root, Number(b.dataset.i), false); });
      root.addEventListener("keydown", (e) => {
        const b = e.target.closest(".hw-node"); if (!b) return;
        const n = root._hw.steps.length; let i = Number(b.dataset.i);
        if (e.key === "ArrowRight" || e.key === "ArrowDown") i = (i + 1) % n; else if (e.key === "ArrowLeft" || e.key === "ArrowUp") i = (i - 1 + n) % n; else if (e.key === "Home") i = 0; else if (e.key === "End") i = n - 1; else return;
        e.preventDefault(); setActive(root, i, true);
      });
      st.mq.addEventListener?.("change", () => render(root, root._hwCfg, root._hwOpts));
    }
    watchReveals(root, anim && !opts.preview);
    return true;
  }

  function validate(cfg) {
    if (!cfg || typeof cfg !== "object") return "";
    if (!String(cfg.heading || "").trim()) return "How We Work: the main heading cannot be empty.";
    const steps = cfg.steps || [];
    const bad = steps.findIndex((x) => x.visible !== false && !String(x.title || "").trim());
    if (bad >= 0) return `How We Work: step ${bad + 1} needs a title (or turn it off).`;
    if (steps.length > 10) return "How We Work: please keep it to 10 steps or fewer.";
    for (const key of ["bgColor", "textColor"]) {
      const v = String((cfg.design || {})[key] || "").trim();
      if (v && !color(v)) return "How We Work: colours must be hex codes like #0b1b3d (or empty to use the theme).";
    }
    const link = String(cfg.ctaLink || "").trim();
    if (link && href(link, "") === "") return "How We Work: the button link is not valid. Use a page like contact.html, a full https:// link, #section, tel: or mailto:.";
    return "";
  }

  function mount() {
    const host = document.getElementById("how-we-work"); if (!host) return;
    const content = (window.Site && window.Site.content) || window.__SITE_CONTENT__ || {};
    render(host, (content.home && content.home.howWeWork) || defaults());
  }

  window.HowWeWork = { defaults, iconNames: ICON_NAMES, mountInto: render, validate, mount, setActive: (root, i) => setActive(root, i, false) };
  if (document.getElementById("how-we-work") && !document.querySelector(".admin-shell")) {
    mount();
    document.addEventListener("site:content", mount);
  }
})();
