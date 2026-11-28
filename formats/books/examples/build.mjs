// Builds the example files of the format .books, the same bytes every time.
//
//   node formats/books/examples/build.mjs
//
// The story: SARL Atlas Conseil keeps its books for 2026 and hands the entries
// of June to its accounting firm, sealed. The month holds the pay of its one
// employee, Amine Benali, drawn from the payslip of June 2026 of the example
// amine-benali-2026.hr (gross 93550.00, employee contributions 7879.50, income
// tax 12500.00, net 73170.50), aggregated, as books that leave the company
// should hold it; an invoice to EURL Numidia Tech and its payment; the transfer
// of the pay. The accounting firm, EURL Cabinet Soummam, reviews the month and
// adds its own segment: bank charges, and a correction of the account of the
// sale. The other files show what a reader refuses.
//
// Everything here is invented: the companies, the people, the numbers. The
// employer contributions are an invented figure, not a rate; the VAT of the
// invoice is at the normal rate the 2026 code prints (CTCA, art. 21), only so
// that the example looks like an invoice.
//
// The keys of Atlas Conseil and Numidia Tech are the TEST KEYS of the examples
// of .hr; the key of the accounting firm is a test key of its own, in keys/.
// All are published on purpose; they protect nothing and must never be used
// for anything real.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { v, writeVectors } from '../../../impl/js/src/check.mjs'
import { append, sealLast } from '../../../impl/js/src/container.mjs'
import { decimal, BOOKS, units } from '../../../impl/js/src/books.mjs'
import { generateKey, keyId, publicJwk } from '../../../impl/js/src/seal.mjs'

const here = path.dirname(fileURLToPath(import.meta.url))
const json = (value) => Buffer.from(JSON.stringify(value, null, 2) + '\n', 'utf8')
const part = (file, value) => ({ path: `parts/${file}`, type: value.type, mediaType: 'application/json', data: json(value) })
const hrKey = (name) => JSON.parse(readFileSync(path.join(here, '..', '..', 'hr', 'examples', 'keys', `${name}.test-key.json`), 'utf8'))
function ownKey(name) {
  const file = path.join(here, 'keys', `${name}.test-key.json`)
  if (existsSync(file)) return JSON.parse(readFileSync(file, 'utf8'))
  mkdirSync(path.dirname(file), { recursive: true })
  const key = generateKey()
  writeFileSync(file, JSON.stringify({ warning: 'TEST KEY, published on purpose. Never use it for anything real.', ...key }, null, 2) + '\n')
  return key
}

const atlas = { name: 'SARL Atlas Conseil', country: 'DZ', identifiers: [{ scheme: 'dz:nif', value: '000016000000001' }, { scheme: 'dz:rc', value: '16/00-0000001B23' }] }
const numidia = { name: 'EURL Numidia Tech', country: 'DZ', identifiers: [{ scheme: 'dz:nif', value: '000031000000002' }, { scheme: 'dz:rc', value: '31/00-0000002B26' }] }
const soummam = { name: 'EURL Cabinet Soummam', country: 'DZ', identifiers: [{ scheme: 'dz:nif', value: '000006000000003' }, { scheme: 'dz:rc', value: '06/00-0000003B21' }] }
const atlasKey = hrKey('atlas-conseil')
const numidiaKey = hrKey('numidia-tech')
const soummamKey = ownKey('cabinet-soummam')
const known = (key, holder) => ({ kid: keyId(key), jwk: publicJwk(key), holder, source: 'direct', validFrom: '2026-01-01T00:00:00Z' })
const sealedBy = (key) => [{ jwk: key, kind: 'seal', role: 'issuer' }]

