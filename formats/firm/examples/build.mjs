// Builds the example files of the format .firm, the same bytes every time.
//
//   node formats/firm/examples/build.mjs
//
// The story: SARL Atlas Conseil gives its company card to its clients and its
// suppliers, sealed with its own key. In 2027 it moves its account to another
// bank and gives a new card, sealed again. The other files show what a reader
// must not let pass: the same change unsealed, the same change written by
// another company, and a card that mixes two companies.
//
// Everything here is invented: the companies, the people, the numbers. The
// banks have the invented code 999, which no bank holds. The RIB keys are not
// computed: the method that gives them was not in the copy of the instruction
// read (sources/company/README.md).
//
// The keys are the TEST KEYS of the examples of .hr, published on purpose. They
// protect nothing and must never be used for anything real.
import { readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { v, writeVectors } from '../../../impl/js/src/check.mjs'
import { append, sealLast } from '../../../impl/js/src/container.mjs'
import { FIRM } from '../../../impl/js/src/firm.mjs'
import { keyId, publicJwk } from '../../../impl/js/src/seal.mjs'

const here = path.dirname(fileURLToPath(import.meta.url))
const json = (value) => Buffer.from(JSON.stringify(value, null, 2) + '\n', 'utf8')
const part = (file, value) => ({ path: `parts/${file}`, type: value.type, mediaType: 'application/json', data: json(value) })
const pdf = (what) => ({ path: `files/${what.file}`, type: 'file', mediaType: 'application/pdf', data: Buffer.from(`%PDF-1.4\n% ${what.text}\n1 0 obj<</Type/Catalog>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n`, 'latin1') })
const testKey = (name) => JSON.parse(readFileSync(path.join(here, '..', '..', 'hr', 'examples', 'keys', `${name}.test-key.json`), 'utf8'))

const atlas = { name: 'SARL Atlas Conseil', country: 'DZ', identifiers: [{ scheme: 'dz:nif', value: '000016000000001' }, { scheme: 'dz:rc', value: '16/00-0000001B23' }] }
const numidia = { name: 'EURL Numidia Tech', country: 'DZ', identifiers: [{ scheme: 'dz:nif', value: '000031000000002' }, { scheme: 'dz:rc', value: '31/00-0000002B26' }] }
const atlasKey = testKey('atlas-conseil')
const numidiaKey = testKey('numidia-tech')
const known = (key, holder) => ({ kid: keyId(key), jwk: publicJwk(key), holder, source: 'direct', validFrom: '2026-01-01T00:00:00Z' })

// the card of Atlas Conseil
const identity = (asOf) => ({
  type: 'firm.identity',
  version: '0.1',
  asOf,
  // the company is a common party: its registered name, its numbers, its registered office, its activity, its contact
  company: {
    name: 'SARL Atlas Conseil',
    nameAr: 'ش.ذ.م.م أطلس للاستشارة',
    legalForm: 'SARL',
    country: 'DZ',
    identifiers: [...atlas.identifiers, { scheme: 'dz:nis', value: '000016000000001' }, { scheme: 'dz:ai', value: '16000000001' }],
    address: { lines: ['12, rue des Oliviers'], linesAr: ['12، شارع الزيتون'], commune: 'Bir Mourad Raïs', communeAr: 'بئر مراد رايس', wilaya: '16', postalCode: '16000', country: 'DZ' },
    activity: 'Conseil en gestion et en comptabilité',
    activityAr: 'الاستشارة في التسيير والمحاسبة',
    contact: { phone: '+213 21 00 00 00', fax: '+213 21 00 00 01', email: 'contact@atlas-conseil.example' },
  },
  // what only a card says of it
  incorporatedOn: '2019-09-15',
  capital: { value: '1000000.00', currency: 'DZD' },
  status: 'active',
})
const representatives = {
  type: 'firm.representatives',
  version: '0.1',
  representatives: [
    { person: { familyName: 'Haddad', givenNames: 'Karim', familyNameAr: 'حداد', givenNamesAr: 'كريم' }, role: 'manager', title: 'Gérant', basis: 'statutes', period: { from: '2019-09-15', to: null } },
    { person: { familyName: 'Mansouri', givenNames: 'Yacine', familyNameAr: 'منصوري', givenNamesAr: 'ياسين' }, role: 'attorney', title: 'Directeur administratif et financier', powers: 'Signe les bons de commande et les factures jusqu\'à 2 000 000 DA', basis: 'power-of-attorney', period: { from: '2024-01-02', to: null }, document: 'files/power-of-attorney.pdf' },
  ],
}
const bank = (rib, branch, from) => ({
  type: 'firm.bank',
  version: '0.1',
  accounts: [{ account: { holder: 'SARL ATLAS CONSEIL', bank: { name: 'Banque d\'exemple', nameAr: 'بنك المثال' }, branch: { name: branch }, rib, currency: 'DZD' }, purpose: 'main', period: { from, to: null } }],
})
const activities = { type: 'firm.activities', version: '0.1', activities: [{ label: 'Conseil en gestion et en comptabilité', labelAr: 'الاستشارة في التسيير والمحاسبة', main: true }] }
const documents = {
  type: 'firm.documents',
  version: '0.1',
  documents: [
    { kind: 'rc-extract', title: 'Extrait du registre du commerce', path: 'files/rc-extract.pdf', issuedOn: '2026-02-20', issuedBy: { name: 'Centre national du registre du commerce', nameAr: 'المركز الوطني للسجل التجاري' }, number: '16/00-0000001B23', language: 'fr' },
    { kind: 'bank-identity', title: 'Relevé d\'identité bancaire', path: 'files/rib.pdf', issuedOn: '2026-02-25', language: 'fr' },
    { kind: 'power-of-attorney', title: 'Procuration', path: 'files/power-of-attorney.pdf', issuedOn: '2024-01-02', language: 'fr' },
  ],
}
const OLD_RIB = '99900016000123456789'
const NEW_RIB = '99900031000765432112'

const card2026 = {
  format: FIRM,
  issuer: atlas,
  producer: { name: 'aos-reference', version: '0.3' },
  createdAt: '2026-03-02T09:00:00Z',
  id: 'urn:uuid:9f0c1a2b-0001-4b00-8000-000000000001',
  parts: [
    part('identity.json', identity('2026-03-02')),
    part('representatives.json', representatives),
    part('bank.json', bank(OLD_RIB, 'Alger centre', '2019-10-01')),
    part('activities.json', activities),
    part('documents.json', documents),
    pdf({ file: 'rc-extract.pdf', text: 'An invented extract of the commercial register, standing for a real PDF.' }),
    pdf({ file: 'rib.pdf', text: 'An invented bank identity statement, standing for a real PDF.' }),
    pdf({ file: 'power-of-attorney.pdf', text: 'An invented power of attorney, standing for a real PDF.' }),
  ],
}

// 2026: the card, written unsealed, then sealed by Atlas Conseil: sealing it afterwards gives the same bytes
const unsealed2026 = append(null, card2026)
const sealed2026 = sealLast(unsealed2026, [{ jwk: atlasKey, kind: 'seal', role: 'issuer' }])
const direct2026 = append(null, { ...card2026, keys: [{ jwk: atlasKey, kind: 'seal', role: 'issuer' }] })
if (!sealed2026.equals(direct2026)) throw new Error('sealing the unsealed card does not give the sealed card')

// 2027: the account moves to another bank
const update2027 = (issuer, id) => ({
  format: FIRM,
  issuer,
  producer: { name: 'aos-reference', version: '0.3' },
  createdAt: '2027-01-10T08:30:00Z',
  id,
  trust: { keys: [known(atlasKey, atlas)] },
  parts: [part('identity.json', identity('2027-01-10')), part('bank.json', bank(NEW_RIB, 'Oran El Hamri', '2027-01-04'))],
})
const changed = append(sealed2026, { ...update2027(atlas, 'urn:uuid:9f0c1a2b-0002-4b00-8000-000000000002'), keys: [{ jwk: atlasKey, kind: 'seal', role: 'issuer' }] })
const changedUnsealed = append(sealed2026, update2027(atlas, 'urn:uuid:9f0c1a2b-0003-4b00-8000-000000000003'))
const byAnother = append(sealed2026, { ...update2027(numidia, 'urn:uuid:9f0c1a2b-0004-4b00-8000-000000000004'), keys: [{ jwk: numidiaKey, kind: 'seal', role: 'issuer' }] })

// a segment about another company, appended to the card of Atlas Conseil: refused
const otherCompany = append(sealed2026, {
  format: FIRM,
  issuer: numidia,
  producer: { name: 'aos-reference', version: '0.3' },
  createdAt: '2027-02-01T10:00:00Z',
  id: 'urn:uuid:9f0c1a2b-0005-4b00-8000-000000000005',
  trust: { keys: [known(atlasKey, atlas)] },
  keys: [{ jwk: numidiaKey, kind: 'seal', role: 'issuer' }],
  parts: [
    part('identity.json', {
      type: 'firm.identity',
      version: '0.1',
      asOf: '2027-02-01',
      company: {
        name: 'EURL Numidia Tech',
        legalForm: 'EURL',
        country: 'DZ',
        identifiers: numidia.identifiers,
        address: { lines: ['3, boulevard de la Soummam'], commune: 'Oran', wilaya: '31', country: 'DZ' },
      },
      status: 'active',
    }),
  ],
})

const files = {
  'atlas-conseil-2026.firm': sealed2026,
  'atlas-conseil-2026-unsealed.firm': unsealed2026,
  'atlas-conseil-2027-bank-changed.firm': changed,
  'atlas-conseil-2027-bank-changed-unsealed.firm': changedUnsealed,
  'atlas-conseil-2027-written-by-another.firm': byAnother,
  'atlas-conseil-2027-another-company.firm': otherCompany,
}
for (const [name, bytes] of Object.entries(files)) writeFileSync(path.join(here, name), bytes)

// what a reader of these examples was given: the keys of the two companies, by their holders
const trust = {
  about: 'The trust store of the examples of .firm: the keys a verifier was given by their holders. TEST KEYS.',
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
  'atlas-conseil-2026.firm': v(true, 'all', 'intact', 'known', [['sealed', 'declared']]),
  'atlas-conseil-2026-unsealed.firm': v(true, 'none', 'unproven', 'unknown', [['unsealed']], [['firm-bank-not-proven', 'warning', 1], ['unsealed', 'warning', 1]]),
  'atlas-conseil-2027-bank-changed.firm': v(true, 'all', 'intact', 'known', [['sealed', 'declared'], ['sealed', 'declared']], [['firm-bank-changed', 'warning', 2]]),
  'atlas-conseil-2027-bank-changed-unsealed.firm': v(true, 'some', 'unproven', 'unknown', [['sealed', 'declared'], ['unsealed']], [['firm-bank-changed', 'warning', 2], ['firm-bank-not-proven', 'warning', 2], ['unsealed', 'warning', 2]]),
  'atlas-conseil-2027-written-by-another.firm': v(true, 'all', 'intact', 'known', [['sealed', 'declared'], ['sealed', 'declared']], [['firm-bank-changed', 'warning', 2], ['firm-bank-not-proven', 'warning', 2], ['firm-not-self-issued', 'warning', 2]]),
  'atlas-conseil-2027-another-company.firm': v(false, 'all', 'intact', 'known', [['sealed', 'declared'], ['sealed', 'declared']], [['firm-subject', 'error', 2]]),
}
for (const name of Object.keys(files)) if (!EXPECT[name]) throw new Error(`${name} has no expected verdict`)
writeVectors(path.join(here, '..'), {
  format: 'firm',
  about: "The test vectors of .firm: every example file with what a conforming reader says of it, given the trust store trust.json and no earlier card.",
  expect: Object.fromEntries(Object.keys(files).map((name) => [name, EXPECT[name]])),
})
console.log(`built: ${Object.entries(files).map(([name, bytes]) => `${name} (${bytes.length} bytes)`).join(', ')}, trust.json`)
