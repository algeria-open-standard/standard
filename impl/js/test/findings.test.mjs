// The registry of findings (registry/findings.json) and the reference
// implementation are held to each other, in both directions: every code a
// reader can report is listed with its level, and every code listed is one
// that some rule reports. The codes are collected from the source of the
// implementation itself, where each finding names its level and its code in
// full; they are not copied here by hand.
import assert from 'node:assert/strict'
import { existsSync, readdirSync } from 'node:fs'
import path from 'node:path'
import { test } from 'node:test'

import { json, read, root } from './support.mjs'

const registry = json('registry', 'findings.json')
const listed = new Map(registry.codes.map((c) => [c.code, c]))

// The files a verdict is made in. The tool only prints findings, and the stand-in directory answers
// requests with its own error codes, which are those of the wire protocol (spec/trust.md, 5.8), not findings.
const SOURCES = readdirSync(path.join(root, 'impl', 'js', 'src')).filter((f) => f.endsWith('.mjs') && !['cli.mjs', 'directory.mjs'].includes(f))
// the two ways the implementation writes a finding: note('error', 'code', …) or say(…), and { level: 'error', code: 'code', … }
const REPORTED = [/\b(?:note|say)\(\s*'(error|warning)',\s*'([a-z][a-z0-9-]*)'/g, /\blevel:\s*'(error|warning)',\s*code:\s*'([a-z][a-z0-9-]*)'/g]

/** Every finding the source can report: code -> the levels it is reported with, and the files that report it. */
function reported() {
  const found = new Map()
  for (const file of SOURCES) {
    const text = read('impl', 'js', 'src', file).toString('utf8')
    for (const pattern of REPORTED) {
      for (const [, level, code] of text.matchAll(pattern)) {
        const entry = found.get(code) ?? { levels: new Set(), files: new Set() }
        entry.levels.add(level)
        entry.files.add(file)
        found.set(code, entry)
      }
    }
  }
  return found
}

test('no finding is reported with a code or a level built at run time: each names both in full', () => {
  for (const file of SOURCES) {
    const text = read('impl', 'js', 'src', file).toString('utf8')
    // a call that reports a finding and whose level or code is not a plain string
    for (const [call] of text.matchAll(/\b(?:note|say)\(\s*[^)\n]{0,80}/g)) {
      if (/^(?:note|say)\(\s*'(error|warning)',\s*'[a-z][a-z0-9-]*'/.test(call)) continue
      // findings made elsewhere and passed on as they are (the time of a seal, in container.mjs) keep their own code
      if (/^(?:note|say)\(\s*f\.level,\s*f\.code\b/.test(call)) continue
      // the definition of the function itself
      if (/^(?:note|say)\(\s*level,\s*code\b/.test(call)) continue
      assert.fail(`${file}: a finding is reported without its level and code in full: ${call.trim()}`)
    }
    assert.ok(!/code:\s*`/.test(text), `${file}: a code is built from a template`)
  }
})

test('every code the reference implementation can report is in the registry, with the level it is reported with', () => {
  for (const [code, { levels, files }] of reported()) {
    const entry = listed.get(code)
    assert.ok(entry, `${code} (reported by ${[...files].join(', ')}) is not in registry/findings.json`)
    assert.deepEqual([...levels], [entry.level], `${code}: reported as ${[...levels].join(' and ')}, listed as ${entry.level}; a code has one level`)
  }
})

test('every code of the registry is one that a rule of the reference implementation reports', () => {
  const found = reported()
  for (const code of listed.keys()) assert.ok(found.has(code), `${code} is listed in registry/findings.json and no rule reports it`)
  assert.equal(listed.size, found.size)
})

test('the registry has the shape of the other vocabularies, and each code says where its rule is written', () => {
  assert.ok(typeof registry.about === 'string' && typeof registry.version === 'string' && Array.isArray(registry.codes))
  assert.equal(registry.codes.length, listed.size, 'a code is listed once')
  const formats = json('registry', 'formats.json').formats.map((f) => f.id)
  assert.deepEqual(registry.layers, ['core', 'seals', 'trust', 'common', ...formats], 'the layers are the core, the seals, trust, the common blocks, and every format of the registry')
  for (const c of registry.codes) {
    assert.match(c.code, /^[a-z][a-z0-9-]*$/, c.code)
    assert.ok(['error', 'warning'].includes(c.level), `${c.code}: ${c.level}`)
    assert.ok(registry.layers.includes(c.layer), `${c.code}: layer ${c.layer}`)
    assert.ok(c.label?.en && c.label?.ar, `${c.code} has a meaning in English and in Arabic`)
    // a code of a format bears the name of the format; the shared ones are defined once, in the common blocks
    if (formats.includes(c.layer)) assert.ok(c.code.startsWith(`${c.layer}-`), `${c.code} is a code of .${c.layer}`)
    else for (const f of formats) assert.ok(!c.code.startsWith(`${f}-`), `${c.code} bears the name of a format and is listed under ${c.layer}`)
    // the document exists, and holds a section of that number
    assert.ok(existsSync(path.join(root, c.defined.document)), `${c.code}: ${c.defined.document}`)
    const text = read(c.defined.document).toString('utf8')
    const number = c.defined.section.replace(/\./g, '\\.')
    assert.match(text, new RegExp(`^#{2,4} ${number}[. ]`, 'm'), `${c.code}: ${c.defined.document} has no section ${c.defined.section}`)
    // a format and the common blocks write the code itself where they state its rule
    if (formats.includes(c.layer) || c.layer === 'common') assert.ok(text.includes(`\`${c.code}\``), `${c.code} is not written in ${c.defined.document}`)
  }
  for (const shared of ['identifier-form', 'code-unknown']) assert.equal(listed.get(shared).layer, 'common', `${shared} is defined once, in the common blocks`)
})

test('the findings of every test vector are codes of the registry, at their level', () => {
  for (const format of json('registry', 'formats.json').formats) {
    const { vectors } = json(format.path, 'examples', 'vectors.json')
    for (const v of vectors) {
      for (const f of v.expect.findings) {
        assert.ok(listed.has(f.code), `${format.id}/${v.file}: ${f.code} is not in the registry`)
        assert.equal(f.level, listed.get(f.code).level, `${format.id}/${v.file}: ${f.code}`)
      }
    }
  }
})

test('the documents that state the rules name the registry', () => {
  for (const doc of ['spec/core.md', 'common/README.md', 'formats/hr/README.md', 'formats/firm/README.md', 'formats/books/README.md', 'formats/invoice/README.md']) {
    assert.ok(read(doc).toString('utf8').includes('registry/findings.json'), `${doc} does not name registry/findings.json`)
  }
})
