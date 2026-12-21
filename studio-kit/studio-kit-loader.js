/* Studio-kit lader: haalt automatisch de nieuwste kit op, met terugval op de laatst werkende kopie.
 * Volgorde: 1) online (main van the-council) → werkt die? bewaren als "laatst werkend";
 *           2) anders de bewaarde laatst werkende kopie; 3) anders de lokale kopie naast de app.
 * Gebruik: <script src="studio-kit-loader.js" data-local="studio-kit.js"></script>
 *          en daarna: StudioKitReady.then(function (kit) { kit.mount({...}); });
 * Apps met een strenge CSP (zoals The Council/Tauri) bundelen studio-kit.js gewoon lokaal.
 */
(function (global) {
  "use strict";
  var REMOTE = "https://cdn.jsdelivr.net/gh/BigD2920/the-council@main/studio-kit/";
  var CACHE = "studiokit.lastgood.v1";
  var me = global.document.currentScript;
  var local = (me && me.getAttribute("data-local")) || "studio-kit.js";

  function run(code) {
    var before = global.StudioKit;
    try { (0, eval)(code); } catch (e) { global.StudioKit = before; return false; }
    var k = global.StudioKit;
    if (!k || typeof k.mount !== "function" || !k.THEMES || k.THEMES.length < 1) { global.StudioKit = before; return false; }
    return true;
  }
  function addCss(href) {
    var l = global.document.createElement("link"); l.rel = "stylesheet"; l.href = href;
    global.document.head.appendChild(l);
  }
  function fetchText(url) {
    return fetch(url, { cache: "no-cache" }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.text(); });
  }
  function loadLocal() {
    return new Promise(function (ok, fail) {
      var s = global.document.createElement("script"); s.src = local;
      s.onload = function () { global.StudioKit ? ok(global.StudioKit) : fail(new Error("geen kit")); };
      s.onerror = function () { fail(new Error("lokale kit ontbreekt")); };
      global.document.head.appendChild(s);
    });
  }
  global.StudioKitReady = Promise.all([fetchText(REMOTE + "studio-kit.js"), fetchText(REMOTE + "studio-kit.css")])
    .then(function (r) {
      if (!run(r[0])) throw new Error("online kit werkt niet");
      try { global.localStorage.setItem(CACHE, JSON.stringify({ js: r[0], css: r[1], at: Date.now() })); } catch (e) {}
      var st = global.document.createElement("style"); st.textContent = r[1]; global.document.head.appendChild(st);
      return global.StudioKit;
    })
    .catch(function () {
      var c = null;
      try { c = JSON.parse(global.localStorage.getItem(CACHE) || "null"); } catch (e) {}
      if (c && run(c.js)) { var st = global.document.createElement("style"); st.textContent = c.css; global.document.head.appendChild(st); return global.StudioKit; }
      addCss(local.replace(/\.js$/, ".css"));
      return loadLocal();
    });
})(window);
