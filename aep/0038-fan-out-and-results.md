# AEP-0038: Fan-out over child workflows and tool steps, results of an execution, item failures

| | |
| --- | --- |
| **AEP** | 0038 (number to be confirmed by a maintainer) |
| **Title** | Fan-out over child workflows and tool steps, results of an execution, item failures |
| **Authors** | @agenticworkflowprotocol |
| **Shepherd** | to be assigned (not an author, [aep-process 5.1](../docs/aep-process.md#51-review-before-acceptance)) |
| **Type** | Specification |
| **Status** | Draft |
| **Reviewer roles needed** | runtime implementer (Kubernetes operator), runtime implementer (non-Kubernetes), security reviewer |
| **Reviewers** | none yet |
| **Target API version** | `v1` (compatible additions) |
| **Profiles affected** | `core`, `governance`, `audit` |
| **Created** | 2026-12-26 |
| **Discussion** | issue to be opened |
| **Supersedes** | - |
| **Superseded-by** | - |
| **Amends** | [AEP-0022](0022-step-iteration.md) (iteration), [AEP-0028](0028-workflow-steps.md) (workflow steps), [AEP-0012](0012-tool-steps.md) (tool steps) |

## Summary

Three additions that belong together. `forEach` becomes allowed on workflow steps and tool steps,
so that a parent can start one child execution per item. A workflow can declare **outputs** of its
own, so that a parent and an authorised client can read what an execution produced. An iterating
step can **continue after a failed item** and report the result of every item. Without all three,
the most common shape of a batch ("do this for each of 40 things and tell me how it went") cannot
be written in `v1`.

## Motivation

An example workflow (runtime feedback section 14): every Monday a parent lists the repositories
of a team and starts, for each, a child workflow that updates dependencies, runs the tests and
opens a pull request; at most five at a time, a cost limit per repository and one for the whole
run, and a summary at the end. One broken repository must not stop the others.

1. **No fan-out.** `forEach` is not allowed on a workflow step
   ([spec 5.6.6](../spec/v1/README.md#566-workflow-steps) rule 10) or a tool step
   ([spec 5.6.7](../spec/v1/README.md#567-tool-steps) rule 7), and `forEach.*` may appear in
   `task` and `env` only ([spec 3.9](../spec/v1/README.md#39-expressions)). The closest valid
   manifest starts the children from a command step that calls the runtime's own interface with a
   credential. For those children the protocol then knows nothing: no `workflow.start` action, so
   no permission, policy or approval; no parent link in the audit trail; no shared budget; no
   cancellation with the parent; no recorded child.
2. **No result.** "Outputs of the child workflow are not passed to the parent in `v1`"
   (section 5.6.6 rule 7), and `WorkflowRun.status` lists outputs by name and digest, "never the
   value" ([spec 10.8](../spec/v1/README.md#108-kind-workflowrun)). A child that found nothing to
   update and a child that opened a pull request are both `succeeded`. The example lets a model
   search the Git host for the pull requests afterwards.
3. **One failure stops everything.** When an item run fails, no further item runs start, and the
   list outputs exist only "when all item runs have succeeded"
   ([spec 5.6.5](../spec/v1/README.md#565-iteration) rules 5 and 6). Authors make every item run
   exit with success and report its status as data. `retries` then no longer applies to the real
   work, and the step can no longer fail when it should.
4. **No limit per item.** A step budget on an iterating step "limits the step as a whole, not
   each item run" (section 5.6.5 rule 7).

AEP-0028 left fan-out and child outputs open on purpose (its non-goals and open questions 1 and
2); AEP-0022 left typed list outputs open.

## Goals and non-goals

- Goals: iteration over child executions and tool calls with the governance of every single
  start and call; declared results of a workflow; continuing after item failures with a result per
  item; a budget per item.
- Non-goals: loops (repeat until a condition holds); dynamic graphs; streaming of partial results;
  joining children that were started with `wait: false` (issue #38); files as outputs (runtime
  feedback G28).

## Specification

### `forEach` on workflow steps and tool steps (sections 3.9, 5.6.5, 5.6.6, 5.6.7)

1. `forEach` is allowed on a step with `type: workflow` and on a step with `type: tool`. Rule 10
   of section 5.6.6 and rule 7 of section 5.6.7 are removed.
2. `forEach.item`, `forEach.item.<key>` and `forEach.index` are allowed in `workflow.inputs`
   values, `workflow.environment` ([AEP-0037](0037-child-executions.md)) and in every string value
   of `args`, of a step that declares `forEach`. In an `args` value that is exactly one such
   expression, the item or field keeps its JSON type (section 5.6.7 rule 3).
3. **Each item run is one action.** An item run of a workflow step starts one child execution
   through the action `workflow.start`; an item run of a tool step is one action of the tool.
   Permissions, policies, approvals and budgets are evaluated per item run, with the rendered
   inputs or arguments of that item. An approval that the action requires is asked per item run.
4. **Children.** Each child execution records `parentExecutionId`, `parentStepId` and the item
   position (`forEachIndex`). Rule 12 of section 5.6.6 (recorded child) holds per item run:
   `WorkflowRun.status.steps[].child` becomes a list `children` with one entry per item for an
   iterating workflow step. The chain depth of rule 6 counts a fan-out as one level.
5. **Resolution.** The child is resolved once, when the step becomes ready, and every item run
   starts that child (its name, version and digest). A change of the child manifest during the
   iteration does not reach later items.
6. **`wait: false`** is allowed with `forEach`; the step ends when all children have started.
   `concurrency` then limits the starts in progress, not the running children.
7. **Cancellation and stops.** Cancelling the parent, or stopping it for a limit, cancels the
   children of running item runs that were started with `wait: true`
   (section 5.6.6 rule 9); not started item runs do not start.
8. `maxItems` stays REQUIRED. Exceeding it fails the step with the new reason `tooManyItems`; the reason `itemsNotAList` stays for a value that is no list.

### Budget per item (section 5.6.5)

| Field | Type | Req. | Description |
| ----- | ---- | ---- | ----------- |
| `forEach.itemBudget` | object | no | Budget ([section 5.7](../spec/v1/README.md#57-budgets-and-resources)) of each item run. An item run that would exceed it fails with reason `budgetExceeded`; the other item runs are not affected. |

Usage of an item run counts against `itemBudget`, the step budget, the agent budget and the
workflow budget; the effective limit is the minimum, as for all nested budgets. For an item run
of a workflow step, **all** usage counters of the child execution (cost, duration, tokens, tool
calls, steps) count; section 5.6.6 rule 5 names cost and duration only, which this AEP proposes to
read as an example and not as a complete list (clarification of `v1`).

### Continuing after a failed item (section 5.6.5)

| Field | Type | Req. | Description |
| ----- | ---- | ---- | ----------- |
| `forEach.onItemFailure` | string | no | `stop` (default): rules 5 and 6 of section 5.6.5 as today. `continue`: a failed item run does not stop the others. |
| `forEach.minSucceeded` | integer | no | Only with `continue`: the number of item runs that MUST succeed for the step to succeed. Default: `1`, or `0` for an empty list. |

With `onItemFailure: continue`:

1. A failed item run (after its retries) does not stop the iteration. The step succeeds when all
   item runs have ended and at least `minSucceeded` succeeded; otherwise it fails with the new
   reason `tooManyItemsFailed`.
2. Each declared output of the step is a list with one entry per item, in the order of `items`.
   A failed item run contributes `null`, like an item run that did not produce the output.
3. The runtime provides one more output, `items`, which the step does not declare: a list with
   one entry per item, each an object with `index`, `status` (`succeeded`, `failed`, `cancelled`),
   `reason` (for a failed item run) and, for a workflow step, `executionId`. It has the schema
   that this section defines and can be read with field access
   (`steps.update.outputs.items.0.status`). An iterating step MUST NOT declare an output named
   `items`.
4. A stop of the execution (limit, cancellation) ends the iteration as today; `continue` concerns
   failures of single item runs only.
5. Under the `audit` profile, the `step.completed` or terminal event of the step carries the
   counts `itemsSucceeded` and `itemsFailed`.

### Outputs of a workflow (new section 5.10, sections 5.6.6 and 10.8)

`spec.outputs` declares what an execution of the workflow returns:

| Field | Type | Req. | Description |
| ----- | ---- | ---- | ----------- |
| `name` | string | yes | Output name ([section 5.6.4](../spec/v1/README.md#564-step-outputs)), unique in the list. At most 16 outputs. |
| `from` | string | yes | Exactly one expression: a reference `steps.<step-id>.outputs.<name>` (with field access where the output has a schema), or an alternative of such references ([AEP-0036](0036-steps-after-failure.md)). |
| `schema` | object | no | Schema ([section 5.9](../spec/v1/README.md#59-schemas)) the value MUST satisfy. |
| `classification` | string | no | Class of the output. Default: the class of the referenced step output. A lower class is a declassification ([section 7.2](../spec/v1/README.md#72-data-classification)). |
| `description` | string | no | For authors and callers. |

1. When the steps of `spec.workflow` have ended and the execution succeeded, the runtime evaluates
   every `from`. A reference without a value gives the output no value; that is not an error. A
   value that does not satisfy `schema` fails the execution with reason `handoffInvalid`.
   A failed or cancelled execution has no outputs.
2. **In the parent.** A workflow step MAY declare outputs with the names of outputs of the child
   workflow, next to `executionId` and `status`. They receive the values when the child
   succeeded and the step was started with `wait: true`. An output that the child does not
   declare fails the step with reason `outputMissing` before the child starts; validators check
   this when they can resolve the reference. A declared `schema` on the step output is validated
   in addition to the child's.
3. **Class.** The value arrives in the parent with the class the child recorded for it. It never
   arrives with a lower one, and the parent's `dataPolicy.classification` applies to it like to
   any input of a step.
4. **For a client.** `WorkflowRun.status.outputs` lists the outputs with `name`, `digest`, `size`
   and `classification`, never the value, as for step outputs
   ([section 10.8](../spec/v1/README.md#108-kind-workflowrun)). How an authorised client reads a
   value is the runtime's interface; a runtime that offers one MUST apply the access control of
   the execution and record the read under the `audit` profile.
5. The size limits of step outputs apply. `workflow.completed` carries the outputs as
   `artifact.created` events do (name, class, digest).
6. With `forEach` on the workflow step, each declared output is a list with one entry per item
   (section 5.6.5 rule 6).

### Typed list outputs (sections 5.6.5 and 5.9) - clarification

On an iterating step, the `schema` of an output describes **one entry**. The output of the step
is an array of such entries (with `null` for an item that did not produce it). Field access below
the output therefore starts with a position: `steps.scan.outputs.report.0.severity`. The limits of
section 5.9 apply to each entry; the list as a whole is limited by `maxItems` times the limit of
an entry, and a runtime MAY state a lower limit for the list in its conformance statement.

## Examples

```yaml
# child: repo-dependency-update
outputs:
  - name: result
    from: "${{ steps.open-pr.outputs.summary || steps.plan.outputs.nothingToDo }}"
    schema:
      type: object
      required: [outcome]
      additionalProperties: false
      properties:
        outcome: { type: string, enum: [pull-request, up-to-date] }
        url: { type: string, maxLength: 500 }
```

```yaml
# parent: one child per repository, five at a time, at most 4 USD each
- id: update
  type: workflow
  dependsOn: [list]
  forEach:
    items: "${{ steps.list.outputs.repositories }}"
    maxItems: 60
    concurrency: 5
    onItemFailure: continue
    minSucceeded: 1
    itemBudget:
      maxCostUsd: 4
      maxDuration: 2h
  workflow:
    ref: repo-dependency-update
    digest: sha256:9b2f6c1e4d8a0b7c3e5f1a2d4c6b8e0f1a3c5e7b9d0f2a4c6e8b0d1f3a5c7e9b
    inputs:
      repository: "${{ forEach.item.path }}"
  outputs:
    - name: result
- id: report
  agent: reporter
  dependsOn: [update]
  task: |
    Write the weekly summary. Per repository, in list order:
    status and reason: ${{ steps.update.outputs.items }}
    results: ${{ steps.update.outputs.result }}
```

## Schema changes

- `ForEach`: `onItemFailure`, `minSucceeded`, `itemBudget`. The restriction that excludes
  `forEach` from workflow steps and tool steps is removed.
- `WorkflowSpec.properties.outputs` (`name`, `from`, `schema`, `classification`, `description`).
- `WorkflowRunStatus`: `outputs`; `steps[].children`.
- Semantic rules: the references `forEach.*` in `workflow.inputs` and `args`;
  `forEach.reserved-output-items`; `forEach.min-succeeded-without-continue`;
  `workflow.output-from-not-a-step-output`; `step.workflow-output` is relaxed to the outputs the
  child declares when the reference can be resolved; on an iterating step the schema of an output
  is wrapped as the item schema of an array.

## Conformance impact

- `core`: all parts. A runtime that does not support them rejects a manifest that uses them (fail
  closed).
- `governance`: evaluation per item run; the class of workflow outputs.
- `audit`: `forEachIndex` in child executions, item counts, workflow outputs in
  `workflow.completed`.
- New cases in `conformance/v1/`: valid `5.6.5-for-each-workflow-step.yaml`,
  `5.6.5-for-each-tool-step.yaml`, `5.6.5-on-item-failure-continue.yaml`,
  `5.10-workflow-outputs.yaml`, `5.6.5-typed-list-output.yaml`; invalid one per semantic rule.
  The existing invalid cases for `forEach` on workflow and tool steps become valid cases; this is
  the one place where the suite of `v1` changes an expectation, and it is the intended effect of
  an addition.
- Runtime tests, once a runtime suite exists: a denied `workflow.start` for one item fails that
  item only; a child stopped for `itemBudget` does not stop the others; the parent's budget stops
  all children; outputs of a child arrive with their class.

## Compatibility and migration

Additive. Every manifest that is valid today stays valid with the same meaning: the new fields
are optional, the defaults (`onItemFailure: stop`, no workflow outputs) are today's behaviour, and
what becomes valid (`forEach` on workflow and tool steps) was rejected and weakens no governance
control, because each item run is evaluated like a single step. The typed list output is a
clarification; the reference checker accepts today a field access on the list that can never have
a value, and rejects the position that the text describes.

The implicit output `items` could collide with a declared output of that name on an iterating
step. Such a manifest is valid today; the rule applies only to steps that set `onItemFailure`.

## Security considerations

- Fan-out multiplies actions. Every start and every call is evaluated on its own, `maxItems` is
  a required bound in the reviewed manifest, and the budgets of the step and the workflow bound the total. An approval
  per item can mean many requests; authors who want one approval for the batch put an approval
  step in front and record the list as its subject ([AEP-0035](0035-approval-integrity.md)).
- `items` usually comes from a step output, which can be model output or content of an external
  system. A model can therefore choose **which** children start and with which inputs. The
  controls are the child's input validation, `resources` on `workflow.start`
  ([AEP-0037](0037-child-executions.md)), and where it matters a tool step that produces the list
  instead of a model.
- Workflow outputs carry data across an execution boundary. The class travels with the value and
  never falls on the way; a child's declassification is recorded in the child.
- `onItemFailure: continue` can hide failures. `minSucceeded` and the `items` output exist so
  that a workflow states how many failures it accepts and reports the rest.

## Privacy considerations

Results of children can contain personal data. Under `payload: metadata` only digests are
recorded, and `WorkflowRun.status` never contains values.

## Compliance note

AWP provides machine-readable governance primitives that can help organizations implement and
enforce their own compliance requirements. This proposal makes no compliance promise.

## Alternatives

- **Leave fan-out to the runtime's interface** (a command step that creates runs). That is what
  the example had to do; it moves the central activity of the workflow outside the protocol.
- **Outputs of the child as a single implicit value** (the outputs of its last step). No
  declaration, but the contract of a workflow would depend on its step order.
- **`continueOnError` on any step** instead of a rule for iterations. Wider, and it overlaps with
  `finally` and step status (AEP-0036); the failure of one of many items is the case that has no
  other solution.
- **A per-item budget only through child workflows.** Works once fan-out exists, but forces a
  child workflow where an agent or command step would do.

## Implementation status

No implementation of this AEP exists.

## Open questions

1. Should an approval be able to cover all item runs of a step with one request that shows the
   list, instead of one request per item?
2. Should `concurrency` be able to depend on the environment or on an input?
3. Is one resolution of the child for all items (rule 5) right for an iteration that runs for
   days, or should a runtime be allowed to cancel it when the child changes, as for pinned
   manifests (section 10.1)?
4. Should a failed execution be able to return outputs (an error report), for example through
   `finally` steps?
5. Should `items` also list the item value, or is the position enough?

## Decision

Not decided.

## References

- Spec `v1` sections 3.9, 5.6.4 to 5.6.7, 5.7, 5.9, 7.2, 10.4, 10.8.
- [AEP-0022](0022-step-iteration.md), [AEP-0028](0028-workflow-steps.md) (non-goals, open
  questions 1 and 2), [AEP-0012](0012-tool-steps.md), [AEP-0036](0036-steps-after-failure.md),
  [AEP-0037](0037-child-executions.md).
- [Runtime feedback](../docs/runtime-feedback.md) G125 to G128, G130.
