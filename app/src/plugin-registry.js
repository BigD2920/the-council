// Plugin-register voor The Council: valideert declaratieve plugins en bewaakt permissies.
// Puur (geen DOM, geen netwerk, geen eval): plugins zijn data, geen uitvoerbare code.
// Afspraken en manifestformaat: docs/PLUGINS.md.

export const PLUGIN_SCHEMA_VERSION = 1;
export const PLUGIN_ID_RE = /^[a-z0-9][a-z0-9-]{1,39}$/;
export const ACTION_ID_RE = /^[a-z0-9][a-z0-9-]{0,39}$/;
export const SEMVER_RE = /^\d+\.\d+\.\d+$/;
export const TEMPLATE_VAR_RE = /\{\{\s*([a-z0-9_]+)\s*\}\}/g;

export const PLUGIN_KINDS = Object.freeze(["prompt", "importer", "workflow"]);
export const PLUGIN_PERMISSIONS = Object.freeze(["net", "files", "clipboard", "screenshots"]);

export const MAX_NAME_CHARS = 80;
export const MAX_DESCRIPTION_CHARS = 400;
export const MAX_PROMPT_CHARS = 20_000;
export const MAX_ACTIONS = 12;

function isPlainObject(value) {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

/** Unieke templateveriabelen uit een prompt, in volgorde van eerste voorkomen. */
export function extractTemplateVariables(template) {
  const out = [];
  const text = String(template ?? "");
  let match;
  TEMPLATE_VAR_RE.lastIndex = 0;
  while ((match = TEMPLATE_VAR_RE.exec(text)) !== null) {
    if (!out.includes(match[1])) out.push(match[1]);
  }
  return out;
}

/**
 * Valideert en normaliseert één pluginmanifest.
 * Geeft altijd een object terug: { ok, errors, warnings, plugin }.
 */
export function validatePluginManifest(input) {
  const errors = [];
  const warnings = [];
  if (!isPlainObject(input)) {
    return { ok: false, errors: ["Manifest moet een JSON-object zijn."], warnings, plugin: null };
  }

  const id = String(input.id ?? "").trim();
  if (!PLUGIN_ID_RE.test(id)) {
    errors.push("id moet 2-40 tekens zijn: kleine letters, cijfers en streepjes.");
  }
  const name = String(input.name ?? "").trim();
  if (!name) errors.push("name is verplicht.");
  else if (name.length > MAX_NAME_CHARS) errors.push(`name mag maximaal ${MAX_NAME_CHARS} tekens zijn.`);
  const version = String(input.version ?? "").trim();
  if (!SEMVER_RE.test(version)) errors.push("version moet een semver zijn zoals 1.0.0.");
  const description = String(input.description ?? "").trim();
  if (description.length > MAX_DESCRIPTION_CHARS) {
    errors.push(`description mag maximaal ${MAX_DESCRIPTION_CHARS} tekens zijn.`);
  }
  const kind = String(input.kind ?? "").trim();
  if (!PLUGIN_KINDS.includes(kind)) {
    errors.push(`kind moet een van: ${PLUGIN_KINDS.join(", ")}.`);
  }
  if (input.schemaVersion != null && Number(input.schemaVersion) !== PLUGIN_SCHEMA_VERSION) {
    errors.push(`schemaVersion moet ${PLUGIN_SCHEMA_VERSION} zijn.`);
  }

  const rawPermissions = input.permissions ?? [];
  const permissions = [];
  if (!Array.isArray(rawPermissions)) {
    errors.push("permissions moet een lijst zijn.");
  } else {
    for (const permission of rawPermissions) {
      const p = String(permission);
      if (!PLUGIN_PERMISSIONS.includes(p)) {
        errors.push(`Onbekende permissie: ${p}. Toegestaan: ${PLUGIN_PERMISSIONS.join(", ")}.`);
      } else if (permissions.includes(p)) {
        errors.push(`Dubbele permissie: ${p}.`);
      } else {
        permissions.push(p);
      }
    }
    if (permissions.length) {
      warnings.push("Deze plugin vraagt permissies; de eigenaar moet ze per plugin goedkeuren.");
    }
  }

  let actions = [];
  if (kind === "prompt") {
    const rawActions = input.actions;
    if (!Array.isArray(rawActions) || rawActions.length === 0) {
      errors.push("Een prompt-plugin heeft minstens één actie nodig.");
    } else if (rawActions.length > MAX_ACTIONS) {
      errors.push(`Een plugin mag maximaal ${MAX_ACTIONS} acties hebben.`);
    } else {
      const seen = new Set();
      for (const raw of rawActions) {
        if (!isPlainObject(raw)) {
          errors.push("Elke actie moet een object zijn.");
          continue;
        }
        const actionId = String(raw.id ?? "").trim();
        const title = String(raw.title ?? "").trim();
        const prompt = String(raw.prompt ?? "");
        if (!ACTION_ID_RE.test(actionId)) {
          errors.push(`Actie-id ongeldig: ${actionId || "(leeg)"}.`);
        } else if (seen.has(actionId)) {
          errors.push(`Dubbele actie-id: ${actionId}.`);
        } else {
          seen.add(actionId);
        }
        if (!title) errors.push(`Actie ${actionId || "(leeg)"} heeft geen title.`);
        else if (title.length > MAX_NAME_CHARS) errors.push(`title van actie ${actionId} is te lang.`);
        if (!prompt.trim()) errors.push(`Actie ${actionId || "(leeg)"} heeft geen prompt.`);
        else if (prompt.length > MAX_PROMPT_CHARS) errors.push(`prompt van actie ${actionId} is te lang.`);
        if (prompt.includes("{{") && extractTemplateVariables(prompt).length === 0) {
          errors.push(`Actie ${actionId} bevat een ongeldige sjabloonvariabele.`);
        }
        actions.push({
          id: actionId,
          title,
          prompt,
          variables: extractTemplateVariables(prompt),
        });
      }
    }
  } else if (input.actions != null && !Array.isArray(input.actions)) {
    errors.push("actions moet een lijst zijn.");
  }

  if (kind === "importer") {
    const format = String(input.format ?? "").trim();
    if (!format) errors.push("Een importer-plugin heeft een format nodig (bijv. 'csv').");
    const extensions = input.extensions ?? [];
    if (!Array.isArray(extensions) || extensions.some(e => !/^\.?[a-z0-9]{1,10}$/i.test(String(e)))) {
      errors.push("extensions moet een lijst van korte bestandsextensies zijn (zonder punt).");
    }
    if (!permissions.includes("files")) {
      warnings.push("Een importer leest bestanden; overweeg de permissie 'files' op te nemen.");
    }
  }

  if (kind === "workflow" && input.blockType != null) {
    if (!isPlainObject(input.blockType) || !String(input.blockType.id ?? "").trim()) {
      errors.push("blockType moet een object met een id zijn.");
    }
  }

  const plugin = {
    schemaVersion: PLUGIN_SCHEMA_VERSION,
    id,
    name,
    version,
    description,
    kind,
    permissions,
    actions,
  };
  if (kind === "importer") {
    plugin.format = String(input.format ?? "").trim();
    plugin.extensions = Array.isArray(input.extensions)
      ? input.extensions.map(e => String(e).toLowerCase().replace(/^\./, ""))
      : [];
  }
  if (kind === "workflow" && isPlainObject(input.blockType)) {
    plugin.blockType = {
      id: String(input.blockType.id).trim(),
      label: String(input.blockType.label ?? input.blockType.id).trim(),
      icon: String(input.blockType.icon ?? "🧩").slice(0, 8),
    };
  }
  return { ok: errors.length === 0, errors, warnings, plugin };
}

/** Parseert plugintekst (JSON) en valideert het manifest. */
export function parsePluginManifest(text) {
  let value;
  try {
    value = JSON.parse(String(text ?? ""));
  } catch (error) {
    return { ok: false, errors: [`Ongeldige JSON: ${error.message}`], warnings: [], plugin: null };
  }
  return validatePluginManifest(value);
}

/** Vult een promptactie met variabelen. Ontbrekende of lege waarden geven een fout. */
export function renderPromptAction(action, values = {}) {
  if (!action || typeof action.prompt !== "string") {
    return { ok: false, error: "Actie heeft geen prompt.", text: "" };
  }
  const missing = [];
  const text = action.prompt.replace(TEMPLATE_VAR_RE, (_, key) => {
    const raw = values?.[key];
    const value = raw == null ? "" : String(raw).trim();
    if (!value) {
      if (!missing.includes(key)) missing.push(key);
      return "";
    }
    return value;
  });
  if (missing.length) {
    return { ok: false, error: `Ontbrekende variabele(n): ${missing.join(", ")}.`, text: "" };
  }
  return { ok: true, error: "", text };
}

export function createPluginRegistry() {
  return { plugins: [], enabled: {} };
}

function indexOfPlugin(registry, id) {
  return (registry?.plugins || []).findIndex(p => p.id === id);
}

/** Voegt een gevalideerd pluginmanifest toe of werkt het bij; behoudt de aan/uit-stand. */
export function upsertPlugin(registry, manifest) {
  const check = validatePluginManifest(manifest);
  if (!check.ok) return { ok: false, error: check.errors.join(" "), registry };
  const reg = registry?.plugins ? registry : createPluginRegistry();
  const i = indexOfPlugin(reg, check.plugin.id);
  const plugins = [...reg.plugins];
  if (i >= 0) plugins[i] = check.plugin;
  else plugins.push(check.plugin);
  return { ok: true, error: "", plugin: check.plugin, registry: { plugins, enabled: { ...reg.enabled } } };
}

/** Zet een plugin aan of uit. Alleen bestaande plugins kunnen worden omgeschakeld. */
export function setPluginEnabled(registry, id, enabled) {
  if (indexOfPlugin(registry, id) < 0) {
    return { ok: false, error: `Onbekende plugin: ${id}`, registry };
  }
  return {
    ok: true,
    error: "",
    registry: { plugins: [...(registry?.plugins || [])], enabled: { ...(registry?.enabled || {}), [id]: Boolean(enabled) } },
  };
}

export function enabledPlugins(registry) {
  return (registry?.plugins || []).filter(p => registry?.enabled?.[p.id] === true);
}

/** Acties van ingeschakelde prompt-plugins, klaar voor weergave in de UI. */
export function listEnabledPromptActions(registry) {
  const out = [];
  for (const plugin of enabledPlugins(registry)) {
    if (plugin.kind !== "prompt") continue;
    for (const action of plugin.actions) {
      out.push({
        pluginId: plugin.id,
        pluginName: plugin.name,
        actionId: action.id,
        title: action.title,
        variables: [...action.variables],
      });
    }
  }
  return out;
}

/** Controleert of een ingeschakelde plugin een permissie mag gebruiken. */
export function pluginMay(registry, id, permission) {
  if (!PLUGIN_PERMISSIONS.includes(permission)) return false;
  const plugin = (registry?.plugins || []).find(p => p.id === id);
  if (!plugin || registry?.enabled?.[id] !== true) return false;
  return plugin.permissions.includes(permission);
}
