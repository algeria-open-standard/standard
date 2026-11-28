// The parts of .hr in two versions: 0.1, and 0.2 built from the common building
// blocks. A reader reads each part by the version it declares, a writer writes
// 0.2, and one file may hold segments of both. These tests hold the examples of
// 0.2 to their verdicts, and the mapping of formats/hr/README.md, section 9, to
// the examples: every field of 0.1 has its place in 0.2.
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

import Ajv2020 from 'ajv/dist/2020.js'
import addFormats from 'ajv-formats'

import { append, open, verify } from '../src/container.mjs'
import { birthDateOf, checkHr, HR, HR_VERSIONS, subjectKeys } from '../src/hr.mjs'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..')
const read = (...p) => readFileSync(path.join(root, ...p))
const json = (...p) => JSON.parse(read(...p).toString('utf8'))
const examples = path.join('formats', 'hr', 'examples')
const trust = json(examples, 'trust.json')
const partsOf = (name, sequence) => {
  const s = open(read(examples, name)).segments[sequence - 1]
  const header = JSON.parse(s.files.get('segment.json'))
  return Object.fromEntries(header.parts.filter((p) => p.type !== 'file').map((p) => [p.path, JSON.parse(s.files.get(p.path))]))
}

const ajv = new Ajv2020({ allErrors: true, strict: true })
addFormats(ajv)
for (const f of readdirSync(path.join(root, 'common', 'schema'))) ajv.addSchema(json('common', 'schema', f))
const schemaOf = (version, part) => ajv.getSchema(`urn:aos:format:hr:${version}:${part}`) ?? ajv.compile(json('formats', 'hr', 'schema', version, `${part}.schema.json`))

/** What the reference tool says of an example: the core, then the format. */
function judge(name) {
  const bytes = read(examples, name)
  const report = verify(bytes, { trust })
  const more = checkHr(bytes)
  report.findings.push(...more)
  if (more.some((f) => f.level === 'error')) report.valid = false
  return { valid: report.valid, sealed: report.sealed, integrity: report.integrity, chain: report.chain, origin: report.origin, findings: report.findings.map((f) => `${f.level}:${f.code}:${f.segment}`) }
}

// the verdict table of formats/hr/README.md, section 7, for the parts in 0.2
test('the verdicts of the examples written in 0.2, and of a file that holds both versions', () => {
  assert.deepEqual(judge('amine-benali-2026-parts-0.2.hr'), { valid: true, sealed: 'all', integrity: 'intact', chain: 'complete', origin: 'known', findings: [] })
  assert.deepEqual(judge('amine-benali-2028-parts-0.1-and-0.2.hr'), { valid: true, sealed: 'all', integrity: 'intact', chain: 'complete', origin: 'known', findings: [] })
  assert.deepEqual(judge('amine-benali-2028-parts-0.1-and-0.2-another-person.hr'), { valid: false, sealed: 'all', integrity: 'intact', chain: 'complete', origin: 'known', findings: ['error:hr-subject:2'] })
})

test('a writer writes 0.2; the examples of 0.1 keep declaring 0.1', () => {
  assert.equal(HR.version, '0.2')
  assert.deepEqual(HR_VERSIONS, ['0.1', '0.2'])
  const versions = (name) => open(read(examples, name)).segments.map((s) => {
    const header = JSON.parse(s.files.get('segment.json'))
    return [header.format.version, ...new Set(Object.values(partsOf(name, s.sequence)).map((p) => p.version))].join('/')
  })
  assert.deepEqual(versions('amine-benali-2026.hr'), ['0.1/0.1'])
  assert.deepEqual(versions('amine-benali-2026-parts-0.2.hr'), ['0.2/0.2'])
  assert.deepEqual(versions('amine-benali-2028-parts-0.1-and-0.2.hr'), ['0.1/0.1', '0.2/0.2'])
})

