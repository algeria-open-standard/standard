// Builds the example files of the format .invoice, the same bytes every time.
//
//   node formats/invoice/examples/build.mjs
//
// The story: SARL Atlas Conseil invoices its services to EURL Numidia Tech;
// invoice ATL-2026-0042 of 15 June 2026 is the one the examples of .books
// record in Atlas Conseil's books, named by its number and its seller's NIF.
// Numidia Tech sells goods at two rates of VAT to Atlas Conseil, and a laptop
// to a consumer. Atlas Conseil issues a credit note, and cancels an invoice
// made out to the wrong customer. The last two files show what a reader
// refuses: a buyer without its NIF, totals that do not add up.
//
// Everything here is invented: the companies, the people, the numbers, the
// goods, the prices. The line said to bear the reduced rate bears it only for
// the example: the goods and services of that rate were not read (CTCA, art.
// 23). The banks have the invented code 999.
//
// The keys are the TEST KEYS of the examples of .hr, published on purpose. They
// protect nothing and must never be used for anything real.
import { readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { v, writeVectors } from '../../../impl/js/src/check.mjs'
import { append, sealLast } from '../../../impl/js/src/container.mjs'
import { INVOICE } from '../../../impl/js/src/invoice.mjs'
import { keyId, publicJwk } from '../../../impl/js/src/seal.mjs'

const here = path.dirname(fileURLToPath(import.meta.url))
const json = (value) => Buffer.from(JSON.stringify(value, null, 2) + '\n', 'utf8')
const part = (file, value) => ({ path: `parts/${file}`, type: value.type, mediaType: 'application/json', data: json(value) })
const testKey = (name) => JSON.parse(readFileSync(path.join(here, '..', '..', 'hr', 'examples', 'keys', `${name}.test-key.json`), 'utf8'))

// the issuers of the segments, as the other examples name them
const atlas = { name: 'SARL Atlas Conseil', country: 'DZ', identifiers: [{ scheme: 'dz:nif', value: '000016000000001' }, { scheme: 'dz:rc', value: '16/00-0000001B23' }] }
const numidia = { name: 'EURL Numidia Tech', country: 'DZ', identifiers: [{ scheme: 'dz:nif', value: '000031000000002' }, { scheme: 'dz:rc', value: '31/00-0000002B26' }] }
const atlasKey = testKey('atlas-conseil')
const numidiaKey = testKey('numidia-tech')
const known = (key, holder) => ({ kid: keyId(key), jwk: publicJwk(key), holder, source: 'direct', validFrom: '2026-01-01T00:00:00Z' })
const sealedBy = (key) => [{ jwk: key, kind: 'seal', role: 'issuer' }]

// the two companies as an invoice names them: the mentions of décret exécutif n° 05-468, art. 3
const ATLAS = {
  party: {
    name: 'SARL Atlas Conseil',
    nameAr: 'ش.ذ.م.م أطلس للاستشارة',
    legalForm: 'SARL',
    country: 'DZ',
    identifiers: [...atlas.identifiers, { scheme: 'dz:nis', value: '000016000000001' }, { scheme: 'dz:ai', value: '16000000001' }],
    address: { lines: ['12, rue des Oliviers'], linesAr: ['12، شارع الزيتون'], commune: 'Bir Mourad Raïs', communeAr: 'بئر مراد رايس', wilaya: '16', postalCode: '16000', country: 'DZ' },
    activity: 'Conseil en gestion et en comptabilité',
    contact: { phone: '+213 21 00 00 00', fax: '+213 21 00 00 01', email: 'contact@atlas-conseil.example' },
  },
  capital: { value: '1000000.00', currency: 'DZD' },
  taxRegime: 'normal',
}
const NUMIDIA = {
  party: {
    name: 'EURL Numidia Tech',
    nameAr: 'ش.ش.و.ذ.م.م نوميديا تك',
    legalForm: 'EURL',
    country: 'DZ',
    identifiers: [...numidia.identifiers, { scheme: 'dz:nis', value: '000031000000002' }],
    address: { lines: ['3, boulevard de la Soummam'], commune: 'Oran', communeAr: 'وهران', wilaya: '31', postalCode: '31000', country: 'DZ' },
    activity: 'Édition de logiciels et vente de matériel informatique',
    contact: { phone: '+213 41 00 00 00', fax: '+213 41 00 00 01', email: 'contact@numidia-tech.example' },
  },
  capital: { value: '500000.00', currency: 'DZD' },
  taxRegime: 'normal',
}
// the party carries the mentions of art. 3, 2°: a buyer that trades is its party
const asBuyer = (seller) => ({ kind: 'business', party: seller.party })
const atlasAccount = { holder: 'SARL ATLAS CONSEIL', bank: { name: 'Banque d\'exemple', nameAr: 'بنك المثال' }, branch: { name: 'Alger centre' }, rib: '99900016000123456789', currency: 'DZD' }
const numidiaAccount = { holder: 'EURL NUMIDIA TECH', bank: { name: 'Banque d\'exemple', nameAr: 'بنك المثال' }, branch: { name: 'Oran El Hamri' }, rib: '99900031000222333444', currency: 'DZD' }

const document = (fields) => ({ type: 'invoice.document', version: '0.1', currency: 'DZD', ...fields })
const segment = (issuer, createdAt, n, parts, more = {}) => ({ format: INVOICE, issuer, producer: { name: 'aos-reference', version: '0.3' }, createdAt, id: `urn:uuid:7e1d2c3b-${String(n).padStart(4, '0')}-4c00-8000-00000000000${n % 10}`, parts, ...more })

// ATL-2026-0042: services at the normal rate; the invoice the books of Atlas Conseil record
const services = (number, issuedOn, lines, totals, inWords, buyer = asBuyer(NUMIDIA)) =>
  document({
    kind: 'invoice',
    number,
    issuedOn,
    seller: ATLAS,
    buyer,
    lines,
    taxes: [{ kind: 'vat', rate: '19', base: totals[0], amount: totals[1] }],
    totals: { excludingTax: totals[0], tax: totals[1], includingTax: totals[2], ...inWords },
    payment: { method: 'transfer', dueOn: '2026-07-15', account: atlasAccount, terms: 'Virement à 30 jours' },
  })
const ATL42 = services(
  'ATL-2026-0042',
  '2026-06-15',
  [
    { id: '1', nature: 'service', designation: 'Mission de conseil en organisation comptable, juin 2026', designationAr: 'مهمة استشارة في التنظيم المحاسبي، جوان 2026', quantity: '2', unit: 'day', unitPrice: '40000.00', amount: '80000.00', vatRate: '19' },
    { id: '2', nature: 'service', designation: 'Formation des équipes au système comptable financier', designationAr: 'تكوين الفرق على النظام المحاسبي المالي', quantity: '1', unit: 'day', unitPrice: '20000.00', amount: '20000.00', vatRate: '19' },
  ],
  ['100000.00', '19000.00', '119000.00'],
  { inWords: 'Cent dix-neuf mille dinars algériens', inWordsAr: 'مائة وتسعة عشر ألف دينار جزائري' },
)
const invoice42 = segment(atlas, '2026-06-15T10:00:00Z', 1, [part('document.json', ATL42)])
const unsealed42 = append(null, invoice42)
const sealed42 = sealLast(unsealed42, sealedBy(atlasKey))
if (!sealed42.equals(append(null, { ...invoice42, keys: sealedBy(atlasKey) }))) throw new Error('sealing the unsealed invoice does not give the sealed invoice')

// NUM-2026-0187: goods at two rates, a reduction on a line, transport invoiced apart (art. 5 to 7)
const NUM187 = document({
  kind: 'invoice',
  number: 'NUM-2026-0187',
  issuedOn: '2026-05-12',
  seller: NUMIDIA,
  buyer: asBuyer(ATLAS),
  orderReference: 'BC-ATL-2026-017',
  lines: [
    { id: '1', nature: 'goods', designation: 'Ordinateur portable 14 pouces', designationAr: 'حاسوب محمول 14 بوصة', productId: { scheme: 'gs1:gtin', value: '6130000000017' }, quantity: '3', unit: 'piece', unitPrice: '112000.00', allowances: [{ kind: 'remise', label: 'Remise sur quantité, 5 %', amount: '16800.00' }], amount: '319200.00', vatRate: '19' },
    { id: '2', nature: 'goods', designation: 'Article soumis au taux réduit (exemple inventé)', quantity: '10', unit: 'piece', unitPrice: '2450.00', amount: '24500.00', vatRate: '9' },
  ],
  charges: [{ kind: 'transport', label: 'Transport Oran - Alger', amount: '6000.00', vatRate: '19' }],
  taxes: [
    { kind: 'vat', rate: '19', base: '325200.00', amount: '61788.00' },
    { kind: 'vat', rate: '9', base: '24500.00', amount: '2205.00' },
  ],
  totals: { excludingTax: '349700.00', tax: '63993.00', includingTax: '413693.00', inWords: 'Quatre cent treize mille six cent quatre-vingt-treize dinars algériens', inWordsAr: 'أربعمائة وثلاثة عشر ألفا وستمائة وثلاثة وتسعون دينارا جزائريا' },
  payment: { method: 'transfer', dueOn: '2026-06-11', account: numidiaAccount },
})
const twoRates = append(null, { ...segment(numidia, '2026-05-12T09:30:00Z', 2, [part('document.json', NUM187)]), keys: sealedBy(numidiaKey) })

// ATL-2026-0051: a credit note, for a reduction granted after an invoice (art. 6)
const ATL51 = document({
  kind: 'credit-note',
  number: 'ATL-2026-0051',
  issuedOn: '2026-07-02',
  credits: { kind: 'invoice', number: 'ATL-2026-0038', issuedOn: '2026-05-29', issuer: { identifiers: [atlas.identifiers[0]] } },
  reason: 'Rabais : une journée de mission non réalisée en mai 2026',
  seller: ATLAS,
  buyer: asBuyer(NUMIDIA),
  lines: [{ id: '1', nature: 'service', designation: 'Rabais sur la facture ATL-2026-0038 : journée de mission non réalisée', quantity: '1', unit: 'day', unitPrice: '40000.00', amount: '40000.00', vatRate: '19' }],
  taxes: [{ kind: 'vat', rate: '19', base: '40000.00', amount: '7600.00' }],
  totals: { excludingTax: '40000.00', tax: '7600.00', includingTax: '47600.00', inWords: 'Quarante-sept mille six cents dinars algériens', inWordsAr: 'سبعة وأربعون ألفا وستمائة دينار جزائري' },
  payment: { method: 'transfer', terms: 'Déduit du prochain règlement' },
})
const creditNote = append(null, { ...segment(atlas, '2026-07-02T08:00:00Z', 3, [part('document.json', ATL51)]), keys: sealedBy(atlasKey) })

// ATL-2026-0043: made out to the wrong customer, cancelled the next day by a second segment (art. 10)
const ATL43 = services(
  'ATL-2026-0043',
  '2026-06-16',
  [{ id: '1', nature: 'service', designation: 'Audit des comptes de paie, juin 2026', quantity: '3', unit: 'day', unitPrice: '40000.00', amount: '120000.00', vatRate: '19' }],
  ['120000.00', '22800.00', '142800.00'],
  { inWords: 'Cent quarante-deux mille huit cents dinars algériens', inWordsAr: 'مائة واثنان وأربعون ألفا وثمانمائة دينار جزائري' },
)
const issued43 = append(null, { ...segment(atlas, '2026-06-16T11:00:00Z', 4, [part('document.json', ATL43)]), keys: sealedBy(atlasKey) })
const cancelled43 = append(issued43, {
  ...segment(atlas, '2026-06-17T08:15:00Z', 5, [part('cancellation.json', { type: 'invoice.cancellation', version: '0.1', document: { kind: 'invoice', number: 'ATL-2026-0043', issuedOn: '2026-06-16' }, cancelledOn: '2026-06-17', reason: 'Facture établie au nom d\'un autre client' })]),
  keys: sealedBy(atlasKey),
  trust: { keys: [known(atlasKey, atlas)] },
})

// NUM-2026-0310: a laptop sold to a consumer, who asked for an invoice (art. 2 and 3, last paragraph)
const NUM310 = document({
  kind: 'invoice',
  number: 'NUM-2026-0310',
  issuedOn: '2026-06-20',
  seller: NUMIDIA,
  buyer: { kind: 'consumer', person: { familyName: 'Benali', givenNames: 'Amine', familyNameAr: 'بن علي', givenNamesAr: 'أمين' }, address: { lines: ['Cité des 200 logements, bâtiment B'], commune: 'Blida', communeAr: 'البليدة', wilaya: '09', country: 'DZ' } },
  lines: [{ id: '1', nature: 'goods', designation: 'Ordinateur portable 14 pouces', designationAr: 'حاسوب محمول 14 بوصة', quantity: '1', unit: 'piece', unitPrice: '98000.00', amount: '98000.00', vatRate: '19' }],
  taxes: [{ kind: 'vat', rate: '19', base: '98000.00', amount: '18620.00' }],
  totals: { excludingTax: '98000.00', tax: '18620.00', includingTax: '116620.00', inWords: 'Cent seize mille six cent vingt dinars algériens', inWordsAr: 'مائة وستة عشر ألفا وستمائة وعشرون دينارا جزائريا' },
  payment: { method: 'card', dueOn: '2026-06-20' },
})
const consumer = append(null, { ...segment(numidia, '2026-06-20T16:45:00Z', 6, [part('document.json', NUM310)]), keys: sealedBy(numidiaKey) })

// ATL-2026-0044: the buyer without its NIF (loi n° 04-02, art. 34): refused
const noNif = asBuyer(NUMIDIA)
const ATL44 = services(
  'ATL-2026-0044',
  '2026-06-17',
  [{ id: '1', nature: 'service', designation: 'Audit des comptes de paie, juin 2026', quantity: '3', unit: 'day', unitPrice: '40000.00', amount: '120000.00', vatRate: '19' }],
  ['120000.00', '22800.00', '142800.00'],
  { inWords: 'Cent quarante-deux mille huit cents dinars algériens' },
  { ...noNif, party: { ...noNif.party, identifiers: noNif.party.identifiers.filter((i) => i.scheme !== 'dz:nif') } },
)
const missingNif = append(null, { ...segment(atlas, '2026-06-17T09:00:00Z', 7, [part('document.json', ATL44)]), keys: sealedBy(atlasKey) })

// ATL-2026-0045: a total including taxes that is not the sum of the two others: refused
const ATL45 = services(
  'ATL-2026-0045',
  '2026-06-18',
  [{ id: '1', nature: 'service', designation: 'Mission de conseil en organisation comptable, juin 2026', quantity: '2', unit: 'day', unitPrice: '45000.00', amount: '90000.00', vatRate: '19' }],
  ['90000.00', '17100.00', '107010.00'],
  { inWords: 'Cent sept mille dix dinars algériens' },
)
const wrongTotals = append(null, { ...segment(atlas, '2026-06-18T09:00:00Z', 8, [part('document.json', ATL45)]), keys: sealedBy(atlasKey) })

const files = {
  'ATL-2026-0042.invoice': sealed42,
  'ATL-2026-0042-unsealed.invoice': unsealed42,
  'NUM-2026-0187-two-rates.invoice': twoRates,
  'ATL-2026-0051-credit-note.invoice': creditNote,
  'ATL-2026-0043-cancelled.invoice': cancelled43,
  'NUM-2026-0310-consumer.invoice': consumer,
  'ATL-2026-0044-buyer-nif-missing.invoice': missingNif,
  'ATL-2026-0045-totals-wrong.invoice': wrongTotals,
}
for (const [name, bytes] of Object.entries(files)) writeFileSync(path.join(here, name), bytes)

// what a reader of these examples was given: the keys of the two companies, by their holders
const trust = {
  about: 'The trust store of the examples of .invoice: the keys a verifier was given by their holders. TEST KEYS.',
  keys: [known(atlasKey, atlas), known(numidiaKey, numidia)],
  directories: [],
}
writeFileSync(path.join(here, 'trust.json'), JSON.stringify(trust, null, 2) + '\n')
// ---- the test vectors ----------------------------------------------------------------------------
// What a conforming reader says of each file, written here by hand: the reference is held to it by
// its tests (it does not compute it), and so is every other implementation, which reads
// examples/vectors.json. v(valid, sealed, integrity, origin, [each segment: its state, then the time
// of each of its seals], [each finding: code, level, segment]); the chain is complete unless said.
const EXPECT = {
  'ATL-2026-0042.invoice': v(true, 'all', 'intact', 'known', [['sealed', 'declared']]),
  'ATL-2026-0042-unsealed.invoice': v(true, 'none', 'unproven', 'unknown', [['unsealed']], [['unsealed', 'warning', 1]]),
  'NUM-2026-0187-two-rates.invoice': v(true, 'all', 'intact', 'known', [['sealed', 'declared']]),
  'ATL-2026-0051-credit-note.invoice': v(true, 'all', 'intact', 'known', [['sealed', 'declared']]),
  'ATL-2026-0043-cancelled.invoice': v(true, 'all', 'intact', 'known', [['sealed', 'declared'], ['sealed', 'declared']], [['invoice-cancelled', 'warning', 2]]),
  'NUM-2026-0310-consumer.invoice': v(true, 'all', 'intact', 'known', [['sealed', 'declared']]),
  'ATL-2026-0044-buyer-nif-missing.invoice': v(false, 'all', 'intact', 'known', [['sealed', 'declared']], [['invoice-mention-missing', 'error', 1]]),
  'ATL-2026-0045-totals-wrong.invoice': v(false, 'all', 'intact', 'known', [['sealed', 'declared']], [['invoice-arithmetic', 'error', 1]]),
}
for (const name of Object.keys(files)) if (!EXPECT[name]) throw new Error(`${name} has no expected verdict`)
writeVectors(path.join(here, '..'), {
  format: 'invoice',
  about: "The test vectors of .invoice: every example file with what a conforming reader says of it, given the trust store trust.json and no company card of the seller.",
  expect: Object.fromEntries(Object.keys(files).map((name) => [name, EXPECT[name]])),
})
console.log(`built: ${Object.entries(files).map(([name, bytes]) => `${name} (${bytes.length} bytes)`).join(', ')}, trust.json`)
