/*
 * Studio-onderdeel: studiepakket · v1.0.0
 * Gegevens delen tussen apps die apart blijven (D-017). Een app maakt een klein JSON-bestand
 * ("studiepakket"), de andere app leest het in. Geen server, geen gedeelde opslag nodig.
 *
 *   SneakPeak              -> lessen (titel, vak, datum, samenvatting, markeringen, notities)
 *   Webshop Projectplanner -> deadlines (titel, datum, soort, link)
 *   StudyBuddy             -> importeert en toont beide
 *
 * Kern (werkt in Node en in de browser, geen afhankelijkheden):
 *   StudioPakket.maak({ app, versie }, items)  -> pakket-object (gevalideerd en opgeschoond)
 *   StudioPakket.naarTekst(pakket)              -> JSON-tekst
 *   StudioPakket.lees(tekst)                    -> { ok, pakket, items, overgeslagen, fout }
 *   StudioPakket.sleutel(item, bronApp)         -> veilige opslagsleutel voor één item
 *   StudioPakket.bestandsnaam(basis)            -> 'basis.studiepakket.json'
 * Browser:
 *   StudioPakket.mdNaarDom(markdown)            -> DocumentFragment (alleen textContent, nooit HTML)
 *   StudioPakket.exportPaneel({ titel, uitleg, items: () => [...], bron: {app, versie}, bestandsnaam, downloads })
 *   StudioPakket.importPaneel({ opslag })       -> paneel met bestand kiezen / plakken + lijst
 *   StudioPakket.opslag({ db, user, sleutel })  -> opslag in artifact-db (privé per persoon) of localStorage
 */
