#!/usr/bin/env node
// Checks of a pull request that need its commits or its title (AGENTS.md, "Rules for every
// change", rule 9).
//
//   node scripts/check-pr-commits.mjs dco <base-ref>     every commit is signed off (DCO)
//   node scripts/check-pr-commits.mjs title              the title in PR_TITLE is a Conventional Commit
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const TYPES = ['feat', 'fix', 'docs', 'ci', 'build', 'chore', 'refactor', 'test', 'perf', 'style', 'revert'];
const TITLE = new RegExp(`^(${TYPES.join('|')})(\\([a-z0-9][a-z0-9._/-]*\\))?!?: \\S.*$`);
const SIGN_OFF = /^Signed-off-by: .+ <[^<>\s]+@[^<>\s]+>$/m;

/** Why a title is not a Conventional Commit title, or undefined if it is one. */
export function titleProblem(title) {
  if (TITLE.test(title)) return undefined;
  return `"${title}" is not a Conventional Commit title: use "<type>(<scope>): <description>" with a type of ${TYPES.join(', ')}; the scope is optional`;
}

/** The commits (hash and subject) of the list that have no Signed-off-by line. */
export function unsignedCommits(commits) {
  return commits.filter(({ message }) => !SIGN_OFF.test(message));
}

function commitsSince(base) {
  // Merge commits carry no change of their own and are left out.
  const hashes = execFileSync('git', ['rev-list', '--no-merges', `${base}..HEAD`], { encoding: 'utf8' }).split('\n').filter(Boolean);
  return hashes.map(hash => ({ hash, message: execFileSync('git', ['show', '-s', '--format=%B', hash], { encoding: 'utf8' }) }));
}

function checkDco(base) {
  const unsigned = unsignedCommits(commitsSince(base));
  if (unsigned.length === 0) {
    console.log('ok: every commit is signed off');
    return 0;
  }
  console.error('These commits have no "Signed-off-by:" line (Developer Certificate of Origin, CONTRIBUTING.md).');
  console.error('Sign them off with `git commit -s --amend` or `git rebase --signoff <base>` and push again:');
  for (const { hash, message } of unsigned) console.error(`  ${hash.slice(0, 7)} ${message.split('\n')[0]}`);
  return 1;
}

function checkTitle(title) {
  const problem = titleProblem(title ?? '');
  if (!problem) {
    console.log('ok: the title is a Conventional Commit title');
    return 0;
  }
  console.error(problem);
  return 1;
}

function main([mode, base]) {
  if (mode === 'dco' && base) return checkDco(base);
  if (mode === 'title') return checkTitle(process.env.PR_TITLE);
  console.error('usage: node scripts/check-pr-commits.mjs dco <base-ref> | title (with PR_TITLE)');
  return 2;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) process.exit(main(process.argv.slice(2)));
