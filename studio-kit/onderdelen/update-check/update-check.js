/*
 * Studio-onderdeel: versie en updates (update-check) · v1.0.0
 * Voor apps die als Claude-artifact draaien. Hoort in het ⚙-menu (gear-menu) als icoontje 🔄.
 *
 * Wat het doet:
 *  1. Toont de versie die nu draait, de datum en "wat is nieuw".
 *  2. Knop "Bijwerken": laadt de app opnieuw, zodat dit toestel de nieuwste gepubliceerde versie krijgt.
 *  3. Na een update: korte melding "Bijgewerkt naar x.y.z" (onthouden per toestel in localStorage).
 *  4. Met de artifact-db (optioneel): onthoudt de hoogste versie die op een van je toestellen draaide
 *     (document `studio/versie`). Draait dit toestel een oudere versie, dan verschijnt bovenaan
 *     "Nieuwe versie beschikbaar · Bijwerken". Blijft dat zo na bijwerken, dan staat er online een
 *     oudere versie dan eerder (bv. overschreven vanuit een ander project) en zegt de melding dat.
 *
 * Gebruik:
 *   const upd = StudioUpdate.create({
 *     app: 'Webshop Projectplanner', versie: '1.1.0', datum: '2026-12-08',
 *     nieuw: ['Versie en updates in het tandwiel.'],
 *     db: claude.use('db'),            // optioneel: Promise of db-object; null = alleen dit toestel
 *     sleutel: 'webshop-planner',      // prefix voor localStorage
 *   });
 *   // in het tandwiel: { id: 'update', icon: '🔄', label: 'Versie en updates', build: upd.paneel }
 *   // optioneel: upd.opMelding = () => menu.open('update');  (klik op "wat is nieuw" in de melding)
 *
 * Geen afhankelijkheden. Alle tekst via textContent.
 */
