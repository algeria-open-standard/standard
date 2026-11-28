// The examples of .books are test vectors: any implementation must reach the
// same verdicts (formats/books/examples/vectors.json). This test holds the
// reference to them, the parts to their schemas, the cadre of the checker to
// the nomenclature read in the Journal officiel, the payroll of the examples
// to the payslip of the .hr example, and the rules of the format to the cases
// they are written for.
import assert from 'node:assert/strict'
import { test } from 'node:test'

import { BOOKS, CADRE, checkBooks, decimal, describeBooks, inCadre, units } from '../src/books.mjs'
import { append, open, sealLast } from '../src/container.mjs'
import { sameCompany } from '../src/firm.mjs'
import { fits, holdToVectors, json, partValidator, read, validator, vectorsOf } from './support.mjs'

const { dir: examples } = vectorsOf('books')
const vectors = holdToVectors(test, 'books', '.books')
const codes = (findings) => findings.map((f) => `${f.code}${f.segment ? `:${f.segment}` : ''}`).sort()

test('the unsealed month, sealed afterwards with the key of Atlas Conseil, is the sealed month to the byte', () => {
  const key = json('formats', 'hr', 'examples', 'keys', 'atlas-conseil.test-key.json')
  assert.ok(sealLast(read(examples, 'atlas-conseil-2026-06-unsealed.books'), [{ jwk: key, kind: 'seal', role: 'issuer' }]).equals(read(examples, 'atlas-conseil-2026-06.books')))
})

test('every part of every example fits its schema, built on the common blocks', () => {
  for (const { file: name } of vectors) {
    for (const s of open(read(examples, name)).segments) {
      const header = JSON.parse(s.files.get('segment.json'))
      assert.deepEqual([header.format.id, header.format.version, header.format.profile], [BOOKS.id, BOOKS.version, BOOKS.profile])
      fits(validator('urn:aos:common:0.1:party'), header.issuer, `${name} issuer ${s.sequence}`)
      for (const p of header.parts) {
        if (p.type === 'file') continue
        const value = JSON.parse(s.files.get(p.path))
        assert.equal(value.type, p.type)
        fits(partValidator(p.type, value.version), value, `${name} ${s.sequence}/${p.path}`)
      }
    }
  }
})

const firstPart = (name, file) => JSON.parse(open(read(examples, name)).segments[0].files.get(file))

test('the schemas refuse what they must', () => {
  const entries = firstPart('atlas-conseil-2026-06.books', 'parts/entries.json')
  const v = partValidator('books.entries', '0.1')
  const edited = (edit) => {
    const copy = structuredClone(entries)
    edit(copy.entries[0])
    return v(copy)
  }
  assert.equal(edited((e) => (e.lines[0].credit = '1.00')), false, 'a line is a debit or a credit, not both')
  assert.equal(edited((e) => delete e.lines[0].debit), false, 'a line is a debit or a credit')
  assert.equal(edited((e) => (e.lines[0].debit = '-93550.00')), false, 'an amount is never negative')
  assert.equal(edited((e) => (e.lines[0].debit = 93550)), false, 'an amount is a decimal string')
  assert.equal(edited((e) => (e.lines = [e.lines[0]])), false, 'an entry has two lines at least')
  assert.equal(edited((e) => (e.lines[0].account = '6')), false, 'an account has two digits at least')
  assert.equal(edited((e) => delete e.date), false, 'an entry is dated')
  const header = firstPart('atlas-conseil-2026-06.books', 'parts/books.json')
  const h = partValidator('books.header', '0.1')
  assert.equal(h({ ...header, writtenAs: 'friend' }), false, 'the issuer writes as the entity or as its accountant')
  assert.equal(h({ ...header, entity: { name: 'X', country: 'DZ', identifiers: [] } }), false, 'the entity is named by a number')
  const { scope, ...noScope } = header
  assert.equal(scope, 'books')
  assert.equal(h(noScope), false, 'a file says whether it is the books or an extract of them')
  assert.equal(h({ ...header, scope: 'ledger' }), false, 'the scope is books or extract')
  assert.equal(h({ ...header, financialYear: { from: '2026-01-01', to: null } }), false, 'a financial year has an end')
  assert.equal(edited((e) => (e.reference = { number: 'X-1', issuedOn: '2026-06-30' })), false, 'the supporting document of an entry says its kind')
  assert.equal(edited((e) => (e.reference = { kind: 'receipt', number: 'X-1', date: '2026-06-30' })), false, 'a reference is the common reference: issuedOn, under no other name')
})

