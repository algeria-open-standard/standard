# Proposal 0006: the invoice `.invoice`, and the common blocks `contact` and `reference`

| | |
| --- | --- |
| State | accepted, **provisional** ([GOVERNANCE.md](../GOVERNANCE.md), 4), for the format and for the two blocks |
| Kind | D for `.invoice`; C for the blocks `contact` and `reference` ([the process](../process/README.md), section 1) |
| Authors | The founder of the project |
| Opened on | 2026-11-28 |
| Review until | Open: see "Decision" |
| Touches | a new format ([formats/invoice/](../formats/invoice/README.md)), [the map](../MAP.md), the registry of formats; the common blocks ([common/](../common/README.md)) |

**Revised on 2026-11-28 before publication.** Corrected in place with the blocks ([proposal 0003](0003-common-blocks-and-the-company-card.md)), still as version 0.1:

- the block `contact`, which this proposal first proposed without applying it, is in the common blocks, and so is `reference`, the way to name a document held elsewhere, which this format and `.books` had each written in their own way (`issuedOn` here, `date` there);
- the nature of the activity and the contact of the seller and of a business buyer are those of their `party`; beside the party an invoice keeps only what is its own (the natural person, the capital, the tax regime, the exemption of the buyer);
- the invoice a credit note reduces, the delivery notes of a summary invoice, the document a cancellation cancels and the one that replaces it are common references;
- the total in words is `inWords` and `inWordsAr`, as every text of the standard that has an Arabic form; the month of a summary invoice is `month`; the identity card of a carrier is an identifier of the person (`dz:cni`); the number of a product is an identifier (`gs1:gtin`);
- the methods of payment and the kinds of charges are vocabularies that may grow; the kinds of the document stay a closed list, which the decree gives.

## The need

Between two Algerian companies an invoice is made out, sent, typed again by the
buyer, checked, recorded in both sets of books, paid and kept ten years. Each
retyping is a chance of error; each step is a chance of fraud: a total that
does not add up, a mention the law asks for left out (the NIF of the buyer is
the one whose omission costs the most: loi n° 04-02, art. 34, makes it a
"défaut de facturation"), an account to pay that is not the seller's.

The standard already describes the company (`.firm`) and its books (`.books`,
proposal 0005). The invoice is what links them: the seller's card gives where
it is paid, the books record the invoice by its number.

## What exists

- **UBL** (OASIS) and **UN/CEFACT Cross Industry Invoice**, with the European
  norm **EN 16931** and its syntaxes (UBL, CII, Factur-X), describe an invoice
  for countries whose law they follow. They are large and know nothing of the
  mentions of décret exécutif n° 05-468, the NIS, the RC or the Algerian VAT.
  `.invoice` keeps their structure (parties, lines, allowances and charges, tax
  breakdown per rate, totals) so that a mapping to them can be written, and
  adds what the Algerian texts ask for, each with its article.
- **No Algerian electronic-invoice format or platform** was found in the texts
  read, as of 28 November 2026 ([sources](../sources/invoicing/README.md)). If
  the state publishes one, `.invoice` maps to it (README, 10.1).

## What is proposed