test('the segment of 0.1 in the mixed file is, byte for byte, the sealed segment of 2026: nobody converts another\'s segment', () => {
  const [before] = open(read(examples, 'amine-benali-2026.hr')).segments
  const [kept] = open(read(examples, 'amine-benali-2028-parts-0.1-and-0.2.hr')).segments
  assert.deepEqual([...kept.files.keys()], [...before.files.keys()])
  for (const [name, data] of before.files) assert.ok(kept.files.get(name).equals(data), name)
})

test('each part fits the schema of the version it declares, and not that of the other', () => {
  for (const part of ['identity', 'employment', 'payroll', 'leave', 'documents']) {
    const old = partsOf('amine-benali-2026.hr', 1)[part === 'payroll' ? 'parts/payroll/2026.json' : `parts/${part}.json`]
    const now = partsOf('amine-benali-2026-parts-0.2.hr', 1)[part === 'payroll' ? 'parts/payroll/2026.json' : `parts/${part}.json`]
    assert.ok(schemaOf('0.1', part)(old), `${part} 0.1`)
    assert.ok(schemaOf('0.2', part)(now), `${part} 0.2: ${JSON.stringify(ajv.errors)}`)
    assert.equal(schemaOf('0.2', part)(old), false, `${part}: a part of 0.1 is not a part of 0.2`)
    assert.equal(schemaOf('0.1', part)(now), false, `${part}: a part of 0.2 is not a part of 0.1`)
  }
})

// ---- the mapping of section 9: every field of 0.1, and where it goes in 0.2 ----------------

const clean = (o) => JSON.parse(JSON.stringify(o))
const period = (from, to) => ({ from, to })

/**
 * A part of 0.1 written again in 0.2, field by field, as section 9 of the README says.
 * Only an address given as a line of text cannot be moved by a program: it becomes a
 * common address, which the writer fills in (`addresses`).
 */
function to02(part, { country, addresses = {} } = {}) {
  const { type } = part
  if (type === 'hr.identity') {
    const { gender, birth = {}, contact, ...person } = part.person
    const { date, ...aboutBirth } = birth
    return clean({
      type,
      version: '0.2',
      person: { ...person, birthDate: date },
      gender,
      birth: Object.keys(aboutBirth).length ? aboutBirth : undefined,
      // the contact is a common contact; where the person lives is an address of its own, beside it
      contact: contact && (contact.email || contact.phone) ? { email: contact.email, phone: contact.phone } : undefined,
      address: contact?.address === undefined ? undefined : addresses.contact,
    })
  }
  if (type === 'hr.employment') {
    const { employer, hiredOn, leftOn, contracts, positions, ...rest } = part
    // the employer is a common party: its activity in words stays where it was
    const { address, ...party } = employer
    return clean({
      ...rest,
      version: '0.2',
      employer: { ...party, country, address: address === undefined ? undefined : addresses.employer },
      period: period(hiredOn, leftOn),
      contracts: contracts.map(({ from, to, ...c }) => ({ ...c, period: period(from, to) })),
      positions: positions?.map(({ from, to, ...p }) => ({ ...p, period: period(from, to) })),
    })
  }
  if (type === 'hr.payroll') return { ...part, version: '0.2', payslips: part.payslips.map(({ period: month, ...slip }) => ({ month, ...slip })) }
  if (type === 'hr.leave') return clean({ ...part, version: '0.2', taken: part.taken?.map(({ from, to, days }) => ({ period: period(from, to), days })) })
  if (type === 'hr.documents') return { ...part, version: '0.2' }
  throw new Error(type)
}

test('every field of the parts of 0.1 has its place in 0.2: the example of 2026, written again by the mapping, is the example of 0.2', () => {
  const old = partsOf('amine-benali-2026.hr', 1)
  const now = partsOf('amine-benali-2026-parts-0.2.hr', 1)
  assert.deepEqual(Object.keys(now), Object.keys(old))
  const addresses = { employer: now['parts/employment.json'].employer.address }
  for (const [p, part] of Object.entries(old)) assert.deepEqual(to02(part, { country: 'DZ', addresses }), now[p], p)
})

