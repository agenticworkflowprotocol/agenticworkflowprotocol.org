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
| **Target API version** | `v1` (additions and clarifications, marked per item) |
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
a workflow that is meant to run only as a child can be started directly. This AEP adds
`workflow.environment`, a trigger type `workflow`, typed input values and the classification of
passed values, and states who the initiator of a child execution is.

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
| `environment` | string | no | Environment of the child execution ([section 7.10](../spec/v1/README.md#710-environments)); expression-enabled. Default: the environment of the parent execution. |

1. The child execution runs in this environment. The rules of section 7.10 apply to the child with
   it: an environment that the child's `spec.environments` does not list, or lists as
   `prohibited`, fails the step with the new reason `environmentNotAllowed` before the child
   starts.
2. Starting a child in an environment is part of the action `workflow.start`. Its resource
   ([section 7.5.2](../spec/v1/README.md#752-resource-scopes)) is `<ref>` and, when
   `environment` is set, also `<ref>@<environment>`; a `resources` entry matches either form. The
   attribute `environment.name` of policy conditions is the environment of the parent, as for
   every action of the parent; the new attribute `child.environment` is the environment the child
   would run in. A policy can then require an approval for starting any child in production.
3. **Clarification of `v1`:** without `environment`, the child runs in the environment of the
   parent execution, not in the default `spec.environment.name` of the child. A production
   parent must not start a child that silently runs with the rules of another environment.

### Initiator of a child execution (sections 5.2, 5.6.6, 7.8) - clarification of `v1`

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

1. A workflow whose `triggers` are present and contain no entry of type `workflow` MUST NOT be
   started by a workflow step: the step fails with the new reason `startNotAllowed`. With `from`,
   a parent that is not listed fails the same way.
2. A workflow whose `triggers` contain no entry of type `manual` cannot be started by a client
   that creates a `WorkflowRun` ([section 10.8](../spec/v1/README.md#108-kind-workflowrun)
   already requires that "the workflow MUST allow manual starts"). A workflow with only
   `- type: workflow` therefore runs only as a child.
3. **Compatibility.** A workflow without `triggers` "can only be started manually" (section 5.2).
   Read strictly, no such workflow can be a child today, and the example
   [cve-risk-then-fix.yaml](../spec/v1/examples/cve-risk-then-fix.yaml) relies on the opposite.
   To keep every valid manifest working, a workflow **without** `triggers` stays startable by a
   workflow step, and validators SHOULD warn (`lint.child-without-workflow-trigger`) when they can
   resolve the reference. The restriction of item 1 applies to workflows that declare `triggers`.
   Open question 1 asks whether that is acceptable.

### Typed input values (section 5.6.6 item 3) - clarification of `v1`

The values of `workflow.inputs` are rendered like the arguments of a tool step
([section 5.6.7](../spec/v1/README.md#567-tool-steps) rule 3): a value that is exactly one
expression keeps the JSON type of what it references when that is a workflow input or an output
with a `schema`; every other value is text. The runtime then validates each value against the
declared input of the child. Text for an input of type `number`, `integer` or `boolean` is
converted when it is the JSON literal of such a value (`150`, `true`); anything else fails the
step with reason `inputInvalid`. A value is never passed as a string to an input that is not of
type `string`.

### Classification of passed values (sections 5.6.6, 7.2) - addition to the rules

The class of an input value of a child is the higher of the class the child declares for the
input and the class of the data the parent's expression referenced. The runtime rejects the start
with reason `inputInvalid` when that class ranks higher than the child's
`dataPolicy.classification` (the rule of section 7.2 for every execution). Passing a value never
lowers its class.

### A child that may fail (section 5.6.6 item 8) - addition

| Field | Type | Req. | Description |
| ----- | ---- | ---- | ----------- |
| `onChildFailure` | string | no | `fail` (default): the step fails with reason `childFailed`, as today. `continue`: with `wait: true` the step succeeds whatever the final status of the child is; the `status` output carries it. |

With `continue`, a dependent step reads `steps.<id>.outputs.status` and decides. A child that
could not be started (resolution, inputs, cycle, depth, `startNotAllowed`) still fails the step.

## Examples

```yaml
# the child: only a release may start it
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
      skipSoak: "${{ inputs.skipStagingSoak }}"   # arrives as a boolean
  outputs:
    - name: executionId
    - name: status
```

## Schema changes

- `WorkflowCall`: `environment`, `onChildFailure`.
- `Trigger`: type `workflow` with `from` (list of object names).
- `MatchExpression.key`: `child.environment`.
- Semantic rules: `trigger.from-without-workflow-type`; warning
  `lint.child-without-workflow-trigger`.
- Event data: `workflow.started` `initiator`; trigger type `workflow`.

## Conformance impact

- `core`: `workflow.environment`, trigger type `workflow`, typed input values, `onChildFailure`.
- `governance`: the initiator in separation of duties; `child.environment`; the class of passed
  values.
- New cases in `conformance/v1/`: valid `5.6.6-workflow-step-environment.yaml`,
  `5.2-trigger-workflow.yaml`, `5.6.6-on-child-failure.yaml`; invalid
  `5.2-trigger-from-on-manual.yaml`.
- Runtime tests, once a runtime suite exists: the starter of the top-level execution cannot
  approve in a child; a child with only a `workflow` trigger rejects a client-created run; a
  boolean input arrives as a boolean.

## Compatibility and migration

- `workflow.environment`, `onChildFailure`, the trigger type and the policy attribute are optional
  additions.
- The default environment of a child (the parent's), the initiator and typed input values are
  proposed as clarifications: the text of `v1` is silent, so no behaviour that the text defines
  changes. A runtime that ran children in the child's default environment, or passed every value
  as a string, changes its behaviour. Reviewers should say whether they accept these as
  clarifications; otherwise they need explicit fields with today's behaviour as the default.
- The trigger rule keeps workflows without `triggers` startable as children (item 3 of the
  trigger section).

## Security considerations

- The initiator rule closes a gap in separation of duties: without it, moving an approval into a
  child workflow removes `initiatorCannotApprove`.
- `from` is a statement of the child. It protects the child against callers its owner did not
  intend; it does not replace the parent's permission for `workflow.start`. Both must allow the
  start.
- A parent chooses the environment of the child. The child's `spec.environments` and
  `permissions.environments` and the policies on `workflow.start` are the controls; a child that
  must never run in production does not list it.
- Typed values remove a silent failure: a string `"false"` compared with the boolean `false`.

## Privacy considerations

The classification rule keeps personal data classified when it crosses into a child execution.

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

1. Is it acceptable that a workflow without `triggers` stays startable as a child, although
   section 5.2 says it "can only be started manually"? The strict reading would break the
   published example.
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
