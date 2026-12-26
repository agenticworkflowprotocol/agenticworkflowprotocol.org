# AEP-0003: Typed handoffs between steps

| | |
| --- | --- |
| **AEP** | 0003 |
| **Title** | Typed handoffs between steps |
| **Authors** | AI agent on behalf of @agenticworkflowprotocol |
| **Shepherd** | Project lead (proposed; not an author, [aep-process 5.1](../docs/aep-process.md#51-review-before-acceptance)) |
| **Type** | Specification |
| **Status** | Final in part (accepted by lead decision D25; part of the stable API version `v1` since [D26](../docs/decisions.md#d26-v1-is-the-stable-api-version), without the external review of D16) |
| **Reviewer roles needed** | runtime implementer, language or schema reviewer, security reviewer, privacy reviewer. None identified yet; an external review is required before `Accepted` ([aep-process 5.1](../docs/aep-process.md#51-review-before-acceptance)). |
| **Owner decisions** | scope of `v1alpha2` ([decision log section 2](../docs/decisions.md#2-resulting-scope-of-v1alpha2)) (2026-10-10) |
| **Target API version** | `v1alpha5` and `v1` (in part in both, spec sections 5.9 and 3.9) |
| **Profiles affected** | `core`, `audit` |
| **Created** | 2026-10-09 |
| **Discussion** | issue to be opened |
| **Supersedes** | - |
| **Superseded-by** | - |

## Summary

Let step outputs carry a JSON Schema (a restricted subset) that the runtime validates before
dependent steps start, let steps validate what they receive, and let a step declare its input
**sources** (`from`) so that it receives exactly those values and nothing else. Named schemas live
in `spec.schemas`.

## Motivation

In `v1alpha1` a step output is a named, untyped value (spec 5.6.1). A dependent step's `task`
interpolates it as text. Three problems follow:

1. Conditions (AEP-0001) and write actions read model output whose shape is not checked.
2. A model can smuggle instructions into an output that the next step treats as its task text;
   validated, bounded, typed values reduce that surface.
3. There is no way to say "this step sees only the analysis result and the event, nothing else",
   which is how least-privilege data flow is reviewed.

## Goals and non-goals

- Goals: portable output and input validation; a bounded JSON Schema subset that every runtime can
  implement identically; explicit input sources; defined failure and retry behaviour.
- Non-goals: schemas for tool arguments (AEP-0002), streaming outputs, artifact formats (files).

## Specification

### New section 5.8: Schemas

`spec.schemas` maps a schema name (`^[A-Za-z][A-Za-z0-9_-]{0,62}$`, at most 32 entries) to a JSON
Schema in the **AWP schema subset**:

- Keywords: `type`, `enum`, `const`, `properties`, `required`, `additionalProperties`, `items`,
  `minItems`, `maxItems`, `uniqueItems`, `minLength`, `maxLength`, `pattern`, `minimum`, `maximum`,
  `exclusiveMinimum`, `exclusiveMaximum`, `anyOf`, `$ref`, and the annotations `title`,
  `description`, `examples`, `default`, `$comment`. Any other keyword MUST be rejected.
- `$ref` MUST have the form `#/spec/schemas/<name>` and MUST name an entry of `spec.schemas`. No
  remote references, no recursion (direct or indirect).
- `pattern` MUST be accompanied by `maxLength` (at most 4096) and MUST NOT use backreferences,
  lookaround or a quantified group that contains a quantifier.
- Limits per schema: 32 KiB serialized, depth 12, 512 nodes, 128 properties per object, 128 enum
  values.
- Validation semantics are those of JSON Schema draft 2020-12 for these keywords, without format
  assertions, coercion or default insertion.

### Changes to section 5.6.1 (step outputs and inputs)

Output entries gain:

| Field | Type | Req. | Description |
| ----- | ---- | ---- | ----------- |
| `schema` | object | no | Schema (subset) the output value MUST satisfy; inline or `{ "$ref": "#/spec/schemas/<name>" }`. |
| `onInvalid` | string | no | `fail` (default) or `retry`: one further model turn for agent steps with the list of failed keywords and instance paths (never the values), then fail. Command steps always `fail`. |

Steps gain:

| Field | Type | Req. | Description |
| ----- | ---- | ---- | ----------- |
| `input` | object | no | `from` (list of sources, OPTIONAL) and `schema` (OPTIONAL). |

`input.from` entries are `inputs.<name>`, `steps.<id>.outputs.<name>` or `event` (AEP-0004).
When `input.from` is present:

1. Every `steps.<id>` source MUST be a direct or transitive dependency, and `<name>` a declared
   output (same rules as section 3.9).
2. The runtime passes the agent exactly an object `{ "<source>": <value>, ... }` as the step's
   data, in addition to `task`. Expressions in `task` and `env` MUST only reference listed sources.
3. The runtime MUST NOT give the step any other step output or input. This includes not passing
   the previous step's text implicitly.
4. A source that is unavailable (skipped by condition, AEP-0001) fails the step with reason
   `missingInput`.

`input.schema` validates the object of item 2 (or, without `from`, the values referenced by the
step's expressions as an object keyed by their reference text).

### Execution

- Output validation happens when the step completes and before any dependent step becomes ready.
  An invalid output (after the optional retry) fails the step with reason `handoffInvalid`.
- Input validation happens after the condition (AEP-0001) and before the first model invocation or
  command; failure fails the step with reason `handoffInvalid`.
- Instances larger than 256 KiB, deeper than 32 levels, or with an own `__proto__` key MUST be
  rejected without validation.

### Changes to section 10.4

| Type | When | Required `data` |
| ---- | ---- | --------------- |
| `handoff.invalid` | An input or output failed validation. | `stepId`, `direction` (`input`, `output`), `attempt`, `schemaDigest`, `errors` (list of `instancePath`, `keyword`, `schemaPath`; at most 20) |

`handoff.invalid` MUST NOT contain the offending values under `payload: metadata`.

### Typing in conditions and expressions (amendment for `v1alpha4`)

`v1alpha4` reads step outputs in conditions as JSON if the text parses as a JSON value, and
otherwise as a string (spec 3.12, "Values and typing"). Without a schema, the form of the text
decides the type: an output `true` is a boolean, and an output that happens to parse as JSON
changes its type. With this AEP the type is declared instead:

1. **Outputs with `schema`.** The value of an output with `schema` is the validated JSON value. In
   a condition, `steps.<id>.outputs.<name>` and every path below it have the type the schema
   gives them. The runtime MUST NOT apply the parse rule of spec 3.12 to such an output: the
   string output `"true"` of a schema `{ type: string }` stays a string.
2. **Outputs without `schema`.** The parse rule of spec 3.12 applies unchanged.
3. **Field access in expressions.** For an output with an object or array schema, an expression
   MAY select into the value: `${{ steps.<id>.outputs.<name>.<key> }}` with one or more keys, with
   the key syntax and rendering rules of `forEach.item.<key>` (spec 3.9). Validators MUST reject a
   key path that the schema does not allow when the schema sets `additionalProperties: false` on
   the object along the path. Field access on an output without `schema` MUST be rejected.
4. **The runtime validates itself.** A runtime MAY pass the schema to the model provider (for
   example a strict structured-output mode). It MUST still validate the value itself against the
   schema before the step completes. A provider mode is an optimisation, never the check.

The static rule of spec 3.12 (item 2, `<name>` is a declared output) is extended: a path below an
output with a schema SHOULD be checked against the schema, and validators SHOULD warn when a path
cannot resolve under it.

## Examples

```yaml
spec:
  schemas:
    Analysis:
      type: object
      required: [severity, action]
      additionalProperties: false
      properties:
        severity: { enum: [low, medium, high, critical] }
        action: { enum: [comment, ignore] }
  workflow:
    - id: analysis
      agent: analyst
      outputs:
        - name: result
          schema: { $ref: "#/spec/schemas/Analysis" }
          onInvalid: retry
    - id: action
      agent: writer
      dependsOn: [analysis]
      when: 'steps.analysis.outputs.result.action == "comment"'
      input:
        from:
          - event
          - steps.analysis.outputs.result
```

With a schema, the condition above reads `action` as a string because the schema says so, and a
task can use a single field:

```yaml
    - id: notify
      agent: writer
      dependsOn: [analysis]
      task: "Write a short note for a ${{ steps.analysis.outputs.result.severity }} finding."
```

## Schema changes

- `WorkflowSpec.properties.schemas`; output entry `schema`, `onInvalid`; step `input`.
- `$defs/SchemaSubset` (structural part); keyword, reference, recursion and limit rules as semantic
  rules `schema.keyword`, `schema.ref`, `schema.recursion`, `schema.limits`, `schema.pattern`;
  `input.from-not-a-dependency`, `input.from-undeclared-output`, `input.expression-not-in-from`.
- Expression references `steps.<id>.outputs.<name>.<key>` (amendment); semantic rules
  `expression.field-access-without-schema`, `expression.field-not-in-schema`.

## Conformance impact

- `core`: static rules; runtime validation, isolation and failure reasons.
- `audit`: `handoff.invalid`.
- New cases: `valid/5.8-schemas-and-handoffs.yaml`; invalid: `5.8-unsupported-keyword.yaml`,
  `5.8-remote-ref.yaml`, `5.8-recursive-ref.yaml`, `5.8-pattern-without-maxlength.yaml`,
  `5.6.1-input-from-not-dependency.yaml`, `5.6.1-expression-outside-from.yaml`.
- Amendment: `valid/3.12-condition-schema-typed.yaml` (a string-typed output `"true"` compared
  with `"true"`); invalid: `3.9-field-access-without-schema.yaml`,
  `3.9-field-not-in-schema.yaml`.

## Compatibility and migration

Additive. Steps without `input.from` keep the `v1alpha1` behaviour.

## Security considerations

- Validation reduces, but does not remove, prompt-injection risk: a schema-valid string can still
  carry instructions. Enums, bounded lengths and `additionalProperties: false` are recommended for
  values that drive conditions or write actions.
- `input.from` is a data-minimisation and review aid; it is enforced by the runtime, not by the
  model.
- The subset and limits bound validation cost.

## Privacy considerations

Schemas make it easier to keep personal data out of handoffs (`additionalProperties: false`).
Validation errors never contain values.

## Compliance note

AWP provides machine-readable governance primitives that can help organizations implement and
enforce their own compliance requirements. This proposal makes no compliance promise.

## Alternatives

- **Full JSON Schema**: unbounded evaluation cost, remote references, formats; rejected.
- **Schemas only on workflow inputs**: does not cover model output, which is the risky part.
- **Do nothing**: typing stays in prompts.
- **Rely on provider structured-output modes**: not portable, and not every provider has one.
  Prior art: kagent (a CNCF project) defines a portable schema subset for agent output, validates
  in the runtime regardless of the provider mode, and fails the task on an invalid value; this AEP
  follows the same split (amendment above, item 4).

## Implementation status

Runtimes in progress validate step outputs against a JSON Schema in their own extension fields
(object schemas, with a bounded number of correction turns before the step fails). No
implementation of this AEP exists.

## Open questions

1. Should output schemas be allowed on command steps (stdout parsed as JSON)?
2. Should the `input.schema` without `from` exist at all, or require `from`?
3. Should `spec.schemas` be shareable across manifests (a `Schema` kind) later?

## Decision

2026-12-26 ([D26](../docs/decisions.md#d26-v1-is-the-stable-api-version)): `v1`, the stable API version, has the content of `v1alpha5`. The applied part of this AEP is `Final`; a later change to it has to be backwards-compatible or goes to `v2alpha1`. The external review has not happened; its findings are handled as errata or clarifications of `v1` where they are compatible.

**Accepted by lead decision [D25](../docs/decisions.md#d25-tool-steps-schemas-references-by-name-kind-model-policy-syntax-and-durations-start-v1alpha5) on 2026-12-26**, in the form written into the `v1alpha5` draft, without the external review of aep-process 5.1 (recorded exception). Reviews are still invited; findings are handled as errata of the draft or as new AEPs. Applied: `spec.schemas`, the AWP schema subset with its limits, `outputs[].schema`, `onInvalid`, the typing rules of the amendment (items 1, 2 and 4, and field access in expressions, item 3), the reason `handoffInvalid` and the event `handoff.invalid` (with `direction` `output` or `args`). The arguments of a tool step get `argsSchema` (AEP-0012). **Not applied:** the step field `input` with `from` and `schema`, because `input` is the payload of input steps since `v1alpha3`; it needs a new name and stays proposed. The semantic rule codes are `handoff.schema-keyword`, `handoff.schema-ref`, `handoff.schema-recursion`, `handoff.schema-limits`, `handoff.schema-pattern`, `expr.field-access-without-schema` and `expr.field-not-in-schema`; the section is 5.9 (5.8 is human input).

Earlier text of this section:

2026-11-27 ([D24](../docs/decisions.md#d24-v1alpha4-becomes-the-current-draft)): the target is now `v1alpha4`, the current draft. The owner direction below is kept as recorded.

2026-11-25 ([D22](../docs/decisions.md#d22-v1alpha3-becomes-the-current-draft)): the target is now `v1alpha3`, the current draft. The owner direction below is kept as recorded.

Owner direction of 2026-10-10: part of the `v1alpha2` scope ([decision log section 2](../docs/decisions.md#2-resulting-scope-of-v1alpha2)); the `event` source follows D7 (AEP-0004). Not accepted; needs the reviews listed in the header ([aep-process 5.1](../docs/aep-process.md#51-review-before-acceptance)).

## References

- JSON Schema draft 2020-12.
- Spec sections 3.9, 3.12 (`v1alpha4`), 5.6, 10.4.
- Runtime feedback G02, G16, G66 ([docs/runtime-feedback.md](../docs/runtime-feedback.md)).
