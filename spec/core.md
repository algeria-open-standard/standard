# AOS Core 0.2

Status: draft. The words MUST, MUST NOT, SHOULD, SHOULD NOT and MAY have the
meaning of RFC 2119.

This document fixes what all the formats of the standard have in common: the
container, the segments, the parts and their digests, the chain, what a reader
says of a file, the versions. The seals are in [seal.md](seal.md), trust in
[trust.md](trust.md).

What changed since 0.1 is in section 6.

## 1. The model

An AOS file is a sequence of **segments**. A segment is what an **issuer** wrote
at a given moment: its data, and a header that lists them. The next issuer adds
its segment after the others, without touching the earlier ones.

**Writing a segment and sealing it are two acts.** A segment is complete
without a seal: it can be exchanged, read and followed by another. Its issuer
may seal its header, at once or afterwards, and only a seal says who wrote the
segment and that it has not changed. Software may therefore adopt a format
without handling any key.

```
file
├── segment 1   issued by A   sealed by A
├── segment 2   issued by B   not sealed, and naming the digest of segment 1
└── segment 3   issued by C   sealed by C, and naming the digest of segment 2
```

Three roles:

- the **issuer** writes a segment, and seals it or not;
- the **holder** keeps the file (for `.hr`, the employee): they may give it,
  whole or without some parts;
- the **reader** receives the file and says what it is worth. A reader that
  verifies seals is called a **verifier**.

## 2. The container

An AOS file is a ZIP archive.

1. The first entry MUST be named `mimetype`, be stored without compression and
   without an extra field, and hold the type of the file in ASCII, without a
   line ending: `application/vnd.aos.<format>+zip`. The type can then be read
   at byte 38, without unpacking anything. These types are in the vendor tree,
   whose names are registered with IANA: registration is to be requested
   before version 1.0.
2. Every other entry MUST be under `segments/NNNN/`, where `NNNN` is the rank of
   the segment on four digits, starting at `0001`.
