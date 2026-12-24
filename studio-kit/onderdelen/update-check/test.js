// Gedragstest versie en updates: node test.js (Playwright vereist)
const { chromium } = require('playwright'); const path = require('path');
const URL = 'file://' + path.join(__dirname, 'demo.html');
(async () => {
  const b = await chromium.launch(); const res = []; let errs = [];
  const chk = (n, c) => res.push((c ? 'OK   ' : 'FOUT ') + n);
  async function nieuw(qs, voor) {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 } }); const p = await ctx.newPage();
    p.on('pageerror', (e) => errs.push(e.message));
    if (voor) { await p.goto(URL + '?v=0'); await p.evaluate(voor); }
    await p.goto(URL + qs); await p.waitForTimeout(150); return { p, ctx };
  }
  const balk = (p) => p.locator('.sup-balk').isVisible().catch(() => false);
  const balkTxt = (p) => p.locator('.sup-balk-t').textContent().catch(() => '');

  // 1. eerste keer, zonder db
  let { p, ctx } = await nieuw('?v=1.1.0&db=geen');
  chk('eerste start: geen melding', !(await balk(p)));
  await p.click('.sgm-gear'); await p.click('[aria-label="Versie en updates"]');
  chk('paneel toont versie', (await p.locator('.sup-paneel').textContent()).includes('Demo versie 1.1.0 · 8 dec 2026'));
  chk('paneel: Bijwerken-knop', await p.locator('.sup-paneel .sup-knop').isVisible());
  chk('geen horizontale overloop op 390 px', await p.evaluate(() => document.documentElement.scrollWidth <= 390));
  await ctx.close();

  // 2. net bijgewerkt (toestel had 1.0.0)
  ({ p, ctx } = await nieuw('?v=1.1.0&db=geen', () => localStorage.setItem('studio-update:demo:laatst', '1.0.0')));
  chk('na update: "Bijgewerkt naar 1.1.0"', (await balk(p)) && (await balkTxt(p)).includes('Bijgewerkt naar 1.1.0'));
  await p.click('.sup-balk .sup-knop'); await p.waitForTimeout(50);
  chk('"Wat is nieuw" opent paneel met lijst open', await p.locator('.sup-nieuw[open] li').first().isVisible());
  await p.reload(); await p.waitForTimeout(100);
  chk('melding komt maar één keer', !(await balk(p)));
  await ctx.close();

  // 3. ander toestel draaide al 1.2.0 -> nieuw; bijwerken -> herladen; nog steeds 1.1.0 -> ouder online
  ({ p, ctx } = await nieuw('?v=1.1.0&db=1.2.0'));
  chk('db hoger: "Nieuwe versie 1.2.0 beschikbaar"', (await balkTxt(p)).includes('Nieuwe versie 1.2.0 beschikbaar'));
  chk('db hoger: niet overschreven', (await p.evaluate(() => window.nepDbSchrijf.length)) === 0);
  await p.click('.sup-balk .sup-knop'); await p.waitForLoadState('load'); await p.waitForTimeout(150);
  chk('Bijwerken herlaadt de app', (await p.evaluate(() => window.herladen)) === 1);
  chk('na herladen nog oud: waarschuwing "ouder"', (await balkTxt(p)).includes('ouder dan 1.2.0') && !(await p.locator('.sup-balk .sup-knop').isVisible()));
  await p.click('.sup-x'); chk('✕ sluit de melding', !(await balk(p)));
  await ctx.close();

  // 4. deze versie is de nieuwste -> vastleggen in db
  ({ p, ctx } = await nieuw('?v=1.3.0&db=1.2.0'));
  chk('nieuwste versie: geen melding', !(await balk(p)));
  chk('nieuwste versie: in db vastgelegd', (await p.evaluate(() => window.nepDbSchrijf.map((d) => d.hoogste).join())) === '1.3.0');
  // 5. terwijl de app openstaat, opent een ander toestel 1.4.0
  await p.evaluate(() => window.nepDbZet({ hoogste: '1.4.0' })); await p.waitForTimeout(50);
  chk('live: melding als een ander toestel 1.4.0 opent', (await balkTxt(p)).includes('Nieuwe versie 1.4.0'));
  // 6. db met rommel
  await p.evaluate(() => window.nepDbZet({ hoogste: '<img src=x onerror=alert(1)>' })); await p.waitForTimeout(50);
  chk('ongeldige db-waarde genegeerd', !(await p.locator('.sup-balk img').count()));
  await ctx.close();

  // 7. losse functies
  ({ p, ctx } = await nieuw('?v=1.0.0&db=geen'));
  chk('vergelijk 1.10.0 > 1.9.3', await p.evaluate(() => StudioUpdate.vergelijk('1.10.0', '1.9.3') === 1 && StudioUpdate.vergelijk('1.0', '1.0.0') === 0 && StudioUpdate.vergelijk('1.0.6', '1.0.7') === -1));
  chk('ongeldige versie geeft fout', await p.evaluate(() => { try { StudioUpdate.create({ versie: 'x' }); return false; } catch (e) { return true; } }));
  chk('zonder localStorage geen crash', await p.evaluate(() => { const o = Object.getOwnPropertyDescriptor(window, 'localStorage'); Object.defineProperty(window, 'localStorage', { get() { throw new Error('geblokkeerd'); }, configurable: true }); try { StudioUpdate.create({ versie: '2.0.0', sleutel: 'x' }); return true; } catch (e) { return false; } finally { Object.defineProperty(window, 'localStorage', o); } }));
  await ctx.close();

  chk('geen scriptfouten', errs.length === 0); if (errs.length) console.log(errs);
  console.log(res.join('\n')); await b.close(); process.exit(res.some((x) => x.startsWith('FOUT')) ? 1 : 0);
})();
