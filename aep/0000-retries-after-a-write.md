# AEP-0000: Retries after a write action

| | |
| --- | --- |
| **AEP** | 0000 (assigned by a maintainer) |
| **Title** | Retries after a write action |
| **Authors** | @salahmakboul |
| **Shepherd** | Maintainer GitHub handle (assigned) |
| **Type** | Specification |
| **Status** | Draft |
| **Reviewer roles needed** | runtime implementer, security reviewer |
| **Reviewers** | none yet |
| **Target API version** | `v1` (compatible addition: one optional step field, one optional tool field) |
| **Profiles affected** | `core`, `mcp`, `http`, `security` |
| **Created** | 2026-12-30 |
| **Discussion** | [#37](https://github.com/agenticworkflowprotocol/agenticworkflowprotocol.org/issues/37) |
| **Supersedes** | - |
| **Superseded-by** | - |

## Summary

`retries` repeat a whole step. If the step wrote something and the reply was lost, the retry writes it again. This
proposal defines an attempt, lets a step say what happens after a write whose result is unknown, treats tool steps and
agent steps separately, and lets a tool step send an idempotency key to a tool that accepts one.

## Motivation

A tool step creates a ticket. The server stores the ticket and the connection closes before the answer arrives. The
attempt failed, but the ticket exists. With `retries: 1` the runtime runs the step again
([section 5.6.7](../spec/v1/README.md#567-tool-steps), rule 5) and there are two tickets. The same happens when the
runtime itself stops after the call and continues the execution later.

For HTTP operations, [section 5.5.5](../spec/v1/README.md#555-http-apis) (rule 7) leaves `POST` and `PATCH` to the
author, but the author has no field to say "do not repeat this one". For MCP tools and agent steps the specification
says nothing about it.

Measured with a small step runner (scripted model, local HTTP server, `retries: 1`, 10 runs per row, the same result in
all 10; it is a model of the text, not an AWP runtime; script in
[#37](https://github.com/agenticworkflowprotocol/agenticworkflowprotocol.org/issues/37)):

| Step | Rule | Fault | Writes (wanted) |
| --- | --- | --- | --- |
| tool | today | reply lost | 2 (1) |
| tool | stop after a write; the write is recorded when its reply arrives | reply lost | 2 (1) |
| tool | stop after a write; the write is recorded after the call | runtime stopped | 2 (1) |
| tool | stop after a write; the write is recorded before the call | either | 1 (1), step stops |
| tool | idempotency key | either | 1 (1), step succeeds |
| agent, other words in attempt 2 | tool marked idempotent | reply lost | 2 (1) |
| agent, other words in attempt 2 | idempotency key from the arguments | reply lost | 2 (1) |

## Goals and non-goals

- Goals: say what an attempt is; stop a second write that nobody asked for; keep a safe way to retry; the same rule after
  a restart of the runtime.
- Non-goals: undoing a write; finding out what happened to it; delays between attempts (see Open questions); a promise
  that a write happens exactly once.

## Specification

### Section 5.6.1 (common step fields), new row

| Field | Type | Req. | Description |
| --- | --- | --- | --- |
| `afterUnknownWrite` | string | no | What the runtime does when an attempt ends and the result of a write action is unknown: `stop` or `retry`. MUST NOT be set on a step without `retries`. Absent: see section 5.6.8, rule 6. |

### Section 5.5 (tools), new field of an MCP tool declaration or HTTP operation

| Field | Type | Req. | Description |
| --- | --- | --- | --- |
| `idempotencyKey` | object | no | Where the tool takes a key that identifies a request: `header` (HTTP operations only) or `argument` (name of a tool argument), exactly one of them. It is a statement of the author that the tool does not repeat an action for a key it has already seen. |

### New section 5.6.8 Attempts and unknown writes

1. An **attempt** is one run of a step, or of one item run of an iterating step. The first attempt has the number 1.
   A step with `retries: n` has at most `n + 1` attempts. `timeout` applies to each attempt;
   `budget.maxDuration` applies to the execution with all its attempts.
2. A **write action** is every action except one that is known to only read: a `GET` operation of an HTTP API, or a tool
   that a reviewed catalog gives the access class `read`. An annotation sent by a tool server is not enough.
3. **Record before the call.** On a step with `afterUnknownWrite: stop`, the runtime MUST record durably that a write
   action has started before it sends the action, and MUST record its result when it arrives.
4. A write action is **unknown** when its start is recorded and its result is not. A lost connection, a timeout and a
   stop of the runtime all lead to this state.
5. **`stop`.** The runtime MUST NOT start another attempt of a step that has an unknown write. The step gets the status
   `failed` with the reason `writeUnknown`. The same holds when the runtime continues an execution after a restart.
   In a **tool step**, the runtime MAY start another attempt if rule 7 applies. In an **agent step**, the runtime also
   MUST NOT start another attempt after a write action that succeeded: in a new attempt the model decides again and can
   repeat it with other arguments.
6. **`retry`** keeps the behaviour of `retries` without this field. If the field is absent, the behaviour is unchanged;
   runtimes SHOULD warn about `retries` on a step that can perform a write action. Under the `security` profile, runtimes
   SHOULD treat an absent field as `stop`.
7. **Idempotency key (tool steps only).** If the tool of a tool step declares `idempotencyKey`, the runtime MUST send a
   key with the action. The key MUST be the same in every attempt of the step and MUST be different for another
   execution, step or item run. It can be derived from the execution ID, the step ID and `forEach.index`; it MUST NOT
   contain the attempt number. If the rendered arguments differ from those of an earlier attempt, the runtime MUST NOT
   send the action with the same key; rule 5 applies.
   Runtimes MUST NOT rely on a key to retry an agent step.

### Section 10.4 (events) and section 10.8 (`WorkflowRun`)

`tool.requested` and `tool.executed` carry `attempt`. For a step with the reason `writeUnknown`, `steps[].message` in the
status names the action, and never its arguments.

## Examples

```yaml
apiVersion: awp.agenticworkflowprotocol.org/v1
kind: Workflow
metadata:
  name: disk-alert
  version: 0.1.0
  owner:
    team: example-team
  classification: internal
spec:
  mcpServers:
    - name: tickets
      transport: streamable-http
      url: https://tickets.example.com/mcp
  workflow:
    - id: open-ticket
      type: tool
      tool:
        server: tickets
        name: create_ticket
      args:
        title: Disk full on db1
      retries: 1
      afterUnknownWrite: stop
```

## Schema changes

- `schema/awp.v1.json`: `afterUnknownWrite` (enum `stop`, `retry`) on a step, `idempotencyKey` on a tool declaration.
- Semantic rules: `afterUnknownWrite` without `retries`; `idempotencyKey` with both or none of `header` and `argument`;
  `header` on something that is not an HTTP operation.

## Conformance impact

Manifest cases: one valid manifest for each new field, one invalid manifest for each semantic rule above.

Runtime cases, for when a runtime suite exists. Both use a tool step with `retries: 1`, `afterUnknownWrite: stop` and a
tool that stores a ticket:

| Case | Fault | Expected |
| --- | --- | --- |
| Reply lost | the tool stores the ticket, then closes the connection | one ticket; step `failed`, reason `writeUnknown` |
| Runtime stopped | the runtime process is stopped after the tool stored the ticket and before the result is recorded, then started again | one ticket; step `failed`, reason `writeUnknown` |

A runtime that records the write only after the call passes the first case and fails the second. With `idempotencyKey`
and a tool that keeps the key, both cases expect one ticket and the status `succeeded`.

## Compatibility and migration

Compatible addition to `v1`: both fields are optional, and a manifest without them keeps its meaning. A runtime that does
not know the fields rejects the manifest. The new requirements (MUST) apply only when one of the fields is used.

## Security considerations

- The rule fails closed: with an unknown result it does not act again.
- An approval for the first attempt does not cover a second write. If `retry` is set, the new attempt is evaluated again,
  as today.
- `idempotencyKey` is a statement of the author. If the tool ignores the key, the write is repeated.
- The key must not contain secrets or argument values, because it can appear in logs of the tool.

## Privacy considerations

The record of rule 3 needs the action and the attempt, not the arguments. To compare arguments between attempts (rule 7),
a digest is enough.

## Compliance note

AWP provides machine-readable governance primitives that can help organizations implement and
enforce their own compliance requirements. This proposal makes no compliance promise.

## Alternatives

- **Do nothing.** Authors can leave out `retries` on steps that write. Then a step also stops after a harmless error
  before the write, and nothing covers a restart of the runtime.
- **Only a boolean `idempotent` on the tool**, as first proposed in #37. It is enough for a tool step with fixed
  arguments, but not for an agent step, where the second call can differ from the first.
- **Record the write after the call.** Simpler, but it misses a stop of the runtime (see the table).
- **`stop` as the default for everyone.** Safer, but it changes the behaviour of an existing field in a stable version.

The cost of the chosen rule: if the runtime stops between the record and the call, the step stops although nothing was
written.

## Implementation status

None known. The numbers above come from a small model of the rules, not from an AWP runtime.

## Open questions

1. Should a step with an unknown write have the status `failed`, as written here, or a status of its own? "Failed" invites
   people to start it again. A new status would touch every place that lists the statuses.
2. Is `stop` for an absent field under the `security` profile a compatible change, or only possible in `v2`?
3. How does a person continue after `writeUnknown`: "it was written", "it was not written, run it"?
4. Delays between attempts and `Retry-After`: in this proposal or in a separate one? There is no measurement for it here.

## Decision

Filled in at each status change.

## References

- Specification `v1`, sections [5.5.5](../spec/v1/README.md#555-http-apis), [5.6.3](../spec/v1/README.md#563-execution-model)
  and [5.6.7](../spec/v1/README.md#567-tool-steps)
- [AEP-0012](0012-tool-steps.md), [AEP-0034](0034-http-apis.md)
- [RFC 9110, section 9.2.2](https://www.rfc-editor.org/rfc/rfc9110#section-9.2.2): idempotent HTTP methods
