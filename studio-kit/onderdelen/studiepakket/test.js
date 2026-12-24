// Test studiepakket: `node test.js` (kern in Node + panelen in Chromium via Playwright).
'use strict';
const assert = require('node:assert/strict');
const path = require('path');
const SP = require('./studiepakket.js');
const res = []; const ok = (n, c, x) => { res.push((c ? 'OK   ' : 'FOUT ') + n + (x !== undefined && !c ? '  ' + JSON.stringify(x) : '')); };

// ---- kern ----
const les = { soort: 'les', id: 'a', titel: 'Les 1', vak: 'C#', datum: '2026-12-08T10:00:00Z', samenvatting: '# x', markeringen: [{ tijd: 12.6, tekst: 'hier' }, null, { tijd: -5 }] };
const dl = { soort: 'deadline', id: 'd', titel: 'Indienen', datum: '2026-12-20', link: 'javascript:alert(1)', verplicht: true };
const p = SP.maak({ app: 'SneakPeak', versie: '1.5.0' }, [les, dl]);
ok('maak: formaat en versie', p.formaat === 'studio-studiepakket' && p.versie === 1);
ok('maak: markeringen opgeschoond', JSON.stringify(p.items[0].markeringen) === JSON.stringify([{ tijd: 13, tekst: 'hier' }, { tijd: 0, tekst: '' }]), p.items[0].markeringen);
ok('maak: niet-https link weg', !('link' in p.items[1]));
let r = SP.lees(SP.naarTekst(p));
ok('lees: rondreis', r.ok && r.items.length === 2 && r.items[0].titel === 'Les 1');
ok('lees: BOM toegestaan', SP.lees('﻿' + SP.naarTekst(p)).ok);
ok('lees: leeg', !SP.lees('').ok && /leeg/.test(SP.lees('  ').fout));
ok('lees: geen JSON', /geen geldige JSON/.test(SP.lees('{x').fout));
ok('lees: ander formaat', /geen studiepakket/.test(SP.lees('{"formaat":"iets"}').fout));
ok('lees: nieuwere versie', /nieuwere app-versie/.test(SP.lees(JSON.stringify({ formaat: 'studio-studiepakket', versie: 2, bron: { app: 'X' }, items: [] })).fout));
ok('lees: zonder bron', /uit welke app/.test(SP.lees(JSON.stringify({ formaat: 'studio-studiepakket', versie: 1, items: [] })).fout));
ok('lees: te groot', /te groot/.test(SP.lees(' '.repeat(2000001)).fout));
r = SP.lees(JSON.stringify({ formaat: 'studio-studiepakket', versie: 1, bron: { app: 'X' }, items: [
  { soort: 'deadline', id: '1', titel: 'ok', datum: '2026-02-28' },
  { soort: 'deadline', id: '2', titel: 'fout', datum: '2026-02-30' },
  { soort: 'les', id: '', titel: 'geen id' },
  { soort: 'virus', id: '3', titel: 'x' },
  { soort: 'les', id: '4', titel: 'lang', samenvatting: 'x'.repeat(60001) },
  { soort: 'les', id: '5', titel: 'raar', samenvatting: { a: 1 } },
  'tekst', [1],
] }));
ok('lees: geldig gehouden, ongeldig overgeslagen', r.ok && r.items.length === 1 && r.overgeslagen.length === 7, r.overgeslagen);
ok('lees: extra velden vallen weg', !('evil' in (SP.lees(JSON.stringify({ formaat: 'studio-studiepakket', versie: 1, bron: { app: 'X' }, items: [{ soort: 'les', id: '1', titel: 't', evil: '<script>' }] })).items[0])));
ok('lees: max 500 items', SP.lees(JSON.stringify({ formaat: 'studio-studiepakket', versie: 1, bron: { app: 'X' }, items: Array.from({ length: 501 }, (_, i) => ({ soort: 'deadline', id: 'i' + i, titel: 't', datum: '2026-01-01' })) })).items.length === 500);
ok('maak: weigert ongeldig item', (() => { try { SP.maak({ app: 'X' }, [{ soort: 'deadline', id: 'x', titel: 't', datum: 'morgen' }]); return false; } catch (e) { return /ongeldige/.test(e.message); } })());
ok('maak: weigert zonder app', (() => { try { SP.maak({}, []); return false; } catch (e) { return true; } })());
const k1 = SP.sleutel({ soort: 'les', id: 'a/b' }, 'SneakPeak'), k2 = SP.sleutel({ soort: 'les', id: 'a_b' }, 'SneakPeak');
ok('sleutel: veilig en uniek', /^[a-z0-9_-]+$/.test(k1) && k1 !== k2, [k1, k2]);
ok('sleutel: stabiel', k1 === SP.sleutel({ soort: 'les', id: 'a/b' }, 'SneakPeak'));
ok('bestandsnaam: veilig', SP.bestandsnaam('Les: C#/H1?') === 'Les C# H1.studiepakket.json' && SP.bestandsnaam('') === 'studiepakket.studiepakket.json', SP.bestandsnaam('Les: C#/H1?'));

