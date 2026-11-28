import assert from 'node:assert/strict'
import { test } from 'node:test'

import { append, open, sealLast, verify, withhold } from '../src/container.mjs'
import { checkHr, HR } from '../src/hr.mjs'
import { repeatedMember } from '../src/json.mjs'
import { checkProof, checkSeal, digest, generateKey, keyId, prove, publicJwk, seal } from '../src/seal.mjs'
import { readZip, writeZip } from '../src/zip.mjs'

const json = (v) => Buffer.from(JSON.stringify(v), 'utf8')
const A = { name: 'SARL Alpha', country: 'DZ', identifiers: [{ scheme: 'dz:nif', value: '000000000000001' }] }
const B = { name: 'EURL Beta', country: 'DZ', identifiers: [{ scheme: 'dz:nif', value: '000000000000002' }] }
const keyA = generateKey()
const keyB = generateKey('ES256')
const person = (nin = '1', name = 'Benali') => ({ type: 'hr.identity', version: '0.1', person: { familyName: name, givenNames: 'Amine', birth: { date: '1994-05-17' }, identifiers: [{ scheme: 'dz:nin', value: nin }] } })
const job = (employer) => ({ type: 'hr.employment', version: '0.1', employer: { name: employer.name, identifiers: employer.identifiers }, hiredOn: '2023-02-01', leftOn: null, contracts: [{ kind: 'cdi', from: '2023-02-01', to: null, position: 'Accountant' }] })
const parts = (employer, identity = person()) => [
  { path: 'parts/identity.json', type: 'hr.identity', mediaType: 'application/json', data: json(identity) },
  { path: 'parts/employment.json', type: 'hr.employment', mediaType: 'application/json', data: json(job(employer)) },
  { path: 'parts/payroll/2026.json', type: 'hr.payroll', mediaType: 'application/json', data: json({ type: 'hr.payroll', version: '0.1', year: 2026, currency: 'DZD', payslips: [] }) },
]
const trust = {
  keys: [
    { kid: keyId(keyA), holder: A, source: 'direct' },
    { kid: keyId(keyB), holder: B, source: 'registry' },
  ],
}
const first = () => append(null, { format: HR, issuer: A, parts: parts(A), keys: [{ jwk: keyA, kind: 'seal', role: 'issuer' }], createdAt: '2026-06-30T15:00:00Z' })
const both = (start = first()) => append(start, { format: HR, issuer: B, parts: parts(B), keys: [{ jwk: keyB, kind: 'seal', role: 'issuer' }], createdAt: '2028-09-30T10:00:00Z', trust })

/** The same archive with one entry changed, added or removed: what someone who holds the file can do to it. */
function tamper(bytes, change) {
  const files = readZip(bytes)
  change(files)
  return writeZip([...files].map(([name, data]) => ({ name, data })))
}
const codes = (report) => report.findings.filter((f) => f.level === 'error').map((f) => f.code)

test('a file sealed by one company, then by the next, verifies: integrity, chain and origin', () => {
  const report = verify(both(), { trust })
  assert.deepEqual([report.valid, report.sealed, report.integrity, report.chain, report.origin], [true, 'all', 'intact', 'complete', 'known'])
  assert.deepEqual(report.segments.map((s) => [s.sequence, s.issuer.name, s.chain, s.seals[0].algorithm, s.seals[0].origin.level]), [
    [1, 'SARL Alpha', 'first', 'EdDSA', 'T1'],
    [2, 'EURL Beta', 'linked', 'ES256', 'T3'],
  ])
  assert.deepEqual(checkHr(both()), [])
})

test('the second company leaves the first segment byte for byte as it received it, and records what it checked', () => {
  const start = first()
  const one = open(start).segments[0]
  const [kept, added] = open(both(start)).segments
  for (const [name, data] of one.files) assert.ok(kept.files.get(name).equals(data), name)
  const header = JSON.parse(added.files.get('segment.json'))
  assert.equal(header.previous.sequence, 1)
  assert.equal(header.previous.sealing, 'sealed')
  assert.deepEqual(header.previous.seals, [{ keyId: keyId(keyA), cryptographic: 'valid', trust: 'trusted' }])
})

