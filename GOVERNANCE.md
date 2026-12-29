# Governance

The Agentic Workflow Protocol (AWP) is an open specification developed in the open in the GitHub
repository [`agenticworkflowprotocol/agenticworkflowprotocol.org`](https://github.com/agenticworkflowprotocol/agenticworkflowprotocol.org).

## Principles

- **AWP is a specification, not a platform.** The specification must remain implementable by
  anyone, without a dependency on a specific vendor, runtime, model provider or hosting service.
- **No implementation has special rights.** Changes needed by any implementation, including one
  that a maintainer works on, go through the same process as everyone else's.
- **Open process.** Proposals, discussions and decisions happen in public issues, discussions and
  pull requests.
- **Honesty.** The project does not claim support by third parties that have not stated it
  themselves, and makes no compliance promises.

## Transparency: written with an agent

Much of the text and tooling is drafted by AI agents working on behalf of the maintainers.
The maintainers stay accountable and own the decisions. Agents have no decision rights of their
own.

### How changes are reviewed

The specification and tooling are built mostly by AI agents under the maintainer's direction.

- Pull requests are authored by agents (the implementation model).
- A second, independent review agent (a stronger model) reviews each pull request. For
  security-relevant changes this is a dedicated adversarial security review with a fix round and
  real test runs.
- The lead agent merges (squash merge) under the maintainer's standing authorisation.
- There is **no guarantee that a human reads every change before it is merged.**
- The maintainer sets the direction, answers design questions, can inspect, revert and block
  changes at any time, and decides on releases.
- External contributions from people are reviewed by the maintainer.

What the repository enforces on `main` (ruleset `default`, no bypass): every change arrives through
a pull request whose required checks pass. These are the tests of the specification, the validator
and the editor (`test (20)`, `test (22)`, `test (24)`, `browser`), the website build (`build`),
documentation with every code change (`docs`), signed-off commits (`dco`) and a Conventional
Commit title (`title`). Only squash merges are allowed. [`CODEOWNERS`](.github/CODEOWNERS) asks the
maintainers for a review. An approving review by a person is **not** required today; requiring it
is possible and planned for the time when a second maintainer reviews regularly.

**How to verify:** the pull request history shows who authored, reviewed and merged each change and
keeps the review comments; the AEPs in [`aep/`](aep/) record specification decisions; the
[CHANGELOG](CHANGELOG.md) lists what shipped in each release.

## Roles

- **Implementers** build runtimes, validators and tools that implement AWP.
- **Contributors** propose changes, review, write documentation and examples. Everyone is welcome.
- **Maintainers** set the direction, review pull requests from people, publish specification versions and steward the
  roadmap.

| Maintainer   | GitHub              | Areas |
| ------------ | ------------------- | ----- |
| Project lead | `@weisser-dev`      | all (owns decisions) |

The project explicitly seeks maintainers from independent implementations. A contributor with a
track record of substantial contributions over at least three months can be nominated by any
maintainer; the nomination passes with lazy consensus of the maintainers after 7 days. The goal is
that no single organization holds a majority of maintainers once the specification reaches
`v1beta1`.

## Decision process

- Editorial changes (typos, wording, examples): one maintainer approval.
- Substantive changes (new fields, changed semantics, conformance requirements): an issue first,
  at least 5 working days of public discussion, then lazy consensus of the maintainers.
- **Alpha waiver.** While the project is in alpha and no third party depends on it, the project owner
  may waive the 5-day discussion period for a specific change. Every waiver is recorded in the pull
  request and in `docs/decisions.md`. A waiver never changes an AEP's lifecycle status: the
  external review required by `docs/aep-process.md` still applies before an AEP is `Accepted`.
- Larger changes use **AWP Enhancement Proposals (AEPs)**: a numbered Markdown document in
  `aep/` with motivation, specification text, alternatives, compatibility and conformance impact.
  The process is [docs/aep-process.md](docs/aep-process.md) with the template
  [aep/0000-template.md](aep/0000-template.md), adopted on 2026-10-10
  ([decision log](docs/decisions.md)). An AEP is never accepted by its author or by the
  project lead alone: it needs a reviewer who is not an author and, while all maintainers belong to
  one organisation, an external one ([aep-process 5.1](docs/aep-process.md#51-review-before-acceptance)).
  The only exceptions are the recorded lead decisions D19 (AEP-0022), D22 (AEPs 0015 to 0020),
  D23 (AEPs 0001 and 0028) and D25 (AEPs 0003 in part, 0012, 0029, 0030, 0032 and 0033), each
  limited to the AEPs it names. Decision D26 published `v1` with these AEPs in it before their
  external review; it accepts no further AEP. Decision D27 accepted AEP-0034 (HTTP APIs) as a
  compatible addition to `v1`, again without the external review.
- If consensus cannot be reached, the maintainers decide by simple majority; the project lead
  breaks ties.

## Specification versions

- API versions follow the Kubernetes-style maturity levels: `v1alphaN` (unstable, may change
  incompatibly), `v1betaN` (feature-complete for the version, changes only with a migration path),
  `v1` (stable, only backwards-compatible additions).
- The current version is `v1`, the stable API version. It has the content of `v1alpha5`. The
  project lead published it on 2026-12-26 as a recorded exception to the promotion criteria of
  [aep-process 6.1](docs/aep-process.md#61-api-versions): without a beta phase, without two
  independent implementations with published conformance statements, without a runtime
  conformance test suite and without a Final Comment Period
  ([decision D26](docs/decisions.md#d26-v1-is-the-stable-api-version)). The criteria that were
  not met remain goals. The alpha versions `v1alpha1` to `v1alpha5` stay published and are not
  changed any more.
- A published API version is never changed incompatibly. Incompatible changes require a new API
  version.
- For document structure (field names, types, required fields, closed objects) the JSON Schema of
  an API version is normative; the specification text is normative for semantics and runtime
  behaviour. A discrepancy is a defect fixed by an erratum ([schema/README.md](schema/README.md)).
- Repository releases (schemas, tooling, website) follow [SemVer 2.0.0](https://semver.org) and
  are documented in [CHANGELOG.md](CHANGELOG.md).

## Conformance claims

An implementation may state that it conforms to AWP only for the profiles and API version it
actually implements, for example "conforms to AWP `v1` profiles core and audit". No
implementation has published such a statement for `v1` so far. For the alpha versions, a
statement about documents only ("AWP `v1alpha1` schema conformant (alpha)") needs a
passing public CI run of the conformance suite against the implementation's validator and real
exports ([aep-process 7.0](docs/aep-process.md#70-self-declared-schema-conformance-during-alpha)). Rules for a
formal conformance mark (test suite, self-certification, revocation) will be defined together with
the conformance test suite.

## Changes to this document

Changes to this governance document follow the substantive change process above.
