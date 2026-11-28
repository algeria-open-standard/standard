// The time of a seal, witnessed by a key directory (spec/seal.md, 6; spec/trust.md, 5.8).
import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'

import { append, attachReceipt, open, sealsOf, verify } from '../src/container.mjs'
import { StandInDirectory } from '../src/directory.mjs'
import { HR } from '../src/hr.mjs'
import { checkSeal, generateKey, keyId, prove, publicJwk, seal } from '../src/seal.mjs'
import { checkReceipt, checkReceiptAgainstLog, makeReceipt, readWitnessRequest, RECEIPT_TYPE, requestFor, sealFingerprint, WITNESS_REQUEST_TYPE, witnessRequest } from '../src/witness.mjs'
import { readZip, writeZip } from '../src/zip.mjs'

const json = (v) => Buffer.from(JSON.stringify(v), 'utf8')
const A = { name: 'SARL Alpha', country: 'DZ', identifiers: [{ scheme: 'dz:nif', value: '000000000000001' }] }
const B = { name: 'EURL Beta', country: 'DZ', identifiers: [{ scheme: 'dz:nif', value: '000000000000002' }] }
const keyA = generateKey()
const keyB = generateKey('ES256')
const parts = (employer) => [
  { path: 'parts/identity.json', type: 'hr.identity', mediaType: 'application/json', data: json({ type: 'hr.identity', version: '0.1', person: { familyName: 'Benali', givenNames: 'Amine', birth: { date: '1994-05-17' }, identifiers: [{ scheme: 'dz:nin', value: '1' }] } }) },
  { path: 'parts/employment.json', type: 'hr.employment', mediaType: 'application/json', data: json({ type: 'hr.employment', version: '0.1', employer: { name: employer.name, identifiers: employer.identifiers }, hiredOn: '2023-02-01', leftOn: null, contracts: [{ kind: 'cdi', from: '2023-02-01', to: null, position: 'Accountant' }] }) },
]
const fileOf = (issuer, key, createdAt = '2026-06-30T15:00:00Z', onto = null) => append(onto, { format: HR, issuer, parts: parts(issuer), keys: [{ jwk: key, kind: 'seal', role: 'issuer' }], createdAt })

/** A directory that knows the two companies, and the trust store of a verifier that reads their keys in it. */
function world() {
  const directory = new StandInDirectory({ address: 'https://directory.test', name: 'Test directory', key: generateKey() })
  directory.register({ jwk: keyA, holder: A }, '2026-01-01T00:00:00Z')
  directory.register({ jwk: keyB, holder: B }, '2026-01-01T00:00:00Z')
  const trust = () => ({ keys: [directory.entry(keyId(keyA)), directory.entry(keyId(keyB))], directories: [directory.asTrusted] })
  return { directory, trust }
}
const ask = (directory, bytes, key, at, sequence) => directory.witness(witnessRequest(sealsOf(bytes, sequence).seals[0].entry, key, directory.host), at)
const codes = (report) => report.findings.map((f) => `${f.level}:${f.code}`)

test('the fingerprint of a seal is the SHA-256 of its two strings joined by a dot, and holds nothing of the segment', () => {
  const entry = seal(Buffer.from('a header'), keyA)
  const expected = 'sha-256:' + createHash('sha256').update(`${entry.protected}.${entry.signature}`, 'ascii').digest('hex')
  assert.equal(sealFingerprint(entry), expected)
  // two seals of the same key over two headers do not have the same fingerprint
  assert.notEqual(sealFingerprint(seal(Buffer.from('another header'), keyA)), expected)
})

test('a directory witnesses the seal of a key it publishes: a receipt, an entry in its log, and the same receipt when asked again', () => {
  const { directory, trust } = world()
  const file = fileOf(A, keyA)
  const [{ entry, fingerprint }] = sealsOf(file).seals
  const first = ask(directory, file, keyA, '2026-06-30T15:00:07.412Z')
  assert.equal(first.status, 201)
  const found = checkReceipt(first.body.receipt, entry, trust().directories)
  assert.deepEqual([found.status, found.at, found.by.name, found.directory, found.log.seq], ['proven', '2026-06-30T15:00:07Z', 'Test directory', 'directory.test', 3])
  // the log says that a seal existed, not whose: neither the key nor its holder is in the entry
  const logged = directory.publicLog.entries.at(-1)
  assert.deepEqual([logged.kind, logged.kid, logged.holder, logged.detail, logged.at, logged.hash], ['seal-witnessed', null, null, { fingerprint }, '2026-06-30T15:00:07Z', found.log.hash])
  assert.deepEqual(checkReceiptAgainstLog(found, fingerprint, directory.publicLog.entries), { found: true, matches: true })
  // a log rewritten after the fact no longer matches the receipt
  const rewritten = directory.publicLog.entries.map((e) => (e.seq === 3 ? { ...e, at: '2026-06-01T00:00:00Z' } : e))
  assert.equal(checkReceiptAgainstLog(found, fingerprint, rewritten).matches, false)
  // asked again, later: the first receipt, to the byte, and nothing more in the log
  const again = ask(directory, file, keyA, '2029-01-01T00:00:00Z')
  assert.deepEqual([again.status, again.body.receipt, directory.publicLog.size], [200, first.body.receipt, 3])
})

