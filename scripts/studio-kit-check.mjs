#!/usr/bin/env node
// Controleert of een app-pagina de Studio-kit-standaard volgt (zie studio-kit/STANDAARD.md).
// Gebruik: node scripts/studio-kit-check.mjs <pad-of-url> [--shots <map>]
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
import path from "node:path";

export async function checkPage(target, { shots } = {}) {
  const { chromium } = createRequire(import.meta.url)("playwright"); // werkt ook met een globale installatie
  const url = /^https?:|^file:/.test(target) ? target : pathToFileURL(path.resolve(target)).href;
  const browser = await chromium.launch();
  const results = [];
  const ok = (name, pass, info = "") => results.push({ name, pass: Boolean(pass), info });
  try {
    for (const width of [1280, 390]) {
      const page = await browser.newPage({ viewport: { width, height: 800 } });
      const errors = [];
      page.on("pageerror", e => errors.push(e.message));
      await page.goto(url);
      await page.waitForSelector("[data-sk=bar]", { timeout: 5000 }).catch(() => {});
      const tag = `@${width}px`;
      if (width === 1280) {
        ok("taal is Nederlands (html lang=nl)", (await page.getAttribute("html", "lang"))?.startsWith("nl"));
        const v = await page.locator("[data-sk=version]").first();
        const txt = (await v.count()) ? await v.textContent() : "";
        ok("versienummer zichtbaar", /^v\d+(\.\d+)*/.test(txt || "") && (await v.isVisible()), txt);
        const box = (await v.count()) ? await v.boundingBox() : null;
        ok("versienummer staat rechtsboven", box && box.y < 80 && box.x > width / 2, box ? `${Math.round(box.x)},${Math.round(box.y)}` : "");
        ok("updateknop aanwezig", await page.locator("[data-sk=update]").isVisible().catch(() => false));
        ok("licht/donker-knop aanwezig", await page.locator("[data-sk=mode]").isVisible().catch(() => false));
        ok("⚙-knop aanwezig", await page.locator("[data-sk=gear]").isVisible().catch(() => false));
        await page.locator("[data-sk=gear]").click().catch(() => {});
        await page.locator("[data-sk=picker]").click().catch(() => {});
        const themes = await page.locator("[data-sk=themes] [role=option]").count();
        ok("uitklapbare kiezer met ≥30 thema's", themes >= 30, String(themes));
        if (shots) await page.screenshot({ path: path.join(shots, `studio-kit-${width}-menu.png`) });
      } else {
        const sw = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        ok(`geen horizontaal scrollen ${tag}`, sw <= 0, `${sw}px te breed`);
        await page.locator("[data-sk=gear]").click().catch(() => {});
        await page.locator("[data-sk=picker]").click().catch(() => {});
        const sw2 = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        ok(`geen horizontaal scrollen met open menu ${tag}`, sw2 <= 0, `${sw2}px te breed`);
        if (shots) await page.screenshot({ path: path.join(shots, `studio-kit-${width}-menu.png`) });
      }
      ok(`geen JavaScript-fouten ${tag}`, errors.length === 0, errors.join("; "));
      await page.close();
    }
  } finally { await browser.close(); }
  return results;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [target, flag, dir] = process.argv.slice(2);
  if (!target) { console.error("Gebruik: node scripts/studio-kit-check.mjs <pad-of-url> [--shots <map>]"); process.exit(2); }
  const res = await checkPage(target, { shots: flag === "--shots" ? dir : undefined });
  for (const r of res) console.log(`${r.pass ? "✅" : "❌"} ${r.name}${r.info ? ` (${r.info})` : ""}`);
  const failed = res.filter(r => !r.pass).length;
  console.log(failed ? `\n${failed} punt(en) voldoen niet.` : "\nVoldoet aan de Studio-kit-standaard.");
  process.exit(failed ? 1 : 0);
}
