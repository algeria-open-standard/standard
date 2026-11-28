# AOS Seals 0.3

Status: draft. The words MUST, MUST NOT, SHOULD, SHOULD NOT and MAY have the
meaning of RFC 2119.

This document says how an issuer seals a segment, how a seal is verified, and
how the time of a seal is proved. Knowing **whose** key a seal was made with is
another question, treated in [trust.md](trust.md).

Sealing is apart from writing: a segment may be exchanged without a seal
([core.md](core.md), 3.5). This document is what an implementation of level 2
adds to the core ([core.md](core.md), 8).

**Since 0.2** ([proposal 0002](../proposals/0002-the-time-of-a-seal.md)).
Section 6 defines the proof of the time of a seal: a receipt of the key
directory that witnessed it, kept beside the seal. Nothing changes in
`segment.json`, whose header still declares core `0.2`. What changes is what a
verifier does: the seal of a key that was revoked is believed only with such a
proof (6.5). This document and [trust.md](trust.md) share one number, apart
from that of the core ([core.md](core.md), 6).

## 1. Seal and signature

Algerian law distinguishes two acts (loi n° 26-02, art. 2; the official
editions are Arabic and French, Journal officiel n° 14 of 18 February 2026, and
the English below is our translation):

- the **electronic seal**, created by a legal person, "to guarantee the origin
  and the integrity" of the data;
- the **electronic signature**, created by a natural person.

A company that seals what it issues therefore affixes a **seal**. That is the
ordinary case of the standard. A natural person may add their signature to it (a human
resources officer, for example): the mechanics are the same, only the field
`aosKind` changes.

## 2. What is sealed

A seal covers the bytes of `segment.json`, as they are in the archive
([core.md](core.md), 3.2). The header holds the digest of each part and that of
the previous header: sealing the header is sealing the whole segment and its
attachment to the chain.

### 2.1 At once, afterwards, or not at all

The header of a segment is written once, by the software that issues it. The
seal is set on those bytes:

- **at once**, by the software that writes the segment, if it holds the key;
- **afterwards**, by another tool: the issuer takes the file its software
  wrote unsealed, and seals the last segment with a key that this software
  never saw. This is what lets the private key stay on the premises of the
  company while its payroll software runs elsewhere;
- **not at all**: the file stays an exchange of data, which proves nothing.

Sealing afterwards obeys four rules:

1. Only the last segment of a file is sealed afterwards. An earlier one is
   already followed by a segment that records it as unsealed
   ([core.md](core.md), 4.1).
2. `segment.json` MUST stay byte for byte what it was. The tool adds
   `seals.json` and touches nothing else, in that segment or in the others.
3. The tool MUST refuse a segment that already bears seals, and SHOULD refuse
   one whose parts do not match its header: its seal would answer for a header
   that its own parts contradict.
4. The date of the segment stays the one its header declares. The seal does
   not say when it was set: whoever seals has the seal witnessed right after
   (section 6), and that is what dates it.

With Ed25519 a signature has a single value: a segment sealed afterwards is
then the same bytes as the segment sealed at once.

**A tool may seal what it does not check.** The seal answers for the bytes of
the header, whatever the parts say, and a sealing tool need not hold the rules
of the format it seals: the content is checked where the segment is written.
A tool that seals a file whose content it did not check ([core.md](core.md),
5, rule 6) MUST say so to the person before the seal is set (it verified the
container and the digests, not what the parts say), and MUST NOT present the
sealed file as checked. Whoever seals answers for what the file says: that it
was not checked by the tool takes nothing from that.

The reference tool: `aos add` writes an unsealed segment, `aos seal file
--key key.json --out sealed` seals the last one.

## 3. The form

`seals.json` follows the general JSON serialization of JWS (RFC 7515, 7.2.1),
with the payload detached (RFC 7515, appendix F): the member `payload` is
absent, the payload is the file `segment.json`.

```json
{
  "signatures": [
    { "protected": "<protected header, base64url>", "signature": "<base64url>" }
  ]
}
```

The signing input is that of JWS:
`ASCII(protected) || "." || BASE64URL(bytes of segment.json)`.

Any JWS library therefore verifies an AOS seal. This is intended: a vendor that
adopts the standard writes no cryptography.

### JWS and the key pair

An AOS seal **is** a signature made with a private key and checked with a
public key: the issuer signs with its private key, everyone verifies with its
public key. JWS is not another mechanism, it is the standard envelope that
stores this signature in a file: which algorithm, which key, which bytes, in
which order. Without a common envelope, each vendor would store the same
signature its own way and none would read another's.

