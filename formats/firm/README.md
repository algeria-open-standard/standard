# Format `.firm` 0.1: the company card

Status: draft. The words MUST, MUST NOT, SHOULD, SHOULD NOT and MAY have the
meaning of RFC 2119.

| | |
| --- | --- |
| Identifier | `firm` |
| Extension | `.firm` |
| Media type | `application/vnd.aos.firm+zip` |
| Profile defined | `company-card`: what a company says of itself |
| Core required | AOS core 0.2 ([core](../../spec/core.md)), with seals and trust 0.3 ([seals](../../spec/seal.md), [trust](../../spec/trust.md)) |
| Common blocks | 0.1 ([common](../../common/README.md)): types, party, person, address, contact, money, identifier, period, document, bank-account |

## 1. What it is for

A company that starts to work with a client, a supplier or an accounting firm
is asked for the same papers every time: the extract of the commercial
register, the tax identification certificate, the statistical notice, the
statutes, a bank identity statement, the name of whoever signs. Today these
travel as scans by e-mail, are retyped, and go out of date without anyone
knowing.

A `.firm` file carries them in one file that a program reads: who the company
is, its numbers, its addresses, who acts for it, what it does, where it is
paid, and the papers that show it. The company issues it and seals it with its
own key. Whoever receives it checks the seal and reads the card in its own
software.

The same file is **the reference for every other format**: the employer of a
`.hr`, the seller of an invoice, the entity of a `.books` file are named there by a
`party`, that is by their numbers, and a reader that holds the card of the
company finds the rest in it ([the map](../../MAP.md)).

| Use | Seal |
| --- | --- |
| Moving a company's details between two programs of the same company | Not needed |
| The card given to a client, a supplier, a bank, an accounting firm | **Expected.** Only the seal of the company says that the details, and above all the bank details, come from it |

An unsealed `.firm` file is a conforming file ([core](../../spec/core.md), 3.5);
the reader says what it is worth.

A `.firm` file of profile `company-card` is about **one company only**.

## 2. The parts

Each segment is a card: what the company says of itself at a date. A new card
is a new segment, appended to the earlier ones and sealed in turn, so that the
file keeps the history of the company's details and shows what changed.

| Type | Recommended file | Required | Content | Schema |
| --- | --- | --- | --- | --- |
| `firm.identity` | `parts/identity.json` | yes | Who the company is: a common party (names, legal form, numbers, registered office, activity, contact), and beside it its trade name, establishments, capital and status | [identity](schema/identity.schema.json) |
| `firm.representatives` | `parts/representatives.json` | no | Who acts for the company, in what role and with what powers | [representatives](schema/representatives.schema.json) |
| `firm.bank` | `parts/bank.json` | no | The accounts where the company is paid | [bank](schema/bank.schema.json) |
| `firm.activities` | `parts/activities.json` | no | What the company does | [activities](schema/activities.schema.json) |
| `firm.documents` | `parts/documents.json` | no | What the attached papers are | [documents](schema/documents.schema.json) |
| `file` | `files/…` | no | An attached paper: PDF, image | |

The parts are cut so that a company can give its card **without its bank
details** (to whoever has nothing to pay it) or without its representatives,
by withholding the part ([core](../../spec/core.md)): the seal stays valid.

### 2.1 `firm.identity`

