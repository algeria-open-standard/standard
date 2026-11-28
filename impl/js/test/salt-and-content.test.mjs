// Two rules of the core that bear on every format:
// - a part that may be withheld bears a salt, so that its content cannot be
//   found by trying values against the digest the header keeps (core, 3.4);
// - a reader that does not hold the rules of a format says that the content
//   was not checked, and gives the answers of the core (core, 5, rule 6).
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { test } from 'node:test'

import { FORMATS_HELD, judge } from '../src/check.mjs'
import { append, newSalt, open, withhold, withSalts } from '../src/container.mjs'
import { json, partValidator, read, root, schemaFiles, validator, vectorsOf } from './support.mjs'

const cli = path.join(root, 'impl', 'js', 'src', 'cli.mjs')
const formats = json('registry', 'formats.json').formats
const digest = (bytes) => `sha-256:${createHash('sha256').update(bytes).digest('hex')}`
const example = (format, name) => read('formats', format, 'examples', name)

/** The first segment of an example, written out as the folder `aos add` reads, with the issuer of its header. */
function folderOf(format, name) {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'aos-salt-'))
  const [segment] = open(example(format, name)).segments
  for (const [file, data] of segment.files) {
    if (file === 'segment.json' || file === 'seals.json') continue
    mkdirSync(path.dirname(path.join(dir, 'in', file)), { recursive: true })
    writeFileSync(path.join(dir, 'in', file), data)
  }
  writeFileSync(path.join(dir, 'issuer.json'), JSON.stringify(JSON.parse(segment.files.get('segment.json')).issuer))
  return { dir, folder: path.join(dir, 'in'), issuer: path.join(dir, 'issuer.json'), files: segment.files }
}
const jsonParts = (bytes) => [...open(bytes).segments[0].files].filter(([name]) => name.startsWith('parts/')).map(([name, data]) => [name, JSON.parse(data.toString('utf8')), data])

test('a salt has one form, in the types: 128 bits at least in base64url, and no schema writes it again', () => {
  const salt = validator('urn:aos:common:0.1:types#/$defs/salt')
  assert.ok(salt(newSalt()))
  assert.equal(Buffer.from(newSalt(), 'base64url').length, 16)
  assert.notEqual(newSalt(), newSalt())
  for (const bad of ['', 'too-short', 'a'.repeat(21), 'a'.repeat(129), 'not base64url+/=======', 12]) assert.equal(salt(bad), false, String(bad))
  for (const [file, schema] of [...schemaFiles('common', 'schema'), ...schemaFiles('formats')]) {
    if (schema.$id === 'urn:aos:common:0.1:types') continue
    const walk = (node, at) => {
      if (!node || typeof node !== 'object') return
      if (typeof node.pattern === 'string') assert.ok(!node.pattern.includes('{22,'), `${file}${at}: the form of a salt is written again`)
      for (const [key, value] of Object.entries(node)) walk(value, `${at}/${key}`)
    }
    walk(schema, '')
  }
})

test('every part of every format accepts a salt, of the common form; the parts 0.1 of .hr, written before it, have none', () => {
  let seen = 0
  for (const format of formats) {
    const dir = format.id === 'hr' ? ['formats', 'hr', 'schema', '0.2'] : [format.path, 'schema']
    for (const [file, schema] of schemaFiles(...dir)) {
      assert.deepEqual(schema.properties.salt?.$ref, 'urn:aos:common:0.1:types#/$defs/salt', `${file} accepts a salt of the common form`)
      assert.ok(!schema.required.includes('salt'), `${file}: a salt is asked of a writer, never required of a file`)
      seen++
    }
  }
  assert.equal(seen, 17)
  for (const [file, schema] of schemaFiles('formats', 'hr', 'schema', '0.1')) assert.equal(schema.properties.salt, undefined, file)
})