test('any change to a part, however small, is found', () => {
  const altered = tamper(both(), (files) => files.set('segments/0001/parts/employment.json', json({ ...job(A), hiredOn: '2019-02-01' })))
  const report = verify(altered, { trust })
  assert.equal(report.valid, false)
  assert.deepEqual(codes(report), ['part-altered'])
  assert.equal(report.segments[0].parts.find((p) => p.path === 'parts/employment.json').state, 'altered')
  // the other segment is untouched and still vouched for
  assert.equal(report.segments[1].seals[0].valid, true)
})

test('a header rewritten to match an altered part breaks the seal', () => {
  const forged = tamper(first(), (files) => {
    const data = json({ ...job(A), hiredOn: '2019-02-01' })
    files.set('segments/0001/parts/employment.json', data)
    const header = JSON.parse(files.get('segments/0001/segment.json'))
    const entry = header.parts.find((p) => p.path === 'parts/employment.json')
    entry.size = data.length
    entry.digest = digest(data)
    files.set('segments/0001/segment.json', Buffer.from(JSON.stringify(header, null, 2) + '\n'))
  })
  assert.deepEqual(codes(verify(forged, { trust })), ['seal-invalid', 'no-issuer-seal'])
})

test('a forger who re-seals with its own key is told apart: the key is not the issuer’s', () => {
  const thief = generateKey()
  const forged = tamper(first(), (files) => {
    const header = files.get('segments/0001/segment.json')
    files.set('segments/0001/seals.json', json({ signatures: [seal(header, thief)] }))
  })
  // unknown to the verifier: valid cryptography, no origin
  const unknown = verify(forged, { trust })
  assert.deepEqual([unknown.valid, unknown.origin, unknown.findings[0].code], [true, 'unknown', 'origin-unknown'])
  // known to the verifier as someone else's key: refused
  const known = verify(forged, { trust: { keys: [...trust.keys, { kid: keyId(thief), holder: B, source: 'direct' }] } })
  assert.deepEqual([known.valid, known.origin, codes(known)], [false, 'refused', ['origin-holder-mismatch']])
})

test('a file added to a segment after it was sealed is refused', () => {
  const stuffed = tamper(first(), (files) => files.set('segments/0001/parts/sanctions.json', json({ type: 'x-forged', note: 'never sealed' })))
  assert.deepEqual(codes(verify(stuffed, { trust })), ['unlisted-file'])
})

test('the holder may withhold parts: the seals stay valid and the reader sees what was withheld', () => {
  const given = withhold(both(), [{ sequence: 1, path: 'parts/payroll/2026.json' }])
  const report = verify(given, { trust })
  assert.equal(report.valid, true)
  assert.deepEqual(report.segments[0].parts.map((p) => p.state), ['intact', 'intact', 'withheld'])
  assert.throws(() => withhold(both(), [{ sequence: 1, path: 'segment.json' }]), /cannot be withheld/)
})

test('the chain: a segment removed from the start is said, one replaced or reordered is refused', () => {
  // the first employer hidden: the second segment still names what it followed
  const hidden = tamper(both(), (files) => {
    for (const name of [...files.keys()]) if (name.startsWith('segments/0001/')) files.delete(name)
  })
  const report = verify(hidden, { trust })
  assert.deepEqual([report.valid, report.chain, report.segments[0].chain], [true, 'incomplete', 'previous-missing'])

  // the first segment replaced by another one sealed by the same company: the second no longer follows it
  const other = append(null, { format: HR, issuer: A, parts: parts(A), keys: [{ jwk: keyA, kind: 'seal', role: 'issuer' }], createdAt: '2026-07-01T00:00:00Z' })
  const swapped = tamper(both(), (files) => {
    for (const [name, data] of readZip(other)) if (name.startsWith('segments/0001/')) files.set(name, data)
  })
  assert.deepEqual([verify(swapped, { trust }).chain, codes(verify(swapped, { trust }))], ['broken', ['chain']])
})

