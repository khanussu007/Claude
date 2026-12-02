/* Keeps the favicon on standalone pages (Playbook, Thank You, Feedback) in sync
   with the favicon set in the admin panel, same as the home page. */
(function () {
  "use strict";
  fetch("/api/public/content", { cache: "no-store" })
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (data) {
      var value = data && data.global && data.global.favicon;
      var url = String(value || "").trim();
      if (!/^\/?assets\/[a-zA-Z0-9_\/.-]+\.(?:svg|png|jpe?g|webp|gif)$/i.test(url)) return;
      if (url.charAt(0) !== "/") url = "/" + url;
      document.querySelectorAll("link[rel='icon']").forEach(function (n) { n.remove(); });
      var link = document.createElement("link");
      link.rel = "icon";
      link.href = url;
      document.head.appendChild(link);
    })
    .catch(function () {});
})();
