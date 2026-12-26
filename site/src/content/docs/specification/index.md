---
title: "Specification"
description: "The AWP specification: versions, status and licenses."
---

The normative text lives in the [`spec/`]( https://github.com/agenticworkflowprotocol/agenticworkflowprotocol.org/tree/main/spec ) directory of the repository and is rendered on this site without copies.

| API version | Status | Text |
| ----------- | ------ | ---- |
| `v1` | **Stable, current**: the content of `v1alpha5`, only `apiVersion` differs. Changes are backwards-compatible; an incompatible change needs `v2alpha1` (decision D26) | [Specification v1](/specification/v1/), [what's new](/specification/v1-whats-new/), [migrating](/specification/migrating-to-v1/) |
| `v1alpha5` | **Alpha, superseded by `v1`**: `v1alpha4` plus tool steps without a model, schemas for step outputs and tool arguments, references by name and the kind `Model`, with policy shorthands as enums, match expressions and durations in the Go format (decision D25) | [Specification v1alpha5](/specification/v1alpha5/) |
| `v1alpha4` | **Alpha, superseded by `v1`**: `v1alpha3` plus conditional steps (`when`) and workflow steps (decisions D23, D24) | [Specification v1alpha4](/specification/v1alpha4/), [what's new](/specification/v1alpha4-whats-new/), [migrating](/specification/migrating-to-v1alpha4/) |
| `v1alpha3` | **Alpha, superseded by `v1`**: the Kubernetes resource model | [Specification v1alpha3](/specification/v1alpha3/), [how it fits together](/specification/v1alpha3-guide/), [migrating](/specification/migrating-to-v1alpha3/) |
| `v1alpha2` | **Alpha, superseded by `v1`**: `v1alpha1` plus step iteration | [Specification v1alpha2](/specification/v1alpha2/) |
| `v1alpha1` | **Alpha, superseded by `v1`** | [Specification v1alpha1](/specification/v1alpha1/) |

The alpha versions stay published unchanged and get no further changes. Their manifests keep validating against the schema of their own `apiVersion`, and `awp-check.mjs migrate` converts them to `v1`.

`v1` was published by decision of the project lead as an exception to the project's promotion criteria: without a beta phase, and before independent implementations, a runtime conformance test suite or an external review exist ([decision D26](https://github.com/agenticworkflowprotocol/agenticworkflowprotocol.org/blob/main/docs/decisions.md#d26-v1-is-the-stable-api-version)). "Stable" is a promise about the format, not a statement about adoption; see [Versioning](/specification/versioning/).

- Glossary: [v1](/specification/v1/glossary/), [v1alpha5](/specification/v1alpha5/glossary/), [v1alpha4](/specification/v1alpha4/glossary/), [v1alpha3](/specification/v1alpha3/glossary/), [v1alpha2](/specification/v1alpha2/glossary/), [v1alpha1](/specification/v1alpha1/glossary/)
- [Versioning](/specification/versioning/) and [changelog](/specification/changelog/)
- [Examples](/examples/) (`v1` manifests)
- JSON Schema (structural rules): [v1](/schema/awp.v1.json), [v1alpha5](/schema/awp.v1alpha5.json), [v1alpha4](/schema/awp.v1alpha4.json), [v1alpha3](/schema/awp.v1alpha3.json), [v1alpha2](/schema/awp.v1alpha2.json), [v1alpha1](/schema/awp.v1alpha1.json); [conformance suite](https://github.com/agenticworkflowprotocol/agenticworkflowprotocol.org/tree/main/conformance) and [CLI output formats](/tooling/cli/)
- Kubernetes CustomResourceDefinitions: [`schema/crd/`](https://github.com/agenticworkflowprotocol/agenticworkflowprotocol.org/tree/main/schema/crd), serving `v1alpha3`, `v1alpha4`, `v1alpha5` and `v1` (storage version)

The specification text is licensed under CC BY 4.0. Examples, schemas and code are licensed under Apache-2.0.

:::note[Compliance]
AWP provides machine-readable governance primitives that can help organizations implement and enforce their own compliance requirements. Compliance depends on the implementation, organizational controls and applicable regulatory requirements.
:::
