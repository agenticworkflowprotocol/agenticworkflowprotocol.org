<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/agenticworkflowprotocol/agenticworkflowprotocol.org/main/site/public/brand/awp-wordmark-horizontal-dark.svg">
    <img src="https://raw.githubusercontent.com/agenticworkflowprotocol/agenticworkflowprotocol.org/main/site/public/brand/awp-wordmark-horizontal-light.svg" alt="AWP – Agentic Workflow Protocol" width="520">
  </picture>
</p>

# AWP - Agentic Workflow Protocol

**An open, declarative standard for defining, governing, executing and auditing agentic workflows.**

> MCP connects agents to tools. A2A connects agents to agents. AWP defines how agents work.

> **Status: `v1` is the stable API version** ([decision D26](docs/decisions.md#d26-v1-is-the-stable-api-version)).
> It has the content of `v1alpha5`, and from now on it changes only backwards-compatibly; an
> incompatible change needs a new major version (`v2alpha1`). The alpha versions `v1alpha1` to
> `v1alpha5` stay published unchanged, and `awp-check.mjs migrate` converts their manifests to `v1`.
> The project lead published `v1` directly from the alpha line: without a beta phase, and before
> independent implementations, a runtime conformance test suite or an external review exist.
> "Stable" is a promise about the format, not a statement about adoption: no implementation has
> published a conformance statement yet.

## What AWP is

AWP is a **specification, not a platform**. It describes, in a vendor-neutral and machine-readable
way:

- **what** an agentic workflow does (agents, tools, steps, triggers, inputs),
- **within which limits** it may run (budgets, resources, tool permissions, environments),
- **under which governance** it runs (ownership, data classification, data residency, model
  governance, human approval, risk levels, separation of duties, supply-chain integrity),
- **what it leaves behind** (audit events, decision traces, reproducibility records).

AWP complements existing protocols instead of replacing them:

| Protocol | Scope |
| -------- | ----- |
| MCP      | Agents ↔ tools and resources |
| A2A      | Agent ↔ agent communication |
| AWP      | Definition, governance, execution and audit of agentic workflows |

AWP also takes ideas from the [Open Workflow Specification](https://github.com/open-workflow-specification/specification)
(control flow of workflows) and [agent-sandbox](https://agent-sandbox.sigs.k8s.io/) (isolated
execution of agent code on Kubernetes), without depending on them.

A minimal manifest:

```yaml
apiVersion: awp.agenticworkflowprotocol.org/v1
kind: Workflow
metadata:
  name: vulnerability-fixer
spec:
  version: 0.1.0
  owner:
    team: security-team
  classification: internal
  triggers:
    - type: manual
  budget:
    maxCostUsd: 2.00
    maxSteps: 30
    maxDuration: 15m
  mcpServers:
    - name: github
      transport: streamable-http
      url: https://mcp.example.com/github
  agents:
    - id: fixer
      model:
        provider: ollama
        name: qwen3
      tools:
        - type: mcp
          server: github
          tools: [get_file_contents, push_files]
  workflow:
    - id: fix
      agent: fixer
    - id: test
      type: command
      command: npm test
      dependsOn: [fix]
  permissions:
    default: deny
    tools:
      github.get_file_contents:
        allow: true
      github.push_files:
        allow: true
      shell.execute:
        allow: true
```

## Compliance

AWP provides machine-readable governance primitives that can help organizations implement and
enforce their own compliance requirements. AWP itself does not make any system compliant with any
law or regulation. Compliance depends on the implementation, organizational controls and
applicable regulatory requirements.

## Validate, view and edit a manifest

- **Editor and viewer** ([`@agenticworkflowprotocol/editor`](https://www.npmjs.com/package/@agenticworkflowprotocol/editor)): [editor.agenticworkflowprotocol.org](https://editor.agenticworkflowprotocol.org) shows a manifest as step
  graph, agents, tools and permissions, approvals and budgets, next to a YAML editor with live
  validation. [awp-editor](https://github.com/agenticworkflowprotocol/agenticworkflowprotocol.org/tree/main/packages/editor) provides both as Web Components (`<awp-viewer>`,
  `<awp-editor>`) to embed in applications and documentation, like Swagger UI for OpenAPI. Its
  source is in [`packages/editor`](packages/editor).
- **Online:** [validator.agenticworkflowprotocol.org](https://validator.agenticworkflowprotocol.org) checks a manifest in the browser
  (YAML rules, JSON Schema, semantic rules, per conformance profile); nothing is uploaded.
- **CLI and library** ([`@agenticworkflowprotocol/validator`](https://www.npmjs.com/package/@agenticworkflowprotocol/validator)): [awp-validator](https://github.com/agenticworkflowprotocol/agenticworkflowprotocol.org/tree/main/packages/validator) provides `awp validate` and a library for Node.js
  and the browser, to validate manifests in CI or inside a runtime. Its source is in
  [`packages/validator`](packages/validator); it is built on the schema and conformance suite of
  the same commit, and a pull request that changes them is tested with the validator and the editor.
- **In this repository:** `node conformance/awp-check.mjs check <file>` (see
  [conformance/README.md](conformance/README.md)).

## Implementations

| Implementation | Status |
| -------------- | ------ |
| - | No implementation has published a conformance statement yet. |

**Call for implementations:** AWP is not tied to any runtime. If you build a runtime, validator or
tool that implements AWP, open an issue or pull request to be listed here. Listing requires a
public statement of the supported conformance profiles.

## Repository layout

| Path | Content |
| ---- | ------- |
| `spec/` | Normative specification text and examples, one directory per API version |
| `schema/` | JSON Schema per API version and the generated CRDs, see [schema/README.md](schema/README.md) |
| `conformance/` | Conformance suites and the reference checker, see [conformance/README.md](conformance/README.md) |
| `aep/` | AWP Enhancement Proposals |
| `examples/` | Complete example workflows written against `v1` |
| `packages/validator` | Reference validator: `awp validate`, library for Node.js and the browser, online validator (npm `@agenticworkflowprotocol/validator`) |
| `packages/editor` | Viewer and editor as Web Components, online editor (npm `@agenticworkflowprotocol/editor`) |
| `docs/` | Process, decisions, CLI contract, runtime feedback and website plan |
| `site/` | Website (Astro Starlight), see [site/README.md](site/README.md) |
| `scripts/` | Checks for pull requests |
| `AGENTS.md` | Binding rules for every change, for people and agents |
| `CNAME` | Custom domain of the website (`agenticworkflowprotocol.org`, served by Cloudflare Pages) |

## Contributing

Contributions are welcome. Please read [CONTRIBUTING.md](CONTRIBUTING.md) (DCO sign-off,
Conventional Commits) and the [Code of Conduct](CODE_OF_CONDUCT.md). The binding rules for every
change, for people and for agents, are in [AGENTS.md](AGENTS.md#rules-for-every-change): one pull
request per concern, documentation together with the code, a stated benefit, and green checks
before the merge. How decisions are made is
described in [GOVERNANCE.md](GOVERNANCE.md). Security issues: see [SECURITY.md](SECURITY.md).

Questions and ideas: GitHub Issues and Discussions. Contact: info@agenticworkflowprotocol.org

## License

- Specification text and documentation: [CC BY 4.0](LICENSE-SPEC)
- Code, schemas, conformance tests and tooling: [Apache-2.0](LICENSE)
