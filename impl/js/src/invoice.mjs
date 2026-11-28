// What the format .invoice adds to the core (formats/invoice/README.md): one
// commercial document per file, the mentions the law asks of it (each missing
// one reported with its article), the arithmetic of its lines, taxes and
// totals, the VAT it may or may not carry, and the later segment that cancels
// it. Amounts are decimal strings and are computed here exactly, never as
// floating-point numbers.
import { readFileSync } from 'node:fs'

import { identifierForms, readPart as read, tooPrecise, unknownCode } from './common.mjs'
import { open, readHeader } from './container.mjs'
import { accountKey, cardOf, sameCompany } from './firm.mjs'

export const INVOICE = { id: 'invoice', version: '0.1', profile: 'trade-document' }

const VAT_RATES = JSON.parse(readFileSync(new URL('../../../formats/invoice/vocab/vat-rates.json', import.meta.url), 'utf8')).rates

const DECREE = 'décret exécutif n° 05-468, art. 3'
const SELLER = `${DECREE}, 1°`
const BUYER = `${DECREE}, 2°`
const NIF = 'loi n° 04-02, art. 34'
const PAYMENT_METHODS = 'formats/invoice/vocab/payment-methods.json'
const CHARGE_KINDS = 'formats/invoice/vocab/charge-kinds.json'
const DOCUMENT_KINDS = 'formats/invoice/vocab/document-kinds.json'
const REFERENCE_KINDS = 'common/vocab/reference-kinds.json'
// above this amount including taxes, an invoice paid in cash gives no right to deduct its VAT (code des taxes sur le chiffre d'affaires, art. 30)
const CASH_LIMIT = '1000000'

// ---- exact decimal arithmetic -----------------------------------------------------------------
// Every amount is held as a BigInt of millionths of millionths (12 decimals): the inputs have at
// most six decimals, and a product of two of them twelve.
const SCALE = 12n
const ONE = 10n ** SCALE

/** A decimal string as a BigInt of 10^-12 units, or null when it is not a decimal. */
export function parse(text) {
  const m = /^(-?)(\d+)(?:\.(\d+))?$/.exec(String(text ?? ''))
  if (!m) return null
  const [, sign, whole, frac = ''] = m
  if (frac.length > Number(SCALE)) return null
  const value = BigInt(whole) * ONE + BigInt(frac.padEnd(Number(SCALE), '0'))
  return sign ? -value : value
}
const mul = (a, b) => (a * b) / ONE
/** Rounds to `places` decimals, half away from zero. */
export function round(value, places = 2) {
  const unit = 10n ** (SCALE - BigInt(places))
  const half = unit / 2n
  const q = value >= 0n ? (value + half) / unit : -((-value + half) / unit)
  return q * unit
}
/** A BigInt of 10^-12 units written with two decimals. */
export function show(value, places = 2) {
  const r = round(value, places)
  const sign = r < 0n ? '-' : ''
  const abs = r < 0n ? -r : r
  const whole = abs / ONE
  const frac = (abs % ONE).toString().padStart(Number(SCALE), '0').slice(0, places)
  return `${sign}${whole}${places ? `.${frac}` : ''}`
}
const sum = (values) => values.reduce((a, b) => a + b, 0n)

/** The tax due on a base at a rate in percent, rounded to the cent (README, 6). */
export const taxOn = (base, rate) => round(mul(base, parse(rate)) / 100n)

/** The amount of a line: quantity times unit price, less its reductions, rounded to the cent (README, 6). */
export function lineAmount(line) {
  const gross = mul(parse(line.quantity), parse(line.unitPrice))
  return round(gross - sum((line.allowances ?? []).map((a) => parse(a.amount))))
}

// ---- reading the file --------------------------------------------------------------------------

const has = (ids, scheme) => (ids ?? []).some((i) => i.scheme === scheme && String(i.value ?? '').trim())

/** Whether a VAT rate is in the vocabulary and in force on a day. */
export function knownRate(rate, day) {
  return VAT_RATES.some((r) => parse(r.rate) === parse(rate) && (!r.validFrom || r.validFrom <= day) && (!r.validUntil || day < r.validUntil))
}

// ---- the checks -----------------------------------------------------------------------------------

