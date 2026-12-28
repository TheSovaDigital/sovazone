(function () {
  function initAnalytics() {
    if (window.__sovaAnalyticsLoaded) return;
    window.__sovaAnalyticsLoaded = true;

    window.dataLayer = window.dataLayer || [];
    window.gtag = window.gtag || function () { window.dataLayer.push(arguments); };
    window.gtag("js", new Date());
    window.gtag("config", "G-EWEJZZM70H");

    if (!document.querySelector('script[src="https://www.googletagmanager.com/gtag/js?id=G-EWEJZZM70H"]')) {
      var ga = document.createElement("script");
      ga.async = true;
      ga.src = "https://www.googletagmanager.com/gtag/js?id=G-EWEJZZM70H";
      document.head.appendChild(ga);
    }

    (function (m, e, t, r, i, k, a) {
      m[i] = m[i] || function () { (m[i].a = m[i].a || []).push(arguments); };
      m[i].l = 1 * new Date();
      for (var j = 0; j < document.scripts.length; j++) {
        if (document.scripts[j].src === r) return;
      }
      k = e.createElement(t);
      a = e.getElementsByTagName(t)[0];
      k.async = 1;
      k.src = r;
      a.parentNode.insertBefore(k, a);
    })(window, document, "script", "https://mc.yandex.ru/metrika/tag.js?id=108775687", "ym");

    window.ym(108775687, "init", {
      ssr: true,
      webvisor: true,
      clickmap: true,
      ecommerce: "dataLayer",
      referrer: document.referrer,
      url: location.href,
      accurateTrackBounce: true,
      trackLinks: true
    });
  }

  function scheduleAnalytics() {
    if (window.__sovaAnalyticsScheduled) return;
    window.__sovaAnalyticsScheduled = true;

    var started = false;
    var fallbackDelay = 12000;
    var events = ["pointerdown", "keydown", "scroll", "touchstart", "mousemove"];

    function runWhenIdle() {
      if (started) return;
      started = true;
      events.forEach(function (eventName) {
        window.removeEventListener(eventName, runWhenIdle, true);
      });

      if ("requestIdleCallback" in window) {
        window.requestIdleCallback(initAnalytics, { timeout: 3000 });
      } else {
        window.setTimeout(initAnalytics, 800);
      }
    }

    events.forEach(function (eventName) {
      window.addEventListener(eventName, runWhenIdle, { once: true, passive: true, capture: true });
    });

    function setFallback() {
      window.setTimeout(runWhenIdle, fallbackDelay);
    }

    if (document.readyState === "complete") setFallback();
    else window.addEventListener("load", setFallback, { once: true });
  }


  // First-party interaction taxonomy. Never send entered handles, form values,
  // link query parameters, contact details or user-entered text.
  function installInteractionAnalytics() {
    if (window.__sovaInteractionsInstalled) return;
    window.__sovaInteractionsInstalled = true;
    function sourceContext() {
      var path = location.pathname.replace(/\.html$/, "").replace(/\/$/, "") || "/";
      var lang = /^\/en(?:\/|$)/.test(path) ? "en" : "ru";
      var route = path.replace(/^\/en(?=\/|$)/, "") || "/";
      var section = /^\/post(?:\/|$)|^\/articles(?:\/|$)|^\/blog$/.test(route) ? "blog" :
        /^\/usernames$|^\/username\//.test(route) ? "catalog" :
        /^\/services(?:\/|$)/.test(route) ? "services" :
        /^\/tools\//.test(route) ? "valuation" :
        route === "/" ? "home" : "other";
      return { sz_language: lang, sz_source_section: section };
    }
    function send(name, destination) {
      try {
        initAnalytics();
        var params = sourceContext();
        params.sz_destination = destination;
        params.send_to = "G-EWEJZZM70H";
        window.gtag("event", name, params);
      } catch (_) { /* Analytics must never interfere with navigation. */ }
    }
    window.addEventListener("sova:valuation-metrics", function (event) {
      try {
        var d=event.detail||{};
        if (!["instagram","tiktok","telegram"].includes(d.platform) ||
            !["ai","ai_failed","rule","server_cache","browser_cache","unknown"].includes(d.mode)) return;
        initAnalytics();
        var base="sz_val_"+d.platform+"_";
        window.gtag("event",base+d.mode,{send_to:"G-EWEJZZM70H"});
        if ((d.mode==="ai"||d.mode==="ai_failed")&&Array.isArray(d.usage)&&d.usage.length===3&&
            d.usage.every(function(v){return Number.isSafeInteger(v)&&v>=0&&v<=10000000;})&&d.usage[1]<=d.usage[0]) {
          ["input_tokens","cached_tokens","output_tokens"].forEach(function(k,i){
            window.gtag("event",base+k,{value:d.usage[i],send_to:"G-EWEJZZM70H"});
          });
        }
      } catch (_) { /* Analytics must not affect valuation. */ }
    });
    function onLink(event) {
      if (!event.isTrusted || event.type === "auxclick" && event.button !== 1 ||
          event.type === "click" && event.button !== 0) return;
      var node = event.target;
      var anchor = node && typeof node.closest === "function" ? node.closest("a[href]") : null;
      if (!anchor || anchor.hasAttribute("download")) return;
      var url;
      try { url = new URL(anchor.href, location.href); } catch (_) { return; }
      if (!/^https?:$/.test(url.protocol)) return;
      var route = url.pathname.replace(/\.html$/, "").replace(/\/$/, "");
      if (url.hostname === "t.me" || url.hostname === "telegram.me") {
        var account = route.toLowerCase().replace(/^\//, "");
        if (account === "sovads") send("sz_telegram_contact_click", "support");
        else if (["sovazone","sovadigital","sovausername"].indexOf(account) !== -1)
          send("sz_telegram_channel_click", account === "sovausername" ? "username_channel" : "brand_channel");
        return;
      }
      if (url.origin !== location.origin) return;
      route = route.replace(/^\/en(?=\/|$)/, "");
      var current = location.pathname.replace(/\.html$/, "").replace(/\/$/, "").replace(/^\/en(?=\/|$)/, "");
      if (route === current) return;
      if (route === "/usernames") send("sz_catalog_click", "catalog");
      else if (/^\/username\/[^/]+$/.test(route)) send("sz_username_detail_click", "detail");
      else if (/^\/services(?:\/[a-z-]+)?$/.test(route)) {
        var service = route.split("/")[2] || "overview";
        var known = ["custom-username","username-sale","verification","account-help","recovery-after-hack","consultation","overview"];
        if (known.indexOf(service) !== -1) send("sz_service_click", service);
      } else if (/^\/tools\/(?:instagram-|tiktok-|telegram-)?username-value$/.test(route)) {
        var platform = route.match(/\/(instagram|tiktok|telegram)-username-value$/);
        send("sz_valuation_click", platform ? platform[1] : "overview");
      } else if (route === "/sell") send("sz_sell_guide_click", "sell_guide");
    }
    document.addEventListener("click", onLink, true);
    document.addEventListener("auxclick", onLink, true);
    document.addEventListener("submit", function (event) {
      if (!event.isTrusted) return;
      var form = event.target;
      var tool = form && typeof form.closest === "function" ? form.closest("[data-username-value-tool]") : null;
      if (!tool || !form.matches("form.uv-form")) return;
      var platform = tool.getAttribute("data-platform");
      if (["instagram","tiktok","telegram"].indexOf(platform) !== -1)
        send("sz_valuation_submit", platform);
    }, true);
  }

  function buildCounterpartPath(targetLang) {
    var path = window.location.pathname || "/";
    var search = window.location.search || "";
    var hash = window.location.hash || "";

    function normalizeRoot(p) {
      if (!p || p === "/") return "/";
      return p;
    }

    if (targetLang === "en") {
      if (path === "/" || path === "/index.html") return "/en/" + search + hash;
      if (path.indexOf("/en/") === 0) return path + search + hash;
      return "/en" + normalizeRoot(path) + search + hash;
    }

    if (targetLang === "ru") {
      if (path.indexOf("/en/") === 0) {
        var ruPath = path.replace(/^\/en/, "");
        ruPath = normalizeRoot(ruPath);
        return ruPath + search + hash;
      }
      return normalizeRoot(path) + search + hash;
    }

    return "/";
  }

  function updateLanguageSwitch() {
    document.querySelectorAll("[data-lang-target]").forEach(function (link) {
      var targetLang = link.getAttribute("data-lang-target");
      if (!targetLang) return;
      link.setAttribute("href", buildCounterpartPath(targetLang));
    });
  }

  async function inject(id, path) {
    const el = document.getElementById(id);
    if (!el) return;

    try {
      const res = await fetch(path, { cache: "no-cache" });
      if (!res.ok) return;
      el.innerHTML = await res.text();
      if (id === "header-placeholder") {
        const closed = el.querySelector('.sz-side[aria-hidden="true"]');
        if (closed) closed.setAttribute("inert", "");
      }
    } catch (err) {
      console.error("Failed to load fragment:", path, err);
    } finally {
      if (id === "header-placeholder" && !el.firstElementChild) el.setAttribute("data-unavailable", "");
    }
  }

  function initHeader() {
    const header = document.querySelector(".sz-header");
    if (!header) return;

    const burger = header.querySelector(".sz-header__burger");
    const side = header.querySelector(".sz-side");
    const overlay = header.querySelector(".sz-overlay");
    const links = header.querySelectorAll(".sz-side__link, .sz-side__dropdown .sz-nav-card");


    // Lightweight desktop dropdowns: hover, click, keyboard and outside dismiss.
    var navMenus = Array.from(header.querySelectorAll("[data-nav-menu]"));
    function hideNavMenu(item) {
      item.classList.remove("is-open");
      var trigger = item.querySelector(".sz-nav-trigger");
      if (trigger) trigger.setAttribute("aria-expanded", "false");
    }
    function closeNavMenus(except) {
      navMenus.forEach(function (item) { if (item !== except) hideNavMenu(item); });
    }
    navMenus.forEach(function (item) {
      var trigger = item.querySelector(".sz-nav-trigger");
      if (!trigger) return;
      function showMenu() {
        closeNavMenus(item);
        item.classList.add("is-open");
        trigger.setAttribute("aria-expanded", "true");
      }
      trigger.addEventListener("click", function (event) {
        event.stopPropagation();
        if (item.classList.contains("is-open")) hideNavMenu(item);
        else showMenu();
      });
      item.addEventListener("pointerenter", function (event) {
        if (event.pointerType === "mouse") showMenu();
      });
      item.addEventListener("pointerleave", function (event) {
        if (event.pointerType === "mouse") hideNavMenu(item);
      });
      item.addEventListener("focusout", function (event) {
        if (!item.contains(event.relatedTarget)) hideNavMenu(item);
      });
    });
    document.addEventListener("click", function (event) {
      if (!event.target.closest("[data-nav-menu]")) closeNavMenus();
    });
    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape") {
        var current = navMenus.find(function (item) { return item.classList.contains("is-open"); });
        if (current) {
          hideNavMenu(current);
          var trigger = current.querySelector(".sz-nav-trigger");
          if (trigger) trigger.blur();
        }
      }
    });
    var sideDropdowns = Array.from(side.querySelectorAll("[data-side-dropdown]"));
    sideDropdowns.forEach(function (item) {
      item.addEventListener("toggle", function () {
        if (item.open) sideDropdowns.forEach(function (other) {
          if (other !== item) other.open = false;
        });
      });
    });

    updateLanguageSwitch();

    if (!burger || !side || !overlay) return;

    // iOS can keep the layout viewport taller than the visible browser area.
    const viewport = window.visualViewport;
    let viewportFrame = 0;
    function fitMenu() {
      viewportFrame = 0;
      const height = viewport ? Math.min(window.innerHeight, viewport.height + Math.max(0, viewport.offsetTop)) : window.innerHeight;
      if (height > 0) side.style.setProperty("--sz-visible-height", Math.floor(height) + "px");
    }
    function queueFit() {
      if (!viewportFrame) viewportFrame = requestAnimationFrame(fitMenu);
    }

    function openMenu() {
      closeNavMenus();
      side.removeAttribute("inert");
      side.classList.add("is-open");
      overlay.hidden = false;
      requestAnimationFrame(() => overlay.classList.add("is-visible"));
      burger.setAttribute("aria-expanded", "true");
      side.setAttribute("aria-hidden", "false");
      document.documentElement.classList.add("sz-lock");
      document.body.classList.add("sz-lock");
      fitMenu();
      window.addEventListener("resize", queueFit);
      if (viewport) {
        viewport.addEventListener("resize", queueFit);
        viewport.addEventListener("scroll", queueFit);
      }
    }

    function closeMenu() {
      window.removeEventListener("resize", queueFit);
      if (viewport) {
        viewport.removeEventListener("resize", queueFit);
        viewport.removeEventListener("scroll", queueFit);
      }
      cancelAnimationFrame(viewportFrame);
      viewportFrame = 0;
      side.classList.remove("is-open");
      overlay.classList.remove("is-visible");
      burger.setAttribute("aria-expanded", "false");
      if (side.contains(document.activeElement)) burger.focus({preventScroll: true});
      side.setAttribute("inert", "");
      side.setAttribute("aria-hidden", "true");
      document.documentElement.classList.remove("sz-lock");
      document.body.classList.remove("sz-lock");
      window.setTimeout(() => {
        if (!side.classList.contains("is-open")) overlay.hidden = true;
      }, 140);
    }

    burger.addEventListener("click", function () {
      if (side.classList.contains("is-open")) closeMenu();
      else openMenu();
    });

    overlay.addEventListener("click", closeMenu);
    links.forEach(function (link) { link.addEventListener("click", closeMenu); });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && side.classList.contains("is-open")) closeMenu();
    });
  }

  installInteractionAnalytics();

  Promise.all([
    inject("header-placeholder", "/en/header.html"),
    inject("footer-placeholder", "/en/footer.html")
  ]).then(function () {
    initHeader();
    scheduleAnalytics();
    if (document.querySelector(".svf-footer__light")) {
      const light = document.createElement("script");
      light.src = "/footer-light.js?v=2";
      light.fetchPriority = "low";
      document.head.appendChild(light);
    }
  });
})();

// Shared tab animation for both storefront languages.
(() => {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const script = document.createElement('script');
  script.src = '/owl-gold.js?v=portrait-2';
  document.head.append(script);
})();
