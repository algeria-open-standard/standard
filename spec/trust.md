# AOS Trust 0.3

Status: draft. The technical choices are to be validated by the adopters, the
points of law by a jurist.

A valid seal says that a segment was sealed by the holder of a key. This
document deals with the questions that remain: **whose key is it**, and **was
the key still to be believed when the seal was made?**

**Since 0.2** ([proposal 0002](../proposals/0002-the-time-of-a-seal.md)). The
key directory witnesses seals (5.8): it writes the fingerprint of a seal in
its public log with the time, and gives a receipt. The seal of a key that was
revoked is believed only with such a receipt (3.1). This document shares its
number with [seal.md](seal.md), apart from that of the core.

The question arises only for a segment that bears a seal. A segment may be
exchanged without one ([core.md](core.md), 3.5): section 2 says where that
stands.

## 1. The legal framework

The text in force is **loi n° 26-02 of 17 February 2026** setting the general
rules on trust services for electronic transactions and on electronic
identification (Journal officiel n° 14 of 18 February 2026, page 6). It repeals
loi n° 15-04 of 1 February 2015 (art. 115). What follows was read in the
Journal officiel; the application texts were not read. The official editions
are Arabic and French: the English below is our translation, and the article
numbers are the reference.

| What the law says | Article |
| --- | --- |
| The electronic seal is created by a legal person, "to guarantee the origin and the integrity" of the data; the signature, by a natural person | 2 |
| An **advanced** seal is linked to its creator in a unique way, allows the creator to be identified, makes any modification detectable, and is created with data that the creator "can, with a high level of confidence, use under its control" | 4 |
| A **qualified** seal rests in addition on a qualified certificate and a qualified creation device | 5 |
| Only the qualified signature is treated as equal to a handwritten signature | 7 |
| The qualified seal benefits from a presumption of integrity and of accuracy of origin | 8 |
| A seal or a signature cannot be deprived of its legal effect nor refused in court on the sole ground that it is electronic or that it does not meet the requirements of the law | 16 |
| The provision of trust services in the economic domain is subject to an authorisation of the authority, delivered per service, with a specification of obligations | 33 |
| Providing trust services to the public without authorisation is punished by one to three years of imprisonment and a fine of one to five million dinars | 104 |

The law counts among trust services "the methods of creation and management" of
the electronic seal and of the electronic timestamp (art. 2, 14°), and calls
electronic seal certificate the "electronic document that associates the
validation data of an electronic seal with the creator of the seal and confirms
its name" (art. 2, 4°).

### What this imposes on the standard

1. **An AOS seal aims at the advanced level of article 4.** It is admissible as
   evidence (art. 16). It does not have the presumption of article 8, reserved
   for the qualified seal.
2. **The standard must be able to carry a qualified seal.** That is the role of
   the parameter `x5c` and of the algorithm `ES256` ([seal.md](seal.md), 3): a
   company that holds a certificate from an authorised provider seals with it,
   and its seal then has all the force the law gives it.
3. **The key directory must be placed with respect to this law before it
   opens.** It creates no key. But it validates companies and publishes the
   link between each one and its key, which is close to what the law calls a
   seal certificate. Whether running it requires the authorisation of article
   33 is a question of law that this document does not settle: it is to be put
   to a jurist and to the authority. The standard does not depend on the
   answer: levels T1, T2 and T4 work without a directory.
4. **Nobody creates another's key.** Article 4 asks that the creator of the
   seal keep its creation data under its control. A body that made the private
   keys of companies would have had them in its hands: no seal made with them
   could prove its origin any more.
5. **Sealing is apart from the format.** The articles above speak of seals and
   of signatures. A segment without a seal bears neither: the standard claims
   nothing for it under these articles, and what such a file is worth as a
   plain document is not a question this text settles. Software that only
   reads and writes the format creates and manages no seal; the company seals
   with its own key, on its own premises ([seal.md](seal.md), 2.1 and 8).
6. **Witnessing a seal dates it, and the law names the electronic timestamp.**
   Article 2, 14° counts "the methods of creation and management" of the
   electronic timestamp among trust services, and article 33 subjects the
   provision of trust services to an authorisation. When the directory writes
   the fingerprint of a seal in its log with the time and gives a receipt
   (5.8), it attests a time. Whether that is providing a timestamp within the
   meaning of the law, and so whether it requires the authorisation of article
   33, is a reading that this document does not settle, one way or the other:
   it is to be settled by a legal audit **before the directory witnesses
   anything in production**. The standard does not depend on the answer: a
   file verifies without a receipt (its time is then declared), the place of
   the evidence is open to the timestamp of an authorised provider
   ([seal.md](seal.md), 6), and a directory may run without witnessing.

