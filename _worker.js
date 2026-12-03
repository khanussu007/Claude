import initialContent from "./data/content.json";
import maint from "./maintenance-core.js";

const PUBLIC_PAGES = new Set([
  "/",
  "/index.html",
  "/portfolio.html",
  "/about.html",
  "/services.html",
  "/achievements.html",
  "/contact.html",
  "/help.html",
  "/feedback.html",
  "/booking.html",
  "/crm.html",
  "/privacy-policy.html",
  "/terms-and-conditions.html",
  "/playbook.html",
  "/thank-you.html"
]);

const PAGE_ALIASES = {
  "/": "/index.html",
  "/index": "/index.html",
  "/portfolio": "/portfolio.html",
  "/about": "/about.html",
  "/services": "/services.html",
  "/achievements": "/achievements.html",
  "/contact": "/contact.html",
  "/help": "/help.html",
  "/feedback": "/feedback.html",
  "/booking": "/booking.html",
  "/crm": "/crm.html",
  "/privacy-policy": "/privacy-policy.html",
  "/privacy": "/privacy-policy.html",
  "/terms-and-conditions": "/terms-and-conditions.html",
  "/terms": "/terms-and-conditions.html",
  "/playbook": "/playbook.html",
  "/Playbook": "/playbook.html",
  "/thank-you": "/thank-you.html",
  "/Thank-You": "/thank-you.html"
};

const SESSION_MS = 12 * 60 * 60 * 1000; // cookie lifetime cap
const idleMs = (env) => Math.max(5, Number(env.ADMIN_IDLE_SECONDS || 1800)) * 1000; // 30 min inactivity; the var is for dev testing only
const encoder = new TextEncoder();

function headersBase() {
  return {
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Strict-Transport-Security": "max-age=31536000",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "Permissions-Policy": "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
    "Cross-Origin-Opener-Policy": "same-origin",
    "Cross-Origin-Resource-Policy": "same-origin"
  };
}

// CSP. Admin pages have no inline scripts, so they get a strict policy. Public pages need inline scripts
// (injected site content); when the owner has added tracking code, third-party https hosts are allowed too.
const CSP_BASE = "base-uri 'self'; object-src 'none'; frame-ancestors 'none'; form-action 'self'";
const CSP_ADMIN = `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self'; ${CSP_BASE}`;
function cspPublic(hasTracking) {
  const FRAMES = " frame-src https://docs.google.com https://accounts.google.com https://*.google.com https://www.youtube-nocookie.com https://www.youtube.com https://calendly.com https://*.calendly.com;";
  return hasTracking
    ? `default-src 'self'; script-src 'self' 'unsafe-inline' https:; style-src 'self' 'unsafe-inline' https:; img-src 'self' data: https:; font-src 'self' https: data:; connect-src 'self' https:; frame-src https:; ${CSP_BASE};${FRAMES}`
    : `default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; ${CSP_BASE};${FRAMES}`;
}

// Standalone landing page (/Playbook): needs MailerLite + Google reCAPTCHA + fonts + any tracking hosts,
// so it gets its own policy instead of the stricter one used on the portfolio pages.
const CSP_LANDING = "default-src 'self'; script-src 'self' 'unsafe-inline' https:; style-src 'self' 'unsafe-inline' https:; img-src 'self' data: https:; font-src 'self' https: data:; connect-src 'self' https:; frame-src https:; base-uri 'self'; object-src 'none'; frame-ancestors 'none'; form-action 'self' https://assets.mailerlite.com https://*.mailerlite.com";

// Same-origin check for state-changing requests (defence in depth on top of SameSite=Strict + X-Requested-With).
function sameOrigin(request) {
  const origin = request.headers.get("Origin");
  if (origin && origin !== new URL(request.url).origin) return false;
  return request.headers.get("Sec-Fetch-Site") !== "cross-site";
}

function json(data, status = 200, extra = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      ...headersBase(),
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      ...extra
    }
  });
}

function text(body, status = 200, type = "text/plain; charset=utf-8", extra = {}) {
  return new Response(body, {
    status,
    headers: { ...headersBase(), "Content-Type": type, ...extra }
  });
}

function b64url(bytes) {
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function fromB64url(s) {
  const padded = s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4);
  const raw = atob(padded);
  return Uint8Array.from(raw, c => c.charCodeAt(0));
}

async function sha256(value) {
  return b64url(new Uint8Array(await crypto.subtle.digest("SHA-256", encoder.encode(value))));
}

