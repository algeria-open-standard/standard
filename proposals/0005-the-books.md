# Proposal 0005: the accounting books `.books`

| | |
| --- | --- |
| State | accepted, **provisional** ([GOVERNANCE.md](../GOVERNANCE.md), 4) |
| Kind | D ([the process](../process/README.md), section 1) |
| Authors | The founder of the project |
| Opened on | 2026-11-28 |
| Review until | Open: see "Decision" |
| Touches | a new format ([formats/books/](../formats/books/README.md)); [the map](../MAP.md); the registries of formats and implementations; the reference implementation |

The identifier changed from `ledger` to `books` on 2026-11-28, before the
format left the draft state: the extension `.ledger` is already used by
plain-text accounting tools (see "Compatibility").

**Revised on 2026-11-28 before publication.** Corrected in place with the blocks ([proposal 0003](0003-common-blocks-and-the-company-card.md)), still as version 0.1:

- a file says its **scope**: the books of the entity, or an extract of them. The first use the format lists, payroll software handing its entries to accounting software, is not "the books of one entity for one financial year", which the format first said every file was. An extract claims nothing of the rest and closes nothing;
- journals may say their kind (sales, bank, payroll, opening…), so that an importer maps them; opening balances are entries in a journal of kind `opening`;
- the supporting document of an entry is a common `reference` (`issuedOn`, where the format first wrote `date`), with the copy attached, when there is one, beside it (`attachment`); its kinds are a common vocabulary;
- the financial year and the period are closed periods of the blocks; a debit and a credit are the common unsigned decimal, with no more decimals than the currency of the books has;
- the kinds of auxiliary accounts are a vocabulary that may grow;
- a later segment is kept in the currency and the chart of accounts of the first (`books-currency-differs`, `books-chart-differs`): the format held the entity, the year and the scope to the first segment and had left these two free, so that a sum or an account number could change meaning inside one file;
- the codes of the rules are entered in [registry/findings.json](../registry/findings.json), to which the reference implementation is held.

## The need

Accounting entries move every month between a company and its accounting
firm, between payroll software and accounting software, from one accounting
program to the next, and to an auditor. Each program exports them in its own
layout; the receiver retypes them or writes a converter for each sender. The
receiver also cannot tell who wrote which entry, or whether an entry it was
sent last month has been changed since.

From 1 January 2027 the law asks for something close: an audited taxpayer
whose accounts are kept by computer hands over its files of entries "suivant
les spécifications techniques fixées par arrêté du ministre chargé des
finances" (code des procédures fiscales, art. 20 ter, created by the loi de
finances 2026, art. 74). That arrêté is not published. Décret exécutif
n° 09-110, art. 15, already requires accounting software to export entries
"dans un format aisément exploitable", without naming one.

## What exists

- **Files of entries for tax audits** in other countries (the French
  "fichier des écritures comptables", the SAF-T of the OECD) fix a list of
  fields per line of an entry. `.books` carries the fields such files hold,
  so that the Algerian layout can be produced from it once its arrêté is
  published ([formats/books/README.md](../formats/books/README.md), 8). It
  does not copy any of them: none follows the SCF, and none is sealed.
- **XBRL** describes financial statements, not entries.
- **Plain-text accounting** (Ledger, hledger) keeps entries as text for one
  person's use; it has no notion of the SCF, of a chain of writers, or of a
  seal. Its extension, `.ledger`, is the one this proposal first took
  (section "Compatibility").

## What is proposed

The format `.books` 0.1, profile `entries`: accounting entries of one entity
for one financial year, in the accounts of the SCF: its books, or an extract
of them.

1. **Parts** ([formats/books/README.md](../formats/books/README.md), 2):
   `books.header` in every segment (entity as a common `party`, `scope`
   books or extract, `writtenAs` entity or accountant, financial year, period,
   currency, chart, journals with their kind, `closedOn`); `books.accounts` in the first segment (general accounts with
   the entity's titles, auxiliary accounts of third parties under their
   collective account); `books.entries` in every segment (entries with
   journal, number, date, label, a common `reference` to the supporting
   document, the path of its attached copy,
   `validatedOn`, `corrects`, lines with account, auxiliary, debit or credit,
   foreign amount, lettering; control totals); `books.documents` and files
   for attached copies.
2. **The accounts**: the nomenclature of the arrêté du 26 juillet 2008 in
   `formats/books/vocab/scf-accounts.json`, with the cadre comptable
   (two-digit accounts) mandatory and every subdivision free; classes 0, 8, 9
   outside the cadre.
3. **An entry names its document and does not copy it**: an invoice by its
   number, its date and its seller's identifiers ([the map](../MAP.md), 3).
4. **The chain**: one entity, one financial year, one currency, one chart of
   accounts and one scope per file, those of its first segment; a
   later segment adds and corrects, never rewrites; nothing after the segment
   that closes the year; an extract closes nothing.
5. **The rules** a reader checks, with their codes
   ([formats/books/README.md](../formats/books/README.md), 7): balance, two
   lines at least, declared journals and accounts, the cadre, auxiliary
   accounts under their collective account, unique numbers across the file,
   corrections that name an existing entry, entries within their period, one
   entity and one year, control totals, and the warnings for a segment not
   written by the entity or its accountant, books not in DZD, and auxiliary
   accounts of employees.

## Compatibility