## 2. Four ways of knowing a key

**Before the levels: no seal.** An unsealed segment is not at a level of
trust, not even the lowest. The levels below grade how well a verifier knows a
**key**; an unsealed segment has no key. Nothing proves who wrote it, nor that
it was not changed, and no trust store, directory or certificate can change
that. A verifier says "not sealed" of it, never "T0".

For a sealed segment, the standard depends on no body to work. It defines
levels, from the weakest to the strongest, and the verifier always says which
one it reached.

| Level | Where the key comes from | What it proves | Third party |
| --- | --- | --- | --- |
| **T0** | From the file alone | Integrity, and that two segments come from the same key holder | none |
| **T1** direct | Its holder gave it to the verifier | The origin, for this verifier | none |
| **T2** domain | Its holder publishes it on a domain name it controls | The origin, tied to that domain | none |
| **T3** directory | It is entered in the key directory | The origin, tied to a company that the directory validated | the directory |
| **T4** certificate | It is certified by an authorised trust service provider | The origin, with the force the law gives the certificate | an authorised provider |

T0, T1 and T2 need nobody: they can be used today. T4 depends on what
authorised providers offer. T3 is the key directory, decided and described in
section 5, not yet in service.

### 2.1 T1, direct handover

A company gives its public key to those it exchanges with: by hand, over a
channel that is already safe, or printed on the work certificate in the form of
its identifier (`kid`). The verifier adds it to its **trust store**, a file for
which it answers:

```json
{
  "keys": [
    {
      "kid": "4qe6Wy0zTEqxNYqpYDzp98xeRibXYfR_NvdCpnbyVHI",
      "jwk": { "kty": "OKP", "crv": "Ed25519", "x": "…" },
      "holder": { "name": "SARL Atlas Conseil", "country": "DZ", "identifiers": [{ "scheme": "dz:nif", "value": "…" }] },
      "source": "direct",
      "validFrom": "2026-01-01T00:00:00Z",
      "validUntil": "2028-01-01T00:00:00Z"
    }
  ]
}
```

A key is believed if it belongs to the issuer the segment names and if it was
to be believed at the time of the seal (3.1). It belongs to the issuer when
the holder of the key and the issuer of the segment have at least one
identifier in common and none in conflict. Two identifiers are in common when
they have the same scheme and the same value, whitespace and case set aside;
they are in conflict when they have the same scheme and different values, even
if another identifier matches.

The trust store also names the **directories whose receipts the verifier
believes**, each by the key it seals its receipts with:

```json
{
  "keys": [ … ],
  "directories": [
    {
      "kid": "btDtp5q3f4M_mwOt_yEAtjvmkvr0d-MRzW_UN5VsaTg",
      "jwk": { "kty": "OKP", "crv": "Ed25519", "x": "…" },
      "name": "AOS test directory",
      "address": "directory.example"
    }
  ]
}
```

`kid` and `jwk` are required; `name` is what the verifier shows, `address` is
informative. A receipt counts as a proof of time only if it bears the seal of
one of these keys ([seal.md](seal.md), 6.4). Believing a directory for the
keys it publishes and believing it for the time it writes are the same act of
trust in the same body; a verifier that reads keys in a directory puts that
directory here.

### 2.2 T2, publication on a domain

The holder publishes its keys at a fixed address of its domain:

```
https://<domain>/.well-known/aos/keys.json
```

The file has the form of the trust store: all the keys, present and past, with
their validity and their revocation. The segment names the domain among the
identifiers of its issuer (`{ "scheme": "domain", "value": "…" }`).

This level ties the key to a domain name, not to a legal identity: it is worth
what the certainty that this domain really is the company's is worth. It does
not survive the loss of the domain, and a key published today does not prove
that it was published yesterday: a verifier SHOULD keep a copy of what it read,
with the date.

The exact protocol (caching, change of key, refused redirections) remains to be
written.

### 2.3 T4, the certificate of an authorised provider

