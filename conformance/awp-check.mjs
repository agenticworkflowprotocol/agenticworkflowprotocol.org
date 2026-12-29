#!/usr/bin/env node
// Reference checker for AWP manifests (v1alpha1 to v1alpha5, v1) and the conformance suites.
//
//   node conformance/awp-check.mjs check   [--profiles core,governance] [--verify-digest] [--json] <file...>
//   node conformance/awp-check.mjs run     [--json]
//   node conformance/awp-check.mjs migrate [--to v1alpha4|v1alpha5|v1] <file>   (older version -> v1, YAML on stdout)
//
// Layers: yaml (spec 3.1) -> schema (schema/awp.<version>.json, chosen by apiVersion)
// -> semantic (conformance/semantic.mjs).
// Dependencies: ajv and yaml, both pinned in package-lock.json (development use only).

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import Ajv2020 from 'ajv/dist/2020.js';
import { parseAllDocuments, stringify, visit, isScalar, isCollection, LineCounter } from 'yaml';
import { semanticCheck, KNOWN_PROFILES } from './semantic.mjs';
import { MIGRATIONS, DEFAULT_MIGRATION_TARGET } from './migrate.mjs';
import { checkCrds } from './crd.mjs';
import { specBlockResults } from './spec-blocks.mjs';
import { useCaseResults } from './use-cases.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const API_GROUP = 'awp.agenticworkflowprotocol.org';
const VERSIONS = ['v1alpha1', 'v1alpha2', 'v1alpha3', 'v1alpha4', 'v1alpha5', 'v1'];
// The version whose specification text is checked for complete manifests (conformance/spec-blocks.mjs).
const SPEC_TEXT_VERSION = 'v1';

const ajv = new Ajv2020({ allErrors: true, strict: true, strictRequired: false });
const validators = new Map(VERSIONS.map(v => [
  `${API_GROUP}/${v}`,
  ajv.compile(JSON.parse(fs.readFileSync(path.join(root, 'schema', `awp.${v}.json`), 'utf8'))),
]));
// Unknown apiVersions are validated against the first version, which rejects them (spec 3.2).
const validatorFor = doc => validators.get(doc?.apiVersion) ?? validators.get(`${API_GROUP}/${VERSIONS[0]}`);

/** Parse a file into manifests, enforcing the YAML restrictions of spec 3.1. */
export function loadManifests(text) {
  const lc = new LineCounter();
  const docs = parseAllDocuments(text, { version: '1.2', schema: 'core', lineCounter: lc, uniqueKeys: true });
  const results = [];
  for (const doc of docs) {
    const diags = [];
    for (const e of doc.errors) diags.push({ severity: 'error', code: 'yaml.parse-error', section: '3.1', path: '', message: e.message.split('\n')[0], pos: e.pos?.[0] });
    for (const w of doc.warnings) {
      const code = /tag/i.test(w.message) ? 'yaml.custom-tag' : 'yaml.warning';
      diags.push({ severity: 'error', code, section: '3.1', path: '', message: w.message.split('\n')[0], pos: w.pos?.[0] });
    }
    visit(doc, {
      Pair(_, pair) {
        const k = pair.key;
        if (isCollection(k) || (isScalar(k) && typeof k.value !== 'string')) {
          diags.push({ severity: 'error', code: 'yaml.non-string-key', section: '3.1', path: '', message: 'mapping keys MUST be strings', pos: k.range?.[0] });
        }
      },
    });
    results.push({ doc, value: diags.some(d => d.severity === 'error') ? undefined : doc.toJS(), diags, lc });
  }
  return results;
}

function lineOf(doc, lc, p) {
  const parts = p ? p.split('/').slice(1).map(s => s.replace(/~1/g, '/').replace(/~0/g, '~')) : [];
  for (let n = parts.length; n >= 0; n--) {
    const node = n === 0 ? doc.contents : doc.getIn(parts.slice(0, n).map(s => (/^\d+$/.test(s) ? Number(s) : s)), true);
    if (node?.range) return lc.linePos(node.range[0]);
  }
  return undefined;
}

