(function () {
  var GTAG = "GTM-K9P79PMT";
  var CLARITY = "";
  var tz = "";
  try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ""; } catch (e) {}
  var optOut = navigator.doNotTrack === "1" || window.doNotTrack === "1" || navigator.globalPrivacyControl === true;
  var local = /^(localhost|127\.|\[::1\])/.test(location.hostname);
  // Automated browsers (our own test runs, crawlers that run scripts) are not visitors.
  var auto = navigator.webdriver === true;
  if (optOut || local || auto || !/^(America\/|Pacific\/Honolulu|US\/)/.test(tz)) return;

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
    // Clicks on a next step (any element with data-cta): one event each. Analytics can break events down only by the
    // placement dimension, so placement carries both: "<where>:<what>", such as "state-page-end:launch-planner".
    var cta = function (el) {
      var c = el.getAttribute("data-cta"), p = el.getAttribute("data-placement") || "";
      window.gtag("event", "cta_click", { cta: c, placement: p + ":" + c, page_path: location.pathname, link_url: el.href || el.value || "", transport_type: "beacon" });
    };
    var step = function (e) {
      var el = e.target && e.target.closest ? e.target.closest("[data-cta]") : null;
      if (el && el.tagName !== "SELECT") cta(el);
    };
    document.addEventListener("click", step, true);
    document.addEventListener("auxclick", step, true);
    // A select that leads somewhere (the home state picker) counts when a value is chosen.
    document.addEventListener("change", function (e) { var el = e.target; if (el && el.tagName === "SELECT" && el.hasAttribute("data-cta") && el.value) cta(el); }, true);
  }
  if (CLARITY) {
    (function (c, l, a, r, i, t, y) {
      c[a] = c[a] || function () { (c[a].q = c[a].q || []).push(arguments); };
      t = l.createElement(r); t.async = 1; t.src = "https://www.clarity.ms/tag/" + i;
      y = l.getElementsByTagName(r)[0]; y.parentNode.insertBefore(t, y);
    })(window, document, "clarity", "script", CLARITY);
  }
})();
