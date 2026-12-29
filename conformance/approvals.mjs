// Lint rules for human approval (v1 spec 7.6, 8.1, 8.2): approval objects that nobody can satisfy,
// approval steps that declare outputs, and approval steps whose condition reads a step output.
// The published v1 checker accepted all of them, so they are warnings (v1 spec 14).

import { parseCondition } from './conditions.mjs';

const hasApprovers = approval => (approval?.approvers ?? []).length > 0;

function withoutApprovers(warn, path, what) {
  warn('lint.approval-without-approvers', '7.6', path, `${what} names no approvers: the specification does not say who may approve, so the request cannot be granted portably`);
}

/** 7.6: an approval step, and a workflow approval object with `requiredFor`, name approvers. */
export function checkWorkflowApprovers(spec, { warn, ptr }) {
  if ((spec.approval?.requiredFor ?? []).length > 0 && !hasApprovers(spec.approval)) {
    withoutApprovers(warn, ptr('spec', 'approval'), 'spec.approval with requiredFor');
  }
  (spec.workflow ?? []).forEach((step, i) => {
    if (step.type === 'approval' && !hasApprovers(step.approval)) {
      withoutApprovers(warn, ptr('spec', 'workflow', i, 'approval'), `approval step "${step.id}"`);
    }
  });
}

/** 8.2: a rule with effect `requireApproval` names approvers. */
export function checkRuleApprovers(rules, { warn, ptr }) {
  rules.forEach((rule, i) => {
    if (rule.effect === 'requireApproval' && !hasApprovers(rule.approval)) {
      withoutApprovers(warn, ptr('spec', 'rules', i, 'approval'), `rule "${rule.id}" with effect requireApproval`);
    }
  });
}

/** 5.6.4: approval steps produce no outputs. */
function checkApprovalStepOutputs(step, base, { warn, ptr }) {
  if ((step.outputs ?? []).length > 0) {
    warn('lint.approval-step-outputs', '5.6.4', ptr(...base, 'outputs'), `approval step "${step.id}" declares outputs; approval steps produce no outputs`);
  }
}

/**
 * 5.6.3 rule 3 and section 12: a condition is evaluated before the approval, and a skipped step
 * counts as completed for its dependents. If the condition of an approval step reads a step
 * output, the step that wrote the output decides whether the gate exists.
 */
function checkApprovalStepCondition(step, base, { warn, ptr }) {
  if (typeof step.when !== 'string') return;
  const parsed = parseCondition(step.when);
  const read = parsed.ok ? parsed.paths.find(p => p.root === 'steps') : undefined;
  if (read) {
    warn('lint.approval-condition-on-step-output', '12', ptr(...base, 'when'), `the condition of approval step "${step.id}" reads steps.${read.stepId}.outputs.${read.name}: a value that a step produced can skip the approval, and the steps that depend on it still run`);
  }
}

/** The lint rules of every approval step of a workflow. */
export function checkApprovalSteps(steps, report) {
  steps.forEach((step, i) => {
    if (step.type !== 'approval') return;
    checkApprovalStepOutputs(step, ['spec', 'workflow', i], report);
    checkApprovalStepCondition(step, ['spec', 'workflow', i], report);
  });
}
