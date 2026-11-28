// The examples of .firm are test vectors: any implementation must reach the
// same verdicts (formats/firm/examples/vectors.json). This test holds the
// reference to them, the parts to their schemas, which are built on the common
// building blocks, and the common vocabulary to its texts.
import assert from 'node:assert/strict'
import { test } from 'node:test'

import { append, open, sealLast, verify } from '../src/container.mjs'
import { checkFirm, FIRM, sameCompany } from '../src/firm.mjs'
import { keyId, publicJwk } from '../src/seal.mjs'
import { fits, holdToVectors, json, partValidator, read, validator, vectorsOf } from './support.mjs'

const { dir: examples } = vectorsOf('firm')
const vectors = holdToVectors(test, 'firm', '.firm')
const part = (name, file) => JSON.parse(open(read(examples, name)).segments[0].files.get(file))

test('the unsealed card, sealed afterwards with the key of Atlas Conseil, is the sealed card to the byte', () => {
  const key = JSON.parse(read('formats', 'hr', 'examples', 'keys', 'atlas-conseil.test-key.json'))
  assert.ok(sealLast(read(examples, 'atlas-conseil-2026-unsealed.firm'), [{ jwk: key, kind: 'seal', role: 'issuer' }]).equals(read(examples, 'atlas-conseil-2026.firm')))
})

