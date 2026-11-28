# Format `.invoice` 0.1: the invoice and the documents of its family

Status: draft. The words MUST, MUST NOT, SHOULD, SHOULD NOT and MAY have the
meaning of RFC 2119.

| | |
| --- | --- |
| Identifier | `invoice` |
| Extension | `.invoice` |
| Media type | `application/vnd.aos.invoice+zip` |
| Profile defined | `trade-document`: one commercial document, as its seller issued it, and its cancellation if there is one |
| Core required | AOS core 0.2 ([core](../../spec/core.md)), with seals and trust 0.3 ([seals](../../spec/seal.md), [trust](../../spec/trust.md)) |
| Common blocks | 0.1 ([common](../../common/README.md)): types, party, person, address, contact, money, identifier, document, reference, bank-account |

## 1. What it is for

Between two companies, an invoice is made out by the seller, sent, typed again
by the buyer into its own software, checked against the order and the
delivery, recorded in both sets of books, paid, and kept ten years. Each step
retypes it, and each retyping is a chance of error or fraud: a total that does
not add up, a NIF left out, an account to pay that is not the seller's.

A `.invoice` file carries the document as data that a program reads: the
seller and the buyer, the lines, the taxes, the totals, how and when it is
paid. Its seller seals it. Whoever receives it checks the seal, checks that the
mentions the law asks for are there and that the figures add up, and reads it
in its own software without retyping it. Its accounting records it by its
number ([`.books`](../books/README.md), [the map](../../MAP.md)).

| Use | Seal |
| --- | --- |
| Moving an invoice between two programs of the same company | Not needed |
| The invoice sent to the buyer | **Expected.** Only the seal of the seller says that the document comes from it, and that the account to pay is the one it gave |

An unsealed `.invoice` file is a conforming file ([core](../../spec/core.md),
3.5); the reader says what it is worth.

What this format is **not**: it is not the electronic invoice of a state
platform, and it does not say that it replaces the paper invoice with its wet
stamp and signature. Section 10 says what was read on both and what is left to
the legal audit.

## 2. One file, one document

A `.invoice` file holds **one document**: its first segment, written by the
seller. A later segment can only **cancel** it (2.4). Another document,
corrected or not, is another file with its own number.

### 2.1 The kinds

The kinds are those that décret exécutif n° 05-468 of 10 December 2005 sets the
conditions of, and the credit note that practice uses
([vocab/kinds.json](vocab/kinds.json)).

| `kind` | What | Basis |
| --- | --- | --- |
| `invoice` | The invoice of every sale of goods or services between economic agents, and of a sale to a consumer who asks for it | Décret 05-468, art. 2 to 11; loi n° 04-02, art. 10 to 13 |
| `summary-invoice` | The invoice of a month of deliveries to one customer made under delivery notes | Décret 05-468, art. 14 and 17 |
| `delivery-note` | The note that replaces the invoice for repeated and regular sales to the same customer, under an authorisation | Décret 05-468, art. 14 to 16 |
| `credit-note` | A reduction after an invoice | No text read defines it (2.3) |

**Not in 0.1**: the transfer note (bon de transfert, décret 05-468, art. 12 and
13), which moves a company's own goods without a sale, has no buyer and no
price: it belongs with transport documents. The document standing for an
invoice of décret exécutif n° 16-66 (bon de transaction commerciale): its
article 8 and its annexed models were not read.

### 2.2 The number

`number` is the sequence number of the document in the seller's series, which
the decree wants "ininterrompue et chronologique" (art. 10), and `issuedOn` its
date (art. 3). One file cannot show that the series has no gap: that is checked
by whoever holds the series, the seller's software and its books. A cancelled
invoice keeps its number in the series (2.4).

### 2.3 The credit note

No text read defines a credit note or its mentions. Two texts read bear on it:
décret 05-468, art. 6, which defines the "ristourne", a reduction computed over
a period, so granted after the invoices it concerns; and the code des taxes sur
le chiffre d'affaires, art. 18, which lets the VAT of operations "résiliées,
annulées ou qui restent impayées" be set off. The format therefore treats a
credit note as follows, which is **its own reading**, to be confirmed by the
legal audit:

- it is a document of its own, with its own number in the seller's series and
  its own date, sealed by the seller;
