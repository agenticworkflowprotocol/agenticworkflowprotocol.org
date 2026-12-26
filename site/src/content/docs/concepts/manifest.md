---
title: "Manifest"
description: "Structure of an AWP manifest: apiVersion, kind, metadata and spec."
---

Every AWP document has four top-level fields, laid out like a Kubernetes resource.

<!-- awp-check profiles=core -->
```yaml
apiVersion: awp.agenticworkflowprotocol.org/v1
kind: Workflow          # Workflow, Agent, Model, Policy or WorkflowRun
metadata:
  name: invoice-processing
  labels:
    app.kubernetes.io/part-of: finance
spec:
  version: 1.2.0
  owner:
    team: finance-ai
  agents:
    - id: extractor
      model:
        provider: example-provider
        name: example-model
  workflow:
    - id: extract
      agent: extractor
```

- `kind` is one of `Workflow`, `Agent` (a reusable agent definition), `Model` (one model with its limits, price and approval), `Policy` (a reusable rule set) or `WorkflowRun` (a request to run a workflow, with its status).
- `metadata` holds only `name`, `namespace`, `labels` and `annotations`. The name is a DNS-1123 label. Version, owner, classification, risk, integrity, signature and provenance are fields of `spec` ([Common spec fields](/specification/v1/#42-common-spec-fields)).
- Unknown fields are rejected. Extensions go into `extensions` objects. See [Unknown fields and extensions](/specification/v1/#33-unknown-fields-and-extensions) and [Extending AWP](/concepts/extending-awp/).
- Names, versions, durations, timestamps and digests have fixed formats ([Document model](/specification/v1/#3-document-model)). Durations use the units `ms`, `s`, `m` and `h` only: a week is `168h`.
- A manifest names another manifest with a reference `{name, version?, digest?}`: the name resolves, `version` and `digest` are optional assertions the runtime verifies ([References](/specification/v1/#313-references)).
- A [JSON Schema](/schema/awp.v1.json) expresses the structural rules; the specification lists the semantic rules the schema cannot express.
- `v1` is the stable API version: it changes only backwards-compatibly ([Versioning](/specification/versioning/)). Manifests of the alpha versions (`v1alpha1` to `v1alpha5`) stay valid under their own `apiVersion` and convert with `awp-check.mjs migrate` ([Migrating to v1](/specification/migrating-to-v1/)).

Normative text: [Document model](/specification/v1/#3-document-model), [Metadata and common spec fields](/specification/v1/#4-metadata-and-common-spec-fields).
