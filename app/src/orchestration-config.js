const MAX_DOCUMENT_BYTES = 64 * 1024;
const MAX_ROLES = 20;
const CAPABILITIES = new Set(["research", "planning", "implementation", "review", "testing", "synthesis"]);
const OUTPUT_FORMATS = new Set(["markdown", "json", "patch"]);
const TOP_KEYS = new Set(["schemaVersion", "configId", "roles"]);
const ROLE_KEYS = new Set(["id", "name", "purpose", "capabilities", "outputFormat", "retryPolicy"]);
const RETRY_KEYS = new Set(["maxAttempts", "initialDelayMs", "maxDelayMs", "maxElapsedMs"]);

function fail(path, message) {
  return { ok: false, error: `${path}: ${message}` };
}

function isPlainObject(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

function hasOnlyKeys(value, allowed) {
  return Object.keys(value).every((key) => allowed.has(key));
}

function boundedInteger(value, min, max) {
  return Number.isInteger(value) && value >= min && value <= max;
}

function deepFreeze(value) {
  if (value && typeof value === "object" && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const child of Object.values(value)) deepFreeze(child);
  }
  return value;
}

/**
 * Validates a data-only agent role bundle. This is intentionally not an
 * authorization mechanism: capabilities are descriptive labels only.
 */
export function validateAgentRoleConfig(input) {
  let parsed = input;
  if (typeof input === "string") {
    if (new TextEncoder().encode(input).byteLength > MAX_DOCUMENT_BYTES) {
      return fail("config", "document exceeds 64 KiB");
    }
    try {
      parsed = JSON.parse(input);
    } catch {
      return fail("config", "invalid JSON");
    }
  } else {
    let serialized;
    try { serialized = JSON.stringify(input); } catch {
      return fail("config", "value cannot be serialized as JSON");
    }
    if (!serialized || new TextEncoder().encode(serialized).byteLength > MAX_DOCUMENT_BYTES) {
      return fail("config", "document is empty or exceeds 64 KiB");
    }
  }

  if (!isPlainObject(parsed)) return fail("config", "must be a JSON object");
  if (!hasOnlyKeys(parsed, TOP_KEYS)) return fail("config", "contains unknown fields");
  if (parsed.schemaVersion !== 1) return fail("schemaVersion", "must equal 1");
  if (typeof parsed.configId !== "string" || !/^[a-z][a-z0-9-]{2,63}$/.test(parsed.configId)) {
    return fail("configId", "must be a 3–64 character lowercase identifier");
  }
  if (!Array.isArray(parsed.roles) || parsed.roles.length < 1 || parsed.roles.length > MAX_ROLES) {
    return fail("roles", "must contain between 1 and 20 roles");
  }

  const seen = new Set();
  for (let i = 0; i < parsed.roles.length; i += 1) {
    const role = parsed.roles[i];
    const path = `roles[${i}]`;
    if (!isPlainObject(role)) return fail(path, "must be an object");
    if (!hasOnlyKeys(role, ROLE_KEYS)) return fail(path, "contains unknown fields");
    if (typeof role.id !== "string" || !/^[a-z][a-z0-9-]{1,39}$/.test(role.id)) {
      return fail(`${path}.id`, "invalid role identifier");
    }
    if (seen.has(role.id)) return fail(`${path}.id`, "duplicate role identifier");
    seen.add(role.id);
    if (typeof role.name !== "string" || !role.name.trim() || role.name.length > 80) {
      return fail(`${path}.name`, "must be a non-empty string of at most 80 characters");
    }
    if (typeof role.purpose !== "string" || !role.purpose.trim() || role.purpose.length > 500) {
      return fail(`${path}.purpose`, "must be a non-empty string of at most 500 characters");
    }
    if (!Array.isArray(role.capabilities) || role.capabilities.length < 1 || role.capabilities.length > 6 ||
        role.capabilities.some((capability) => typeof capability !== "string" || !CAPABILITIES.has(capability)) ||
        new Set(role.capabilities).size !== role.capabilities.length) {
      return fail(`${path}.capabilities`, "contains unsupported or duplicate capability labels");
    }
    if (!OUTPUT_FORMATS.has(role.outputFormat)) return fail(`${path}.outputFormat`, "unsupported output format");
    if (!isPlainObject(role.retryPolicy) || !hasOnlyKeys(role.retryPolicy, RETRY_KEYS)) {
      return fail(`${path}.retryPolicy`, "must contain only bounded retry fields");
    }
    const retry = role.retryPolicy;
    if (!boundedInteger(retry.maxAttempts, 1, 5) ||
        !boundedInteger(retry.initialDelayMs, 100, 30_000) ||
        !boundedInteger(retry.maxDelayMs, retry.initialDelayMs, 120_000) ||
        !boundedInteger(retry.maxElapsedMs, retry.maxDelayMs, 300_000)) {
      return fail(`${path}.retryPolicy`, "retry values are outside safe bounds or inconsistent");
    }
  }

  const safeCopy = JSON.parse(JSON.stringify(parsed));
  return { ok: true, config: deepFreeze(safeCopy) };
}

export function parseAgentRoleConfig(jsonText) {
  return validateAgentRoleConfig(jsonText);
}
