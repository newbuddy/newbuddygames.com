/* NewBuddy Games analytics helpers. Loaded after the inline gtag setup in each page's <head>.
 *
 * 1. Consent banner: shown to visitors whose time zone is in Europe (where GA starts with
 *    analytics_storage denied). The choice is stored in localStorage and can be changed any
 *    time from "Cookie settings" in the footer.
 * 2. Events: play_store_click (Google Play buttons) and social_click (footer social icons).
 * 3. Play attribution: UTM tags a visitor arrived with are forwarded into the Play link's
 *    `referrer`, so Play Console credits the original source (for example TikTok). Visitors
 *    without tags are credited to utm_source=newbuddygames.com.
 */
(function () {
  "use strict";
  var KEY = "nbg-consent";
  var UTM_KEY = "nbg-utm";
  var gtag = window.gtag || function () {};

  /* ---------- consent ---------- */
  function stored() { try { return localStorage.getItem(KEY); } catch (e) { return null; } }
  function store(v) { try { localStorage.setItem(KEY, v); } catch (e) {} }

  function inConsentRegion() {
    try {
      var tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "";
      return tz.indexOf("Europe/") === 0 || /^Atlantic\/(Reykjavik|Faroe|Canary|Madeira|Azores)$/.test(tz);
    } catch (e) { return true; }
  }

  function choose(value, banner) {
    store(value);
    gtag("consent", "update", { analytics_storage: value });
    if (banner) banner.remove();
  }

  function showBanner() {
    if (document.querySelector(".consent")) return;
    var b = document.createElement("div");
    b.className = "consent";
    b.setAttribute("role", "dialog");
    b.setAttribute("aria-label", "Cookie choice");
    b.innerHTML =
      '<p>We use Google Analytics cookies to learn how players find our games. ' +
      '<a href="/privacy/#website">Privacy</a></p>' +
      '<div class="consent-actions">' +
      '<button type="button" class="btn consent-decline" data-choice="denied">Decline</button>' +
      '<button type="button" class="btn btn-gold" data-choice="granted">Accept</button></div>';
    b.addEventListener("click", function (e) {
      var c = e.target.closest("[data-choice]");
      if (c) choose(c.getAttribute("data-choice"), b);
    });
    document.body.appendChild(b);
  }

  if (!stored() && inConsentRegion()) showBanner();
  document.addEventListener("click", function (e) {
    if (e.target.closest("[data-consent-open]")) { e.preventDefault(); showBanner(); }
  });

  /* ---------- Play attribution ---------- */
  var clean = function (v) { return String(v || "").replace(/[^\w.\-]/g, "").slice(0, 100); };
  var utm = null;
  try {
    var q = new URLSearchParams(location.search);
    if (q.get("utm_source")) {
      utm = {};
      ["utm_source", "utm_medium", "utm_campaign", "utm_content"].forEach(function (k) { if (q.get(k)) utm[k] = clean(q.get(k)); });
      sessionStorage.setItem(UTM_KEY, JSON.stringify(utm));
    } else {
      utm = JSON.parse(sessionStorage.getItem(UTM_KEY) || "null");
    }
  } catch (e) { utm = null; }

  var GAMES = { "com.newbuddy.tunnelrider": "tunnel-rider", "com.newbuddy.focuscircles": "focus-circles" };
  var page = location.pathname.replace(/^\/|\/$/g, "").replace(/\//g, "-") || "home";

  function placement(a) {
    var s = a.closest("[id], header, footer");
    if (!s) return "page";
    return s.id || s.tagName.toLowerCase();
  }

  document.querySelectorAll('a[href^="https://play.google.com/store/apps/details"]').forEach(function (a) {
    var url = new URL(a.href);
    var game = GAMES[url.searchParams.get("id")] || url.searchParams.get("id");
    var where = placement(a);
    a.setAttribute("data-game", game);
    a.setAttribute("data-placement", where);
    if (url.searchParams.has("referrer")) return;
    var tags = utm || {
      utm_source: "newbuddygames.com",
      utm_medium: "website",
      utm_campaign: game,
      utm_content: clean(page + "-" + where)
    };
    url.searchParams.set("referrer", new URLSearchParams(tags).toString());
    a.href = url.toString();
  });

  /* ---------- events ---------- */
  document.addEventListener("click", function (e) {
    var a = e.target.closest("a");
    if (!a) return;
    if (a.hasAttribute("data-game")) {
      gtag("event", "play_store_click", {
        game: a.getAttribute("data-game"),
        placement: a.getAttribute("data-placement"),
        link_url: a.href
      });
    } else if (a.closest(".social")) {
      gtag("event", "social_click", { network: (a.getAttribute("title") || "").toLowerCase(), link_url: a.href });
    }
  });
})();
