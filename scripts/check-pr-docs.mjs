#!/usr/bin/env node
// Check of a pull request: a change to code comes with a change to documentation.
//
//   node scripts/check-pr-docs.mjs <base-ref>
//
// Code is what decides whether a manifest is valid or how the tools behave: the schemas, the
// modules of the reference checker, and the source, scripts and types of the packages.
// Documentation is any Markdown file (specification, AEPs, docs, READMEs, changelogs). A change
// that needs no other documentation still has a line in a CHANGELOG.md.
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const CODE = [
  /^schema\/.+\.(json|yaml)$/,
  /^conformance\/[^/]+\.mjs$/,
  /^packages\/[^/]+\/(src|bin|types|scripts)\//,
  /^scripts\//,
  /^site\/scripts\//,
];
const DOCS = /\.mdx?$/;

export function missingDocs(files) {
  const code = files.filter(file => CODE.some(pattern => pattern.test(file)));
  const docs = files.filter(file => DOCS.test(file));
  return code.length > 0 && docs.length === 0 ? code : [];
}

function main(base) {
  if (!base) {
    console.error('usage: node scripts/check-pr-docs.mjs <base-ref>');
    return 2;
  }
  const files = execFileSync('git', ['diff', '--name-only', `${base}...HEAD`], { encoding: 'utf8' }).split('\n').filter(Boolean);
  const code = missingDocs(files);
  if (code.length === 0) {
    console.log('ok: no code change without documentation');
    return 0;
  }
  console.error('This pull request changes code and no documentation (AGENTS.md, "Rules for every change", rule 2).');
  console.error('Add the documentation the change needs, at least a line in a CHANGELOG.md. Changed code:');
  for (const file of code) console.error(`  ${file}`);
  return 1;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) process.exit(main(process.argv[2]));
