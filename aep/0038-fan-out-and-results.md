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
| **Target API version** | `v1` (optional additions; they change the result of existing invalid conformance cases, see Conformance impact); stricter rules for typed list outputs and for the budget of a child are marked `v2alpha1` |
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
be written in `v1`. All three are optional fields or forms that `v1` rejects today; a manifest
that uses none of them behaves as before.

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

1. `forEach` is allowed on a step with `type: workflow` and on a step with `type: tool`. The
   restriction stands in six places of the text, and each is replaced in place, so that no rule
   changes its number:
   - section 5.6.1, row `forEach` of the common fields ("Only on `agent` and `command` steps"):
     "On `agent`, `command`, `workflow` and `tool` steps";
   - section 5.6.1, rows `workflow` and `tool` of the fields per type: `forEach` leaves the lists
     after "No";
   - section 5.6.5, first sentence ("runs an `agent` or `command` step once per item"): the four
     step types;
   - section 5.6.6 rule 10 and section 5.6.7 rule 7 ("`forEach` is not allowed on a ... step in
     `v1`"): "`forEach` is allowed; section 5.6.5 applies";
   - section 3.9 ("MUST only be used in the `task` and `env` values"): the fields of rule 2.
2. `forEach.item`, `forEach.item.<key>` and `forEach.index` are allowed in `workflow.inputs`
   values and in every string value of `args`, of a step that declares `forEach`. They are not
   allowed in `workflow.environment` ([AEP-0037](0037-child-executions.md)): an item never
   chooses the environment of a child. In a value of `args` or `workflow.inputs` that is exactly
   one such expression, the item or field keeps its JSON type (section 5.6.7 rule 3), so an
   object item reaches a child input of type `object`. A `forEach.item.<key>` that does not exist
   has no value: in `args` and `workflow.inputs` the item run fails with reason `missingInput`
   (section 5.6.7 rule 3). The empty string of section 3.9 stays the rule for `task` and `env`.
3. **Each item run is one action.** An item run of a workflow step starts one child execution
   through the action `workflow.start`; an item run of a tool step is one action of the tool.
   Permissions, policies, approvals and budgets are evaluated per item run, with the rendered
   inputs or arguments of that item. An approval that the action requires is asked per item run.
4. **Children.** Each child execution records `parentExecutionId`, `parentStepId` and the item
   position (`forEachIndex`). Rule 12 of section 5.6.6 (recorded child) holds per item run:
   `WorkflowRun.status.steps[].child` becomes a list `children` with one entry per item for an
   iterating workflow step. The chain depth of rule 6 counts a fan-out as one level.
5. **Resolution.** The child is resolved when the step runs, once, before the first item run
   (section 5.6.6 rule 2), and every item run starts that child (its name, version and digest). A
   change of the child manifest during the iteration does not reach later items. Section 3.13
   rule 3 names the start of the execution instead; runtime feedback G129 records that the two
   sentences disagree, and this rule follows 5.6.6.
6. **`wait: false` is not allowed with `forEach`** (`forEach.detached-children`). A detached
   child has no budget relation to its parent (runtime feedback G102): up to `maxItems` children
   would run at once, outside every budget of the parent, and `concurrency` would limit only the
   starts. The combination waits until detached children have such a relation.
7. **Cancellation and stops.** Cancelling the parent, or stopping it for a limit, cancels the
   children of running item runs (section 5.6.6 rule 9); not started item runs do not start.
8. `maxItems` stays REQUIRED. Exceeding it fails the step with the new reason `tooManyItems`; the
   reason `itemsNotAList` stays for a value that is no list.

### Budget per item (section 5.6.5)

| Field | Type | Req. | Description |
| ----- | ---- | ---- | ----------- |
| `forEach.itemBudget` | object | no | Budget ([section 5.7](../spec/v1/README.md#57-budgets-and-resources)) of each item run. An item run that would exceed it fails with reason `budgetExceeded`; the other item runs are not affected. |

1. Usage of an item run counts against `itemBudget`, the step budget, the agent budget and the
   workflow budget; the effective limit is the minimum, as for all nested budgets.
2. An exceeded `itemBudget` ends the item run and not the execution. This is an exception to
   section 5.7 ("MUST stop the execution with the status `failed`") that holds for this new
   field only; a limit of the step, the agent or the workflow stops the execution as today. What
   the failed item run means for the step is decided by `onItemFailure` (below).
3. For an item run of a workflow step, **all** usage counters of the child execution (cost,
   duration, tokens, tool calls, steps) count against `itemBudget`. Against the budgets of the
   step and of the parent execution the child counts as today, with "cost and duration"
   (section 5.6.6 rule 5). Counting every usage counter of a child against the parent changes a
   rule for manifests that are valid today (a parent with `maxSteps` whose child uses more
   succeeds today): **`v2alpha1`**, runtime feedback G128.

### Continuing after a failed item (section 5.6.5)

| Field | Type | Req. | Description |
| ----- | ---- | ---- | ----------- |
| `forEach.onItemFailure` | string | no | `stop` (default): rules 5 and 6 of section 5.6.5 as today. `continue`: a failed item run does not stop the others. |
| `forEach.minSucceeded` | integer | no | Only with `continue`: the number of item runs that MUST succeed for the step to succeed, at least `1`. Default `1`. The effective value is capped at the number of items, so an empty list makes the step succeed as today (section 5.6.5 rule 1). |

With `onItemFailure: continue`:

1. A failed item run (after its retries) does not stop the iteration. The step succeeds when all
   item runs have ended and at least `minSucceeded` of them (capped at the number of items)
   succeeded; otherwise it fails with the new reason `tooManyItemsFailed`.
2. Each declared output of the step is a list with one entry per item, in the order of `items`.
   A failed item run contributes `null`, like an item run that did not produce the output.
3. The runtime provides one more output, `items`, which the step does not declare: a list with
   one entry per item, each an object with `index`, `status` (`succeeded` or `failed`), `reason`
   (for a failed item run) and, for a workflow step, `executionId`. It has the schema that this
   section defines and can be read with field access (`steps.update.outputs.items.0.status`). A
   step with `onItemFailure: continue` MUST NOT declare an output named `items`
   (`forEach.reserved-output-items`). An iterating step without `onItemFailure: continue` may
   declare one as today; the runtime provides none for it.
4. A stop of the execution (limit, cancellation) ends the iteration as today; `continue` concerns
   failures of single item runs only.
5. The runtime records the counts `itemsSucceeded` and `itemsFailed` of the step in
   `WorkflowRun.status.steps[]`. `v1` has no event for the end of a step (runtime feedback G106);
   the events of each item run carry `forEachIndex` as today, and an event for the end of a step
   carries the two counts once one exists.

### Outputs of a workflow (new section 5.10, sections 5.6.6 and 10.8)

`spec.outputs` declares what an execution of the workflow returns:

| Field | Type | Req. | Description |
| ----- | ---- | ---- | ----------- |
| `name` | string | yes | Output name (the pattern of step outputs, [section 5.6.1](../spec/v1/README.md#561-common-step-fields)), unique in the list. The names `executionId`, `status` and `items` are reserved: a workflow step provides outputs of these names itself. At most 16 outputs. |
| `from` | string | yes | Exactly one expression: a reference `steps.<step-id>.outputs.<name>` to a step of `spec.workflow` (with field access where the output has a schema), or an alternative of such references ([AEP-0036](0036-steps-after-failure.md)). The rule of section 3.9 that a step reference is used only in a step that depends on the referenced step does not apply here: `from` belongs to no step and may name any step of `spec.workflow`. |
| `schema` | object | no | Schema ([section 5.9](../spec/v1/README.md#59-schemas)) the value MUST satisfy. |
| `classification` | string | no | Class of the output. Default: the class of the referenced step output. A lower class is a declassification ([section 7.2](../spec/v1/README.md#72-data-classification)). `dataPolicy.outputs` names step outputs and does not apply to the outputs of the workflow. |
| `description` | string | no | For authors and callers. |

1. When the steps of `spec.workflow` have ended and all of them succeeded or were skipped by
   condition, the runtime evaluates every `from`. A reference without a value gives the output no
   value; that is not an error. A value that does not satisfy `schema` fails the execution with
   reason `handoffInvalid`. A failed or cancelled execution has no outputs. In a workflow with a
   finally phase ([AEP-0036](0036-steps-after-failure.md)) the outputs are evaluated before the
   phase starts: a failing output schema makes `execution.status` `failed`, and an execution
   that fails in its finally phase (`finallyFailed`) has no outputs.
2. **In the parent.** A workflow step MAY declare outputs with the names of outputs of the child
   workflow, next to `executionId` and `status`. They receive the values when the child
   succeeded and the step was started with `wait: true`. An output that the child does not
   declare fails the step with the new reason `outputNotDeclared` before the child starts;
   validators check this when they can resolve the reference. A declared `schema` on the step
   output is validated in addition to the child's.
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

### Typed list outputs (sections 5.6.5 and 5.9)

On an iterating step, the `schema` of an output describes **one entry**: each item run validates
its own value against it (section 5.6.5 rule 3). The output of the step is a list of such entries
(with `null` for an item that did not produce it, rule 6).

1. **Addition.** Field access below such an output MAY start with a position, followed by keys
   that the schema allows: `steps.scan.outputs.report.0.severity`. Validators reject this form
   today (`expr.field-not-in-schema`).
2. **The form without a position stays valid in `v1`.** `steps.scan.outputs.report.severity`
   validates today, because the checker applies the schema to the list, and it can never have a
   value at run time. Rejecting it would turn valid manifests invalid, so validators SHOULD warn
   (`lint.list-output-field-access`) and keep accepting it. Rejection: **`v2alpha1`**.
3. The limits of section 5.9 apply to each entry. The list as a whole is limited by `maxItems`
   times the limit of an entry, and a runtime MAY state a lower limit for the list in its
   conformance statement.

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
    minSucceeded: 1        # capped at the number of items: a team without repositories succeeds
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

Names are those of `schema/awp.v1.json`.

- `ForEach`: `onItemFailure`, `minSucceeded`, `itemBudget`. In `Step`, the branches for
  `type: workflow` and `type: tool` no longer exclude `forEach`.
- `WorkflowSpec.properties.outputs` (`name`, `from`, `schema`, `classification`, `description`).
- `WorkflowRunStatus`: `outputs`; `steps[].children`, `steps[].itemsSucceeded`,
  `steps[].itemsFailed`.
- Semantic rules: the references `forEach.*` in `workflow.inputs` and `args`
  (`expr.iteration-outside-forEach` keeps rejecting them elsewhere, also in
  `workflow.environment`); `forEach.reserved-output-items`;
  `forEach.min-succeeded-without-continue`; `forEach.detached-children`;
  `workflow.output-from-not-a-step-output`; `workflow.output-reserved-name`;
  `expr.step-reference-outside-step` does not apply to `spec.outputs[].from`;
  `step.workflow-output` is relaxed to the outputs the child declares when the reference can be
  resolved; on an iterating step, field access below an output with a schema accepts a position
  followed by the keys of the schema, and the form without a position gets the warning
  `lint.list-output-field-access`.
- Step reasons: `tooManyItems`, `tooManyItemsFailed`, `outputNotDeclared`.

## Conformance impact

- `core`: all parts. A runtime that does not support them rejects a manifest that uses them (fail
  closed).
- `governance`: evaluation per item run; the class of workflow outputs.
- `audit`: `forEachIndex` in child executions, workflow outputs in `workflow.completed`.
- New cases in `conformance/v1/`: valid `5.6.5-for-each-workflow-step.yaml`,
  `5.6.5-for-each-tool-step.yaml`, `5.6.5-on-item-failure-continue.yaml`,
  `5.10-workflow-outputs.yaml`, `5.6.5-typed-list-output.yaml`; invalid one per semantic rule.
- **Existing cases change their result.** The invalid cases for `forEach` on workflow and tool
  steps, for `forEach.*` outside `task` and `env`, and for an output of a workflow step other
  than `executionId` and `status` become valid, or invalid for another reason. Under
  [aep-process 6.3](../docs/aep-process.md#63-repository-releases) the conformance suite gets a
  new MAJOR version "when the expected result of an existing case changes"; this AEP needs that
  bump, and a conformance statement names the suite version it was tested with. No valid case
  becomes invalid.
- Runtime tests, once a runtime suite exists: a denied `workflow.start` for one item fails that
  item only; a child stopped for `itemBudget` does not stop the others; the parent's budget stops
  all children; outputs of a child arrive with their class; `minSucceeded: 1` with an empty list
  succeeds.

## Compatibility and migration

- **Additions.** Every manifest that is valid today stays valid with the same meaning: the new
  fields are optional, the defaults (`onItemFailure: stop`, no `itemBudget`, no workflow outputs)
  are today's behaviour, and what becomes valid (`forEach` on workflow and tool steps, `forEach.*`
  in their fields, further outputs on a workflow step, a position in the field access below a
  list output) was rejected and weakens no governance control, because each item run is
  evaluated like a single step. A manifest that uses an addition is rejected by a runtime that
  does not know it.
- **The suite.** Existing invalid cases change their result, which is a MAJOR version of the
  conformance suite (Conformance impact). The numbering of the rules in the text stays, because
  the restricting sentences are replaced in place.
- **Typed list outputs.** The field access without a position on a list output stays valid with
  a warning; rejecting it is a change for `v2alpha1`.
- **Budget of a child.** Against the parent a child counts with cost and duration as today. All
  usage counters count only against the new `itemBudget`. The general rule is a change for
  `v2alpha1`.
- **The output `items`.** An iterating step that declares an output named `items` is valid today
  and stays valid: the name is reserved only on a step that sets `onItemFailure: continue`,
  which no manifest does today.
- **New reasons.** `tooManyItems` (a list longer than `maxItems`; `v1` names no reason for it),
  `tooManyItemsFailed`, `outputNotDeclared`.

## Security considerations

- Fan-out multiplies actions. Every start and every call is evaluated on its own, `maxItems` is
  a required bound in the reviewed manifest, and the budgets of the step and the workflow bound
  the total: every child of a fan-out is started with `wait: true`, so its cost and duration
  count against the parent (section 5.6.6 rule 5). Detached children would escape these budgets,
  which is why `wait: false` is not allowed with `forEach`. Tokens, tool calls and steps of a
  child are bounded per item by `itemBudget` and by the child's own budget, not by the parent's.
  An approval per item can mean many requests; authors who want one approval for the batch put an
  approval step in front and record the list as its subject
  ([AEP-0035](0035-approval-integrity.md)).
- `items` usually comes from a step output, which can be model output or content of an external
  system. A model can therefore choose **which** children start and with which inputs, and which
  arguments a tool step sends, up to `maxItems` times. It cannot choose the environment of a
  child: `forEach.*` is not allowed in `workflow.environment`. The controls are the child's
  input validation, `argsSchema` on a tool step, `resources` on `workflow.start`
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
