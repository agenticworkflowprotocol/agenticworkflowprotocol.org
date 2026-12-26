# Decision log

| | |
| --- | --- |
| **Status** | Record of the project owner's decisions. D1 and D2 change how this repository works. All other decisions set the direction of AEPs that are still in `Draft` or `Review`; they do not accept any AEP and do not change `v1alpha1`, except D19, which accepts AEP-0022 and starts the `v1alpha2` draft, D20, which adds the `v1alpha3` draft and fixes the `v1alpha1` approval step schema, D22, which accepts AEPs 0015 to 0020 and makes `v1alpha3` the current draft, D23, which accepts AEPs 0001 and 0028 and adds the `v1alpha4` draft, D24, which makes `v1alpha4` the current draft, D25, which accepts AEPs 0003 (in part), 0012, 0029, 0030, 0032 and 0033 and adds the `v1alpha5` draft, and D26, which publishes `v1` as the stable API version with the content of `v1alpha5`. D21 refines D17. |
| **Decided** | 2026-10-10 (D1-D12, D16), 2026-11-18 (D17, D18), 2026-11-19 (D19, D20), 2026-11-22 (D21), 2026-11-25 (D22), 2026-11-27 (D23, D24) and 2026-12-26 (D25, D26, D27) by the project lead |
| **Related** | [AEP process](aep-process.md), [extension prefix list](registry/extension-prefixes.md), [GOVERNANCE.md](../GOVERNANCE.md) |

