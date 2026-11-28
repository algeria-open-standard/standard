// Who holds a key. Cryptography says that a segment was sealed by the holder
// of a key; it does not say who that holder is. That comes from outside the
// file: a key the verifier was given directly, a key published by its holder
// on its own domain, a certificate of an authorised provider, a registry.
//
// This reference implementation knows one source: a trust store, a file the
// verifier builds and is responsible for. How a key got into it (`source`) is
// recorded and reported, never judged here. See spec/trust.md.
//
// The trust store also names the directories whose receipts the verifier
// believes ("directories"): a receipt is what proves the time of a seal
// (spec/seal.md, 6).

/** Trust levels, from the weakest to the strongest evidence of origin. */
export const LEVELS = {
  none: 'T0', // integrity only: the key is not known to the verifier
  direct: 'T1', // the key was given to the verifier by its holder
  domain: 'T2', // the key is published by its holder on a domain it controls
  registry: 'T3', // the key is recorded in a registry the verifier relies on
  certificate: 'T4', // the key is certified by an authorised trust service provider
}

// two identifiers are the same number when their schemes are equal and their values are, spaces and case set aside
const bare = (v) => String(v).replace(/\s+/g, '').toUpperCase()
const same = (a, b) => a.scheme === b.scheme && bare(a.value) === bare(b.value)

/**
 * Looks a sealing key up in the trust store and checks it against the issuer
 * the segment names and the time of the seal.
 *
 * `time` is what is known of when the seal was made: { status: 'proven', at, by }
 * when a directory the verifier believes witnessed it, { status: 'declared', at }
 * when there is only the date the segment gives (witness.mjs, timeOf). Without
 * it the declared date of the header is used.
 *
 * `received` is the verifier's own record, when it has one, of the moment it
 * first received this seal (spec/trust.md, 3.2): an ISO date, or null. It is
 * consulted for one thing only: a key revoked after that moment. It is the
 * verifier's evidence, worth nothing to anyone else, and the answer says so by
 * a `time` of status "received" that replaces the time of the seal.
 *
 * Returns { level, status, holder?, source?, why?, time? } with status one of:
 *   unknown-key       the store does not hold the key: integrity only
 *   trusted           the key is held by the issuer named, and was valid at the time of the seal
 *   holder-mismatch   the key is known, but belongs to another party than the issuer named
 *   outside-validity  the time of the seal is outside the validity of the key
 *   revoked           the key was revoked, and nothing proves that the seal was made before
 */
export function resolve(sealInfo, header, trust, time = { status: 'declared', at: header.createdAt }, received = null) {
  const entry = (trust?.keys ?? []).find((k) => k.kid === sealInfo.keyId)
  if (!entry) return { level: LEVELS.none, status: 'unknown-key', why: 'the verifier does not know this key: the seal proves that the segment was not altered, not who made it' }
  const out = { level: LEVELS[entry.source] ?? LEVELS.direct, source: entry.source ?? 'direct', holder: entry.holder }
  const claimed = header.issuer?.identifiers ?? []
  const known = entry.holder?.identifiers ?? []
  // the issuer named in the segment must be the holder of the key: one identifier in common, none in conflict
  const shared = claimed.filter((c) => known.some((k) => same(c, k)))
  const conflict = claimed.some((c) => known.some((k) => k.scheme === c.scheme && !same(c, k)))
  if (shared.length === 0 || conflict) return { ...out, status: 'holder-mismatch', why: `this key belongs to ${entry.holder?.name ?? 'another party'}, not to the issuer the segment names` }
  const proven = time.status === 'proven'
  const at = Date.parse(time.at)
  const because = entry.revocationReason ? ` (${entry.revocationReason})` : ''
  if (entry.revokedAt) {
    const revoked = Date.parse(entry.revokedAt)
    // a revoked key is the one case where a declared date is worth nothing: whoever took the key writes the date they like
    if (!proven || at >= revoked) {
      // unless this verifier itself holds the seal since before the revocation: then it was made before, for this verifier
      if (received && Date.parse(received) < revoked) {
        const declared = Date.parse(header.createdAt)
        if ((entry.validFrom && declared < Date.parse(entry.validFrom)) || (entry.validUntil && declared > Date.parse(entry.validUntil))) {
          return { ...out, status: 'outside-validity', why: 'the segment is dated outside the validity of the key' }
        }
        return {
          ...out,
          status: 'trusted',
          time: { status: 'received', at: received, by: { verifier: true }, declared: header.createdAt },
          why: `the key was revoked on ${entry.revokedAt}${because}; this verifier received this seal on ${received}, before. That is its own record: it proves nothing to anyone else`,
        }
      }
      if (!proven) return { ...out, status: 'revoked', why: `the key was revoked on ${entry.revokedAt}${because}, and nothing proves that this seal was made before: the date of the segment is only what its sealer wrote` }
      return { ...out, status: 'revoked', why: `the key was revoked on ${entry.revokedAt}${because}, and this seal was witnessed on ${time.at}, not before` }
    }
  }
  if ((entry.validFrom && at < Date.parse(entry.validFrom)) || (entry.validUntil && at > Date.parse(entry.validUntil))) {
    return { ...out, status: 'outside-validity', why: proven ? `this seal was witnessed on ${time.at}, outside the validity of the key` : 'the segment is dated outside the validity of the key' }
  }
  if (entry.revokedAt) return { ...out, status: 'trusted', why: `the key was revoked on ${entry.revokedAt}${because}; ${time.by?.name ?? 'a directory'} witnessed this seal on ${time.at}, before` }
  // a key that has an end: the declared date places the seal before it, and that date is its issuer's word
  if (entry.validUntil && !proven) return { ...out, status: 'trusted', why: `this key has an end of validity (${entry.validUntil}): that the seal was made before it is the word of the issuer, whose date nothing proves` }
  return { ...out, status: 'trusted' }
}