test('with a salt, a part that is the same twice has two digests; without one, a guess of a withheld part is confirmed by the header', () => {
  const { files } = folderOf('hr', 'amine-benali-2026-parts-0.2.hr')
  const parts = [...files].filter(([name]) => name.startsWith('parts/')).map(([name, data]) => ({ path: name, type: JSON.parse(data.toString('utf8')).type, mediaType: 'application/json', data }))
  const once = withSalts(parts)
  const twice = withSalts(parts)
  assert.deepEqual(once.salted, parts.map((p) => p.path), 'every part in JSON is given one')
  for (const [i, part] of once.parts.entries()) {
    const value = JSON.parse(part.data.toString('utf8'))
    assert.deepEqual(Object.keys(value).slice(0, 3), ['type', 'version', 'salt'], `${part.path}: the salt is written after the version`)
    assert.ok(partValidator(value.type, value.version)(value), `${part.path} still fits its schema`)
    const { salt, ...rest } = value
    assert.deepEqual(rest, JSON.parse(parts[i].data.toString('utf8')), `${part.path}: nothing else changes`)
    assert.notEqual(digest(part.data), digest(twice.parts[i].data), `${part.path}: the same content, another digest`)
  }
  // a part that has a salt keeps it; an attached file is left as it is
  const kept = withSalts([...once.parts, { path: 'files/a.pdf', type: 'file', mediaType: 'application/pdf', data: Buffer.from('%PDF-1.4') }])
  assert.deepEqual(kept.salted, [])
  assert.ok(kept.parts.at(-1).data.equals(Buffer.from('%PDF-1.4')))
  // which parts are given one is the caller's choice
  assert.deepEqual(withSalts(parts, { want: (p) => p.path === 'parts/identity.json' }).salted, ['parts/identity.json'])

  // the weakness itself: the copy of a file without salts still holds the digest of what was withheld,
  // and whoever writes out the right content finds that digest
  const whole = example('hr', 'amine-benali-2026-parts-0.2.hr')
  const [segment] = open(whole).segments
  const target = [...segment.files.keys()].find((name) => name.startsWith('parts/payroll/'))
  const copy = withhold(whole, [{ sequence: 1, path: target }])
  const header = JSON.parse(open(copy).segments[0].files.get('segment.json'))
  assert.ok(!open(copy).segments[0].files.has(target), 'the part is withheld')
  assert.equal(header.parts.find((p) => p.path === target).digest, digest(segment.files.get(target)), 'a right guess is confirmed by the header of the copy')
})

test('aos add gives a salt to each part 0.2 of a .hr, to no part when told not to, and to the parts of another format when asked', () => {
  const hr = folderOf('hr', 'amine-benali-2026-parts-0.2.hr')
  const out = (dir, name) => path.join(dir, name)
  const run = (...args) => execFileSync(process.execPath, [cli, ...args], { stdio: ['ignore', 'pipe', 'pipe'] })

  run('add', '--dir', hr.folder, '--issuer', hr.issuer, '--out', out(hr.dir, 'salted.hr'))
  const salted = jsonParts(readFileSync(out(hr.dir, 'salted.hr')))
  assert.ok(salted.length >= 4)
  for (const [name, value] of salted) assert.match(value.salt, /^[A-Za-z0-9_-]{22}$/, name)
  assert.equal(new Set(salted.map(([, value]) => value.salt)).size, salted.length, 'no two parts share a salt')
  const report = judge(readFileSync(out(hr.dir, 'salted.hr')))
  assert.deepEqual([report.valid, report.content, report.findings.filter((f) => f.level === 'error')], [true, 'checked', []])

  run('add', '--dir', hr.folder, '--issuer', hr.issuer, '--out', out(hr.dir, 'plain.hr'), '--no-salt')
  for (const [name, , data] of jsonParts(readFileSync(out(hr.dir, 'plain.hr')))) assert.ok(data.equals(hr.files.get(name)), `${name} is written as it was`)

  // a part 0.1 of a .hr has no place for a salt: it is never given one
  const old = folderOf('hr', 'amine-benali-2026.hr')
  run('add', '--dir', old.folder, '--issuer', old.issuer, '--out', out(old.dir, 'old.hr'))
  for (const [name, value, data] of jsonParts(readFileSync(out(old.dir, 'old.hr')))) {
    assert.equal(value.salt, undefined, name)
    assert.ok(data.equals(old.files.get(name)), name)
  }

  const firm = folderOf('firm', 'atlas-conseil-2026.firm')
  run('add', '--format', 'firm', '--dir', firm.folder, '--issuer', firm.issuer, '--out', out(firm.dir, 'plain.firm'))
  for (const [name, value] of jsonParts(readFileSync(out(firm.dir, 'plain.firm')))) assert.equal(value.salt, undefined, name)
  run('add', '--format', 'firm', '--dir', firm.folder, '--issuer', firm.issuer, '--out', out(firm.dir, 'salted.firm'), '--salt')
  for (const [name, value] of jsonParts(readFileSync(out(firm.dir, 'salted.firm')))) assert.match(value.salt, /^[A-Za-z0-9_-]{22}$/, name)
  assert.deepEqual(judge(readFileSync(out(firm.dir, 'salted.firm'))).findings.filter((f) => f.level === 'error'), [])

  assert.throws(() => run('add', '--dir', hr.folder, '--issuer', hr.issuer, '--out', out(hr.dir, 'x.hr'), '--salt', '--no-salt'))
})

