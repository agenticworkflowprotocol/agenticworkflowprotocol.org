# Runtime feedback on `v1alpha3`

| | |
| --- | --- |
| **Status** | Working list for discussion. Nothing here is decided; an entry changes the specification only through an AEP ([decision D18](decisions.md#d18-implementation-experience-goes-into-aeps-and-implementer-guidance)). |
| **Source** | A Kubernetes runtime proof of concept (operator, step runner, one real workflow) built against the draft at commit `d1bc49b` (then named `v1alpha2`, now `v1alpha3`, decision D20). As decided in D17, the runtime is not named. |
| **Collected** | 2026-11-19 |
| **Related** | [decision log](decisions.md), [AEP process](aep-process.md), [spec v1alpha3](../spec/v1alpha3/README.md) |

The proof of concept ran a workflow that fetches event pages of venues, extracts events with a
small model, compares them with stored state, rates new events with a larger model against a
personal profile and sends a notification. It ran end to end with mock and real models. The
manifest needed no runtime-specific field: everything about placement (images, volumes, model
access, secret mapping) lived in the runtime's own binding object. Almost all gaps are at one
place: how a step exchanges data with its environment.

Identifiers (G01 to G26) are those of the source list and never change. Severity: **must** blocks
portable runtimes, **should** needs a rule, **minor** is editorial or informative.

## Contents

1. [Status overview](#1-status-overview)
2. [Step interface](#2-step-interface)
3. [Workflow model](#3-workflow-model)
4. [Kubernetes and runtime binding](#4-kubernetes-and-runtime-binding)
5. [Trust and data flow](#5-trust-and-data-flow)
6. [Minor](#6-minor)
7. [From the operator](#7-from-the-operator)
8. [Event triggers](#8-event-triggers)
9. [From the concept review](#9-from-the-concept-review)
10. [From interactive sessions and a coding agent engine](#10-from-interactive-sessions-and-a-coding-agent-engine)
11. [From a comparison with kagent](#11-from-a-comparison-with-kagent)
12. [Questions for the project lead](#12-questions-for-the-project-lead)
13. [From a review of the specification text](#13-from-a-review-of-the-specification-text)
14. [From four example workflows](#14-from-four-example-workflows)

## 1. Status overview

| Status | Entries |
| --- | --- |
| Accepted and applied to `v1alpha2` and `v1alpha3` | G23 ([AEP-0022](../aep/0022-step-iteration.md), decision D19) |
| AEP applied to the `v1alpha3` draft and accepted (AEPs 0018 to 0020, decision D22) | G01, G07, G08, G40; partly G14, G15 |
| AEP drafted, not applied | G10, G47, G49, G50, G51, G61, G64, G67 to G69 (AEP-0023); G42 to G46, G54, G56, G86 (AEP-0024); G03, G53, G58, G87 (AEP-0025) |
| New AEP proposed (number to be confirmed) | G62, G63, G73, G82, G85 (AEP-0026, interactive execution); G65, G66, G81, G83 (AEP-0027, agent engine) |
| Amendment drafted in an existing AEP that is not applied yet (from section 10) | G71, G72 (AEP-0007); G74 (AEP-0002); G75 (AEP-0005); G76 (AEP-0009); G78 (AEP-0013). Open questions there or in AEP-0026: G70, G77, G84, G85 |
| Covered by an existing AEP that is not applied yet | G02, G06, G22; G41 (AEP-0004); G48, G57 (AEP-0019 open question 1); G52 (AEP-0021); G55 (AEP-0012); G59, G60 (AEP-0008) |
| Applied to the `v1alpha4` draft and accepted (AEP-0001, decision D23) | G04 |
| Applied to the `v1alpha5` draft and accepted (decision D25) | G88 (AEP-0030); G91, G92 (AEP-0029, AEP-0030); G93 (AEP-0032); G94 (AEP-0033); G55 (AEP-0012, tool steps); G02 in part (AEP-0003, output schemas) |
| New AEP or amendment drafted, not applied (from section 11) | G89 (AEP-0023); G90 (AEP-0021); G92 for MCP servers (AEP-0031) |
| Applied to the generated CustomResourceDefinitions | G95 |
| New AEP drafted, not applied (from sections 13 and 14) | G97, G100, G112, G114 (AEP-0035); G13, G107, G120 (AEP-0036); G101 (AEP-0037); G125 to G127 (AEP-0038) |
| Open, from sections 13 and 14 | G96, G98, G99, G102 to G106, G108 to G111, G113, G115 to G119, G121 to G124, G128 to G131 |
| Open, needs a decision whether and how | G05, G09, G11, G12, G16 to G21, G24 to G39, G77, G79, G80, K |

## 2. Step interface

| ID | Sev. | Gap | Proposal from the runtime | Status |
| --- | --- | --- | --- | --- |
| G01 | must | How a step produces its declared outputs is undefined; command images and agent prompts only work on the runtime they were written for. | Command steps write files to `$AWP_OUTPUTS`; agent steps get a completion mechanism. | AEP drafted: [step outputs](../aep/0018-step-outputs.md), spec 5.6.4; open question 4 there: non-string values in `complete_step` as JSON until AEP-0003 |
| G02 | must | Outputs are untyped: a runtime cannot ask the model for structured output or check it before the next step. | `outputs[].type` and `schema`. | [AEP-0003](../aep/0003-typed-handoffs.md) and [AEP-0014](../aep/0014-input-examples-and-schemas.md), not applied |
| G03 | must | No state across executions ("already reported"). Solved with a volume from the runtime binding, invisible to AWP: no data class, no retention. | `spec.state` (name, classification, retention), provided as a directory or key-value store. | AEP drafted: [AEP-0025](../aep/0025-state.md) |
| G05 | must | Secrets of command steps are too coarse: `scope: [command]` gives a secret to every command step; the variable name is undefined. | Step ids as `scope` entries; a secret is exposed as an environment variable with its name. | open |
| G12 | should | Where the code of a command step comes from is undefined (scripts in the image; an example runs `npm test` without a checkout). | `workspace` (for example a Git repository and revision) or explicitly implementation-defined. | open |
| G14 | should | No size limit for outputs. | A minimum every runtime accepts and a rule for larger outputs. | in AEP-0018 (256 KiB per output, 1 MiB per step) |
| G15 | should | Undefined whether outputs of a failed command step are valid. | They are discarded. | in AEP-0018 |
| G16 | should | No standard failure reasons for steps (model refusal, token limit, not completed, timeout, missing outputs). | A reason vocabulary for step failure events. | open; AEP-0018 introduces `notCompleted`, `outputTooLarge`, `outputInvalid` |
| G17 | should | No grace period when a step is cancelled or times out. | Termination signal and grace period with a runtime default. | open |
| G18 | minor | Tool results are text only. | Structured tool results. | open |
| G19 | minor | Standard input of commands is undefined. | Standard input is empty. | open |

## 3. Workflow model

| ID | Sev. | Gap | Proposal from the runtime | Status |
| --- | --- | --- | --- | --- |
| G04 | must | No conditional steps: the expensive rating step runs daily even when nothing is new (about 1.50 USD a month for nothing). `v1alpha3` expressions have no operators. | AEP-0001 in `v1alpha3` with a minimal comparison. | [AEP-0001](../aep/0001-conditional-steps.md), not applied |
| G06 | must | Side effects of commands are invisible to governance: sending a message is only `shell.execute`, so rules on `external.communication` do not apply. | Tool steps. | [AEP-0012](../aep/0012-tool-steps.md), not applied |
| G08 | must | No rule that an execution keeps the manifest version it started with; a GitOps sync can change a manifest mid-run. | MUST, with the digest in `workflow.started`. | AEP drafted: [execution pinning](../aep/0020-execution-pinning.md), spec 10.1 |
| G13 | should | No step that runs after a failure ("notify me when the run fails"). | `finally` or `onFailure` steps. | [AEP-0036](../aep/0036-steps-after-failure.md), proposal; raised to **must** in section 14 |
| G20 | should | Expressions have no date or time; a step has to write the fetch date into an output. | `execution.startedAt` as a reference. | open |
| G21 | should | Input values cannot be set per environment or deployment; scheduled executions use defaults. | Inputs per environment (7.10) or inputs supplied by the runtime binding for schedule triggers. | open |
| G22 | should | Array inputs have no item schema. | `items` and `schema` for array and object inputs. | [AEP-0014](../aep/0014-input-examples-and-schemas.md), not applied |
| G23 | should | No fan-out: an agent step cannot run once per source. | `matrix` or `forEach` over an array. | resolved: `forEach`, [AEP-0022](../aep/0022-step-iteration.md) (accepted, D19), spec `v1alpha3` 5.6.5 |
| G24 | should | No limit on output tokens or turns per agent step; large extractions hit hard-coded limits. | `budget.resources.maxOutputTokens` and `maxTurns`. | open |
| G25 | minor | The model cannot see which step it serves; a gateway can only guess. | The runtime passes the step id as request metadata (informative). | open |

## 4. Kubernetes and runtime binding

| ID | Sev. | Gap | Proposal from the runtime | Status |
| --- | --- | --- | --- | --- |
| G07 | must | No execution object and no status shape; `kubectl get workflows` cannot show validity. | A run kind; standard conditions in `metav1.Condition` shape with printer columns. | AEP drafted: [WorkflowRun and status](../aep/0019-workflow-run-and-status.md), spec 3.11 and 10.8 |
| G09 | should | Unknown `spec` fields pass `kubectl apply --validate=strict` (the CRDs keep unknown fields); only `status` shows the error, and GitOps tools report "synced". | Ship the validator as an admission webhook image or a ValidatingAdmissionPolicy for common rules. | open; the `Valid` condition of G07 makes the error visible in `kubectl get` |
| G10 | should | Host-based network permissions cannot be enforced with NetworkPolicy. | Informative note: egress proxy or FQDN policies of the network plugin, otherwise a declared limitation. | AEP drafted: [AEP-0023](../aep/0023-step-isolation.md) |
| G26 | should | `metadata.namespace` and `secrets[].source: kubernetes` tie a manifest to one runtime. | Namespace is deployment data; `source` names an abstract store that the runtime resolves. | open |
| K | should | No mapping of AWP concepts to Kubernetes primitives; every Kubernetes runtime invents its own. | A mapping table in spec 3.10, see below. | open |

G09 is discussed further in the conversation with the project lead: instead of keeping unknown
fields in every object, the CustomResourceDefinitions could prune them as Kubernetes does, express
the conditional rules of the JSON Schema as CEL rules (`x-kubernetes-validations`), and keep
unknown fields only in extension values. [AEP-0021](../aep/0021-extension-model.md) proposes this
together with an extension model aligned with the Kubernetes Gateway API. Not decided.

**Proposed mapping (K).** Principle: AWP describes intent; Kubernetes is one way to enforce it.
Manifests contain no Kubernetes objects (no `secretKeyRef`, resource requests, NetworkPolicy,
node selectors); where AWP and Kubernetes share a concept, names and semantics are aligned (as
`concurrencyPolicy` already is).

| AWP | Kubernetes binding |
| --- | --- |
| `secrets[].source: kubernetes` | Secret in the manifest's namespace, never across namespaces |
| `environment` | namespace, or a label the runtime documents |
| `permissions.network` | NetworkPolicy where expressible; host names need an egress proxy or FQDN policies, otherwise a declared limitation |
| `permissions.filesystem` | volumes and `readOnlyRootFilesystem`; listed paths are the only writable mounts |
| `schedule` trigger | CronJob semantics; implemented with CronJob or the runtime's own scheduler |
| `status` | `metav1.Condition` (now spec 3.11) |
| audit events | the runtime's audit log; MAY also be Kubernetes Events, which expire and are no audit log |
| approvers | identities of people, not RBAC subjects; RBAC controls who writes manifests, not who approves |
| `agents[].ref`, `promptRef` | objects of the AWP group in the same namespace; version and digest are assertions |

## 5. Trust and data flow

| ID | Sev. | Gap | Proposal from the runtime | Status |
| --- | --- | --- | --- | --- |
| G11 | should | Untrusted web content becomes a step output and flows into the next agent's task (prompt injection channel); `classification` describes confidentiality, not origin. | Mark the origin, for example `outputs[].trust: external`. | open |

## 6. Minor

- Action identifiers with dots (`web.fetch`) are not valid tool names for model APIs; runtimes have
  to map them. A sentence in section 5.5.3 would do.
- `maxCostUsd` is a floating-point number; runtimes store costs as decimal strings.
- Durations with `d`, `w`, `y`: the runtime assumed 24 h, 7 d and 365 d; section 3.6 should say so.

## 7. From the operator

Reported later by the operator of the same runtime. Data point for G04 and G24: a run against six
real venue sites found 358 events; the rating step rated 37 as relevant and cost 0.27 USD (about
91,000 input tokens). Extracting about 250 events with a model hit the output token limit twice;
the collector only works because a command step now parses structured sources deterministically.

| ID | Sev. | Gap | Proposal from the runtime | Status |
| --- | --- | --- | --- | --- |
| G27 | should | `permissions.default` has no default; the runtime denies unlisted actions. | State the default (`deny`), or require `default` when tools or network are present. | open |
| G28 | should | Input type `artifact` is undefined (reference, digest, where the step finds it); the runtime rejects it. | Artifact reference (URI and digest) and placement, together with G01 and G12. | open |
| G29 | should | `execution.id` has no format or scope; the runtime used different values in expressions, `AWP_EXECUTION_ID` and audit events. | Opaque, globally unique, the same value everywhere. | open; spec 10.1 recommends `awp-exec-<ULID>`, the `WorkflowRun` draft adds `status.executionId` |
| G30 | should | Retry semantics: what an attempt is, how timeouts apply, how `retries` relates to `maxRetries`. | Define attempts; `maxRetries` caps retries at each level. | open; outputs of failed attempts are covered by AEP-0018 |
| G31 | should | What `maxSteps` counts is unclear; the runtime counts model calls and command attempts. | Rename (`maxModelCalls`, `maxAttempts`) or define the unit. | open |
| G32 | should | No defaults for step timeout (and runtimes differ on concurrency); the runtime uses 30 minutes. | Define defaults or require runtimes to state them. | open; `maxConcurrency` defaults to `1` in spec 5.6.3 |
| G33 | minor | Manual start with only schedule or event triggers is not stated. | Say so in 5.2. | open; spec 5.2 covers absent `triggers`, and the `WorkflowRun` draft requires a manual start to be allowed |
| G34 | should | No model request parameters; a real run hit the output token limit of 8192. Overlaps G24. | `agents[].model.parameters` with at least `maxOutputTokens`. | open |
| G35 | should | Unknown prices and cached tokens in cost computation. | Fail closed for unknown prices when `maxCostUsd` applies; define whether cached tokens count. | open; AEP-0013 covers budget metering in part |
| G36 | should | `permissions.secrets` semantics undefined; the runtime rejects it. | Allow list intersected over all permission objects, for every step type. | open |
| G37 | minor | Whether command steps need `shell.execute` and whether that is checked statically. | Command steps require `shell.execute`, checked at validation. | open |
| G38 | minor | `maxDuration` on an agent is ambiguous when the agent serves several steps; the runtime rejects it. | Only workflow and step level, or cumulative step time. | open |
| G39 | should | Runtime neutrality has only been tested on Kubernetes. The `WorkflowRun` draft defines conditions as `metav1.Condition` and names an admission webhook as the source of the actor. Related to G26. | Define conditions as plain JSON (`type`, `status`, `reason`, `message`, `lastTransitionTime`) with `metav1.Condition` as the Kubernetes mapping; keep "actor from an authenticated source" normative and the webhook as a non-normative example; mark Kubernetes-only text as informative. A run of the same workflow without a cluster is planned. | open |
| G40 | should | Command step `image`: what a runtime without containers does with it (ignoring it runs the command in an unreviewed environment), and whether digests are needed. Digests made Helm charts hard to maintain, and digests of single platforms break multi-architecture use. | A runtime that cannot run the image rejects the workflow; tags are allowed outside the security profile and resolved to the image index digest at start, pinned for the execution and recorded. | applied in the AEP-0020 draft (spec 5.6.2, 9.4, 10.1, 10.7) |
| G47 | should | `permissions.network` and deployment limits: a namespace network policy also restricts egress, and the spec says neither who enforces `allowHosts` nor what happens when the deployment allows less. The default `egress: allow` also conflicts with deny-by-default deployments. | The manifest states what the workflow needs, the deployment sets a ceiling, the intersection applies (like a pod security context under a cluster security policy). The runtime MUST enforce, MAY restrict further and MUST reject before execution if the ceiling is narrower or it cannot enforce for a step type. `egress: deny` as the default under the security profile. | AEP drafted: [AEP-0023](../aep/0023-step-isolation.md) |

## 8. Event triggers

Reported while the same runtime added event-driven workflows: a chat bridge publishes messages as
CloudEvents to an MQTT broker, an existing event router (one listener per transport, one filter
object per workflow) creates a run for every matching workflow, and a step answers in the
originating thread. Routing involves no model, so a message cannot redirect it by prompt. Two
findings from the router used: it subscribes to MQTT with QoS 0 and keeps event ids for
deduplication only in memory for a few minutes, so the runtime must deduplicate itself.

| ID | Sev. | Gap | Proposal from the runtime | Status |
| --- | --- | --- | --- | --- |
| G41 | must | An event trigger cannot pass event data to the execution; spec 5.2 has no event context, so the proof of concept maps event fields to inputs. | Apply AEP-0004 (`${{ event.* }}`, `dataSchema`, `classification`, event data as untrusted input) to `v1alpha3`, keeping D7. The run object carries the event as set by the router (G48); a test or replay run carries a supplied event (G57). | partly solved: D7 and AEP-0004 replace the input mapping; AEP-0004 not applied to the draft yet |
| G42 | should | `filter` semantics are undefined: which fields it matches, whether by equality, how entries combine. | Keys are CloudEvents attribute names or `data.<path>`, values match by equality, all entries must match. Richer conditions (CEL, expression filters) live in an implementation-specific trigger object attached with `targetRefs` (AEP-0021 B6) and may only narrow the manifest filter. | AEP drafted: [AEP-0024](../aep/0024-event-triggers.md) |
| G43 | should | No duplicate handling and no concurrency for event triggers; MQTT and webhook retries deliver events more than once. | Deduplicate by CloudEvents `source` and `id` within a window the runtime states; allow `concurrencyPolicy` and a rate limit on event triggers. | AEP drafted: [AEP-0024](../aep/0024-event-triggers.md); duplicates observed in the proof of concept (a run rejected as duplicate event), the runtime deduplicates by `source` and `id` |
| G44 | must | The actor of an event-triggered execution is unclear: the authenticated party is the bridge, not the person who wrote the message. | Record both: the authenticated source and an optional actor attested by it; policies may require an attested actor and name the sources allowed to attest. Answers never count as approvals (AEP-0017). | AEP drafted: [AEP-0024](../aep/0024-event-triggers.md); severity raised: approval rules on the initiator (spec 7.6 `initiatorCannotApprove`, `actorCannotApproveOwnAction`) do not bind a person who starts a run by message while the actor is `system`. Evidence: the bridge attests the author only through transport authorisation (broker access control), not end to end |
| G45 | minor | No reply path: an execution started by a message cannot refer to where the message came from. | Standardise correlation data in the event context (thread, reply target as a CloudEvents extension); delivery stays with steps. | AEP drafted: [AEP-0024](../aep/0024-event-triggers.md) |
| G46 | should | Conversation context: a reply in a thread (chat, ticket, mail) only sees the triggering message. The proof of concept lets the source adapter attach earlier thread messages (author, bot flag, time, text; capped, with a truncation flag) and the participants to the event data. | A standard shape for thread context inside `event.data` (AEP-0004), untrusted and classified like the rest, so workflows stay independent of the source. Participants are personal data and fall under the data policy. | AEP drafted: [AEP-0024](../aep/0024-event-triggers.md); limits in the proof of concept are set, not measured |

## 9. From the concept review

Found while writing a reference concept for operating agents and in three reviews of it against
the proof of concept and the draft at `b8a0ee8` (now `v1alpha3`, decision D20). The column "Home" names the AEP or entry where a
change would fit.

| ID | Sev. | Gap | Proposal from the runtime | Home | Status |
| --- | --- | --- | --- | --- | --- |
| G48 | must | Event runs created by an external router (an event router creating run objects) fit neither role of spec 10.8: client-created runs are manual, runtime-created runs record the trigger only in status, and the run spec has no trigger. | A trusted-ingress role: an authenticated identity the runtime accepts may create runs with trigger type `event` and an event payload; the runtime checks the trigger against the manifest, records the ingress identity and rejects event fields from other creators. | AEP-0019 open question 1 | open; the runtime now plans to create event runs itself from a generated trigger object, which needs no new role; the role stays relevant for external routers |
| G49 | should | `permissions.network.allowHosts` has no syntax: subdomain wildcards, ports, IP literals and CIDRs are undefined. | Define host matching (exact, `*.domain`), optional ports, and whether addresses or CIDRs are allowed. | [AEP-0023](../aep/0023-step-isolation.md) | AEP drafted; revised after review on 2026-11-23: `allowHosts` becomes `allowTo` with objects (`host` or `cidr`, `except`, `ports`) as in network policies, because a port appended to an IPv6 address is ambiguous |
| G50 | must | An allowed host can resolve to loopback, private, link-local (cloud metadata) or CGNAT addresses (SSRF, DNS rebinding); the proof of concept had this hole. | Under the security profile, deny such destinations after resolution unless listed explicitly as addresses. | [AEP-0023](../aep/0023-step-isolation.md) | AEP drafted; the proof of concept now checks the resolved address at connection time (covers rebinding and redirects by construction), without an explicit rebinding test. Second enforcement point: the egress proxy of every tenant and of a tool server deny private, loopback, link-local and CGNAT destinations after resolution, and the network policy of the proxy excludes them as well |
| G51 | should | No guidance on how `permissions.network` is enforced for command steps. | Informative: a per-workload egress proxy with an allowlist derived from `allowHosts`, plus a network policy that allows only that proxy, is conforming. A runtime that cannot enforce a network rule rejects the workflow. | [AEP-0023](../aep/0023-step-isolation.md), with G10 | AEP drafted |
| G52 | should | AEP-0021 B6 covers bindings but not runtime trigger objects (routing, expression filters, rate limits). | Trigger objects attach with `targetRefs` and `sectionName` (trigger index), may only narrow the manifest trigger, are generated from or validated against `spec.triggers`, and report `Accepted`. | AEP-0021 (extend B6) | open |
| G53 | should | Two workflows of one owner share state (a daily run writes, a chat run reads and writes). | State as a named resource referenced by several workflows with an access mode, rules for concurrent writers, and the strictest classification for every reader. | [AEP-0025](../aep/0025-state.md), with G03 | AEP drafted; scenario derived, no conflict observed |
| G54 | minor | Meaning of `triggers[].source`: the CloudEvents producer (URI) or an adapter name (AEP-0021 B4). | State which one. | [AEP-0024](../aep/0024-event-triggers.md); AEP-0021 B4 corrected | AEP drafted |
| G55 | should | A step that posts as its own bot account acts under an external identity; the manifest shows only a secret, and governance sees `shell.execute` (G06). | Declare the external identity a step acts as, so audit and policies can refer to it. | AEP-0012 (its open point on which identity calls a tool) | open |
| G56 | minor | Event routers can silently weaken delivery guarantees (one subscribes to MQTT with QoS 0). | Runtimes state the delivery guarantee per event source in the conformance statement. | [AEP-0024](../aep/0024-event-triggers.md) (conformance statement) | AEP drafted |
| G57 | should | Event-only workflows cannot be tested conformingly: AEP-0004 fails `event.*` outside event runs, and 10.8 makes client runs manual. | A client run with a supplied event, marked as test or replay (actor is the creator), validated against `dataSchema`. | AEP-0019 open question 1, AEP-0004 | open |
| G58 | should | State written by one execution is read as data by the next, so a message or web page can become a persistent instruction (memory poisoning, seen in the chat workflow). | Origin marking (G11) also for state; state is untrusted input by default. | [AEP-0025](../aep/0025-state.md); spec 12 now lists state as untrusted input | AEP drafted |
| G59 | should | AEP-0008 treats `contextTokens` and `maxOutputTokens` as informative; a model server rejected every request because the runtime asked for more output tokens than the model allows. | Catalog limits are binding: the runtime caps requested output tokens at `maxOutputTokens` and rejects a workflow whose settings cannot fit. A price of 0 (local models) counts as a known price (G35). | AEP-0008 (its target `v1alpha3` predates D20 and now means after the current draft), with G34 | open |
| G60 | minor | Agent steps need a model that supports tool calls; a small local model called tools without arguments, and the failure showed only at run time. | Optional capability flags in the catalog model entry (`toolUse`, `structuredOutput`); a runtime rejects an agent with tools on a model without tool support. | AEP-0008 | open; a coding agent engine (section 10) also needs context size, output limit and input types (image, document) from the catalog, otherwise it does not compact the context or rejects input |
| G61 | should | The spec does not say where model credentials live; a runtime may hand the provider key to the step, where any command or injected instruction can read it. | Under the security profile, model credentials MUST NOT be visible in the step environment; the runtime calls the provider itself or through a proxy that authenticates the step with a short-lived, execution-bound credential. | [AEP-0023](../aep/0023-step-isolation.md); not AEP-0008, whose non-goals exclude credentials | AEP drafted; feasibility shown (key only at the runtime, short-lived credential per attempt), latency and cost of the proxy not measured |

**Conflict in the draft (G44).** Spec 5.2 gives every `event` start the actor type `system`,
while G44 asks to record a person attested by the event source. Both cannot hold; 10.8 avoids
the question only because runtime-created runs record the trigger in status.

## 10. From interactive sessions and a coding agent engine

Reported after the same runtime was extended to a platform. People start interactive sessions
with a coding agent in a browser console (sign-in through OpenID Connect, tenants with ceilings).
The coding agent runs in an isolated pod without model or tool credentials. A model gateway and an
MCP gateway outside the pod hold the credentials, meter the budget and write the audit trail.
Egress goes through a proxy per tenant. The same coding agent also runs agent steps of workflows
as an engine. A security review that scans a deliberately vulnerable repository with a static
analysis server over MCP and fixes the findings ran end to end, interactively and as an
event-triggered workflow. "Shown" in the status column means that it ran on the test installation,
not only in unit or integration tests.

**What goes into AWP.** Not every finding becomes a rule. Into AWP goes what a reviewer of a
manifest must know to decide whether a workflow or agent is acceptable, and what must mean the same
on every runtime. How a platform achieves it safely (address checks, gateways, proxies) goes into
informative implementer guidance or the conformance statement. Concepts with one implementation
stay small, with open questions, until a second runtime has experience with them.

The common thread of this section is one question that AWP does not ask yet: **does something
live inside or outside the execution environment?** Credentials (G61, G69), approvals (G64) and
audit events (G76) are trustworthy only when they are outside it. Two sessions showed this in
practice. A command read the coding agent's local server password from `/proc` because both run
under the same user ID. A process in the sandbox then answered its own permission request. It
failed only after the decision moved to a separate container.

| ID | Sev. | Gap | Proposal from the runtime | Home | Status |
| --- | --- | --- | --- | --- | --- |
| G62 | must | Interactive execution. Spec 6 runs a standalone agent as a workflow with one step. A session has no task and no outputs: a person sends prompts for hours, the session pauses when idle, resumes, and ends when the person stops it. Its lifecycle, budget scope and audit events (created, idle, resumed, waiting for a person, finished) are undefined. | An execution form `Session` next to `WorkflowRun`, with lifecycle, budget scope and events. | new AEP: [AEP-0026](../aep/0026-interactive-execution.md) | shown; the runtime treats a whole session as one execution for permissions, budget and audit |
| G63 | must | Permissions are only `allow` or `deny`. In a session a person confirms single tool calls and switches between read-only, confirm-each-call and autonomous during the session. AWP says neither who may switch nor whether an author can forbid autonomy, and confirmations are neither approvals nor audited. | An effect `ask` for interactive execution. An autonomy ceiling in the manifest that the platform can only lower. Audit events for confirmed and refused calls and for mode changes. | AEP-0026 | partly shown: mode switching and audited confirmations ran; `confirm` per action and the author ceiling (`maxAutonomy`) are not built |
| G64 | must | Approval authority inside the execution environment. The engine and its commands share a user ID: a command read the engine's server password and could answer its own permission requests. A process in the sandbox sent a prompt with the autonomous mode and answered every question itself. | Under the `security` profile, confirmations and approvals are decided outside the execution environment, by an authenticated person, over a channel the environment cannot reach. Nothing that carries an approval (passwords, tokens, signed grants) is readable inside. | [AEP-0023](../aep/0023-step-isolation.md) | shown: the attack succeeded while the engine decided, and failed after the decision moved to a separate container with signed grants; the counter-test through the console asked once and ran after "allow once" |
| G65 | must | Engine of an agent. A coding agent brings its own tool loop, file editing and shell use. No field says which engine runs an agent, what it receives and produces, how permissions map to it, or whether its subagents inherit permissions and budget. The runtime uses an extension field. | `agents[].engine` (`type`, `runtimeProfile`, `repositories`, `push`). Allow or deny only when unattended. A refused call fails the step. Subagents inherit permissions and budget. Unknown engines are rejected. | new AEP: [AEP-0027](../aep/0027-agent-engine.md); until then `extensionRef` ([AEP-0021](../aep/0021-extension-model.md) B3) | shown: a workflow ran its review step with the engine, started by hand and by an event |
| G66 | should | Engine steps produce only a summary and a diff. A step that declares outputs such as `critical` and `high` is rejected, and its repositories are fixed, so an event cannot pass one. | The engine fills declared outputs through the completion tool of AEP-0018 with the schema of AEP-0003. `repositories` is expression-enabled with `inputs.*` and `event.*`. | AEP-0027 | shown (the rejection) |
| G67 | should | Agents that run untrusted code need stronger isolation than a container. The manifest cannot require it: the runtime class sits in the binding, invisible to reviewers. | A minimum `agents[].isolation` (`container`, `sandbox`, `vm`) that a runtime meets or rejects. The mechanism is platform configuration. | AEP-0023 | mapping implemented; no class above `container` deployed |
| G68 | should | Ceilings. AEP-0023 defines a network ceiling, but not whether ceilings reject or cap. The runtime rejects models, hosts and MCP servers outside its tenant ceiling and caps cost. Tenants also limit tool sources, autonomy and concurrent sessions. | A ceiling never adjusts a manifest: anything above it (model, tool source, destination, autonomy, isolation the platform cannot provide, budget) is rejected, and under a budget ceiling the manifest must declare the limit. Revised after review on 2026-11-23 (the first draft capped budgets). | AEP-0023 | partly shown: models, hosts and MCP servers outside the tenant ceiling reject; cost limits are still capped, unlike the revised proposal |
| G69 | should | MCP credentials. Spec 5.5.1 `auth.secretRef` hands the credential to the MCP client. When the client is a coding agent in a sandbox, the agent and every command can read it. | Under the `security` profile, tool server credentials stay outside the execution environment, like model credentials (G61). A gateway authenticates the execution with a short-lived ticket, and `auth` may be satisfied by the runtime. | AEP-0023 | shown: the static analysis server is reachable only through the gateway, with a session ticket and a step ticket |
| G70 | should | Resolution of MCP servers from runtime configuration (5.5.1). The order, partial declarations and substitution are undefined. | Resolve declaration first, then binding, then catalog. A declaration and the resolved server must not contradict each other. | [AEP-0007](../aep/0007-mcp-connection-catalog.md) | implemented, integration tests |
| G71 | should | `server.*` also allows tools that a server adds after the review, and unattended steps run them unseen. | An explicit tools list for unattended executions. Tool annotations are untrusted unless the platform pins the server. | AEP-0007 | shown: the catalog hides two tools of the server, and calls to them are refused |
| G72 | should | MCP prompts, resources and server requests (sampling, roots, elicitation) are not covered. An engine shows server prompts as commands without any rule of the manifest. | Allow lists for `prompts` and `resources`, default none. No relay of sampling or roots unless allowed; elicitation is declined. This answers AEP-0007 open question 3. | AEP-0007 | shown (one prompt and rule resources of the analysis server) |
| G73 | should | Tool sources are fixed per manifest, so a person cannot enable only some of them for one execution. The alternative is one reviewed manifest per combination. | A runtime MAY narrow the tool sources of an execution, never widen them. The narrowing is recorded in the audit. | spec 5.5, AEP-0026 | shown |
| G74 | should | `shell.execute` has no resource format (7.5.2), but a command line chains, substitutes and nests commands. | The resource is each simple command. Lines that cannot be split are denied. An allow list does not restrict what an allowed program runs (`make`, `npm test`). | [AEP-0002](../aep/0002-tool-argument-constraints.md) | shown: `echo` and `git --version` ran; `curl`, `echo a; id` and `echo $(id)` were refused |
| G75 | minor | There is no reusable prompt outside a workflow step. The runtime offers shared prompts to sessions as commands. | `Prompt` ([AEP-0005](../aep/0005-prompt-kind.md)) also serves as a task of an interactive execution. It is plain user input, grants nothing and may suggest a mode. | AEP-0005 | implemented |
| G76 | should | Audit events can come from the engine (inside), the user interface or the model gateway (outside). AWP does not say which source is trustworthy. | Events about model calls SHOULD come from the component that holds the credentials. Every event carries its origin. | [AEP-0009](../aep/0009-audit-payload-levels.md) | shown (gateway audit with a hash chain per conversation) |
| G77 | should | Data flow to tool sources. A scan tool receives source code as an argument. Nothing says which data may go to which source (in the cluster or external), and the tool server's own egress is outside `permissions.network`. | Allowed data classes per tool source, and logging of the passed content with its own retention. The source's own network limit is runtime guidance. | open (5.5, 7.2, AEP-0009) | shown: arguments in the audit, the server's egress only through its own proxy |
| G78 | should | Budgets during streaming. Providers report usage at the end of a stream. The runtime estimates and aborts, so a session can end slightly above `maxCostUsd`. | Budgets are hard limits that the last call may exceed. Estimates during a call are allowed. With G35. | [AEP-0013](../aep/0013-runtime-clarifications.md) | implemented, overshoot not measured |
| G79 | should | A person brings a secret when starting an execution (a personal token). The manifest can neither express nor restrict this. | `secretsPolicy` on agents and workflows. Secrets supplied at start fall under the same MUSTs as declared ones. With G05 and G36. | spec 7.9 | shown: a secret value reached the model only as a placeholder |
| G80 | minor | A standalone `Agent` has no agent id for the secret `scope`. | A scope value `self`, or `metadata.name` as the id. | spec 7.9 | implemented |
| G81 | must | Repository content as instructions. Repositories bring agent instruction files, skills, commands and tool manager configuration with environment variables, and an engine loads them by default. | Configuration from workspace content is off unless the manifest allows it explicitly, and it is untrusted input. | AEP-0027, spec 12 | implemented (disabled in the engine) |
| G82 | should | An agent has exactly one model, but sessions pick from alternatives that the binding and the tenant allow. | Model alternatives or a model policy on `Agent`, intersected with ceilings. | AEP-0026, spec 7.4 | implemented |
| G83 | should | A workspace has several repositories with clone credentials, and the credential must not reach the engine. Extends G12. | `workspace.repositories`. Git credentials stay outside the execution environment, like G61. | AEP-0027, with G12 | implemented; private repositories not shown |
| G84 | should | The agent asks a person questions during interactive work. Behaviour without a person is undefined. | AEP-0017 covers sessions. Without a person, questions are declined. Answers are no approvals. | [AEP-0017](../aep/0017-human-input.md) | implemented (audited answers) |
| G85 | should | The history of an interactive execution after it ends: its content, read access, retention and tamper evidence. | History is audit content with its own retention. | AEP-0009, AEP-0026 | in progress |
| G86 | should | The actor of a session started by an event. Extends G44 and G48. | The same attested actor as in G44. Define the creator and who may control the session. | [AEP-0024](../aep/0024-event-triggers.md) | concept |
| G87 | should | Several steps or agents share one workspace (plan, implement, review). | Workspaces with an access mode per step, under AEP-0025, and the trust boundary in spec 12. | [AEP-0025](../aep/0025-state.md) | concept |

Not numbered: messages between running agents of one runtime (concept only). Engines also need
context size, output limit and input types from the model catalog; this is evidence for G60.

**Which objects should become AWP kinds (extends K).** The platform needed nine custom resources.
For each one the question was whether it should be an AWP kind or stay with the runtime. Rule: an
object becomes an AWP kind if an author or reviewer governs it and it must mean the same on every
runtime. It stays implementation-specific if it says how a platform realises something, and then
attaches with `targetRefs` or `parametersRef` (AEP-0021 B5, B6).

| Object in the proof of concept | Proposal | Reason |
| --- | --- | --- |
| Session object | AWP kind `Session` (AEP-0026), sibling of `WorkflowRun` | An execution that people start, pause and stop. Its spec fields (agent, repositories, mode, tool source selection, model choice) are governed and portable. |
| Run object | AWP `WorkflowRun` (AEP-0019) | Built only because the draft was not applied yet. |
| Prompt library | AWP `Prompt` (AEP-0005), extended for sessions | Reviewed content, the same on every runtime. |
| MCP server catalog entry | split: catalog facts (tools, prompts, resources, allow lists) in `McpCatalog` (AEP-0007); endpoint and credentials in runtime configuration | The same split as `ModelCatalog` and provider configuration (AEP-0008, G59). |
| Model provider | split as in AEP-0008 | Prices and limits are facts. The endpoint and credentials are deployment data. |
| Agent and workflow bindings | implementation-specific, `targetRefs` (AEP-0021 B6) | Placement, images, secret mapping. AEP-0021 B6 should also allow `Agent` targets. |
| Tenant | implementation-specific | Tenancy, sign-in groups and quotas are platform matters. AWP defines what a ceiling may restrict and how a rejection is reported (G68), not the object that holds it. |
| Sandbox profile | implementation-specific, behind `agents[].isolation` (G67) | Like `StorageClass` or `RuntimeClass`: the manifest asks for a class, the platform maps it to a mechanism. |
| Gateways, proxies | not an object of AWP | Mechanisms. AWP states only the property they provide (outside the execution environment). |

## 11. From a comparison with kagent

Collected on 2026-11-27 by comparing the data model of [kagent](https://github.com/kagent-dev/kagent)
(a CNCF project, named as prior art under decision D21; API `api.kagent.dev/v1alpha3`) with the
`v1alpha4` draft and the open AEPs. kagent is a platform for conversational agents with long-lived
sessions; its resources are `Agent`, `AgentTemplate`, `Harness`, `ModelConfig`,
`ModelProviderConfig`, `RemoteMCPServer`, `EgressPolicy` and `SandboxTemplate`, while sessions and
schedules live in a database. Many of its cuts follow from that product and do not fit a reviewed,
digest-covered format (a harness reference inside the agent, endpoints and TLS settings in an
object that authors write, live updates of running sessions, "the last good revision keeps
running"). Several mechanisms carry over.

**One object per thing, referenced by name.** The common thread of G91, G92 and the model and MCP
proposals: AWP has list kinds (`ModelCatalog`) and references with a required exact version or
digest to objects the platform owns (`modelPolicy.catalog`, `mcpServers[].catalog.ref`,
`policies.include`). A price change, a new tool of a server or a stricter organisation policy then
needs a change in every workflow. Kubernetes keeps one object per thing (`StorageClass`,
`RuntimeClass`, `IngressClass`) and resolves references by name. Proposed rule, for a decision of
the project lead: every reference is `{name, version?, digest?}`; the name resolves in the scope;
`version` and `digest` are assertions; the runtime records what it resolved; pins are required by
the `security` profile or by policy, not by the format; objects the platform owns exist once per
thing and are attached with `targetRefs`. This revises the "split as in AEP-0008" rows of
section 10: the split between facts and deployment data stays, the shape changes.

| ID | Sev. | Gap | Proposal | Home | Status |
| --- | --- | --- | --- | --- | --- |
| G88 | should | Models the runtime calls on its own for an execution (fallback, summarisation of a long history, embeddings, routing, MCP sampling) are not covered by `modelPolicy`, `dataPolicy` or the budget. kagent selects summariser and embedding models in the harness, invisible to the author. | Every model invocation of the runtime for an execution falls under model policy, data policy and budget and appears in usage and the reproducibility record. | [AEP-0030](../aep/0030-model-kind.md) | proposal |
| G89 | should | A target system cannot authenticate the execution itself; every credential is a stored secret. Extends G55. | `auth.method: workloadIdentity` with `audiences`: a short-lived token issued by the runtime that names workflow, version, execution and actor (kagent `ActorJWT`). | [AEP-0023](../aep/0023-step-isolation.md) | proposal |
| G90 | minor | A schedule cannot be paused without changing the reviewed manifest. | `suspend` in the binding, like `CronJob.spec.suspend`; AWP reserves the `trigger.skipped` reason `suspended`. | [AEP-0021](../aep/0021-extension-model.md) | proposal |
| G91 | should | Workflow steps (5.6.6) reference the child by a SemVer range without a digest, while every other reference is exact. The reviewer of the parent does not see which child runs. | `workflow.digest`, an exact version assertion, the resolved child digest recorded at the parent step; pins required under `security`. | [AEP-0029](../aep/0029-references-by-name.md) | proposal |
| G92 | should | List kinds and required pins to platform objects force a change in every workflow when the platform changes one entry; `name` plus `version` reads like a selector, although an object store holds one object per name. | One object per thing (`Model`, `McpServer`), references by name with optional assertions, policies attached with `targetRefs`. Spec 3.10 states that the name resolves. | AEP-0029, [AEP-0030](../aep/0030-model-kind.md), [AEP-0031](../aep/0031-mcp-server-kind.md), spec 3.10 (editorial) | proposal |
| G93 | minor | Policy shorthands are booleans whose `true` adds no rule (8.1), and rule conditions are a map keyed by a fixed list of attribute paths (8.3), which extension attributes cannot join and which differs from the match expressions Kubernetes users know. | Enums such as `git.push: deny`, and conditions as a list of match expressions `{key, operator, values}`. Spec 8.1 is clarified meanwhile. | [AEP-0032](../aep/0032-policy-syntax.md) | proposal, next API version |
| G94 | minor | Durations allow `d`, `w` and `y` (3.6), which Go, Kubernetes and CEL do not parse. | The Go and Kubernetes duration format; long retention periods as day counts. | [AEP-0033](../aep/0033-durations.md) | proposal, next API version |
| G95 | should | The generated CustomResourceDefinitions declare no list types, so server-side apply treats lists such as `agents[]`, the steps, `secrets[]` and policy rules as atomic, and two field managers overwrite each other's entries. Closed objects keep unknown fields on purpose (3.10), so misplaced fields are only reported with strict field validation or an admission webhook. | `x-kubernetes-list-type: map` with `x-kubernetes-list-map-keys` (`id` or `name`) for lists of identified objects; later CEL rules for what a structural schema can express. | [issue #33](https://github.com/agenticworkflowprotocol/agenticworkflowprotocol.org/issues/33) (schema generator, AEP-0021 B8) | open |

## 12. Questions for the project lead

1. Do the three drafted AEPs (G01, G07, G08) join the `v1alpha3` scope table in the decision log,
   once they reach `Review`?
2. G03 state and G05 secret scopes are the remaining **must** entries without an AEP. Draft them
   next?
3. G02, G04, G06, G22: apply AEP-0001, AEP-0003, AEP-0012 and AEP-0014 to the `v1alpha3` draft as
   well, so that a runtime can test them?
4. K, G26 and G39: a normative Kubernetes mapping in spec 3.10, or an informative page on the website?
5. G09: should this repository publish the validator as a container image for admission webhooks?
6. G13 (`finally`) and G24 with G34 (token and turn limits, model parameters):
   `v1alpha3` or later? The real run above makes G24/G34 the most pressing of them.
7. G27 to G38 are mostly clarifications. Collect them in one AEP (like AEP-0013) or extend
   AEP-0013?
8. Decided 2026-11-22: event triggers get one AEP, [AEP-0024](../aep/0024-event-triggers.md)
   (G42 to G46, G54, G56). G41 is AEP-0004, G48 and G57 go into AEP-0019 (open question 1), G52
   into AEP-0021.
9. Decided 2026-11-22: network permissions and credentials get one AEP,
   [AEP-0023](../aep/0023-step-isolation.md) (G10, G47, G49 to G51, G61). Internal destinations
   are denied by default under the security profile, not banned: the manifest and the platform
   ceiling can allow them. State gets [AEP-0025](../aep/0025-state.md) (G03, G53, G58).
10. G62 to G87 (section 10): confirm the two new AEP numbers, AEP-0026 (interactive execution)
    and AEP-0027 (agent engine), and that G64, G67, G68 and G69 extend AEP-0023 rather than
    getting an AEP of their own.
11. Which objects become AWP kinds (section 10): `Session` as a new kind, `Prompt` and
    `McpCatalog` as already proposed, and tenants, sandbox profiles and bindings left to the
    runtime?
12. Section 11: record the rule "one object per thing, references by name, pins by profile or
    policy" as a decision, revisiting D10 (required catalog digest)? If yes, AEP-0030 replaces
    AEP-0008 and AEP-0031 replaces the kind `McpCatalog` of AEP-0007.
13. G91 changes the accepted AEP-0028 (range to exact version, plus `workflow.digest`): an erratum
    of the `v1alpha4` draft, or part of AEP-0029 for the next acceptance?

Questions 12 and 13 are answered by decision
[D25](decisions.md#d25-tool-steps-schemas-references-by-name-kind-model-policy-syntax-and-durations-start-v1alpha5): 12 yes
(AEP-0030 supersedes AEP-0008; AEP-0031 stays a Draft until AEP-0007 is applied), 13 part of
AEP-0029 in the new draft `v1alpha5`.

14. Sections 13 and 14: confirm the numbers AEP-0035 (approvals), AEP-0036 (`finally`, step status,
    alternatives), AEP-0037 (child executions) and AEP-0038 (fan-out and results). Each marks which of its parts are optional
    additions to `v1`, which change behaviour and wait for `v2alpha1`, and which "need a decision"
    because the text of `v1` is silent and the proposal picks one behaviour. Decide the latter:
    AEP-0035 part C item 3 and part E items 3 to 5, AEP-0037 initiator and typed inputs.
15. G96, G104 and G105 concern what a signature and a pin prove. They change requirements of the
    `security` profile. Clarify them in `v1` because no implementation exists yet, or only in
    `v2alpha1`?
16. G124: the reference checker reports as warnings what the text makes unusable but the schema
    accepts. Which of them become errors in `v2alpha1`?

## 13. From a review of the specification text

Collected on 2026-12-26 from four reviews of the specification with different questions (the AEPs
against each other, text against schema and checker, security, a runtime implementer reading the
text) and re-read against `v1`. No runtime was involved. Entries that an example workflow of
section 14 also met are marked there.

| ID | Sev. | Gap | Proposal | Home | Status |
| --- | --- | --- | --- | --- | --- |
| G96 | must | A signature names its own signer: `spec.signature.identity` is part of the manifest (9.2) and outside the digest (9.1), and no rule says where the set of trusted signers comes from. Whoever can replace a manifest replaces signature and identity with it. Nothing says when signatures are verified or whether referenced `Agent`, `Model`, `Policy` and child `Workflow` manifests are included, and a policy cannot require a signed manifest for an environment. | Trusted signer identities are runtime or platform configuration, never the manifest; `identity` is a hint that must match one of them. Verification happens at pinning (10.1) for every pinned manifest. Policy attributes `manifest.signed` and `manifest.signer`. | new AEP (supply chain), with AEP-0010 | open |
| G97 | must | An approval step accepts `when`, and a step skipped by condition satisfies `dependsOn` (5.6.3). A condition on a value a model wrote can remove a human gate, and policy conditions (8.3) know no input and no tool argument, so the gate cannot sit on the action. A dependent step cannot ask whether an approval was given. | Approval rules over `inputs.<name>` and `args.<path>`; an implicit output `decision` of approval steps; a validator warning when the `when` of an approval step reads a step output. | [AEP-0035](../aep/0035-approval-integrity.md) parts A, B, E | proposal; the warning is in the reference checker |
| G98 | should | Data classification is tracked from "the inputs and step outputs the step references" (7.2). What a tool returns has no class: a tool step that reads a customer record has the class of its arguments. A forgotten `classification` on an output is silently too low, an agent with tools receives results unclassified, and any step can declassify by declaration, which is recorded but cannot be restricted. | `classification` on MCP servers, HTTP APIs or their operations, meaning "results carry at least this class"; tool results count towards the class of the operation; a policy attribute for declassification so that it can be denied or need an approval. | AEP-0007 (has a class per tool for what it may receive), amendment to 7.2 | open |
| G99 | should | Residency and model approval can be checked against values the author writes: `model.region` (7.3) and `model.approval.status` (7.4) of an inline model. `requirements.modelRef` (7.4) closes this only where a workflow sets it. | Under `governance`, an inline declaration does not satisfy `requirements.*` or `residency`; these values come from a `Model` the platform owns (see G104). | `v2alpha1` (changes a requirement), or a platform policy that requires `modelRef` (G115) | open |
| G100 | should | Approval requirements combine by "union of approver constraints" (8.4), which can be read as merging the approver lists: two security reviewers then approve a release without a release manager. `approvers` is optional on approval steps and rules, separation of duties is opt-in and defined in `spec.approval` only, and a quorum per group cannot be written. `approval.rejected` is emitted for a rejection and for an invalid vote alike. | `approval.combine: perRequirement` (opt-in in `v1`, the default in `v2alpha1`); `approvers[].minApprovals`; `initiatorCannotApprove` for every request of an execution; a `final` flag on `approval.rejected`. | [AEP-0035](../aep/0035-approval-integrity.md) parts C, E | proposal |
| G101 | should | A child execution (5.6.6) has no defined environment, initiator or trigger; values passed to it are strings, lose their class at the boundary, and a child that is meant to run only as a child can be started directly. The `status` output can never be read as `failed`. | `workflow.environment`, a trigger type `workflow` with `from`, typed input values, `onChildFailure` as optional additions; the initiator of the chain and the class of passed values need a decision or `v2alpha1`. | [AEP-0037](../aep/0037-child-executions.md) | proposal |
| G102 | should | A `WorkflowRun` (10.8) created by a step of a running execution starts an execution outside the depth, cycle and budget rules of workflow steps, with the actor of whatever credential the step holds. A child started with `wait: false` outlives the parent's time limit and has no budget relation to it. | Creating a `WorkflowRun` from inside an execution is the action `workflow.start` and follows 5.6.6; a detached child has a budget the parent's step declares. | AEP-0019, AEP-0028 | open |
| G103 | should | The audit trail has holes at its edges: a start that is rejected (10.1) produces no event, a hash chain (10.5) can be cut at its end without detection, and there is no event for an allowed model invocation (7.4 refers to a `purpose` in "audit events" that no event of 10.4 carries). `approval.requested` carries neither message nor digest. | An event for a rejected start; a closing event with the count and the last hash, or periodic anchors; `model.invoked` with model reference, region, `purpose`, data class and digests of the referenced values; subject and message digests in approval events. | AEP-0009; [AEP-0035](../aep/0035-approval-integrity.md) part F for approvals | open; approvals proposed |
| G104 | must | "Objects owned by the platform" need no pin under `security` (3.13 rule 5), but who owns an object is not something the text lets a runtime establish: a `Model` or `Policy` resolves in the scope of the workflow, and whoever can write there can replace it without changing the digest of a pinned and signed workflow. | The exemption holds only for an object the authors of the referencing manifest cannot create or change; how the runtime shows that (a scope only the platform writes to, an admission rule, a platform signature) is stated in the conformance statement. Otherwise the reference needs a pin. | clarification of 3.13 rule 5; needs a decision whether it is compatible. [AEP-0031](../aep/0031-mcp-server-kind.md) states the condition for `McpServer`. | open |
| G105 | must | The manifest digest covers `apiVersion` (9.1). The CRDs serve `v1alpha3` to `v1` with `v1` as the storage version and no conversion: an object written as `v1alpha5` and read through the `v1` endpoint has another `apiVersion`, so its digest and signature no longer verify. Section 3.10 says a manifest read back from the store still verifies; 14.5 says a migrated manifest has to be signed again. | State in 3.10 that a digest is verified at the `apiVersion` the manifest was written and signed with, and how a runtime gets that version; or stop serving alpha versions from the same CRD. | AEP-0010, AEP-0021 B8 | open |
| G106 | should | Only `step.skipped` describes the life of a step. `WorkflowRun.status.steps` cannot be rebuilt from the event stream, and a consumer cannot tell a running step from one that never started; command, tool, input and approval steps have no start or end event of their own. | `step.started` and `step.completed` (with `status`, `reason`, `attempt`) under `audit`. | AEP-0019 | open |
| G107 | should | What happens to running, waiting and pending steps when an execution is cancelled or stopped by a limit is not defined (5.7 says "SHOULD cancel running steps"). | One table: per kind of step its status after a stop. | [AEP-0036](../aep/0036-steps-after-failure.md) rule 7 | proposal |
| G108 | should | Sandboxing, network and filesystem rules (7.5) are requirements without a profile. It is open whether a runner without isolation, for example a command-line tool on a developer machine, can claim `core`. | State per rule which profile requires enforcement; a runtime that cannot enforce a declared restriction rejects the manifest. | [AEP-0023](../aep/0023-step-isolation.md) | open |
| G109 | should | Budgets leave gaps: a limit on a step stops the whole execution (5.7) while a child's budget fails only the step (5.6.6); `Model.price.currency` is any ISO 4217 code but the only cost limit is `maxCostUsd`; waiting for a person counts against `maxDuration` (5.8.4), so a workflow with an 8 hour review needs a 10 hour budget for one minute of work, and 7.6 does not say the same for approvals. | A limit ends the unit it is declared on and the unit above decides; a conversion rule or a rejection for other currencies; a limit on active time, or waiting excluded. | AEP-0013; [AEP-0035](../aep/0035-approval-integrity.md) part E for approval waits | open |
| G110 | minor | `${{` cannot be written literally, and no rule says that substituted text is not scanned again. | Expressions are substituted in one pass, substituted text is never evaluated; an escape for the literal sequence. | AEP-0013 | open |
| G111 | minor | Smaller questions without a rule: a trigger type the runtime does not support; the cron dialect and daylight saving time; whether a waiting step counts against `maxConcurrency`; the actor type of tool and command steps (8.3 treats an undeterminable attribute as matching a `deny` rule); the resource (7.5.2) of `workflow.start` and of an HTTP operation; how `actionGroups` and `mcpServers` of a referenced `Agent` combine with those of the workflow; `missingInput` (5.6.7) and `missingOutput` (5.6.3) name the same situation. | Collect in AEP-0013. | AEP-0013, AEP-0016; the actor of a tool step in [AEP-0035](../aep/0035-approval-integrity.md) part E | open |

## 14. From four example workflows

Collected on 2026-12-26. Four workflows that an organisation would plausibly run were written
completely against `v1` (workflows, agents, models, policies and a run each), made valid under all
profiles with the reference checker, and then walked through step by step as a runtime would,
including the unhappy paths: a failed step, a rejected or expired approval, a cancellation, an
exhausted budget, a restart, a duplicate start, model output that is wrong. No runtime ran them;
every finding is a sentence that is missing from the text or two that disagree. The manifests are
in [`examples/use-cases/`](../examples/use-cases/README.md).

| Workflow | What it does |
| --- | --- |
| Incident remediation | An alert starts a read-only diagnosis; a person approves the concrete change; tool steps apply it, verify it and revert it; a post-mortem is written. |
| Staged release | Build, test and scan; an agent writes release notes and a risk level; rollout to three environments with a soak time and approvals by two groups in production; rollback when metrics degrade. |
| Support ticket triage | Classify a ticket, look up the customer, draft a reply, translate through a remote agent, human review above a refund threshold, send. Personal data stays in the EU, payment data reaches no model. |
| Fleet dependency updates | A weekly parent starts one child per repository that updates dependencies, runs the tests and opens a pull request, with a cost limit per repository and overall. |

**What `v1` solved.** The first drafts of these workflows were written against `v1alpha4`; the
largest findings of that round are gone. With tool steps (5.6.7) and HTTP APIs (5.5.5) no model
holds write access: every read and write is one reviewable action with validated arguments, and an
approver "sees exactly what will be sent". Output schemas (5.9) turn wrong model output into a
failed step instead of a value that flows on. Child workflows, agents, models and policies are
pinned and recorded (3.13).

**What three of four workflows met independently.** Nothing runs after a failure, a rejection, a
cancellation or a budget stop (G13); an approval step is bound to nothing and can be skipped by a
condition on model output (G97); requirements for approvals weaken each other when combined
(G100); a child execution has no defined environment or initiator (G101). These are the subjects
of AEPs 0035 to 0037. The fourth workflow could not be written at all in its natural form: a
parent cannot fan out over child workflows and cannot read what they produced (G125 to G127,
AEP-0038).

| ID | Sev. | Gap | Proposal | Home | Status |
| --- | --- | --- | --- | --- | --- |
| G13 | must (was should) | See section 3. The example workflows raise it: a rollback, a page to the on-call engineer and a post-mortem are the steps that matter when something failed, and they are skipped exactly then. Tool steps made it more frequent, because a failed check now fails cleanly instead of being swallowed by a shell command. Cancellation and a budget stop have no cleanup either. | `spec.finally` with a budget of its own; `steps.<id>.status` and `execution.status` in conditions. | [AEP-0036](../aep/0036-steps-after-failure.md) | proposal |
| G112 | should | Approvals cannot escalate: `onTimeout` is `reject` or `fail`. "The on-call engineer, and after ten minutes a second group" needs an input step as an acknowledgement in front of two conditional approval steps, and has no form at all for approvals that a policy rule or an environment requires. | `approval.escalation` with `after` and `approvers`; event `approval.escalated`. | [AEP-0035](../aep/0035-approval-integrity.md) part D | proposal |
| G113 | should | A person can answer or approve, not both. "Review the draft, change it, release it" is an input step whose answer is the reply: a decision without separation of duties, `minApprovals` or approval events. An input step has no initial value to edit; the reviewer copies the draft out of the message. Field access below `answer` is rejected in expressions and accepted in conditions, and an input step that declares `answer` again with a second schema validates. | An expression-enabled `input.initial`; an answer with `answerSchema` is an output with that schema for 3.9, 3.12 and 5.9; an approval that returns the edited value, or the stated pattern "input step, then an action approval on the tool step that sends it". | AEP-0017 | open |
| G114 | should | An approval step approves a message. That the next step uses the values the approver read holds only because the author wrote the same expression twice, and the audit trail cannot show what was approved. Context that is no argument of the action (release notes, a risk level) cannot be shown in an action approval: `message` of a policy rule is a plain string. In an environment with `approval-required`, an approved plan is asked for again per action. | `approval.subject` with recorded digests; `messageDigest`, `toolRequestId` and the sources of a requirement in `approval.requested`. | [AEP-0035](../aep/0035-approval-integrity.md) parts A, F and open question 6 | proposal |
| G115 | should | An organisation policy cannot carry what an organisation requires of a workflow: a rule has the effects `deny` and `requireApproval` over actions and model calls (8.2). It cannot demand a budget, an audit mode, separation of duties, `modelRef` or a signed manifest, and no rule is evaluated at the start of an execution, so who may set an input or start in an environment cannot be restricted. How a platform attaches a policy to a workflow or an environment is left open (8.1). | Rules evaluated at admission with attributes of the manifest (`budget.maxCostUsd`, `audit.payload`, `manifest.signed`), of the start (`inputs.<name>`, `actor.role`) and an effect `reject`; attachment by `targetRefs`. | [AEP-0021](../aep/0021-extension-model.md) B5; new AEP | open |
| G116 | should | No concurrency rule for manual, event and child starts, and none by key: `concurrencyPolicy` exists on schedule triggers only (5.2). "No second release of the same service" and "the same ticket event twice" are not expressible. Bursts cannot queue; `WorkflowRun.status.phase: pending` has no meaning. | `spec.concurrency` with `key` (an expression over inputs) and `policy` (`forbid`, `queue`, `replace`) for every kind of start; `pending` defined as queued. | [AEP-0024](../aep/0024-event-triggers.md) (its `rateLimit` drops, it does not queue), AEP-0016 open question 1 | open |
| G117 | should | A workflow cannot wait for time, and nothing says what a restart of the runtime does to running and waiting steps. A 30 minute soak is `sleep 1800` in a container; a lost container is a failed step. Related: issue #38 (waiting for an event). | `type: wait` with `duration`, run by the runtime without an execution environment; waiting steps (approval, input, wait, child) survive a restart, an interrupted attempt counts as a failed attempt. | new AEP with issue #38 | open |
| G118 | should | Per environment a workflow can set `autonomy` only (7.10). Permissions, network destinations, secrets, the base URL and credential of an HTTP API and the included policies are one set for all environments: the deploy token and the allowed hosts of production are available in dev. An event trigger cannot choose the environment, and the `high` risk treatment (7.7) is the same everywhere. Extends G21. | `environments.<name>` with `permissions` (restricting only), `policies.include` and overrides of `baseUrl` and `auth.secretRef` per HTTP API; `environment` on trigger entries. | new AEP | open |
| G119 | should | Execution content has no maximum retention. `audit.retention.days` is a minimum; nothing bounds how long step outputs, answers and `WorkflowRun.spec.inputs` are kept. With tool steps the raw record a tool returned is a step output held by the runtime. "Ticket text is deleted after 30 days" cannot be written. | A maximum retention in days for execution content (in `dataPolicy`, or per output), with "the runtime deletes, and rejects the manifest if it cannot". | AEP-0009 (covers audit content only) | open |
| G120 | should | Two branches cannot be joined: a step that reads an output of a step skipped by condition fails with `missingOutput` (5.6.3 item 9). Every optional step doubles the steps after it, each copy with a complementary condition. If no copy runs, the execution succeeds (item 7) and nobody notices. A workflow cannot state that it failed; authors add a container that runs `exit 1`. | `a \|\| b` in expressions; a note in 5.6.3 that a condition gates only its own step. For explicit failure: post-conditions, issue #36. | [AEP-0036](../aep/0036-steps-after-failure.md); issue #36 | proposal |
| G121 | should | Remote agent steps (5.4.4): whether the message is exactly the rendered task, how an A2A result becomes named outputs (`complete_step` cannot be offered to a remote agent), what `input-required` does, which A2A states fail the step and how cost counts are not defined. The region of a remote agent is runtime configuration, invisible to a reviewer, and `externalTransfer` is one switch for remote agents and customer mail. | 5.4.4: the message is the rendered task and nothing else; an output mapping and a state mapping; an optional `region`. | new AEP (`a2a` profile) | open |
| G122 | should | A timeout after a side effect: a `POST` that times out after the server accepted it fails the step, and a new execution sends again. An HTTP operation cannot send an idempotency header (5.5.5: no argument sets a header). `retries` is accepted on input, approval and workflow steps without a meaning. There is no `timeout` reason, and whether `tool.executed` is emitted without a response is not stated. | An `idempotencyKey` on an HTTP operation (header name and value, default execution id and step id); a `timeout` reason; `retries` defined or refused per step type. | issue #37 (extends G30) | open |
| G123 | minor | An output with a `schema` is parsed as JSON (5.6.4, 5.9), also when the schema is `type: string` and the value is plain text from a command, a tool or a remote agent: `cat digest > $AWP_OUTPUTS/digest` then fails with `handoffInvalid`. A tool step with one output receives the whole result, with several each takes a member: adding a second output changes what the first contains. | Text satisfies a schema of `type: string` without JSON quoting; an explicit `from` on outputs of tool steps. | AEP-0003, AEP-0012 open question 3 | open |
| G124 | minor | Found by writing manifests that validate and cannot run: an approval or `requireApproval` rule without approvers; a misspelt key in `requiredFor`; `dataPolicy` entries that name no input or output, and no step qualifier for output names; outputs on approval and input steps; a `when` that is no boolean or reads a field its schema excludes; a literal argument that `argsSchema` forbids; a default outside its own `enum`; `retries` above the agent's `maxRetries`; a workflow `version` that is no range (no range grammar is named). | Warnings in the reference checker, since a new error would turn valid `v1` manifests invalid; errors in `v2alpha1`. `step` on `dataPolicy.outputs[]`; a range grammar for 5.6.6. | reference checker; `v2alpha1` | warnings applied where the text is clear, see `schema/README.md` |
| G125 | must | A parent cannot fan out over child workflows: `forEach` is not allowed on workflow steps and tool steps (5.6.6 rule 10, 5.6.7 rule 7), and `forEach.*` is allowed in `task` and `env` only. "One child execution per repository, five at a time" becomes a command step that calls the runtime's own interface, which loses the action `workflow.start`, the parent link, the shared budget, cancellation and the recorded child. | `forEach` on `type: workflow` and `type: tool`; `forEach.*` in `workflow.inputs` and `args`. | [AEP-0038](../aep/0038-fan-out-and-results.md) | proposal |
| G126 | must | An execution has no readable result. Outputs of a child are not passed to the parent (5.6.6 rule 7), and `WorkflowRun.status` carries names and digests, never values (10.8). A child that found nothing to do and one that opened a pull request are both `succeeded`; the parent of the example finds the pull requests again on the Git host by label. | `spec.outputs` on a workflow (name, schema, class, taken from one step output), available on the workflow step and to an authorised client. | [AEP-0038](../aep/0038-fan-out-and-results.md); AEP-0028 open question 1 | proposal |
| G127 | should | A failed item stops an iteration (5.6.5 rule 5), and the list outputs exist only when all items succeeded (rule 6). "37 of 40 succeeded" cannot be represented: authors make every item run exit 0 and report its status as data, after which `retries` no longer apply to the real work. Exceeding `maxItems` has no reason code. | `forEach.onItemFailure: stop \| continue`; with `continue` a failed item contributes `null` and an implicit list output gives status and reason per item. | [AEP-0038](../aep/0038-fan-out-and-results.md) | proposal |
| G128 | should | Budgets across executions: only "cost and duration" of a child count against the parent (5.6.6 rule 5), not tokens, tool calls or steps; what status and reason the other running children get when the parent's budget stops one is not stated; a step budget on an iterating step limits the step as a whole (5.6.5 rule 7), so a limit per item needs a child workflow. | Every usage counter of a child counts against the parent; a child stopped for the parent's budget is `cancelled` with reason `parentBudgetExceeded`; `forEach.itemBudget`. | [AEP-0038](../aep/0038-fan-out-and-results.md) for the item budget; AEP-0013 | open |
| G129 | should | Two sentences disagree on when the child of a workflow step is resolved: "When an execution starts, the runtime resolves every reference" (3.13 rule 3, and the `workflow` object "follows the same rules") against "When the step runs, the runtime resolves `ref`" (5.6.6 rule 2); the pin list of 10.1 names agents, models and policies only. Whether a retried workflow step starts a second child is not stated. | Resolution when the step runs (the step is conditional); 3.13 rule 3 excludes workflow steps; a retry starts a new child and both are recorded. | clarification of 3.13 and 5.6.6 | open |
| G130 | minor | `schema` on an output of an iterating step: 5.6.5 makes the output a list with one entry per item, 5.9 does not mention iteration. The reference checker applies the schema to the list: it accepts a field access on the list and rejects the index. The aggregated list has no size limit. Values with a schema are capped at 256 KiB (5.9 rule 3), while 5.6.4 makes 256 KiB a minimum; a regenerated lock file cannot be handed from a model to a tool step (extends G28). | On an iterating step `schema` describes one entry; a size limit for the list; the limit of 5.9 as a minimum. | AEP-0022 open question (typed list outputs); AEP-0003 | open |
| G131 | minor | `permissions.tools.*.resources` cannot be used for an HTTP operation: the runtime "MUST document, per tool, how it derives the target resource" (7.5.2), but the operation is declared by the author. A non-2xx status is always a failure (5.5.5), so "already exists" after a retried `POST` cannot count as success. | `operations[].resource` naming a parameter; `successStatus` per operation. With G122. | AEP-0034 follow-up | open |