Two points, because the confusion is frequent:

- **signing is not encrypting.** Encrypting hides a content from those who do
  not have the key; signing proves who issued it and that it has not changed,
  without hiding anything. A seal does not make the file secret;
- **nothing is "encrypted" with the private key.** That picture comes from RSA
  and holds for no modern algorithm. Ed25519 and ECDSA are signature
  algorithms: they encrypt nothing.

### 3.1 The protected header

| Parameter | Value |
| --- | --- |
| `alg` | `EdDSA` or `ES256` |
| `typ` | `aos-seal+jws` |
| `kid` | The thumbprint of the public key: RFC 7638, SHA-256, base64url |
| `jwk` | The public key, and it alone |
| `aosKind` | `seal` (legal person) or `signature` (natural person) |
| `aosRole` | `issuer` for the issuer of the segment |
| `x5c` | Optional: the X.509 certificate chain, when the key is certified by a provider |

All these parameters are required, except `x5c`. Everything above is covered by
the seal. The unprotected member `header` holds evidence added afterwards
(`aosEvidence`, see 6): nothing it holds is covered, and a verifier MUST NOT
rely on it to decide whether the seal is valid. Evidence says **when** a seal
was made, never whether it holds.

### 3.2 The algorithms

| `alg` | Algorithm | Requirement |
| --- | --- | --- |
| `EdDSA` | Ed25519 (RFC 8032, RFC 8037) | Every verifier MUST verify it. It is the default choice for sealing. |
| `ES256` | ECDSA P-256 with SHA-256 (RFC 7518) | Every verifier MUST verify it. For keys held in hardware and for X.509 certificates. |

No other algorithm is allowed in 0.3. In particular `none`, the symmetric
algorithms (`HS256`…) and RSA with PKCS#1 v1.5 padding are refused. The list is
closed: it grows by a revision of the standard, never by the content of a file.

Ed25519 is preferred because its signatures are deterministic (no randomness at
signing, so no key leak through a bad generator) and it has no parameter to
choose badly.

A segment MAY bear several seals. That is what will allow an old segment to be
sealed again with a more recent algorithm without rewriting it, the day an
algorithm weakens (see 7).

## 4. Verifying a seal

For each entry of `signatures`, a verifier MUST, in this order:

1. decode the protected header; refuse if it is not a JSON object, or if it
   bears the same member twice;
2. refuse if `typ` is not `aos-seal+jws`, if `aosKind` is neither `seal` nor
   `signature`, or if `aosRole` is missing: nothing is assumed in the seal's
   place;
3. refuse if `alg` is not in the list of 3.2;
4. refuse if the header bears `crit`;
5. refuse if `jwk` is absent or carries a private key (`d`);
6. refuse if `alg` is not the algorithm of the type of the key (an Ed25519 key
   verifies `EdDSA` only): the algorithm is never left to the choice of the
   file;
7. refuse if `kid` is not the thumbprint of `jwk`;
8. verify the signature over the JWS signing input, with the bytes of
   `segment.json` read in the archive.

A segment is **sealed** if it bears at least one valid seal of kind `seal` and
of role `issuer`, and no seal that fails these steps. A segment whose
`seals.json` is malformed, holds a seal that fails, or holds no valid seal of
the issuer is **invalid**. A segment without `seals.json` is **unsealed**: it
is not an error, and there is nothing to verify ([core.md](core.md), 3.5).

What these steps establish: **the bytes of the header are those that the holder
of this key sealed.** Nothing more. A forger can remake a file and seal it with
their own key: the cryptography will be right. It is the next step, that of
trust, that unmasks them.

The evidence beside a seal is read after these steps, and only for a seal that
passed them (6.4). It does not enter into the state of the segment: a seal
that holds stays a seal that holds, whatever lies beside it.

## 5. What a verifier says

Before anything, how much of the file is sealed: all of its segments, some,
none. Then three questions, three separate answers. A tool MUST NOT merge them
into a single "valid" ([core.md](core.md), 5).

| Question | Answers |
| --- | --- |
| **Integrity**: was anything changed? | intact, unproven, broken |
| **Chain**: do the segments follow each other, and is the start there? | complete, incomplete, broken |
| **Origin**: who sealed, as far as the verifier knows? | known, unknown, refused |

