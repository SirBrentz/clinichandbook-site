(function () {
  var GTAG = "GTM-K9P79PMT";
  var CLARITY = "";
  var tz = "";
  try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ""; } catch (e) {}
  var optOut = navigator.doNotTrack === "1" || window.doNotTrack === "1" || navigator.globalPrivacyControl === true;
  var local = /^(localhost|127\.|\[::1\])/.test(location.hostname);
  if (optOut || local || !/^(America\/|Pacific\/Honolulu|US\/)/.test(tz)) return;

  if (GTAG) {
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    // Measurement only: no ad storage, no ad personalization, no Google signals. Queued before the container loads.
    window.gtag("consent", "default", { ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied", analytics_storage: "granted" });
    window.gtag("set", { allow_google_signals: false, allow_ad_personalization_signals: false });
    window.gtag("js", new Date());
    var g = document.createElement("script");
    g.async = true;
    g.src = "https://www.googletagmanager.com/gtm.js?id=" + GTAG;
    document.head.appendChild(g);
    // Clicks on a named provider link (a[data-partner]): one event each, with where on the site it was clicked.
    var out = function (e) {
      var l = e.target && e.target.closest ? e.target.closest("a[data-partner]") : null;
      if (!l) return;
      window.gtag("event", "partner_click", { partner: l.getAttribute("data-partner"), placement: l.getAttribute("data-placement") || "", page_path: location.pathname, link_url: l.href, transport_type: "beacon" });
    };
    document.addEventListener("click", out, true);
    document.addEventListener("auxclick", out, true);
  }
  if (CLARITY) {
    (function (c, l, a, r, i, t, y) {
      c[a] = c[a] || function () { (c[a].q = c[a].q || []).push(arguments); };
      t = l.createElement(r); t.async = 1; t.src = "https://www.clarity.ms/tag/" + i;
      y = l.getElementsByTagName(r)[0]; y.parentNode.insertBefore(t, y);
    })(window, document, "clarity", "script", CLARITY);
  }
})();
