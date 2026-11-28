# The map of the formats

What the standard holds, what each format is made of, and how formats point to
each other. One page, kept up to date with every format that enters or is
planned.

## 1. Three layers

| Layer | What it holds | Where |
| --- | --- | --- |
| **Core** | The container, the segments, the digests, the chain, the seals, trust | [spec/](spec/) |
| **Common building blocks** | The forms of a day and of a number; a company, a person, an address, a contact, a sum of money, an identifier, a period, an attached document, a reference to a document held elsewhere, a bank account | [common/](common/README.md) |
| **Formats** | The data of one use: an employee file, a company card, accounting entries, an invoice | [formats/](formats/) |

A format defines only its data. It does not touch the core, and it builds its
data from the common blocks instead of defining its own. The rules a format
follows when it does so are the design rules of the blocks
([common/](common/README.md), 1).

## 2. The formats and the blocks they use

Every format uses `types`, the forms that all the other blocks are written
with. The others:

| Format | State | `party` | `person` | `address` | `contact` | `money` | `identifier` | `period` | `document` | `reference` | `bank-account` |
| --- | --- | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: |
| [`.hr`](formats/hr/README.md) employee file | draft 0.2 | yes | yes | yes | yes | | yes | yes | yes | | |
| [`.firm`](formats/firm/README.md) company card | draft 0.1 | yes | yes | yes | yes | yes | yes | yes | yes | | yes |
| [`.books`](formats/books/README.md) accounting entries | draft 0.1 | yes | | yes | yes | yes | yes | yes | yes | yes | |
| [`.invoice`](formats/invoice/README.md) invoice | draft 0.1 | yes | yes | yes | yes | yes | yes | | yes | yes | yes |

A format uses `address` and `contact` through the `party` when it has no
address or contact of its own. `.hr` writes its figures as decimals in the one
currency of a part, and so uses no `money`.

`.hr` came before the blocks: its parts 0.1 define these themselves, and stay
readable for ever. Its parts 0.2 build them from the blocks ([proposal
0004](proposals/0004-hr-parts-on-the-common-blocks.md)), and a writer writes
0.2. A planned format is written by its proposal; this table says what it is
expected to use, and is corrected by that proposal.

## 3. How formats point to each other

A format names what another format describes; it does not copy it. Two blocks
do the naming, and nothing else does:

- a **`party`** names a company by its numbers. Whoever holds the card of the
  company with one of those numbers reads the rest there;
- a **`reference`** names a document held elsewhere by its number, its date,
  and when they are known its kind and the numbers of whoever issued it.

| From | To | By | Example |
| --- | --- | --- | --- |
| any format | `.firm` | a `party`: the company's identifiers | The employer of a `.hr` segment, the seller of an invoice, the entity of a `.books` file |
| any segment | `.firm` | the `issuer` of the segment, a `party` | Who wrote a segment is a company; its card says who may act for it |
| `.books` | `.invoice` | a `reference`, in `entry.reference` | An entry that records an invoice names it; it does not repeat its lines |
| `.invoice` | `.invoice` | a `reference`, in `credits`, `deliveryNotes`, and in a cancellation | A credit note names the invoice it reduces; a summary invoice names its delivery notes |
| `.invoice` | `.firm` | the account to pay, `payment.account`, a `bank-account` | A reader compares it with the sealed card of the seller ([`.firm`](formats/firm/README.md), 4) |

What follows from this:

- **One company, one card.** Who acts for a company and where it is paid are in
  its `.firm`, and nowhere else. The company of a card is itself a `party`: the
  object that names a company in a payslip, an invoice or a set of books is the
  one the card is built on.
- **What the law asks to be shown, then numbers.** A format carries of a
  company what its own text requires the document to show (an invoice shows the
  seller's name, legal form, address, capital and numbers: décret exécutif
  n° 05-468, art. 3), and beyond that only the numbers that find it. Two files
  that name the same company give the same identifiers; a reader matches them by
  the rule of the blocks (one number in common, none in conflict).
- **No format depends on another to be read.** A `.books` without the `.firm` of
  each supplier is complete; the card adds what a reader may want to check.

## 4. Adding a format, or a block

- A new format starts from [formats/_template/](formats/_template/README.md) and
  follows the [process](process/README.md): it says which blocks it uses, and
  which formats it points to and by what.
- A format that needs something the blocks lack proposes it to the shared layer
  first ([common/](common/README.md), 4).
- This map is updated by the proposal that adds a format or a block; a test of
  the reference implementation holds it to the blocks and to the registry.
