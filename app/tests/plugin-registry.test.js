import test from "node:test";
import assert from "node:assert/strict";
import {
  PLUGIN_SCHEMA_VERSION,
  extractTemplateVariables,
  validatePluginManifest,
  parsePluginManifest,
  renderPromptAction,
  createPluginRegistry,
  upsertPlugin,
  setPluginEnabled,
  enabledPlugins,
  listEnabledPromptActions,
  pluginMay,
} from "../src/plugin-registry.js";

const GOOD = {
  id: "samenvatter",
  name: "Samenvatter",
  version: "1.0.0",
  description: "Vat tekst samen.",
  kind: "prompt",
  permissions: [],
  actions: [{ id: "kort", title: "Kort samenvatten", prompt: "Vat dit samen:\n{{tekst}}\nDoe het in het Nederlands.\n{{tekst}}" }],
};

test("geldig promptmanifest wordt genormaliseerd met variabelen", () => {
  const r = validatePluginManifest(GOOD);
  assert.equal(r.ok, true, r.errors.join("; "));
  assert.deepEqual(r.errors, []);
  assert.equal(r.plugin.schemaVersion, PLUGIN_SCHEMA_VERSION);
  assert.deepEqual(r.plugin.permissions, []);
  assert.deepEqual(r.plugin.actions[0].variables, ["tekst"]);
  assert.equal(r.plugin.actions[0].prompt, GOOD.actions[0].prompt);
});

test("ongeldige velden geven duidelijke fouten", () => {
  assert.equal(validatePluginManifest(null).ok, false);
  assert.equal(validatePluginManifest([]).ok, false);
  const r = validatePluginManifest({ ...GOOD, id: "Hoofdletters!", name: "", version: "1.0", kind: "onbekend" });
  assert.equal(r.ok, false);
  const all = r.errors.join(" ");
  assert.match(all, /id moet/);
  assert.match(all, /name is verplicht/);
  assert.match(all, /version moet/);
  assert.match(all, /kind moet/);
});

test("onbekende of dubbele permissies worden geweigerd", () => {
  const r = validatePluginManifest({ ...GOOD, permissions: ["net", "net", "root"] });
  assert.equal(r.ok, false);
  assert.match(r.errors.join(" "), /Onbekende permissie: root/);
  assert.match(r.errors.join(" "), /Dubbele permissie: net/);
  const good = validatePluginManifest({ ...GOOD, permissions: ["net"] });
  assert.equal(good.ok, true);
  assert.equal(good.warnings.length, 1);
});

test("prompt-plugin vereist minstens een actie met titel en prompt", () => {
  assert.match(validatePluginManifest({ ...GOOD, actions: [] }).errors.join(" "), /minstens één actie/);
  const r = validatePluginManifest({ ...GOOD, actions: [{ id: "x", title: "", prompt: "" }] });
  assert.equal(r.ok, false);
  assert.match(r.errors.join(" "), /geen title/);
  assert.match(r.errors.join(" "), /geen prompt/);
});

test("dubbele actie-ids en te lange prompts worden geweigerd", () => {
  const dubbel = { ...GOOD, actions: [GOOD.actions[0], GOOD.actions[0]] };
  assert.match(validatePluginManifest(dubbel).errors.join(" "), /Dubbele actie-id/);
  const lang = { ...GOOD, actions: [{ id: "x", title: "X", prompt: "a".repeat(20_001) }] };
  assert.match(validatePluginManifest(lang).errors.join(" "), /te lang/);
});

test("importer- en workflowmanifesten valideren hun eigen velden", () => {
  const imp = validatePluginManifest({
    id: "csv-import", name: "CSV", version: "0.1.0", kind: "importer", format: "csv", extensions: [".CSV", "tsv"],
  });
  assert.equal(imp.ok, true, imp.errors.join("; "));
  assert.deepEqual(imp.plugin.extensions, ["csv", "tsv"]);
  assert.equal(imp.warnings.length, 1);
  assert.equal(validatePluginManifest({ id: "x-import", name: "X", version: "1.0.0", kind: "importer" }).ok, false);
  const wf = validatePluginManifest({
    id: "mijn-blok", name: "Mijn blok", version: "1.0.0", kind: "workflow", blockType: { id: "review", label: "Review", icon: "🔍" },
  });
  assert.equal(wf.ok, true);
  assert.equal(wf.plugin.blockType.id, "review");
  assert.match(
    validatePluginManifest({ id: "mijn-blok", name: "Mijn blok", version: "1.0.0", kind: "workflow", blockType: {} }).errors.join(" "),
    /blockType/
  );
});