> Context. The decisions up to D25 were taken while AWP was alpha; since
> [D26](#d26-v1-is-the-stable-api-version) `v1` is the stable API version and changes only
> backwards-compatibly. During alpha the owner allowed the schema to change where implementation practice shows
> a gap, and fields that are missing to be added. This does not shortcut the AEP process: every
> change still goes through an AEP and is reviewed as described in D16. No implementation has
> special rights over AWP.
>
> Nothing in this log is a conformance claim or a compliance promise. AWP provides
> machine-readable governance primitives that can help organizations implement and enforce their
> own compliance requirements; compliance depends on the implementation, organizational controls
> and applicable regulatory requirements.

## Contents

1. [Decisions](#1-decisions)
2. [Resulting scope of `v1alpha2`](#2-resulting-scope-of-v1alpha2) (and of the later versions up to `v1`)
3. [Conflicts and how they are resolved](#3-conflicts-and-how-they-are-resolved)

## 1. Decisions

Each entry gives the question, the decision and its consequence. "Applied in" names the files
changed together with the decision. Numbers are never reused; D13-D15 and R1 were decisions about
a single implementation and were removed from this log by D17.

### D1. AEP process adopted

- **Question**: adopt `docs/aep-process.md` before the AEPs move beyond `Draft`? Numbering
  0001-0011 acceptable?
- **Decision**: adopt [docs/aep-process.md](aep-process.md) for AEPs so that changes stay
  traceable. The numbering 0001-0011 is kept.
- **Consequence**: the process is the change process for larger changes. Adopting it is itself a
  substantive change under [GOVERNANCE.md](../GOVERNANCE.md#decision-process) (see conflict C1).
  All eleven AEPs move from `Draft` to `Review`. None is `Accepted`: see D16.
- **Applied in**: `docs/aep-process.md`, `GOVERNANCE.md`, `aep/0000-template.md`, `aep/0001` to
  `aep/0011`.

### D2. JSON Schema is normative for structure

- **Question**: make the schema normative for structure?
- **Decision**: yes. For document structure (field names, types, required fields, closed objects,
  enumerations, patterns) the JSON Schema of an API version is normative. Whether a manifest is
  written as JSON or YAML does not matter: YAML is parsed into the JSON data model (spec 3.1) and
  that value is validated.
- **Consequence**: the specification text stays normative for semantics and runtime behaviour. A
  discrepancy between the two is a defect, fixed by an erratum in whichever artefact is wrong;
  until it is fixed, validators follow the schema for structure. Implementations derive their
  types from the schema, never the other way round; they should pin a copy of the schema and the
  conformance suite by commit and hash and check for drift in CI.
- **Applied in**: `schema/README.md`, `spec/v1alpha1/README.md` (section 2).

### D3. Required extensions are in scope for `v1alpha2`

- **Question**: should `v1alpha2` let a manifest declare which extensions a runtime must
  understand (AEP-0011)?
- **Decision**: yes.
- **Consequence**: implementations that need an extension which restricts behaviour should not
  present a manifest that carries it as portable until AEP-0011 is part of an API version they
  target; from then on they list such extensions in `metadata.requiredExtensions`. AEP-0011 is on
  the critical path, together with AEP-0010 (digest).
- **Applied in**: `aep/0011-required-extensions.md`.

### D4. No prefix wildcards in permissions

- **Question**: confirm "no in-segment wildcards; action groups and publish-time enumeration
  instead" (AEP-0002)?
- **Decision**: confirmed.
- **Consequence**: `jira.get_*` stays invalid. Families of tools are granted through action groups
  that are written out explicitly or enumerated at publish time from a reviewed tool list (with
  AEP-0007: the profiles of an MCP catalog). The open question about prefix wildcards is closed.
- **Applied in**: `aep/0002-tool-argument-constraints.md`.

### D5. `when` uses a restricted expression grammar, not CEL

- **Question**: base `when` on a small, restricted grammar rather than CEL or JSONPath? Bare
  expression or `${{ }}`?
- **Decision**: a restricted grammar defined in AEP-0001, not CEL.
- **Consequence**: the grammar of AEP-0001 section 3.10 is the starting point; roots are the AWP
  roots (`inputs`, `steps.<id>.outputs.<name>`, `event`, `execution.environment`). The field holds
  a bare expression without `${{ }}`.
- **Applied in**: `aep/0001-conditional-steps.md`.

### D6. Executions may succeed with condition skips

- **Question**: may an execution succeed when steps are skipped by a condition?
- **Decision**: yes.
- **Consequence**: success rule of AEP-0001 (every step `succeeded` or `skipped` with reason
  `condition`). A step skipped because a dependency failed still fails the execution.
- **Applied in**: `aep/0001-conditional-steps.md`.

### D7. Own `event` root

- **Question**: `${{ event.* }}` as a new root, or always map events to inputs?
- **Decision**: own root `${{ event.* }}` (AEP-0004).
- **Consequence**: the `Expression` pattern gains the `event` root; converters stop mapping events
  to a workflow input.
- **Applied in**: `aep/0004-event-references.md`.

### D8. `Prompt` and `Playbook` are in `v1alpha2`

- **Question**: `Prompt` and `Playbook` in `v1alpha2` or later; `v1alpha2` scope?
- **Decision**: both kinds are in `v1alpha2`. The scope is in [section 2](#2-resulting-scope-of-v1alpha2).
- **Consequence**: AEP-0005 and AEP-0006 target `v1alpha2`; the examples in AEP-0006 use
  `v1alpha2`. The version becomes later and larger (see [conflict C2](#c2-a-larger-v1alpha2-depends-on-more-reviews)).
- **Applied in**: `aep/0005-prompt-kind.md`, `aep/0006-playbook-kind.md`, `spec/README.md`.

### D9. MCP catalog in the `mcp` profile, aligned with the MCP specification

- **Question**: catalog as part of the `mcp` profile or a separate profile?
- **Decision**: part of the `mcp` profile, and it must follow the Model Context Protocol
  specification: use the MCP terms for tools, tool annotations, resources and authorization
  (OAuth 2.1), define tool definition digests, and align field names with the MCP specification.
  The public MCP specification is read as reference data only.
- **Consequence**: AEP-0007 targets `v1alpha2` and is written around MCP terms: catalog entries
  are keyed by the MCP tool `name`; the governance fields (access class, data clearance, well-known
  actions) are AWP fields next to a pinned copy of the MCP tool definition; MCP annotations such as
  `readOnlyHint` are recorded but never decide the access class; a `toolsDigest` pins the
  definitions; MCP resources get their own (read-only) catalog entries; `auth` on an MCP server
  follows the MCP authorization model. The MCP revision the field names were checked against is
  named in the AEP and must be re-checked by the reviewer (D16).
- **Applied in**: `aep/0007-mcp-connection-catalog.md`.

### D10. Model catalog prices in an own kind, referenced by digest

- **Question**: prices inside manifests or runtime-only?
- **Decision**: own kind `ModelCatalog`, referenced by digest.
- **Consequence**: the reference from `modelPolicy.catalog` carries a **required** `digest`, so a
  workflow names exactly which prices and approvals it was reviewed against. Target `v1alpha3`
  (see [conflict C3](#c3-d10-and-d11-decide-details-but-not-the-target-version)).
- **Applied in**: `aep/0008-model-provider-catalog.md`.

### D11. `contentRetention` is mandatory, with a documented default

- **Question**: retention for audit content?
- **Decision**: `contentRetention` becomes a mandatory field with a documented default value when
  content capture is used.
- **Consequence**: when `audit.payload` is not `metadata`, `contentRetention` MUST be present in
  the manifest. The specification documents `7d` as the default value: authoring tools,
  converters and exporters MUST write `contentRetention: 7d` explicitly when the author did not
  choose a value, and MUST show it to the author. A runtime never applies an implicit retention
  (see [conflict C4](#c4-mandatory-field-with-a-default-value)). Target `v1alpha3`.
- **Applied in**: `aep/0009-audit-payload-levels.md`.

### D12. Neutral list of extension prefixes

- **Question**: where do implementations record the prefixes of their extension fields?
- **Decision**: a neutral, informative list of extension prefixes, open to every implementation,
  hosted in this repository.
- **Consequence**: page [docs/registry/extension-prefixes.md](registry/extension-prefixes.md) with
  listing rules. Implementations document their fields in their own repositories.
- **Applied in**: `docs/registry/extension-prefixes.md`.

### D16. External reviewer before `Accepted`

- **Question**: seek an external reviewer before an AEP becomes `Accepted`?
- **Decision**: yes. The shepherd or reviewer must not be the author; the process lists who or
  which role is needed; no people are invented.
- **Consequence**: [aep-process section 5.1](aep-process.md#51-review-before-acceptance). An AEP
  cannot be accepted by its author or by the project lead alone, also not during alpha. Each AEP
  lists the reviewer roles it needs in its header. Until reviews exist, every AEP stays in
  `Review`.
- **Exceptions**: D19 (AEP-0022), D22 (AEPs 0015 to 0020), D23 (AEPs 0001 and 0028) and D25
  (AEPs 0003 in part, 0012, 0029, 0030, 0032 and 0033), each limited to the AEPs it names. D26
  publishes `v1` without the review of the AEPs applied by D25 having happened.
- **Applied in**: `docs/aep-process.md`, `aep/0000-template.md`, `aep/0001` to `aep/0011`.

### D17. The repository is implementation-neutral

- **Question**: should the repository keep documents about a single implementation (alignment
  matrices, its extension namespace, its migration plan, its implementation page)?
- **Decision**: no. AWP is a specification that runtimes use, not the other way round. The
  repository names no implementation except in the implementations list, which only shows projects
  that have published a conformance statement. The project contact is
  info@agenticworkflowprotocol.org.
- **Consequence**: `docs/alignment/`, `docs/mapping-agents-md.md` and the single implementation
  page were removed; the AEPs describe prior art without naming products; decisions about one
  implementation (D13-D15, R1) were removed from this log. The extension prefix list starts empty.
- **Applied in**: this log, `README.md`, `GOVERNANCE.md`, `SECURITY.md`, `CODE_OF_CONDUCT.md`,
  `docs/aep-process.md`, `docs/site-plan.md`, `docs/registry/extension-prefixes.md`,
  `aep/0001` to `aep/0011`, `site/`.
- **Refined by**: D21 (open specifications and vendor-neutral foundation projects may be named as
  prior art).

### D18. Implementation experience goes into AEPs and implementer guidance

- **Question**: how is feedback from runtimes that are built against `v1alpha1` recorded?
- **Decision**: as AEPs for gaps in the specification and as informative implementer guidance on
  the website, both without naming the runtime.
- **Consequence**: new AEPs in `Draft`: AEP-0012 (tool steps), AEP-0013 (runtime clarifications:
  budget metering, value rendering, rejected approvals, the event minimum of `core`) and AEP-0014
  (input examples and object schemas). New informative page on execution placement (executors) and a section with
  implementation notes in "Build your own AWP runtime". Whether the three AEPs join the `v1alpha2`
  scope is decided by an amendment of section 2 once they reach `Review`.
- **Applied in**: `aep/0012` to `aep/0014`, `site/src/content/docs/implementations/`.

### D19. Step iteration goes into `v1alpha2` directly

- **Question**: wait with step iteration until `v1alpha2` is cut with all AEPs of its scope, or
  start `v1alpha2` now with it?
- **Decision**: the project lead accepts AEP-0022 (step iteration, `forEach`) and publishes
  `v1alpha2` now as a **draft**: `v1alpha1` plus AEP-0022. This is an exception to D16 for this
  AEP only: it is accepted without the external review. Reviews are still invited; their findings
  are handled as errata of the draft.
- **Consequence**: `spec/v1alpha2/`, `schema/awp.v1alpha2.json` and conformance cases for
  `forEach` exist; the reference checker selects the schema by `apiVersion`. `v1alpha1` is
  unchanged. The other AEPs of section 2 join the `v1alpha2` draft when they are accepted;
  `v1alpha2` stays a draft (aep-process 6.2) until then.
- **Applied in**: `aep/0022-step-iteration.md`, `spec/v1alpha2/`, `schema/awp.v1alpha2.json`,
  `schema/README.md`, `conformance/`, `spec/README.md`, `docs/aep-process.md`, `site/`.

### D20. The Kubernetes resource model draft becomes `v1alpha3`

- **Question**: pull request #16 proposed a `v1alpha2` draft aligned with the Kubernetes resource
  model (AEPs 0015 to 0021). At the same time `v1alpha2` already existed as the draft with step
  iteration (D19). Which draft is `v1alpha2`, and is the 5-day discussion period of GOVERNANCE.md
  waited for?
- **Decision**: `v1alpha2` stays the draft of D19 (`v1alpha1` plus step iteration). The draft of
  pull request #16 becomes `v1alpha3` and starts from `v1alpha2`, so it has step iteration too
  (section 5.6.5, because 5.6.4 is step outputs there). The pull request is merged now: the owner
  waives the 5-day discussion period for it (alpha waiver of GOVERNANCE.md). AEPs 0015 to 0021 keep
  their numbers and stay `Draft`; the step iteration AEP moves from 0015 to 0022, because the
  numbers of the pull request were public first. The `v1alpha1` approval step fix of the pull
  request (approval steps accept no `requiredFor` and no `separationOfDuties`, spec 5.6.1) is an
  erratum and also applies to `v1alpha2`.
- **Consequence**: three API versions: `v1alpha1`, `v1alpha2` (draft) and `v1alpha3` (draft built
  from Draft AEPs, nothing in it is accepted except step iteration). Each has its own conformance
  suite (`conformance/`, `conformance/v1alpha2/`, `conformance/v1alpha3/`); `awp-check.mjs migrate`
  converts `v1alpha1` and `v1alpha2` manifests to `v1alpha3`. The review of AEPs 0015 to 0021
  (D16) and the questions of the review guide stay open; the discussion continues in issues. The
  side-by-side page of the pull request still says `v1alpha2` for what is now `v1alpha3`.
- **Applied in**: this log, `spec/v1alpha3/`, `schema/awp.v1alpha3.json`, `schema/crd/`,
  `schema/awp.v1alpha2.json`, `spec/v1alpha2/` (5.2 note, example), `conformance/`,
  `aep/0015` to `aep/0022`, `docs/v1alpha3-review-guide.md`, `spec/README.md`, `README.md`, `site/`.

### D21. Open specifications and foundation projects may be named as prior art

- **Question**: D17 says the AEPs describe prior art without naming products. May the
  specification and the AEPs name related open specifications and open-source projects that AWP
  takes ideas from, such as the Open Workflow Specification or a Kubernetes SIG project?
- **Decision**: yes, as sources of ideas and inspiration, not as dependencies. The repository may
  name open specifications and standards (as it already names MCP, A2A, CloudEvents and the
  Gateway API) and vendor-neutral open-source projects hosted by a foundation or a Kubernetes SIG,
  where AWP borrows a concept or wording. It still names no runtime, product or vendor offering
  outside the implementations list (D17). A named project creates no normative reference: AWP
  stays complete without it, and conformance never requires it.
- **Consequence**: spec `v1alpha3` section 1.2 and the README get a related-work paragraph naming
  the Open Workflow Specification (control flow of workflows) and agent-sandbox (isolated
  execution of agent code on Kubernetes). AEPs name such projects in their prior-art text where
  they borrow from them: AEP-0022 (iteration), and the drafts for event triggers and step
  isolation.
- **Applied in**: this log, `spec/v1alpha3/README.md`, `README.md`, `aep/0022-step-iteration.md`.

### D22. `v1alpha3` becomes the current draft

- **Question**: since D20, `v1alpha3` contains AEPs 0015 to 0020 as written text, schema and
  conformance cases, a Kubernetes runtime proof of concept was built against it, and the
  validator and the editor support it. At the same time `v1alpha2` is called the current draft
  and AEPs 0015 to 0020 are `Draft`. Which version do authors, tools and new AEPs target?
- **Decision**: the project lead accepts AEPs 0015 to 0020 in the form written into the
  `v1alpha3` draft, and `v1alpha3` becomes the current draft. As in D19, this is an exception to
  D16 for these AEPs only: they are accepted without the external review. Reviews are still
  invited; their findings are handled as errata of the draft or as new AEPs. The exception deviates
  from aep-process 5.1 rule 1 and the matching sentence of GOVERNANCE.md; both now name D19 and D22
  as the only recorded exceptions, so the rule stands for every other AEP. The project lead is the
  shepherd of the six AEPs, as for AEP-0022. The owner waives the 5-day discussion period for this
  change (alpha waiver of GOVERNANCE.md). `v1alpha3` stays an alpha draft (aep-process 6.2). The
  open questions of the review guide are answered as follows:
  1. AEPs 0015 to 0020 are in the `v1alpha3` scope.
  2. The `extensions` objects of AEP-0015 stay. AEP-0021 (extension model) is not applied and
     stays `Draft`; deciding it is a new decision.
  3. Spec 3.10 stays as written: the Kubernetes binding is normative for runtimes that store
     manifests in Kubernetes, and AWP does not require Kubernetes.
  4. The questions of the runtime feedback stay open.
- **Consequence**: `v1alpha1` and `v1alpha2` stay supported drafts and are not changed, except
  errata; `awp-check.mjs migrate` converts both to `v1alpha3`. AEPs that targeted `v1alpha2` and
  are not accepted (0001 to 0007, 0010 to 0014) now target `v1alpha3` (section 2), so that
  accepted changes go into one version. The Draft AEPs 0021 and 0023 to 0027 keep their target
  `v1alpha3` and join it when accepted. The website, the CLI output formats (`docs/cli.md`), the README, the
  reference validator and the editor use `v1alpha3` as the default.
- **Applied in**: this log, `aep/0001` to `aep/0007`, `aep/0010` to `aep/0020`, `spec/README.md`,
  `spec/v1alpha2/README.md` and `spec/v1alpha3/README.md` (status notes), `docs/aep-process.md`
  (5.1 rule 1, 6.2), `GOVERNANCE.md`, `SECURITY.md` (supported versions),
  `docs/v1alpha3-review-guide.md`, `docs/runtime-feedback.md`, `conformance/` (migrated examples and
  valid cases of older versions are tested), `README.md`, `AGENTS.md`, `site/`; in the tool
  repositories `awp-validator` and `awp-editor`.

### D23. Conditional steps and workflow steps start `v1alpha4`

- **Question**: a common pattern is *analyse, then act*: a risk analysis decides whether a fix
  workflow runs. `v1alpha3` has neither step conditions nor a way to start another workflow from a
  step. AEP-0001 (conditional steps) is in `Review` without a reviewer since 2026-10-10. Add both to
  the current draft `v1alpha3`, or start a new version?
- **Decision**: the project lead accepts AEP-0001 and the new AEP-0028 (workflow steps) in the form
  written into a new draft, `v1alpha4`: `v1alpha3` plus exactly these two additions. As in D19 and
  D22, this is an exception to D16 for these AEPs only: they are accepted without the external
  review. Reviews are still invited; their findings are handled as errata of the draft or as new
  AEPs. The exception deviates from aep-process 5.1 rule 1 and the matching sentence of
  GOVERNANCE.md; both now name D19, D22 and D23 as the only recorded exceptions, so the rule stands
  for every other AEP. The project lead is the shepherd of both AEPs. The owner waives the 5-day
  discussion period for this change (alpha waiver of GOVERNANCE.md). AEP-0001 is adapted to
  `v1alpha4`: its section is 3.12 (3.10 and 3.11 are taken), it has no `event` root (AEP-0004 is not
  accepted), and step outputs, which are text since `v1alpha3`, are read as JSON in conditions.
- **Consequence**: `v1alpha3` stays the current draft (D22) and keeps its scope (section 2);
  `v1alpha4` is the next draft, added next to it as `v1alpha3` was added next to `v1alpha2` (D20).
  `v1alpha1` to `v1alpha3` are not changed; `awp-check.mjs migrate` converts all three to
  `v1alpha4` (from `v1alpha3` only `apiVersion` changes). The CRDs serve `v1alpha3` and `v1alpha4`,
  with `v1alpha3` as the storage version. The README, the Quickstart and the defaults of the tools
  stay at `v1alpha3`; the website lists `v1alpha4` as the next draft. Making `v1alpha4` the current
  draft is a new decision. Superseded in part by [D24](#d24-v1alpha4-becomes-the-current-draft):
  since then `v1alpha4` is the current draft and the default.
- **Applied in**: this log, `aep/0001-conditional-steps.md`, `aep/0028-workflow-steps.md`,
  `aep/0006-playbook-kind.md` (alternatives), `spec/v1alpha4/`, `schema/awp.v1alpha4.json`,
  `schema/crd/`, `schema/README.md`, `conformance/` (`v1alpha4/`, `conditions.mjs`, `migrate`),
  `spec/README.md`, `docs/aep-process.md` (5.1 rule 1, 6.2), `GOVERNANCE.md`, `site/`.

### D24. `v1alpha4` becomes the current draft

- **Question**: since D23, `v1alpha4` (`v1alpha3` plus conditional steps and workflow steps)
  exists as text, schema, CRD and conformance suite, and the validator and the editor support it,
  while `v1alpha3` is still the current draft and the default. New manifests that need the
  *analyse, then act* pattern have to opt in to the next draft. Which version do authors, tools and
  new AEPs target?
- **Decision**: `v1alpha4` becomes the current draft. AEP-0001 and AEP-0028 are already accepted
  by D23; this decision accepts no further AEP and needs no exception to D16 beyond the one D23
  recorded. The owner waives the 5-day discussion period for this change (alpha waiver of
  GOVERNANCE.md). `v1alpha4` stays an alpha draft (aep-process 6.2).
- **Consequence**: `v1alpha1`, `v1alpha2` and `v1alpha3` stay supported drafts and are not
  changed, except errata; `awp-check.mjs migrate` converts all three to `v1alpha4` (from
  `v1alpha3` only `apiVersion` changes). AEPs that targeted `v1alpha3` and are not accepted
  (0002 to 0014) now target `v1alpha4` (section 2), so that accepted changes go into one version.
  The Draft AEPs 0021 and 0023 to 0027 now also target `v1alpha4` and join it when accepted. The
  CRDs keep `v1alpha3` as the storage version; changing it is a separate change of
  `schema/crd/`. The website, the CLI output formats (`docs/cli.md`), the README, the reference
  validator and the editor use `v1alpha4` as the default.
- **Applied in**: this log, `aep/0002` to `aep/0014`, `aep/0021`, `aep/0023` to `aep/0027`,
  `spec/README.md`, `spec/v1alpha3/README.md` and `spec/v1alpha4/README.md` (status notes),
  `SECURITY.md` (supported versions), `docs/cli.md`, `docs/site-plan.md`, `README.md`,
  `site/`; in the tool repositories `awp-validator` and `awp-editor`.

### D25. Tool steps, schemas, references by name, kind `Model`, policy syntax and durations start `v1alpha5`

- **Question**: pull request #35 (runtime feedback G88 to G95) asks two questions of the project
  lead (runtime feedback section 12, questions 12 and 13) and proposes AEPs 0029 to 0033. The owner
  also asks for workflows in which a model never reaches a system itself: single tool calls as
  steps of their own, without a model, with JSON Schemas for what the steps hand over. AEP-0012
  (tool steps) and AEP-0003 (typed handoffs) describe that and are not applied. Add all of this to
  the current draft `v1alpha4`, or start a new version?
- **Decision** (owner instruction of 2026-12-26, carried out by the lead agent): pull request #35
  is merged. The project lead accepts AEPs 0012, 0029, 0030, 0032 and 0033 and the part of AEP-0003
  named below, in the form written into a new draft, `v1alpha5`. As in D19, D22 and D23, this is an
  exception to D16 for these AEPs only: they are accepted without the external review; reviews are
  still invited and handled as errata of the draft or as new AEPs. The owner waives the 5-day
  discussion period (alpha waiver of GOVERNANCE.md).
  - **Question 12: yes.** The rule "one object per thing, references by name, pins by profile or
    policy" is recorded: references resolve by name within the scope; `version` and `digest` are
    optional assertions that the runtime verifies; the runtime records what it resolved for every
    execution; under the `security` profile, references to behaviour that authors write (`Agent`,
    prompt, child `Workflow`) carry a version or a digest; objects owned by the platform are one
    object per thing and are not collected in list kinds. This revisits D10: prices stay in an own
    kind, but as one `Model` object per model, referenced by name with an optional digest.
    AEP-0030 supersedes AEP-0008.
  - **Question 13: part of AEP-0029, not an erratum.** `v1alpha4` keeps the accepted text of
    AEP-0028; in `v1alpha5` the `version` of a workflow step is an assertion and `workflow.digest`
    exists.
  - **AEP-0031 (kind `McpServer`) stays a Draft.** It is the accepted direction (one object per MCP
    server, referenced by name), but it builds on the catalog fields of AEP-0007, which no draft
    contains. It is applied together with AEP-0007 or after it. The amendments of pull request #35
    to AEPs 0003 (typing), 0021 and 0023 stay proposals where their base AEP is not applied; the
    typing rules of AEP-0003 are applied with it.
  - **Choices where the draft needed one** (each open to errata): AEP-0012: a tool step names no
    agent (its open question 1); it is governed by the workflow's permissions, and a tool step that
    declares one output receives the whole result. AEP-0003: `outputs[].schema`, `onInvalid`,
    `spec.schemas`, the typing rules and `handoff.invalid` are applied; the arguments of a tool
    step get `argsSchema`; the step field `input` with `from` and `schema` is **not** applied,
    because `input` is the payload of input steps since `v1alpha3` (a new name needs an amendment
    of the AEP); the semantic codes are `handoff.schema-*`, because `schema.*` names diagnostics of
    the structural schema. AEP-0029: one reason `referenceNotFound`, workflow steps keep
    `workflowNotFound`; ranges stay allowed in `workflow.version` as assertions; entries of
    `policies.include` need no pin under `security`; `promptRef` follows the rules with opaque
    `name` and `version` until prompts are a kind. AEP-0030: `Model` is namespaced; the entry point
    of the kind in the JSON Schema is `$defs/ModelManifest`, `$defs/Model` stays the model object;
    unknown parameters are rejected by the closed schema and extension parameters live in
    `parameters.extensions`; `requirements.modelRef` is checked statically (`model.ref-required`).
    AEP-0032: AWP operator spelling (`in`, `notIn`); no `none` value; five shorthands; extension
    attributes use the `x-` prefix of section 3.3; the value sets of `risk.level`,
    `data.classification` and `actor.type` are checked (`policy.value-invalid`). AEP-0033:
    omitting `retention.days` means no requested minimum.
- **Consequence**: `v1alpha4` stays the current draft (D24); `v1alpha5` is the next draft, added
  next to it. `v1alpha1` to `v1alpha4` are not changed. `awp-check.mjs migrate` converts all four
  to `v1alpha5` (`--to v1alpha4` keeps the former target); the conversion of the policy syntax, the
  durations and the retention is mechanical, pins for the `security` profile are reported as notes.
  The CRDs serve `v1alpha3` (storage), `v1alpha4` and `v1alpha5`; the CRD `models` serves
  `v1alpha5` only. The validator and the editor support `v1alpha5` in the same change. Superseded
  in part by [D26](#d26-v1-is-the-stable-api-version): since then `v1` is the current version, the
  default target of `migrate` and the storage version of the CRDs.
- **Applied in**: this log, `aep/0003`, `aep/0008`, `aep/0012`, `aep/0029` to `aep/0033`,
  `spec/v1alpha5/`, `schema/awp.v1alpha5.json`, `schema/crd/`, `schema/README.md`, `conformance/`
  (`v1alpha5/`, `handoff-schemas.mjs`, `models.mjs`, `policy-syntax.mjs`, `references.mjs`,
  `migrate-v1alpha5.mjs`), `spec/README.md`, `docs/aep-process.md` (5.1 rule 1),
  `docs/runtime-feedback.md`, `GOVERNANCE.md`, `site/`.

### D26. `v1` is the stable API version

- **Question**: since D25, `v1alpha5` exists as text, schema, CRD and conformance suite, and
  `v1alpha4` is the current draft. Tools and integrations (the validator, the editor, third-party
  integrations) need a fixed `apiVersion` to build on, and an alpha label keeps them from doing
  so: an alpha version may be replaced by an incompatible one at any time (aep-process 6.1).
  Continue the alpha line, start a beta, or publish a stable version?
- **Decision**: on 2026-12-26 the project lead decided to publish `v1` with the content of
  `v1alpha5` and to make it the current version. Only `apiVersion` differs
  (`awp.agenticworkflowprotocol.org/v1`). This is an exception to the promotion criteria of
  [aep-process section 6.1](aep-process.md#61-api-versions), rules 3 and 4. None of the following
  has happened:
  - a beta phase (`v1beta1`);
  - six months without an incompatible change (`v1alpha5` changed the policy syntax and the
    durations incompatibly on the same day);
  - two independent implementations with published conformance statements, for any profile;
  - a runtime conformance test suite for every profile (the suite tests validators and manifest
    rules only);
  - the external review of the AEPs applied by D25 (the exception to D16 recorded there);
  - a Final Comment Period on the promotion.

  The reason the lead gives is the one in the question: a fixed `apiVersion` for tools and
  integrations. The lead accepts that the format is fixed before it has been implemented and
  reviewed by a second party. The 5-day public discussion period of GOVERNANCE.md did not take
  place either: the decision was taken like D23 to D25, which used the alpha waiver, although
  `v1` ends the phase that waiver is written for. The exception is limited to this promotion;
  rules 3 and 4 stand for every later promotion (for example of a `v2` line).
- **Consequence**:
  - From now on `v1` changes only backwards-compatibly (aep-process 6.1 rules 1, 2 and 6): new
    optional fields, new enumeration values that older runtimes reject (fail closed),
    clarifications; a deprecated field stays valid. An incompatible change needs `v2alpha1`.
  - Review findings on `v1`, including those of the outstanding reviews, are handled as errata or
    clarifications if they are compatible. A finding that needs an incompatible change goes to
    `v2`; it cannot be fixed in `v1`.
  - The alpha versions `v1alpha1` to `v1alpha5` stay published unchanged and get no further
    changes. New work and AEPs that are not applied target `v1` if they are compatible additions
    and `v2alpha1` otherwise; each such AEP states which (section 2).
  - `awp-check.mjs migrate` converts every alpha version to `v1` (from `v1alpha5` only
    `apiVersion` changes; `--to v1alpha4` and `--to v1alpha5` keep the former targets). The CRDs
    serve `v1alpha3`, `v1alpha4`, `v1alpha5` and `v1`, with `v1` as the storage version.
  - AEPs 0001, 0003 (the applied part), 0012, 0015 to 0020, 0022, 0028, 0029, 0030, 0032 and 0033
    are part of a stable API version; the status of the AEPs applied by D25 is `Final` (aep-process
    section 4).
  - The rules for a conformance mark stay as they are (aep-process section 7): a mark still needs
    published conformance statements and a runtime test suite, and none exists.
  - "Stable" is a promise about the format, not a claim of adoption. No implementation is
    conformant to `v1` at the time of writing, and no third party has stated that it implements
    AWP.
  - The criteria that were not met remain goals and are tracked: independent implementations
    with published conformance statements, a runtime conformance test suite per profile, and the
    external review of the AEPs in `v1`. Meeting them later does not change `v1`; it is reported
    in the changelog and on the website.
- **Applied in**: this log, `spec/v1/`, `schema/awp.v1.json`, `schema/crd/`, `schema/README.md`,
  `conformance/` (`v1/`, `migrate`), `spec/README.md`, the status notes of `spec/v1alpha1/` to
  `spec/v1alpha5/`, `docs/aep-process.md` (6.1, 6.2), `GOVERNANCE.md`, `SECURITY.md` (supported
  versions), `docs/cli.md`, `docs/site-plan.md`, `aep/0003`, `aep/0012`, `aep/0029`, `aep/0030`,
  `aep/0032`, `aep/0033`, `README.md`, `AGENTS.md`, `CHANGELOG.md`, `site/`.

### D27. HTTP APIs are the first addition to `v1`

- **Question**: a tool step of `v1` calls a tool of an MCP server or a built-in tool of the
  runtime. A system that only offers an HTTP API (for example REST endpoints) needs an MCP server
  in front of it, a runtime-specific built-in tool or a command step with a credential in its
  environment. Should a manifest be able to declare the HTTP requests itself?
- **Decision**: on 2026-12-26 the project lead decided to add `spec.httpApis` to `v1`
  ([AEP-0034](../aep/0034-http-apis.md), spec section 5.5.5): a workflow declares an HTTP API with
  a base URL, a credential reference and operations with a fixed method and path; a tool step calls
  an operation by name. The new conformance profile is `http`. The AEP is accepted by this
  decision without the external review of D16 and without a Final Comment Period, and the 5-day
  public discussion period of GOVERNANCE.md did not take place: the AEP was written and applied on
  the same day. This is one more exception of the kind recorded in D19, D22, D23 and D25, and the
  first one that changes a stable version.
- **Consequence**:
  - The addition is compatible (aep-process 6.1 rules 1 and 2, spec 14): the field is optional and
    its absence keeps the previous meaning. A runtime or validator that does not know it rejects a
    manifest that uses it.
  - Because `v1` is stable, the design of the addition is fixed from now on. A design error can
    only be corrected compatibly or in `v2alpha1`. The review that is owed can therefore only lead
    to errata, clarifications and further additions.
  - `v1` now has a list of additions (spec section 14.6). A runtime that reports an unknown field
    can name the addition and the repository release that defines it.
  - Agents cannot use HTTP APIs (they are not tool sources). An OpenAPI reference, a kind
    `HttpApi`, authentication beyond a static secret and limits in the manifest are open questions
    of the AEP.
  - No runtime executes HTTP APIs. The request rules (encoding, no redirects, credential scope,
    result) are untested against an implementation, and there is no runtime test suite.
  - The alpha versions do not get the field.
- **Applied in**: this log, `aep/0034-http-apis.md`, `spec/v1/README.md` (3.3, 5.5.3, 5.5.5, 5.6.7,
  7.5.1, 7.9, 10.4, 11.2, 12, 14.6), `spec/v1/examples/ticket-optimizer-http.workflow.yaml`,
  `schema/awp.v1.json`, `schema/crd/workflows.yaml`, `schema/README.md`, `conformance/semantic.mjs`,
  `conformance/v1/` (36 cases, suite version 0.2.0), `spec/README.md`, `GOVERNANCE.md`,
  `docs/aep-process.md`, `docs/cli.md`, `CHANGELOG.md`, `site/`.

## 2. Resulting scope of `v1alpha2`

Amended by D22: the AEPs that targeted `v1alpha2` and are not accepted target `v1alpha3`, the
current draft. `v1alpha2` keeps what it has (`v1alpha1` plus AEP-0022) and only gets errata.
Amended by D24: the AEPs that targeted `v1alpha3` and are not accepted target `v1alpha4`, the
current draft. `v1alpha3` keeps what it has and only gets errata.
Amended by D26: `v1` has the content of `v1alpha5`, so every AEP that is in `v1alpha5` is in `v1`.
AEPs that are not applied keep the target named below as the record of what they were written
against; none of them can change an alpha version any more. When one is taken up again, it
targets `v1` if it is a backwards-compatible addition and `v2alpha1` otherwise.

| AEP | Title | Target | Reason |
| --- | --- | --- | --- |
| 0001 | Conditional steps (`when`) | `v1alpha4`, accepted and in the draft (`v1alpha2` until D22, `v1alpha3` until D23); also in `v1alpha5` and `v1` | D5, D6, D22, D23 |
| 0002 | Argument constraints, call limits, no prefix wildcards | `v1alpha4` (`v1alpha2` until D22, `v1alpha3` until D24) | D4, D22, D24 |
| 0003 | Typed handoffs | `v1alpha5` and `v1`, accepted in part and in both (output schemas, `spec.schemas`, typing; not the step field `input`) | scope decision of 2026-10-10, D22, D24, D25, D26 |
| 0004 | Event references | `v1alpha4` (`v1alpha2` until D22, `v1alpha3` until D24) | D7, D22, D24 |
| 0005 | Kind `Prompt` | `v1alpha4` (`v1alpha2` until D22, `v1alpha3` until D24) | D8, D22, D24 |
| 0006 | Kind `Playbook` | `v1alpha4` (`v1alpha2` until D22, `v1alpha3` until D24) | D8, D22, D24 |
| 0007 | MCP catalog (in `mcp`, aligned with MCP) | `v1alpha4` (`v1alpha2` until D22, `v1alpha3` until D24) | D8 + D9, D22, D24 |
| 0008 | `ModelCatalog` kind, referenced by digest | superseded by AEP-0030 | D10, D24, D25 |
| 0009 | Audit payload levels, mandatory `contentRetention` | `v1alpha4` (`v1alpha3` until D24) | D11, D24 |
| 0010 | Digest canonicalisation | `v1alpha4` (`v1alpha2` until D22, `v1alpha3` until D24) | scope decision of 2026-10-10, D22, D24 |
| 0011 | Required extensions | `v1alpha4` (`v1alpha2` until D22, `v1alpha3` until D24) | D3, D22, D24 |
| 0012 | Tool steps | `v1alpha5` and `v1`, accepted and in both | D18, D22, D24, D25, D26 |
| 0013 | Runtime clarifications | proposed for `v1alpha4`, not yet in scope | D18, D22, D24 |
| 0014 | Input examples and object schemas | proposed for `v1alpha4`, not yet in scope | D18, D22, D24 |
| 0022 | Step iteration (`forEach`) | `v1alpha2`, in the draft since 2026-11-19; also in `v1alpha3` and later, including `v1` | D19, D20 |
| 0015-0020 | Kubernetes resource model, schedule semantics, human input, step outputs, `WorkflowRun`, execution pinning | `v1alpha3`, accepted and in the draft; also in `v1alpha4`, `v1alpha5` and `v1` | D20, D22 |
| 0021 | Extension model (concept) | proposed for `v1alpha4`, not applied | D20, D22, D24 |
| 0023-0027 | Step isolation, event triggers, state, interactive execution, agent engine | proposed for `v1alpha4`, not applied | D18, D24 |
| 0028 | Workflow steps (`type: workflow`) | `v1alpha4`, accepted and in the draft; also in `v1alpha5` and `v1` | D23 |
| 0029-0030 | References by name, kind `Model` | `v1alpha5` and `v1`, accepted and in both; 0030 revisits D10 | D18, D21, D25, D26 |
| 0031 | Kind `McpServer` | proposed, not applied (after AEP-0007) | D18, D21, D25 |
| 0032-0033 | Policy syntax, durations | `v1alpha5` and `v1`, accepted and in both | D18, D21, D25, D26 |

Since D19 `v1alpha2` exists as a draft, since D22 `v1alpha3` was the current draft. Since D23
`v1alpha4` (`v1alpha3` plus AEPs 0001 and 0028) exists, since D24 it was the current draft. Since D25
`v1alpha5` exists. Since D26 `v1` (the content of `v1alpha5`) is the stable and current version,
and the alpha versions get no further changes. The earlier rule that `v1alpha4` is completed when
every AEP in its scope is `Accepted` and written into it no longer applies: the AEPs in its scope
that are not applied are open proposals without a version they block.

## 3. Conflicts and how they are resolved

### C1. Adoption of the process versus the current decision rules

D1 and D2 change how decisions are made. The process in force before (GOVERNANCE.md) requires at
least 5 working days of public discussion for substantive changes. Resolution: the owner waived
the 5-day period for that change (alpha, no third party depends on the schema yet; recorded under
the "Alpha waiver" in GOVERNANCE.md). No AEP changes status beyond `Review` until the external
review (D16) has happened, except the AEPs named by the recorded lead decisions D19, D22, D23 and
D25.

### C2. A larger `v1alpha2` depends on more reviews

D8 and D9 add AEP-0005, 0006 and 0007 to `v1alpha2`; D16 requires an external review before any of
them is accepted. Resolution: the scope table allows moving a single AEP to `v1alpha3` by an
amendment, so that `v1alpha2` is not blocked by the AEP with the slowest review.

### C3. D10 and D11 decide details, but not the target version

D8 lists the `v1alpha2` scope without AEP-0008 and AEP-0009, while D10 and D11 decide their
content. Resolution: both target `v1alpha3`; their content follows D10 and D11. Moving them into
`v1alpha2` is an amendment of the scope table, not a new decision.

### C4. Mandatory field with a default value

A field that is mandatory has no default in the usual sense. Resolution (D11): the field is
required in the manifest; the specification documents `7d` as the value that tools write
explicitly when the author does not choose one. Runtimes never assume a retention.

### C5. Self-acceptance versus the external reviewer

AEPs could in principle be accepted by the project lead during alpha. D16 requires an external
reviewer, and aep-process requires a Final Comment Period of at least 10 working days. Resolution:
no self-acceptance; AEPs are in `Review` and record the needed reviewer roles. Recorded exceptions:
D19 (AEP-0022), D22 (AEPs 0015 to 0020), D23 (AEPs 0001 and 0028) and D25 (AEPs 0003 in part,
0012, 0029, 0030, 0032 and 0033). Each names the AEPs it covers; it is no general rule.

### C7. MCP terms are external reference data

D9 asks to align names with the MCP specification, which is maintained elsewhere and changes by
revision. Resolution: AEP-0007 names the MCP revision its terms were checked against, copies no
normative MCP text, and treats a later MCP revision as a reason for an erratum or a new AEP, never
as an automatic change.

### C8. A stable version before the promotion criteria are met

aep-process 6.1 requires a beta phase, independent implementations, a runtime test suite and an
FCP before `v1`; D26 publishes `v1` without them. Resolution: D26 is recorded as an exception
limited to this promotion, the criteria that were not met are listed there and stay goals, and
the compatibility rules of `v1` (aep-process 6.1 rules 1, 2 and 6) apply in full from the
publication. The cost is stated in D26: an error in `v1` that needs an incompatible fix can only
be fixed in `v2`.