test('the cadre of the checker is the cadre of the nomenclature, and the vocabulary is the text read', () => {
  const vocab = json('formats', 'books', 'vocab', 'scf-accounts.json')
  assert.deepEqual([...CADRE].sort(), vocab.accounts.filter((a) => a.cadre).map((a) => a.number).sort())
  const source = json('sources', 'accounting', 'accounts.json')
  assert.deepEqual(
    vocab.accounts.map((a) => [a.number, a.title.fr, a.title.ar]),
    source.accounts.map((a) => [a.number, a.title.fr, a.title.ar]),
  )
  // there is no account 71, and 79 is printed "(disponible)"; classes 0, 8, 9 are free
  assert.deepEqual([inCadre('706'), inCadre('7106'), inCadre('79'), inCadre('0123'), inCadre('890'), inCadre('4457')], [true, false, false, true, true, true])
})

test('the payroll of June is the payslip of June 2026 of the .hr example, aggregated', () => {
  const payroll = JSON.parse(open(read('formats', 'hr', 'examples', 'amine-benali-2026.hr')).segments[0].files.get('parts/payroll/2026.json'))
  const slip = payroll.payslips.find((p) => (p.period ?? p.month) === '2026-06').totals
  const entries = firstPart('atlas-conseil-2026-06.books', 'parts/entries.json').entries
  const sum = (account, side) => decimal(entries.flatMap((e) => e.lines).filter((l) => l.account === account && l[side]).reduce((n, l) => n + units(l[side]), 0n))
  assert.equal(sum('631', 'debit'), slip.gross)
  assert.equal(sum('442', 'credit'), slip.incomeTax)
  const employee = entries.find((e) => e.number === 'PA-2026-06-0002').lines.find((l) => l.account === '431').credit
  assert.equal(employee, slip.employeeContributions)
  assert.equal(entries.find((e) => e.number === 'BQ-2026-06-0002').lines.find((l) => l.account === '512').credit, slip.net)
  // and nobody is named: no auxiliary account of an employee
  assert.ok(!firstPart('atlas-conseil-2026-06.books', 'parts/accounts.json').auxiliary.some((x) => x.kind === 'employee'))
})

test('a sales entry names its invoice by number and seller, and does not copy it', () => {
  const sale = firstPart('atlas-conseil-2026-06.books', 'parts/entries.json').entries.find((e) => e.journal === 'VE')
  assert.deepEqual(sale.reference, { kind: 'invoice', number: 'ATL-2026-0042', issuedOn: '2026-06-15', issuer: { identifiers: [{ scheme: 'dz:nif', value: '000016000000001' }] } })
  fits(validator('urn:aos:common:0.1:reference'), sale.reference, 'the reference of the sale')
})

test('the invoice the sales entry names is the .invoice example of that number and seller, and the entry records its amounts', () => {
  const invoice = JSON.parse(open(read('formats', 'invoice', 'examples', 'ATL-2026-0042.invoice')).segments[0].files.get('parts/document.json'))
  const sale = firstPart('atlas-conseil-2026-06.books', 'parts/entries.json').entries.find((e) => e.journal === 'VE')
  assert.equal(invoice.number, sale.reference.number)
  assert.equal(invoice.issuedOn, sale.reference.issuedOn)
  assert.ok(sameCompany(invoice.seller.party.identifiers, sale.reference.issuer.identifiers))
  const line = (account, side) => sale.lines.find((l) => l.account === account)[side]
  assert.deepEqual([line('411', 'debit'), line('706', 'credit'), line('445', 'credit')], [invoice.totals.includingTax, invoice.totals.excludingTax, invoice.totals.tax])
  // the client of the auxiliary account is the buyer of the invoice
  const client = firstPart('atlas-conseil-2026-06.books', 'parts/accounts.json').auxiliary.find((x) => x.code === line('411', 'auxiliary'))
  assert.ok(sameCompany(invoice.buyer.party.identifiers, client.identifiers))
})

