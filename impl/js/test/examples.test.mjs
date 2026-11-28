// The published examples are the test vectors of the standard: any other
// implementation must reach the same verdicts on the same files. This test
// also holds the schemas to the examples, and the examples to the schemas.
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

import Ajv2020 from 'ajv/dist/2020.js'
import addFormats from 'ajv-formats'

import { open, sealLast, sealsOf, verify } from '../src/container.mjs'
import { checkHr } from '../src/hr.mjs'
import { keyId } from '../src/seal.mjs'
import { checkReceipt, checkReceiptAgainstLog, sealFingerprint, witnessRequest } from '../src/witness.mjs'
import { holdToVectors } from './support.mjs'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..')
const read = (...p) => readFileSync(path.join(root, ...p))
const json = (...p) => JSON.parse(read(...p).toString('utf8'))
const examples = path.join('formats', 'hr', 'examples')
const trust = json(examples, 'trust.json')

const ajv = new Ajv2020({ allErrors: true, strict: true })
addFormats(ajv)
const schema = (...p) => ajv.compile(json(...p))
const segmentSchema = schema('spec', 'schema', 'segment.schema.json')
const sealsFile = json('spec', 'schema', 'seals.schema.json')
const sealsSchema = ajv.compile(sealsFile)
const def = (name) => ajv.compile({ ...sealsFile.$defs[name], $id: `urn:aos:spec:0.3:seals:${name}` })
const protectedSchema = def('protectedHeader')
const receiptSchemas = { header: def('receiptHeader'), payload: def('receiptPayload') }
const requestSchemas = { header: def('witnessRequestHeader'), payload: def('witnessRequestPayload') }
const logEntrySchema = def('logEntryWitness')
const decoded = (jws) => jws.split('.').slice(0, 2).map((p) => JSON.parse(Buffer.from(p, 'base64url').toString('utf8')))
// the parts of .hr in each version, by `<type>@<version>`: 0.1 has schemas of its own, 0.2 refers to the common blocks
for (const f of readdirSync(path.join(root, 'common', 'schema'))) ajv.addSchema(json('common', 'schema', f))
const partSchemas = Object.fromEntries(
  readdirSync(path.join(root, 'formats', 'hr', 'schema')).flatMap((version) =>
    readdirSync(path.join(root, 'formats', 'hr', 'schema', version)).map((f) => [`hr.${f.replace('.schema.json', '')}@${version}`, schema('formats', 'hr', 'schema', version, f)]),
  ),
)
const fits = (validate, value, what) => assert.ok(validate(value), `${what}: ${JSON.stringify(validate.errors?.[0])}`)

// the vectors of .hr are also those of the core, the seals and trust: the reference is held to each of them
holdToVectors(test, 'hr', '.hr')

test('the example of 2028 verifies: two companies, one chain, both known to the reader', () => {
  const bytes = read(examples, 'amine-benali-2028.hr')
  const report = verify(bytes, { trust })
  assert.deepEqual([report.valid, report.sealed, report.integrity, report.chain, report.origin, report.findings.length], [true, 'all', 'intact', 'complete', 'known', 0])
  assert.deepEqual(report.segments.map((s) => s.issuer.name), ['SARL Atlas Conseil', 'EURL Numidia Tech'])
  assert.deepEqual(checkHr(bytes), [])
})

test('the example of 2026 is, byte for byte, the first segment of the example of 2028', () => {
  const [before] = open(read(examples, 'amine-benali-2026.hr')).segments
  const [kept] = open(read(examples, 'amine-benali-2028.hr')).segments
  assert.deepEqual([...kept.files.keys()], [...before.files.keys()])
  for (const [name, data] of before.files) assert.ok(kept.files.get(name).equals(data), name)
})

test('the example given without salaries verifies, and says what was withheld', () => {
  const report = verify(read(examples, 'amine-benali-2028-without-payroll.hr'), { trust })
  assert.equal(report.valid, true)
  assert.deepEqual(report.segments.flatMap((s) => s.parts.filter((p) => p.state === 'withheld').map((p) => p.path)), ['parts/payroll/2026.json', 'parts/payroll/2028.json'])
})

test('without the keys of the two companies, the reader learns integrity and nothing of origin', () => {
  const report = verify(read(examples, 'amine-benali-2028.hr'))
  assert.deepEqual([report.valid, report.sealed, report.integrity, report.origin], [true, 'all', 'intact', 'unknown'])
  assert.deepEqual(report.findings.map((f) => f.code), ['origin-unknown', 'origin-unknown'])
})

