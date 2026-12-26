---
title: "v1: what's new"
description: "Informative overview of v1, the stable API version: what it adds to v1alpha4 (tool steps, schemas, references by name, the kind Model, a new policy syntax and durations) and what the stability promise means."
---
This page explains what [v1](/specification/v1/), the stable API version, contains that `v1alpha4`,
the last current draft, did not. It is informative: it adds no requirement, and where it differs
from the specification, the specification decides. Coming from an alpha version? See
[Migrating to v1](/specification/migrating-to-v1/).

`v1` has exactly the content of `v1alpha5`; only `apiVersion` differs
([spec 14.5](/specification/v1/#145-changes-from-v1alpha5)). So "new" on this page means: new
compared with `v1alpha4`. The normative change list is
[spec 14.4](/specification/v1/#144-changes-from-v1alpha4).

| Change | Field | Specification | AEP | Compatible with `v1alpha4`? |
| --- | --- | --- | --- | --- |
| Tool steps | `type: tool` | [spec 5.6.7](/specification/v1/#567-tool-steps) | [AEP-0012](https://github.com/agenticworkflowprotocol/agenticworkflowprotocol.org/blob/main/aep/0012-tool-steps.md) | addition |
| Schemas | `spec.schemas`, `outputs[].schema`, `argsSchema` | [spec 5.9](/specification/v1/#59-schemas) | [AEP-0003](https://github.com/agenticworkflowprotocol/agenticworkflowprotocol.org/blob/main/aep/0003-typed-handoffs.md) (in part) | addition |
| References by name | `{name, version?, digest?}` | [spec 3.13](/specification/v1/#313-references) | [AEP-0029](https://github.com/agenticworkflowprotocol/agenticworkflowprotocol.org/blob/main/aep/0029-references-by-name.md) | names must be DNS-1123 labels |
| Kind `Model` | `kind: Model`, `model.ref` | [spec 6.1](/specification/v1/#61-kind-model), [5.4.3](/specification/v1/#543-model-object) | [AEP-0030](https://github.com/agenticworkflowprotocol/agenticworkflowprotocol.org/blob/main/aep/0030-model-kind.md) | addition |
| Policy syntax | shorthand enums, match expressions | [spec 8.1](/specification/v1/#81-workflow-policies), [8.3](/specification/v1/#83-conditions) | [AEP-0032](https://github.com/agenticworkflowprotocol/agenticworkflowprotocol.org/blob/main/aep/0032-policy-syntax.md) | no, converted by `migrate` |
| Durations | `ms`, `s`, `m`, `h` only | [spec 3.6](/specification/v1/#36-durations) | [AEP-0033](https://github.com/agenticworkflowprotocol/agenticworkflowprotocol.org/blob/main/aep/0033-durations.md) | no, converted by `migrate` |

Conditional steps (`when`) and workflow steps (`type: workflow`) came with `v1alpha4` and are part
of `v1` unchanged, apart from the `version` of a workflow step
([v1alpha4: what's new](/specification/v1alpha4-whats-new/), [References by name](#references-by-name)).

## The stability promise

`v1` is the first version with a compatibility promise
([spec 14](/specification/v1/#14-versioning), [Versioning](/specification/versioning/)):

- A manifest that is valid `v1` today stays valid, with the same meaning.
- `v1` gets only backwards-compatible changes: new optional fields, new enumeration values and
  clarifications. A runtime that does not know a new field rejects the manifest; it never ignores it.
- An incompatible change needs a new major API version (`v2alpha1`).
- The alpha versions stay published unchanged and get no further changes.

What the promise is not: `v1` was published by decision of the project lead without a beta phase,
before independent implementations, a runtime conformance test suite or an external review exist
([decision D26](https://github.com/agenticworkflowprotocol/agenticworkflowprotocol.org/blob/main/docs/decisions.md#d26-v1-is-the-stable-api-version)).
No implementation is conformant to `v1` at the time of writing. The reason for the decision is that
tools and integrations need a fixed `apiVersion` to build on.

## Tool steps

A step with `type: tool` calls **exactly one tool with declared arguments and invokes no model**.

- **`tool.server`** names an MCP server of `spec.mcpServers`, **`tool.name`** the tool; without
  `server` the name is a built-in tool of the runtime.
- **`args`** is a JSON object. Its strings may contain expressions. A string that is exactly one
  expression is replaced by the referenced value with its JSON type when that value is an input or
  an output with a schema; otherwise it is rendered as text.
- **`argsSchema`** is a schema the rendered arguments must satisfy before the tool is called.
- **No agent.** A tool step names no agent and needs no tool source. Its action
  (`<server>.<name>`) is governed by the workflow's permissions, policies, approvals and budgets
  and produces the same `tool.*` events, with `stepId` and without `agentId`.
- **Outputs.** A tool step with one declared output receives the whole result in it. With several
  outputs the result needs structured content, and each output takes the member of its name.
- **Failure.** A denied action, a tool error (`toolError`) or arguments that do not match
  `argsSchema` (`handoffInvalid`) fail the step. `forEach` is not allowed on a tool step.

Tool steps make a pattern possible that agent steps cannot guarantee: **the model never reaches
the system.** The tool steps of a workflow hold the access; the agent steps between them only
receive and produce data.

## Schemas

A schema states the shape of a value that passes from one step to the next, so that the runtime
checks it instead of a prompt asking for it.

- **`outputs[].schema`** on any step, inline or as `$ref: "#/spec/schemas/<name>"`;
  **`spec.schemas`** holds up to 32 named schemas.
- **The AWP schema subset** of JSON Schema: `type`, `enum`, `const`, `properties`, `required`,
  `additionalProperties`, `items`, length and number limits, `pattern` (with `maxLength`), `anyOf`
  and `$ref`. No remote references, no recursion, fixed size limits.
- **The runtime validates** when the step completes, before a dependent step becomes ready. An
  invalid output fails the step with reason `handoffInvalid` and emits `handoff.invalid`. With
  `onInvalid: retry` an agent step gets one further model turn first. A provider's
  structured-output mode may be used, but it is never the check.
- **Typed values.** An output with a schema keeps its JSON type: expressions can read a field
  (`steps.read.outputs.ticket.id`), and a whole object can be passed as one argument of a tool
  step.

## Example: a model that never reaches the ticket system

The specification example [`ticket-optimizer`](/examples/tool-steps/) reads a ticket with a tool
step, lets an agent without tools rewrite it, and writes the result with a second tool step. The
steps of that workflow:

```yaml
workflow:
  - id: read
    type: tool
    tool: { server: jira, name: getTicket }
    args:
      id: "${{ inputs.ticket }}"
    outputs:
      - name: ticket
        schema: { $ref: "#/spec/schemas/Ticket" }
  - id: optimize
    agent: optimizer
    dependsOn: [read]
    task: "Improve summary and description of this ticket: ${{ steps.read.outputs.ticket }}"
    outputs:
      - name: update
        schema: { $ref: "#/spec/schemas/TicketUpdate" }
        onInvalid: retry
  - id: write
    type: tool
    dependsOn: [read, optimize]
    tool: { server: jira, name: writeTicket }
    args:
      id: "${{ steps.read.outputs.ticket.id }}"
      fields: "${{ steps.optimize.outputs.update }}"
```

The agent `optimizer` has no tool source, so it cannot read or change tickets on its own, whatever
the ticket text tells it to do. The id of the written ticket comes from the first step, not from
the model. The complete manifest, with the schemas, the permissions and `argsSchema`, is on the
[example page](/examples/tool-steps/).

## References by name

Every reference to another manifest has one form
([spec 3.13](/specification/v1/#313-references)):

```yaml
agents:
  - id: analyst
    ref:
      name: cve-analyst
  - id: writer
    model:
      ref:
        name: example-small
```

- **The name resolves.** `name` is the `metadata.name` of the target in the same scope.
- **`version` and `digest` are optional assertions.** If present, the runtime verifies them
  against the resolved target and rejects on a difference (`versionMismatch`, `digestMismatch`);
  a target that cannot be found is `referenceNotFound`.
- **The runtime records what it resolved**: `workflow.started` and the reproducibility record list
  kind, name, version and digest of every resolved reference.
- **Pins under the `security` profile.** References to an agent, a prompt and a child workflow
  need `version` or `digest` there. References to models and policies do not: the platform governs
  them, and the record shows what applied.
- **Workflow steps.** `workflow.version` is now an assertion (an exact version or a range), and
  `workflow.digest` is new. In `v1alpha4` the version was a range that selected a child.

## Kind Model

A `Model` manifest describes one model of one provider: limits, price, approval, defaults and
named parameter profiles, without connection details or credentials. Agents refer to it by name.

<!-- awp-check -->
```yaml
apiVersion: awp.agenticworkflowprotocol.org/v1
kind: Model
metadata:
  name: example-small
spec:
  version: 2.0.0
  owner:
    team: platform-governance
  provider: example-cloud-eu
  name: example-small
  region: EU
  limits:
    contextTokens: 128000
    maxOutputTokens: 16000
  approval:
    status: approved
    expires: "2027-06-30"
  defaults:
    maxOutputTokens: 2048
  profiles:
    extract:
      temperature: 0
```

- **`model.ref`** with an optional **`model.profile`** replaces the inline `provider` and `name`.
- **`model.parameters`** (`maxOutputTokens`, `temperature`, `topP`, `stopSequences`,
  `reasoningEffort`, `seed`) are allowed in both forms. A parameter the runtime cannot apply
  rejects the execution; values above the limits of the `Model` are rejected, never lowered.
- **`modelPolicy.requirements.modelRef: true`** requires that every model of a workflow is a
  reference to a `Model` manifest.
- **Model calls of the runtime.** Every model invocation the runtime makes for an execution on its
  own falls under the model policy, the data policy and the budget and is recorded with its purpose.

## Policy syntax

**Shorthands are enums.** In `v1alpha4` they were booleans, and `true` looked like a grant although
it added no rule. In `v1` a shorthand is `deny` or `requireApproval`, and an absent shorthand adds
no rule:

```yaml
policies:
  git:
    push: requireApproval
    forcePush: deny
    merge: deny
  production:
    deploy: deny
```

The five shorthands are `git.push`, `git.forcePush`, `git.merge`, `pullRequest.create` and
`production.deploy`. `requireApproval` uses the approvers of the workflow's `approval` object.

**Rule conditions are match expressions**, in the form of Kubernetes label selectors:

<!-- awp-check profiles=core,governance -->
```yaml
apiVersion: awp.agenticworkflowprotocol.org/v1
kind: Policy
metadata:
  name: confidential-stays-in-eu
spec:
  version: 1.0.0
  owner:
    team: platform-governance
  rules:
    - id: deny-transfer
      when:
        - key: data.classification
          operator: gte
          values: [confidential]
        - key: destination.region
          operator: notIn
          values: [EU]
      effect: deny
```

All expressions of a rule must hold. Operators are `in` and `notIn`, and `gt`, `gte`, `lt`, `lte`
for `data.classification` and `risk.level`. `equals` and `notEquals` of `v1alpha4` are `in` and
`notIn` with one value.

## Durations

Durations use only the units `ms`, `s`, `m` and `h`, so that Go, Kubernetes and CEL parse them
unchanged: `30s`, `15m`, `1h30m`, `168h`. The units `d`, `w` and `y` are rejected; a week is `168h`.
How long audit data is kept is not a duration but a number of days: `audit.retention.days: 2555`
replaces `audit.retention.duration: 7y`.

## Checklist for authors

- Write new manifests with `apiVersion: awp.agenticworkflowprotocol.org/v1`.
- Convert older manifests with `migrate` and read its notes
  ([Migrating to v1](/specification/migrating-to-v1/)).
- Grant actions with `permissions`; use policy shorthands only to deny or to require approval.
- Give every output that another step parses a `schema`, and every tool step that writes an
  `argsSchema`.
- For the `security` profile, pin references to agents, prompts and child workflows with `version`
  or `digest`.
- Recompute `spec.integrity.digest`: it covers `apiVersion`.

## Checklist for runtime implementers

- Accept `apiVersion: awp.agenticworkflowprotocol.org/v1`; process manifests of other versions
  according to their own `apiVersion`, or reject them (fail closed).
- Tool steps: render `args`, validate `argsSchema`, then evaluate permissions and call the tool;
  never invoke a model. A runtime that does not support tool steps rejects manifests with
  `type: tool`.
- Schemas: validate outputs in the runtime before a dependent step becomes ready; implement
  `handoffInvalid`, `onInvalid: retry` and the event `handoff.invalid`.
- References: resolve by name, verify `version` and `digest`, record the resolved targets, and
  enforce pins under the `security` profile (`referenceNotPinned`).
- Models: resolve `model.ref` and profiles before the start, enforce limits, and put the
  runtime's own model calls under model policy, data policy and budget.
- Policies: evaluate match expressions; an attribute that cannot be determined makes a `deny` or
  `requireApproval` rule apply (fail closed).
- Run the conformance suite: `conformance/v1/index.json` lists every case with its expected
  result.
- State the profiles you support in a conformance statement with `awp: v1`
  ([Conformance](/implementations/conformance/)).

## Added to v1 after publication

`v1` grows only by compatible additions. A checker or runtime that does not know an addition rejects a manifest that uses it; it never ignores it. The list is in [section 14.6](/specification/v1/#146-additions-to-v1) of the specification.

- **HTTP APIs** (`spec.httpApis`, [section 5.5.5](/specification/v1/#555-http-apis), AEP-0034, decision D27): a workflow declares REST endpoints with a base URL, a credential reference and operations with a fixed method and path. A tool step calls an operation by name, without a model and without an MCP server. The profile is `http`. Example: [Tool steps](/examples/tool-steps/). The project lead accepted the AEP without the external review; no runtime executes HTTP APIs yet.

## Proposed on top of v1

The open AEPs were written against the alpha versions; none of them is applied to the text, schema
or conformance suite of `v1`, and their fields are rejected by the checker. An open AEP can join
`v1` only as a backwards-compatible addition; otherwise it targets `v2alpha1`. The full list with
status is in the [specification overview](https://github.com/agenticworkflowprotocol/agenticworkflowprotocol.org/blob/main/spec/README.md#roadmap-proposed-changes).
