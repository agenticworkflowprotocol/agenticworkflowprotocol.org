---
title: "Migrating to v1"
description: "How to move manifests of the alpha versions to v1, the stable version: from v1alpha5 only apiVersion changes; from v1alpha4 and older the policy syntax, durations and audit retention change as well."
---
`v1` is the stable API version. It has the content of `v1alpha5`, see
[v1: what's new](/specification/v1-whats-new/). This page is informative; the normative change
lists are [spec 14.1](/specification/v1/#141-changes-from-v1alpha1) to
[spec 14.5](/specification/v1/#145-changes-from-v1alpha5).

## Convert

The reference checker converts a manifest of every alpha version to `v1` and prints the result.
Notes about changes to review go to stderr. Always run `check` on the result:

```sh
npm ci
node conformance/awp-check.mjs migrate my.workflow.yaml > my.workflow.v1.yaml
node conformance/awp-check.mjs check --profiles core,governance my.workflow.v1.yaml
```

`v1` is the default target; `--to v1alpha4` and `--to v1alpha5` convert to an alpha version instead.
Manifests of the alpha versions keep validating against the schema of their own `apiVersion`; you
do not have to convert them at once. The alpha versions get no further changes, so new manifests
should be written for `v1`.

| From | What changes |
| --- | --- |
| `v1alpha5` | Only `apiVersion`. |
| `v1alpha4` | `apiVersion`, the policy syntax, durations and the audit retention ([below](#from-v1alpha4)). |
| `v1alpha3` | As from `v1alpha4`; `v1alpha4` only added fields to `v1alpha3`. |
| `v1alpha1`, `v1alpha2` | Also the document model of `v1alpha3` ([below](#from-v1alpha1-and-v1alpha2)). |

## From v1alpha5

Every `v1alpha5` manifest is a valid `v1` manifest once its `apiVersion` is changed to
`awp.agenticworkflowprotocol.org/v1`. Nothing else is renamed, moved or removed, and the behaviour
does not change.

## From v1alpha4

`migrate` changes the following ([spec 14.4](/specification/v1/#144-changes-from-v1alpha4)). The
meaning of a migrated manifest is unchanged: no rule is added or removed.

| `v1alpha4` | `v1` |
| --- | --- |
| `git.allowPush: false` | `git.push: deny` |
| `git.allowForcePush: false` | `git.forcePush: deny` |
| `merge.allow: false` | `git.merge: deny` |
| `pullRequest.allowCreate: false` | `pullRequest.create: deny` |
| `production.allow: false` | `production.deploy: deny` |
| any shorthand set to `true` | removed, with a note: it added no rule and granted nothing |
| `when: { <attribute>: { <op>: <value or list> } }` in a `Policy` rule | one match expression per operator: `{ key: <attribute>, operator: <op>, values: [...] }` |
| `equals: v`, `notEquals: v` | `operator: in`, `operator: notIn` with `values: [v]` |
| duration units `d`, `w`, `y` | hours: `1d` is `24h`, `7d` is `168h`, `1y` is `8760h` |
| `audit.retention.duration` | `audit.retention.days`, rounded up because it is a minimum: `7y` becomes `2555` |

A `v1alpha4` workflow:

<!-- awp-check -->
```yaml
apiVersion: awp.agenticworkflowprotocol.org/v1alpha4
kind: Workflow
metadata:
  name: release-notes
spec:
  version: 1.0.0
  owner:
    team: platform-team
  classification: internal
  triggers:
    - type: manual
  budget:
    maxCostUsd: 2
    maxDuration: 1d
  agents:
    - id: writer
      ref:
        name: release-writer
        version: 1.2.0
  workflow:
    - id: draft
      agent: writer
      task: Write the release notes.
    - id: review
      type: approval
      dependsOn:
        - draft
      approval:
        approvers:
          - role: release-manager
        timeout: 7d
  permissions:
    default: deny
  policies:
    git:
      allowPush: true
      allowForcePush: false
    merge:
      allow: false
    production:
      allow: false
    include:
      - name: no-production-autonomy
        version: 1.0.0
  audit:
    enabled: true
    retention:
      duration: 7y
```

The same workflow after `migrate`:

<!-- awp-check -->
```yaml
apiVersion: awp.agenticworkflowprotocol.org/v1
kind: Workflow
metadata:
  name: release-notes
spec:
  version: 1.0.0
  owner:
    team: platform-team
  classification: internal
  triggers:
    - type: manual
  budget:
    maxCostUsd: 2
    maxDuration: 24h
  agents:
    - id: writer
      ref:
        name: release-writer
        version: 1.2.0
  workflow:
    - id: draft
      agent: writer
      task: Write the release notes.
    - id: review
      type: approval
      dependsOn:
        - draft
      approval:
        approvers:
          - role: release-manager
        timeout: 168h
  permissions:
    default: deny
  policies:
    git:
      forcePush: deny
      merge: deny
    production:
      deploy: deny
    include:
      - name: no-production-autonomy
        version: 1.0.0
  audit:
    enabled: true
    retention:
      days: 2555
```

`migrate` reports two notes for it: `allowPush: true` was removed, and the retention became a
number of days. A `Policy` with rule conditions:

<!-- awp-check profiles=core,governance -->
```yaml
apiVersion: awp.agenticworkflowprotocol.org/v1alpha4
kind: Policy
metadata:
  name: no-push-to-production
spec:
  version: 1.0.0
  owner:
    team: platform-governance
  rules:
    - id: deny-push
      when:
        action:
          equals: git.push
        environment.name:
          in:
            - production
            - staging
      effect: deny
```

<!-- awp-check profiles=core,governance -->
```yaml
apiVersion: awp.agenticworkflowprotocol.org/v1
kind: Policy
metadata:
  name: no-push-to-production
spec:
  version: 1.0.0
  owner:
    team: platform-governance
  rules:
    - id: deny-push
      when:
        - key: action
          operator: in
          values:
            - git.push
        - key: environment.name
          operator: in
          values:
            - production
            - staging
      effect: deny
```

### What the converter cannot do for you

- **A shorthand `true` never allowed anything.** In `v1alpha4`, `allowPush: true` added no rule; it
  did not grant the action either. `migrate` removes it. If the workflow relied on it as a grant,
  add the permission ([spec 7.5](/specification/v1/#75-tool-governance-permissions)): permissions
  grant, policies restrict.
- **Reference names.** The name of a reference to an agent or a policy (`agents[].ref.name`,
  `policies.include[].name`) is the `metadata.name` of that object, a DNS-1123 label. `migrate`
  leaves a name with upper case or `_` unchanged and reports it; `check` rejects the manifest until
  you use the name of the object ([spec 3.13](/specification/v1/#313-references)).
- **Pins under the `security` profile.** In `v1` a reference needs no `version`. Under the
  `security` profile, a reference to an agent or a prompt needs `version` or `digest`, and a
  workflow step needs an exact `version` or a `digest`; a range such as `^0.5.0` is not a pin.
  `migrate` reports these as notes and the author adds the pin.
- **Workflow step versions.** In `v1alpha4` the `version` of a workflow step selected a child by
  range. In `v1` the child is resolved by name, and `version` (exact or a range) and the new
  `digest` are assertions that the runtime verifies
  ([spec 5.6.6](/specification/v1/#566-workflow-steps)).
- **Digest.** `spec.integrity.digest` covers `apiVersion`; recompute it, and sign again if the
  manifest is signed ([spec 9.1](/specification/v1/#91-manifest-digest)).
- **Runtime support.** A runtime has to support `v1` to run the converted manifest.
- **Kubernetes.** The CRDs serve `v1alpha3`, `v1alpha4`, `v1alpha5` and `v1`, and `v1` is the
  storage version. `v1alpha5` and `v1` objects have the same form. Because the policy syntax and
  the durations of `v1alpha3` and `v1alpha4` differ, a cluster that holds such objects needs them
  converted with `migrate`, or a conversion webhook that applies the same mapping
  ([spec 3.10](/specification/v1/#310-object-stores-and-kubernetes)).

## From v1alpha1 and v1alpha2

`migrate` makes the document model changes of `v1alpha3` and the changes above in one run:
governance fields move from `metadata` into `spec`, `owner` becomes an object, `x-` fields move
into `extensions` objects, and policy conditions become match expressions. The changes that need
a decision by the author (DNS-1123 names, label syntax, output names) and the changes in behaviour
(step outputs, reserved variables, schedules, pinning, human input) are described with before and
after examples in
[Migrating to v1alpha3](/specification/migrating-to-v1alpha3/#what-the-converter-cannot-do-for-you).
`check` rejects the converted manifest until the author changes are made.

## Using the new fields

After converting, a workflow can use what `v1` has and `v1alpha4` had not
([v1: what's new](/specification/v1-whats-new/)):

- Replace an agent that only calls one tool with fixed arguments by a tool step (`type: tool`), and
  take the tool away from the agents that no longer need it
  ([spec 5.6.7](/specification/v1/#567-tool-steps)).
- Replace "answer in this JSON form" in a prompt by an output `schema`
  ([spec 5.9](/specification/v1/#59-schemas)).
- Replace inline model objects that repeat provider, region and approval by a reference to a
  `Model` manifest ([spec 6.1](/specification/v1/#61-kind-model)).
