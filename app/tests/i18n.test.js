import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  DEFAULT_LOCALE,
  SUPPORTED_LOCALES,
  LOCALE_LABELS,
  LOCALE_TAGS,
  MESSAGES,
  normalizeLocale,
  interpolate,
  translate,
  createTranslator,
  localeFromPreferences,
  localeTag,
  pageLabel,
  subLabel,
} from "../src/i18n.js";

test("standaard is Nederlands en Engels is de enige optionele taal", () => {
  assert.equal(DEFAULT_LOCALE, "nl");
  assert.deepEqual([...SUPPORTED_LOCALES], ["nl", "en"]);
  assert.deepEqual({ ...LOCALE_LABELS }, { nl: "Nederlands", en: "English" });
  assert.deepEqual({ ...LOCALE_TAGS }, { nl: "nl-BE", en: "en-GB" });
  assert.ok(Object.isFrozen(SUPPORTED_LOCALES));
  assert.ok(Object.isFrozen(MESSAGES));
  assert.ok(Object.isFrozen(MESSAGES.nl) && Object.isFrozen(MESSAGES.en));
});

test("normalizeLocale herkent varianten en valt bij onbekend of leeg terug op nl", () => {
  assert.equal(normalizeLocale("nl"), "nl");
  assert.equal(normalizeLocale("NL"), "nl");
  assert.equal(normalizeLocale("nl-BE"), "nl");
  assert.equal(normalizeLocale(" nl_be "), "nl");
  assert.equal(normalizeLocale("en"), "en");
  assert.equal(normalizeLocale("EN-gb"), "en");
  assert.equal(normalizeLocale("en_US"), "en");
  for (const onbekend of ["fr", "fr-BE", "de", "xx", "", "   ", null, undefined, 42, {}, []]) {
    assert.equal(normalizeLocale(onbekend), "nl", `onbekend: ${String(onbekend)}`);
  }
});

test("localeTag geeft de juiste opmaak-tag en valt terug op nl-BE", () => {
  assert.equal(localeTag("nl"), "nl-BE");
  assert.equal(localeTag("nl-NL"), "nl-BE");
  assert.equal(localeTag("en"), "en-GB");
  assert.equal(localeTag("en-US"), "en-GB");
  assert.equal(localeTag("fr"), "nl-BE");
  assert.equal(localeTag(null), "nl-BE");
});

test("nl en en hebben exact dezelfde sleutels en alle teksten zijn niet-lege strings", () => {
  const nl = Object.keys(MESSAGES.nl).sort();
  const en = Object.keys(MESSAGES.en).sort();
  assert.deepEqual(en, nl, "geen ontbrekende of extra vertalingen");
  for (const key of nl) {
    assert.equal(typeof MESSAGES.nl[key], "string", `nl: ${key}`);
    assert.equal(typeof MESSAGES.en[key], "string", `en: ${key}`);
    assert.ok(MESSAGES.nl[key].trim().length > 0, `nl leeg: ${key}`);
    assert.ok(MESSAGES.en[key].trim().length > 0, `en leeg: ${key}`);
  }
  assert.ok(nl.length >= 45, "redelijke dekking van de app-chrome");
});

test("de paginalabels in nl zijn gelijk aan de stabiele paginanamen", () => {
  for (const key of Object.keys(MESSAGES.nl).filter(k => k.startsWith("page."))) {
    const page = key.slice("page.".length);
    assert.equal(translate("nl", key), page);
    assert.equal(pageLabel("nl", page), page);
  }
});

test("elke pagina uit TAB_PAGES in main.js heeft een zichtbaar label in nl en en", () => {
  const source = readFileSync(new URL("../src/main.js", import.meta.url), "utf8");
  const match = source.match(/const TAB_PAGES=(\[[^\]]+\])/);
  assert.ok(match, "TAB_PAGES niet gevonden in main.js");
  const pages = JSON.parse(match[1]);
  assert.ok(pages.length >= 19, "verwacht alle hoofdpagina's");
  for (const page of pages) {
    assert.ok(`page.${page}` in MESSAGES.nl, `nl-label ontbreekt voor ${page}`);
    assert.ok(`page.${page}` in MESSAGES.en, `en-label ontbreekt voor ${page}`);
    assert.equal(pageLabel("nl", page), page);
    assert.ok(pageLabel("en", page).trim().length > 0);
  }
  assert.equal(pageLabel("en", "Overzicht"), "Overview");
  assert.equal(pageLabel("en", "Bibliotheek"), "Library");
  assert.equal(pageLabel("en", "Instellingen"), "Settings");
});

test("translate vertaalt de app-chrome naar nl en en", () => {
  assert.equal(translate("nl", "nav.workspace"), "WERKRUIMTE");
  assert.equal(translate("en", "nav.workspace"), "WORKSPACE");
  assert.equal(translate("en", "nav.council"), "COUNCIL");
  assert.equal(translate("en", "nav.personal"), "PERSONAL");
  assert.equal(translate("en", "nav.newChat"), "+ New chat");
  assert.equal(translate("en", "nav.noChats"), "No earlier chats yet.");
  assert.equal(translate("en", "nav.deleteSession"), "Delete session");
  assert.equal(translate("en", "action.cancel"), "Cancel");
  assert.equal(translate("en", "state.busy"), "Working…");
  assert.equal(translate("en-US", "action.retry"), "Retry");
  assert.equal(translate("fr", "action.save"), "Opslaan", "onbekende taal valt terug op nl");
});

