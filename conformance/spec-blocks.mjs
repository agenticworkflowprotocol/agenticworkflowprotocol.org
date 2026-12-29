// The complete manifests in the text of a specification must validate, so that the text never
// shows a manifest that its own schema and rules reject. A ```yaml block is a complete manifest if
// it has the top-level keys `apiVersion` and `kind`; every other block is a fragment (a list of
// steps, a single field) and is skipped, because a fragment has no context to validate it in.

import fs from 'node:fs';
import path from 'node:path';

const YAML_FENCE = /^(\s*)```ya?ml\s*$/;
const FENCE_END = /^\s*```\s*$/;
const isCompleteManifest = text => /^apiVersion:/m.test(text) && /^kind:/m.test(text);

// Blocks that are valid only under some profiles, by `<kind>/<metadata.name>`. Every entry needs a
// reason; a block that is not listed must validate under all profiles.
const BLOCK_PROFILES = {
  // Section 3.2 shows the smallest manifest. It has no spec.classification, which only the
  // governance profile requires (section 7.1).
  'Workflow/hello': ['core'],
};

/** `<kind>/<metadata.name>` of a complete manifest block. */
function blockKey(text) {
  const kind = /^kind:\s*(\S+)/m.exec(text)?.[1];
  const name = /^metadata:\n(?:[ \t]+.*\n)*?[ \t]+name:\s*(\S+)/m.exec(text)?.[1];
  return `${kind}/${name}`;
}

/** The YAML code blocks of a Markdown text: { line, text }, `line` being the first content line. */
export function yamlBlocks(markdown) {
  const lines = markdown.split('\n');
  const blocks = [];
  for (let i = 0; i < lines.length; i++) {
    const fence = YAML_FENCE.exec(lines[i]);
    if (!fence) continue;
    const end = lines.findIndex((l, j) => j > i && FENCE_END.test(l));
    if (end === -1) break;
    // a block inside a list item is indented like its fence
    const body = lines.slice(i + 1, end).map(l => l.slice(fence[1].length));
    blocks.push({ line: i + 2, text: body.join('\n') });
    i = end;
  }
  return blocks;
}

/**
 * Validates the complete manifests of spec/<version>/README.md.
 * @param {{root: string, version: string, validate: (text: string, file: string, opts: object) => {diagnostics: object[]}}} o
 * @returns {{id: string, file: string, section: string, expect: string, ok: boolean, detail: string}[]}
 */
export function specBlockResults({ root, version, validate }) {
  const file = `spec/${version}/README.md`;
  const blocks = yamlBlocks(fs.readFileSync(path.join(root, file), 'utf8')).filter(b => isCompleteManifest(b.text));
  const results = blocks.map(({ line, text }) => {
    const profiles = BLOCK_PROFILES[blockKey(text)];
    const errors = validate(text, `${file}:${line}`, { profiles }).diagnostics.filter(d => d.severity === 'error');
    const detail = errors.map(e => `${e.code} ${e.path}: ${e.message}`).join('; ');
    return { id: `spec-text:${version}/README.md:${line}`, file, section: 'text', expect: 'valid', ok: errors.length === 0, detail };
  });
  // A run that finds nothing means the blocks are no longer recognized, not that all are valid.
  if (results.length === 0) results.push({ id: `spec-text:${version}/README.md`, file, section: 'text', expect: 'valid', ok: false, detail: 'no complete manifest found in the specification text' });
  return results;
}