test('what the directory receives is a fingerprint signed by the key, and nothing of the file', () => {
  const { directory } = world()
  const request = witnessRequest(sealsOf(fileOf(A, keyA)).seals[0].entry, keyA, 'https://directory.test')
  const [header, payload] = request.split('.').slice(0, 2).map((p) => JSON.parse(Buffer.from(p, 'base64url').toString('utf8')))
  assert.deepEqual(header, { alg: 'EdDSA', typ: WITNESS_REQUEST_TYPE, kid: keyId(keyA) })
  assert.deepEqual(Object.keys(payload), ['fingerprint', 'directory'])
  assert.equal(payload.directory, 'directory.test')
  assert.equal(readWitnessRequest(request, directory.host).kid, keyId(keyA))
})

test('the directory refuses what is not a request of a key it publishes and still believes', () => {
  const { directory } = world()
  const file = fileOf(A, keyA)
  const [{ entry }] = sealsOf(file).seals
  const refused = (body, at = '2026-07-01T00:00:00Z') => {
    const { status, body: answer } = directory.witness(body, at)
    return [status, answer.error?.code]
  }
  assert.deepEqual(refused('not a request'), [400, 'invalid'])
  // a proof of possession and a seal are not requests: each kind of signature has its own type
  assert.deepEqual(refused(prove('aos-directory-proof:v1:directory.test:1:x:n:9', keyA)), [400, 'invalid'])
  assert.deepEqual(refused(`${entry.protected}.${Buffer.from('{}').toString('base64url')}.${entry.signature}`), [400, 'invalid'])
  // a request made for another directory
  assert.deepEqual(refused(witnessRequest(entry, keyA, 'https://elsewhere.test')), [400, 'wrong_directory'])
  // a key the directory does not publish
  const stranger = generateKey()
  const foreign = fileOf(A, stranger)
  assert.deepEqual(refused(witnessRequest(sealsOf(foreign).seals[0].entry, stranger, directory.host)), [404, 'unknown_key'])
  // a request that names a published key and was signed by another
  const forged = witnessRequest(entry, keyA, directory.host).split('.')
  forged[2] = witnessRequest(sealsOf(foreign).seals[0].entry, stranger, directory.host).split('.')[2]
  assert.deepEqual(refused(forged.join('.')), [403, 'signature_invalid'])
  // a key replaced, then a key revoked: their seals are not witnessed any more
  directory.close(keyId(keyB), '2027-01-01T00:00:00Z')
  assert.deepEqual(refused(witnessRequest(sealsOf(fileOf(B, keyB)).seals[0].entry, keyB, directory.host), '2027-06-01T00:00:00Z'), [403, 'key_not_active'])
  directory.revoke(keyId(keyA), { since: '2026-12-01T00:00:00Z' }, '2026-12-05T00:00:00Z')
  assert.deepEqual(refused(witnessRequest(entry, keyA, directory.host), '2026-12-06T00:00:00Z'), [403, 'key_not_active'])
  assert.equal(directory.publicLog.entries.filter((e) => e.kind === 'seal-witnessed').length, 0)
})

test('only the key that sealed asks for its seal to be witnessed', () => {
  const [{ entry }] = sealsOf(fileOf(A, keyA)).seals
  assert.throws(() => witnessRequest(entry, keyB, 'https://directory.test'), /not made with this key/)
})

