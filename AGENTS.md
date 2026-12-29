# Agent instructions for agenticworkflowprotocol.org

These instructions are binding for everyone who changes this repository: people, maintainers and
agents working on their behalf. The key words MUST, MUST NOT and SHOULD are used as in the
specification. Where a rule here and a habit of a tool disagree, the rule here wins. Background and
goals of the project are in the [README](README.md), the process for contributors in
[CONTRIBUTING.md](CONTRIBUTING.md), how decisions are made in [GOVERNANCE.md](GOVERNANCE.md).

## Rules for every change

1. **One pull request, one concern.** Every change reaches `main` through a pull request from a
   branch. A change to the specification, a schema or the conformance suite and what the validator
   and the editor need for it are the same pull request (see "New API versions", item 2).
2. **Code and documentation change together.** A pull request that changes code MUST change the
   documentation that describes it: the specification text for a schema or rule, the README of a
   package for its behaviour or interface, `docs/` and the website for tooling, and a line under
   `[Unreleased]` in the CHANGELOG of the repository or of the package for everything a user can
   notice. If a change needs no other documentation, the CHANGELOG line says what changed. The
   check `docs` fails a pull request that changes code and no Markdown file. Documentation MUST NOT
   describe what the code does not do.
3. **The pull request says what it is worth.** The description MUST state the benefit: who has
   which problem today, and what is better after the merge. It also states what was checked and
   how, and what was not checked. A description that only lists the changed files is not enough.
4. **Green before merge.** The checks `test (20)`, `test (22)`, `test (24)`, `browser`, `build`,
   `docs`, `dco` and `title` are required: a pull request MUST NOT be merged while one of them fails or has not
   run, and nobody bypasses them. Run `npm run test:all` in the root before you push; for changes
   to `site/`, `spec/`, `docs/` or the CHANGELOG also the checks in `site/` (`npm run
   check:examples`, `npm run build`, `npm run check:links`, `npm run check:budget`). A failing
   check is fixed in the pull request, not skipped, disabled or weakened.
5. **Tests come with the change.** New behaviour has a test or a conformance case; a fixed bug has
   a test that failed before the fix. A test MUST NOT be changed only to make it pass.
6. **Published versions are not changed.** The alpha API versions are frozen. `v1` changes only in
   backwards-compatible ways: a manifest that was valid stays valid with the same meaning. Anything
   else needs a new API version and an AEP ([docs/aep-process.md](docs/aep-process.md)).
7. **One release number, and nothing is released by accident.** The repository, the validator and
   the editor are released together and carry the same version: `package.json`,
   `packages/validator/package.json`, `packages/editor/package.json` and the editor's dependency on
   the validator. `npm test` fails when they differ or when one of the three changelogs has no
   section for the version. A new version on `main` publishes both packages to npm and tags the
   commit. Change the version only when a maintainer asked for the release. The release number is
   not the API version (`v1`).
8. **Honest reports.** State what you tested and with which result, what failed and what you left
   out. Do not record a decision of the project lead that the project lead did not make, and do not
   claim conformance, reviews or approvals that did not happen.
