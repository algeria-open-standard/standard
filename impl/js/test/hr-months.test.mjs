// Payslips by month (formats/hr/README.md, 2.3, rules 6 and 7 of section 4, and
// section 10): a part of 0.2 holds one year, or one month of it; the person
// gives some months and withholds the others; a reader says which months are
// there and which parts were withheld, and nothing of what a withheld part held.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { test } from 'node:test'

import { append, open, verify, withhold } from '../src/container.mjs'
import { checkHr, describeHr, HR, keepMonths } from '../src/hr.mjs'
import { codes, judgeExample, json, partValidator, read, root } from './support.mjs'

const examples = path.join('formats', 'hr', 'examples')
const whole = () => read(examples, 'amine-benali-2032-by-month.hr')
const copy = () => read(examples, 'amine-benali-2032-by-month-last-three.hr')
const MONTHS = ['2032-01', '2032-02', '2032-03', '2032-04', '2032-05', '2032-06']
const payrollParts = (bytes) => {
  const [s] = open(bytes).segments
  const header = JSON.parse(s.files.get('segment.json'))
  return header.parts.filter((p) => p.type === 'hr.payroll').map((p) => ({ path: p.path, value: s.files.has(p.path) ? JSON.parse(s.files.get(p.path)) : null }))
}

// what a writer of 0.2 needs to write a segment of its own, for the cases no example file shows
const atlas = { name: 'SARL Atlas Conseil', country: 'DZ', identifiers: [{ scheme: 'dz:nif', value: '000016000000001' }] }
const part = (file, value) => ({ path: `parts/${file}`, type: value.type, mediaType: 'application/json', data: Buffer.from(JSON.stringify(value)) })
const identity = { type: 'hr.identity', version: '0.2', person: { familyName: 'Benali', givenNames: 'Amine', birthDate: '1994-05-17' } }
const employment = { type: 'hr.employment', version: '0.2', employer: atlas, period: { from: '2031-09-01', to: null }, contracts: [{ kind: 'cdi', period: { from: '2031-09-01', to: null }, position: 'Accountant' }] }
const slip = (month) => ({ month, lines: [{ code: 'base-salary', label: 'Base salary', kind: 'earning', amount: '100000.00' }], totals: { gross: '100000.00', net: '80000.00' } })
const payroll = (more) => ({ type: 'hr.payroll', version: '0.2', year: 2032, currency: 'DZD', payslips: [], ...more })
const written = (...payrolls) => append(null, { format: HR, issuer: atlas, producer: { name: 'test', version: '1' }, parts: [part('identity.json', identity), part('employment.json', employment), ...payrolls.map(([file, value]) => part(`payroll/${file}`, value))] })
const found = (bytes) => checkHr(bytes).map((f) => `${f.level}:${f.code}`)

test('a file written by month: one part per month, each saying its month and bearing a salt of its own', () => {
  const parts = payrollParts(whole())
  assert.deepEqual(parts.map((p) => p.path), MONTHS.map((m) => `parts/payroll/${m}.json`))
  for (const [i, { value }] of parts.entries()) {
    assert.deepEqual([value.year, value.month, value.payslips.map((s) => s.month)], [2032, MONTHS[i], [MONTHS[i]]])
    assert.match(value.salt, /^[A-Za-z0-9_-]{22,}$/)
  }
  assert.equal(new Set(parts.map((p) => p.value.salt)).size, parts.length, 'no two parts share a salt')
  // the person is in post: the employment and its contract have no end
  const [s] = open(whole()).segments
  const job = JSON.parse(s.files.get('parts/employment.json'))
  assert.deepEqual([job.period.to, job.contracts[0].period.to], [null, null])
  assert.deepEqual(describeHr(whole()), [{ sequence: 1, payslips: MONTHS, withheld: [] }])
})

test('the salt is what keeps a withheld month from being found by trying: without it, two like months differ by their month alone', () => {
  const [, , , april, may] = payrollParts(whole()).map((p) => p.value)
  // the payslips of the example are alike from month to month, as real ones often are
  const sameBut = (a, b, ...keys) => JSON.stringify({ ...a, ...Object.fromEntries(keys.map((k) => [k, null])) }) === JSON.stringify({ ...b, ...Object.fromEntries(keys.map((k) => [k, null])) })
  assert.ok(sameBut({ ...april, payslips: april.payslips.map((s) => ({ ...s, month: null })) }, { ...may, payslips: may.payslips.map((s) => ({ ...s, month: null })) }, 'month', 'salt'))
  assert.notEqual(april.salt, may.salt)
  const validate = partValidator('hr.payroll', '0.2')
  assert.equal(validate({ ...april, salt: 'too-short' }), false, 'a salt holds 128 bits at least')
  const { salt, ...without } = april
  assert.equal(validate(without), true, 'a salt is asked of a writer, not required of a file')
  const { month, ...byYear } = without
  assert.equal(validate(byYear), true, 'a part by year says no month')
})