- `asOf`: the day on which the card is true.
- `company`: **a common [party](../../common/README.md#22-party)**, the same
  object that names the company in a payslip, an invoice or a set of books. A
  card is the fullest form of it:
  - `name` as registered (dénomination sociale), in the script of the register,
    and `nameAr` when the register gives a Latin name and an Arabic one
    ([common](../../common/README.md), 2.2);
  - `legalForm` as the register writes it (SARL, EURL, SPA…). It is not
    checked against a list: the Code de commerce was not read for this version;
  - `country`: the country of registration;
  - `identifiers`: the numbers of the company, as `{ scheme, value }`
    ([identifier](../../common/README.md#27-identifier)). An Algerian company
    (`country` `DZ`) MUST give at least one of `dz:nif`, `dz:nis`, `dz:rc`,
    and SHOULD give all it has, `dz:ai` and `dz:cnas-employer` included. A NIS
    MUST have the form décret exécutif n° 97-396 gives it (art. 4 and 5): 15
    digits, or 18 for an establishment. The other numbers are not checked:
    their form was not read in a text;
  - `address`: the registered office, an
    [address](../../common/README.md#24-address), in Algeria with its commune
    and its wilaya. A card MUST give it;
  - `activity` and `activityAr`: what the company does, in a few words. The
    registered list is the part `firm.activities`;
  - `contact`: a telephone, a fax, an e-mail, a website of the company, not
    of a person ([contact](../../common/README.md#25-contact)).
- Beside the party, what only a card says of a company:
  - `tradeName`, when the company trades under another name;
  - `establishments`: other places of business, each with its address and,
    when it has its own, its NIS;
  - `incorporatedOn`, and `capital`, a
    [money](../../common/README.md#26-money);
  - `status`: `active` or `ceased`; `ceasedOn` MUST be given for a company
    that ceased.

### 2.2 `firm.representatives`

Each entry: a [person](../../common/README.md#23-person), a `role`, the
`title` the statutes or the deed give, the `powers` in words when they are
limited, the `basis` of the power (statutes, general meeting, board, power of
attorney), the [`period`](../../common/README.md#28-period) the power holds
(`to` is `null` while it does), and the attached deed when there is one.

The `role` is a code of [vocab/roles.json](vocab/roles.json), a vocabulary
that may grow; a role it does not hold is written `x-<vendor>-<name>`.

Only the names of the people are asked. Their date of birth, identity number
and address are not: a client needs to know who signs, not more.

### 2.3 `firm.bank`

Each entry: an `account` ([bank-account](../../common/README.md#211-bank-account)),
its `purpose` (`main`, `payments-in`, `payments-out`, `other`) and the
[`period`](../../common/README.md#28-period) the company uses it (`to` is
`null` while it does). An account in Algeria is given by its 20-digit RIB (Banque
d'Algérie, instruction n° 06-2004, art. 3); its check key is not checked,
since the method that gives it was not in the copy read.

**Withholding and the salt.** A company may give its card without its bank
details, or without the list of who acts for it. A bank number has few enough
values, and a manager's name is public enough, for a withheld part to be found
by trying values against its digest ([core](../../spec/core.md), 3.4): a writer
SHOULD give `firm.bank` and `firm.representatives` a `salt`
([common](../../common/README.md), 1, rule 8), and MAY give one to the other
parts, which hold what the registers publish.

### 2.4 `firm.activities`

Each activity in words, as registered (`label`, `labelAr`), and the main one
marked. A `code` and the `scheme` it belongs to MAY be given; no nomenclature
was read for this version, so a reader shows them as they are and checks
nothing.

### 2.5 `firm.documents`

What each attached paper is: a [document](../../common/README.md#29-document)
whose `kind` is a code of [vocab/document-kinds.json](vocab/document-kinds.json):
`rc-extract`, `nif-certificate`, `nis-certificate`, `tax-article-certificate`,
`statutes`, `bank-identity`, `power-of-attorney`, `other`. The vocabulary
may grow; who issued the paper (`issuedBy`) is named even when it is an
administration that holds no number of its own.

A scan attached to a sealed card is sealed with it: the seal says the company
gave this scan, not that the scan is true. The paper keeps the value its issuer
gave it.

## 3. What the format does not carry

- **Nothing about people beyond their names and roles.** No date of birth, no
  identity number, no personal address of a manager or a partner.
- **No list of partners or shareholders.** It is not needed to work with a
  company, and it says more about people than the card should.
- **No financial statements, no tax situation.** A certificate of tax
  situation may be attached as a paper (`other`); the format does not model it.
- **No prices and no terms of sale.** They belong to the exchange between two
  companies, not to who the company is.

## 4. Bank details

Changing bank details is the fraud that costs the most: an e-mail that looks
like it comes from a supplier announces "our bank details have changed", and
the next payments go to the fraudster. The card is the answer to it only if a
reader looks at its bank details the way this section says.

A reader:

1. MUST show, for each segment that carries bank details, whether **a seal of
   the company itself, whose origin it knows**, covers them: the segment is
   sealed, the seal is of the issuer, the issuer is the company the card is
   about (the rule of the common blocks: one number in common, none in
   conflict), and the origin of the key is known ([trust](../../spec/trust.md)).
   When that is not so, it says why (`firm-bank-not-proven`): the segment is
   not sealed, the origin of its seal is not known, or it was not issued by the
   company.
2. MUST show when the bank details of a segment **differ from the last ones it
   knows** (`firm-bank-changed`): those of the previous segment of the same
   file, or, for the first segment that carries some, those of an earlier card
   of the same company that the reader already holds. It says which accounts
   are new and which are no longer given.
3. MUST NOT replace bank details it uses with new ones on the strength of the
   file alone when the change is not covered as in 1, and SHOULD advise
   confirming any change with the company by a channel other than the file
   (a call to a number known beforehand, for example), even when it is.

A sealed change of bank details proves that the holder of the company's key
made it. It does not prove that the key was not stolen; that is what the
directory, the revocation and the time of a seal are for
([trust](../../spec/trust.md), [seals](../../spec/seal.md), 6).

## 5. The rules of the format

On top of the verification of the core, a reader checks:

| Code | Level | When |
| --- | --- | --- |
| `firm-part-missing` | error | A segment holds no `firm.identity` |
| `firm-identity` | error | The identity part is not JSON |
| `firm-identity-withheld` | warning | The identity part was withheld: it cannot be told which company the segment is about |
| `firm-subject` | error | A segment is about another company than the first one (the rule of the common blocks) |
| `firm-identifiers` | error | An Algerian company gives none of its NIF, NIS, commercial register number |
| `identifier-form` | error | A number does not have the form its scheme states (today: the NIS) |
| `code-unknown` | warning | A role or a kind of attached document is not a code of its vocabulary, nor an `x-…` code of the writer's own: it is shown as written (the rule of the common blocks) |
| `firm-not-self-issued` | warning | The issuer of the segment is not the company it is about: it is what that issuer says of the company |
| `firm-bank` | error | The bank part is not JSON |
| `firm-bank-changed` | warning | The bank details differ from the last ones known (section 4) |
| `firm-bank-not-proven` | warning | No seal of the company itself, of known origin, covers the bank details (section 4) |

A card written by another company is not refused: an accounting firm may write
the card of a client. It is shown as what it is.

The codes of these rules, with their level, are listed with those of the core and of the other formats in [registry/findings.json](../../registry/findings.json) (layer `firm`).


## 6. The extension

`.firm` is not the extension of a common type of file on desktop systems.
Lists of extensions tie it to one other use: the firmware files of a homebrew
tool for a game console (Nintendo 3DS, `boot9strap`), which are kept on the
console's memory card and are not opened by desktop programs. The clash was
judged small; it is recorded here so that the committee can decide otherwise
(process, 4: an extension "already in wide use" is not reused).

## 7. Examples

Built by [examples/build.mjs](examples/build.mjs), the same bytes every time.
The companies, the people, the numbers and the banks (code 999) are invented;
the RIB keys are not computed. The keys are the test keys of the examples of
`.hr`, published on purpose. Verdicts with [examples/trust.json](examples/trust.json).
The expected answers are in [examples/vectors.json](examples/vectors.json),
which an implementation reads in its tests; the table is written from that file
by the build of the examples, and the reference is held to it.

<!-- vectors: written by examples/build.mjs from examples/vectors.json; do not edit by hand -->

| File | Valid | Sealed | Integrity | Chain | Origin | Segments | Time of the seals | Findings (segment) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `atlas-conseil-2026.firm` | yes | all | intact | complete | known | sealed | declared | none |
| `atlas-conseil-2026-unsealed.firm` | yes | none | unproven | complete | unknown | unsealed | no seal | `firm-bank-not-proven` (1), `unsealed` (1) |
| `atlas-conseil-2027-bank-changed.firm` | yes | all | intact | complete | known | sealed, sealed | declared | `firm-bank-changed` (2) |
| `atlas-conseil-2027-bank-changed-unsealed.firm` | yes | some | unproven | complete | unknown | sealed, unsealed | declared | `firm-bank-changed` (2), `firm-bank-not-proven` (2), `unsealed` (2) |
| `atlas-conseil-2027-written-by-another.firm` | yes | all | intact | complete | known | sealed, sealed | declared | `firm-bank-changed` (2), `firm-bank-not-proven` (2), `firm-not-self-issued` (2) |
| `atlas-conseil-2027-another-company.firm` | **no** | all | intact | complete | known | sealed, sealed | declared | error `firm-subject` (2) |

<!-- /vectors -->

The number in brackets is the segment.

- `atlas-conseil-2026-unsealed.firm`, sealed afterwards with the key of Atlas
  Conseil (`aos seal`), gives `atlas-conseil-2026.firm` to the byte.
- `atlas-conseil-2027-bank-changed-unsealed.firm` is the fraud of section 4: a
  segment appended to a genuine card, with new bank details and no seal.
- `atlas-conseil-2027-written-by-another.firm`: the same change, sealed by
  another company that knows Atlas Conseil's card. Its seal is genuine and its
  origin known; it is still not the company speaking.

Try it:

```sh
cd formats/firm/examples
node ../../../impl/js/src/cli.mjs verify atlas-conseil-2027-bank-changed-unsealed.firm --trust trust.json
node ../../../impl/js/src/cli.mjs verify atlas-conseil-2027-bank-changed.firm --trust trust.json --earlier atlas-conseil-2026.firm
```

## 8. Legal basis

| Rule | Text | Read |
| --- | --- | --- |
| The NIS: 15 digits, 18 for an establishment | Décret exécutif n° 97-396 du 28 octobre 1997, art. 4 and 5 | JO n° 72 of 2 November 1997, p. 11 |
| The RIB: 20 digits, bank 3, branch 5, account 10, key 2 | Banque d'Algérie, instruction n° 06-2004 du 2 août 2004, art. 3 | Published copy of the Banque d'Algérie |
| The wilayas of an address | Décret n° 84-79, completed by décrets présidentiels n° 21-117 and 26-206; loi n° 84-09, art. 3, as written by loi n° 26-06 | JO 1984/14, 2021/22, 2026/40, 2026/25 |

Each text, the page read and its SHA-256 are in
[sources/company/README.md](../../sources/company/README.md). What was looked
for and not confirmed (the forms of the NIF, of the commercial register number
and of the tax article, the commune and activity codes, the legal forms, the
RIB key) is listed there and checked by nothing.

A `.firm` file is not an extract of the commercial register and replaces no
paper a law requires: it carries what the company says of itself, and the
papers it chose to attach.
