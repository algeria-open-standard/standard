# Proposal 0003: the common building blocks, the map, and the company card `.firm`

| | |
| --- | --- |
| State | accepted, **provisional** ([GOVERNANCE.md](../GOVERNANCE.md), 4) |
| Kind | C for the common blocks and the process rule, D for `.firm` ([the process](../process/README.md), section 1) |
| Authors | The founder of the project |
| Opened on | 2026-11-28 |
| Review until | Open: see "Decision" |
| Touches | a new shared layer ([common/](../common/README.md)), a new format ([formats/firm/](../formats/firm/README.md)), [the map](../MAP.md), the process (sections 1 and 4), the format template, the registries of formats and identifier schemes |

**Revised on 2026-11-28 before publication.** The blocks and the company card were reviewed as a whole with the three other formats before any of them was published, and corrected in place, still as version 0.1:

**Added on 2026-11-28, before publication: the salt of a part, and a format a reader does not know.** The header keeps the digest of a withheld part, which confirms a right guess of its content: a part that may be withheld SHOULD carry a random `salt` (core, 3.4; design rule 8; one form, in `types`), every part of the four formats accepts one, and each format says which parts a writer gives one (`.firm`: the bank details and the representatives). A reader that does not hold the rules of a format gives the answers of the core and says that the content was not checked: the report field `content` and the warning `content-not-checked` (core, 5, rule 6, and 8); a tool may seal what it does not check, and says so (seals, 2.1). Nothing already written changes: no example and no vector.

- the forms of a day, a number, a currency, a country, a language and a code are gathered in a block `types`, and no schema writes one of them again;
- the block `amount` is named `money`; a part with one currency writes decimals;
- three blocks are added because two formats or more carried them under different names: `contact` (the company card, the invoice, the employee file), `reference` (the books, the invoice), and the activity and contact of a company, which are now fields of `party`;
- **the company of a card is a `party`**. The card first re-declared the company under names of its own (`legalName`, `registeredOffice`), so that the card and the block that points to it disagreed. `firm.identity.company` is now the party, with what only a card says beside it;
- an address abroad has a `city` and a `region`; the issuer of a document may be an administration without a number; an identifier may be in the namespace of an international body (`gs1:gtin`); representatives and bank accounts give their span as a `period`;
- the design rules a format follows are written once ([common/](../common/README.md), 1), with the rule for lists: an enum when the law closes the list, a vocabulary when it may grow;
- the vocabularies have one shape, and the expected verdict on each example is in `examples/vectors.json`, from which the table of the README is written;
- the layering is said and held: the core defines the identifier and the issuer first, the common `identifier` is that identifier and the common `party` is built on that issuer. The two schemas had drifted (the core refused the scheme `domain`, which the registry lists, and accepted forms of scheme the blocks refuse): the core now writes the scheme as the blocks do, and a test holds the two equal;
- a name is written in the script it is registered in: `name` holds the Latin name when there is one, with `nameAr` beside it, and the Arabic name when that is the only one. Nobody transliterates to fill a required field (design rule 5);
- every finding a reader can report, with its level and the section that states its rule, is in [registry/findings.json](../registry/findings.json); the two findings of the blocks, `identifier-form` and `code-unknown`, are defined once, there.

## The need

The standard had one format, `.hr`, and every format to come will need the same
things: a company, a person, an address, a sum of money, a number given by a
body. If each format defines them, two sectors write "an address" in two ways,
a program that reads both cannot match the same company across them, and the
same Algerian rules (the wilayas, the NIS, the RIB) are read and written down
several times, differently.

And every format names companies. The details of a company (its numbers, its
addresses, who acts for it, where it is paid) change, and are asked for again
in every exchange: the extract of the register, the tax certificate, a bank
identity statement, by e-mail, as scans. Changing bank details by e-mail is the
fraud that costs companies the most.

## What exists

- **Universal Business Language** (OASIS UBL) and **Core Components** (UN/CEFACT)
  define a party, an address and an amount for invoices and orders. They are
  large, XML-first, and know nothing of the wilaya, the NIS or the RIB. The
  blocks proposed here keep their spirit (one definition of a party, reused)
  at the size of this standard, and can be mapped to them.
- **The Legal Entity Identifier** (ISO 17442) identifies companies in finance;
  few Algerian companies have one. It can be added as a scheme when needed.
- **Company registers** keep the legal facts about a company; a card does not
  replace them. It carries what the company says of itself, with the papers
  it chose to attach.

## What is proposed

1. **The common building blocks 0.1**, in [common/](../common/README.md):
   `types` (the forms of a day, a number, a rate, a currency, a country, a
   language, a code), `party`, `person`, `address`, `contact`, `money`,
   `identifier`, `period`, `document`, `reference`, `bank-account`; their
   schemas `urn:aos:common:0.1:*`; the design rules a format follows; and the
   vocabularies of the 69 wilayas and of the kinds of a reference.
2. **Forms for two identifier schemes**, now read at the source: `dz:nis`
   (décret exécutif n° 97-396, art. 4 and 5) and the new `dz:rib` (Banque
   d'Algérie, instruction n° 06-2004, art. 3); and the new scheme `dz:ai` (tax
   article), whose form is not confirmed. The registry of identifier schemes
   goes to 0.3: each scheme states its form, or `null` when no text was read;
   the namespaces are listed (a country, or an international body such as
   `gs1`), and `dz:cni` and `gs1:gtin` are added, their forms not confirmed.
