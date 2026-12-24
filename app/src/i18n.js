// Meertaligheid (werkorder 5, stap 5): één kleine i18n-module zonder dependencies.
// Nederlands is de standaard en de fallback; Engels is optioneel. Pagina's en tabs houden
// hun Nederlandse naam als stabiele id (data-page, tabs, navigatie); alleen het label dat
// de gebruiker ziet wordt vertaald. Geen DOM en geen opslag: alle functies zijn puur.

export const DEFAULT_LOCALE = "nl";
export const SUPPORTED_LOCALES = Object.freeze(["nl", "en"]);
export const LOCALE_LABELS = Object.freeze({ nl: "Nederlands", en: "English" });
export const LOCALE_TAGS = Object.freeze({ nl: "nl-BE", en: "en-GB" });

const NL = Object.freeze({
  "nav.workspace": "WERKRUIMTE",
  "nav.council": "RAAD",
  "nav.personal": "PERSOONLIJK",
  "nav.chatSessions": "CHATSESSIES",
  "nav.goTo": "Ga naar",
  "nav.newChat": "+ Nieuwe chat",
  "nav.noChats": "Nog geen eerdere chats.",
  "nav.delete": "Verwijderen",
  "nav.deleteSession": "Verwijder sessie",
  "nav.localMode": "Lokale modus",

  "page.Overzicht": "Overzicht",
  "page.Sitrep": "Sitrep",
  "page.Projecten": "Projecten",
  "page.Chat": "Chat",
  "page.Duo": "Duo",
  "page.Voice": "Voice",
  "page.Bibliotheek": "Bibliotheek",
  "page.Leercentrum": "Leercentrum",
  "page.Apps": "Apps",
  "page.Activiteit": "Activiteit",
  "page.Raadsleden": "Raadsleden",
  "page.AI-verbindingen": "AI-verbindingen",
  "page.Council-leden": "Council-leden",
  "page.Kandidaten": "Kandidaten",
  "page.Samenwerking": "Samenwerking",
  "page.Zelf verbeteren": "Zelf verbeteren",
  "page.Verbeteringen": "Verbeteringen",
  "page.Instellingen": "Instellingen",
  "page.Mijn geheugen": "Mijn geheugen",
  "page.Mijn profiel": "Mijn profiel",

  "sub.Council-leden": "Leden & rollen",
  "sub.Kandidaten": "Rekrutering",
  "sub.Samenwerking": "Samenwerking",
  "sub.Zelf verbeteren": "Zelf verbeteren",
  "sub.Verbeteringen": "Voorstellen",
  "sub.AI-verbindingen": "AI-verbindingen",
  "sub.Mijn geheugen": "Mijn geheugen",
  "sub.Mijn profiel": "Mijn profiel",

  "action.save": "Opslaan",
  "action.cancel": "Annuleren",
  "action.delete": "Verwijderen",
  "action.retry": "Opnieuw proberen",
  "state.busy": "Bezig…",
  "state.done": "Klaar",
  "state.error": "Fout",
  "status.offline": "Offline-vriendelijk",
  "status.projects": "{count} projecten",
  "status.language": "Taal",
});

const EN = Object.freeze({
  "nav.workspace": "WORKSPACE",
  "nav.council": "COUNCIL",
  "nav.personal": "PERSONAL",
  "nav.chatSessions": "CHAT SESSIONS",
  "nav.goTo": "Go to",
  "nav.newChat": "+ New chat",
  "nav.noChats": "No earlier chats yet.",
  "nav.delete": "Delete",
  "nav.deleteSession": "Delete session",
  "nav.localMode": "Local mode",

  "page.Overzicht": "Overview",
  "page.Sitrep": "Sitrep",
  "page.Projecten": "Projects",
  "page.Chat": "Chat",
  "page.Duo": "Duo",
  "page.Voice": "Voice",
  "page.Bibliotheek": "Library",
  "page.Leercentrum": "Learning centre",
  "page.Apps": "Apps",
  "page.Activiteit": "Activity",
  "page.Raadsleden": "Council members",
  "page.AI-verbindingen": "AI connections",
  "page.Council-leden": "Council roster",
  "page.Kandidaten": "Candidates",
  "page.Samenwerking": "Collaboration",
  "page.Zelf verbeteren": "Self-improve",
  "page.Verbeteringen": "Improvements",
  "page.Instellingen": "Settings",
  "page.Mijn geheugen": "My memory",
  "page.Mijn profiel": "My profile",

  "sub.Council-leden": "Members & roles",
  "sub.Kandidaten": "Recruitment",
  "sub.Samenwerking": "Collaboration",
  "sub.Zelf verbeteren": "Self-improve",
  "sub.Verbeteringen": "Proposals",
  "sub.AI-verbindingen": "AI connections",
  "sub.Mijn geheugen": "My memory",
  "sub.Mijn profiel": "My profile",

  "action.save": "Save",
  "action.cancel": "Cancel",
  "action.delete": "Delete",
  "action.retry": "Retry",
  "state.busy": "Working…",
  "state.done": "Done",
  "state.error": "Error",
  "status.offline": "Offline-friendly",
  "status.projects": "{count} projects",
  "status.language": "Language",
});