The seal carries the certificate chain (`x5c`). The verifier validates it up to
a root of the trust list that the authority publishes (loi n° 26-02, art. 2,
21°), checks revocation, and matches the holder of the certificate with the
issuer of the segment. The reference implementation carries `x5c` and does not
validate it yet.

## 3. The life of a key

Whatever the source, a key has a history, and that history is not erased:

| Event | What is published |
| --- | --- |
| Creation | The key, its holder, the start of its validity |
| Replacement | The new key; the old one receives an end of validity and stays published |
| Revocation | The date from which the key must no longer be believed, and the reason (compromise, cessation, error) |

The date of a revocation is the date **from which** the key must no longer be
believed. It is set by the holder and MAY be earlier than the day the
revocation is published: a holder that learns in March that its key was copied
in January revokes it from January.

### 3.1 The time of a seal against the life of its key

The **time of a seal** is its proven time when a receipt of a directory the
verifier believes gives one, and the date its segment declares otherwise
([seal.md](seal.md), 6.1 and 6.5). With the entry of the key (`validFrom`,
`validUntil`, `revokedAt`), a verifier decides in this order:

| # | The key | The time of the seal | The verifier says | Finding |
| --- | --- | --- | --- | --- |
| 1 | revoked (`revokedAt` is set) | declared | **refused**: nothing proves that the seal was made before the revocation | error `origin-revoked` |
| 2 | revoked | proven, at or after `revokedAt` | **refused** | error `origin-revoked` |
| 3 | any | before `validFrom`, or after `validUntil` | **refused** | error `origin-outside-validity` |
| 4 | revoked | proven, before `revokedAt`, within the validity | believed; it says that the key was revoked since, and which directory witnessed the seal before | warning `origin-note` |
| 5 | not revoked, with an end (`validUntil` is set) | declared, within the validity | believed; it says that the date is the issuer's word | warning `origin-note` |
| 6 | every other case | within the validity | believed | |

Row 1 holds whatever date the segment declares, including a date long before
the revocation. That is the point: a declared date is written by whoever holds
the key, and once a key is revoked nobody can tell its holder from a thief by
a date. Under 0.2 such a seal was believed with a remark; it no longer is.

A consequence that the holder of a key must know: **the day a key is revoked,
every seal it made that was never witnessed stops being believed.** Seals that
were witnessed before the date of the revocation stay believed, for ever.
Replacing a key in good order (an end of validity, no revocation) takes
nothing away from the seals it made.

### 3.2 What a verifier itself received before a revocation

A verifier MAY keep its own trustworthy record of the moment it first received
a sealed segment: written by itself when the file reached it, never taken from
the file or from whoever brought it, and kept so that it cannot be changed
afterwards. For a seal of a revoked key that rows 1 and 2 would refuse, a
verifier that holds such a record of an earlier moment than `revokedAt` knows
that the seal existed before the revocation, and MAY believe it. The validity
of the key (row 3) is then judged on the date the segment declares, as in row
5. The seal is identified in the record by its fingerprint (5.8.1).

That belief is the verifier's own. It proves nothing to anyone else, it does
not travel in any file the verifier writes, and it is never presented as a
receipt of a directory. A verifier that relies on it MUST report it as such:
the `time` of the seal is then `{ "status": "received", "at": <the moment of
reception>, "by": { "verifier": true }, "declared": <createdAt> }`, and the
finding is the warning `origin-note`, whose message says that the record is the
verifier's own. A receipt before the revocation (row 4) is the better proof
and takes precedence: the time then stays `proven`. A record of a moment at or
after `revokedAt` gains nothing, and a key that is not revoked takes nothing
from such a record.

## 4. Personal data

An AOS file may hold personal data, and a `.hr` holds nothing else. Loi n° 18-07
of 10 June 2018 applies to whoever issues it and to whoever receives it. The
standard answers it by construction:

- the file is given to the person it is about, who decides who to give it to;
- that person may withhold parts ([core.md](core.md), 3.4): a new employer does
  not have to see a salary history to verify a career;
- a format does not define a part for sensitive data without a written reason:
  `.hr` carries no health data, no sanction, no criminal record;
- the directory never receives personal data or a file: it holds only
  companies and their public keys.

What remains each party's own responsibility: the basis on which an employer
keeps a file it received, how long it keeps it, the protection of the file
while it travels (it is in clear in 0.1), and the rules on transfer outside the
national territory.