A new format: nothing changes for the files already issued, the core, the
seals or the common blocks.

**The identifier was first `ledger`.** The extension `.ledger` is already used
by the plain-text accounting tools Ledger and hledger and by the editors that
open their files, and the process says a format identifier does not reuse an
extension already in wide use ([process](../process/README.md), 4). On
2026-11-28 it became `books`: "the books" names an entity's accounting
records, journals, accounts and entries together. `.books` was checked on
2026-11-28 against fileinfo.com and filext.com (no entry), file.org (an entry
that names no program and no format) and a general web search. The only use
found is one viewer site (viewer.online) that gives `.books` as the library
backup of Alibrate, a reading app for phones, itself a ZIP archive; no desktop
program is tied to the extension, and such a backup is opened only by its own
app. The clash is judged small. The media type `application/vnd.aos.books+zip`
identifies the files whatever their extension.

## Security

- **An entry rewritten after it was sealed**: a later segment that gives the
  same number again is refused (example `atlas-conseil-2026-06-rewritten.books`);
  the sealed entry itself cannot change without breaking its seal.
- **Entries slipped in by someone else**: a segment whose issuer is not the
  entity and does not say it writes as its accountant is shown as such. A
  segment that says so is shown as said: no text and no directory records
  mandates, and the standard does not pretend to check one.
- **Books of another company appended** to a file: refused (`books-subject`).
- **Amounts**: decimal strings summed exactly; a line is a debit or a credit,
  never negative, so that a sign cannot hide a reversal.
- **What a `.books` file does not prove**: that its supporting documents exist, or
  that the entries are true. A seal says who wrote them and that they did not
  change since.

The independent security review required before a format is stable has not
taken place.

## Personal data

Payroll entries are about people. The format aggregates them by default and
names nobody; per-employee auxiliary accounts are allowed and a reader says
when a file holds them (`books-personal-data`), since the file is then
personal data within the meaning of loi n° 18-07. An auxiliary account of an
employee carries a label and no identifier. Aggregation hides nothing when an
entity has one employee; the format says so
([formats/books/README.md](../formats/books/README.md), 5). The personal
data review of the process (5.2) has not taken place.

## Legal basis

| Rule | Text | Where it was read |
| --- | --- | --- |
| Double entry, content of an entry, supporting document, closing, books | Loi n° 07-11 du 25 novembre 2007, art. 16 to 23 | JO n° 74 of 25 November 2007, p. 4 to 5 |
| National currency, translation, financial year | Loi n° 07-11, art. 12, 13, 30 | p. 4, 6 |
| Accounts kept by computer: content of an entry, validation, closing, export | Décret exécutif n° 09-110 du 7 avril 2009, art. 5, 6, 13, 15 | JO n° 21 of 8 April 2009, p. 4 to 6 |
| The nomenclature and the cadre comptable | Arrêté du 26 juillet 2008, 311-1, 312-1, 312.3 and the nomenclature | JO n° 19 of 25 March 2009, p. 39 to 45 (Arabic p. 45 to 52) |
| The payroll accounts | Same arrêté, functioning of accounts 42, 43, 44, 63 | p. 56 to 57, 62 to 63 |
| The tax audit file from 2027 | Code des procédures fiscales, art. 20 ter, created by loi n° 25-17, art. 74; art. 109 | JO n° 88 of 31 December 2025, p. 50 to 51, 61 |

Each source, its pages and its SHA-256: [sources/accounting/README.md](../sources/accounting/README.md).

**Not confirmed, and therefore checked by nothing**: the numbering of entries
and the list of journals (no text read fixes them); the technical
specifications of the tax audit file (not published); the rest of the arrêté
du 26 juillet 2008; amendments to the code de commerce, art. 9 to 16, since
1975.

## Examples and tests

Seven example files built to the byte by `formats/books/examples/build.mjs`,
with their verdict table ([formats/books/README.md](../formats/books/README.md), 9).
The reference implementation's checker is `impl/js/src/books.mjs`; `aos
verify` reads `.books` and `aos add --format books` writes it.
`impl/js/test/books.test.mjs` holds the examples to the table and to the
schemas, the cadre of the checker to the nomenclature read, the vocabulary to
the source file, the payroll entries of the examples to the payslip of the
`.hr` example, and each rule to a case written for it.

## Who will implement it

The reference implementation does. No other organisation has committed yet;
`.books` cannot leave the draft state before two do.

## Other paths set aside

- **Following a foreign file of entries field for field.** The Algerian layout
  is announced and not published; following another country's would fix
  names and rules that the arrêté may contradict.
- **Copying invoices into entries.** An entry names its document; the
  `.invoice` holds the rest.
- **Embedding the whole nomenclature as a closed list.** The text makes only
  the cadre mandatory; refusing a subdivision the entity opened would be
  stricter than the law.
- **One file per month.** A file per year keeps the numbering, the accounts
  and the corrections in one chain; a month is a segment.
- **Payroll per employee by default.** Aggregation is what an accounting
  firm needs to keep the books; individual pay stays in the payroll file.

## Objections and answers

None yet.

## Decision

2026-11-28: accepted, **provisional**, by the founder under the start-up rule
of [GOVERNANCE.md](../GOVERNANCE.md), 4. The review period of kind D (30
days), the committee's decision for a new format and on its identifier, the
security review and the personal data review have not taken place; this
proposal is to go through them when the committee exists.
