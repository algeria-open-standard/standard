// The rules of the common building blocks that every format checker follows
// (common/README.md): when two lists of numbers name the same company, which
// numbers have a form a text fixes, which codes a vocabulary holds, and how
// many decimals a sum in a currency may have.
import { readFileSync } from 'node:fs'

const load = (file) => JSON.parse(readFileSync(new URL(`../../../${file}`, import.meta.url), 'utf8'))

/** A value as it is compared: spaces and case set aside. */
export const bare = (v) => String(v ?? '').replace(/\s+/g, '').toUpperCase()

/**
 * Whether two lists of identifiers name the same company: at least one number
 * in common, and no scheme with two different values (common/README.md, 1.5;
 * the rule the core follows for an issuer, spec/trust.md).
 */
export function sameCompany(a = [], b = []) {
  let shared = false
  for (const x of a) {
    for (const y of b) {
      if (x.scheme !== y.scheme) continue
      if (bare(x.value) === bare(y.value)) shared = true
      else return false
    }
  }
  return shared
}

// the forms that a text read at the source fixes: those the registry states, and no other
const FORMS = new Map(
  load('registry/identifier-schemes.json')
    .schemes.filter((s) => s.form?.pattern)
    .map((s) => [s.scheme, new RegExp(s.form.pattern)]),
)

/** The findings for the numbers of a list that break the form their scheme states. */
export function identifierForms(identifiers, segment) {
  const findings = []
  for (const i of identifiers ?? []) {
    const form = FORMS.get(i.scheme)
    if (form && !form.test(bare(i.value))) findings.push({ level: 'error', code: 'identifier-form', message: `${i.scheme} ${i.value} does not have the form the body that assigns it gives (registry/identifier-schemes.json)`, segment })
  }
  return findings
}

const vocabularies = new Map()
/** The codes of a vocabulary of the standard, by the path of its file. */
export function vocabulary(file) {
  if (!vocabularies.has(file)) vocabularies.set(file, new Set(load(file).codes.map((c) => c.code)))
  return vocabularies.get(file)
}

/**
 * The finding for a code that a vocabulary which may grow does not hold. A code
 * written x-… is the writer's own and is never reported; any other unknown
 * code is said, and the file is not refused: the reader may be older than the
 * code (common/README.md, design rules).
 */
export function unknownCode(code, file, where, segment) {
  if (code === undefined || code === null || String(code).startsWith('x-') || vocabulary(file).has(code)) return []
  return [{ level: 'warning', code: 'code-unknown', message: `${where}: "${code}" is not a code of ${file} that this reader knows; it is kept as it is`, segment }]
}

// the decimals of the minor unit of a currency (ISO 4217), for those this reader was told
const MINOR_UNIT = { DZD: 2 }
/** Whether a decimal string has more decimals than its currency has; false when the currency is not one this reader knows. */
export function tooPrecise(value, currency) {
  const places = MINOR_UNIT[currency]
  return places !== undefined && (String(value).split('.')[1] ?? '').length > places
}

/** A part of a segment as parsed JSON, or why it could not be read: missing, withheld, broken. */
export function readPart(segment, header, type) {
  const part = header.parts.find((p) => p.type === type)
  if (!part) return { missing: true }
  const data = segment.files.get(part.path)
  if (!data) return { withheld: true, path: part.path }
  try {
    return { value: JSON.parse(data.toString('utf8')), path: part.path }
  } catch {
    return { broken: true, path: part.path }
  }
}