async function hashPassword(password, saltBytes = crypto.getRandomValues(new Uint8Array(16)), iterations = 100000) {
  const key = await crypto.subtle.importKey("raw", encoder.encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", salt: saltBytes, iterations, hash: "SHA-256" }, key, 256);
  return `pbkdf2$${iterations}$${b64url(saltBytes)}$${b64url(new Uint8Array(bits))}`;
}

async function verifyPassword(password, stored) {
  const [algorithm, iterText, saltText, expectedText] = String(stored || "").split("$");
  if (algorithm !== "pbkdf2" || !iterText || !saltText || !expectedText) return false;

  const iterations = Number(iterText);
  if (!Number.isInteger(iterations) || iterations < 1 || iterations > 100000) return false;

  try {
    const actual = await hashPassword(password, fromB64url(saltText), iterations);
    const a = actual.split("$")[3];
    if (a.length !== expectedText.length) return false;
    let diff = 0;
    for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ expectedText.charCodeAt(i);
    return diff === 0;
  } catch (error) {
    console.error("Password verification failed:", error);
    return false;
  }
}

let initPromise = null;
function ensureInit(env) {
  if (!initPromise) initPromise = init(env).catch((error) => { initPromise = null; throw error; });
  return initPromise;
}

// Repair tag lists that were saved as a single string by older admin builds.
// ---- Why Choose Us (home.whyChoose): sanitise everything an admin can type, then cap lengths ----
const WHY_ICONS = ["target", "chart", "users", "funnel", "layers", "refresh", "phone", "chat", "shield", "spark", "search", "globe", "rocket", "mail", "clock", "check"];
function wcText(v, max) { return String(v ?? "").replace(/<[^>]*>/g, "").replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "").trim().slice(0, max); }
function wcLink(v, fallback) {
  const s = String(v ?? "").trim();
  if (!s) return fallback;
  if (/^\s*(javascript|data|vbscript):/i.test(s)) return fallback;
  return /^(https?:\/\/|mailto:|tel:|\/|#|[a-z0-9_\-./?=&#%]+$)/i.test(s) ? s.slice(0, 300) : fallback;
}
function wcImage(v) { const s = String(v ?? "").trim(); return /^(\/?assets\/|https:\/\/)/i.test(s) && !s.includes("..") && s.length <= 400 ? s : ""; }
function wcColor(v) { const s = String(v ?? "").trim(); return /^#[0-9a-f]{3,8}$/i.test(s) ? s : ""; }
function wcPick(v, list, fallback) { return list.includes(v) ? v : fallback; }
function normalizeWhyChoose(raw) {
  const base = initialContent.home.whyChoose;
  const w = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : structuredClone(base);
  const d = w.design && typeof w.design === "object" ? w.design : {};
  const items = (Array.isArray(w.items) ? w.items : []).filter((x) => x && typeof x === "object").slice(0, 12)
    .sort((a, b) => (Number(a.order) || 0) - (Number(b.order) || 0))
    .map((x, i) => ({
      id: wcText(x.id, 60).replace(/[^a-zA-Z0-9_-]/g, "") || `why-${i + 1}`,
      title: wcText(x.title, 140), description: wcText(x.description, 600),
      icon: wcPick(x.icon, WHY_ICONS, "spark"), image: wcImage(x.image), visible: x.visible !== false, order: i + 1
    }));
  return {
    visible: w.visible !== false,
    layout: wcPick(w.layout, ["featured", "grid", "timeline"], "featured"),
    eyebrow: wcText(w.eyebrow, 60), heading: wcText(w.heading, 140) || base.heading,
    subheading: wcText(w.subheading, 200), description: wcText(w.description, 700),
    items,
    closingHeadline: wcText(w.closingHeadline, 200), closingText: wcText(w.closingText, 400),
    ctaText: wcText(w.ctaText, 60), ctaLink: wcLink(w.ctaLink, "contact.html"),
    design: {
      bgColor: wcColor(d.bgColor), textColor: wcColor(d.textColor), cardColor: wcColor(d.cardColor),
      spacing: wcPick(d.spacing, ["compact", "normal", "spacious"], "normal"),
      iconStyle: wcPick(d.iconStyle, ["soft", "outline", "solid", "plain"], "soft"),
      radius: wcPick(d.radius, ["small", "medium", "large"], "medium")
    }
  };
}

// ---- How We Work (home.howWeWork): same rules as Why Choose Us ----
const HW_ICONS = ["search", "compass", "wrench", "rocket", "trending", "target", "users", "layers", "chart", "refresh", "chat", "phone", "shield", "globe", "spark", "clock", "check"];
function normalizeHowWeWork(raw) {
  const base = initialContent.home.howWeWork;
  const w = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : structuredClone(base);
  const d = w.design && typeof w.design === "object" ? w.design : {};
  const steps = (Array.isArray(w.steps) ? w.steps : []).filter((x) => x && typeof x === "object").slice(0, 10)
    .sort((a, b) => (Number(a.order) || 0) - (Number(b.order) || 0))
    .map((x, i) => ({
      id: wcText(x.id, 60).replace(/[^a-zA-Z0-9_-]/g, "") || `hw-${i + 1}`,
      number: wcText(x.number, 8), label: wcText(x.label, 40),
      title: wcText(x.title, 140), description: wcText(x.description, 600),
      activities: (Array.isArray(x.activities) ? x.activities : []).map((a) => wcText(a, 160)).filter(Boolean).slice(0, 8),
      icon: wcPick(x.icon, HW_ICONS, "spark"), image: wcImage(x.image), visible: x.visible !== false, order: i + 1
    }));
  return {
    visible: w.visible !== false,
    layout: wcPick(w.layout, ["horizontal", "vertical"], "horizontal"),
    eyebrow: wcText(w.eyebrow, 60), heading: wcText(w.heading, 140) || base.heading,
    subheading: wcText(w.subheading, 200), description: wcText(w.description, 700),
    steps,
    closingHeadline: wcText(w.closingHeadline, 200), closingText: wcText(w.closingText, 400),
    ctaText: wcText(w.ctaText, 60), ctaLink: wcLink(w.ctaLink, "contact.html"),
    design: {
      bgColor: wcColor(d.bgColor), textColor: wcColor(d.textColor),
      indicatorStyle: wcPick(d.indicatorStyle, ["filled", "outline", "soft"], "filled"),
      iconStyle: wcPick(d.iconStyle, ["soft", "outline", "solid", "plain"], "soft"),
      spacing: wcPick(d.spacing, ["compact", "normal", "spacious"], "normal"),
      animations: d.animations !== false
    }
  };
}

function normalizeContent(content) {
  if (content && content.global) {
    const t = content.global.tracking && typeof content.global.tracking === "object" ? content.global.tracking : {};
    for (const key of TRACKING_FIELDS) t[key] = typeof t[key] === "string" ? t[key] : "";
    content.global.tracking = t;
  }
  // Existing sites saved before the Tools strip existed get the default tools once (an empty list stays empty).
  if (content && content.home && content.home.tools === undefined && Array.isArray(initialContent?.home?.tools)) {
    content.home.tools = structuredClone(initialContent.home.tools);
    content.home.sections = content.home.sections || {};
    content.home.sections.toolsEyebrow ??= initialContent.home.sections?.toolsEyebrow;
    content.home.sections.toolsDescription ??= initialContent.home.sections?.toolsDescription;
  }
  if (content && content.home) content.home.whyChoose = normalizeWhyChoose(content.home.whyChoose);
  if (content && content.home) content.home.howWeWork = normalizeHowWeWork(content.home.howWeWork);
  const pages = content && content.pageContent;
  if (!pages || typeof pages !== "object") return content;
  for (const page of Object.values(pages)) {
    if (!page || typeof page !== "object") continue;
    for (const key of ["heroTags", "perspectiveTags"]) {
      if (typeof page[key] === "string") page[key] = page[key].split(/\r?\n/).map((t) => t.trim()).filter(Boolean);
      else if (page[key] !== undefined && !Array.isArray(page[key])) page[key] = [];
    }
  }
  return content;
}

async function init(env) {
  if (!env.DB) throw new Error("Missing D1 binding DB. Add it in Worker Settings → Bindings.");

  await env.DB.prepare("CREATE TABLE IF NOT EXISTS site_content (id INTEGER PRIMARY KEY CHECK (id = 1), content_json TEXT NOT NULL, updated_at TEXT NOT NULL)").run();
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS admin_account (id INTEGER PRIMARY KEY CHECK (id = 1), username TEXT NOT NULL, password_hash TEXT NOT NULL, default_password INTEGER NOT NULL DEFAULT 1, updated_at TEXT NOT NULL)").run();
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS admin_sessions (token_hash TEXT PRIMARY KEY, username TEXT NOT NULL, expires_at INTEGER NOT NULL)").run();
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS login_attempts (ip_hash TEXT PRIMARY KEY, failures INTEGER NOT NULL, reset_at INTEGER NOT NULL)").run();

  const row = await env.DB.prepare("SELECT id FROM site_content WHERE id=1").first();
  if (!row) {
    await env.DB.prepare("INSERT INTO site_content (id, content_json, updated_at) VALUES (1, ?, ?)")
      .bind(JSON.stringify(initialContent), new Date().toISOString()).run();
  }

  const admin = await env.DB.prepare("SELECT id FROM admin_account WHERE id=1").first();
  if (!admin) {
    // Set ADMIN_USERNAME / ADMIN_PASSWORD as Worker secrets before the first request to avoid the public default.
    const fromSecret = Boolean(env.ADMIN_PASSWORD);
    const passwordHash = await hashPassword(fromSecret ? String(env.ADMIN_PASSWORD) : "Admin@123");
    await env.DB.prepare("INSERT INTO admin_account (id, username, password_hash, default_password, updated_at) VALUES (1, ?, ?, ?, ?)")
      .bind(String(env.ADMIN_USERNAME || "admin"), passwordHash, fromSecret ? 0 : 1, new Date().toISOString()).run();
  }
}

const DUMMY_HASH = "pbkdf2$100000$AAAAAAAAAAAAAAAAAAAAAA$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA";

async function recordFailure(env, ip, attempt) {
  const fresh = !attempt || attempt.reset_at <= Date.now();
  const failures = fresh ? 1 : attempt.failures + 1;
  const reset = fresh ? Date.now() + 15 * 60 * 1000 : attempt.reset_at;
  await env.DB.prepare("INSERT INTO login_attempts (ip_hash,failures,reset_at) VALUES (?,?,?) ON CONFLICT(ip_hash) DO UPDATE SET failures=excluded.failures, reset_at=excluded.reset_at")
    .bind(ip, failures, reset).run();
}

async function getContent(env) {
  const row = await env.DB.prepare("SELECT content_json FROM site_content WHERE id=1").first();
  return normalizeContent(row ? JSON.parse(row.content_json) : structuredClone(initialContent));
}

async function getAdmin(env) {
  return env.DB.prepare("SELECT username,password_hash,default_password FROM admin_account WHERE id=1").first();
}

function parseCookies(request) {
  const result = {};
  for (const item of (request.headers.get("Cookie") || "").split(";")) {
    const i = item.indexOf("=");
    if (i > 0) result[item.slice(0, i).trim()] = decodeURIComponent(item.slice(i + 1).trim());
  }
  return result;
}

async function getSession(request, env) {
  const token = parseCookies(request).usman_admin;
  if (!token) return null;

  const tokenHash = await sha256(token);
  const now = Date.now();
  const row = await env.DB.prepare("SELECT token_hash,username,expires_at FROM admin_sessions WHERE token_hash=?").bind(tokenHash).first();

  if (!row || row.expires_at <= now) {
    if (row) await env.DB.prepare("DELETE FROM admin_sessions WHERE token_hash=?").bind(tokenHash).run();
    return null;
  }

  return { token, tokenHash, username: row.username, expiresAt: row.expires_at };
}

// Only genuine admin actions call this; plain reads and background requests never extend a session.
async function touchSession(env, session) {
  session.expiresAt = Date.now() + idleMs(env);
  await env.DB.prepare("UPDATE admin_sessions SET expires_at=? WHERE token_hash=?").bind(session.expiresAt, session.tokenHash).run();
}

function adminLoginRedirect(request, stale) {
  return new Response(null, {
    status: 302,
    headers: { ...headersBase(), "Cache-Control": "no-store", Location: new URL(stale ? "/admin/login?expired=1" : "/admin/login", request.url).toString(), ...(stale ? { "Set-Cookie": cookie("", 0) } : {}) }
  });
}

function cookie(token, maxAge) {
  return `usman_admin=${encodeURIComponent(token)}; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=${maxAge}`;
}

async function readJson(request, limit = 4 * 1024 * 1024) {
  const length = Number(request.headers.get("Content-Length") || 0);
  if (length > limit) throw Object.assign(new Error("Request is too large."), { status: 413 });

  const raw = await request.text();
  if (new TextEncoder().encode(raw).length > limit) throw Object.assign(new Error("Request is too large."), { status: 413 });

  try {
    return JSON.parse(raw || "{}");
  } catch {
    throw Object.assign(new Error("Invalid JSON request."), { status: 400 });
  }
}

const TRACKING_FIELDS = ["headCode", "bodyStartCode", "bodyEndCode"];
const TRACKING_MAX = 20000;

// Tracking code is injected server-side into the HTML; it is not needed in the public JSON.
function publicView(content) {
  if (!content || !content.global || !content.global.tracking) return content;
  const { tracking, ...restGlobal } = content.global;
  return { ...content, global: restGlobal };
}


// Writes the correct hero/profile photo into the served HTML so the browser never
// paints the bundled placeholder before JS applies the CMS photo.
function resolveProfileHtml(html, content, page) {
  const isHome = /(^|\/)(index\.html)?$/.test(page);
  const isAbout = /(^|\/)about\.html$/.test(page);
  if (!isHome && !isAbout) return html;
  const g = (content && content.global) || {};
  const ytId = (u) => { const m = String(u || "").match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|shorts\/|live\/))([\w-]{11})/); return m ? m[1] : ""; };
  const wantsVideo = isAbout ? g.aboutMediaType === "video" && ytId(g.aboutVideoUrl) : g.homeMediaType !== "photo" && ytId(g.homeVideoUrl);
  const PLACEHOLDER = "assets/images/usman-headshot-placeholder.webp";
  const raw = String(isAbout ? (g.aboutPhoto || g.profilePhoto) : g.profilePhoto || "").trim();
  const photo = /^\/?assets\/[a-zA-Z0-9_/.-]+\.(?:svg|png|jpe?g|webp|gif)$/i.test(raw) ? raw.replace(/^\//, "") : PLACEHOLDER;
  const src = wantsVideo ? "data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==" : "/" + photo;
  return html
    .replace(/<link rel="preload" href="assets\/images\/usman-headshot-placeholder\.webp"[^>]*>/, () => (wantsVideo ? "" : `<link rel="preload" href="${src}" as="image" fetchpriority="high">`))
    .replace(/<img src="assets\/images\/usman-headshot-placeholder\.webp"/, () => `<img data-profile-image="true" src="${src}"`);
}

