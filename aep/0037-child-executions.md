# AEP-0037: Child executions: environment, initiator, typed inputs and who may start a workflow

| | |
| --- | --- |
| **AEP** | 0037 (number to be confirmed by a maintainer) |
| **Title** | Child executions: environment, initiator, typed inputs and who may start a workflow |
| **Authors** | @agenticworkflowprotocol |
| **Shepherd** | to be assigned (not an author, [aep-process 5.1](../docs/aep-process.md#51-review-before-acceptance)) |
| **Type** | Specification |
| **Status** | Draft |
| **Reviewer roles needed** | runtime implementer, security reviewer |
| **Reviewers** | none yet |
| **Target API version** | `v1` for the optional fields and values; items where the text is silent and this AEP picks one behaviour are marked "needs a decision"; changed defaults and new requirements for existing fields are marked `v2alpha1` |
| **Profiles affected** | `core`, `governance`, `audit` |
| **Created** | 2026-12-26 |
| **Discussion** | issue to be opened |
| **Supersedes** | - |
| **Superseded-by** | - |
| **Amends** | [AEP-0028](0028-workflow-steps.md) (workflow steps) |

## Summary

A workflow step starts another workflow as a child execution
([spec 5.6.6](../spec/v1/README.md#566-workflow-steps)). The text says with which rules the child
runs, but not in which environment, on whose behalf, with which types of input values, and whether
a workflow that is meant to run only as a child can be started directly. This AEP adds the
optional fields `workflow.environment` and `onChildFailure`, a trigger type `workflow` and input
values that are no strings. It proposes who the initiator of a child execution is and how a
passed value gets its type, both marked as needing a decision, and it recommends rules for the
class of passed values and the default environment that become requirements in `v2alpha1`. A
manifest that uses none of the new fields behaves as today.

## Motivation

From example workflows written against the specification (runtime feedback section 14):

1. **One deployment workflow for three environments.** A release workflow starts the same
   `service-deploy` workflow for dev, staging and production. A workflow step cannot say in which
   environment the child runs; section 7.10 says the environment "MAY be set when the execution is
   started" and not by whom for a child. The example needed an extension field, an input that
   repeats the environment, and a first step that compares both.
2. **The person who starts a release approves its production stage.** `initiatorCannotApprove`
   ([spec 7.8](../spec/v1/README.md#78-separation-of-duties)) refers to "the actor who started the
   execution". For a child execution that actor is undefined (section 5.2 names it for manual,
   schedule and event starts only). If it is the runtime, the rule is empty inside every child.
3. **A child can be started directly.** Anyone who may create a `WorkflowRun` can run
   `service-deploy` in production with inputs of their own choice and skip the build, the scan and
   the staging stage of the parent. Approvals had to move into the child, where the release notes
   and the risk are inputs the caller supplies. AEP-0028 open question 3 asks for a way to
   restrict who may start a workflow.
4. **Booleans and numbers.** `workflow.inputs` is a map of strings. Whether `"150"` satisfies a
   child input of type `number`, and how `${{ inputs.skipSoak }}` (a boolean) arrives, is not
   stated. A condition `inputs.skipSoak == false` in the child is `false` for the string
   `"false"` (values of different types are unequal, section 3.12), which would skip a soak time
   silently.
5. **Classification is lost at the boundary.** A value of class `personal` can be passed to a
   child input declared `internal`. The child then treats it as `internal`.
6. **A failed child cannot be handled.** With `wait: true` a failed child fails the step, so the
   `status` output with the value `failed` can never be read by a dependent step.

## Goals and non-goals

- Goals: the environment of a child; the initiator along a chain of executions; a way to state
  that a workflow may be started by other workflows, and by which; typed input values; the class
  of passed values.
- Non-goals: passing outputs of the child to the parent (AEP-0028 open question 1); `forEach` on
  workflow steps; references across scopes; budgets of detached children (runtime feedback,
  section 13).

## Specification

### `workflow.environment` (section 5.6.6) - addition

| Field | Type | Req. | Description |
| ----- | ---- | ---- | ----------- |
| `environment` | string | no | Environment of the child execution ([section 7.10](../spec/v1/README.md#710-environments)): an environment name, `${{ inputs.<name> }}` or `${{ execution.environment }}`, and nothing else. Absent: as today. |

1. The child execution runs in this environment. The rules of section 7.10 and of
   `permissions.environments` ([section 7.5.1](../spec/v1/README.md#751-fields)) apply to the
   child with it: an environment that the child's `spec.environments` does not list or lists as
   `prohibited`, or that the child's `permissions.environments` does not list, fails the step
   with the new reason `environmentNotAllowed` before the child starts.
2. The value is not expression-enabled in general. A reference to a step output or to
   `forEach.*` is invalid (`workflow.environment-reference`): the environment of a child is
   chosen by the author or by the person who starts the parent, never by a value a model or an
   external system produced.
3. Starting a child in an environment is part of the action `workflow.start`. When `environment`
   is set, the resource of the action ([section 7.5.2](../spec/v1/README.md#752-resource-scopes))
   is `<ref>@<environment>` and nothing else: an entry `service-deploy` does not match a start in
   an environment, so a permission written without one allows none. The attribute
   `environment.name` of policy conditions is the environment of the parent, as for every action
   of the parent; the new attribute `child.environment` is the environment the child would run
   in, and cannot be determined when `environment` is absent (the fail-closed rule of section 8.3
   applies). A policy can then require an approval for starting any child in production.
4. **Without `environment` nothing changes in `v1`.** The text does not say which environment a
   child gets ("MAY be set when the execution is started", section 7.10); the runtime documents
   it, and the resource of `workflow.start` stays what the runtime documents (section 7.5.2). A
   runtime SHOULD use `<ref>` as that resource. Validators SHOULD warn
   (`lint.child-without-environment`) when a workflow step sets no `environment` and the parent
   declares `environments`. Making the environment of the parent the default, so that a
   production parent cannot start a child that silently runs with the rules of another
   environment: **`v2alpha1`**.

### Initiator of a child execution (sections 5.2, 5.6.6, 7.8) - needs a decision

The text names the actor of a manual, schedule and event start only. A runtime may treat itself
as the initiator of a child today; the rule below picks one behaviour and makes
`initiatorCannotApprove` stricter inside children. The maintainers decide whether `v1` can state
it or whether it waits for `v2alpha1`.

1. A child execution has the actor of the execution that started it: the **initiator** of a chain
   of executions is the actor who started the top-level execution, and it is the initiator of
   every execution of the chain.
2. `initiatorCannotApprove` and `actorCannotApproveOwnAction` use that initiator in every
   execution of the chain.
3. The child's `workflow.started` records `trigger: {type: workflow}`, `parentExecutionId`,
   `parentStepId` (as today) and `initiator` (the actor of item 1).

### Trigger type `workflow` (section 5.2) - addition

| `type` | Fields | Description |
| ------ | ------ | ----------- |
| `workflow` | `from` (list of names, OPTIONAL) | Started by a workflow step of another workflow of the same scope. `from` lists the `metadata.name` of the workflows that may start it; absent: any workflow of the scope. |

1. **The restriction is opt-in.** A workflow that declares at least one trigger of type
   `workflow` is started by a workflow step only if one of these entries allows the parent: an
   entry without `from` allows every workflow of the scope, an entry with `from` the listed
   ones. Another parent fails its step with the new reason `startNotAllowed` before the child
   starts.
2. A workflow that declares no trigger of type `workflow` is started by a workflow step as today,
   whatever other triggers it declares or does not declare. No manifest that is valid today
   changes its behaviour.
3. **Only as a child.** A workflow whose `triggers` contain an entry of type `workflow` and none
   of type `manual` runs only as a child (or by its other triggers): a client that creates a
   `WorkflowRun` is rejected today already, because "the workflow MUST allow manual starts"
   ([section 10.8](../spec/v1/README.md#108-kind-workflowrun)).
4. **What the text says today.** `spec.triggers` "lists the ways an execution can be started",
   and a workflow without `triggers` "can only be started manually" (section 5.2). Read
   strictly, a workflow step could start no workflow that does not list such a way. Nothing
   enforces that reading: section 5.6.6 has no rule on the triggers of the child, and workflows
   that declare only a `manual` trigger are started as children, for example `service-deploy` in
   [examples/use-cases/release-pipeline](../examples/use-cases/release-pipeline/). The example
   [cve-risk-then-fix.yaml](../spec/v1/examples/cve-risk-then-fix.yaml) is a parent; its child
   `cve-fixer` is not published, so it shows nothing about the triggers of a child. Requiring a
   `workflow` trigger of every child is a change for `v2alpha1` (open question 1).

### Input values with a type (section 5.6.6 item 3)

1. **Literals - addition.** A value of `workflow.inputs` MAY be a JSON value that is no string: a
   number, a boolean, an object or an array. It is passed unchanged. Only a value that is a
   string is expression-enabled; strings inside an object or an array are passed as they are.
2. **One expression - needs a decision.** A string value that is exactly one expression keeps
   the JSON type of what it references when that is a workflow input or an output with a
   `schema`, as for the arguments of a tool step
   ([section 5.6.7](../spec/v1/README.md#567-tool-steps) rule 3). Section 5.6.6 says only that
   the runtime "evaluates `inputs`", and the values are strings today.
3. **Text for an input that is no string - needs a decision.** Every other string value is text.
   For a child input of type `number`, `integer`, `boolean`, `object` or `array` the runtime
   parses the text as JSON, as it does for `forEach.items`
   ([section 5.6.5](../spec/v1/README.md#565-iteration) rule 1). The parsed value MUST have the
   declared type (`150` for a number, `true` for a boolean, a JSON object for `object`, a JSON
   array for `array`); text that does not parse, or a value of another type, fails the step with
   reason `inputInvalid`. Text for an input of type `string` is passed as it is and never parsed.
4. Inputs of type `artifact` are left out: this AEP defines no value form for them, and a runtime
   treats them as it does today (runtime feedback G28).
5. The runtime then validates each value against the declared input of the child (section 5.6.6
   item 3, unchanged).

Items 2 and 3 pick one behaviour where a runtime may today pass every value as a string, or
reject text for a number. If the maintainers do not accept them for `v1`, only item 1 is added
and a typed value is written as a literal.

### Classification of passed values (sections 5.6.6, 7.2) - recommendation in `v1`

The class of an input value of a child is the higher of the class the child declares for the
input and the class of the data the parent's expression referenced. A runtime SHOULD track it
so, and SHOULD reject the start with reason `inputInvalid` when that class ranks higher than the
child's `dataPolicy.classification` (the rule of section 7.2 for every execution). Passing a
value should never lower its class. As a requirement (MUST) this is a new rule for the existing
field `workflow.inputs`, under which starts that succeed today are rejected: **`v2alpha1`**.

### A child that may fail (section 5.6.6 item 8) - addition

| Field | Type | Req. | Description |
| ----- | ---- | ---- | ----------- |
| `onChildFailure` | string | no | `fail` (default): the step fails with reason `childFailed`, as today. `continue`: with `wait: true` the step succeeds whatever the final status of the child is; the `status` output carries it. |

With `continue`, a dependent step reads `steps.<id>.outputs.status` and decides.

1. A child that could not be started (resolution, inputs, cycle, depth, `startNotAllowed`,
   `environmentNotAllowed`) still fails the step. So does a step that times out, and a child that
   was stopped because the budget of the parent or of the step was exhausted (`budgetExceeded`,
   section 5.6.6 rule 5).
2. The step is `succeeded` also when the child failed or was cancelled, for example because an
   approval inside the child was rejected. Every step that depends on it becomes ready. The
   status of the step (`steps.<id>.status` of [AEP-0036](0036-steps-after-failure.md)) and the
   output `status` then have different values: `succeeded` and `failed`.
3. Validators SHOULD warn (`lint.child-failure-not-read`) when a step depends directly on a
   workflow step with `onChildFailure: continue` and neither its `when` nor its
   expression-enabled fields read `outputs.status` of that step.

## Examples

```yaml
# the child: only a release may start it, and no client can (no manual trigger)
triggers:
  - type: workflow
    from: [service-release]
```

```yaml
# the parent
- id: production
  type: workflow
  dependsOn: [staging]
  workflow:
    ref: service-deploy
    digest: sha256:9b2f6c1e4d8a0b7c3e5f1a2d4c6b8e0f1a3c5e7b9d0f2a4c6e8b0d1f3a5c7e9b
    environment: production
    onChildFailure: continue
    inputs:
      service: "${{ inputs.service }}"
      skipSoak: "${{ inputs.skipStagingSoak }}"   # a boolean input: arrives as a boolean
      replicas: 3                                  # a literal number
  outputs:
    - name: executionId
    - name: status
- id: announce
  type: tool
  dependsOn: [production]
  when: steps.production.outputs.status == "succeeded"
  tool: { server: chat, name: postMessage }
  args:
    channel: releases
    text: "${{ inputs.service }} is in production"
```

`announce` reads the output `status`: without the condition it would also run after a failed or
cancelled deployment, because the step `production` succeeds in every case.

## Schema changes

Names are those of `schema/awp.v1.json`.

- `WorkflowCall`: `environment` (an environment name or one of the two references),
  `onChildFailure`; the values of `inputs` may be any JSON value, and only strings are
  expressions.
- `Trigger`: type `workflow` with `from` (list of object names).
- `WorkflowRunStatus.trigger.type`: the value `workflow`.
- The attribute `child.environment` of match expressions (keys are checked by the semantic
  rules, `policy.unknown-key`).
- Semantic rules: `trigger.from-without-workflow-type`, `workflow.environment-reference`;
  warnings `lint.child-without-environment`, `lint.child-failure-not-read`.
- Event data: `workflow.started` `initiator`; trigger type `workflow`.

## Conformance impact

- `core`: `workflow.environment`, trigger type `workflow`, literal input values,
  `onChildFailure`.
- `governance`: `child.environment`. The initiator in separation of duties and the type of a
  passed value follow their decisions; the class of passed values is a recommendation.
- New cases in `conformance/v1/`: valid `5.6.6-workflow-step-environment.yaml`,
  `5.2-trigger-workflow.yaml`, `5.6.6-on-child-failure.yaml`,
  `5.6.6-workflow-step-literal-inputs.yaml`; invalid `5.2-trigger-from-on-manual.yaml`,
  `5.6.6-workflow-step-environment-from-output.yaml`. No existing case changes its result.
- Runtime tests, once a runtime suite exists: a child that declares only a `manual` trigger is
  started by a workflow step; a child with a `workflow` trigger and `from` rejects another
  parent; a child with only a `workflow` trigger rejects a client-created run; a start with
  `environment` needs the resource `<ref>@<environment>`. Tests for the initiator and for typed
  values follow their decisions.

## Compatibility and migration

- **Additions.** `workflow.environment`, `onChildFailure`, the trigger type `workflow`, literal
  input values and the policy attribute `child.environment` are optional. Without them every
  manifest that is valid today stays valid with the same meaning: a child gets the environment
  the runtime documents, a workflow without a `workflow` trigger is started by a workflow step
  as before, and string values are handled as before. A manifest that uses an addition is
  rejected by a runtime that does not know it.
- **Needs a decision.** The initiator of a child execution, the type of a value that is exactly
  one expression, and JSON parsing of text for an input that is no string. The text of `v1` is
  silent on each, and a runtime may have to change: one that treats itself as the initiator of a
  child, or one that passes every value as a string. If the maintainers do not accept an item
  for `v1`, it waits for `v2alpha1`.
- **Recommendations in `v1`, requirements in `v2alpha1`.** The class of passed values, `<ref>`
  as the resource of `workflow.start` without `environment`, the environment of the parent as
  the default environment of a child, and a `workflow` trigger for every child.

## Security considerations

- The initiator rule closes a gap in separation of duties: without it, moving an approval into a
  child workflow removes `initiatorCannotApprove`.
- `from` is a statement of the child. It protects the child against callers its owner did not
  intend; it does not replace the parent's permission for `workflow.start`. Both must allow the
  start.
- A parent chooses the environment of the child. `environment` accepts a name, a workflow input
  or the environment of the parent, and no step output or item of an iteration: otherwise a model
  or the content of an external system could move a child into production. An input is chosen by
  whoever starts the parent; a workflow that must not leave that choice open writes the name.
  The child's `spec.environments` and `permissions.environments`, the resource
  `<ref>@<environment>` and the policies on `workflow.start` are the controls; a child that must
  never run in production does not list it.
- Without `environment` the environment of a child is what the runtime documents. Until
  `v2alpha1` an author who needs to know it sets the field; the warning points at the steps
  that do not.
- `onChildFailure: continue` turns a failed child into a succeeded step. When the approval of
  an action sits inside the child, a rejected or expired approval fails the child, the step
  succeeds and its dependents run. This is the same shape as an approval step that is skipped
  by its condition ([AEP-0035](0035-approval-integrity.md) part E): the gate holds for the
  child's own actions and for nothing in the parent. A dependent step that must not run after a
  failed child tests `outputs.status` in its `when`; the warning `lint.child-failure-not-read`
  names the steps that do not.
- Typed values remove a silent failure: a string `"false"` compared with the boolean `false`.

## Privacy considerations

The classification rule keeps personal data classified when it crosses into a child execution. In
`v1` it is a recommendation: a runtime that does not follow it treats a passed value with the
class the child declares for the input, as today.

## Compliance note

AWP provides machine-readable governance primitives that can help organizations implement and
enforce their own compliance requirements. This proposal makes no compliance promise.

## Alternatives

- **Environment as an input of the child.** Works today, but the runtime does not know that the
  input is the environment: autonomy, policies and credentials follow the real environment, not
  the input.
- **Restrict callers in the parent's scope by access control of the object store.** Possible on
  some stores, invisible in the manifest and not portable.
- **Make the child's initiator the runtime** and add a separate "requested by". Keeps the word
  "initiator" literal, but every rule on initiators would need a second form.

## Implementation status

No implementation of this AEP exists.

## Open questions

1. Should `v2alpha1` require a trigger of type `workflow` of every workflow that a workflow step
   starts, as the sentence "`spec.triggers` lists the ways an execution can be started"
   (section 5.2) suggests? In `v1` the restriction is opt-in, because workflows that declare only
   a `manual` trigger, or none, are started as children today.
2. Should `from` also be able to name the environment or the step of the parent?
3. Should a detached child (`wait: false`) inherit the initiator, or does it become an execution
   of its own actor of type `system`? It outlives the parent and its limits.
4. Does `onChildFailure: continue` need a third value that also continues when the child could
   not be started?

## Decision

Not decided.

## References

- Spec `v1` sections 3.12, 5.2, 5.6.6, 5.6.7, 7.2, 7.5.2, 7.8, 7.10, 10.4, 10.8.
- [AEP-0028](0028-workflow-steps.md) (open questions 1 and 3), [AEP-0035](0035-approval-integrity.md),
  [AEP-0036](0036-steps-after-failure.md).
- [Runtime feedback](../docs/runtime-feedback.md) section 14.
