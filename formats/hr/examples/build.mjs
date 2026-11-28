// Builds the example files of the format .hr, the same bytes every time.
//
//   node formats/hr/examples/build.mjs
//
// The story: Amine Benali works at SARL Atlas Conseil from 2023 to 2026. When
// he leaves, Atlas Conseil gives him his file, sealed. He gives it to his new
// employer, EURL Numidia Tech, which checks the seal and keeps it. In 2028 he
// leaves Numidia Tech, which gives him the file with its own segment added,
// sealed in turn, and in 2030 he leaves a third company, SPA Tassili Energie.
// Everything here is invented: the people, the companies, every number.
//
// Sealing is apart from writing. The files whose name ends in -unsealed, -mixed,
// -sealed-late and -seal-removed show what a reader must say when a segment
// bears no seal, when one was sealed afterwards, and when a seal was removed.
//
// The time of a seal is its issuer's word, unless a key directory witnessed
// it. The files whose name holds -witnessed, -revoked-key and -witness- show
// what a reader must say of a seal with a receipt, of the seal of a key that
// was revoked since, with and without a receipt, and of a receipt that is not
// what it should be. The directory of these files is a stand-in with a test
// key: it exists only here.
//
// The parts of .hr exist in two versions. The files above are written in 0.1,
// and stay so, byte for byte: they are test vectors. The files whose name holds
// -parts-0.2 and -parts-0.1-and-0.2 are written in 0.2, which builds the
// employer, the person, the addresses, the periods and the documents from the
// common building blocks (common/), and show a file in which a segment of 0.1
// is followed by one of 0.2.
//
// Payslips may be written one part per month, so that the person can give some
// months and withhold the others. The files whose name holds -by-month show a
// person in post who asks his employer for his file to give a bank his last
// three months of salary: the file as the employer writes it, the copy he
// gives, and a file to refuse, in which a month has two payslips.
//
// The keys in keys/ are TEST KEYS, published on purpose so that anyone can
// rebuild and check these files. They protect nothing and must never be used
// for anything real.
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { v, writeVectors } from '../../../impl/js/src/check.mjs'
import { append, attachReceipt, sealLast, sealsOf, withhold } from '../../../impl/js/src/container.mjs'
import { StandInDirectory } from '../../../impl/js/src/directory.mjs'
import { HR, keepMonths } from '../../../impl/js/src/hr.mjs'
import { generateKey, keyId, publicJwk } from '../../../impl/js/src/seal.mjs'
import { witnessRequest } from '../../../impl/js/src/witness.mjs'
import { readZip, writeZip } from '../../../impl/js/src/zip.mjs'

const here = path.dirname(fileURLToPath(import.meta.url))
const json = (value) => Buffer.from(JSON.stringify(value, null, 2) + '\n', 'utf8')
const part = (file, value) => ({ path: `parts/${file}`, type: value.type, mediaType: 'application/json', data: json(value) })
// the segments of the first examples declare version 0.1 of the format, as they did when they were written
const HR01 = { ...HR, version: '0.1' }

function testKey(name) {
  const file = path.join(here, 'keys', `${name}.test-key.json`)
  if (existsSync(file)) return JSON.parse(readFileSync(file, 'utf8'))
  mkdirSync(path.dirname(file), { recursive: true })
  const key = generateKey()
  writeFileSync(file, JSON.stringify({ warning: 'TEST KEY, published on purpose. Never use it for anything real.', ...key }, null, 2) + '\n')
  return key
}

const atlas = { name: 'SARL Atlas Conseil', country: 'DZ', identifiers: [{ scheme: 'dz:nif', value: '000016000000001' }, { scheme: 'dz:rc', value: '16/00-0000001B23' }] }
const numidia = { name: 'EURL Numidia Tech', country: 'DZ', identifiers: [{ scheme: 'dz:nif', value: '000031000000002' }, { scheme: 'dz:rc', value: '31/00-0000002B26' }] }
const atlasKey = testKey('atlas-conseil')
const tassili = { name: 'SPA Tassili Energie', country: 'DZ', identifiers: [{ scheme: 'dz:nif', value: '000030000000003' }, { scheme: 'dz:rc', value: '30/00-0000003B28' }] }
const numidiaKey = testKey('numidia-tech')
const tassiliKey = testKey('tassili-energie')

