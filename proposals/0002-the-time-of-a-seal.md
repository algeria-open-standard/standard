# Proposal 0002: the time of a seal, witnessed by the key directory

| | |
| --- | --- |
| State | accepted, **provisional** ([GOVERNANCE.md](../GOVERNANCE.md), 4) |
| Kind | E ([the process](../process/README.md), section 1) |
| Authors | The founder of the project |
| Opened on | 2026-11-27 |
| Review until | Open: see "Decision" |
| Touches | seals, trust, core (sections 3.2, 5, 6, 8), process (sections 7 and 9), the `.hr` format (its text and its examples, not its parts) |

## The need

A seal proves who sealed a segment and that it has not changed. It does not
prove **when**. The date of a segment, `createdAt`, is written by whoever
seals.

That is harmless as long as the key is in the hands of its holder. It stops
being so the day a key is copied:

1. whoever holds the copy seals a forgery and writes in it a date at which the
   key was valid;
2. the holder finds out and revokes the key, from a date;
3. a reader sees a seal that verifies, of a key that belonged to the issuer
   named, dated before the revocation. Seals 0.2 believed it, with a remark.

A revocation that can be undone by writing an earlier date in a file revokes
nothing. And a career file is read for decades: a key that is never copied in
forty years is not a hypothesis to build on.

Seals 0.2 named the answer, a proof of date made by a third party, reserved a
place for it beside the seal (`header.aosEvidence`), and left its content
undefined.

## What exists

- **RFC 3161 timestamps**, delivered by a timestamping authority: the common
  answer in signed PDF and in XAdES/CAdES/JAdES. A token covers the hash of
  the signature. It needs a provider, and the standard has none to name.
- **JAdES** (ETSI TS 119 182-1): the signature timestamp lies in the
  unprotected header of the signature and covers the signature value, not the
  data. The proposal follows this model for what is witnessed and where the
  proof is kept.
- **Certificate Transparency** (RFC 6962, RFC 9162): a public log that anyone
  can copy, whose operator signs a promise for each entry it accepts. The key
  directory already keeps such a log for the life of keys
  ([trust.md](../spec/trust.md), 5.5), and 0.2 said that the same log would be
  able to date a seal.
- **Sigstore's Rekor**: a transparency log used precisely to date signatures
  made with short-lived keys.

The proposal defines one proof, a receipt of the directory's log, and leaves
the place open to the others.

## What is proposed

The texts that prevail are [seal.md](../spec/seal.md) (section 6),
[trust.md](../spec/trust.md) (1 point 6, 2.1, 3.1, 5.8) and
[core.md](../spec/core.md) (3.2, 5, 6, 8). In short:

1. **What is witnessed is one seal, by its fingerprint**: SHA-256 over the
   ASCII bytes of `<protected>.<signature>`, the two strings of the seal as
   `seals.json` writes them. Nothing of the segment enters into it.
2. **The request.** `POST /witness` on the directory, the body a JWS in
   compact serialization signed with the key that made the seal, type
   `aos-witness-request+jws`, payload `{ "fingerprint", "directory" }`. Only a
   key that the directory publishes and still believes gets an answer. The
   directory witnesses a fingerprint once for a key.
3. **The receipt.** A JWS in compact serialization sealed with the key of the
   directory, type `aos-witness+jws`, payload `{ "fingerprint", "kid",
   "witnessedAt", "directory", "log": { "seq", "hash" } }`. It verifies
   offline with the public key of the directory, and can be checked against
   the public log.
4. **The entry of the log.** Kind `seal-witnessed`, with the fingerprint and
   the time. It names neither the key nor its holder.
5. **Where the receipt lives.** Beside the seal, in `seals.json`:
   `signatures[i].header.aosEvidence = [{ "type": "aos-witness", "receipt" }]`.
   `segment.json`, the parts and the chain are not touched.