/** The mentions the law asks of the document, each missing one with its article. */
function mentions(doc, note) {
  // every finding names its code in full where it is reported: registry/findings.json is held to the source
  const missing = (mention, what, basis) => note('error', 'invoice-mention-missing', `${what} is missing (${basis})`, { mention, basis })
  const missingFax = (mention, what, basis) => note('warning', 'invoice-mention-fax', `${what} is missing (${basis})`, { mention, basis })
  const seller = doc.seller ?? {}
  const party = seller.party ?? {}
  if (!party.address) missing('seller.address', 'the address of the seller', SELLER)
  if (!party.contact?.phone) missing('seller.phone', 'the telephone number of the seller', SELLER)
  if (!party.contact?.fax) missingFax('seller.fax', 'the fax number of the seller', `${SELLER}; reported as a warning, README 5.1`)
  if (!party.legalForm) missing('seller.legalForm', 'the legal form of the seller', SELLER)
  if (!party.activity) missing('seller.activity', 'the nature of the activity of the seller', SELLER)
  if (party.country === 'DZ') {
    if (!has(party.identifiers, 'dz:rc')) missing('seller.rc', 'the commercial register number of the seller', SELLER)
    if (!has(party.identifiers, 'dz:nis')) missing('seller.nis', 'the statistical identification number (NIS) of the seller', SELLER)
    if (!has(party.identifiers, 'dz:nif')) missing('seller.nif', 'the tax identification number (NIF) of the seller', NIF)
  }
  // a credit note settles nothing by itself: its payment is not asked (README 2.3)
  if (doc.kind !== 'credit-note') {
    if (!doc.payment?.method) missing('payment.method', 'the method of payment', SELLER)
    if (!doc.payment?.dueOn) missing('payment.dueOn', 'the date of settlement', SELLER)
  }
  if (!doc.totals?.inWords && !doc.totals?.inWordsAr) missing('totals.inWords', 'the total including taxes in words', SELLER)

  const buyer = doc.buyer ?? {}
  if (buyer.kind === 'consumer') {
    if (!buyer.address) missing('buyer.address', 'the address of the buyer, a consumer', `${DECREE}, last paragraph`)
    return
  }
  const b = buyer.party ?? {}
  if (!b.legalForm) missing('buyer.legalForm', 'the legal form of the buyer', BUYER)
  if (!b.activity) missing('buyer.activity', 'the nature of the activity of the buyer', BUYER)
  if (!b.address) missing('buyer.address', 'the address of the buyer', BUYER)
  if (!b.contact?.phone) missing('buyer.phone', 'the telephone number of the buyer', BUYER)
  if (!b.contact?.fax) missingFax('buyer.fax', 'the fax number of the buyer', `${BUYER}; reported as a warning, README 5.1`)
  if (b.country === 'DZ') {
    if (!has(b.identifiers, 'dz:rc')) missing('buyer.rc', 'the commercial register number of the buyer', BUYER)
    if (!has(b.identifiers, 'dz:nis')) missing('buyer.nis', 'the statistical identification number (NIS) of the buyer', BUYER)
    if (!has(b.identifiers, 'dz:nif')) missing('buyer.nif', 'the tax identification number (NIF) of the buyer', NIF)
  }
}

