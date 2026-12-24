// Gedragstest tandwiel-menu: node test.js (Playwright vereist)
const { chromium } = require('playwright'); const path = require('path');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.goto('file://' + path.join(__dirname, 'demo.html'));
  const v = (s) => p.locator(s).isVisible(); const ok = []; const chk = (n, c) => ok.push((c ? 'OK   ' : 'FOUT ') + n);
  chk('start: alleen tandwiel', !(await v('.sgm-bar')) && await v('.sgm-gear'));
  await p.click('.sgm-gear'); chk('tandwiel toont icoontjes', await v('[aria-label="Timer"]') && await v('[aria-label="Achtergrondgeluid"]'));
  await p.click('[aria-label="Timer"]'); chk('timer-paneel open', await v('.sgm-panel[data-id="timer"]'));
  await p.click('[aria-label="Achtergrondgeluid"]'); chk('één paneel tegelijk', await v('.sgm-panel[data-id="sound"]') && !(await v('.sgm-panel[data-id="timer"]')));
  await p.click('[aria-label="Achtergrondgeluid"]'); chk('nogmaals tikken sluit paneel', !(await v('.sgm-panel[data-id="sound"]')));
  await p.click('[aria-label="Timer"]'); await p.keyboard.press('Escape'); chk('Escape sluit alles', !(await v('.sgm-bar')) && !(await v('.sgm-panel[data-id="timer"]')));
  await p.click('.sgm-gear'); await p.click('.sgm-gear'); chk('tandwiel opnieuw sluit', !(await v('.sgm-bar')));
  chk('geen scriptfouten', errs.length === 0);
  console.log(ok.join('\n')); await b.close(); process.exit(ok.some((x) => x.startsWith('FOUT')) ? 1 : 0);
})();
