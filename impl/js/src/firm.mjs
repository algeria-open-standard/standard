// What the format .firm adds to the core (formats/firm/README.md): which part
// a segment must hold, that every segment of a file is about one company, and
// what a reader must say of bank details: when they changed, and whether a seal
// of the company itself covers them.
import { bare, identifierForms, readPart, sameCompany, unknownCode } from './common.mjs'
import { open, readHeader } from './container.mjs'

export { sameCompany }
export const FIRM = { id: 'firm', version: '0.1', profile: 'company-card' }
export const REQUIRED = ['firm.identity']

// the numbers that make a company Algerian in the eyes of a reader: at least one of them
const DZ_NUMBERS = ['dz:nif', 'dz:nis', 'dz:rc']
const ROLES = 'formats/firm/vocab/roles.json'
const DOCUMENT_KINDS = 'formats/firm/vocab/document-kinds.json'

/** The key of an account: its RIB when it has one, its IBAN otherwise. */
export const accountKey = (account) => (account?.rib ? `rib:${bare(account.rib)}` : account?.iban ? `iban:${bare(account.iban)}` : null)
const shown = (key) => key.replace(/^(rib|iban):/, '')
const keysOf = (bank) => new Set((bank.accounts ?? []).map((entry) => accountKey(entry.account)).filter(Boolean))

/**
 * Checks of the format, on top of the verification of the core. Returns
 * findings in the same shape: { level, code, message, segment }.
 *
 * `report` is what verify() said of the same bytes: with it, the checker can
 * say whether the bank details of a segment are covered by a seal of the
 * company itself, whose origin the verifier knows. Without it, nothing is said
 * of that, and `firm-bank-not-proven` is not given.
 *
 * `earlier` is another .firm file of the same company that the reader holds
 * already (the card it was given before). The bank details of the first
 * segment of this file that carries some are compared with the last ones of
 * that file.
 */
export function checkFirm(bytes, { report = null, earlier = null } = {}) {
  const findings = []
  const note = (level, code, message, segment) => findings.push({ level, code, message, segment })
  const file = open(bytes)

  // the last bank details of the earlier card, if one is given and is about the same company
  let lastBank = null
  let subject = null
  if (earlier) {
    for (const s of open(earlier).segments) {
      const { header, problems } = readHeader(s)
      if (!header || problems.length) continue
      const identity = readPart(s, header, 'firm.identity').value
      const bank = readPart(s, header, 'firm.bank').value
      if (identity) subject ??= { identifiers: identity.company?.identifiers ?? [], sequence: null }
      if (bank) lastBank = { keys: keysOf(bank), where: `the earlier card (its segment ${s.sequence})` }
    }
  }

  for (const s of file.segments) {
    const { header, problems } = readHeader(s)
    if (!header || problems.length) continue
    for (const type of REQUIRED) {
      if (!header.parts.some((p) => p.type === type)) note('error', 'firm-part-missing', `a segment of a .firm file must hold a part of type ${type}`, s.sequence)
    }
    const identity = readPart(s, header, 'firm.identity')
    const bank = readPart(s, header, 'firm.bank')
    if (identity.broken) note('error', 'firm-identity', 'the identity part is not JSON', s.sequence)
    if (identity.withheld) note('warning', 'firm-identity-withheld', 'the identity of the company was withheld from this segment: it cannot be told which company it is about', s.sequence)
    // the company is a common party: its numbers are where every format finds them
    const company = identity.value?.company

    let selfIssued = null
    if (company) {
      const ids = company.identifiers ?? []
      // one company per file
      if (subject) {
        if (!sameCompany(subject.identifiers, ids)) note('error', 'firm-subject', subject.sequence ? `segment ${s.sequence} is about another company than segment ${subject.sequence}` : `segment ${s.sequence} is about another company than the earlier card`, s.sequence)
      }
      if (!subject || subject.sequence === null) subject = { identifiers: ids, sequence: s.sequence }
      // an Algerian company gives one of its numbers
      if (company.country === 'DZ' && !ids.some((i) => DZ_NUMBERS.includes(i.scheme))) note('error', 'firm-identifiers', 'an Algerian company card gives at least one of its NIF, NIS or commercial register number', s.sequence)
      findings.push(...identifierForms(ids, s.sequence))
      for (const e of identity.value.establishments ?? []) findings.push(...identifierForms(e.identifiers, s.sequence))
      // who wrote the card: the company itself, or someone else speaking of it
      selfIssued = sameCompany(header.issuer?.identifiers ?? [], ids)
      if (!selfIssued) note('warning', 'firm-not-self-issued', `this segment was issued by ${header.issuer?.name ?? 'another party'}, not by the company it is about: it is what that party says of the company`, s.sequence)
    }

    // codes of the vocabularies that may grow: an unknown one is said, never refused
    for (const r of readPart(s, header, 'firm.representatives').value?.representatives ?? []) findings.push(...unknownCode(r.role, ROLES, 'the role of a representative', s.sequence))
    for (const d of readPart(s, header, 'firm.documents').value?.documents ?? []) findings.push(...unknownCode(d.kind, DOCUMENT_KINDS, `the kind of ${d.path}`, s.sequence))

    if (bank.broken) note('error', 'firm-bank', 'the bank part is not JSON', s.sequence)
    if (!bank.value) continue
    const keys = keysOf(bank.value)

    // bank details that differ from the last ones known: shown, never passed over
    if (lastBank) {
      const added = [...keys].filter((k) => !lastBank.keys.has(k))
      const removed = [...lastBank.keys].filter((k) => !keys.has(k))
      if (added.length || removed.length) {
        const parts = []
        if (added.length) parts.push(`new: ${added.map(shown).join(', ')}`)
        if (removed.length) parts.push(`no longer given: ${removed.map(shown).join(', ')}`)
        note('warning', 'firm-bank-changed', `the bank details differ from those of ${lastBank.where} (${parts.join('; ')}). Confirm them with the company by a channel other than this file before paying`, s.sequence)
      }
    }
    lastBank = { keys, where: `segment ${s.sequence}` }

    // whether a seal of the company itself, whose origin is known, covers them
    if (report) {
      const seg = report.segments?.find((x) => x.sequence === s.sequence)
      const known = seg?.sealing === 'sealed' && seg.seals.some((x) => x.valid && x.kind === 'seal' && x.role === 'issuer' && x.origin?.status === 'trusted')
      const why = selfIssued === false ? 'the segment was not issued by the company' : seg?.sealing !== 'sealed' ? 'the segment is not sealed' : !known ? 'the origin of its seal is not known' : null
      if (why) note('warning', 'firm-bank-not-proven', `nothing proves that these bank details come from the company: ${why}`, s.sequence)
    }
  }
  return findings
}

/** The accounts of the last bank details of a company card, and the numbers of the company: what another format compares with. */
export function cardOf(bytes) {
  let accounts = null
  let identifiers = null
  for (const s of open(bytes).segments) {
    const { header, problems } = readHeader(s)
    if (!header || problems.length) continue
    const identity = readPart(s, header, 'firm.identity').value
    if (identity?.company?.identifiers) identifiers ??= identity.company.identifiers
    const bank = readPart(s, header, 'firm.bank').value
    if (bank?.accounts) accounts = [...keysOf(bank)]
  }
  return { accounts, identifiers }
}