function injectContent(html, content, pathname = "/") {
  const tracking = (content.global && content.global.tracking) || {};
  const safe = JSON.stringify(publicView(content))
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");

  const theme = String(content.global?.theme || "charcoal-orange").replace(/[^a-z-]/g, "");
  const script = `<script>window.__SITE_CONTENT__=${safe};</script>`;
  let out = resolveProfileHtml(html, content, pathname).replace("<!-- SITE_CONTENT -->", () => script)
    .replace('data-theme="charcoal-orange"', () => `data-theme="${theme}"`);
  const head = typeof tracking.headCode === "string" ? tracking.headCode.trim() : "";
  const bodyStart = typeof tracking.bodyStartCode === "string" ? tracking.bodyStartCode.trim() : "";
  const bodyEnd = typeof tracking.bodyEndCode === "string" ? tracking.bodyEndCode.trim() : "";
  if (head) out = out.replace(/<\/head>/i, () => `${head}\n</head>`);
  if (bodyStart) out = out.replace(/<body[^>]*>/i, (match) => `${match}\n${bodyStart}`);
  if (bodyEnd) out = out.replace(/<\/body>/i, () => `${bodyEnd}\n</body>`);
  return out;
}

async function serveStatic(request, env, pathname, content = null) {
  const url = new URL(request.url);
  url.pathname = pathname;
  const response = await env.ASSETS.fetch(new Request(url.toString(), request));
  if (!response.ok) return response;

  const isHtml = /\.html$/.test(pathname) || pathname === "/";
  if (isHtml && content) {
    return new Response(injectContent(await response.text(), content, pathname), {
      status: 200,
      headers: {
        ...headersBase(),
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-store",
        "Content-Security-Policy": pathname === "/playbook.html"
          ? CSP_LANDING
          : cspPublic(Boolean(content.global?.tracking && TRACKING_FIELDS.some((k) => String(content.global.tracking[k] || "").trim())))
      }
    });
  }

  const headers = new Headers(response.headers);
  Object.entries(headersBase()).forEach(([k, v]) => headers.set(k, v));
  if (pathname.startsWith("/admin/")) {
    headers.set("Cache-Control", "no-store");
    headers.set("Content-Security-Policy", CSP_ADMIN);
  }
  if (pathname.startsWith("/assets/")) {
    headers.set("Cache-Control",
      pathname.startsWith("/assets/uploads/") || pathname.startsWith("/assets/fonts/") ? "public, max-age=31536000, immutable"
      : /\.(css|js|webp|png|jpe?g|svg|gif)$/.test(pathname) ? "public, max-age=0, must-revalidate"
      : "public, max-age=604800");
  }

  return new Response(request.method === "HEAD" ? null : response.body, {
    status: response.status,
    headers
  });
}


