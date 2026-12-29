# AWP JSON Schemas (v1alpha1 to v1alpha5, v1)

There is one JSON Schema (draft 2020-12) per API version. Each expresses the **structural** rules of
its specification. Rules that JSON Schema cannot express are listed below as **semantic validation
rules**; a validator that claims to accept exactly the manifests the specification allows (spec
section 11.1) must implement both layers, and must pick the schema by the `apiVersion` of each
document.

| Schema | API version | Specification |
| ------ | ----------- | ------------- |
| [`awp.v1.json`](awp.v1.json) | `awp.agenticworkflowprotocol.org/v1` | [spec/v1](../spec/v1/README.md): the stable and current version (decision D26); the content of v1alpha5, only `apiVersion` differs, see below |
| [`awp.v1alpha1.json`](awp.v1alpha1.json) | `awp.agenticworkflowprotocol.org/v1alpha1` | [spec/v1alpha1](../spec/v1alpha1/README.md) |
| [`awp.v1alpha2.json`](awp.v1alpha2.json) | `awp.agenticworkflowprotocol.org/v1alpha2` | [spec/v1alpha2](../spec/v1alpha2/README.md): v1alpha1 plus `forEach` (`$defs/ForEach`, new expression references `forEach.*`) |
| [`awp.v1alpha3.json`](awp.v1alpha3.json) | `awp.agenticworkflowprotocol.org/v1alpha3` | [spec/v1alpha3](../spec/v1alpha3/README.md): v1alpha2 with the Kubernetes resource model alignment (superseded alpha version, see below) |
| [`awp.v1alpha4.json`](awp.v1alpha4.json) | `awp.agenticworkflowprotocol.org/v1alpha4` | [spec/v1alpha4](../spec/v1alpha4/README.md): v1alpha3 plus step conditions (`Step.when`) and workflow steps (`type: workflow`, `$defs/WorkflowCall`); superseded alpha version, see below |
| [`awp.v1alpha5.json`](awp.v1alpha5.json) | `awp.agenticworkflowprotocol.org/v1alpha5` | [spec/v1alpha5](../spec/v1alpha5/README.md): v1alpha4 plus tool steps, schemas, references by name and the kind `Model`, with the new policy syntax and durations; superseded alpha version with the content of v1, see below |