test('a receipt obtained for the seal of another is worth nothing, and takes nothing from the holder of that seal', () => {
  const { directory, trust } = world()
  const file = fileOf(A, keyA)
  const [{ entry, fingerprint }] = sealsOf(file).seals
  // Beta asks the directory to witness the fingerprint of a seal of Alpha: the directory cannot tell, and gives a receipt in the name of Beta
  const taken = directory.witness(requestFor(fingerprint, keyB, directory.host), '2026-06-30T14:00:00Z')
  assert.equal(taken.status, 201)
  assert.deepEqual([checkReceipt(taken.body.receipt, entry, trust().directories).status, checkReceipt(taken.body.receipt, entry, trust().directories).why], ['invalid', 'the receipt is of another seal'])
  // Alpha still has its own seal witnessed, at its own time
  const own = ask(directory, file, keyA, '2026-06-30T15:00:07Z')
  assert.deepEqual([own.status, checkReceipt(own.body.receipt, entry, trust().directories).at], [201, '2026-06-30T15:00:07Z'])
})

test('a request and a receipt have closed shapes: one member more and they are refused', () => {
  const { directory, trust } = world()
  const file = fileOf(A, keyA)
  const [{ entry, fingerprint }] = sealsOf(file).seals
  const b64 = (v) => Buffer.from(JSON.stringify(v)).toString('base64url')
  const [, , signature] = witnessRequest(entry, keyA, directory.host).split('.')
  const more = `${b64({ alg: 'EdDSA', typ: WITNESS_REQUEST_TYPE, kid: keyId(keyA) })}.${b64({ fingerprint, directory: directory.host, note: 'x' })}.${signature}`
  assert.equal(directory.witness(more, '2026-07-01T00:00:00Z').body.error.code, 'invalid')
  const loose = makeReceipt({ fingerprint, kid: keyId(keyA), witnessedAt: '2026-06-30T15:00:07.5Z', directory: directory.host, log: { seq: 3, hash: 'sha-256:' + '0'.repeat(64) } }, directory.key)
  // the time of a receipt is to the second, as the entry of the log it names
  assert.equal(checkReceipt(loose, entry, trust().directories).status, 'invalid')
})

test('a file with a receipt: the time of the seal is proven, and nothing else of the file moved', () => {
  const { directory, trust } = world()
  const file = fileOf(A, keyA)
  const { receipt } = ask(directory, file, keyA, '2026-06-30T15:00:07Z').body
  const witnessed = attachReceipt(file, { receipt, directories: trust().directories })
  // the header, the parts and the two strings of the seal are byte for byte what they were
  const [before] = open(file).segments
  const [after] = open(witnessed).segments
  for (const [name, data] of before.files) if (name !== 'seals.json') assert.ok(after.files.get(name).equals(data), name)
  const was = JSON.parse(before.files.get('seals.json')).signatures[0]
  const is = JSON.parse(after.files.get('seals.json')).signatures[0]
  assert.deepEqual([is.protected, is.signature, is.header], [was.protected, was.signature, { aosEvidence: [{ type: 'aos-witness', receipt }] }])
  assert.equal(checkSeal(after.files.get('segment.json'), is).valid, true)
  const report = verify(witnessed, { trust: trust() })
  assert.deepEqual([report.valid, report.sealed, report.integrity, report.origin, report.findings.length], [true, 'all', 'intact', 'known', 0])
  assert.deepEqual(report.segments[0].seals[0].time, { status: 'proven', at: '2026-06-30T15:00:07Z', by: { kid: directory.asTrusted.kid, name: 'Test directory' }, log: checkReceipt(receipt, is, trust().directories).log })
  // the same file without the receipt: the time is the one its issuer declares
  assert.deepEqual(verify(file, { trust: trust() }).segments[0].seals[0].time, { status: 'declared', at: '2026-06-30T15:00:00Z' })
})

test('a revoked key: a seal is believed only if a receipt places it before the revocation', () => {
  const { directory, trust } = world()
  const file = fileOf(A, keyA, '2026-06-30T15:00:00Z')
  const { receipt } = ask(directory, file, keyA, '2026-06-30T15:00:07Z').body
  const witnessed = attachReceipt(file, { receipt })
  // the key is found to have been copied, and is revoked from the first of December
  directory.revoke(keyId(keyA), { since: '2026-12-01T00:00:00Z' }, '2026-12-05T00:00:00Z')
  // with the receipt: believed, and the reader says the key was revoked since
  const believed = verify(witnessed, { trust: trust() })
  assert.deepEqual([believed.valid, believed.origin, codes(believed)], [true, 'known', ['warning:origin-note']])
  // without it: not believed, whatever date the segment declares. This is what stops a forgery backdated with a stolen key
  const bare = verify(file, { trust: trust() })
  assert.deepEqual([bare.valid, bare.integrity, bare.origin, codes(bare)], [false, 'intact', 'refused', ['error:origin-revoked']])
  const backdated = verify(fileOf(A, keyA, '2020-01-01T00:00:00Z'), { trust: trust() })
  assert.deepEqual([backdated.origin, codes(backdated)], ['refused', ['error:origin-revoked']])
})

