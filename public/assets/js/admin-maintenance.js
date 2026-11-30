(() => {
  "use strict";
  // Maintenance & Cleanup UI. Reuses the Admin Panel's panel/button styles and the same-origin, session-protected API.
  const host = { getDirty: () => false, setContent: () => {}, toast: () => {} };
  let root = null;
  let backups = [];
  let storage = null;   // last storage scan
  let settings = null;  // last settings scan
  let log = [];         // completed actions / errors shown in the activity log
  let busy = "";

  const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const bytes = (n) => n === null || n === undefined ? "size unknown" : n < 1024 ? `${n} B` : n < 1048576 ? `${(n / 1024).toFixed(1)} KB` : `${(n / 1048576).toFixed(2)} MB`;
  const when = (iso) => { const d = new Date(iso); return isNaN(d) ? String(iso) : d.toLocaleString(); };

  async function api(url, body) {
    const response = await fetch(url, {
      method: body === undefined ? "GET" : "POST",
      headers: { "Content-Type": "application/json", "X-Requested-With": "XMLHttpRequest" },
      body: body === undefined ? undefined : JSON.stringify(body)
    });
    const data = await response.json().catch(() => ({}));
    if (response.status === 401) { location.replace("/admin/login?expired=1"); throw new Error("Your session has expired. Please sign in again."); }
    if (!response.ok || data.ok === false) throw new Error(data.error || "The server could not complete the request.");
    return data;
  }

  function addLog(status, text) { log.unshift({ status, text, at: new Date().toLocaleTimeString() }); log = log.slice(0, 40); }
  function panel(title, description, body) {
    return `<section class="admin-panel"><div class="admin-panel-heading"><div><h3>${esc(title)}</h3><p>${esc(description)}</p></div></div>${body}</section>`;
  }
  const btn = (action, label, cls = "", extra = "") => `<button class="admin-button ${cls}" type="button" data-maint="${action}" data-label="${esc(label)}" ${busy ? "disabled" : ""} ${extra}>${esc(busy === action ? "Working…" : label)}</button>`;

  function storageBlock() {
    if (!storage) return `<p class="maint-note">Run a scan to see what can be removed. Nothing is deleted until you confirm.</p>`;
    const rows = storage.candidates.map((c) => `<li><label><input type="checkbox" data-maint-id="${esc(c.id)}" checked> <strong>${esc(c.name)}</strong><span>${esc(c.kind)} · ${bytes(c.bytes)} — ${esc(c.reason)}</span></label></li>`).join("");
    const orphans = storage.protectedOrphans.length
      ? `<details class="maint-details"><summary>${storage.protectedOrphans.length} unused upload(s) — protected, never deleted here</summary><ul class="maint-list maint-list--plain">${storage.protectedOrphans.slice(0, 60).map((o) => `<li>${esc(o.name)} <span>${bytes(o.bytes)}</span></li>`).join("")}</ul></details>` : "";
    return `${storage.candidates.length
      ? `<p class="maint-summary"><strong>${storage.candidates.length}</strong> verified item(s) can be removed, freeing <strong>${bytes(storage.totalBytes)}</strong>.</p><ul class="maint-list">${rows}</ul>
         ${btn("storage-clean", "Delete selected items…", "admin-button--danger")}`
      : `<p class="maint-summary is-good">Nothing to clean. No temporary or unused cache files were found.</p>`}
      ${orphans}${(storage.notes || []).map((n) => `<p class="maint-note">${esc(n)}</p>`).join("")}`;
  }

  function settingsBlock() {
    if (!settings) return `<p class="maint-note">Run a check to validate links, images, form and site settings. Written content, portfolio projects, images, pages and customer data are never changed.</p>`;
    const { issues, summary } = settings;
    if (!issues.length) return `<p class="maint-summary is-good">All settings are valid. No fixes needed.</p>`;
    const li = (i) => `<li class="is-${esc(i.severity)}"><strong>${esc(i.label)}</strong> <code>${esc(i.path)}</code><span>${esc(i.message)}${i.fixable ? " <em>Will be fixed automatically.</em>" : ""}</span>${i.action ? `<span class="maint-action">Required action: ${esc(i.action)}</span>` : ""}</li>`;
    const fixable = issues.filter((i) => i.fixable), manual = issues.filter((i) => !i.fixable);
    return `<p class="maint-summary"><strong>${summary.fixable}</strong> can be fixed automatically · <strong>${summary.needsAttention}</strong> need your attention.</p>
      ${fixable.length ? `<h4>Safe automatic fixes</h4><ul class="maint-list maint-list--plain">${fixable.map(li).join("")}</ul>` : ""}
      ${manual.length ? `<h4>Needs manual action</h4><ul class="maint-list maint-list--plain">${manual.map(li).join("")}</ul>` : ""}
      ${fixable.length ? btn("settings-fix", `Apply ${fixable.length} safe fix(es)…`, "admin-button--primary") : ""}`;
  }

  function backupBlock() {
    if (!backups.length) return `<p class="maint-note">No settings backups yet. One is created automatically before every reset or restore.</p>`;
    return `<ul class="maint-list maint-list--plain">${backups.map((b) => `<li><strong>${esc(b.label)}</strong><span>${esc(when(b.createdAt))} · ${bytes(b.bytes)}</span><button class="admin-button admin-button--small" type="button" data-maint="restore" data-label="Restore" data-backup="${esc(b.id)}" ${busy ? "disabled" : ""}>Restore</button></li>`).join("")}</ul>`;
  }

  function logBlock() {
    if (!log.length) return `<p class="maint-note">Completed actions and errors will appear here.</p>`;
    return `<ul class="maint-log" role="log" aria-live="polite">${log.map((l) => `<li class="is-${l.status}"><time>${esc(l.at)}</time> ${esc(l.text)}</li>`).join("")}</ul>`;
  }

  function view() {
    return `<div class="section-heading-admin"><div><h2>Maintenance &amp; Cleanup</h2><p>Keep the website fast and error-free without editing files. Your content, images, projects, customer data and admin login are never touched.</p></div></div>
      <div class="maint-grid">
        ${panel("1 · Clear Cache", "Clears server, edge and browser caches and refreshes the public pages and images so visitors get the latest version.", `<p class="maint-note">Content is not changed. Nothing is deleted.</p>${btn("clear-cache", "Clear Cache", "admin-button--primary")}`)}
        ${panel("2 · Clean Unused Storage", "Finds temporary files, junk and old settings backups. Uploaded images, media and portfolio files are always protected.", `${btn("storage-scan", "Scan storage")}<div data-maint-out="storage">${storageBlock()}</div>`)}
        ${panel("3 · Reset Settings & Fix Errors", "Validates links, images, form and site settings, fixes safe problems and resets only invalid values to defaults. A backup is made first.", `${btn("settings-scan", "Check settings")}<div data-maint-out="settings">${settingsBlock()}</div>`)}
      </div>
      ${panel("Settings backups", "Restore previous site settings (global, contact and SEO). Written content and images are not part of a backup, so restoring never removes them.", `<div data-maint-out="backups">${backupBlock()}</div>`)}
      ${panel("Activity log", "Status of actions run in this session.", `<div data-maint-out="log">${logBlock()}</div>`)}`;
  }

  function paint() {
    if (!root) return;
    const set = (k, html) => { const el = root.querySelector(`[data-maint-out="${k}"]`); if (el) el.innerHTML = html; };
    set("storage", storageBlock()); set("settings", settingsBlock()); set("backups", backupBlock()); set("log", logBlock());
    root.querySelectorAll("[data-maint]").forEach((b) => { b.disabled = Boolean(busy); b.textContent = b.dataset.maint === busy ? "Working…" : (b.dataset.label || b.textContent); });
  }

  async function refreshBackups() { try { backups = (await api("/api/admin/maintenance/status")).backups || []; } catch (e) { addLog("error", `Could not load backups: ${e.message}`); } }

  async function run(action, fn) {
    busy = action; paint();
    try { await fn(); } catch (error) { addLog("error", `${action}: ${error.message}`); host.toast(error.message, true); }
    finally { busy = ""; await refreshBackups(); paint(); }
  }
  const blockIfDirty = () => { if (host.getDirty()) { const m = "You have unsaved changes. Save them first so this action cannot overwrite them."; addLog("error", m); host.toast(m, true); paint(); return true; } return false; };

  async function clearCache() {
    if (blockIfDirty()) return;
    if (!confirm("Clear all caches and refresh the website with the latest content and images?\n\nNo content, images or settings are deleted, and you stay signed in.")) return;
    await run("clear-cache", async () => {
      const result = await api("/api/admin/maintenance/clear-cache", {});
      result.steps.forEach((s) => addLog(s.status === "error" ? "error" : "ok", `${s.label}: ${s.detail}`));
      let cleared = 0;
      try { if ("caches" in window) for (const key of await caches.keys()) { if (await caches.delete(key)) cleared++; } } catch (_) {}
      try { if (navigator.serviceWorker) for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister(); } catch (_) {}
      try { sessionStorage.clear(); localStorage.clear(); } catch (_) {}
      addLog("ok", `Browser cache storage cleared (${cleared} store${cleared === 1 ? "" : "s"}), saved site data reset. Your login is unaffected.`);
      const urls = result.urls || []; let ok = 0;
      await Promise.all(urls.map((u) => fetch(u, { cache: "reload", credentials: "same-origin" }).then((r) => { if (r.ok) ok++; }).catch(() => {})));
      addLog("ok", `Reloaded ${ok} of ${urls.length} public pages and images with fresh copies.`);
      if (result.content) host.setContent(result.content);
      host.toast("Cache cleared. The website now serves the latest content and images.");
    });
  }

  async function scanStorage() {
    await run("storage-scan", async () => {
      storage = await api("/api/admin/maintenance/storage-scan", {});
      addLog("ok", `Storage scan finished: ${storage.candidates.length} removable item(s), ${bytes(storage.totalBytes)}; ${storage.protectedOrphans.length} unused upload(s) kept.`);
    });
  }

  async function cleanStorage() {
    const ids = [...root.querySelectorAll("[data-maint-id]:checked")].map((c) => c.dataset.maintId);
    if (!ids.length) return host.toast("Select at least one item to delete.", true);
    const total = (storage.candidates || []).filter((c) => ids.includes(c.id)).reduce((a, c) => a + c.bytes, 0);
    if (!confirm(`Permanently delete ${ids.length} verified temporary/backup item(s) and free ${bytes(total)}?\n\nUploaded images, media, portfolio files and website content will NOT be touched. This cannot be undone.`)) return;
    await run("storage-clean", async () => {
      const r = await api("/api/admin/maintenance/storage-clean", { ids });
      r.deleted.forEach((d) => addLog("ok", `Deleted ${d.name} (${bytes(d.bytes)})`));
      r.skipped.forEach((s) => addLog("error", `Skipped ${s.id}: ${s.reason}`));
      addLog("ok", `Cleanup complete: ${r.deleted.length} deleted, ${bytes(r.freedBytes)} freed.`);
      storage = await api("/api/admin/maintenance/storage-scan", {});
    });
  }

  async function scanSettings() {
    await run("settings-scan", async () => {
      settings = await api("/api/admin/maintenance/settings-scan", {});
      addLog("ok", `Settings check finished: ${settings.summary.fixable} fixable, ${settings.summary.needsAttention} need attention.`);
    });
  }

  async function fixSettings() {
    if (blockIfDirty()) return;
    const n = settings ? settings.summary.fixable : 0;
    if (!confirm(`Apply ${n} safe fix(es) to your site settings?\n\nA backup of your settings is created first and can be restored below. Content, projects, images, pages and customer data are not changed. Admin accounts and passwords are never touched.`)) return;
    await run("settings-fix", async () => {
      const r = await api("/api/admin/maintenance/settings-fix", {});
      if (r.backup) addLog("ok", `Backup created: ${r.backup.label} (${when(r.backup.createdAt)})`);
      r.applied.forEach((i) => addLog("ok", `Fixed ${i.label}: ${i.message}`));
      r.remaining.forEach((i) => addLog("error", `Needs action — ${i.label}: ${i.message} ${i.action}`));
      if (r.content) host.setContent(r.content);
      settings = await api("/api/admin/maintenance/settings-scan", {});
      host.toast(r.applied.length ? `${r.applied.length} fix(es) applied. A backup was saved.` : "Nothing needed fixing.");
    });
  }

  async function restore(id) {
    if (blockIfDirty()) return;
    const b = backups.find((x) => x.id === id);
    if (!confirm(`Restore settings from “${b ? b.label : id}” (${b ? when(b.createdAt) : ""})?\n\nGlobal, contact and SEO settings are replaced. A safety copy of the current settings is saved first. Content and images are not changed.`)) return;
    await run("restore", async () => {
      const r = await api("/api/admin/maintenance/restore", { id });
      addLog("ok", `Restored settings (${r.restored.join(", ")}). Safety copy saved: ${when(r.safetyBackup.createdAt)}.`);
      if (r.content) host.setContent(r.content);
      settings = null;
      host.toast("Settings restored.");
    });
  }

  function mount(container) {
    root = container;
    refreshBackups().then(paint);
    if (root.__maintBound) return;
    root.__maintBound = true;
    root.addEventListener("click", (event) => {
      const b = event.target.closest("[data-maint]");
      if (!b || busy) return;
      const a = b.dataset.maint;
      if (a === "clear-cache") clearCache();
      else if (a === "storage-scan") scanStorage();
      else if (a === "storage-clean") cleanStorage();
      else if (a === "settings-scan") scanSettings();
      else if (a === "settings-fix") fixSettings();
      else if (a === "restore") restore(b.dataset.backup);
    });
  }

  window.AdminMaintenance = { init: (h) => Object.assign(host, h), view, mount };
})();
