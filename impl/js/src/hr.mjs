// What the format .hr adds to the core (formats/hr/README.md): which parts a
// segment must hold, and that every segment of a file is about one person.
//
// The parts of .hr exist in two versions: 0.1, which defined its own employer,
// person, address and dates, and 0.2, which builds them from the common
// building blocks (common/). A reader reads each part by the version it
// declares; a writer writes 0.2. One file may hold segments of both, for ever:
// nobody converts another's segment.
//
// Payslips are in parts of type hr.payroll: one part for a year, or, in 0.2,
// one part for a month, so that the person can give some months and withhold
// the others (README, 2.3 and 10). A reader says which months are there and
// which parts were withheld; it never says what a withheld part held.
import { unknownCode } from './common.mjs'
import { open, readHeader } from './container.mjs'

/** What a writer of .hr declares in the header of its segments, and in each part. */
export const HR = { id: 'hr', version: '0.2', profile: 'employee-file' }
/** The versions of the parts this reader knows, each with its own schemas (formats/hr/schema/<version>/). */
export const HR_VERSIONS = ['0.1', '0.2']
export const REQUIRED = ['hr.identity', 'hr.employment']

const PAY_ELEMENTS = 'formats/hr/vocab/pay-elements.json'
const DOCUMENT_KINDS = 'formats/hr/vocab/document-kinds.json'

// letters and digits of any script, without accents or marks, without case: a name in Arabic stays a name
const squash = (v) => String(v ?? '').normalize('NFKD').replace(/\p{M}+/gu, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '')

/**
 * The date of birth of an identity part, read by the version the part declares:
 * `person.birth.date` in 0.1, `person.birthDate` (the common person) in 0.2. A
 * part of a version this reader does not know is read for what it recognises.
 */
export function birthDateOf(identity) {
  const p = identity?.person ?? {}
  if (identity?.version === '0.1') return p.birth?.date ?? ''
  if (identity?.version === '0.2') return p.birthDate ?? ''
  return p.birthDate ?? p.birth?.date ?? ''
}

/** What identifies the person of an identity part: the national number when there is one, the name and the date of birth otherwise. */
export function subjectKeys(identity) {
  const p = identity?.person ?? {}
  const nin = (p.identifiers ?? []).find((i) => i.scheme === 'dz:nin')?.value
  return { nin: nin ? squash(nin) : null, civil: `${squash(p.familyName)}|${squash(p.givenNames)}|${birthDateOf(identity)}` }
}

/** The month of a payslip, where each version keeps it: `period` in 0.1, `month` in 0.2. */
const monthOf = (slip) => slip?.month ?? slip?.period

/** The JSON parts of one type that are there in a segment, parsed: [{ path, value }]. A withheld or unreadable one is left out. */
function partsThere(segment, header, type) {
  const out = []
  for (const p of header.parts) {
    if (p.type !== type) continue
    const data = segment.files.get(p.path)
    if (!data) continue
    try {
      out.push({ path: p.path, value: JSON.parse(data.toString('utf8')) })
    } catch {
      // not JSON: the core says what it has to say of the part; the format reads nothing in it
    }
  }
  return out
}

/**
 * What a reader shows of the payslips of a file, segment by segment (README,
 * 10): the months that are there, and the parts that were withheld, by the
 * path their writer gave them. Nothing is said of what a withheld part held:
 * its path is a name, which the header keeps, and not its content.
 */
export function describeHr(bytes) {
  const out = []
  for (const s of open(bytes).segments) {
    const { header, problems } = readHeader(s)
    if (!header || problems.length) continue
    const months = new Set()
    for (const { value } of partsThere(s, header, 'hr.payroll')) for (const slip of value.payslips ?? []) if (monthOf(slip)) months.add(monthOf(slip))
    const withheld = header.parts.filter((p) => !s.files.has(p.path)).map((p) => ({ path: p.path, type: p.type }))
    out.push({ sequence: s.sequence, payslips: [...months].sort(), withheld })
  }
  return out
}

/**
 * What to withhold from a file so that, of its payslips, only those of the
 * given months stay: the list `withhold` takes (container.mjs). A part that
 * holds one of those months together with others cannot be cut: it was written
 * by year, and is given whole or not at all. The other parts are not touched.
 */
export function keepMonths(bytes, months) {
  const keep = new Set(months)
  for (const m of keep) if (!/^[0-9]{4}-(0[1-9]|1[0-2])$/.test(m)) throw new Error(`${m}: a month is written YYYY-MM`)
  const drop = []
  const found = new Set()
  for (const s of open(bytes).segments) {
    const { header, problems } = readHeader(s)
    if (!header || problems.length) continue
    for (const { path, value } of partsThere(s, header, 'hr.payroll')) {
      const held = [...new Set((value.payslips ?? []).map(monthOf))]
      const wanted = held.filter((m) => keep.has(m))
      wanted.forEach((m) => found.add(m))
      if (wanted.length === 0) drop.push({ sequence: s.sequence, path })
      else if (wanted.length < held.length) throw new Error(`segment ${s.sequence}, ${path} holds ${held.join(', ')} together: it was written by year, and can only be given whole or withheld whole`)
    }
  }
  const missing = [...keep].filter((m) => !found.has(m))
  if (missing.length) throw new Error(`the file holds no payslip of ${missing.join(', ')}`)
  return drop
}