// ---- the rules, one by one, on small files written for them ----------------------------

const ATLAS = { name: 'SARL Atlas Conseil', country: 'DZ', identifiers: [{ scheme: 'dz:nif', value: '000016000000001' }] }
const OTHER = { name: 'EURL Autre', country: 'DZ', identifiers: [{ scheme: 'dz:nif', value: '000099000000009' }] }
const head = (more = {}) => ({ type: 'books.header', version: '0.1', entity: ATLAS, scope: 'books', writtenAs: 'entity', financialYear: { from: '2026-01-01', to: '2026-12-31' }, period: { from: '2026-06-01', to: '2026-06-30' }, currency: 'DZD', chart: { system: 'scf-2008' }, journals: [{ code: 'OD', label: 'Opérations diverses' }], ...more })
const chart = (numbers = ['411', '512', '627'], auxiliary) => ({ type: 'books.accounts', version: '0.1', accounts: numbers.map((n) => ({ number: n, label: n })), ...(auxiliary ? { auxiliary } : {}) })
const fee = (number = 'OD-1', more = {}) => ({ journal: 'OD', number, date: '2026-06-30', label: 'Frais', lines: [{ account: '627', debit: '10.00' }, { account: '512', credit: '10.00' }], ...more })
const body = (entries, totals) => ({ type: 'books.entries', version: '0.1', entries, ...(totals ? { totals } : {}) })
const p = (file, value) => ({ path: `parts/${file}`, type: value.type, mediaType: 'application/json', data: Buffer.from(JSON.stringify(value)) })
let n = 0
function segment(bytes, { issuer = ATLAS, header = head(), accounts = chart(), entries = [fee()], totals } = {}) {
  n++
  return append(bytes, {
    format: BOOKS,
    issuer,
    producer: { name: 'test', version: '1' },
    createdAt: '2026-07-01T00:00:00Z',
    id: `urn:uuid:00000000-0000-4000-8000-${String(n).padStart(12, '0')}`,
    parts: [p('books.json', header), ...(accounts ? [p('accounts.json', accounts)] : []), p('entries.json', body(entries, totals))],
  })
}
const found = (bytes) => codes(checkBooks(bytes))

test('a well-formed month says nothing', () => {
  assert.deepEqual(found(segment(null)), [])
})

test('each entry balances, debits one account and credits another', () => {
  assert.deepEqual(found(segment(null, { entries: [fee('OD-1', { lines: [{ account: '627', debit: '10.00' }, { account: '512', credit: '9.99' }] })] })), ['books-unbalanced:1'])
  assert.deepEqual(found(segment(null, { entries: [fee('OD-1', { lines: [{ account: '627', debit: '10.00' }, { account: '512', debit: '0.00' }] })] })), ['books-entry-lines:1', 'books-unbalanced:1'])
  // decimals are summed exactly: 0.1 + 0.2 is 0.3
  assert.deepEqual(found(segment(null, { entries: [fee('OD-1', { lines: [{ account: '627', debit: '0.1' }, { account: '627', debit: '0.2' }, { account: '512', credit: '0.30' }] })] })), [])
})

test('accounts, auxiliary accounts and journals are declared before they are used', () => {
  assert.deepEqual(found(segment(null, { accounts: chart(['512']) })), ['books-account-unknown:1'])
  assert.deepEqual(found(segment(null, { entries: [fee('OD-1', { journal: 'XX' })] })), ['books-journal-unknown:1'])
  const client = [{ code: 'C1', label: 'Client', collective: '411', kind: 'client' }]
  const onAccount = (account, auxiliary) => [fee('OD-1', { lines: [{ account: '627', debit: '10.00' }, { account, auxiliary, credit: '10.00' }] })]
  assert.deepEqual(found(segment(null, { accounts: chart(undefined, client), entries: onAccount('411', 'C1') })), [])
  assert.deepEqual(found(segment(null, { accounts: chart(undefined, client), entries: onAccount('512', 'C1') })), ['books-auxiliary:1'])
  assert.deepEqual(found(segment(null, { accounts: chart(undefined, client), entries: onAccount('411', 'C2') })), ['books-auxiliary:1'])
  // a later segment uses what an earlier one declared
  assert.deepEqual(found(segment(segment(null), { accounts: null, entries: [fee('OD-2')] })), [])
})