const identity = {
  type: 'hr.identity',
  version: '0.1',
  person: {
    familyName: 'Benali',
    givenNames: 'Amine',
    familyNameAr: 'بن علي',
    givenNamesAr: 'أمين',
    gender: 'M',
    birth: { date: '1994-05-17', place: 'البليدة', country: 'DZ' },
    nationality: 'DZ',
    identifiers: [{ scheme: 'dz:nin', value: '000000000000000017' }, { scheme: 'dz:nss', value: '940000000017' }],
  },
}

const slip = (period, base, seniority) => {
  const cents = (n) => (n / 100).toFixed(2)
  const gross = base + seniority + 600000
  const post = base + seniority
  const contribution = Math.round(post * 0.09)
  const tax = 1250000 // an invented figure: this file is an example of the format, not of the tax scale
  return {
    period,
    daysWorked: 22,
    lines: [
      { code: 'base-salary', label: 'الأجر القاعدي', kind: 'earning', amount: cents(base), contributory: true, taxable: true },
      { code: 'seniority-allowance', label: 'تعويض الخبرة المهنية', kind: 'earning', amount: cents(seniority), contributory: true, taxable: true },
      { code: 'meal-allowance', label: 'منحة السلة', kind: 'earning', quantity: '22', amount: '6000.00', contributory: false, taxable: true },
      { code: 'social-security-employee', label: 'اقتطاع الضمان الاجتماعي', kind: 'deduction', base: cents(post), rate: '9', amount: cents(contribution) },
      { code: 'income-tax', label: 'الضريبة على الدخل الإجمالي', kind: 'deduction', amount: cents(tax) },
    ],
    totals: { gross: cents(gross), contributoryBase: cents(post), employeeContributions: cents(contribution), taxableBase: cents(gross - contribution), incomeTax: cents(tax), net: cents(gross - contribution - tax) },
  }
}

// ---- what each company writes ---------------------------------------------------------------
// A segment is the same bytes whether its issuer seals it at once, later, or never: only the
// file seals.json beside it differs. Each one is described once and written both ways below.
const certificate = Buffer.from('%PDF-1.4\n% An invented work certificate, standing for a real PDF.\n1 0 obj<</Type/Catalog>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n', 'latin1')
const sealOf = (jwk) => [{ jwk, kind: 'seal', role: 'issuer' }]
const known = (jwk, holder) => ({ kid: keyId(jwk), jwk: publicJwk(jwk), holder, source: 'direct', validFrom: '2026-01-01T00:00:00Z' })

// 2026: Atlas Conseil gives Amine Benali his file
const ofAtlas = {
  format: HR01,
  issuer: atlas,
  producer: { name: 'Ojoor', version: '1.0' },
  createdAt: '2026-06-30T15:00:00Z',
  id: 'urn:uuid:5b1c2d3e-0001-4a00-8000-000000000001',
  parts: [
    part('identity.json', identity),
    part('employment.json', {
      type: 'hr.employment',
      version: '0.1',
      employer: { name: atlas.name, legalForm: 'SARL', identifiers: atlas.identifiers, address: 'الجزائر' },
      employeeNumber: 'AC-0042',
      hiredOn: '2023-02-01',
      leftOn: '2026-06-30',
      contracts: [
        { kind: 'cdd', from: '2023-02-01', to: '2024-01-31', position: 'محاسب', department: 'المالية', workingTime: { regime: 'full-time', weeklyHours: 40 }, trialPeriodDays: 30 },
        { kind: 'cdi', from: '2024-02-01', to: '2026-06-30', position: 'محاسب رئيسي', department: 'المالية', workingTime: { regime: 'full-time', weeklyHours: 40 } },
      ],
      positions: [
        { from: '2023-02-01', to: '2024-12-31', title: 'محاسب', department: 'المالية' },
        { from: '2025-01-01', to: '2026-06-30', title: 'محاسب رئيسي', department: 'المالية' },
      ],
    }),
    part('payroll/2026.json', { type: 'hr.payroll', version: '0.1', year: 2026, currency: 'DZD', payslips: [slip('2026-05', 8500000, 255000), slip('2026-06', 8500000, 255000)] }),
    part('leave.json', { type: 'hr.leave', version: '0.1', asOf: '2026-06-30', annual: { referencePeriod: { from: '2025-07-01', to: '2026-06-30' }, entitledDays: 30, takenDays: 18, balanceDays: 12 } }),
    part('documents.json', { type: 'hr.documents', version: '0.1', documents: [{ kind: 'work-certificate', title: 'شهادة عمل', path: 'files/work-certificate.pdf', issuedOn: '2026-06-30', language: 'ar' }] }),
    { path: 'files/work-certificate.pdf', type: 'file', mediaType: 'application/pdf', data: certificate },
  ],
}

