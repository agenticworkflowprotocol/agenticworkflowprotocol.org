// Migration of a v1alpha4 manifest to v1alpha5 (spec v1alpha5 section 14.4): policy shorthands
// become enums, rule conditions become match expressions, durations lose the units d, w and y, and
// the audit retention becomes a number of days. Pure functions on parsed documents.

const V1ALPHA5 = 'awp.agenticworkflowprotocol.org/v1alpha5';

const isObj = v => v !== null && typeof v === 'object' && !Array.isArray(v);

const HOURS_PER_UNIT = { d: 24, w: 168, y: 8760 };
const MS_PER_UNIT = { ms: 1, s: 1000, m: 60_000, h: 3_600_000, d: 86_400_000, w: 604_800_000, y: 31_536_000_000 };
const DURATION_RE = /^([0-9]+(ms|s|m|h|d|w|y))+$/;
const DURATION_PART_RE = /([0-9]+)(ms|s|m|h|d|w|y)/g;
// Fields whose value is a duration, wherever they appear in a manifest of v1alpha4.
const DURATION_FIELDS = new Set(['timeout', 'maxDuration', 'startingDeadline']);
// Values whose keys are data, not field names: never scanned for duration fields.
const OPAQUE_FIELDS = new Set(['default', 'enum', 'filter', 'env', 'labels', 'annotations', 'extensions', 'inputs', 'answerSchema']);

// v1alpha4 shorthand -> [group, field] of the v1alpha5 enum.
const SHORTHANDS = [
  ['git', 'allowPush', 'git', 'push'],
  ['git', 'allowForcePush', 'git', 'forcePush'],
  ['merge', 'allow', 'git', 'merge'],
  ['pullRequest', 'allowCreate', 'pullRequest', 'create'],
  ['production', 'allow', 'production', 'deploy'],
];
const OPERATOR_OF = { equals: 'in', notEquals: 'notIn' };

/** `1w2d` -> `216h`: the units d, w and y are summed into hours, the other parts are kept. */
export function migrateDuration(text) {
  if (typeof text !== 'string' || !DURATION_RE.test(text)) return text;
  let hours = 0;
  let rest = '';
  for (const [, amount, unit] of text.matchAll(DURATION_PART_RE)) {
    if (unit in HOURS_PER_UNIT) hours += Number(amount) * HOURS_PER_UNIT[unit];
    else if (unit === 'h') hours += Number(amount);
    else rest += amount + unit;
  }
  return (hours ? `${hours}h` : '') + rest;
}

/** A minimum retention as whole days, rounded up: `7y` -> 2555, `36h` -> 2. */
export function retentionDays(text) {
  if (typeof text !== 'string' || !DURATION_RE.test(text)) return undefined;
  let ms = 0;
  for (const [, amount, unit] of text.matchAll(DURATION_PART_RE)) ms += Number(amount) * MS_PER_UNIT[unit];
  return Math.max(1, Math.ceil(ms / MS_PER_UNIT.d));
}

function migrateDurations(node) {
  if (Array.isArray(node)) return node.map(migrateDurations);
  if (!isObj(node)) return node;
  return Object.fromEntries(Object.entries(node).map(([key, value]) => {
    if (OPAQUE_FIELDS.has(key)) return [key, value];
    return [key, DURATION_FIELDS.has(key) ? migrateDuration(value) : migrateDurations(value)];
  }));
}

function migrateAudit(audit, notes) {
  const { duration, ...retention } = audit.retention ?? {};
  if (duration === undefined) return audit;
  const days = retentionDays(duration);
  notes.push(`spec.audit.retention.duration "${duration}" became retention.days ${days} (a minimum, rounded up to whole days)`);
  return { ...audit, retention: { days, ...retention } };
}

function migratePolicies(policies, notes) {
  const out = {};
  const set = (group, field, value) => { out[group] = { ...(out[group] ?? {}), [field]: value }; };
  for (const [oldGroup, oldField, group, field] of SHORTHANDS) {
    const value = policies[oldGroup]?.[oldField];
    if (value === false) set(group, field, 'deny');
    else if (value === true) notes.push(`spec.policies.${oldGroup}.${oldField}: true was removed; it added no rule and granted nothing`);
  }
  for (const group of ['git', 'pullRequest', 'merge', 'production']) {
    const target = group === 'merge' ? 'git' : group;
    if (policies[group]?.extensions) set(target, 'extensions', { ...(out[target]?.extensions ?? {}), ...policies[group].extensions });
  }
  if (policies.include) out.include = policies.include;
  if (policies.extensions) out.extensions = policies.extensions;
  return out;
}

/** `{attr: {in: [...], gt: v, extensions}}` -> one match expression per operator. */
function migrateCondition(when) {
  if (!isObj(when)) return when;
  return Object.entries(when).flatMap(([key, operators]) => {
    const { extensions, ...rest } = operators;
    return Object.entries(rest).map(([operator, value], i) => ({
      key,
      operator: OPERATOR_OF[operator] ?? operator,
      values: (Array.isArray(value) ? value : [value]).map(String),
      ...(extensions && i === 0 ? { extensions } : {}),
    }));
  });
}

const EXACT_VERSION_RE = /^\d+\.\d+\.\d+([-+].*)?$/;

/** Notes for what the security profile of v1alpha5 rejects and migration cannot add (spec 3.13). */
function pinNotes(spec, notes) {
  (spec.workflow ?? []).forEach(step => {
    const call = step.workflow;
    if (isObj(call) && call.digest === undefined && !EXACT_VERSION_RE.test(call.version ?? '')) {
      notes.push(`step "${step.id}": the workflow step has no exact version or digest; the security profile rejects it (spec 3.13)`);
    }
  });
}

/**
 * Migrate one parsed v1alpha4 manifest. Returns { document, notes }; `notes` lists changes an
 * author should review.
 */
export function migrateV1alpha4ToV1alpha5(doc) {
  const notes = [];
  const spec = migrateDurations(structuredClone(doc.spec ?? {}));
  if (doc.kind === 'Workflow') {
    if (isObj(spec.audit)) spec.audit = migrateAudit(spec.audit, notes);
    if (isObj(spec.policies)) spec.policies = migratePolicies(spec.policies, notes);
    pinNotes(spec, notes);
  }
  if (doc.kind === 'Policy' && Array.isArray(spec.rules)) {
    spec.rules = spec.rules.map(rule => (isObj(rule) ? { ...rule, when: migrateCondition(rule.when) } : rule));
  }
  return { document: { ...doc, apiVersion: V1ALPHA5, spec }, notes };
}
