---
title: "Policy-as-Code"
description: "Declarative rules evaluated by the runtime before an action."
---

<!-- awp-check profiles=core,governance -->
```yaml
apiVersion: awp.agenticworkflowprotocol.org/v1
kind: Policy
metadata:
  name: no-production-autonomy
spec:
  version: 1.0.0
  owner:
    team: platform-governance
  rules:
    - id: deploy-needs-release-manager
      when:
        - key: action
          operator: in
          values: [production.deploy]
      effect: requireApproval
      approval:
        approvers:
          - role: release-manager
```

- A rule has a `when` condition and an `effect` (`allow`, `deny`, `requireApproval`). The condition is a list of match expressions `{key, operator, values}`; all of them must match. Operators are `in` and `notIn`, and `gt`, `gte`, `lt`, `lte` for the ordered attributes `data.classification` and `risk.level` ([Conditions](/specification/v1/#83-conditions)).
- A workflow can restrict five common actions without a rule, with the shorthands `git.push`, `git.forcePush`, `git.merge`, `pullRequest.create` and `production.deploy` under `spec.policies`, each `deny` or `requireApproval`. An absent shorthand adds no rule; it does not allow the action ([Workflow policies](/specification/v1/#81-workflow-policies)).
- Every evaluation produces a `policy.evaluated` event; denials produce `policy.denied`.
- Decisions of several sources are combined by a defined algorithm; an unevaluable policy denies.
- Policies are reusable `Policy` manifests that workflows include by name (`policies.include`).

Normative text: [Kind Policy and policy evaluation](/specification/v1/#8-kind-policy-and-policy-evaluation), [Decision combination](/specification/v1/#84-decision-combination).

:::note[Compliance]
AWP provides machine-readable governance primitives that can help organizations implement and enforce their own compliance requirements. Compliance depends on the implementation, organizational controls and applicable regulatory requirements.
:::
