// Orchestration config loader (Issue #99).
// Laadt versiebeheerde rol-instructies als DATA en valideert ze fail-closed.
// De configuratie kan nooit tools, rechten, credentials, shell-toegang,
// goedkeuringen, roosterwijzigingen of budgetten uitdrukken: die blijven in code.

export const AGENT_ROLES_SCHEMA_VERSION = 1;
export const MAX_CONFIG_CHARS = 50000;
export const MAX_ROLES = 20;
export const MAX_INSTRUCTION_CHARS = 2000;
export const MAX_LABEL_CHARS = 80;
export const MAX_STAGES = 10;
export const MAX_RETRIES_LIMIT = 5;
export const MIN_TIMEOUT_SECONDS = 5;
export const MAX_TIMEOUT_SECONDS = 900;

export const WORKFLOW_STAGES = Object.freeze(["plan", "implement", "test", "review", "report"]);

const TOP_KEYS = ["schemaVersion", "roles", "workflow"];
const ROLE_KEYS = ["id", "label", "instructions", "maxRetries", "timeoutSeconds"];
const WORKFLOW_KEYS = ["stages", "maxReviewRounds"];
const ROLE_ID_PATTERN = /^[a-z][a-z0-9-]{1,39}$/;

// Sleutels die nooit in een rol- of workflowobject mogen staan.
const FORBIDDEN_KEYS = [
  "tools", "tool", "credentials", "credential", "secrets", "secret", "apikey", "apiKey",
  "permissions", "permission", "shell", "command", "commands", "approval", "approvals",
  "autoApprove", "roster", "seats", "spend", "budget", "cost", "costLimit", "provider", "model",
];