(function (root) {
  'use strict';
  const VERSIE = '1.0.0';

  // "1.10.0" > "1.9.3"; niet-numerieke delen tellen als 0
  function vergelijk(a, b) {
    const pa = String(a || '0').split('.').map((x) => parseInt(x, 10) || 0);
    const pb = String(b || '0').split('.').map((x) => parseInt(x, 10) || 0);
    for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
      const d = (pa[i] || 0) - (pb[i] || 0);
      if (d) return d > 0 ? 1 : -1;
    }
    return 0;
  }
  function geldig(v) { return typeof v === 'string' && /^\d+(\.\d+){0,3}$/.test(v); }
  function el(tag, cls, txt) { const n = document.createElement(tag); if (cls) n.className = cls; if (txt != null) n.textContent = txt; return n; }
  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) { } }
  function ssGet(k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } }
  function ssSet(k, v) { try { if (v == null) sessionStorage.removeItem(k); else sessionStorage.setItem(k, v); } catch (e) { } }
  function datumNL(iso) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || ''); if (!m) return iso || '';
    const maanden = ['jan', 'feb', 'mrt', 'apr', 'mei', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dec'];
    return (+m[3]) + ' ' + maanden[+m[2] - 1] + ' ' + m[1];
  }

  function create(opts) {
    const o = opts || {};
    const versie = o.versie;
    if (!geldig(versie)) throw new Error('StudioUpdate: ongeldige versie ' + versie);
    const pre = 'studio-update:' + (o.sleutel || o.app || 'app') + ':';
    const herlaad = o.herlaad || function () { location.reload(); };
    const pad = o.dbPad || 'studio/versie';
    const st = { hoogste: null, bron: 'toestel', status: 'ok', vorige: null, doc: null };
    const luisteraars = [];
    let paneelEl = null, balk = null;

    // ---- 1. per toestel: vorige versie onthouden ----
    const vorige = lsGet(pre + 'laatst');
    if (geldig(vorige)) {
      const c = vergelijk(versie, vorige);
      if (c > 0) st.vorige = vorige;           // net bijgewerkt
      if (c < 0) { st.hoogste = vorige; }      // dit toestel had al een nieuwere versie
    }
    const hoogsteLokaal = lsGet(pre + 'hoogste');
    if (geldig(hoogsteLokaal) && vergelijk(hoogsteLokaal, st.hoogste || versie) > 0) st.hoogste = hoogsteLokaal;
    if (vergelijk(versie, hoogsteLokaal || '0') > 0) lsSet(pre + 'hoogste', versie);
    lsSet(pre + 'laatst', versie);

    function bepaalStatus() {
      if (!st.hoogste || vergelijk(st.hoogste, versie) <= 0) {
        st.status = 'ok';
        const pg = ssGet(pre + 'poging');
        if (pg && vergelijk(versie, pg) >= 0) ssSet(pre + 'poging', null); // de gevraagde versie draait nu
      } else {
        // er draaide al een nieuwere versie. Al eens herladen voor precies die versie? Dan staat online iets ouders.
        st.status = ssGet(pre + 'poging') === st.hoogste ? 'ouder-online' : 'nieuw';
      }
      render();
      luisteraars.forEach((f) => { try { f(st.status, st.hoogste); } catch (e) { } });
    }

    function bijwerken() {
      if (st.status === 'nieuw' && st.hoogste) ssSet(pre + 'poging', st.hoogste);
      herlaad();
    }

    // ---- 2. db: hoogste versie over al je toestellen ----
    async function koppelDb(dbOfPromise) {
      let db = null;
      try { db = await dbOfPromise; } catch (e) { db = null; }
      if (!db || typeof db.doc !== 'function') return;
      try {
        st.doc = db.doc(pad);
        const verwerk = (d) => {
          const h = d && geldig(d.hoogste) ? d.hoogste : null;
          st.bron = 'toestellen';
          if (h && vergelijk(h, st.hoogste || versie) > 0) st.hoogste = h;
          if (!h || vergelijk(versie, h) > 0) {
            // deze versie is de nieuwste die we kennen: vastleggen (één schrijfactie, alleen bij verschil)
            st.doc.set({ hoogste: versie, app: o.app || '', datum: o.datum || '', gezien: Date.now() }).catch(() => { });
          }
          bepaalStatus();
        };
        const snap = await st.doc.get();
        verwerk(snap && snap.exists ? snap.data() : null);
        if (typeof st.doc.onSnapshot === 'function') {
          st.doc.onSnapshot((s) => { if (s && s.exists) verwerk(s.data()); }, () => { });
        }
      } catch (e) { /* geen db-toegang: werkt verder per toestel */ }
    }

    // ---- 3. weergave ----
    function maakBalk() {
      balk = el('div', 'sup-balk'); balk.setAttribute('role', 'status'); balk.hidden = true;
      const t = el('span', 'sup-balk-t'); const k = el('button', 'sup-knop sup-knop-hoofd', 'Bijwerken');
      k.type = 'button';
      const x = el('button', 'sup-x', '✕'); x.type = 'button'; x.setAttribute('aria-label', 'Melding sluiten');
      x.addEventListener('click', () => { balk.hidden = true; balk.dataset.dicht = st.status + st.hoogste; });
      balk.append(t, k, x);
      (o.balkIn || document.body).prepend(balk);
    }
    function toonBalk(tekst, knop) {
      if (!balk) maakBalk();
      if (balk.dataset.dicht === st.status + st.hoogste) return;
      balk.querySelector('.sup-balk-t').textContent = tekst;
      const k = balk.querySelector('.sup-knop-hoofd');
      k.hidden = !knop; k.textContent = knop || '';
      k.onclick = knop === 'Wat is nieuw' ? () => { balk.hidden = true; if (o.opMelding) o.opMelding(); } : bijwerken;
      balk.classList.toggle('sup-let-op', st.status === 'ouder-online');
      balk.hidden = false;
    }
    function render() {
      if (st.status === 'nieuw') toonBalk('Nieuwe versie ' + st.hoogste + ' beschikbaar (je hebt ' + versie + ').', 'Bijwerken');
      else if (st.status === 'ouder-online') toonBalk('Let op: online staat ' + versie + ', ouder dan ' + st.hoogste + ' die eerder al draaide. Meld dit aan Claude.', null);
      else if (st.vorige) toonBalk('Bijgewerkt naar ' + versie + '.', o.nieuw && o.nieuw.length ? 'Wat is nieuw' : null);
      else if (balk) balk.hidden = true;
      if (paneelEl) vulPaneel();
    }
    // Optioneel (o.installeer): knop "Download als app" via de desktop-capability van Claude.
    async function installRij(p) {
      const rij = el('div', 'sup-install'); p.append(rij);
      let d = null, st0 = 'unavailable';
      try { d = root.claude && root.claude.use ? await root.claude.use('desktop') : null; st0 = d && d.install ? await d.install.state() : 'unavailable'; } catch (e) { st0 = 'unavailable'; }
      if (d && d.fs) return; // draait al als app met volledige toegang
      const toon = (s) => {
        rij.textContent = '';
        if (s === 'installed' && d.install.open) {
          const k = el('button', 'sup-knop', '💻 Open de app'); k.type = 'button';
          k.addEventListener('click', () => d.install.open().then((r) => { if (r !== 'opened' && r !== 'cancelled') toon(r); }, () => { }));
          rij.append(k);
        } else if (s === 'installed') {
          rij.append(el('p', 'sup-dim sup-klein', '💻 Geïnstalleerd als app op deze computer.'));
        } else if (s === 'available') {
          const k = el('button', 'sup-knop', '💻 Download als app'); k.type = 'button';
          k.addEventListener('click', () => d.install.request().then(toon, () => toon('failed')));
          rij.append(k, el('p', 'sup-dim sup-klein', 'Installeert ' + (o.app || 'deze app') + ' als app op je computer, met een eigen venster en icoon.'));
        } else if (s === 'cancelled') { toon('available'); }
        else {
          rij.append(el('p', 'sup-dim sup-klein', '💻 Als app installeren kan vanuit de Claude-desktopapp (Windows of Mac): open ' + (o.app || 'de app') + ' daar en kies hier "Download als app".' + (s === 'failed' ? ' Installeren mislukte, probeer opnieuw.' : '')));
        }
      };
      toon(st0);
    }
    function vulPaneel() {
      const p = paneelEl; p.textContent = '';
      const kop = el('div', 'sup-kop');
      kop.append(el('b', null, (o.app ? o.app + ' ' : '') + 'versie ' + versie), el('span', 'sup-dim', o.datum ? ' · ' + datumNL(o.datum) : ''));
      const stat = el('p', 'sup-status');
      if (st.status === 'nieuw') stat.textContent = 'Er is een nieuwere versie: ' + st.hoogste + '.';
      else if (st.status === 'ouder-online') stat.textContent = 'Online staat een oudere versie dan ' + st.hoogste + '. Bijwerken helpt niet; meld het aan Claude.';
      else stat.textContent = st.bron === 'toestellen' ? 'Dit is de nieuwste versie die op je toestellen draaide.' : 'Nieuwste versie die dit toestel kent.';
      stat.classList.toggle('sup-let-op', st.status !== 'ok');
      const knop = el('button', 'sup-knop', st.status === 'nieuw' ? 'Bijwerken naar ' + st.hoogste : 'Bijwerken');
      knop.type = 'button'; knop.addEventListener('click', bijwerken);
      const uitleg = el('p', 'sup-dim sup-klein', 'Bijwerken laadt de app opnieuw met de nieuwste gepubliceerde versie. Je gegevens blijven bewaard.');
      p.append(kop, stat, knop, uitleg);
      if (o.installeer) installRij(p);
      if (o.nieuw && o.nieuw.length) {
        const d = el('details', 'sup-nieuw'); if (st.vorige) d.open = true;
        d.append(el('summary', null, 'Wat is nieuw in ' + versie));
        const ul = el('ul'); o.nieuw.forEach((r) => ul.append(el('li', null, r))); d.append(ul); p.append(d);
      }
    }
    function paneel() { paneelEl = el('div', 'sup-paneel'); vulPaneel(); return paneelEl; }

    const api = {
      paneel, bijwerken,
      get status() { return st.status; },
      get hoogste() { return st.hoogste || versie; },
      versie,
      opStatus(f) { luisteraars.push(f); },
    };
    Object.defineProperty(api, 'opMelding', { set(f) { o.opMelding = f; }, get() { return o.opMelding; } });
    if (typeof document !== 'undefined') {
      const start = () => { bepaalStatus(); if (o.db) koppelDb(o.db); };
      if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
    }
    return api;
  }
  root.StudioUpdate = { create, vergelijk, version: VERSIE };
})(typeof window !== 'undefined' ? window : globalThis);