test('every header, every seal and every part of the examples fits its schema', () => {
  for (const name of readdirSync(path.join(root, examples)).filter((f) => f.endsWith('.hr'))) {
    for (const s of open(read(examples, name)).segments) {
      const header = JSON.parse(s.files.get('segment.json'))
      fits(segmentSchema, header, `${name}, segment ${s.sequence}`)
      // a segment that is not sealed has no seals.json at all
      const seals = s.files.has('seals.json') ? JSON.parse(s.files.get('seals.json')) : { signatures: [] }
      if (s.files.has('seals.json')) fits(sealsSchema, seals, `${name}, seals ${s.sequence}`)
      for (const entry of seals.signatures) {
        fits(protectedSchema, JSON.parse(Buffer.from(entry.protected, 'base64url')), `${name}, protected header ${s.sequence}`)
        // a receipt beside a seal: its header and its payload have their own shapes
        for (const evidence of entry.header?.aosEvidence ?? []) {
          const [header, payload] = decoded(evidence.receipt)
          fits(receiptSchemas.header, header, `${name}, header of the receipt`)
          fits(receiptSchemas.payload, payload, `${name}, payload of the receipt`)
        }
      }
      for (const part of header.parts) {
        if (part.type === 'file' || !s.files.has(part.path)) continue
        const value = JSON.parse(s.files.get(part.path))
        // a part is read with the schema of the version it declares
        const validate = partSchemas[`${part.type}@${value.version}`]
        assert.ok(validate, `no schema for ${part.type} ${value.version}`)
        assert.equal(value.type, part.type)
        fits(validate, value, `${name}, ${s.sequence}/${part.path}`)
      }
    }
  }
})

test('every code of the examples is in the vocabulary, and the registry points at what exists', () => {
  const codes = new Set(json('formats', 'hr', 'vocab', 'pay-elements.json').codes.map((e) => e.code))
  for (const s of open(read(examples, 'amine-benali-2028.hr')).segments) {
    for (const [name, data] of s.files) {
      if (!name.startsWith('parts/payroll/')) continue
      for (const slip of JSON.parse(data).payslips) for (const line of slip.lines) assert.ok(codes.has(line.code) || line.code.startsWith('x-'), line.code)
    }
  }
  const schemes = new Set(json('registry', 'identifier-schemes.json').schemes.map((x) => x.scheme))
  for (const key of trust.keys) for (const id of key.holder.identifiers) assert.ok(schemes.has(id.scheme), id.scheme)
  for (const format of json('registry', 'formats.json').formats) assert.ok(read(format.path, 'README.md').length > 0)
})

// ---- sealing apart from writing: the verdict every implementation must reach on each file ----

const verdict = (name, options = { trust }) => {
  const r = verify(read(examples, name), options)
  return { valid: r.valid, sealed: r.sealed, integrity: r.integrity, chain: r.chain, origin: r.origin, segments: r.segments.map((s) => s.sealing), findings: r.findings.map((f) => `${f.level}:${f.code}:${f.segment}`) }
}

test('the verdicts of the examples: sealed, unsealed, partly sealed, sealed late, seal removed', () => {
  assert.deepEqual(verdict('amine-benali-2030.hr'), { valid: true, sealed: 'all', integrity: 'intact', chain: 'complete', origin: 'known', segments: ['sealed', 'sealed', 'sealed'], findings: [] })
  assert.deepEqual(verdict('amine-benali-2026-unsealed.hr'), { valid: true, sealed: 'none', integrity: 'unproven', chain: 'complete', origin: 'unknown', segments: ['unsealed'], findings: ['warning:unsealed:1'] })
  assert.deepEqual(verdict('amine-benali-2030-mixed.hr'), { valid: true, sealed: 'some', integrity: 'intact', chain: 'complete', origin: 'unknown', segments: ['sealed', 'unsealed', 'sealed'], findings: ['warning:unsealed:2'] })
  assert.deepEqual(verdict('amine-benali-2030-sealed-late.hr'), { valid: true, sealed: 'all', integrity: 'intact', chain: 'complete', origin: 'known', segments: ['sealed', 'sealed', 'sealed'], findings: ['warning:sealed-later:2'] })
  assert.deepEqual(verdict('amine-benali-2030-seal-removed.hr'), { valid: false, sealed: 'some', integrity: 'broken', chain: 'complete', origin: 'unknown', segments: ['sealed', 'unsealed', 'sealed'], findings: ['warning:unsealed:2', 'error:seal-removed:2'] })
  for (const name of ['amine-benali-2030.hr', 'amine-benali-2026-unsealed.hr', 'amine-benali-2030-mixed.hr', 'amine-benali-2030-sealed-late.hr']) assert.deepEqual(checkHr(read(examples, name)), [], name)
})

