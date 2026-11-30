"use strict";
/*
 * Shared, environment-neutral maintenance logic used by both _worker.js (Cloudflare) and server.js (Node).
 * Pure functions only: no file, database or network access.
 * Auto-fix scope is limited to the three settings sections (global, contact, seo).
 * Everything else (projects, services, media, pages, about, home) is only reported, never changed.
 */

const SETTINGS_SECTIONS = ["global", "contact", "seo"];
const THEMES = ["charcoal-orange", "midnight-blue", "slate-purple", "emerald-dark", "premium-navy-gold"];
const MEDIA_TYPES = ["photo", "video"];
const IMG_RE = /^\/?assets\/[a-zA-Z0-9_/.-]+\.(?:svg|png|jpe?g|webp|gif)$/i;
const LINK_RE = /^(?:https?:\/\/\S+|mailto:\S+|tel:\S+|#\S*|[a-z0-9-]+\.html(?:[?#]\S*)?|\/?assets\/\S+|\/(?!\/)\S*)$/i;
const DOMAIN_RE = /^(?:www\.)?[a-z0-9-]+(?:\.[a-z0-9-]+)+(?:[/?#]\S*)?$/i;
const YT_RE = /(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|shorts\/|live\/))[\w-]{11}/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const UNSAFE_RE = /^\s*(?:javascript|data|vbscript):/i;

const clone = (v) => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));
const isObj = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
const getPath = (o, p) => p.split(".").reduce((v, k) => (v === undefined || v === null ? undefined : v[k]), o);
function setPath(o, p, value) {
  const keys = p.split(".");
  const last = keys.pop();
  let t = o;
  for (const k of keys) { if (!isObj(t[k]) && !Array.isArray(t[k])) t[k] = {}; t = t[k]; }
  t[last] = value;
}
const normImg = (v) => String(v || "").trim().replace(/^\//, "");

function formatBytes(n) {
  if (n === null || n === undefined) return "unknown size";
  if (n < 1024) return `${n} B`;
  if (n < 1048576) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / 1048576).toFixed(2)} MB`;
}

/** Every local image path referenced by the content (used for existence checks and cache refresh). */
function collectImageRefs(content) {
  const out = new Set();
  const add = (v) => { const s = String(v || "").trim(); if (IMG_RE.test(s)) out.add(normImg(s)); };
  const c = content || {};
  ["profilePhoto", "aboutPhoto", "logoImage", "favicon", "ogImage"].forEach((k) => add(c.global && c.global[k]));
  if (isObj(c.seo)) Object.values(c.seo).forEach((p) => isObj(p) && add(p.ogImage));
  (Array.isArray(c.projects) ? c.projects : []).forEach((p) => { if (!isObj(p)) return; add(p.image); (Array.isArray(p.gallery) ? p.gallery : []).forEach((g) => add(isObj(g) ? g.image || g.url : g)); });
  (Array.isArray(c.media) ? c.media : []).forEach((m) => isObj(m) && add(m.url));
  return out;
}

/** File names under assets/uploads/ that appear anywhere in the content (media, projects, settings, text). */
function collectReferencedUploads(content) {
  const out = new Set();
  const text = JSON.stringify(content || {});
  for (const m of text.matchAll(/assets\/uploads\/([a-zA-Z0-9._-]+)/g)) out.add(m[1]);
  return out;
}

/**
 * Validate settings and compute safe fixes.
 * opts.missing: Set of normalised image paths that do not exist on storage.
 * opts.trackingMax: maximum length for tracking code boxes.
 * Returns { issues, next, summary } where `next` holds corrected global/contact/seo only.
 */
function analyze(content, defaults, opts = {}) {
  const missing = opts.missing || new Set();
  const trackingMax = opts.trackingMax || 20000;
  const issues = [];
  const next = {};
  const def = defaults || {};

  const add = (severity, path, label, message, fix, action, reportOnly) => issues.push({
    id: `i${issues.length}`, severity, path, label, message,
    fixable: Boolean(fix) && !reportOnly, fixValue: fix ? fix.value : undefined, action: action || "", reportOnly: Boolean(reportOnly)
  });

  for (const section of SETTINGS_SECTIONS) {
    const value = content && content[section];
    if (isObj(value)) next[section] = clone(value);
    else if (isObj(def[section])) {
      next[section] = clone(def[section]);
      add("error", section, `${section} settings`, "This settings section is missing or corrupted.", { value: clone(def[section]) }, "", false);
    } else {
      next[section] = {};
      add("error", section, `${section} settings`, "This settings section is missing or corrupted and no safe default exists.", null, "Restore a settings backup or re-save the section from its Admin page.");
    }
  }

  const fixField = (path, newValue, severity, label, message) => {
    setPath(next, path, newValue);
    add(severity, path, label, message, { value: newValue });
  };

  // Generic string checker. kind: text | enum | image | link | url | email | phone | wa | youtube
  function check(path, label, kind, o = {}) {
    let v = getPath(next, path);
    const d = getPath(def, path);
    const fallback = typeof d === "string" ? d : "";
    if (v === undefined) {
      if (o.required && fallback) fixField(path, fallback, "warning", label, "Setting was missing; safe default restored.");
      return;
    }
    if (typeof v !== "string") {
      if (v === null) { if (o.required && fallback) fixField(path, fallback, "warning", label, "Setting was empty; safe default restored."); else if (!o.required) setPath(next, path, ""); return; }
      return fixField(path, o.required ? fallback : "", "warning", label, `Expected text but found ${Array.isArray(v) ? "a list" : typeof v}; reset to ${o.required ? "default" : "empty"}.`);
    }
    let t = v.trim();
    if (/^(undefined|null)$/i.test(t)) t = "";
    if (t !== v) { setPath(next, path, t); add("info", path, label, "Removed stray spaces or placeholder text.", { value: t }); v = t; }
    if (t === "") { if (o.required && fallback) fixField(path, fallback, "warning", label, "Required setting was empty; safe default restored."); return; }

    const reset = (why) => fixField(path, o.required ? fallback : (kind === "enum" ? fallback : ""), "warning", label, `${why} Reset to ${o.required || kind === "enum" ? "the safe default" : "empty"}.`);
    switch (kind) {
      case "enum": if (!o.values.includes(t)) reset(`"${t}" is not a valid option.`); break;
      case "image":
        if (!IMG_RE.test(t)) reset(/^https?:/i.test(t) ? "External image links are not supported; upload the image in Images / Media." : "Not a valid local image path.");
        else if (missing.has(normImg(t))) reset("The image file no longer exists.");
        break;
      case "link":
        if (UNSAFE_RE.test(t)) reset("Unsafe link type blocked.");
        else if (!LINK_RE.test(t)) {
          if (DOMAIN_RE.test(t)) fixField(path, `https://${t}`, "info", label, "Added missing https:// to the link.");
          else add("error", path, label, `"${t}" is not a valid link.`, null, "Use a full URL (https://…), a page such as contact.html, mailto:, tel: or #section.");
        }
        break;
      case "url": {
        let candidate = t;
        if (!/^https?:\/\//i.test(candidate) && DOMAIN_RE.test(candidate)) { candidate = `https://${candidate}`; fixField(path, candidate, "info", label, "Added missing https:// to the address."); }
        try { const u = new URL(candidate); if (!/^https?:$/.test(u.protocol)) throw new Error("scheme"); }
        catch (_) { add("error", path, label, `"${t}" is not a valid web address.`, null, "Enter a full address such as https://example.com."); }
        break;
      }
      case "email": {
        const e = t.replace(/^mailto:/i, "").toLowerCase();
        if (e !== t) fixField(path, e, "info", label, "Normalised the email address.");
        if (!EMAIL_RE.test(e)) add("error", path, label, `"${t}" is not a valid email address.`, null, "Enter an address like name@example.com.");
        break;
      }
      case "phone": {
        const digits = t.replace(/\D/g, "");
        if (!/^\+?[0-9][0-9\s().-]*$/.test(t) || digits.length < 7 || digits.length > 15) add("error", path, label, `"${t}" is not a valid phone number.`, null, "Use 7–15 digits, optionally starting with + and country code.");
        break;
      }
      case "wa": {
        const digits = t.replace(/\D/g, "");
        if (digits.length < 7 || digits.length > 15) add("error", path, label, `"${t}" is not a valid WhatsApp number.`, null, "Use digits with country code, e.g. 919876543210.");
        else if (digits !== t) fixField(path, digits, "info", label, "WhatsApp number must be digits only (country code included); symbols removed.");
        break;
      }
      case "youtube":
        if (!YT_RE.test(t)) add("error", path, label, "Not a recognised YouTube link.", null, "Paste a youtube.com/watch, youtu.be, /shorts or /embed link, or clear the field.");
        break;
      default: break;
    }
  }

  // ---- global ----
  const g = next.global;
  check("global.theme", "Theme", "enum", { values: THEMES, required: true });
  check("global.homeMediaType", "Home media type", "enum", { values: MEDIA_TYPES, required: true });
  check("global.aboutMediaType", "About media type", "enum", { values: MEDIA_TYPES, required: true });
  check("global.websiteName", "Website name", "text", { required: true });
  check("global.profilePhoto", "Profile photo", "image", { required: true });
  ["aboutPhoto", "logoImage", "favicon", "ogImage"].forEach((k) => check(`global.${k}`, `Global ${k}`, "image"));
  ["defaultCtaLink", "headerCtaLink", "heroSecondaryCtaLink"].forEach((k) => check(`global.${k}`, `Global ${k}`, "link", { required: k === "defaultCtaLink" }));
  check("global.homeVideoUrl", "Home video link", "youtube");
  check("global.aboutVideoUrl", "About video link", "youtube");
  for (const [mt, vu, lbl] of [["homeMediaType", "homeVideoUrl", "Home"], ["aboutMediaType", "aboutVideoUrl", "About"]]) {
    if (g[mt] === "video" && !YT_RE.test(String(g[vu] || ""))) fixField(`global.${mt}`, "photo", "warning", `${lbl} media type`, "Set to video but no valid YouTube link is saved; switched to photo so the page does not break.");
  }
  if (g.navigationItems !== undefined && (!Array.isArray(g.navigationItems) || !g.navigationItems.length)) {
    if (Array.isArray(getPath(def, "global.navigationItems")) && def.global.navigationItems.length) fixField("global.navigationItems", clone(def.global.navigationItems), "error", "Navigation menu", "Navigation list was empty or corrupted; default menu restored.");
  } else if (Array.isArray(g.navigationItems)) {
    g.navigationItems.forEach((item, i) => {
      if (!isObj(item)) return add("error", `global.navigationItems.${i}`, `Menu item ${i + 1}`, "Menu item is corrupted.", null, "Edit or recreate this item in Global Settings → Navigation.");
      if (!String(item.label || "").trim()) add("warning", `global.navigationItems.${i}.label`, `Menu item ${i + 1}`, "Menu item has no label.", null, "Add a label in Global Settings → Navigation.");
      check(`global.navigationItems.${i}.destination`, `Menu “${item.label || i + 1}” link`, "link", { required: false });
    });
  }
  if (isObj(g.tracking) || g.tracking === undefined) {
    for (const k of ["headCode", "bodyStartCode", "bodyEndCode"]) {
      const tv = g.tracking && g.tracking[k];
      if (tv !== undefined && typeof tv !== "string") fixField(`global.tracking.${k}`, "", "warning", `Tracking ${k}`, "Tracking code was not text; cleared.");
      else if (typeof tv === "string" && tv.length > trackingMax) add("error", `global.tracking.${k}`, `Tracking ${k}`, `Tracking code is ${tv.length} characters (max ${trackingMax}).`, null, "Shorten this code in SEO & Tracking. It is not changed automatically so no code is lost.");
    }
  } else fixField("global.tracking", {}, "warning", "Tracking code", "Tracking settings were corrupted; reset to empty.");

  // ---- contact ----
  check("contact.email", "Contact email", "email", { required: true });
  check("contact.website", "Website address", "url");
  check("contact.phone", "Phone number", "phone");
  check("contact.whatsappNumber", "WhatsApp number", "wa");
  if (next.contact.socialLinks !== undefined && !Array.isArray(next.contact.socialLinks)) fixField("contact.socialLinks", [], "warning", "Social links", "Social links list was corrupted; reset to empty.");
  (Array.isArray(next.contact.socialLinks) ? next.contact.socialLinks : []).forEach((s, i) => {
    if (!isObj(s)) return add("error", `contact.socialLinks.${i}`, `Social link ${i + 1}`, "Social link is corrupted.", null, "Edit or recreate it in Contact → Social profiles.");
    check(`contact.socialLinks.${i}.url`, `Social link “${s.platform || s.label || i + 1}”`, "url");
  });
  const df = getPath(def, "contact.form");
  if (next.contact.form !== undefined && !isObj(next.contact.form)) {
    if (isObj(df)) fixField("contact.form", clone(df), "error", "Contact form", "Form settings were corrupted; default form settings restored.");
  } else if (isObj(df) && isObj(next.contact.form)) {
    for (const [k, dv] of Object.entries(df)) {
      const cur = next.contact.form[k];
      const okType = Array.isArray(dv) ? Array.isArray(cur) && cur.every((x) => typeof x === "string") : typeof cur === typeof dv;
      if (cur === undefined || !okType) fixField(`contact.form.${k}`, clone(dv), "warning", `Form setting “${k}”`, cur === undefined ? "Missing form setting; default added." : "Form setting had the wrong type; default restored.");
    }
  }

  // ---- seo ----
  for (const [page, s] of Object.entries(next.seo)) {
    if (!isObj(s)) continue;
    for (const k of Object.keys(s)) {
      if (/image/i.test(k)) check(`seo.${page}.${k}`, `SEO ${page} ${k}`, "image");
      else if (/canonical/i.test(k)) check(`seo.${page}.${k}`, `SEO ${page} ${k}`, "url");
    }
  }

  // ---- report only (never changed): written content, projects, media, home links ----
  const warn = (path, label, message, action) => add("warning", path, label, message, null, action, true);
  (Array.isArray(content && content.projects) ? content.projects : []).forEach((p, i) => {
    if (!isObj(p)) return;
    const name = p.title || `Project ${i + 1}`;
    const img = String(p.image || "").trim();
    if (img && (!IMG_RE.test(img) || missing.has(normImg(img)))) warn(`projects.${i}.image`, `Portfolio “${name}” image`, !IMG_RE.test(img) ? "Image path is invalid." : "Image file is missing from storage.", "Open Portfolio and re-select or re-upload the image. Content was not changed.");
    for (const k of ["projectUrl", "ctaUrl"]) {
      const lv = String(p[k] || "").trim();
      if (lv && (UNSAFE_RE.test(lv) || !LINK_RE.test(lv))) warn(`projects.${i}.${k}`, `Portfolio “${name}” ${k}`, `"${lv}" is not a valid link.`, "Correct the link in Portfolio. Content was not changed.");
    }
  });
  (Array.isArray(content && content.media) ? content.media : []).forEach((m, i) => {
    if (isObj(m) && m.url && IMG_RE.test(String(m.url)) && missing.has(normImg(m.url))) warn(`media.${i}.url`, `Media “${m.name || i + 1}”`, "File is missing from storage.", "Re-upload it in Images / Media. The library entry was not removed.");
  });
  for (const k of ["heroCtaLink", "secondaryCtaLink"]) {
    const lv = String(content && content.home && content.home[k] || "").trim();
    if (lv && (UNSAFE_RE.test(lv) || !LINK_RE.test(lv))) warn(`home.${k}`, `Home ${k}`, `"${lv}" is not a valid link.`, "Correct it in Home Page. Content was not changed.");
  }

  const summary = {
    total: issues.length,
    fixable: issues.filter((x) => x.fixable).length,
    needsAttention: issues.filter((x) => !x.fixable).length,
    errors: issues.filter((x) => x.severity === "error").length
  };
  return { issues, next, summary };
}

const pickSettings = (content) => Object.fromEntries(SETTINGS_SECTIONS.map((k) => [k, clone(content && content[k])]));
const validSettingsBackup = (s) => isObj(s) && SETTINGS_SECTIONS.every((k) => isObj(s[k]));

module.exports = { SETTINGS_SECTIONS, IMG_RE, formatBytes, collectImageRefs, collectReferencedUploads, analyze, pickSettings, validSettingsBackup };
