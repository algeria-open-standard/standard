# Common building blocks 0.1

Status: draft. The words MUST, MUST NOT, SHOULD and MAY have the meaning of RFC 2119.

The pieces every format is built from: the forms of a day and of a number, a
company, a person, an address, a contact, a sum of money, a number given by a
body, a period, an attached document, a reference to a document held
elsewhere, a bank account. A format uses them instead of defining its own. That
is what keeps two sectors from writing "an address" in two ways, and what lets
a program that reads one format read the same company in another.

How the formats use these blocks and point to each other: [the map](../MAP.md).
The two findings the blocks define for every format, `identifier-form` and
`code-unknown`, are listed with all the others in
[registry/findings.json](../registry/findings.json).

## 1. Design rules

What a format, and a contributor who writes one, MUST follow. A test of the
reference implementation holds the blocks and the four formats to the rules
that a program can check (`impl/js/test/common.test.mjs`).

1. **A form is written once.** The form of a day, a month, a moment, a decimal
   number, a rate, a currency, a country, a language and a code is in
   [`types`](schema/types.schema.json). No other schema writes a pattern for
   one of them: it refers to the type. A format that needs a narrower form
   builds it on the type and names it once (the two decimals of a payslip
   figure, in `.hr`).
2. **A block is closed, and has one name.** A block accepts no field beyond its
   own. A format that needs more about a company or a person puts its own
   fields **beside** the block, in an object of its own, and says why:
   `{ party, capital, taxRegime }` for the seller of an invoice. It MUST NOT
   declare again, under another name, a field the block already holds: the
   registered name of a company is `party.name` everywhere, its registered
   office `party.address`. A format MAY require a field the block leaves
   optional.
3. **One currency, or a `money`.** A part that has one currency gives it once
   (`currency`) and writes its figures as decimals. A figure that may be in
   another currency is a [`money`](schema/money.schema.json), which names its
   own. A sum has no more decimals than its currency has: two for the dinar.
4. **Decimals where money is computed, numbers where things are counted.** What
   enters a computation of money (an amount, a quantity, a unit price, a rate)
   is a decimal string, never a JSON number, which cannot hold every such value
   exactly. A count or a duration that is only stated (days worked, weekly
   hours, days of leave) is a JSON number.
5. **Two scripts, one rule.** In data, where a field has a twin named `…Ar`
   and both are given, the unsuffixed field is in Latin script and the twin is
   its Arabic form: `name` and `nameAr`, `lines` and `linesAr`, `label` and
   `labelAr`. What exists in one script only is written in the unsuffixed
   field, in that script, and the twin is left out: a company registered under
   an Arabic name alone gives that name in `name`. Nobody transliterates to
   fill a field, and a reader MUST NOT take the script of an unsuffixed field
   for granted. A field
   without a twin is free text, written as on the document it comes from, in
   whatever language. In a vocabulary, a label is a map by language:
   `"label": { "en": "…", "ar": "…" }`.
6. **A list the law closes is an enum; a list that may grow is a vocabulary.**
   The kinds of an invoice are those of the decree: the schema holds them as an
   enum, and its vocabulary file, when it has one, is equal to it. The kinds of
   attached documents, the roles of representatives, the methods of payment
   will grow: each is a vocabulary file (`vocab/*.json`: `codes`, each with its
   `code` and its `label`), the field is a [`code`](schema/types.schema.json)
   and takes any code of the vocabulary, or `x-<vendor>-<name>` for a code of
   the writer's own. A reader that meets a code its vocabulary does not hold
   says so (warning `code-unknown`) and MUST NOT refuse the file for it: the
   reader may be older than the code.
7. **Named, not copied.** A format points to what another file holds by a
   `party` (a company, by its numbers) or a `reference` (a document, by its
   number, its date and its issuer), and by nothing else ([the map](../MAP.md),
   3).
8. **A part that may be withheld bears a salt.** The header of a segment keeps
   the digest of every part, withheld or not, and a right guess of what a
   withheld part holds is confirmed by that digest ([core](../spec/core.md),
   3.4). Every part in JSON of every format MAY therefore carry the member
   `salt`, a random value of 128 bits at least whose form is the type
   [`salt`](schema/types.schema.json), and no part defines a form of its
   own for it. A format whose parts hold personal data MUST say, part by part,
   whether a writer gives it one. A reader does nothing with a salt: it reads
   the part as if the member were not there.

## 2. The blocks

Each block is a JSON Schema (draft 2020-12) in [schema/](schema/), named
`urn:aos:common:0.1:<block>`. A format refers to a block by that name, and to a
definition inside it by `urn:aos:common:0.1:<block>#/$defs/<name>`.