1. **The format `.invoice` 0.1**, profile `trade-document`: one commercial
   document per file, issued by its seller.
   - Kinds: `invoice`, `summary-invoice`, `delivery-note` (décret 05-468) and
     `credit-note` (no text read defines it; README, 2.3).
   - Parts: `invoice.document` (required in the first segment),
     `invoice.cancellation` (a later segment of the seller: the "facture
     annulée" of art. 10), `invoice.documents`.
   - The mentions of art. 3 for seller and buyer, the NIF of both parties (loi
     n° 04-02, art. 34), the reduced mentions of a consumer; each missing one is
     reported with its article (`invoice-mention-missing`), the fax as a
     warning.
   - The arithmetic: decimal strings, each line then each rate of VAT rounded to
     the cent half away from zero, no tolerance (README, 6).
   - VAT where it may not be (a buyer exempt, a seller under the impôt
     forfaitaire unique); the rates as a dated vocabulary; the cash threshold of
     CTCA art. 30; the account to pay compared with the seller's sealed card.
   - How another format names a document: a common `reference`, with its
     kind, number, date and the seller's numbers.
2. **The common block `contact`** (kind C): phone, fax, e-mail, website. The
   company card, the invoice and the employee file each carried one: it is in
   the blocks ([common](../common/README.md), 2.5), and a company's contact is
   a field of its `party`.
3. **The common block `reference`** (kind C): a document held elsewhere, named
   by its number, its date, and when known its kind and its issuer's numbers
   ([common](../common/README.md), 2.10). The books and the invoice each
   needed it.

## Compatibility

A new format: nothing issued before changes. The core and the seals are not
touched; the common blocks gain two blocks and two fields of `party`, before
any file was issued with them. The reference tool gains `aos add --format
invoice` and `aos verify … --firm card.firm`.

## Security

- **A changed account to pay**: a reader that holds the seller's sealed card
  compares the account (example: `ATL-2026-0042.invoice` against
  `atlas-conseil-2027-bank-changed.firm`); it MUST NOT pay an account that is
  not on the card on the strength of the invoice alone.
- **A document written by someone else than its seller**: shown as such
  (`invoice-not-self-issued`).
- **A cancellation by someone else than the seller**, or of another document:
  refused.
- **A cancellation hidden from the buyer** by sending the file without its last
  segment: the limit of the core; the seller sends the new file and its books
  record the cancellation.
- **Totals altered after sealing** break the seal; totals wrong before sealing
  are caught by the arithmetic.
- The independent security review required before a format is stable has not
  taken place.

## Personal data

An invoice to a business names companies. An invoice to a consumer names a
person by name and address, as the decree asks, and nothing more. A delivery
note names its carrier with the number of an identity card, because art. 15
asks for it; it is the only identity number the format carries. The personal
data review of the process (5.2) has not taken place.

## Legal basis

The table of the README, 10.4. The texts, their pages and their SHA-256 are in
[sources/invoicing/README.md](../sources/invoicing/README.md).

**Readings left to the legal audit before production** (README, 10.1): whether
a `.invoice` is an invoice "établie sous la forme dématérialisée" (art. 10);
whether sending it is the telematic transmission of art. 11, whose joint
arrêté was not found; whether the wet stamp and signature of art. 4 are then
still required (**the format does not say that the AOS seal replaces them**);
whether the total in words must be given in Arabic; whether an invoice without
a fax number is "non conforme"; whether the credit note as defined here is what
the tax administration expects.

**Not read or not confirmed**: the Arabic editions; the goods and services of
the reduced rate and the text that set it; the day each rate took effect; the
stamp duty on receipts for an invoice paid in cash; décret 16-66, art. 8 and its
models; other special taxes.

## Examples and tests

Eight example files of `.invoice`, built to the byte by
`formats/invoice/examples/build.mjs`, with their verdict table (README, 9):
services at 19%, the same unsealed, goods at two rates with a reduction and
transport, a credit note, a cancelled invoice, a consumer invoice, and two that
are refused (the buyer's NIF missing; a total that does not add up).
`impl/js/test/invoice.test.mjs` holds them to the table and to the schemas,
checks the rounding rule, each mention and each rule with its article, the
kinds, cancellation, the cash threshold, the comparison with the seller's card,
and that the examples of `.books` record `ATL-2026-0042` with its date, its
seller and its total.

## Who will implement it

The reference implementation does. No other organisation has committed yet;
`.invoice` cannot leave the draft state before two do.

## Other paths set aside

- **Taking UBL or CII as they are.** Their mandatory content is that of other
  laws; the Algerian mentions would be extensions everywhere. A mapping is kept
  possible instead.
- **Cancellation as a new document.** The decree keeps the cancelled invoice
  in the series, marked; a later segment of the same file does that without
  touching the sealed document.
- **Negative amounts for a credit note.** The kind says the amounts are
  deducted; positive amounts keep the arithmetic and the reading the same for
  every kind.
- **The transfer note in 0.1.** It is not a sale and has no buyer; it belongs
  with transport documents.
- **Refusing an invoice without a fax number.** The text reads as mandatory,
  practice has dropped the fax; the format reports it and leaves the question
  to the legal audit.
- **Checking the total in words against the figures.** The format asks that
  the words be there; reading French and Arabic numbers in words is left to
  software, not to the rules.

## Objections and answers

None yet.

## Decision

2026-11-28: the format `.invoice` 0.1 is accepted, **provisional**, by the
founder under the start-up rule of [GOVERNANCE.md](../GOVERNANCE.md), 4. The
review period of kind D (30 days), the committee's decision, the security
review and the personal data review have not taken place. The blocks
`contact` and `reference` were applied by the revision of 28 November 2026,
under the same provisional rule; the review of the maintainers of the four
formats has not taken place either.