test('a segment dated before the one it follows is pointed out', () => {
  const early = append(first(), { format: HR, issuer: B, parts: parts(B), keys: [{ jwk: keyB, kind: 'seal', role: 'issuer' }], createdAt: '2025-01-01T00:00:00Z', trust })
  const report = verify(early, { trust })
  assert.deepEqual([report.valid, report.findings.map((f) => f.code)], [true, ['chain-dates']])
})

test('the last segment cut off cannot be seen from the file alone: this limit is known', () => {
  const cut = tamper(both(), (files) => {
    for (const name of [...files.keys()]) if (name.startsWith('segments/0002/')) files.delete(name)
  })
  const report = verify(cut, { trust })
  // the file is the valid file of 2026: nothing in it says that a later employer exists
  assert.deepEqual([report.valid, report.chain, report.segments.length], [true, 'complete', 1])
})

test('a key is trusted for its holder only, within its validity, and not after its revocation', () => {
  const at = (entry) => verify(first(), { trust: { keys: [{ kid: keyId(keyA), holder: A, source: 'direct', ...entry }] } })
  assert.equal(at({ validFrom: '2026-01-01T00:00:00Z', validUntil: '2027-01-01T00:00:00Z' }).origin, 'known')
  assert.deepEqual(codes(at({ validFrom: '2026-07-01T00:00:00Z' })), ['origin-outside-validity'])
  assert.deepEqual(codes(at({ revokedAt: '2026-06-01T00:00:00Z', revocationReason: 'compromised' })), ['origin-revoked'])
  // revoked later: the date of the segment is its sealer's word, and whoever took the key writes the date they like.
  // Without a proof of date the seal of a revoked key is not believed (test/witness.test.mjs has the case with one)
  const later = at({ revokedAt: '2027-03-01T00:00:00Z' })
  assert.deepEqual([later.valid, later.origin, codes(later)], [false, 'refused', ['origin-revoked']])
  // a key that has an end, not revoked: the declared date serves, and the reader says whose word it is
  const ended = at({ validFrom: '2026-01-01T00:00:00Z', validUntil: '2027-01-01T00:00:00Z' })
  assert.deepEqual([ended.valid, ended.findings.map((f) => `${f.level}:${f.code}`)], [true, ['warning:origin-note']])
  // the key of A on a segment that names B as its issuer
  const lying = append(null, { format: HR, issuer: B, parts: parts(B), keys: [{ jwk: keyA, kind: 'seal', role: 'issuer' }] })
  assert.deepEqual(codes(verify(lying, { trust })), ['origin-holder-mismatch'])
})

test('a seal names its algorithm and its key, and neither can be swapped', () => {
  const payload = Buffer.from('{"a":1}')
  const good = seal(payload, keyA)
  assert.equal(checkSeal(payload, good).valid, true)
  assert.equal(checkSeal(Buffer.from('{"a":2}'), good).valid, false)
  const header = (change) => ({ ...good, protected: Buffer.from(JSON.stringify(change(JSON.parse(Buffer.from(good.protected, 'base64url'))))).toString('base64url') })
  assert.match(checkSeal(payload, header((h) => ({ ...h, alg: 'none' }))).why, /not allowed/)
  assert.match(checkSeal(payload, header((h) => ({ ...h, alg: 'ES256' }))).why, /not the one of the key/)
  assert.match(checkSeal(payload, header((h) => ({ ...h, jwk: publicJwk(keyB) }))).why, /not the one of the key|thumbprint/)
  assert.match(checkSeal(payload, header((h) => ({ ...h, jwk: keyA }))).why, /only the public key/)
  assert.match(checkSeal(payload, header((h) => ({ ...h, typ: 'JWT' }))).why, /is not aos-seal\+jws/)
  // an unchanged header with a changed signature
  assert.equal(checkSeal(payload, { ...good, signature: seal(Buffer.from('x'), keyA).signature }).valid, false)
})

