// The examples of .invoice are test vectors: any implementation must reach the
// same verdicts (formats/invoice/examples/vectors.json). This test holds the
// reference to them, the parts to their schemas, built on the common building
// blocks, the arithmetic to its rounding rule, and each check of the format to
// the article it applies.
import assert from 'node:assert/strict'
import { readdirSync } from 'node:fs'
import path from 'node:path'
import { test } from 'node:test'

import { append, open, sealLast } from '../src/container.mjs'
import { sameCompany } from '../src/firm.mjs'
import { checkInvoice, INVOICE, knownRate, lineAmount, parse, referenceOf, round, show, taxOn } from '../src/invoice.mjs'
import { fits, holdToVectors, json, partValidator, read, root, validator, vectorsOf } from './support.mjs'

const { dir: examples, trust } = vectorsOf('invoice')
const vectors = holdToVectors(test, 'invoice', '.invoice')
const atlasKey = json('formats', 'hr', 'examples', 'keys', 'atlas-conseil.test-key.json')
const documentOf = (name) => JSON.parse(open(read(examples, name)).segments[0].files.get('parts/document.json'))

/** A sealed .invoice of one segment holding `doc`, issued by Atlas Conseil unless said otherwise. */
const atlas = { name: 'SARL Atlas Conseil', country: 'DZ', identifiers: [{ scheme: 'dz:nif', value: '000016000000001' }, { scheme: 'dz:rc', value: '16/00-0000001B23' }] }
let n = 0
function file(doc, { issuer = atlas, onto = null, parts = null } = {}) {
  n += 1
  return append(onto, {
    format: INVOICE,
    issuer,
    producer: { name: 'test', version: '1' },
    createdAt: '2026-06-20T10:00:00Z',
    id: `urn:uuid:00000000-0000-4000-8000-${String(n).padStart(12, '0')}`,
    keys: [{ jwk: atlasKey, kind: 'seal', role: 'issuer' }],
    trust,
    parts: parts ?? [{ path: 'parts/document.json', type: 'invoice.document', mediaType: 'application/json', data: Buffer.from(JSON.stringify(doc)) }],
  })
}
const check = (doc, options) => checkInvoice(file(doc), options)
const edited = (edit) => {
  const doc = documentOf('ATL-2026-0042.invoice')
  edit(doc)
  return doc
}

test('the missing mentions name their article', () => {
  const [nif] = checkInvoice(read(examples, 'ATL-2026-0044-buyer-nif-missing.invoice'))
  assert.deepEqual([nif.mention, nif.basis], ['buyer.nif', 'loi n° 04-02, art. 34'])
  assert.match(nif.message, /NIF\) of the buyer is missing \(loi n° 04-02, art. 34\)/)
})

test('the unsealed invoice, sealed afterwards with the key of Atlas Conseil, is the sealed invoice to the byte', () => {
  assert.ok(sealLast(read(examples, 'ATL-2026-0042-unsealed.invoice'), [{ jwk: atlasKey, kind: 'seal', role: 'issuer' }]).equals(read(examples, 'ATL-2026-0042.invoice')))
})

