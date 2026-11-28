# Format `.books` 0.1: the accounting books

Status: draft. The words MUST, MUST NOT, SHOULD, SHOULD NOT and MAY have the
meaning of RFC 2119.

| | |
| --- | --- |
| Identifier | `books` |
| Extension | `.books` (see section 10) |
| Media type | `application/vnd.aos.books+zip` |
| Profile defined | `entries`: accounting entries of one entity for one financial year: its books, or an extract of them |
| Core required | AOS core 0.2 ([core](../../spec/core.md)), with seals and trust 0.3 ([seals](../../spec/seal.md), [trust](../../spec/trust.md)) |
| Common blocks | 0.1 ([common](../../common/README.md)): types, party, money, identifier, period, document, reference |

## 1. What it is for

Accounting entries travel all the time, and always retyped or exported in the
layout of one program: a company hands its month to its accounting firm, the
firm sends back its adjustments; payroll software sends the payroll entries to
the accounting software; a company changes accounting software; an auditor
asks for the books.

A `.books` file carries entries of one entity for one financial year, in the
accounts of the Algerian financial accounting system (SCF): the journals, the
accounts used, and each entry with its supporting document and its lines.
Whoever writes a part of the books writes a segment and seals it; whoever
continues them adds a segment after it. Nothing already written is rewritten.

A file says what it is, and a reader says it before anything else:

| `scope` | What the file is | Who writes it |
| --- | --- | --- |
| `books` | **The books of the entity**, complete for the periods its segments cover | The entity, its accountant |
| `extract` | **Some entries**, handed over to be entered in the books: those of a subsidiary system or of one journal. It claims nothing of the rest | Payroll software (the payroll journal of a month), invoicing software (the sales of a period), a branch |

The two are not the same thing to rely on. An auditor who is given an extract
has not been given the books; accounting software that receives the payroll
journal of June from payroll software has received an extract, and enters it.

| Use | Seal |
| --- | --- |
| Moving entries between two programs of the same company | Not needed |
| The month handed to the accounting firm, the adjustments sent back, the books given to an auditor | **Expected.** The seal says who wrote which entries, and that they were not changed since |

An unsealed `.books` file is a conforming file ([core](../../spec/core.md), 3.5);
the reader says what it is worth.

## 2. The parts

| Type | Recommended file | Required | Content | Schema |
| --- | --- | --- | --- | --- |
| `books.header` | `parts/books.json` | in every segment | Whose entries, books or extract, the financial year, the period of the segment, the currency, the chart, the journals | [header](schema/header.schema.json) |
| `books.accounts` | `parts/accounts.json` | in the first segment | The general accounts used, with the entity's titles, and the auxiliary accounts of third parties | [accounts](schema/accounts.schema.json) |
| `books.entries` | `parts/entries.json` | in every segment | The entries, and their control totals | [entries](schema/entries.schema.json) |
| `books.documents` | `parts/documents.json` | no | What the attached supporting documents are | [documents](schema/documents.schema.json) |
| `file` | `files/…` | no | A copy of a supporting document | |

Journals and accounts are declared once in the file, by the first segment that
uses them; a later segment declares only what it adds. This keeps a segment
small and makes a later writer use the accounts already opened.

### 2.1 `books.header`