// 2028: Numidia Tech adds its segment. What it knows of Atlas Conseil: its key, received from it directly
const ofNumidia = {
  format: HR01,
  issuer: numidia,
  producer: { name: 'Another payroll software', version: '4.2' },
  createdAt: '2028-09-30T10:30:00Z',
  id: 'urn:uuid:5b1c2d3e-0002-4a00-8000-000000000002',
  trust: { keys: [known(atlasKey, atlas)] },
  parts: [
    part('identity.json', identity),
    part('employment.json', {
      type: 'hr.employment',
      version: '0.1',
      employer: { name: numidia.name, legalForm: 'EURL', identifiers: numidia.identifiers, address: 'وهران' },
      employeeNumber: '2026-118',
      hiredOn: '2026-09-01',
      leftOn: '2028-09-30',
      contracts: [{ kind: 'cdi', from: '2026-09-01', to: '2028-09-30', position: 'مسؤول المحاسبة', workingTime: { regime: 'full-time', weeklyHours: 40 } }],
      positions: [{ from: '2026-09-01', to: '2028-09-30', title: 'مسؤول المحاسبة' }],
    }),
    part('payroll/2028.json', { type: 'hr.payroll', version: '0.1', year: 2028, currency: 'DZD', payslips: [slip('2028-09', 11000000, 220000)] }),
  ],
}

// 2030: Tassili Energie adds its own. It knows the keys of the two companies before it
const ofTassili = {
  format: HR01,
  issuer: tassili,
  producer: { name: 'A third payroll software', version: '2.0' },
  createdAt: '2030-12-31T09:00:00Z',
  id: 'urn:uuid:5b1c2d3e-0003-4a00-8000-000000000003',
  trust: { keys: [known(atlasKey, atlas), known(numidiaKey, numidia)] },
  parts: [
    part('identity.json', identity),
    part('employment.json', {
      type: 'hr.employment',
      version: '0.1',
      employer: { name: tassili.name, legalForm: 'SPA', identifiers: tassili.identifiers, address: 'ورقلة' },
      employeeNumber: 'TE-7301',
      hiredOn: '2028-11-01',
      leftOn: '2030-12-31',
      contracts: [{ kind: 'cdi', from: '2028-11-01', to: '2030-12-31', position: 'مدير مالي', workingTime: { regime: 'full-time', weeklyHours: 40 } }],
      positions: [{ from: '2028-11-01', to: '2030-12-31', title: 'مدير مالي' }],
    }),
    part('payroll/2030.json', { type: 'hr.payroll', version: '0.1', year: 2030, currency: 'DZD', payslips: [slip('2030-12', 15000000, 300000)] }),
  ],
}

/** The same archive with entries removed, or one added right after another: what build needs to make a file nobody should make. */
function rework(bytes, { remove = [], after = null, add = null }) {
  const entries = []
  for (const [name, data] of readZip(bytes)) {
    if (!remove.includes(name)) entries.push({ name, data })
    if (name === after) entries.push(add)
  }
  return writeZip(entries)
}

// ---- the files: every segment sealed --------------------------------------------------------
const first = append(null, { ...ofAtlas, keys: sealOf(atlasKey) })
const second = append(first, { ...ofNumidia, keys: sealOf(numidiaKey) })
const third = append(second, { ...ofTassili, keys: sealOf(tassiliKey) })

// ---- the files: sealing apart from writing --------------------------------------------------
// the file of 2026 as software that does not seal writes it
const firstUnsealed = append(null, ofAtlas)
// sealed afterwards by Atlas Conseil, it is byte for byte the file sealed at once: no file of its own
if (!sealLast(firstUnsealed, sealOf(atlasKey)).equals(first)) throw new Error('a file sealed afterwards must be the file sealed at once')
// Numidia Tech never sealed its segment; Tassili Energie added its own after it, sealed, and wrote down what it found
const mixed = append(append(first, ofNumidia), { ...ofTassili, keys: sealOf(tassiliKey) })
// the same file after Numidia Tech sealed its segment at last: a seal on a segment the next one saw without
const sealedLate = rework(mixed, { after: 'segments/0002/segment.json', add: { name: 'segments/0002/seals.json', data: readZip(second).get('segments/0002/seals.json') } })
// a forgery: the file of 2030 from which someone removed the seal of Numidia Tech. The next segment says it was there
const sealRemoved = rework(third, { remove: ['segments/0002/seals.json'] })

