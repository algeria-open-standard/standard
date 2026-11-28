# Proposal 0001: sealing apart from the format

| | |
| --- | --- |
| State | accepted, **provisional** ([GOVERNANCE.md](../GOVERNANCE.md), 4) |
| Kind | E ([the process](../process/README.md), section 1) |
| Authors | The founder of the project |
| Opened on | 2026-11-27 |
| Review until | Open: see "Decision" |
| Touches | core, seals, trust, process (section 9), the `.hr` format (its text, not its parts) |

## The need

Core 0.1 made the seal part of the file: a segment without a seal was an error.
Three consequences showed as soon as a second implementation was written.

1. **Adopting a format meant handling keys.** Payroll software that wants to
   export a `.hr` file had to hold, or reach, the private key of each company
   it serves. Most vendors have no place to keep such a key well, and a
   company with no key could export nothing.
2. **The key went where the software was.** Software that runs as an online
   service would have to create and keep the key of each customer, or have it
   uploaded. That is the opposite of what the standard asks ([seal.md](../spec/seal.md),
   8: a private key does not leave its holder), and it raises, for the vendor,
   the question of what loi n° 26-02 calls a trust service
   ([trust.md](../spec/trust.md), 1).
3. **Moving data needs no proof.** The same file serves to move a company's
   data from one payroll program to another. Nobody relies on that file as
   evidence, and it had to be sealed all the same.

The real case: Ojoor, the first adopter, exports `.hr` files. To seal them at
export, its server had to generate and store the seal key of each company.

## What exists

- **ASiC and XAdES/CAdES/JAdES** (ETSI): containers where signatures are files
  beside the data, added after the data exist. The standard already follows
  this model: `seals.json` is a detached JWS beside `segment.json`.
- **PDF**: a document is a PDF with or without a signature, and a reader says
  which. Signing is done by another tool than the one that wrote the document.
- **Factur-X, UBL**: the invoice format and its signature are two layers; most
  exchanges are not signed.

All separate the format from the signature. The proposal brings the standard
to the same place, and adds what those formats leave to each reader: a fixed
vocabulary for what a reader says of an unsigned file.

## What is proposed

The texts that prevail are [core.md](../spec/core.md) (3.5, 4, 5, 6, 8),
[seal.md](../spec/seal.md) (2.1, 4, 5, 9) and [trust.md](../spec/trust.md)
(1, 2). In short:

1. **A segment may be unsealed.** Unsealed means that `seals.json` is absent.
   A `seals.json` with an empty list stays malformed. Per segment, the state
   is `sealed`, `unsealed` or `invalid`.
2. **A reader never says "valid" alone.** It gives: `valid` (well formed,
   nothing contradicts anything), `sealed` (`all`, `some`, `none`, or
   `not-checked`), `integrity` (`intact`, `unproven`, `broken`), `chain`,
   `origin`. Of an unsealed segment it says that nothing proves who wrote it
   or that it was not changed (finding `unsealed`, a warning). The finding
   `no-seal` of 0.1, an error, disappears; `seals-malformed` is added;
   `seal-invalid` and `no-issuer-seal` stay errors.
3. **Each segment records what it found of the seals before it.**
   `previous.sealing` is `sealed`, `unsealed` or `not-checked`. A segment
   found without seals while the next one records `sealed` or `not-checked` is
   an error (`seal-removed`). Seals found on a segment the next one records as
   `unsealed` are a remark (`sealed-later`).
4. **Under a seal.** A segment is under a seal when it is sealed or when a
   later sealed segment follows it without a break. Integrity is `intact` only
   when every segment is under a seal.
5. **Sealing afterwards is an operation of its own.** The last segment of a
   file, written unsealed, receives its `seals.json`; `segment.json` stays
   byte for byte. Only the last segment.
6. **Two levels of adoption.** Level 1 reads and writes the format and handles
   no key; level 2 also seals and verifies. A reader of level 1 says of every
   seal it meets that it was not checked.
7. **The `.hr` format** says which of its two uses expects a seal (the file
   handed to a departing employee) without making its absence an error.
8. **Trust.** The unsealed state is placed before the levels T0 to T4: it is
   not a level of trust in a key, since there is no key.
9. **The registry of implementations** records the version of the core and the
   level.

## Compatibility

The core moves from 0.1 to **0.2**. The meaning of `valid` changes (in 0.1 a
valid file was a sealed file), and a field becomes required
(`previous.sealing`): by section 7 of the process that is not a minor change,
and before 1.0 it takes the next number.

- A writer of 0.2 writes `"aos": "0.2"`.
- A reader of 0.2 reads a header that declares `"0.1"` by the rules of 0.2,
  and accepts that it lacks `previous.sealing`.
- A reader of 0.1 refuses a header that declares `"0.2"`. This is wanted: it
  would otherwise show as valid, in the sense of 0.1, a file that may bear no
  seal.
- The format `.hr` stays at 0.1: none of its parts changes.
- The example files were rebuilt: their headers now declare `"0.2"`, so their
  bytes changed. No file of 0.1 is known to be in service.
- The reference tool: `aos seal --dir …` still writes and seals at once;
  `aos add` and `aos seal <file>` are new. The exit code of `aos verify` is 0
  only for a valid file that is wholly sealed, 3 for a valid file that is not,
  2 for an invalid one.

## Security

**A malicious holder** can:

