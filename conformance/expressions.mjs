// Expression references (`${{ <reference> }}`, spec 3.9): finding them in a string, and the lint
// rule for a manifest of kind Agent, which has no steps.

const EXPRESSION_RE = /\$\{\{([\s\S]*?)\}\}/g;

/** The references of every `${{ }}` in a string, trimmed; none for values that are not strings. */
export function expressionReferences(value) {
  if (typeof value !== 'string') return [];
  return [...value.matchAll(EXPRESSION_RE)].map(m => m[1].trim());
}

/**
 * v1 spec 3.9: `steps.<id>` is only valid in a step that depends on <id>, and `forEach.*` only in
 * a step that declares forEach. An Agent has neither, so both can never resolve in its only
 * expression-enabled field, `permissions.tools.*.resources`. The published v1 checker accepted
 * them, so this is a warning (v1 spec 14).
 * @param {object | undefined} permissions `spec.permissions` of the Agent
 * @param {{warn: Function, ptr: Function}} report diagnostic sink and JSON Pointer builder
 */
export function checkAgentExpressions(permissions, { warn, ptr }) {
  for (const [action, tool] of Object.entries(permissions?.tools ?? {})) {
    (tool.resources ?? []).forEach((resource, i) => {
      const path = ptr('spec', 'permissions', 'tools', action, 'resources', i);
      for (const ref of expressionReferences(resource)) {
        if (ref.startsWith('steps.')) warn('lint.agent-step-reference', '3.9', path, `reference to ${ref} in an Agent, which has no steps; it cannot resolve`);
        if (ref.startsWith('forEach.')) warn('lint.agent-iteration-reference', '3.9', path, `${ref} is only allowed in task and env of a step that declares forEach; an Agent has no steps`);
      }
    });
  }
}