test('every part of every example fits its schema, and the schemas are built on the common blocks', () => {
  for (const { file: name } of vectors) {
    for (const s of open(read(examples, name)).segments) {
      const header = JSON.parse(s.files.get('segment.json'))
      assert.equal(header.format.id, 'firm')
      assert.equal(header.format.profile, 'company-card')
      // the issuer of a segment of the core is a common party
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

test('the company of a card is a common party: the same object names it in every other format', () => {
  const identity = part('atlas-conseil-2026.firm', 'parts/identity.json')
  fits(validator('urn:aos:common:0.1:party'), identity.company, 'the company of the card')
  // what only a card says of a company sits beside the party, not inside it
  assert.deepEqual(Object.keys(identity).sort(), ['asOf', 'capital', 'company', 'incorporatedOn', 'status', 'type', 'version'])
  assert.equal(validator('urn:aos:common:0.1:party')({ ...identity.company, capital: identity.capital }), false, 'a party is closed: the capital is not one of its fields')
})

test('the schemas refuse what they must', () => {
  const identity = part('atlas-conseil-2026.firm', 'parts/identity.json')
  const v = partValidator('firm.identity', '0.1')
  const edited = (edit) => {
    const copy = structuredClone(identity)
    edit(copy)
    return v(copy)
  }
  assert.equal(edited((c) => delete c.company.address.wilaya), false, 'an address in Algeria names its wilaya')
  assert.equal(edited((c) => (c.company.address.wilaya = '70')), false, 'there are 69 wilayas')
  assert.equal(edited((c) => delete c.company.address), false, 'a card gives the registered office')
  assert.equal(edited((c) => (c.status = 'ceased')), false, 'a ceased company says when it ceased')
  assert.equal(edited((c) => (c.capital = { value: 1000000, currency: 'DZD' })), false, 'a sum of money is a decimal string')
  assert.equal(edited((c) => (c.company.identifiers = [])), false, 'a company has a number')
  assert.equal(edited((c) => (c.company.legalName = c.company.name)), false, 'the registered name is the name of the party, under no other name')
  const bank = part('atlas-conseil-2026.firm', 'parts/bank.json')
  const b = partValidator('firm.bank', '0.1')
  const badRib = structuredClone(bank)
  badRib.accounts[0].account.rib = '9990001600012345678'
  assert.equal(b(badRib), false, 'a RIB has 20 digits')
  const noNumber = structuredClone(bank)
  delete noNumber.accounts[0].account.rib
  assert.equal(b(noNumber), false, 'an account gives a RIB or an IBAN')
  const flatSpan = structuredClone(bank)
  flatSpan.accounts[0].from = flatSpan.accounts[0].period.from
  assert.equal(b(flatSpan), false, 'a span of days is a common period, not a loose from')
})

test('a role or a kind of document the vocabulary does not hold is said, not refused; one written x-… is the writer\'s own', () => {
  const key = JSON.parse(read('formats', 'hr', 'examples', 'keys', 'atlas-conseil.test-key.json'))
  const first = open(read(examples, 'atlas-conseil-2026.firm')).segments[0]
  const representatives = JSON.parse(first.files.get('parts/representatives.json'))
  representatives.representatives[0].role = 'liquidator'
  representatives.representatives[1].role = 'x-atlas-delegate'
  fits(partValidator('firm.representatives', '0.1'), representatives, 'a code is free in form')
  const identity = first.files.get('parts/identity.json')
  const card = append(null, {
    format: FIRM,
    issuer: JSON.parse(first.files.get('segment.json')).issuer,
    producer: { name: 'test', version: '1' },
    createdAt: '2027-01-10T08:30:00Z',
    id: 'urn:uuid:00000000-0000-4000-8000-000000000003',
    keys: [{ jwk: key, kind: 'seal', role: 'issuer' }],
    parts: [
      { path: 'parts/identity.json', type: 'firm.identity', mediaType: 'application/json', data: identity },
      { path: 'parts/representatives.json', type: 'firm.representatives', mediaType: 'application/json', data: Buffer.from(JSON.stringify(representatives)) },
    ],
  })
  const found = checkFirm(card)
  assert.deepEqual(found.map((f) => [f.code, f.level]), [['code-unknown', 'warning']])
  assert.match(found[0].message, /liquidator/)
})

test('bank details that differ from the card the reader already holds are said, even in a file of one segment', () => {
  const key = JSON.parse(read('formats', 'hr', 'examples', 'keys', 'atlas-conseil.test-key.json'))
  const atlas = { name: 'SARL Atlas Conseil', country: 'DZ', identifiers: [{ scheme: 'dz:nif', value: '000016000000001' }, { scheme: 'dz:rc', value: '16/00-0000001B23' }] }
  const later = open(read(examples, 'atlas-conseil-2027-bank-changed.firm')).segments[1]
  const card = append(null, {
    format: FIRM,
    issuer: atlas,
    producer: { name: 'test', version: '1' },
    createdAt: '2027-01-10T08:30:00Z',
    id: 'urn:uuid:00000000-0000-4000-8000-000000000001',
    keys: [{ jwk: key, kind: 'seal', role: 'issuer' }],
    parts: ['parts/identity.json', 'parts/bank.json'].map((p) => ({ path: p, type: JSON.parse(later.files.get(p)).type, mediaType: 'application/json', data: later.files.get(p) })),
  })
  const report = verify(card, { trust: { keys: [{ kid: keyId(key), jwk: publicJwk(key), holder: atlas, source: 'direct', validFrom: '2026-01-01T00:00:00Z' }] } })
  assert.deepEqual(checkFirm(card, { report }).map((f) => f.code), [], 'alone, the card says nothing of a change')
  const told = checkFirm(card, { report, earlier: read(examples, 'atlas-conseil-2026.firm') })
  assert.deepEqual(told.map((f) => f.code), ['firm-bank-changed'])
  assert.match(told[0].message, /the earlier card/)
  // the subject of an earlier file is the company of its first segment
  const other = checkFirm(card, { report, earlier: read(examples, 'atlas-conseil-2027-another-company.firm') })
  assert.ok(!other.some((f) => f.code === 'firm-subject'), 'the earlier file begins with Atlas Conseil: the subject is the same')
})

test('a NIS that does not have the form the decree gives is refused', () => {
  const key = JSON.parse(read('formats', 'hr', 'examples', 'keys', 'atlas-conseil.test-key.json'))
  const identity = part('atlas-conseil-2026.firm', 'parts/identity.json')
  identity.company.identifiers = identity.company.identifiers.map((i) => (i.scheme === 'dz:nis' ? { ...i, value: '1234' } : i))
  const card = append(null, {
    format: FIRM,
    issuer: { name: 'SARL Atlas Conseil', country: 'DZ', identifiers: identity.company.identifiers },
    producer: { name: 'test', version: '1' },
    createdAt: '2027-01-10T08:30:00Z',
    id: 'urn:uuid:00000000-0000-4000-8000-000000000002',
    keys: [{ jwk: key, kind: 'seal', role: 'issuer' }],
    parts: [{ path: 'parts/identity.json', type: 'firm.identity', mediaType: 'application/json', data: Buffer.from(JSON.stringify(identity)) }],
  })
  assert.deepEqual(checkFirm(card).map((f) => f.code), ['identifier-form'])
})

test('two lists of numbers name the same company when they share one and contradict none', () => {
  const nif = (v) => ({ scheme: 'dz:nif', value: v })
  const rc = (v) => ({ scheme: 'dz:rc', value: v })
  assert.equal(sameCompany([nif('1'), rc('A')], [nif(' 1 ')]), true)
  assert.equal(sameCompany([nif('1'), rc('A')], [nif('1'), rc('B')]), false)
  assert.equal(sameCompany([nif('1')], [rc('A')]), false)
})

test('the wilayas: 69, numbered 01 to 69 in order, each named in both languages after a text', () => {
  const { wilayas } = json('common', 'vocab', 'wilayas.json')
  assert.equal(wilayas.length, 69)
  wilayas.forEach((w, i) => {
    assert.equal(w.code, String(i + 1).padStart(2, '0'))
    assert.ok(w.name.fr && w.name.ar && w.text, w.code)
  })
  assert.deepEqual([wilayas[15].name.fr, wilayas[48].name.fr, wilayas[68].name.fr], ['Alger', 'Timimoun', 'El Abiodh Sidi Cheikh'])
})

test('a scheme that states a form cites the text it was read in', () => {
  const { schemes, namespaces } = json('registry', 'identifier-schemes.json')
  for (const s of schemes) {
    assert.ok(s.label.en && s.label.ar, s.scheme)
    if (s.form === null) continue
    assert.ok(s.form.pattern && s.form.basis && s.form.description.en && s.form.description.ar, s.scheme)
    new RegExp(s.form.pattern)
  }
  const forms = Object.fromEntries(schemes.map((s) => [s.scheme, s.form?.pattern ?? null]))
  assert.equal(forms['dz:nis'], '^[0-9]{15}([0-9]{3})?$')
  assert.equal(forms['dz:rib'], '^[0-9]{20}$')
  assert.equal(forms['dz:nif'], null)
  // every scheme is in a namespace the registry lists, or is the domain
  const known = new Set(namespaces.map((n) => n.namespace))
  for (const s of schemes) assert.ok(s.scheme === 'domain' || known.has(s.scheme.split(':')[0]), s.scheme)
})
