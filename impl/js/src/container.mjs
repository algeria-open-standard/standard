// An AOS file: a chain of segments in a ZIP container (spec/core.md).
//
//   mimetype                       the kind of file
//   segments/0001/segment.json     the header of a segment: who issues it, what it holds, what it follows
//   segments/0001/seals.json       the seals over the bytes of that header, when the segment is sealed
//   segments/0001/parts/…          the data
//   segments/0001/files/…          attached documents
//   segments/0002/…                what the next issuer added
//
// A segment is never rewritten. Whoever adds one leaves the earlier ones byte
// for byte as received, and names the digest of the one before in its own
// header: its seal, when it sets one, then covers its own data and the chain
// it received. Sealing is apart from writing: a segment may be written
// unsealed, and its issuer may seal it afterwards without touching its header.
import { randomBytes, randomUUID } from 'node:crypto'

import { readJson, UTC } from './json.mjs'
import { checkSeal, digest, seal } from './seal.mjs'
import { resolve } from './trust.mjs'
import { checkReceipt, EVIDENCE_WITNESS, sealFingerprint, timeOf } from './witness.mjs'
import { ContainerError, readZip, safePath, writeZip } from './zip.mjs'

export const AOS_VERSION = '0.2'
/** The versions of the core a reader of 0.2 reads. A header of 0.1 is read by the same rules; it may lack "previous.sealing". */
export const READABLE = ['0.1', '0.2']
/** What a segment says of the seals of the one before it, as its writer found them. */
export const SEALINGS = ['sealed', 'unsealed', 'not-checked']
export const mediaType = (format) => `application/vnd.aos.${format}+zip`

/** A salt for a part: 128 random bits in base64url, which state nothing (core, 3.4). */
export const newSalt = () => randomBytes(16).toString('base64url')

/**
 * Gives a salt to the JSON parts that have none, so that the content of one
 * the holder withholds cannot be found by trying values against its digest.
 * `want(part, value)` says which parts are given one; the member is written
 * after `version`. Attached files are left as they are: nothing can be added
 * to their bytes. Returns the parts, and the paths of those that were salted.
 */
export function withSalts(parts, { want = () => true, salt = newSalt } = {}) {
  const salted = []
  const out = parts.map((part) => {
    if (part.type === 'file') return part
    const value = JSON.parse(part.data.toString('utf8'))
    if (value === null || typeof value !== 'object' || Array.isArray(value) || typeof value.salt === 'string' || !want(part, value)) return part
    const next = {}
    let placed = false
    for (const [key, member] of Object.entries(value)) {
      next[key] = member
      if (key === 'version') {
        next.salt = salt(part)
        placed = true
      }
    }
    if (!placed) next.salt = salt(part)
    salted.push(part.path)
    return { ...part, data: Buffer.from(JSON.stringify(next, null, 2) + '\n', 'utf8') }
  })
  return { parts: out, salted }
}
const DIGEST = /^sha-(256|384|512):[0-9a-f]+$/
const dirOf = (sequence) => `segments/${String(sequence).padStart(4, '0')}`

/** Opens an archive into its segments, without judging them. Throws a ContainerError on a container the standard refuses. */
export function open(bytes) {
  const files = readZip(bytes)
  const [first] = files.keys()
  if (first !== 'mimetype') throw new ContainerError('the first entry must be "mimetype"')
  const type = files.get('mimetype').toString('ascii')
  const m = /^application\/vnd\.aos\.([a-z][a-z0-9-]*)\+zip$/.exec(type)
  if (!m) throw new ContainerError(`not an AOS file: ${JSON.stringify(type.slice(0, 80))}`)
  const segments = new Map()
  for (const [name, data] of files) {
    if (name === 'mimetype') continue
    const s = /^segments\/(\d{4})\/(.+)$/.exec(name)
    if (!s) throw new ContainerError(`unexpected entry: ${name}`)
    const sequence = Number(s[1])
    const segment = segments.get(sequence) ?? { sequence, dir: dirOf(sequence), files: new Map() }
    segment.files.set(s[2], data)
    segments.set(sequence, segment)
  }
  if (segments.size === 0) throw new ContainerError('the file holds no segment')
  return { format: m[1], mediaType: type, segments: [...segments.values()].sort((a, b) => a.sequence - b.sequence) }
}

