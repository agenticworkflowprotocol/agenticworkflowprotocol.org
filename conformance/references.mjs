// Semantic rule for references in v1alpha5 (spec 3.13 rule 4): under the security profile,
// references to behaviour that authors write carry a version or a digest.

const EXACT_VERSION_RE = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(-[0-9A-Za-z.-]+)?(\+[0-9A-Za-z.-]+)?$/;

const pinned = reference => reference.version !== undefined || reference.digest !== undefined;

function unpinned(c, path, what) {
  c.err('security.reference-pin', '3.13', path, `${what} MUST carry a version or a digest under the security profile`);
}

/** References of an agent entry or of an Agent manifest. `base` points to the object. */
export function checkAgentReferencePins(agent, base, c) {
  if (agent.ref && !pinned(agent.ref)) unpinned(c, c.ptr(...base, 'ref'), 'an agent reference');
  if (agent.promptRef && !pinned(agent.promptRef)) unpinned(c, c.ptr(...base, 'promptRef'), 'a prompt reference');
}

/** The child of a workflow step: an exact version or a digest; a range alone is not a pin. */
export function checkWorkflowStepPin(step, base, c) {
  const call = step.workflow;
  if (!call || call.digest !== undefined) return;
  if (typeof call.version !== 'string' || !EXACT_VERSION_RE.test(call.version)) {
    c.err('security.reference-pin', '5.6.6', c.ptr(...base, 'workflow'), 'a workflow step MUST carry an exact version or a digest under the security profile; a range is not a pin');
  }
}

// The range grammar most SemVer libraries share (comparators, caret, tilde, x-ranges, hyphen
// ranges, alternatives with ||). Spec 5.6.6 says "a SemVer range" and gives `^0.5.0`; Semantic
// Versioning 2.0.0 itself defines no ranges.
const NUMBER = '(?:0|[1-9]\\d*)';
const WILDCARD_OR_NUMBER = `(?:[xX*]|${NUMBER})`;
const QUALIFIER = '(?:-[0-9A-Za-z-]+(?:\\.[0-9A-Za-z-]+)*)?(?:\\+[0-9A-Za-z-]+(?:\\.[0-9A-Za-z-]+)*)?';
const PARTIAL = `${WILDCARD_OR_NUMBER}(?:\\.${WILDCARD_OR_NUMBER}(?:\\.${WILDCARD_OR_NUMBER}${QUALIFIER})?)?`;
const COMPARATOR_RE = new RegExp(`^(?:[~^]|[<>]=?|=)?${PARTIAL}$`);
const HYPHEN_RANGE_RE = new RegExp(`^${PARTIAL} - ${PARTIAL}$`);

/** One alternative of a range: a hyphen range, or comparators separated by spaces. */
function isComparatorSet(text) {
  const set = text.trim();
  if (HYPHEN_RANGE_RE.test(set)) return true;
  // An operator may be followed by spaces (">= 1.2.0").
  const comparators = set.replace(/([<>=~^])\s+/g, '$1').split(/\s+/);
  return set !== '' && comparators.every(comparator => COMPARATOR_RE.test(comparator));
}

const isVersionRange = text => text.split('||').every(isComparatorSet);

/**
 * 5.6.6 (v1): `workflow.version` is an exact version or a range. The schema types it as a
 * non-empty string and the text does not define the range grammar, so a value that is neither is
 * a warning: no child version can satisfy it on a runtime that reads it as a range.
 */
export function checkWorkflowStepVersion(step, base, c) {
  const version = step.workflow?.version;
  if (typeof version !== 'string' || isVersionRange(version)) return;
  c.warn('lint.workflow-version-not-a-range', '5.6.6', c.ptr(...base, 'workflow', 'version'), `"${version}" is neither an exact SemVer version nor a range of comparators (for example ^0.5.0, >=1.2.0 <2.0.0, 1.x)`);
}