test('the copy with three months: the same header, the same seal, the same receipt, the same answers', () => {
  const [a] = open(whole()).segments
  const [b] = open(copy()).segments
  for (const name of ['segment.json', 'seals.json']) assert.ok(b.files.get(name).equals(a.files.get(name)), `${name} is that of the whole file, byte for byte`)
  const of = (name) => {
    const r = judgeExample('hr', name)
    return { valid: r.valid, sealed: r.sealed, integrity: r.integrity, chain: r.chain, origin: r.origin, time: r.segments[0].seals[0].time.at, findings: codes(r) }
  }
  assert.deepEqual(of('amine-benali-2032-by-month-last-three.hr'), of('amine-benali-2032-by-month.hr'))
  assert.deepEqual(of('amine-benali-2032-by-month.hr'), { valid: true, sealed: 'all', integrity: 'intact', chain: 'complete', origin: 'known', time: '2032-07-05T09:00:06Z', findings: [] })
})

test('a reader says which months are there and names the parts withheld; of what they held, nothing', () => {
  const report = judgeExample('hr', 'amine-benali-2032-by-month-last-three.hr')
  assert.deepEqual(report.hr, [
    {
      sequence: 1,
      payslips: ['2032-04', '2032-05', '2032-06'],
      withheld: [
        { path: 'parts/payroll/2032-01.json', type: 'hr.payroll' },
        { path: 'parts/payroll/2032-02.json', type: 'hr.payroll' },
        { path: 'parts/payroll/2032-03.json', type: 'hr.payroll' },
        { path: 'parts/leave.json', type: 'hr.leave' },
      ],
    },
  ])
  // the core says the same of each part: there and intact, or withheld
  const states = Object.fromEntries(verify(copy()).segments[0].parts.map((p) => [p.path, p.state]))
  assert.equal(states['parts/payroll/2032-06.json'], 'intact')
  assert.equal(states['parts/payroll/2032-01.json'], 'withheld')
  assert.equal(states['parts/identity.json'], 'intact')
  // and the months of the file of 2028 given without its payslips: none, two parts withheld
  assert.deepEqual(judgeExample('hr', 'amine-benali-2028-without-payroll.hr').hr.map((s) => [s.payslips, s.withheld.map((w) => w.path)]), [
    [[], ['parts/payroll/2026.json']],
    [[], ['parts/payroll/2028.json']],
  ])
})

test('keeping some months: the parts of the others are withheld, and a part by year is not cut', () => {
  const drop = keepMonths(whole(), ['2032-04', '2032-05', '2032-06'])
  assert.deepEqual(drop, ['2032-01', '2032-02', '2032-03'].map((m) => ({ sequence: 1, path: `parts/payroll/${m}.json` })))
  assert.ok(withhold(whole(), [...drop, { sequence: 1, path: 'parts/leave.json' }]).equals(copy()), 'this is how the copy of the examples is made')
  assert.throws(() => keepMonths(whole(), ['2031-12']), /no payslip of 2031-12/)
  assert.throws(() => keepMonths(whole(), ['2032-6']), /YYYY-MM/)
  // the file of 2026 in the parts 0.2 holds May and June in one part, by year
  const byYear = read(examples, 'amine-benali-2026-parts-0.2.hr')
  assert.deepEqual(keepMonths(byYear, ['2026-05', '2026-06']), [])
  assert.throws(() => keepMonths(byYear, ['2026-06']), /written by year/)
  // months of the copy that are no longer there cannot be kept
  assert.throws(() => keepMonths(copy(), ['2032-01']), /no payslip of 2032-01/)
})

test('the tool: withhold --keep-months makes the copy of the examples, and verify lists the months', () => {
  const cli = path.join(root, 'impl', 'js', 'src', 'cli.mjs')
  const out = path.join(mkdtempSync(path.join(os.tmpdir(), 'aos-months-')), 'copy.hr')
  const file = (name) => path.join(root, examples, name)
  execFileSync(process.execPath, [cli, 'withhold', file('amine-benali-2032-by-month.hr'), '--keep-months', '2032-04,2032-05,2032-06', '--drop', '1:parts/leave.json', '--out', out])
  assert.ok(readFileSync(out).equals(copy()))
  const said = execFileSync(process.execPath, [cli, 'verify', out, '--trust', file('trust.json')]).toString('utf8')
  assert.match(said, /valid, sealed {2}\(integrity intact, chain complete, origin known\)/)
  assert.match(said, /^ {2}payslips of: 2032-04, 2032-05, 2032-06 {2}\(4 part\(s\) withheld by the holder\)$/m)
  assert.match(said, /^ {2}withheld parts\/payroll\/2032-01\.json$/m)
})

