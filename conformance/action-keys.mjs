// Lint rule for action keys (v1 spec 5.5.3, 5.5.4): a key in `permissions.tools` or
// `approval.requiredFor` that no action of the workflow can match, for example a misspelt
// `prodution.deploy`, silently removes the rule it was written for.
//
// The rule is only decidable where the manifest shows every action the workflow can perform.
// Identifiers of built-in tools other than `shell` are implementation-defined (5.5.3), and the tool
// sources of a referenced Agent live in another manifest (5.4.2); a workflow with either is not
// checked. Agent and Policy manifests do not declare servers and are not checked either.

const WELL_KNOWN_ACTIONS = ['shell.execute', 'git.push', 'git.forcePush', 'git.merge', 'pullRequest.create', 'production.deploy', 'external.communication', 'workflow.start'];
const SHELL_TOOL = 'shell';

const isObj = v => v !== null && typeof v === 'object' && !Array.isArray(v);

/** Whether the manifest hides actions: implementation-defined identifiers or tools of another manifest. */
function hasOpenVocabulary(spec) {
  const agents = spec.agents ?? [];
  const builtin = source => source.type === 'builtin' && source.name !== SHELL_TOOL;
  if (agents.some(agent => agent.ref !== undefined || (agent.tools ?? []).some(builtin))) return true;
  return (spec.workflow ?? []).some(step => step.type === 'tool' && step.tool?.server === undefined);
}

/** MCP servers the workflow can call: declared ones and those left to runtime binding (5.5.1). */
function serverNames(spec) {
  const fromSources = (spec.agents ?? []).flatMap(agent => agent.tools ?? []).filter(source => source.type === 'mcp').map(source => source.server);
  const fromSteps = (spec.workflow ?? []).filter(step => step.type === 'tool').map(step => step.tool?.server);
  const httpApis = new Set((spec.httpApis ?? []).map(api => api.name));
  return [...(spec.mcpServers ?? []).map(server => server.name), ...fromSources, ...fromSteps].filter(name => typeof name === 'string' && !httpApis.has(name));
}

/**
 * What a key can match: exact identifiers (well-known actions, groups and their members, HTTP
 * operations, messages to remote agents) and the prefixes of MCP servers, whose tools the manifest
 * does not list.
 */
function actionVocabulary(spec) {
  const groups = isObj(spec.actionGroups) ? spec.actionGroups : {};
  const operations = (spec.httpApis ?? []).flatMap(api => (api.operations ?? []).map(op => `${api.name}.${op.name}`));
  const remote = (spec.agents ?? []).filter(agent => agent.protocol === 'a2a').map(agent => `a2a.${agent.id}.send`);
  return {
    identifiers: new Set([...WELL_KNOWN_ACTIONS, ...Object.keys(groups), ...Object.values(groups).flat(), ...operations, ...remote]),
    prefixes: new Set(serverNames(spec)),
  };
}

function matchesVocabulary(key, { identifiers, prefixes }) {
  if (prefixes.has(key.split('.')[0])) return true;
  if (!key.endsWith('.*')) return identifiers.has(key);
  const prefix = key.slice(0, -1);
  return [...identifiers].some(identifier => identifier.startsWith(prefix));
}

/** Every action key of the workflow with its JSON pointer parts. */
function actionKeys(spec) {
  const fromPermissions = (permissions, base) => Object.keys(permissions?.tools ?? {}).map(key => ({ key, parts: [...base, 'tools', key] }));
  return [
    ...(spec.approval?.requiredFor ?? []).map((key, i) => ({ key, parts: ['spec', 'approval', 'requiredFor', i] })),
    ...fromPermissions(spec.permissions, ['spec', 'permissions']),
    ...(spec.agents ?? []).flatMap((agent, i) => fromPermissions(agent.permissions, ['spec', 'agents', i, 'permissions'])),
  ];
}

/**
 * @param {object} spec `spec` of a Workflow
 * @param {{warn: Function, ptr: Function}} report
 */
export function checkActionKeys(spec, { warn, ptr }) {
  if (hasOpenVocabulary(spec)) return;
  const vocabulary = actionVocabulary(spec);
  for (const { key, parts } of actionKeys(spec)) {
    if (!matchesVocabulary(key, vocabulary)) {
      warn('lint.action-key-unmatched', '5.5.4', ptr(...parts), `"${key}" matches no action of this workflow: it is no well-known action, no action group or member of one, and no tool of an MCP server or operation of an HTTP API that the workflow uses`);
    }
  }
}
