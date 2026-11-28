# Algeria Open Standard

[العربية](README.ar.md)

Open formats so that Algerian software understands each other: a file that
leaves one program can be read in another, and when its issuer sealed it,
whoever receives it can check who issued it and that nothing in it was changed.

**Status: draft.** The core is at 0.2, the seals and trust at 0.3, the common
building blocks at 0.1, the format `.hr` at 0.2, `.firm`, `.books` and `.invoice` at 0.1. Nothing
here is frozen; other sectors will come the same way.

Algeria Open Standard (AOS) is an initiative of software publishers. It is not
a standard of the State or of a public body, and does not claim to be one.

## What the standard defines

| Layer | What it fixes | Document |
| --- | --- | --- |
| Core | The container, the segments, the digests, the chain, what a reader says of a file, the versions | [spec/core.md](spec/core.md) |
| Seals | How an issuer seals what it issues, at once or afterwards, how a seal is verified, and how its time is proved | [spec/seal.md](spec/seal.md) |
| Trust | How a verifier knows whose key a key is, the key directory, and what the law says | [spec/trust.md](spec/trust.md) |
| Common building blocks | The forms of a day and of a number, a company, a person, an address, a contact, a sum of money, an identifier, a period, an attached document, a reference to a document held elsewhere, a bank account: what every format is built from, and the design rules it follows | [common/](common/README.md) |
| Formats | The data of a use: `.hr`, `.firm`, `.books` and `.invoice` today | [formats/](formats/) |

A format never redefines the core or the seals: it only says which parts a file
holds and what they mean. That is what lets invoicing, accounting, health or
education be added without redoing the security each time. How the formats
use the common blocks and point to each other is on [the map](MAP.md).

## The format, then the seal

Writing a file and sealing it are two acts. Software adopts the standard at one
of two levels ([spec/core.md](spec/core.md), 8):

| Level | The software | Keys |
| --- | --- | --- |
| 1. Format | Reads and writes the files. What it writes is not sealed | None |
| 2. Seals | Also seals and verifies | The company holds its own |

A file that is not sealed is a conforming file: it carries the data from one
program to another, and proves nothing about who wrote it. The company may
seal it afterwards, with a tool it runs on its own premises, without the
software that wrote the file ever seeing its key. A reader never says "valid"
alone: it says how much of a file is sealed.

## What a seal proves, and when

A seal proves who sealed a segment and that it did not change since. It does
not prove when: the date in a segment is its issuer's word. So whoever seals
sends the fingerprint of the seal to the key directory, which writes it in its
public log with the time and answers with a receipt, kept in the file beside
the seal ([spec/seal.md](spec/seal.md), 6). The directory sees a fingerprint,
never the file.

This matters the day a key is stolen: once a key is revoked, its seals are
believed only if a receipt places them before the revocation. A date written
in a file by whoever holds the key is not enough. A reader says of every seal
whether its time is proven or only declared.

## The formats

| Extension | Sector | Version | Status |
| --- | --- | --- | --- |
| [`.hr`](formats/hr/README.md) | Human resources and payroll: the file of an employee | 0.2 | draft |
| [`.firm`](formats/firm/README.md) | The company card: who a company is, who acts for it, where it is paid | 0.1 | draft |
| [`.books`](formats/books/README.md) | Accounting entries: the books of one entity for one financial year, in the accounts of the SCF | 0.1 | draft |
| [`.invoice`](formats/invoice/README.md) | The invoice, the delivery note, the summary invoice and the credit note: one document per file, with the mentions of décret exécutif n° 05-468 | 0.1 | draft |

The list that prevails is [registry/formats.json](registry/formats.json).

## The principles

1. **The file belongs to the person it is about.** An employee takes their file
   with them, chooses who to give it to, and may give it without some parts.
2. **Each one seals its own share.** An issuer answers for what it wrote, not
   for what another wrote before it. Nobody rewrites another's segment. A
   share that was not sealed is said to be so, in plain words.
3. **The private key never leaves its holder.** Each company creates its own.
   The key directory of the standard receives public keys only.
4. **Verifying needs nobody's permission.** A file is verified offline, with
   free tools, without an account or a subscription.
5. **What exists is not reinvented.** ZIP, JSON, JSON Schema, JWS (RFC 7515),
   Ed25519 (RFC 8032), X.509: building blocks every language can read.
6. **The specification is proved by code.** Every rule has a test, and every
   format has example files that every implementation must judge the same way.
7. **Nothing the law does not allow.** The standard stays within the law on
   trust services and the law on personal data, and says what it does not
   guarantee.

## Trying it

