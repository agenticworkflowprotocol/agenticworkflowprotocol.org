# AWP conformance material (v1alpha1 to v1alpha5, v1)
This directory contains the machine-readable conformance material for the stable version
[AWP v1](../spec/v1/README.md) and for the alpha versions [v1alpha1](../spec/v1alpha1/README.md),
[v1alpha2](../spec/v1alpha2/README.md), [v1alpha3](../spec/v1alpha3/README.md),
[v1alpha4](../spec/v1alpha4/README.md) and [v1alpha5](../spec/v1alpha5/README.md):
manifests that a validator must accept or reject, an
index describing the expected result, and a small reference checker. It tests **validators**
(spec 11.1) and manifest rules. It is not a runtime test suite (spec 11.3 still describes
conformance statements as self-declarations).

| Path | Content |
| ---- | ------- |
| `valid/` | The suite for `v1alpha1`: manifests that MUST be accepted. File names start with the specification section. Every later suite has the same layout in its own directory. |
| `invalid/` | The suite for `v1alpha1`: manifests that MUST be rejected. Each file violates exactly one rule and is named after the section and the rule. |
| `index.json` | Machine-readable test index of the `v1alpha1` suite: id, file, section, rule, expected result, expected diagnostic `code` and `path`, expected `warning`, validator options. |
| `awp-check.mjs` | Reference checker (Node.js >= 20): YAML restrictions, JSON Schema, semantic rules; runs the suites. |
| `semantic.mjs` | The semantic rules ([catalogue](../schema/README.md#semantic-validation-rules)). |
| `v1alpha2/` | The suite for `v1alpha2`: the `v1alpha1` cases with apiVersion `v1alpha2`, plus the cases for step iteration (`5.6.4-...`, `3.9-iteration-...`). |
| `v1alpha3/` | The suite for `v1alpha3`, with the same layout (`valid/`, `invalid/`, `index.json`). Derived from the `v1alpha1` suite with `migrate.mjs`, plus cases for the document model of `v1alpha3`, human input (`5.8-...`) and step iteration (`5.6.5-...`). |
| `v1alpha4/` | The suite for `v1alpha4`: the `v1alpha3` cases with apiVersion `v1alpha4` (digest cases recomputed), plus the cases for step conditions (`3.12-when-...`, `5.6.1-when-...`) and workflow steps (`5.6.6-...`). |
| `v1alpha5/` | The suite for `v1alpha5`: the `v1alpha4` cases converted with `migrate` (digest cases recomputed, workflow steps pinned), plus the cases for tool steps (`5.6.7-...`), schemas (`5.9-...`, `3.9-field-...`), references (`3.13-...`), models (`5.4.3-...`, `6.1-...`, `7.4-...`), the policy syntax (`8.1-...`, `8.3-...`) and durations (`3.6-...`, `10.2-...`). |
| `v1/` | The suite for `v1`, the stable and current version: the `v1alpha5` cases with apiVersion `v1` (digest cases recomputed), plus the cases for the additions to `v1` (HTTP APIs, spec 5.5.5), one invalid case per limit of step conditions (`3.12-when-...`) the cases for the lint warnings of `v1` (valid cases with `warning`, see below) and invalid cases for reference names and match expressions without operator: 403 cases. |
| `handoff-schemas.mjs`, `models.mjs`, `policy-syntax.mjs`, `references.mjs` | Semantic rules of `v1alpha5` and `v1`, used by `semantic.mjs`: the AWP schema subset (spec 5.9), model objects and the kind `Model` (5.4.3, 6.1), match expressions and shorthands (8.1, 8.3), pinned references under the security profile (3.13). |
| `conditions.mjs` | Parser and static rules of step conditions (`when`, from `v1alpha4`, spec 3.12), used by `semantic.mjs`. |
| `human-input.mjs` | Semantic rules of input steps (from `v1alpha3`, spec 5.8), used by `semantic.mjs`. |
| `workflow-lint.mjs`, `action-keys.mjs`, `approvals.mjs`, `data-policy.mjs`, `expressions.mjs`, `inputs.mjs`, `retries.mjs` | Lint rules of `v1` only ([catalogue](../schema/README.md#lint-warnings-of-v1)): findings in manifests that `v1` accepts. They are warnings and never reject a manifest, because `v1` changes only backwards-compatibly (spec 14); the alpha versions are frozen and do not get them. |
| `spec-blocks.mjs` | Finds the complete manifests in the text of a specification (`spec/<version>/README.md`), so that `npm test` validates them. |
| `use-cases.mjs` | Validates the manifests of the [use cases](../examples/use-cases/README.md) and checks the references between the manifests of each use case (name, version and digest), which the checker cannot follow across files. |
| `migrate.mjs`, `migrate-v1alpha5.mjs` | Mechanical migration of a manifest of an alpha version to `v1`, or with `--to v1alpha4` or `--to v1alpha5` to that alpha version (from `v1alpha3` to `v1alpha4` only `apiVersion` changes; to `v1alpha5` and `v1` also the policy syntax, the durations and the audit retention; from `v1alpha5` to `v1` only `apiVersion`). |
| `crd.mjs` | Generates the Kubernetes CustomResourceDefinitions in `schema/crd/` from `schema/awp.v1alpha3.json`, `schema/awp.v1alpha4.json`, `schema/awp.v1alpha5.json` and `schema/awp.v1.json` (`v1` is the storage version) and checks that they are current. |

## Run

```sh
npm ci            # installs the two pinned development dependencies, no install scripts
npm test          # node conformance/awp-check.mjs run
```

`npm test` validates every case of every suite, checks that every file in `valid/` and `invalid/`
is indexed, validates the manifest examples of the specification (`spec/<version>/examples/`),
checks that the examples and the valid cases of every older version still validate after
`migrate` to `v1` (`migrate:` cases), to `v1alpha5` (`migrate-to-v1alpha5:` cases) and to `v1alpha4`
(`migrate-to-v1alpha4:` cases), so older versions stay convertible (digests are not verified there,
and pins that only the security profile of `v1alpha5` and `v1` requires are reported as notes),
validates the complete manifests in the text of the current version (`spec-text:` cases: every
```` ```yaml ```` block of `spec/v1/README.md` with the top-level keys `apiVersion` and `kind`;
other blocks are fragments and are skipped) and checks that the generated CustomResourceDefinitions
are current. It also validates every manifest under `examples/use-cases/` under all profiles with
its digest verified, and checks per directory that every reference names a manifest of that
directory with the version and the digest that manifest has (`use-case:` cases). The checker
selects the schema by `apiVersion`. It prints `PASS`/`FAIL` per case and exits with `1` if anything fails.
`node conformance/awp-check.mjs run --json` prints the same result as JSON.

Check single files:

```sh
node conformance/awp-check.mjs check [--profiles core,mcp] [--verify-digest] [--json] manifest.yaml
```

Migrate a file of an alpha version to `v1` (the default target), or with `--to v1alpha4` or
`--to v1alpha5` to that alpha version (YAML on stdout, review notes on stderr):

```sh
node conformance/awp-check.mjs migrate manifest.yaml > manifest.v1.yaml
node conformance/awp-check.mjs migrate --to v1alpha5 manifest.yaml > manifest.v1alpha5.yaml
node conformance/awp-check.mjs migrate --to v1alpha4 manifest.yaml > manifest.v1alpha4.yaml
```

## Index format

`index.json` has `suite`, `version`, `awp`, `defaults`, `nonManifestExamples` (example files that
are event streams or records, not manifests) and `tests`. A test has:

| Field | Meaning |
| ----- | ------- |
| `id`, `file` | Identifier and path relative to `conformance/`. |
| `section`, `rule` | Specification section and the rule under test. |
| `expect` | `valid` or `invalid`. |
| `code` | For `invalid`: the diagnostic code a validator must report (`schema.<keyword>`, `yaml.*` or a [semantic code](../schema/README.md#semantic-validation-rules)). |
| `path` | For `invalid`: JSON Pointer of the offending node; descendants also match. |
| `warning` | For `valid`, optional (`v1` suite): the code of a warning a validator SHOULD report. The manifest is still accepted. |
| `profiles` | Profiles the validator supports for this case. Default: `defaults.profiles` of the index, which lists all profiles of the version. |
| `verifyDigest` | `true` if the validator must verify the manifest digest (spec 9.1: `metadata.integrity.digest` in `v1alpha1` and `v1alpha2`, `spec.integrity.digest` from `v1alpha3`). |

Other implementations can use the index with their own validator: a case passes if the manifest is
accepted (`valid`) or rejected (`invalid`). Matching `code` and `path` is how this checker proves
that the manifest is rejected for the intended reason. For a `valid` case with `warning`, this
checker also requires a warning with that code; an implementation that accepts the manifest without
the warning still passes the case, it only lacks the lint rule. `schema.*` codes name the JSON Schema keyword
of the reference schema; a validator with a different structure may report different codes for
structural errors and should be compared on accept/reject plus the `path`.

## Errors and warnings

A diagnostic has the severity `error` or `warning`. Only errors reject a manifest: `check` prints
`valid` and exits with `0` when there are only warnings. Rules that were added to the checker of
`v1` after its publication are warnings with the code prefix `lint.`, also where the specification
text says MUST: a manifest that the published checker accepted stays accepted (spec 14). The
[catalogue](../schema/README.md#lint-warnings-of-v1) names the rules that would be errors in a
future major version.

## Dependencies

Development only, no network access at execution time:

| Package | Version | Use |
| ------- | ------- | --- |
| `ajv` | 8.20.0 | JSON Schema draft 2020-12 validation |
| `yaml` | 2.9.1 | YAML 1.2 parsing with positions |

Versions are pinned exactly in `package.json`, the full tree is locked in `package-lock.json`, and
`.npmrc` sets `ignore-scripts=true`. Neither package has install scripts. Update them in a
dedicated `build(deps)` change.

## Notes

- The digests in the specification examples are placeholders and are not verified. The cases
  `valid/9.1-digest-verified` and `invalid/9.1-digest-mismatch` of every suite exercise
  verification.
- An unknown `apiVersion` is validated against the schema of `v1alpha1`, which rejects it at
  `/apiVersion` (spec 3.2).
- The checker implements RFC 8785 canonicalization for the JSON subset that manifests use
  (strings, finite numbers, booleans, null, arrays, objects).
- A license note: manifests and code here are Apache-2.0, as stated in the root README.