// ---------- Maintenance & Cleanup (admin only; routed from the authenticated /api/admin/ block) ----------
const MAINT_KEEP_BACKUPS = 10;
const MAINT_PAGES = ["/", "/index.html", "/about.html", "/portfolio.html", "/services.html", "/achievements.html", "/contact.html"];

async function maintTable(env) {
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS maintenance_backups (id TEXT PRIMARY KEY, created_at TEXT NOT NULL, label TEXT NOT NULL, settings_json TEXT NOT NULL)").run();
}
async function maintBackups(env) {
  await maintTable(env);
  const r = await env.DB.prepare("SELECT id, created_at AS createdAt, label, length(settings_json) AS bytes FROM maintenance_backups ORDER BY created_at DESC").all();
  return r.results || [];
}
async function maintCreateBackup(env, content, label) {
  await maintTable(env);
  const id = `bk-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  const createdAt = new Date().toISOString();
  await env.DB.prepare("INSERT INTO maintenance_backups (id, created_at, label, settings_json) VALUES (?,?,?,?)")
    .bind(id, createdAt, label, JSON.stringify(maint.pickSettings(content))).run();
  return { id, createdAt, label };
}
async function maintSave(env, next) {
  const old = await getContent(env);
  next.meta = { version: Number(old.meta?.version || 0) + 1, updatedAt: new Date().toISOString() };
  await env.DB.prepare("UPDATE site_content SET content_json=?,updated_at=? WHERE id=1").bind(JSON.stringify(next), next.meta.updatedAt).run();
  return next;
}
async function maintExists(env, origin, p) {
  try {
    if (p.startsWith("assets/uploads/")) {
      if (!env.UPLOADS) return true;
      const l = await env.UPLOADS.list({ prefix: p, limit: 1 });
      return l.keys.some((k) => k.name === p);
    }
    const r = await env.ASSETS.fetch(new Request(`${origin}/${p}`, { method: "HEAD" }));
    return r.ok;
  } catch (_) { return true; } // unknown is never reported as missing
}
async function maintAnalyze(env, request, content) {
  const origin = new URL(request.url).origin;
  const refs = [...maint.collectImageRefs(content)];
  const found = await Promise.all(refs.map((p) => maintExists(env, origin, p)));
  const missing = new Set(refs.filter((_, i) => !found[i]));
  return maint.analyze(content, initialContent, { missing, trackingMax: TRACKING_MAX });
}
async function maintListUploads(env) {
  const names = [];
  if (!env.UPLOADS) return names;
  let cursor;
  do {
    const l = await env.UPLOADS.list({ prefix: "assets/uploads/", cursor, limit: 1000 });
    l.keys.forEach((k) => names.push(k.name.replace("assets/uploads/", "")));
    cursor = l.list_complete ? undefined : l.cursor;
  } while (cursor && names.length < 20000);
  return names;
}
async function maintStorageScan(env) {
  const content = await getContent(env);
  const backups = await maintBackups(env);
  const candidates = backups.slice(MAINT_KEEP_BACKUPS).map((b) => ({
    id: `backup:${b.id}`, name: `Settings backup · ${b.label} · ${b.createdAt}`, kind: "Old settings backup",
    reason: `Older than the newest ${MAINT_KEEP_BACKUPS} backups.`, bytes: Number(b.bytes) || 0
  }));
  const used = maint.collectReferencedUploads(content);
  const protectedOrphans = (await maintListUploads(env)).filter((n) => !used.has(n)).map((n) => ({ name: `assets/uploads/${n}`, bytes: null }));
  return {
    candidates, totalBytes: candidates.reduce((a, c) => a + c.bytes, 0), protectedOrphans,
    notes: ["Uploaded images are never deleted here. Unused uploads are listed for information only; remove them manually from Images / Media if you wish.", "Cloudflare has no temporary-file storage, so only old settings backups can be freed."]
  };
}

async function handleMaintenance(request, env, pathname) {
  const route = pathname.replace("/api/admin/maintenance/", "");
  const post = request.method === "POST";

  if (route === "status" && request.method === "GET") {
    return json({ ok: true, environment: "cloudflare", backups: await maintBackups(env) });
  }

  if (route === "clear-cache" && post) {
    const origin = new URL(request.url).origin;
    const content = await getContent(env);
    const urls = [...MAINT_PAGES, ...[...maint.collectImageRefs(content)].map((p) => `/${p}`)];
    const steps = [];
    let purged = 0;
    for (const u of urls) { try { if (await caches.default.delete(new Request(origin + u))) purged++; } catch (_) {} }
    steps.push({ label: "Edge cache entries", status: "done", detail: `${purged} cached page/image entr${purged === 1 ? "y" : "ies"} removed (${urls.length} checked).` });
    if (env.CF_API_TOKEN && env.CF_ZONE_ID) {
      try {
        const r = await fetch(`https://api.cloudflare.com/client/v4/zones/${env.CF_ZONE_ID}/purge_cache`, {
          method: "POST", headers: { Authorization: `Bearer ${env.CF_API_TOKEN}`, "Content-Type": "application/json" }, body: JSON.stringify({ purge_everything: true })
        });
        steps.push({ label: "Cloudflare CDN purge", status: r.ok ? "done" : "error", detail: r.ok ? "Whole-zone CDN cache purged." : `Cloudflare API returned ${r.status}.` });
      } catch (error) { steps.push({ label: "Cloudflare CDN purge", status: "error", detail: String(error.message || error) }); }
    } else {
      steps.push({ label: "Cloudflare CDN purge", status: "skipped", detail: "Optional: add Worker secrets CF_ZONE_ID and CF_API_TOKEN (Cache Purge permission) to purge the CDN from here." });
    }
    const saved = await maintSave(env, content);
    steps.push({ label: "Content version", status: "done", detail: `Refreshed to version ${saved.meta.version}; no content was changed.` });
    return json({ ok: true, steps, urls, content: saved }, 200, { "Clear-Site-Data": "\"cache\"" });
  }

  if (route === "storage-scan" && post) return json({ ok: true, ...(await maintStorageScan(env)) });

  if (route === "storage-clean" && post) {
    const body = await readJson(request, 65536);
    const wanted = new Set(Array.isArray(body.ids) ? body.ids.map(String) : []);
    const fresh = await maintStorageScan(env); // re-verified on the server; client paths are never trusted
    const deleted = [], skipped = [];
    for (const c of fresh.candidates) {
      if (!wanted.has(c.id)) continue;
      await env.DB.prepare("DELETE FROM maintenance_backups WHERE id=?").bind(c.id.replace(/^backup:/, "")).run();
      deleted.push({ id: c.id, name: c.name, bytes: c.bytes });
    }
    for (const id of wanted) if (!deleted.some((d) => d.id === id)) skipped.push({ id, reason: "No longer a verified removable item." });
    return json({ ok: true, deleted, skipped, freedBytes: deleted.reduce((a, d) => a + d.bytes, 0) });
  }

  if (route === "settings-scan" && post) {
    const result = await maintAnalyze(env, request, await getContent(env));
    return json({ ok: true, issues: result.issues, summary: result.summary });
  }

  if (route === "settings-fix" && post) {
    const content = await getContent(env);
    const result = await maintAnalyze(env, request, content);
    const fixes = result.issues.filter((i) => i.fixable);
    const remaining = result.issues.filter((i) => !i.fixable);
    if (!fixes.length) return json({ ok: true, applied: [], remaining, backup: null, content });
    const backup = await maintCreateBackup(env, content, "Before Reset Settings & Fix Errors");
    const next = { ...content, ...result.next };
    normalizeContent(next);
    const saved = await maintSave(env, next);
    return json({ ok: true, applied: fixes, remaining, backup, content: saved });
  }

  if (route === "restore" && post) {
    const body = await readJson(request, 32768);
    await maintTable(env);
    const row = await env.DB.prepare("SELECT settings_json FROM maintenance_backups WHERE id=?").bind(String(body.id || "")).first();
    if (!row) return json({ ok: false, error: "Backup not found." }, 404);
    let settings;
    try { settings = JSON.parse(row.settings_json); } catch (_) { settings = null; }
    if (!maint.validSettingsBackup(settings)) return json({ ok: false, error: "This backup is damaged and cannot be restored." }, 400);
    const content = await getContent(env);
    const safety = await maintCreateBackup(env, content, "Automatic safety copy before restore");
    const next = { ...content, ...settings };
    normalizeContent(next);
    const saved = await maintSave(env, next);
    return json({ ok: true, restored: maint.SETTINGS_SECTIONS, safetyBackup: safety, content: saved });
  }

  return json({ ok: false, error: "Maintenance route not found." }, 404);
}