| Block | What it is | Required fields | Schema |
| --- | --- | --- | --- |
| `types` | The forms of a day, a month, a moment, a decimal, a rate, a currency, a country, a language, a code, a salt | | [types](schema/types.schema.json) |
| `party` | A company or an organisation, as a format names it | `name`, `country`, `identifiers` | [party](schema/party.schema.json) |
| `person` | The least that names a person | `familyName`, `givenNames` | [person](schema/person.schema.json) |
| `address` | Where a person or a company can be found | `country`; in Algeria also `commune` and `wilaya` | [address](schema/address.schema.json) |
| `contact` | How to reach a company or a person | one of `phone`, `fax`, `email`, `website` | [contact](schema/contact.schema.json) |
| `money` | A sum in a currency | `value`, `currency` | [money](schema/money.schema.json) |
| `identifier` | A number given by a body | `scheme`, `value` | [identifier](schema/identifier.schema.json) |
| `period` | A span of days | `from`, `to` | [period](schema/period.schema.json) |
| `document` | What an attached file is | `kind`, `title`, `path` | [document](schema/document.schema.json) |
| `reference` | A document held elsewhere, named and not copied | `number`, `issuedOn` | [reference](schema/reference.schema.json) |
| `bank-account` | Where money is paid | `holder`, `currency`, and `rib` or `iban` | [bank-account](schema/bank-account.schema.json) |

### 2.1 `types`

| Type | Form |
| --- | --- |
| `date` | A day, `YYYY-MM-DD` |
| `month` | A month, `YYYY-MM` |
| `dateTime` | A moment in UTC, ending in `Z` (RFC 3339) |
| `decimal` | A decimal string with a point, at most six decimals, no leading zero: `"125000.00"`, `"-12.5"` |
| `unsignedDecimal` | A decimal that is never negative: a debit, a credit |
| `percent` | A rate in per cent: `"19"` for 19 %. From 0 to 999.9999, at most four decimals |
| `currency` | ISO 4217, `DZD` for the dinar |
| `country` | ISO 3166-1 alpha-2, `DZ` for Algeria |
| `language` | ISO 639-1 |
| `code` | A code of a vocabulary that may grow (rule 6): lower-case letters, digits and hyphens |
| `salt` | A random value of the writer of a part, 128 bits at least, in base64url: 22 characters or more (rule 8) |

### 2.2 `party`

A legal entity or a registered sole trader: **anything that holds registration
numbers**. Its legal name, its country and its numbers are required; its legal
form, its address (for a company, its registered office), its activity in
words and its contact are there for the formats whose text asks for them.

The core comes first, and this block is built on it: the `issuer` of a segment
([core](../spec/core.md), 3.1) is a party reduced to its three required fields,
`name`, `country` and `identifiers`, and accepts no other. Those three are
written the same way in the two schemas, and a test of the reference
implementation holds them equal.

`name` is the name as registered, in the script of the register: in Latin
script when the register gives one, with `nameAr` beside it when it also gives
an Arabic one; in Arabic when that is the only name registered, and then
without `nameAr` (design rule 5).

A consumer is not a party: it is a `person`. An administration that issues a
document and holds no number of its own is not a party either: it is the
issuing body of a `document`.

A format never copies a company card (`.firm`) into itself: it names the
company by a party, and whoever needs the rest reads the card. The company of a
card is itself a `party`, with what only a card says of it beside it.

### 2.3 `person`

The family name and the given names, in Latin characters as on the identity
document and in Arabic when they are known (in Arabic alone, in the unsuffixed
fields, when the document gives no Latin form: design rule 5); optionally a date of birth, a
nationality and numbers. Nothing more: a format that needs more about a person
asks for it in its own part, beside the person, and says why (the personal
data review of the [process](../process/README.md), 5.2).

### 2.4 `address`

Up to four lines (the street, the building, the district), then where it lies.

- **In Algeria** (`country` `DZ`) an address MUST give its commune and its
  wilaya, and nothing else stands for them: `city` and `region` are not used.
  - **The wilaya is its number**, two digits from `01` to `69`, from
    [vocab/wilayas.json](vocab/wilayas.json). There are 69 wilayas since loi
    n° 26-06 of 4 April 2026, which writes article 3 of loi n° 84-09; the
    numbers, names and seats are those of décret n° 84-79 of 3 April 1984,
    completed by décret présidentiel n° 21-117 of 22 March 2021 (49 to 58) and
    décret présidentiel n° 26-206 of 25 May 2026 (59 to 69). All were read in
    the Journal officiel, in French and Arabic
    ([sources](../sources/company/README.md)).
  - **The commune is named, not coded.** The laws read list the communes by
    name in each wilaya and give them no code. A code may be added in a later
    version once its list has been read at the source.
- **Abroad** an address gives its `city`, and its `region` when it needs one; a
  commune and a wilaya are not used.

The authorities of the wilayas created in 2026 act through the mother wilayas
until 31 December 2026 at the latest (loi n° 26-06, art. 4). An address keeps
the wilaya where the place now lies: a file does not follow administrative
transfers.

### 2.5 `contact`

A telephone number, a fax number, an e-mail address, a website: at least one.
The fax is there because décret exécutif n° 05-468, art. 3, lists it among the
mentions of an invoice. Where someone can be found is an `address`, not a
contact.

### 2.6 `money`

A decimal and an ISO 4217 currency: `{ "value": "125000.00", "currency": "DZD" }`.
Used where a sum may be in a currency other than that of its part: the capital
of a company, the foreign amount of an entry of the books. Elsewhere, rule 3.