// ---- the files: the time of a seal, witnessed by a key directory ----------------------------
// A directory that exists only here: its key is a test key, its log holds what this program does.
const directory = new StandInDirectory({ address: 'https://directory.example', name: 'AOS test directory', key: testKey('aos-test-directory') })
// a fourth company, whose key will be revoked: after Tassili Energie, Amine Benali works six months at SARL Hoggar Transport
const hoggar = { name: 'SARL Hoggar Transport', country: 'DZ', identifiers: [{ scheme: 'dz:nif', value: '000011000000004' }, { scheme: 'dz:rc', value: '11/00-0000004B30' }] }
const hoggarKey = testKey('hoggar-transport')
const ofHoggar = {
  format: HR01,
  issuer: hoggar,
  producer: { name: 'A fourth payroll software', version: '1.3' },
  createdAt: '2031-06-30T10:00:00Z',
  id: 'urn:uuid:5b1c2d3e-0004-4a00-8000-000000000004',
  parts: [
    part('identity.json', identity),
    part('employment.json', {
      type: 'hr.employment',
      version: '0.1',
      employer: { name: hoggar.name, legalForm: 'SARL', identifiers: hoggar.identifiers, address: 'تمنراست' },
      employeeNumber: 'HT-0219',
      hiredOn: '2031-01-05',
      leftOn: '2031-06-30',
      contracts: [{ kind: 'cdd', from: '2031-01-05', to: '2031-06-30', position: 'مراقب مالي', workingTime: { regime: 'full-time', weeklyHours: 40 } }],
      positions: [{ from: '2031-01-05', to: '2031-06-30', title: 'مراقب مالي' }],
    }),
    part('payroll/2031.json', { type: 'hr.payroll', version: '0.1', year: 2031, currency: 'DZD', payslips: [slip('2031-06', 16000000, 0)] }),
  ],
}
// the file Hoggar Transport gives him, a file of its own, sealed at once
const fourth = append(null, { ...ofHoggar, keys: sealOf(hoggarKey) })

/** Asks a directory to witness the seal of the last segment, as `aos witness` does, and gives the receipt. */
function witnessedBy(dir, bytes, jwk, at) {
  const [{ entry }] = sealsOf(bytes).seals
  const answer = dir.witness(witnessRequest(entry, jwk, dir.host), at)
  if (answer.status !== 201) throw new Error(`the stand-in directory answered ${answer.status}: ${answer.body.error?.message}`)
  return answer.body.receipt
}

// the life of the directory, in the order of its log
directory.register({ jwk: atlasKey, holder: atlas }, '2026-01-10T09:00:00Z')
// Atlas Conseil seals the file of 2026 and has its seal witnessed seven seconds later
const receiptOfAtlas = witnessedBy(directory, first, atlasKey, '2026-06-30T15:00:07Z')
directory.register({ jwk: hoggarKey, holder: hoggar }, '2030-02-01T09:00:00Z')
const receiptOfHoggar = witnessedBy(directory, fourth, hoggarKey, '2031-06-30T10:00:05Z')
// in March 2032 Hoggar Transport finds that its key was copied, and revokes it from the first of the month
directory.revoke(keyId(hoggarKey), { since: '2032-03-01T00:00:00Z', reason: 'compromised' }, '2032-03-05T08:00:00Z')

// another directory, which the reader of these examples does not know
const elsewhere = new StandInDirectory({ address: 'https://another-directory.example', name: 'Another directory', key: testKey('unknown-directory') })
elsewhere.register({ jwk: atlasKey, holder: atlas }, '2026-01-10T09:00:00Z')

// the file of 2026 with the receipt of its seal beside it
const firstWitnessed = attachReceipt(first, { receipt: receiptOfAtlas, directories: [directory.asTrusted] })
// the file of Hoggar Transport with its receipt: the seal was witnessed eight months before the key was revoked
const fourthWitnessed = attachReceipt(fourth, { receipt: receiptOfHoggar, directories: [directory.asTrusted] })
// a forgery: the file of 2026 bearing the receipt of another seal, that of Hoggar Transport. No tool keeps such a receipt
const sealsOfFirst = JSON.parse(readZip(first).get('segments/0001/seals.json').toString('utf8'))
sealsOfFirst.signatures[0].header = { aosEvidence: [{ type: 'aos-witness', receipt: receiptOfHoggar }] }
const witnessOfAnother = writeZip([...readZip(first)].map(([name, data]) => ({ name, data: name === 'segments/0001/seals.json' ? json(sealsOfFirst) : data })))
// the file of 2026 with a receipt of a directory the reader does not know
const witnessElsewhere = attachReceipt(first, { receipt: witnessedBy(elsewhere, first, atlasKey, '2026-06-30T15:00:09Z') })