- `entity`: a common [party](../../common/README.md#22-party): whose books
  these are, named by their numbers. The rest of the entity is in its card
  ([`.firm`](../firm/README.md)).
- `scope`: `books` or `extract` (section 1). The same for every segment of a
  file: an extract is not continued by the books, nor the books by an extract.
- `writtenAs`: `entity` when the entity writes its own books, `accountant`
  when its accountant does. The claim is the issuer's: no text read lets a
  reader check a mandate, and the reader shows it as said (section 6).
- `financialYear`: a closed [period](../../common/README.md#28-period).
  Twelve months, the calendar year unless authorised otherwise (loi n° 07-11,
  art. 30).
- `period`: the days the entries of this segment fall in, inside the year;
  a closed period too.
- `currency`: an ISO 4217 code. The books of an Algerian entity are kept in the
  national currency (loi n° 07-11, art. 12); operations in a foreign currency
  are translated (art. 13), and a line keeps the foreign amount in
  `currencyAmount`.
- `chart.system`: `scf-2008` for the nomenclature of the arrêté du 26 juillet
  2008, or `x-…` for another chart, which a reader shows without checking it.
- `journals`: each with a `code` and a `label` (`labelAr` too), and
  optionally its `kind`, a code of
  [vocab/journal-kinds.json](vocab/journal-kinds.json) (`sales`, `purchases`,
  `bank`, `cash`, `payroll`, `general`, `opening`, `closing`): the codes of
  journals are each entity's own, and the kind is what lets an importer put
  the entries of "PA" in its own payroll journal. No text read lists the
  journals an entity must keep (section 11).
- `closedOn`: set by the segment that closes the year (loi n° 07-11, art. 19:
  a closing procedure "destinée à figer la chronologie et à garantir
  l'intangibilité des enregistrements"; décret exécutif n° 09-110, art. 13).
  Never in an extract, which closes nothing.

**Opening balances** are entries like the others: the balances carried forward
from the year before are written at the first day of the year, in a journal the
entity declares with the kind `opening`. The format gives them no field of
their own, and a reader does not check them against another year's file.

### 2.2 `books.accounts`

- `accounts`: each general account used, with its `number` and the `label`
  the entity gives it (`labelAr` too).
- `auxiliary`: the individual accounts of third parties, each under its
  collective account: a `code`, a `label`, the `collective` account (411 for a
  client, 401 for a supplier), a `kind`, a code of
  [vocab/auxiliary-kinds.json](vocab/auxiliary-kinds.json), and for a company
  its `identifiers`, so that its card is found without being copied.

### 2.3 `books.entries`

Each entry:

| Field | What it is | Basis |
| --- | --- | --- |
| `journal` | The code of a declared journal | Loi n° 07-11, art. 20 (livre journal) |
| `number` | Unique within its journal in the whole file | No text read fixes the numbering (section 11) |
| `date` | The day the operation is recorded on | Loi n° 07-11, art. 16 (chronological order) |
| `label`, `labelAr` | What the operation is | Art. 17 ("le contenu") |
| `reference` | The supporting document, a common [reference](../../common/README.md#210-reference): its `kind` (required here), its `number`, the day it was issued (`issuedOn`), and the `identifiers` of its `issuer` | Art. 17 and 18; décret exécutif n° 09-110, art. 5 |
| `attachment` | The path of the copy of that document attached to the segment, when there is one | |
| `validatedOn` | The day the entry was validated; absent while it is not | Décret exécutif n° 09-110, art. 6 |
| `corrects` | The entry (`journal`, `number`) this one corrects or reverses | Section 6 |
| `lines` | Two or more | Loi n° 07-11, art. 16 |

Each line: an `account`, an `auxiliary` account under it when the third party
is individualised, a `label` when the line needs its own, **either** a `debit`
**or** a `credit` (a decimal string, never negative, with no more decimals
than the currency of the books has: two for the dinar), a `currencyAmount` (a
[money](../../common/README.md#26-money): the amount in the foreign currency
of the operation), and a `lettering` (`code`, `date`) that ties the lines
settling each other, an invoice and its payment.

`totals`, when given: the number of entries and the sums of the debits and of
the credits of the part, which a reader checks.

**An entry names its supporting document; it does not copy it.** An entry that
records an invoice gives `kind: invoice`, the invoice number, its date and the
identifiers of the seller: that is enough to find the `.invoice` the seller
issued with that number ([the map](../../MAP.md), 3). Nothing of the invoice's
lines is repeated in the books. The kinds are those of
[common/vocab/reference-kinds.json](../../common/vocab/reference-kinds.json),
the same for every format that names a document.

### 2.4 `books.documents`

What each attached copy is: a common [document](../../common/README.md#29-document)
whose kind is a code of
[common/vocab/reference-kinds.json](../../common/vocab/reference-kinds.json).
An entry points to its copy by `attachment`.
Attaching copies is never required: the law asks an entry for the reference of
its document, not for the document.

## 3. What the format does not carry

- **No financial statements.** The balance sheet and the income statement are
  computed from the entries; their presentation is a matter of another text of
  the arrêté, not read for this version.
- **No copy of an invoice, a payslip or a bank statement inside an entry.**
  The entry names the document; a copy may be attached as a file.
- **No person's number.** An auxiliary account of an employee has a label and
  no identifier (section 5).
- **No budget or management accounting.** Classes 0, 8 and 9 may be used, as
  the nomenclature allows, but the format gives them no meaning.

## 4. The accounts and the cadre

The nomenclature of the arrêté du 26 juillet 2008 (JO n° 19 of 25 March 2009,
p. 39 to 45) is in [vocab/scf-accounts.json](vocab/scf-accounts.json), with its
titles in French and Arabic. It was read in the Journal officiel and checked
title by title ([sources/accounting](../../sources/accounting/README.md)).

- **The cadre comptable is mandatory** (312-1, p. 39): the two-digit accounts,
  for every entity whatever its activity and its size. An entity may open any
  subdivision inside it.
- **The longer numbers are proposed**, not imposed (312-1). A file may use
  `4457` or `70611`: the reader checks the cadre, not the subdivision.
- **Classes 0, 8 and 9** are not part of the cadre and are used freely (312.3,
  p. 40).
- Two-digit numbers the text prints "(disponible)" (14, 19, 24, 25, 55, 56, 57,
  79) and numbers it does not print (71) are not in the cadre.

With `chart.system` `scf-2008`, a reader MUST refuse a general account that is
not inside the cadre (`books-account-outside-cadre`), and MUST refuse a line
on an account the file does not declare (`books-account-unknown`).

**The accounts payroll uses**, as the functioning of accounts says (p. 56 to
57, 62 to 63): 631 debited with gross pay; 421 credited with gross pay and
debited with the employee share of social contributions (credited to 43), the
taxes withheld (credited to 442) and the payment; 635 with the employer
contributions, credited to 431 or 432; 442 "des impôts retenus sur salaires".
The text names "sécurité sociale" (431) and does not name the CNAS; how 431 is
split between bodies is the entity's choice.

## 5. Personal data

Payroll entries are about people. A `.books` file can hold them in two ways:

- **Aggregated** (the default, and what the examples do): one entry per
  period for gross pay, withholdings, contributions and the payment, on the
  collective accounts 421, 431, 442. Nobody is named.
- **Per employee**: an auxiliary account of kind `employee` under 421 for each
  person. The file then names people and their pay: it is personal data
  within the meaning of loi n° 18-07, and whoever sends it and whoever keeps it
  answer for it ([trust](../../spec/trust.md), 4).

A writer SHOULD aggregate payroll entries in a file that leaves the entity,
and MAY write them per employee when the receiver keeps the individual
accounts (an accounting firm that keeps the entity's 421 per person). A reader
MUST say when a file holds auxiliary accounts of employees
(`books-personal-data`). An auxiliary account of an employee carries a label
and no identifier: no NIN, no social security number.

**Aggregation hides nothing when there is one employee.** The examples are of
a company with one employee: their aggregated payroll is that person's pay. A
writer cannot make such a file anonymous by aggregating it, and should treat
it as personal data.

**Withholding and the salt.** Withholding is not a use of this format: books
without their header or their entries cannot be checked, and say nothing. Every
part accepts a `salt` ([common](../../common/README.md), 1, rule 8); a writer
need not give one, per employee or not. A file that names employees is
protected by who receives it, not by what its holder leaves out.

## 6. The chain: who writes, and what a later segment may do

A `.books` file is about **one entity** and **one financial year**, is kept in
**one currency** and **one chart of accounts**, and has **one scope**: the
books, or an extract of them (section 1). These five are those of the first
segment, for the whole file: a sum or an account number of a later segment
means what it means in the first. Each segment is
written and sealed by whoever wrote its entries: the entity itself, or its
accountant. The month after, or the review of the same month,
is a new segment after the others.

A later segment MAY:

- add entries, of the same period or of a later one within the year;
- correct an entry by a new entry that names it in `corrects` (a reversal, a
  reclassification);
- declare journals and accounts the earlier segments did not;
- close the year (`closedOn`), when the file is the books.

A later segment MUST NOT:

- write an entry with the number of an entry already written in the file, in
  the same journal (`books-entry-duplicate`). A sealed entry stays as it was;
  décret exécutif n° 09-110, art. 6 and 13, forbids changing a validated
  entry, and a file never changes a sealed segment;
- be about another entity (`books-subject`) or another year (`books-year`),
  or change the scope of the file (`books-scope`);
- be kept in another currency (`books-currency-differs`) or another chart of
  accounts (`books-chart-differs`) than the first segment;
- close the year in an extract (`books-closing-in-extract`);
- add entries after the segment that closed the year (`books-after-closing`).

A segment written by an issuer that is not the entity, and that does not say
it writes as its accountant, is shown as what it is
(`books-not-self-issued`). A segment that says it writes as the accountant is
not checked further: nothing in the files or the directory records who is
whose accountant.

## 7. The rules of the format

On top of the verification of the core, a reader checks:

| Code | Level | When |
| --- | --- | --- |
| `books-part-missing` | error | A segment holds no `books.header` or no `books.entries`; the first segment holds no `books.accounts` |
| `books-part-unreadable` | error | A part is not JSON |
| `books-part-withheld` | warning | A part was withheld: what it holds is not checked |
| `books-subject` | error | A segment holds the books of another entity than the first (the rule of the common blocks: one number in common, none in conflict) |
| `books-year` | error | A segment is about another financial year than the first |
| `books-scope` | error | A segment does not say whether it is the books or an extract, or says otherwise than the first |
| `books-currency-differs` | error | A segment is kept in another currency than the first |
| `books-chart-differs` | error | A segment uses another chart of accounts (`chart.system`) than the first |
| `books-closing-in-extract` | error | A segment of an extract closes the financial year |
| `books-period` | error | The period of a segment does not lie within its financial year |
| `books-not-self-issued` | warning | The issuer is not the entity and does not say it writes as its accountant |
| `books-currency` | warning | An Algerian entity's books are not in DZD (loi n° 07-11, art. 12) |
| `books-journal-unknown` | error | An entry is in a journal the file does not declare |
| `books-account-unknown` | error | A line is on an account the file does not declare |
| `books-account-outside-cadre` | error | A declared account of the SCF chart is outside the cadre comptable (section 4) |
| `books-auxiliary` | error | A line names an auxiliary account the file does not declare, or one that sits under another collective account |
| `books-entry-lines` | error | An entry has fewer than two lines, or no debit, or no credit (loi n° 07-11, art. 16) |
| `books-unbalanced` | error | The debits of an entry do not equal its credits (art. 16) |
| `books-amount-decimals` | error | A debit or a credit has more decimals than the currency of the books has (two for the dinar) |
| `books-entry-duplicate` | error | An entry has the number of another in the same journal, in this segment or an earlier one |
| `books-entry-outside-period` | error | An entry is dated outside the period of its segment |
| `books-correction-target` | error | An entry corrects an entry the file does not hold before it |
| `books-after-closing` | error | A segment adds entries after the segment that closed the year |
| `books-totals` | error | The control totals are not those of the entries |
| `books-personal-data` | warning | The file holds auxiliary accounts of employees (section 5) |
| `identifier-form` | error | A number of the entity or of an auxiliary account does not have the form its scheme states (today: the NIS) |
| `code-unknown` | warning | A kind of journal, of auxiliary account or of supporting document is not a code of its vocabulary, nor an `x-…` code of the writer's own: it is shown as written (the rule of the common blocks) |

Amounts are summed as exact decimals, never as floating-point numbers: a
reader MUST find `0.1 + 0.2` equal to `0.3`.

The codes of these rules, with their level, are listed with those of the core and of the other formats in [registry/findings.json](../../registry/findings.json) (layer `books`).


What a reader does **not** check: that a debit to 631 is matched by a credit to
421, or any other rule of the functioning of accounts; that a supporting
document exists; that the numbering of entries has no gap. These are matters
of the accountant and of the auditor, not of the file.

## 8. The tax audit file of 2027, and `.books`

From 1 January 2027, a taxpayer audited whose accounts are kept by computer
hands over "une copie des fichiers des écritures comptables […] présentés
suivant les spécifications techniques fixées par arrêté du ministre chargé des
finances" (code des procédures fiscales, art. 20 ter, 3-B, created by the loi
de finances 2026, loi n° 25-17, art. 74, in force by its art. 109). That arrêté
**was not found** on 2026-11-28 ([sources/accounting](../../sources/accounting/README.md)).
Décret exécutif n° 09-110, art. 15, already requires accounting software to
export the entries "dans un format aisément exploitable indépendamment du
logiciel de comptabilité", and names no format.

**`.books` is not that layout.** No one can follow a specification that is not
published. What `.books` does is carry every field such a file of entries
usually holds, so that the layout can be produced from it once the arrêté
fixes it:

| Field such files hold | In `.books` |
| --- | --- |
| Journal code and label | `entry.journal`; `header.journals[].label` |
| Entry number and date | `entry.number`, `entry.date` |
| Account number and label | `line.account`; `accounts[].label` |
| Auxiliary account number and label | `line.auxiliary`; `auxiliary[].label` |
| Document reference and date | `entry.reference.number`, `entry.reference.issuedOn` |
| Label of the entry | `entry.label` (`line.label` when a line has its own) |
| Debit, credit | `line.debit`, `line.credit` |
| Lettering and its date | `line.lettering.code`, `line.lettering.date` |
| Validation date | `entry.validatedOn` |
| Foreign-currency amount and currency | `line.currencyAmount.value`, `line.currencyAmount.currency` |

This is the list files of entries handed to tax administrations commonly hold
(the French "fichier des écritures comptables" is one example). Once the
arrêté is published, the standard will say how a `.books` maps to it, field by
field, in a minor version; a field the arrêté requires that `.books` lacks
will be added then.

## 9. Examples

Built by [examples/build.mjs](examples/build.mjs), the same bytes every time.
Everything is invented. SARL Atlas Conseil's June 2026: the pay of its one
employee, aggregated, drawn from the payslip of June 2026 of the `.hr` example
`amine-benali-2026.hr` (a test holds them equal; the employer contributions are
an invented figure, not a rate); invoice `ATL-2026-0042` to EURL Numidia Tech,
its payment and their lettering; the transfer of the pay. The accounting firm
EURL Cabinet Soummam reviews the month in a second segment: bank charges, and
the sale moved from 706 to 705 by a correcting entry. The last files are
those a reader refuses, each for one rule. The keys of Atlas
Conseil and Numidia Tech are the test keys of the `.hr` examples; the firm's is
in [examples/keys/](examples/keys/). Verdicts with [examples/trust.json](examples/trust.json).
The expected answers are in [examples/vectors.json](examples/vectors.json),
which an implementation reads in its tests; the table is written from that file
by the build of the examples, and the reference is held to it.

<!-- vectors: written by examples/build.mjs from examples/vectors.json; do not edit by hand -->

| File | Valid | Sealed | Integrity | Chain | Origin | Segments | Time of the seals | Findings (segment) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `atlas-conseil-2026-06.books` | yes | all | intact | complete | known | sealed | declared | none |
| `atlas-conseil-2026-06-unsealed.books` | yes | none | unproven | complete | unknown | unsealed | no seal | `unsealed` (1) |
| `atlas-conseil-2026-06-reviewed.books` | yes | all | intact | complete | known | sealed, sealed | declared | none |
| `atlas-conseil-2026-06-per-employee.books` | yes | all | intact | complete | known | sealed | declared | `books-personal-data` (1) |
| `atlas-conseil-2026-06-payroll-extract.books` | yes | all | intact | complete | known | sealed | declared | none |
| `atlas-conseil-2026-06-unbalanced.books` | **no** | all | intact | complete | known | sealed | declared | error `books-unbalanced` (1) |
| `atlas-conseil-2026-06-outside-cadre.books` | **no** | all | intact | complete | known | sealed | declared | error `books-account-outside-cadre` (1) |
| `atlas-conseil-2026-06-rewritten.books` | **no** | all | intact | complete | known | sealed, sealed | declared | error `books-entry-duplicate` (2) |
| `atlas-conseil-2026-06-another-currency.books` | **no** | all | intact | complete | known | sealed, sealed | declared | `books-currency` (2), error `books-currency-differs` (2) |
| `atlas-conseil-2026-06-another-chart.books` | **no** | all | intact | complete | known | sealed, sealed | declared | error `books-chart-differs` (2) |

<!-- /vectors -->

The number in brackets is the segment.

- `atlas-conseil-2026-06-unsealed.books`, sealed afterwards with the key of
  Atlas Conseil (`aos seal`), gives `atlas-conseil-2026-06.books` to the byte.
- `atlas-conseil-2026-06-reviewed.books`: the firm's segment says
  `writtenAs: accountant`, so no `books-not-self-issued` is given.
- `atlas-conseil-2026-06-payroll-extract.books`: the payroll journal of June
  alone, as payroll software writes it for the accounting software. Its scope
  is `extract`; it declares the one journal (`PA`, kind `payroll`) and the five
  accounts it uses, and its three entries are those the books of June hold, to
  the figure. They are not validated: the accounting software validates what
  it enters.
- `atlas-conseil-2026-06-rewritten.books`: the firm's segment writes the sale
  again under its number, with other amounts, instead of correcting it.
- `atlas-conseil-2026-06-outside-cadre.books`: the sale on account 7106; there
  is no account 71 in the nomenclature.

Try it:

```sh
cd formats/books/examples
node ../../../impl/js/src/cli.mjs verify atlas-conseil-2026-06-reviewed.books --trust trust.json
node ../../../impl/js/src/cli.mjs verify atlas-conseil-2026-06-rewritten.books --trust trust.json
```

## 10. The extension

The format was first written as `.ledger`. That extension is already used:
lists of extensions and the tools' own manuals tie it to the plain-text
accounting files of Ledger and hledger (hledger reads `.ledger` as one of the
extensions of its journal format, and the Emacs `ledger-mode` and other
editors open it). These are text files of the same domain, which a user may
well keep on the same computer; a double click on a file of this standard
would have opened it in one of those tools, which do not read a ZIP container.
The process says a format identifier "does not reuse a file extension already
in wide use" ([process](../../process/README.md), 4).

On 2026-11-28 the identifier became `books`, the extension `.books`. "The
books" is the usual name of an entity's accounting records; it covers the
journals, the accounts and the entries this format holds, where "ledger"
strictly names the general ledger only.

`.books` was checked on 2026-11-28 against fileinfo.com and filext.com (no
entry), file.org (an entry that names no program and no format) and a general
web search. The only use found is one viewer site (viewer.online) that gives
`.books` as the library backup of Alibrate, a reading app for phones, itself a
ZIP archive; no desktop program is tied to the extension, and such a backup is
opened only by its own app. The clash is judged small.

The media type, `application/vnd.aos.books+zip`, is what identifies a file of
this format, whatever its extension.

## 11. Legal basis, and what was not read

| Rule | Text | Read |
| --- | --- | --- |
| Double entry: each entry debits and credits, debit equals credit, chronological order | Loi n° 07-11 du 25 novembre 2007, art. 16 | JO n° 74 of 25 November 2007, p. 4 |
| An entry gives the origin, the content, the imputation and the reference of its supporting document; each entry rests on a dated document | Loi n° 07-11, art. 17 and 18 | p. 4 |
| A closing procedure fixes the chronology and the intangibility of the records | Loi n° 07-11, art. 19 | p. 4 |
| Books: journal, general ledger, inventory | Loi n° 07-11, art. 20 to 23 | p. 4 to 5 |
| National currency; foreign-currency operations translated | Loi n° 07-11, art. 12 and 13 | p. 4 |
| Financial year: twelve months, the calendar year | Loi n° 07-11, art. 30 | p. 6 |
| Accounts kept by computer; a validated entry is not changed; export "dans un format aisément exploitable" | Décret exécutif n° 09-110 du 7 avril 2009, art. 5, 6, 13, 15 | JO n° 21 of 8 April 2009, p. 4 to 6 |
| The nomenclature, the cadre comptable mandatory, longer numbers proposed, classes 0, 8, 9 free | Arrêté du 26 juillet 2008, 311-1, 312-1, 312.3, and the nomenclature | JO n° 19 of 25 March 2009, p. 39 to 45 (Arabic p. 45 to 52) |
| The functioning of the payroll accounts | Same arrêté | p. 56 to 57, 62 to 63 |
| The tax audit file of entries, to specifications set by arrêté, from 1 January 2027 | Code des procédures fiscales, art. 20 ter, created by loi n° 25-17 (loi de finances 2026), art. 74; in force by art. 109 | JO n° 88 of 31 December 2025, p. 50 to 51, 61 |
| Personal data | Loi n° 18-07 du 10 juin 2018 | as the core already cites it ([trust](../../spec/trust.md), 4) |

Each text, the pages read and its SHA-256 are in
[sources/accounting/README.md](../../sources/accounting/README.md).

**Not read or not confirmed, and therefore checked by nothing:**

- how entries and journals are numbered, and which journals an entity must
  keep: no text read fixes them;
- the arrêté that sets the technical specifications of the tax audit file
  (section 8): not published as of 2026-11-28;
- the rest of the arrêté du 26 juillet 2008 (valuation, financial statements,
  the functioning of accounts other than 42, 43, 44, 63, 64);
- amendments to articles 9 to 16 of the code de commerce since 1975;
- the French titles of the nomenclature on pages 40 and 45 were checked against
  the layout text, not the page image.

A `.books` file is not a book of the entity within the meaning of the law,
and replaces none: it carries entries, as their writer wrote them.