6. **The time of a seal** is proven (a valid receipt of a directory the
   verifier believes; the earliest when there are several) or declared (the
   date of the header). A reader says which, for each seal.
7. **The rule.** The time of the seal, not the declared date, is compared with
   the validity and the revocation of the key. **The seal of a revoked key is
   believed only if a receipt places it before the revocation; without a
   receipt it is not believed, whatever date it declares.** For a key replaced
   and not revoked, the declared date still serves, with a remark. Left to
   each verifier: one that itself received the seal before the revocation, by
   its own trustworthy record, may believe it on that record, for itself only;
   its report says `time.status: "received"` (trust.md, 3.2).
8. **Errors and remarks.** A receipt that is malformed, of another seal, or
   whose signature fails with a known directory key: error `witness-invalid`,
   the file is invalid. A receipt of a directory the verifier does not know:
   remark `witness-unknown`, not counted. A declared date more than 300
   seconds later than the proven time: remark `declared-after-proven`.
   Evidence of an unknown type: remark `evidence-unknown`.
9. **The trust store** names the directories whose receipts the verifier
   believes (`directories`).
10. **What the directory owes**: it does not publish which key a fingerprint
    was witnessed for, it shows each holder the receipts given for its keys,
    it keeps its clock right and says how.

## Compatibility

**The core stays 0.2; seals and trust become 0.3.**

- Nothing changes in `segment.json`. A writer still writes `"aos": "0.2"`. The
  eight example files of 0.2 are byte for byte what they were, and each keeps
  its verdict.
- The receipt goes in a place that seals 0.2 reserved
  (`header.aosEvidence`), which no seal covers and no header digests. For the
  content of a file the change is an addition.
- **One rule of verification becomes stricter**: the seal of a revoked key,
  dated before the revocation and without a receipt, was believed with a
  remark; it is now refused. By the process (section 7), a rule that becomes
  stricter is not a minor change: hence a new number.
- The number that changes is that of the seals and of trust, not that of the
  core, and from now on the two are counted apart. A header says which core
  its segment follows; it cannot usefully say which rules of verification
  apply, since a forger writes the header. The stricter rule applies to every
  file, whatever its header declares.
- **What an older reader does with a file that carries a receipt.** A reader
  of seals 0.2 leaves the receipt where it is and does not count it. It
  judges by the declared date, as before, and gives every example the verdict
  a reader of 0.3 gives, with two exceptions: it believes
  `amine-benali-2031-revoked-key.hr` (with a remark), which a reader of 0.3
  refuses, and it does not see that the receipt of
  `amine-benali-2026-witness-of-another-seal.hr` is of another seal. A reader
  that validates `seals.json` against the schema of 0.2 accepts the evidence:
  that schema allows any object with a `type`.
- **A receipt added afterwards.** `previous.seals`, the optional record a
  segment keeps of the seals before it, holds no digest of `seals.json`.
  A receipt can therefore be added to any segment at any time without
  touching the chain, and the remark `sealed-later` is not affected. Its time
  is the day of the witnessing, not the day of the seal. A directory witnesses
  only for a key it still believes: a holder that waits until its key is
  replaced or revoked gets nothing.
- A file sealed afterwards ([seal.md](../spec/seal.md), 2.1) and then
  witnessed differs from the unsealed file by `seals.json` alone, as before.

**What every holder of a key must know**: under this rule, the day a key is
revoked, every seal it made that was never witnessed stops being believed.
Software that seals SHOULD have each seal witnessed at once.

## Security

**A thief backdates with a copied key, after the revocation.** Stopped: the
seal of a revoked key needs a receipt before the revocation, and the directory
gives none once the key is revoked.

**A thief seals and has the seal witnessed before the holder finds out.** Not
stopped by the receipt: the key is still active, the directory witnesses. The
answer is in the hands of the holder, who sees in its account every receipt
given for its keys and sets the date of the revocation before those it did not
ask for. A seal witnessed on or after that date is refused. If the holder sets
the date too late, the forgery stands: this limit is stated in
[seal.md](../spec/seal.md), 6.7 and 9.