test('software that does not verify seals reads the same examples, and says what it did not check', () => {
  const level1 = { checkSeals: false }
  assert.deepEqual(verdict('amine-benali-2030.hr', level1), { valid: true, sealed: 'not-checked', integrity: 'unproven', chain: 'complete', origin: 'unknown', segments: ['not-checked', 'not-checked', 'not-checked'], findings: ['warning:seals-not-checked:1', 'warning:seals-not-checked:2', 'warning:seals-not-checked:3'] })
  assert.deepEqual(verdict('amine-benali-2026-unsealed.hr', level1), { valid: true, sealed: 'none', integrity: 'unproven', chain: 'complete', origin: 'unknown', segments: ['unsealed'], findings: ['warning:unsealed:1'] })
  assert.deepEqual(verdict('amine-benali-2030-seal-removed.hr', level1).findings, ['warning:seals-not-checked:1', 'warning:unsealed:2', 'warning:seals-not-checked:3', 'error:seal-removed:2'])
})

test('the unsealed example, sealed afterwards with the key of its issuer, is the example of 2026', () => {
  const unsealed = read(examples, 'amine-benali-2026-unsealed.hr')
  const sealed = sealLast(unsealed, [{ jwk: json(examples, 'keys', 'atlas-conseil.test-key.json'), kind: 'seal', role: 'issuer' }])
  // the header is byte for byte the one written without a seal, and with Ed25519 the whole file is the one sealed at once
  assert.ok(open(sealed).segments[0].files.get('segment.json').equals(open(unsealed).segments[0].files.get('segment.json')))
  assert.ok(sealed.equals(read(examples, 'amine-benali-2026.hr')))
})

test('what each segment of the examples says of the seals of the one before it', () => {
  const said = (name) => open(read(examples, name)).segments.map((s) => JSON.parse(s.files.get('segment.json')).previous?.sealing ?? null)
  assert.deepEqual(said('amine-benali-2030.hr'), [null, 'sealed', 'sealed'])
  assert.deepEqual(said('amine-benali-2030-mixed.hr'), [null, 'sealed', 'unsealed'])
  assert.deepEqual(said('amine-benali-2030-sealed-late.hr'), [null, 'sealed', 'unsealed'])
  assert.deepEqual(said('amine-benali-2030-seal-removed.hr'), [null, 'sealed', 'sealed'])
})

// ---- the time of a seal: proven by a directory, or declared ----

const timed = (name, options = { trust }) => {
  const r = verify(read(examples, name), options)
  return { ...verdict(name, options), times: r.segments.flatMap((s) => s.seals.map((x) => (x.time.status === 'proven' ? `proven:${x.time.at}:${x.time.by.name}:${x.time.log.seq}` : 'declared'))) }
}