test('a proof of possession answers one challenge, with one key, and nothing else', () => {
  const challenge = 'aos-directory-proof:v1:annuaire.example:12:' + keyId(keyA) + ':bm9uY2U:2027-01-10T09:30:00Z'
  for (const key of [keyA, keyB]) {
    const c = challenge.replace(keyId(keyA), keyId(key))
    const proof = prove(c, key)
    assert.equal(proof.split('.').length, 3)
    assert.deepEqual(checkProof(proof, publicJwk(key), c), { valid: true })
    assert.match(checkProof(proof, publicJwk(key), c + 'x').why, /not over this challenge/)
  }
  // the proof of another key, a seal passed off as a proof, a signature changed
  assert.match(checkProof(prove(challenge, keyB), publicJwk(keyA), challenge).why, /not the one of the deposited key/)
  assert.match(checkProof(prove(challenge, generateKey()), publicJwk(keyA), challenge).why, /names another key/)
  const s = seal(Buffer.from(challenge), keyA)
  assert.match(checkProof(s.protected + '.' + Buffer.from(challenge).toString('base64url') + '.' + s.signature, publicJwk(keyA), challenge).why, /is not aos-proof\+jws/)
  const proof = prove(challenge, keyA)
  assert.equal(checkProof(proof.slice(0, -4) + 'AAAA', publicJwk(keyA), challenge).valid, false)
})

/** The first segment with its header rewritten and sealed again by its issuer: a header that is wrong, under a valid seal. */
function resealed(change) {
  return tamper(first(), (files) => {
    const header = change(files.get('segments/0001/segment.json').toString('utf8'))
    files.set('segments/0001/segment.json', Buffer.from(header))
    files.set('segments/0001/seals.json', json({ signatures: [seal(Buffer.from(header), keyA)] }))
  })
}

test('a header is read exactly: a repeated member or a loose date is refused, even under a valid seal', () => {
  // two "issuer" members: one reader would show the first, another the last
  const twice = resealed((text) => text.replace('"issuer":', '"issuer": { "name": "SARL Gamma", "country": "DZ", "identifiers": [] },\n  "issuer":'))
  const report = verify(twice, { trust })
  assert.equal(report.valid, false)
  assert.match(report.findings[0].message, /the member "issuer" appears twice/)
  // a date that a lenient parser would accept
  for (const loose of ['2026-06-30', '2026-06-30T15:00:00+01:00', '30 June 2026 15:00 UTC', '2026-6-30T15:00:00Z']) {
    const dated = resealed((text) => text.replace('2026-06-30T15:00:00Z', loose))
    assert.match(verify(dated, { trust }).findings[0].message, /"createdAt" must be a date and time in UTC/, loose)
  }
  assert.equal(repeatedMember('{"a":{"b":1,"c":[{"b":2},{"b":3}]},"d":"\\"a\\":1"}'), null)
  assert.equal(repeatedMember('{"a":1,"b":{"x":1,"x":2}}'), 'x')
  assert.equal(repeatedMember('{"\\u0061":1,"a":2}'), 'a')
})

test('a seal says what it is: no kind or no role, no seal', () => {
  const payload = Buffer.from('{"a":1}')
  const good = seal(payload, keyA)
  const header = (change) => ({ ...good, protected: Buffer.from(JSON.stringify(change(JSON.parse(Buffer.from(good.protected, 'base64url'))))).toString('base64url') })
  assert.match(checkSeal(payload, header(({ aosKind, ...h }) => h)).why, /"aosKind" must be/)
  assert.match(checkSeal(payload, header((h) => ({ ...h, aosKind: 'stamp' }))).why, /"aosKind" must be/)
  assert.match(checkSeal(payload, header(({ aosRole, ...h }) => h)).why, /"aosRole" is missing/)
  assert.match(checkSeal(payload, { ...good, protected: Buffer.from(Buffer.from(good.protected, 'base64url').toString().replace('{', '{"alg":"none",')).toString('base64url') }).why, /appears twice/)
})

