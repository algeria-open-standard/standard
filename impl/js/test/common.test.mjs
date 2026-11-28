// The shared layer is held to its own design rules (common/README.md): a form
// is defined once, a block is closed and named by one name everywhere, a list
// that may grow is a vocabulary and one the law closes is an enum, and the test
// vectors of each format are what its README prints.
import assert from 'node:assert/strict'
import { existsSync, readdirSync } from 'node:fs'
import path from 'node:path'
import { test } from 'node:test'

import { table, vectorsOf as vectorsFile } from '../src/check.mjs'
import { ajv, json, read, root, schemaFiles, validator, vectorsOf } from './support.mjs'

const block = (name) => validator(`urn:aos:common:0.1:${name}`)
const type = (name) => validator(`urn:aos:common:0.1:types#/$defs/${name}`)
// the schemas that follow the shared layer: the blocks, and every format in its current version (the parts 0.1 of .hr came before it)
const current = [...schemaFiles('common', 'schema'), ...schemaFiles('formats')].filter(([file]) => !file.includes('formats/hr/schema/0.1/'))

/** Every node of a schema, with the path that leads to it. */
function* nodes(node, at = '') {
  if (!node || typeof node !== 'object') return
  yield [at, node]
  for (const [k, v] of Object.entries(node)) yield* nodes(v, `${at}/${k}`)
}

test('a day, a decimal, a currency, a country and a language have one form, written once, in the types', () => {
  const FORMS = new Set(['^[A-Z]{3}$', '^[A-Z]{2}$', '^[a-z]{2}$'])
  const isForm = (pattern) => FORMS.has(pattern) || pattern.includes('[0-9]{4}-') || pattern.includes('\\.[0-9]{1,') || pattern.includes('{22,')
  const NAMES = ['date', 'month', 'dateTime', 'decimal', 'unsignedDecimal', 'percent', 'currency', 'country', 'language', 'rate', 'positive', 'money', 'closedPeriod']
  for (const [file, schema] of current) {
    if (schema.$id === 'urn:aos:common:0.1:types') continue
    for (const [at, node] of nodes(schema)) {
      if (typeof node.pattern === 'string') assert.ok(!isForm(node.pattern), `${file}${at}: ${node.pattern} is a form of the types, written again`)
    }
    // and none keeps a definition of its own under the name of one
    for (const name of Object.keys(schema.$defs ?? {})) assert.ok(!NAMES.includes(name) || schema.$id === 'urn:aos:common:0.1:period', `${file}: $defs/${name} belongs to the types`)
  }
  // the forms themselves
  assert.deepEqual(['2026-06-30', '2026-6-30', '2026-13-01'].map((v) => type('date')(v)), [true, false, false])
  assert.deepEqual(['125000.00', '-12.5', '0.1234567', '012.00', '1e3', 12].map((v) => type('decimal')(v)), [true, true, false, false, false, false])
  assert.deepEqual(['10.00', '-10.00'].map((v) => type('unsignedDecimal')(v)), [true, false])
  assert.deepEqual(['19', '0.5', '150', '999.9999', '1000', '19.00000', '-1', '19 %'].map((v) => type('percent')(v)), [true, true, true, true, false, false, false, false])
})

test('a sum that names its currency is a money; a block is closed, and a format puts its own fields beside it', () => {
  assert.equal(block('money')({ value: '1000000.00', currency: 'DZD' }), true)
  assert.equal(block('money')({ value: 1000000, currency: 'DZD' }), false)
  assert.equal(block('money')({ value: '1000000.00' }), false)
  for (const name of ['party', 'person', 'address', 'money', 'identifier', 'period', 'document', 'bank-account', 'contact', 'reference']) {
    const schema = json('common', 'schema', `${name}.schema.json`)
    assert.equal(schema.additionalProperties, false, `${name} is closed`)
  }
  // no format declares, beside a block, a field that the block already holds under another name
  const RENAMES = ['legalName', 'legalNameAr', 'registeredOffice', 'employerActivity', 'documentRef', 'identityCard']
  for (const [file, schema] of current) for (const [at, node] of nodes(schema)) for (const name of RENAMES) assert.ok(!(node.properties && name in node.properties), `${file}${at}: ${name} is a field of a block under another name`)
})