function isPlainObject(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

function badKeys(object, allowed) {
  return Object.keys(object).filter(key => !allowed.includes(key));
}

function deepFreeze(value) {
  if (!value || typeof value !== "object") return value;
  for (const key of Object.keys(value)) deepFreeze(value[key]);
  return Object.freeze(value);
}

function isPositiveInteger(value) {
  return Number.isInteger(value) && value >= 0;
}

/**
 * Valideert een rolconfiguratieobject (of JSON-tekst) fail-closed.
 * Geeft { ok: true, config } met een diep bevroren kopie, of { ok: false, errors }.
 */
export function validateAgentRolesConfig(input) {
  const errors = [];
  let doc = input;

  if (typeof input === "string") {
    if (input.length > MAX_CONFIG_CHARS) {
      return { ok: false, errors: [`Configuratie is te groot (maximaal ${MAX_CONFIG_CHARS} tekens).`] };
    }
    try {
      doc = JSON.parse(input);
    } catch {
      return { ok: false, errors: ["Configuratie is geen geldige JSON."] };
    }
  } else {
    let serialized = "";
    try {
      serialized = JSON.stringify(input);
    } catch {
      return { ok: false, errors: ["Configuratie kan niet als JSON worden gelezen."] };
    }
    if (serialized === undefined || serialized.length > MAX_CONFIG_CHARS) {
      return { ok: false, errors: [`Configuratie is te groot (maximaal ${MAX_CONFIG_CHARS} tekens).`] };
    }
  }

  if (!isPlainObject(doc)) {
    return { ok: false, errors: ["Configuratie moet een object zijn."] };
  }

  for (const key of badKeys(doc, TOP_KEYS)) {
    errors.push(`Onbekende of verboden topsleutel: '${key}'.`);
  }
  for (const key of TOP_KEYS) {
    if (!Object.hasOwn(doc, key)) errors.push(`Verplichte topsleutel ontbreekt: '${key}'.`);
  }

  if (Object.hasOwn(doc, "schemaVersion") && doc.schemaVersion !== AGENT_ROLES_SCHEMA_VERSION) {
    errors.push(`Niet-ondersteunde schemaVersion: ${JSON.stringify(doc.schemaVersion)}. Verwacht: ${AGENT_ROLES_SCHEMA_VERSION}.`);
  }

  let roles = null;
  if (Object.hasOwn(doc, "roles")) {
    if (!Array.isArray(doc.roles)) {
      errors.push("'roles' moet een lijst zijn.");
    } else if (doc.roles.length === 0) {
      errors.push("'roles' moet minstens één rol bevatten.");
    } else if (doc.roles.length > MAX_ROLES) {
      errors.push(`'roles' bevat te veel rollen (maximaal ${MAX_ROLES}).`);
    } else {
      const seen = new Set();
      roles = [];
      doc.roles.forEach((role, index) => {
        const at = `roles[${index}]`;
        if (!isPlainObject(role)) {
          errors.push(`${at} moet een object zijn.`);
          return;
        }
        for (const key of badKeys(role, ROLE_KEYS)) {
          errors.push(`${at}: onbekende of verboden sleutel '${key}'.`);
        }
        if (typeof role.id !== "string" || !ROLE_ID_PATTERN.test(role.id)) {
          errors.push(`${at}.id moet een kleine letter-letterreeks zijn (a-z, 0-9, '-', 2-40 tekens).`);
        } else if (seen.has(role.id)) {
          errors.push(`${at}.id is dubbel: '${role.id}'.`);
        } else {
          seen.add(role.id);
        }
        if (typeof role.label !== "string" || !role.label.trim() || role.label.length > MAX_LABEL_CHARS) {
          errors.push(`${at}.label moet een niet-lege tekst zijn van maximaal ${MAX_LABEL_CHARS} tekens.`);
        }
        if (typeof role.instructions !== "string" || !role.instructions.trim() || role.instructions.length > MAX_INSTRUCTION_CHARS) {
          errors.push(`${at}.instructions moet een niet-lege tekst zijn van maximaal ${MAX_INSTRUCTION_CHARS} tekens.`);
        }
        if (Object.hasOwn(role, "maxRetries") && (!isPositiveInteger(role.maxRetries) || role.maxRetries > MAX_RETRIES_LIMIT)) {
          errors.push(`${at}.maxRetries moet een geheel getal zijn van 0 tot en met ${MAX_RETRIES_LIMIT}.`);
        }
        if (Object.hasOwn(role, "timeoutSeconds") && (!isPositiveInteger(role.timeoutSeconds) || role.timeoutSeconds < MIN_TIMEOUT_SECONDS || role.timeoutSeconds > MAX_TIMEOUT_SECONDS)) {
          errors.push(`${at}.timeoutSeconds moet een geheel getal zijn van ${MIN_TIMEOUT_SECONDS} tot en met ${MAX_TIMEOUT_SECONDS}.`);
        }
        for (const forbidden of FORBIDDEN_KEYS) {
          if (Object.hasOwn(role, forbidden) && !ROLE_KEYS.includes(forbidden)) {
            errors.push(`${at}: verboden sleutel '${forbidden}' is niet toegestaan in configuratie.`);
          }
        }
        roles.push({
          id: role.id,
          label: typeof role.label === "string" ? role.label.trim() : "",
          instructions: typeof role.instructions === "string" ? role.instructions.trim() : "",
          ...(Object.hasOwn(role, "maxRetries") ? { maxRetries: role.maxRetries } : {}),
          ...(Object.hasOwn(role, "timeoutSeconds") ? { timeoutSeconds: role.timeoutSeconds } : {}),
        });
      });
    }
  }

  let workflow = null;
  if (Object.hasOwn(doc, "workflow")) {
    if (!isPlainObject(doc.workflow)) {
      errors.push("'workflow' moet een object zijn.");
    } else {
      const wf = doc.workflow;
      for (const key of badKeys(wf, WORKFLOW_KEYS)) {
        errors.push(`workflow: onbekende of verboden sleutel '${key}'.`);
      }
      for (const key of WORKFLOW_KEYS) {
        if (!Object.hasOwn(wf, key)) errors.push(`workflow: verplichte sleutel '${key}' ontbreekt.`);
      }
      if (Object.hasOwn(wf, "stages")) {
        if (!Array.isArray(wf.stages) || wf.stages.length === 0 || wf.stages.length > MAX_STAGES) {
          errors.push(`workflow.stages moet een lijst van 1 tot en met ${MAX_STAGES} fasen zijn.`);
        } else {
          const seenStages = new Set();
          for (const stage of wf.stages) {
            if (typeof stage !== "string" || !WORKFLOW_STAGES.includes(stage)) {
              errors.push(`workflow.stages bevat een ongeldige fase: ${JSON.stringify(stage)}.`);
            } else if (seenStages.has(stage)) {
              errors.push(`workflow.stages bevat een dubbele fase: '${stage}'.`);
            } else {
              seenStages.add(stage);
            }
          }
        }
      }
      if (Object.hasOwn(wf, "maxReviewRounds") && (!isPositiveInteger(wf.maxReviewRounds) || wf.maxReviewRounds > MAX_RETRIES_LIMIT)) {
        errors.push(`workflow.maxReviewRounds moet een geheel getal zijn van 0 tot en met ${MAX_RETRIES_LIMIT}.`);
      }
      workflow = {
        stages: Array.isArray(wf.stages) ? [...wf.stages] : [],
        maxReviewRounds: wf.maxReviewRounds,
      };
    }
  }

  if (errors.length) return { ok: false, errors };

  const config = deepFreeze({
    schemaVersion: AGENT_ROLES_SCHEMA_VERSION,
    roles,
    workflow,
  });
  return { ok: true, config };
}

/**
 * Parseert JSON-tekst en valideert. Gooit nooit; geeft altijd een resultaatobject.
 */
export function parseAgentRolesConfig(jsonText) {
  return validateAgentRolesConfig(String(jsonText ?? ""));
}

/**
 * Levert de configuratie of gooit een Error. Gebruik dit alleen waar fail-closed
 * gedrag gewenst is (bijvoorbeeld bij het opstarten van een orkestrator).
 */
export function loadAgentRolesConfig(input) {
  const result = validateAgentRolesConfig(input);
  if (!result.ok) {
    throw new Error("Ongeldige rolconfiguratie: " + result.errors.join(" "));
  }
  return result.config;
}