9. **Commits.** [Conventional Commits](https://www.conventionalcommits.org/), English, signed off
   (`git commit -s`, DCO). The check `dco` fails a pull request with a commit that has no
   `Signed-off-by:` line, the check `title` one whose title is not a Conventional Commit title
   (`<type>(<scope>): <description>`). Pull requests are squash-merged; the repository allows no
   other kind of merge, and the title becomes the commit subject.
10. **No secrets, no real personal data, no vendor lock-in, no compliance claims** in code,
    examples, documentation or logs.
11. **The code guidelines below apply** to all new and changed code ("Code quality and
    maintainability"). Generated files (`packages/validator/vendor/`, `dist/`, `schema/crd/`) are
    never edited by hand.

## New API versions

Applies whenever a new API version (`v1alpha5`, `v1`, `v2alpha1`, ...) is added, and whenever a
version becomes the current version (as `v1alpha3` did with decision D22, `v1alpha4` with D24 and
`v1` with D26). Since D26 the current version is `v1`, which is stable: a change to it must be
backwards-compatible, and the alpha versions are not changed any more. A version is only done
when the specification, the reference validator and the editor support it together.

**1. Older versions stay backwards compatible.** A new version is added next to the older ones; it
never changes them.

- `schema/awp.<old>.json`, `spec/<old>/`, the conformance suites of older versions and their
  examples are unchanged. Check with `git diff origin/main -- schema/awp.<old>.json spec/<old> conformance`
  (only the new suite and the files of the new version may change). An erratum of an older version
  is its own commit, named as an erratum in the CHANGELOG.
- `npm test` passes for every version: the reference checker still knows all older `apiVersion`s,
  and a manifest is always validated against the schema of its own `apiVersion`, never the newest.
- `node conformance/awp-check.mjs migrate` converts every older version to the new one, and the
  migrated examples of every older version validate against the new schema. Changes that
  `migrate` cannot do mechanically are listed in the spec (section 14) and on the website
  ("Migrating to ...").
- Nothing that worked for an older version may stop working in a tool: older versions stay in the
  version lists of the validator and the editor, with their tests.

**2. Extend the validator and the editor in the same change.** This is a rule for every contributor
([Code of Conduct](CODE_OF_CONDUCT.md#responsibility-for-the-whole-project)), not only for new API
versions: a change to a schema, the conformance suite, the reference checker or `migrate` makes
both tools work with it in the same pull request. They live in this repository as npm workspaces
(`npm ci` in the root installs them; `npm run test:all` runs everything).

- `packages/validator`: add the version to `API_VERSIONS` in `src/versions.js` (oldest first), add
  the schema import in `src/browser.js`, the export `./schema/<version>.json` in `package.json`,
  the type in `types/index.d.ts` and tests that run its conformance suite. `vendor/awp/` is
  generated from this repository by `scripts/sync-spec.mjs` on every build and test and is not
  committed (never edit it; a new module under `conformance/` is found through the imports of
  `semantic.mjs` and `migrate.mjs`). If the version becomes the current one, also set
  `API_VERSION`, the default `schema` (`src/index.js`, `src/browser.js`, `./schema.json`) and the
  starter manifest in `site/app.js`.
- `packages/editor`: render the new fields (`src/model/`, `src/ui/`), add the version where the
  model distinguishes layouts (for example `KRM_VERSIONS` in `src/model/index.js`), add its
  examples to `EXAMPLE_SETS` in `scripts/build.mjs` and tests in `test/`. If it becomes the current
  version, it is the example set at `examples/` and the starter in `site/app.js`; older sets move
  to `examples/<version>/`.
- Both: update the package's `README.md`. A release needs a new `version` in the package's
  `package.json` and a section in the package's `CHANGELOG.md` (a changed default is a breaking
  change); without a new version nothing is published. Merging a new version to `main` publishes
  it (`.github/workflows/publish.yml`, the validator before the editor), so bump a version only
  on an explicit request.
- In this repository: the website (banners in `site/scripts/sync-content.mjs`, sidebar and version
  selector, `specification/versioning.md`), `spec/README.md`, the README and the Quickstart name
  the current version, and `npm run check:examples` passes in `site/`.

## Code quality and maintainability

Applies to all new code and modifications. Goals: maintainable code, low coupling, high cohesion, minimal dependencies, clear separation of concerns, easy testing, predictable architecture, consistent English codebase, proper i18n, long-term maintainability.

**General principles:** Prefer simple over clever; composition over inheritance; loosely coupled, highly cohesive modules; Single Responsibility; business logic independent from UI/infrastructure where practical; no unnecessary abstractions or design patterns; no premature optimisation; explicit over implicit; minimal dependencies; never duplicate business logic.

**Refactor-on-touch:** Inspect surrounding code when modifying; fix violations if safely possible; do not preserve bad patterns merely because they exist; no unrelated repository-wide refactoring; keep refactoring and functional changes separable.

**Functions:** Preferred ≤30 lines, warning at 50. Extract when: multiple responsibilities, independent purpose, nameable, independently testable, reused, or mixed abstraction levels. Options object over >4 parameters. Top-level function should read like a high-level description.

**Files:** Preferred max ~250 lines, warning at 400. Review for multiple responsibilities, mixed abstraction levels, repeated logic, business logic in inappropriate places, or utility dumping. Split by responsibility and cohesion, not line count.

**Nesting and control flow:** Max 3 levels. Guard clauses and early returns. Avoid clever one-liners that hurt readability.

**React:** Components describe UI composition; no substantial business logic inside. Extract: API access → services, business logic → domain functions, reusable logic → custom hooks, transformations → pure functions, complex UI → child components, forms → dedicated hooks. Component size ≤150 lines preferred, warning >250.

**Business logic:** Framework-independent where practical. Layering: UI → Hook/Controller → Application Service → Domain → Infrastructure. Pure TypeScript functions where possible.

**Node.js backend:** Separate responsibilities (routes, controllers, services, domain, repositories, infrastructure). Controllers thin: validate/parse, call application logic, map result. Business rules not in controllers. Split god services.

**Dependencies:** Minimise. Before adding: stdlib possible? maintained? widely used? transitive footprint? security/licence risk? substantial enough? No dependency for trivial functionality; prefer existing project dependencies; no overlapping libraries.

**Utilities:** No `utils.ts`/`helpers.ts`/`misc.ts`/`common.ts` dumping grounds; name by domain (`date/formatDate.ts`, `auth/permissions.ts`).

**DRY, but not excessively:** No duplicated meaningful business logic, but "duplication is cheaper than the wrong abstraction". Extract when conceptually the same, changes together, clearly nameable, reduces complexity.

**Naming:** All identifiers in English (variables, functions, classes, types, interfaces, components, hooks, files, folders, API models). Descriptive names that communicate intent.

**Comments:** English; explain why, constraints, non-obvious decisions, workarounds; not the obvious; remove outdated comments.

**i18n:** All user-facing text through the project's i18n system, never hard-coded. Keys stable, descriptive, hierarchical (`profile.saveChanges`, `errors.networkUnavailable`); never use translated strings as logic identifiers.

**Error handling:** Explicit, meaningful errors; never silently swallow; no bare `console.log(error)`; typed/domain errors where useful; separate user-facing messages, developer diagnostics, and internal details.

**Logging:** Useful context. Never log passwords, access tokens, API keys, secrets, or sensitive personal information.

**Testing:** Business logic independently testable: pure functions, domain logic, application services without browser, React rendering, real database or real external API. Do not mock everything by default.

**Architecture:** Organise by feature/domain when large enough (`features/users/{components,hooks,services,types.ts,validation.ts}`) rather than a giant global structure; a global structure is fine for genuinely shared infrastructure.

**Dependency direction:** Inward towards stable business logic: UI → Application → Domain; Infrastructure → Application/Domain. Domain logic must not depend directly on framework-specific libraries unless necessary.

**Dead code:** Remove unused imports, variables, functions, dead components, obsolete feature flags, commented-out implementations. Version control recovers deleted code.

**Magic values:** No unexplained magic numbers/strings; use named domain constants (`MAX_RETRIES`).

**Security:** Never hard-code secrets, API keys, passwords, tokens; use env vars or secret-management mechanism; validate external input; treat external data as untrusted; avoid unsafe dynamic execution.

**API boundaries:** Explicit contracts; do not pass arbitrary objects; validate at boundaries and convert to internal models (External API → Validation → Internal Model).

**Definition of done:** identifiers English, comments English, user-facing text via i18n, no unnecessary dependencies, functions single responsibility, large functions/components evaluated, no duplicated business logic, business logic separated from UI/infrastructure, no hard-coded secrets, errors handled intentionally, dead code removed, touched code improved when safe, tests for important logic, architecture remains easy to understand.
