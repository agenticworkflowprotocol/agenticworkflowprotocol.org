// Lint rules for step retries against the nested budgets (v1 spec 5.6.1 and 5.7). The error
// `retries.exceeds-budget` of semantic.mjs compares the workflow and the step level only; what it
// leaves out is reported here as warnings, because v1 accepted these manifests (v1 spec 14).

const maxRetriesOf = budget => budget?.resources?.maxRetries;

/**
 * @param {object} step a step with `retries`
 * @param {{workflowBudget?: object, agent?: object}} context the workflow budget and the step's agent entry
 * @param {string} path JSON Pointer of the step's `retries`
 * @param {(code: string, section: string, path: string, message: string) => void} warn
 */
export function checkStepRetries(step, { workflowBudget, agent }, path, warn) {
  if (step.retries === undefined || step.retries === 0) return;
  // The budget of a referenced Agent lives in another manifest (5.4.2); it may set maxRetries.
  if (agent?.ref !== undefined) return;
  const agentLimit = maxRetriesOf(agent?.budget);
  const otherLimits = [maxRetriesOf(workflowBudget), maxRetriesOf(step.budget)].filter(v => v !== undefined);
  if (agentLimit === undefined && otherLimits.length === 0) {
    warn('lint.retries-without-max-retries', '5.7', path, `retries (${step.retries}) without budget.resources.maxRetries on any level: section 5.7 gives maxRetries the default 0, section 5.6.1 limits retries only "if set"; set maxRetries so that every runtime retries`);
    return;
  }
  // Above the workflow or step limit the manifest is already rejected (retries.exceeds-budget).
  const rejected = otherLimits.some(limit => step.retries > limit);
  if (agentLimit !== undefined && step.retries > agentLimit && !rejected) {
    warn('lint.retries-exceed-agent-budget', '5.7', path, `retries (${step.retries}) exceed budget.resources.maxRetries (${agentLimit}) of agent "${agent.id}"; limits are nested and the minimum applies`);
  }
}