Integrity is intact only when every segment is under a seal: sealed itself, or
followed without a break by a segment that is ([core.md](core.md), 4.2). When
a segment is under no seal, nothing contradicts anything and nothing is
proved: integrity is unproven. Origin is known only when every segment bears a
seal whose key the verifier knows as that of its issuer; an unsealed segment
has no origin, whatever the keys the verifier holds.

"Origin unknown" is not an error: the file is intact, but the verifier does not
know the key. "Origin refused" is one: the key is known and does not belong to
the issuer the segment names, or it was outside its validity at the time of
the seal, or it was revoked and nothing proves that the seal was made before
(6.5).

For each seal, a verifier also says whether its time is **proven**, and by
which directory, or only **declared** (section 6).

## 6. Time

`createdAt` is the date the issuer declares. It is worth what the issuer's word
is worth. This matters in one precise case: if a key is compromised, whoever
stole it can seal a forgery and backdate it to a time when the key was valid.

The answer is a proof made by a third party that the seal existed at a given
time. It is joined to the seal, in `header.aosEvidence`. One kind of proof is
defined: the **receipt** of a key directory that witnessed the seal and wrote
it in its public log ([trust.md](trust.md), 5.8). The place stays open to
others, such as an RFC 3161 timestamp token of a timestamping provider: a
verifier leaves evidence of a type it does not know where it is, says that it
did not count it, and does not refuse the file for it.

### 6.1 Declared or proven

The time of a seal is in one of two states:

| State | Where it comes from | What it is worth |
| --- | --- | --- |
| **declared** | `createdAt`, in the header of the segment | The word of whoever sealed |
| **proven** | A valid receipt of a directory the verifier believes | That directory saw the fingerprint of the seal at that time: the seal existed by then |

A proven time is not the time the seal was made: it is a time at which it
already existed. It can only be later than the true one.

A third state exists for one verifier only: **received**, when that verifier
believes the seal of a revoked key on its own record of having received it
before the revocation ([trust.md](trust.md), 3.2). It is worth something to
that verifier alone, and is never written into a file.

### 6.2 The fingerprint of a seal

What a directory witnesses is one seal, by its fingerprint:

```
fingerprint = "sha-256:" || lowercase hexadecimal of SHA-256( ASCII(protected) || "." || ASCII(signature) )
```

where `protected` and `signature` are the two strings of the entry of the seal
in `seals.json`, character for character as they are written there (base64url,
without padding). The fingerprint therefore covers the signature value and the
protected header, which names the key; it covers nothing of the segment. This
is the model of the signature timestamp of JAdES (ETSI TS 119 182-1), which
covers the signature and not the data.

For the seal of `amine-benali-2026.hr` in the examples of `.hr`, the
fingerprint is
`sha-256:f805d629d9ab45fa9fe39fabf3d7ad8a4c31c352580888bf9e87b0c0dd4900bf`.

A directory receives this fingerprint, signed by the key that made the seal. It
never receives the file, the header, a part, or anything about the person the
file is about.

### 6.3 The receipt, beside the seal

The receipt is kept with the seal it witnesses:

```json
{
  "signatures": [
    {
      "protected": "<protected header, base64url>",
      "signature": "<base64url>",
      "header": {
        "aosEvidence": [
          { "type": "aos-witness", "receipt": "<the receipt: a JWS in compact serialization>" }
        ]
      }
    }
  ]
}
```

1. An evidence is an object that says its `type`. For the type `aos-witness`
   it holds `receipt` and nothing else.
2. The receipt is the one the directory answered, character for character
   ([trust.md](trust.md), 5.8.2).
3. A seal MAY bear several receipts, of one directory or of several.
4. Whoever adds a receipt rewrites `seals.json` and MUST leave `protected` and
   `signature` as they were, in every entry. `segment.json`, the parts and the
   other segments are not touched: no header holds a digest of `seals.json`,
   so a receipt changes nothing in the chain, and a file that differs from
   another only by a receipt holds the same segment.
5. A tool SHOULD refuse to keep a receipt that is not of the seal it is put
   beside (6.4, steps 1 to 3).

### 6.4 Checking a receipt

For each evidence of type `aos-witness` beside a seal that verified, a
verifier MUST, in this order:

1. read the receipt as a JWS in compact serialization, and decode its protected
   header and its payload as JSON objects, refusing an object that bears the
   same member twice;
2. check that `typ` is `aos-witness+jws`, that `alg` is in the list of 3.2,
   that the header bears no `crit`, and that the payload has the members of
   [trust.md](trust.md), 5.8.2, in their form;