test('a seal witnessed on or after the date from which its key is revoked is refused, receipt or not', () => {
  const { directory, trust } = world()
  // the thief seals in November and has the seal witnessed: the key is still active in the directory
  const forgery = fileOf(A, keyA, '2026-03-01T00:00:00Z')
  const { receipt } = ask(directory, forgery, keyA, '2026-11-20T10:00:00Z').body
  const witnessed = attachReceipt(forgery, { receipt })
  // the holder finds out in December and revokes from the first of November: the receipt now tells against the seal
  directory.revoke(keyId(keyA), { since: '2026-11-01T00:00:00Z' }, '2026-12-05T00:00:00Z')
  const report = verify(witnessed, { trust: trust() })
  assert.deepEqual([report.valid, report.origin, codes(report)], [false, 'refused', ['error:origin-revoked']])
  assert.match(report.findings[0].message, /witnessed on 2026-11-20T10:00:00Z, not before/)
  // had the holder set the date of the revocation after the theft, the forgery would stand: this limit is known
  const { directory: lax, trust: laxTrust } = world()
  const again = attachReceipt(forgery, { receipt: ask(lax, forgery, keyA, '2026-11-20T10:00:00Z').body.receipt })
  lax.revoke(keyId(keyA), { since: '2026-12-05T00:00:00Z' }, '2026-12-05T00:00:00Z')
  assert.equal(verify(again, { trust: laxTrust() }).origin, 'known')
})

test('the proven time, not the declared date, is compared with the validity of the key', () => {
  const { directory, trust } = world()
  // a segment that declares a date before the key existed, witnessed while the key was valid
  const file = fileOf(A, keyA, '2025-06-30T15:00:00Z')
  assert.deepEqual(codes(verify(file, { trust: trust() })), ['error:origin-outside-validity'])
  const witnessed = attachReceipt(file, { receipt: ask(directory, file, keyA, '2026-06-30T15:00:07Z').body.receipt })
  assert.deepEqual([verify(witnessed, { trust: trust() }).origin, codes(verify(witnessed, { trust: trust() }))], ['known', []])
})

test('a segment that declares a date later than the time its seal was witnessed is pointed out', () => {
  const { directory, trust } = world()
  const file = fileOf(A, keyA, '2026-06-30T15:10:00Z')
  // five minutes of difference between two clocks are let pass
  const close = attachReceipt(file, { receipt: ask(directory, file, keyA, '2026-06-30T15:05:00Z').body.receipt })
  assert.deepEqual(codes(verify(close, { trust: trust() })), [])
  const { directory: other, trust: otherTrust } = world()
  const far = attachReceipt(file, { receipt: ask(other, file, keyA, '2026-06-30T15:04:59Z').body.receipt })
  const report = verify(far, { trust: otherTrust() })
  assert.deepEqual([report.valid, codes(report)], [true, ['warning:declared-after-proven']])
})