// what a later reader may know: the keys of the four companies, that of Hoggar Transport as the directory publishes it
// after its revocation, and the directory whose receipts it believes
const trust = {
  about: 'The trust store of the examples: the keys a verifier was given by their holders or read in a directory, and the directories whose receipts it believes. TEST KEYS.',
  keys: [known(atlasKey, atlas), known(numidiaKey, numidia), known(tassiliKey, tassili), directory.entry(keyId(hoggarKey))],
  directories: [directory.asTrusted],
}

// ---- the files: the parts in version 0.2, built from the common building blocks -------------
// The same person, the same employers, the same facts as above: only the form changed. Every
// field of 0.1 has its place in 0.2 (formats/hr/README.md, 9).
const identity02 = {
  type: 'hr.identity',
  version: '0.2',
  person: {
    familyName: 'Benali',
    givenNames: 'Amine',
    familyNameAr: 'بن علي',
    givenNamesAr: 'أمين',
    birthDate: '1994-05-17',
    nationality: 'DZ',
    identifiers: [{ scheme: 'dz:nin', value: '000000000000000017' }, { scheme: 'dz:nss', value: '940000000017' }],
  },
  gender: 'M',
  birth: { place: 'البليدة', country: 'DZ' },
}
/** A payslip of 0.2: the month is named `month`, the lines and the totals are those of 0.1. */
const slip02 = (month, base, seniority) => {
  const { period, ...rest } = slip(month, base, seniority)
  return { month: period, ...rest }
}

// 2026: Atlas Conseil writes the same segment in 0.2
const ofAtlas02 = {
  format: HR,
  issuer: atlas,
  producer: { name: 'Ojoor', version: '1.0' },
  createdAt: '2026-06-30T15:00:00Z',
  id: 'urn:uuid:5b1c2d3e-0001-4a00-8000-000000000201',
  parts: [
    part('identity.json', identity02),
    part('employment.json', {
      type: 'hr.employment',
      version: '0.2',
      employer: { ...atlas, legalForm: 'SARL', address: { lines: ['12, rue des Oliviers'], linesAr: ['12، شارع الزيتون'], commune: 'Bir Mourad Raïs', communeAr: 'بئر مراد رايس', wilaya: '16', postalCode: '16000', country: 'DZ' } },
      employeeNumber: 'AC-0042',
      period: { from: '2023-02-01', to: '2026-06-30' },
      contracts: [
        { kind: 'cdd', period: { from: '2023-02-01', to: '2024-01-31' }, position: 'محاسب', department: 'المالية', workingTime: { regime: 'full-time', weeklyHours: 40 }, trialPeriodDays: 30 },
        { kind: 'cdi', period: { from: '2024-02-01', to: '2026-06-30' }, position: 'محاسب رئيسي', department: 'المالية', workingTime: { regime: 'full-time', weeklyHours: 40 } },
      ],
      positions: [
        { period: { from: '2023-02-01', to: '2024-12-31' }, title: 'محاسب', department: 'المالية' },
        { period: { from: '2025-01-01', to: '2026-06-30' }, title: 'محاسب رئيسي', department: 'المالية' },
      ],
    }),
    part('payroll/2026.json', { type: 'hr.payroll', version: '0.2', year: 2026, currency: 'DZD', payslips: [slip02('2026-05', 8500000, 255000), slip02('2026-06', 8500000, 255000)] }),
    part('leave.json', { type: 'hr.leave', version: '0.2', asOf: '2026-06-30', annual: { referencePeriod: { from: '2025-07-01', to: '2026-06-30' }, entitledDays: 30, takenDays: 18, balanceDays: 12 } }),
    part('documents.json', { type: 'hr.documents', version: '0.2', documents: [{ kind: 'work-certificate', title: 'شهادة عمل', path: 'files/work-certificate.pdf', issuedOn: '2026-06-30', language: 'ar' }] }),
    { path: 'files/work-certificate.pdf', type: 'file', mediaType: 'application/pdf', data: certificate },
  ],
}