/** Validate manifests from text. Returns { diagnostics } with errors, warnings and positions. */
export function validateText(text, file = '<input>', opts = {}) {
  const diagnostics = [];
  const loaded = loadManifests(text);
  if (loaded.length === 0) diagnostics.push({ severity: 'error', code: 'yaml.empty', section: '3.1', path: '', message: 'no document found' });
  loaded.forEach(({ doc, value, diags, lc }, idx) => {
    const push = d => {
      const { pos, ...rest } = d;
      const lp = pos !== undefined ? lc.linePos(pos) : lineOf(doc, lc, d.path);
      diagnostics.push({ ...rest, document: idx, source: { file, ...(lp ? { line: lp.line, column: lp.col } : {}) } });
    };
    diags.forEach(push);
    if (value === undefined) return;
    const validateSchema = validatorFor(value);
    if (!validateSchema(value)) {
      const seen = new Set();
      for (const e of validateSchema.errors) {
        if (e.keyword === 'if') continue;
        let p = e.instancePath;
        if (e.keyword === 'additionalProperties') p += '/' + String(e.params.additionalProperty).replace(/~/g, '~0').replace(/\//g, '~1');
        if (e.keyword === 'propertyNames') p += '/' + e.params.propertyName;
        const key = `${e.keyword}|${p}|${e.message}`;
        if (seen.has(key)) continue;
        seen.add(key);
        push({ severity: 'error', code: `schema.${e.keyword}`, section: '', path: p, message: `${e.message}${e.params?.allowedValues ? ` (${e.params.allowedValues.join(', ')})` : ''}` });
      }
      return; // semantic rules assume a structurally valid document
    }
    for (const d of semanticCheck(value, opts)) push(d);
  });
  return { diagnostics };
}

export function validateFile(file, opts) {
  return validateText(fs.readFileSync(file, 'utf8'), path.relative(process.cwd(), file) || file, opts);
}

const errorsOf = r => r.diagnostics.filter(d => d.severity === 'error');

function formatDiag(d) {
  const loc = d.source ? `${d.source.file}${d.source.line ? `:${d.source.line}:${d.source.column}` : ''}` : '';
  return `${loc} ${d.severity} ${d.code}${d.path ? ` ${d.path}` : ''}: ${d.message}`;
}

function parseArgs(argv) {
  const o = { _: [], profiles: undefined, json: false, verifyDigest: false, to: DEFAULT_MIGRATION_TARGET };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--json') o.json = true;
    else if (a === '--verify-digest') o.verifyDigest = true;
    else if (a === '--to') o.to = argv[++i];
    else if (a === '--profiles') o.profiles = (argv[++i] ?? '').split(',').map(s => s.trim()).filter(Boolean);
    else o._.push(a);
  }
  if (!Object.hasOwn(MIGRATIONS, o.to)) { console.error(`unknown migration target: ${o.to}`); process.exit(2); }
  if (o.profiles) for (const p of o.profiles) if (!KNOWN_PROFILES.includes(p)) { console.error(`unknown profile: ${p}`); process.exit(2); }
  return o;
}

/** The warning a valid case names in the index (`warning`), if the checker does not report it. */
function missingWarning(test, result) {
  const reported = result.diagnostics.some(d => d.severity === 'warning' && d.code === test.warning);
  return test.warning !== undefined && !reported ? test.warning : undefined;
}

// v1alpha1 keeps its suite at the top of conformance/; later versions live in conformance/<version>/.
const suiteDir = version => (version === VERSIONS[0] ? here : path.join(here, version));