test('a party holds registration numbers; a consumer is a person, and an administration an issuing body', () => {
  const atlas = { name: 'SARL Atlas Conseil', country: 'DZ', identifiers: [{ scheme: 'dz:nif', value: '000016000000001' }] }
  assert.equal(block('party')(atlas), true)
  assert.equal(block('party')({ ...atlas, activity: 'Conseil en gestion', contact: { phone: '+213 21 00 00 00' } }), true, 'its activity in words and its contact are fields of the party')
  assert.equal(block('party')({ name: 'Amine Benali', country: 'DZ', identifiers: [] }), false, 'who holds no number is not a party')
  assert.equal(block('person')({ familyName: 'Benali', givenNames: 'Amine' }), true)
  const extract = { kind: 'rc-extract', title: 'Extrait du registre du commerce', path: 'files/rc.pdf' }
  assert.equal(block('document')({ ...extract, issuedBy: { name: 'Centre national du registre du commerce' }, number: '16/00-0000001B23' }), true, 'an administration issues a document without a number of its own')
  assert.equal(block('document')({ ...extract, issuedBy: { name: 'SARL Atlas Conseil', identifiers: atlas.identifiers } }), true)
  assert.equal(block('document')({ ...extract, reference: '16/00-0000001B23' }), false, 'the number a document bears is its number')
  assert.equal(block('contact')({}), false, 'a contact gives one way to reach at least')
  assert.equal(block('contact')({ phone: '+213 21 00 00 00', address: 'Alger' }), false, 'an address is not a contact')
})

test('an address in Algeria names its commune and its wilaya, and nothing else stands for them; abroad it gives its city', () => {
  const dz = { lines: ['12, rue des Oliviers'], commune: 'Bir Mourad Raïs', wilaya: '16', country: 'DZ' }
  assert.equal(block('address')(dz), true)
  assert.equal(block('address')({ ...dz, city: 'Alger' }), false)
  assert.equal(block('address')({ lines: ['12, rue des Oliviers'], country: 'DZ' }), false)
  assert.equal(block('address')({ lines: ['10 rue de la Paix'], city: 'Paris', postalCode: '75002', country: 'FR' }), true)
  assert.equal(block('address')({ lines: ['1 Main Street'], city: 'Austin', region: 'Texas', country: 'US' }), true)
  assert.equal(block('address')({ city: 'Paris', wilaya: '16', country: 'FR' }), false, 'a wilaya is Algerian')
})

test('a reference names a document held elsewhere by its number, its date, and when known its kind and its issuer', () => {
  const invoice = { kind: 'invoice', number: 'ATL-2026-0042', issuedOn: '2026-06-15', issuer: { identifiers: [{ scheme: 'dz:nif', value: '000016000000001' }] } }
  assert.equal(block('reference')(invoice), true)
  assert.equal(block('reference')({ number: 'ATL-2026-0042', issuedOn: '2026-06-15' }), true)
  assert.equal(block('reference')({ number: 'ATL-2026-0042', date: '2026-06-15' }), false)
  assert.equal(block('reference')({ ...invoice, issuer: { name: 'SARL Atlas Conseil' } }), false, 'the issuer is named by its numbers: nothing of it is copied')
  assert.equal(block('reference')({ ...invoice, path: 'files/invoice.pdf' }), false, 'a copy attached is the business of the format, beside the reference')
})

test('a scheme is in the namespace of a country, of an international body the registry lists, or of its writer', () => {
  const scheme = (s) => block('identifier')({ scheme: s, value: '1' })
  assert.deepEqual(['dz:nif', 'gs1:gtin', 'domain', 'x-atlas:client-code', 'GS1:gtin', 'a:b', 'nif', 'x-atlas'].map(scheme), [true, true, true, true, false, false, false, false])
  const { schemes, namespaces } = json('registry', 'identifier-schemes.json')
  assert.ok(namespaces.some((n) => n.namespace === 'gs1' && n.kind === 'international'))
  for (const s of schemes) assert.ok(scheme(s.scheme), s.scheme)
})