/** The lines, the reductions, the taxes and the totals add up, to the cent (README, 6). */
function arithmetic(doc, note) {
  const wrong = (message) => note('error', 'invoice-arithmetic', message)
  const lines = doc.lines ?? []
  const charges = doc.charges ?? []
  const allowances = doc.allowances ?? []
  const taxes = doc.taxes ?? []

  // every number is a decimal string, or nothing can be added up
  const numbers = [
    ...lines.flatMap((l) => [l.quantity, l.unitPrice, l.amount, l.vatRate ?? null, ...(l.allowances ?? []).map((a) => a.amount)]),
    ...charges.flatMap((c) => [c.amount, c.vatRate ?? null]),
    ...allowances.flatMap((a) => [a.amount, a.vatRate ?? null]),
    ...taxes.flatMap((t) => [t.rate, t.base, t.amount]),
    doc.totals?.excludingTax,
    doc.totals?.tax,
    doc.totals?.includingTax,
  ].filter((v) => v !== null)
  const at = numbers.findIndex((v) => parse(v) === null)
  const bad = numbers[at]
  if (at >= 0) return wrong(`${bad === undefined ? "a required number" : JSON.stringify(bad)} is not a decimal number written as a string: nothing could be added up`)

  // a sum has no more decimals than its currency has: two for the dinar
  {
    const amounts = [
      ...lines.flatMap((l, i) => [[`line ${i + 1}`, l.amount], ...(l.allowances ?? []).map((a) => [`a reduction of line ${i + 1}`, a.amount])]),
      ...charges.map((c) => [`the charge "${c.label}"`, c.amount]),
      ...allowances.map((a) => [`a reduction of the document`, a.amount]),
      ...taxes.flatMap((t) => [[`the base of a tax`, t.base], [`a tax`, t.amount]]),
      ...['excludingTax', 'tax', 'includingTax'].map((k) => [`the total ${k}`, doc.totals?.[k]]),
    ]
    for (const [what, value] of amounts) if (value !== undefined && tooPrecise(value, doc.currency)) wrong(`${what} has more decimals than its currency (${doc.currency}) has: ${value}`)
  }

  lines.forEach((line, i) => {
    const expected = lineAmount(line)
    if (parse(line.amount) !== expected) wrong(`line ${i + 1}: ${line.quantity} × ${line.unitPrice}${line.allowances?.length ? ' less its reductions' : ''} is ${show(expected)}, not ${line.amount}`)
  })

  // the base of each rate of VAT: the lines, the charges and the reductions at that rate
  const bases = new Map()
  const add = (rate, value) => {
    if (rate === null || rate === undefined) return
    const key = show(parse(rate))
    bases.set(key, (bases.get(key) ?? 0n) + value)
  }
  for (const l of lines) add(l.vatRate, parse(l.amount))
  for (const c of charges) add(c.vatRate, parse(c.amount))
  for (const a of allowances) add(a.vatRate, -parse(a.amount))

  const vat = taxes.filter((t) => t.kind === 'vat')
  const seen = new Set()
  for (const t of vat) {
    const key = show(parse(t.rate))
    if (seen.has(key)) wrong(`VAT at ${t.rate}% is given twice: one entry per rate`)
    seen.add(key)
    if (!bases.has(key)) wrong(`VAT at ${t.rate}% is given, but no line, charge or reduction bears that rate`)
  }
  for (const [key, base] of bases) {
    const t = vat.find((x) => show(parse(x.rate)) === key)
    if (!t) {
      note('error', 'invoice-mention-missing', `the VAT at ${key.replace(/\.00$/, '')}% that lines bear is not stated with its nature, rate and amount (${SELLER}; code des taxes sur le chiffre d'affaires, art. 64)`, { mention: 'taxes', basis: SELLER })
      continue
    }
    if (parse(t.base) !== base) wrong(`the base of VAT at ${t.rate}% is ${show(base)}, not ${t.base}`)
    else if (parse(t.amount) !== taxOn(base, t.rate)) wrong(`VAT at ${t.rate}% on ${t.base} is ${show(taxOn(base, t.rate))}, not ${t.amount}`)
  }
  for (const t of taxes.filter((x) => x.kind !== 'vat')) {
    if (parse(t.amount) !== taxOn(parse(t.base), t.rate)) wrong(`${t.label ?? 'a tax'} at ${t.rate}% on ${t.base} is ${show(taxOn(parse(t.base), t.rate))}, not ${t.amount}`)
  }

  const excluding = sum(lines.map((l) => parse(l.amount))) + sum(charges.map((c) => parse(c.amount))) - sum(allowances.map((a) => parse(a.amount)))
  const tax = sum(taxes.map((t) => parse(t.amount)))
  const totals = doc.totals ?? {}
  if (parse(totals.excludingTax) !== excluding) wrong(`the total excluding taxes is ${show(excluding)} (the lines, plus the charges, less the reductions), not ${totals.excludingTax}`)
  if (parse(totals.tax) !== tax) wrong(`the total of the taxes is ${show(tax)}, not ${totals.tax}`)
  if (parse(totals.includingTax) !== parse(totals.excludingTax) + parse(totals.tax)) wrong(`the total including taxes is ${show(parse(totals.excludingTax) + parse(totals.tax))} (${totals.excludingTax} + ${totals.tax}), not ${totals.includingTax}`)
}