async function handleApi(request, env, pathname) {
  if (pathname === "/api/public/content" && request.method === "GET") return json(publicView(await getContent(env)));

  if (pathname === "/api/public/events" && request.method === "GET") {
    return new Response("retry: 60000\nevent: ready\ndata: {}\n\n", {
      headers: { ...headersBase(), "Content-Type": "text/event-stream", "Cache-Control": "no-cache", "Connection": "keep-alive" }
    });
  }

  if (pathname === "/api/admin/login" && request.method === "POST") {
    if (!sameOrigin(request)) return json({ ok: false, error: "Request blocked." }, 403);
    const body = await readJson(request, 32768);
    const ip = await sha256(request.headers.get("CF-Connecting-IP") || "unknown");
    const attempt = await env.DB.prepare("SELECT failures,reset_at FROM login_attempts WHERE ip_hash=?").bind(ip).first();

    if (attempt && attempt.reset_at > Date.now() && attempt.failures >= 8) {
      return json({ ok: false, error: "Too many attempts. Please wait 15 minutes and try again." }, 429);
    }

    const admin = await getAdmin(env);
    const username = String(body.username || "").trim();
    const password = String(body.password || "");
    // Always run the password check so response time does not reveal whether the username exists.
    const passwordOk = await verifyPassword(password, admin ? admin.password_hash : DUMMY_HASH);
    const valid = Boolean(admin) && username === admin.username && passwordOk;

    if (!valid) {
      await recordFailure(env, ip, attempt);
      return json({ ok: false, error: "Invalid username or password." }, 401);
    }

    await env.DB.prepare("DELETE FROM login_attempts WHERE ip_hash=?").bind(ip).run();
    const token = b64url(crypto.getRandomValues(new Uint8Array(32)));
    const tokenHash = await sha256(token);
    const expires = Date.now() + idleMs(env);
    await env.DB.prepare("DELETE FROM admin_sessions WHERE expires_at<=?").bind(Date.now()).run();
    await env.DB.prepare("INSERT INTO admin_sessions (token_hash,username,expires_at) VALUES (?,?,?)")
      .bind(tokenHash, username, expires).run();

    return json({ ok: true, user: { username }, defaultPassword: Boolean(admin.default_password) }, 200, {
      "Set-Cookie": cookie(token, SESSION_MS / 1000)
    });
  }

  if (pathname.startsWith("/api/admin/")) {
    const session = await getSession(request, env);

    if (pathname === "/api/admin/logout" && request.method === "POST") {
      if (session) await env.DB.prepare("DELETE FROM admin_sessions WHERE token_hash=?").bind(session.tokenHash).run();
      return json({ ok: true }, 200, { "Set-Cookie": cookie("", 0) });
    }

    if (!session) {
      const stale = Boolean(parseCookies(request).usman_admin);
      return json({ ok: false, error: "Authentication required.", code: stale ? "session_expired" : "unauthenticated" }, 401, stale ? { "Set-Cookie": cookie("", 0) } : {});
    }

    if (pathname === "/api/admin/session" && request.method === "GET") {
      const admin = await getAdmin(env);
      return json({
        ok: true,
        user: { username: session.username },
        defaultPassword: Boolean(admin.default_password),
        expiresAt: new Date(session.expiresAt).toISOString(),
        idleTimeoutMs: idleMs(env),
        idleRemainingMs: Math.max(0, session.expiresAt - Date.now())
      });
    }

    if (request.headers.get("X-Requested-With") !== "XMLHttpRequest" || !sameOrigin(request)) {
      return json({ ok: false, error: "Write request protection failed." }, 403);
    }

    if (request.method !== "GET") await touchSession(env, session);

    // The publicly known default password must be changed before the account can modify the site.
    if (request.method !== "GET" && !["/api/admin/credentials", "/api/admin/activity"].includes(pathname)) {
      const acct = await getAdmin(env);
      if (acct && acct.default_password) {
        return json({ ok: false, code: "password_change_required", error: "Change the default admin password (Settings → Credentials) before making other changes." }, 403);
      }
    }

    if (pathname === "/api/admin/activity" && request.method === "POST") {
      return json({ ok: true, idleTimeoutMs: idleMs(env), idleRemainingMs: idleMs(env) });
    }

    if (pathname === "/api/admin/content" && request.method === "GET") return json(await getContent(env));

    if (pathname === "/api/admin/content" && request.method === "PUT") {
      const body = await readJson(request);
      const incoming = body.content || body;
      const allowed = ["global", "home", "pageContent", "projects", "services", "achievements", "about", "contact", "media", "seo", "portfolioCategories"];
      const next = {};

      for (const key of allowed) {
        if (incoming[key] === undefined) return json({ ok: false, error: `Missing content section: ${key}` }, 400);
        next[key] = incoming[key];
      }
      if (next.global && typeof next.global === "object" && next.global.tracking === undefined) {
        const previous = await getContent(env);
        if (previous.global && previous.global.tracking) next.global.tracking = previous.global.tracking;
      }
      normalizeContent(next);
      if (TRACKING_FIELDS.some((key) => next.global.tracking[key].length > TRACKING_MAX)) {
        return json({ ok: false, error: `Tracking code is too long (max ${TRACKING_MAX} characters per box).` }, 400);
      }

      if (!Array.isArray(next.projects) || !Array.isArray(next.services) || !Array.isArray(next.achievements) || !Array.isArray(next.media) || !next.home || !Array.isArray(next.home.brands) || !Array.isArray(next.home.testimonials)) {
        return json({ ok: false, error: "Invalid content structure." }, 400);
      }

      const old = await getContent(env);
      next.meta = { version: Number(old.meta?.version || 0) + 1, updatedAt: new Date().toISOString() };
      await env.DB.prepare("UPDATE site_content SET content_json=?,updated_at=? WHERE id=1").bind(JSON.stringify(next), next.meta.updatedAt).run();
      return json({ ok: true, content: next });
    }

    if (pathname.startsWith("/api/admin/maintenance/")) return handleMaintenance(request, env, pathname);

    if (pathname === "/api/admin/upload" && request.method === "POST") {
      if (!env.UPLOADS) return json({ ok: false, error: "Missing KV binding UPLOADS. Add it under Worker Settings → Bindings." }, 500);

      const body = await readJson(request, 12 * 1024 * 1024);
      const match = String(body.data || body.dataUrl || "").match(/^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/=]+)$/);
      if (!match) return json({ ok: false, error: "Upload a PNG, JPEG or WebP image." }, 400);

      let bytes;
      try { bytes = Uint8Array.from(atob(match[2]), c => c.charCodeAt(0)); } catch { return json({ ok: false, error: "Invalid image data." }, 400); }
      if (!bytes.length || bytes.length > 7 * 1024 * 1024) return json({ ok: false, error: "Optimized image must be smaller than 7 MB." }, 413);

      const sig = (...b) => b.every((v, i) => bytes[i] === v);
      const okSignature = match[1] === "png" ? sig(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)
        : match[1] === "jpeg" ? sig(0xff, 0xd8, 0xff)
        : bytes.length > 12 && sig(0x52, 0x49, 0x46, 0x46) && bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50;
      if (!okSignature) return json({ ok: false, error: "File content does not match a PNG, JPEG or WebP image." }, 400);

      const ext = match[1] === "jpeg" ? "jpg" : match[1];
      const filename = `${Date.now()}-${b64url(crypto.getRandomValues(new Uint8Array(9))).replace(/[^a-zA-Z0-9]/g, "")}.${ext}`;
      const key = `assets/uploads/${filename}`;
      const types = { png: "image/png", jpg: "image/jpeg", webp: "image/webp" };

      await env.UPLOADS.put(key, JSON.stringify({ type: types[ext], data: match[2] }));

      const media = {
        id: `media-${filename.replace(/\.[^.]+$/, "")}`,
        name: String(body.name || "Uploaded image").trim().slice(0, 120) || "Uploaded image",
        kind: "other",
        url: `/${key}`,
        uploadedAt: new Date().toISOString()
      };

      return json({ ok: true, url: `/${key}`, media }, 201);
    }

    if (pathname === "/api/admin/delete-upload" && request.method === "POST") {
      if (!env.UPLOADS) return json({ ok: false, error: "Missing KV binding UPLOADS." }, 500);
      const body = await readJson(request, 32768);
      const key = String(body.url || "").replace(/^\/+/, "");

      if (!/^assets\/uploads\/[a-zA-Z0-9.-]+\.(png|jpe?g|webp|svg)$/.test(key)) {
        return json({ ok: false, error: "Only uploaded image files can be deleted from storage." }, 400);
      }

      await env.UPLOADS.delete(key);
      return json({ ok: true });
    }

    if (pathname === "/api/admin/credentials" && request.method === "POST") {
      const body = await readJson(request, 32768);
      const admin = await getAdmin(env);

      const ip = await sha256(request.headers.get("CF-Connecting-IP") || "unknown");
      const attempt = await env.DB.prepare("SELECT failures,reset_at FROM login_attempts WHERE ip_hash=?").bind(ip).first();
      if (attempt && attempt.reset_at > Date.now() && attempt.failures >= 8) {
        return json({ ok: false, error: "Too many attempts. Please wait 15 minutes and try again." }, 429);
      }
      if (!admin || !(await verifyPassword(String(body.currentPassword || ""), admin.password_hash))) {
        await recordFailure(env, ip, attempt);
        return json({ ok: false, error: "Current password is incorrect." }, 401);
      }

      const username = String(body.username || "").trim();
      const newPassword = String(body.newPassword || "");

      if (!/^[A-Za-z0-9_.-]{3,32}$/.test(username)) {
        return json({ ok: false, error: "Username must be 3–32 letters, numbers, dots, dashes or underscores." }, 400);
      }

      if (newPassword && (newPassword.length < 8 || newPassword.length > 128)) {
        return json({ ok: false, error: "New password must be between 8 and 128 characters." }, 400);
      }

      const passwordHash = newPassword ? await hashPassword(newPassword) : admin.password_hash;
      const defaultPassword = newPassword ? 0 : admin.default_password;

      await env.DB.prepare("UPDATE admin_account SET username=?,password_hash=?,default_password=?,updated_at=? WHERE id=1")
        .bind(username, passwordHash, defaultPassword, new Date().toISOString()).run();

      await env.DB.prepare("UPDATE admin_sessions SET username=? WHERE token_hash=?").bind(username, session.tokenHash).run();
      await env.DB.prepare("DELETE FROM admin_sessions WHERE token_hash<>?").bind(session.tokenHash).run();

      return json({ ok: true, user: { username }, defaultPassword: Boolean(defaultPassword) });
    }

    return json({ ok: false, error: "API route not found." }, 404);
  }

  return json({ ok: false, error: "API route not found." }, 404);
}