test('a month has one payslip in a segment, in one part or in two', () => {
  const report = judgeExample('hr', 'amine-benali-2032-by-month-twice.hr')
  assert.deepEqual([report.valid, codes(report)], [false, ['hr-payslip-duplicate:1']])
  assert.deepEqual(found(written(['2032-06.json', payroll({ month: '2032-06', payslips: [slip('2032-06'), slip('2032-06')] })])), ['error:hr-payslip-duplicate'])
  assert.deepEqual(found(written(['2032.json', payroll({ payslips: [slip('2032-05'), slip('2032-06')] })], ['2032-06.json', payroll({ month: '2032-06', payslips: [slip('2032-06')] })])), ['error:hr-payslip-duplicate'])
  // a part by year and parts by month may stand together, as long as no month is in two
  assert.deepEqual(found(written(['2032.json', payroll({ payslips: [slip('2032-01'), slip('2032-02')] })], ['2032-06.json', payroll({ month: '2032-06', payslips: [slip('2032-06')] })])), [])
  // what was withheld is not read: the copy of a file that was sound stays sound
  assert.deepEqual(checkHr(copy()), [])
})

test('every payslip of a part is of its year, and of its month when the part says one', () => {
  assert.deepEqual(found(written(['2032-06.json', payroll({ month: '2032-06', payslips: [slip('2032-05')] })])), ['error:hr-payroll-month'])
  assert.deepEqual(found(written(['2032.json', payroll({ payslips: [slip('2031-12')] })])), ['error:hr-payroll-month'])
  assert.deepEqual(found(written(['2032-06.json', payroll({ month: '2031-06', payslips: [] })])), ['error:hr-payroll-month'])
  assert.deepEqual(found(written(['2032-06.json', payroll({ month: '2032-06', payslips: [slip('2032-06')] })])), [])
})

test('the parts 0.1 are by year and are read as they always were: the two rules are of 0.2', () => {
  const old = (file, periods) => [file, { type: 'hr.payroll', version: '0.1', year: 2026, currency: 'DZD', payslips: periods.map((period) => ({ period, lines: [], totals: { gross: '1.00', net: '1.00' } })) }]
  const bytes = append(null, {
    format: { ...HR, version: '0.1' },
    issuer: atlas,
    producer: { name: 'test', version: '1' },
    parts: [part('identity.json', { type: 'hr.identity', version: '0.1', person: { familyName: 'Benali', givenNames: 'Amine', birth: { date: '1994-05-17' } } }), part('employment.json', { type: 'hr.employment', version: '0.1', employer: { name: atlas.name, identifiers: atlas.identifiers }, hiredOn: '2023-02-01', contracts: [] }), ...[old('2026.json', ['2026-05', '2025-12']), old('2026-bis.json', ['2026-05'])].map(([file, value]) => part(`payroll/${file}`, value))],
  })
  assert.deepEqual(found(bytes), [])
  assert.deepEqual(describeHr(bytes)[0].payslips, ['2025-12', '2026-05'], 'the months of a part of 0.1 are read where it keeps them')
})

test('the kinds of documents a person in post asks for are in the vocabulary, and the examples use them', () => {
  const kinds = json('formats', 'hr', 'vocab', 'document-kinds.json').codes.map((c) => c.code)
  for (const kind of ['payslip', 'salary-statement', 'work-attestation']) assert.ok(kinds.includes(kind), kind)
  // the parts 0.1 hold a closed list: the first codes of the vocabulary, in its order
  const closed = json('formats', 'hr', 'schema', '0.1', 'documents.schema.json')
  const list = JSON.stringify(closed).match(/"enum":\[("[a-z-]+",?)+\]/g).map((m) => JSON.parse(m.slice(7))).find((e) => e.includes('work-certificate'))
  assert.deepEqual(kinds.slice(0, list.length), list)
  const [s] = open(whole()).segments
  assert.deepEqual(JSON.parse(s.files.get('parts/documents.json')).documents.map((d) => d.kind), ['salary-statement', 'work-attestation'])
})