3. check that `fingerprint` is the fingerprint of this seal (6.2) and that
   `kid` is the `kid` of its protected header;
4. look for the key the header of the receipt names (`kid`) among the keys of
   the directories it believes ([trust.md](trust.md), 2.1);
5. verify the signature of the receipt with that key, whose type MUST be the
   one of `alg`.

| Outcome | What the verifier says | Finding |
| --- | --- | --- |
| Step 1, 2 or 3 fails: the receipt is malformed, or is of another seal | The file is invalid | error `witness-invalid` |
| Step 4 finds no key: the receipt is of a directory this verifier does not know | The receipt is not counted; it is no error | warning `witness-unknown` |
| Step 5 fails: the directory is known and its seal on the receipt does not hold | The file is invalid | error `witness-invalid` |
| All pass | The time of the seal is proven: `witnessedAt` | |

A `header` that is not an object, an `aosEvidence` that is not a list, or an
evidence that does not say its type, is an error `witness-invalid`. An evidence of another type is reported
as a warning `evidence-unknown`.

`witness-invalid` makes the file invalid and its integrity broken: something
in `seals.json` is not what it claims to be. It does not change the state of
the segment, which stays sealed if its seals hold.

When several receipts pass, the **earliest** `witnessedAt` is the proven time
of the seal.

A verifier MAY also check a receipt against the public log of the directory
([trust.md](trust.md), 5.8.3). The receipt verifies without it, offline, with
the public key of the directory alone.

### 6.5 Which time counts

The time of a seal is the proven time when there is one, and the declared date
otherwise. It is this time that a verifier compares with the validity and the
revocation of the key ([trust.md](trust.md), 3.1):

1. **The key was revoked.** The seal is believed only if its time is proven
   and falls before the date from which the key is revoked. Without a receipt
   the seal is **not believed, whatever date its segment declares**: the
   origin is refused (`origin-revoked`). This is what closes backdating: the
   date written by whoever holds a stolen key is worth nothing. It supersedes
   0.2, where such a seal was believed with a remark. A verifier that itself
   received the seal before the revocation may believe it on that record, for
   itself only ([trust.md](trust.md), 3.2).
2. **The key was replaced, not revoked** (it has an end of validity). The
   declared date still serves when there is no receipt: nobody is suspected of
   having held the key. The verifier says that this date is the issuer's word
   (`origin-note`).
3. **The key is in use.** The declared date serves, and the verifier says of
   the seal that its time is declared.
4. With a proven time, the declared date plays no part in these comparisons.

When a segment declares a date more than **300 seconds** later than the proven
time of its seal, the verifier reports it (warning `declared-after-proven`):
the seal existed before the date its own header gives, so that date is wrong.
A declared date earlier than the proven time is ordinary: a seal may be
witnessed long after it was set.

### 6.6 When a seal is witnessed

1. Software that seals SHOULD have the seal witnessed at once, by the
   directory where its key is published. The reference tool: `aos witness
   file --key key.json --directory https://… --out witnessed`.
2. A seal MAY be witnessed later, on any segment of a file and not only the
   last: the receipt then proves only that the seal existed on that later day.
   A directory witnesses only for a key it still believes (not replaced, not
   revoked): the holder of a key SHOULD NOT wait.
3. The request is signed with the key that made the seal
   ([trust.md](trust.md), 5.8.1). Software that holds no key cannot ask: the
   tool that seals does.
4. A file without a receipt is a conforming file, and so is a seal: its time
   is declared.

### 6.7 What a receipt does not prove

- **The directory is believed for the time it writes.** Its public log lets
  anyone catch it rewriting an entry after the fact; it does not prevent a
  wrong clock, nor a directory that writes a false time on the day itself.
- **A seal made with a stolen key before its revocation.** Whoever copied a
  key can seal a forgery and have it witnessed while the key is still active.
  The receipt then places the forgery before the revocation, unless the holder
  sets the date from which the key is revoked early enough to cover it
  ([trust.md](trust.md), 3). A directory shows the holder of a key every
  receipt given for it: that is how a holder learns of seals it did not make.
- **The content.** A receipt proves that this seal existed by that time. It
  says nothing of the truth of what the segment holds, nor of when its data
  were written.
- **A receipt can be removed.** It is not covered by the seal. The time then
  reads as declared: for the seal of a key in use that changes nothing, for
  the seal of a revoked key it turns a believed seal into a refused one, never
  the reverse.

## 7. Duration

A career file is read for forty years. Three things wear out before that:

- **keys expire and are replaced.** An old key stays verifiable as long as its
  history (periods of validity, revocation) stays published. A key MUST NOT be
  erased from a directory, only closed;
- **companies disappear.** What a later issuer found of the earlier seals
  (`previous.seals`) and the proofs of date stand in for memory;
- **algorithms weaken.** A segment can receive an additional seal of a more
  recent algorithm, or a proof of date that establishes that the original seal
  existed before its algorithm was broken. The list of 3.2 is made to grow,
  including towards algorithms that resist quantum computing when they are
  standardised in JWS.

## 8. Keeping keys

1. A private key is created by its holder, on a machine the holder controls,
   and does not leave it. Nobody creates another's key.
2. A key that seals in the name of a company SHOULD be held in hardware from
   which it cannot be extracted (security module, card, key management
   service).
3. When an online service seals for its customers, each customer has its own
   key, held apart from the others, and the service MUST NOT be able to seal
   for a customer without an act of that customer. The field `producer` of the
   header says which software sealed.
4. A key suspected of being compromised is revoked at once, with the date from
   which it must no longer be believed. That date is set at the earliest
   moment the key may have been copied, not at the day the doubt arose: every
   seal witnessed from that date on is refused (6.5), and the seals witnessed
   before it stay believed.
5. A key has a lifetime, which its holder sets and publishes with it. It is
   replaced before its term, and the old one stays published as closed.

## 9. Threats and answers

| What someone attempts | What stops it |
| --- | --- |
| Changing a datum of a part | The digest of the part in the header |
| Changing the datum and the digest | The seal of the header |
| Remaking the file and sealing it with their own key | Trust: the key is not that of the issuer named |
| Sealing with their real key a segment in another's name | The issuer named must be the holder of the key |
| Adding a file to a sealed segment | Every file of a segment must be listed in the header |
| Replacing or moving a segment | The digest of the previous one in each header |
| Removing the first segment | Detected: the chain is said to be incomplete |
| Removing the last segment | **Not detected** by the file alone ([core.md](core.md), 4.3) |
| Removing the seal of a segment that another one follows, to pass a changed file off as one that was never sealed | The next segment records that the seal was there ([core.md](core.md), 4.1); the change itself breaks the chain |
| Removing the seal of the last segment | **Not detected**: the file reads as unsealed at its end. Whoever needs a sealed file refuses it |
| Presenting an unsealed file as a verified one | The reader never says "valid" alone: it says how much is sealed, and that nothing is proved of an unsealed segment |
| Rewriting an unsealed segment | **Not detected**, unless a later segment is sealed: its seal then fixes what it followed |
| Emptying `seals.json` instead of removing it | An empty or malformed seals file is an error, not an unsealed segment |
| Having a weak algorithm or `none` chosen | The closed list, and the algorithm tied to the type of the key |
| Slipping in two entries of one name, a path that leaves the archive, an archive that inflates | The rules of the container ([core.md](core.md), 2) |
| Backdating with a stolen key, once the key is revoked | The seal of a revoked key is believed only with a receipt that places it before the revocation (6.5): a date written in a header is not enough |
| Sealing with a stolen key and having the seal witnessed before the holder revokes | **Not stopped by the receipt alone**: the holder sees in the directory the receipts it did not ask for, and sets the date of the revocation before them (6.7) |
| Putting the receipt of one seal beside another | The receipt names the fingerprint of the seal it witnessed (6.4) |
| Making a receipt oneself | It must bear the seal of a directory the verifier believes; any other is not counted |
| Removing a receipt | The time reads as declared: a seal of a revoked key is then refused, never the reverse (6.7) |
| A directory that writes a false time, or rewrites its log | Rewriting is caught by whoever kept a copy of the log; a false time on the day itself is **not detected** (6.7) |
| Learning from the directory who seals, and how often | The public log names neither the key nor its holder for a witnessed seal; the directory itself knows, and answers for it ([trust.md](trust.md), 5.8.4) |
| Finding what a withheld part holds, by trying likely contents against its digest in the header | A salt in the part: a random value of 128 bits at least, which makes every guess fail ([core.md](core.md), 3.4). **Not stopped** for a part written without one, nor for an attached file that a program prints the same from the same data |
| Sealing a file whose content is wrong with a tool that does not hold the rules of its format | **Not stopped by the tool**, which says that it did not check the content (2.1). A reader that holds the rules refuses the file: a seal makes nothing true |
| Reading an intercepted file | **Nothing yet**: the file is in clear |
