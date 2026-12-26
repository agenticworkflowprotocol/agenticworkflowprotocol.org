// The use cases in examples/use-cases/ are complete sets of manifests: a workflow with the agents,
// models, policies, child workflows and the run it refers to. Each manifest must validate with its
// digest verified, and every reference must point at a manifest of the same directory with the
// version and the digest that manifest really has. The checker validates one manifest at a time
// and cannot follow a reference to another file, so a stale digest in a reference would otherwise
// go unnoticed until a runtime rejects the start (spec 3.13).

import fs from 'node:fs';
import path from 'node:path';
import { manifestDigest } from './semantic.mjs';

const USE_CASES_DIR = 'examples/use-cases';
const MANIFEST_FILE = /\.ya?ml$/;

const listOf = value => (Array.isArray(value) ? value : []);
const keyOf = (kind, name) => `${kind}/${name}`;

/** A reference in the form the checks need: the kind and name it points at, and its assertions. */
function reference(kind, target, where) {
  if (target === null || typeof target !== 'object') return [];
  // A workflow step names its child in `ref`; every other reference uses `name`.
  const name = kind === 'Workflow' && target.ref !== undefined ? target.ref : target.name;
  return [{ kind, name, version: target.version, digest: target.digest, where }];
}

/** The model of an agent entry or of an Agent manifest. */
const modelReference = (agent, where) => reference('Model', agent?.model?.ref, `${where}.model.ref`);

/** The references of one manifest to other manifests (spec 3.13, 5.6.6, 10.8). */
export function manifestReferences(doc) {
  const spec = doc.spec ?? {};
  if (doc.kind === 'WorkflowRun') return reference('Workflow', spec.workflowRef, 'spec.workflowRef');
  const policies = listOf(spec.policies?.include)
    .flatMap((policy, i) => reference('Policy', policy, `spec.policies.include[${i}]`));
  if (doc.kind === 'Agent') return [...modelReference(spec, 'spec'), ...policies];
  if (doc.kind !== 'Workflow') return policies;
  const agents = listOf(spec.agents).flatMap((agent, i) => [
    ...reference('Agent', agent.ref, `spec.agents[${i}].ref`),
    ...modelReference(agent, `spec.agents[${i}]`),
  ]);
  const children = listOf(spec.workflow)
    .flatMap((step, i) => reference('Workflow', step.workflow, `spec.workflow[${i}].workflow`));
  return [...agents, ...policies, ...children];
}

/** Why a reference does not hold in its directory, or undefined if it does. */
function referenceProblem(ref, manifests) {
  const target = manifests.get(keyOf(ref.kind, ref.name));
  if (target === undefined) return `${ref.where}: no ${ref.kind} "${ref.name}" in this directory`;
  // A range is allowed on a workflow step (spec 5.6.6); the use cases pin exact versions, and an
  // exact comparison is what finds a version that was raised in one file only.
  if (ref.version !== undefined && ref.version !== target.spec?.version) {
    return `${ref.where}: version ${ref.version}, but ${ref.kind} "${ref.name}" has ${target.spec?.version}`;
  }
  const digest = manifestDigest(target);
  if (ref.digest !== undefined && ref.digest !== digest) {
    return `${ref.where}: digest ${ref.digest}, but ${ref.kind} "${ref.name}" has ${digest}`;
  }
  return undefined;
}

/** The first manifest of every YAML file of a directory: { file, text, doc }. */
function readManifests(dir, load) {
  return fs.readdirSync(dir).filter(f => MANIFEST_FILE.test(f)).sort().map(file => {
    const text = fs.readFileSync(path.join(dir, file), 'utf8');
    return { file, text, doc: load(text)[0]?.value };
  });
}

/** The results of one use case directory. */
function directoryResults({ root, name, validate, load }) {
  const entries = readManifests(path.join(root, USE_CASES_DIR, name), load);
  const manifests = new Map(entries.filter(e => e.doc).map(e => [keyOf(e.doc.kind, e.doc.metadata?.name), e.doc]));
  return entries.map(({ file, text, doc }) => {
    const relative = `${USE_CASES_DIR}/${name}/${file}`;
    const errors = validate(text, relative, { verifyDigest: true }).diagnostics
      .filter(d => d.severity === 'error')
      .map(e => `${e.code} ${e.path}: ${e.message}`);
    // References are only read from a manifest that validates: their shape is then known.
    const stale = errors.length === 0 && doc
      ? manifestReferences(doc).map(ref => referenceProblem(ref, manifests)).filter(Boolean)
      : [];
    const problems = [...errors, ...stale];
    return { id: `use-case:${name}/${file}`, file: relative, section: 'examples', expect: 'valid', ok: problems.length === 0, detail: problems.join('; ') };
  });
}

/**
 * Validates the manifests of every use case under all profiles, with digests verified, and checks
 * the references between the manifests of each directory.
 * @param {{root: string, validate: (text: string, file: string, opts: object) => {diagnostics: object[]}, load: (text: string) => {value: object}[]}} o
 * @returns {{id: string, file: string, section: string, expect: string, ok: boolean, detail: string}[]}
 */
export function useCaseResults({ root, validate, load }) {
  const base = path.join(root, USE_CASES_DIR);
  const names = fs.readdirSync(base, { withFileTypes: true }).filter(e => e.isDirectory()).map(e => e.name).sort();
  const results = names.flatMap(name => directoryResults({ root, name, validate, load }));
  // A run that finds nothing means the directory moved, not that every use case is valid.
  if (results.length === 0) results.push({ id: 'use-case:', file: USE_CASES_DIR, section: 'examples', expect: 'valid', ok: false, detail: 'no use case manifest found' });
  return results;
}
