#!/usr/bin/env node
// One release number for the repository (AGENTS.md, "Rules for every change", rule 7): the root
// package.json, the validator and the editor carry the same version, the editor depends on
// exactly that validator, and each of the three changelogs has a section for it.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(import.meta.url), '../..');
const json = (path) => JSON.parse(readFileSync(resolve(root, path), 'utf8'));

/** The problems of a set of versions and changelog texts; an empty list means consistent. */
export function versionProblems({ repository, validator, editor, editorNeedsValidator, changelogs }) {
  const problems = [];
  if (validator !== repository) problems.push(`packages/validator has version ${validator}, the repository (package.json) has ${repository}`);
  if (editor !== repository) problems.push(`packages/editor has version ${editor}, the repository (package.json) has ${repository}`);
  if (editorNeedsValidator !== repository) problems.push(`packages/editor depends on validator "${editorNeedsValidator}", expected exactly "${repository}"`);
  for (const [path, text] of Object.entries(changelogs)) {
    if (!text.split('\n').some((line) => line.startsWith(`## [${repository}]`))) problems.push(`${path} has no section "## [${repository}]"`);
  }
  return problems;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const editor = json('packages/editor/package.json');
  const paths = ['CHANGELOG.md', 'packages/validator/CHANGELOG.md', 'packages/editor/CHANGELOG.md'];
  const problems = versionProblems({
    repository: json('package.json').version,
    validator: json('packages/validator/package.json').version,
    editor: editor.version,
    editorNeedsValidator: editor.dependencies['@agenticworkflowprotocol/validator'],
    changelogs: Object.fromEntries(paths.map((path) => [path, readFileSync(resolve(root, path), 'utf8')])),
  });
  if (problems.length > 0) {
    console.error('The repository, the validator and the editor are released together with one version:');
    for (const problem of problems) console.error(`  ${problem}`);
    process.exit(1);
  }
  console.log(`ok: repository, validator and editor are at ${json('package.json').version}`);
}