**The schema is normative for document structure**: field names, types, required fields, closed
objects, enumerations and patterns (decided 2026-10-10, [decision log D2](../docs/decisions.md#d2-json-schema-is-normative-for-structure)).
Whether a manifest is written as YAML or JSON does not matter; YAML is parsed into the JSON data
model first. The specification text is normative for semantics and runtime behaviour, and the
semantic rules below are normative where they cite a section of it. A discrepancy between schema
and text is a defect that is fixed by an erratum in whichever artefact is wrong; until it is fixed,
validators follow the schema for structure. Implementations derive their types and validators
from the schema, not the other way round.

## Use

| Entry point | Validates |
| ----------- | --------- |
| `schema/awp.<version>.json` | Any manifest of that API version; selects the kind-specific rules from `kind`. |
| `schema/awp.<version>.json#/$defs/Workflow` | A manifest of kind `Workflow`. |
| `schema/awp.<version>.json#/$defs/Agent` | A manifest of kind `Agent`. |
| `schema/awp.<version>.json#/$defs/Policy` | A manifest of kind `Policy`. |
| `schema/awp.v1.json#/$defs/ModelManifest` | A manifest of kind `Model` (`v1alpha5` and `v1`; `$defs/Model` is the model object of an agent). |
| `schema/awp.v1.json` (and the same `$defs`) | Manifests of `awp.agenticworkflowprotocol.org/v1` ([specification](../spec/v1/README.md), stable). |
| `schema/awp.<version>.json#/$defs/WorkflowRun` | An execution object of kind `WorkflowRun` (`v1alpha3` and later, spec section 10.8). `ManifestStatus` and `WorkflowRunStatus` describe the `status` a runtime writes; validators ignore `status`. |
| `schema/crd/*.yaml` | Kubernetes CustomResourceDefinitions (`workflows`, `agents`, `policies`, `workflowruns`, `models`) that serve `v1alpha3`, `v1alpha4`, `v1alpha5` and `v1`, with `v1` as the storage version (`models`: `v1alpha5` and `v1` only), generated from the schemas of these versions (see below). |

A document whose `apiVersion` matches no schema is rejected at `/apiVersion` (spec 3.2); the
reference checker reports it against the schema of `v1alpha1`.

YAML manifests are parsed first (YAML 1.2 core schema; custom tags and non-string keys rejected,
spec 3.1) and the resulting JSON value is validated. Every document of a multi-document file is
validated on its own. The reference checker in [`conformance/`](../conformance/README.md) shows the
complete pipeline: YAML restrictions, then this schema, then the semantic rules.

## Design decisions

- **Closed objects.** Every object with defined fields has `additionalProperties: false`, with one
  exception: properties matching `^x-` are allowed and unconstrained (spec 3.3). Maps whose keys
  are data (`labels`, `annotations`, `actionGroups`, `permissions.tools`, `environments`, `env`,
  trigger `filter`) are not field sets: all of their keys are data, and `x-` has no special
  meaning there.
- **Fail closed on profiles is not structural.** Whether a field belongs to a profile the validator
  supports (spec 3.3, item 3) depends on the validator; the schema accepts all fields of all
  profiles. See semantic rule `profile.unsupported`.
- **Agent entries** are discriminated by their fields: `ref` selects the agent reference form,
  `protocol` the remote agent form, otherwise the inline form. Mixed forms (for example `ref` plus
  `model`) are rejected by the closed objects of the selected form.
- **Step types** are checked with `if`/`then`: a step has exactly the fields of its type (spec
  5.6.1). `type` defaults to `agent`.
- **Expressions.** Expression-enabled fields (`task`, `env` values, `permissions.tools.*.resources`
  entries, `approval.message`, in `v1alpha4` also `workflow.inputs` values) use the `Expression` pattern: any `${{ ... }}` must contain exactly
  one of `inputs.<name>`, `steps.<id>.outputs.<name>`, `execution.id`, `execution.environment`
  (spec 3.9). Output names are otherwise unconstrained by the specification; inside expressions
  they must not contain whitespace, `.`, `{`, `}` or `$`. Fields that are not expression-enabled
  (notably `command`) are not scanned. In `v1alpha2` and `v1alpha3` the pattern also allows `forEach.item`,
  `forEach.item.<key>` and `forEach.index`; where they may be used is the semantic rule
  `expr.iteration-outside-forEach`.
- **Iteration** (`v1alpha2` spec 5.6.4, `v1alpha3` spec 5.6.5). `forEach.items` has its own pattern: exactly one
  `${{ inputs.<name> }}` or `${{ steps.<id>.outputs.<name> }}` and nothing else. `forEach` is not
  allowed on approval steps, in `v1alpha3` also not on input steps (the `if`/`then` of step types). `maxItems` is required.
- **Digests** (spec 3.8): `sha256`, `sha384` and `sha512` have their fixed hex length; other
  algorithms are accepted syntactically (`<algorithm>:<lowercase hex>`) and reported as the warning
  `digest.algorithm-unknown`.
- **`maxRetries`** is validated as a positive integer because spec 5.7 requires all limits to be
  positive; `retries` on a step may be `0`. A step with `retries` and no `maxRetries` on any level
  is accepted: spec 5.6.1 limits `retries` by `maxRetries` only "if set", while spec 5.7 gives
  `maxRetries` the default `0`. In `v1` the reference checker reports the open question as the
  warning `lint.retries-without-max-retries`.
- **Dates** use the `full-date` shape; calendar validity (for example `2027-02-30`) is a semantic
  rule. No JSON Schema `format` keyword is used, so validators need no format plugins.
- Event envelopes, reproducibility records and conformance statements (spec 10 and 11.3) are not
  manifests and are not covered by this schema.

## v1alpha3 and Kubernetes

`awp.v1alpha3.json` has the same rules as `awp.v1alpha1.json` except for the document model
([spec v1alpha3 section 14.1](../spec/v1alpha3/README.md#141-changes-from-v1alpha1)): `metadata`
holds only Kubernetes `ObjectMeta` fields, the common governance fields are in `spec`, extension
fields are keys of `extensions` objects instead of `x-` properties, `owner` and policy conditions
have a single type, and `status` is reserved. These changes make the schema expressible as a
Kubernetes structural schema.

`conformance/crd.mjs` generates the CustomResourceDefinitions in [`crd/`](crd/) from it:
`$ref` is inlined, `const` becomes `enum`, `if`/`then`/`else`, combinators, `propertyNames` and
patterns that Go's RE2 cannot evaluate (lookahead) are dropped, and every object keeps unknown
fields (`x-kubernetes-preserve-unknown-fields`) instead of pruning them. The API server therefore
checks types and the remaining constraints, and unknown or misplaced fields stay visible to the
AWP validator in the runtime or an admission webhook (spec v1alpha3 section 3.10). `npm test`
fails when the generated files are stale; regenerate them with `node conformance/crd.mjs write`.

`status` is typed with `ManifestStatus` or `WorkflowRunStatus`, so that the API server checks what
a runtime writes, and the columns of `kubectl get` show the conditions `Valid` and `Ready` (for
runs: workflow and phase).

The semantic rules below apply to every version. In `v1alpha3` their paths use `spec` where
`v1alpha1` uses `metadata` (for example `/spec/risk/level`), and `extensions` objects are skipped
where `v1alpha1` skips `x-` fields.

## v1alpha4

`awp.v1alpha4.json` is `awp.v1alpha3.json` plus two additions; everything else is unchanged.

- **Conditions.** Every step may have `when` (string, 1 to 512 characters). The whole field is a
  condition in the grammar of spec v1alpha4 section 3.12, written without `${{ }}`. Parsing, the
  remaining limits (128 tokens, nesting depth 16, 16 path segments, 32 list items, string
  literals of at most 256 characters, indexes at most 10000) and the references are semantic rules
  (`when.*`, implemented in `conformance/conditions.mjs`).
- **Workflow steps.** `type: workflow` requires `workflow` (`$defs/WorkflowCall`: `ref` as a
  DNS-1123 label like `metadata.name`, optional `version`, `inputs` with expression-enabled values,
  `wait`, `extensions`) and forbids `agent`, `task`, `command`, `image`, `env`, `workingDir`,
  `approval`, `input` and `forEach`; every other step type forbids `workflow`. Profile: `core`.

Both CRD versions are generated from their own schema; the versions differ only by additions. Until
`v1`, `v1alpha3` was the storage version (see [v1](#v1)).

## v1alpha5

`awp.v1alpha5.json` is `awp.v1alpha4.json` with the changes of decision D25 (spec v1alpha5
section 14.4).

- **Tool steps.** `type: tool` requires `tool` (`$defs/ToolCall`: optional `server`, `name`) and
  allows `args` (any JSON object; its strings are expression-enabled) and `argsSchema`; it forbids
  `agent`, `task`, `command`, `image`, `env`, `workingDir`, `approval`, `input`, `workflow` and
  `forEach`. Every other step type forbids `tool`, `args` and `argsSchema`.
- **Schemas.** `spec.schemas` (at most 32 named schemas), `outputs[].schema`, `outputs[].onInvalid`
  and `argsSchema` use `$defs/SchemaSubset`, which is structurally only an object: a schema that
  contains schemas is recursive, and a Kubernetes structural schema cannot express that. The
  subset itself (keywords, `$ref`, limits, patterns) is checked by the semantic rules
  `handoff.schema-*` (`conformance/handoff-schemas.mjs`).
- **References.** `$defs/Reference` (`name` as a DNS-1123 label, optional exact `version`, optional
  `digest`) is used by `agents[].ref`, `model.ref`, `policies.include[]` and
  `WorkflowRun.spec.workflowRef`. `promptRef` has the same shape with opaque `name` and `version`.
  `$defs/WorkflowCall` gains `digest`. `WorkflowRunStatus` gains `references` and `steps[].child`.
- **Models.** New kind `Model` (`$defs/ModelManifest`, `$defs/ModelSpec`, `ModelLimits`,
  `ModelPrice`, `ModelParameters`). The model object `$defs/Model` is inline (`provider` and `name`
  required) or a reference (`ref`), with `profile` and `parameters`; what a model object with `ref`
  must not contain is a semantic rule. `ModelPolicy.requirements.modelRef`.
- **Policy syntax.** `$defs/Policies`: `git.push`, `git.forcePush`, `git.merge`,
  `pullRequest.create`, `production.deploy`, each `deny` or `requireApproval`. `$defs/Condition` is
  a non-empty list of `$defs/MatchExpression` (`key`, `operator`, `values`); known keys, the
  operators a key allows and closed value sets are semantic rules (`policy.*`).
- **Durations.** `$defs/Duration` allows only `ms`, `s`, `m` and `h`. `audit.retention.days`
  (integer, at least 1) replaces `audit.retention.duration`.

The CRDs serve `v1alpha5` next to `v1alpha3` and `v1alpha4` (and `v1`, see below); `models` serves
`v1alpha5` and `v1` only. Because the policy syntax and the durations differ, an operator that stores
`v1alpha5` objects next to older ones needs a conversion webhook that applies the mapping of `migrate`.

## v1

`awp.v1.json` is `awp.v1alpha5.json` with `apiVersion: awp.agenticworkflowprotocol.org/v1`
(decision [D26](../docs/decisions.md#d26-v1-is-the-stable-api-version), spec v1 section 14.5).
Every definition, pattern and limit is the same, and every semantic rule marked "(v1alpha5, v1)"
below applies to both. From now on this schema changes only backwards-compatibly: new optional
fields and new enumeration values, which a validator with an older copy of the schema rejects
(closed objects, spec 3.3). The schemas of the alpha versions are not changed any more.

**Additions to `v1`** (spec v1 section 14.6). `awp.v1.json` has the definitions `HttpApi` and
`HttpOperation` and the property `spec.httpApis` of a `Workflow`
([AEP-0034](../aep/0034-http-apis.md), decision
[D27](../docs/decisions.md#d27-http-apis-are-the-first-addition-to-v1)); `awp.v1alpha5.json` does
not. The semantic rules for it (spec 5.5.5, `v1` only):

| Code | Severity | Rule |
| ---- | -------- | ---- |
| `profile.unsupported` | error | `spec.httpApis` and tool steps on an HTTP API need the profile `http`. |
| `name.duplicate` | error | Names of HTTP APIs are unique among HTTP APIs and MCP servers; operation names and header names are unique within an API. |
| `secretRef.undeclared`, `secretRef.scope` | error | `httpApis[].auth.secretRef` names a declared secret whose scope includes the API name. |
| `http.header-reserved` | error | A fixed header, or `auth.header`, uses a name that the runtime sets or that carries a credential. |
| `http.path-invalid` | error | A path, or the path of `baseUrl`, has a segment `.` or `..`. |
| `http.name-reserved` | error | The name of an HTTP API is `shell`, `workflow`, `a2a`, `git`, `pullRequest`, `production`, `external` or `command`. |
| `http.port-invalid` | error | The port of `baseUrl` is not between 1 and 65535. |
| `http.parameter-duplicate` | error | An argument name occurs more than once in the path, `query` and `body` of an operation. |
| `http.body-not-allowed` | error | A `GET` operation declares `body`. |
| `http.host-not-allowed` | error | `permissions.network.egress` is `deny` and `allowHosts` does not list the host of `baseUrl`. |
| `http.operation-unknown` | error | A tool step names an operation that the HTTP API does not declare. |
| `http.argument-unknown` | error | A tool step passes an argument that is not a parameter of the operation. |
| `http.argument-missing` | error | A tool step passes no argument for a path parameter. |
| `http.not-a-tool-source` | error | A tool source of an agent names an HTTP API. |
| `http.retry-not-idempotent` | warning | `retries` on a tool step whose operation is `POST` or `PATCH`. |

The CRDs serve `v1` as the storage version next to `v1alpha3`, `v1alpha4` and `v1alpha5`.
`v1alpha5` and `v1` objects have the same form, so a conversion between them only rewrites
`apiVersion`. What the previous section says about `v1alpha3` and `v1alpha4` objects holds for
`v1` as well: an operator that stores them next to `v1` objects needs a conversion webhook that
applies the mapping of `migrate`.

**Errata of `v1`.** Places where `awp.v1.json` disagreed with the text of `v1`. Each one only
accepts more; no manifest that was valid becomes invalid (spec v1 section 14).

- **`forEach.extensions`.** `$defs/ForEach` is an object with defined fields in `spec`, so it has
  `extensions` like every other such object (spec 3.3: "Every object in `spec` that has defined
  fields MAY have an `extensions` field"). It was the only closed object below `spec` without it;
  `metadata` and the top level of a manifest have none by the same section. `awp.v1alpha5.json`
  is frozen and keeps the defect.

Rules that the text of `v1` states, or findings that follow from it, and that the reference
checker did not implement when `v1` was published are **warnings** in `v1`
([lint warnings of `v1`](#lint-warnings-of-v1)): a manifest that the published checker accepted
stays accepted.

## Semantic validation rules

These rules apply to documents that are structurally valid. They are implemented by the reference
checker (`conformance/semantic.mjs` and the modules it imports) and exercised by the conformance suite. Codes are stable
identifiers for diagnostics ([docs/cli.md](../docs/cli.md#3-diagnostics)).

### Errors

| Code | Spec | Rule |
| ---- | ---- | ---- |
| `yaml.parse-error`, `yaml.custom-tag`, `yaml.non-string-key` | 3.1 | The document is well-formed YAML 1.2 without features that have no JSON equivalent (custom tags, non-string keys). |
| `id.duplicate` | 3.4, 5.6.3, 8.2 | Agent ids, step ids and rule ids are unique within their list. |
| `name.duplicate` | 5.5.1 | MCP server names are unique (they are the reference key of tool sources). |
| `dependsOn.unknown-step` | 5.6.3 | Every `dependsOn` entry names an existing step. |
| `step.unknown-agent` | 5.6.3 | The `agent` of an agent step names an existing entry of `spec.agents`. |
| `dependsOn.cycle` | 5.6.3 | The steps form a directed acyclic graph (a self-dependency is a cycle). |
| `expr.unknown-step` | 3.9 | `steps.<id>` names an existing step. |
| `expr.not-a-dependency` | 3.9, 5.6.3 | `steps.<id>` is used only in a step that depends on `<id>` directly or transitively. |
| `expr.undeclared-output` | 5.6.3 | Only outputs declared in the `outputs` of that step are referenced. |
| `expr.step-reference-outside-step` | 3.9 | `steps.<id>` appears only inside a step (not in workflow-level `permissions` or `approval`). Conservative reading: outside a step there is no dependency that could justify the reference. In a manifest of kind `Agent` the same finding is the warning `lint.agent-step-reference` (`v1`). |
| `retries.exceeds-budget` | 5.6.1 | A step's `retries` does not exceed `budget.resources.maxRetries` if the workflow or the step sets it (minimum of both). The budget of the step's agent is not part of this rule; in `v1` it is the warning `lint.retries-exceed-agent-budget`. |
| `actionGroup.nested` | 5.5.4 | A group does not contain another group. |
| `secretRef.undeclared` | 7.9 | A `secretRef` names a secret declared in `spec.secrets` of the same manifest. |
| `secretRef.scope` | 7.9 | The `scope` of that secret contains the consumer (MCP server name or agent id). The default scope is empty. |
| `secret.literal-field` | 7.9 | No field named `token`, `password`, `apiKey`, `secret` or `privateKey` with a literal value outside `x-` extensions, including inside free-form values. |
| `input.pattern-invalid` | 5.3 | An input `pattern` is a valid ECMA-262 regular expression. |
| `date.invalid` | 3.7 | Dates exist in the calendar (in `v1alpha5` and `v1` also `approval.expires` and `price.effective` of a `Model`). |
| `digest.mismatch`, `digest.unsupported-algorithm` | 9.1 | With digest verification enabled, `metadata.integrity.digest` equals the digest over the RFC 8785 serialization of the manifest without `metadata.integrity`, `metadata.signature` and `metadata.provenance`. |
| `profile.unsupported` | 3.3 | A field of a profile the validator does not support is rejected, naming field and profile (table in spec 3.3, plus `kind: Policy` for the governance profile). In `v1alpha3` this includes the `interaction` profile (input steps, `humanInput`), in `v1alpha5` and `v1` tool steps with `tool.server` (`mcp` profile). |
| `governance.classification-required` | 7.1 | Under the governance profile `Workflow` and `Agent` have `metadata.classification` (`owner.team` is structurally required). |
| `input.required-unknown-field` | 5.8 (v1alpha3) | `answerSchema.required` names fields of `answerSchema.properties`. |
| `input.enum-not-string` | 5.8 (v1alpha3) | `enum` is only used on answer fields of type `string`. |
| `input.default-mismatch` | 5.8 (v1alpha3) | The `default` of an input step is a valid answer: a string without `answerSchema`, otherwise an object that matches it. |
| `step.reserved-env` | 5.6.4 (v1alpha3) | `env` of a step defines no variable with the prefix `AWP_`; the runtime sets `AWP_OUTPUTS`, `AWP_EXECUTION_ID`, `AWP_STEP_ID`, `AWP_ATTEMPT` and, in item runs, `AWP_FOREACH_INDEX`. |
| `security.image-not-pinned` | 9.4 | Under the security profile `mcpServers[].image` and command step `image` are pinned by digest. |
| `expr.iteration-outside-forEach` | 3.9 | From `v1alpha2`: `forEach.*` references appear only in `task` and `env` values of a step that declares `forEach`. |
| `forEach.input-not-array` | 5.6.4 (v1alpha2), 5.6.5 (from v1alpha3) | From `v1alpha2`: an input referenced by `forEach.items` has `type: array`. |
| `forEach.concurrency-exceeds-budget` | 5.6.4 (v1alpha2), 5.6.5 (from v1alpha3) | From `v1alpha2`: `forEach.concurrency` does not exceed the effective `budget.resources.maxConcurrency` (minimum of workflow, agent and step; the workflow default is `1`). |
| `when.syntax` | 3.12 (v1alpha4) | A step's `when` parses in the condition grammar. |
| `when.limit-exceeded` | 3.12 (v1alpha4) | A condition stays within the limits: 128 tokens, nesting depth 16, 16 path segments, 32 list items, string literals of at most 256 characters, indexes at most 10000 (the 512 characters are `schema.maxLength`). |
| `when.forbidden-segment` | 3.12 (v1alpha4) | No path segment `__proto__`, `prototype` or `constructor`. |
| `when.unknown-root` | 3.12 (v1alpha4) | Paths start with `inputs.<name>`, `steps.<id>.outputs.<name>` or `execution.environment` (no `event`, no `execution.id`). |
| `when.unknown-step` | 3.12 (v1alpha4) | `steps.<id>` in a condition names an existing step. |
| `when.not-a-dependency` | 3.12 (v1alpha4) | `steps.<id>` in a condition is a direct or transitive dependency of the step. |
| `when.undeclared-output` | 3.12 (v1alpha4) | `<name>` in `steps.<id>.outputs.<name>` is a declared output of `<id>`. |
| `step.workflow-output` | 5.6.6 (v1alpha4) | A workflow step declares no outputs other than `executionId` and `status`. |
| `security.reference-pin` | 3.13, 5.6.6 (v1alpha5, v1) | Under the security profile `agents[].ref` and `promptRef` carry `version` or `digest`, and a workflow step carries an exact `version` or a `digest` (a range is not a pin). |
| `model.ref-with-inline-fields` | 5.4.3 (v1alpha5, v1) | A model object with `ref` contains none of `provider`, `name`, `version`, `region`, `approval`, `riskClassification`, `evaluation`, `allowedUseCases`. |
| `model.profile-without-ref` | 5.4.3 (v1alpha5, v1) | `profile` is only used together with `ref`. |
| `model.ref-required` | 7.4 (v1alpha5, v1) | With `modelPolicy.requirements.modelRef: true` every model object of the workflow has `ref`. |
| `model.limits-exceeded` | 6.1 (v1alpha5, v1) | `defaults` and every profile of a `Model` keep `maxOutputTokens` within `limits.maxOutputTokens`. |
| `policy.unknown-key` | 8.3 (v1alpha5, v1) | The `key` of a match expression is an attribute of section 8.3 or an extension attribute (`x-...`). |
| `policy.operator-not-ordered` | 8.3 (v1alpha5, v1) | `gt`, `gte`, `lt`, `lte` are used only with `data.classification` and `risk.level`. |
| `policy.operator-values` | 8.3 (v1alpha5, v1) | An ordering operator has exactly one value. |
| `policy.value-invalid` | 8.3 (v1alpha5, v1) | Values of `risk.level`, `data.classification` and `actor.type` are values of that attribute; values of `action` are action keys. |
| `policy.require-approval-without-approvers` | 8.1 (v1alpha5, v1) | A shorthand with `requireApproval` needs `spec.approval.approvers`. |
| `handoff.schema-keyword` | 5.9 (v1alpha5, v1) | A schema uses only the keywords of the AWP schema subset. |
| `handoff.schema-invalid` | 5.9 (v1alpha5, v1) | The value of a schema keyword has the form JSON Schema gives it; subschemas are objects (only `additionalProperties` may be a boolean). |
| `handoff.schema-ref` | 5.9 (v1alpha5, v1) | `$ref` has the form `#/spec/schemas/<name>` and names an entry of `spec.schemas`. |
| `handoff.schema-recursion` | 5.9 (v1alpha5, v1) | A named schema does not reference itself, directly or indirectly. |
| `handoff.schema-limits` | 5.9 (v1alpha5, v1) | A schema stays within 32 KiB, depth 12, 512 nodes, 128 properties per object and 128 enum values. |
| `handoff.schema-pattern` | 5.9 (v1alpha5, v1) | `pattern` comes with `maxLength` of at most 4096, is a valid regular expression and uses no backreference, lookaround or quantified group that contains a quantifier at any depth. |
| `expr.invalid-reference` | 3.9, 5.6.7 (v1alpha5, v1) | A `${{ }}` inside the `args` of a tool step is one of the references of section 3.9 (the structural schema checks this for typed fields; `args` is a free JSON object). |
| `expr.field-access-without-schema` | 3.9 (v1alpha5, v1) | Field access `steps.<id>.outputs.<name>.<key>` is used only on an output with a `schema`. |
| `expr.field-not-in-schema` | 3.9 (v1alpha5, v1) | The field path is not excluded by the schema (an object with `additionalProperties: false` that does not list the key). |
| `expr.field-access-invalid` | 3.9 (v1alpha5, v1) | Every key of a field path matches `[a-zA-Z0-9_-]{1,63}`. |

### Warnings

| Code | Spec | Finding |
| ---- | ---- | ------- |
| `mcp.server-unresolved` | 5.5.1 | A tool source names an MCP server that is not declared; it must be resolvable by runtime binding. |
| `expr.undeclared-input` | 3.9 | An expression references an input that is not declared. |
| `when.undeclared-input` | 3.12 (v1alpha4) | A condition reads an input that is not declared. |
| `permissions.secret-undeclared` | 7.5.1 | `permissions.secrets` names a secret that is not declared. |
| `digest.algorithm-unknown` | 3.8 | A digest uses an algorithm other than sha256, sha384, sha512. |
| `lint.command-expression` | 5.6.2 | `command` contains `${{ }}`; commands are not expression-enabled and the text is passed literally. |
| `lint.schedule-required-input` | 5.2 | A `schedule` trigger is declared, but an input is `required`; schedule triggers supply no inputs, so scheduled executions would not start. |
| `lint.environment-not-listed` | 7.10 | `spec.environment.name` is not a key of `spec.environments`. |
| `lint.permissions-absent` | 7.5.3 | Security profile only: no `permissions` object, so every action of exposed tools is allowed by permissions. |

### Lint warnings of `v1`

These rules exist for `apiVersion: awp.agenticworkflowprotocol.org/v1` only; the alpha versions are
frozen. They were added after `v1` was published, and `v1` changes only backwards-compatibly (spec
14: "every manifest that was valid stays valid"), so each one is a warning and never rejects a
manifest. The last column says whether the text of `v1` already forbids what the rule finds; such a
rule is a candidate for an error in a future major version. The conformance suite of `v1` has a
valid case with the expected `warning` for every code.

| Code | Spec | Finding | Text forbids it |
| ---- | ---- | ------- | --------------- |
| `lint.agent-step-reference` | 3.9 | `permissions.tools.*.resources` of an `Agent` manifest references `steps.<id>`; an `Agent` has no steps, so the reference cannot resolve. | yes ("MUST only be used in a step that depends on `<step-id>`") |
| `lint.agent-iteration-reference` | 3.9 | The same field of an `Agent` manifest references `forEach.*`. | yes ("MUST only be used in the `task` and `env` values of a step that declares `forEach`") |
| `lint.retries-exceed-agent-budget` | 5.6.1, 5.7 | A step's `retries` exceed `budget.resources.maxRetries` of the step's agent entry in `spec.agents`, while the workflow and step levels allow them. | yes ("MUST NOT exceed `budget.resources.maxRetries` if set"; "the effective limit is the minimum") |
| `lint.retries-without-max-retries` | 5.6.1, 5.7 | A step has `retries` above `0` and no level sets `maxRetries`. Section 5.7 gives `maxRetries` the default `0`, section 5.6.1 limits `retries` only "if set": whether the step is retried depends on which sentence a runtime follows. | open: the text needs a decision |
| `lint.input-default-not-allowed` | 5.3 | The `default` of an input is not one of its `enum` values or, for a `string` input, does not match its `pattern`. Inputs are validated before an execution starts, so executions that use the default would not start. | no (runtime rule) |
| `lint.approval-without-approvers` | 7.6, 8.2 | An approval step, a rule with effect `requireApproval`, or `spec.approval` with `requiredFor` has no `approvers` or an empty list. The text does not say who may approve then. (A `requireApproval` shorthand without `spec.approval.approvers` is the error `policy.require-approval-without-approvers`.) | open: the text needs a decision |
| `lint.action-key-unmatched` | 5.5.3, 5.5.4 | A key of `permissions.tools` (workflow or inline agent) or of `approval.requiredFor` matches no action of the workflow: it is no well-known action, no action group or member of one, no operation of a declared HTTP API, no `a2a.<agent-id>.send` of a remote agent, and its first segment names no MCP server that the workflow declares or uses. Typical cause: a misspelt key such as `prodution.deploy`, which removes the gate without an error. Not checked where the manifest does not show every action: workflows with an agent reference or with a built-in tool other than `shell` (its identifiers are implementation-defined), `Agent` and `Policy` manifests, and `environments.*.autoApprove`. | no |
| `lint.data-policy-unknown-input` | 7.2 | `dataPolicy.inputs[].name` is not a declared input. | no |
| `lint.data-policy-unknown-output` | 7.2 | `dataPolicy.outputs[].name` is not an output that a step declares (the implicit `answer` of an input step counts). | no |
| `lint.approval-step-outputs` | 5.6.4 | An approval step declares `outputs`. | yes, as a statement ("Approval steps produce no outputs") |
| `lint.input-step-output` | 5.6.4, 5.8.1 | An input step declares an output other than `answer`. | yes, as a statement ("Input steps provide the output `answer`") |
| `lint.approval-condition-on-step-output` | 5.6.3, 12 | The `when` of an approval step reads `steps.<id>.outputs`. The condition is evaluated before the approval, and a step skipped by condition counts as completed for its dependents, so the step that wrote the output (for an agent step: the model) decides whether the gate exists. Conditions on `inputs` and `execution.environment` are not reported. | no (section 12 names the risk) |
| `lint.workflow-version-not-a-range` | 5.6.6 | `workflow.version` of a workflow step is neither an exact SemVer version nor a range of the comparator grammar that SemVer libraries share (`^1.2.3`, `~1.2`, `>=1.0.0 <2.0.0`, `1.x`, `1.0.0 - 1.4.0`, alternatives with `\|\|`). The schema types the field as a non-empty string and the text does not define the range grammar. | open: the text needs a grammar |

Items of the review that need no rule in `v1`, because its schema already rejects them:
reference names that are not DNS-1123 labels (`agents[].ref.name`, `model.ref.name`,
`policies.include[].name`, `workflow.ref` are `$defs/ObjectName`; `promptRef.name` is an opaque
string by spec 3.13) and a policy condition without an operator (`$defs/MatchExpression` requires
`key`, `operator` and `values`).

### Rules that need a runtime or other documents

The following requirements cannot be decided from one manifest and are therefore not checked
statically. Conformance for them is demonstrated by runtime tests, not by this suite.

- Input values are validated before execution; data classes of inputs against `dataPolicy`
  (spec 5.3, 7.2).
- Resolution of `ref` (agents), `include` (policies) and `promptRef` and verification of their
  digests; secrets declared by a referenced `Agent` must also be declared by the workflow (spec
  5.4.2, 6, 8.1, 9.1).
- Existence of non-declared MCP servers via runtime binding (spec 5.5.1).
- Model policy against models, residency and provider checks, environment of an execution, budget
  enforcement, permissions, approvals, separation of duties and the decision algorithm (spec 5.7,
  7.x, 8.4).
- `audit.enabled: false` handling under the audit profile, `integrity.mode` and
  `retention.duration` (`v1alpha5` and `v1`: `retention.days`) capabilities (spec 10.2).
- Immutability of published versions (spec 3.5).