/** The header of a segment, parsed, with what is wrong with its shape (an empty list when nothing is). */
export function readHeader(segment) {
  const bytes = segment.files.get('segment.json')
  if (!bytes) return { problems: ['segment.json is missing'] }
  const read = readJson(bytes.toString('utf8'))
  if (read.problem) return { bytes, problems: [`segment.json: ${read.problem}`] }
  const header = read.value
  if (header === null || typeof header !== 'object' || Array.isArray(header)) return { bytes, problems: ['segment.json is not an object'] }
  const problems = []
  const need = (ok, what) => ok || problems.push(what)
  need(READABLE.includes(header.aos), `"aos" must be "${AOS_VERSION}"`)
  need(typeof header.format?.id === 'string' && typeof header.format?.version === 'string', '"format" must give an id and a version')
  need(header.sequence === segment.sequence, `"sequence" must be ${segment.sequence}, the number of its folder`)
  need(typeof header.id === 'string' && header.id.length > 0, '"id" is missing')
  need(typeof header.createdAt === 'string' && UTC.test(header.createdAt), '"createdAt" must be a date and time in UTC, like 2026-06-30T15:00:00Z')
  need(typeof header.issuer?.name === 'string' && Array.isArray(header.issuer?.identifiers), '"issuer" must give a name and identifiers')
  need(header.previous === null || (Number.isInteger(header.previous?.sequence) && DIGEST.test(header.previous?.digest ?? '')), '"previous" must be null or name a sequence and a digest')
  // since 0.2 a segment says whether the one before it bore a seal: without that, a seal could be removed unnoticed
  const said = header.previous?.sealing
  if (header.previous) need(said === undefined ? header.aos === '0.1' : SEALINGS.includes(said), '"previous.sealing" must be "sealed", "unsealed" or "not-checked"')
  const seen = new Set()
  for (const p of Array.isArray(header.parts) ? header.parts : (need(false, '"parts" must be a list'), [])) {
    need(safePath(p?.path) && /^(parts|files)\//.test(p.path), `part path not allowed: ${JSON.stringify(p?.path)}`)
    need(!seen.has(p?.path), `part listed twice: ${p?.path}`)
    seen.add(p?.path)
    need(typeof p?.type === 'string' && Number.isInteger(p?.size) && DIGEST.test(p?.digest ?? ''), `part ${p?.path}: type, size and digest are required`)
  }
  return { bytes, header, problems }
}

/**
 * The seals file of a segment, read without judging the seals themselves:
 *   { present: false }            no seals.json: the segment is unsealed
 *   { present: true, entries }    the entries of "signatures"
 *   { present: true, problem }    a seals.json that is not what the standard describes
 * An empty list is malformed: a segment without a seal has no seals.json.
 */
export function readSeals(segment) {
  const bytes = segment.files.get('seals.json')
  if (!bytes) return { present: false }
  const read = readJson(bytes.toString('utf8'))
  if (read.problem) return { present: true, problem: `seals.json: ${read.problem}` }
  const list = read.value?.signatures
  if (!Array.isArray(list) || list.length === 0) return { present: true, problem: 'seals.json must hold a list "signatures" of at least one seal' }
  if (!list.every((e) => e !== null && typeof e === 'object' && typeof e.protected === 'string' && typeof e.signature === 'string')) return { present: true, problem: 'each seal must hold "protected" and "signature"' }
  return { present: true, entries: list }
}

/**
 * The state of a segment as to its seals, cryptography only (whose key it is
 * comes after, with trust):
 *   sealed     at least one seal of the issuer verifies, and no seal fails
 *   unsealed   the segment has no seals.json
 *   invalid    seals are there, and one fails or none is a valid seal of the issuer
 * `checks` holds the result of checkSeal for each entry.
 */
export function sealingOf(segment, headerBytes) {
  const seals = readSeals(segment)
  if (!seals.present) return { state: 'unsealed', checks: [] }
  if (seals.problem) return { state: 'invalid', problem: seals.problem, checks: [] }
  const checks = seals.entries.map((entry) => checkSeal(headerBytes, entry))
  const ofIssuer = checks.some((x) => x.valid && x.kind === 'seal' && x.role === 'issuer')
  return { state: ofIssuer && checks.every((x) => x.valid) ? 'sealed' : 'invalid', ofIssuer, checks, entries: seals.entries }
}

/**
 * Adds a segment to a file (or starts a file when `bytes` is null). The
 * earlier segments are copied as they are.
 *
 * `parts` is a list of { path ("parts/…" or "files/…"), type, mediaType, data (Buffer) }.
 * `keys` is a list of { jwk (private), kind, role }: the first one is the
 * issuer's. Without a key the segment is written unsealed: its issuer may seal
 * it afterwards with `sealLast`.
 * `trust` is the verifier's trust store: what this issuer found when it checked
 * the segment before its own is written into the new header.
 * `checkSeals: false` is for a writer that does not verify seals (adoption
 * level 1): it records that the previous segment bore seals it did not check.
 */
export function append(bytes, { format, issuer, producer, parts, keys = [], trust, checkSeals = true, createdAt = new Date().toISOString(), id = `urn:uuid:${randomUUID()}` }) {
  const entries = [{ name: 'mimetype', data: Buffer.from(mediaType(format.id), 'ascii') }]
  let previous = null
  let sequence = 1
  if (bytes) {
    const file = open(bytes)
    if (file.format !== format.id) throw new ContainerError(`this is a .${file.format} file, not a .${format.id} file`)
    for (const s of file.segments) for (const [name, data] of s.files) entries.push({ name: `${s.dir}/${name}`, data })
    const last = file.segments.at(-1)
    const { bytes: headerBytes, header, problems } = readHeader(last)
    if (problems.length) throw new ContainerError(`the last segment cannot be followed: ${problems[0]}`)
    sequence = last.sequence + 1
    previous = { sequence: last.sequence, digest: digest(headerBytes) }
    if (!checkSeals) previous.sealing = last.files.has('seals.json') ? 'not-checked' : 'unsealed'
    else {
      // what this issuer saw of the seals it builds on, on the day it builds on them
      const found = sealingOf(last, headerBytes)
      if (found.state === 'invalid') throw new ContainerError(`the last segment cannot be followed: ${found.problem ?? 'its seals are not valid'}`)
      // the key is judged at the time of its seal: the one a directory witnessed, when the writer believes that directory
      const seals = found.checks.map((info, i) => ({ keyId: info.keyId ?? null, cryptographic: info.valid ? 'valid' : 'invalid', trust: info.valid ? resolve(info, header, trust, timeOf(found.entries[i], header.createdAt, trust?.directories).time).status : 'not-checked' }))
      Object.assign(previous, { sealing: found.state, checkedAt: createdAt, seals })
    }
  }
  const dir = dirOf(sequence)
  const header = {
    aos: AOS_VERSION,
    format,
    sequence,
    id,
    createdAt,
    issuer,
    ...(producer ? { producer } : {}),
    previous,
    parts: parts.map((p) => ({ path: p.path, type: p.type, mediaType: p.mediaType, size: p.data.length, digest: digest(p.data) })),
  }
  // the bytes written are the bytes sealed, now or later: nobody re-serialises a header afterwards
  const headerBytes = Buffer.from(JSON.stringify(header, null, 2) + '\n', 'utf8')
  entries.push({ name: `${dir}/segment.json`, data: headerBytes })
  if (keys.length) entries.push({ name: `${dir}/seals.json`, data: sealsFile(headerBytes, keys) })
  for (const p of parts) entries.push({ name: `${dir}/${p.path}`, data: p.data })
  return writeZip(entries)
}

const sealsFile = (headerBytes, keys) => Buffer.from(JSON.stringify({ signatures: keys.map((k) => seal(headerBytes, k.jwk, { kind: k.kind, role: k.role, x5c: k.x5c })) }, null, 2) + '\n', 'utf8')

/**
 * Seals the last segment of a file, which was written unsealed. Nothing else
 * changes: `segment.json` stays byte for byte what its issuer wrote, the seal
 * is set beside it. Only the last segment can be sealed this way: an earlier
 * one already has a segment after it that says it bore no seal.
 *
 * `keys` is a list of { jwk (private), kind, role }, as for `append`.
 */
export function sealLast(bytes, keys) {
  if (!Array.isArray(keys) || keys.length === 0) throw new ContainerError('a key is needed to seal')
  const file = open(bytes)
  const last = file.segments.at(-1)
  const { bytes: headerBytes, header, problems } = readHeader(last)
  if (problems.length) throw new ContainerError(`the last segment cannot be sealed: ${problems[0]}`)
  if (last.files.has('seals.json')) throw new ContainerError('the last segment already bears seals: only an unsealed segment is sealed afterwards')
  // nobody seals what does not hold together: the seal would vouch for a header its own parts contradict
  const listed = new Map(header.parts.map((p) => [p.path, p]))
  for (const [name, data] of last.files) {
    if (name === 'segment.json') continue
    const p = listed.get(name)
    if (!p) throw new ContainerError(`the last segment cannot be sealed: ${name} is not in its header`)
    if (data.length !== p.size || digest(data, p.digest.split(':')[0]) !== p.digest) throw new ContainerError(`the last segment cannot be sealed: ${name} is not what its header says`)
  }
  const entries = [{ name: 'mimetype', data: Buffer.from(file.mediaType, 'ascii') }]
  for (const s of file.segments) {
    for (const [name, data] of s.files) {
      entries.push({ name: `${s.dir}/${name}`, data })
      // the seals go where a sealed segment has them: right after its header
      if (s === last && name === 'segment.json') entries.push({ name: `${s.dir}/seals.json`, data: sealsFile(headerBytes, keys) })
    }
  }
  return writeZip(entries)
}

/**
 * The seals of a segment (the last one when `sequence` is not given), each
 * with its fingerprint: what a directory is asked to witness.
 * Returns { sequence, seals: [{ index, keyId, fingerprint, entry }] }.
 */
export function sealsOf(bytes, sequence) {
  const file = open(bytes)
  const segment = sequence === undefined ? file.segments.at(-1) : file.segments.find((s) => s.sequence === sequence)
  if (!segment) throw new ContainerError(`the file holds no segment ${sequence}`)
  const seals = readSeals(segment)
  if (!seals.present) throw new ContainerError(`segment ${segment.sequence} bears no seal: there is nothing to witness`)
  if (seals.problem) throw new ContainerError(seals.problem)
  const { bytes: headerBytes } = readHeader(segment)
  return { sequence: segment.sequence, seals: seals.entries.map((entry, index) => ({ index, keyId: checkSeal(headerBytes, entry).keyId, fingerprint: sealFingerprint(entry), entry })) }
}

/**
 * Puts a receipt beside the seal it witnesses, in `seals.json`. Nothing else
 * changes: the header and the parts stay byte for byte, and so do the two
 * strings of the seal. Any segment may receive one, at any time: no header
 * says anything of the evidence that lies beside a seal.
 *
 * `directories`, when given, are the directories the tool believes: a receipt
 * that one of them sealed is checked against its key before it is kept.
 */
export function attachReceipt(bytes, { sequence, index = 0, receipt, directories = [] }) {
  const file = open(bytes)
  const segment = sequence === undefined ? file.segments.at(-1) : file.segments.find((s) => s.sequence === sequence)
  if (!segment) throw new ContainerError(`the file holds no segment ${sequence}`)
  const seals = readSeals(segment)
  if (!seals.present || seals.problem || !seals.entries[index]) throw new ContainerError(`segment ${segment?.sequence} has no seal ${index + 1} to put a receipt beside`)
  const found = checkReceipt(receipt, seals.entries[index], directories)
  if (found.status === 'invalid') throw new ContainerError(`this receipt is not kept: ${found.why}`)
  const signatures = seals.entries.map((entry, i) => (i !== index ? entry : { ...entry, header: { ...entry.header, aosEvidence: [...(entry.header?.aosEvidence ?? []), { type: EVIDENCE_WITNESS, receipt }] } }))
  const rewritten = Buffer.from(JSON.stringify({ signatures }, null, 2) + '\n', 'utf8')
  const entries = [{ name: 'mimetype', data: Buffer.from(file.mediaType, 'ascii') }]
  for (const s of file.segments) for (const [name, data] of s.files) entries.push({ name: `${s.dir}/${name}`, data: s === segment && name === 'seals.json' ? rewritten : data })
  return writeZip(entries)
}

// the findings that say something was changed, or cannot be what its header or its seals say
const INTEGRITY = ['container', 'header', 'format', 'unlisted-file', 'part-altered', 'seals-malformed', 'seal-invalid', 'no-issuer-seal', 'seal-removed', 'witness-invalid']

/**
 * Verifies a file. The report never says a single "valid": it gives
 *   sealed     how many of the segments bear a valid seal of their issuer: all, some, none
 *   integrity  intact (every segment is under a seal), unproven (nothing contradicts
 *              anything, but no seal covers at least one segment), broken
 *   chain      do the segments follow each other, and is the beginning there?
 *   origin     who sealed each segment, as far as the verifier's trust store knows?
 * and, for each seal, its time: proven, when a directory the verifier believes
 * witnessed it, or declared, when there is only the date its segment gives.
 * `valid` means only that the file is well formed and that nothing in it
 * contradicts anything: an unsealed file can be valid, and proves nothing.
 * Findings of level "error" make the file invalid; "warning" is for what a
 * person must know before relying on it.
 *
 * `checkSeals: false` is the reading of an implementation that does not verify
 * seals (adoption level 1): it says of every seal that it was not checked.
 *
 * `received` is the verifier's own record of when it first received seals
 * (spec/trust.md, 3.2): a list of { fingerprint, at }, the fingerprint being that
 * of the seal (witness.mjs, sealFingerprint). Without it, nothing changes. With
 * it, the seal of a key revoked after the moment this verifier received it is
 * believed by this verifier, and its time says "received", not "proven".
 */
export function verify(bytes, { trust = { keys: [] }, checkSeals = true, received = [] } = {}) {
  const firstReceived = new Map()
  for (const r of received) {
    const known = firstReceived.get(r.fingerprint)
    if (!known || Date.parse(r.at) < Date.parse(known)) firstReceived.set(r.fingerprint, r.at)
  }
  const findings = []
  const note = (level, code, message, segment) => findings.push({ level, code, message, ...(segment ? { segment } : {}) })
  let file
  try {
    file = open(bytes)
  } catch (err) {
    if (!(err instanceof ContainerError)) throw err
    return { valid: false, sealed: 'none', integrity: 'broken', findings: [{ level: 'error', code: 'container', message: err.message }], segments: [] }
  }
  const segments = []
  let before = null
  for (const s of file.segments) {
    const { bytes: headerBytes, header, problems } = readHeader(s)
    const out = { sequence: s.sequence, sealing: s.files.has('seals.json') ? 'invalid' : 'unsealed', covered: false, seals: [], parts: [] }
    segments.push(out)
    if (!header || problems.length) {
      for (const p of problems) note('error', 'header', p, s.sequence)
      before = null
      continue
    }
    Object.assign(out, { id: header.id, createdAt: header.createdAt, issuer: header.issuer, format: header.format })
    if (header.format.id !== file.format) note('error', 'format', `the segment is of format "${header.format.id}" in a .${file.format} file`, s.sequence)

    // the parts: every file of the segment is listed, every listed file is intact or withheld
    const listed = new Set(header.parts.map((p) => p.path))
    for (const name of s.files.keys()) if (name !== 'segment.json' && name !== 'seals.json' && !listed.has(name)) note('error', 'unlisted-file', `${name} is in the segment but not in its header: nobody answers for it`, s.sequence)
    for (const p of header.parts) {
      const data = s.files.get(p.path)
      const state = !data ? 'withheld' : data.length === p.size && digest(data, p.digest.split(':')[0]) === p.digest ? 'intact' : 'altered'
      out.parts.push({ path: p.path, type: p.type, state })
      if (state === 'altered') note('error', 'part-altered', `${p.path} is not what its header says`, s.sequence)
    }

    // the seals: none is a state, said plainly; some that do not hold is an error
    const seals = readSeals(s)
    if (!seals.present) note('warning', 'unsealed', 'this segment bears no seal: nothing proves who wrote it or that it was not changed', s.sequence)
    else if (seals.problem) note('error', 'seals-malformed', seals.problem, s.sequence)
    else if (!checkSeals) {
      out.sealing = 'not-checked'
      note('warning', 'seals-not-checked', 'this segment bears seals, and this reader does not verify seals: they were not checked', s.sequence)
    } else {
      for (const entry of seals.entries) {
        const info = checkSeal(headerBytes, entry)
        // when the seal was made: what a directory witnessed, or else what the segment declares
        const when = info.valid ? timeOf(entry, header.createdAt, trust?.directories) : null
        const origin = info.valid ? resolve(info, header, trust, when.time, firstReceived.get(sealFingerprint(entry)) ?? null) : null
        // the verifier's record of reception, when it decided, is the time of the seal for this verifier
        const time = origin?.time ?? when?.time
        if (origin?.time) delete origin.time
        out.seals.push({ keyId: info.keyId, algorithm: info.algorithm, kind: info.kind, role: info.role, valid: info.valid, ...(info.why ? { why: info.why } : {}), ...(time ? { time } : {}), ...(origin ? { origin } : {}) })
        for (const f of when?.findings ?? []) note(f.level, f.code, f.message, s.sequence)
        if (!info.valid) note('error', 'seal-invalid', info.why, s.sequence)
        else if (origin.status === 'unknown-key') note('warning', 'origin-unknown', origin.why, s.sequence)
        // each way an origin is refused has its code, named in full: registry/findings.json is held to the source
        else if (origin.status === 'holder-mismatch') note('error', 'origin-holder-mismatch', origin.why, s.sequence)
        else if (origin.status === 'outside-validity') note('error', 'origin-outside-validity', origin.why, s.sequence)
        else if (origin.status === 'revoked') note('error', 'origin-revoked', origin.why, s.sequence)
        else if (origin.status !== 'trusted') throw new Error(`an origin of status "${origin.status}" has no finding`)
        else if (origin.why) note('warning', 'origin-note', origin.why, s.sequence)
      }
      const ofIssuer = out.seals.some((x) => x.valid && x.kind === 'seal' && x.role === 'issuer')
      if (!ofIssuer) note('error', 'no-issuer-seal', 'no valid seal of the issuer', s.sequence)
      if (ofIssuer && out.seals.every((x) => x.valid)) out.sealing = 'sealed'
    }

    // the chain
    if (header.previous === null) {
      out.chain = 'first'
      if (s.sequence !== 1) note('error', 'chain', 'a segment that follows nothing must be the first', s.sequence)
    } else if (!before) {
      out.chain = 'previous-missing'
      note('warning', 'chain-incomplete', `the file does not hold segment ${header.previous.sequence}, which this one follows: what came before is not shown`, s.sequence)
    } else if (header.previous.sequence !== before.sequence || header.previous.digest !== digest(before.bytes, header.previous.digest.split(':')[0])) {
      out.chain = 'broken'
      note('error', 'chain', `this segment does not follow segment ${before.sequence} as it is in the file`, s.sequence)
    } else {
      out.chain = 'linked'
      // what this segment says of the seals of the one before it, against what is there now
      const said = header.previous.sealing
      if ((said === 'sealed' || said === 'not-checked') && before.sealing === 'unsealed') note('error', 'seal-removed', `segment ${before.sequence} bore a seal when segment ${s.sequence} was added, and bears none now: its seal was removed`, before.sequence)
      else if (said === 'unsealed' && before.sealing !== 'unsealed') note('warning', 'sealed-later', `segment ${before.sequence} bore no seal when segment ${s.sequence} was added: it was sealed afterwards`, before.sequence)
    }
    // a segment dated before the one it follows: possible only if a date is wrong, and worth a look
    if (before && Date.parse(header.createdAt) < Date.parse(before.createdAt)) note('warning', 'chain-dates', `this segment is dated before segment ${before.sequence}, which it follows`, s.sequence)
    before = { sequence: s.sequence, bytes: headerBytes, createdAt: header.createdAt, sealing: out.sealing }
  }
  // a segment is under a seal when it is sealed, or when a later one that follows it is: that seal fixes it, without saying who wrote it
  for (let i = segments.length - 1; i >= 0; i--) {
    const next = segments[i + 1]
    segments[i].covered = segments[i].sealing === 'sealed' || Boolean(next && next.chain === 'linked' && next.covered)
  }
  const errors = findings.filter((f) => f.level === 'error')
  const count = segments.filter((s) => s.sealing === 'sealed').length
  return {
    format: file.format,
    valid: errors.length === 0,
    sealed: segments.some((s) => s.sealing === 'not-checked') ? 'not-checked' : count === segments.length ? 'all' : count > 0 ? 'some' : 'none',
    integrity: errors.some((f) => INTEGRITY.includes(f.code)) ? 'broken' : segments.every((s) => s.covered) ? 'intact' : 'unproven',
    chain: errors.some((f) => f.code === 'chain') ? 'broken' : findings.some((f) => f.code === 'chain-incomplete') ? 'incomplete' : 'complete',
    origin: segments.every((s) => s.seals.some((x) => x.valid && x.origin?.status === 'trusted')) ? 'known' : errors.some((f) => f.code.startsWith('origin-')) ? 'refused' : 'unknown',
    segments,
    findings,
  }
}

/**
 * Withholds parts: the holder of a file may give it without some of its parts
 * (a salary history, a document). The seals stay valid, since they cover the
 * digests of the parts and not the parts; the reader sees which were withheld.
 * `drop` is a list of { sequence, path }. No key is needed.
 */
export function withhold(bytes, drop) {
  const file = open(bytes)
  const entries = [{ name: 'mimetype', data: Buffer.from(file.mediaType, 'ascii') }]
  for (const s of file.segments) {
    for (const [name, data] of s.files) {
      const dropped = drop.some((d) => d.sequence === s.sequence && d.path === name)
      if (dropped && (name === 'segment.json' || name === 'seals.json')) throw new ContainerError('a header or its seals cannot be withheld')
      if (!dropped) entries.push({ name: `${s.dir}/${name}`, data })
    }
  }
  return writeZip(entries)
}