test('a reader that holds the rules of a format says so, and every example is read with its content checked', () => {
  assert.deepEqual(FORMATS_HELD, formats.map((f) => f.id), 'the reference holds the rules of every format of the registry')
  for (const format of formats) {
    const { dir, trust, vectors } = vectorsOf(format.id)
    for (const v of vectors) {
      const report = judge(read(dir, v.file), { trust })
      assert.equal(report.content, 'checked', `${format.id}/${v.file}`)
      assert.ok(!report.findings.some((f) => f.code === 'content-not-checked'), `${format.id}/${v.file}`)
    }
  }
})

test('of a format whose rules it does not hold, a reader gives the answers of the core and says that the content was not checked', () => {
  const [segment] = open(example('hr', 'amine-benali-2026.hr')).segments
  const issuer = JSON.parse(segment.files.get('segment.json')).issuer
  const key = json('formats', 'hr', 'examples', 'keys', 'atlas-conseil.test-key.json')
  const trust = json('formats', 'hr', 'examples', 'trust.json')
  // a format of a vendor's own, whose part states something no rule of this reader can judge
  const stock = { path: 'parts/stock.json', type: 'x-acme.stock', mediaType: 'application/json', data: Buffer.from(JSON.stringify({ type: 'x-acme.stock', version: '0.1', items: 'whatever a vendor writes' }) + '\n') }
  const write = (keys) => append(null, { format: { id: 'x-acme-stock', version: '0.1' }, issuer, producer: { name: 'a vendor', version: '1' }, createdAt: '2026-06-30T15:00:00Z', id: 'urn:uuid:5b1c2d3e-00aa-4a00-8000-0000000000aa', keys, parts: [stock] })

  const sealed = judge(write([{ jwk: key, kind: 'seal', role: 'issuer' }]), { trust })
  assert.deepEqual([sealed.format, sealed.content], ['x-acme-stock', 'not-checked'])
  assert.deepEqual([sealed.valid, sealed.sealed, sealed.integrity, sealed.chain, sealed.origin], [true, 'all', 'intact', 'complete', 'known'], 'the answers of the core are given all the same')
  assert.deepEqual(sealed.findings.map((f) => [f.level, f.code]), [['warning', 'content-not-checked']])

  const unsealed = judge(write([]), { trust })
  assert.deepEqual([unsealed.valid, unsealed.sealed, unsealed.content], [true, 'none', 'not-checked'])
  assert.deepEqual(unsealed.findings.map((f) => f.code).sort(), ['content-not-checked', 'unsealed'])

  // the tool says it before anything else, and its exit code is the one of the core's answers
  const dir = mkdtempSync(path.join(os.tmpdir(), 'aos-content-'))
  writeFileSync(path.join(dir, 'stock.aos'), write([]))
  let said = ''
  try {
    execFileSync(process.execPath, [cli, 'verify', path.join(dir, 'stock.aos')], { stdio: ['ignore', 'pipe', 'pipe'] })
    assert.fail('an unsealed file leaves with code 3')
  } catch (err) {
    assert.equal(err.status, 3)
    said = err.stdout.toString('utf8')
  }
  const lines = said.split('\n')
  assert.match(lines[0], /valid, NOT SEALED/)
  assert.match(lines[1], /^CONTENT NOT CHECKED: this tool does not hold the rules of the format "x-acme-stock"/)
})