function runVersion(version) {
  const dir = suiteDir(version);
  const prefix = version === VERSIONS[0] ? '' : `${version}/`;
  const index = JSON.parse(fs.readFileSync(path.join(dir, 'index.json'), 'utf8'));
  const results = [];
  const listed = new Set();

  for (const t of index.tests) {
    listed.add(t.file);
    const r = validateFile(path.join(dir, t.file), { profiles: t.profiles, verifyDigest: t.verifyDigest });
    const errs = errorsOf(r);
    let ok; let detail = '';
    if (t.expect === 'valid') {
      const missing = missingWarning(t, r);
      ok = errs.length === 0 && missing === undefined;
      if (!ok) detail = errs.length ? formatDiag(errs[0]) : `expected warning ${missing}, but it was not reported`;
    } else {
      const hit = errs.filter(e => e.code === t.code && (t.path === undefined || e.path === t.path || e.path.startsWith(t.path + '/')));
      const stray = errs.filter(e => e.code.split('.')[0] !== t.code.split('.')[0]);
      ok = hit.length > 0 && stray.length === 0;
      if (!ok) detail = errs.length ? `expected ${t.code} at ${t.path ?? '*'}, got: ${errs.map(e => `${e.code} ${e.path}`).join('; ')}` : `expected ${t.code} at ${t.path ?? '*'}, but the manifest was accepted`;
    }
    results.push({ id: prefix + t.id, file: prefix + t.file, section: t.section, expect: t.expect, ok, detail });
  }

  // every file in valid/ and invalid/ must be indexed
  for (const sub of ['valid', 'invalid']) {
    for (const f of fs.readdirSync(path.join(dir, sub))) {
      const rel = `${sub}/${f}`;
      if (!listed.has(rel)) results.push({ id: prefix + rel, file: prefix + rel, section: '', expect: sub, ok: false, detail: 'file is not listed in index.json' });
    }
  }

  // the examples of the specification must validate
  const exDir = path.join(root, 'spec', version, 'examples');
  const nonManifests = new Set(index.nonManifestExamples ?? []);
  for (const f of fs.readdirSync(exDir).sort()) {
    if (!/\.ya?ml$|\.json$/.test(f)) continue;
    const id = `example:${prefix}${f}`;
    const file = `spec/${version}/examples/${f}`;
    if (nonManifests.has(f)) { results.push({ id, file, section: 'examples', expect: 'skipped', ok: true, detail: 'not a manifest (event stream, record or statement)' }); continue; }
    const errs = errorsOf(validateFile(path.join(exDir, f)));
    results.push({ id, file, section: 'examples', expect: 'valid', ok: errs.length === 0, detail: errs[0] ? formatDiag(errs[0]) : '' });
  }

  return { index, results };
}

// Older versions stay convertible: the manifest examples and valid cases of every older version
// must validate after migration to every later target of `migrate` (spec v1alpha5 section 14).
// Under the security profile v1alpha5 requires pins that migration cannot add (spec 3.13); that
// one diagnostic is expected and reported by `migrate` as a note.
const UNMIGRATABLE_CODES = new Set(['security.reference-pin']);

/** Migrates every manifest of a file to `target` and validates the result. */
function migratedResult({ id, file, profiles, target }) {
  const loaded = loadManifests(fs.readFileSync(path.join(root, file), 'utf8'));
  if (loaded.some(l => l.value === undefined)) return { id, file, section: '14', expect: 'valid', ok: false, detail: 'not a valid YAML manifest file' };
  const docs = loaded.map(({ value }) => stringify(MIGRATIONS[target](value).document, { lineWidth: 0 }));
  // Digests are not verified: migration changes the digest input, `migrate` asks to recompute it.
  const errs = errorsOf(validateText(docs.join('---\n'), file, { profiles })).filter(e => !UNMIGRATABLE_CODES.has(e.code));
  return { id, file, section: '14', expect: 'valid', ok: errs.length === 0, detail: errs[0] ? formatDiag(errs[0]) : '' };
}

/** The `migrate:` cases of one target. The newest target keeps the plain `migrate:` prefix. */
function migratedExampleResults(target) {
  const label = target === DEFAULT_MIGRATION_TARGET ? 'migrate' : `migrate-to-${target}`;
  const results = [];
  for (const version of VERSIONS.slice(0, VERSIONS.indexOf(target))) {
    const dir = suiteDir(version);
    const index = JSON.parse(fs.readFileSync(path.join(dir, 'index.json'), 'utf8'));
    const nonManifests = new Set(index.nonManifestExamples ?? []);
    const exDir = path.join(root, 'spec', version, 'examples');
    for (const f of fs.readdirSync(exDir).filter(f => /\.ya?ml$|\.json$/.test(f) && !nonManifests.has(f)).sort()) {
      results.push(migratedResult({ id: `${label}:${version}/${f}`, file: `spec/${version}/examples/${f}`, target }));
    }
    // The valid cases of the suite exercise what the examples do not: x- fields, owner shorthand,
    // plain policy conditions, shorthands and durations.
    for (const t of index.tests.filter(t => t.expect === 'valid')) {
      results.push(migratedResult({ id: `${label}:${version}/${t.file}`, file: path.relative(root, path.join(dir, t.file)), profiles: t.profiles, target }));
    }
  }
  return results;
}