test('the core comes first: the common identifier is its identifier, and the common party is built on its issuer', () => {
  const core = json('spec', 'schema', 'segment.schema.json').$defs
  const identifier = json('common', 'schema', 'identifier.schema.json')
  const party = json('common', 'schema', 'party.schema.json')
  const types = json('common', 'schema', 'types.schema.json').$defs
  // a $ref of the blocks to a type, replaced by what the type says, without its description
  const plain = ({ description, ...rest }) => (rest.$ref ? plain(types[rest.$ref.split('/').pop()]) : rest)

  // the identifier: the same fields, the same pattern of scheme, the same bounds of value, and nothing beside
  assert.deepEqual(core.identifier.required, identifier.required)
  assert.equal(core.identifier.additionalProperties, false)
  assert.equal(identifier.additionalProperties, false)
  assert.deepEqual(Object.keys(core.identifier.properties).sort(), Object.keys(identifier.properties).sort())
  for (const field of Object.keys(identifier.properties)) assert.deepEqual(plain(core.identifier.properties[field]), plain(identifier.properties[field]), `identifier.${field}`)

  // the issuer: the three required fields of a party, written the same way, and no other
  assert.deepEqual(core.party.required, party.required)
  assert.deepEqual(Object.keys(core.party.properties).sort(), [...party.required].sort(), 'a header carries the required fields of a party, and no other')
  assert.equal(core.party.additionalProperties, false)
  assert.deepEqual(plain(core.party.properties.name), plain(party.properties.name))
  assert.deepEqual(plain(core.party.properties.country), plain(party.properties.country))
  const list = ({ items, description, ...rest }) => rest
  assert.deepEqual(list(core.party.properties.identifiers), list(party.properties.identifiers))
  assert.equal(core.party.properties.identifiers.items.$ref, '#/$defs/identifier')
  assert.equal(party.properties.identifiers.items.$ref, 'urn:aos:common:0.1:identifier')

  // so that what a header accepts, a part accepts, and the reverse: checked on values, not only on the text of the schemas
  const segment = json('spec', 'schema', 'segment.schema.json')
  if (!ajv.getSchema(segment.$id)) ajv.addSchema(segment)
  const header = (issuer) => validator(`${segment.$id}#/$defs/party`)(issuer)
  for (const issuer of [
    { name: 'SARL Atlas Conseil', country: 'DZ', identifiers: [{ scheme: 'dz:nif', value: '000016000000001' }] },
    { name: 'شركة الأطلس للاستشارة', country: 'DZ', identifiers: [{ scheme: 'domain', value: 'atlas.example' }] },
    { name: 'Atlas', country: 'DZ', identifiers: [{ scheme: 'x-atlas:client-code', value: '42' }] },
    { name: 'Atlas', country: 'DZ', identifiers: [{ scheme: 'dz:a:b', value: '1' }] },
    { name: 'Atlas', country: 'dz', identifiers: [{ scheme: 'dz:nif', value: '1' }] },
    { name: 'Atlas', country: 'DZ', identifiers: [] },
    { name: '', country: 'DZ', identifiers: [{ scheme: 'dz:nif', value: '1' }] },
  ]) assert.equal(header(issuer), block('party')(issuer), JSON.stringify(issuer))
})

// ---- code lists ---------------------------------------------------------------------------------

const VOCABULARIES = [
  ['common', 'vocab', 'reference-kinds.json'],
  ['formats', 'hr', 'vocab', 'pay-elements.json'],
  ['formats', 'hr', 'vocab', 'document-kinds.json'],
  ['formats', 'firm', 'vocab', 'roles.json'],
  ['formats', 'firm', 'vocab', 'document-kinds.json'],
  ['formats', 'books', 'vocab', 'auxiliary-kinds.json'],
  ['formats', 'books', 'vocab', 'journal-kinds.json'],
  ['formats', 'invoice', 'vocab', 'kinds.json'],
  ['formats', 'invoice', 'vocab', 'document-kinds.json'],
  ['formats', 'invoice', 'vocab', 'payment-methods.json'],
  ['formats', 'invoice', 'vocab', 'charge-kinds.json'],
]

test('every vocabulary of codes has one shape: codes, each with its label by language', () => {
  for (const p of VOCABULARIES) {
    const v = json(...p)
    assert.ok(typeof v.about === 'string' && typeof v.version === 'string' && Array.isArray(v.codes), p.join('/'))
    const seen = new Set()
    for (const c of v.codes) {
      assert.ok(type('code')(c.code), `${p.join('/')}: ${c.code}`)
      assert.ok(!c.code.startsWith('x-'), `${p.join('/')}: x-… is for a writer's own codes`)
      assert.ok(c.label?.en && c.label?.ar, `${p.join('/')}: ${c.code} has a label in English and in Arabic`)
      assert.ok(!seen.has(c.code), `${p.join('/')}: ${c.code} twice`)
      seen.add(c.code)
    }
  }
  // and no vocabulary of the formats is left out of this list
  for (const format of readdirSync(path.join(root, 'formats')).filter((f) => existsSync(path.join(root, 'formats', f, 'vocab')))) {
    for (const f of readdirSync(path.join(root, 'formats', format, 'vocab'))) {
      const listed = VOCABULARIES.some((p) => p.join('/') === `formats/${format}/vocab/${f}`)
      assert.ok(listed || ['scf-accounts.json', 'vat-rates.json'].includes(f), `formats/${format}/vocab/${f} is a vocabulary this test does not know`)
    }
  }
})

