/* Why Choose Us section: shared renderer used by the public Home page AND the admin live preview.
   Content lives in content.home.whyChoose (edited in Admin > Why Choose Us). */
(() => {
  "use strict";
  const DEFAULTS = {"visible": true, "layout": "featured", "eyebrow": "Our Approach", "heading": "Why Choose Us?", "subheading": "We Focus on What Actually Grows Your Business.", "description": "Getting website visitors is one thing. Turning them into potential customers is what matters. We combine strategy, conversion-focused design and performance marketing to help businesses generate relevant enquiries.", "items": [{"id": "why-click", "title": "Every Click Has a Purpose", "description": "We build conversion-focused websites and landing pages designed to guide visitors towards calling, messaging or requesting your services.", "icon": "target", "image": "", "visible": true, "order": 1}, {"id": "why-track", "title": "No Guesswork. Track What Matters.", "description": "We help track calls, WhatsApp clicks, form submissions and campaign performance so you can make better marketing decisions.", "icon": "chart", "image": "", "visible": true, "order": 2}, {"id": "why-customers", "title": "Marketing Built Around Your Customers", "description": "We understand your target audience, their needs and what motivates them to contact a business. Your marketing is planned around real customer intent.", "icon": "users", "image": "", "visible": true, "order": 3}, {"id": "why-traffic", "title": "Less Wasted Traffic, More Relevant Enquiries", "description": "We focus on reaching the right audience and improving the experience after they click your ads.", "icon": "funnel", "image": "", "visible": true, "order": 4}, {"id": "why-system", "title": "One Connected Customer Acquisition System", "description": "From website design and landing pages to Google Ads, Meta Ads and lead follow-up, we connect the key parts of your online marketing.", "icon": "layers", "image": "", "visible": true, "order": 5}, {"id": "why-improve", "title": "Continuous Improvement, Not Set-and-Forget", "description": "We monitor performance, identify weak points and make practical improvements based on available data.", "icon": "refresh", "image": "", "visible": true, "order": 6}], "closingHeadline": "Your Business Deserves More Than Just Online Visibility.", "closingText": "Let's build a marketing system that helps turn potential customers into real enquiries.", "ctaText": "Let's Grow Your Business", "ctaLink": "contact.html", "design": {"bgColor": "", "textColor": "", "cardColor": "", "spacing": "normal", "iconStyle": "soft", "radius": "medium"}};
  const ICONS = {
    target: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1" fill="currentColor"/>',
    chart: '<path d="M4 20V10m6 10V4m6 16v-7m4 7H3"/>',
    users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.5-4 2.6-6 6.5-6s6 2 6.5 6M16 5a3.2 3.2 0 0 1 0 6.2M18.5 14.2c1.8.7 2.8 2.5 3 5.3"/>',
    funnel: '<path d="M3 5h18l-7 8.5V20l-4-2v-4.5L3 5Z"/>',
    layers: '<path d="m12 3 9 5-9 5-9-5 9-5Z"/><path d="m3 12.5 9 5 9-5M3 16.5l9 5 9-5"/>',
    refresh: '<path d="M20 11a8 8 0 0 0-14.5-3.6L4 9m0-5v5h5M4 13a8 8 0 0 0 14.5 3.6L20 15m0 5v-5h-5"/>',
    phone: '<path d="M6.5 3h3l1.5 4.5-2 1.3a11 11 0 0 0 5.2 5.2l1.3-2L20 13.5v3A2.5 2.5 0 0 1 17.5 19 14.5 14.5 0 0 1 5 6.5 2.5 2.5 0 0 1 6.5 3Z"/>',
    chat: '<path d="M4 5h16v11H9l-5 4V5Z"/><path d="M8 9.5h8M8 12.5h5"/>',
    shield: '<path d="M12 3 4.5 6v5.5c0 4.6 3.1 8 7.5 9.5 4.4-1.5 7.5-4.9 7.5-9.5V6L12 3Z"/><path d="m8.8 12 2.4 2.4 4-4.4"/>',
    spark: '<path d="m12 3 1.7 5.3L19 10l-5.3 1.7L12 17l-1.7-5.3L5 10l5.3-1.7L12 3Z"/><path d="m19 16 .7 2.3L22 19l-2.3.7L19 22l-.7-2.3L16 19l2.3-.7L19 16Z"/>',
    search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.3 2.5 3.5 5.5 3.5 9S14.3 18.5 12 21c-2.3-2.5-3.5-5.5-3.5-9S9.7 5.5 12 3Z"/>',
    rocket: '<path d="M14 4c3.5-.5 6-.3 6-.3s.2 2.5-.3 6L14 15.7 8.3 10 14 4Z"/><path d="M8.3 10 5 11l-2 2 4 1M14 15.7 13 19l-2 2-1-4"/><circle cx="15" cy="9" r="1.4"/>',
    mail: '<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="m4 7 8 6 8-6"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/>',
    check: '<circle cx="12" cy="12" r="9"/><path d="m8 12.4 2.6 2.6L16 9.5"/>'
  };
  const ICON_NAMES = Object.keys(ICONS);
  const LAYOUTS = ["featured", "grid", "timeline"];
  const SPACING = { compact: "72px", normal: "112px", spacious: "148px" };
  const RADIUS = { small: "12px", medium: "20px", large: "30px" };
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

  /* Small abstract illustrations (no stock photos, no fake numbers) */
  const ART = [
    '<svg class="wc-art" viewBox="0 0 320 190" fill="none" aria-hidden="true"><rect class="n" x="8" y="10" width="172" height="124" rx="12" stroke-width="1.5"/><path class="n" d="M8 34h172" stroke-width="1.5"/><circle class="f" cx="22" cy="22" r="3"/><circle class="f" cx="33" cy="22" r="3"/><circle class="f" cx="44" cy="22" r="3"/><rect class="n" x="24" y="50" width="98" height="9" rx="4.5" stroke-width="1.5"/><rect class="n" x="24" y="68" width="138" height="6" rx="3" stroke-width="1.5"/><rect class="a" x="24" y="92" width="66" height="24" rx="12" stroke-width="2"/><path class="f2" d="M70 100l15 6-6.5 2.2-2.4 6.6z"/><path class="a dash" d="M92 104C130 104 150 76 204 76" stroke-width="2" stroke-dasharray="4 5"/><circle class="f2" cx="204" cy="76" r="4.5"/><path class="a" d="M204 76 252 34M204 76h50M204 76l48 44" stroke-width="1.6"/><rect class="a" x="252" y="14" width="44" height="40" rx="11" stroke-width="2"/><path class="a" d="M268 28l3-3 4 4-2 2a8 8 0 0 0 3 3l2-2 4 4-3 3c-6 0-13-7-11-11Z" stroke-width="1.4"/><rect class="a" x="254" y="58" width="52" height="40" rx="11" stroke-width="2"/><path class="a" d="M268 72h24v12h-14l-6 5V72Z" stroke-width="1.4"/><rect class="a" x="252" y="102" width="44" height="40" rx="11" stroke-width="2"/><path class="a" d="M264 116h20M264 123h20M264 130h12" stroke-width="1.6"/></svg>',
    '<svg class="wc-art" viewBox="0 0 240 120" fill="none" aria-hidden="true"><path class="n" d="M10 108h220" stroke-width="1.5"/><rect class="a bar" x="24" y="78" width="24" height="30" rx="5" stroke-width="1.8"/><rect class="a bar" x="62" y="60" width="24" height="48" rx="5" stroke-width="1.8"/><rect class="a bar" x="100" y="68" width="24" height="40" rx="5" stroke-width="1.8"/><rect class="a bar" x="138" y="40" width="24" height="68" rx="5" stroke-width="1.8"/><rect class="a bar" x="176" y="20" width="24" height="88" rx="5" stroke-width="1.8"/><path class="n dash" d="M36 62 74 46l38 8 38-26 38-16" stroke-width="1.6" stroke-dasharray="3 5"/><circle class="f2" cx="188" cy="12" r="4"/></svg>',
    '<svg class="wc-art" viewBox="0 0 240 120" fill="none" aria-hidden="true"><circle class="n" cx="120" cy="60" r="54" stroke-width="1.4"/><circle class="n" cx="120" cy="60" r="36" stroke-width="1.4"/><circle class="a" cx="120" cy="60" r="18" stroke-width="2"/><circle class="f2" cx="120" cy="60" r="5"/><circle class="f" cx="52" cy="40" r="4"/><circle class="f" cx="196" cy="34" r="4"/><circle class="f" cx="180" cy="92" r="4"/><circle class="f" cx="70" cy="96" r="4"/><path class="a dash" d="M56 42 108 56M192 38l-60 18M176 90l-46-24" stroke-width="1.4" stroke-dasharray="3 4"/></svg>'
  ];

  const num = (i) => String(i + 1).padStart(2, "0");
  const visual = (item, art) => { const src = img(item.image); return src ? `<div class="wc-visual wc-visual--photo"><img src="${esc(src)}" alt="" loading="lazy" decoding="async"></div>` : (art ? `<div class="wc-visual">${art}</div>` : ""); };
  const iconBox = (item) => `<span class="wc-ico">${icon(item.icon)}</span>`;
  const copy = (item) => `<h3>${esc(item.title)}</h3><p>${esc(item.description)}</p>`;

  function card(item, i, mod, art) {
    return `<article class="wc-card wc-card--${mod} wc-reveal" style="--i:${i}"><span class="wc-num" aria-hidden="true">${num(i)}</span><div class="wc-card-body">${iconBox(item)}${copy(item)}</div>${visual(item, art)}</article>`;
  }
  function step(item, i) {
    return `<li class="wc-step wc-reveal" style="--i:${i}"><span class="wc-step-num" aria-hidden="true">${num(i)}</span><div class="wc-step-card">${iconBox(item)}${copy(item)}${visual(item, "")}</div></li>`;
  }

  function board(layout, items) {
    if (layout === "grid") return `<div class="wc-board wc-board--grid">${items.map((it, i) => card(it, i, "grid", "")).join("")}</div>`;
    if (layout === "timeline") return `<ol class="wc-flow wc-flow--vertical">${items.map(step).join("")}</ol>`;
    const [a, b, c, ...rest] = items;
    return `<div class="wc-board wc-board--featured">${a ? card(a, 0, "hero", ART[0]) : ""}${b ? card(b, 1, "side", ART[1]) : ""}${c ? card(c, 2, "side", ART[2]) : ""}</div>${rest.length ? `<ol class="wc-flow">${rest.map((it, i) => step(it, i + 3)).join("")}</ol>` : ""}`;
  }

  function normalize(cfg) {
    const d = defaults();
    const w = cfg && typeof cfg === "object" ? cfg : d;
    const items = (Array.isArray(w.items) ? w.items : []).filter((x) => x && x.visible !== false && String(x.title || "").trim())
      .sort((x, y) => (Number(x.order) || 0) - (Number(y.order) || 0));
    return { w, items, design: w.design || {} };
  }

  function sectionHTML(cfg, opts = {}) {
    const { w, items, design } = normalize(cfg);
    const vars = [
      color(design.bgColor) && `--wc-bg:${color(design.bgColor)}`,
      color(design.textColor) && `--wc-text:${color(design.textColor)}`,
      color(design.cardColor) && `--wc-card:${color(design.cardColor)}`,
      `--wc-pad:${SPACING[design.spacing] || SPACING.normal}`,
      `--wc-r:${RADIUS[design.radius] || RADIUS.medium}`
    ].filter(Boolean).join(";");
    const layout = pick(w.layout, LAYOUTS, "featured");
    const iconStyle = pick(design.iconStyle, ICON_STYLES, "soft");
    const cls = `section why-section${opts.preview ? " is-preview" : ""}${color(design.textColor) ? " wc-custom-text" : ""}`;
    const closing = (w.closingHeadline || w.ctaText) ? `<div class="wc-closing wc-reveal"><div><h3>${esc(w.closingHeadline)}</h3>${w.closingText ? `<p>${esc(w.closingText)}</p>` : ""}</div>${w.ctaText ? `<a class="button button--primary" href="${esc(href(w.ctaLink))}">${esc(w.ctaText)}<svg aria-hidden="true" viewBox="0 0 24 24" fill="none"><path d="M5 12h14m-5-5 5 5-5 5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg></a>` : ""}</div>` : "";
    return `<section class="${cls}" id="why-choose" aria-labelledby="why-title" data-layout="${layout}" data-icons="${iconStyle}" style="${esc(vars)}"><div class="container"><div class="wc-head wc-reveal"><div>${w.eyebrow ? `<p class="eyebrow">${esc(w.eyebrow)}</p>` : ""}<h2 id="why-title">${esc(w.heading)}</h2>${w.subheading ? `<p class="wc-sub">${esc(w.subheading)}</p>` : ""}</div>${w.description ? `<p class="wc-desc">${esc(w.description)}</p>` : ""}</div>${board(layout, items)}${closing}</div></section>`;
  }

  function validate(cfg) {
    if (!cfg || typeof cfg !== "object") return "";
    if (!String(cfg.heading || "").trim()) return "Why Choose Us: the main heading cannot be empty.";
    const bad = (cfg.items || []).findIndex((x) => x.visible !== false && !String(x.title || "").trim());
    if (bad >= 0) return `Why Choose Us: item ${bad + 1} needs a title (or turn it off).`;
    if ((cfg.items || []).length > 12) return "Why Choose Us: please keep it to 12 items or fewer.";
    for (const key of ["bgColor", "textColor", "cardColor"]) {
      const v = String((cfg.design || {})[key] || "").trim();
      if (v && !color(v)) return "Why Choose Us: colours must be hex codes like #0b1b3d (or empty to use the theme).";
    }
    const link = String(cfg.ctaLink || "").trim();
    if (link && href(link, "") === "") return "Why Choose Us: the button link is not valid. Use a page like contact.html, a full https:// link, #section, tel: or mailto:.";
    return "";
  }

  let observer;
  function watchReveals(root) {
    const els = [...root.querySelectorAll(".wc-reveal")];
    if (!("IntersectionObserver" in window) || matchMedia("(prefers-reduced-motion: reduce)").matches) { els.forEach((e) => e.classList.add("is-in")); return; }
    observer?.disconnect();
    observer = new IntersectionObserver((entries) => entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("is-in"); observer.unobserve(e.target); } }), { threshold: 0.12, rootMargin: "0px 0px -6% 0px" });
    els.forEach((e) => observer.observe(e));
  }

  function mount() {
    const host = document.getElementById("why-choose");
    if (!host) return;
    const content = (window.Site && window.Site.content) || window.__SITE_CONTENT__ || {};
    const cfg = (content.home && content.home.whyChoose) || defaults();
    const items = normalize(cfg).items;
    if (cfg.visible === false || !items.length) { host.hidden = true; host.style.display = "none"; host.innerHTML = ""; return; }
    const holder = document.createElement("div");
    holder.innerHTML = sectionHTML(cfg);
    const fresh = holder.firstElementChild;
    host.replaceWith(fresh);
    watchReveals(fresh);
  }

  window.WhyChoose = { defaults, iconNames: ICON_NAMES, sectionHTML, validate, mount };
  if (document.getElementById("why-choose") && !document.querySelector(".admin-shell")) {
    mount();
    document.addEventListener("site:content", mount);
  }
})();
