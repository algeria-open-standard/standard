// The time of a seal, witnessed by a key directory (spec/seal.md, 6; spec/trust.md, 5.8).
//
// A seal says who, not when: the date of a segment is its issuer's word. So
// the holder of a key sends the fingerprint of the seal it just made to the
// directory, which writes it in its public log with the time and answers with
// a receipt. The receipt stays beside the seal, in seals.json. The directory
// sees a fingerprint and a key, never the file.
import { createPrivateKey, createPublicKey, sign, verify } from 'node:crypto'

import { readJson } from './json.mjs'
import { ALGORITHMS, digest, keyId, publicJwk } from './seal.mjs'

/** What the holder of a key sends to a directory to have one of its seals witnessed. */
export const WITNESS_REQUEST_TYPE = 'aos-witness-request+jws'
/** What the directory answers: the receipt. */
export const RECEIPT_TYPE = 'aos-witness+jws'
/** The type of the evidence that carries a receipt, in the unprotected header of a seal. */
export const EVIDENCE_WITNESS = 'aos-witness'
/** A declared date may run ahead of the proven one by this much before a reader points it out: clocks differ. */
export const TOLERANCE_SECONDS = 300

const DIGEST = /^sha-256:[0-9a-f]{64}$/
// the time of a receipt is the time of an entry of the log: UTC, to the second
const SECOND = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])T([01]\d|2[0-3]):[0-5]\d:[0-5]\dZ$/
const b64u = (bytes) => Buffer.from(bytes).toString('base64url')
const unb64u = (text) => Buffer.from(text, 'base64url')
const algorithmOf = (jwk) => (jwk.kty === 'OKP' && jwk.crv === 'Ed25519' ? 'EdDSA' : jwk.kty === 'EC' && jwk.crv === 'P-256' ? 'ES256' : null)

/** A JWS in compact serialization over some bytes, with the header given. */
function signCompact(header, payload, privateJwk) {
  const input = Buffer.from(`${b64u(JSON.stringify(header))}.${b64u(payload)}`, 'ascii')
  const key = createPrivateKey({ key: privateJwk, format: 'jwk' })
  const signature = header.alg === 'EdDSA' ? sign(null, input, key) : sign('sha256', input, { key, dsaEncoding: 'ieee-p1363' })
  return `${input.toString('ascii')}.${b64u(signature)}`
}

/** Reads a compact JWS without judging its signature: { header, payload, input, signature } or { problem }. */
function readCompact(text) {
  const parts = typeof text === 'string' ? text.trim().split('.') : []
  if (parts.length !== 3 || parts.some((p) => !/^[A-Za-z0-9_-]+$/.test(p))) return { problem: 'not a JWS in compact serialization' }
  const read = readJson(unb64u(parts[0]).toString('utf8'))
  if (read.problem || read.value === null || typeof read.value !== 'object' || Array.isArray(read.value)) return { problem: `a JWS whose header is not readable: ${read.problem ?? 'not an object'}` }
  return { header: read.value, payload: unb64u(parts[1]), input: Buffer.from(`${parts[0]}.${parts[1]}`, 'ascii'), signature: unb64u(parts[2]) }
}

function signatureHolds(jwk, alg, input, signature) {
  try {
    if (algorithmOf(jwk) !== alg) return false
    const key = createPublicKey({ key: publicJwk(jwk), format: 'jwk' })
    return alg === 'EdDSA' ? verify(null, input, key, signature) : signature.length === 64 && verify('sha256', input, { key, dsaEncoding: 'ieee-p1363' }, signature)
  } catch {
    return false
  }
}

/** True when an object holds exactly these members: the shapes of a request and of a receipt are closed. */
const only = (object, names) => Object.keys(object).length === names.length && names.every((n) => n in object)

/** Some bytes read as a JSON object, the way the standard reads JSON, or null. */
function objectOf(bytes) {
  const read = readJson(Buffer.from(bytes).toString('utf8'))
  return read.problem || read.value === null || typeof read.value !== 'object' || Array.isArray(read.value) ? null : read.value
}

/**
 * The fingerprint of a seal: SHA-256 over the ASCII bytes of
 * `<protected>.<signature>`, the two strings of its entry in seals.json as
 * they are written there. It covers the signature value and the header that
 * names the key; it holds nothing of the segment.
 */
export const sealFingerprint = (entry) => digest(Buffer.from(`${entry.protected}.${entry.signature}`, 'ascii'))

