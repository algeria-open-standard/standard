// What the format .books adds to the core (formats/books/README.md): which
// parts a segment must hold, that a file is about one entity and one financial
// year, is kept in one currency and one chart of accounts, and has one scope
// (the books, or an extract of them), that every entry
// balances and uses accounts the file declares inside the cadre of the SCF,
// and that a later segment adds entries without ever rewriting one.
import { identifierForms, readPart, sameCompany, tooPrecise, unknownCode } from './common.mjs'
import { open, readHeader } from './container.mjs'

export const BOOKS = { id: 'books', version: '0.1', profile: 'entries' }
export const REQUIRED = ['books.header', 'books.entries']
export const SCOPES = ['books', 'extract']

const REFERENCE_KINDS = 'common/vocab/reference-kinds.json'
const AUXILIARY_KINDS = 'formats/books/vocab/auxiliary-kinds.json'
const JOURNAL_KINDS = 'formats/books/vocab/journal-kinds.json'

/**
 * The cadre comptable of the SCF: the two-digit accounts of the nomenclature,
 * without those printed "(disponible)" (arrêté du 26 juillet 2008, 312-1, JO
 * n° 19 of 25 March 2009, p. 39 to 45). The same list as the accounts marked
 * `cadre` in formats/books/vocab/scf-accounts.json, which a test holds it to.
 */
export const CADRE = new Set(
  '10 11 12 13 15 16 17 18 20 21 22 23 26 27 28 29 30 31 32 33 34 35 36 37 38 39 40 41 42 43 44 45 46 47 48 49 50 51 52 53 54 58 59 60 61 62 63 64 65 66 67 68 69 70 72 73 74 75 76 77 78'.split(' '),
)
// classes 0, 8 and 9 are outside the cadre and used freely (312.3, p. 40)
const FREE_CLASSES = new Set(['0', '8', '9'])

/** Whether an account of the SCF chart lies inside the cadre, or in a class left free. */
export const inCadre = (number) => FREE_CLASSES.has(String(number)[0]) || CADRE.has(String(number).slice(0, 2))

// amounts are decimal strings: summed as integers of millionths, never as floating point
const SCALE = 6
export function units(value) {
  const [whole, fraction = ''] = String(value).split('.')
  return BigInt(whole) * 10n ** BigInt(SCALE) + BigInt((fraction + '0'.repeat(SCALE)).slice(0, SCALE))
}
export function decimal(n) {
  const sign = n < 0n ? '-' : ''
  const abs = n < 0n ? -n : n
  const s = abs.toString().padStart(SCALE + 1, '0')
  const fraction = s.slice(-SCALE).replace(/0+$/, '').padEnd(2, '0')
  return `${sign}${s.slice(0, -SCALE)}.${fraction}`
}

/**
 * What the file says it is, from its first segment that can be read: whose
 * entries, of which financial year, and whether they are the books or an
 * extract of them. A reader says it before anything else (README, 6).
 */
export function describeBooks(bytes) {
  for (const s of open(bytes).segments) {
    const { header, problems } = readHeader(s)
    if (!header || problems.length) continue
    const h = readPart(s, header, 'books.header').value
    if (h) return { scope: h.scope ?? null, entity: h.entity?.name ?? null, financialYear: h.financialYear ?? null }
  }
  return null
}

/**
 * Checks of the format, on top of the verification of the core. Returns
 * findings in the same shape: { level, code, message, segment }.
 *
 * The file is read from its first segment to its last: the journals, the
 * accounts and the entries of earlier segments are known to later ones, which
 * may use them, correct them by new entries, and never rewrite them.
 */