function runSuite({ json }) {
  const runs = VERSIONS.map(runVersion);
  const crdProblems = checkCrds();
  const results = [
    ...runs.flatMap(r => r.results),
    ...Object.keys(MIGRATIONS).flatMap(migratedExampleResults),
    ...specBlockResults({ root, version: SPEC_TEXT_VERSION, validate: validateText }),
    ...useCaseResults({ root, validate: validateText, load: loadManifests }),
    { id: 'crd:v1alpha3,v1alpha4,v1alpha5,v1', file: 'schema/crd', section: '3.10', expect: 'fresh', ok: crdProblems.length === 0, detail: crdProblems.join('; ') },
  ];
  const failed = results.filter(r => !r.ok);
  if (json) {
    const { suite, version } = runs[0].index;
    console.log(JSON.stringify({ awp: VERSIONS, suite, version, total: results.length, passed: results.length - failed.length, failed: failed.length, results }, null, 2));
  } else {
    for (const r of results) console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.id}${r.detail && !r.ok ? `\n      ${r.detail}` : ''}`);
    console.log(`\n${results.length - failed.length}/${results.length} passed, ${failed.length} failed`);
  }
  return failed.length === 0 ? 0 : 1;
}

/** Print the `target` form of every manifest in a file of an older version; review notes go to stderr. */
function migrateFile(file, target) {
  const text = fs.readFileSync(file, 'utf8');
  const header = text.match(/^(#[^\n]*\n)*/)[0];
  const loaded = loadManifests(text);
  if (loaded.some(l => l.value === undefined)) {
    console.error(`${file}: not a valid YAML manifest file`);
    return 1;
  }
  const docs = [];
  for (const { value } of loaded) {
    let migrated;
    try { migrated = MIGRATIONS[target](value); } catch (e) {
      console.error(`${file}: cannot migrate to ${target}: ${e.message}`);
      return 1;
    }
    const { document, notes } = migrated;
    for (const n of notes) console.error(`${file}: ${n}`);
    if (document.spec.integrity) console.error(`${file}: spec.integrity.digest must be recomputed (spec 9.1)`);
    docs.push(stringify(document, { lineWidth: 0 }));
  }
  process.stdout.write(header + docs.join('---\n'));
  return 0;
}

/** Validates the files and prints the diagnostics. Returns the exit code. */
function checkFiles(files, { profiles, verifyDigest, json }) {
  const results = files.map(f => validateFile(f, { profiles, verifyDigest }));
  const all = results.flatMap(r => r.diagnostics);
  const bad = results.some(r => errorsOf(r).length > 0);
  if (json) console.log(JSON.stringify({ valid: !bad, diagnostics: all }, null, 2));
  else {
    for (const d of all) console.log(formatDiag(d));
    console.log(bad ? 'invalid' : 'valid');
  }
  return bad ? 1 : 0;
}

const USAGE_ERROR = 2;

function main(argv) {
  const [cmd, ...rest] = argv;
  const o = parseArgs(rest);
  if (cmd === 'run') return runSuite(o);
  if (cmd === 'check' && o._.length) return checkFiles(o._, o);
  if (cmd === 'migrate' && o._.length === 1) return migrateFile(o._[0], o.to);
  console.error('usage: awp-check.mjs check [--profiles a,b] [--verify-digest] [--json] <file...> | run [--json] | migrate [--to <version>] <file>');
  return USAGE_ERROR;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  // Not process.exit(): it ends the process before a pipe has taken all of stdout, which cut the
  // JSON report of `run --json`. The exit code is set and the process ends when stdout is drained.
  process.exitCode = main(process.argv.slice(2));
}