/** The name a directory goes by in a request and in a receipt: the host of its address, with its port if it has one, in lowercase. */
export const directoryName = (address) => (/^[a-z][a-z0-9+.-]*:\/\//i.test(address) ? new URL(address).host : String(address)).toLowerCase()

/**
 * Asks a directory to witness a seal: a compact JWS, signed with the key that
 * made the seal, over { fingerprint, directory }. Only the holder of the key
 * can ask, and the request is good for the directory it names alone.
 */
export function witnessRequest(entry, privateJwk, directory) {
  const sealHeader = objectOf(unb64u(entry.protected ?? ''))
  if (!sealHeader || sealHeader.kid !== keyId(privateJwk)) throw new Error('this seal was not made with this key: only the key that sealed asks for its seal to be witnessed')
  return requestFor(sealFingerprint(entry), privateJwk, directory)
}

/** The request itself, for a fingerprint: what `witnessRequest` signs once it has checked whose seal it is. */
export function requestFor(fingerprint, privateJwk, directory) {
  const payload = Buffer.from(JSON.stringify({ fingerprint, directory: directoryName(directory) }), 'utf8')
  return signCompact({ alg: algorithmOf(privateJwk), typ: WITNESS_REQUEST_TYPE, kid: keyId(privateJwk) }, payload, privateJwk)
}

/**
 * What a directory reads of a request before it looks the key up:
 * { fingerprint, kid, holds(publicJwk) } or { code, problem }. The signature
 * is checked by `holds`, once the directory has found the key it published
 * under that identifier.
 */
export function readWitnessRequest(text, directory) {
  const jws = readCompact(text)
  if (jws.problem) return { code: 'invalid', problem: `the request is ${jws.problem}` }
  const { header } = jws
  if (header.typ !== WITNESS_REQUEST_TYPE) return { code: 'invalid', problem: `type ${JSON.stringify(header.typ)} is not ${WITNESS_REQUEST_TYPE}` }
  if (!only(header, ['alg', 'typ', 'kid']) || !ALGORITHMS.includes(header.alg) || typeof header.kid !== 'string') return { code: 'invalid', problem: 'the header must give an allowed algorithm, its type and the identifier of the key, and nothing else' }
  const payload = objectOf(jws.payload)
  if (!payload || !only(payload, ['fingerprint', 'directory']) || typeof payload.fingerprint !== 'string' || !DIGEST.test(payload.fingerprint) || typeof payload.directory !== 'string') return { code: 'invalid', problem: 'the payload must give "fingerprint" (sha-256: and 64 hexadecimal digits) and "directory"' }
  if (payload.directory.toLowerCase() !== directoryName(directory)) return { code: 'wrong_directory', problem: `this request is for ${payload.directory}, not for this directory` }
  return { fingerprint: payload.fingerprint, kid: header.kid, holds: (jwk) => keyId(jwk) === header.kid && signatureHolds(jwk, header.alg, jws.input, jws.signature) }
}

/**
 * The receipt a directory gives: a compact JWS, sealed with the key of the
 * directory, over what it wrote in its log.
 * `log` is { seq, hash }: the place of the entry in the public log.
 */
export function makeReceipt({ fingerprint, kid, witnessedAt, directory, log }, directoryPrivateJwk) {
  const payload = Buffer.from(JSON.stringify({ fingerprint, kid, witnessedAt, directory: directoryName(directory), log: { seq: log.seq, hash: log.hash } }), 'utf8')
  return signCompact({ alg: algorithmOf(directoryPrivateJwk), typ: RECEIPT_TYPE, kid: keyId(directoryPrivateJwk) }, payload, directoryPrivateJwk)
}

/**
 * Checks a receipt against the seal it lies beside. `directories` is the list
 * of the directories whose receipts the verifier believes:
 * [{ kid, jwk, name?, address? }]. Returns { status, … } with status one of:
 *   proven              the receipt is of this seal and bears the seal of a directory the verifier believes: { at, by, log }
 *   unknown-directory   the receipt is of this seal, sealed with a key the verifier does not know: it proves nothing to this verifier
 *   invalid             malformed, of another seal, or its signature does not hold: { why }
 */
export function checkReceipt(receipt, entry, directories = []) {
  const jws = readCompact(receipt)
  if (jws.problem) return { status: 'invalid', why: `the receipt is ${jws.problem}` }
  const { header } = jws
  if (header.typ !== RECEIPT_TYPE) return { status: 'invalid', why: `the receipt has type ${JSON.stringify(header.typ)}, not ${RECEIPT_TYPE}` }
  if (!only(header, ['alg', 'typ', 'kid']) || !ALGORITHMS.includes(header.alg) || typeof header.kid !== 'string') return { status: 'invalid', why: 'the header of the receipt must give an allowed algorithm, its type and the identifier of the key of the directory, and nothing else' }
  const p = objectOf(jws.payload)
  const shaped =
    p &&
    only(p, ['fingerprint', 'kid', 'witnessedAt', 'directory', 'log']) &&
    p.log !== null &&
    typeof p.log === 'object' &&
    only(p.log, ['seq', 'hash']) &&
    typeof p.fingerprint === 'string' &&
    DIGEST.test(p.fingerprint) &&
    typeof p.kid === 'string' &&
    typeof p.witnessedAt === 'string' &&
    SECOND.test(p.witnessedAt) &&
    typeof p.directory === 'string' &&
    Number.isInteger(p.log?.seq) &&
    p.log.seq >= 1 &&
    typeof p.log?.hash === 'string' &&
    DIGEST.test(p.log.hash)
  if (!shaped) return { status: 'invalid', why: 'the receipt does not give a fingerprint, a key, a time, a directory and a place in its log' }
  // the receipt must be of this seal: its fingerprint, and the key that made it
  const sealHeader = objectOf(unb64u(entry.protected ?? ''))
  if (p.fingerprint !== sealFingerprint(entry) || p.kid !== sealHeader?.kid) return { status: 'invalid', why: 'the receipt is of another seal' }
  const out = { at: p.witnessedAt, directory: p.directory, directoryKeyId: header.kid, log: { seq: p.log.seq, hash: p.log.hash } }
  const known = directories.find((d) => d.kid === header.kid)
  if (!known) return { ...out, status: 'unknown-directory', why: `the receipt bears the seal of a directory this verifier does not know (${p.directory}): it is not counted` }
  if (!known.jwk || !signatureHolds(known.jwk, header.alg, jws.input, jws.signature)) return { ...out, status: 'invalid', why: 'the seal of the directory on the receipt does not hold' }
  return { ...out, status: 'proven', by: { kid: known.kid, name: known.name ?? p.directory } }
}

/**
 * The time of one seal: the earliest that a believed directory witnessed, or
 * else the date its segment declares. `entry` is the entry of seals.json,
 * `declared` the "createdAt" of the header.
 * Returns { time: { status: 'proven' | 'declared', at, by?, log? }, findings: [{ level, code, message }] }.
 */
export function timeOf(entry, declared, directories = []) {
  const findings = []
  const say = (level, code, message) => findings.push({ level, code, message })
  const evidence = entry.header?.aosEvidence
  let proven = null
  if (entry.header !== undefined && (entry.header === null || typeof entry.header !== 'object' || Array.isArray(entry.header))) say('error', 'witness-invalid', 'the unprotected header of the seal is not an object')
  else if (evidence !== undefined && !Array.isArray(evidence)) say('error', 'witness-invalid', '"aosEvidence" is not a list')
  else {
    for (const item of evidence ?? []) {
      if (item === null || typeof item !== 'object' || typeof item.type !== 'string') say('error', 'witness-invalid', 'an evidence does not say its type')
      else if (item.type !== EVIDENCE_WITNESS) say('warning', 'evidence-unknown', `evidence of type ${JSON.stringify(item.type)}, which this reader does not know: it is not counted`)
      else {
        const found = checkReceipt(item.receipt, entry, directories)
        if (found.status === 'invalid') say('error', 'witness-invalid', found.why)
        else if (found.status === 'unknown-directory') say('warning', 'witness-unknown', found.why)
        else if (!proven || Date.parse(found.at) < Date.parse(proven.at)) proven = found
      }
    }
  }
  if (!proven) return { time: { status: 'declared', at: declared }, findings }
  // the seal existed when the directory saw it: a header that says it was written later is wrong, clocks apart
  if (Date.parse(declared) > Date.parse(proven.at) + TOLERANCE_SECONDS * 1000) say('warning', 'declared-after-proven', `the segment says it was written on ${declared}, and ${proven.by.name} witnessed its seal on ${proven.at}, before: the declared date is wrong`)
  return { time: { status: 'proven', at: proven.at, by: proven.by, log: proven.log }, findings }
}

/** How a public log writes one of its entries: the hash covers the entry as written, without its hash. */
export function logEntry({ seq, at, kind, kid = null, holder = null, detail = {}, previous = null }) {
  const body = { seq, at, kind, kid, holder, detail, previous }
  return { ...body, hash: digest(Buffer.from(JSON.stringify(body), 'utf8')) }
}

/**
 * Checks a receipt against the public log it names. `found` is what
 * checkReceipt returned, `fingerprint` the fingerprint of the seal, `entries`
 * entries of the log as the directory publishes them. The receipt must point
 * at an entry that says the same thing, and whose hash is the hash of what it
 * says.
 */
export function checkReceiptAgainstLog(found, fingerprint, entries) {
  const entry = entries.find((e) => e.seq === found.log.seq)
  if (!entry) return { found: false, why: `the log shown does not hold entry ${found.log.seq}` }
  const { hash, ...body } = entry
  if (digest(Buffer.from(JSON.stringify(body), 'utf8')) !== hash) return { found: true, matches: false, why: `entry ${entry.seq} of the log does not have the hash it bears` }
  const same = hash === found.log.hash && entry.kind === 'seal-witnessed' && entry.at === found.at && entry.detail?.fingerprint === fingerprint
  return same ? { found: true, matches: true } : { found: true, matches: false, why: `entry ${entry.seq} of the log is not the one the receipt describes` }
}