### 2.7 `identifier`

`{ scheme, value }`. A scheme is `<namespace>:<name>`:

- a country, two letters: `dz:nif`;
- an international numbering body that the registry lists, three to eight
  characters: `gs1:gtin`, the number under a barcode;
- `x-<vendor>:<name>`, a number of the writer's own.

The schemes are listed in
[registry/identifier-schemes.json](../registry/identifier-schemes.json), each
with its label in English and in Arabic, and **its form only when that form was
read in a text** of the body that gives the numbers:

| Scheme | Form | Basis |
| --- | --- | --- |
| `dz:nis` | 15 digits; for an establishment, 15 + 3 digits | décret exécutif n° 97-396, art. 4 and 5 |
| `dz:rib` | 20 digits: bank 3, branch 5, account 10, key 2 | Banque d'Algérie, instruction n° 06-2004, art. 3 |
| `dz:nif`, `dz:rc`, `dz:ai`, `dz:nin`, `dz:nss`, `dz:cni`, `dz:cnas-employer`, `gs1:gtin` | not confirmed | no text giving the form was read |

The identifier of this block is the identifier of the core, which defines it
first ([segment schema](../spec/schema/segment.schema.json), `$defs/identifier`):
the same two fields, the same pattern of scheme, the same bounds of value. A
test of the reference implementation holds the two schemas equal, so that a
number accepted in a header is accepted in a part, and the reverse.

A reader MUST refuse a value that does not have the form its scheme states
(error `identifier-form`), and MUST NOT refuse a value for a form that is not
confirmed. The check key of a RIB is not checked: the annex that gives its
Modulo 97 method is not in the published copy of the instruction.

Two identifiers are the same number when their schemes are equal and their
values are, spaces and case set aside. Two lists of identifiers name the same
company when they have at least one number in common and no scheme with two
different values. This is the rule the core already follows for an issuer
([trust](../spec/trust.md)).

### 2.8 `period`

A period runs `from` a day `to` a day, both included; `to` is `null` while it
runs. A span whose two ends are always known (a financial year, a leave taken)
is `period#/$defs/closed`.

### 2.9 `document`

What a file of `files/` is: its kind, its title, its path, and when known the
day it was issued, who issued it, the number it bears and its language. The
file itself is listed in the header of the segment with its digest, like any
part.

- **Each format gives the vocabulary of the kinds it knows** (rule 6); the
  block only fixes their form.
- `issuedBy` is an issuing body: a name, its Arabic form, and its numbers when
  it has some. A commercial register or a tax office issues a document without
  holding a registration number of its own.

### 2.10 `reference`

How one file points to a document that another file holds, or that is on
paper: its `number`, the day it was issued (`issuedOn`), and when they are
known its `kind`, from [vocab/reference-kinds.json](vocab/reference-kinds.json),
and the numbers of its `issuer`. Nothing of the document is copied. A reader
that holds a file of that kind, with that number, issued by a company with one
of those numbers, has found the document.

An entry of the books names its supporting document this way; a credit note
names the invoice it reduces; a summary invoice names its delivery notes; a
cancellation names what it cancels and what replaces it. A format that also
attaches a copy says so in a field of its own, beside the reference.

### 2.11 `bank-account`

The holder as the bank writes it, the bank and the branch in words, the
currency, and the number: the 20-digit RIB for an account in Algeria, the IBAN
and the BIC for an account abroad. At least one of `rib` and `iban` MUST be
given. Formats that carry bank details say what a reader shows of them (for
the company card, [`.firm`](../formats/firm/README.md), 4).

## 3. Versions

The blocks are numbered together, apart from the core and from the formats:
this is version 0.1. A format says which version of the blocks it uses by the
names it refers to. Adding an optional field or a type is a minor change;
anything else is major, and a format moves to a new version of the blocks only
by its own proposal ([process](../process/README.md), 7).

## 4. Adding or changing a block

A format that needs something the blocks do not have proposes it **here first**,
as a change of kind C to the shared layer, before using it
([process](../process/README.md), 4). A block, or a field of a block, enters
when two formats need it: the activity of a company and its contact entered
the `party` because the employee file, the company card and the invoice each
carried them. Until then, a format defines what it needs in its own schema,
beside the block (rule 2), and says in its proposal why it is not common.

## 5. What is not here yet

- **Legal forms.** `legalForm` is a free string: the Code de commerce was not
  read for this version.
- **Commune codes** and **activity codes**: no list was read at the source.
- **The forms** of the NIF, the commercial register number, the tax article,
  the national identification number, the identity card number, the social
  security number and the barcode number.
- **Units of measure.** The unit of a quantity is free text in the formats that
  have one.
- **The decimals of currencies other than the dinar.** A reader checks the
  precision of a sum in dinars only.
- **`.hr`** moved to these blocks in its parts 0.2 ([proposal
  0004](../proposals/0004-hr-parts-on-the-common-blocks.md)). Its parts 0.1, which
  define their own employer, person and address, stay readable.