- remove the seal of the last segment, change that segment, and present the
  file as one that was never sealed at its end. Not detected, and stated
  ([core.md](../spec/core.md), 4.3). The reader says "not sealed" and
  "integrity unproven"; whoever needs a sealed file refuses it. Under 0.1 the
  same act gave an invalid file: this is the price of the change, and the
  reason why the reader must never say "valid" alone;
- remove the seal of an earlier segment. Detected when the next segment is
  under a seal: it records that the seal was there. Not detected when
  everything after it is unsealed, since the record can then be rewritten;
- empty `seals.json` instead of removing it. Refused: an empty or malformed
  seals file is an error.

**A malicious issuer** can record `sealed` for a previous segment that was
not, or the reverse. It answers for that statement under its own seal, like
for the rest of its header; a false `sealed` makes the file invalid for every
reader, since the seal is not there.

**A third party who intercepts** gains nothing new: an unsealed file is as
readable as a sealed one, both being in clear.

**Software that shows too much.** The risk the change creates is a screen that
shows "valid" for an unsealed file. Section 5 of the core forbids it, the
reference tool prints the sealing beside the validity, and the examples give
the expected answers.

The process asks that a change of the chain be reviewed by a person who took
no part in writing it (5.1). **That review has not taken place**: there is no
second maintainer yet. It is owed before the format can become a candidate.

## Personal data

The data carried do not change. Two effects:

- an unsealed file circulates as easily as a sealed one and holds the same
  personal data: the duties of whoever issues and receives it under loi
  n° 18-07 are the same;
- software that imports an unsealed file should keep that the data came
  unsealed, so that what one company merely declared about a person is not
  later taken for what a former employer attested.

## Legal basis

Read in the Journal officiel n° 14 of 18 February 2026 (loi n° 26-02), French
edition; the application texts were not read.

- Art. 2: the electronic seal is created by a legal person, to guarantee the
  origin and the integrity of data. A segment without a seal bears none: the
  standard claims nothing for it under this law.
- Art. 4: an advanced seal is created with data that its creator can use
  under its control. Sealing afterwards, with a tool the company runs on its
  own premises, is what lets the key stay there.
- Art. 2, 14°, art. 33 and art. 104: the methods of creation and management of
  a seal are a trust service, subject to authorisation when provided in the
  economic domain. Whether software that only reads and writes the format is
  outside this, as it creates and manages no seal, is a reading to be
  confirmed by a jurist. The proposal does not depend on the answer.

## Examples and tests

In `formats/hr/examples/`, built by `build.mjs`, the same bytes at each run:

| File | Expected, with `trust.json` |
| --- | --- |
| `amine-benali-2026.hr`, `-2028.hr`, `-2028-without-payroll.hr` | valid, sealed all, integrity intact, origin known (rebuilt under 0.2) |
| `amine-benali-2030.hr` (new) | three segments, valid, sealed all, origin known |
| `amine-benali-2026-unsealed.hr` (new) | valid, sealed none, integrity unproven, origin unknown, warning `unsealed` |
| `amine-benali-2030-mixed.hr` (new) | valid, sealed some, integrity intact, origin unknown, warning `unsealed` on segment 2 |
| `amine-benali-2030-sealed-late.hr` (new) | valid, sealed all, origin known, remark `sealed-later` on segment 2 |
| `amine-benali-2030-seal-removed.hr` (new) | **not valid**: error `seal-removed` on segment 2 |

`amine-benali-2026-unsealed.hr` sealed afterwards with the test key of its
issuer is `amine-benali-2026.hr`, to the byte: no separate file is published.

In `impl/js/test/`: fourteen tests added (45 in all). They cover the unsealed
file, sealing afterwards and its refusals, the mixed chain, the removed seal
and what cannot be detected, the seal added late, malformed seals, the reading
of level 1, and a header of 0.1.

## Who will implement it

- The reference implementation (done with this proposal).
- Ojoor: export without a seal, import with the new answers.
- AOS Signer, the tool with which a company creates its key and seals a file
  on its own premises: to be written, in its own repository.

## Other paths set aside

- **An empty `seals.json` for "not sealed".** One more way to say the same
  thing, and a file that a careless reader would count as "has seals".
- **A boolean `previous.sealed`.** Software of level 1 cannot verify the seals
  it finds: it would have to lie, or to write `false` and lose the detection
  of a removed seal. Hence a third value, `not-checked`.
- **Covering the seals in the digest of the chain.** A seal could then not be
  added after the next segment, nor a second seal with a newer algorithm
  ([seal.md](../spec/seal.md), 7) without breaking the chain.
- **Keeping `"aos": "0.1"`.** Every reader of 0.1 would have gone on saying
  "valid" in a sense that no longer holds.
- **Sealing any segment afterwards.** An earlier segment is already recorded
  as unsealed by the one after it; allowing it would make that record
  meaningless as a rule. A reader accepts it and says so, the tool does not
  do it.
- **A link between a web application and a local sealing tool.** Out of the
  scope of the standard, and not needed for the separation: the file itself is
  the interface.

## Objections and answers

None received yet.

## Decision

27 November 2026. Decided by the founder, who holds the role of the committee
during the start-up period ([GOVERNANCE.md](../GOVERNANCE.md), 4): **accepted,
provisional**. The review period of 45 days for kind E was not observed, there
being no other organisation to review it; the proposal stays open to
objections, and the committee, once formed, confirms it or reopens it. The
security review by a person who took no part in the writing is still owed.