test('a receipt that is not of this seal, or whose seal does not hold, makes the file invalid', () => {
  const { directory, trust } = world()
  const file = fileOf(A, keyA)
  const other = fileOf(B, keyB)
  const receiptOfOther = ask(directory, other, keyB, '2026-06-30T15:00:07Z').body.receipt
  // no tool keeps the receipt of another seal
  assert.throws(() => attachReceipt(file, { receipt: receiptOfOther }), /of another seal/)
  const withEvidence = (bytes, evidence) => {
    const files = readZip(bytes)
    const seals = JSON.parse(files.get('segments/0001/seals.json'))
    seals.signatures[0].header = { aosEvidence: evidence }
    files.set('segments/0001/seals.json', json(seals))
    return writeZip([...files].map(([name, data]) => ({ name, data })))
  }
  const judged = (evidence) => {
    const report = verify(withEvidence(file, evidence), { trust: trust() })
    return [report.valid, report.sealed, report.integrity, report.segments[0].seals[0].time.status, codes(report)]
  }
  assert.deepEqual(judged([{ type: 'aos-witness', receipt: receiptOfOther }]), [false, 'all', 'broken', 'declared', ['error:witness-invalid']])
  // the right receipt with one character of its signature changed
  const good = ask(directory, file, keyA, '2026-06-30T15:00:07Z').body.receipt
  const broken = good.slice(0, -2) + (good.endsWith('AA') ? 'BB' : 'AA')
  assert.deepEqual(judged([{ type: 'aos-witness', receipt: broken }]), [false, 'all', 'broken', 'declared', ['error:witness-invalid']])
  // something that is not a receipt: a seal, a proof, a receipt without its time
  const [{ entry }] = sealsOf(file).seals
  assert.deepEqual(judged([{ type: 'aos-witness', receipt: `${entry.protected}.e30.${entry.signature}` }])[4], ['error:witness-invalid'])
  assert.deepEqual(judged([{ type: 'aos-witness' }])[4], ['error:witness-invalid'])
  const noTime = makeReceipt({ fingerprint: sealFingerprint(entry), kid: keyId(keyA), witnessedAt: 'yesterday', directory: directory.host, log: { seq: 1, hash: 'sha-256:' + '0'.repeat(64) } }, directory.key)
  assert.deepEqual(judged([{ type: 'aos-witness', receipt: noTime }])[4], ['error:witness-invalid'])
  // a receipt made for this seal in the name of another key than the one that sealed
  const wrongKey = makeReceipt({ fingerprint: sealFingerprint(entry), kid: keyId(keyB), witnessedAt: '2026-06-30T15:00:07Z', directory: directory.host, log: { seq: 9, hash: 'sha-256:' + '0'.repeat(64) } }, directory.key)
  assert.deepEqual(judged([{ type: 'aos-witness', receipt: wrongKey }])[4], ['error:witness-invalid'])
  // the good one beside a bad one: the bad one is still an error
  assert.deepEqual(judged([{ type: 'aos-witness', receipt: good }, { type: 'aos-witness', receipt: broken }]), [false, 'all', 'broken', 'proven', ['error:witness-invalid']])
  // evidence of a kind this reader does not know is left where it is, and not counted
  assert.deepEqual(judged([{ type: 'rfc3161', token: 'AAAA' }]), [true, 'all', 'intact', 'declared', ['warning:evidence-unknown']])
  assert.deepEqual(judged('a receipt')[4], ['error:witness-invalid'])
})

test('a receipt of a directory the verifier does not know proves nothing to it, and is no error', () => {
  const { directory, trust } = world()
  const file = fileOf(A, keyA)
  const witnessed = attachReceipt(file, { receipt: ask(directory, file, keyA, '2026-06-30T15:00:07Z').body.receipt })
  const unknown = { keys: trust().keys }
  const report = verify(witnessed, { trust: unknown })
  assert.deepEqual([report.valid, report.origin, report.segments[0].seals[0].time.status, codes(report)], [true, 'known', 'declared', ['warning:witness-unknown']])
  // and it does not save the seal of a revoked key
  directory.revoke(keyId(keyA), { since: '2026-12-01T00:00:00Z' }, '2026-12-05T00:00:00Z')
  assert.deepEqual(codes(verify(witnessed, { trust: { keys: trust().keys } })), ['warning:witness-unknown', 'error:origin-revoked'])
  // a receipt sealed by someone else under the name of the directory the verifier believes
  const impostor = new StandInDirectory({ address: 'https://directory.test', name: 'Test directory', key: generateKey() })
  impostor.register({ jwk: keyA, holder: A }, '2026-01-01T00:00:00Z')
  const fake = attachReceipt(file, { receipt: ask(impostor, file, keyA, '2026-06-30T15:00:07Z').body.receipt })
  assert.deepEqual(codes(verify(fake, { trust: trust() })), ['warning:witness-unknown', 'error:origin-revoked'])
})