/**
 * Checks of the format, on top of the verification of the core. Returns
 * findings in the shape of the core's: { level, code, message, segment }, and
 * for a missing mention also `mention` and `basis`.
 *
 * `firm` is the company card (.firm) of the seller that the reader holds: the
 * account to pay is compared with its bank details. Checking the card itself
 * (its seal, its changes) is the work of the .firm checker.
 */
export function checkInvoice(bytes, { firm = null } = {}) {
  const findings = []
  const file = open(bytes)
  let doc = null
  let first = null
  let cancelled = null

  for (const s of file.segments) {
    const { header, problems } = readHeader(s)
    if (!header || problems.length) continue
    const note = (level, code, message, extra = {}) => findings.push({ level, code, message, segment: s.sequence, ...extra })
    const document = read(s, header, 'invoice.document')

    if (first === null) {
      first = s.sequence
      if (document.missing) {
        note('error', 'invoice-part-missing', 'the first segment of a .invoice file must hold a part of type invoice.document')
        continue
      }
      if (document.broken) note('error', 'invoice-document', 'the document part is not JSON')
      if (document.withheld) note('warning', 'invoice-document-withheld', 'the document was withheld from this segment: nothing of the invoice can be checked')
      doc = document.value ?? null
      if (!doc) continue

      // who wrote it: the seller itself, or someone else speaking for it
      if (!sameCompany(header.issuer?.identifiers ?? [], doc.seller?.party?.identifiers ?? [])) {
        note('warning', 'invoice-not-self-issued', `this document was issued by ${header.issuer?.name ?? 'another party'}, not by the seller it names: it is what that party says`)
      }
      mentions(doc, note)
      arithmetic(doc, note)

      // numbers whose form a text fixes
      findings.push(...identifierForms(doc.seller?.party?.identifiers, s.sequence), ...identifierForms(doc.buyer?.party?.identifiers, s.sequence))

      // codes of the vocabularies that may grow: an unknown one is said, never refused
      findings.push(
        ...unknownCode(doc.payment?.method, PAYMENT_METHODS, 'the method of payment', s.sequence),
        ...(doc.charges ?? []).flatMap((c) => unknownCode(c.kind, CHARGE_KINDS, `the kind of the charge "${c.label}"`, s.sequence)),
        ...[doc.credits, ...(doc.deliveryNotes ?? [])].flatMap((r) => unknownCode(r?.kind, REFERENCE_KINDS, `the kind of the document ${r?.number} it names`, s.sequence)),
        ...(read(s, header, 'invoice.documents').value?.documents ?? []).flatMap((d) => unknownCode(d.kind, DOCUMENT_KINDS, `the kind of ${d.path}`, s.sequence)),
      )

      // VAT where it may not be
      const rates = [...(doc.lines ?? []), ...(doc.charges ?? []), ...(doc.allowances ?? [])].map((x) => x.vatRate).filter((r) => r !== null && r !== undefined && parse(r) !== null)
      const vatShown = rates.length > 0 || (doc.taxes ?? []).some((t) => t.kind === 'vat')
      if (vatShown && doc.buyer?.vatExempt) note('error', 'invoice-vat-not-allowed', `the buyer is exempt from VAT: the VAT is not mentioned (${SELLER})`)
      if (vatShown && doc.seller?.taxRegime === 'ifu') note('error', 'invoice-vat-not-allowed', "the seller is under the impôt forfaitaire unique and may not mention VAT (code des taxes sur le chiffre d'affaires, art. 64)")
      for (const rate of new Set([...rates, ...(doc.taxes ?? []).filter((t) => t.kind === 'vat' && parse(t.rate) !== null).map((t) => t.rate)].map((r) => show(parse(r))))) {
        if (!knownRate(rate, doc.issuedOn)) note('warning', 'invoice-vat-rate-unknown', `VAT at ${rate.replace(/\.00$/, '')}% is not a rate this reader knows in force on ${doc.issuedOn} (formats/invoice/vocab/vat-rates.json)`)
      }

      // what each kind of document must also say
      if (doc.kind === 'credit-note' && !doc.credits) note('error', 'invoice-credit-note', 'a credit note names the invoice it reduces: its number and its date')
      if (doc.kind === 'summary-invoice' && (!doc.month || !(doc.deliveryNotes ?? []).length)) note('error', 'invoice-summary', 'a summary invoice gives the month it sums up and the numbers and dates of the delivery notes (décret exécutif n° 05-468, art. 17)')
      if (doc.kind === 'delivery-note') {
        if (!doc.authorisation) note('error', 'invoice-delivery-note', 'a delivery note gives the number and the date of the decision that authorises it (décret exécutif n° 05-468, art. 15 and 16)')
        if (!doc.carrier?.person || !has(doc.carrier.person.identifiers, 'dz:cni')) note('error', 'invoice-delivery-note', 'a delivery note gives the names and the identity card number of the deliverer or the carrier (décret exécutif n° 05-468, art. 15)')
      }

      // paid in cash above the threshold: the buyer cannot deduct the VAT
      if (doc.payment?.method === 'cash' && doc.buyer?.kind === 'business' && vatShown && parse(doc.totals?.includingTax) > parse(CASH_LIMIT)) {
        note('warning', 'invoice-cash-deduction', "paid in cash above 1,000,000 DA including taxes: the buyer cannot deduct its VAT, unless the cash is paid into a bank or postal account (code des taxes sur le chiffre d'affaires, art. 30)")
      }

      // the account to pay, against the seller's card
      if (firm && doc.payment?.account) {
        const card = cardOf(firm)
        const a = doc.payment.account
        const key = accountKey(a)
        if (card.identifiers && !sameCompany(card.identifiers, doc.seller?.party?.identifiers ?? [])) note('warning', 'invoice-account-not-in-card', 'the company card given is not that of the seller: the account to pay was not compared')
        else if (!card.accounts) note('warning', 'invoice-account-not-in-card', 'the company card of the seller gives no bank details: the account to pay could not be compared')
        else if (!card.accounts.includes(key)) note('warning', 'invoice-account-not-in-card', `the account to pay (${(a.rib ?? a.iban).replace(/\s+/g, '')}) is not among the bank details of the seller's company card. Confirm it with the seller by a channel other than this file before paying`)
      }
      continue
    }

    // a later segment may only cancel the document of the file
    if (!document.missing) {
      note('error', 'invoice-one-document', `a .invoice file holds one document: segment ${s.sequence} holds another`)
      continue
    }
    const c = read(s, header, 'invoice.cancellation')
    if (c.missing || c.withheld || c.broken) {
      note('error', 'invoice-one-document', `segment ${s.sequence} neither holds the document nor cancels it: a later segment of a .invoice file only cancels its document`)
      continue
    }
    const cancellation = c.value
    if (cancelled) note('error', 'invoice-cancellation', `the document was already cancelled in segment ${cancelled}`)
    if (doc && (cancellation.document?.number !== doc.number || cancellation.document?.issuedOn !== doc.issuedOn)) note('error', 'invoice-cancellation', `the cancellation names document ${cancellation.document?.number} of ${cancellation.document?.issuedOn}, not the document of this file`)
    if (doc && !sameCompany(header.issuer?.identifiers ?? [], doc.seller?.party?.identifiers ?? [])) note('error', 'invoice-cancellation', 'only the seller cancels its document: this segment was issued by another party')
    cancelled ??= s.sequence
    note('warning', 'invoice-cancelled', `the document was cancelled on ${cancellation.cancelledOn}${cancellation.reason ? ` (${cancellation.reason})` : ''}${cancellation.replacedBy ? `; replaced by ${cancellation.replacedBy.number}` : ''}: it is marked "facture annulée" and stays in the seller's series (décret exécutif n° 05-468, art. 10)`)
  }
  return findings
}

/**
 * How another format names this document (README, 8): a common reference
 * (common/schema/reference.schema.json), with its kind, its number, its date,
 * and its issuer, the seller, by its numbers.
 */
export function referenceOf(bytes) {
  for (const s of open(bytes).segments) {
    const { header, problems } = readHeader(s)
    if (!header || problems.length) continue
    const doc = read(s, header, 'invoice.document').value
    if (doc) return { kind: doc.kind, number: doc.number, issuedOn: doc.issuedOn, issuer: { identifiers: doc.seller?.party?.identifiers ?? [] } }
    return null
  }
  return null
}