test('the same mapping holds for what the examples do not use: presumed birth, contact, activity, classification, leave taken, leaving reason', () => {
  const identity01 = {
    type: 'hr.identity',
    version: '0.1',
    person: { familyName: 'Saidi', givenNames: 'Nadia', gender: 'F', birth: { date: '1980-01-01', presumed: true, place: 'Tiaret', country: 'DZ' }, nationality: 'DZ', identifiers: [{ scheme: 'dz:nss', value: '800000000001' }], contact: { email: 'n.saidi@example.dz', phone: '+213 555 00 00 00', address: 'Tiaret' } },
  }
  const home = { lines: ['Cité 100 logements'], commune: 'Tiaret', wilaya: '14', country: 'DZ' }
  const identity02 = to02(identity01, { addresses: { contact: home } })
  assert.ok(schemaOf('0.1', 'identity')(identity01))
  assert.ok(schemaOf('0.2', 'identity')(identity02), JSON.stringify(ajv.errors))
  assert.deepEqual(identity02, {
    type: 'hr.identity',
    version: '0.2',
    person: { familyName: 'Saidi', givenNames: 'Nadia', birthDate: '1980-01-01', nationality: 'DZ', identifiers: [{ scheme: 'dz:nss', value: '800000000001' }] },
    gender: 'F',
    birth: { presumed: true, place: 'Tiaret', country: 'DZ' },
    contact: { email: 'n.saidi@example.dz', phone: '+213 555 00 00 00' },
    address: home,
  })
  // the person is the same one in both versions
  assert.deepEqual(subjectKeys(identity02), subjectKeys(identity01))
  assert.equal(birthDateOf(identity01), birthDateOf(identity02))

  const employment01 = {
    type: 'hr.employment',
    version: '0.1',
    employer: { name: 'SARL Exemple', legalForm: 'SARL', identifiers: [{ scheme: 'dz:nif', value: '000014000000009' }], address: 'Tiaret', activity: 'Transport de marchandises' },
    employeeNumber: 'E-1',
    hiredOn: '2020-01-05',
    leftOn: null,
    leavingReason: 'resignation',
    contracts: [{ kind: 'cdi', from: '2020-01-05', to: null, position: 'Chauffeur', workingTime: { regime: 'part-time', weeklyHours: 20 } }],
    positions: [{ from: '2020-01-05', to: null, title: 'Chauffeur', classification: 'Catégorie 5, échelon 2' }],
  }
  const office = { lines: ['Zone industrielle'], commune: 'Tiaret', wilaya: '14', country: 'DZ' }
  const employment02 = to02(employment01, { country: 'DZ', addresses: { employer: office } })
  assert.ok(schemaOf('0.1', 'employment')(employment01))
  assert.ok(schemaOf('0.2', 'employment')(employment02), JSON.stringify(ajv.errors))
  assert.equal(employment02.employer.activity, 'Transport de marchandises')
  assert.equal(schemaOf('0.2', 'employment')({ ...employment02, employerActivity: 'Transport de marchandises' }), false, 'the activity is that of the party, in no other place')
  assert.deepEqual([employment02.period, employment02.contracts[0].period, employment02.positions[0].classification, employment02.leavingReason], [{ from: '2020-01-05', to: null }, { from: '2020-01-05', to: null }, 'Catégorie 5, échelon 2', 'resignation'])

  const leave01 = { type: 'hr.leave', version: '0.1', asOf: '2026-06-30', annual: { entitledDays: 30, takenDays: 10, balanceDays: 20 }, taken: [{ from: '2026-03-01', to: '2026-03-12', days: 10 }] }
  const leave02 = to02(leave01)
  assert.ok(schemaOf('0.2', 'leave')(leave02), JSON.stringify(ajv.errors))
  assert.deepEqual(leave02.taken, [{ period: { from: '2026-03-01', to: '2026-03-12' }, days: 10 }])
  // a leave taken has ended: its period cannot be open
  assert.equal(schemaOf('0.2', 'leave')({ ...leave02, taken: [{ period: { from: '2026-03-01', to: null }, days: 10 }] }), false)
})