/**
 * Checks of the format, on top of the verification of the core. Returns
 * findings in the same shape: { level, code, message, segment }.
 */
export function checkHr(bytes) {
  const findings = []
  const file = open(bytes)
  let subject = null
  for (const s of file.segments) {
    const { header, problems } = readHeader(s)
    if (!header || problems.length) continue
    for (const type of REQUIRED) {
      if (!header.parts.some((p) => p.type === type)) findings.push({ level: 'error', code: 'hr-part-missing', message: `a segment of a .hr file must hold a part of type ${type}`, segment: s.sequence })
    }
    // the version of each JSON part that is there: one this reader does not know is read for what it recognises, and said
    for (const p of header.parts) {
      if (!p.type.startsWith('hr.')) continue
      const data = s.files.get(p.path)
      if (!data) continue
      let value
      try {
        value = JSON.parse(data.toString('utf8'))
      } catch {
        continue
      }
      const version = value?.version
      // codes of the vocabularies that may grow: an unknown one is said, never refused. The pay elements are one
      // vocabulary for both versions; the kinds of documents are a closed list in 0.1 and a vocabulary from 0.2
      if (p.type === 'hr.payroll') for (const slip of value.payslips ?? []) for (const line of slip.lines ?? []) findings.push(...unknownCode(line.code, PAY_ELEMENTS, `${p.path}, a line of the payslip of ${slip.month ?? slip.period}`, s.sequence))
      if (p.type === 'hr.documents' && version !== '0.1') for (const d of value.documents ?? []) findings.push(...unknownCode(d.kind, DOCUMENT_KINDS, `the kind of ${d.path}`, s.sequence))
      if (!HR_VERSIONS.includes(version)) findings.push({ level: 'warning', code: 'hr-version-unknown', message: `${p.path} declares version ${JSON.stringify(version)} of the part, which this reader does not know: it is kept as it is and read only for what is recognised`, segment: s.sequence })
    }
    // the payslips of the parts 0.2, by year or by month: each is of the year, and of the month, its part states, and a
    // month has one payslip in a segment. Only what is there is read: nothing is known of a withheld part
    const seen = new Map()
    for (const { path, value } of partsThere(s, header, 'hr.payroll')) {
      if (value?.version === '0.1') continue
      for (const slip of value.payslips ?? []) {
        const month = monthOf(slip)
        if (typeof month !== 'string') continue
        if (value.month !== undefined && month !== value.month) findings.push({ level: 'error', code: 'hr-payroll-month', message: `${path} says it holds the month ${value.month} and holds a payslip of ${month}`, segment: s.sequence })
        else if (Number(month.slice(0, 4)) !== value.year) findings.push({ level: 'error', code: 'hr-payroll-month', message: `${path} says it holds the year ${value.year} and holds a payslip of ${month}`, segment: s.sequence })
        if (seen.has(month)) findings.push({ level: 'error', code: 'hr-payslip-duplicate', message: `the month ${month} has two payslips in this segment (${seen.get(month) === path ? `both in ${path}` : `${seen.get(month)} and ${path}`}): a month has one`, segment: s.sequence })
        else seen.set(month, path)
      }
      if (value.month !== undefined && Number(String(value.month).slice(0, 4)) !== value.year) findings.push({ level: 'error', code: 'hr-payroll-month', message: `${path} says it holds the month ${value.month} of the year ${value.year}`, segment: s.sequence })
    }
    const part = header.parts.find((p) => p.type === 'hr.identity')
    const data = part && s.files.get(part.path)
    if (!data) {
      if (part) findings.push({ level: 'warning', code: 'hr-identity-withheld', message: 'the identity of the person was withheld from this segment: it cannot be told whose it is', segment: s.sequence })
      continue
    }
    let keys
    try {
      keys = subjectKeys(JSON.parse(data.toString('utf8')))
    } catch {
      findings.push({ level: 'error', code: 'hr-identity', message: 'the identity part is not JSON', segment: s.sequence })
      continue
    }
    if (subject) {
      // one person: the same national number when both segments give one, the same name and date of birth otherwise,
      // whatever version of the identity part each segment declares
      const same = subject.nin && keys.nin ? subject.nin === keys.nin : subject.civil === keys.civil
      if (!same) findings.push({ level: 'error', code: 'hr-subject', message: `segment ${s.sequence} is about another person than segment ${subject.sequence}`, segment: s.sequence })
    } else subject = { ...keys, sequence: s.sequence }
  }
  return findings
}