test('the verdicts of the examples: a seal witnessed, the seal of a revoked key with and without a receipt, a receipt that is not what it should be', () => {
  assert.deepEqual(timed('amine-benali-2026-witnessed.hr'), { valid: true, sealed: 'all', integrity: 'intact', chain: 'complete', origin: 'known', segments: ['sealed'], findings: [], times: ['proven:2026-06-30T15:00:07Z:AOS test directory:2'] })
  // the key of Hoggar Transport was revoked from 2032-03-01. Its seal of 2031 is believed because a receipt places it before
  assert.deepEqual(timed('amine-benali-2031-revoked-key-witnessed.hr'), { valid: true, sealed: 'all', integrity: 'intact', chain: 'complete', origin: 'known', segments: ['sealed'], findings: ['warning:origin-note:1'], times: ['proven:2031-06-30T10:00:05Z:AOS test directory:4'] })
  // the same seal without its receipt is not believed, whatever date the segment declares
  assert.deepEqual(timed('amine-benali-2031-revoked-key.hr'), { valid: false, sealed: 'all', integrity: 'intact', chain: 'complete', origin: 'refused', segments: ['sealed'], findings: ['error:origin-revoked:1'], times: ['declared'] })
  assert.deepEqual(timed('amine-benali-2026-witness-of-another-seal.hr'), { valid: false, sealed: 'all', integrity: 'broken', chain: 'complete', origin: 'known', segments: ['sealed'], findings: ['error:witness-invalid:1'], times: ['declared'] })
  assert.deepEqual(timed('amine-benali-2026-witness-unknown-directory.hr'), { valid: true, sealed: 'all', integrity: 'intact', chain: 'complete', origin: 'known', segments: ['sealed'], findings: ['warning:witness-unknown:1'], times: ['declared'] })
  for (const name of ['amine-benali-2026-witnessed.hr', 'amine-benali-2031-revoked-key-witnessed.hr', 'amine-benali-2031-revoked-key.hr']) assert.deepEqual(checkHr(read(examples, name)), [], name)
})

test('every seal of the examples that bears no receipt has a declared time, and the verdicts of the earlier examples did not move', () => {
  for (const name of ['amine-benali-2026.hr', 'amine-benali-2028.hr', 'amine-benali-2028-without-payroll.hr', 'amine-benali-2030.hr', 'amine-benali-2030-sealed-late.hr']) {
    const r = timed(name)
    assert.deepEqual([r.valid, r.sealed, r.integrity, r.origin, [...new Set(r.times)]], [true, 'all', 'intact', 'known', ['declared']], name)
  }
})

test('without the directory in its trust store, a verifier takes no receipt for a proof: the seal of the revoked key is refused either way', () => {
  const alone = { trust: { keys: trust.keys } }
  assert.deepEqual(timed('amine-benali-2026-witnessed.hr', alone).findings, ['warning:witness-unknown:1'])
  assert.deepEqual(timed('amine-benali-2031-revoked-key-witnessed.hr', alone).findings, ['warning:witness-unknown:1', 'error:origin-revoked:1'])
})

test('a verifier that received a seal before its key was revoked may believe it on its own record, and says that the record is its own', () => {
  const fingerprintOf = (name) => sealFingerprint(JSON.parse(open(read(examples, name)).segments[0].files.get('seals.json')).signatures[0])
  const revoked = 'amine-benali-2031-revoked-key.hr'
  const fp = fingerprintOf(revoked)
  // received in July 2031; the key of Hoggar Transport is revoked from 2032-03-01
  const before = verify(read(examples, revoked), { trust, received: [{ fingerprint: fp, at: '2031-07-01T08:00:00Z' }] })
  assert.deepEqual([before.valid, before.origin, before.findings.map((f) => `${f.level}:${f.code}`)], [true, 'known', ['warning:origin-note']])
  assert.deepEqual(before.segments[0].seals[0].time, { status: 'received', at: '2031-07-01T08:00:00Z', by: { verifier: true }, declared: '2031-06-30T10:00:00Z' })
  assert.match(before.findings[0].message, /its own record/)
  // the first reception counts: a later one does not move it
  const twice = verify(read(examples, revoked), { trust, received: [{ fingerprint: fp, at: '2032-05-01T00:00:00Z' }, { fingerprint: fp, at: '2031-07-01T08:00:00Z' }] })
  assert.equal(twice.origin, 'known')
  // received after the date of the revocation, or a record of another seal: nothing gained
  assert.deepEqual(timed(revoked, { trust, received: [{ fingerprint: fp, at: '2032-03-01T00:00:00Z' }] }).findings, ['error:origin-revoked:1'])
  assert.deepEqual(timed(revoked, { trust, received: [{ fingerprint: fingerprintOf('amine-benali-2026.hr'), at: '2031-07-01T08:00:00Z' }] }).findings, ['error:origin-revoked:1'])
  // a receipt before the revocation is the better proof: the time stays proven
  const witnessed = 'amine-benali-2031-revoked-key-witnessed.hr'
  assert.deepEqual(timed(witnessed, { trust, received: [{ fingerprint: fingerprintOf(witnessed), at: '2031-07-01T08:00:00Z' }] }).times, ['proven:2031-06-30T10:00:05Z:AOS test directory:4'])
  // a key that is not revoked takes nothing from a record of reception
  assert.deepEqual(timed('amine-benali-2026.hr', { trust, received: [{ fingerprint: fingerprintOf('amine-benali-2026.hr'), at: '2026-07-01T00:00:00Z' }] }).times, ['declared'])
})