## 5. The key directory

The organisation of the standard runs **a public directory of the public keys**
of adopting companies. Each company creates its keys on its own premises and
deposits its public keys there. The directory serves one purpose: that a
verifier recognises the seal of a company it has never met, **even if the
servers of that company are down, even if it has closed.**

Status: decided, specified here in broad lines, not yet in service.

### 5.1 What it does, and what it never does

| It does | It never does |
| --- | --- |
| Open an account for a company and validate it | Create, receive or keep a private key |
| Receive the public keys the company deposits | Seal in place of a company |
| Publish the history of each key, for ever | Erase a key, even that of a company that has disappeared |
| Answer everyone, without an account, the question "whose key is this?" | See a file or personal data |
| Witness a seal when the holder of its key asks: write its fingerprint in the public log with the time, and give a receipt (5.8) | Receive a file, a header, or anything but a fingerprint to witness a seal; say in public whose seal it witnessed |

### 5.2 Registration and deposit

1. The company opens an account and gives its identifiers (commercial
   register, tax identification).
2. The directory validates the account. It publishes the **degree** of this
   validation, so that everyone knows what it is worth: declared, verified on
   documents, verified in the presence of the legal representative.
3. The company creates its key pair on its own premises and deposits the public
   key.
4. It proves that it holds the matching private key by signing a challenge
   that the directory gives it. Without this proof, anyone could deposit
   another's key under their own name. The challenge is a line of text that
   names the directory, the account, the key, a nonce and an expiry:

   ```
   aos-directory-proof:v1:<host of the directory>:<account>:<kid>:<nonce>:<expiry>
   ```

   The proof is a JWS in compact serialization whose payload is the challenge,
   and whose protected header is `{ "alg", "typ": "aos-proof+jws", "kid" }`.
   The reference tool makes it: `aos prove --key key.json --challenge "…"`.
   The type `aos-proof+jws` is not that of a seal: a proof cannot be presented
   as the seal of a segment, nor the reverse. A seal key signs three things
   and nothing else, each under its own type: a segment header
   (`aos-seal+jws`), a challenge of this form (`aos-proof+jws`), and a request
   to witness one of its seals (`aos-witness-request+jws`, 5.8.1).
5. The key is published with its holder, the start of its validity and the
   degree of validation of the account.

The account then serves to replace a key and to revoke it. Its protection
matters as much as that of the key: whoever takes the account can deposit a key
in place of the company. It MUST be protected by two-factor authentication, and
every deposit MUST be notified to the contacts of the company.

### 5.3 Always available

The directory must never be the point that prevents verifying. It is therefore
published in a form that anyone can copy:

- each entry is a small static file, served over HTTPS, without computation on
  demand;
- the whole directory can be downloaded as one file (a snapshot), which the
  verifier keeps and uses offline;
- it is copied continuously into a public repository, where its history can be
  read line by line;
- mirrors run by others than the organisation are allowed and wanted.

A key entered in it stays there after the company closes, with the date of
that closure: a seal affixed before it stays verifiable.

### 5.4 What is read in it

Reading addresses, open to all (protocol to be made precise):

```
GET /keys/<kid>.json                       one key, by its identifier
GET /organisations/<scheme>/<value>.json   the keys of a company, by one of its identifiers
GET /snapshot.json                         the whole directory
GET /log.json?after=<seq>                  the public log, from the entry after <seq> (5.8.3)
GET /.well-known/aos/directory-key.json    the key the directory seals with
```

And one address that writes, for the holder of a published key (5.8.1):

```
POST /witness                              witness a seal: a fingerprint in, a receipt out
```

An entry has the form of an entry of the trust store (2.1), with in addition
the date of registration and the degree of validation:

```json
{
  "kid": "4qe6Wy0zTEqxNYqpYDzp98xeRibXYfR_NvdCpnbyVHI",
  "jwk": { "kty": "OKP", "crv": "Ed25519", "x": "…" },
  "holder": { "name": "SARL Atlas Conseil", "country": "DZ", "identifiers": [{ "scheme": "dz:nif", "value": "…" }] },
  "source": "registry",
  "verification": "documents",
  "registeredAt": "2027-01-10T09:00:00Z",
  "validFrom": "2027-01-10T09:00:00Z",
  "validUntil": null,
  "revokedAt": null
}
```

### 5.5 Why believe it

