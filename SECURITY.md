# Security Policy

AWP is a specification. Security issues can nevertheless exist: in the specification itself (for
example semantics that make a policy bypass likely or unavoidable), in the JSON Schemas, in the
conformance tests, in tooling or in the website of this repository.

## Reporting a vulnerability

**Please do not open public issues for security problems.**

Report privately via GitHub private vulnerability reporting:
[Report a vulnerability](https://github.com/agenticworkflowprotocol/agenticworkflowprotocol.org/security/advisories/new).

Include a description, the affected section, file or version, and the impact you expect. We
acknowledge reports within 3 working days and coordinate disclosure with you. We credit you in the
advisory unless you prefer otherwise.

## Scope

In scope:

- specification semantics that allow governance controls (tool permissions, approvals, budgets,
  data policies, separation of duties) to be bypassed by a conforming implementation,
- ambiguities that lead conforming implementations to fail open instead of closed,
- requirements that would force secrets or private data into manifests or audit events,
- schemas, conformance tests, tooling and website code in this repository,
- the packages in `packages/`: the reference validator accepting a manifest that the specification
  requires to be rejected (fail open), crashes or excessive resource use on crafted input, and the
  websites of the validator and the editor (see [packages/validator/SECURITY.md](packages/validator/SECURITY.md)
  and [packages/editor/SECURITY.md](packages/editor/SECURITY.md)).

Out of scope:

- vulnerabilities in a specific AWP implementation. Report them to that project.

## Supported versions

The stable API version `v1` (decision D26) receives fixes. A fix to `v1` is backwards-compatible;
a security issue that can only be fixed incompatibly is documented and fixed in a later major API
version. The alpha versions (`v1alpha1` to `v1alpha5`) stay published and are not
changed any more; a security issue in one of them is documented, and the fix is in `v1`.

Of the npm packages `@agenticworkflowprotocol/validator` and `@agenticworkflowprotocol/editor` only
the latest release receives fixes.
