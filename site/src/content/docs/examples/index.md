---
title: Examples
description: Annotated AWP manifests. All examples are rendered from the files in the specification directory.
---

The examples are valid against the current JSON Schema and are checked by the conformance suite. They are `v1` manifests, rendered from [`spec/v1/examples/`](https://github.com/agenticworkflowprotocol/agenticworkflowprotocol.org/tree/main/spec/v1/examples) (the examples of the alpha versions are in `spec/v1alpha1/examples/` to `spec/v1alpha5/examples/` of the [repository](https://github.com/agenticworkflowprotocol/agenticworkflowprotocol.org/tree/main/spec)), so the site and the specification cannot drift apart. All names, hosts and addresses are fictitious (`example.com`).

- [Vulnerability fixer](/examples/vulnerability-fixer/): agents, MCP tools, a command step, budgets and permissions.
- [Invoice processing](/examples/invoice-processing/): data classification and residency.
- [EU data residency](/examples/eu-data-residency/): a reusable policy.
- [Approval flow](/examples/approval-flow/): a policy that requires human approval.
- [Analyse, then act](/examples/analyse-then-act/): a condition and a workflow step that starts a fix workflow only when needed.
- [Tool steps](/examples/tool-steps/): a model that never reaches the ticket system; two tool steps read and write, with schemas for what they hand over.