// ---- browser ----
(async () => {
  const { chromium } = require('playwright');
  const b = await chromium.launch(); const errs = [];
  for (const vp of [{ width: 360, height: 760 }, { width: 1280, height: 900 }]) {
    const ctx = await b.newContext({ viewport: vp, acceptDownloads: true }); const pg = await ctx.newPage();
    pg.on('pageerror', e => errs.push(e.message));
    await pg.goto('file://' + path.join(__dirname, 'demo.html'));
    await pg.waitForTimeout(200);
    ok(`${vp.width}px: export telt items`, /1 les en 2 deadlines/.test(await pg.locator('#exp .spk-info').textContent()));
    const [dlEv] = await Promise.all([pg.waitForEvent('download'), pg.click('#exp >> text=Opslaan als bestand')]);
    const fp = await dlEv.path(); const tekst = require('fs').readFileSync(fp, 'utf8');
    ok(`${vp.width}px: download heet demo.studiepakket.json`, dlEv.suggestedFilename() === 'demo.studiepakket.json', dlEv.suggestedFilename());
    ok(`${vp.width}px: download is geldig pakket`, SP.lees(tekst).items.length === 3);
    await pg.setInputFiles('#imp .spk-file', fp); await pg.waitForTimeout(300);
    ok(`${vp.width}px: import meldt 3 nieuw`, /3 nieuw, 0 bijgewerkt/.test(await pg.locator('#imp .spk-status').textContent()), await pg.locator('#imp .spk-status').textContent());
    await pg.setInputFiles('#imp .spk-file', fp); await pg.waitForTimeout(300);
    ok(`${vp.width}px: tweede keer = bijgewerkt`, /0 nieuw, 3 bijgewerkt/.test(await pg.locator('#imp .spk-status').textContent()));
    ok(`${vp.width}px: deadlines getoond (1 komend of voorbij)`, await pg.locator('#imp .spk-dl').count() === 2);
    await pg.click('#imp .spk-les summary');
    ok(`${vp.width}px: samenvatting opgemaakt`, await pg.locator('#imp .spk-md strong').first().textContent() === 'Flexbox' && await pg.locator('#imp .spk-code').count() === 1);
    ok(`${vp.width}px: geen HTML-injectie`, await pg.evaluate(() => !window.__xss && !document.querySelector('#imp img')));
    ok(`${vp.width}px: markering 12:34`, /12:34 · examenvraag!/.test(await pg.locator('#imp .spk-body').textContent()));
    ok(`${vp.width}px: geen zijwaarts scrollen`, await pg.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth));
    if (vp.width === 360) await pg.screenshot({ path: '/tmp/spk/demo-360.png', fullPage: true });
    // plakken: fout + goed
    await pg.click('#imp >> text=Of plak de tekst'); await pg.fill('#imp .spk-ta', 'onzin'); await pg.click('#imp >> text=Importeren');
    ok(`${vp.width}px: plakken onzin = foutmelding`, /geen geldige JSON/.test(await pg.locator('#imp .spk-status').textContent()));
    // verwijderen met bevestiging
    const n0 = await pg.locator('#imp .spk-les').count();
    await pg.locator('#imp .spk-les [aria-label^="Verwijder"]').click(); await pg.locator('#imp .spk-les [aria-label^="Verwijder"]').click(); await pg.waitForTimeout(200);
    ok(`${vp.width}px: les verwijderd na "Zeker?"`, n0 === 1 && await pg.locator('#imp .spk-les').count() === 0);
    // nep artifact-db
    await ctx.close();
  }
  // db-opslag (nep) + downloads-capability (nep)
  const ctx = await b.newContext(); const pg = await ctx.newPage(); pg.on('pageerror', e => errs.push(e.message));
  await pg.goto('file://' + path.join(__dirname, 'demo.html'));
  const uit = await pg.evaluate(async () => {
    const store = {}; const paden = [];
    const kol = (p) => ({ get: async () => ({ docs: Object.keys(store).filter(k => k.startsWith(p + '/')).map(k => ({ id: k.slice(p.length + 1), data: () => store[k] })) }),
      doc: (id) => ({ get: async () => ({ exists: !!store[p + '/' + id] }), set: async (v) => { paden.push(p + '/' + id); store[p + '/' + id] = v; }, delete: async () => { delete store[p + '/' + id]; } }) });
    const db = { collection: kol }, user = { id: async () => 'u1' };
    const pnl = StudioPakket.importPaneel({ opslag: StudioPakket.opslag({ db: Promise.resolve(db), user: Promise.resolve(user), sleutel: 't' }) });
    document.body.appendChild(pnl);
    const t = StudioPakket.naarTekst(StudioPakket.maak({ app: 'Webshop Projectplanner' }, [{ soort: 'deadline', id: 'x', titel: 'T', datum: '2030-01-01' }]));
    await pnl.verwerk(t);
    let opgeslagen = null;
    const exp = StudioPakket.exportPaneel({ bron: { app: 'X' }, items: async () => [{ soort: 'deadline', id: 'x', titel: 'T', datum: '2030-01-01' }], bestandsnaam: 'x', downloads: Promise.resolve({ save: async (o) => { opgeslagen = o; return { status: 'saved' }; } }) });
    document.body.appendChild(exp); await new Promise(r => setTimeout(r, 50));
    exp.querySelector('.spk-prim').click(); await new Promise(r => setTimeout(r, 50));
    const geweigerd = StudioPakket.exportPaneel({ bron: { app: 'X' }, items: () => [{ soort: 'deadline', id: 'x', titel: 'T', datum: '2030-01-01' }], downloads: Promise.resolve({ save: async () => { throw { code: 'declined' }; } }) });
    document.body.appendChild(geweigerd); await new Promise(r => setTimeout(r, 50)); geweigerd.querySelector('.spk-prim').click(); await new Promise(r => setTimeout(r, 50));
    const leeg = StudioPakket.exportPaneel({ bron: { app: 'X' }, items: () => [], leeg: 'Nog geen lessen met samenvatting.' });
    document.body.appendChild(leeg); await new Promise(r => setTimeout(r, 50));
    return { paden, toont: pnl.querySelectorAll('.spk-dl').length, opgeslagen: opgeslagen && opgeslagen.filename, geweigerd: geweigerd.querySelector('.spk-status').textContent, leeg: leeg.querySelector('.spk-info').textContent, leegKnop: leeg.querySelector('.spk-prim').disabled };
  });
  ok('db: privé pad data/users/u1/lists/studiepakket', uit.paden.length === 1 && uit.paden[0].startsWith('data/users/u1/lists/studiepakket/'), uit.paden);
  ok('db: getoond na import', uit.toont === 1);
  ok('downloads-capability: save met .studiepakket.json', uit.opgeslagen === 'x.studiepakket.json', uit.opgeslagen);
  ok('downloads geweigerd: rustige melding', uit.geweigerd === 'Niet opgeslagen.', uit.geweigerd);
  ok('leeg: uitleg en knop uit', uit.leeg === 'Nog geen lessen met samenvatting.' && uit.leegKnop);
  ok('geen JS-fouten', errs.length === 0, errs);
  await b.close();
  console.log(res.join('\n'));
  const f = res.filter(x => x.startsWith('FOUT')).length;
  console.log(`\n${res.length - f}/${res.length} geslaagd`);
  process.exit(f ? 1 : 0);
})();
