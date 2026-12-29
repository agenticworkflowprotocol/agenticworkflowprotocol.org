// Lint rules for workflow input declarations (v1 spec 5.3).

// Equality of two JSON values. Written out instead of node:util, so that the rules also run in a
// browser (the validator package bundles this module).
function sameJson(a, b) {
  if (a === b) return true;
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  const keys = Object.keys(a);
  return keys.length === Object.keys(b).length && keys.every(key => Object.hasOwn(b, key) && sameJson(a[key], b[key]));
}

/** Why a default value is not an allowed value of its own input, or undefined if it is. */
function defaultProblem(input) {
  const { default: value, pattern } = input;
  if (Array.isArray(input.enum) && !input.enum.some(allowed => sameJson(allowed, value))) {
    return 'is not one of the enum values';
  }
  if (input.type !== 'string' || typeof pattern !== 'string' || typeof value !== 'string') return undefined;
  try {
    return new RegExp(pattern, 'u').test(value) ? undefined : 'does not match pattern';
  } catch {
    return undefined; // reported as input.pattern-invalid
  }
}

/**
 * 5.3: inputs are validated against their declaration before an execution starts, and a default is
 * the value of an input that was not supplied. A default outside `enum` or `pattern` therefore
 * blocks every execution that relies on it (runtime rule; lint only).
 * @param {object} input one entry of `spec.inputs`
 * @param {string} path JSON Pointer of the entry
 * @param {(code: string, section: string, path: string, message: string) => void} warn
 */
export function checkInputDefault(input, path, warn) {
  if (input.default === undefined) return;
  const problem = defaultProblem(input);
  if (problem) warn('lint.input-default-not-allowed', '5.3', `${path}/default`, `default of input "${input.name}" ${problem}; executions that use the default would not start`);
}