test("translate valt terug op nl als een en-sleutel ontbreekt en anders op de sleutel zelf", () => {
  const messages = {
    nl: { alleenNl: "Alleen Nederlands", beide: "Beide" },
    en: { beide: "Both" },
  };
  assert.equal(translate("en", "beide", null, { messages }), "Both");
  assert.equal(translate("en", "alleenNl", null, { messages }), "Alleen Nederlands");
  assert.equal(translate("nl", "bestaatNiet", null, { messages }), "bestaatNiet");
  assert.equal(translate("en", "bestaatNiet", null, { messages }), "bestaatNiet");
  assert.equal(translate("en", null, null, { messages }), "");
});

test("interpolate vult {variabelen} in, ook met 0, en laat onbekende of lege variabelen staan", () => {
  assert.equal(interpolate("Hallo {naam}, je hebt {aantal} berichten", { naam: "Sam", aantal: 3 }), "Hallo Sam, je hebt 3 berichten");
  assert.equal(interpolate("{count} projecten", { count: 0 }), "0 projecten");
  assert.equal(interpolate("{count} projecten", {}), "{count} projecten");
  assert.equal(interpolate("{count} projecten", { count: null }), "{count} projecten");
  assert.equal(interpolate("{count} projecten", { count: undefined }), "{count} projecten");
  assert.equal(interpolate("{count} projecten", "geen object"), "{count} projecten");
  assert.equal(interpolate("{count} projecten"), "{count} projecten");
  assert.equal(interpolate("zonder variabelen", { count: 1 }), "zonder variabelen");
  assert.equal(interpolate("{toString}", {}), "{toString}", "erft geen Object.prototype");
  assert.equal(translate("en", "status.projects", { count: 4 }), "4 projects");
  assert.equal(translate("nl", "status.projects", { count: 2 }), "2 projecten");
});

test("createTranslator kiest de locale één keer en houdt dezelfde fallback", () => {
  const t = createTranslator("en-US");
  assert.equal(t.locale, "en");
  assert.equal(t("nav.workspace"), "WORKSPACE");
  assert.equal(t("status.projects", { count: 5 }), "5 projects");
  const onbekend = createTranslator("fr-FR");
  assert.equal(onbekend.locale, "nl");
  assert.equal(onbekend("nav.workspace"), "WERKRUIMTE");
  const eigen = createTranslator("en", { messages: { nl: { hallo: "Hoi" }, en: { hallo: "Hi" } } });
  assert.equal(eigen("hallo"), "Hi");
  assert.equal(eigen("onbekend"), "onbekend");
});

test("localeFromPreferences leest preferences.language met terugval op nl", () => {
  assert.equal(localeFromPreferences({ language: "en" }), "en");
  assert.equal(localeFromPreferences({ language: "en-US" }), "en");
  assert.equal(localeFromPreferences({ language: "nl-BE" }), "nl");
  assert.equal(localeFromPreferences({ language: "de" }), "nl");
  assert.equal(localeFromPreferences({ language: "" }), "nl");
  assert.equal(localeFromPreferences({ locale: "en_GB" }), "en");
  assert.equal(localeFromPreferences({ language: "fr", locale: "en" }), "nl", "language wint, fr is onbekend");
  assert.equal(localeFromPreferences({}), "nl");
  assert.equal(localeFromPreferences(null), "nl");
  assert.equal(localeFromPreferences(undefined), "nl");
  assert.equal(localeFromPreferences("en"), "nl");
});

test("pageLabel en subLabel vertalen zichtbare labels zonder de paginanaam te veranderen", () => {
  assert.equal(pageLabel("en", "AI-verbindingen"), "AI connections");
  assert.equal(pageLabel("en", "Zelf verbeteren"), "Self-improve");
  assert.equal(pageLabel("en-GB", "Mijn geheugen"), "My memory");
  assert.equal(pageLabel("nl", "Mijn geheugen"), "Mijn geheugen");
  assert.equal(subLabel("en", "Council-leden"), "Members & roles");
  assert.equal(subLabel("en", "Kandidaten"), "Recruitment");
  assert.equal(subLabel("en", "Verbeteringen"), "Proposals");
  assert.equal(subLabel("nl", "Verbeteringen"), "Voorstellen");
  assert.equal(subLabel("en", "onbekend"), "onbekend");
  assert.equal(pageLabel("en", "onbekend"), "onbekend");
  assert.equal(pageLabel("fr", "Bibliotheek"), "Bibliotheek", "onbekende taal valt terug op nl");
  assert.equal(pageLabel("en", null), "");
  assert.equal(subLabel("en", undefined), "");
});