test('software that does not verify seals reads the witnessed examples, and says nothing of their receipts', () => {
  const level1 = { checkSeals: false }
  for (const name of ['amine-benali-2026-witnessed.hr', 'amine-benali-2031-revoked-key-witnessed.hr', 'amine-benali-2031-revoked-key.hr', 'amine-benali-2026-witness-of-another-seal.hr', 'amine-benali-2026-witness-unknown-directory.hr']) {
    assert.deepEqual(verdict(name, level1), { valid: true, sealed: 'not-checked', integrity: 'unproven', chain: 'complete', origin: 'unknown', segments: ['not-checked'], findings: ['warning:seals-not-checked:1'] }, name)
  }
})

test('the witnessed example is the example of 2026 with a receipt beside its seal, and nothing else changed', () => {
  const [plain] = open(read(examples, 'amine-benali-2026.hr')).segments
  const [witnessed] = open(read(examples, 'amine-benali-2026-witnessed.hr')).segments
  assert.deepEqual([...witnessed.files.keys()], [...plain.files.keys()])
  for (const [name, data] of plain.files) if (name !== 'seals.json') assert.ok(witnessed.files.get(name).equals(data), name)
  const was = JSON.parse(plain.files.get('seals.json')).signatures[0]
  const is = JSON.parse(witnessed.files.get('seals.json')).signatures[0]
  assert.deepEqual([is.protected, is.signature, Object.keys(is)], [was.protected, was.signature, ['protected', 'signature', 'header']])
})

test('the receipts of the examples are in the public log of the test directory, which holds no name for a witnessed seal', () => {
  const log = json(examples, 'test-directory-log.json')
  assert.deepEqual(log.entries.map((e) => e.kind), ['key-registered', 'seal-witnessed', 'key-registered', 'seal-witnessed', 'key-revoked', 'seal-witnessed'])
  assert.equal(log.head, log.entries.at(-1).hash)
  for (const [i, entry] of log.entries.entries()) assert.equal(entry.previous, i === 0 ? null : log.entries[i - 1].hash)
  // the copy from which parts were withheld bears the receipt of the whole file: a receipt is of a seal, and the seal did not change
  for (const name of ['amine-benali-2026-witnessed.hr', 'amine-benali-2031-revoked-key-witnessed.hr', 'amine-benali-2032-by-month.hr', 'amine-benali-2032-by-month-last-three.hr']) {
    const [{ entry, fingerprint }] = sealsOf(read(examples, name)).seals
    const found = checkReceipt(entry.header.aosEvidence[0].receipt, entry, trust.directories)
    assert.equal(found.status, 'proven', name)
    assert.deepEqual(checkReceiptAgainstLog(found, fingerprint, log.entries), { found: true, matches: true }, name)
    fits(logEntrySchema, log.entries.find((e) => e.seq === found.log.seq), `${name}, entry of the log`)
  }
  // the revocation of the key of Hoggar Transport is in the log, with the date from which it counts
  assert.deepEqual(log.entries.find((e) => e.kind === 'key-revoked').detail, { reason: 'compromised', since: '2032-03-01T00:00:00Z' })
  assert.equal(trust.keys.find((k) => k.holder.name === 'SARL Hoggar Transport').revokedAt, '2032-03-01T00:00:00Z')
})

test('the request the test key of Atlas Conseil makes for its seal of 2026 fits its schema, and names the directory it is for', () => {
  const key = json(examples, 'keys', 'atlas-conseil.test-key.json')
  const [{ entry, fingerprint }] = sealsOf(read(examples, 'amine-benali-2026.hr')).seals
  const [header, payload] = decoded(witnessRequest(entry, key, 'https://directory.example'))
  fits(requestSchemas.header, header, 'header of the request')
  fits(requestSchemas.payload, payload, 'payload of the request')
  assert.deepEqual([header.kid, payload], [keyId(key), { fingerprint, directory: 'directory.example' }])
  // the fingerprint the standard prints for this seal: any implementation must find the same
  assert.equal(fingerprint, 'sha-256:f805d629d9ab45fa9fe39fabf3d7ad8a4c31c352580888bf9e87b0c0dd4900bf')
})