(function (root) {
  'use strict';
  var VERSIE = '1.0.0';
  var FORMAAT = 'studio-studiepakket';
  var FORMAAT_VERSIE = 1;
  var MAX_TEKST = 2000000, MAX_ITEMS = 500;
  var L = { titel: 200, vak: 100, samenvatting: 60000, notities: 20000, label: 60, link: 500, id: 120, mtekst: 500, mmax: 200, app: 60, appVersie: 20 };

  function isStr(v) { return typeof v === 'string'; }
  function kort(v, max) { return isStr(v) ? v.replace(/\u0000/g, '').trim().slice(0, max) : ''; }
  function geldigeDag(s) {
    if (!isStr(s) || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
    var d = new Date(s + 'T00:00:00Z');
    return !isNaN(d) && d.toISOString().slice(0, 10) === s;
  }
  function geldigTijdstip(s) { return isStr(s) && s.length <= 40 && /^\d{4}-\d{2}-\d{2}/.test(s) && !isNaN(new Date(s)); }

  // Eén item opschonen. Geeft { item } of { fout }.
  function schoon(it) {
    if (!it || typeof it !== 'object' || Array.isArray(it)) return { fout: 'geen geldig item' };
    var id = kort(it.id, L.id);
    if (!id) return { fout: 'id ontbreekt' };
    var titel = kort(it.titel, L.titel);
    if (!titel) return { fout: 'titel ontbreekt (' + id + ')' };
    if (it.soort === 'les') {
      var les = { soort: 'les', id: id, titel: titel, vak: kort(it.vak, L.vak) };
      if (it.datum !== undefined && it.datum !== null && it.datum !== '') {
        if (!geldigTijdstip(it.datum)) return { fout: 'ongeldige datum bij les "' + titel + '"' };
        les.datum = it.datum;
      }
      if (it.samenvatting !== undefined && !isStr(it.samenvatting)) return { fout: 'samenvatting is geen tekst bij les "' + titel + '"' };
      if (isStr(it.samenvatting) && it.samenvatting.length > L.samenvatting) return { fout: 'samenvatting te lang bij les "' + titel + '" (max ' + L.samenvatting + ' tekens)' };
      les.samenvatting = isStr(it.samenvatting) ? it.samenvatting.replace(/\u0000/g, '') : '';
      les.notities = kort(it.notities, L.notities);
      les.markeringen = [];
      if (Array.isArray(it.markeringen)) {
        it.markeringen.slice(0, L.mmax).forEach(function (m) {
          if (!m || typeof m !== 'object') return;
          var t = Number(m.tijd);
          les.markeringen.push({ tijd: isFinite(t) && t >= 0 ? Math.round(t) : 0, tekst: kort(m.tekst, L.mtekst) });
        });
      }
      return { item: les };
    }
    if (it.soort === 'deadline') {
      if (!geldigeDag(it.datum)) return { fout: 'ongeldige of ontbrekende datum bij deadline "' + titel + '" (verwacht JJJJ-MM-DD)' };
      var dl = { soort: 'deadline', id: id, titel: titel, datum: it.datum, label: kort(it.label, L.label), vak: kort(it.vak, L.vak), verplicht: it.verplicht === true };
      var link = kort(it.link, L.link);
      if (link && /^https:\/\/[^\s<>"']+$/.test(link)) dl.link = link; // alleen https, anders weg
      return { item: dl };
    }
    return { fout: 'onbekende soort "' + String(it.soort).slice(0, 20) + '"' };
  }

  function maak(bron, items) {
    var b = bron || {};
    var app = kort(b.app, L.app);
    if (!app) throw new Error('bron.app ontbreekt');
    var uit = [], fouten = [];
    (items || []).slice(0, MAX_ITEMS).forEach(function (it) { var r = schoon(it); if (r.item) uit.push(r.item); else fouten.push(r.fout); });
    if (fouten.length) throw new Error('Studiepakket niet gemaakt: ' + fouten.join('; '));
    return { formaat: FORMAAT, versie: FORMAAT_VERSIE, bron: { app: app, versie: kort(b.versie, L.appVersie) }, gemaakt: new Date().toISOString(), items: uit };
  }
  function naarTekst(p) { return JSON.stringify(p, null, 2) + '\n'; }

  function lees(tekst) {
    var res = { ok: false, pakket: null, items: [], overgeslagen: [], fout: '' };
    if (isStr(tekst) && tekst.length > MAX_TEKST) { res.fout = 'Het bestand is te groot (max 2 MB).'; return res; }
    if (!isStr(tekst) || !tekst.trim()) { res.fout = 'Het bestand is leeg.'; return res; }
    var o;
    try { o = JSON.parse(tekst.replace(/^﻿/, '')); } catch (e) { res.fout = 'Dit is geen studiepakket (geen geldige JSON).'; return res; }
    if (!o || typeof o !== 'object' || o.formaat !== FORMAAT) { res.fout = 'Dit is geen studiepakket.'; return res; }
    if (typeof o.versie !== 'number' || o.versie < 1) { res.fout = 'Studiepakket zonder geldige versie.'; return res; }
    if (o.versie > FORMAAT_VERSIE) { res.fout = 'Dit studiepakket komt van een nieuwere app-versie (formaat ' + o.versie + '). Werk deze app eerst bij via ⚙ → 🔄.'; return res; }
    var app = kort(o.bron && o.bron.app, L.app);
    if (!app) { res.fout = 'Het studiepakket zegt niet uit welke app het komt.'; return res; }
    if (!Array.isArray(o.items)) { res.fout = 'Het studiepakket bevat geen lijst met items.'; return res; }
    if (o.items.length > MAX_ITEMS) res.overgeslagen.push((o.items.length - MAX_ITEMS) + ' items boven het maximum van ' + MAX_ITEMS);
    o.items.slice(0, MAX_ITEMS).forEach(function (it) { var r = schoon(it); if (r.item) res.items.push(r.item); else res.overgeslagen.push(r.fout); });
    res.pakket = { formaat: FORMAAT, versie: o.versie, bron: { app: app, versie: kort(o.bron.versie, L.appVersie) }, gemaakt: geldigTijdstip(o.gemaakt) ? o.gemaakt : '', items: res.items };
    res.ok = true;
    return res;
  }

  function hash(s) { var h = 5381; for (var i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0; return h.toString(36); }
  function slug(s) { return String(s).toLowerCase().replace(/[^a-z0-9_-]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 40) || 'x'; }
  function sleutel(item, bronApp) { return item.soort + '-' + slug(bronApp) + '-' + slug(item.id) + '-' + hash(bronApp + '\u0001' + item.id); }
  function bestandsnaam(basis) { return (String(basis || 'studiepakket').replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80) || 'studiepakket') + '.studiepakket.json'; }

  /* ---------------- browser ---------------- */
  function el(tag, cls, tekst) { var n = document.createElement(tag); if (cls) n.className = cls; if (tekst !== undefined) n.textContent = tekst; return n; }

  // Inline: **vet**, `code`. Alles via textContent.
  function inline(ouder, s) {
    var re = /(\*\*[^*]+\*\*|`[^`]+`)/g, last = 0, m;
    while ((m = re.exec(s))) {
      if (m.index > last) ouder.appendChild(document.createTextNode(s.slice(last, m.index)));
      var t = m[0];
      ouder.appendChild(t[0] === '`' ? el('code', null, t.slice(1, -1)) : el('strong', null, t.slice(2, -2)));
      last = m.index + t.length;
    }
    if (last < s.length) ouder.appendChild(document.createTextNode(s.slice(last)));
  }
  function mdNaarDom(md) {
    var frag = document.createDocumentFragment();
    var regels = String(md || '').replace(/\r\n?/g, '\n').split('\n');
    var lijst = null, lijstSoort = '', alinea = [], code = null;
    function sluitAlinea() { if (alinea.length) { var p = el('p'); inline(p, alinea.join(' ')); frag.appendChild(p); alinea = []; } }
    function sluitLijst() { lijst = null; lijstSoort = ''; }
    regels.forEach(function (r) {
      if (code) { if (/^\s*```/.test(r)) { frag.appendChild(code); code = null; } else code.firstChild.textContent += (code.firstChild.textContent ? '\n' : '') + r; return; }
      if (/^\s*```/.test(r)) { sluitAlinea(); sluitLijst(); code = el('pre', 'spk-code'); code.appendChild(el('code', null, '')); return; }
      var h = /^(#{1,6})\s+(.*)$/.exec(r);
      if (h) { sluitAlinea(); sluitLijst(); var n = Math.min(6, h[1].length + 2); var he = el('h' + n, 'spk-h'); inline(he, h[2]); frag.appendChild(he); return; }
      var b = /^\s*(?:[-*+]|(\d+)[.)])\s+(.*)$/.exec(r);
      if (b) {
        sluitAlinea();
        var soort = b[1] ? 'ol' : 'ul';
        if (!lijst || lijstSoort !== soort) { lijst = el(soort); lijstSoort = soort; frag.appendChild(lijst); }
        var li = el('li'); inline(li, b[2]); lijst.appendChild(li); return;
      }
      if (!r.trim()) { sluitAlinea(); sluitLijst(); return; }
      sluitLijst(); alinea.push(r.trim());
    });
    if (code) frag.appendChild(code);
    sluitAlinea();
    return frag;
  }

  function datumNL(s, metJaar) {
    var d = /^\d{4}-\d{2}-\d{2}$/.test(s) ? new Date(s + 'T12:00:00') : new Date(s);
    if (isNaN(d)) return '';
    return d.toLocaleDateString('nl-BE', metJaar ? { day: 'numeric', month: 'short', year: 'numeric' } : { weekday: 'short', day: 'numeric', month: 'short' });
  }
  function fmtTijd(sec) { var m = Math.floor(sec / 60), s = sec % 60; return m + ':' + (s < 10 ? '0' : '') + s; }

  async function kopieer(tekst, ta) {
    try { if (navigator.clipboard && navigator.clipboard.writeText) { await navigator.clipboard.writeText(tekst); return true; } } catch (e) { }
    try { ta.hidden = false; ta.focus(); ta.select(); return document.execCommand && document.execCommand('copy'); } catch (e) { return false; }
  }

  // Exportpaneel. items: functie (mag async) die de items teruggeeft.
  // downloads: null/undefined = gewone browserdownload (bv. localhost); Promise/object = artifact-capability.
  function exportPaneel(o) {
    var box = el('div', 'spk spk-export');
    box.appendChild(el('b', 'spk-titel', o.titel || 'Delen met StudyBuddy'));
    if (o.uitleg) box.appendChild(el('p', 'spk-uitleg', o.uitleg));
    var info = el('p', 'spk-info', '');
    var rij = el('div', 'spk-rij');
    var bOpslaan = el('button', 'spk-knop spk-prim', '💾 Opslaan als bestand'); bOpslaan.type = 'button';
    var bKopie = el('button', 'spk-knop', '📋 Kopiëren'); bKopie.type = 'button';
    rij.append(bOpslaan, bKopie);
    var det = el('details', 'spk-det'); det.appendChild(el('summary', null, 'Tekst tonen'));
    var ta = el('textarea', 'spk-ta'); ta.readOnly = true; ta.rows = 6; ta.setAttribute('aria-label', 'Studiepakket als tekst'); det.appendChild(ta);
    var st = el('p', 'spk-status', ''); st.setAttribute('role', 'status');
    box.append(info, rij, det, st);
    var tekst = '', pakket = null, dl = null;
    function zet(m, fout) { st.textContent = m; st.classList.toggle('spk-fout', !!fout); }
    async function bouw() {
      try {
        var items = await o.items();
        pakket = maak(o.bron, items); tekst = naarTekst(pakket); ta.value = tekst;
        var nl = pakket.items.filter(function (i) { return i.soort === 'les'; }).length, nd = pakket.items.length - nl;
        info.textContent = pakket.items.length ? 'Klaar om te delen: ' + [nl ? nl + (nl === 1 ? ' les' : ' lessen') : '', nd ? nd + (nd === 1 ? ' deadline' : ' deadlines') : ''].filter(Boolean).join(' en ') + '.' : (o.leeg || 'Er is nog niets om te delen.');
        bOpslaan.disabled = bKopie.disabled = !pakket.items.length;
      } catch (e) { info.textContent = ''; zet(e.message || String(e), true); bOpslaan.disabled = bKopie.disabled = true; }
    }
    box.vernieuw = bouw;
    bOpslaan.onclick = async function () {
      if (!tekst) return;
      var naam = bestandsnaam(typeof o.bestandsnaam === 'function' ? o.bestandsnaam(pakket) : o.bestandsnaam);
      try {
        if (o.downloads !== undefined && o.downloads !== null) {
          dl = dl || await o.downloads;
          if (!dl) { zet('Opslaan kan hier niet. Gebruik 📋 Kopiëren en plak de tekst in StudyBuddy.', true); return; }
          await dl.save({ filename: naam, data: tekst });
        } else {
          var url = URL.createObjectURL(new Blob([tekst], { type: 'application/json' }));
          var a = el('a'); a.href = url; a.download = naam; document.body.appendChild(a); a.click(); a.remove();
          setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
        }
        zet('Opgeslagen als ' + naam + '. Open StudyBuddy → ⚙ → 📥 en kies dit bestand.');
      } catch (e) {
        var c = e && e.code;
        zet(c === 'declined' ? 'Niet opgeslagen.' : c === 'host_unavailable' ? 'Deze app kan hier geen bestanden opslaan. Gebruik 📋 Kopiëren.' : 'Opslaan lukte niet. Gebruik 📋 Kopiëren.', c !== 'declined');
      }
    };
    bKopie.onclick = async function () {
      if (!tekst) return;
      det.open = true;
      var ok = await kopieer(tekst, ta);
      zet(ok ? 'Gekopieerd. Plak het in StudyBuddy → ⚙ → 📥 → "Of plak de tekst".' : 'Kopiëren lukte niet automatisch. Selecteer de tekst hieronder en kopieer ze zelf.', !ok);
    };
    bouw();
    return box;
  }

  // Opslag: artifact-db (privé per persoon) of localStorage op dit toestel.
  function opslag(o) {
    var lsKey = 'studiepakket:' + (o.sleutel || 'app');
    var kol = null, klaar = null;
    function ls() { try { return JSON.parse(localStorage.getItem(lsKey) || '{}') || {}; } catch (e) { return {}; } }
    function lsZet(v) { try { localStorage.setItem(lsKey, JSON.stringify(v)); return true; } catch (e) { return false; } }
    function init() {
      if (klaar) return klaar;
      klaar = (async function () {
        try {
          var db = o.db ? await o.db : null, user = o.user ? await o.user : null;
          if (db && user) { var id = await user.id(); if (id) kol = db.collection('data/users/' + id + '/lists/studiepakket'); }
        } catch (e) { kol = null; }
      })();
      return klaar;
    }
    return {
      init: init,
      get plaats() { return kol ? 'db' : 'toestel'; },
      lijst: async function () {
        await init();
        if (kol) { var s = await kol.get(); return s.docs.map(function (d) { var v = d.data(); return v ? Object.assign({ _k: d.id }, v) : null; }).filter(Boolean); }
        var a = ls(); return Object.keys(a).map(function (k) { return Object.assign({ _k: k }, a[k]); });
      },
      bestaat: async function (k) {
        await init();
        if (kol) { var s = await kol.doc(k).get(); return !!s.exists; }
        return Object.prototype.hasOwnProperty.call(ls(), k);
      },
      zet: async function (k, v) {
        await init();
        if (kol) return kol.doc(k).set(v);
        var a = ls(); a[k] = v; if (!lsZet(a)) throw new Error('Geen ruimte meer op dit toestel.');
      },
      wis: async function (k) {
        await init();
        if (kol) return kol.doc(k).delete();
        var a = ls(); delete a[k]; lsZet(a);
      },
    };
  }

  function importPaneel(o) {
    var op = o.opslag;
    var box = el('div', 'spk spk-import');
    box.appendChild(el('b', 'spk-titel', o.titel || 'Lessen en deadlines uit je andere apps'));
    box.appendChild(el('p', 'spk-uitleg', o.uitleg || 'Maak in SneakPeak of in de Webshop Projectplanner een studiepakket en kies het hier.'));
    var rij = el('div', 'spk-rij');
    var lab = el('label', 'spk-knop spk-prim', '📂 Bestand kiezen');
    var inp = el('input'); inp.type = 'file'; inp.accept = '.json,application/json'; inp.className = 'spk-file'; inp.setAttribute('aria-label', 'Studiepakket kiezen');
    lab.appendChild(inp); rij.appendChild(lab);
    var det = el('details', 'spk-det'); det.appendChild(el('summary', null, 'Of plak de tekst'));
    var ta = el('textarea', 'spk-ta'); ta.rows = 5; ta.placeholder = 'Plak hier het studiepakket'; ta.setAttribute('aria-label', 'Studiepakket plakken');
    var bPlak = el('button', 'spk-knop', 'Importeren'); bPlak.type = 'button';
    det.append(ta, bPlak);
    var st = el('p', 'spk-status', ''); st.setAttribute('role', 'status');
    var lijstEl = el('div', 'spk-lijst');
    box.append(rij, det, st, lijstEl);
    function zet(m, fout) { st.textContent = m; st.classList.toggle('spk-fout', !!fout); }

    async function verwerk(tekst) {
      var r = lees(tekst);
      if (!r.ok) { zet(r.fout, true); return r; }
      var nieuw = 0, bij = 0, mis = 0;
      for (var i = 0; i < r.items.length; i++) {
        var it = r.items[i], k = sleutel(it, r.pakket.bron.app);
        try {
          var was = await op.bestaat(k);
          await op.zet(k, Object.assign({}, it, { bron: r.pakket.bron.app, bronVersie: r.pakket.bron.versie, geimporteerd: new Date().toISOString() }));
          if (was) bij++; else nieuw++;
        } catch (e) { mis++; }
      }
      var delen = [nieuw + ' nieuw', bij + ' bijgewerkt'];
      if (r.overgeslagen.length) delen.push(r.overgeslagen.length + ' overgeslagen (' + r.overgeslagen.slice(0, 3).join('; ') + ')');
      if (mis) delen.push(mis + ' niet bewaard');
      zet('Uit ' + r.pakket.bron.app + ': ' + delen.join(', ') + '.' + (op.plaats === 'toestel' ? ' Bewaard op dit toestel.' : ''), !!(mis || r.overgeslagen.length));
      await toon();
      return r;
    }
    box.verwerk = verwerk;
    inp.onchange = function () {
      var f = inp.files && inp.files[0]; if (!f) return;
      if (f.size > MAX_TEKST) { zet('Het bestand is te groot (max 2 MB).', true); inp.value = ''; return; }
      var rd = new FileReader();
      rd.onload = function () { verwerk(String(rd.result)); inp.value = ''; };
      rd.onerror = function () { zet('Het bestand kon niet gelezen worden.', true); };
      rd.readAsText(f);
    };
    bPlak.onclick = async function () { var r = await verwerk(ta.value); if (r && r.ok) ta.value = ''; };

    async function toon() {
      var alles;
      try { alles = await op.lijst(); } catch (e) { lijstEl.replaceChildren(el('p', 'spk-fout', 'Je bewaarde lessen konden niet geladen worden.')); return; }
      lijstEl.replaceChildren();
      var vandaag = new Date(); vandaag.setHours(0, 0, 0, 0);
      var dl = alles.filter(function (x) { return x.soort === 'deadline'; }).sort(function (a, b) { return a.datum < b.datum ? -1 : a.datum > b.datum ? 1 : 0; });
      var les = alles.filter(function (x) { return x.soort === 'les'; }).sort(function (a, b) { return (b.datum || '') < (a.datum || '') ? -1 : 1; });
      if (!dl.length && !les.length) { lijstEl.appendChild(el('p', 'spk-leeg', 'Nog niets geïmporteerd.')); return; }
      function wisKnop(x, naam) {
        var b = el('button', 'spk-knop spk-klein', '🗑'); b.type = 'button'; b.title = 'Verwijderen'; b.setAttribute('aria-label', 'Verwijder ' + naam);
        b.onclick = async function () {
          if (b.dataset.zeker !== '1') { b.dataset.zeker = '1'; b.textContent = 'Zeker?'; setTimeout(function () { b.dataset.zeker = ''; b.textContent = '🗑'; }, 4000); return; }
          try { await op.wis(x._k); zet('"' + naam + '" verwijderd.'); toon(); } catch (e) { zet('Verwijderen lukte niet.', true); }
        };
        return b;
      }
      if (dl.length) {
        var komend = dl.filter(function (x) { return new Date(x.datum + 'T23:59:59') >= vandaag; });
        var voorbij = dl.filter(function (x) { return new Date(x.datum + 'T23:59:59') < vandaag; });
        lijstEl.appendChild(el('b', 'spk-kop', '📅 Deadlines'));
        function dlRij(x) {
          var li = el('li', 'spk-dl' + (x.verplicht ? ' spk-must' : ''));
          var dagen = Math.round((new Date(x.datum + 'T00:00:00') - vandaag) / 86400000);
          li.appendChild(el('span', 'spk-d', datumNL(x.datum)));
          var t = el('span', 'spk-t');
          if (x.link && /^https:\/\//.test(x.link)) { var a = el('a', null, x.titel); a.href = x.link; a.target = '_blank'; a.rel = 'noopener'; t.appendChild(a); } else t.appendChild(document.createTextNode(x.titel));
          if (x.label) t.appendChild(el('span', 'spk-pill', x.label));
          if (dagen >= 0) t.appendChild(el('span', 'spk-dagen', dagen === 0 ? 'vandaag' : dagen === 1 ? 'morgen' : 'nog ' + dagen + ' dagen'));
          li.append(t, wisKnop(x, x.titel));
          return li;
        }
        var ul = el('ul', 'spk-dls'); komend.forEach(function (x) { ul.appendChild(dlRij(x)); }); lijstEl.appendChild(ul);
        if (!komend.length) lijstEl.appendChild(el('p', 'spk-leeg', 'Geen komende deadlines.'));
        if (voorbij.length) { var dv = el('details', 'spk-det'); dv.appendChild(el('summary', null, 'Voorbij (' + voorbij.length + ')')); var u2 = el('ul', 'spk-dls spk-voorbij'); voorbij.forEach(function (x) { u2.appendChild(dlRij(x)); }); dv.appendChild(u2); lijstEl.appendChild(dv); }
      }
      if (les.length) {
        lijstEl.appendChild(el('b', 'spk-kop', '🎙 Lessen (' + les.length + ')'));
        les.forEach(function (x) {
          var d = el('details', 'spk-les');
          var s = el('summary'); s.appendChild(el('span', 'spk-t', x.titel));
          var sub = [x.vak, x.datum ? datumNL(x.datum, true) : ''].filter(Boolean).join(' · ');
          if (sub) s.appendChild(el('span', 'spk-sub', sub));
          d.appendChild(s);
          var body = el('div', 'spk-body');
          if (x.samenvatting) { var md = el('div', 'spk-md'); md.appendChild(mdNaarDom(x.samenvatting)); body.appendChild(md); }
          else body.appendChild(el('p', 'spk-leeg', 'Deze les heeft nog geen samenvatting. Maak ze in SneakPeak en deel de les opnieuw.'));
          if (x.markeringen && x.markeringen.length) {
            body.appendChild(el('b', 'spk-kop2', '📍 Markeringen'));
            var mu = el('ul'); x.markeringen.forEach(function (m) { mu.appendChild(el('li', null, fmtTijd(m.tijd) + (m.tekst ? ' · ' + m.tekst : ''))); }); body.appendChild(mu);
          }
          if (x.notities) { body.appendChild(el('b', 'spk-kop2', '🗒 Notities')); body.appendChild(el('p', 'spk-pre', x.notities)); }
          var voet = el('div', 'spk-rij'); voet.appendChild(el('span', 'spk-sub', 'Uit ' + (x.bron || '?'))); voet.appendChild(wisKnop(x, x.titel)); body.appendChild(voet);
          d.appendChild(body); lijstEl.appendChild(d);
        });
      }
    }
    box.toon = toon;
    toon();
    return box;
  }

  root.StudioPakket = { version: VERSIE, FORMAAT: FORMAAT, FORMAAT_VERSIE: FORMAAT_VERSIE, maak: maak, naarTekst: naarTekst, lees: lees, sleutel: sleutel, bestandsnaam: bestandsnaam, mdNaarDom: mdNaarDom, exportPaneel: exportPaneel, importPaneel: importPaneel, opslag: opslag };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.StudioPakket;
})(typeof window !== 'undefined' ? window : globalThis);
