---
title: "Versioning"
description: "How AWP API versions and the specification evolve: v1 is stable, what that promise covers and what it does not."
---

AWP API versions are written in the `apiVersion` of every manifest:

```yaml
apiVersion: awp.agenticworkflowprotocol.org/v1
```

## v1 is stable

`v1` is the current and stable API version ([decision D26](https://github.com/agenticworkflowprotocol/agenticworkflowprotocol.org/blob/main/docs/decisions.md#d26-v1-is-the-stable-api-version), 2026-12-26). It has the content of `v1alpha5`; only `apiVersion` differs.

**What the promise covers.** From now on `v1` changes only backwards-compatibly ([spec 14](/specification/v1/#14-versioning)):

- Every manifest that is valid stays valid with the same meaning.
- No manifest that is invalid becomes valid in a way that weakens a governance control, and no runtime requirement (MUST) changes for an existing field.
- New optional fields and new enumeration values may be added. A runtime that does not know them rejects the manifest (fail closed); it never ignores them.
- A deprecated field stays valid in `v1`.
- Anything else needs a new major API version, which starts at `v2alpha1`.

**What it does not cover.** "Stable" is a promise about the format, not a statement about adoption or maturity:

- The project lead promoted `v1` directly from the alpha line, as a recorded exception to the project's own promotion criteria ([AEP process, section 6.1](https://github.com/agenticworkflowprotocol/agenticworkflowprotocol.org/blob/main/docs/aep-process.md#61-api-versions)). There was no beta phase, no period of six months without incompatible change, no Final Comment Period, and no external review of the changes that `v1alpha5` introduced.
- No implementation is conformant to `v1` at the time of writing. The criteria call for two independent implementations with published conformance statements; no conformance statement has been published.
- The conformance suite tests validators and manifest rules. A runtime conformance test suite does not exist.
- The reason for the decision: tools and integrations need a fixed `apiVersion` to build on, and an alpha version can be replaced by an incompatible one at any time.

The criteria that were not met remain goals of the project: independent implementations, a runtime test suite per profile and external review. Review findings on `v1` are handled as errata or clarifications when they are compatible; a finding that needs an incompatible change can only be fixed in `v2`.

## The alpha versions

- `v1alpha5` has the content of `v1` ([changes from v1alpha4](/specification/v1/#144-changes-from-v1alpha4)); from it only `apiVersion` changes.
- `v1alpha4` is `v1alpha3` plus conditional steps (`when`) and workflow steps (`type: workflow`). It was the current draft until `v1`.
- `v1alpha3` is `v1alpha2` aligned with the Kubernetes resource model: governance fields in `spec`, extension fields in `extensions`, `status`, kind `WorkflowRun`, step outputs, schedule semantics, human input, execution pinning.
- `v1alpha2` is `v1alpha1` plus step iteration (`forEach`).

All five stay published unchanged and get no further changes. Their manifests keep validating against the schema of their own `apiVersion`. `awp-check.mjs migrate` converts a manifest of every alpha version to `v1`; see [Migrating to v1](/specification/migrating-to-v1/). New manifests should use `v1`.

## Rules for runtimes and tools

- Runtimes reject manifests with an `apiVersion` they do not support (fail closed). Validators pick the schema by the `apiVersion` of each document.
- A runtime may support several API versions and processes each manifest according to its own `apiVersion`.
- A `v1` runtime that meets a field added to `v1` after its release rejects the manifest and names the field. That is intended: a governance control is never ignored silently.
- This website models versions as directories: `/specification/v1/` and `/specification/v1alpha1/` to `/specification/v1alpha5/`.

See [Versioning in the specification](/specification/v1/#14-versioning) for the normative rules.