test('an identifier is the same number whatever its spaces and its case', () => {
  const spaced = { keys: [{ kid: keyId(keyA), holder: { ...A, identifiers: [{ scheme: 'dz:nif', value: ' 0000 0000 0000 001 ' }] }, source: 'direct' }] }
  assert.equal(verify(first(), { trust: spaced }).origin, 'known')
  const rc = { name: 'SARL Alpha', country: 'DZ', identifiers: [{ scheme: 'dz:rc', value: '16/00-0000001b23' }] }
  const file = append(null, { format: HR, issuer: rc, parts: parts(rc), keys: [{ jwk: keyA, kind: 'seal', role: 'issuer' }] })
  assert.equal(verify(file, { trust: { keys: [{ kid: keyId(keyA), holder: { ...rc, identifiers: [{ scheme: 'dz:rc', value: '16/00-0000001B23' }] }, source: 'direct' }] } }).origin, 'known')
})

test('two people with names in Arabic and the same date of birth are two people', () => {
  const arabic = (family) => ({ type: 'hr.identity', version: '0.1', person: { familyName: family, givenNames: 'أمين', birth: { date: '1994-05-17' } } })
  const one = append(null, { format: HR, issuer: A, parts: parts(A, arabic('بن علي')), keys: [{ jwk: keyA, kind: 'seal', role: 'issuer' }] })
  assert.deepEqual(checkHr(append(one, { format: HR, issuer: B, parts: parts(B, arabic('بن علي')), keys: [{ jwk: keyB, kind: 'seal', role: 'issuer' }], trust })), [])
  assert.deepEqual(checkHr(append(one, { format: HR, issuer: B, parts: parts(B, arabic('بوزيد')), keys: [{ jwk: keyB, kind: 'seal', role: 'issuer' }], trust })).map((f) => f.code), ['hr-subject'])
})

test('a .hr file is about one person: a segment about someone else is refused', () => {
  const mixed = append(first(), { format: HR, issuer: B, parts: parts(B, person('2', 'Haddad')), keys: [{ jwk: keyB, kind: 'seal', role: 'issuer' }], trust })
  assert.deepEqual(checkHr(mixed).map((f) => f.code), ['hr-subject'])
  const bare = append(null, { format: HR, issuer: A, parts: parts(A).slice(0, 1), keys: [{ jwk: keyA, kind: 'seal', role: 'issuer' }] })
  assert.deepEqual(checkHr(bare).map((f) => f.code), ['hr-part-missing'])
})

// ---- sealing is apart from writing (core 0.2) ---------------------------------------------

const C = { name: 'SPA Gamma', country: 'DZ', identifiers: [{ scheme: 'dz:nif', value: '000000000000003' }] }
const keyC = generateKey()
const sealA = [{ jwk: keyA, kind: 'seal', role: 'issuer' }]
const sealB = [{ jwk: keyB, kind: 'seal', role: 'issuer' }]
const sealC = [{ jwk: keyC, kind: 'seal', role: 'issuer' }]
const trust3 = { keys: [...trust.keys, { kid: keyId(keyC), holder: C, source: 'direct' }] }
const bare = () => append(null, { format: HR, issuer: A, parts: parts(A), createdAt: '2026-06-30T15:00:00Z', id: 'urn:uuid:00000000-0000-4000-8000-000000000001' })
const warnings = (report) => report.findings.filter((f) => f.level === 'warning').map((f) => f.code)
const without = (bytes, name) => tamper(bytes, (files) => files.delete(name))
/** A sealed, B unsealed, C sealed after them. */
const mixed = () => append(append(first(), { format: HR, issuer: B, parts: parts(B), createdAt: '2028-09-30T10:00:00Z', trust }), { format: HR, issuer: C, parts: parts(C), keys: sealC, createdAt: '2030-12-31T09:00:00Z', trust })