test('of several receipts the earliest counts, and a receipt may be added to any segment at any time', () => {
  const { directory, trust } = world()
  const first = fileOf(A, keyA, '2026-06-30T15:00:00Z')
  const two = fileOf(B, keyB, '2028-09-30T10:00:00Z', first)
  // Alpha has its seal witnessed in 2029, long after Beta added its segment: nothing in the chain moves
  const late = attachReceipt(two, { sequence: 1, receipt: ask(directory, two, keyA, '2029-02-01T08:00:00Z', 1).body.receipt })
  const report = verify(late, { trust: trust() })
  assert.deepEqual([report.valid, report.chain, report.integrity, codes(report)], [true, 'complete', 'intact', []])
  assert.deepEqual(report.segments.map((s) => s.seals[0].time.status), ['proven', 'declared'])
  assert.equal(report.segments[0].seals[0].time.at, '2029-02-01T08:00:00Z')
  // a second directory witnessed the same seal earlier: its time is the one kept
  const second = new StandInDirectory({ address: 'https://second.test', name: 'Second directory', key: generateKey() })
  second.register({ jwk: keyA, holder: A }, '2026-01-01T00:00:00Z')
  const both = attachReceipt(late, { sequence: 1, receipt: ask(second, two, keyA, '2026-07-01T09:00:00Z', 1).body.receipt })
  const believed = { keys: trust().keys, directories: [directory.asTrusted, second.asTrusted] }
  assert.deepEqual(verify(both, { trust: believed }).segments[0].seals[0].time.by.name, 'Second directory')
})

test('software that does not verify seals says nothing of receipts: it did not check the seals they lie beside', () => {
  const { directory } = world()
  const file = fileOf(A, keyA)
  const witnessed = attachReceipt(file, { receipt: ask(directory, file, keyA, '2026-06-30T15:00:07Z').body.receipt })
  const report = verify(witnessed, { checkSeals: false })
  assert.deepEqual([report.valid, report.sealed, codes(report)], [true, 'not-checked', ['warning:seals-not-checked']])
})

test('a receipt is not a seal: it cannot stand in seals.json as one, nor a seal as a receipt', () => {
  const { directory } = world()
  const file = fileOf(A, keyA)
  const receipt = ask(directory, file, keyA, '2026-06-30T15:00:07Z').body.receipt
  const [protectedHeader, , signature] = receipt.split('.')
  assert.equal(JSON.parse(Buffer.from(protectedHeader, 'base64url')).typ, RECEIPT_TYPE)
  assert.equal(checkSeal(open(file).segments[0].files.get('segment.json'), { protected: protectedHeader, signature }).valid, false)
})

test('the tool: "aos witness" asks a directory over HTTP, keeps the receipt, and "aos verify" then says the time is proven', async () => {
  const { directory, trust } = world()
  const server = await directory.serve(0, () => new Date('2026-06-30T15:00:07Z'))
  try {
    const dir = mkdtempSync(path.join(tmpdir(), 'aos-witness-'))
    const at = (name) => path.join(dir, name)
    writeFileSync(at('file.hr'), fileOf(A, keyA))
    writeFileSync(at('key.json'), JSON.stringify(keyA))
    writeFileSync(at('trust.json'), JSON.stringify(trust()))
    const cli = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'src', 'cli.mjs')
    const run = (...args) => promisify(execFile)(process.execPath, [cli, ...args])
    const address = `http://127.0.0.1:${server.address().port}`
    // the stand-in goes by the name of its address: the request names the directory it is for
    directory.host = `127.0.0.1:${server.address().port}`
    const asked = await run('witness', at('file.hr'), '--key', at('key.json'), '--directory', address, '--trust', at('trust.json'), '--out', at('witnessed.hr'))
    assert.match(asked.stdout, /witnessed on 2026-06-30T15:00:07Z, entry 3 of the log/)
    const said = await run('verify', at('witnessed.hr'), '--trust', at('trust.json'))
    assert.match(said.stdout, /valid, sealed {2}\(integrity intact, chain complete, origin known\)/)
    assert.match(said.stdout, /\n {4}time proven by Test directory at 2026-06-30T15:00:07Z \(entry 3 of its log\)\n/)
    assert.match((await run('verify', at('file.hr'), '--trust', at('trust.json'))).stdout, /\n {4}time declared\n/)
    // another key than the one that sealed gets nothing
    writeFileSync(at('other.json'), JSON.stringify(keyB))
    await assert.rejects(run('witness', at('file.hr'), '--key', at('other.json'), '--directory', address, '--out', at('no.hr')), /no seal made with this key/)
    // the receipt in the file is the one the directory holds
    const kept = JSON.parse(open(readFileSync(at('witnessed.hr'))).segments[0].files.get('seals.json')).signatures[0]
    assert.equal(checkReceipt(kept.header.aosEvidence[0].receipt, kept, [{ kid: keyId(directory.key), jwk: publicJwk(directory.key), name: 'Test directory' }]).status, 'proven')
  } finally {
    server.close()
  }
})