test("parsePluginManifest vangt kapotte JSON op", () => {
  const r = parsePluginManifest("{kapot");
  assert.equal(r.ok, false);
  assert.match(r.errors[0], /Ongeldige JSON/);
  assert.equal(parsePluginManifest(JSON.stringify(GOOD)).ok, true);
});

test("extractTemplateVariables geeft unieke variabelen in volgorde", () => {
  assert.deepEqual(extractTemplateVariables("{{b}} en {{ a }} en {{b}}"), ["b", "a"]);
  assert.deepEqual(extractTemplateVariables("geen variabelen"), []);
});

test("renderPromptAction vult variabelen en weigert ontbrekende waarden", () => {
  const action = validatePluginManifest(GOOD).plugin.actions[0];
  const r = renderPromptAction(action, { tekst: "Hallo wereld" });
  assert.equal(r.ok, true, r.error);
  assert.equal(r.text, "Vat dit samen:\nHallo wereld\nDoe het in het Nederlands.\nHallo wereld");
  const missing = renderPromptAction(action, { tekst: "   " });
  assert.equal(missing.ok, false);
  assert.match(missing.error, /Ontbrekende variabele\(n\): tekst/);
});

test("registry: toevoegen, aan-/uitzetten en acties van ingeschakelde plugins", () => {
  let reg = createPluginRegistry();
  let r = upsertPlugin(reg, GOOD);
  assert.equal(r.ok, true, r.error);
  reg = r.registry;
  assert.equal(reg.plugins.length, 1);
  assert.deepEqual(listEnabledPromptActions(reg), []);

  r = setPluginEnabled(reg, "samenvatter", true);
  assert.equal(r.ok, true);
  reg = r.registry;
  assert.deepEqual(listEnabledPromptActions(reg).map(a => `${a.pluginId}/${a.actionId}`), ["samenvatter/kort"]);
  assert.equal(enabledPlugins(reg).length, 1);

  r = setPluginEnabled(reg, "samenvatter", false);
  assert.equal(r.ok, true);
  assert.equal(enabledPlugins(r.registry).length, 0);
  assert.equal(setPluginEnabled(r.registry, "bestaat-niet", true).ok, false);
});

test("upsert valideert en werkt bestaande plugin bij zonder de aan-stand te verliezen", () => {
  let reg = upsertPlugin(createPluginRegistry(), GOOD).registry;
  reg = setPluginEnabled(reg, "samenvatter", true).registry;
  const update = upsertPlugin(reg, { ...GOOD, description: "Bijgewerkt" });
  assert.equal(update.ok, true);
  assert.equal(update.registry.plugins[0].description, "Bijgewerkt");
  assert.equal(update.registry.enabled.samenvatter, true);
  assert.equal(upsertPlugin(reg, { ...GOOD, id: "X" }).ok, false);
  assert.equal(update.registry.plugins.length, 1);
});

test("permissies gelden alleen voor ingeschakelde plugins die ze declareren", () => {
  let reg = upsertPlugin(createPluginRegistry(), {
    id: "lezer", name: "Lezer", version: "1.0.0", kind: "importer", format: "csv", permissions: ["files"],
  }).registry;
  assert.equal(pluginMay(reg, "lezer", "files"), false, "uitgeschakelde plugin mag niets");
  reg = setPluginEnabled(reg, "lezer", true).registry;
  assert.equal(pluginMay(reg, "lezer", "files"), true);
  assert.equal(pluginMay(reg, "lezer", "net"), false);
  assert.equal(pluginMay(reg, "lezer", "onbekend"), false);
  assert.equal(pluginMay(reg, "bestaat-niet", "files"), false);
});

test("ongevalideerde manifesten komen niet in het register", () => {
  const r = upsertPlugin(createPluginRegistry(), { id: "x", name: "X" });
  assert.equal(r.ok, false);
  assert.equal(r.registry.plugins.length, 0);
});