test('a file may be written without a seal: it is valid, and the reader says that nothing is proved', () => {
  const file = bare()
  assert.equal(open(file).segments[0].files.has('seals.json'), false)
  const report = verify(file, { trust })
  assert.deepEqual([report.valid, report.sealed, report.integrity, report.chain, report.origin], [true, 'none', 'unproven', 'complete', 'unknown'])
  assert.deepEqual([report.segments[0].sealing, report.segments[0].covered, report.segments[0].seals], ['unsealed', false, []])
  assert.deepEqual(report.findings.map((f) => [f.level, f.code]), [['warning', 'unsealed']])
  assert.match(report.findings[0].message, /nothing proves who wrote it or that it was not changed/)
  // the rules of the format do not depend on the seal
  assert.deepEqual(checkHr(file), [])
  // what an unsealed file cannot do: a changed part is still found against its header, a changed header is not
  assert.deepEqual(codes(verify(tamper(file, (files) => files.set('segments/0001/parts/employment.json', json({ ...job(A), hiredOn: '2019-02-01' }))))), ['part-altered'])
})

test('a segment written unsealed is sealed afterwards, and its header is not touched', () => {
  const file = bare()
  const sealed = sealLast(file, sealA)
  const [before] = open(file).segments
  const [after] = open(sealed).segments
  assert.ok(after.files.get('segment.json').equals(before.files.get('segment.json')))
  assert.deepEqual([...after.files.keys()], ['segment.json', 'seals.json', ...[...before.files.keys()].slice(1)])
  const report = verify(sealed, { trust })
  assert.deepEqual([report.valid, report.sealed, report.integrity, report.origin, report.findings.length], [true, 'all', 'intact', 'known', 0])
  // with Ed25519 a signature has one value: sealing afterwards gives the very file that sealing at once gives
  const atOnce = append(null, { format: HR, issuer: A, parts: parts(A), keys: sealA, createdAt: '2026-06-30T15:00:00Z', id: 'urn:uuid:00000000-0000-4000-8000-000000000001' })
  assert.ok(sealed.equals(atOnce))
  // the second company seals its own segment afterwards, with a P-256 key
  const two = sealLast(append(sealed, { format: HR, issuer: B, parts: parts(B), createdAt: '2028-09-30T10:00:00Z', trust }), sealB)
  assert.deepEqual([verify(two, { trust }).sealed, verify(two, { trust }).origin], ['all', 'known'])
})

test('only the last segment is sealed afterwards, only if it bears no seal and holds together', () => {
  assert.throws(() => sealLast(first(), sealA), /already bears seals/)
  // an unsealed segment in the middle: the last one is sealed, so nothing is added
  assert.throws(() => sealLast(mixed(), sealB), /already bears seals/)
  assert.throws(() => sealLast(bare(), []), /a key is needed/)
  const altered = tamper(bare(), (files) => files.set('segments/0001/parts/employment.json', json({ ...job(A), hiredOn: '2019-02-01' })))
  assert.throws(() => sealLast(altered, sealA), /is not what its header says/)
  const stuffed = tamper(bare(), (files) => files.set('segments/0001/parts/extra.json', json({ type: 'x-forged' })))
  assert.throws(() => sealLast(stuffed, sealA), /is not in its header/)
})

