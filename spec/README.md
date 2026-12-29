# AWP specification

This directory contains the normative text of the Agentic Workflow Protocol (AWP).

| API version | Status | Text |
| ----------- | ------ | ---- |
| `v1` | **Stable, current** - the content of `v1alpha5`, only `apiVersion` differs; changes are backwards-compatible, an incompatible change needs `v2alpha1`. Published by lead decision [D26](../docs/decisions.md#d26-v1-is-the-stable-api-version) as an exception to the promotion criteria: without a beta phase and before independent implementations, a runtime conformance test suite or an external review exist. No implementation is conformant to it at the time of writing; `migrate` converts every alpha version | [v1/README.md](v1/README.md) |
| `v1alpha5` | **Alpha, superseded by `v1`** (kept unchanged) - `v1alpha4` plus tool steps without a model ([AEP-0012](../aep/0012-tool-steps.md)), schemas for step outputs and tool arguments ([AEP-0003](../aep/0003-typed-handoffs.md), in part), references by name ([AEP-0029](../aep/0029-references-by-name.md)), the kind `Model` ([AEP-0030](../aep/0030-model-kind.md)), policy shorthands as enums and match expressions ([AEP-0032](../aep/0032-policy-syntax.md)) and durations in the Go and Kubernetes format ([AEP-0033](../aep/0033-durations.md)), accepted by lead decision [D25](../docs/decisions.md#d25-tool-steps-schemas-references-by-name-kind-model-policy-syntax-and-durations-start-v1alpha5); `migrate` converts older manifests | [v1alpha5/README.md](v1alpha5/README.md) |
| `v1alpha4` | **Alpha, superseded by `v1`** (kept unchanged) - `v1alpha3` plus conditional steps (`when`, [AEP-0001](../aep/0001-conditional-steps.md)) and workflow steps (`type: workflow`, [AEP-0028](../aep/0028-workflow-steps.md)), accepted by lead decision [D23](../docs/decisions.md#d23-conditional-steps-and-workflow-steps-start-v1alpha4); the current draft from [D24](../docs/decisions.md#d24-v1alpha4-becomes-the-current-draft) to D26 | [v1alpha4/README.md](v1alpha4/README.md) |
| `v1alpha3` | **Alpha, superseded by `v1`** (kept unchanged) - `v1alpha2` (so with step iteration) aligned with the Kubernetes resource model, with schedule semantics, human input, step outputs, `WorkflowRun` and execution pinning (AEPs 0015 to 0020, accepted by lead decision [D22](../docs/decisions.md#d22-v1alpha3-becomes-the-current-draft)) | [v1alpha3/README.md](v1alpha3/README.md) |
| `v1alpha2` | **Alpha, superseded by `v1`** (kept unchanged) - `v1alpha1` plus step iteration ([AEP-0022](../aep/0022-step-iteration.md)) | [v1alpha2/README.md](v1alpha2/README.md) |
| `v1alpha1` | **Alpha, superseded by `v1`** (kept unchanged) - the first alpha version | [v1alpha1/README.md](v1alpha1/README.md) |

- Glossary: [v1](v1/glossary.md), [v1alpha1](v1alpha1/glossary.md), [v1alpha2](v1alpha2/glossary.md), [v1alpha3](v1alpha3/glossary.md), [v1alpha4](v1alpha4/glossary.md), [v1alpha5](v1alpha5/glossary.md)
- Examples (valid YAML, non-normative): [v1](v1/examples/), [v1alpha1](v1alpha1/examples/), [v1alpha2](v1alpha2/examples/), [v1alpha3](v1alpha3/examples/), [v1alpha4](v1alpha4/examples/), [v1alpha5](v1alpha5/examples/)
- JSON Schema: [`schema/awp.v1.json`](../schema/awp.v1.json); the schemas of the alpha versions are next to it ([../schema/](../schema/README.md))
- Kubernetes CustomResourceDefinitions for `v1alpha3`, `v1alpha4`, `v1alpha5` and `v1` (storage version), generated from the schemas: [../schema/crd/](../schema/crd/)

## Roadmap: proposed changes

The following AWP Enhancement Proposals are in the status `Draft` or `Review` under the AEP process
([docs/aep-process.md](../docs/aep-process.md), adopted 2026-10-10), or accepted by a lead
decision. AEP-0022 (D19, since `v1alpha2`) and AEPs 0015 to 0020 (D22, since `v1alpha3`), AEPs
0001 and 0028 (D23, since `v1alpha4`) and AEPs 0003 (in part), 0012, 0029, 0030, 0032 and 0033
(D25, since `v1alpha5`) are accepted without the external review and are all part of `v1`
([D26](../docs/decisions.md#d26-v1-is-the-stable-api-version)). AEP-0034 (HTTP APIs) is the first
addition to `v1` ([D27](../docs/decisions.md#d27-http-apis-are-the-first-addition-to-v1)), also
without the external review; none of the others is accepted. The open AEPs were written against an
alpha version, which the Target column still names; no alpha version changes any more. An open
AEP that is taken up again targets `v1` if it is a backwards-compatible addition and `v2alpha1`
otherwise ([decision log](../docs/decisions.md)). Apart from the recorded lead decisions, an AEP
is accepted only after an external review and a Final Comment Period, and may still be moved to a
later version or rejected.

| AEP | Title | Status | Target |
| --- | ----- | ------ | ------ |
| [0001](../aep/0001-conditional-steps.md) | Conditional steps (`when`) | Accepted (lead decision D23) | in `v1alpha4` and later, including `v1` |
| [0002](../aep/0002-tool-argument-constraints.md) | Argument constraints and call limits in permissions | Review | `v1alpha4` |
| [0003](../aep/0003-typed-handoffs.md) | Typed handoffs between steps | Final in part (lead decisions D25, D26) | output schemas, `spec.schemas` and typing in `v1alpha5` and `v1`; step `input` with `from` open |
| [0004](../aep/0004-event-references.md) | Event references | Review | `v1alpha4` |
| [0005](../aep/0005-prompt-kind.md) | Kind `Prompt` | Review | `v1alpha4` |
| [0006](../aep/0006-playbook-kind.md) | Kind `Playbook` | Review | `v1alpha4` |
| [0007](../aep/0007-mcp-connection-catalog.md) | MCP connection catalog (`mcp` profile, aligned with MCP) | Review | `v1alpha4` |
| [0008](../aep/0008-model-provider-catalog.md) | Kind `ModelCatalog`, referenced by digest | Superseded by AEP-0030 (D25) | - |
| [0009](../aep/0009-audit-payload-levels.md) | Audit payload levels, mandatory content retention | Review | `v1alpha4` |
| [0010](../aep/0010-digest-canonicalization.md) | Digest canonicalisation (JCS) | Review | `v1alpha4` |
| [0011](../aep/0011-required-extensions.md) | Required extensions | Review | `v1alpha4` |
| [0012](../aep/0012-tool-steps.md) | Tool steps (`type: tool`) | Final (lead decisions D25, D26) | in `v1alpha5` and `v1` |
| [0013](../aep/0013-runtime-clarifications.md) | Runtime clarifications (budgets, value rendering, rejected approvals, `core` events, deployment policy, server binding) | Draft | proposed for `v1alpha4` |
| [0014](../aep/0014-input-examples-and-schemas.md) | Input examples and object schemas | Draft | proposed for `v1alpha4` |
| [0015](../aep/0015-kubernetes-resource-model.md) | Kubernetes resource model alignment | Accepted (lead decision D22) | in `v1alpha3` and later, including `v1` |
| [0016](../aep/0016-schedule-semantics.md) | Schedule semantics: overlap and missed ticks | Accepted (lead decision D22) | in `v1alpha3` and later, including `v1` |
| [0017](../aep/0017-human-input.md) | Human input during an execution | Accepted (lead decision D22) | in `v1alpha3` and later, including `v1` |
| [0018](../aep/0018-step-outputs.md) | Step output interface | Accepted (lead decision D22) | in `v1alpha3` and later, including `v1` |
| [0019](../aep/0019-workflow-run-and-status.md) | Kind `WorkflowRun` and status conditions | Accepted (lead decision D22) | in `v1alpha3` and later, including `v1` |
| [0020](../aep/0020-execution-pinning.md) | Pinning an execution to its manifests | Accepted (lead decision D22) | in `v1alpha3` and later, including `v1` |
| [0021](../aep/0021-extension-model.md) | Extension model aligned with the Kubernetes Gateway API (concept) | Draft | proposed for `v1alpha4` |
| [0022](../aep/0022-step-iteration.md) | Step iteration (`forEach`) | Accepted (lead decision D19) | in `v1alpha2` and later, including `v1` |
| [0023](../aep/0023-step-isolation.md) | Step isolation: network permissions, platform ceilings, credentials and approvals outside the execution environment | Draft | proposed for `v1alpha4` |
| [0024](../aep/0024-event-triggers.md) | Event triggers with CloudEvents | Draft | proposed for `v1alpha4` |
| [0025](../aep/0025-state.md) | State across executions | Draft | proposed for `v1alpha4` |
| [0026](../aep/0026-interactive-execution.md) | Interactive execution: `AgentSession` and autonomy levels | Draft | proposed for `v1alpha4` |
| [0027](../aep/0027-agent-engine.md) | Agent engine: running an agent with an existing coding agent | Draft | proposed for `v1alpha4` |
| [0028](../aep/0028-workflow-steps.md) | Workflow steps (`type: workflow`) | Accepted (lead decision D23) | in `v1alpha4` and later, including `v1` |
| [0029](../aep/0029-references-by-name.md) | References by name, optional pins, recorded resolution | Final (lead decisions D25, D26) | in `v1alpha5` and `v1` |
| [0030](../aep/0030-model-kind.md) | Kind `Model`: one object per model, parameters and runtime model calls | Final (lead decisions D25, D26) | in `v1alpha5` and `v1` |
| [0031](../aep/0031-mcp-server-kind.md) | Kind `McpServer`: one object per MCP server, referenced by name | Draft | after AEP-0007 (D25) |
| [0032](../aep/0032-policy-syntax.md) | Policy syntax: enums instead of booleans, match expressions | Final (lead decisions D25, D26) | in `v1alpha5` and `v1` |
| [0033](../aep/0033-durations.md) | Durations in the Go and Kubernetes format | Final (lead decisions D25, D26) | in `v1alpha5` and `v1` |
| [0034](../aep/0034-http-apis.md) | HTTP APIs (`spec.httpApis`): REST endpoints declared in the manifest, called by tool steps | Final (lead decision D27) | in `v1` (addition, spec 14.6) |
| [0035](../aep/0035-approval-integrity.md) | Approvals: what is approved, by whom, and what happens when nobody answers | Draft | `v1` (optional additions); changed defaults `v2alpha1` |
| [0036](../aep/0036-steps-after-failure.md) | Steps that run when an execution ends (`finally`), step status in conditions, alternative references | Draft | `v1` (addition) |
| [0037](../aep/0037-child-executions.md) | Child executions: environment, initiator, typed inputs and who may start a workflow | Draft | `v1` (optional additions); changed defaults `v2alpha1` |
| [0038](../aep/0038-fan-out-and-results.md) | Fan-out over child workflows and tool steps, results of an execution, item failures | Draft | `v1` (addition) |

The specification text is licensed under [CC BY 4.0](../LICENSE-SPEC); examples, schemas and
code are licensed under [Apache-2.0](../LICENSE).

AWP provides machine-readable governance primitives that can help organizations implement and
enforce their own compliance requirements. Compliance depends on the implementation,
organizational controls and applicable regulatory requirements.