export function checkBooks(bytes) {
  const findings = []
  const note = (level, code, message, segment) => findings.push({ level, code, message, segment })
  const file = open(bytes)

  let first = null // the entity, the financial year, the currency, the chart and the scope of the first segment
  let closedBy = null // the segment that closed the year
  const journals = new Set()
  const accounts = new Set()
  const auxiliary = new Map() // code -> { collective, kind }
  const seen = new Map() // `${journal} ${number}` -> segment
  let namesPeople = null // the first segment that names an employee

  for (const s of file.segments) {
    const { header, problems } = readHeader(s)
    if (!header || problems.length) continue
    for (const type of REQUIRED) {
      if (!header.parts.some((p) => p.type === type)) note('error', 'books-part-missing', `a segment of a .books file must hold a part of type ${type}`, s.sequence)
    }
    const head = readPart(s, header, 'books.header')
    const chart = readPart(s, header, 'books.accounts')
    const entries = readPart(s, header, 'books.entries')
    if (s.sequence === file.segments[0].sequence && chart.missing) note('error', 'books-part-missing', 'the first segment of a .books file must hold a part of type books.accounts', s.sequence)
    for (const [what, p] of [['header', head], ['accounts', chart], ['entries', entries]]) {
      if (p.broken) note('error', 'books-part-unreadable', `the ${what} part (${p.path}) is not JSON`, s.sequence)
      if (p.withheld) note('warning', 'books-part-withheld', `the ${what} part (${p.path}) was withheld from this segment: what it holds is not checked`, s.sequence)
    }

    // whose entries, which year, which scope: those of the first segment, for the whole file
    const h = head.value
    if (h) {
      const entity = h.entity ?? {}
      if (!first) first = { identifiers: entity.identifiers ?? [], year: h.financialYear ?? {}, scope: h.scope, currency: h.currency, chart: h.chart?.system, sequence: s.sequence }
      else {
        if (!sameCompany(first.identifiers, entity.identifiers ?? [])) note('error', 'books-subject', `segment ${s.sequence} holds the books of another entity than segment ${first.sequence}`, s.sequence)
        if (h.financialYear?.from !== first.year.from || h.financialYear?.to !== first.year.to) note('error', 'books-year', `segment ${s.sequence} is about another financial year than segment ${first.sequence}: a .books file holds one year`, s.sequence)
        // one currency and one chart for the whole file: sums and account numbers of two segments must mean the same
        if (h.currency !== first.currency) note('error', 'books-currency-differs', `segment ${s.sequence} is kept in ${h.currency} where segment ${first.sequence} is kept in ${first.currency}: a .books file has one currency (loi n° 07-11, art. 12)`, s.sequence)
        if (h.chart?.system !== first.chart) note('error', 'books-chart-differs', `segment ${s.sequence} uses the chart "${h.chart?.system}" where segment ${first.sequence} uses "${first.chart}": a .books file has one chart of accounts`, s.sequence)
        if (h.scope !== first.scope) note('error', 'books-scope', `segment ${s.sequence} says "${h.scope}" where segment ${first.sequence} says "${first.scope}": a file is the books or an extract of them, for all its segments`, s.sequence)
      }
      if (!SCOPES.includes(h.scope)) note('error', 'books-scope', `the header does not say whether these are the books of the entity or an extract of them (scope: ${JSON.stringify(h.scope)})`, s.sequence)
      findings.push(...identifierForms(entity.identifiers, s.sequence))
      // who wrote it: the entity, or someone who says it is its accountant
      const self = sameCompany(header.issuer?.identifiers ?? [], entity.identifiers ?? [])
      if (!self && h.writtenAs !== 'accountant') note('warning', 'books-not-self-issued', `this segment was issued by ${header.issuer?.name ?? 'another party'}, which is not the entity and does not say it writes as its accountant`, s.sequence)
      if (entity.country === 'DZ' && h.currency !== 'DZD') note('warning', 'books-currency', `the books of an Algerian entity are kept in the national currency (loi n° 07-11, art. 12); these are in ${h.currency}`, s.sequence)
      if (h.period && h.financialYear && (h.period.from > h.period.to || h.period.from < h.financialYear.from || h.period.to > h.financialYear.to)) note('error', 'books-period', `the period of the segment (${h.period.from} to ${h.period.to}) does not lie within its financial year (${h.financialYear.from} to ${h.financialYear.to})`, s.sequence)
      for (const j of h.journals ?? []) {
        journals.add(j.code)
        findings.push(...unknownCode(j.kind, JOURNAL_KINDS, `the kind of journal ${j.code}`, s.sequence))
      }
      // an extract hands entries over: it closes nothing
      if (h.closedOn && h.scope === 'extract') note('error', 'books-closing-in-extract', 'an extract does not close the financial year: only the books of the entity do (loi n° 07-11, art. 19)', s.sequence)
    }

    // the accounts: declared once, used by this segment and the later ones
    if (chart.value) {
      const scf = (h?.chart?.system ?? 'scf-2008') === 'scf-2008'
      for (const a of chart.value.accounts ?? []) {
        if (scf && !inCadre(a.number)) note('error', 'books-account-outside-cadre', `account ${a.number} (${a.label}) is not inside the cadre comptable of the SCF: there is no account ${a.number.slice(0, 2)} (arrêté du 26 juillet 2008, 312-1)`, s.sequence)
        accounts.add(a.number)
      }
      for (const x of chart.value.auxiliary ?? []) {
        auxiliary.set(x.code, { collective: x.collective, kind: x.kind })
        findings.push(...unknownCode(x.kind, AUXILIARY_KINDS, `the kind of auxiliary account ${x.code}`, s.sequence), ...identifierForms(x.identifiers, s.sequence))
        if (x.kind === 'employee') namesPeople ??= s.sequence
      }
    }

    if (!entries.value) continue
    const list = entries.value.entries ?? []
    if (closedBy && list.length) note('error', 'books-after-closing', `segment ${closedBy} closed the financial year: no entry may be added after it (loi n° 07-11, art. 19)`, s.sequence)

    let totalDebit = 0n
    let totalCredit = 0n
    for (const e of list) {
      const id = `${e.journal} ${e.number}`
      if (!journals.has(e.journal)) note('error', 'books-journal-unknown', `entry ${id}: journal ${e.journal} is not declared in the file`, s.sequence)
      if (seen.has(id)) note('error', 'books-entry-duplicate', seen.get(id) === s.sequence ? `entry ${id} appears twice in this segment` : `entry ${id} was already written by segment ${seen.get(id)}: an entry is never rewritten, it is corrected by another`, s.sequence)
      if (h && (e.date < h.period.from || e.date > h.period.to)) note('error', 'books-entry-outside-period', `entry ${id} is dated ${e.date}, outside the period of the segment (${h.period.from} to ${h.period.to})`, s.sequence)
      if (e.corrects && !seen.has(`${e.corrects.journal} ${e.corrects.number}`)) note('error', 'books-correction-target', `entry ${id} corrects entry ${e.corrects.journal} ${e.corrects.number}, which no earlier entry of the file is`, s.sequence)
      findings.push(...unknownCode(e.reference?.kind, REFERENCE_KINDS, `entry ${id}, the kind of its supporting document`, s.sequence))

      let debit = 0n
      let credit = 0n
      let debits = 0
      let credits = 0
      for (const l of e.lines ?? []) {
        if (!accounts.has(l.account)) note('error', 'books-account-unknown', `entry ${id}: account ${l.account} is not declared in the file`, s.sequence)
        if (l.auxiliary !== undefined) {
          const x = auxiliary.get(l.auxiliary)
          if (!x) note('error', 'books-auxiliary', `entry ${id}: auxiliary account ${l.auxiliary} is not declared in the file`, s.sequence)
          else if (x.collective !== l.account) note('error', 'books-auxiliary', `entry ${id}: auxiliary account ${l.auxiliary} sits under ${x.collective}, not under ${l.account}`, s.sequence)
        }
        const figure = l.debit ?? l.credit
        // a sum in the currency of the books has no more decimals than that currency
        if (h && figure !== undefined && tooPrecise(figure, h.currency)) note('error', 'books-amount-decimals', `entry ${id}: ${figure} has more decimals than the currency of the books (${h.currency}) has`, s.sequence)
        if (l.debit !== undefined) {
          debit += units(l.debit)
          debits++
        }
        if (l.credit !== undefined) {
          credit += units(l.credit)
          credits++
        }
      }
      if ((e.lines ?? []).length < 2 || debits === 0 || credits === 0) note('error', 'books-entry-lines', `entry ${id} must debit one account and credit another at least (loi n° 07-11, art. 16)`, s.sequence)
      if (debit !== credit) note('error', 'books-unbalanced', `entry ${id} does not balance: debit ${decimal(debit)}, credit ${decimal(credit)} (loi n° 07-11, art. 16)`, s.sequence)
      totalDebit += debit
      totalCredit += credit
      if (!seen.has(id)) seen.set(id, s.sequence)
    }

    const t = entries.value.totals
    if (t && (t.entries !== list.length || units(t.debit) !== totalDebit || units(t.credit) !== totalCredit)) note('error', 'books-totals', `the control totals of the segment (${t.entries} entries, debit ${t.debit}, credit ${t.credit}) are not those of its entries (${list.length}, ${decimal(totalDebit)}, ${decimal(totalCredit)})`, s.sequence)
    if (h?.closedOn && h.scope !== 'extract' && !closedBy) closedBy = s.sequence
  }

  if (namesPeople) note('warning', 'books-personal-data', 'the file holds auxiliary accounts of employees: it names people and their pay, and is personal data (loi n° 18-07)', namesPeople)
  return findings
}