test('the first segment declares its accounts; every segment holds a header and entries', () => {
  assert.deepEqual(found(segment(null, { accounts: null })), ['books-account-unknown:1', 'books-account-unknown:1', 'books-part-missing:1'])
})

test('an account outside the cadre is refused; another chart is not checked against it', () => {
  assert.deepEqual(found(segment(null, { accounts: chart(['411', '512', '627', '7106']) })), ['books-account-outside-cadre:1'])
  assert.deepEqual(found(segment(null, { header: head({ chart: { system: 'x-pcg' } }), accounts: chart(['411', '512', '627', '7106']) })), [])
})

test('an entry is never rewritten: a later one corrects it, and names it', () => {
  const first = segment(null)
  assert.deepEqual(found(segment(first, { accounts: null, entries: [fee('OD-1')] })), ['books-entry-duplicate:2'])
  assert.deepEqual(found(segment(first, { accounts: null, entries: [fee('OD-2', { corrects: { journal: 'OD', number: 'OD-1' } })] })), [])
  assert.deepEqual(found(segment(first, { accounts: null, entries: [fee('OD-2', { corrects: { journal: 'OD', number: 'OD-9' } })] })), ['books-correction-target:2'])
  assert.deepEqual(found(segment(null, { entries: [fee('OD-1'), fee('OD-1')] })), ['books-entry-duplicate:1'])
})

test('one entity, one financial year, entries within the period of their segment', () => {
  const first = segment(null)
  assert.deepEqual(found(segment(first, { accounts: null, entries: [fee('OD-2')], header: head({ entity: OTHER }) })), ['books-not-self-issued:2', 'books-subject:2'])
  assert.deepEqual(found(segment(first, { accounts: null, entries: [fee('OD-2', { date: '2027-01-02' })], header: head({ financialYear: { from: '2027-01-01', to: '2027-12-31' }, period: { from: '2027-01-01', to: '2027-01-31' } }) })), ['books-year:2'])
  assert.deepEqual(found(segment(null, { entries: [fee('OD-1', { date: '2026-07-01' })] })), ['books-entry-outside-period:1'])
  assert.deepEqual(found(segment(null, { header: head({ period: { from: '2026-06-01', to: '2027-01-31' } }) })), ['books-period:1'])
})

test('one currency and one chart of accounts for the whole file: those of the first segment', () => {
  const first = segment(null)
  // the books of an Algerian entity in euros are also said not to be in the national currency
  assert.deepEqual(found(segment(first, { accounts: null, entries: [fee('OD-2')], header: head({ currency: 'EUR' }) })), ['books-currency-differs:2', 'books-currency:2'])
  assert.deepEqual(found(segment(first, { accounts: null, entries: [fee('OD-2')], header: head({ chart: { system: 'x-other-plan' } }) })), ['books-chart-differs:2'])
  assert.deepEqual(found(segment(first, { accounts: null, entries: [fee('OD-2')] })), [], 'the same currency and the same chart say nothing')
  // a file wholly kept in another chart is one chart: nothing to say of it
  const own = segment(null, { header: head({ chart: { system: 'x-other-plan' } }) })
  assert.deepEqual(found(segment(own, { accounts: null, entries: [fee('OD-2')], header: head({ chart: { system: 'x-other-plan' } }) })), [])
})

test('a segment written by someone else says whose accountant it is, or is said to be by another', () => {
  const first = segment(null)
  assert.deepEqual(found(segment(first, { issuer: OTHER, accounts: null, entries: [fee('OD-2')] })), ['books-not-self-issued:2'])
  assert.deepEqual(found(segment(first, { issuer: OTHER, header: head({ writtenAs: 'accountant' }), accounts: null, entries: [fee('OD-2')] })), [])
})

test('nothing is added after the segment that closes the year', () => {
  const closed = segment(null, { header: head({ closedOn: '2027-03-31' }) })
  assert.deepEqual(found(segment(closed, { accounts: null, entries: [fee('OD-2')] })), ['books-after-closing:2'])
})