- it names the invoice it reduces (`credits`, a common
  [reference](../../common/README.md#210-reference): its number, its date, and
  the numbers of its seller), and why (`reason`);
- it carries the mentions of an invoice, so that both parties and their books
  can match it, except the method and date of payment, which a reduction does
  not have;
- its amounts are **positive**: the kind says they are deducted. A reader and
  the books subtract them.

### 2.4 Cancellation

The decree: "La facture régulièrement annulée doit faire l'objet d'une mention
« facture annulée » inscrite clairement en diagonale" (art. 10). On paper, the
cancelled invoice stays in the stub book, marked.

A `.invoice` file does the same: the seller **appends a segment** to the file
of the document, holding a part `invoice.cancellation` (the document
cancelled, named by a common reference; the day; the reason; and the document
issued in its place if there is one, named the same way), and seals it. Why a later segment and not a new
document:

- the cancelled document stays, unchanged and still sealed, with its number in
  the series, as the decree wants; the mark is added beside it, not over it;
- whoever holds the file with its last segment sees the document and its
  cancellation together, both sealed by the seller.

The limit of the core applies: a file from which the last segment was removed
stays valid ([core](../../spec/core.md)). A buyer who kept the file before the
cancellation does not see it until the seller sends the new file. The seller
SHOULD send it, and its books record the cancellation.

Only the seller cancels its document, once, by its own number. A segment that
holds another document, or that is neither the document nor its cancellation,
is refused.

## 3. The parts

| Type | Recommended file | Required | Content | Schema |
| --- | --- | --- | --- | --- |
| `invoice.document` | `parts/document.json` | yes, in the first segment | The document | [document](schema/document.schema.json) |
| `invoice.cancellation` | `parts/cancellation.json` | in a later segment | The cancellation of the document | [cancellation](schema/cancellation.schema.json) |
| `invoice.documents` | `parts/documents.json` | no | What the attached papers are: a printed copy stamped and signed, the purchase order, a proof of delivery | [documents](schema/documents.schema.json) |
| `file` | `files/…` | no | An attached paper | |

**Withholding and the salt.** Withholding is not a use of this format: the
document is one part, and a copy without it gives nothing. Every part accepts
a `salt` ([common](../../common/README.md), 1, rule 8); a writer need not
give one, for a consumer's invoice either, whose name and address are in the
document itself. An attached paper may be withheld like any file.

The schemas say what is **well formed**. Whether the mentions the law asks for
are there is said by the checks of section 5, each with its article: a missing
mention is reported as such, not hidden in a schema error.

## 4. The document

### 4.1 The seller and the buyer

The seller is a [`party`](../../common/README.md#22-party), which carries the
mentions of art. 3, 1°: its name or company name, its legal form, its numbers,
its address, the nature of its `activity`, and its `contact` (telephone, fax,
e-mail). Beside the party, what an invoice alone asks of a seller: `capital`
(a [money](../../common/README.md#26-money), when there is one), `person`
(surname and given names, when the seller is a natural person), and
`taxRegime` (`ifu` for a seller under the impôt forfaitaire unique, who may
not mention VAT).

A business buyer (`kind: business`) is its party too, with `person` when it is
a natural person trading and `vatExempt` when it is exempt from VAT. A
consumer (`kind: consumer`) is a
[`person`](../../common/README.md#23-person) and an address: the decree asks
nothing more of a consumer (art. 3, last paragraph), and a consumer is not a
party.

An invoice shows of the two companies what its decree requires it to show;
that is why their name, form, address and activity are written here and not
left to their cards ([the map](../../MAP.md), 3).

### 4.2 The lines

Each line: `designation` (and `designationAr`), `quantity`, `unit`,
`unitPrice` excluding taxes, the reductions of the line (`allowances`, of kind
`remise`, `rabais` or `ristourne`, décret 05-468, art. 5 and 6), `amount`
excluding taxes, and `vatRate` (a rate in per cent, or `null` with
`vatExemption` saying why). `nature` (`goods` or `service`) and `productId`
(an [identifier](../../common/README.md#27-identifier) of the goods:
`gs1:gtin` for the number under a barcode) MAY be given. The `unit` is free
text: no list of units was read.

### 4.3 What is added and what is taken off

- `charges`: transport not in the unit price nor invoiced apart (art. 7); the
  price supplements of art. 8 (interest on a sale on credit, commissions,
  brokerage, insurance re-invoiced); deposits on returnable packaging and costs
  advanced for a third party (art. 9). Each has its `kind`, a code of
  [vocab/charge-kinds.json](vocab/charge-kinds.json), and its own rate of VAT,
  or `null`.
- `allowances`: reductions on the whole document, determined at the sale (art.
  5), each at the rate of the lines it reduces.

### 4.4 Taxes and totals

- `taxes`: one entry per tax and rate, with its nature (`vat`, or `other` with
  its label), its rate, its base and its amount (art. 3, "nature et taux des
  taxes"; VAT shown apart, code des taxes sur le chiffre d'affaires, art. 64).
- `totals`: `excludingTax` (art. 3, "prix total hors taxes"), `tax`,
  `includingTax`, and the total including taxes in words (art. 3, "libellé en
  chiffres et en lettres"): `inWords` in Latin script, `inWordsAr` in Arabic.
- **In which language the words are**: the decree does not say. One of the two
  is required, both are allowed. Whether the law on the use of the Arabic
  language requires the Arabic was not read, and is left to the legal audit.

### 4.5 Payment

`payment`: `method`, a code of
[vocab/payment-methods.json](vocab/payment-methods.json) (cash, cheque,
transfer, card, direct debit, bill of exchange, promissory note, other), and
`dueOn`, the date of settlement (art. 3), `terms` in words, and `account`, the
[bank account](../../common/README.md#211-bank-account) to pay.

The account to pay is what a fraudster changes. A reader that holds the
**sealed company card** of the seller ([`.firm`](../firm/README.md)) MUST
compare the account with the card's bank details and say when it is not among
them (`invoice-account-not-in-card`); it MUST NOT pay an account that is not on
the card on the strength of the invoice alone, and SHOULD confirm it with the
seller by another channel.

### 4.6 Delivery note and summary invoice

A delivery note gives, besides the mentions of an invoice, the number and date
of the decision that authorises it (`authorisation`, art. 15 and 16) and the
deliverer or carrier (`carrier`, art. 15): a
[person](../../common/README.md#23-person), with the number of the identity
card among its `identifiers`, under the scheme `dz:cni`. A summary invoice
gives the `month` it covers and the delivery notes it sums up
(`deliveryNotes`, art. 17), each named by a common reference: its number and
its date.

## 5. The rules of the format

On top of the verification of the core, a reader checks:

| Code | Level | When |
| --- | --- | --- |
| `invoice-part-missing` | error | The first segment holds no `invoice.document` |
| `invoice-document` | error | The document part is not JSON |
| `invoice-document-withheld` | warning | The document was withheld: nothing can be checked |
| `invoice-mention-missing` | error | A mention the law asks for is missing; the finding names it (`mention`) and its article (`basis`) |
| `invoice-mention-fax` | warning | The fax number of the seller or of a business buyer is missing (5.1) |
| `invoice-arithmetic` | error | A line, a tax or a total does not add up, or an amount has more decimals than its currency has, two for the dinar (section 6) |
| `invoice-vat-not-allowed` | error | VAT is mentioned while the buyer is exempt from it (art. 3) or the seller is under the impôt forfaitaire unique (CTCA, art. 64) |
| `invoice-vat-rate-unknown` | warning | A rate of VAT is not in [vocab/vat-rates.json](vocab/vat-rates.json), or not in force on the day of the document |
| `invoice-credit-note` | error | A credit note does not name the invoice it reduces |
| `invoice-summary` | error | A summary invoice does not give its month and its delivery notes (art. 17) |
| `invoice-delivery-note` | error | A delivery note does not give its authorisation or its carrier (art. 15 and 16) |
| `identifier-form` | error | A number does not have the form its scheme states (today: the NIS) |
| `code-unknown` | warning | A method of payment, a kind of charge, of attached paper or of document named is not a code of its vocabulary, nor an `x-…` code of the writer's own: it is shown as written (the rule of the common blocks) |
| `invoice-not-self-issued` | warning | The issuer of the segment is not the seller the document names: it is what that issuer says |
| `invoice-one-document` | error | A later segment holds another document, or neither the document nor its cancellation |
| `invoice-cancellation` | error | A cancellation that names another document, is not issued by the seller, or comes after another |
| `invoice-cancelled` | warning | The document was cancelled (2.4): it stays in the seller's series, marked |
| `invoice-cash-deduction` | warning | Paid in cash above 1,000,000 DA including taxes: the buyer cannot deduct its VAT, unless the cash is paid into a bank or postal account (CTCA, art. 30) |
| `invoice-account-not-in-card` | warning | The account to pay is not among the bank details of the seller's company card given to the reader (4.5) |

A document written by another company than its seller is not refused: a
service provider may issue invoices for a seller. It is shown as what it is.

The codes of these rules, with their level, are listed with those of the core and of the other formats in [registry/findings.json](../../registry/findings.json) (layer `invoice`).


### 5.1 The mentions

| Mention | Field | Basis | Level |
| --- | --- | --- | --- |
| Name or company name of the seller; surname and given names of a natural person | `seller.party.name`, `seller.person` | Décret 05-468, art. 3, 1° | schema |
| Address of the seller | `seller.party.address` | art. 3, 1° | error |
| Telephone of the seller | `seller.party.contact.phone` | art. 3, 1° | error |
| Fax of the seller | `seller.party.contact.fax` | art. 3, 1° | warning |
| E-mail of the seller | `seller.party.contact.email` | art. 3, 1°, "le cas échéant" | not checked |
| Legal form and nature of the activity of the seller | `seller.party.legalForm`, `seller.party.activity` | art. 3, 1° | error |
| Share capital | `seller.capital` | art. 3, 1°, "le cas échéant" | not checked |
| Commercial register number and NIS of the seller | `dz:rc`, `dz:nis` | art. 3, 1° | error |
| NIF of the seller | `dz:nif` | Loi n° 04-02, art. 34 | error |
| Method of payment and date of settlement | `payment.method`, `payment.dueOn` | art. 3, 1° | error, except for a credit note |
| Date and sequence number | `issuedOn`, `number` | art. 3, 1° | schema |
| Name and quantity of the goods or services; unit price excluding taxes | the lines | art. 3, 1° | schema |
| Total price excluding taxes | `totals.excludingTax` | art. 3, 1° | schema |
| Nature and rate of the taxes | `taxes` | art. 3, 1°; CTCA, art. 64 | error when a line bears VAT and no entry says it |
| Total including taxes in figures and in words | `totals.includingTax`; `totals.inWords` or `totals.inWordsAr` | art. 3, 1° | error |
| Name, legal form, activity, address, telephone of a business buyer | `buyer.party` (`legalForm`, `activity`, `address`, `contact.phone`) | art. 3, 2° | error |
| Fax of a business buyer | `buyer.party.contact.fax` | art. 3, 2° | warning |
| Commercial register number and NIS of a business buyer | `dz:rc`, `dz:nis` | art. 3, 2° | error |
| NIF of a business buyer | `dz:nif` | Loi n° 04-02, art. 34 | error |
| Surname, given names and address of a consumer | `buyer.person`, `buyer.address` | art. 3, last paragraph | error |

The Algerian numbers (RC, NIS, NIF) are asked of a party whose `country` is
`DZ`.

**Why the fax is a warning.** The decree names "numéros de téléphone et de fax"
together and keeps "le cas échéant" for the e-mail only: read literally, the fax
is a mandatory mention. Many companies no longer have one. The format reports
its absence and does not refuse the document; whether an invoice without a fax
number is "non conforme" (loi n° 04-02, art. 34) is left to the legal audit.

**The NIF.** It is not in the list of décret 05-468, art. 3. Loi n° 04-02, art.
34, names "leur numéro d'identification fiscale" among the elements whose
omission is a "défaut de facturation", and the code des taxes sur le chiffre
d'affaires, art. 29, asks for the supplier's NIF for the buyer to deduct the
VAT. The format asks for it of both parties.

**Not checked**: the wet stamp and the signature (art. 4; section 10); the
discounts determined at the sale being all shown (art. 5), the transport, the
supplements and the deposits being all listed (art. 7 to 9): a reader cannot
know what was left out; whether the rate of a line is the right one for its
goods (the lists of the reduced rate were not read).

## 6. The arithmetic

Every amount is a decimal string in the one currency of the document, never a
floating-point number ([design rules](../../common/README.md#1-design-rules), 3
and 4), and is computed exactly. The texts
read fix no rounding rule; this is the format's own:

1. The amount of a line is its quantity times its unit price, less its own
   reductions, **rounded to the cent, half away from zero**.
2. The base of each rate of VAT is the sum of the amounts of the lines and of
   the charges at that rate, less the reductions of the document at that rate.
   The VAT of that rate is its base times the rate, **rounded once**, to the
   cent, half away from zero. There is one entry per rate.
3. Another tax is its base times its rate, rounded the same way.
4. The total excluding taxes is the sum of the lines and of the charges, less
   the reductions of the document. The total of the taxes is the sum of the
   entries. The total including taxes is the sum of the two.
5. Every stated amount MUST equal the computed one **to the cent**: there is no
   tolerance. In dinars (`DZD`), an amount has at most two decimals. A quantity
   and a unit price may have up to six.

Rounding per rate and not per line is what most invoicing software does and
what lets a reader find the same VAT from the same lines.

## 7. The rates of VAT

The rates are a dated vocabulary, [vocab/vat-rates.json](vocab/vat-rates.json):
each rate with its text, the day it applies from and until. **A change of rate
is a change of this vocabulary** (a change of kind B), not of the format. A
reader that meets a rate it does not know, or a rate not in force on the day of
the document, says so (`invoice-vat-rate-unknown`) and does not refuse: it may
be older than the rate.

Read in the 2026 edition of the code des taxes sur le chiffre d'affaires
published by the Direction générale des impôts: the normal rate, 19% (art. 21;
its footnote gives loi de finances 2017, art. 26), and the reduced rate, 9%
(art. 23). The day each took effect was not read, nor the goods and services
of the reduced rate.

## 8. How other formats name a document

A document is named by a common [reference](../../common/README.md#210-reference):
its **kind, its number, its date and its seller's numbers**,
`{ "kind": "invoice", "number": "ATL-2026-0042", "issuedOn": "2026-06-15", "issuer": { "identifiers": [ { "scheme": "dz:nif", "value": "…" } ] } }`.
It is how an entry of [`.books`](../books/README.md) names the invoice it
records, without repeating its lines, and how a credit note, a summary invoice
and a cancellation of this format name the documents they are about. The kinds
of this format are, under the same codes, among those of
[common/vocab/reference-kinds.json](../../common/vocab/reference-kinds.json). Two lists of numbers name the same seller by the
rule of the common blocks (one number in common, none in conflict).

The reference implementation gives it: `referenceOf(bytes)` in
`impl/js/src/invoice.mjs`. The examples hold it: invoice `ATL-2026-0042` of
15 June 2026, 119,000.00 DA including taxes, is the one the examples of
`.books` record in Atlas Conseil's sales journal.

## 9. Examples

Built by [examples/build.mjs](examples/build.mjs), the same bytes every time.
The companies, the people, the goods, the prices and the banks (code 999) are
invented; the line said to bear the reduced rate bears it only for the
example. The keys are the test keys of the examples of `.hr`, published on
purpose. Verdicts with [examples/trust.json](examples/trust.json).
The expected answers are in [examples/vectors.json](examples/vectors.json),
which an implementation reads in its tests; the table is written from that file
by the build of the examples, and the reference is held to it.

<!-- vectors: written by examples/build.mjs from examples/vectors.json; do not edit by hand -->

| File | Valid | Sealed | Integrity | Chain | Origin | Segments | Time of the seals | Findings (segment) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `ATL-2026-0042.invoice` | yes | all | intact | complete | known | sealed | declared | none |
| `ATL-2026-0042-unsealed.invoice` | yes | none | unproven | complete | unknown | unsealed | no seal | `unsealed` (1) |
| `NUM-2026-0187-two-rates.invoice` | yes | all | intact | complete | known | sealed | declared | none |
| `ATL-2026-0051-credit-note.invoice` | yes | all | intact | complete | known | sealed | declared | none |
| `ATL-2026-0043-cancelled.invoice` | yes | all | intact | complete | known | sealed, sealed | declared | `invoice-cancelled` (2) |
| `NUM-2026-0310-consumer.invoice` | yes | all | intact | complete | known | sealed | declared | none |
| `ATL-2026-0044-buyer-nif-missing.invoice` | **no** | all | intact | complete | known | sealed | declared | error `invoice-mention-missing` (1) |
| `ATL-2026-0045-totals-wrong.invoice` | **no** | all | intact | complete | known | sealed | declared | error `invoice-arithmetic` (1) |

<!-- /vectors -->

The number in brackets is the segment.

- `ATL-2026-0042.invoice`: services at 19%, paid by transfer to the account of
  Atlas Conseil's 2026 company card. Verified with `--firm
  atlas-conseil-2026.firm`, nothing is said; with `--firm
  atlas-conseil-2027-bank-changed.firm`, the account is no longer on the card,
  and the reader says so.
- `ATL-2026-0042-unsealed.invoice`, sealed afterwards with the key of Atlas
  Conseil (`aos seal`), gives `ATL-2026-0042.invoice` to the byte.
- `NUM-2026-0187-two-rates.invoice`: goods at 19% and 9%, a reduction on a line
  (art. 6), transport invoiced on the document (art. 7).
- `ATL-2026-0051-credit-note.invoice`: a reduction on invoice ATL-2026-0038.
- `ATL-2026-0043-cancelled.invoice`: an invoice to the wrong customer, cancelled
  the next day by a second segment sealed by Atlas Conseil.
- `NUM-2026-0310-consumer.invoice`: a laptop sold to a consumer, named by a
  name and an address only.

Try it:

```sh
cd formats/invoice/examples
node ../../../impl/js/src/cli.mjs verify ATL-2026-0045-totals-wrong.invoice --trust trust.json
node ../../../impl/js/src/cli.mjs verify ATL-2026-0042.invoice --trust trust.json --firm ../../firm/examples/atlas-conseil-2027-bank-changed.firm
```

## 10. The law, what was read and what is left to the legal audit

### 10.1 Electronic invoices

- **Dematerialised invoice.** Décret 05-468, art. 10, holds an invoice regular
  "lorsqu'elle est extraite d'un carnet à souches dénommé facturier quelle que
  soit sa forme ou établie sous la forme dématérialisée à travers le recours à
  un procédé informatique".
- **Telematic invoice.** Art. 11 allows invoices to be made out and sent "par
  voie télématique", "conformément aux modalités et procédures définies par
  arrêté conjoint des ministres chargés du commerce, des finances et des
  télécommunications". That joint arrêté **was not found** in the index of the
  Journal officiel; it may not exist.
- **Wet stamp and signature.** Art. 4: the invoice bears the wet stamp and the
  signature of the seller, "sauf lorsqu'elle est établie par voie télématique
  tel que prévu par les dispositions de l'article 11", which may not be used to
  settle public expenditure.
- **No platform, no mandatory format.** No electronic-invoice platform, no
  obligation to invoice electronically and no invoice file format was found in
  the texts read, as of **28 November 2026**: the finance laws for 2019 to 2026
  (with the complementary laws of 2020, 2021 and 2022) and the 2026 editions of
  the code des taxes sur le chiffre d'affaires, the code des procédures
  fiscales, the code du timbre and the code des impôts directs
  ([sources](../../sources/invoicing/README.md)).
- **E-commerce.** Loi n° 18-05, art. 20: a sale by electronic communication
  gives rise to an invoice, and the consumer may ask for it on paper.

**Readings left to the legal audit before production**, none of which this
format asserts:

1. Whether a `.invoice` file made by software is an invoice "établie sous la
   forme dématérialisée à travers le recours à un procédé informatique" (art. 10).
2. Whether sending it to the buyer is a transmission "par voie télématique" in
   the sense of art. 11, which needs the joint arrêté that was not found.
3. Whether, without that arrêté, the wet stamp and the signature of art. 4 are
   still required, so that a printed copy, stamped and signed, must go with the
   file (which the part `invoice.documents` can carry as `printed-copy`). **The
   format does not say that the AOS seal replaces the wet stamp and the
   signature.**
4. Whether the total in words must be given in Arabic.
5. Whether an invoice without a fax number is "non conforme".
6. Whether the credit note, as the format defines it (2.3), meets what the tax
   administration expects.

If the state publishes an electronic-invoice platform or format, `.invoice`
MUST be mapped to it: each mention here is a field with its article, so that
the mapping can be written field by field. A mapping is a change of kind C.

### 10.2 Till software, from 1 January 2027

Loi de finances 2026, art. 58 and 109, creates the code des taxes sur le
chiffre d'affaires, art. 51 bis: a VAT payer who records **sales not invoiced**
with till software must hold an undertaking of the publisher, or a certificate
of an accredited body, that the software meets conditions of "inaltérabilité,
de sécurisation, de conservation et d'archivage des données"; the model and the
terms are left to an arrêté of the minister of finance (code des procédures
fiscales, art. 20 ter), not found as of 28 November 2026. It bears on software
that writes `.invoice` **only if that software also records sales without
invoices**, as till software does. Nothing more is drawn from it here.

### 10.3 Keeping

The code des procédures fiscales, art. 64, keeps supporting documents ten years
from their date, and documents held in electronic form in that form. Software
that issues or receives `.invoice` files keeps the files, with their seals.

### 10.4 Legal basis

| Rule | Text | Read |
| --- | --- | --- |
| The obligation to invoice | Loi n° 04-02, art. 10, as written by loi n° 10-06, art. 3, and loi de finances complémentaire 2018, art. 4 | JO n° 41 of 2004, p. 3-6; n° 46 of 2010, p. 10; n° 42 of 2018, p. 8 |
| The mentions of the seller and the buyer | Décret exécutif n° 05-468 du 10 décembre 2005, art. 3 | JO n° 80 of 11 December 2005, p. 17 |
| The NIF of both parties | Loi n° 04-02, art. 34; CTCA, art. 29 | JO n° 41 of 2004, p. 6; DGI 2026, PDF p. 28 |
| Reductions, transport, supplements, deposits | Décret 05-468, art. 5 to 9 | JO n° 80 of 2005, p. 17 |
| Form, series, cancellation | Décret 05-468, art. 10 | JO n° 80 of 2005, p. 17-18 |
| Telematic invoice, wet stamp and signature | Décret 05-468, art. 4 and 11 | JO n° 80 of 2005, p. 17-18 |
| Delivery note, summary invoice | Décret 05-468, art. 14 to 17 | JO n° 80 of 2005, p. 18 |
| VAT shown apart; no VAT under the impôt forfaitaire unique | CTCA, art. 64 | DGI 2026, PDF p. 41 |
| Rates of VAT | CTCA, art. 21 and 23 | DGI 2026, PDF p. 17 |
| VAT of cancelled operations | CTCA, art. 18 | DGI 2026 |
| Cash above 1,000,000 DA | CTCA, art. 30 | DGI 2026, PDF p. 29 |
| Means of payment | Décret exécutif n° 15-153 | JO n° 33 of 2015, p. 5-6 |
| Till software | Loi de finances 2026, art. 58 and 109; CTCA, art. 51 bis; CPF, art. 20 ter | JO n° 88 of 2025, p. 49-53, 61; DGI 2026, PDF p. 38 |
| Keeping | CPF, art. 64 | DGI 2026, PDF p. 44 |

Each text, the page read and its SHA-256 are in
[sources/invoicing/README.md](../../sources/invoicing/README.md). **Not read or
not confirmed**: the Arabic editions of these texts; the goods and services of
the reduced rate, and the text that set it; the day each rate took effect;
whether the stamp duty on receipts (code du timbre, art. 100) applies to an
invoice paid in cash; décret 16-66, art. 8 and its models; the other special
taxes some invoices must show.

## 11. What the format does not carry, and what it gave the common blocks

- **Nothing about people beyond what the decree asks.** A consumer gives a name
  and an address; a carrier, the identity card number art. 15 asks for, on a
  delivery note only.
- **No amount in two currencies.** A document has one currency; the rate of
  exchange of an invoice in a foreign currency, and its value in dinars, have no
  field yet: the texts on them were not read.
- **No prices list, no catalogue, no order.** The order is named
  (`orderReference`), not carried.
- **No payment.** That an invoice was paid is recorded in the books
  ([`.books`](../books/README.md)), not in the invoice.
- **What it proposed to the common blocks is now there.** How to reach a
  company (`contact`: phone, fax, e-mail, website) and how to name a document
  held elsewhere (`reference`) were first written in this format's own schema.
  The revision of 28 November 2026 moved both to the blocks, where `.hr`,
  `.firm` and `.books` use them under the same names.

## 12. The extension

`.invoice` is not the extension of a common type of file. Lists of extensions
(filext.com) mention it only in general terms, for files of invoicing or
accounting software, without one program or format of its own. The clash was
judged small; it is recorded here so that the committee can decide otherwise
(process, 4: an extension "already in wide use" is not reused).
