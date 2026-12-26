# AEP-0036: Steps that run when an execution ends (`finally`), step status in conditions, alternative references

| | |
| --- | --- |
| **AEP** | 0036 (number to be confirmed by a maintainer) |
| **Title** | Steps that run when an execution ends (`finally`), step status in conditions, alternative references |
| **Authors** | @agenticworkflowprotocol |
| **Shepherd** | to be assigned (not an author, [aep-process 5.1](../docs/aep-process.md#51-review-before-acceptance)) |
| **Type** | Specification |
| **Status** | Draft |
| **Reviewer roles needed** | runtime implementer (Kubernetes operator), runtime implementer (non-Kubernetes), workflow author with production experience |
| **Reviewers** | none yet |
| **Target API version** | `v1` (optional additions; the rules for a stopped execution are requirements only for workflows that declare `finally`) |
| **Profiles affected** | `core`, `audit` |
| **Created** | 2026-12-26 |
| **Discussion** | issue to be opened |
| **Supersedes** | - |
| **Superseded-by** | - |

## Summary

In `v1` no step can react to a failure: every step that depends on a failed step is skipped, and
the execution fails. A workflow cannot roll back, notify anybody or write a report when it fails,
is cancelled or runs out of budget. This AEP adds `spec.finally`, a set of steps that run when
the steps of `spec.workflow` have ended, however they ended, with a budget of their own. It adds
the references
`steps.<id>.status`, `execution.status` and `execution.reason` to conditions, so that these steps
can decide what to do, and an alternative in expressions (`a || b`), so that two branches can be
joined. For a workflow that declares `finally` it states what happens to running and waiting
steps when the execution is stopped; for every other workflow the same table is a recommendation.

## Motivation

Runtime feedback G13 ("no step that runs after a failure") is open since the first proof of
concept. Three example workflows (runtime feedback section 14) show how far it reaches:

- **Staged release.** A rollback must run when the metrics degrade after a production rollout.
  As a normal step it runs only when the verification step succeeds and reports `false`. If the
  verification itself fails or times out, if the execution is cancelled, reaches its time limit
  or its budget, the new version stays live and nothing rolls it back. Five of six ways in which
  the stage can end badly skip the rollback.
- **Incident remediation.** Paging a person and writing the post-mortem are the steps that matter
  most when the remediation failed. They are skipped exactly then
  ([spec 5.6.3](../spec/v1/README.md#563-execution-model) item 5).
- **Ticket triage.** A failed send leaves the ticket untouched and nobody is told.

The same workflows show two smaller gaps that a failure handler needs solved:

- A step cannot ask how another step ended. A condition can test whether an output exists, which
  proves only that some step ran.
- Two branches cannot be joined. A step that sends "the translation if there is one, otherwise the
  original" fails with `missingOutput`, because one of the two references has no value
  (section 5.6.3 item 9). Authors duplicate every step after a branch and guard each copy with a
  complementary condition; if the guards are not exactly complementary, both copies run or none
  does, and an execution in which none ran counts as succeeded.

What happens to the other steps when an execution is stopped is only partly defined: on a budget
stop the runtime "SHOULD cancel running steps" ([spec 5.7](../spec/v1/README.md#57-budgets-and-resources)),
and nothing is said for a cancellation, a time limit or steps that wait for a person.

## Goals and non-goals

- Goals: steps that run after success, failure, cancellation and a budget or time stop; a budget
  that is still there when the main budget is used up; conditions on how steps and the execution
  ended; joining branches in expressions; defined status of every step when an execution stops.
- Non-goals: compensation per step (a saga with an undo for each step; authors write that into
  `finally` with conditions on step status); retry semantics and idempotency (issue #37);
  post-conditions of a step (issue #36); a grace period for a stopped step (runtime feedback G17).

## Prior art

- **Tekton** pipelines have a `finally` list: tasks that run after all other tasks, whatever
  their result, and can read the status of each task (`$(tasks.<name>.status)`) and an aggregate
  status. This AEP follows that shape.
- **Argo Workflows** have an exit handler (`onExit`) with `workflow.status`.
- Several CI systems use status functions in step conditions (`always()`, `failure()`,
  `cancelled()`). Every step then needs a condition, and a cancelled run gives such steps a
  short, fixed time.
- **Arazzo** (OpenAPI Initiative) has `onFailure` actions per step (`end`, `goto`, `retry`).
  Jumps do not fit a graph of `dependsOn`.

## Specification

### New field `spec.finally` (new section 5.6.8)

| Field | Type | Req. | Description |
| ----- | ---- | ---- | ----------- |
| `steps` | list | yes | Steps, with the fields of [section 5.6.1](../spec/v1/README.md#561-common-step-fields); at least one, at most 16. Step ids are unique across `spec.workflow` and `finally.steps`. |
| `budget` | object | yes | Budget of the finally phase ([section 5.7](../spec/v1/README.md#57-budgets-and-resources)). `maxDuration` is REQUIRED. `maxCostUsd` is REQUIRED when `steps` contains an agent step or a workflow step. |
| `extensions` | object | no | Extension fields. |

1. **When.** The finally phase starts when no step of `spec.workflow` is `pending`, `running`,
   `waitingForApproval` or `waitingForInput` any more (rule 7 below says how a stopped execution
   gets there). It starts after a success, a failure, a cancellation and a stop by a limit of
   `spec.budget`. It does not start when the execution was rejected before it started
   ([section 10.1](../spec/v1/README.md#101-execution-identity)).
2. **Order.** Steps of `finally.steps` follow `dependsOn`, `when`, `retries`, `timeout` and the
   rules of section 5.6.3 among themselves. A `dependsOn` entry MUST name a step of
   `finally.steps`.
3. **Reading the main steps.** A finally step MAY reference the outputs and the status (below) of
   every step of `spec.workflow` without naming it in `dependsOn`. An output of a step that did
   not succeed has no value; item 9 of section 5.6.3 applies (guard with `exists()` or use an
   alternative, below).
4. **Budget.** Usage of the finally phase counts against `finally.budget` only. It does not count
   against `spec.budget`, and an exhausted `spec.budget` does not stop it. A platform MAY set a
   ceiling for `finally.budget`; a manifest above the ceiling is rejected, and a runtime never
   shortens the phase of an execution it accepted. When `finally.budget` is exhausted, the phase
   ends as failed: running finally steps become `cancelled`, the others `skipped`.
5. **Governance.** Permissions, policies, approvals, data policy and audit apply to finally steps
   as to all others. An approval or input step is allowed; its waiting time counts against
   `finally.budget.maxDuration`.
6. **Result.** The status of the execution is decided by the steps of `spec.workflow`
   (section 5.6.3 item 7) before the finally phase starts; `execution.status` (below) shows it.
   Outputs of the workflow ([AEP-0038](0038-fan-out-and-results.md)) are evaluated before the
   finally phase as well, and an output that fails its schema makes the execution, and
   `execution.status`, `failed`. The finally phase changes this result in two cases only:
   - The finally phase **failed**: a finally step has the status `failed`, or `skipped` with
     reason `dependencyFailed`, or `finally.budget` was exhausted. An execution whose main steps
     succeeded is then `failed` with reason `finallyFailed`, and it has no outputs. An execution
     that had failed or was cancelled keeps its status and reason.
   - The finally phase was **stopped** by a cancellation (rule 8): the execution is `cancelled`,
     whatever the main steps decided.

   The terminal event of the execution (`workflow.completed`, `workflow.failed`,
   `workflow.cancelled`) is emitted after the finally phase and carries `data.finally`
   (`succeeded`, `failed`, `stopped`). While the phase runs, `WorkflowRun.status.phase` is
   `finalizing`.
7. **Stopping.** When an execution of a workflow that declares `finally` is cancelled or stopped
   by a limit, the runtime MUST stop the steps of `spec.workflow` before the finally phase starts:

   | Step is | Becomes |
   | ------- | ------- |
   | `running` | `cancelled`; the runtime stops the attempt. An action in flight may or may not have taken effect; the runtime records the `tool.requested` without a `tool.executed`. |
   | `waitingForApproval`, `waitingForInput` | `cancelled`; the open request is closed: `approval.expired` with `reason: executionStopped`, or `input.expired` with `outcome: stopped` (events below). |
   | `pending` | `skipped` with the new reason `executionStopped`. |
   | an item run of `forEach` | as above per item; the iterating step is `cancelled`. |
   | a workflow step with `wait: true` | `cancelled`; the child execution is cancelled ([section 5.6.6](../spec/v1/README.md#566-workflow-steps) item 9) and runs its own finally phase first. The parent waits for it, at most for the child's `finally.budget.maxDuration`. The usage of the child's finally phase counts against the child's `finally.budget` and against no budget of the parent. |

   When a step of such a workflow fails without the execution being stopped, steps that do not
   depend on it keep running (section 5.6.3 item 5 says which steps are skipped); the finally
   phase starts when they have ended.

   **Workflows without `finally`.** For them nothing changes in `v1`: the text leaves these
   statuses open, says "SHOULD cancel running steps" for a budget stop (section 5.7) and names
   two skip reasons only. A runtime SHOULD follow the table for them too, without the reason
   `executionStopped` and the new event data, which are defined for workflows with `finally`.
   Making the table a requirement for every workflow is a change for `v2alpha1`.
8. **Cancelling the finally phase.** A cancellation that arrives during the finally phase stops
   it: running finally steps become `cancelled`, `data.finally` is `stopped`. A runtime MUST
   record the actor of each cancellation. A cancellation that stops the main steps never skips
   the finally phase.
9. `forEach` and `type: workflow` are allowed in `finally.steps`. The usage of a child execution
   started from a finally step (cost and duration, section 5.6.6 rule 5) counts against
   `finally.budget`; the finally phase of that child counts against the child's own
   `finally.budget`.
10. `finally` belongs to the `core` profile. A runtime that does not support it MUST reject a
    manifest that uses it (fail closed).

### Status references in conditions (section 3.12)

New references, allowed in `when` only:

| Reference | Value |
| --------- | ----- |
| `steps.<step-id>.status` | `succeeded`, `failed`, `skipped`, `cancelled` (strings). |
| `steps.<step-id>.reason` | The reason of a `failed` or `skipped` step (for example `condition`, `dependencyFailed`, `conditionError`, `budgetExceeded`, `childFailed`); no value otherwise. |
| `execution.status` | In `finally.steps` only: `succeeded`, `failed` or `cancelled`, as decided before the finally phase starts (rule 6). |
| `execution.reason` | In `finally.steps` only: the reason of a failed execution (for example `budgetExceeded`); no value otherwise. |

- In a step of `spec.workflow`, `steps.<step-id>.status` MUST name a step the step depends on
  directly or transitively (the rule of section 3.9). There it is `succeeded` or `skipped`,
  because a step whose dependency failed does not become ready.
- In `finally.steps` it MAY name any step of `spec.workflow`, or a finally step the step depends
  on.
- The static rules and limits of section 3.12 apply. A status is compared as a string; comparing
  it with a value that is no status is not an error (the values of failure reasons are open).
- `steps.<step-id>.status` is the status of the step. It is not the output `status` of a workflow
  step (`steps.<step-id>.outputs.status`, the final status of the child execution). With
  `onChildFailure: continue` ([AEP-0037](0037-child-executions.md)) the two differ: the step is
  `succeeded` while the output is `failed`.

### Alternatives in expressions (section 3.9)

Inside `${{ }}`, references MAY be joined with `||`:

```
${{ steps.translate.outputs.text || steps.draft.outputs.text }}
```

- The value is the value of the first reference that has one. A reference has no value when its
  step was skipped, did not succeed or did not produce the output, or when an optional input was
  not given.
- At most 4 references. Each is a reference of section 3.9 and is checked like one (declared
  output, dependency). There are no other operators and no literals.
- If no reference has a value, the rule for a missing value applies as today (`missingOutput`,
  `missingInput`).
- In a tool step argument that is exactly one expression, the chosen value keeps its JSON type
  ([section 5.6.7](../spec/v1/README.md#567-tool-steps) rule 3).
- Conditions already have `||` on booleans and `exists()`; nothing changes there.

### Events (section 10.4)

| Type | Change |
| ---- | ------ |
| `workflow.completed`, `workflow.failed`, `workflow.cancelled` | New `data.finally` when the workflow declares `finally`. `workflow.failed` gains the reason `finallyFailed`. |
| `workflow.finalizing` | New type. The finally phase started. `data`: `status` and `reason` of the execution so far. |
| `step.skipped` | New reason `executionStopped`, for workflows that declare `finally`. |
| `approval.expired` | New optional `data.reason`; the value `executionStopped` when rule 7 closed the request. Absent: the request reached its `timeout`, as today. |
| `input.expired` | New value `stopped` of `data.outcome`, when rule 7 closed the request. |

## Examples

A release stage that rolls back unless the rollout was verified, and tells a channel how it ended:

```yaml
workflow:
  - id: deploy
    type: tool
    tool: { server: deploy, name: rollout }
    args:
      service: "${{ inputs.service }}"
      image: "${{ inputs.image }}"
    outputs:
      - name: previousImage
  - id: verify
    type: tool
    dependsOn: [deploy]
    tool: { server: metrics, name: checkErrorRate }
    args:
      service: "${{ inputs.service }}"
    outputs:
      - name: healthy
finally:
  budget:
    maxDuration: 15m
    resources:
      maxToolCalls: 5
  steps:
    - id: rollback
      type: tool
      when: steps.deploy.status == "succeeded" && !(exists(steps.verify.outputs.healthy) && steps.verify.outputs.healthy == true)
      tool: { server: deploy, name: rollout }
      args:
        service: "${{ inputs.service }}"
        image: "${{ steps.deploy.outputs.previousImage }}"
    - id: notify
      type: tool
      tool: { server: chat, name: postMessage }
      args:
        channel: releases
        text: "${{ inputs.service }}: execution ${{ execution.id }} ended"
```

The rollback runs when the rollout happened and nothing proved it healthy: verification failed,
timed out, was cancelled, or reported `false`. The output `healthy` has no schema, so the text
`true` is read as the boolean `true` (section 3.12); a comparison with the string `"true"` would
never hold. `notify` does not depend on `rollback`: a failed rollback would skip it with
`dependencyFailed`, in the case in which the message matters most. With the default
`maxConcurrency` of 1 the runtime starts the two steps in list order (section 5.6.3 item 4).

## Schema changes

- `WorkflowSpec.properties.finally` (`steps`, `budget` with `maxDuration` required, `extensions`).
- Event data: `approval.expired` `reason`; `input.expired` `outcome: stopped`.
- Expression pattern of section 3.9: up to four references joined with `||`.
- `conformance/conditions.mjs`: the references `steps.<id>.status`, `steps.<id>.reason`,
  `execution.status`, `execution.reason`.
- `WorkflowRunStatus.phase`: the value `finalizing`; step reason `executionStopped`.
- Semantic rules: `finally.depends-on-main-step`, `finally.duplicate-step-id`,
  `finally.budget-without-cost` (an agent or workflow step in `finally.steps` and no
  `finally.budget.maxCostUsd`), `when.execution-status-outside-finally`,
  `expr.too-many-alternatives`.

## Conformance impact

- `core`: `finally`, status references, alternatives.
- `audit`: the events above.
- New cases in `conformance/v1/`: valid `5.6.8-finally.yaml`, `3.12-when-step-status.yaml`,
  `3.9-alternative-references.yaml`; invalid one per semantic rule.
- Runtime tests, once a runtime suite exists: the finally phase runs after a failed step, after a
  cancellation and after `budgetExceeded`; it does not use `spec.budget`; a second cancellation
  stops it; a pending step of a stopped execution is `skipped` with `executionStopped`.

## Compatibility and migration

Additive. `spec.finally`, the status references and `||` in expressions are rejected by the
`v1` schema and checker today, so no valid manifest changes its meaning. A manifest that uses
them is rejected by a runtime that does not know them.

The table of rule 7, the rule that independent steps keep running after a failure, the skip
reason `executionStopped`, `reason` on `approval.expired` and the outcome `stopped` of
`input.expired` are requirements for workflows that declare `finally` only. For a workflow
without `finally` no requirement of `v1` changes: section 5.7 keeps its "SHOULD cancel running
steps", a skipped step has the reasons `condition` and `dependencyFailed`, and the table is a
recommendation. Making it a requirement for every workflow waits for `v2alpha1`.

A consumer of events meets two new values in executions of workflows with `finally`: `stopped`
in `input.expired` and `executionStopped` in `step.skipped`.

## Security considerations

- A finally phase runs after a person cancelled an execution. That is the purpose, and it is also
  a way to keep acting after "stop". The phase is bounded by a required `maxDuration`, its steps
  are part of the reviewed manifest, approvals and policies apply, and a second cancellation
  stops it. A platform can set a ceiling for `finally.budget`.
- A budget of its own means that an execution can cost more than `spec.budget`. For one
  execution the bound is the sum of `spec.budget` and `finally.budget`, and both are in the
  manifest. `maxCostUsd` is required in `finally.budget` as soon as the phase can invoke a model
  or start a child, because an absent limit is unlimited (section 5.7) and the phase runs exactly
  when the main budget is used up. A phase of tool, command, approval and input steps is bounded
  by `maxDuration` and its other limits.
- Child executions add to that bound. A cancelled child runs its own finally phase within its own
  `finally.budget`, which no budget of the parent covers. The bound for a chain is the sum of the
  `finally.budget` of every execution in it, at most 5 levels deep (section 5.6.6 rule 6); with a
  fan-out over children ([AEP-0038](0038-fan-out-and-results.md)) it is multiplied by `maxItems`.
  Every one of these budgets is in a reviewed manifest; a platform ceiling limits each.
- **Limitation.** A runtime may cancel executions when a pinned manifest changes, for example to
  apply a tightened policy at once ([section 10.1](../spec/v1/README.md#101-execution-identity)).
  The finally phase of such an execution still runs, pinned to the old manifests and the old
  policy. An operator who needs the action to stop cancels a second time (rule 8).
- Status references are decided by the runtime, not by a model. A condition such as
  `steps.review.status == "succeeded"` cannot be influenced by model output, unlike a condition on
  an output value.
- An alternative reference can hide that a step did not run: `a || b` silently uses `b`. Authors
  who need to know use a condition on the status.

## Privacy considerations

None beyond those of the steps themselves.

## Compliance note

AWP provides machine-readable governance primitives that can help organizations implement and
enforce their own compliance requirements. This proposal makes no compliance promise.

## Alternatives

- **A flag on normal steps** (`always: true`, or status functions in conditions). No new
  list, but the flag changes the meaning of `dependsOn` for one step, every such step needs its
  own guard, and it is unclear which budget applies after a budget stop.
- **`onFailure` per step.** Close to the failure, but a rollback usually concerns several steps,
  and a cancellation or a budget stop belongs to no step.
- **A second workflow started by the runtime when the first fails.** Possible today outside the
  manifest. The reviewer of the workflow then does not see what happens on failure, and the
  handler cannot read the outputs.
- **Defaults for outputs** (`outputs[].default`) instead of `||`. The default is declared where
  the value is produced, not where it is needed, and cannot name another step's output.
- **Do nothing.** Authors write commands that never fail (`|| echo false`) to keep the graph
  alive, which hides errors, and cancellation stays without cleanup.

## Implementation status

No implementation of this AEP exists.

## Open questions

1. Should `finally.budget` have a documented default instead of being required?
2. Should a finally step be able to change the result of the execution (a successful rollback
   after a failed verification is still a failed release; is that always right)?
3. An execution in which every step was skipped by condition succeeds (section 5.6.3 item 7).
   Should a workflow be able to state that at least one of a set of steps must run?
4. Should `steps.<id>.status` be available as an expression (`${{ }}`) too, for messages?
5. A finally step can depend on another finally step only if that step must succeed. Should a
   finally step be able to read the status of a finally step it does not depend on, so that a
   message can say whether the rollback worked?

## Decision

Not decided.

## References

- Spec `v1` sections 3.9, 3.12, 5.6.1, 5.6.3, 5.6.6, 5.7, 10.4, 10.8.
- [Runtime feedback](../docs/runtime-feedback.md) G13, G16, G17 and section 14; issues #36 and #37.
- Tekton Pipelines (`finally`), Argo Workflows (exit handlers), Arazzo Specification 1.1
  (`onFailure`).
