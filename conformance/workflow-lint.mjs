// Lint rules of a v1 Workflow that were added after v1 was published. v1 changes only
// backwards-compatibly (v1 spec 14): a manifest that was valid stays valid, so every finding here
// is a warning with a `lint.` code, never an error. The alpha versions are frozen and do not get
// these rules.

import { checkActionKeys } from './action-keys.mjs';
import { checkApprovalSteps, checkWorkflowApprovers } from './approvals.mjs';
import { checkDataPolicyNames } from './data-policy.mjs';
import { checkInputStepOutputs } from './human-input.mjs';
import { checkInputDefault } from './inputs.mjs';
import { checkWorkflowStepVersion } from './references.mjs';
import { checkStepRetries } from './retries.mjs';

/** Names of the declared inputs and of every step output, including the implicit `answer`. */
function declaredNames(spec, steps) {
  const outputs = steps.flatMap(step => [...(step.outputs ?? []).map(o => o.name), ...(step.type === 'input' ? ['answer'] : [])]);
  return { inputNames: new Set((spec.inputs ?? []).map(input => input.name)), outputNames: new Set(outputs) };
}

function checkSteps(spec, steps, report) {
  const agentsById = new Map((spec.agents ?? []).map(agent => [agent.id, agent]));
  steps.forEach((step, i) => {
    const base = ['spec', 'workflow', i];
    checkStepRetries(step, { workflowBudget: spec.budget, agent: agentsById.get(step.agent) }, report.ptr(...base, 'retries'), report.warn);
    if (step.type === 'input') checkInputStepOutputs(step, base, report);
    if (step.type === 'workflow') checkWorkflowStepVersion(step, base, report);
  });
  checkApprovalSteps(steps, report);
}

/**
 * @param {object} spec `spec` of a v1 Workflow that passed the structural schema
 * @param {{warn: Function, ptr: Function}} report diagnostic sink and JSON Pointer builder
 */
export function checkWorkflowLint(spec, report) {
  const steps = spec.workflow ?? [];
  (spec.inputs ?? []).forEach((input, i) => checkInputDefault(input, report.ptr('spec', 'inputs', i), report.warn));
  checkSteps(spec, steps, report);
  checkWorkflowApprovers(spec, report);
  checkDataPolicyNames(spec.dataPolicy, declaredNames(spec, steps), report);
  checkActionKeys(spec, report);
}
