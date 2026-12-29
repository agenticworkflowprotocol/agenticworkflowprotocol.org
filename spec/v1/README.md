# Agentic Workflow Protocol (AWP) Specification - v1

| | |
| --- | --- |
| **API version** | `awp.agenticworkflowprotocol.org/v1` |
| **Status** | **Stable.** Changes are backwards-compatible ([section 14](#14-versioning)). |
| **Date** | 2026-12-26; last addition 2026-12-26 ([section 14.6](#146-additions-to-v1)) |
| **License** | Text: [CC BY 4.0](../../LICENSE-SPEC). Examples, schemas and code: [Apache-2.0](../../LICENSE) |
| **Glossary** | [glossary.md](glossary.md) |
| **Examples** | [examples/](examples/) |

> **Status of this document.** This is `v1`, the first stable API version of AWP (decision
> [D26](../../docs/decisions.md#d26-v1-is-the-stable-api-version)). Its content is that of
> `v1alpha5`: only `apiVersion` differs, and `awp-check.mjs migrate` converts every alpha version
> ([section 14.5](#145-changes-from-v1alpha5)). From this version on, changes are
> backwards-compatible: new optional fields, new enumeration values that older runtimes reject
> (fail closed) and clarifications; an incompatible change needs a new major API version
> ([section 14](#14-versioning)). The project lead promoted `v1` directly from the alpha line,
> without a beta phase and before independent implementations have published conformance
> statements; decision D26 records this exception to the promotion criteria and what follows from
> it. "Stable" is a promise about the format, not a statement about its adoption: no implementation
> is conformant to this version at the time of writing. Changes from the alpha versions are listed
> in sections [14.1](#141-changes-from-v1alpha1) to [14.5](#145-changes-from-v1alpha5); additions
to `v1` after its publication are listed in [section 14.6](#146-additions-to-v1).

> **Compliance.** AWP provides machine-readable governance primitives that can help
> organizations implement and enforce their own compliance requirements. Using AWP does not make
> a system compliant with any law, regulation or standard. Compliance depends on the
> implementation, organizational controls and applicable regulatory requirements.

## Contents

1. [Introduction](#1-introduction)
2. [Notational conventions](#2-notational-conventions)
3. [Document model](#3-document-model)
4. [Metadata and common spec fields](#4-metadata-and-common-spec-fields)
5. [Kind `Workflow`](#5-kind-workflow)
6. [Kind `Agent`](#6-kind-agent)
7. [Governance](#7-governance)
8. [Kind `Policy` and policy evaluation](#8-kind-policy-and-policy-evaluation)
9. [Supply chain integrity](#9-supply-chain-integrity)
10. [Execution, audit and traceability](#10-execution-audit-and-traceability)
11. [Conformance](#11-conformance)
12. [Security considerations](#12-security-considerations)
13. [Privacy considerations](#13-privacy-considerations)
14. [Versioning](#14-versioning)
15. [References](#15-references)

---

## 1. Introduction

### 1.1 Purpose

The Agentic Workflow Protocol (AWP) is an open, declarative specification for defining,
governing, executing and auditing agentic workflows. An AWP document (a *manifest*) describes:

- **what** a workflow does: its agents, tools, steps, triggers and inputs;
- **within which limits** it may run: budgets, resources, permissions and environments;
- **under which governance** it runs: ownership, data classification, data residency, model
  governance, human approval, risk levels, separation of duties and supply-chain integrity;
- **what it leaves behind**: audit events, decision traces and reproducibility records.

A *runtime* reads a manifest, validates it, enforces its limits and governance rules while
executing it, and emits audit events with standardized semantics.

AWP is a specification, not a platform. It does not depend on a specific runtime, model
provider, tool vendor or hosting service.

### 1.2 Relationship to other protocols

| Protocol | Scope |
| -------- | ----- |
| Model Context Protocol (MCP) | How an agent connects to tools and resources. |
| Agent2Agent (A2A) | How agents communicate with each other. |
| AWP | How agentic workflows are defined, governed, executed and audited. |

AWP does not replace MCP or A2A. A manifest references MCP servers as tool sources
([section 5.5](#55-tools-and-action-identifiers)) and A2A endpoints as remote agents
([section 5.4.4](#544-remote-agents-a2a)). The wire protocols themselves are out of scope.

Related work (informative). AWP takes ideas from, but does not depend on:

- the [Open Workflow Specification](https://github.com/open-workflow-specification/specification) (CNCF,
  formerly Serverless Workflow), a DSL for the control flow of workflows (`call`, `do`, `for`,
  `fork`, `listen`, `emit`, `try`, `wait`) with CloudEvents for events. It describes what a
  workflow does in which order; AWP describes what an agent in a workflow may do (models, tools,
  permissions, network, secrets) and how that is governed and audited. Where both cover the same
  ground, such as iteration ([section 5.6.5](#565-iteration)) and event triggers, AWP aligns its
  wording where it can;
- the [Arazzo Specification](https://github.com/OAI/Arazzo-Specification) (OpenAPI Initiative),
  which describes sequences of API calls on top of OpenAPI and AsyncAPI descriptions: which
  operations a workflow calls in which order, and by which criteria a step succeeds. It has no
  notion of agents, models or governance; AWP describes what an agent in a workflow may do and how
  that is governed and audited. Both overlap in control flow and in steps that call a described
  operation without a model (tool steps, [section 5.6.7](#567-tool-steps), and HTTP APIs,
  [section 5.5.5](#555-http-apis));
- [agent-sandbox](https://agent-sandbox.sigs.k8s.io/) (Kubernetes SIG Apps), a Kubernetes API for
  isolated, stateful execution environments for agents, with templates, warm pools and isolation
  backends selected by runtime class. It is one way a platform can isolate steps; AWP states what
  must be isolated, not how.

### 1.3 Non-goals

AWP does not define:

- a model API, a prompt format or an agent reasoning strategy;
- the internal reasoning of models. AWP never requires an implementation to record, expose or
  store private chain-of-thought data (see [section 10.6](#106-decision-trace));
- a cryptographic storage format for audit logs (see [section 10.5](#105-tamper-evidence));
- a registry or distribution protocol for manifests;
- legal or regulatory classifications. Risk levels and data classes in AWP are an
  organizational vocabulary, not a regulatory taxonomy.

---

## 2. Notational conventions

The key words "MUST", "MUST NOT", "REQUIRED", "SHALL", "SHALL NOT", "SHOULD", "SHOULD NOT",
"RECOMMENDED", "NOT RECOMMENDED", "MAY", and "OPTIONAL" in this document are to be interpreted as
described in BCP 14 ([RFC 2119], [RFC 8174]) when, and only when, they appear in all capitals, as
shown here.

Sections, notes and examples marked as *non-normative* do not contain requirements. All YAML
examples in this document and in [examples/](examples/) are non-normative, but they are intended
to be valid against the rules of this document; a discrepancy is a defect of the example.

The JSON Schema of this API version ([schema/awp.v1.json](../../schema/awp.v1.json)) is
normative for document structure (field names, types, required fields, closed objects,
enumerations and patterns). This document is normative for semantics and runtime behaviour. A
discrepancy between the two is a defect that is corrected by an erratum; until then, validators
follow the schema for structure.

Terms such as *manifest*, *runtime*, *execution*, *step*, *action* and *actor* are defined in the
[glossary](glossary.md).

Field tables use the following columns: **Field**, **Type**, **Req.** (`yes` = REQUIRED,
`no` = OPTIONAL, `cond.` = conditionally required as described) and **Description**.

---

## 3. Document model

### 3.1 Serialization

An AWP manifest is a single document consisting of a mapping (object). Manifests MUST be
representable as JSON [RFC 8259]. Implementations MUST accept YAML 1.2 and JSON. When YAML is
used, implementations MUST reject documents that use YAML features without a JSON equivalent
(custom tags, non-string mapping keys, anchors that create cycles). A file MAY contain several
YAML documents separated by `---`; each document is an independent manifest.

### 3.2 Top-level structure

| Field | Type | Req. | Description |
| ----- | ---- | ---- | ----------- |
| `apiVersion` | string | yes | MUST be `awp.agenticworkflowprotocol.org/v1` for this version. |
| `kind` | string | yes | One of `Workflow`, `Agent`, `Policy`, `Model`, `WorkflowRun`. |
| `metadata` | object | yes | Object identity: name, namespace, labels and annotations ([section 4.1](#41-metadata)). |
| `spec` | object | yes | Desired state written by the author: the common fields of [section 4.2](#42-common-spec-fields) and the kind-specific content. |
| `status` | object | no | Observed state, written by a runtime or an object store. Reserved. |

A manifest has no other top-level fields. This is the structure of a Kubernetes resource, so that
a manifest can be stored unchanged as a Kubernetes custom resource or in any other object store
([section 3.10](#310-object-stores-and-kubernetes)).

`Workflow`, `Agent` and `Policy` are written by authors, versioned and covered by digests and
signatures. `WorkflowRun` is an execution object ([section 10.8](#108-kind-workflowrun)): it
requests and reports one execution, has none of the common spec fields of
[section 4.2](#42-common-spec-fields), and is not covered by digests or signatures.

```yaml
apiVersion: awp.agenticworkflowprotocol.org/v1
kind: Workflow
metadata:
  name: hello
spec:
  version: 0.1.0
  owner:
    team: platform-team
  agents:
    - id: assistant
      model:
        provider: ollama
        name: qwen3
  workflow:
    - id: greet
      agent: assistant
      task: Say hello.
```

Implementations MUST reject a manifest whose `apiVersion` they do not support. Implementations
MUST reject a manifest whose `kind` they do not support.

`status` is reserved for the runtime or object store that holds the manifest. Authors do not write
it. Validators MUST ignore `status` and MUST NOT reject a manifest because of its content, so that
a manifest read back from an object store stays valid. `status` is not covered by the digest
([section 9.1](#91-manifest-digest)). Its shape is described in [section 3.11](#311-status). Runtimes MUST NOT derive a governance decision from the
`status` of a manifest that they did not write themselves.

### 3.3 Unknown fields and extensions

1. **Extension fields** are the members of an `extensions` object. Every object in `spec` that has
   defined fields MAY have an `extensions` field, including `spec` itself; `metadata` has none
   (non-identifying data belongs in annotations). The keys of `extensions` MUST start with `x-`
   and SHOULD follow the conventions of the informative
   [list of extension prefixes](../../docs/registry/extension-prefixes.md); the values are
   arbitrary. Implementations MAY interpret extension fields and MUST otherwise ignore them.
   Extension fields MUST NOT weaken any requirement of this specification.

   ```yaml
   workflow:
     - id: analyze
       agent: worker
       extensions:
         x-example-cache: warm
   ```

   A field whose name starts with `x-` outside an `extensions` object is an unknown field.
   Rationale: a Kubernetes structural schema cannot describe fields with variable names next to
   defined fields; an `extensions` object can, and it keeps the extension on the object it
   modifies.
2. Any other field that is not defined by this specification is an **unknown field**.
   Implementations MUST reject a manifest that contains an unknown field. Rationale: a governance
   control that a runtime silently ignores is worse than an error (fail closed).
3. A field that is defined by this specification but belongs to a conformance profile the
   implementation does not support MUST cause the manifest to be rejected with an error that
   names the field and the missing profile. Implementations MUST NOT execute such a manifest
   while ignoring the field. The profile-bound fields are:

   | Profile | Fields |
   | ------- | ------ |
   | `governance` | `spec.dataPolicy`, `spec.modelPolicy`, `spec.approval`, `spec.policies`, `spec.environments`, steps with `type: approval`, `spec.risk` with `level` `high` or `critical` |
   | `audit` | `spec.audit` |
   | `security` | `spec.signature` |
   | `mcp` | `spec.mcpServers`, tool sources with `type: mcp`, tool steps whose `tool.server` names an MCP server |
   | `a2a` | agents with `protocol: a2a` |
   | `interaction` | steps with `type: input`, agents with `humanInput`, `spec.humanInput` of an `Agent` |
   | `http` | `spec.httpApis`, tool steps whose `tool.server` names an HTTP API |

   All other fields, including `spec.owner`, `spec.classification`, `spec.risk` with
   `level` `low` or `medium`, `spec.permissions`, `spec.secrets` and `spec.integrity`, belong
   to the `core` profile. Governance metadata in core is descriptive; it is enforced by the
   `governance` profile.

### 3.4 Names and identifiers

- **Object names** (`metadata.name`, `metadata.namespace`): MUST be DNS-1123 labels: at most 63
  characters, lowercase letters, digits and `-`, starting and ending with a letter or a digit
  (`^[a-z0-9]([-a-z0-9]*[a-z0-9])?$`). Kubernetes and most other object stores accept these
  names unchanged.
- **Names** (input names, secret names in `spec.secrets`, MCP server names):
  MUST match `^[a-zA-Z][a-zA-Z0-9_-]{0,62}$`. Secret names MAY use `UPPER_SNAKE_CASE`.
- **Identifiers** (agent `id`, step `id`, rule `id`): MUST match `^[a-z][a-z0-9-]{0,62}$` and
  MUST be unique within their list.
- **Action identifiers**: see [section 5.5.3](#553-action-identifiers).

### 3.5 Versions

`spec.version` MUST be a Semantic Version 2.0.0 string ([SemVer]). A published manifest
version SHOULD be immutable: two manifests with the same `kind`, `metadata.name` and
`spec.version` but different content SHOULD be treated as an integrity error by registries and
runtimes that can detect it (see [section 9](#9-supply-chain-integrity)).

### 3.6 Durations

Durations are strings matching `^([0-9]+(ms|s|m|h))+$`, for example `30s`, `15m`, `1h30m`, `24h`,
`168h`. Units: `ms` milliseconds, `s` seconds, `m` minutes, `h` hours. A duration MUST be greater
than zero.

Every duration of this form is accepted unchanged by Go `time.ParseDuration`, by Kubernetes
`metav1.Duration` and by the CEL function `duration()`, and means the same in all three. Validators
MUST reject the units `d`, `w` and `y`, decimals and signs. A week-long timeout is written `168h`.

Fields that set how long data is kept are not durations: they are whole numbers of days of 24
hours (`audit.retention.days`, [section 10.2](#102-audit-configuration)).

### 3.7 Timestamps and dates

Timestamps are strings in RFC 3339 format with time zone, for example `2026-10-05T13:42:11Z`.
Dates are RFC 3339 `full-date` strings, for example `"2027-01-01"`. In YAML, dates and
timestamps SHOULD be quoted so that parsers keep them as strings.

### 3.8 Digests

Digests are strings of the form `<algorithm>:<lowercase hex>`. Implementations MUST support
`sha256` (64 hex characters) and MAY support `sha384` and `sha512`. Implementations MUST reject a
digest with an unsupported algorithm when verification is required.

### 3.9 Expressions

String fields marked as *expression-enabled* MAY contain expressions of the form
`${{ <reference> }}`. In `v1` a reference is exactly one of:

- `inputs.<name>`: the value of a workflow input;
- `steps.<step-id>.outputs.<name>`: an output of a previous step;
- `steps.<step-id>.outputs.<name>.<key>` (one or more keys, each matching `[a-zA-Z0-9_-]{1,63}`):
  a field of an output that declares a `schema` ([section 5.9](#59-schemas));
- `execution.id`, `execution.environment`: the execution identifier and environment name;
- `forEach.item`, `forEach.item.<key>` (one or more keys, each matching `[a-zA-Z0-9_-]{1,63}`)
  and `forEach.index`: the current item of an iterating step and its zero-based position in the
  list ([section 5.6.5](#565-iteration)).

There are no operators, functions or nested expressions in `${{ }}`. Implementations MUST
reject a manifest with any other expression syntax inside `${{ }}`. A reference to
`steps.<step-id>` MUST only be used in a step that depends on `<step-id>` directly or
transitively ([section 5.6.3](#563-execution-model)); otherwise the manifest MUST be rejected.

A reference to `forEach.*` MUST only be used in the `task` and `env` values of a step that
declares `forEach`; otherwise the manifest MUST be rejected. `forEach.item.<key>` selects a field
of an object item, or the element at a zero-based position of a list item; if the field or
position does not exist, the reference evaluates to no value and is rendered as an empty string.

Field access below an output (`.<key>`) selects a field of an object or the element at a
zero-based position of a list, like `forEach.item.<key>`. It is only allowed on an output that
declares a `schema`; validators MUST reject it on an output without one, and MUST reject a key
that the schema excludes (an object with `additionalProperties: false` that does not list it).

Expression-enabled fields are: `task`, `env` values, `permissions.tools.*.resources` entries,
`approval.message`, `input.message`, `forEach.items`, `workflow.inputs` values
([section 5.6.6](#566-workflow-steps)) and every string value inside the `args` of a tool step, at
any depth ([section 5.6.7](#567-tool-steps)). In particular, `command` is **not** expression-enabled
([section 5.6.2](#562-command-steps)). Step conditions (`when`) are not expressions of this section:
they have their own grammar without `${{ }}` ([section 3.12](#312-conditions)).

### 3.10 Object stores and Kubernetes

A manifest is a plain YAML or JSON document. AWP does not require Kubernetes: every rule of this
document applies to a manifest read from a file, a Git repository, a registry or a database. The
document model is chosen so that the same manifest can also be stored unchanged in an object store
with Kubernetes semantics.

- An **object store** holds manifests as objects identified by API group, `kind`,
  `metadata.namespace` and `metadata.name`. The Kubernetes API server is one object store; a
  runtime without Kubernetes MAY implement its own, for example a database table or a directory of
  files. `metadata.namespace` is an isolation scope. A runtime without scopes treats every
  manifest as part of one implicit scope and MAY ignore `metadata.namespace`.
- An object store MAY add the fields it populates to `metadata` (`uid`, `resourceVersion`,
  `generation`, `creationTimestamp`, `deletionTimestamp`, `deletionGracePeriodSeconds`,
  `finalizers`, `ownerReferences`, `managedFields`) and MAY write `status`. Validators MUST accept
  and ignore these fields. They are not covered by the digest.
- **Kubernetes binding.** Each kind is a namespaced custom resource of the API group
  `awp.agenticworkflowprotocol.org`, version `v1`, with the plural names `workflows`,
  `agents`, `policies`, `models` and `workflowruns` and a `status` subresource. The repository publishes
  CustomResourceDefinitions generated from the JSON Schemas ([schema/crd/](../../schema/crd/)).
  They serve the versions `v1alpha3`, `v1alpha4`, `v1alpha5` and `v1`, each with the schema of its
  own version; `v1` is the storage version. `v1alpha5` and `v1` have the same schema, so an object
  of one is read as the other unchanged. `v1alpha3` and `v1alpha4` use another policy syntax and
  other durations ([section 14.4](#144-changes-from-v1alpha4)): a cluster that holds objects of
  these versions converts them with `migrate` before it installs these definitions, or runs a
  conversion webhook that applies the same mapping. The kind `Model` exists from `v1alpha5` on.
  The JSON Schema stays normative.
- A Kubernetes structural schema cannot express every rule of the JSON Schema (conditional fields,
  patterns that need lookahead, key patterns of maps) and none of the semantic rules. The
  generated CustomResourceDefinitions therefore keep unknown fields instead of pruning them, so
  that they remain visible to validation. Lists whose entries this document requires to be unique
  by one field (agents, steps and policy rules by `id`; MCP servers, HTTP APIs and their
  operations by `name`; conditions by `type`) are declared as map lists, so that server-side apply
  merges them entry by entry and the API server rejects a duplicate. A runtime MUST validate every manifest it reads from an
  object store against the full rules of this document before acting on it, and MUST NOT act on a
  manifest that fails validation (fail closed, [section 3.3](#33-unknown-fields-and-extensions)).
  Implementations SHOULD also validate on write, for example with a validating admission webhook.
- Clients that write manifests to a Kubernetes API server SHOULD use strict field validation
  (for example `kubectl apply --validate=strict`), so that misplaced fields are reported to the
  author instead of being stored or dropped.
- A runtime MUST NOT modify the `spec` of a manifest. Observed state belongs in `status` or in
  other objects.
- A reference to another manifest ([section 3.13](#313-references)) resolves by name within the
  scope of the referencing manifest: there is one object per name, so `version` and `digest` in a
  reference select nothing and act as assertions that the runtime verifies against the resolved
  object. Several versions of a manifest that must be available side by side need distinct names,
  for example `summarizer-v1` and `summarizer-v2`.

### 3.11 Status

`status` is optional. A runtime that writes it SHOULD use the shapes of this section and of
[section 10.8](#108-kind-workflowrun), so that tools can read the state of any runtime in the same
way. The JSON Schema defines them as `StatusCondition`, `ManifestStatus` and `WorkflowRunStatus`.
Validators still ignore `status` ([section 3.2](#32-top-level-structure)).

**Conditions.** `status.conditions` is a list of objects in the shape of Kubernetes
`metav1.Condition`. The `type` of each entry is unique within the list.

| Field | Type | Req. | Description |
| ----- | ---- | ---- | ----------- |
| `type` | string | yes | Condition type in CamelCase, optionally with a DNS subdomain prefix (`runtime.example.com/Bound`). |
| `status` | string | yes | `True`, `False` or `Unknown`. |
| `reason` | string | yes | Machine-readable reason in CamelCase, for example `SchemaInvalid`. |
| `message` | string | yes | Human-readable detail; MAY be empty. MUST NOT contain secret values. |
| `lastTransitionTime` | timestamp | yes | When `status` last changed. |
| `observedGeneration` | integer | no | The `metadata.generation` the condition was computed for. |

**Manifest status.** On `Workflow`, `Agent` and `Policy`, a runtime SHOULD write:

- `observedGeneration`: the `metadata.generation` it last processed, where the object store has
  generations.
- `digest`: the digest it computed for the manifest ([section 9.1](#91-manifest-digest)).
- Condition `Valid`: `True` with reason `Validated` if the manifest passed every rule of this
  document that applies to the runtime's supported profiles; otherwise `False` with one of the
  reasons `ApiVersionUnsupported`, `SchemaInvalid`, `SemanticInvalid`, `ProfileUnsupported`,
  `DigestMismatch` or `SignatureInvalid`. The message SHOULD name the first diagnostic (code and
  path).
- Condition `Ready`: `True` if the object can be used now: for a `Workflow`, executions can start
  (valid, references resolved, policies loaded, triggers registered); for an `Agent` or `Policy`,
  workflows can use it. Otherwise `False` with a reason, for example `Invalid`,
  `ReferenceUnresolved`, `PolicyUnavailable` or `EnvironmentNotAllowed`.

Rules:

- The condition types `Valid`, `Ready`, `Accepted` and `Succeeded` without prefix are reserved for
  AWP. Other condition types of a runtime MUST carry a DNS subdomain prefix that the runtime
  controls.
- `status` is a view for people and tools. It is not an audit record (the events of
  [section 10](#10-execution-audit-and-traceability) are), and runtimes MUST NOT derive a
  governance decision from a `status` they did not write ([section 3.2](#32-top-level-structure)).
- The generated CustomResourceDefinitions type `status` with these shapes and show `Valid` and
  `Ready` as columns of `kubectl get`.

### 3.12 Conditions

A **condition** is the value of the `when` field of a step ([section 5.6.1](#561-common-step-fields)).
It decides whether the step runs ([section 5.6.3](#563-execution-model)). A condition is written
without `${{ }}`: the whole field is the expression. It is evaluated by the runtime, never by a
model, and has no side effects.

```text
expr    := or
or      := and ( "||" and )*
and     := unary ( "&&" unary )*
unary   := "!" unary | compare
compare := operand ( ( "==" | "!=" | "<" | "<=" | ">" | ">=" | "in" ) operand )?
operand := literal | path | list | "exists" "(" path ")" | "(" expr ")"
path    := root ( "." name | "[" index "]" )*
root    := "inputs" "." name
         | "steps" "." step-id "." "outputs" "." name
         | "execution" "." "environment"
list    := "[" ( literal ( "," literal )* )? "]"
literal := string | number | "true" | "false" | "null"
```

**Lexical rules.**

- Whitespace between tokens is ignored.
- Strings use double quotes with the escapes of JSON [RFC 8259]. Numbers use the JSON number
  syntax. An `index` is a non-negative integer without leading zeros.
- A `name` matches `[A-Za-z_][A-Za-z0-9_-]*`. After a `.`, the words `true`, `false`, `null`, `in`
  and `exists` are names too, so an output may be called `in`.
- A comparison operator is not associative: `a == b == c` does not parse; use parentheses and
  `&&`.

**Values and typing.** Typing is strict: there is no truthiness and no coercion.

- `inputs.<name>` is the value of the input as validated ([section 5.3](#53-inputs)).
- `steps.<id>.outputs.<name>` is an output of a step. An output with a `schema` has the type the
  schema gives it and is not parsed again ([section 5.9](#59-schemas)). Other outputs are text
  ([section 5.6.4](#564-step-outputs)); in a condition the runtime reads the text as JSON if it
  parses as a JSON value, and otherwise as a string. So the output text `true` is the boolean
  `true`, `42` is a number, `["a"]` is a list, and `high` is the string `"high"`. Path segments after
  the output name select into the parsed value: `.key` a member of an object, `[n]` the element at a
  zero-based position of a list.
- `execution.environment` is the name of the environment of the execution
  ([section 7.10](#710-environments)).
- `==` and `!=` compare two scalars (string, number, boolean or `null`) of any type; values of
  different types are unequal. `<`, `<=`, `>` and `>=` need two numbers or two strings; strings are
  ordered by Unicode code point. `&&`, `||` and `!` need booleans; `&&` and `||` evaluate from left
  to right and stop as soon as the result is known. `in` tests whether a scalar is an element of a
  list: a literal list or a path that resolves to a list of scalars.
- `exists(path)` is `true` if the path resolves, including to `null`, and `false` otherwise.
- The result of the condition MUST be a boolean.

**Evaluation errors.** The following are evaluation errors: reading a path that does not resolve
(outside `exists`), including an output that was not produced or whose step was skipped by
condition; comparing an object or a list with `==`, `!=`, `<`, `<=`, `>` or `>=`; any other type
mismatch; and a result that is not a boolean. An evaluation error is never treated as `false`: it
fails the step with reason `conditionError` ([section 5.6.3](#563-execution-model)).

**Security.** The path segments `__proto__`, `prototype` and `constructor` MUST be rejected. A path
reads only own members of objects. A condition cannot read secrets, `execution.id`, `forEach.*` or
an event: these roots are not part of the grammar of `v1`.

**Limits.** A condition has at most 512 characters, 128 tokens, nesting depth 16 (each `!` and each
pair of parentheses is one level), 16 path segments after the output or input name, 32 list items,
string literals of at most 256 characters and indexes of at most 10000. A manifest that exceeds a
limit MUST be rejected.

**Static rules.** Validators and runtimes MUST check before an execution starts:

1. `when` MUST parse in the grammar above within the limits; otherwise the manifest is rejected.
2. Every `steps.<id>` in `when` MUST name an existing step that the step depends on directly or
   transitively ([section 5.6.3](#563-execution-model)), and `<name>` MUST be a declared output of
   `<id>`; otherwise the manifest is rejected.
3. Every `inputs.<name>` SHOULD name a declared input; validators SHOULD warn otherwise. At run
   time, an undeclared input does not resolve.

```yaml
workflow:
  - id: risk
    agent: analyst
    task: "Rate the risk of ${{ inputs.cve }} for ${{ inputs.repository }}."
    outputs:
      - name: affected
      - name: level
  - id: notify
    agent: writer
    dependsOn: [risk]
    when: 'steps.risk.outputs.affected == true && steps.risk.outputs.level in ["high", "critical"]'
```

### 3.13 References

A **reference** names another manifest. `agents[].ref` ([section 5.4.2](#542-agent-references)),
`model.ref`
([section 5.4.3](#543-model-object)), the entries of `policies.include`
([section 8.1](#81-workflow-policies)) and `WorkflowRun.spec.workflowRef`
([section 10.8](#108-kind-workflowrun)) have this form:

| Field | Type | Req. | Description |
| ----- | ---- | ---- | ----------- |
| `name` | string | yes | `metadata.name` of the target in the same scope; a DNS-1123 label ([section 3.4](#34-names-and-identifiers)). |
| `version` | string | no | Exact SemVer version ([section 3.5](#35-versions)) that the target's `spec.version` MUST equal. |
| `digest` | string | no | Digest ([sections 3.8](#38-digests), [9.1](#91-manifest-digest)) that the target MUST have. |
| `extensions` | object | no | Extension fields ([section 3.3](#33-unknown-fields-and-extensions)). |

The `workflow` object of a workflow step ([section 5.6.6](#566-workflow-steps)) follows the same
rules with its own field names (`ref` for the name, and a `version` that may also be a range).
`promptRef` ([section 5.4.1](#541-inline-agents)) follows them as well; prompt templates are not
an AWP kind in `v1`, so its `name` and `version` are opaque strings that the runtime's
prompt store interprets.

1. **Resolution.** The runtime resolves `name` in the scope of the referencing manifest. In an
   object store ([section 3.10](#310-object-stores-and-kubernetes)) this is the one object with
   that name. In a store that keeps several versions under one name (for example a registry), the
   runtime MAY use `version` to choose one; without `version` it uses the version the store returns
   for the name alone, and it MUST document how that version is determined.
2. **Assertions.** If `version` is present and the resolved target's `spec.version` differs, the
   runtime MUST reject with reason `versionMismatch`. If `digest` is present and the resolved
   target's digest differs, it MUST reject with reason `digestMismatch`. When a manifest cannot be
   resolved, the runtime MUST reject with reason `referenceNotFound` (for workflow steps
   `workflowNotFound`, [section 5.6.6](#566-workflow-steps)). "Reject" means: an execution does
   not start ([section 10.1](#101-execution-identity)); a workflow step fails before the child
   starts.
3. **Recording.** When an execution starts, the runtime resolves every reference of the workflow
   and of the manifests it references, and pins the result
   ([section 10.1](#101-execution-identity)). `workflow.started` carries `data.references`: one
   entry per resolved reference with `kind`, `name`, `version` and `digest` of the resolved target
   and `path`, the location of the reference in the manifest (for example `spec.agents[1].ref`).
   These entries contain no content and are allowed under `payload: metadata`. The reproducibility
   record ([section 10.7](#107-reproducibility-record)) and the `WorkflowRun` status
   ([section 10.8](#108-kind-workflowrun), `status.references`) list the same entries.
4. **Pins under the security profile.** A runtime implementing the `security` profile MUST reject a
   manifest in which a reference to an `Agent`, a prompt or a child `Workflow` carries neither
   `version` nor `digest` (reason `referenceNotPinned`). It SHOULD require `digest`. A range in
   the `version` of a workflow step is not a pin. A runtime or platform configuration MAY require
   `version` or `digest` on further references; it states this in its conformance statement.
5. **Objects owned by the platform.** Models ([section 6.1](#61-kind-model)) and organisation
   policies are defined as one object per model or policy, never as entries of one list object. A
   workflow references them by name. Such references need no pin under the `security` profile:
   the platform, not the author, governs their content, and rule 3 records what applied.

```yaml
agents:
  - id: analyst
    ref:
      name: cve-analyst          # resolved by name; the record shows version and digest
  - id: writer
    model:
      ref:
        name: example-small
    promptRef:
      name: advisory-summary
      digest: sha256:4f1c9a0b2d3e4f5a6b7c8d9e0f1a2b3c4d5e6f7a8b9c0d1e2f3a4b5c6d7e8f9a
```

---

## 4. Metadata and common spec fields

### 4.1 Metadata

`metadata` identifies an object. It contains only fields that have the same meaning in a
Kubernetes `ObjectMeta`, so that object stores and deployment tools keep them intact.

| Field | Type | Req. | Description |
| ----- | ---- | ---- | ----------- |
| `name` | string | yes | Name of the workflow, agent, policy or model ([section 3.4](#34-names-and-identifiers)). |
| `namespace` | string | no | Isolation scope in an object store ([section 3.10](#310-object-stores-and-kubernetes)). Usually set by the object store or the deployment tool, not by the author. |
| `labels` | map of string | no | Labels for selection and grouping, in Kubernetes label syntax: a key is an optional DNS subdomain prefix and `/`, then a name of at most 63 characters (alphanumeric at both ends, `-`, `_` and `.` inside); a value has at most 63 characters of the same set and MAY be empty. |
| `annotations` | map of string | no | Non-identifying metadata. Keys use the label key syntax; values are arbitrary strings. |

Fields populated by an object store are listed in [section 3.10](#310-object-stores-and-kubernetes).
Any other field in `metadata` is an unknown field.

- Deployment tools (for example GitOps controllers) add and change labels and annotations.
  Implementations MUST NOT derive governance decisions from labels or annotations, and neither is
  covered by the digest.

### 4.2 Common spec fields

The following fields are common to the `spec` of every kind. In `v1alpha1` they were part of
`metadata`.

| Field | Type | Req. | Description |
| ----- | ---- | ---- | ----------- |
| `version` | string | yes | SemVer version of this manifest ([section 3.5](#35-versions)). |
| `description` | string | no | Human-readable description. |
| `owner` | object | yes | Ownership ([section 7.1](#71-identity-and-ownership)). |
| `classification` | string | cond. | Highest data class the workflow is designed to handle ([section 7.2](#72-data-classification)). REQUIRED for `Workflow` and `Agent` when the governance profile is used. |
| `purpose` | string | no | Intended purpose, in plain language. |
| `risk` | object | no | Risk level and categories ([section 7.7](#77-risk-levels)). |
| `integrity` | object | no | Digest of this manifest ([section 9.1](#91-manifest-digest)). |
| `signature` | object | no | Detached signature reference ([section 9.2](#92-signatures)). |
| `provenance` | object | no | Provenance reference ([section 9.3](#93-provenance)). |

```yaml
apiVersion: awp.agenticworkflowprotocol.org/v1
kind: Workflow
metadata:
  name: invoice-processing
  labels:
    app.kubernetes.io/part-of: finance
spec:
  version: 1.2.0
  owner:
    team: finance-ai
  classification: personal
  risk:
    level: high
  agents:
    - id: extractor
      model:
        provider: example-provider
        name: example-model
  workflow:
    - id: extract
      agent: extractor
```

Workflows, agents and policies are identified by (`kind`, `metadata.name`, `spec.version`) and,
when present, `spec.integrity.digest`. `metadata.namespace` is not part of the identity: the same
manifest deployed into two namespaces is the same version.

---

## 5. Kind `Workflow`

A `Workflow` describes a unit of agentic work: the agents and tools it may use, the steps it
executes, the limits it runs within and the governance that applies to it.

### 5.1 `spec` fields

| Field | Type | Req. | Section |
| ----- | ---- | ---- | ------- |
| `triggers` | list | no | [5.2](#52-triggers) |
| `inputs` | list | no | [5.3](#53-inputs) |
| `budget` | object | no | [5.7](#57-budgets-and-resources) |
| `agents` | list | yes | [5.4](#54-agents) |
| `mcpServers` | list | no | [5.5.1](#551-mcp-servers) |
| `actionGroups` | map | no | [5.5.4](#554-action-groups) |
| `workflow` | list | yes | [5.6](#56-workflow-steps) |
| `schemas` | map | no | [5.9](#59-schemas) |
| `secrets` | list | no | [7.9](#79-secrets) |
| `environment` | object | no | [7.10](#710-environments) |
| `environments` | map | no | [7.10](#710-environments) |
| `permissions` | object | no | [7.5](#75-tool-governance-permissions) |
| `dataPolicy` | object | no | [7.2](#72-data-classification), [7.3](#73-data-residency-and-processing) |
| `modelPolicy` | object | no | [7.4](#74-model-governance) |
| `approval` | object | no | [7.6](#76-human-approval) |
| `policies` | object | no | [8.1](#81-workflow-policies) |
| `audit` | object | no | [10.2](#102-audit-configuration) |

A complete example is [examples/vulnerability-fixer.workflow.yaml](examples/vulnerability-fixer.workflow.yaml).
A governance-heavy example is [examples/invoice-processing.workflow.yaml](examples/invoice-processing.workflow.yaml).
An example with tool steps and schemas is [examples/ticket-optimizer.workflow.yaml](examples/ticket-optimizer.workflow.yaml).

### 5.2 Triggers

`spec.triggers` lists the ways an execution can be started. If `triggers` is absent, the workflow
can only be started manually. Each entry has a `type`:

| `type` | Fields | Description |
| ------ | ------ | ----------- |
| `manual` | - | Started by a human or an API call on behalf of a human. |
| `schedule` | `cron` (REQUIRED, 5-field cron expression), `timezone` (IANA name, default `UTC`) | Started on a schedule. |
| `event` | `source` (REQUIRED), `eventType` (REQUIRED), `filter` (map of string, OPTIONAL) | Started by an external event, for example a webhook. |

```yaml
triggers:
  - type: manual
  - type: schedule
    cron: "0 6 * * 1-5"
    timezone: Europe/Berlin
  - type: event
    source: git.example.com
    eventType: pull_request.opened
    filter:
      repository: example-org/web-shop
```

- Implementations MUST record the trigger that started an execution in the `workflow.started`
  event.
- The mapping of `source` and `eventType` to concrete event sources is implementation-defined.
  Implementations MUST verify the authenticity of event sources they support (for example
  webhook signatures) and MUST NOT start an execution for an event that fails verification.
- A `schedule` trigger supplies no input values: an execution it starts uses the `default` of
  each input ([section 5.3](#53-inputs)). A workflow with a required input therefore cannot be
  started by its `schedule` triggers.
**Schedule semantics.** A `schedule` trigger has these additional fields:

| Field | Type | Req. | Description |
| ----- | ---- | ---- | ----------- |
| `concurrencyPolicy` | string | no | What happens at a tick while an execution started by this trigger is still running: `forbid` (default) skips the tick, `allow` starts another execution, `replace` cancels the running execution and starts a new one. |
| `startingDeadline` | duration | no | How late an execution for a missed tick may still start. Absent: missed ticks are skipped. |

```yaml
triggers:
  - type: schedule
    cron: "0 */2 * * *"
    timezone: Europe/Berlin
    concurrencyPolicy: forbid
    startingDeadline: 15m
```

- A **tick** is a point in time matched by `cron` in `timezone`. Each tick starts at most one
  execution. The runtime MUST use the tick time, not the start time, as `scheduledAt` in the
  `trigger` data of `workflow.started`.
- `concurrencyPolicy` only considers executions started by the same trigger entry of the same
  workflow (`kind`, `metadata.namespace`, `metadata.name`), regardless of their version. Manual and
  event-triggered executions are not considered. With `replace`, the runtime MUST cancel the
  running execution as if an actor of type `system` had cancelled it, emit `workflow.cancelled`
  with `reason: replaced`, and start the new execution only after the cancellation has completed.
  The default is `forbid` because agent executions often run longer than a cron interval.
- A tick is **missed** when the runtime could not start an execution at the tick time, for
  example because it was not running. Without `startingDeadline` the runtime MUST NOT start
  executions for missed ticks. With `startingDeadline` the runtime MAY start one execution for the
  latest missed tick if the current time is at most `startingDeadline` after that tick; it MUST
  NOT start executions for older missed ticks and MUST NOT start more than one execution to catch
  up.
- For every tick that does not start an execution (skipped by `forbid`, missed, or past
  `startingDeadline`) the runtime MUST emit `trigger.skipped` with the tick time and the reason
  ([section 10.4](#104-event-types)). A runtime that cannot determine individual missed ticks (for
  example after a long outage) MAY emit one `trigger.skipped` event with the first and the last
  missed tick.
- An execution started by `schedule` or `event` has the actor type `system`; an execution started
  by `manual` has the actor type `human` (see [section 10.3](#103-event-envelope)).

### 5.3 Inputs

`spec.inputs` declares the parameters of an execution.

| Field | Type | Req. | Description |
| ----- | ---- | ---- | ----------- |
| `name` | string | yes | Input name. |
| `type` | string | yes | `string`, `integer`, `number`, `boolean`, `object`, `array` or `artifact` (a reference to a file or document). |
| `required` | boolean | no | Default `false`. |
| `default` | any | no | Default value. MUST match `type`. MUST NOT be set when `required` is `true`. |
| `description` | string | no | Description. |
| `pattern` | string | no | ECMA-262 regular expression for `string` inputs. |
| `enum` | list | no | Allowed values. |
| `classification` | string | no | Data class of the input ([section 7.2](#72-data-classification)). Default: `spec.classification`. |

- Implementations MUST validate all inputs against their declaration **before** the execution
  starts and MUST NOT start an execution with invalid or missing required inputs.
- Inputs MUST NOT be used to pass secrets. Secrets are declared in `spec.secrets` and referenced
  with `secretRef` ([section 7.9](#79-secrets)).

### 5.4 Agents

`spec.agents` declares the agents a workflow may use. An entry is one of three forms: an
**inline agent**, an **agent reference** or a **remote agent**.

#### 5.4.1 Inline agents

| Field | Type | Req. | Description |
| ----- | ---- | ---- | ----------- |
| `id` | string | yes | Identifier, unique within the workflow. |
| `model` | object | yes | Model selection and model governance metadata ([section 5.4.3](#543-model-object)). |
| `instructions` | string | no | System-level instructions for the agent. |
| `promptRef` | object | no | Reference ([section 3.13](#313-references)) to a versioned prompt template: `name` (REQUIRED), `version` and `digest` (OPTIONAL assertions). MUST NOT be combined with `instructions`. |
| `tools` | list | no | Tool sources ([section 5.5](#55-tools-and-action-identifiers)). Default: no tools. |
| `permissions` | object | no | Agent-level permissions ([section 7.5](#75-tool-governance-permissions)). |
| `budget` | object | no | Agent-level budget ([section 5.7](#57-budgets-and-resources)). |
| `humanInput` | object | no | Lets the agent ask a person during its step ([section 5.8.2](#582-agent-requests)). |

```yaml
agents:
  - id: researcher
    model:
      provider: anthropic
      name: claude
    instructions: Summarize affected files and the recommended fix.
    tools:
      - type: mcp
        server: github
        tools:
          - search_code
          - get_file_contents
```

#### 5.4.2 Agent references

An agent reference uses a separately published manifest of kind `Agent` ([section 6](#6-kind-agent)).

| Field | Type | Req. | Description |
| ----- | ---- | ---- | ----------- |
| `id` | string | yes | Identifier within this workflow. |
| `ref` | object | yes | Reference ([section 3.13](#313-references)): `name` (REQUIRED), `version` (OPTIONAL, exact SemVer version, no ranges), `digest` (OPTIONAL). |
| `permissions` | object | no | Additional restrictions. |
| `budget` | object | no | Additional limits. |

- An agent reference MUST NOT contain `model`, `instructions`, `promptRef` or `tools`.
- Resolution, the assertions `version` and `digest`, the recorded resolution and the pin that the
  `security` profile requires follow [section 3.13](#313-references).
- `permissions` and `budget` of the reference can only **restrict** the referenced agent further
  (see [section 7.5.4](#754-combining-permissions) and [section 5.7](#57-budgets-and-resources)).

#### 5.4.3 Model object

The model object of an agent is either **inline** (it names `provider` and `name` itself) or a
**reference** to a `Model` manifest ([section 6.1](#61-kind-model)).

| Field | Type | Req. | Description |
| ----- | ---- | ---- | ----------- |
| `provider` | string | cond. | Inline form, REQUIRED there. Provider identifier, for example `anthropic`, `openai`, `azure-openai`, `bedrock`, `ollama`, `vllm`. Provider identifiers are opaque strings; their mapping to endpoints is implementation-defined. |
| `name` | string | cond. | Inline form, REQUIRED there. Model name or family as known to the provider. |
| `version` | string | no | Inline form. Exact model version or snapshot identifier. |
| `region` | string | no | Inline form. Region where the model processes data, for example `EU`. Used by data residency checks. |
| `approval` | object | no | Inline form. `status` (`approved`, `pending`, `rejected`, `revoked`), `expires` (date), `approvedBy` (string). |
| `riskClassification` | string | no | Inline form. `low`, `medium`, `high` or `critical` (organizational model risk). |
| `evaluation` | object | no | Inline form. `status` (`passed`, `failed`, `pending`, `notEvaluated`), `ref` (URI of an evaluation report). |
| `allowedUseCases` | list of string | no | Inline form. Use cases the model is approved for. |
| `ref` | object | cond. | Reference form. Reference ([section 3.13](#313-references)) to a `Model` manifest: `name` (REQUIRED), `version` and `digest` (OPTIONAL assertions). |
| `profile` | string | no | Name of a parameter profile of the referenced `Model`. Only with `ref`. |
| `parameters` | object | no | Request parameters (below). Allowed in both forms. |

```yaml
model:
  provider: openai
  name: gpt-5
  version: "2026-08"
  approval:
    status: approved
    expires: "2027-01-01"
  parameters:
    maxOutputTokens: 4096
    temperature: 0.2
```

```yaml
model:
  ref:
    name: example-small
  profile: extract
  parameters:
    maxOutputTokens: 8192
```

- A model object MUST contain either `ref` or `provider` and `name`. A model object with `ref`
  MUST NOT contain `provider`, `name`, `version`, `region`, `approval`, `riskClassification`,
  `evaluation` or `allowedUseCases`: they come from the `Model`. `profile` without `ref` MUST be
  rejected.
- A `profile` that the referenced `Model` does not define MUST be rejected before the execution
  starts.
- If the model version is not fixed (no `version` inline, no `versions` in the `Model`), the
  runtime chooses the version and MUST record the version actually used in the reproducibility
  record ([section 10.7](#107-reproducibility-record)) when the provider reports it.
- The governance fields of an inline model object (`approval`, `riskClassification`, `evaluation`,
  `allowedUseCases`) are declarations by the manifest author. Runtimes implementing the governance
  profile MAY replace them with values from an authoritative model inventory and SHOULD do so when
  one is configured. The governance fields of a referenced `Model` are authoritative.

**Parameters.** A provider-neutral set:

| Field | Type | Description |
| ----- | ---- | ----------- |
| `maxOutputTokens` | integer | Maximum output tokens per model invocation; at least 1. |
| `temperature` | number | Sampling temperature, `0` to `2`. |
| `topP` | number | Nucleus sampling, greater than `0` and at most `1`. |
| `stopSequences` | list of string | At most 8 sequences. |
| `reasoningEffort` | string | `low`, `medium` or `high`. |
| `seed` | integer | Seed for providers that support reproducible sampling. |
| `extensions` | object | Further parameters as extension fields ([section 3.3](#33-unknown-fields-and-extensions)). |

- `parameters` is a closed object: any other key MUST be rejected. AWP defines no field that
  passes raw request content to a provider.
- A runtime that cannot apply a parameter to the resolved provider and model MUST reject the
  execution before it starts (fail closed) and MUST NOT ignore the parameter. The diagnostic names
  the parameter and the agent.
- **Resolution order.** For each parameter the runtime uses the first value it finds in: the
  agent's `parameters`, the selected `profile`, the `defaults` of the `Model`, the runtime's
  documented default. The resolved values MUST respect the `limits` of the `Model`
  ([section 6.1](#61-kind-model)) and MUST be recorded in the reproducibility record
  ([section 10.7](#107-reproducibility-record)).

#### 5.4.4 Remote agents (A2A)

A remote agent is executed by another system and reached through the A2A protocol.

| Field | Type | Req. | Description |
| ----- | ---- | ---- | ----------- |
| `id` | string | yes | Identifier within this workflow. |
| `protocol` | string | yes | MUST be `a2a`. |
| `endpoint` | string | yes | HTTPS URL of the A2A endpoint. |
| `agentCard` | object | no | `url` (REQUIRED), `digest` (OPTIONAL) of the remote agent card. |
| `auth` | object | no | `secretRef` to the credential ([section 7.9](#79-secrets)). |

```yaml
agents:
  - id: security-agent
    protocol: a2a
    endpoint: https://agents.example.com/a2a/security-review
    auth:
      secretRef: REVIEW_AGENT_TOKEN
```

- A remote agent MUST NOT contain `model`, `instructions`, `promptRef` or `tools`: the local
  runtime cannot enforce them.
- Every message sent to a remote agent is the action `a2a.<id>.send` and is subject to
  permissions, policies, approvals and data policies like any tool action
  ([section 7](#7-governance)). For data residency and processing checks, the provider identifier
  of a remote agent is the host name of `endpoint`.
- If `agentCard.digest` is present, the runtime MUST verify the agent card before the first
  message and MUST NOT contact the agent on mismatch.
- The runtime MUST NOT send `http://` (unencrypted) traffic to remote agents.

Example: [examples/security-review.a2a.workflow.yaml](examples/security-review.a2a.workflow.yaml).

### 5.5 Tools and action identifiers

#### 5.5.1 MCP servers

`spec.mcpServers` declares MCP servers that agents and tool steps ([section 5.6.7](#567-tool-steps)) may use.

| Field | Type | Req. | Description |
| ----- | ---- | ---- | ----------- |
| `name` | string | yes | Server name, referenced by tool sources. |
| `transport` | string | yes | `stdio` or `streamable-http`. |
| `url` | string | cond. | REQUIRED for `streamable-http`. MUST use `https`. |
| `image` | string | cond. | For `stdio`: container image that runs the server. SHOULD be pinned by digest (`name@sha256:...`); MUST be pinned by digest under the security profile. |
| `version` | string | no | Expected server version. |
| `auth` | object | no | `secretRef` to the credential. |

If a tool source references a server that is not declared in `spec.mcpServers`, the runtime MAY
resolve it from its own configuration ("binding"). Portable manifests SHOULD declare all servers.
The runtime MUST reject a manifest that references a server it can resolve neither way.

#### 5.5.2 Tool sources

Agents list tool sources in `tools`:

| Field | Type | Req. | Description |
| ----- | ---- | ---- | ----------- |
| `type` | string | yes | `mcp` or `builtin`. |
| `server` | string | cond. | REQUIRED for `mcp`: name of an MCP server. |
| `name` | string | cond. | REQUIRED for `builtin`: name of a runtime-provided tool, for example `shell`. |
| `tools` | list of string | no | For `mcp`: the tool names of the server the agent may see. Default: all tools of the server. |

- The runtime MUST only expose to an agent the tools of the listed sources, filtered by `tools`
  when present. Exposure does not imply permission: every call is still evaluated
  ([section 7.5](#75-tool-governance-permissions)).
- Built-in tools are implementation-defined. The built-in tool `shell` corresponds to the action
  `shell.execute`.

#### 5.5.3 Action identifiers

An **action** is any operation of a workflow that has an effect outside the model: a tool call, a
command step, a message to a remote agent. Every action has an **action identifier**:

- an MCP tool call has the identifier `<server>.<tool>`, for example `github.search_code`,
  whether an agent makes it or a tool step ([section 5.6.7](#567-tool-steps));
- a call of an operation of an HTTP API ([section 5.5.5](#555-http-apis)) has the identifier
  `<api>.<operation>`, for example `jira.getTicket`;
- a command step and a call of the built-in `shell` tool have the identifier `shell.execute`;
- a message to a remote agent has the identifier `a2a.<agent-id>.send`;
- a workflow step has the identifier `workflow.start` ([section 5.6.6](#566-workflow-steps));
- other built-in tools have implementation-defined identifiers.

Action identifiers MUST match `^[a-zA-Z][a-zA-Z0-9_-]*(\.[a-zA-Z0-9_-]+)+$`. In permission keys,
policy conditions and approval lists, a final segment `*` matches any action with that prefix
(for example `github.*`).

**Well-known actions.** The following identifiers have reserved meaning. Manifests map concrete
tool actions to them with action groups ([section 5.5.4](#554-action-groups)), so that
governance rules can be written independently of tool vendors:

| Identifier | Meaning |
| ---------- | ------- |
| `shell.execute` | Execute a command in a shell or sandbox. |
| `git.push` | Push commits to a remote repository. |
| `git.forcePush` | Rewrite history on a remote repository. |
| `git.merge` | Merge a change into a protected or default branch. |
| `pullRequest.create` | Open a pull/merge request. |
| `production.deploy` | Deploy to a production environment. |
| `external.communication` | Send information to a party outside the organization (mail, chat, public comment). |
| `workflow.start` | Start another workflow as a child execution from a workflow step ([section 5.6.6](#566-workflow-steps)). |

Model invocations are not actions. They are governed by the model policy and the data policy
([sections 7.3](#73-data-residency-and-processing) and [7.4](#74-model-governance)).

#### 5.5.4 Action groups

`spec.actionGroups` maps a group identifier to a list of action identifiers:

```yaml
actionGroups:
  github.read:
    - github.search_code
    - github.get_file_contents
  git.merge:
    - github.merge_pull_request
```

- A group identifier MUST be a valid action identifier and MAY be a well-known action.
- An action **matches** a key (in permissions, approvals and policies) if the key equals the
  action identifier, if the key is a group that contains the action, or if the key is a wildcard
  pattern that matches the action identifier.
- Groups MUST NOT contain other groups.
- If no group maps a concrete action to a well-known action, rules on that well-known action do
  not apply to it. Manifest authors are responsible for complete mappings; runtimes SHOULD warn
  (`awp lint`) when a tool is likely to have such an effect but is not mapped. Runtimes MAY
  provide built-in mappings for tools they know and MUST document them.

#### 5.5.5 HTTP APIs

`spec.httpApis` declares HTTP APIs (for example REST endpoints) whose operations tool steps
([section 5.6.7](#567-tool-steps)) may call. The manifest fixes the host, the method and the path
of every request and names the credential; a tool step can only fill the declared parameters. An
HTTP API needs no MCP server and no code: the runtime sends the request itself.

```yaml
httpApis:
  - name: jira
    baseUrl: https://tickets.example.com/rest/api/3
    auth:
      secretRef: JIRA_TOKEN
    operations:
      - name: getTicket
        method: GET
        path: /issue/{id}
        query: [fields]
      - name: writeTicket
        method: PUT
        path: /issue/{id}
        body: update
```

| Field | Type | Req. | Description |
| ----- | ---- | ---- | ----------- |
| `name` | string | yes | Name of the API, referenced by `tool.server` of tool steps. MUST be unique among `spec.httpApis` and `spec.mcpServers`. MUST NOT be `shell`, `workflow`, `a2a`, `git`, `pullRequest`, `production`, `external` or `command`: an operation would get the identifier of a well-known action ([section 5.5.3](#553-action-identifiers)) or share a secret scope ([section 7.9](#79-secrets)). |
| `baseUrl` | string | yes | URL that every request of the API starts with: `https://`, a host name, an optional port and an optional path. The host is a DNS name in lower case (letters, digits, `-` and `.`; a name outside ASCII in its `xn--` form); an IP address or a number is not a host name. The port is between 1 and 65535. The path consists of segments of the characters `A-Z a-z 0-9 . _ ~ ! $ & ' ( ) * + , ; = : @ -` and MAY end with `/`. `baseUrl` MUST NOT contain user information, a query, a fragment, a percent-encoding, a backslash, an empty segment, a segment `.` or `..`, a path parameter or an expression. |
| `auth.secretRef` | string | cond. | REQUIRED when `auth` is present: the credential ([section 7.9](#79-secrets)). The `scope` of the secret MUST include the name of the API. |
| `auth.scheme` | string | no | `bearer` (default): header `Authorization: Bearer <secret>`. `basic`: the secret value is `user:password`, sent as `Authorization: Basic <base64>`. `header`: the secret value is the value of the header named by `auth.header`. |
| `auth.header` | string | cond. | REQUIRED for `scheme: header` and only allowed there: the header name, for example `X-Api-Key`. `Authorization` and `Cookie` are allowed; a header that the runtime sets for the transport (the transport headers named under `headers`) is not. |
| `headers` | list | no | Fixed request headers, each with `name` and `value`; names are unique without regard to case. Not expression-enabled. MUST NOT name a credential header (`Authorization`, `Proxy-Authorization`, `Cookie`, the header of `auth.header`), a transport header (`Host`, `Content-Length`, `Content-Type`, `Content-Encoding`, `Transfer-Encoding`, `Connection`, `Keep-Alive`, `Proxy-Connection`, `TE`, `Trailer`, `Upgrade`, `Expect`) or a header that changes the method (`X-HTTP-Method-Override`, `X-HTTP-Method`, `X-Method-Override`), and MUST NOT carry a credential. |
| `operations` | list | yes | At least one operation. |

Fields of an operation:

| Field | Type | Req. | Description |
| ----- | ---- | ---- | ----------- |
| `name` | string | yes | Operation name, the `tool.name` of a tool step. Unique within the API; letters, digits, `_` and `-`. |
| `description` | string | no | Free text. |
| `method` | string | yes | `GET`, `POST`, `PUT`, `PATCH` or `DELETE`. |
| `path` | string | yes | Path below `baseUrl`: `/`, or segments that each start with `/` and consist of the path characters of `baseUrl` and **path parameters** `{name}`; it MAY end with `/`. A path parameter is replaced by the argument `name` (a letter or `_`, then letters, digits, `_` and `-`). `path` MUST NOT contain a query, a fragment, a percent-encoding, a backslash, an empty segment, a segment `.` or `..` or an expression. |
| `query` | list of string | no | Names of the arguments that are sent as query parameters of the same name. |
| `body` | string | no | Name of the argument whose value is the request body. Not allowed for `GET`. |

1. **Parameters.** The parameters of an operation are its path parameters, the names in `query`
   and the name in `body`. A name MUST NOT occur more than once among them. A tool step on the
   operation MUST NOT pass an argument that is not a parameter and MUST pass an argument for every
   path parameter; a manifest that violates this MUST be rejected. An argument of `query` or
   `body` that the step does not pass, or whose rendered value is `null`, is not sent. A reference
   without a value still fails the step ([section 5.6.7](#567-tool-steps), item 3): an optional
   workflow input needs a default (for example `null`) to feed an optional parameter. An argument
   named like a credential field ([section 7.9](#79-secrets)) is rejected like everywhere else, so
   an API that expects a credential in a query parameter cannot be declared.
2. **Tool step.** A tool step whose `tool.server` names an HTTP API and whose `tool.name` names
   one of its operations performs exactly one HTTP request. Everything in
   [section 5.6.7](#567-tool-steps) applies: no model, the action `<api>.<operation>` under the
   workflow's permissions, policies, approvals and budgets, the rendering of `args`, the
   validation against `argsSchema` before the request, and the `tool.*` events. A `tool.name` that
   is not an operation of the API MUST be rejected. Agents cannot use HTTP APIs: a tool source
   ([section 5.5.2](#552-tool-sources)) MUST NOT name one.
3. **Request.** The runtime builds the request from the rendered arguments, together with the
   validation against `argsSchema`: before it evaluates permissions and before it asks for an
   approval. A request that cannot be built fails the step with reason `handoffInvalid`.
   - **URL.** `baseUrl` without a trailing `/`, followed by `path`, joined as text. The runtime
     MUST NOT resolve `path` as a URI reference against `baseUrl`, MUST send the path as built,
     without normalization, and MUST replace parameters in `path` only, never in `baseUrl`.
   - **Path parameters.** The argument MUST be a string, a number or a boolean. A number is
     written as in [RFC 8785], a boolean as `true` or `false`. The text is encoded as UTF-8 and
     every byte outside the unreserved set of [RFC 3986] (letters, digits, `-`, `.`, `_`, `~`) is
     percent-encoded; a `/` in an argument can therefore never add a path segment. An argument
     that is `null`, an object, an array, an empty string or not valid Unicode cannot be built,
     and neither can a request in which a segment is `.` or `..` after the replacement.
   - **Query.** The passed `query` arguments are appended in the order of `query` as
     `name=value`, with name and value encoded like a path parameter. An array is sent as one
     parameter per element, in order; an empty array sends nothing, an empty string sends
     `name=`. An object, or an array element that is not a string, a number or a boolean, cannot
     be built. An array therefore repeats a parameter: `argsSchema` is the control where one
     value is expected.
   - **Body.** The value of the `body` argument, serialized as JSON (a string value is sent as a
     JSON string), with `Content-Type: application/json`. Without a `body` argument the request
     has no body and no `Content-Type`.
   - **Headers.** The fixed `headers`, the credential of `auth` and the headers the runtime needs
     for the transport. No argument and no expression can set a header.
4. **Fixed target.** The runtime MUST send the request to the scheme, host and port of `baseUrl`
   and to no other. It MUST NOT follow redirects: a response with a status code `3xx` fails the
   step. It MUST verify the TLS certificate of the host. A runtime of the `http` profile MUST let
   its operator restrict the hosts that manifests may name, MUST apply that restriction and the
   following one to the address it actually connects to, and MUST refuse loopback, link-local and
   private addresses unless the operator allowed the host.
   If a `permissions.network` object of the workflow has `egress: deny`, the host of `baseUrl`
   MUST be listed in its `allowHosts` ([section 7.5.1](#751-fields)), compared as a whole name
   without regard to case and without the port; otherwise the manifest MUST be rejected. The
   entry opens the host for the command steps and built-in tools of the workflow as well.
5. **Credential.** Only `auth` supplies a credential. The runtime MUST send it to the scheme,
   host and port of `baseUrl` only. For `basic`, the secret value is encoded as UTF-8 before
   base64. A secret value that is not allowed in a header value (for example with a line break)
   fails the step with reason `toolError` before the request. The rules of
   [section 7.9](#79-secrets) apply to the secret value and to the form in which it is sent (for
   example its base64 form): neither reaches a model, an event, a log or an approval request,
   and the runtime redacts both if the response contains them.
6. **Result.** A response with a status code `2xx` is the result of the action. If its media type
   is `application/json` or ends with `+json` and the body is valid JSON, the parsed value is the
   structured content of the result; otherwise the body, decoded as text, is the text content
   (an empty body is the empty text). Outputs are filled as section 5.6.7 describes. Every other
   status code, a transport error and a response that exceeds the size limit of the runtime fail
   the step with reason `toolError`. The runtime MUST enforce a limit on the response size and
   MUST document it. The step `timeout` covers the whole request. The `tool.executed` event of an
   HTTP operation additionally carries `httpStatus` when a response was received.
7. **Retries.** `retries` repeat the whole step and therefore send the request again. `GET`,
   `PUT` and `DELETE` are idempotent by definition of HTTP; for `POST` and `PATCH` the author is
   responsible. Runtimes SHOULD warn (`awp lint`) about `retries` on a `POST` or `PATCH`
   operation.
8. Unlike MCP servers ([section 5.5.1](#551-mcp-servers)), an HTTP API cannot be resolved by
   runtime binding: a `tool.server` that names neither a declared MCP server nor a declared HTTP
   API is treated as an MCP server.

Example: [examples/ticket-optimizer-http.workflow.yaml](examples/ticket-optimizer-http.workflow.yaml)
is the example of [section 5.6.7](#567-tool-steps) with the REST API of the ticket system instead
of an MCP server.

### 5.6 Workflow steps

`spec.workflow` is a list of steps. Steps form a directed acyclic graph through `dependsOn`.

#### 5.6.1 Common step fields

| Field | Type | Req. | Description |
| ----- | ---- | ---- | ----------- |
| `id` | string | yes | Step identifier, unique within the workflow. |
| `type` | string | no | `agent`, `command`, `approval`, `input`, `workflow` or `tool`. Default: `agent`. |
| `dependsOn` | list of string | no | Step identifiers that MUST complete successfully (or be skipped by condition) before this step starts ([section 5.6.3](#563-execution-model)). |
| `when` | string | no | Condition ([section 3.12](#312-conditions)), at most 512 characters. The step runs only if it evaluates to `true`; otherwise it is skipped with reason `condition`. Allowed on every step type. |
| `timeout` | duration | no | Maximum wall-clock time of the step. |
| `retries` | integer | no | Number of retries after a failure. Default `0`. MUST NOT exceed `budget.resources.maxRetries` if set. |
| `outputs` | list | no | Declared outputs: `name` (REQUIRED, `^[A-Za-z_][A-Za-z0-9_]{0,62}$`, also the file name of [section 5.6.4](#564-step-outputs)), `classification` (OPTIONAL), `description` (OPTIONAL), `schema` and `onInvalid` (OPTIONAL, [section 5.9](#59-schemas)). A workflow step declares only `executionId` and `status` ([section 5.6.6](#566-workflow-steps)). |
| `budget` | object | no | Step-level limits; can only restrict the workflow budget. |
| `forEach` | object | no | Run the step once per item of a list ([section 5.6.5](#565-iteration)). Only on `agent` and `command` steps. |

Fields per type:

| `type` | Fields |
| ------ | ------ |
| `agent` | `agent` (REQUIRED, id of an entry in `spec.agents`), `task` (OPTIONAL, expression-enabled string: the task for this step), `forEach` (OPTIONAL) |
| `command` | `command` (REQUIRED, string), `image` (OPTIONAL, container image), `env` (OPTIONAL, map of expression-enabled strings), `workingDir` (OPTIONAL), `forEach` (OPTIONAL) |
| `approval` | `approval` (REQUIRED, object with `approvers`, `minApprovals`, `timeout`, `onTimeout`, `message`; see [section 7.6](#76-human-approval)) |
| `input` | `input` (REQUIRED, object with `message`, `answerSchema`, `answerers`, `timeout`, `onTimeout`, `default`, `classification`; see [section 5.8](#58-human-input)) |
| `workflow` | `workflow` (REQUIRED, object with `ref`, `version`, `digest`, `inputs`, `wait`; see [section 5.6.6](#566-workflow-steps)). No `agent`, `task`, `command`, `image`, `env`, `workingDir`, `approval`, `input` or `forEach`. |
| `tool` | `tool` (REQUIRED, object with `server` and `name`), `args` (OPTIONAL, object), `argsSchema` (OPTIONAL, schema); see [section 5.6.7](#567-tool-steps). No `agent`, `task`, `command`, `image`, `env`, `workingDir`, `approval`, `input`, `workflow` or `forEach`. |

```yaml
workflow:
  - id: investigate
    agent: researcher
    task: "Investigate ${{ inputs.cve }} in ${{ inputs.repository }}."
    outputs:
      - name: affected
  - id: fix
    agent: fixer
    dependsOn:
      - investigate
    when: steps.investigate.outputs.affected == true
  - id: test
    type: command
    command: npm test
    dependsOn:
      - fix
```

#### 5.6.2 Command steps

- A command step is the action `shell.execute` and is subject to permissions, policies and
  approvals like any other action.
- `command` is **not** expression-enabled. Implementations MUST NOT substitute expressions into
  the command text. Values from inputs and step outputs are passed as environment variables
  through `env`:

  ```yaml
  - id: scan
    type: command
    command: ./scripts/scan.sh "$REPOSITORY"
    env:
      REPOSITORY: "${{ inputs.repository }}"
    dependsOn:
      - fix
  ```

  Rationale: interpolating untrusted values (inputs, model output) into a shell command is a
  command injection vulnerability.
- Implementations MUST execute command steps in an isolated environment (for example a
  container or sandbox) and MUST apply `permissions.network` and `permissions.filesystem` to it.
- If a command step names an `image`, the command MUST run in that image (resolved and pinned as
  described in [section 10.1](#101-execution-identity)). A runtime that cannot run container
  images MUST reject such a workflow; it MUST NOT run the command in another environment. Without
  `image`, the runtime chooses the environment, and the step is portable only between runtimes
  that provide the same tools.
- The step succeeds if the command exits with status `0`.

#### 5.6.3 Execution model

1. The runtime MUST reject a workflow whose steps contain a cycle, a duplicate `id`, a
   `dependsOn` entry that names a non-existent step, or an `agent` that names a non-existent
   agent.
2. A step becomes **ready** when every step in its `dependsOn` has the status `succeeded`, or the
   status `skipped` with reason `condition`. Steps without `dependsOn` are ready when the execution
   starts.
3. When a step with `when` becomes ready, the runtime evaluates the condition
   ([section 3.12](#312-conditions)) before anything else, including `forEach.items`, approvals and
   the start of a child execution. `true` runs the step. `false` gives the step the status `skipped`
   with reason `condition`; it does not run and produces no outputs. An evaluation error gives the
   step the status `failed` with reason `conditionError`. On an iterating step
   the condition is evaluated once, before the fan-out ([section 5.6.5](#565-iteration)).
4. Ready steps MAY run concurrently, limited by `budget.resources.maxConcurrency` (default `1`).
   When several steps are ready and concurrency is limited, the runtime SHOULD start them in the
   order in which they appear in `spec.workflow`.
5. Step statuses are `pending`, `running`, `waitingForApproval`, `waitingForInput`, `succeeded`,
   `failed`, `skipped` and `cancelled`. A `skipped` step has a reason: `condition` or
   `dependencyFailed`. If a step fails (after its retries), all steps that depend on it directly or
   transitively MUST get the status `skipped` with reason `dependencyFailed`.
6. An **agent step** runs the agent with its task until the agent signals completion
   ([section 5.6.4](#564-step-outputs)), a limit is
   reached or the step times out. During the step, the agent MAY call the tools exposed to it;
   each call is an action.
7. An execution **succeeds** if every step has the status `succeeded`, or `skipped` with reason
   `condition`. Otherwise it fails. An execution is **cancelled** if it was stopped by an actor
   before completion.
8. Outputs of a step are available to dependent steps through expressions and conditions. Outputs
   that are not declared in `outputs` MUST NOT be referenced. How steps produce outputs is defined
   in [section 5.6.4](#564-step-outputs).
9. A step that was skipped by condition has no outputs. In a condition, reading one of its outputs
   is an evaluation error, except inside `exists()`, which returns `false`. A step whose
   expression-enabled fields ([section 3.9](#39-expressions)) reference such an output fails with
   reason `missingOutput` before it runs. Authors guard such steps with `when` and `exists()`.

#### 5.6.4 Step outputs

A step produces the values of its declared `outputs` in a way that does not depend on the
runtime, so that a command image or an agent prompt works on every runtime.

**Command steps.**

- Before the command starts, the runtime creates an empty directory that only this attempt of the
  step can write, and passes its absolute path in the environment variable `AWP_OUTPUTS`. The
  directory is writable even if `permissions.filesystem` does not list it.
- To produce an output, the command writes a regular file named exactly like the output into that
  directory, for example `"$AWP_OUTPUTS/report"`. The value is the content of the file as UTF-8
  text; one trailing line feed is removed. A file that is not valid UTF-8 fails the step with the
  reason `outputInvalid`.
- After the command has exited with status `0`, the runtime reads the files of the declared
  outputs. It MUST NOT follow symbolic links. Files and directories with other names are ignored;
  the runtime SHOULD warn about them.
- The runtime also sets `AWP_EXECUTION_ID` ([section 10.1](#101-execution-identity)), `AWP_STEP_ID`
  and `AWP_ATTEMPT` (starting at `1`), and `AWP_FOREACH_INDEX` in an item run of an iterating step
  ([section 5.6.5](#565-iteration)). Names with the prefix `AWP_` are reserved for the runtime;
  `env` MUST NOT define them.
- Standard output and standard error are logs, not outputs.

```yaml
- id: count
  type: command
  image: registry.example.com/tools/diff@sha256:...
  command: ./diff.sh > "$AWP_OUTPUTS/new" && wc -l < "$AWP_OUTPUTS/new" > "$AWP_OUTPUTS/count"
  dependsOn:
    - collect
  outputs:
    - name: new
    - name: count
```

**Agent steps.**

- The runtime MUST offer the agent a way to end its step together with the values of the declared
  outputs. It SHOULD be a built-in tool named `complete_step` with one string parameter per
  declared output, described by the output's `description`. Like the tool for human input
  ([section 5.8.2](#582-agent-requests)), it is not an action: permissions and policies do not
  apply to it and it is not listed in `tools`.
- If an agent step declares outputs and the agent ends without completing the step, the step fails
  with the reason `notCompleted`. A step without outputs is also completed when the agent ends its
  turn without a tool call.
- A runtime MAY accept other completion formats (for example a structured final message) and
  documents them; prompts that rely on them are not portable.

**Input steps** provide the output `answer` ([section 5.8](#58-human-input)). **Workflow steps**
provide the outputs `executionId` and `status` ([section 5.6.6](#566-workflow-steps)). **Tool
steps** take their outputs from the result of the tool ([section 5.6.7](#567-tool-steps)).
Approval steps produce no outputs.

**Outputs with a schema.** An output that declares `schema` is a JSON value, not text: the runtime
parses the produced text as JSON, validates the value against the schema and fails the step when
it does not match ([section 5.9](#59-schemas)). For an agent step the parameter of
`complete_step` for such an output has the type the schema describes instead of string.

**All steps.**

- A runtime MUST accept outputs of at least 256 KiB each and 1 MiB per step in total. It MAY
  accept more and states its limits in the conformance statement
  ([section 11.3](#113-conformance-statement)). A larger output fails the step with the reason
  `outputTooLarge`; the runtime MUST NOT truncate it.
- A declared output that the step did not produce has no value. Referencing it is an evaluation
  error; the step that did not produce it still succeeds.
- Outputs of an attempt that fails, times out or is cancelled are discarded. Only the outputs of
  the successful attempt are available to dependent steps.
- Each produced output is recorded as `artifact.created` with its digest, and with its content only
  under `payload: full` ([section 10.4](#104-event-types)).

#### 5.6.5 Iteration

`forEach` runs an `agent` or `command` step once per item of a list that is known when the step
becomes ready. It is a bounded fan-out, not a loop with a condition: the number of item runs
never depends on what an item run produces. It is the same as in `v1alpha2` (section 5.6.4
there), combined with the step output interface of [section 5.6.4](#564-step-outputs).

| Field | Type | Req. | Description |
| ----- | ---- | ---- | ----------- |
| `items` | string | yes | Exactly one reference, and nothing else: `${{ inputs.<name> }}` of an input with `type: array`, or `${{ steps.<step-id>.outputs.<name> }}` of a step this step depends on. |
| `maxItems` | integer | yes | Maximum number of items, at least `1`. |
| `concurrency` | integer | no | Maximum number of item runs at the same time. Default `1`. MUST NOT exceed the effective `budget.resources.maxConcurrency`. |
| `extensions` | object | no | Extension fields ([section 3.3](#33-unknown-fields-and-extensions)). |

```yaml
workflow:
  - id: images
    agent: scanner
    task: "List the container images of ${{ inputs.repository }} as a JSON list."
    outputs:
      - name: refs
  - id: scan
    type: command
    image: registry.example.com/tools/scan@sha256:...
    command: ./scan-image.sh "$IMAGE" > "$AWP_OUTPUTS/report"
    env:
      IMAGE: "${{ forEach.item }}"
    dependsOn:
      - images
    forEach:
      items: "${{ steps.images.outputs.refs }}"
      maxItems: 20
      concurrency: 2
    outputs:
      - name: report
```

1. When the step becomes ready, the runtime MUST evaluate `items`. If the value is not a list, or
   the list has more than `maxItems` entries, the step MUST fail without running any item. The
   runtime MUST NOT truncate the list. An empty list makes the step succeed without item runs.
   An output referenced by `items` is text ([section 5.6.4](#564-step-outputs)); the runtime
   parses it as JSON, and a value that is not a JSON array fails the step with the reason
   `itemsNotAList`.
2. Each item is one **item run** of the step. In the item run, `forEach.item` is the item and
   `forEach.index` its zero-based position. `timeout` and `retries` apply to each item run. For a
   command step the runtime also sets `AWP_FOREACH_INDEX` to the position.
3. Each attempt of an item run produces its outputs as described in
   [section 5.6.4](#564-step-outputs): its own `$AWP_OUTPUTS` directory, or its own
   `complete_step`. The size limits of that section apply to each item run.
4. The runtime MUST NOT run more than `concurrency` item runs at the same time. Each running item
   run counts as a running step for `budget.resources.maxConcurrency`. Item runs SHOULD start in
   list order.
5. If an item run fails (after its retries), the runtime MUST NOT start further item runs of the
   step. It SHOULD let running item runs finish. The step then fails, with the effect described in
   [section 5.6.3](#563-execution-model).
6. When all item runs have succeeded, the step succeeds. Each declared output of the step is a
   list with one entry per item, in the order of `items`; an item run that did not produce an
   output contributes `null`. A dependent step that references the output receives the list as
   JSON text.
7. Usage of all item runs counts against the step budget, the agent budget and the workflow
   budget ([section 5.7](#57-budgets-and-resources)). The step budget limits the step as a whole,
   not each item run.
8. While at least one item run waits for an approval, the step has the status
   `waitingForApproval`; while at least one waits for human input and none for an approval,
   `waitingForInput`; otherwise, while item runs are active, `running`.

#### 5.6.6 Workflow steps

A step with `type: workflow` starts another `Workflow` of the same scope as a **child execution**,
for example a fix workflow that runs only when a risk analysis found the repository affected.

```yaml
- id: fix
  type: workflow
  dependsOn: [risk]
  when: steps.risk.outputs.affected == true
  workflow:
    ref: cve-fixer
    version: 0.5.2
    digest: sha256:9b2f6c1e4d8a0b7c3e5f1a2d4c6b8e0f1a3c5e7b9d0f2a4c6e8b0d1f3a5c7e9b
    inputs:
      repository: "${{ inputs.repository }}"
      cve: "${{ inputs.cve }}"
    wait: true
  outputs:
    - name: executionId
    - name: status
```

| Field | Type | Req. | Description |
| ----- | ---- | ---- | ----------- |
| `ref` | string | yes | `metadata.name` of a `Workflow` in the same scope (`metadata.namespace`, [section 3.10](#310-object-stores-and-kubernetes)); a DNS-1123 label ([section 3.4](#34-names-and-identifiers)). |
| `version` | string | no | Assertion on the child's `spec.version`: an exact SemVer version, or a SemVer range that the resolved version MUST satisfy, for example `^0.5.0`. Without `version`, no assertion. |
| `digest` | string | no | Digest the resolved child workflow MUST have ([section 3.13](#313-references)). |
| `inputs` | map of string | no | Input values of the child execution. Values are expression-enabled ([section 3.9](#39-expressions)). |
| `wait` | boolean | no | Default `true`: the step waits until the child execution has ended. `false`: the step ends as soon as the child execution has started. |
| `extensions` | object | no | Extension fields ([section 3.3](#33-unknown-fields-and-extensions)). |

1. **Starting the child is an action.** Starting the child execution is the well-known action
   `workflow.start` ([section 5.5.3](#553-action-identifiers)). It is subject to the permissions,
   policies and approvals of the parent like any other action.
2. **Resolution.** When the step runs, the runtime resolves `ref` as a reference
   ([section 3.13](#313-references)) to one workflow manifest of the same scope and verifies
   `version` and `digest`. If it finds none, the step fails with reason `workflowNotFound`; a
   mismatch fails the step with reason `versionMismatch` or `digestMismatch` before the child
   starts. Under the `security` profile, `version` MUST be an exact version or `digest` MUST be
   present; a range alone is not a pin (reason `referenceNotPinned`).
3. **Inputs.** The runtime evaluates `inputs` and validates the values against the declared inputs
   of the child workflow ([section 5.3](#53-inputs)), including required inputs and defaults. A
   mismatch fails the step with reason `inputInvalid` before the child starts.
4. **Separate execution.** The child is an execution of its own, with its own execution identifier,
   pinned to its own manifests ([section 10.1](#101-execution-identity)). It runs with the
   permissions, policies, approvals, budget and environment rules of the child workflow; the
   permissions of the parent do not extend to it, and the child's do not extend to the parent.
5. **Budget.** Usage of the child execution (cost and duration) also counts against the remaining
   budget of the parent execution and of the step ([section 5.7](#57-budgets-and-resources)). When
   that budget is exhausted, the runtime MUST stop the child execution and fail the step with reason
   `budgetExceeded`.
6. **Cycles and depth.** A runtime MUST reject the start of a child execution that would run a
   workflow that is already part of the chain of parent executions (a workflow that starts itself
   directly or transitively); the step fails with reason `workflowCycle`. The chain MUST NOT be
   deeper than 5 executions below the top-level execution; a deeper start fails the step with
   reason `workflowDepthExceeded`. Validators SHOULD detect static cycles when they can resolve the
   references.
7. **Outputs.** The runtime provides two outputs: `executionId`, the execution identifier of the
   child, and `status`, the final status of the child execution (`succeeded`, `failed` or
   `cancelled`), or `started` with `wait: false`. A workflow step MUST NOT declare other outputs;
   outputs of the child workflow are not passed to the parent in `v1`.
8. **Result.** With `wait: true` the step succeeds only if the child execution succeeded; otherwise
   it fails with reason `childFailed`. With `wait: false` the step succeeds when the child execution
   has started; the parent does not wait for it, and the result of the child does not affect the
   parent.
9. **Cancellation.** Cancelling the parent execution, or the step timing out, cancels a child
   execution started with `wait: true`.
10. `forEach` is not allowed on a workflow step in `v1`.
11. The child's `workflow.started` event carries `parentExecutionId` and `parentStepId`
    ([section 10.4](#104-event-types)).
12. **Recorded child.** The runtime records the resolved child (`name`, `version`, `digest`)
    together with the child's `executionId` at the parent step: in `data.child` of the
    `tool.executed` event of the action `workflow.start` ([section 10.4](#104-event-types)), in the
    parent's reproducibility record (`children`, [section 10.7](#107-reproducibility-record)) and in
    `WorkflowRun.status.steps[].child` ([section 10.8](#108-kind-workflowrun)). The outputs of the
    step stay `executionId` and `status`.

A complete example with a condition and a workflow step:
[examples/cve-risk-then-fix.yaml](examples/cve-risk-then-fix.yaml).

Workflow steps belong to the `core` profile. A runtime that does not support starting workflows
from a step MUST reject a manifest with `type: workflow` (fail closed,
[section 3.3](#33-unknown-fields-and-extensions)).

#### 5.6.7 Tool steps

A step with `type: tool` calls **exactly one tool with declared arguments and invokes no model**.
It is the way to read from and write to a system without giving a model access to it: the tool
steps of a workflow hold the access, the agent steps between them only receive and produce data.

```yaml
- id: read
  type: tool
  tool:
    server: jira
    name: getTicket
  args:
    id: "${{ inputs.ticket }}"
  outputs:
    - name: ticket
      schema:
        $ref: "#/spec/schemas/Ticket"
```

| Field | Type | Req. | Description |
| ----- | ---- | ---- | ----------- |
| `tool.server` | string | cond. | REQUIRED for an MCP tool or an HTTP operation: name of an MCP server of `spec.mcpServers` ([section 5.5.1](#551-mcp-servers)) or of an HTTP API of `spec.httpApis` ([section 5.5.5](#555-http-apis)). Absent: `tool.name` is a built-in tool of the runtime ([section 5.5.2](#552-tool-sources)). |
| `tool.name` | string | yes | Tool name: the `name` of the MCP tool, the name of the operation of the HTTP API, or the name of the built-in tool. |
| `args` | object | no | The arguments of the call, a JSON object. Every string value inside `args`, at any depth, is expression-enabled ([section 3.9](#39-expressions)); a `${{ }}` that is not one of the references of section 3.9 MUST be rejected. The rule on literal credential fields ([section 7.9](#79-secrets)) applies inside `args` too: a tool that needs a credential gets it from the `auth` of its server, not from an argument. Default: no arguments. |
| `argsSchema` | object | no | Schema ([section 5.9](#59-schemas)) that the rendered arguments MUST satisfy. |

1. **One action, no model.** A tool step performs exactly one action: `<server>.<name>` for an
   MCP tool or an operation of an HTTP API, or the action identifier of the built-in tool
   ([section 5.5.3](#553-action-identifiers)). The runtime MUST NOT invoke a model for a tool
   step. A tool step names no agent: it needs no entry in `spec.agents` and no tool source.
2. **Governance.** The action is subject to the workflow's permissions
   ([section 7.5](#75-tool-governance-permissions)), policies, approvals and budgets like every
   other action and produces the same events (`tool.requested`, `tool.executed` or `tool.denied`,
   with `stepId` and without `agentId`). Permissions of agents do not apply to it and it does not
   widen them: a tool that only tool steps call is exposed to no agent unless an agent lists it in
   its own tool sources. The action counts against `resources.maxToolCalls`; it does not count
   against `maxSteps`.
3. **Argument rendering.** Before the action is requested, the runtime renders `args`:
   - a string that consists of exactly one expression and nothing else (whitespace inside
     `${{ }}` aside) is replaced by the referenced value with its JSON type (object, array,
     number, boolean, string, `null`) when the reference is an output with a `schema`, a field
     below it, or a workflow input; an output without a schema is text;
   - any other string with expressions is rendered as text;
   - objects and arrays are rendered element by element; other values are passed unchanged.

   A reference without a value fails the step with reason `missingInput` before the action is
   requested.
4. **Argument validation.** If `argsSchema` is present, the runtime validates the rendered
   arguments against it before it evaluates permissions and requests the action. Arguments that
   do not match fail the step with reason `handoffInvalid`; the tool is not called. The rendered
   arguments are the arguments of `tool.requested` and of an approval request
   ([section 7.6](#76-human-approval)): an approver sees exactly what will be sent.
5. **Outcome.** The step succeeds when the action was executed and the tool did not report an
   error. For MCP tools, a result with `isError: true` fails the step with reason `toolError`; for
   HTTP operations, [section 5.5.5](#555-http-apis) defines the result. A
   denied action fails the step with the reason of `tool.denied`. `retries` repeat the whole step,
   including the rendering, the validation and the evaluation of the action.
6. **Outputs.** A tool step that declares exactly one output receives the whole result in it: the
   structured content of the result (MCP `structuredContent`) if there is one, otherwise the text
   content (text items joined with a line feed). A tool step that declares several outputs needs
   a result with structured content: each output takes the member of the same name, and a declared
   output without such a member fails the step with reason `outputMissing`. An output with a
   `schema` is validated like every other output ([section 5.9](#59-schemas)); text content is
   parsed as JSON first.
7. `forEach` is not allowed on a tool step in `v1`.
8. A tool step on an MCP tool belongs to the `mcp` profile, a tool step on an operation of an HTTP
   API to the `http` profile, a tool step on a built-in tool to the `core` profile. A runtime that does not support tool steps MUST reject a manifest with
   `type: tool` (fail closed, [section 3.3](#33-unknown-fields-and-extensions)).

**Example: a model that never reaches the ticket system.** Step `read` fetches the ticket, the
agent `optimizer` has no tools and only rewrites the data it receives, step `write` sends the
result. The schema `TicketUpdate` is the contract between the model and the write step: the
runtime validates the output of the agent against it and the arguments of the write call again.

```yaml
schemas:
  Ticket:
    type: object
    required: [id, summary, description]
    additionalProperties: false
    properties:
      id: { type: string, pattern: "^[A-Z]+-[0-9]+$", maxLength: 32 }
      summary: { type: string, maxLength: 255 }
      description: { type: string, maxLength: 20000 }
  TicketUpdate:
    type: object
    required: [summary, description]
    additionalProperties: false
    properties:
      summary: { type: string, minLength: 1, maxLength: 255 }
      description: { type: string, maxLength: 20000 }
workflow:
  - id: read
    type: tool
    tool: { server: jira, name: getTicket }
    args:
      id: "${{ inputs.ticket }}"
    outputs:
      - name: ticket
        schema: { $ref: "#/spec/schemas/Ticket" }
  - id: optimize
    agent: optimizer
    dependsOn: [read]
    task: "Improve summary and description of this ticket: ${{ steps.read.outputs.ticket }}"
    outputs:
      - name: update
        schema: { $ref: "#/spec/schemas/TicketUpdate" }
        onInvalid: retry
  - id: write
    type: tool
    dependsOn: [read, optimize]
    tool: { server: jira, name: writeTicket }
    args:
      id: "${{ steps.read.outputs.ticket.id }}"
      fields: "${{ steps.optimize.outputs.update }}"
    argsSchema:
      type: object
      required: [id, fields]
      additionalProperties: false
      properties:
        id: { type: string, pattern: "^[A-Z]+-[0-9]+$", maxLength: 32 }
        fields: { $ref: "#/spec/schemas/TicketUpdate" }
```

The complete manifest: [examples/ticket-optimizer.workflow.yaml](examples/ticket-optimizer.workflow.yaml).

### 5.7 Budgets and resources

`budget` limits an execution. It MAY appear on the workflow (`spec.budget`), on an agent and on a
step.

| Field | Type | Description |
| ----- | ---- | ----------- |
| `maxCostUsd` | number | Maximum cost in US dollars. |
| `maxSteps` | integer | Maximum number of steps of progress: each model invocation and each command execution counts as one. |
| `maxDuration` | duration | Maximum wall-clock duration. |
| `resources.maxTokens` | integer | Maximum number of model tokens (input plus output). |
| `resources.maxToolCalls` | integer | Maximum number of actions. |
| `resources.maxRetries` | integer | Maximum number of retries per step. |
| `resources.maxConcurrency` | integer | Maximum number of concurrently running steps; each running item run of an iterating step counts as one ([section 5.6.5](#565-iteration)). |

```yaml
budget:
  maxCostUsd: 5.00
  maxSteps: 50
  maxDuration: 30m
  resources:
    maxTokens: 100000
    maxToolCalls: 100
```

- All limits MUST be positive. Absent limits are unlimited, except `maxConcurrency` (default `1`)
  and `maxRetries` (default `0`).
- Limits are **nested**: usage of a step counts against the step, its agent and the workflow.
  When several levels define the same limit, the effective limit is the minimum.
- The runtime MUST check limits before each model invocation and each action. When a limit
  would be exceeded, the runtime MUST NOT start the invocation or action, MUST stop the
  execution with the status `failed`, SHOULD cancel running steps, and MUST emit
  `workflow.failed` with `reason: budgetExceeded` and the exceeded limit.
- Implementations MUST document how they compute cost. If the cost of an invocation cannot be
  determined, the runtime MUST report `costKnown: false` in the usage data of the execution and
  SHOULD use a configured price instead of zero.
- When the `Model` of an invocation ([section 6.1](#61-kind-model)) defines `price`, the runtime
  MUST use it to compute cost and MUST name the `Model` (name, version, digest) in the usage data.
- Model invocations that the runtime makes on its own for an execution count against the budget
  like those of an agent ([section 7.4](#74-model-governance)).
- Runtimes MAY enforce stricter limits than the manifest declares (for example tenant quotas).

### 5.8 Human input

An execution can ask a person for information and wait for the answer: an input step asks a
question defined in the manifest, and an agent with `humanInput` may ask questions of its own
during its step. Human input is close to elicitation in the Model Context Protocol: a message, a
flat schema for a structured answer, and the outcomes *answered*, *declined* and *expired*.
Human input belongs to the `interaction` profile.

An answer is information, not a decision. It never grants an approval
([section 7.6](#76-human-approval)), never changes permissions, policies or budgets, and never
changes the manifest of a running execution.

#### 5.8.1 Input steps

A step with `type: input` asks the question in its `input` object:

| Field | Type | Req. | Description |
| ----- | ---- | ---- | ----------- |
| `message` | string | yes | Expression-enabled question shown to the answerers. |
| `answerSchema` | object | no | Schema of a structured answer ([section 5.8.3](#583-answer-schema)). Absent: the answer is free text (a string). |
| `answerers` | list | yes | Who may answer: entries with exactly one of `role` or `user`, matched like approvers ([section 7.6](#76-human-approval)). |
| `timeout` | duration | no | Time after which the open request expires. Default: no timeout (the step timeout and `maxDuration` still apply). |
| `onTimeout` | string | no | `fail` (default) fails the step; `useDefault` completes the step with `default` as the answer. |
| `default` | any | cond. | REQUIRED with `onTimeout: useDefault`. MUST be a valid answer. |
| `classification` | string | no | Data class of the answer ([section 7.2](#72-data-classification)). Default: `spec.classification`. |

```yaml
workflow:
  - id: ask-targets
    type: input
    dependsOn:
      - analyze
    input:
      message: "Which environment should ${{ steps.analyze.outputs.report }} be applied to?"
      answerSchema:
        type: object
        properties:
          environment:
            type: string
            enum: [staging, production]
        required: [environment]
      answerers:
        - role: release-manager
      timeout: 4h
      onTimeout: useDefault
      default:
        environment: staging
  - id: apply
    agent: worker
    task: "Apply the fix to ${{ steps.ask-targets.outputs.answer }}."
    dependsOn:
      - ask-targets
```

- An input step has the implicit output `answer`: the validated answer (a string, or an object
  that matches `answerSchema`). It is referenced as `steps.<id>.outputs.answer`.
- The step succeeds when an answerer provides a valid answer, or on expiry with `onTimeout:
  useDefault`. It fails when an answerer declines or when it expires with `onTimeout: fail`.
- The first valid answer completes the request; later answers MUST be rejected.

#### 5.8.2 Agent requests

An agent with a `humanInput` object (inline agents and `Agent` manifests) may ask questions during
its step. The runtime offers the agent a built-in tool for this; the agent supplies a message and
optionally an answer schema, and receives the answer, or the information that the request was
declined or expired, as the tool result.

| Field | Type | Req. | Description |
| ----- | ---- | ---- | ----------- |
| `answerers` | list | yes | Who may answer, as for input steps. |
| `timeout` | duration | no | Expiry of each request. Default: no timeout. |
| `onTimeout` | string | no | `return` (default) returns the expiry to the agent, which continues; `fail` fails the step. |
| `maxRequests` | integer | no | Maximum number of requests per step. Default: unlimited. |
| `classification` | string | no | Data class of the answers. Default: `spec.classification`. |

```yaml
agents:
  - id: fixer
    model:
      provider: example-provider
      name: example-model
    humanInput:
      answerers:
        - role: maintainer
      timeout: 30m
      maxRequests: 3
```

- The runtime MUST validate the schema supplied by the agent against
  [section 5.8.3](#583-answer-schema) and MUST reject the request (as a tool error) if it is
  invalid or if `maxRequests` is reached.
- A request of an agent is not an action and is not subject to permissions. The message is
  composed by the model; the runtime MUST apply the data policy to it as to any output shown to a
  person, and MUST show answerers that the question comes from an agent.
- An agent without `humanInput` has no such tool. If an MCP server of the agent requests
  elicitation, the runtime MUST decline it unless the agent has `humanInput`; with `humanInput` the
  runtime MAY present it as a request of this section and MUST decline elicitation requests whose
  schema does not conform to [section 5.8.3](#583-answer-schema).

#### 5.8.3 Answer schema

`answerSchema` is the requested-schema subset of MCP elicitation: an object with `type: object`,
`properties` and optional `required`. Every property is a primitive field:

| Field | Type | Description |
| ----- | ---- | ----------- |
| `type` | string | `string`, `number`, `integer` or `boolean` (REQUIRED). |
| `title`, `description` | string | Label and help text. |
| `enum` | list of string | Allowed values (only for `string`). |
| `format` | string | `email`, `uri`, `date` or `date-time` (only for `string`). |
| `minLength`, `maxLength` | integer | Length bounds for `string`. |
| `minimum`, `maximum` | number | Bounds for `number` and `integer`. |

- `required` MUST name fields of `properties`.
- The runtime MUST validate every answer against the schema and MUST NOT accept an invalid answer.
- Answer schemas MUST NOT ask for secrets or credentials. Secrets are declared in `spec.secrets`
  ([section 7.9](#79-secrets)).

#### 5.8.4 Answerers and lifecycle

- An answer MUST come from an authenticated human actor that matches `answerers`. Agents MUST NOT
  be able to answer, also not through tools or remote agents. Answers delivered through a chat or
  messaging integration count only if the runtime can attribute them to such an actor.
- When a request is created, the runtime MUST emit `input.requested`; when it is answered,
  declined or expires, `input.provided`, `input.declined` or `input.expired`
  ([section 10.4](#104-event-types)).
- The answer is data of the class `classification`. Data and model policies apply to it like to
  any other input of a model. In audit events the answer content follows the `payload` rules
  ([section 10.2](#102-audit-configuration)): with `payload: metadata` events carry a digest of the
  answer, not its content.
- Waiting for an answer counts against the step `timeout` and `budget.maxDuration`.

### 5.9 Schemas

A **schema** states the shape of a value that passes from one step to the next, so that the runtime
checks it instead of a prompt asking for it. Schemas apply to step outputs (`outputs[].schema`,
[section 5.6.1](#561-common-step-fields)) and to the arguments of tool steps (`argsSchema`,
[section 5.6.7](#567-tool-steps)). `spec.schemas` holds named schemas for reuse.

`spec.schemas` maps a schema name (`^[A-Za-z][A-Za-z0-9_-]{0,62}$`, at most 32 entries) to a JSON
Schema in the **AWP schema subset**:

- Keywords: `type`, `enum`, `const`, `properties`, `required`, `additionalProperties`, `items`,
  `minItems`, `maxItems`, `uniqueItems`, `minLength`, `maxLength`, `pattern`, `minimum`, `maximum`,
  `exclusiveMinimum`, `exclusiveMaximum`, `anyOf`, `$ref`, and the annotations `title`,
  `description`, `examples`, `default`, `$comment`. Any other keyword MUST be rejected.
- Every schema and subschema is an object; only `additionalProperties` may also be a boolean. The
  value of a keyword MUST have the form JSON Schema gives it (for example `type` one of `object`,
  `array`, `string`, `number`, `integer`, `boolean`, `null` or a list of them, `required` a list of
  strings, `properties` a map of schemas, `anyOf` a non-empty list of schemas).
- `$ref` MUST have the form `#/spec/schemas/<name>` and MUST name an entry of `spec.schemas`. No
  remote references, no recursion (direct or indirect).
- `pattern` MUST be accompanied by `maxLength` (at most 4096) and MUST NOT use backreferences,
  lookaround or a quantified group that contains a quantifier at any depth (`*`, `+`, `?` and
  `{...}` count as quantifiers).
- Limits per schema: 32 KiB serialized, depth 12, 512 nodes, 128 properties per object, 128 enum
  values.
- Validation semantics are those of JSON Schema draft 2020-12 for these keywords, without format
  assertions, coercion or default insertion.

Output entries:

| Field | Type | Req. | Description |
| ----- | ---- | ---- | ----------- |
| `schema` | object | no | Schema the output value MUST satisfy: inline or `{ "$ref": "#/spec/schemas/<name>" }`. |
| `onInvalid` | string | no | `fail` (default) or `retry`: one further model turn of an agent step with the list of failed keywords and instance paths (never the values), then fail. Steps of other types always `fail`. |

1. **The runtime validates.** Output validation happens when the step completes and before any
   dependent step becomes ready. An invalid output (after the optional retry) fails the step with
   reason `handoffInvalid`. A runtime MAY pass the schema to the model provider (for example a
   strict structured-output mode); it MUST still validate the value itself. A provider mode is an
   optimisation, never the check.
2. **The value is typed.** The value of an output with `schema` is the validated JSON value. In
   expressions it supports field access ([section 3.9](#39-expressions)) and keeps its type as a
   whole argument of a tool step ([section 5.6.7](#567-tool-steps)); rendered into text (`task`,
   `env`) an object or list is its JSON serialization. In a condition
   ([section 3.12](#312-conditions)) `steps.<id>.outputs.<name>` and every path below it have the
   type the schema gives them: the runtime MUST NOT apply the parse rule of section 3.12 to such an
   output, so the string output `"true"` of a schema `{ type: string }` stays a string.
3. **Limits.** Instances larger than 256 KiB, deeper than 32 levels, or with an own `__proto__`
   key MUST be rejected without validation (reason `handoffInvalid`).
4. **Event.** A failed validation emits `handoff.invalid` ([section 10.4](#104-event-types)); it
   MUST NOT contain the offending values under `payload: metadata`.

---

## 6. Kind `Agent`

An `Agent` manifest defines a reusable agent that workflows reference with `ref`
([section 5.4.2](#542-agent-references)).

| `spec` field | Type | Req. | Description |
| ------------ | ---- | ---- | ----------- |
| `model` | object | yes | [Section 5.4.3](#543-model-object). |
| `instructions` | string | no | System-level instructions. |
| `promptRef` | object | no | Reference to a versioned prompt template ([section 3.13](#313-references)). MUST NOT be combined with `instructions`. |
| `tools` | list | no | Tool sources ([section 5.5.2](#552-tool-sources)). |
| `mcpServers` | list | no | MCP servers used by the tool sources ([section 5.5.1](#551-mcp-servers)). |
| `actionGroups` | map | no | Action groups ([section 5.5.4](#554-action-groups)). |
| `permissions` | object | no | Permissions ([section 7.5](#75-tool-governance-permissions)). |
| `budget` | object | no | Default limits for every use of the agent. |
| `secrets` | list | no | Secrets the agent needs ([section 7.9](#79-secrets)). |
| `humanInput` | object | no | Lets the agent ask a person during its step ([section 5.8.2](#582-agent-requests)). |

Example: [examples/invoice-extractor.agent.yaml](examples/invoice-extractor.agent.yaml).

- An `Agent` manifest cannot be executed on its own. Runtimes MAY offer a way to run a single
  agent; they MUST then treat it as a workflow with one agent step and the agent's `budget` and
  `permissions`.
- When a workflow references an agent, the governance sections of the workflow (`dataPolicy`,
  `modelPolicy`, `approval`, `policies`, `environments`) apply to the agent. The agent's
  `permissions` and the workflow's `permissions` are combined ([section 7.5.4](#754-combining-permissions)).
- Secrets declared by the agent MUST also be declared by the workflow; the workflow controls
  their source.

### 6.1 Kind `Model`

A `Model` manifest describes one model of one provider. It is written by the people who govern
model use in an organisation and is reviewed like a policy. It contains no connection details and
no credentials. Agents refer to it with `model.ref` ([section 5.4.3](#543-model-object)).

```yaml
apiVersion: awp.agenticworkflowprotocol.org/v1
kind: Model
metadata:
  name: example-large
spec:
  version: 1.4.0
  owner:
    team: platform-governance
  provider: example-cloud-eu
  name: example-large
  versions: ["2026-08"]
  region: EU
  limits:
    contextTokens: 200000
    maxOutputTokens: 64000
  price:
    inputPerMTok: 3.0
    outputPerMTok: 15.0
  approval:
    status: approved
    expires: "2027-06-30"
    approvedBy: model-risk-board
  riskClassification: medium
  defaults:
    maxOutputTokens: 4096
  profiles:
    careful:
      temperature: 0.1
      reasoningEffort: high
    fast:
      maxOutputTokens: 1024
      reasoningEffort: low
```

`spec` contains the common fields of [section 4.2](#42-common-spec-fields) and:

| Field | Type | Req. | Description |
| ----- | ---- | ---- | ----------- |
| `provider` | string | yes | Provider identifier as in [section 5.4.3](#543-model-object). |
| `name` | string | yes | Model name or family as known to the provider. |
| `versions` | list of string | no | Exact model versions or snapshot identifiers that may be used. Absent: the runtime chooses and records the version. |
| `region` | string | no | Region where the model processes data ([section 7.3](#73-data-residency-and-processing)). |
| `limits` | object | no | `contextTokens`, `maxOutputTokens` (positive integers). Enforced, see below. |
| `price` | object | no | `currency` (ISO 4217, default `USD`), `inputPerMTok`, `outputPerMTok`, `cacheReadPerMTok`, `cacheWritePerMTok` (non-negative numbers, per million tokens), `effective` (date). |
| `approval`, `riskClassification`, `evaluation`, `allowedUseCases` | | no | As in the model object ([section 5.4.3](#543-model-object)). |
| `defaults` | object | no | Parameters ([section 5.4.3](#543-model-object)) used when the agent does not set them. |
| `profiles` | map | no | Named parameter sets. Keys follow the rules for names ([section 3.4](#34-names-and-identifiers)); at most 16 profiles. |

1. `defaults`, every profile and every agent's `parameters` MUST respect `limits`: a
   `maxOutputTokens` above `limits.maxOutputTokens` is invalid. Validators MUST reject such a
   `Model` manifest, and runtimes MUST reject an execution whose resolved parameters exceed the
   limits. Runtimes MUST NOT send a request whose input exceeds `limits.contextTokens` and MUST
   NOT silently lower a value instead of rejecting.
2. The governance fields of a `Model` are authoritative over the declarations of an inline model
   object.
3. A runtime MUST NOT fetch a `Model` from a provider or from a URL found in a manifest. Model
   objects change through reviewed changes only.
4. A `Model` is not a binding: how the runtime reaches the provider is runtime configuration. That
   configuration MUST NOT contradict the `Model` (for example a connection in another region than
   `region`).
5. `Model` is a kind written by people, versioned and covered by digests and signatures like
   `Agent` and `Policy`. In the Kubernetes binding the plural name is `models` and the resource is
   namespaced like the other kinds, so that the same-scope rule for references
   ([section 3.13](#313-references)) holds.

Example: [examples/example-small.model.yaml](examples/example-small.model.yaml) and
[examples/event-digest.workflow.yaml](examples/event-digest.workflow.yaml).

---

## 7. Governance

This section defines governance primitives. Runtimes that implement the **governance** profile
MUST enforce them as specified. They are designed to support organizational controls; whether
they are sufficient for a given legal or regulatory requirement depends on the organization, its
processes and its implementation.

### 7.1 Identity and ownership

`spec.owner` identifies who is accountable for a workflow, agent or policy.

| Field | Type | Req. | Description |
| ----- | ---- | ---- | ----------- |
| `team` | string | yes | Responsible team. |
| `contact` | string | no | Contact address (role or team address, not a personal one where avoidable). |
| `businessOwner` | string | no | Accountable business owner. |
| `technicalOwner` | string | no | Accountable technical owner. |
| `dataOwner` | string | no | Owner of the data processed. |

```yaml
spec:
  version: 1.2.0
  owner:
    team: finance-ai
    contact: finance-ai@example.com
```

- Under the governance profile, runtimes MUST reject `Workflow` and `Agent` manifests without
  `spec.owner.team` and `spec.classification`.
- Runtimes MUST include `metadata.name`, `spec.version` and `spec.owner.team` in the
  `workflow.started` event.

### 7.2 Data classification

Data classes, from least to most restrictive:

| Class | Rank | Meaning |
| ----- | ---- | ------- |
| `public` | 0 | Intended for publication. |
| `internal` | 1 | For use inside the organization. |
| `confidential` | 2 | Limited to a defined group. |
| `personal` | 2 | Personal data. At least as restrictive as `confidential`. |
| `restricted` | 3 | Strictly limited; disclosure causes serious harm. |
| `sensitive` | 3 | Special categories of personal data. At least as restrictive as `restricted`. |
| `secret` | 4 | Highest protection. |

Comparisons with `gt`, `gte`, `lt`, `lte` use the rank. `personal` and `sensitive` are
additionally *personal-data classes*, which conditions can select with `in`. These classes are an
organizational vocabulary; their mapping to legal definitions is up to the organization.

`spec.dataPolicy`:

| Field | Type | Description |
| ----- | ---- | ----------- |
| `classification` | string | Highest class this workflow may process. Default: `spec.classification`. |
| `inputs` | list | `name`, `classification` per input (overrides the input declaration). |
| `outputs` | list | `name`, `classification` per step output. |
| `restrictions.externalTransfer` | string | `allow` or `deny` (default `allow`): whether data may be sent to actions matching `external.communication` and to remote agents. |
| `residency` | object | [Section 7.3](#73-data-residency-and-processing). |
| `processing` | object | [Section 7.3](#73-data-residency-and-processing). |

```yaml
dataPolicy:
  classification: confidential
  inputs:
    - name: customer_data
      classification: personal
  outputs:
    - name: report
      classification: internal
  restrictions:
    externalTransfer: deny
```

- The runtime MUST reject an execution whose input classification ranks higher than
  `dataPolicy.classification`.
- The runtime MUST track, for every model invocation and action, the highest class of the data
  it was given (*data classification of the operation*). At minimum, the class of an operation in
  a step is the highest class of the inputs and step outputs the step references. Runtimes MAY
  track classes more precisely.
- An output without a declared class inherits the highest class of the data its step processed.
  A declared output class lower than that is a **declassification**; the runtime MUST record it in
  the `artifact.created` event.
- With `externalTransfer: deny`, actions matching `external.communication` and messages to remote
  agents MUST be denied when the operation's class ranks `internal` or higher.

### 7.3 Data residency and processing

```yaml
dataPolicy:
  residency:
    allowed:
      - EU
  processing:
    allowedProviders:
      - azure-openai
      - ollama
    forbiddenProviders:
      - public-cloud-us
```

| Field | Type | Description |
| ----- | ---- | ----------- |
| `residency.allowed` | list of string | Regions where data may be processed. Region identifiers are organizational strings (for example `EU`, `DE`, `on-premise`). |
| `processing.allowedProviders` | list of string | Provider identifiers (models: `model.provider`; remote agents: endpoint host) that may receive data. |
| `processing.forbiddenProviders` | list of string | Provider identifiers that MUST NOT receive data. Takes precedence over `allowedProviders`. |

- Before each model invocation and each message to a remote agent, the runtime MUST determine the
  destination provider and region. The region of a model is the `region` of the referenced `Model`
  ([section 6.1](#61-kind-model)), else `model.region`, else the region configured for the provider
  in the runtime. The region of a remote agent is configured
  in the runtime.
- If `residency.allowed` is set and the destination region is not in the list **or cannot be
  determined**, the operation MUST be denied (fail closed).
- If `processing.allowedProviders` is set, operations to other providers MUST be denied.
- Denials MUST emit `policy.denied`.

### 7.4 Model governance

`spec.modelPolicy` restricts which models may be used.

```yaml
modelPolicy:
  allowedProviders:
    - openai
    - azure-openai
    - ollama
  allowedModels:
    - gpt-5
    - qwen3
    - claude
  forbiddenModels:
    - unapproved-model
  requirements:
    approvalStatus: approved
    encryption: true
    region: EU
```

| Field | Type | Description |
| ----- | ---- | ----------- |
| `allowedProviders` | list | Allowed `model.provider` values. |
| `allowedModels` | list | Allowed `model.name` values. |
| `forbiddenModels` | list | Forbidden `model.name` values; take precedence. |
| `requirements.approvalStatus` | string | Required `model.approval.status` (typically `approved`). Expired approvals (`expires` in the past) do not satisfy it. |
| `requirements.encryption` | boolean | If `true`, the runtime MUST only use provider connections that it has configured as encrypted in transit (TLS). |
| `requirements.region` | string | Required `model.region`. |
| `requirements.evaluationStatus` | string | Required `model.evaluation.status`. |
| `requirements.modelRef` | boolean | If `true`, every agent's model MUST be a reference to a `Model` ([section 6.1](#61-kind-model)); inline model objects are rejected. |

- The runtime MUST validate every agent's model against `modelPolicy` before the execution
  starts and MUST reject the execution if a model does not satisfy it.
- The rules apply to the resolved model: for a model object with `ref`, the provider, name,
  versions, region and governance fields of the `Model`.
- **Model invocations made by the runtime.** Every model invocation that a runtime makes as part
  of an execution, whether or not an agent of the manifest declares it, MUST satisfy `modelPolicy`
  and `dataPolicy` ([section 7.3](#73-data-residency-and-processing)), MUST count against the
  budget ([section 5.7](#57-budgets-and-resources)) and MUST appear in the usage data and in the
  reproducibility record ([section 10.7](#107-reproducibility-record)) with its `purpose`. This
  includes fallbacks, summarising or compacting histories, computing embeddings, routing between
  models, evaluating outputs and sampling requested by an MCP server. The runtime MUST reject the
  execution before it starts if a model it is configured to use for such a purpose does not
  satisfy the policies. A substitution (fallback) MUST be recorded in the audit trail.
- `purpose` in usage data and audit events ([section 10.4](#104-event-types)) is one of `agent`
  (default), `fallback`, `summary`, `embedding`, `routing`, `evaluation`, `sampling`.

### 7.5 Tool governance: permissions

`permissions` controls which actions an agent or workflow may perform. It MAY appear on the
workflow (`spec.permissions`), on an inline agent, on an agent reference and in an `Agent`
manifest.

```yaml
permissions:
  default: deny
  tools:
    github.read:
      allow: true
    github.write:
      allow: true
    shell.execute:
      allow: true
    production.deploy:
      allow: false
  network:
    egress: deny
    allowHosts:
      - mcp.example.com
  filesystem:
    read:
      - /workspace
    write:
      - /workspace/out
  secrets:
    - GITHUB_TOKEN
```

#### 7.5.1 Fields

| Field | Type | Description |
| ----- | ---- | ----------- |
| `default` | string | `allow` or `deny`: decision for actions not matched by any key in `tools`. Default `deny` when `permissions` is present. |
| `tools` | map | Keys are action identifiers, group identifiers or wildcard patterns. Values: `allow` (boolean, REQUIRED), `resources` (list of expression-enabled strings, OPTIONAL). |
| `network.egress` | string | `allow` or `deny` (default `allow`): outbound network access of command steps and built-in tools. |
| `network.allowHosts` | list | Host names reachable when `egress` is `deny`. The host of every HTTP API of the workflow MUST be listed ([section 5.5.5](#555-http-apis)). |
| `filesystem.read`, `filesystem.write` | list | Paths readable/writable by command steps and built-in tools. If set, all other paths MUST be inaccessible. |
| `secrets` | list | Names of secrets the agent or workflow may use. Default: all secrets declared in `spec.secrets` that are scoped to the agent's tool sources. |
| `environments` | list | Environment names in which this agent or workflow may run. Default: all. |

#### 7.5.2 Resource scopes

`resources` restricts an allowed action to specific targets (for example a repository). The
runtime MUST document, per tool, how it derives the target resource of a call. If `resources` is
set and the runtime cannot determine the resource of a call, the call MUST be denied.

#### 7.5.3 Absent permissions

If no `permissions` object applies to an agent, every action of the tools exposed to it is
allowed by permissions (other governance rules still apply). Runtimes implementing the security
profile MUST warn about this (`awp lint`) and MAY require `permissions` by configuration.

#### 7.5.4 Combining permissions

When several `permissions` objects apply (workflow, agent manifest, agent reference), an action
is allowed by permissions only if **every** applicable object allows it. `network` and
`filesystem` restrictions combine to the intersection. Within one object, a key with
`allow: false` that matches an action takes precedence over keys with `allow: true`.

Because combining can only narrow, network and filesystem requirements of a specific use belong in
the workflow. An `Agent` manifest that several workflows reference carries only the restrictions
that hold for every use; a workflow cannot widen what the referenced agent allows.

### 7.6 Human approval

Approvals are human decisions that gate actions or steps.

```yaml
approval:
  requiredFor:
    - production.deploy
    - git.merge
    - external.communication
  approvers:
    - role: security-reviewer
  timeout: 24h
```

| Field | Type | Description |
| ----- | ---- | ----------- |
| `requiredFor` | list | Action keys (identifiers, groups, wildcards) that require approval before each execution of the action. |
| `approvers` | list | Each entry has exactly one of `role` (a role name resolved by the runtime's identity system) or `user` (a user identifier). An approver matches if they match any entry. |
| `minApprovals` | integer | Number of distinct approvers required. Default `1`. |
| `timeout` | duration | Time after which an open request expires. |
| `onTimeout` | string | `reject` (default) or `fail`. `reject` treats expiry as a rejection of the action; `fail` fails the step. |
| `message` | string | Expression-enabled message shown to approvers. |
| `separationOfDuties` | object | [Section 7.8](#78-separation-of-duties). |

- When an action matches `requiredFor` (or a policy rule requires approval, see
  [section 8](#8-kind-policy-and-policy-evaluation)), the runtime MUST pause before executing the
  action, emit `approval.requested`, and MUST NOT execute the action until `minApprovals`
  approvals are granted. A rejection MUST prevent the action and MUST emit `approval.rejected`.
  Expiry MUST emit `approval.expired`.
- An approval applies to exactly one action request, identified by the event id of its
  `tool.requested` event. It MUST NOT be reused for other requests.
- The approval request MUST show approvers at least: workflow name and version, step, action
  identifier, arguments (with secrets redacted), the data classification of the operation and the
  decision record if one exists ([section 10.6](#106-decision-trace)).
- An **approval step** (`type: approval`) gates the steps that depend on it. It succeeds when
  approved and fails when rejected or expired.
- An answer to a human input request ([section 5.8](#58-human-input)) MUST NOT be treated as an
  approval, even if it comes from an approver.
- Agents MUST NOT be able to grant approvals. An approval MUST be granted by an authenticated
  human actor.

Diagram (non-normative):

```
Agent -> Analyze -> Implement -> Test -> [Human Approval: security review, policy check] -> Deploy
```

### 7.7 Risk levels

`spec.risk` declares the organizational risk of a workflow or agent:

```yaml
risk:
  level: high
  category:
    - security
    - financial
```

`level` is one of `low`, `medium`, `high`, `critical`. `category` is a list of free-form strings.

Risk levels are an organizational governance model, not a regulatory classification. AWP
RECOMMENDS the following default treatment, which runtimes implementing the governance profile
SHOULD apply unless configured otherwise:

| Level | Default treatment |
| ----- | ----------------- |
| `low` | Autonomous execution within permissions and policies. |
| `medium` | As `low`, and every action produces a `policy.evaluated` event. |
| `high` | As `medium`, and every action other than read-only actions configured in the runtime requires human approval. |
| `critical` | Execution is prohibited unless explicitly approved: the execution MUST NOT start before an approval of the execution itself has been granted. |

Policy rules can select on `risk.level` ([section 8](#8-kind-policy-and-policy-evaluation)).

### 7.8 Separation of duties

```yaml
approval:
  separationOfDuties:
    enabled: true
    rules:
      - actorCannotApproveOwnAction: true
      - initiatorCannotApprove: true
```

| Rule | Meaning |
| ---- | ------- |
| `actorCannotApproveOwnAction` | The human on whose behalf an action is requested (including the human who started the execution, for actions of agents in it) MUST NOT approve it. |
| `initiatorCannotApprove` | The actor who started the execution MUST NOT approve any request in it. |
| `distinctApprovers` | With `minApprovals` > 1, each approval MUST come from a different human. Always in effect; listed for completeness. |

When `enabled` is `true`, the runtime MUST reject approvals that violate a rule and MUST record
the rejection reason.

Example flow (non-normative): *agent creates pull request -> developer reviews -> security
approves -> release manager deploys*, with each human a different actor.

### 7.9 Secrets

Secrets MUST NOT appear in manifests. A manifest declares which secrets exist and references them
by name.

```yaml
secrets:
  - name: GITHUB_TOKEN
    source: secret-manager
    scope:
      - github
```

| Field | Type | Req. | Description |
| ----- | ---- | ---- | ----------- |
| `name` | string | yes | Secret name. |
| `source` | string | yes | Opaque identifier of the secret store, resolved by the runtime (for example `secret-manager`, `vault`, `kubernetes`). |
| `key` | string | no | Key of the secret within the store. Default: `name`. |
| `scope` | list | no | MCP server names, names of HTTP APIs, agent ids or `command` that may receive the secret. Default: none. |

- Fields that need a credential use `secretRef: <name>` (for example `mcpServers[].auth.secretRef`
  and `httpApis[].auth.secretRef`).
  A `secretRef` MUST name a secret declared in `spec.secrets` whose `scope` includes the consumer;
  otherwise the manifest MUST be rejected.
- Runtimes MUST reject manifests that contain fields named `token`, `password`, `apiKey`,
  `secret` or `privateKey` with a literal value anywhere outside `extensions` objects, and SHOULD
  reject values that look like credentials.
- Runtimes MUST NOT pass secret values to models, MUST NOT include them in audit events, logs or
  approval requests, and MUST redact them if they appear in tool output.

### 7.10 Environments

`spec.environment.name` declares the default target environment of executions; the actual
environment of an execution MAY be set when the execution is started. `spec.environments`
declares how autonomy differs per environment:

```yaml
environment:
  name: production
environments:
  development:
    autonomy: unrestricted
  staging:
    autonomy: controlled
  production:
    autonomy: approval-required
    autoApprove:
      - erp.read
```

| `autonomy` | Meaning |
| ---------- | ------- |
| `unrestricted` | Permissions, policies and `approval.requiredFor` apply as declared. |
| `controlled` | As `unrestricted`, and every action produces a `policy.evaluated` event. |
| `approval-required` | Every action requires human approval, except actions matching `autoApprove`. |
| `prohibited` | Executions in this environment MUST NOT start. |

- The environment of an execution MUST be recorded in `workflow.started`.
- If `spec.environments` is present and the execution's environment is not listed, the execution
  MUST NOT start.
- Environment names are organizational strings. The runtime is responsible for ensuring that an
  execution labelled with an environment actually runs with that environment's credentials and
  targets; AWP cannot verify this.

---

## 8. Kind `Policy` and policy evaluation

### 8.1 Workflow policies

`spec.policies` of a workflow contains **policy shorthands** for common rules and references to
reusable `Policy` manifests.

```yaml
policies:
  git:
    push: requireApproval
    forcePush: deny
    merge: deny
  production:
    deploy: deny
  include:
    - name: no-production-autonomy
```

| Shorthand | Values | Equivalent rule |
| --------- | ------ | --------------- |
| `git.push` | `deny`, `requireApproval` | effect on actions matching `git.push` |
| `git.forcePush` | `deny`, `requireApproval` | effect on actions matching `git.forcePush` |
| `git.merge` | `deny`, `requireApproval` | effect on actions matching `git.merge` |
| `pullRequest.create` | `deny`, `requireApproval` | effect on actions matching `pullRequest.create` |
| `production.deploy` | `deny`, `requireApproval` | effect on actions matching `production.deploy` |

- An absent shorthand adds no rule. There is no value that grants or allows: permissions grant
  ([section 7.5](#75-tool-governance-permissions)), policies restrict
  ([section 8.4](#84-decision-combination)).
- `requireApproval` uses the approvers, `minApprovals`, `timeout` and `onTimeout` of the workflow's
  `approval` object ([section 7.6](#76-human-approval)). A manifest with a `requireApproval`
  shorthand and without `approval.approvers` MUST be rejected.
- `include` lists `Policy` manifests as references ([section 3.13](#313-references)): `name`,
  optionally with the assertions `version` and `digest`. Policies that the author of the workflow
  chooses are included; policies that a platform or governance team owns apply through the
  platform and need no entry in every workflow. The record of each execution shows which policies
  and versions applied ([section 10.7](#107-reproducibility-record)).

### 8.2 Kind `Policy`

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

```yaml
apiVersion: awp.agenticworkflowprotocol.org/v1
kind: Policy
metadata:
  name: eu-data-residency
spec:
  version: 1.0.0
  owner:
    team: data-protection
  rules:
    - id: personal-data-stays-in-eu
      when:
        - key: data.classification
          operator: in
          values: [personal, sensitive]
        - key: destination.region
          operator: notIn
          values: [EU]
      effect: deny
```

Rule fields:

| Field | Type | Req. | Description |
| ----- | ---- | ---- | ----------- |
| `id` | string | yes | Rule identifier, unique within the policy. |
| `when` | list | yes | Match expressions; all MUST hold for the rule to apply ([section 8.3](#83-conditions)). |
| `effect` | string | yes | `deny` or `requireApproval`. |
| `approval` | object | cond. | REQUIRED for `requireApproval`: `approvers`, `minApprovals`, `timeout`, `onTimeout` as in [section 7.6](#76-human-approval). |
| `message` | string | no | Message for denials and approval requests. |

Policy rules can only restrict: there is no `allow` effect. Permissions grant, policies restrict.

### 8.3 Conditions

`when` is a non-empty list of **match expressions**, in the form of the `matchExpressions` of
Kubernetes label selectors. All expressions MUST hold for the rule to apply (logical AND).

| Field | Type | Req. | Description |
| ----- | ---- | ---- | ----------- |
| `key` | string | yes | An attribute of the table below, or an extension attribute whose key starts with `x-` ([section 3.3](#33-unknown-fields-and-extensions)). |
| `operator` | string | yes | `in`, `notIn`, and for ordered attributes (`data.classification`, `risk.level`) `gt`, `gte`, `lt`, `lte`. |
| `values` | list of string | yes | At least one value. `gt`, `gte`, `lt` and `lte` take exactly one. Values of `action` are action keys and are matched like permission keys (groups, wildcards). |

| Attribute | Value |
| --------- | ----- |
| `action` | Action identifier; matched like permission keys (groups, wildcards). |
| `environment.name` | Environment of the execution. |
| `risk.level` | `spec.risk.level` of the workflow; ordered `low` < `medium` < `high` < `critical`. |
| `data.classification` | Classification of the operation ([section 7.2](#72-data-classification)). |
| `destination.provider` | Provider identifier of a model invocation or remote agent. |
| `destination.region` | Region of a model invocation or remote agent. |
| `model.provider`, `model.name` | Model of the current agent. |
| `actor.type` | `agent`, `human`, `runtime` or `system`. |
| `workflow.name`, `step.id`, `agent.id` | Names and identifiers. |

- A key MAY appear in several expressions, for example `gte` and `lte` for a range.
- An unknown key that is not an extension attribute MUST be rejected. An extension attribute that
  the runtime does not support MUST be treated like an attribute that cannot be determined: the
  fail-closed rule below applies.
- The values of `risk.level`, `data.classification` and `actor.type` MUST be values of that
  attribute.
- Operator names follow the AWP enum style (lower camel case), not the capitalised `In` and
  `NotIn` of Kubernetes; the structure is the same.
- Rules are evaluated before every action and, for rules that use `destination.*`,
  `data.classification` or `model.*` without `action`, also before every model invocation.
- If an attribute used by a condition cannot be determined, a rule with effect `deny` MUST be
  treated as applying (fail closed), and a rule with effect `requireApproval` MUST be treated as
  applying.

### 8.4 Decision combination

For every action, the runtime MUST compute one decision as follows:

1. If permissions ([section 7.5](#75-tool-governance-permissions)) do not allow the action:
   **deny**.
2. Else, if any applicable `deny` rule (shorthand, policy, data policy, model policy, environment
   `prohibited`) applies: **deny**.
3. Else, if the action matches `approval.requiredFor`, an applicable `requireApproval` rule, the
   environment autonomy or the risk-level treatment requires approval: **require approval**. All
   applicable approval requirements MUST be satisfied (union of approver constraints, maximum of
   `minApprovals`, minimum of `timeout`).
4. Else: **allow**.

The runtime MUST emit `policy.evaluated` for every decision under the audit profile, and
`policy.denied` plus `tool.denied` for every denied action. Runtimes MAY delegate evaluation to an
external policy engine if the resulting decisions are identical to this algorithm.

---

## 9. Supply chain integrity

The goal: *know what runs before you let it run.*

### 9.1 Manifest digest

The digest of a manifest is computed over the JSON Canonicalization Scheme ([RFC 8785])
serialization of a JSON object with exactly these members:

- `apiVersion` and `kind` of the manifest;
- `metadata`, containing only `name`;
- `spec`, **with `spec.integrity`, `spec.signature` and `spec.provenance` removed**.

`metadata.namespace`, labels, annotations, fields populated by an object store and `status` are
not covered: deployment tools and object stores change them without changing what the manifest
does, and a manifest read back from an object store MUST still verify. Extension fields in `spec`
are covered.

```yaml
metadata:
  name: invoice-processing
spec:
  version: 1.2.0
  owner:
    team: finance-ai
  integrity:
    digest: sha256:9b2f6c1e4d8a0b7c3e5f1a2d4c6b8e0f1a3c5e7b9d0f2a4c6e8b0d1f3a5c7e9b
```

- If `spec.integrity.digest` is present, runtimes MUST verify it before execution and MUST
  reject the manifest on mismatch.
- References (`ref.digest`, `include[].digest`, `agentCard.digest`) MUST be verified the same
  way.

### 9.2 Signatures

`spec.signature` references a detached signature over the manifest digest:

| Field | Type | Description |
| ----- | ---- | ----------- |
| `format` | string | Signature format, for example `sigstore-bundle`, `jws`, `x509-cms`. |
| `ref` | string | URI of the detached signature. |
| `identity` | string | Expected signer identity (for example a certificate subject or workload identity). |

- AWP does not define a signature format. Runtimes implementing the security profile MUST
  support at least one format, MUST document which, and MUST be configurable to reject unsigned
  manifests and manifests whose signature cannot be verified.
- A signature MUST be bound to the manifest digest of [section 9.1](#91-manifest-digest).

### 9.3 Provenance

`spec.provenance` references build or authoring provenance (`format`, for example
`slsa-provenance-v1`, and `ref`). Runtimes MAY verify provenance and MAY enforce policies on it.

### 9.4 Dependencies

The dependencies of a workflow are: referenced `Agent`, `Model` and `Policy` manifests, prompt templates
(`promptRef`), MCP servers (`image`, `url`, `version`), command step images and remote agents.

- Under the security profile, container images (`mcpServers[].image`, command step `image`) MUST
  be pinned by digest, and references to agents, prompts and child workflows MUST be pinned
  ([section 3.13](#313-references), rule 4). For an image with several platforms
  the digest is that of the image index, not of one platform. A tag MAY precede the digest for
  readability (`tools:1.4@sha256:...`); the digest decides.
- Outside the security profile, images MAY be referenced by tag. The runtime resolves tags to
  digests when an execution starts and pins them ([section 10.1](#101-execution-identity)).
- Runtimes SHOULD support trusted registries: a configurable allowlist of sources from which
  manifests, images and MCP servers may be loaded.
- Runtimes SHOULD be able to output the resolved dependency set of a workflow (SBOM-like
  metadata), for example as part of `awp plan`.

---

## 10. Execution, audit and traceability

### 10.1 Execution identity

Every execution MUST have an execution identifier that is unique within the runtime. It SHOULD
have the form `awp-exec-<ULID>`.

**Pinning.** An execution is pinned to the manifests it started with:

- When an execution starts, the runtime resolves the workflow manifest, every referenced `Agent`
  manifest ([section 5.4.2](#542-agent-references)), every referenced `Model`
  ([section 6.1](#61-kind-model)) and every `Policy` that applies
  ([section 8.2](#82-kind-policy)), verifies the assertions of the references
  ([section 3.13](#313-references)), validates them and computes the workflow digest
  ([section 9.1](#91-manifest-digest)). The execution uses exactly these versions until it ends,
  including retries and steps that wait for an approval or an answer.
- A change or deletion of one of these manifests MUST NOT change a running execution: it neither
  picks up new content nor mixes old and new versions. The runtime MUST keep the pinned manifests,
  or be able to retrieve them by digest, until the execution ends.
- A runtime MAY cancel running executions when a pinned manifest changes or is deleted, for example
  to apply a tightened policy at once. It cancels as actor `system` with `workflow.cancelled` and
  `reason: manifestChanged`.
- `workflow.started` MUST carry `workflow.digest` ([section 10.3](#103-event-envelope)). The
  reproducibility record ([section 10.7](#107-reproducibility-record)) lists the digests of all
  pinned manifests, and `workflow.started` carries what every reference resolved to
  (`data.references`, [section 3.13](#313-references)).
- **Images.** When an execution starts, the runtime also resolves every container image reference
  of the workflow (command step `image`, `mcpServers[].image`) to a digest; for an image with
  several platforms this is the digest of the image index, so the pin holds on every architecture.
  All steps and attempts of the execution use these digests, even if a tag is moved while the
  execution runs. An image that cannot be resolved fails the execution before any step runs. The
  reproducibility record lists each reference with its resolved digest. Authors may therefore
  use tags outside the security profile ([section 9.4](#94-dependencies)) and still get a
  traceable execution.
- A new execution, including one started by the next schedule tick, uses the manifests that are
  current when it starts, and resolves tags again.
- A request MAY assert the version it expects: if a `WorkflowRun`
  ([section 10.8](#108-kind-workflowrun)) names `workflowRef.version` or `workflowRef.digest` and
  the current workflow does not match, the runtime MUST reject the request with the reason
  `versionMismatch` or `digestMismatch` instead of running another version.

### 10.2 Audit configuration

```yaml
audit:
  enabled: true
  payload: metadata
  integrity:
    mode: hash-chain
  retention:
    days: 2555
```

| Field | Type | Description |
| ----- | ---- | ----------- |
| `enabled` | boolean | Default `true`. Under the audit profile, `false` MUST be rejected unless the runtime is configured to allow it. |
| `payload` | string | `metadata` (default): events carry identifiers, digests and decisions, but not the content of inputs, outputs, prompts or tool results. `full`: events MAY carry content. |
| `integrity.mode` | string | `none`, `hash-chain` or `signed` ([section 10.5](#105-tamper-evidence)). |
| `retention.days` | integer | Minimum retention requested by the manifest, in days of 24 hours; at least 1. Absent: the runtime keeps events as long as its configuration says. |

- If the runtime cannot honour `integrity.mode` or `retention.days`, it MUST reject the
  manifest. A runtime MAY retain events longer than requested if required by its configuration.

### 10.3 Event envelope

Every audit event is an object with these fields:

| Field | Type | Req. | Description |
| ----- | ---- | ---- | ----------- |
| `id` | string | yes | Unique event identifier (ULID RECOMMENDED). |
| `type` | string | yes | Event type ([section 10.4](#104-event-types)). |
| `time` | string | yes | RFC 3339 timestamp. |
| `executionId` | string | cond. | Execution identifier. REQUIRED in every event except `trigger.skipped`, which belongs to no execution. |
| `workflow` | object | cond. | `name`, `version`, `digest`. REQUIRED in `workflow.started` (with `digest`, [section 10.1](#101-execution-identity)) and in `trigger.skipped` (`digest` if known). |
| `stepId` | string | cond. | REQUIRED for events that belong to a step. |
| `actor` | object | yes | `type` (`agent`, `human`, `runtime`, `system`) and `id`. |
| `environment` | string | cond. | REQUIRED in `workflow.started`. |
| `data` | object | no | Type-specific data. |
| `integrity` | object | cond. | `prev` (hash of the previous event) and `hash`; REQUIRED for `hash-chain` and `signed` modes. |

Events MAY be transported in other envelopes (for example CloudEvents, OpenTelemetry log
records) if all fields above are preserved. Events MUST NOT contain secret values, and under
`payload: metadata` they MUST NOT contain the content of inputs, outputs, prompts or tool
results (digests and references are allowed).

Example stream: [examples/audit-events.yaml](examples/audit-events.yaml).

### 10.4 Event types

| Type | When | Required `data` |
| ---- | ---- | --------------- |
| `workflow.started` | Execution started. | `trigger` (for schedule triggers with `scheduledAt`), `inputs` (values or digests per `payload`), `references` (what every reference resolved to, [section 3.13](#313-references)); for a child execution of a workflow step ([section 5.6.6](#566-workflow-steps)) also `parentExecutionId` and `parentStepId` |
| `workflow.completed` | All steps succeeded. | `status: succeeded`, `usage` |
| `workflow.failed` | Execution failed. | `status: failed`, `reason`, `usage`; for budgets: `reason: budgetExceeded`, `limit` |
| `workflow.cancelled` | Execution cancelled by an actor. | `usage`; `reason: replaced` when a schedule trigger with `concurrencyPolicy: replace` cancelled it; `reason: manifestChanged` when a pinned manifest changed ([section 10.1](#101-execution-identity)) |
| `step.skipped` | A step was skipped ([section 5.6.3](#563-execution-model)). | `reason` (`condition`, `dependencyFailed`), `condition` (the text of `when`, only for `condition`); the event carries `stepId` |
| `agent.started` | Agent step started. | `agentId`, `model` (`provider`, `name`, `version` if known; for a referenced `Model` also its `ref` with name, version and digest) |
| `agent.completed` | Agent step finished. | `agentId`, `status`, `usage` |
| `agent.failed` | Agent step failed. | `agentId`, `reason` |
| `tool.requested` | An action was requested (before evaluation). | `action`, `server` (MCP), `arguments` (redacted per `payload`), optional `decision` |
| `tool.executed` | An action was executed. | `action`, `outcome` (`success`, `error`), `durationMs`; for an operation of an HTTP API also `httpStatus`; for `workflow.start` also `child` (`executionId`, `name`, `version`, `digest`, [section 5.6.6](#566-workflow-steps)) |
| `tool.denied` | An action was denied. | `action`, `reason` (`permissions`, `policy`, `dataPolicy`, `approval`, `budget`), `policy` (rule reference, if any) |
| `policy.evaluated` | A decision was computed. | `action` or `operation`, `decision` (`allow`, `deny`, `requireApproval`), `evaluated` (list of sources and results) |
| `policy.denied` | A rule or data/model policy denied an operation. | `rule`, `operation` |
| `approval.requested` | Approval requested. | `requestId`, `action` or `stepId`, `approvers`, `minApprovals`, `expiresAt` |
| `approval.granted` | An approver approved. | `requestId`, `approver` |
| `approval.rejected` | An approver rejected, or a separation-of-duties rule rejected an approval. | `requestId`, `approver`, `reason` |
| `approval.expired` | Request expired. | `requestId` |
| `artifact.created` | A step produced an output or artifact. | `name`, `stepId`, `classification`, `digest` or `uri`, `declassified` (boolean) |
| `artifact.modified` | An action changed an existing artifact (for example a file in a repository). | `name` or `uri`, `digest` (if known) |
| `handoff.invalid` | An output or the arguments of a tool step failed schema validation ([section 5.9](#59-schemas)). | `stepId`, `direction` (`output`, `args`), `name` (output name, for `output`), `attempt`, `schemaDigest`, `errors` (list of `instancePath`, `keyword`, `schemaPath`; at most 20) |
| `trigger.skipped` | A schedule tick did not start an execution ([section 5.2](#52-triggers)). | `trigger` (index and type), `scheduledAt` (or `firstScheduledAt` and `lastScheduledAt`), `reason` (`concurrencyForbidden`, `missed`, `startingDeadlineExceeded`) |
| `input.requested` | A human input request was created ([section 5.8](#58-human-input)). | `requestId`, `stepId`, `agentId` (agent requests), `answerers`, `expiresAt`, `message` and `answerSchema` (content or digest per `payload`) |
| `input.provided` | An answerer provided a valid answer. | `requestId`, `answerer`, `answer` (content or digest per `payload`) |
| `input.declined` | An answerer declined to answer. | `requestId`, `answerer` |
| `input.expired` | The request expired. | `requestId`, `outcome` (`failed`, `defaultUsed`, `returned`) |

- Under the audit profile, runtimes MUST emit all event types of this table when the
  corresponding situation occurs, in causal order within an execution.
- Under `payload: metadata`, `step.skipped` MUST NOT contain the values a condition read; the text
  of the condition is allowed.
- Events of an item run of an iterating step ([section 5.6.5](#565-iteration)) MUST carry the
  item position as `data.forEachIndex` under the audit profile.
- Implementations MAY define additional event types outside these families with a reverse-domain
  prefix (for example `com.example.cache.hit`).

### 10.5 Tamper evidence

AWP defines the semantics of audit events; implementations may provide tamper-evident storage.

- `hash-chain`: every event's `integrity.hash` is the digest over the JCS serialization of the
  event without `integrity.hash`, including `integrity.prev`, which is the `hash` of the previous
  event of the same execution (empty string for the first event). Events without `executionId`
  (`trigger.skipped`) form one chain per workflow. Runtimes MUST provide a way to
  verify a chain.
- `signed`: as `hash-chain`, and the runtime signs the chain (for example per event or per
  checkpoint) in an implementation-documented format.
- Storage, replication, key management and retention enforcement are implementation concerns.

### 10.6 Decision trace

A **decision record** explains why an agent or runtime took a consequential action in terms of
observable facts. It does not contain, and MUST NOT be required to contain, the model's private
chain-of-thought.

```yaml
decision:
  action: create_pull_request
  reason:
    type: policy-compatible-action
    summary: Fix applied and tests requested; pull request creation is allowed.
  evidence:
    - type: artifact
      ref: report
    - type: step
      ref: investigate
  policyChecks:
    - permissions
    - policies.pullRequest
```

| Field | Type | Description |
| ----- | ---- | ----------- |
| `action` | string | The action decided on. |
| `reason.type` | string | Category, for example `policy-compatible-action`, `task-requirement`, `human-instruction`. |
| `reason.summary` | string | Short human-readable justification. |
| `evidence` | list | References (`type`: `artifact`, `step`, `input`, `event`; `ref`) to the facts the decision relies on. |
| `policyChecks` | list | Policy sources evaluated for the action. |

- Runtimes implementing the audit profile MUST attach a decision record to `tool.requested`
  events of actions that require approval, and SHOULD attach one to all write actions.
- Runtimes SHOULD NOT store raw model reasoning in audit events. A decision record MAY be
  produced by the agent (structured output) or derived by the runtime.

### 10.7 Reproducibility record

At the end of every execution, a runtime implementing the audit profile MUST produce a
reproducibility record that identifies everything the execution depended on:

| Field | Content |
| ----- | ------- |
| `executionId`, `startedAt`, `finishedAt`, `status`, `environment` | Execution facts. |
| `runtime` | `name`, `version`, `conformance` statement. |
| `workflow` | `name`, `version`, `digest`. |
| `references` | Every reference as resolved at start: `path`, `kind`, `name`, `version`, `digest` ([section 3.13](#313-references)). |
| `agents` | Per agent: `id`, reference (`name`, `version`, `digest`) if any, `model` (`provider`, `name`, `version` as actually used, the resolved parameters, and name, version and digest of a referenced `Model`), prompt/instructions version or digest. |
| `modelInvocations` | Model invocations the runtime made on its own, per `purpose` ([section 7.4](#74-model-governance)): model and usage. |
| `children` | Child executions of workflow steps: `stepId`, `executionId`, `name`, `version`, `digest` ([section 5.6.6](#566-workflow-steps)). |
| `tools` | Per MCP server: `server`, `version`, `url` or `image` digest. |
| `images` | Command step images: the reference as written and the digest resolved at start. |
| `policies` | Policies applied, with versions and digests. |
| `inputs` | Input references or digests. |
| `artifacts` | Outputs and artifacts with digests or URIs. |

Example: [examples/execution-record.yaml](examples/execution-record.yaml).

Reproducibility here means *traceability of what ran*. Model outputs are in general not
deterministic; AWP does not require identical results on re-execution.

### 10.8 Kind `WorkflowRun`

A `WorkflowRun` is one execution of a workflow as an object. Clients request an execution and read
its state in the same object store as the manifests, for example with `kubectl create` and
`kubectl get workflowruns`. A runtime that exposes executions as objects MUST use this kind; a
runtime without an object store MAY offer the same shape through its API. The audit events of this
section remain the record of what happened; a `WorkflowRun` is a view of it.

```yaml
apiVersion: awp.agenticworkflowprotocol.org/v1
kind: WorkflowRun
metadata:
  generateName: vulnerability-fixer-
  namespace: security
spec:
  workflowRef:
    name: vulnerability-fixer
    version: 0.1.0
  inputs:
    cve: CVE-2026-12345
    repository: example-org/web-shop
  environment: development
```

A complete example with the status written by a runtime:
[examples/vulnerability-fixer.run.yaml](examples/vulnerability-fixer.run.yaml).

| Field | Type | Req. | Description |
| ----- | ---- | ---- | ----------- |
| `metadata` | object | yes | As in [section 4.1](#41-metadata); a client MAY set `generateName` (prefix of a name the object store generates) instead of `name`. |
| `spec.workflowRef` | object | yes | Reference ([section 3.13](#313-references)): `name` (REQUIRED) of a `Workflow` in the same namespace; `version` and `digest` (OPTIONAL) are assertions, not selectors. |
| `spec.inputs` | object | no | Input values ([section 5.3](#53-inputs)). |
| `spec.environment` | string | no | Target environment ([section 7.10](#710-environments)). |
| `spec.cancel` | boolean | no | `true` requests cancellation of the execution. |
| `spec.extensions` | object | no | Extension fields ([section 3.3](#33-unknown-fields-and-extensions)). |
| `status` | object | no | Written by the runtime, see below. |

A `WorkflowRun` has none of the common spec fields of [section 4.2](#42-common-spec-fields) and no
digest or signature: governance belongs to the workflow it runs.

Rules:

- **Starting.** A `WorkflowRun` created by a client is a `manual` start
  ([section 5.2](#52-triggers)). Every rule for manual starts applies: the workflow MUST allow
  manual starts, inputs are validated, environment rules and policies apply. The actor is the
  identity that created the object. The runtime MUST take this identity from an authenticated
  source (for example the request information of a validating admission webhook or the audit log
  of the object store), never from a field the client wrote; if it cannot determine it, it MUST
  reject the request.
- A `WorkflowRun` starts at most one execution. Changes to `spec` after the start have no effect,
  except `cancel`; runtimes SHOULD reject them on write.
- **Runtime-created runs.** For `schedule` and `event` triggers, a runtime that exposes executions
  as objects creates the `WorkflowRun` itself and records the trigger in `status.trigger`.
- **Rejection.** If a request cannot start (for example invalid inputs, a version mismatch, no
  `manual` trigger, a policy denial), the runtime sets `status.phase: rejected` with a reason and
  starts nothing. A rejected request emits no `workflow.started`.
- **Cancellation.** `spec.cancel: true` cancels the execution on behalf of the identity that set
  it, determined as for starting. Deleting a running `WorkflowRun` SHOULD cancel the execution (for
  example through a finalizer); it MUST NOT delete audit events.
- **Retention.** A runtime MAY delete finished `WorkflowRun` objects after a documented time. Audit
  retention ([section 10.2](#102-audit-configuration)) does not depend on it.

**Status.** A runtime writes `status` in this shape (`WorkflowRunStatus` in the JSON Schema):

| Field | Description |
| ----- | ----------- |
| `executionId` | Execution identifier ([section 10.1](#101-execution-identity)). |
| `phase` | `pending`, `running`, `succeeded`, `failed`, `cancelled` or `rejected`. |
| `reason`, `message` | Why the execution ended or was rejected, for example `budgetExceeded` or `versionMismatch`. |
| `actor` | Who started it: `type` and `id` as in [section 10.3](#103-event-envelope). |
| `trigger` | `type`, `index` of the trigger entry, `scheduledAt` for schedule triggers. |
| `environment` | Effective environment. |
| `workflow` | `name`, `version` and `digest` of the pinned manifest ([section 10.1](#101-execution-identity)). |
| `references` | What every reference resolved to at start: `path`, `kind`, `name`, `version`, `digest` ([section 3.13](#313-references)). |
| `startedAt`, `finishedAt` | Timestamps. |
| `steps` | Per step: `id`, `status` ([section 5.6.3](#563-execution-model)), `attempts`, `startedAt`, `finishedAt`, `reason`, `message`, `outputs` (`name`, `digest`, `size`, `classification`; never the value), and for a workflow step `child` (`executionId`, `name`, `version`, `digest`). |
| `usage` | As in `workflow.completed` ([section 10.4](#104-event-types)). |
| `conditions` | Conditions ([section 3.11](#311-status)): `Accepted` (request validated and admitted) and `Succeeded` (`Unknown` while running). |
| `observedGeneration` | As in [section 3.11](#311-status). |

- Everyone who can read the object can read `status` and `spec.inputs`. `status` MUST NOT contain
  secret values or the content of outputs, prompts or tool results. Classified input values SHOULD
  be passed as references.

---

## 11. Conformance

### 11.1 Roles

- A **manifest** conforms to this specification if it satisfies all requirements on documents.
- A **runtime** conforms to a **profile** if it satisfies all requirements on runtimes of that
  profile and of the profiles it depends on.
- A **validator** (for example `awp validate`) conforms if it accepts exactly the manifests that
  satisfy the document requirements of the profiles it claims.

### 11.2 Profiles

| Profile | Depends on | Requirements |
| ------- | ---------- | ------------ |
| `core` | - | Sections 3, 4, 5 (except 5.4.4 and the MCP-specific parts of 5.5), 6, 7.5 (permissions, incl. resource scopes), 7.9 (secrets), 9.1 (manifest digest), 10.1 (including pinning), 10.8 (if executions are exposed as objects). Parse and validate manifests, fail closed on unknown fields and unsupported profiles, validate inputs, execute the step graph including tool steps on built-in tools, validate outputs and tool arguments against their schemas (section 5.9), enforce budgets and permissions, support the `manual` trigger, emit `workflow.*` events to a log. |
| `governance` | `core` | Sections 7.1-7.4, 7.6-7.8, 7.10 and 8: ownership and classification rules, data classification and residency, model policy (including `Model` manifests and model invocations made by the runtime), human approval, risk levels, separation of duties, environments, policy shorthands, `Policy` manifests and the decision algorithm. |
| `audit` | `core` | Section 10: event envelope, all event types, `payload` modes, integrity modes `none` and `hash-chain`, decision records, reproducibility records. |
| `security` | `core` | Section 9 and the security-related requirements of sections 5.6.2, 7.5 and 7.9: digest verification, at least one signature format, image pinning, pinned references to agents, prompts and child workflows (section 3.13), isolation of command steps, network and filesystem restrictions, secret redaction. |
| `mcp` | `core` | Sections 5.5.1-5.5.4 for `type: mcp`: MCP server declaration and resolution, tool filtering, tool steps on MCP tools (section 5.6.7), action identifiers per tool call, `tool.*` events per MCP call. |
| `a2a` | `core` | Section 5.4.4: remote agents, agent card verification, the action `a2a.<id>.send`, data policy checks for remote agents. |
| `interaction` | `core` | Section 5.8: input steps, agent requests with `humanInput`, answer validation, answerer identity, `input.*` events, declining MCP elicitation that is not allowed. |
| `http` | `core` | Section 5.5.5: HTTP APIs, tool steps on their operations, request construction, the fixed target without redirects, the operator's restriction of hosts, credentials from `auth`, the result rules, `tool.*` events per request. |

### 11.3 Conformance statement

A runtime that claims conformance MUST publish a conformance statement:

```yaml
implementation:
  name: example-runtime
  version: 0.4.0
  url: https://runtime.example.org
conformance:
  awp: v1
  profiles:
    - core
    - governance
    - audit
  limitations:
    - "audit: integrity mode signed is not supported; hash-chain only"
  limits:
    outputSize: 1MiB
    stepOutputSize: 4MiB
  executionObjects: true
```

- `limits` (OPTIONAL) states limits above the minimums of this document: `outputSize` and
  `stepOutputSize` ([section 5.6.4](#564-step-outputs)).
- `executionObjects` (OPTIONAL, default `false`) states that the runtime exposes executions as
  `WorkflowRun` objects ([section 10.8](#108-kind-workflowrun)).
- `limitations` MUST list every OPTIONAL feature of a claimed profile that is not supported.
- `testedWith` (OPTIONAL) names the conformance test suite, its version and the date of the run.
- A runtime MUST NOT claim a profile of which it does not meet every MUST requirement.
- A public conformance test suite is planned. Until it exists, conformance statements are
  self-declarations.

### 11.4 Command-line interface (informative)

AWP anticipates a common command-line vocabulary (`awp validate`, `awp lint`, `awp simulate`,
`awp plan`, `awp run`, `awp audit`). Output formats are described in
[docs/cli.md](../../docs/cli.md); any implementation may provide these commands.

---

## 12. Security considerations

- **Fail closed.** Unknown fields, unsupported profiles, undeterminable regions or resources and
  unverifiable digests lead to rejection or denial, never to silent acceptance.
- **Prompt injection.** Tool results, remote agent messages and content that a runtime keeps
  between executions and passes to a later model invocation (state) are untrusted input: a message
  stored by one execution must not become an instruction for the next. Governance in
  AWP is enforced by the runtime **outside** the model: an agent cannot change permissions,
  policies, budgets or approvals by producing text. Runtimes MUST NOT allow model output to
  modify the effective manifest of a running execution.
- **Shell access.** `shell.execute` can perform effects that action-level rules cannot see (for
  example `git push` inside a command). Network and filesystem restrictions and isolation are the
  primary controls for command steps; granting `shell.execute` should be considered equivalent to
  granting everything the sandbox can reach.
- **Incomplete action mappings.** Rules on well-known actions only apply to tools mapped to them
  ([section 5.5.4](#554-action-groups)). Prefer `default: deny` with explicit allows.
- **Remote agents.** The local runtime cannot enforce governance inside a remote agent. Treat
  remote agents as external parties for data policies.
- **Secrets.** Secrets are referenced, scoped and redacted ([section 7.9](#79-secrets)); scope
  them to the smallest set of consumers.
- **HTTP APIs.** An HTTP API ([section 5.5.5](#555-http-apis)) lets the runtime send requests with
  a credential. The manifest fixes host, method and path, so a reviewer sees every request a
  workflow can make; arguments fill only declared parameters and are percent-encoded. Three risks
  remain. A value that a model produced can be an argument: validate it with `argsSchema` and a
  `pattern`, and take identifiers from tool steps or inputs, not from model output. A `baseUrl`
  can name an internal host: the runtime lets its operator restrict the hosts and refuses
  loopback, link-local and private addresses by default, checked on the address of the
  connection (a public name can resolve to an internal address). A response is untrusted input
  to a later model invocation, like every tool result.
- **Human input.** A question composed by a model can carry data to the answerer, and an answer
  is untrusted input to the next model invocation, like a tool result. Answers never grant
  approvals ([section 5.8](#58-human-input)); limit agent requests with `maxRequests`.
- **Starting executions through objects.** Whoever can create `WorkflowRun` objects can start
  executions within the limits of the workflow's `manual` trigger; restrict it with the access
  control of the object store. The actor is the authenticated creator, never a field of the object
  ([section 10.8](#108-kind-workflowrun)).
- **Changes during an execution.** Executions are pinned to the manifests they started with
  ([section 10.1](#101-execution-identity)), so a deployment tool that syncs a manifest cannot
  change a running execution. A tightened policy applies to running executions only if the runtime
  cancels them.
- **Output files.** Runtimes read output files as text with a size limit and do not follow
  symbolic links ([section 5.6.4](#564-step-outputs)).
- **Conditions over model output.** A condition that reads an output of an agent step lets the
  model influence which steps run. Conditions are not an authorization mechanism: permissions,
  policies and approvals still apply to every action of a step that runs. Evaluation errors fail
  the step instead of skipping or running it, and the grammar has no functions, no regular
  expressions and no arithmetic, so its cost is bounded by the limits of
  [section 3.12](#312-conditions).
- **Workflow steps.** A child execution runs with its own permissions, not with the parent's, so a
  workflow step cannot be used to widen what the parent may do; starting it is the action
  `workflow.start`, which the parent must be allowed. Cycle and depth limits and the shared budget
  bound how much work a chain of workflow steps can start ([section 5.6.6](#566-workflow-steps)).
- **Approval fatigue.** Approval requests must carry enough context (section 7.6) for a
  meaningful decision; too many approvals reduce their value.
- **Audit trail integrity.** Hash chains detect modification but not deletion of a whole chain;
  external anchoring or replication is an implementation choice.

- **Tool steps and schemas.** A tool step removes the model from an access path: content from
  earlier steps reaches the tool as data, not as instructions to a model that holds tools
  ([section 5.6.7](#567-tool-steps)). The arguments can still carry attacker-controlled values
  (inputs, model output); output schemas, `argsSchema` and approvals that show the rendered
  arguments are the controls. A schema bounds the shape of a value, not its meaning: free text
  inside a validated field stays untrusted for the system that receives it.

## 13. Privacy considerations

- Audit events default to `payload: metadata` so that personal data in inputs and outputs is not
  copied into long-lived audit storage. `payload: full` should be used only with an appropriate
  retention and access model.
- `owner.contact` and approver identities are personal data in some jurisdictions; prefer role
  and team addresses.
- Input values in `WorkflowRun.spec.inputs` and the status of a `WorkflowRun` are readable by
  everyone who can read the object; pass classified values as references.
- Answers to human input requests may contain personal data; set `classification` accordingly.
  Under `payload: metadata` audit events carry only a digest of the answer.
- Long retention periods (`retention.days`) and data minimization requirements may conflict;
  organizations must decide based on their own requirements.

## 14. Versioning

- The API version is part of `apiVersion`. Alpha versions (`v1alphaN`) may change
  incompatibly; beta versions (`v1betaN`) change only with a migration path; `v1` changes only
  backwards-compatibly.
- This document is `v1`. A change to it is compatible if every manifest that was valid stays valid
  with the same meaning, no manifest that was invalid becomes valid in a way that weakens a
  governance control, and no runtime requirement (MUST) changes for an existing field. New
  optional fields and new enumeration values are compatible: a runtime that does not know them
  rejects the manifest ([section 3.3](#33-unknown-fields-and-extensions)), it never ignores them.
  A deprecated field stays valid in `v1`. Anything else needs a new major API version
  (`v2alpha1`).
- `v1` has the content of `v1alpha5`. Where sections 14.1 to 14.4 name `v1alpha5`, the same holds
  for `v1`.
- Runtimes MAY support several API versions and MUST process each manifest according to its own
  `apiVersion`.
- Changes to this document are proposed and decided as described in the repository's
  [GOVERNANCE.md](../../GOVERNANCE.md).

### 14.1 Changes from `v1alpha1`

`v1alpha5` differs from `v1alpha1` by every row of this table and by every row of
[sections 14.3](#143-changes-from-v1alpha3) and [14.4](#144-changes-from-v1alpha4).

| `v1alpha1` | `v1alpha3` and later |
| --- | --- |
| `metadata.version`, `description`, `owner`, `classification`, `purpose`, `risk`, `integrity`, `signature`, `provenance` | Same fields in `spec` ([section 4.2](#42-common-spec-fields)). |
| `metadata.name`: `^[a-zA-Z][a-zA-Z0-9_-]{0,62}$` | DNS-1123 label ([section 3.4](#34-names-and-identifiers)). |
| Labels: one key pattern, any value | Kubernetes label syntax for keys and values ([section 4.1](#41-metadata)). |
| - | `metadata.namespace`, fields populated by an object store, and `status` ([sections 3.2](#32-top-level-structure), [3.10](#310-object-stores-and-kubernetes)). |
| `x-` fields in any object | Keys of an `extensions` object on the same object ([section 3.3](#33-unknown-fields-and-extensions)). |
| `owner` as a string (shorthand for `owner.team`) | `owner` is always an object. |
| Policy conditions: a plain value means `equals` | `v1alpha3` and `v1alpha4`: always an operator object, for example `action: {equals: git.push}`. `v1alpha5`: match expressions ([section 8.3](#83-conditions)). |
| `schedule` trigger: `cron` and `timezone` only | Adds `concurrencyPolicy` (default `forbid`), `startingDeadline`, rules for missed ticks and the event `trigger.skipped` ([section 5.2](#52-triggers)). |
| Approvals are the only human interaction | Human input: input steps, agent requests, profile `interaction`, events `input.*` ([section 5.8](#58-human-input)). |
| `outputs[].name`: any string; how a step produces outputs is undefined | Names match `^[A-Za-z_][A-Za-z0-9_]{0,62}$`; command steps write files to `$AWP_OUTPUTS`, agent steps complete with `complete_step`, minimum sizes, outputs of failed attempts are discarded ([section 5.6.4](#564-step-outputs)). |
| Executions are not objects; the shape of `status` is undefined | Kind `WorkflowRun` ([section 10.8](#108-kind-workflowrun)), status conditions `Valid` and `Ready` ([section 3.11](#311-status)), step status `waitingForInput`. |
| No rule for manifest changes during an execution | Executions are pinned to their manifests; `workflow.digest` is REQUIRED in `workflow.started` ([section 10.1](#101-execution-identity)). |
| Digest over the whole manifest without integrity, signature and provenance | Digest over `apiVersion`, `kind`, `metadata.name` and `spec` without integrity, signature and provenance ([section 9.1](#91-manifest-digest)). |
| No iteration | Step iteration `forEach` from `v1alpha2` ([section 5.6.5](#565-iteration)). |

The reference checker converts a `v1alpha1` manifest mechanically:
`node conformance/awp-check.mjs migrate <file>`. A name that is not a DNS-1123 label is reported
and has to be renamed by the author, and a digest has to be recomputed.

### 14.2 Changes from `v1alpha2`

`v1alpha2` is `v1alpha1` plus step iteration. `v1alpha5` therefore differs from `v1alpha2` by every
row of [section 14.1](#141-changes-from-v1alpha1) except the last one, by the rows of this table and
by every row of [sections 14.3](#143-changes-from-v1alpha3) and [14.4](#144-changes-from-v1alpha4).

| `v1alpha2` | `v1alpha3` and later |
| --- | --- |
| Iteration is section 5.6.4 | Iteration is [section 5.6.5](#565-iteration); 5.6.4 is the step output interface. |
| `forEach` is not allowed on approval steps | Not allowed on approval steps and input steps ([section 5.8](#58-human-input)). |
| An output referenced by `forEach.items` is a list | Outputs are text; `forEach.items` parses it as a JSON array (reason `itemsNotAList` otherwise). |
| How an item run produces outputs is undefined | Each item run uses the output interface of [section 5.6.4](#564-step-outputs); command steps also get `AWP_FOREACH_INDEX`. |
| - | An iterating step can have the status `waitingForInput`. |

`node conformance/awp-check.mjs migrate <file>` also converts `v1alpha2` manifests; `forEach`
carries over unchanged.

### 14.3 Changes from `v1alpha3`

`v1alpha4` is `v1alpha3` plus two additions, which `v1alpha5` keeps. `v1alpha5` differs from
`v1alpha3` by the rows of this table and by every row of
[section 14.4](#144-changes-from-v1alpha4).

| `v1alpha3` | `v1alpha4` and `v1alpha5` |
| --- | --- |
| No step conditions | `when` on every step type with the condition grammar of [section 3.12](#312-conditions) ([AEP-0001](../../aep/0001-conditional-steps.md)). |
| A step is ready when all dependencies `succeeded` | Also when a dependency is `skipped` with reason `condition`; the condition is evaluated first, `false` skips with reason `condition`, an evaluation error fails with reason `conditionError` ([section 5.6.3](#563-execution-model)). |
| A failed step skips its dependents | Dependents are `skipped` with reason `dependencyFailed`. |
| An execution succeeds if every step `succeeded` | Steps `skipped` with reason `condition` also count as success. |
| - | Reason `missingOutput` for a step whose expressions read an output of a step skipped by condition. |
| Step types `agent`, `command`, `approval`, `input` | Adds `type: workflow`: start another workflow as a child execution, outputs `executionId` and `status` ([section 5.6.6](#566-workflow-steps), [AEP-0028](../../aep/0028-workflow-steps.md)). |
| Expression-enabled fields end with `forEach.items` | Also `workflow.inputs` values ([section 3.9](#39-expressions)). |
| Well-known actions without `workflow.start` | `workflow.start` ([section 5.5.3](#553-action-identifiers)). |
| - | Event `step.skipped`; `workflow.started` of a child execution carries `parentExecutionId` and `parentStepId` ([section 10.4](#104-event-types)). |
| CRDs serve `v1alpha3` | CRDs serve `v1alpha3`, `v1alpha4`, `v1alpha5` and `v1`, with `v1` as the storage version ([section 3.10](#310-object-stores-and-kubernetes)). |

### 14.4 Changes from `v1alpha4`

`v1alpha5` applies AEPs 0003 (in part), 0012, 0029, 0030, 0032 and 0033 (decision
[D25](../../docs/decisions.md#d25-tool-steps-schemas-references-by-name-kind-model-policy-syntax-and-durations-start-v1alpha5)).
Tool steps, schemas, references and the kind `Model` are additions; the policy syntax and the
durations are incompatible and are converted by `migrate`. Reference names that are not DNS-1123
labels are incompatible as well; `migrate` reports them.

| `v1alpha4` | `v1alpha5` |
| --- | --- |
| Step types `agent`, `command`, `approval`, `input`, `workflow` | Adds `type: tool`: exactly one tool call with declared `args`, no model and no agent, governed by the workflow's permissions ([section 5.6.7](#567-tool-steps), [AEP-0012](../../aep/0012-tool-steps.md)). |
| Outputs are untyped text | `outputs[].schema` and `onInvalid`, `argsSchema` of tool steps, named schemas in `spec.schemas`, reason `handoffInvalid`, event `handoff.invalid` ([section 5.9](#59-schemas), [AEP-0003](../../aep/0003-typed-handoffs.md)). |
| Expressions end at `steps.<id>.outputs.<name>` | Field access `steps.<id>.outputs.<name>.<key>` on outputs with a schema; strings inside `args` are expression-enabled ([section 3.9](#39-expressions)). |
| `agents[].ref`, `promptRef` and `policies.include[]` need a `version`; the names of `agents[].ref` and `policies.include[]` may contain upper case and `_` | One reference form `{name, version?, digest?}`: the name resolves, `version` (exact SemVer) and `digest` are optional assertions. The name of a reference to an agent, a policy or a model is the `metadata.name` of that object, a DNS-1123 label (incompatible for other names; `migrate` reports them) ([section 3.13](#313-references), [AEP-0029](../../aep/0029-references-by-name.md)). |
| References "SHOULD carry digests" under the `security` profile | Under `security`, references to agents, prompts and child workflows MUST carry `version` or `digest` (reason `referenceNotPinned`). |
| `workflow.version` of a workflow step is a range that selects, default "current"; no digest | `workflow.version` is an assertion (exact version or range), new `workflow.digest`; the resolved child is recorded at the parent step ([section 5.6.6](#566-workflow-steps)). |
| What a reference resolved to is recorded as digests of pinned manifests | `data.references` in `workflow.started`, `references` and `children` in the reproducibility record, `status.references` and `status.steps[].child` of a `WorkflowRun`. |
| Reasons `versionMismatch`, `digestMismatch` for a `WorkflowRun` only | For every reference, plus `referenceNotFound` and `referenceNotPinned`. |
| Models are described inline in each agent | Kind `Model`: one object per model with limits, price, approval, defaults and profiles ([section 6.1](#61-kind-model), [AEP-0030](../../aep/0030-model-kind.md)); `model.ref`, `model.profile` ([section 5.4.3](#543-model-object)). |
| No model parameters | `model.parameters`: `maxOutputTokens`, `temperature`, `topP`, `stopSequences`, `reasoningEffort`, `seed`; a parameter the runtime cannot apply rejects the execution. |
| `modelPolicy.requirements` without `modelRef` | `requirements.modelRef: true` requires references to `Model` manifests ([section 7.4](#74-model-governance)). |
| Only fallbacks of the runtime fall under `modelPolicy` | Every model invocation of the runtime for an execution falls under `modelPolicy`, `dataPolicy` and the budget and is recorded with its `purpose`. |
| Policy shorthands are booleans: `git.allowPush`, `git.allowForcePush`, `pullRequest.allowCreate`, `merge.allow`, `production.allow`; `true` adds no rule | Enums `deny` and `requireApproval`: `git.push`, `git.forcePush`, `git.merge`, `pullRequest.create`, `production.deploy`; an absent shorthand adds no rule ([section 8.1](#81-workflow-policies), [AEP-0032](../../aep/0032-policy-syntax.md)). |
| Rule conditions: a map from attribute to an operator object with `in`, `notIn`, `equals`, `notEquals`, `gt`, `gte`, `lt`, `lte` | A list of match expressions `{key, operator, values}`; `equals` and `notEquals` are `in` and `notIn` with one value ([section 8.3](#83-conditions)). |
| Durations with the units `ms`, `s`, `m`, `h`, `d`, `w`, `y` | Only `ms`, `s`, `m`, `h`, as Go, Kubernetes and CEL parse them ([section 3.6](#36-durations), [AEP-0033](../../aep/0033-durations.md)). |
| `audit.retention.duration` (duration) | `audit.retention.days` (integer) ([section 10.2](#102-audit-configuration)). |
| Kinds `Workflow`, `Agent`, `Policy`, `WorkflowRun` | Adds `Model`; the CRD `models` serves `v1alpha5` and `v1`. |

`node conformance/awp-check.mjs migrate <file>` converts a manifest of every alpha version to `v1`
(`--to v1alpha5` and `--to v1alpha4` select an alpha version as the target). From `v1alpha4` it
changes `apiVersion` and:

| `v1alpha4` | `v1alpha5` |
| ---------- | ---------- |
| `git.allowPush: false` | `git.push: deny` |
| `git.allowForcePush: false` | `git.forcePush: deny` |
| `merge.allow: false` | `git.merge: deny` |
| `pullRequest.allowCreate: false` | `pullRequest.create: deny` |
| `production.allow: false` | `production.deploy: deny` |
| any shorthand `: true` | removed (it added no rule); reported as a note |
| `<attribute>: { <op>: <value or list> }` | one expression per operator: `{ key: <attribute>, operator: <op>, values: [...] }` |
| `equals: v`, `notEquals: v` | `operator: in`, `notIn` with `values: [v]` |
| `ref.name`, `include[].name` that is not a DNS-1123 label | unchanged and reported as a note: the referenced object has a DNS-1123 `metadata.name` since `v1alpha3`, use that |
| duration units `d`, `w`, `y` | hours: `1d` is `24h`, `1w` is `168h`, `1y` is `8760h`; `1w2d` becomes `216h` |
| `audit.retention.duration` | `audit.retention.days`, rounded up because it is a minimum: `7y` becomes `2555`, `36h` becomes `2` |

The meaning of a migrated manifest is unchanged: no rule is added or removed. What `migrate` cannot
do, and reports as a note:

- A workflow step without an exact `version` or a `digest`, and a reference without `version` or
  `digest`, is valid but rejected under the `security` profile; the author adds the pin.
- A digest ([section 9.1](#91-manifest-digest)) covers `apiVersion` and has to be recomputed.

### 14.5 Changes from `v1alpha5`

None, except `apiVersion: awp.agenticworkflowprotocol.org/v1` and the compatibility promise of
section 14 (decision [D26](../../docs/decisions.md#d26-v1-is-the-stable-api-version)).
`awp-check.mjs migrate` converts a manifest of every alpha version to `v1`; from `v1alpha5` only
`apiVersion` changes. A digest ([section 9.1](#91-manifest-digest)) covers `apiVersion` and has to
be recomputed. The alpha versions stay published and are not changed; new work targets `v1`.

### 14.6 Additions to `v1`

Compatible additions to `v1` after its publication. A manifest that uses one of them is rejected
by a runtime that does not know it ([section 3.3](#33-unknown-fields-and-extensions)); every
manifest that was valid before stays valid with the same meaning.

| Date | Addition | Sections | Decision |
| ---- | -------- | -------- | -------- |
| 2026-12-26 | HTTP APIs: `spec.httpApis`, tool steps on their operations, the profile `http` ([AEP-0034](../../aep/0034-http-apis.md)). | 3.3, 5.5.3, 5.5.5, 5.6.7, 7.5.1, 7.9, 10.4, 11.2, 12 | [D27](../../docs/decisions.md#d27-http-apis-are-the-first-addition-to-v1) |
| 2026-12-26 | `forEach.extensions`: the schema did not allow the `extensions` field that [section 3.3](#33-unknown-fields-and-extensions) gives every object in `spec` (erratum of the schema). | 5.6.5 | - |

## 15. References

- [RFC 2119]: Key words for use in RFCs to Indicate Requirement Levels.
- [RFC 8174]: Ambiguity of Uppercase vs Lowercase in RFC 2119 Key Words.
- [RFC 3986]: Uniform Resource Identifier (URI): Generic Syntax.
- [RFC 8259]: The JavaScript Object Notation (JSON) Data Interchange Format.
- [RFC 8785]: JSON Canonicalization Scheme (JCS).
- RFC 3339: Date and Time on the Internet: Timestamps.
- [SemVer]: Semantic Versioning 2.0.0.
- YAML 1.2: https://yaml.org/spec/1.2.2/
- Model Context Protocol: https://modelcontextprotocol.io
- Agent2Agent (A2A) Protocol: https://a2a-protocol.org

[RFC 2119]: https://www.rfc-editor.org/rfc/rfc2119
[RFC 8174]: https://www.rfc-editor.org/rfc/rfc8174
[RFC 3986]: https://www.rfc-editor.org/rfc/rfc3986
[RFC 8259]: https://www.rfc-editor.org/rfc/rfc8259
[RFC 8785]: https://www.rfc-editor.org/rfc/rfc8785
[SemVer]: https://semver.org/spec/v2.0.0.html