// 2028: Numidia Tech, whose software writes 0.2, adds its segment after the segment of 0.1 that Atlas Conseil sealed
const employment02OfNumidia = {
  type: 'hr.employment',
  version: '0.2',
  employer: { ...numidia, legalForm: 'EURL', address: { lines: ['3, boulevard de la Soummam'], commune: 'Oran', communeAr: 'وهران', wilaya: '31', country: 'DZ' } },
  employeeNumber: '2026-118',
  period: { from: '2026-09-01', to: '2028-09-30' },
  contracts: [{ kind: 'cdi', period: { from: '2026-09-01', to: '2028-09-30' }, position: 'مسؤول المحاسبة', workingTime: { regime: 'full-time', weeklyHours: 40 } }],
  positions: [{ period: { from: '2026-09-01', to: '2028-09-30' }, title: 'مسؤول المحاسبة' }],
}
const ofNumidia02 = (who) => ({
  format: HR,
  issuer: numidia,
  producer: { name: 'Another payroll software', version: '5.0' },
  createdAt: '2028-09-30T10:30:00Z',
  id: 'urn:uuid:5b1c2d3e-0002-4a00-8000-000000000202',
  trust: { keys: [known(atlasKey, atlas)] },
  parts: [
    part('identity.json', who),
    part('employment.json', employment02OfNumidia),
    part('payroll/2028.json', { type: 'hr.payroll', version: '0.2', year: 2028, currency: 'DZD', payslips: [slip02('2028-09', 11000000, 220000)] }),
  ],
})
// someone else: another name, another national number. A segment about them cannot follow one about Amine Benali
const someoneElse02 = {
  ...identity02,
  person: { ...identity02.person, familyName: 'Haddad', givenNames: 'Karim', familyNameAr: 'حداد', givenNamesAr: 'كريم', birthDate: '1991-03-02', identifiers: [{ scheme: 'dz:nin', value: '000000000000000091' }] },
}

const first02 = append(null, { ...ofAtlas02, keys: sealOf(atlasKey) })
const mixedVersions = append(first, { ...ofNumidia02(identity02), keys: sealOf(numidiaKey) })
const mixedVersionsAnotherPerson = append(first, { ...ofNumidia02(someoneElse02), keys: sealOf(numidiaKey) })

// ---- the files: payslips by month, and the copy a person gives ------------------------------
// In September 2031 Amine Benali comes back to Atlas Conseil, where he still works. In July 2032 a
// bank asks him for his last three months of salary. Atlas Conseil gives him his file: a file of
// its own, with one part per month, sealed, and its seal witnessed six seconds later.
const MONTHS_2032 = ['2032-01', '2032-02', '2032-03', '2032-04', '2032-05', '2032-06']
// What makes the digest of a withheld part unguessable. A real writer draws it at random; here it
// is derived from the month, so that the file is the same bytes every time.
const saltOf = (month) => createHash('sha256').update(`an example, not a secret: ${month}`).digest('base64url').slice(0, 22)
const payrollOf = (month, payslips = [slip02(month, 17500000, 525000)]) => ({ type: 'hr.payroll', version: '0.2', year: Number(month.slice(0, 4)), month, salt: saltOf(month), currency: 'DZD', payslips })
const statement = Buffer.from('%PDF-1.4\n% An invented salary statement, standing for a real PDF.\n1 0 obj<</Type/Catalog>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n', 'latin1')
const attestation = Buffer.from('%PDF-1.4\n% An invented work attestation, standing for a real PDF.\n1 0 obj<</Type/Catalog>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n', 'latin1')
const inPost = (more = []) => ({
  format: HR,
  issuer: atlas,
  producer: { name: 'Ojoor', version: '2.0' },
  createdAt: '2032-07-05T09:00:00Z',
  id: 'urn:uuid:5b1c2d3e-0005-4a00-8000-000000000205',
  parts: [
    part('identity.json', identity02),
    part('employment.json', {
      type: 'hr.employment',
      version: '0.2',
      employer: { ...atlas, legalForm: 'SARL', address: { lines: ['12, rue des Oliviers'], linesAr: ['12، شارع الزيتون'], commune: 'Bir Mourad Raïs', communeAr: 'بئر مراد رايس', wilaya: '16', postalCode: '16000', country: 'DZ' } },
      employeeNumber: 'AC-0311',
      // in post: the employment and its contract have no end
      period: { from: '2031-09-01', to: null },
      contracts: [{ kind: 'cdi', period: { from: '2031-09-01', to: null }, position: 'مدير مالي', department: 'المالية', workingTime: { regime: 'full-time', weeklyHours: 40 } }],
      positions: [{ period: { from: '2031-09-01', to: null }, title: 'مدير مالي', department: 'المالية' }],
    }),
    ...MONTHS_2032.map((month) => part(`payroll/${month}.json`, payrollOf(month))),
    ...more,
    part('leave.json', { type: 'hr.leave', version: '0.2', asOf: '2032-06-30', annual: { referencePeriod: { from: '2031-07-01', to: '2032-06-30' }, entitledDays: 25, takenDays: 5, balanceDays: 20 } }),
    part('documents.json', {
      type: 'hr.documents',
      version: '0.2',
      documents: [
        // the statement the bank asked for covers the three months he gives; an attached document says what it says
        // whatever is withheld beside it (README, 10)
        { kind: 'salary-statement', title: 'كشف الأجور من أفريل إلى جوان 2032', path: 'files/salary-statement.pdf', issuedOn: '2032-07-05', language: 'ar' },
        { kind: 'work-attestation', title: 'شهادة عمل', path: 'files/work-attestation.pdf', issuedOn: '2032-07-05', language: 'ar' },
      ],
    }),
    { path: 'files/salary-statement.pdf', type: 'file', mediaType: 'application/pdf', data: statement },
    { path: 'files/work-attestation.pdf', type: 'file', mediaType: 'application/pdf', data: attestation },
  ],
})
const byMonthSealed = append(null, { ...inPost(), keys: sealOf(atlasKey) })
// the sixth entry of the log of the directory, after the revocation of March 2032
const byMonth = attachReceipt(byMonthSealed, { receipt: witnessedBy(directory, byMonthSealed, atlasKey, '2032-07-05T09:00:06Z'), directories: [directory.asTrusted] })
// the copy he gives the bank: of the payslips, the last three months; and not his leave. Nothing else is touched:
// the seal and its receipt are those of the whole file
const LAST_THREE = MONTHS_2032.slice(-3)
const byMonthLastThree = withhold(byMonth, [...keepMonths(byMonth, LAST_THREE), { sequence: 1, path: 'parts/leave.json' }])
// a file to refuse: the same segment in which June has a second payslip, in a part of its own
const byMonthTwice = append(null, { ...inPost([part('payroll/2032-06-bis.json', { ...payrollOf('2032-06', [slip02('2032-06', 19000000, 525000)]), salt: saltOf('2032-06, a second time') })]), id: 'urn:uuid:5b1c2d3e-0005-4a00-8000-000000000206', keys: sealOf(atlasKey) })