const YEAR = { from: '2026-01-01', to: '2026-12-31' }
const JUNE = { from: '2026-06-01', to: '2026-06-30' }
const PAYROLL_JOURNAL = { code: 'PA', label: 'Paie', labelAr: 'الأجور', kind: 'payroll' }
const JOURNALS = [
  PAYROLL_JOURNAL,
  { code: 'VE', label: 'Ventes', labelAr: 'المبيعات', kind: 'sales' },
  { code: 'BQ', label: 'Banque', labelAr: 'البنك', kind: 'bank' },
  { code: 'OD', label: 'Opérations diverses', labelAr: 'عمليات مختلفة', kind: 'general' },
]
// the books of the entity, or an extract of them: said by every segment, the same for the whole file
const header = (writtenAs, more = {}) => ({ type: 'books.header', version: '0.1', entity: atlas, scope: 'books', writtenAs, financialYear: YEAR, period: JUNE, currency: 'DZD', chart: { system: 'scf-2008' }, journals: JOURNALS, ...more })

// the titles of the SCF nomenclature (formats/books/vocab/scf-accounts.json), as the entity uses them
const scf = Object.fromEntries(JSON.parse(readFileSync(path.join(here, '..', 'vocab', 'scf-accounts.json'), 'utf8')).accounts.map((a) => [a.number, a.title]))
const account = (number) => ({ number, label: scf[number].fr, labelAr: scf[number].ar })
const NUMIDIA = { code: 'C-NUM', label: 'EURL Numidia Tech', collective: '411', kind: 'client', identifiers: numidia.identifiers }

// the payslip of June 2026 of amine-benali-2026.hr: base 85000.00, seniority 2550.00, basket 6000.00
const GROSS = '93550.00'
const EMPLOYEE_CONTRIBUTIONS = '7879.50'
const INCOME_TAX = '12500.00'
const NET = '73170.50'
const EMPLOYER_CONTRIBUTIONS = '21887.50' // invented, not a rate
const WITHHELD = '20379.50'
// the invoice of Atlas Conseil to Numidia Tech, named by its number and its seller's numbers
const INVOICE = { kind: 'invoice', number: 'ATL-2026-0042', issuedOn: '2026-06-15', issuer: { identifiers: [atlas.identifiers[0]] } }

const d = (account, debit, more = {}) => ({ account, ...more, debit })
const c = (account, credit, more = {}) => ({ account, ...more, credit })
const entry = (journal, number, date, label, labelAr, reference, lines, more = {}) => ({ journal, number, date, label, labelAr, reference, validatedOn: '2026-07-03', ...more, lines })
const PAYROLL = { kind: 'payroll-statement', number: 'PAIE-2026-06', issuedOn: '2026-06-30' }

/** The entries of June as Atlas Conseil writes them; `edit` changes one of them for the files that must be refused. */
function juneEntries({ salesAccount = '706', employer = EMPLOYER_CONTRIBUTIONS } = {}) {
  return [
    entry('PA', 'PA-2026-06-0001', '2026-06-30', 'Salaires de juin 2026', 'أجور جوان 2026', PAYROLL, [d('631', GROSS), c('421', GROSS)]),
    entry('PA', 'PA-2026-06-0002', '2026-06-30', 'Retenues sur salaires de juin 2026', 'الاقتطاعات من أجور جوان 2026', PAYROLL, [d('421', WITHHELD), c('431', EMPLOYEE_CONTRIBUTIONS, { label: 'Part salariale' }), c('442', INCOME_TAX, { label: 'IRG retenu' })]),
    entry('PA', 'PA-2026-06-0003', '2026-06-30', 'Cotisations patronales de juin 2026', 'الاشتراكات على عاتق المستخدِم لشهر جوان 2026', PAYROLL, [d('635', EMPLOYER_CONTRIBUTIONS), c('431', employer)]),
    entry('VE', 'VE-2026-06-0001', '2026-06-15', 'Facture ATL-2026-0042, EURL Numidia Tech', 'الفاتورة ATL-2026-0042، نوميديا تك', INVOICE, [
      d('411', '119000.00', { auxiliary: 'C-NUM', lettering: { code: 'A', date: '2026-06-28' } }),
      c(salesAccount, '100000.00'),
      c('445', '19000.00', { label: 'TVA collectée 19 %' }),
    ]),
    entry('BQ', 'BQ-2026-06-0001', '2026-06-28', 'Règlement de la facture ATL-2026-0042', 'تسديد الفاتورة ATL-2026-0042', { kind: 'bank-statement', number: 'RLV-2026-06', issuedOn: '2026-06-30' }, [
      d('512', '119000.00'),
      c('411', '119000.00', { auxiliary: 'C-NUM', lettering: { code: 'A', date: '2026-06-28' } }),
    ]),
    entry('BQ', 'BQ-2026-06-0002', '2026-06-30', 'Virement des salaires de juin 2026', 'تحويل أجور جوان 2026', { kind: 'bank-statement', number: 'RLV-2026-06', issuedOn: '2026-06-30' }, [d('421', NET), c('512', NET)]),
  ]
}