test('every part of every example fits its schema, and the schemas are built on the common blocks', () => {
  for (const { file: name } of vectors) {
    for (const s of open(read(examples, name)).segments) {
      const header = JSON.parse(s.files.get('segment.json'))
      assert.deepEqual([header.format.id, header.format.profile], ['invoice', 'trade-document'])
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

test('the schemas refuse what they must', () => {
  const v = partValidator('invoice.document', '0.1')
  const without = (edit) => v(edited(edit))
  assert.equal(without((d) => (d.totals.includingTax = 119000)), false, 'an amount is a decimal string')
  assert.equal(without((d) => (d.lines = [])), false, 'a document has a line')
  assert.equal(without((d) => (d.kind = 'transfer-note')), false, 'the transfer note is not a kind of 0.1')
  assert.equal(without((d) => delete d.seller.party.identifiers), false, 'a seller is a party, with its numbers')
  assert.equal(without((d) => (d.seller.party.address.wilaya = '70')), false, 'there are 69 wilayas')
  assert.equal(without((d) => (d.buyer = { kind: 'consumer', party: d.buyer.party })), false, 'a consumer is a person')
  assert.equal(without((d) => (d.totals.inWords = { fr: 'Cent dix-neuf mille dinars' })), false, 'the total in words is a text, with its Arabic form beside it')
  assert.equal(without((d) => (d.seller.activity = d.seller.party.activity)), false, 'the activity is that of the party, under no other place')
  assert.equal(without((d) => (d.seller.contact = d.seller.party.contact)), false, 'the contact is that of the party')
  assert.equal(without((d) => (d.period = '2026-06')), false, 'the month a summary invoice sums up is named month')
  assert.equal(without((d) => (d.credits = { number: 'ATL-2026-0038', date: '2026-05-29' })), false, 'a document named is a common reference')
  assert.equal(without((d) => (d.lines[0].vatRate = '19 %')), false, 'a rate is the common per cent')
  assert.equal(without((d) => (d.taxes[0] = { kind: 'other', rate: '2', base: '1.00', amount: '0.02' })), false, 'another tax says its nature')
})

test('the rounding rule: each line, then each tax, to the cent, half away from zero', () => {
  assert.equal(show(round(parse('0.005'))), '0.01')
  assert.equal(show(round(parse('-0.005'))), '-0.01')
  assert.equal(show(round(parse('0.0049'))), '0.00')
  assert.equal(show(lineAmount({ quantity: '3', unitPrice: '0.335' })), '1.01', '3 × 0.335 = 1.005')
  assert.equal(show(lineAmount({ quantity: '1.5', unitPrice: '1999.99', allowances: [{ amount: '100.00' }] })), '2899.99', '2999.985 less 100.00')
  assert.equal(show(taxOn(parse('325200.00'), '19')), '61788.00')
  assert.equal(show(taxOn(parse('10.50'), '9')), '0.95', '0.945')
  // no floating point: an amount a float cannot hold is exact here
  assert.equal(show(parse('0.1') + parse('0.2')), '0.30')
})

test('a line, a tax or a total that does not add up is said, with what it should be', () => {
  const line = check(edited((d) => (d.lines[0].amount = '80000.01')))
  assert.ok(line.some((f) => f.code === 'invoice-arithmetic' && /line 1: 2 × 40000.00 is 80000.00, not 80000.01/.test(f.message)))
  const tax = check(edited((d) => (d.taxes[0].amount = '19000.01')))
  assert.ok(tax.some((f) => /VAT at 19% on 100000.00 is 19000.00, not 19000.01/.test(f.message)))
  const missing = check(edited((d) => (d.taxes = [])))
  assert.ok(missing.some((f) => f.code === 'invoice-mention-missing' && f.mention === 'taxes'))
  const cents = check(edited((d) => (d.lines[0].amount = '80000.001')))
  assert.ok(cents.some((f) => /more decimals than its currency \(DZD\) has/.test(f.message)))
  const notNumber = check(edited((d) => (d.lines[0].quantity = 'two')))
  assert.deepEqual(notNumber.map((f) => f.code), ['invoice-arithmetic'])
})

test('every mention of the seller and the buyer is asked, the fax as a warning', () => {
  const found = check(
    edited((d) => {
      delete d.seller.party.contact
      delete d.seller.party.activity
      delete d.seller.party.legalForm
      d.seller.party.identifiers = d.seller.party.identifiers.filter((i) => i.scheme === 'dz:nif')
      delete d.buyer.party.address
      delete d.payment
      delete d.totals.inWords
      delete d.totals.inWordsAr
    }),
  )
  const asked = found.filter((f) => f.code === 'invoice-mention-missing').map((f) => f.mention).sort()
  assert.deepEqual(asked, ['buyer.address', 'payment.dueOn', 'payment.method', 'seller.activity', 'seller.legalForm', 'seller.nis', 'seller.phone', 'seller.rc', 'totals.inWords'])
  assert.deepEqual(found.filter((f) => f.code === 'invoice-mention-fax').map((f) => [f.level, f.mention]), [['warning', 'seller.fax']])
  // a consumer gives only names and address
  assert.deepEqual(checkInvoice(read(examples, 'NUM-2026-0310-consumer.invoice')), [])
  const noAddress = documentOf('NUM-2026-0310-consumer.invoice')
  delete noAddress.buyer.address
  assert.deepEqual(check(noAddress).filter((f) => f.code !== 'invoice-not-self-issued').map((f) => f.mention), ['buyer.address'])
})

test('a NIS that does not have the form the decree gives is refused', () => {
  const found = check(edited((d) => (d.buyer.party.identifiers = d.buyer.party.identifiers.map((i) => (i.scheme === 'dz:nis' ? { ...i, value: '1234' } : i)))))
  assert.deepEqual(found.map((f) => f.code), ['identifier-form'])
})

test('VAT where it may not be: a buyer exempt from it, a seller under the impôt forfaitaire unique', () => {
  assert.ok(check(edited((d) => (d.buyer.vatExempt = true))).some((f) => f.code === 'invoice-vat-not-allowed'))
  assert.ok(check(edited((d) => (d.seller.taxRegime = 'ifu'))).some((f) => f.code === 'invoice-vat-not-allowed' && /art. 64/.test(f.message)))
})

test('the rates of VAT are a dated vocabulary: an unknown rate is said, not refused', () => {
  assert.equal(knownRate('19', '2026-06-15'), true)
  assert.equal(knownRate('9.00', '2026-06-15'), true)
  assert.equal(knownRate('7', '2026-06-15'), false)
  const doc = edited((d) => {
    d.lines.forEach((l) => (l.vatRate = '7'))
    d.taxes = [{ kind: 'vat', rate: '7', base: '100000.00', amount: '7000.00' }]
    d.totals.tax = '7000.00'
    d.totals.includingTax = '107000.00'
  })
  assert.deepEqual(check(doc).map((f) => [f.level, f.code]), [['warning', 'invoice-vat-rate-unknown']])
})

test('each kind says what the decree asks of it', () => {
  const credit = documentOf('ATL-2026-0051-credit-note.invoice')
  delete credit.credits
  assert.deepEqual(check(credit).map((f) => f.code), ['invoice-credit-note'])
  const summary = edited((d) => (d.kind = 'summary-invoice'))
  assert.deepEqual(check(summary).map((f) => f.code), ['invoice-summary'])
  summary.month = '2026-06'
  summary.deliveryNotes = [{ kind: 'delivery-note', number: 'BL-2026-0101', issuedOn: '2026-06-03' }]
  fits(partValidator('invoice.document', '0.1'), summary, 'a summary invoice')
  assert.deepEqual(check(summary), [])
  const note = edited((d) => (d.kind = 'delivery-note'))
  assert.deepEqual(check(note).map((f) => f.code), ['invoice-delivery-note', 'invoice-delivery-note'])
  note.authorisation = { number: 'DCP-16-2026-031', date: '2026-01-10' }
  note.carrier = { person: { familyName: 'Ait Ahmed', givenNames: 'Samir' } }
  assert.deepEqual(check(note).map((f) => f.code), ['invoice-delivery-note'], 'the carrier is named with the number of an identity card')
  note.carrier.person.identifiers = [{ scheme: 'dz:cni', value: '000000017' }]
  fits(partValidator('invoice.document', '0.1'), note, 'a delivery note')
  assert.deepEqual(check(note), [])
})

test('one document per file; only the seller cancels it, once, by its own number', () => {
  const first = read(examples, 'ATL-2026-0042.invoice')
  const second = file(documentOf('ATL-2026-0042.invoice'), { onto: first })
  assert.deepEqual(checkInvoice(second).map((f) => f.code), ['invoice-one-document'])
  const cancel = (number, issuer = atlas) => ({ type: 'invoice.cancellation', version: '0.1', document: { number, issuedOn: '2026-06-15' }, cancelledOn: '2026-06-16' })
  const part = (value) => [{ path: 'parts/cancellation.json', type: 'invoice.cancellation', mediaType: 'application/json', data: Buffer.from(JSON.stringify(value)) }]
  assert.deepEqual(checkInvoice(file(null, { onto: first, parts: part(cancel('ATL-2026-0042')) })).map((f) => f.code), ['invoice-cancelled'])
  assert.deepEqual(checkInvoice(file(null, { onto: first, parts: part(cancel('ATL-2026-0099')) })).map((f) => f.code).sort(), ['invoice-cancellation', 'invoice-cancelled'])
  const numidia = { name: 'EURL Numidia Tech', country: 'DZ', identifiers: [{ scheme: 'dz:nif', value: '000031000000002' }] }
  assert.ok(checkInvoice(file(null, { onto: first, issuer: numidia, parts: part(cancel('ATL-2026-0042')) })).some((f) => f.code === 'invoice-cancellation' && /only the seller/.test(f.message)))
  const twice = file(null, { onto: read(examples, 'ATL-2026-0043-cancelled.invoice'), parts: part({ ...cancel('ATL-2026-0043'), document: { number: 'ATL-2026-0043', issuedOn: '2026-06-16' } }) })
  assert.ok(checkInvoice(twice).some((f) => f.code === 'invoice-cancellation' && /already cancelled in segment 2/.test(f.message)))
})

test('paid in cash above 1,000,000 DA: the buyer is told it cannot deduct the VAT', () => {
  const doc = edited((d) => {
    d.payment.method = 'cash'
    d.lines[0].quantity = '25'
    d.lines[0].amount = '1000000.00'
    d.taxes[0] = { kind: 'vat', rate: '19', base: '1020000.00', amount: '193800.00' }
    d.totals = { ...d.totals, excludingTax: '1020000.00', tax: '193800.00', includingTax: '1213800.00' }
  })
  assert.deepEqual(check(doc).map((f) => f.code), ['invoice-cash-deduction'])
})

test('the account to pay is compared with the sealed company card of the seller', () => {
  const invoice = read(examples, 'ATL-2026-0042.invoice')
  assert.deepEqual(checkInvoice(invoice, { firm: read('formats', 'firm', 'examples', 'atlas-conseil-2026.firm') }), [])
  const changed = checkInvoice(invoice, { firm: read('formats', 'firm', 'examples', 'atlas-conseil-2027-bank-changed.firm') })
  assert.deepEqual(changed.map((f) => f.code), ['invoice-account-not-in-card'])
  assert.match(changed[0].message, /by a channel other than this file/)
  const other = checkInvoice(read(examples, 'NUM-2026-0187-two-rates.invoice'), { firm: read('formats', 'firm', 'examples', 'atlas-conseil-2026.firm') })
  assert.match(other[0].message, /not that of the seller/)
})

test('a document written by someone other than its seller is shown as such', () => {
  const numidia = { name: 'EURL Numidia Tech', country: 'DZ', identifiers: [{ scheme: 'dz:nif', value: '000031000000002' }] }
  assert.deepEqual(checkInvoice(file(documentOf('ATL-2026-0042.invoice'), { issuer: numidia })).map((f) => [f.level, f.code]), [['warning', 'invoice-not-self-issued']])
})

test('how another format names the invoice: its kind, number, date and its seller\'s numbers', () => {
  const ref = referenceOf(read(examples, 'ATL-2026-0042.invoice'))
  assert.deepEqual([ref.kind, ref.number, ref.issuedOn], ['invoice', 'ATL-2026-0042', '2026-06-15'])
  fits(validator('urn:aos:common:0.1:reference'), ref, 'the reference of the invoice')
  assert.ok(sameCompany(ref.issuer.identifiers, atlas.identifiers))
})

test('a method of payment or a kind of charge the vocabulary does not hold is said, not refused', () => {
  const found = check(
    edited((d) => {
      d.payment.method = 'barter'
      d.charges = [{ kind: 'x-atlas-handling', label: 'Manutention', amount: '0.00', vatRate: null }]
    }),
  )
  assert.deepEqual(found.map((f) => [f.code, f.level]), [['code-unknown', 'warning']])
  assert.match(found[0].message, /barter/)
})

test('the kinds of an invoice are a closed list, and each names the same document in a reference', () => {
  const kinds = json('formats', 'invoice', 'vocab', 'kinds.json').codes.map((c) => c.code)
  const references = new Set(json('common', 'vocab', 'reference-kinds.json').codes.map((c) => c.code))
  for (const kind of kinds) assert.ok(references.has(kind), kind)
})

test('the books of the examples record ATL-2026-0042 as this file says it', () => {
  const ref = referenceOf(read(examples, 'ATL-2026-0042.invoice'))
  const doc = documentOf('ATL-2026-0042.invoice')
  let seen = 0
  for (const name of readdirSync(path.join(root, 'formats', 'books', 'examples')).filter((f) => f.endsWith('.books'))) {
    // the first time a file records the sale; a later segment that rewrites it is one of the forgeries of .books
    let recorded = false
    for (const s of open(read('formats', 'books', 'examples', name)).segments) {
      for (const [p, data] of s.files) {
        if (!p.startsWith('parts/')) continue
        const value = JSON.parse(data.toString('utf8'))
        for (const e of value.entries ?? []) {
          if (e.reference?.kind !== 'invoice' || e.reference.number !== ref.number) continue
          seen += 1
          assert.equal(e.reference.issuedOn, ref.issuedOn, `${name}: the date of ${ref.number}`)
          assert.ok(sameCompany(e.reference.issuer.identifiers, ref.issuer.identifiers), `${name}: the seller of ${ref.number}`)
          // the receivable recorded is the total including taxes of the invoice
          const debit = e.lines.filter((l) => l.debit).map((l) => parse(l.debit))
          if (e.journal === 'VE' && !recorded) assert.ok(debit.includes(parse(doc.totals.includingTax)), `${name}: ${ref.number} is recorded for ${doc.totals.includingTax}`)
          if (e.journal === 'VE') recorded = true
        }
      }
    }
  }
  assert.ok(seen > 0, 'no .books example names ATL-2026-0042')
})