**Someone moves a receipt from one seal to another.** The receipt names the
fingerprint of the seal and the key that asked. A verifier checks both.

**Someone asks the directory to witness the seal of another.** The directory
cannot tell whose seal a fingerprint is. It gives a receipt in the name of the
key that asked, which is not the key of the seal: a verifier refuses it. The
holder of the seal can still have it witnessed: the directory witnesses once
per key, not once in all.

**Someone makes a receipt themselves.** It must bear the seal of a directory
the verifier believes. A receipt of an unknown key is not counted, and is not
an error: the verifier may simply not know that directory.

**Someone removes a receipt.** It is not covered by the seal. The time then
reads as declared, which can turn a believed seal into a refused one (a
revoked key), never the reverse.

**Someone fills the log.** Only published, active keys are answered, each is
limited, and a fingerprint is written once per key.

**A signature of one kind is passed off as another.** Four types, each its
own: `aos-seal+jws`, `aos-proof+jws`, `aos-witness-request+jws` (all three made
with a seal key) and `aos-witness+jws` (made with the key of the directory).
The tests present a proof and a seal as a request, a seal as a receipt and a
receipt as a seal, and see each refused.

**The directory lies about the time, or its clock is wrong.** Not stopped. The
directory is believed for the time it writes, as it is believed for the keys
it publishes. Its public log lets anyone who kept a copy catch an entry
rewritten after the fact; it does not catch a false time written on the day.
A verifier that wants more than one witness may believe several directories:
the earliest valid receipt counts.

**The key of the directory is replaced or stolen.** A receipt verifies with
the key that sealed it. How a verifier learns the past keys of a directory,
and what a stolen directory key does to old receipts, is not written yet and
is listed as open.

What stays undetected is in the threat table of [seal.md](../spec/seal.md), 9,
which this proposal brings up to date.

The review by a person who took no part in the writing, which the process
requires for kind E (5.1), has not taken place: see "Decision".

## Personal data

The directory receives a fingerprint and the identifier of a key. It receives
no file, no header, no part, nothing about the person a file is about, and it
cannot compute anything of them from a fingerprint.

What it does learn is about the **company**: that a given key sealed
something, and when. Counted over time, that is how often a company seals, and
for a `.hr` that follows the departures of its employees. This is not personal
data within the meaning of loi n° 18-07, and it is still not for everyone to
read. Hence the entry of the log names neither the key nor its holder, and the
directory is bound not to publish which key a fingerprint was witnessed for
([trust.md](../spec/trust.md), 5.8.4).

## Legal basis

Loi n° 26-02 of 17 February 2026, read in the Journal officiel n° 14 of 18
February 2026; the application texts were not read.

- Art. 2, 14° counts "the methods of creation and management" of the
  **electronic timestamp** among trust services.
- Art. 33 subjects the provision of trust services in the economic domain to
  an authorisation; art. 104 punishes providing them to the public without
  one.

A directory that writes the fingerprint of a seal in its log with the time,
and gives a receipt, attests a time. **Whether that is providing an electronic
timestamp within the meaning of the law is a reading that this proposal does
not settle, one way or the other.** It is to be settled by a legal audit
before the directory witnesses anything in production
([trust.md](../spec/trust.md), 1, point 6).

The standard does not depend on the answer:

- a file verifies without a receipt, its time being then declared;
- the place of the evidence is open to the timestamp of an authorised
  provider, whose type remains to be defined;
- a directory may publish keys without witnessing seals.

What does depend on it is the worth of the rule on revoked keys: without any
witness, the seals of a revoked key are all refused.

## Examples and tests

In `formats/hr/examples/`, built to the byte by `build.mjs` with a stand-in
directory whose key is a published test key:

| File | What it shows | Verdict |
| --- | --- | --- |
| `amine-benali-2026-witnessed.hr` | A seal and its receipt | valid; time proven |
| `amine-benali-2031-revoked-key-witnessed.hr` | A key revoked since, a receipt before the revocation | valid, origin known, remark `origin-note` |
| `amine-benali-2031-revoked-key.hr` | The same without the receipt | **not valid**, origin refused, error `origin-revoked` |
| `amine-benali-2026-witness-of-another-seal.hr` | A forgery: the receipt of another seal | **not valid**, integrity broken, error `witness-invalid` |
| `amine-benali-2026-witness-unknown-directory.hr` | A receipt of a directory the reader does not know | valid; time declared, remark `witness-unknown` |
| `test-directory-log.json` | The public log of the stand-in directory | |

The full table is in [formats/hr/README.md](../formats/hr/README.md), 7.

In `impl/js/test/`: `witness.test.mjs` (the fingerprint, the request, what the
directory refuses, the receipt, the log, the rule on revoked keys both ways, a
theft witnessed before the revocation, the tolerance, the receipts that must
be refused, an unknown directory, several receipts, a receipt added late on an
earlier segment, level 1, the types kept apart, and the tool over HTTP), and
the verdicts of the examples in `examples.test.mjs`. One test of 0.2 changed:
the seal of a key revoked later, without a receipt, was accepted with a
remark and is now refused.

## Who will implement it

- The reference implementation (`impl/js`): done with this proposal.
- The key directory (`algeria-open-standard/directory`): the address
  `POST /witness`, the kind `seal-witnessed` in its log, the list of receipts
  in the account of a holder.
- AOS Signer: asks for a receipt right after it seals, and verifies them.
- Ojoor and the reader of the site: verify receipts, apply the rule.

None of the last three has been run against the new examples yet
([registry/implementations.json](../registry/implementations.json)).

## Other paths set aside

- **RFC 3161 alone.** The standard has no timestamping provider to name, and a
  company would need a contract with one before it could seal usefully. The
  place stays open to it.
- **Witnessing the digest of the header instead of the seal.** It would date
  the data and not the act of sealing: a thief could seal later a header that
  was witnessed earlier, unsealed. What must be dated is the signature.
- **The receipt inside `segment.json`.** The header is what the seal covers:
  the receipt of a seal cannot be in what that seal signs.
- **A file of its own beside `seals.json`.** One more entry for every reader
  to know, when JWS already has a place for what accompanies a signature
  without being covered by it.
- **Naming the key in the public log.** The holder could then watch the log
  itself, and so could everyone else watch how often each company seals. The
  holder is shown its receipts in its account instead.
- **Believing the seal of a revoked key when its declared date is earlier,
  with a remark** (0.2). It leaves backdating open, which is the need.
- **Refusing every seal without a receipt.** It would make the directory a
  compulsory passage for any seal, against [trust.md](../spec/trust.md), 5.7,
  and break every file sealed until now.
- **A new version of the core.** The header does not change, and a forger
  would write the old number: the number of the core would protect nothing.
- **A challenge from the directory before the request**, as for the proof of
  possession. The request is already bound to one directory and one
  fingerprint, and asking again yields the same receipt: a replay gains
  nothing.

## Objections and answers

None received yet.

## Decision

27 November 2026. Decided by the founder, who holds the role of the committee
during the start-up period ([GOVERNANCE.md](../GOVERNANCE.md), 4): **accepted,
provisional**. The review period of 45 days for kind E was not observed, there
being no other organisation to review it; the proposal stays open to
objections, and the committee, once formed, confirms it or reopens it. The
security review by a person who took no part in the writing is still owed, as
for proposal 0001.

Two points are held back from production whatever the state of this proposal:
the legal reading of witnessing (above), and the keys of the directory over
time ([trust.md](../spec/trust.md), 7).