/** The part of the entries, with its control totals computed from the lines. */
function entriesPart(entries) {
  let debit = 0n
  let credit = 0n
  for (const e of entries) for (const l of e.lines) (l.debit ? (debit += units(l.debit)) : (credit += units(l.credit)))
  return { type: 'books.entries', version: '0.1', entries, totals: { entries: entries.length, debit: decimal(debit), credit: decimal(credit) } }
}
const accountsPart = (numbers, auxiliary) => ({ type: 'books.accounts', version: '0.1', accounts: numbers.map(account), ...(auxiliary ? { auxiliary } : {}) })
const JUNE_ACCOUNTS = ['411', '421', '431', '442', '445', '512', '631', '635', '706']

const june = (id, { entries = juneEntries(), accounts = accountsPart(JUNE_ACCOUNTS, [NUMIDIA]) } = {}) => ({
  format: BOOKS,
  issuer: atlas,
  producer: { name: 'aos-reference', version: '0.3' },
  createdAt: '2026-07-03T16:00:00Z',
  id,
  parts: [part('books.json', header('entity')), part('accounts.json', accounts), part('entries.json', entriesPart(entries))],
})

// June, written unsealed, then sealed by Atlas Conseil: sealing it afterwards gives the same bytes
const JUNE_ID = 'urn:uuid:4c1d2e3f-0001-4c00-8000-000000000001'
const unsealed = append(null, june(JUNE_ID))
const sealed = sealLast(unsealed, sealedBy(atlasKey))
if (!sealed.equals(append(null, { ...june(JUNE_ID), keys: sealedBy(atlasKey) }))) throw new Error('sealing the unsealed file does not give the sealed file')

// the accounting firm reviews June: bank charges left out, and the sale moved to the account of studies
const review = (id, entries, accounts, more = {}) => ({
  format: BOOKS,
  issuer: soummam,
  producer: { name: 'aos-reference', version: '0.3' },
  createdAt: '2026-07-10T14:00:00Z',
  id,
  trust: { keys: [known(atlasKey, atlas)] },
  keys: sealedBy(soummamKey),
  parts: [part('books.json', header('accountant', more)), ...(accounts ? [part('accounts.json', accounts)] : []), part('entries.json', entriesPart(entries))],
})
const reviewed = append(
  sealed,
  review(
    'urn:uuid:4c1d2e3f-0002-4c00-8000-000000000002',
    [
      entry('BQ', 'BQ-2026-06-0003', '2026-06-30', 'Frais bancaires de juin 2026', 'المصاريف البنكية لشهر جوان 2026', { kind: 'bank-statement', number: 'RLV-2026-06', issuedOn: '2026-06-30' }, [d('627', '1500.00'), c('512', '1500.00')], { validatedOn: '2026-07-10' }),
      entry('OD', 'OD-2026-06-0001', '2026-06-30', 'Reclassement de la vente ATL-2026-0042 en ventes d\'études', 'إعادة تصنيف البيع ATL-2026-0042 ضمن بيع الدراسات', { kind: 'internal', number: 'REV-2026-06-01', issuedOn: '2026-07-10' }, [d('706', '100000.00'), c('705', '100000.00')], { validatedOn: '2026-07-10', corrects: { journal: 'VE', number: 'VE-2026-06-0001' } }),
    ],
    accountsPart(['627', '705']),
  ),
)