A directory is a target: whoever controls it can pass off a forger's key as a
company's. Three protections, from the simplest to the strongest:

1. **Each entry and each snapshot bear the seal of the directory**, made like
   all the seals of the standard. A mirror cannot change anything in them.
2. **The history is public.** A company watches its own entries and sees at
   once a key entered in its name without it; mirrors see an entry that changes
   or disappears.
3. **In time, a log that nobody can rewrite**, on the model of Certificate
   Transparency (RFC 6962, RFC 9162): each operation enters a Merkle tree whose
   head the directory signs, each answer comes with the proof that it is in the
   tree, and third parties check that the log has only grown. A directory that
   showed two histories to two people would be caught in the act.

The log also dates seals (5.8). Until it is a Merkle tree, it is a chain of
hashes (5.8.3): rewriting an entry changes every hash after it, which whoever
kept a copy of the log sees.

The first two are to be in place from the opening. The third is the target; as
long as it is not there, the directory is believed on its word and on
watching, and this document says so.

### 5.6 The keys of the directory itself

Held in a hardware module, used under the control of several people, with an
offline root key that serves only to designate the service keys. The public key
of the directory is distributed with the tools of the standard. Its renewal and
its compromise are planned for and published before the opening.

### 5.7 A directory, not a compulsory passage

The verifier chooses what it relies on. The directory of the organisation is
the one the tools of the standard know by default; nothing prevents a
profession or a group of companies from running its own by the same rules, and
a file stays verifiable without any directory at levels T1 and T2.

### 5.8 Witnessing a seal

A seal says who sealed, not when ([seal.md](seal.md), 6). The directory can
say when: the holder of a key sends it the fingerprint of a seal it just made,
the directory writes that fingerprint in its public log with the time, and
answers with a receipt that the holder keeps beside the seal.

What the directory learns by this: **that the key named sealed something, and
when it asked.** Nothing else: not the file, not its header, not its format,
not who the file is about, not who it is given to.

#### 5.8.1 The request

```
POST <address of the directory>/witness
Content-Type: application/jose

<the request: a JWS in compact serialization, ASCII, nothing else in the body>
```

No account, no cookie, no other header is needed: the request is authenticated
by its own signature. The directory MUST answer `OPTIONS /witness` and every
answer below with `Access-Control-Allow-Origin: *`, so that a tool that runs
in a page can ask.

The request is signed with **the key that made the seal**:

| | |
| --- | --- |
| Protected header | `{ "alg": "EdDSA" or "ES256", "typ": "aos-witness-request+jws", "kid": "<thumbprint of the key>" }`, these three members and no other |
| Payload | The UTF-8 bytes of a JSON object with two members and no other: `fingerprint` and `directory` |
| `fingerprint` | `sha-256:` followed by 64 lowercase hexadecimal digits: the fingerprint of the seal ([seal.md](seal.md), 6.2) |
| `directory` | The host of the address the request is sent to, with its port if the address gives one, in lowercase: `directory.example`, `127.0.0.1:8190`. A request is good for that directory alone |
| Signature | Over the JWS signing input of RFC 7515, 5.1 (the header in base64url, a dot, the payload in base64url, as ASCII), with the algorithm of the type of the key ([seal.md](seal.md), 3.2) |

For the seal of `amine-benali-2026.hr`, made with the test key of Atlas
Conseil, and the test directory of the examples:

```
header   {"alg":"EdDSA","typ":"aos-witness-request+jws","kid":"4qe6Wy0zTEqxNYqpYDzp98xeRibXYfR_NvdCpnbyVHI"}
payload  {"fingerprint":"sha-256:f805d629d9ab45fa9fe39fabf3d7ad8a4c31c352580888bf9e87b0c0dd4900bf","directory":"directory.example"}
```

The directory MUST, in this order:

1. read the body as a JWS in compact serialization; decode the header and the
   payload as JSON objects, refusing a repeated member; check `typ`, `alg`,
   the absence of `crit`, and the form of `fingerprint` and of `directory`;
2. check that `directory` is its own name, case set aside;
3. find the key it publishes under `kid`;
4. verify the signature with that key, whose type MUST be the one of `alg`;
5. check that the key is **active** now: not revoked, not past an end of
   validity, and its holder not closed;
6. if it already witnessed this fingerprint for this key, answer the receipt it
   gave then, unchanged, and write nothing;
