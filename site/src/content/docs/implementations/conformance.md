---
title: "Conformance"
description: "Profiles and conformance statements."
---

| Profile | Depends on | Covers |
| ------- | ---------- | ------ |
| `core` | - | Parsing and validating manifests, step graph, step outputs, budgets, permissions, secrets, manifest digest, pinning of executions, `WorkflowRun` (if executions are objects), `workflow.*` events |
| `governance` | `core` | Ownership, data policy, model policy, approvals, risk levels, separation of duties, environments, policies |
| `audit` | `core` | Event envelope and types, integrity modes, decision and reproducibility records |
| `security` | `core` | Digests, signatures, image pinning, isolation, secret redaction |
| `mcp` | `core` | MCP servers as tool sources, action identifiers per tool call |
| `a2a` | `core` | Remote agents, agent card verification |
| `interaction` | `core` | Input steps, agent requests to a person, answer validation, `input.*` events |
| `http` | `core` | HTTP APIs declared in the manifest (`spec.httpApis`), tool steps on their operations, the fixed target, credentials from `auth` |

A runtime that claims conformance publishes a statement:

```yaml
implementation:
  name: example-runtime
  version: 0.4.0
  url: https://runtime.example.org
conformance:
  awp: v1
  profiles:
    - core
    - governance
    - audit
  limitations:
    - "audit: integrity mode signed is not supported; hash-chain only"
  limits:
    outputSize: 1MiB
  executionObjects: true
```

`limits` states output limits above the minimums of the specification, and `executionObjects` states that executions are exposed as `WorkflowRun` objects.

The conformance suite in the repository tests validators and manifest rules. Until a public runtime test suite exists, conformance statements are self-declarations. No implementation has published a conformance statement for `v1` so far. `v1` is stable as a format ([Versioning](/specification/versioning/)); that says nothing about who implements it.

Normative text: [Conformance](/specification/v1/#11-conformance).

:::note[Compliance]
AWP provides machine-readable governance primitives that can help organizations implement and enforce their own compliance requirements. Compliance depends on the implementation, organizational controls and applicable regulatory requirements.
:::