// the same month, with the pay of each employee in an auxiliary account of 421: it names people
const perEmployee = juneEntries().map((e) => (e.journal === 'PA' || e.number === 'BQ-2026-06-0002' ? { ...e, lines: e.lines.map((l) => (l.account === '421' ? { ...l, auxiliary: 'E-0042' } : l)) } : e))
const namingPeople = append(null, {
  ...june('urn:uuid:4c1d2e3f-0003-4c00-8000-000000000003', { entries: perEmployee, accounts: accountsPart(JUNE_ACCOUNTS, [NUMIDIA, { code: 'E-0042', label: 'Benali Amine', labelAr: 'بن علي أمين', collective: '421', kind: 'employee' }]) }),
  keys: sealedBy(atlasKey),
})

// the payroll journal of June alone, as payroll software hands it to the accounting software: an extract of the
// books, not the books. It declares the one journal and the five accounts it uses, and claims nothing of the rest
const PAYROLL_ACCOUNTS = ['421', '431', '442', '631', '635']
const payrollExtract = append(null, {
  format: BOOKS,
  issuer: atlas,
  producer: { name: 'Ojoor', version: '1.0' },
  createdAt: '2026-07-01T09:00:00Z',
  id: 'urn:uuid:4c1d2e3f-0007-4c00-8000-000000000007',
  keys: sealedBy(atlasKey),
  parts: [
    part('books.json', header('entity', { scope: 'extract', journals: [PAYROLL_JOURNAL] })),
    part('accounts.json', accountsPart(PAYROLL_ACCOUNTS)),
    part('entries.json', entriesPart(juneEntries().filter((e) => e.journal === 'PA').map(({ validatedOn, ...e }) => e))),
  ],
})

// refused: an entry that does not balance; an account outside the cadre; an entry rewritten by a later segment
const unbalanced = append(null, { ...june('urn:uuid:4c1d2e3f-0004-4c00-8000-000000000004', { entries: juneEntries({ employer: '21887.00' }) }), keys: sealedBy(atlasKey) })
const outsideCadre = append(null, {
  ...june('urn:uuid:4c1d2e3f-0005-4c00-8000-000000000005', { entries: juneEntries({ salesAccount: '7106' }), accounts: { ...accountsPart(JUNE_ACCOUNTS.filter((n) => n !== '706'), [NUMIDIA]), accounts: [...JUNE_ACCOUNTS.filter((n) => n !== '706').map(account), { number: '7106', label: 'Ventes de prestations' }] } }),
  keys: sealedBy(atlasKey),
})
const rewritten = append(
  sealed,
  review('urn:uuid:4c1d2e3f-0006-4c00-8000-000000000006', [
    entry('VE', 'VE-2026-06-0001', '2026-06-15', 'Facture ATL-2026-0042, EURL Numidia Tech', 'الفاتورة ATL-2026-0042، نوميديا تك', INVOICE, [d('411', '107100.00', { auxiliary: 'C-NUM' }), c('706', '90000.00'), c('445', '17100.00')], { validatedOn: '2026-07-10' }),
  ]),
)

// refused: a later segment kept in another currency, or in another chart of accounts, than the first
const bankCharges = (number) => [entry('BQ', number, '2026-06-30', 'Frais bancaires de juin 2026', 'المصاريف البنكية لشهر جوان 2026', { kind: 'bank-statement', number: 'RLV-2026-06', issuedOn: '2026-06-30' }, [d('627', '1500.00'), c('512', '1500.00')], { validatedOn: '2026-07-10' })]
const anotherCurrency = append(sealed, review('urn:uuid:4c1d2e3f-0008-4c00-8000-000000000008', bankCharges('BQ-2026-06-0003'), accountsPart(['627']), { currency: 'EUR' }))
const anotherChart = append(sealed, review('urn:uuid:4c1d2e3f-0009-4c00-8000-000000000009', bankCharges('BQ-2026-06-0003'), accountsPart(['627']), { chart: { system: 'x-soummam-plan' } }))