7. otherwise write an entry in its log (5.8.3), with the time at which it
   received the request, and answer the receipt (5.8.2).

| Answer | Body | When |
| --- | --- | --- |
| `201` | `{ "receipt": "<compact JWS>" }` | The seal is witnessed now |
| `200` | `{ "receipt": "<compact JWS>" }` | This fingerprint was already witnessed for this key: the first receipt, character for character |
| `400 invalid` | error | Step 1 fails: not a request |
| `400 wrong_directory` | error | Step 2 fails: the request names another directory |
| `404 unknown_key` | error | Step 3 fails: the directory does not publish this key |
| `403 signature_invalid` | error | Step 4 fails |
| `403 key_not_active` | error | Step 5 fails: the key was replaced or revoked, or its holder closed |
| `429 rate_limited` | error | Too many requests for this key |

An error is `{ "error": { "code": "<the code above>", "message": "<for a developer, in English>" } }`.
Every body is JSON, in UTF-8. An answer of success is not cached. To
`OPTIONS /witness` the directory answers `204` with
`Access-Control-Allow-Methods: POST, OPTIONS` and
`Access-Control-Allow-Headers: Content-Type`.

A directory witnesses a fingerprint **once for a key**: asking again never
yields a later time for the same seal, nor an earlier one. It cannot tell
whether a fingerprint is that of a seal of the key that asks, and does not
need to: a receipt names the key it was given to, and a verifier refuses a
receipt whose key is not the key of the seal ([seal.md](seal.md), 6.4). A
receipt obtained for another's seal is therefore worth nothing, and takes
nothing from the holder of that seal, who can still have it witnessed.

#### 5.8.2 The receipt

A JWS in compact serialization, sealed with **the key of the directory** (the
one of `/.well-known/aos/directory-key.json`):

| | |
| --- | --- |
| Protected header | `{ "alg": "EdDSA" or "ES256", "typ": "aos-witness+jws", "kid": "<thumbprint of the key of the directory>" }`, these three members and no other |
| Payload | The UTF-8 bytes of a JSON object with the five members below and no other |
| `fingerprint` | The fingerprint that was witnessed |
| `kid` | The thumbprint of the key that asked: the key that made the seal |
| `witnessedAt` | When the directory received the request: `YYYY-MM-DDThh:mm:ssZ`, UTC, to the second, without a fraction |
| `directory` | The name of the directory, as in the request. Informative: a verifier knows a directory by its key |
| `log` | `{ "seq": <integer>, "hash": "sha-256:<64 hexadecimal digits>" }`: the rank of the entry in the public log, and its hash |

The receipt of the example, decoded:

```
header   {"alg":"EdDSA","typ":"aos-witness+jws","kid":"btDtp5q3f4M_mwOt_yEAtjvmkvr0d-MRzW_UN5VsaTg"}
payload  {"fingerprint":"sha-256:f805d629d9ab45fa9fe39fabf3d7ad8a4c31c352580888bf9e87b0c0dd4900bf","kid":"4qe6Wy0zTEqxNYqpYDzp98xeRibXYfR_NvdCpnbyVHI","witnessedAt":"2026-06-30T15:00:07Z","directory":"directory.example","log":{"seq":2,"hash":"sha-256:5cafa78be2119628c7984e9c93140603080613d1bbea6e47587a07d82f0a9de7"}}
```

The type `aos-witness+jws` is that of no other signature of the standard: a
receipt cannot be presented as a seal, as an answer of the directory about a
key, or as a request, nor the reverse. A receipt verifies offline, with the
public key of the directory and the seal it lies beside
([seal.md](seal.md), 6.4).

#### 5.8.3 The entry of the log

The public log is a list of entries, each chained to the one before:

| Member | Meaning |
| --- | --- |
| `seq` | The rank of the entry, from 1, without a gap |
| `at` | When it was written: `YYYY-MM-DDThh:mm:ssZ`, UTC, to the second |
| `kind` | What happened: `seal-witnessed` here; the other kinds are those of the life of keys and holders |
| `kid` | The key the entry is about, or `null` |
| `holder` | `{ "name", "identifiers" }` of its holder, or `null` |
| `detail` | An object, its members in alphabetical order |
| `previous` | The `hash` of the entry of rank `seq` − 1, `null` for the first |
| `hash` | `sha-256:` and the lowercase hexadecimal SHA-256 of the UTF-8 bytes of the entry written as JSON **without its member `hash`**: members in the order of this table, no whitespace, text as it is (no `\u` escape for a letter outside ASCII) |