test('each segment says whether the one before it was sealed, and a later seal fixes what it follows', () => {
  const file = mixed()
  const headers = open(file).segments.map((s) => JSON.parse(s.files.get('segment.json')))
  assert.deepEqual(headers.map((h) => h.previous?.sealing ?? null), [null, 'sealed', 'unsealed'])
  assert.deepEqual(headers[2].previous.seals, [])
  const report = verify(file, { trust: trust3 })
  // the unsealed segment is under the seal of the third company: it cannot have changed since, and still nobody says who wrote it
  assert.deepEqual([report.valid, report.sealed, report.integrity, report.chain, report.origin], [true, 'some', 'intact', 'complete', 'unknown'])
  assert.deepEqual(report.segments.map((s) => [s.sealing, s.covered]), [['sealed', true], ['unsealed', true], ['sealed', true]])
  assert.deepEqual(report.findings.map((f) => [f.level, f.code, f.segment]), [['warning', 'unsealed', 2]])
  // a change to the unsealed segment is found all the same: the third company sealed its digest
  const changed = tamper(file, (files) => files.set('segments/0002/segment.json', Buffer.from(files.get('segments/0002/segment.json').toString().replace('EURL Beta', 'EURL Bêta'))))
  assert.deepEqual(codes(verify(changed, { trust: trust3 })), ['chain'])
  // with an unsealed segment last, nothing covers it
  const open2 = verify(append(first(), { format: HR, issuer: B, parts: parts(B), createdAt: '2028-09-30T10:00:00Z', trust }), { trust })
  assert.deepEqual([open2.valid, open2.sealed, open2.integrity, open2.segments.map((s) => s.covered)], [true, 'some', 'unproven', [true, false]])
})

test('a seal removed from the middle of a file is found: the next segment says it was there', () => {
  const full = append(both(), { format: HR, issuer: C, parts: parts(C), keys: sealC, createdAt: '2030-12-31T09:00:00Z', trust })
  assert.equal(verify(full, { trust: trust3 }).sealed, 'all')
  const stripped = verify(without(full, 'segments/0002/seals.json'), { trust: trust3 })
  assert.deepEqual([stripped.valid, stripped.integrity, codes(stripped)], [false, 'broken', ['seal-removed']])
  assert.deepEqual(stripped.findings.find((f) => f.code === 'seal-removed').segment, 2)
  // and from the first segment as well
  assert.deepEqual(codes(verify(without(full, 'segments/0001/seals.json'), { trust: trust3 })), ['seal-removed'])
})

test('what the statement cannot catch is known: the seal of the last segment, and anything under no seal', () => {
  // the last seal removed: the file reads as one whose last segment was never sealed
  const cut = verify(without(both(), 'segments/0002/seals.json'), { trust })
  assert.deepEqual([cut.valid, cut.sealed, cut.integrity, warnings(cut)], [true, 'some', 'unproven', ['unsealed']])
  // a seal removed under an unsealed segment, whose statement is rewritten to match: nothing sealed says otherwise
  const open2 = append(first(), { format: HR, issuer: B, parts: parts(B), createdAt: '2028-09-30T10:00:00Z', trust })
  const rewritten = tamper(open2, (files) => {
    files.delete('segments/0001/seals.json')
    files.set('segments/0002/segment.json', Buffer.from(files.get('segments/0002/segment.json').toString().replace('"sealing": "sealed"', '"sealing": "unsealed"')))
  })
  const report = verify(rewritten, { trust })
  assert.deepEqual([report.valid, report.sealed, report.integrity], [true, 'none', 'unproven'])
})

test('a segment sealed after the next one was added is read as sealed, and the reader says when', () => {
  const late = tamper(mixed(), (files) => files.set('segments/0002/seals.json', json({ signatures: [seal(files.get('segments/0002/segment.json'), keyB)] })))
  const report = verify(late, { trust: trust3 })
  assert.deepEqual([report.valid, report.sealed, report.integrity, report.origin], [true, 'all', 'intact', 'known'])
  assert.deepEqual(report.findings.map((f) => [f.level, f.code, f.segment]), [['warning', 'sealed-later', 2]])
})