Node 22.2 or later is needed.

```sh
cd impl/js
pnpm install
pnpm test                                   # the tests of the core, of the seals, of the common blocks and of the .hr, .firm, .books and .invoice formats

node src/cli.mjs verify ../../formats/hr/examples/amine-benali-2028.hr --trust ../../formats/hr/examples/trust.json
```

The example is the file of a fictitious employee, sealed by a first company in
2026 and by the next one in 2028. The command says how much of the file is
sealed and, for each segment, who sealed it, whether each part is intact, and
whether the chain is complete.

A seal whose time a directory witnessed, and the seal of a key that was
revoked since, with and without its receipt:

```sh
cd ../../formats/hr/examples
node ../../../impl/js/src/cli.mjs verify amine-benali-2026-witnessed.hr --trust trust.json
node ../../../impl/js/src/cli.mjs verify amine-benali-2031-revoked-key-witnessed.hr --trust trust.json
node ../../../impl/js/src/cli.mjs verify amine-benali-2031-revoked-key.hr --trust trust.json
cd ../../../impl/js
```

The same file as software that does not seal writes it, then sealed afterwards
with the test key of its issuer:

```sh
cd ../../formats/hr/examples
node ../../../impl/js/src/cli.mjs verify amine-benali-2026-unsealed.hr
node ../../../impl/js/src/cli.mjs seal amine-benali-2026-unsealed.hr --key keys/atlas-conseil.test-key.json --out sealed.hr
node ../../../impl/js/src/cli.mjs verify sealed.hr --trust trust.json
```

## The repository

```
spec/            the core, the seals, trust; spec/schema/ their JSON Schemas
common/          the common building blocks: their schemas, design rules and vocabularies (the wilayas, the kinds of a reference)
formats/hr/      the .hr format: its specification, schemas, vocabulary and examples
formats/firm/    the .firm format: the company card
formats/books/  the .books format: accounting entries
formats/invoice/ the .invoice format: the invoice and its family
sources/         the index of the texts read at the source (the files stay out of git)
MAP.md           the map of the formats
formats/_template/  where a new format starts
registry/        the formats, the identifier schemes, the findings a reader reports, the extension prefixes, the implementations
process/         the process
proposals/       the proposals
impl/js/         the reference implementation and its tests
```

## Adding a format

A new format starts from [formats/_template/](formats/_template/README.md): an
identifier, an extension, the parts it defines with their schemas, a
vocabulary, example files, sealed and not, and the tests that judge them.

It follows [the process](process/README.md): a discussion, a proposal, a public
review, a written decision. A format becomes stable when **two independent
implementations**, from two organisations, read each other's files.

## Taking part

| | |
| --- | --- |
| [CONTRIBUTING.md](CONTRIBUTING.md) | Where to start, and the rules of a pull request |
| [process/README.md](process/README.md) | The process: kinds of change, proposals, states of a format, extensions |
| [GOVERNANCE.md](GOVERNANCE.md) | The roles, the committee, the start-up period |
| [proposals/](proposals/README.md) | The proposals, accepted or not |
| [SECURITY.md](SECURITY.md) | Reporting a security defect |

## Around the standard

- [directory](https://github.com/algeria-open-standard/directory): the site of the standard and the directory of public keys that [spec/trust.md](spec/trust.md) describes.
- [signer](https://github.com/algeria-open-standard/signer): AOS Signer, the desktop application in which a company creates its key, keeps it, and seals its files.

## What is not there yet

- Encryption of a file: a `.hr` travels in clear today and must be handed over
  by a protected means.
- The directory of public keys: decided and described in
  [spec/trust.md](spec/trust.md), not yet in service. Until then, a key is
  given directly or published on its holder's domain.
- The witnessing of seals by the directory: specified in
  [spec/seal.md](spec/seal.md), 6, and proved by the reference implementation
  with a stand-in directory, not in service. Whether witnessing is a timestamp
  within the meaning of the law on trust services is to be settled by a legal
  audit before it is ([spec/trust.md](spec/trust.md), 1).
- A proof of time by a timestamping provider (RFC 3161): the place is there,
  its content is not defined.

## Licences

- The specification, the schemas, the vocabularies and the examples (`spec/`,
  `formats/`, `registry/`, the `.md` files) are under
  [Creative Commons Attribution 4.0](LICENSE-CC-BY-4.0): anyone may reuse,
  translate and implement them, in commercial software too, with credit to
  Algeria Open Standard.
- The code (`impl/`, the `build.mjs` programs) is under [Apache 2.0](LICENSE).

Copyright of the contributors to Algeria Open Standard.
