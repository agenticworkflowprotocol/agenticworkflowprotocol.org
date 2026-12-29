# AWP Validator

[![npm](https://img.shields.io/npm/v/@agenticworkflowprotocol/validator?label=npm)](https://www.npmjs.com/package/@agenticworkflowprotocol/validator) [![ci](https://github.com/agenticworkflowprotocol/agenticworkflowprotocol.org/actions/workflows/packages.yml/badge.svg)](https://github.com/agenticworkflowprotocol/agenticworkflowprotocol.org/actions/workflows/packages.yml) [![license](https://img.shields.io/badge/license-Apache--2.0-blue)](LICENSE)

Reference validator for [Agentic Workflow Protocol (AWP)](https://agenticworkflowprotocol.org)
manifests: the YAML restrictions, the JSON Schema and the semantic rules of AWP `v1` (the stable
version: tool steps without a model, schemas for step outputs and tool arguments, references by
name, the kind `Model`, policy match expressions) and of the alpha versions `v1alpha5` (same
content as `v1`), `v1alpha4`, `v1alpha3`, `v1alpha2` and `v1alpha1`
(each document is checked against the schema of its own
`apiVersion`), per
conformance profile, with digest verification and machine-readable diagnostics.

- **Web:** [validator.agenticworkflowprotocol.org](https://validator.agenticworkflowprotocol.org) – runs
  in the browser, the manifest is not uploaded.
- **CLI:** `awp validate`, with the output formats and exit codes of the
  [AWP CLI output formats](https://github.com/agenticworkflowprotocol/agenticworkflowprotocol.org/blob/main/docs/cli.md#4-awp-validate).
- **Editor and viewer:** [editor.agenticworkflowprotocol.org](https://editor.agenticworkflowprotocol.org)
  ([awp-editor](https://github.com/agenticworkflowprotocol/agenticworkflowprotocol.org/tree/main/packages/editor)) is built on this validator.
- **Library:** for Node.js and for the browser (one ES module, no `eval`), to validate manifests
  inside your own runtime, editor or CI.

Status: alpha, like the specification. The validator passes the AWP conformance suite (validator
role, spec 11.1); it is not a runtime and says nothing about runtime conformance.

## Install

```sh
npm install --save-exact @agenticworkflowprotocol/validator
```

Every push to `main` of the repository with a new `version` in this package's `package.json` is released automatically: tag `validator-v<version>`, GitHub release and npm with provenance (`.github/workflows/publish.yml`). Without registry access, install the
tarball of a [GitHub release](https://github.com/agenticworkflowprotocol/agenticworkflowprotocol.org/releases). Releases up to 1.0.1 were made in the former repository `awp-validator`, which is archived; their tarballs are still there. From 1.0.2 on:

```sh
npm install --save-exact \
  https://github.com/agenticworkflowprotocol/agenticworkflowprotocol.org/releases/download/validator-v1.0.2/agenticworkflowprotocol-validator-1.0.2.tgz
```

Each release also contains the browser bundle `awp-validator.mjs`, the JSON Schema and
`SHA256SUMS`. Node.js 20 or newer. Runtime dependencies: `ajv` and `yaml` (pinned).

## Command line

```sh
npx awp validate workflow.yaml
npx awp validate --profiles core,mcp --verify-digest workflow.yaml other.yaml
cat workflow.yaml | npx awp validate --output json -
```

```text
workflow.yaml:31:11: error dependsOn.unknown-step /spec/workflow/1/dependsOn/0: dependsOn names non-existent step "ghost"

workflow.yaml (Workflow vulnerability-fixer 0.1.0): invalid, 1 error
```

| Option | Meaning |
| --- | --- |
| `--profiles <list>` | Supported profiles (`core`, `governance`, `audit`, `security`, `mcp`, `a2a`). Fields of other profiles are rejected (spec 3.3). Default: all. |
| `--verify-digest` | Verify `metadata.integrity.digest` (spec 9.1). |
| `--strict` | Warnings fail the command. |
| `--output text\|json` | `json` prints the envelope `{ awp, command, ok, result }`. |
| `--quiet` | Only diagnostics of severity `error`. |

Exit codes: `0` valid, `1` invalid, `2` usage error, `3` file could not be read.

## Library

```js
import { validateText, validateManifest } from '@agenticworkflowprotocol/validator';

// Text (YAML or JSON, several documents allowed), with line and column per diagnostic.
const { documents } = validateText(text, { file: 'workflow.yaml', profiles: ['core', 'mcp'] });
if (!documents.every((d) => d.valid)) {
  for (const d of documents.flatMap((doc) => doc.diagnostics)) {
    console.error(`${d.source.line}:${d.source.column} ${d.code} ${d.path}: ${d.message}`);
  }
}

// An already parsed value, for example a request body.
const result = validateManifest(manifest, { profiles: ['core', 'mcp'] });
```

Diagnostics follow [section 3 of the CLI output formats](https://github.com/agenticworkflowprotocol/agenticworkflowprotocol.org/blob/main/docs/cli.md#3-diagnostics):
`severity`, `code` (stable), `message`, `path` (JSON Pointer), `section`, `document`, `source`.

Further exports: `formatText`, `formatJson` (the `awp validate` formats), `manifestDigest`, `jcs`,
`migrateToV1`, `migrateToV1alpha3`, `migrateToV1alpha4`, `migrateToV1alpha5` (each from every older version), `schemas` (by API version), `schema` (current version `v1`), `provenance`, `KNOWN_PROFILES`, `API_VERSIONS`. Each
document result carries `awp`, the API version it was validated as. Types are included
(`types/index.d.ts`). The schema files are also available as
`@agenticworkflowprotocol/validator/schema/v1alpha1.json`, `.../schema/v1alpha2.json`, `.../schema/v1alpha3.json`, `.../schema/v1alpha4.json`, `.../schema/v1alpha5.json`, `.../schema/v1.json` and
`.../schema.json` (current version `v1`).

### Embedding in a runtime

A runtime that supports only some profiles passes exactly those, so that manifests with fields of
other profiles are rejected instead of being run without them:

```js
const { valid, diagnostics } = validateManifest(manifest, { profiles: ['core', 'mcp'] });
if (!valid) throw new ManifestRejected(diagnostics.filter((d) => d.severity === 'error'));
// Runtime-specific rules (deployment policy) come after this check and may only be stricter.
```

### Browser

```js
import { validateText } from '@agenticworkflowprotocol/validator/browser';
```

The browser entry is a single bundled ES module (`dist/browser/awp-validator.mjs`, also attached
to every release). The JSON Schema validator is precompiled, so it runs under a
Content-Security-Policy without `unsafe-eval`, and digests use a synchronous SHA-2 implementation.

## Specification pin

The validator lives in the repository of the specification. `vendor/awp/` is an unchanged copy of
the schemas of every supported API version, the semantic rules, the conformance suite and the
examples from the same commit. `scripts/sync-spec.mjs` generates it; the directory is not committed.
`npm run build` and `npm test` run the script first, so the package always carries the rules of the
commit it is built from. `PROVENANCE.json` records that commit and a SHA-256 hash per file, and
`npm test` fails if a vendored file differs. A published package contains `vendor/awp/`.

## Development

In the root of the repository:

```sh
npm ci                                        # installs both packages (npm workspaces)
npm test --workspace packages/validator       # copies the specification files, builds dist/, then runs
                                              # the conformance suite (Node.js and browser bundle) and unit tests
npm run build --workspace packages/validator  # vendor/awp/, dist/browser/ and dist/site/
```

The website in `site/` is built into `dist/site/` and deployed by the Cloudflare Pages project
`awp-validator`. In the Pages dashboard the project builds this repository with the build command
`npm ci && npm run build --workspace packages/validator` and the output directory
`packages/validator/dist/site`. `site/_headers` sets a strict Content-Security-Policy (no inline
scripts, no external requests).

## Releasing

The repository, the validator and the editor are released together with one version
([CONTRIBUTING.md](../../CONTRIBUTING.md#versioning)).

1. Set the new `version` in `package.json`, `packages/validator/package.json` and
   `packages/editor/package.json`, and the editor's dependency on the validator; run `npm install`
   to update the lockfile.
2. Add a `## [x.y.z]` section to `CHANGELOG.md` and to both package changelogs. `npm test` fails
   when a version or a section is missing.
3. Merge to `main`.

The `publish` workflow runs on every push to `main`. If the version is not on npm yet, it runs the
tests, tags the commit `validator-vx.y.z`, creates the GitHub release with the artefacts and
publishes to npm through trusted publishing. Pushes without a new version stop after the check.

## License

Apache-2.0. The vendored specification files keep their licenses (`vendor/awp/LICENSE`,
`LICENSE-SPEC`). The browser bundle includes ajv (MIT), yaml (ISC) and @noble/hashes (MIT).

AWP provides machine-readable governance primitives that can help organizations implement and
enforce their own compliance requirements. Compliance depends on the implementation,
organizational controls and applicable regulatory requirements.