test('seals that are there and do not hold are an error, never an unsealed segment', () => {
  // an empty list is not "unsealed": a segment without a seal has no seals.json
  for (const content of [json({ signatures: [] }), json({}), Buffer.from('not json'), json({ signatures: [{ protected: 1 }] })]) {
    const report = verify(tamper(first(), (files) => files.set('segments/0001/seals.json', content)), { trust })
    assert.deepEqual([report.valid, report.integrity, report.segments[0].sealing, codes(report)], [false, 'broken', 'invalid', ['seals-malformed']])
  }
  // a seal of a person alone, without the seal of the company
  const signed = tamper(bare(), (files) => files.set('segments/0001/seals.json', json({ signatures: [seal(files.get('segments/0001/segment.json'), keyA, { kind: 'signature', role: 'hr-officer' })] })))
  assert.deepEqual([verify(signed, { trust }).segments[0].sealing, codes(verify(signed, { trust }))], ['invalid', ['no-issuer-seal']])
  // nobody adds a segment after one whose seals do not hold
  const broken = tamper(first(), (files) => files.set('segments/0001/seals.json', json({ signatures: [seal(Buffer.from('another header'), keyA)] })))
  assert.throws(() => append(broken, { format: HR, issuer: B, parts: parts(B), keys: sealB, trust }), /cannot be followed: its seals are not valid/)
})

test('software that does not verify seals says so, of every seal it meets', () => {
  const two = both()
  const report = verify(two, { trust, checkSeals: false })
  assert.deepEqual([report.valid, report.sealed, report.integrity, report.origin], [true, 'not-checked', 'unproven', 'unknown'])
  assert.deepEqual(report.segments.map((s) => s.sealing), ['not-checked', 'not-checked'])
  assert.deepEqual(warnings(report), ['seals-not-checked', 'seals-not-checked'])
  // it writes what it saw: seals it did not check, or none
  const added = append(two, { format: HR, issuer: C, parts: parts(C), checkSeals: false, createdAt: '2030-12-31T09:00:00Z' })
  const header = JSON.parse(open(added).segments[2].files.get('segment.json'))
  assert.deepEqual(header.previous, { sequence: 2, digest: digest(open(two).segments[1].files.get('segment.json')), sealing: 'not-checked' })
  assert.equal(JSON.parse(open(append(bare(), { format: HR, issuer: B, parts: parts(B), checkSeals: false })).segments[1].files.get('segment.json')).previous.sealing, 'unsealed')
  // and it still sees a seal that is gone: that needs no cryptography
  assert.deepEqual(codes(verify(without(added, 'segments/0002/seals.json'), { checkSeals: false })), ['seal-removed'])
  // a reader that verifies takes "not-checked" for what it is: seals were there
  assert.deepEqual(codes(verify(without(added, 'segments/0002/seals.json'), { trust })), ['seal-removed'])
})

test('a segment written under core 0.1 is still read; one of 0.2 must say what it found before it', () => {
  // the second segment as 0.1 wrote it: no "previous.sealing"
  const old = tamper(both(), (files) => {
    const header = files.get('segments/0002/segment.json').toString().replace('"aos": "0.2"', '"aos": "0.1"').replace('    "sealing": "sealed",\n', '')
    files.set('segments/0002/segment.json', Buffer.from(header))
    files.set('segments/0002/seals.json', json({ signatures: [seal(Buffer.from(header), keyB)] }))
  })
  assert.equal(JSON.parse(open(old).segments[1].files.get('segment.json')).previous.sealing, undefined)
  const report = verify(old, { trust })
  assert.deepEqual([report.valid, report.sealed, report.integrity, report.findings.length], [true, 'all', 'intact', 0])
  // the same header declaring 0.2 is refused
  const lacking = tamper(both(), (files) => {
    const header = files.get('segments/0002/segment.json').toString().replace('    "sealing": "sealed",\n', '')
    files.set('segments/0002/segment.json', Buffer.from(header))
    files.set('segments/0002/seals.json', json({ signatures: [seal(Buffer.from(header), keyB)] }))
  })
  assert.match(verify(lacking, { trust }).findings[0].message, /"previous.sealing" must be/)
  // a version nobody knows
  const future = resealed((text) => text.replace('"aos": "0.2"', '"aos": "0.3"'))
  assert.match(verify(future, { trust }).findings[0].message, /"aos" must be "0.2"/)
})