3. **The map** ([MAP.md](../MAP.md)): the layers, which blocks each format
   uses, and how formats point to each other: by a `party` (a company, by its
   numbers) or a `reference` (a document, by its number, date and issuer),
   never by copying. A format carries of a company what its own text requires
   the document to show, and beyond that only the numbers.
4. **A rule in the process** (sections 1 and 4): a format builds its data from
   the common blocks; a block it lacks is proposed to the shared layer first,
   as a change of kind C reviewed by the maintainers of every format that uses
   the block; a block enters when two formats need it.
5. **The format `.firm` 0.1**, profile `company-card`: the parts
   `firm.identity` (required; its company is a common `party`),
   `firm.representatives`, `firm.bank`,
   `firm.activities`, `firm.documents`; its rules (one company per file; an
   Algerian company gives one of its NIF, NIS, RC; a card written by another
   is shown as such); and what a reader MUST say of bank details
   ([formats/firm/README.md](../formats/firm/README.md), 4).

## Compatibility

Nothing changes for the files already issued. The core and the seals are not
touched. `.hr` 0.1 keeps its own definitions; it moves to the blocks by a later
minor version of its own. The registry of identifier schemes gains fields and
schemes; no scheme changes meaning, and the form now given for `dz:nis` is the
one the decree has always fixed.

## Security

- **A forged change of bank details** appended to a genuine card, unsealed: the
  reader shows the change and that no seal of the company covers it (example
  `atlas-conseil-2027-bank-changed-unsealed.firm`).
- **The same change sealed by another company**, whose seal is genuine: the
  reader shows that the segment was not issued by the company the card is
  about (example `atlas-conseil-2027-written-by-another.firm`).
- **A card that mixes two companies** is refused (example
  `atlas-conseil-2027-another-company.firm`).
- **A change sealed with a stolen key** is not detected by the format: that is
  what revocation and the time of a seal are for ([trust](../spec/trust.md),
  [seals](../spec/seal.md), 6). The format says so.
- **Withholding**: a company may give its card without its bank details. A
  reader that needs them asks for them; it MUST NOT take them from elsewhere
  in the file.

The independent security review required before a format is stable has not
taken place.

## Personal data

The card names the people who act for the company: their names, their roles,
their titles, and an attached deed when there is one. Nothing more: no date
of birth, no identity number, no personal address, no list of partners. The
representatives part can be withheld. The personal data review of the process
(5.2) has not taken place.

## Legal basis

| Rule | Text | Where it was read |
| --- | --- | --- |
| 69 wilayas, 1541 communes | Loi n° 84-09, art. 3, as written by loi n° 26-06 du 4 avril 2026 | JO n° 25 of 5 April 2026, p. 4 |
| Numbers, names and seats of the wilayas | Décret n° 84-79 du 3 avril 1984, art. 1; décret présidentiel n° 21-117, art. 1; décret présidentiel n° 26-206, art. 1 | JO 1984/14 p. 295-296, 2021/22 p. 7, 2026/40 p. 5, French and Arabic editions |
| NIS: 15 digits, 18 for an establishment | Décret exécutif n° 97-396 du 28 octobre 1997, art. 4 and 5 | JO n° 72 of 2 November 1997, p. 11 |
| RIB: 20 digits in four fields | Banque d'Algérie, instruction n° 06-2004, art. 3 | Published copy of the Banque d'Algérie |

Each source, its page and its SHA-256: [sources/company/README.md](../sources/company/README.md).

**Not confirmed, and therefore checked by nothing**: the forms of the NIF, the
commercial register number, the tax article, the national identification
number and the social security number; the codes of the communes; the
nomenclature of activities; the legal forms of the Code de commerce; the
Modulo 97 method of the RIB key (its annex is not in the published copy); the
use of the IBAN in Algeria.

## Examples and tests

Six example files of `.firm`, built to the byte by
`formats/firm/examples/build.mjs`, with their verdict table
(`formats/firm/README.md`, 7), and the reference implementation's checker
`impl/js/src/firm.mjs` (`aos verify` reads `.firm` and takes `--earlier`).
`impl/js/test/firm.test.mjs` holds the examples to the table and to the
schemas, checks that the schemas refuse what they must, that an earlier card
is compared, that the NIS form is enforced, and that the wilayas and the
identifier forms cite their texts. The examples of `.hr` are unchanged.

## Who will implement it

The reference implementation does. No other organisation has committed yet;
`.firm` cannot leave the draft state before two do.

## Other paths set aside

- **One schema file with all the blocks.** Separate files let a format refer to
  exactly what it uses, and let a block evolve with its own history.
- **Coding the communes now.** No official list of codes was read; a code
  invented here would be wrong somewhere.
- **A fixed list of legal forms.** It must come from the Code de commerce, read
  at the source.
- **Bank details in every invoice instead of a card.** An invoice will carry the
  account to pay, and a reader compares it with the sealed card; without the
  card there is nothing to compare with.
- **Making an unsealed change of bank details an error.** The format does not
  make the absence of a seal an error ([core](../spec/core.md), 3.5); it makes
  the reader say it, every time.

## Objections and answers

None yet.

## Decision

2026-11-28: accepted, **provisional**, by the founder under the start-up rule
of [GOVERNANCE.md](../GOVERNANCE.md), 4. The review periods of kinds C (21 days)
and D (30 days), the committee's decision for a new format, the security review
and the personal data review have not taken place; this proposal is to go
through them when the committee exists.