3. A path MUST be relative, separated by `/`, without an empty segment, `.` or
   `..`, without `\`, without a drive letter, and of 512 bytes at most in
   UTF-8.
4. Two entries MUST NOT bear the same name.
5. Only the compression methods "stored" (0) and "deflate" (8) are allowed.
6. ZIP encryption, ZIP64, archives on several disks, data descriptors and
   archive comments MUST NOT be used. Nothing MUST be found between two entries
   or after the end of the archive.
7. An archive holds 10,000 entries at most; an entry is 64 MiB at most once
   inflated, and the whole 512 MiB at most. An issuer MUST stay under these
   limits.
8. A reader MUST refuse an archive that breaks one of these rules, including a
   `mimetype` entry that is compressed or has an extra field. The limits are
   the same for everyone: a file must not be valid for one reader and refused
   by another.

These rules are strict on purpose: a file received from a third party is
hostile until proved sound, and two readers that do not understand an archive
the same way do not read the same file.

## 3. The segment

```
segments/0001/segment.json    the header
segments/0001/seals.json      the seals of the header, when the segment is sealed, and the receipts that date them
segments/0001/parts/…         the data, in JSON
segments/0001/files/…         the attached documents (PDF, images)
```

### 3.1 The header

`segment.json` is a JSON object in UTF-8, conforming to
[schema/segment.schema.json](schema/segment.schema.json):

| Field | Meaning |
| --- | --- |
| `aos` | The version of the core: `"0.2"` |
| `format` | `id`, `version`, and `profile` if there is one |
| `sequence` | The rank of the segment, equal to the number of its folder |
| `id` | A unique identifier of the segment, `urn:uuid:…` drawn at random |
| `createdAt` | The date and time of issue as the issuer declares them, in UTC, of the form `2026-06-30T15:00:00Z` (RFC 3339, always with `Z`, fractions of a second allowed) |
| `issuer` | The issuer: `name`, `country` (ISO 3166-1 alpha-2), `identifiers` |
| `producer` | The software that wrote the segment (optional) |
| `previous` | `null` for a first segment; otherwise what this segment follows (section 4) |
| `parts` | The list of the parts: `path`, `type`, `mediaType`, `size`, `digest` |

An identifier is written `{ "scheme": "dz:nif", "value": "…" }`. A scheme is
`<namespace>:<name>`, the namespace being a country (two letters), an
international numbering body that the registry lists, or `x-<vendor>` for a
number of the writer's own. The common
schemes are in [registry/identifier-schemes.json](../registry/identifier-schemes.json).
The identifier and the issuer defined here are what the common building blocks
build on ([common](../common/README.md), 2.2 and 2.7): a number accepted in a
header is accepted in a part, and the reverse.
Two identifiers designate the same number when their schemes are equal and
their values are, whitespace and case set aside.

**Reading the JSON.** Member names are exact, case included: `Issuer` is not
`issuer`. An object MUST NOT bear the same member name twice, and a reader MUST
refuse a header, a seals file or the protected header of a seal where that
happens. Without this rule, one reader would show the first value and another
the last, under the same valid seal. A date that does not have exactly the form
given is refused likewise.

### 3.2 The bytes prevail

A seal covers **the bytes of `segment.json` as they are in the archive**, and
the chain names the digest of those same bytes. There is no canonical form to
recompute: a tool MUST NOT read and then rewrite a header, and MUST copy a
received segment byte for byte. This holds whether the segment is sealed or
not: the header of an unsealed segment is already what its issuer will seal,
if it seals. This is a choice: canonical forms of JSON are a known source of
disagreement between implementations, and "seal what you write" leaves none.

One file of a segment may change after the segment was written: `seals.json`.
It appears when the segment is sealed afterwards (3.5), and it is rewritten
when a receipt is put beside a seal ([seal.md](seal.md), 6.3), the seals
themselves staying character for character. No header holds a digest of
`seals.json`: neither act touches the chain.

### 3.3 The parts

Every file of a segment other than `segment.json` and `seals.json` MUST be
listed in `parts`, with its size and its digest. The digest is written
`sha-256:<lowercase hexadecimal>` and covers the bytes of the file. SHA-256
MUST be accepted; SHA-384 and SHA-512 MAY be.

For the reader, a part is in one of three states:

| State | Meaning |
| --- | --- |
| intact | The file is there and its digest is the one of the header |
| altered | The file is there and its digest differs: the file is invalid |
| withheld | The part is listed but the file is not there: the holder did not give it |

A file present in a segment and absent from `parts` makes the file invalid:
nobody answers for it.

### 3.4 Withholding a part

The holder MAY remove parts from a file before giving it. The seals stay valid,
since they cover the digests and not the parts. The reader sees which ones
were withheld, by their path and their type. `segment.json` and `seals.json`
cannot be withheld.

Two consequences to know.

**The existence of a part shows even when it is withheld.** A format SHOULD
NOT define a part whose mere presence reveals something about the person.

**The digest of a withheld part stays in the header.** Whoever can guess what
the part holds can write the guess out and compare its digest with the one of
the header: a right guess is confirmed. This is practical whenever a part is
predictable: a payslip that resembles the one of the month before, an identity
whose name and date of birth the reader already knows. It needs the bytes
exactly, which a reader that knows the program that wrote the file can
reproduce.

1. A part that may be withheld and whose content could be guessed SHOULD
   carry a **salt**: a random value of at least 128 bits, written by the
   writer of the part, which states nothing. With it, no guess can be
   confirmed. A salt is drawn anew for each part and never used twice.
2. The salt is **in the part**, not in the header: the header is given with
   every copy, and a salt written there would be given with it. In a part in
   JSON it is the member `salt`, whose form the common blocks define once
   ([common](../common/README.md), 1, rule 8). Each format says which of its
   parts a writer gives one.
3. A salt protects what is written **from the day it is written**. A part
   already sealed without one cannot be given one: its digest is under the
   seal.
4. **Attached files are not covered.** Their bytes are not written by the
   format, and nothing can be added to them. A scan or a signed PDF varies
   enough from one copy to the next that guessing its bytes is not realistic;
   a document that a program prints from data alone, the same bytes for the
   same data, can be guessed like a part. A writer that attaches such a
   document to a file meant to be shared in pieces SHOULD know it, and a
   format MAY tell it what to do.

### 3.5 Sealed or not

A segment is in one of three states. The first two are both conforming; they
do not have the same worth.

| State | What is in the segment | What it means |
| --- | --- | --- |
| **sealed** | `seals.json`, with at least one seal of the issuer that verifies, and no seal that fails ([seal.md](seal.md), 4) | The holder of a key answers for these bytes |
| **unsealed** | No `seals.json` | Nothing proves who wrote the segment, nor that it was not changed |
| **invalid** | `seals.json`, malformed, or with a seal that fails, or without a valid seal of the issuer | The file is invalid |

1. A segment that is not sealed MUST NOT have a `seals.json`. A `seals.json`
   whose list is empty is malformed: "no seal" is said by the absence of the
   file, never by an empty one.
2. A reader MUST NOT treat a segment whose seals fail as an unsealed segment.
   A seal that is there and does not hold is an error.
3. The digests of the parts are checked the same way in the three states. In
   an unsealed segment they catch an accident, not a forger: whoever changes a
   part can change its digest in the header too.
4. The issuer of a segment MAY seal it after having written it, as long as it
   is the last of the file ([seal.md](seal.md), 2.1). The header is not
   touched: `seals.json` is added beside it.

A format MAY say that a file of a given use is expected to be sealed. It MUST
NOT make the absence of a seal a format error: that would bring back, under
another name, the obligation to seal in order to adopt.

## 4. The chain

The segment of rank *n* > 1 bears in `previous`:

| Member | Meaning |
| --- | --- |
| `sequence` | The rank *n* − 1 |
| `digest` | The digest of the header of that segment |
| `sealing` | What the writer of this segment found of the seals of that one: `sealed`, `unsealed` or `not-checked` (4.1) |
| `checkedAt`, `seals` | Optional: when it looked, and what it found of each seal (the key, whether the seal verified, whether the key was known to it) |

Since each header holds the digests of its parts and the digest of the header
before it, the seal of a segment covers, step by step, everything that
precedes.

What an issuer that seals answers for:

- **its own data**;
- **the fact that it added its segment after this precise chain**, as it
  received it, with the seals it says it found.

It does not answer for the accuracy of what the others wrote.

The segments present in a file MUST follow each other without a gap. Only the
start may be missing: a segment absent in the middle breaks the chain.

The reader says of the chain that it is:

| State | Meaning |
| --- | --- |
| complete | It starts at rank 1 and each segment follows the previous one |
| incomplete | The start is missing: the first segment present names one that is not there |
| broken | A segment does not follow the one that precedes it in the file: the file is invalid |

A reader SHOULD point out a segment dated before the one it follows: that is
possible only if a date is wrong.

### 4.1 What a segment says of the seals before it

Since a seal is a file beside the header, removing it changes no digest. So
that a seal cannot be removed from the middle of a file unnoticed, each segment
records what its writer found:

| `previous.sealing` | The writer found | Who writes it |
| --- | --- | --- |
| `sealed` | At least one seal of the issuer of the previous segment, which verified, and no seal that failed | A writer that verifies seals |
| `unsealed` | No `seals.json` | Any writer |
| `not-checked` | A `seals.json`, which it did not verify | A writer that does not verify seals (section 8, level 1) |

1. A writer MUST record one of these three values. It records what verifies,
   not what it believes: whether the key is known to it does not enter into
   `sealing` (that is what the optional `seals` are for).
2. A writer that verifies seals MUST NOT add a segment after one whose state
   is invalid.
3. A reader that finds a segment without `seals.json`, while the next segment
   records `sealed` or `not-checked` for it, MUST report an error: a seal was
   removed. The file is invalid.
4. A reader that finds seals on a segment for which the next one records
   `unsealed` reports it as a remark, not an error: the segment was sealed
   after the next one was added. Its seal is judged like any other.

### 4.2 Under a seal

A segment is **under a seal** when it is sealed, or when a later segment of the
file is under a seal and follows it without a break. An unsealed segment that a
sealed one follows cannot have changed since that later seal was set: the
later seal fixes it, without saying who wrote it.

### 4.3 Limits

Nothing in a file says that a more recent segment exists. A holder can give an
old version of their file, without the last segment, and it will be valid. The
dates of each segment show it to whoever reads them; only an outside registry
could detect it, and the standard does not impose one.

For the same reason, **the seal of the last segment can always be removed**:
no later segment says it was there. The file then reads as a file whose last
segment is unsealed. Whoever needs a sealed file refuses one that is not.

A statement protects only as far as it is itself under a seal. What a segment
records in `previous.sealing` can be rewritten by anyone if that segment, and
all those after it, are unsealed. In a file that bears no seal at all, nothing
is protected.

## 5. What a reader says

A reader never answers with a single word. It says:

| Answer | Values | Meaning |
| --- | --- | --- |
| **valid** | yes, no | The file is well formed and nothing in it contradicts anything. It says nothing about who wrote the file |
| **sealed** | all, some, none; or not-checked | How many of the segments present are sealed. `not-checked` is the answer of a reader that does not verify seals and met some |
| **integrity** | intact, unproven, broken | intact: every segment is under a seal (4.2) and nothing was changed. unproven: nothing contradicts anything, and at least one segment is under no seal. broken: something was changed, or seals do not hold |
| **chain** | complete, incomplete, broken | Section 4 |
| **origin** | known, unknown, refused | Who sealed, as far as the verifier knows ([seal.md](seal.md), 5). A file that holds an unsealed segment never has a known origin |

1. A reader MUST NOT present a file as verified, trusted or authentic on the
   strength of `valid` alone. Whenever it shows that a file is valid, it MUST
   show in the same place how much of it is sealed.
2. For each unsealed segment, a reader MUST say that nothing proves who wrote
   it or that it was not changed.
3. A reader that does not verify seals MUST say, for each segment that bears
   seals, that they were not checked. It MUST NOT show such a segment as sealed
   or verified: for it the segment is under no seal, integrity is unproven at
   best and origin is unknown.
4. A file is invalid when the container, a header, a part, the chain, a seal
   or the evidence beside a seal is in error. An unsealed segment is not an
   error.
5. For each seal it verified, a reader says whether the **time** of the seal
   is proven, and by which directory, or only declared by its issuer
   ([seal.md](seal.md), 6). It MUST NOT show a declared date as a proven one.
6. The five answers are those of the core: a reader gives them for a file of
   any format, including one whose rules it does not hold (a format that
   entered after the reader was written, a vendor's own, or a tool that reads
   the container and the seals only). Such a reader MUST say that **the
   content of the file was not checked**, and MUST NOT present the file as
   valid as to what its parts say: for it, `valid` means that the container,
   the headers, the digests, the chain and the seals are sound, and nothing
   more. In its report this is the field `content`, whose value is
   `not-checked`, and the warning `content-not-checked`. A reader that holds
   the rules of the format applies them, reports `content` `checked`, and
   their errors make the file invalid.

What a reader found is a list of **findings**, each with a level, a code, a
message and the segment it is about. An error makes the file invalid; a
warning does not. The code is what programs compare and what the test vectors
hold; the message is each implementation's own words. Every code that a reader
of the core, of the seals, of the common blocks or of a format can report is
listed, with its level and the section that states its rule, in
[registry/findings.json](../registry/findings.json). A code has one level:
what could be an error or a warning is two codes.

What a receiving party accepts is its own decision: software that imports an
unsealed file SHOULD keep, and show, that the data came unsealed.

## 6. The versions

- `aos` is the version of the core, `format.version` that of the format. They
  evolve separately.
- A version is written `major.minor`. A minor change adds without breaking: a
  reader of version 1.2 reads a 1.3 file, ignoring what it does not know. A
  major change may break.
- Before 1.0, anything may change from one version to the next.
- A file may hold segments of different versions: each segment is read with
  the version it declares. Nobody converts another's segment, since converting
  it would break its seal.

**From 0.1 to 0.2** ([proposal 0001](../proposals/0001-sealing-apart-from-the-format.md)).
Core 0.1 required every segment to be sealed. Core 0.2 makes the seal an act
apart: a segment may be unsealed (3.5), each segment records what it found of
the seals before it (4.1), and a reader says how much of a file is sealed
(5).

- A writer of 0.2 writes `"aos": "0.2"` and `previous.sealing`.
- A reader of 0.2 reads a header that declares `"0.1"` by the rules of 0.2. In
  such a header `previous.sealing` may be absent: nothing was recorded, and
  the removal of the seal of the segment before it cannot be detected.
- A reader of 0.1 refuses a header that declares `"0.2"`. That is the wanted
  behaviour: it would otherwise show as valid, in the old sense, a file that
  may not be sealed.

**Seals and trust 0.3** ([proposal 0002](../proposals/0002-the-time-of-a-seal.md)).
The documents [seal.md](seal.md) and [trust.md](trust.md) share one number,
apart from that of the core: what a file holds and what a verifier must do no
longer change together. Seals 0.3 defines the proof of the time of a seal, a
receipt kept beside the seal in `seals.json`, and makes one rule of
verification stricter: the seal of a revoked key is believed only with such a
proof.

- **The core stays 0.2.** Nothing changes in `segment.json`: a writer still
  writes `"aos": "0.2"`, and a file with receipts and a file without them are
  files of the same core. A header does not say which version of the seals
  its issuer followed: a forger would write the one that suits them. The
  stricter rule therefore applies to every file, whatever its header says.
- A reader that follows seals 0.2 and meets a receipt leaves it where it is
  and does not count it: the place was reserved, and nothing in it is covered
  by a seal. It judges the file by the declared date, as it did. It is less
  strict than a reader of 0.3 on one point only, the seal of a revoked key,
  which it still believes when the declared date is earlier than the
  revocation.
- A reader of level 1 says nothing of receipts: it did not check the seals
  they lie beside.

## 7. The extensions

- A part type of a vendor's own is written `x-<vendor>.<name>`. A reader that
  does not know it keeps it as it is and says so.
- An identifier scheme of a vendor's own is written `x-<vendor>:<name>`, a
  vocabulary code of a vendor's own `x-<vendor>-<name>`.
- A format MUST NOT change the container, the header, the digests or the
  seals.

## 8. Conformance

An implementation declares one of two levels of adoption. Both conform; the
level says what the software does with seals.

| Level | The software | It MUST |
| --- | --- | --- |
| **1. Format** | Reads and writes the container, the headers, the parts and the chain. Does not handle keys | Write unsealed segments only; record `unsealed` or `not-checked` for the segment it follows; leave the seals of the others in place, byte for byte; say of every seal it meets that it was not checked; detect a removed seal (4.1, rule 3), which needs no cryptography |
| **2. Seals** | Does what level 1 does, and seals and verifies ([seal.md](seal.md), [trust.md](trust.md)) | Verify every seal; record `sealed` or `unsealed` for the segment it follows; give the five answers of section 5; check the receipts beside the seals, say of each seal whether its time is proven or declared, and judge the key by that time ([seal.md](seal.md), 6; [trust.md](trust.md), 3.1); leave the receipts of the others in place when it copies a segment |

An implementation of level 2 says which version of the seals it follows. One
that seals SHOULD be able to have its seals witnessed; one that only verifies
needs nothing more than the key of the directories it believes.

The level says nothing of formats. An implementation says which formats it
holds the rules of ([registry/implementations.json](../registry/implementations.json));
of a file of any other format it reads what its level reads, and says that the
content was not checked (5, rule 6). A tool that only seals and verifies holds
the rules of no format, and conforms.

An implementation conforms at its level if it judges the example files of each
format it holds the rules of as the reference implementation does at that
level, gives for the example files of the other formats the answers of the
core with `content` `not-checked`, and refuses the
files that the tests of `impl/js/test/` build to be refused. The verdict
expected of each example is listed with the examples of the format.