The entry of a witnessed seal:

```json
{"seq":2,"at":"2026-06-30T15:00:07Z","kind":"seal-witnessed","kid":null,"holder":null,"detail":{"fingerprint":"sha-256:f805d629d9ab45fa9fe39fabf3d7ad8a4c31c352580888bf9e87b0c0dd4900bf"},"previous":"sha-256:981148f4955012b53552155922ad4f4539e77cb1da7c5fa9639f48b83d160d02","hash":"sha-256:5cafa78be2119628c7984e9c93140603080613d1bbea6e47587a07d82f0a9de7"}
```

1. **`kid` and `holder` are `null`.** The public log says that a seal existed
   at a time. It does not say whose: the fingerprint covers the header of the
   seal, which names the key, so the entry is bound to that key without
   showing it.
2. `at` is the `witnessedAt` of the receipt, and `hash` its `log.hash`.
3. To check a receipt against the log, a verifier reads the entry of rank
   `log.seq`, recomputes its hash from its other members, and checks that the
   hash is `log.hash`, that `kind` is `seal-witnessed`, that `at` is
   `witnessedAt` and that `detail.fingerprint` is the fingerprint of the seal.
   Whoever keeps copies of the log checks in addition that each `previous` is
   the hash of the entry before, and that an entry already read never changes.

`formats/hr/examples/test-directory-log.json` is the log of the test directory
of the examples, to check an implementation of these rules.

#### 5.8.4 What the directory owes in return

1. **It keeps to itself which key each fingerprint was witnessed for.** How
   often a company seals, and when, says something of its life (departures of
   employees, for a `.hr`). The directory knows it; it MUST NOT publish it,
   and it answers for it as for any confidential datum it holds.
2. **It shows each holder the receipts given for its keys**, in its account:
   the time and the fingerprint of each. This is how a holder finds a seal it
   did not make, and learns from which date to revoke.
3. **Its clock is kept right**, synchronised with a public time source, and
   the way it is kept is part of its published policy. A receipt is worth what
   that clock is worth.
4. It limits the requests of a key so that the log cannot be filled, and
   publishes the limit.

#### 5.8.5 Limits

- The directory is believed for the time it writes. The log lets others catch
  it rewriting; it does not prevent a wrong clock.
- A seal made with a copied key and witnessed before the revocation is caught
  only if the holder sets the date of the revocation before it (3).
- A receipt proves that a seal existed by a time. It proves nothing of the
  content of the segment.
- A receipt is sealed with the key of the directory of the day. When that key
  is replaced, verifiers must still hold the old one to read old receipts: the
  directory publishes every key it ever sealed with, and how that is done
  remains to be written (7).

## 6. The organisation

The organisation of the standard has two activities, which it keeps separate:

| Activity | What it does | What it needs |
| --- | --- | --- |
| **The standard** | Writes the specifications, maintains the formats, publishes the tools and the examples | A public repository, a decision process, adopters |
| **The directory** | Validates the accounts, publishes the keys | A legal person, a published policy (who is validated, how, by whom), a journal of its acts, audits, and the status the law requires, if it requires one (section 1, point 3) |

Publishing a specification commits only its text. Running the directory commits
towards all those who rely on it: that is why its policy and its reports are
public, and why those who validate the accounts are not those who decide on the
formats.

## 7. What remains open

- The standing of the directory under loi n° 26-02 (section 1, point 3).
- The protocol of the directory: deposit, challenge, replacement, revocation,
  snapshot.
- The application texts of loi n° 26-02, not read.
- The protocol of publication on a domain (2.2).
- The standing of witnessing under loi n° 26-02, which names the electronic
  timestamp (section 1, point 6): to be settled by a legal audit before
  production.
- The validation of `x5c` (2.3).
- Other proofs of time than the receipt of a directory: the timestamp token of
  RFC 3161, of an authorised provider.
- The keys a directory sealed its receipts with in the past, and how a
  verifier learns them (5.8.5).
- A proof, inside the receipt, that its entry is in the log (a Merkle
  inclusion proof), once the log is a tree (5.5).
- The form of the identification numbers (NIF, NIS, commercial register),
  which the standard does not check yet.