const files = {
  'amine-benali-2026.hr': first,
  'amine-benali-2028.hr': second,
  // the same file as he may choose to give it: without his salaries
  'amine-benali-2028-without-payroll.hr': withhold(second, [{ sequence: 1, path: 'parts/payroll/2026.json' }, { sequence: 2, path: 'parts/payroll/2028.json' }]),
  'amine-benali-2030.hr': third,
  'amine-benali-2026-unsealed.hr': firstUnsealed,
  'amine-benali-2030-mixed.hr': mixed,
  'amine-benali-2030-sealed-late.hr': sealedLate,
  'amine-benali-2030-seal-removed.hr': sealRemoved,
  'amine-benali-2026-witnessed.hr': firstWitnessed,
  'amine-benali-2031-revoked-key-witnessed.hr': fourthWitnessed,
  // the same file without its receipt: what whoever copied the key could also have made, with the date they liked
  'amine-benali-2031-revoked-key.hr': fourth,
  'amine-benali-2026-witness-of-another-seal.hr': witnessOfAnother,
  'amine-benali-2026-witness-unknown-directory.hr': witnessElsewhere,
  // the parts in version 0.2
  'amine-benali-2026-parts-0.2.hr': first02,
  'amine-benali-2028-parts-0.1-and-0.2.hr': mixedVersions,
  // a segment of 0.2 about another person after a segment of 0.1: the check of one person reads across the versions
  'amine-benali-2028-parts-0.1-and-0.2-another-person.hr': mixedVersionsAnotherPerson,
  // payslips by month: the file of a person in post, the copy he gives, and a month written twice
  'amine-benali-2032-by-month.hr': byMonth,
  'amine-benali-2032-by-month-last-three.hr': byMonthLastThree,
  'amine-benali-2032-by-month-twice.hr': byMonthTwice,
}
for (const [name, bytes] of Object.entries(files)) writeFileSync(path.join(here, name), bytes)
writeFileSync(path.join(here, 'trust.json'), JSON.stringify(trust, null, 2) + '\n')
// the public log of the test directory, as GET /log.json gives it once the seal of the directory is taken off
writeFileSync(path.join(here, 'test-directory-log.json'), JSON.stringify(directory.publicLog, null, 2) + '\n')
// ---- the test vectors ----------------------------------------------------------------------------
// What a conforming reader says of each file, written here by hand: the reference is held to it by
// its tests (it does not compute it), and so is every other implementation, which reads
// examples/vectors.json. v(valid, sealed, integrity, origin, [each segment: its state, then the time
// of each of its seals], [each finding: code, level, segment]); the chain is complete unless said.
const EXPECT = {
  'amine-benali-2026.hr': v(true, 'all', 'intact', 'known', [['sealed', 'declared']]),
  'amine-benali-2028.hr': v(true, 'all', 'intact', 'known', [['sealed', 'declared'], ['sealed', 'declared']]),
  'amine-benali-2028-without-payroll.hr': v(true, 'all', 'intact', 'known', [['sealed', 'declared'], ['sealed', 'declared']]),
  'amine-benali-2030.hr': v(true, 'all', 'intact', 'known', [['sealed', 'declared'], ['sealed', 'declared'], ['sealed', 'declared']]),
  'amine-benali-2026-unsealed.hr': v(true, 'none', 'unproven', 'unknown', [['unsealed']], [['unsealed', 'warning', 1]]),
  'amine-benali-2030-mixed.hr': v(true, 'some', 'intact', 'unknown', [['sealed', 'declared'], ['unsealed'], ['sealed', 'declared']], [['unsealed', 'warning', 2]]),
  'amine-benali-2030-sealed-late.hr': v(true, 'all', 'intact', 'known', [['sealed', 'declared'], ['sealed', 'declared'], ['sealed', 'declared']], [['sealed-later', 'warning', 2]]),
  'amine-benali-2030-seal-removed.hr': v(false, 'some', 'broken', 'unknown', [['sealed', 'declared'], ['unsealed'], ['sealed', 'declared']], [['seal-removed', 'error', 2], ['unsealed', 'warning', 2]]),
  'amine-benali-2026-witnessed.hr': v(true, 'all', 'intact', 'known', [['sealed', ['proven', '2026-06-30T15:00:07Z']]]),
  'amine-benali-2031-revoked-key-witnessed.hr': v(true, 'all', 'intact', 'known', [['sealed', ['proven', '2031-06-30T10:00:05Z']]], [['origin-note', 'warning', 1]]),
  'amine-benali-2031-revoked-key.hr': v(false, 'all', 'intact', 'refused', [['sealed', 'declared']], [['origin-revoked', 'error', 1]]),
  'amine-benali-2026-witness-of-another-seal.hr': v(false, 'all', 'broken', 'known', [['sealed', 'declared']], [['witness-invalid', 'error', 1]]),
  'amine-benali-2026-witness-unknown-directory.hr': v(true, 'all', 'intact', 'known', [['sealed', 'declared']], [['witness-unknown', 'warning', 1]]),
  'amine-benali-2026-parts-0.2.hr': v(true, 'all', 'intact', 'known', [['sealed', 'declared']]),
  'amine-benali-2028-parts-0.1-and-0.2.hr': v(true, 'all', 'intact', 'known', [['sealed', 'declared'], ['sealed', 'declared']]),
  'amine-benali-2028-parts-0.1-and-0.2-another-person.hr': v(false, 'all', 'intact', 'known', [['sealed', 'declared'], ['sealed', 'declared']], [['hr-subject', 'error', 2]]),
  'amine-benali-2032-by-month.hr': v(true, 'all', 'intact', 'known', [['sealed', ['proven', '2032-07-05T09:00:06Z']]]),
  // withholding changes none of the answers: what is said of it is beside them (the parts withheld)
  'amine-benali-2032-by-month-last-three.hr': v(true, 'all', 'intact', 'known', [['sealed', ['proven', '2032-07-05T09:00:06Z']]]),
  'amine-benali-2032-by-month-twice.hr': v(false, 'all', 'intact', 'known', [['sealed', 'declared']], [['hr-payslip-duplicate', 'error', 1]]),
}
for (const name of Object.keys(files)) if (!EXPECT[name]) throw new Error(`${name} has no expected verdict`)
writeVectors(path.join(here, '..'), {
  format: 'hr',
  about: "The test vectors of .hr: every example file with what a conforming reader says of it, given the trust store trust.json. They also carry the vectors of the core, the seals and trust: unsealed and partly sealed files, a seal removed, a seal sealed late, the time of a seal witnessed by a directory, a revoked key with and without a receipt. The last three are of the format alone: payslips written by month, the copy from which a person withheld some of them, and a month written twice.",
  expect: Object.fromEntries(Object.keys(files).map((name) => [name, EXPECT[name]])),
})
console.log(`built: ${Object.entries(files).map(([name, bytes]) => `${name} (${bytes.length} bytes)`).join(', ')}, trust.json, test-directory-log.json`)
