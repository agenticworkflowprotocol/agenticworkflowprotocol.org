## What and why

<!-- One concern per PR. Title follows Conventional Commits, e.g. `docs(spec): clarify budget semantics`. -->

## Benefit

<!-- Required. Who has which problem today, and what is better after the merge? -->

## Checked

<!-- Required. What you ran and the result, and what you did not check. -->

## Type of change

- [ ] Editorial (wording, typos, examples)
- [ ] Substantive specification change (link the issue)
- [ ] Breaking change (requires a new API version)
- [ ] Schemas, conformance tests, tooling or website

## Checklist

- [ ] Commits are signed off (DCO: `git commit -s`)
- [ ] YAML examples parse and match the normative text
- [ ] Normative key words (MUST/SHOULD/MAY) are used deliberately and in uppercase
- [ ] No vendor lock-in, no compliance claims, no secrets or real personal data
- [ ] Documentation changed together with the code (specification, package README, `docs/`, website), and the CHANGELOG has a line under `[Unreleased]`
- [ ] Tests or conformance cases cover the change
- [ ] Validator and editor ([Code of Conduct](../blob/main/CODE_OF_CONDUCT.md#responsibility-for-the-whole-project)): `packages/validator` and `packages/editor` work with the change in this pull request (`npm run test:all` passes)