test('what became stricter in 0.2: the employer gives its country, an address in Algeria its commune and wilaya, an amount no leading zero', () => {
  const now = partsOf('amine-benali-2026-parts-0.2.hr', 1)
  const employment = now['parts/employment.json']
  const { country, ...noCountry } = employment.employer
  assert.equal(country, 'DZ')
  assert.equal(schemaOf('0.2', 'employment')({ ...employment, employer: noCountry }), false)
  assert.equal(schemaOf('0.2', 'employment')({ ...employment, employer: { ...employment.employer, address: { lines: ['12, rue des Oliviers'], country: 'DZ' } } }), false)
  const payroll = structuredClone(now['parts/payroll/2026.json'])
  payroll.payslips[0].totals.net = '0123.00'
  assert.equal(schemaOf('0.2', 'payroll')(payroll), false)
  payroll.payslips[0].totals.net = '123.5'
  assert.equal(schemaOf('0.2', 'payroll')(payroll), false, 'an amount of a payslip keeps two digits after the point')
})

// ---- the reader ---------------------------------------------------------------------------

const A = { name: 'SARL Alpha', country: 'DZ', identifiers: [{ scheme: 'dz:nif', value: '000016000000101' }] }
const B = { name: 'EURL Beta', country: 'DZ', identifiers: [{ scheme: 'dz:nif', value: '000016000000102' }] }
const part = (file, value) => ({ path: `parts/${file}`, type: value.type, mediaType: 'application/json', data: Buffer.from(JSON.stringify(value)) })
const employment = (employer, version) =>
  version === '0.1'
    ? { type: 'hr.employment', version, employer: { name: employer.name, identifiers: employer.identifiers }, hiredOn: '2020-01-01', leftOn: '2021-01-01', contracts: [{ kind: 'cdi', from: '2020-01-01', to: '2021-01-01', position: 'x' }] }
    : { type: 'hr.employment', version, employer, period: { from: '2020-01-01', to: '2021-01-01' }, contracts: [{ kind: 'cdi', period: { from: '2020-01-01', to: '2021-01-01' }, position: 'x' }] }
const person01 = { type: 'hr.identity', version: '0.1', person: { familyName: 'Ben Ali', givenNames: 'Amine', birth: { date: '1994-05-17' } } }
const person02 = { type: 'hr.identity', version: '0.2', person: { familyName: 'BENALI', givenNames: 'amine', birthDate: '1994-05-17' } }
const segment = (issuer, identity, version = identity.version) => ({ format: { ...HR, version }, issuer, parts: [part('identity.json', identity), part('employment.json', employment(issuer, version))], createdAt: '2026-01-01T00:00:00Z' })

test('one person across the versions: by the name and the date of birth, read where each version keeps it', () => {
  const both = append(append(null, segment(A, person01)), segment(B, person02))
  assert.deepEqual(checkHr(both), [])
  const other = append(append(null, segment(A, person01)), segment(B, { ...person02, person: { ...person02.person, birthDate: '1994-05-18' } }))
  assert.deepEqual(checkHr(other).map((f) => `${f.code}:${f.segment}`), ['hr-subject:2'])
})

test('a part of a version this reader does not know is read for what it recognises, and said', () => {
  const later = { ...person02, version: '0.3', person: { ...person02.person, middleName: 'Rafik' } }
  const file = append(append(null, segment(A, person01)), segment(B, later, '0.3'))
  // both parts of the second segment declare 0.3: each is said
  assert.deepEqual(checkHr(file).map((f) => `${f.level}:${f.code}:${f.segment}`), ['warning:hr-version-unknown:2', 'warning:hr-version-unknown:2'])
  // still the same person: the name and the date of birth are where 0.2 keeps them
  const someoneElse = append(append(null, segment(A, person01)), segment(B, { ...later, person: { ...later.person, familyName: 'Haddad' } }, '0.3'))
  assert.deepEqual(checkHr(someoneElse).map((f) => f.code), ['hr-version-unknown', 'hr-version-unknown', 'hr-subject'])
})