const files = {
  'atlas-conseil-2026-06.books': sealed,
  'atlas-conseil-2026-06-unsealed.books': unsealed,
  'atlas-conseil-2026-06-reviewed.books': reviewed,
  'atlas-conseil-2026-06-per-employee.books': namingPeople,
  'atlas-conseil-2026-06-payroll-extract.books': payrollExtract,
  'atlas-conseil-2026-06-unbalanced.books': unbalanced,
  'atlas-conseil-2026-06-outside-cadre.books': outsideCadre,
  'atlas-conseil-2026-06-rewritten.books': rewritten,
  'atlas-conseil-2026-06-another-currency.books': anotherCurrency,
  'atlas-conseil-2026-06-another-chart.books': anotherChart,
}
for (const [name, bytes] of Object.entries(files)) writeFileSync(path.join(here, name), bytes)

// what a reader of these examples was given: the keys of the three companies, by their holders
const trust = {
  about: 'The trust store of the examples of .books: the keys a verifier was given by their holders. TEST KEYS.',
  keys: [known(atlasKey, atlas), known(numidiaKey, numidia), known(soummamKey, soummam)],
  directories: [],
}
writeFileSync(path.join(here, 'trust.json'), JSON.stringify(trust, null, 2) + '\n')
// ---- the test vectors ----------------------------------------------------------------------------
// What a conforming reader says of each file, written here by hand: the reference is held to it by
// its tests (it does not compute it), and so is every other implementation, which reads
// examples/vectors.json. v(valid, sealed, integrity, origin, [each segment: its state, then the time
// of each of its seals], [each finding: code, level, segment]); the chain is complete unless said.
const EXPECT = {
  'atlas-conseil-2026-06.books': v(true, 'all', 'intact', 'known', [['sealed', 'declared']]),
  'atlas-conseil-2026-06-unsealed.books': v(true, 'none', 'unproven', 'unknown', [['unsealed']], [['unsealed', 'warning', 1]]),
  'atlas-conseil-2026-06-reviewed.books': v(true, 'all', 'intact', 'known', [['sealed', 'declared'], ['sealed', 'declared']]),
  'atlas-conseil-2026-06-per-employee.books': v(true, 'all', 'intact', 'known', [['sealed', 'declared']], [['books-personal-data', 'warning', 1]]),
  'atlas-conseil-2026-06-payroll-extract.books': v(true, 'all', 'intact', 'known', [['sealed', 'declared']]),
  'atlas-conseil-2026-06-unbalanced.books': v(false, 'all', 'intact', 'known', [['sealed', 'declared']], [['books-unbalanced', 'error', 1]]),
  'atlas-conseil-2026-06-outside-cadre.books': v(false, 'all', 'intact', 'known', [['sealed', 'declared']], [['books-account-outside-cadre', 'error', 1]]),
  'atlas-conseil-2026-06-rewritten.books': v(false, 'all', 'intact', 'known', [['sealed', 'declared'], ['sealed', 'declared']], [['books-entry-duplicate', 'error', 2]]),
  // the books of an Algerian entity in euros also draw the warning of the national currency (loi n° 07-11, art. 12)
  'atlas-conseil-2026-06-another-currency.books': v(false, 'all', 'intact', 'known', [['sealed', 'declared'], ['sealed', 'declared']], [['books-currency', 'warning', 2], ['books-currency-differs', 'error', 2]]),
  'atlas-conseil-2026-06-another-chart.books': v(false, 'all', 'intact', 'known', [['sealed', 'declared'], ['sealed', 'declared']], [['books-chart-differs', 'error', 2]]),
}
for (const name of Object.keys(files)) if (!EXPECT[name]) throw new Error(`${name} has no expected verdict`)
writeVectors(path.join(here, '..'), {
  format: 'books',
  about: "The test vectors of .books: every example file with what a conforming reader says of it, given the trust store trust.json.",
  expect: Object.fromEntries(Object.keys(files).map((name) => [name, EXPECT[name]])),
})
console.log(`built: ${Object.entries(files).map(([name, bytes]) => `${name} (${bytes.length} bytes)`).join(', ')}, trust.json`)