export const MESSAGES = Object.freeze({ nl: NL, en: EN });

/**
 * Maakt van een taalkeuze een ondersteunde locale: "nl", "en-US", "EN_gb" en "nl-BE"
 * worden "nl" of "en"; alles wat ontbreekt of onbekend is valt terug op Nederlands.
 */
export function normalizeLocale(value) {
  if (typeof value !== "string") return DEFAULT_LOCALE;
  const raw = value.trim().toLowerCase().replace(/_/g, "-");
  if (!raw) return DEFAULT_LOCALE;
  const base = raw.split("-")[0];
  return SUPPORTED_LOCALES.includes(base) ? base : DEFAULT_LOCALE;
}

/** Bijzetten van {variabelen} in een vertaalde tekst; onbekende of lege variabelen blijven staan. */
export function interpolate(template, vars) {
  if (vars == null || typeof vars !== "object") return String(template);
  return String(template).replace(/\{(\w+)\}/g, (whole, name) =>
    Object.prototype.hasOwnProperty.call(vars, name) && vars[name] != null ? String(vars[name]) : whole,
  );
}

function lookup(catalog, locale, key) {
  const value = catalog?.[locale]?.[key];
  return typeof value === "string" ? value : null;
}

/**
 * Vertaalt `key` naar de gekozen locale (standaard nl) en vult {variabelen} in.
 * Volgorde: gekozen taal → Nederlands → de sleutel zelf, zodat er nooit "undefined" verschijnt.
 */
export function translate(locale, key, vars = null, options = {}) {
  const target = normalizeLocale(locale);
  const catalog = options?.messages || MESSAGES;
  const id = String(key ?? "");
  const text = lookup(catalog, target, id) ?? lookup(catalog, DEFAULT_LOCALE, id) ?? id;
  return interpolate(text, vars);
}

/** Vaste vertaler voor één locale: `const t = createTranslator("en-US"); t("nav.council")`. */
export function createTranslator(locale, options = {}) {
  const target = normalizeLocale(locale);
  const t = (key, vars) => translate(target, key, vars, options);
  t.locale = target;
  return t;
}

/** Taal uit de opgeslagen voorkeuren (`preferences.language` of `preferences.locale`). */
export function localeFromPreferences(preferences) {
  if (!preferences || typeof preferences !== "object") return DEFAULT_LOCALE;
  return normalizeLocale(preferences.language ?? preferences.locale ?? null);
}

/** BCP-47-tag voor datum- en tijdopmaak, bijv. "nl-BE" of "en-GB". */
export function localeTag(locale) {
  return LOCALE_TAGS[normalizeLocale(locale)];
}

function label(prefix, locale, id) {
  const name = String(id ?? "");
  if (!name) return "";
  const key = `${prefix}.${name}`;
  return lookup(MESSAGES, normalizeLocale(locale), key) ?? lookup(MESSAGES, DEFAULT_LOCALE, key) ?? name;
}

/** Zichtbaar paginalabel; de paginanaam zelf blijft de stabiele id. Onbekend → de naam ongewijzigd. */
export function pageLabel(locale, page) {
  return label("page", locale, page);
}

/** Zichtbaar subnavigatielabel (bijv. "Leden & rollen"); onbekend → de naam ongewijzigd. */
export function subLabel(locale, page) {
  return label("sub", locale, page);
}