const at = (schema, pointer) => pointer.split('/').filter(Boolean).reduce((node, key) => node?.[key], schema)
const CODE = 'urn:aos:common:0.1:types#/$defs/code'

test('a list that may grow is a vocabulary, and its field takes any code; a list the law closes is an enum, equal to its vocabulary', () => {
  // growable: the field refers to the code of the types, and holds no list of its own
  const GROWABLE = [
    ['common/schema/reference.schema.json', '/properties/kind'],
    ['common/schema/document.schema.json', '/properties/kind'],
    ['formats/firm/schema/representatives.schema.json', '/properties/representatives/items/properties/role'],
    ['formats/books/schema/header.schema.json', '/properties/journals/items/properties/kind'],
    ['formats/books/schema/accounts.schema.json', '/properties/auxiliary/items/properties/kind'],
    ['formats/invoice/schema/document.schema.json', '/$defs/payment/properties/method'],
    ['formats/invoice/schema/document.schema.json', '/$defs/charge/properties/kind'],
    ['formats/hr/schema/0.2/payroll.schema.json', '/properties/payslips/items/properties/lines/items/properties/code'],
  ]
  for (const [file, pointer] of GROWABLE) {
    const node = at(json(file), pointer)
    assert.equal(node?.$ref, CODE, `${file}${pointer}`)
    assert.equal(node.enum, undefined, `${file}${pointer} holds no list of its own`)
  }
  // closed: the enum of the schema is the vocabulary, code for code
  const CLOSED = [['formats/invoice/schema/document.schema.json', '/properties/kind', 'formats/invoice/vocab/kinds.json']]
  for (const [file, pointer, vocab] of CLOSED) assert.deepEqual([...at(json(file), pointer).enum].sort(), json(vocab).codes.map((c) => c.code).sort(), `${file}${pointer}`)
  // no schema that follows the layer narrows the kind of a common document or reference to a list of its own
  for (const [file, schema] of current) {
    for (const [where, node] of nodes(schema)) {
      const refs = (node.allOf ?? []).some((x) => ['urn:aos:common:0.1:document', 'urn:aos:common:0.1:reference'].includes(x.$ref))
      if (refs) assert.ok(!(node.allOf ?? []).some((x) => x.properties?.kind?.enum), `${file}${where}: the kinds are a vocabulary`)
    }
  }
})

// ---- the test vectors ---------------------------------------------------------------------------

test('the table of verdicts of each format is the one its vectors give, and the vectors say what they are', () => {
  for (const format of ['hr', 'firm', 'books', 'invoice']) {
    const { file, vectors } = vectorsOf(format)
    assert.equal(file.format, format)
    assert.ok(file.about && file.how && file.trust === 'trust.json')
    const readme = read('formats', format, 'README.md').toString('utf8')
    assert.ok(readme.includes(table(vectors)), `formats/${format}/README.md does not hold the table of its vectors: run the build of the examples`)
    assert.ok(readme.includes('(examples/vectors.json)'), `formats/${format}/README.md points at its vectors`)
    for (const v of vectors) {
      const e = v.expect
      assert.ok(typeof e.valid === 'boolean' && ['all', 'some', 'none'].includes(e.sealed) && ['intact', 'unproven', 'broken'].includes(e.integrity), v.file)
      assert.equal(e.segments.length > 0 && e.segments.every((s, i) => s.sequence === i + 1 && ['sealed', 'unsealed', 'invalid'].includes(s.sealing)), true, v.file)
      for (const f of e.findings) assert.ok(f.code && ['error', 'warning'].includes(f.level), `${v.file}: ${JSON.stringify(f)}`)
      // a file is valid exactly when no finding is an error
      assert.equal(e.valid, !e.findings.some((f) => f.level === 'error'), v.file)
    }
  }
  // the shape a builder writes is the shape a reader reads
  const sample = vectorsFile({ format: 'x', about: 'a', expect: {} })
  assert.deepEqual(Object.keys(sample), ['about', 'format', 'trust', 'how', 'vectors'])
})

test('the map names every block of the shared layer and every format of the registry', () => {
  const map = read('MAP.md').toString('utf8')
  for (const f of readdirSync(path.join(root, 'common', 'schema'))) assert.ok(map.includes(`\`${f.replace('.schema.json', '')}\``), `MAP.md does not name the block ${f}`)
  for (const format of json('registry', 'formats.json').formats) assert.ok(map.includes(`\`${format.extension}\``), `MAP.md does not name ${format.extension}`)
})