test('the books, or an extract of them: said by every segment, the same for the whole file; an extract closes nothing', () => {
  const extract = segment(null, { header: head({ scope: 'extract' }) })
  assert.deepEqual(found(extract), [])
  assert.deepEqual(describeBooks(extract), { scope: 'extract', entity: 'SARL Atlas Conseil', financialYear: { from: '2026-01-01', to: '2026-12-31' } })
  assert.deepEqual(found(segment(extract, { accounts: null, entries: [fee('OD-2')] })), ['books-scope:2'], 'the books do not follow an extract in one file')
  assert.deepEqual(found(segment(null, { header: head({ scope: 'extract', closedOn: '2027-03-31' }) })), ['books-closing-in-extract:1'])
  // and a later segment of that extract is not held to be after a closing
  const closing = segment(null, { header: head({ scope: 'extract', closedOn: '2027-03-31' }) })
  assert.deepEqual(found(segment(closing, { header: head({ scope: 'extract' }), accounts: null, entries: [fee('OD-2')] })), ['books-closing-in-extract:1'])
})

test('the payroll extract of the examples is what payroll software hands over: one journal, no claim of the rest', () => {
  const bytes = read(examples, 'atlas-conseil-2026-06-payroll-extract.books')
  assert.equal(describeBooks(bytes).scope, 'extract')
  const header = firstPart('atlas-conseil-2026-06-payroll-extract.books', 'parts/books.json')
  assert.deepEqual(header.journals.map((j) => [j.code, j.kind]), [['PA', 'payroll']])
  const entries = firstPart('atlas-conseil-2026-06-payroll-extract.books', 'parts/entries.json').entries
  // the same three entries as the books of June hold, to the figure
  const inBooks = firstPart('atlas-conseil-2026-06.books', 'parts/entries.json').entries.filter((e) => e.journal === 'PA')
  assert.deepEqual(entries.map((e) => [e.number, e.lines]), inBooks.map((e) => [e.number, e.lines]))
  assert.ok(entries.every((e) => e.reference.kind === 'payroll-statement' && e.validatedOn === undefined), 'the accounting software validates what it enters')
})

test('a sum in the currency of the books has no more decimals than that currency: two for the dinar', () => {
  const lines = [{ account: '627', debit: '10.005' }, { account: '512', credit: '10.005' }]
  assert.deepEqual(found(segment(null, { entries: [fee('OD-1', { lines })] })), ['books-amount-decimals:1', 'books-amount-decimals:1'])
  // a currency this reader was not told of is not judged
  assert.deepEqual(found(segment(null, { header: head({ currency: 'XTS', entity: { ...ATLAS, country: 'FR' } }), entries: [fee('OD-1', { lines })] })), [])
})

test('a kind of journal, of auxiliary account or of supporting document that the vocabulary does not hold is said, not refused', () => {
  const header = head({ journals: [{ code: 'OD', label: 'Opérations diverses', kind: 'inventory' }] })
  const client = [{ code: 'C1', label: 'Client', collective: '411', kind: 'x-atlas-affiliate' }]
  const entries = [fee('OD-1', { reference: { kind: 'customs-declaration', number: 'D10-1', issuedOn: '2026-06-30' } })]
  const report = checkBooks(segment(null, { header, accounts: chart(undefined, client), entries }))
  assert.deepEqual(report.map((f) => [f.code, f.level]), [['code-unknown', 'warning'], ['code-unknown', 'warning']])
  assert.match(report[0].message, /inventory/)
  assert.match(report[1].message, /customs-declaration/)
})

test('control totals, when given, are those of the entries', () => {
  assert.deepEqual(found(segment(null, { totals: { entries: 1, debit: '10.00', credit: '10.00' } })), [])
  assert.deepEqual(found(segment(null, { totals: { entries: 1, debit: '10.00', credit: '11.00' } })), ['books-totals:1'])
  assert.deepEqual(found(segment(null, { totals: { entries: 2, debit: '10.00', credit: '10.00' } })), ['books-totals:1'])
})

test('the books of an Algerian entity in another currency are said', () => {
  assert.deepEqual(found(segment(null, { header: head({ currency: 'EUR' }) })), ['books-currency:1'])
})
