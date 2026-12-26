# AEP-0035: Approvals: what is approved, by whom, and what happens when nobody answers

| | |
| --- | --- |
| **AEP** | 0035 (number to be confirmed by a maintainer) |
| **Title** | Approvals: what is approved, by whom, and what happens when nobody answers |
| **Authors** | @agenticworkflowprotocol |
| **Shepherd** | to be assigned (not an author, [aep-process 5.1](../docs/aep-process.md#51-review-before-acceptance)) |
| **Type** | Specification |
| **Status** | Draft |
| **Reviewer roles needed** | security reviewer, runtime implementer, a person who operates approvals in production (release or incident management) |
| **Reviewers** | none yet |
| **Target API version** | `v1` for the optional fields, values and event data (parts A to D and F); every item of part E is marked as a clarification of `v1`, as "needs a decision" (the text is silent and the item picks one behaviour) or as a change for `v2alpha1` |
| **Profiles affected** | `governance`, `audit` |
| **Created** | 2026-12-26 |
| **Discussion** | issue to be opened |
| **Supersedes** | - |
| **Superseded-by** | - |

## Summary

An approval in `v1` records that a person agreed, but not to what, and several rules around it can
be read in two ways. This AEP adds: a **subject** that records the values the approver of an
approval step saw (part A); approval rules that depend on **inputs and tool arguments**, so that a
gate sits on the action instead of on a condition a model can influence (part B); a quorum **per
group** and an opt-in mode in which every requirement is satisfied on its own (part C);
**escalation** when nobody answers (part D); and statements on who may approve and what a rejected
vote does, each marked as a clarification, as needing a decision or as a change for `v2alpha1`
(part E). It also extends the approval events so that the audit trail shows what was approved
(part F). Without the new fields every manifest behaves as today.

## Motivation

Three workflows were written against the specification to test it: remediation of a production
incident, a staged release, and triage of support tickets with a human review (runtime feedback
section 14). All three needed approvals, and all three met the same gaps.

1. **An approval step approves a message.** An action approval is bound to one action request
   and shows its arguments ([spec 7.6](../spec/v1/README.md#76-human-approval)). An approval step
   has only a `message`. That the step after it uses the values the approver read holds only
   because the author wrote the same expression twice. `approval.requested` carries no message
   and no digest, so the audit trail cannot show what was approved.
2. **A condition can remove a gate.** An approval step accepts `when`, and a step that was skipped
   by its condition satisfies `dependsOn`
   ([spec 5.6.3](../spec/v1/README.md#563-execution-model)). "Review when the refund is above 100
   EUR" becomes a condition on a value a model wrote. A prompt injection in a ticket that makes the
   model write `0` removes the human. Policy conditions
   ([spec 8.3](../spec/v1/README.md#83-conditions)) cannot express the rule either: they know no
   input and no tool argument.
3. **Two groups cannot both be required.** "Two release managers, and one security reviewer for a
   high risk" cannot be written as one requirement: an approver "matches if they match any entry",
   and `minApprovals` counts over all of them. When a policy rule and the workflow both require an
   approval, [spec 8.4](../spec/v1/README.md#84-decision-combination) says "All applicable approval
   requirements MUST be satisfied (union of approver constraints, maximum of `minApprovals`,
   minimum of `timeout`)". The approver lists are merged into one, so two security reviewers
   approve a release without any release manager.
4. **Nobody answers.** `onTimeout` is `reject` or `fail`. An on-call engineer who does not answer
   within ten minutes ends the remediation; there is no second group.
5. **Who may approve is open in several places.** `approvers` is optional; an approval step, a
   policy rule or `requiredFor` without approvers validates and the text does not say who decides
   (only a `requireApproval` shorthand without `approval.approvers` is rejected,
   [spec 8.1](../spec/v1/README.md#81-workflow-policies)). Separation of duties is defined in
   `spec.approval` only; whether it holds for approval steps and policy rules is not stated. An
   execution started by a workflow step has no defined initiator, so `initiatorCannotApprove` does
   not reach into a child execution.
6. **`approval.rejected` has two meanings.** It is emitted when an approver rejects and when a
   separation-of-duties rule rejects a vote. Whether the second closes the request is not stated.

## Goals and non-goals

- Goals: record the values an approval step is given for; approval rules over inputs and
  arguments; requirements that can combine without weakening each other; a quorum per group;
  escalation; defined behaviour for
  invalid votes and for waits; events that prove what was approved.
- Non-goals: how a runtime authenticates approvers or presents requests (channels, user
  interfaces); delegation and substitution rules of an organisation; approvals with an edited
  value (runtime feedback G113, an own proposal); steps that run after a rejection (AEP-0036).

## Specification

### Part A: the subject of an approval step (section 7.6)

The `approval` object of an approval step (`type: approval`) gains:

| Field | Type | Req. | Description |
| ----- | ---- | ---- | ----------- |
| `subject` | list | no | The values the approval is given for. Each entry has `name` (a name, [section 3.4](../spec/v1/README.md#34-names-and-identifiers), unique in the list) and `value` (expression-enabled string, [section 3.9](../spec/v1/README.md#39-expressions)). At most 32 entries. |

1. The runtime renders every `value` when the request is created, with the rules for the
   arguments of a tool step ([section 5.6.7](../spec/v1/README.md#567-tool-steps), rule 3): a value
   that is exactly one expression keeps its JSON type.
2. The request MUST show approvers every entry with its name and rendered value, next to the
   message. A runtime that cannot show a value completely (size) MUST show its digest and offer
   the complete value.
3. The runtime computes the digest ([section 3.8](../spec/v1/README.md#38-digests)) of each
   rendered value and records it (part F). The input of each digest is the JSON serialization of
   [RFC 8785] of the rendered value. The **subject digest** of the request is the digest over the
   RFC 8785 serialization of the list of objects `{"name": ..., "digest": ...}`, one per entry, in
   the order of `subject`.
4. A reference without a value fails the step before a request is created, with the reason that
   applies to the other expression-enabled fields of the step (`missingOutput`,
   [section 5.6.3](../spec/v1/README.md#563-execution-model) item 9).
5. `subject` is allowed on approval steps only. For an action approval the subject is the action
   request itself (the action identifier and the rendered arguments), as today.

Outputs and inputs do not change during an execution, so a step that depends on the approval
step and reads the same references uses the values the approver saw. The subject records these
values; it does not bind the steps that follow. The runtime does not compare the subject with the
arguments of a later action, and a dependent step that reads other references is not stopped. An
approval that must hold for one action with exactly these arguments is an action approval
(`requiredFor`, or a rule of part B).

The runtime provides one output for the step, like `executionId` of a workflow step: `decision`,
with the value `approved`. A dependent step can then test in its condition whether an approval was
given (`steps.release.outputs.decision == "approved"`) instead of only whether the approval step
was not skipped. An approval step that is rejected or expires fails as today and produces no
output. The runtime provides `decision` only when the step does **not** declare an output of that
name: a manifest that declares it today (it validates, with the warning
`lint.approval-step-outputs`) keeps its meaning, a declared output that is never produced.

### Part B: approval rules over inputs and arguments (section 8.3)

Two attribute families are added to the conditions of policy rules:

| Attribute | Value |
| --------- | ----- |
| `inputs.<name>` | The value of the workflow input `<name>` of the execution. |
| `args.<path>` | A member of the rendered arguments of the action being evaluated. `<path>` is one or more member names joined with `.` (the path syntax of conditions, [section 3.12](../spec/v1/README.md#312-conditions), without indexes). |

1. `in` and `notIn` compare strings only: the value MUST be a JSON string and is compared with the
   entries of `values` character by character. Numbers are compared with the ordered operators
   only; there is no text form of a number in which `100`, `100.0` and `1e2` could differ.
2. `gt`, `gte`, `lt` and `lte` are allowed for these attributes. Both the value and the one entry
   of `values` MUST be JSON numbers (in `values`, written as a string that parses as a number).
3. An input without a value, a missing member, an action without arguments, a value that is not
   a string for `in` and `notIn` or not a number for an ordered operator is an attribute that
   cannot be determined: the fail-closed rule of section 8.3 applies (a `deny` rule applies, a
   `requireApproval` rule applies).
4. A rule that uses `args.*` MUST also contain an expression on `action` with the operator `in`;
   otherwise the manifest is invalid (`policy.args-without-action`). Arguments have a meaning only
   for named actions; `notIn` would name every other action.
5. The same `when` list is allowed in `spec.approval.rules`, a new optional list next to
   `requiredFor`: each entry has `when` (match expressions as in section 8.3) and optionally
   `approvers`, `minApprovals`, `timeout`, `onTimeout`, `escalation` and `message` that replace
   the values of `spec.approval` for this rule. A workflow can then state its own conditional
   approval without a `Policy` manifest.

Example: a refund above 100 needs a person, whatever a model wrote in an earlier step.

```yaml
approval:
  approvers:
    - role: support-lead
  rules:
    - when:
        - key: action
          operator: in
          values: [crm.createRefund]
        - key: args.amount
          operator: gt
          values: ["100"]
```

With a tool step ([section 5.6.7](../spec/v1/README.md#567-tool-steps)) the arguments are
rendered by the runtime from declared values, and the approver sees exactly what is sent. With an
agent step the arguments are what the model requested. In both cases the rule is evaluated by the
runtime on the action itself. A model can still request a smaller refund, and then a smaller
refund is what happens.

Limits of such a rule. It looks at one action: two refunds of 99 never meet it, so a limit on a
sum needs a limit on the number of calls as well (`budget.resources.maxToolCalls`, or a tool step
instead of an agent). It reads one named member: a tool that accepts the amount under a second
name, or inside a list (paths have no indexes, open question 4), is not covered by it.

### Part C: combining requirements and a quorum per group (sections 7.6 and 8.4)

`spec.approval` gains:

| Field | Type | Req. | Description |
| ----- | ---- | ---- | ----------- |
| `combine` | string | no | How the approval requirements of one request combine. `merged` (default): as step 3 of section 8.4 says today, one requirement with the union of the approver lists and the maximum of `minApprovals`. `perRequirement`: each requirement is satisfied on its own. |

1. **Each requirement on its own (`combine: perRequirement`).** Each applicable requirement (the
   workflow's `approval`, each applicable rule, the environment autonomy, the risk-level
   treatment) is satisfied by `minApprovals` approvals of approvers who match **its** `approvers`.
   One approval of one person counts for every requirement whose approvers that person matches.
   The action runs when all requirements are satisfied. `combine` applies to every approval
   request of the execution, also to requirements that come from a `Policy` manifest. Without
   `combine`, or with `merged`, nothing changes.
2. **Timeout in both modes.** The request expires after the minimum of the `timeout` values of
   all its requirements, satisfied or not, as section 8.4 says today. When the requirements
   disagree on `onTimeout`: if a requirement that is not satisfied at expiry says `fail`, the step
   fails; otherwise the expiry is a rejection of the action (`reject`).
3. **Approvers of requirements that name none.** The environment autonomy `approval-required`
   ([section 7.10](../spec/v1/README.md#710-environments)) and the risk-level treatment
   ([section 7.7](../spec/v1/README.md#77-risk-levels)) use `approvers`, `minApprovals`,
   `timeout`, `onTimeout` and `escalation` of `spec.approval`, unless the runtime documents
   platform approvers for them. **Needs a decision:** the text names no approvers for these two
   requirements, and a runtime may use approvers of its own today.
4. **Quorum per group.** An entry of `approvers` gains an optional `minApprovals` (integer, at
   least 1). A requirement whose entries carry `minApprovals` is always evaluated within itself,
   whatever `combine` says: its approver list is not merged with others, and it is satisfied when
   every such entry has that many approvals of distinct people who match it and the requirement's
   own `minApprovals` (default 1) is reached in total. One person counts for at most one entry of
   one requirement: the first entry in list order that the person matches and that still lacks
   approvals. A person who matches no such entry counts towards the total only.

```yaml
approval:
  approvers:
    - role: release-manager
      minApprovals: 2
    - role: security-reviewer
      minApprovals: 1
```

### Part D: escalation (section 7.6)

| Field | Type | Req. | Description |
| ----- | ---- | ---- | ----------- |
| `escalation` | list | no | Further approvers after a waiting time. Each entry has `after` (duration, [section 3.6](../spec/v1/README.md#36-durations), counted from the request, strictly increasing along the list, smaller than `timeout`) and `approvers` (as in section 7.6). At most 4 entries. |

1. When `after` passes and the requirement is not satisfied, the approvers of the entry are added
   to the people who may approve; nobody is removed. The runtime notifies them like the first
   approvers and emits `approval.escalated` (part F).
2. `timeout` stays the end of the request. `escalation` without an effective `timeout` is invalid
   (`approval.escalation-without-timeout`). The effective `timeout` is the one of the same object;
   an entry of `rules` (part B) without `timeout` uses the one of `spec.approval`. A policy rule
   states its own.
3. Separation of duties applies to escalation approvers as to all others.
4. `escalation` is allowed wherever an `approval` object with `approvers` is allowed: on approval
   steps, in `spec.approval`, in its `rules` (part B) and in policy rules.

### Part E: clarifications, decisions and changes for `v2alpha1`

Each item carries one of three marks ([spec 14](../spec/v1/README.md#14-versioning)).
**Clarification of `v1`**: the text already says it, and no conforming runtime changes its
behaviour. **Needs a decision**: the text is silent, a conforming runtime may behave either way
today, and the item picks one behaviour; the maintainers decide whether `v1` can state it or
whether it waits for `v2alpha1`. **`v2alpha1`**: the item changes a rule of `v1`.

1. **Each requirement on its own as the default.** Section 8.4 prescribes the merge: "union of
   approver constraints, maximum of `minApprovals`, minimum of `timeout`". A workflow requirement
   for release managers and a policy requirement for security reviewers are then satisfied by
   approvers of one group alone. `combine: perRequirement` (part C) is the way to avoid that in
   `v1`. Making it the default changes a runtime requirement for existing fields: **`v2alpha1`**.
2. **Separation of duties and the kinds of request.** `initiatorCannotApprove` holds for every
   approval request of an execution: approval steps, `requiredFor`, policy rules, environment
   autonomy and risk-level treatment. Section 7.8 says "any request in it". **Clarification of
   `v1`.** `actorCannotApproveOwnAction` is defined for actions; extending it to approval steps
   and stating separation of duties on an approval step or a policy rule: **`v2alpha1`**.
3. **The initiator of a child execution** ([section 5.6.6](../spec/v1/README.md#566-workflow-steps))
   is the initiator of the top-level execution of the chain; the child's `workflow.started`
   records it. Without this, the person who starts a release can approve its production stage
   when the stage is a child workflow. **Needs a decision** (the text is silent);
   [AEP-0037](0037-child-executions.md) carries the rule.
4. **An invalid vote and a rejection.** `approval.rejected` gains the field `final` (part F), an
   addition: `true` when the event closes the request, `false` when it records a vote that was
   not counted. A rejection closes the request when it comes from a person who matches the
   approvers of a requirement of the request at that time (approvers of an escalation entry from
   its `after` on): one valid rejection is a veto, also when approvals were already given.
   Separation of duties restricts approving, not rejecting: the initiator may reject when they
   match the approvers. This follows section 7.6 ("A rejection MUST prevent the action").
   **Needs a decision:** an approval that violates a separation-of-duties rule, or a second
   approval of the same person, is not counted and leaves the request open; the runtime emits
   `approval.rejected` with `reason: separationOfDuties` or `duplicateApprover` and
   `final: false`. Section 7.8 says only that such an approval is rejected, and a runtime that
   closes the request conforms today.
5. **Waiting and limits.** Waiting for an approval counts against the step `timeout` and
   `budget.maxDuration`, as section 5.8.4 says for human input. Of a step `timeout` and
   `approval.timeout`, the one that ends first applies. **Needs a decision:** section 7.6 does not
   say it for approvals. For an approval step, `onTimeout: reject` and `fail` have the same effect
   (the step fails, section 7.6): **clarification of `v1`**. The step reason `approvalExpired` for
   both cases is a new reason; `v1` names none.
6. **An approval without approvers.** `approvers` absent or empty means that nobody can approve:
   the request can only expire, unless the runtime documents platform approvers (part C item 3).
   Validators SHOULD warn (`lint.approval-without-approvers`). Making `approvers` REQUIRED turns
   valid manifests invalid: **`v2alpha1`**.
7. **A skipped approval step gates nothing** (section 5.6.3 item 2). This stays as it is. The
   security considerations of [section 12](../spec/v1/README.md#12-security-considerations) gain
   a sentence, and validators SHOULD warn when the `when` of an approval step reads a step output
   (`lint.approval-condition-on-step-output`). A gate that must hold belongs on the action (part
   B) or is tested by the gated step through `outputs.decision` (part A). **Clarification of
   `v1`.**
8. **Separation of duties by default.** Under the `governance` profile, `initiatorCannotApprove`
   should hold unless a manifest switches it off. That changes a runtime requirement: **`v2alpha1`**.

### Part F: events (section 10.4)

| Type | Change |
| ---- | ------ |
| `approval.requested` | New `data`: `subject` (list of `name` and `digest`; with `payload: full` also `value`), `messageDigest` (digest of the rendered message, when there is one), `toolRequestId` (event id of the `tool.requested` event, for an action approval), `combine` (`merged` or `perRequirement`), `requirements` (list: `source`, one of `workflow`, `rule`, `policy`, `environment`, `risk`, with the rule or policy reference; `approvers`; `minApprovals`). The existing `approvers` and `minApprovals` stay REQUIRED and carry the merged values (the union of the approver lists, the maximum of `minApprovals`) in both modes; a consumer that needs the single requirements reads `requirements`. |
| `approval.granted` | New `data`: `subjectDigest` (the subject digest of part A rule 3, or the digest of the RFC 8785 serialization of the rendered arguments for an action approval), `requirements` (the sources this approval counts for). |
| `approval.rejected` | New `data`: `final` (boolean, part E item 4). Absent means `true`. |
| `approval.escalated` | New type. When an escalation entry took effect. `data`: `requestId`, `requirement` (the source, as in `requirements`), `approvers`, `after`. |

Under the `audit` profile a runtime MUST emit the new fields when the corresponding manifest
field is used (`subject`, `escalation`, per-entry `minApprovals`, `rules`, `combine`) and SHOULD
emit `messageDigest`, `toolRequestId` and `requirements` for every request.

## Examples

The production stage of a release. The approvers see the notes, the risk and the digest of the
artefact; two release managers and one security reviewer are needed; after four hours the head of
engineering may approve as well.

```yaml
- id: approve-production
  type: approval
  dependsOn: [assess, build]
  approval:
    message: "Release ${{ inputs.service }} ${{ inputs.version }} to production"
    subject:
      - name: artifact
        value: "${{ steps.build.outputs.imageDigest }}"
      - name: risk
        value: "${{ steps.assess.outputs.risk }}"
      - name: notes
        value: "${{ steps.assess.outputs.releaseNotes }}"
    approvers:
      - role: release-manager
        minApprovals: 2
      - role: security-reviewer
        minApprovals: 1
    timeout: 8h
    escalation:
      - after: 4h
        approvers:
          - role: head-of-engineering
- id: deploy-production
  type: tool
  dependsOn: [approve-production, build]
  when: steps.approve-production.outputs.decision == "approved"
  tool: { server: deploy, name: rollout }
  args:
    service: "${{ inputs.service }}"
    image: "${{ steps.build.outputs.imageDigest }}"
```

## Schema changes

Names are those of `schema/awp.v1.json`.

- `Approval` (`spec.approval`): `combine`, `escalation`, `rules` (`when`, `approvers`,
  `minApprovals`, `timeout`, `onTimeout`, `escalation`, `message`).
- `ApprovalStep` (the `approval` object of an approval step): `subject`, `escalation`.
- The inline `approval` object of `Rule` (policy rules): `escalation`.
- Per-entry `minApprovals`: `Approver` is also the entry of `answerers` (`InputStep`,
  `HumanInput`) and stays as it is. The `approvers` lists of `Approval`, `ApprovalStep`, `Rule`,
  `rules` and `escalation` use a new definition `ApproverEntry` (`Approver` plus `minApprovals`),
  so that `minApprovals` stays invalid on an answerer.
- `MatchExpression.key` is checked by the semantic rules: they accept `inputs.<name>` and
  `args.<path>`, and `policy.operator-not-ordered` allows the ordered operators for them.
- Semantic rules: `approval.subject-duplicate-name`, `approval.escalation-order` (not increasing,
  or not below `timeout`), `approval.escalation-without-timeout`, `policy.args-without-action`
  (no expression on `action` with the operator `in`), `policy.unknown-input` (`inputs.<name>` in
  `spec.approval.rules` that names no declared input; in a `Policy` manifest it cannot be
  checked), `policy.operator-needs-number`; warnings `lint.approval-without-approvers`,
  `lint.approval-condition-on-step-output`.
- The implicit output `decision` of an approval step that does not declare it is accepted in
  references and conditions like `answer` of an input step.

## Conformance impact

- `governance`: every part. A runtime that does not support `subject`, `rules`, `combine`,
  `escalation` or per-entry `minApprovals` rejects a manifest that uses them (fail closed,
  [spec 3.3](../spec/v1/README.md#33-unknown-fields-and-extensions)).
- `audit`: part F.
- New cases in `conformance/v1/`: valid `7.6-approval-subject.yaml`, `7.6-approval-escalation.yaml`,
  `7.6-approvers-quorum-per-group.yaml`, `7.6-approval-rules-on-arguments.yaml`,
  `7.6-approval-combine-per-requirement.yaml`, `8.3-condition-on-input.yaml`; invalid one per
  semantic rule above. The existing valid case `5.6.4-approval-step-outputs.yaml` (an approval
  step that declares `decision`) keeps its result.
- Runtime tests, once a runtime suite exists: with `combine: perRequirement`, two requirements
  with disjoint approvers are not satisfied by approvers of one, and without it they are; a
  declared output `decision` of an approval step stays without a value; escalation adds approvers
  at `after`; a rule on `args.amount` applies when the argument is missing. A test for an invalid
  vote follows the decision on part E item 4.

## Compatibility and migration

- **Additions.** `subject`, the attributes `inputs.<name>` and `args.<path>`, `spec.approval.rules`,
  `combine`, per-entry `minApprovals`, `escalation`, the event data of part F and the event
  `approval.escalated` are optional. Without them every manifest that is valid today stays valid
  with the same meaning: requirements combine as section 8.4 says (`combine` defaults to
  `merged`), and the minimum of all `timeout` values ends a request in both modes. A manifest
  that uses an addition is rejected by a runtime that does not know it.
- **The output `decision`.** An approval step that declares an output named `decision` is valid
  today and runs: the output is never produced, so it has no value (section 5.6.4), and
  `exists(steps.<id>.outputs.decision)` is `false`. The conformance suite has such a case. The
  runtime therefore provides `decision` only for a step that does not declare it, and these
  manifests keep their meaning. A manifest that reads `decision` of a step that does not declare
  it is invalid today.
- **Clarifications of `v1`** (part E): item 2 for `initiatorCannotApprove`, item 5 for the equal
  effect of `reject` and `fail` on an approval step, item 7. They change no behaviour the text
  defines; item 7 adds a warning and a sentence.
- **Needs a decision** (the text is silent, the item picks one behaviour, a runtime may have to
  change): part C item 3 (approvers of the environment and risk requirements), part E item 3
  (initiator of a child), item 4 (an invalid vote leaves the request open) and item 5 (waiting
  counts against the limits). If the maintainers do not accept one of them for `v1`, it becomes
  an explicit field with today's freedom as the default, or moves to `v2alpha1`.
- **`v2alpha1`**: `perRequirement` as the default (part E item 1), separation of duties beyond
  `initiatorCannotApprove` on approval steps (item 2), required `approvers` (item 6), separation
  of duties by default (item 8).
- The reason `approvalExpired` is new. `approval.rejected` with `final: false` is new for
  consumers that treat every `approval.rejected` as the end of a request; it is emitted only by a
  runtime that leaves the request open (part E item 4).

## Security considerations

- The subject closes the gap between what a person read and what the audit trail can prove. It
  does not prove that the person read it, and it does not bind the steps that follow: a dependent
  step can read other values than the subject shows. A reviewer of the manifest checks that; the
  runtime does not.
- Rules over arguments move a gate from the control flow, which a model can influence through the
  values it writes, to the action, which the runtime evaluates. The fail-closed rule matters
  here: a missing or malformed argument must require the approval, never skip it.
- A threshold on one argument is passed by splitting: several calls below it, each without an
  approval. It is also passed when the tool takes the value under another name or inside a list.
  A rule on an argument needs a limit on the number of calls next to it, and an `argsSchema` or
  a tool step that fixes the shape of the arguments.
- With the default `combine: merged`, the approvers of one requirement satisfy another (part E
  item 1). A workflow that relies on two groups sets `perRequirement` or a quorum per group; an
  organisation policy cannot set it for a workflow.
- A value in `subject` or in arguments can be content from an untrusted source (a ticket text, a
  web page). It is shown to approvers as data. A runtime MUST NOT render it as markup that can
  imitate parts of the request (the approve button, the name of the workflow).
- Escalation widens the group of approvers over time. The entries are part of the reviewed
  manifest; a runtime MUST NOT add approvers of its own.
- Counting one person for several requirements under `perRequirement` (part C item 1) is
  intended: the requirements name roles, and a person can hold two. An organisation that wants
  different people uses the per-group quorum of item 4, where a person counts for one entry only.

## Privacy considerations

`approval.granted` and `approval.rejected` already carry the approver. `subject` values can
contain personal data; under `payload: metadata` only their digests are recorded. A digest of a
short value (a risk level) can be guessed; the audit trail is access-controlled data anyway.

## Compliance note

AWP provides machine-readable governance primitives that can help organizations implement and
enforce their own compliance requirements. This proposal makes no compliance promise.

## Alternatives

- **Bind an approval step to the step after it** (the approval names a tool step and shows its
  rendered arguments). Precise, but an action approval on that tool step already does this
  (`requiredFor` or a rule), with the binding to `tool.requested` that section 7.6 defines. The
  subject is for approvals that gate more than one action.
- **Conditions in the grammar of section 3.12 on `requiredFor` entries** instead of match
  expressions. More expressive, but a second condition language inside governance rules, and
  policies would still lack it. Match expressions with two attribute families keep one form.
- **A status root for steps in conditions** (`steps.<id>.status`) instead of the `decision`
  output. [AEP-0036](0036-steps-after-failure.md) proposes that root for steps that run after a
  failure; for the question "was this approved" an output reads better and fails closed when the
  approval step did not run (the reference has no value).
- **Forbid `when` on approval steps.** Removes the fail-open case, but turns valid manifests
  invalid and removes a useful form (an approval that is needed only in production). The warning
  and part B address the dangerous form.
- **Do nothing.** Authors keep writing the same expression in the message and in the next step,
  and keep building escalation from input steps.

## Implementation status

No implementation of this AEP exists. The reference checker reports the two warnings of the schema
changes.

## Open questions

1. Should `subject` also be allowed on an input step, so that an answer can be requested "for"
   recorded values?
2. Should an approval be able to carry a comment of the approver, recorded in `approval.granted`?
   AEP-0017 kept comments out of approvals so that an answer is never mistaken for a decision.
3. Is "one valid rejection is a veto" right for large groups, or should a requirement be able to
   state a number of rejections?
4. Should `args.<path>` allow indexes into arrays, with the limits of section 3.12?
5. Should escalation be able to replace the first approvers instead of adding to them?
6. In an environment with `approval-required`, a workflow with an approval step for a plan and
   tool steps that carry it out asks twice: once for the plan and once per action. Should an
   approval step be able to name the tool steps it approves (`approval.for: [scale]`), show their
   rendered arguments as its subject and count as their action approval when its approvers
   satisfy the action's requirements?
7. Which actor type does an action of a tool step have
   ([section 5.6.7](../spec/v1/README.md#567-tool-steps) says only that its events carry no
   `agentId`), and does `actorCannotApproveOwnAction` cover it on behalf of the initiator? The
   answer decides which policy rules on `actor.type` match such an action; runtime feedback G111
   lists it as open.
8. Should an organisation policy be able to demand `combine: perRequirement` of the workflows it
   applies to, before `v2alpha1` makes it the default?

## Decision

Not decided.

## References

- Spec `v1` sections 5.6.3, 5.6.7, 7.6, 7.7, 7.8, 7.10, 8.3, 8.4, 10.4, 12.
- [AEP-0017](0017-human-input.md) (human input), [AEP-0036](0036-steps-after-failure.md),
  [AEP-0037](0037-child-executions.md).
- [Runtime feedback](../docs/runtime-feedback.md) sections 13 and 14.

[RFC 8785]: https://www.rfc-editor.org/rfc/rfc8785