export default {
  async fetch(request, env) {
    try {
      await ensureInit(env);
      const url = new URL(request.url);
      const pathname = url.pathname.replace(/\/$/, "") || "/";
      if (url.pathname.length > 1 && url.pathname.endsWith("/") && !pathname.startsWith("/api/")) {
        return Response.redirect(`${url.origin}${pathname}${url.search}`, 301);
      }

      if (pathname.startsWith("/api/")) {
        return await handleApi(request, env, pathname);
      }

      if (pathname.startsWith("/assets/uploads/")) {
        if (env.UPLOADS) {
          const key = pathname.slice(1);
          const value = await env.UPLOADS.get(key);

          if (value) {
            try {
              const saved = JSON.parse(value);
              const binary = atob(saved.data);
              const bytes = Uint8Array.from(binary, c => c.charCodeAt(0));

              return new Response(request.method === "HEAD" ? null : bytes, {
                headers: {
                  ...headersBase(),
                  "Content-Type": saved.type || "application/octet-stream",
                  "Content-Security-Policy": "default-src 'none'; sandbox",
                  "Cache-Control": "public, max-age=31536000, immutable"
                }
              });
            } catch (error) {
              console.error("KV upload read error:", error);
              return text("Invalid uploaded image data", 500);
            }
          }
        }

        return text("Upload not found", 404);
      }

      if (pathname === "/admin/login" || pathname === "/admin/login.html") {
        if (await getSession(request, env)) {
          return Response.redirect(new URL("/admin", request.url), 302);
        }
        return await serveStatic(request, env, "/admin/login.html");
      }

      if (pathname === "/admin" || pathname === "/admin/index.html" || pathname.startsWith("/admin/")) {
        const session = await getSession(request, env);
        if (!session) return adminLoginRedirect(request, Boolean(parseCookies(request).usman_admin));

        if (
          pathname === "/admin" ||
          pathname === "/admin/index.html" ||
          !pathname.split("/").pop().includes(".")
        ) {
          return await serveStatic(request, env, "/admin/index.html");
        }

        return text("Not found", 404);
      }

      if (pathname === "/admin-login") {
        return Response.redirect(new URL("/admin/login", request.url), 302);
      }

      const pageFile = PAGE_ALIASES[pathname] || (PUBLIC_PAGES.has(pathname) ? pathname : null);
      if (pageFile) {
        return await serveStatic(request, env, pageFile, await getContent(env));
      }

      if (pathname.startsWith("/assets/") || pathname === "/robots.txt" || pathname === "/sitemap.xml") {
        return await serveStatic(request, env, pathname);
      }

      return text("Page not found", 404);
    } catch (error) {
      console.error(error);
      const status = Number.isInteger(error?.status) && error.status >= 400 && error.status < 500 ? error.status : 500;
      return json({ ok: false, error: status < 500 ? error.message : "Server error. Please try again." }, status);
    }
  }
};
