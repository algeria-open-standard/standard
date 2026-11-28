# Proposal 0004: the parts of `.hr` on the common building blocks

| | |
| --- | --- |
| State | accepted, **provisional** ([GOVERNANCE.md](../GOVERNANCE.md), 4) |
| Kind | C ([the process](../process/README.md), section 1) |
| Authors | The founder of the project |
| Opened on | 2026-11-28 |
| Review until | Open: see "Decision" |
| Touches | the format [`.hr`](../formats/hr/README.md): its parts go from 0.1 to 0.2; [the map](../MAP.md); the registries of formats and implementations |

**Revised on 2026-11-28 before publication.** The parts 0.2 were corrected in place with the blocks ([proposal 0003](0003-common-blocks-and-the-company-card.md)): the activity of the employer stays in `employer`, since it is now a field of the common `party` (the first text of 0.2 moved it out, to `employerActivity`); the contact of the person is a common `contact` and where the person lives is an `address` beside it; a rate is the common `percent`; the kinds of attached documents are a vocabulary that may grow; the number a document bears is `number`. No file of 0.2 had been issued.

**Added on 2026-11-28, before publication: payslips by month.** A part `hr.payroll` of 0.2 holds the payslips of one year or, when it says which (`month`), of one month of it; a writer writes one part per month whenever the file is given to the person, so that they can give a third party some months and withhold the others (a bank that asks for three months of salary). Each such part bears a `salt`, so that the digest of a withheld part cannot confirm a guess of its content. Two rules a reader checks, for the parts 0.2 only: a payslip is of the year, and of the month, its part states (`hr-payroll-month`), and a month has one payslip in a segment (`hr-payslip-duplicate`). The format gains a section on the copy a person shares ([`.hr`](../formats/hr/README.md), 10), two kinds of attached documents (`salary-statement`, `work-attestation`), and three examples. The parts 0.1 stay by year and are read as before. The general remedy against guessing a withheld part belongs to the core (a salt for every part, in the header): it is not written, and is left to its own proposal.

**Added on 2026-11-28, before publication: a salt in every part.** The `salt` first given to the payroll parts by month is now accepted by every part 0.2, and its form is the common one (README, 2.6; [proposal 0003](0003-common-blocks-and-the-company-card.md)): a writer SHOULD give one to each part of a file handed to the person, since the person may withhold any of them. The existing examples are unchanged: those written before bear none, which a file may.

## The need

`.hr` came before the common building blocks
([proposal 0003](0003-common-blocks-and-the-company-card.md)). Its parts 0.1
define their own employer, person, address, dates and documents: the employer's
address is a line of text, a contract runs `from` … `to`, the employment from
`hiredOn` to `leftOn`. The process now asks every format to build its data from
the blocks ([process](../process/README.md), 4). Left as it is, `.hr` would be
the one format whose employer cannot be matched with the company card of the
same company, and whose addresses cannot be read like those of every other
format; and the formats to come (`.books`, `.invoice`) would copy its forms
or depart from them.

## What exists

The blocks of [common/](../common/README.md), and the parts 0.1 of `.hr`. No
outside standard is involved: this is the alignment of a format of the
standard with its own shared layer.

## What is proposed

Version 0.2 of the parts of `.hr`, whose schemas are in
[formats/hr/schema/0.2/](../formats/hr/schema/0.2/); those of 0.1 move, unchanged,
to [formats/hr/schema/0.1/](../formats/hr/schema/0.1/).

- **`hr.identity`**: `person` is a common `person`, whose `birthDate` `.hr`
  requires. What the block does not hold is beside it: `gender`; `birth` (the
  place, the country, and `presumed`); `contact`, a common `contact`; and
  `address`, a common `address`.
- **`hr.employment`**: `employer` is a common `party`, which requires the
  country, takes a structured address, and holds the activity of the employer
  in words. The span of the employment
  is a common `period` (`period.from` was `hiredOn`, `period.to` was
  `leftOn`), and so is the span of each contract and each position.
- **`hr.payroll`**: the currency is the common currency; every amount is a
  common decimal with exactly two digits after the point; a rate is a common
  `percent` and a quantity a common decimal. The month of a payslip, called `period` in 0.1, is
  called `month`, since a `period` is now the block.
- **`hr.leave`**: the reference period and each leave taken are common
  periods whose end is a day.
- **`hr.documents`**: each entry is a common `document` whose kind is a code
  of a vocabulary, the list of 0.1, which may now grow.

What is specific to employment (contracts, positions, payslips, leave) keeps
its fields. The mapping of every field of 0.1 to its place in 0.2 is section
9.1 of the format; the reference implementation holds it to the examples
([impl/js/test/hr-versions.test.mjs](../impl/js/test/hr-versions.test.mjs)).

The rules of the format gain one: each part is read with the schema of the
version it declares, and a part of an unknown version is kept, read for what
is recognised, and pointed out (`hr-version-unknown`, a remark). The check of
one person reads the date of birth where each version keeps it.

## Compatibility

- **The core and the seals do not change.** Core 0.2, seals and trust 0.3.
- **Files already issued stay valid as they are.** A reader of 0.2 reads the
  parts 0.1 by their own schemas, for ever. Nobody converts a segment already
  written: that would break its seal.
- **A writer writes 0.2**, and declares `"0.2"` as the `format.version` of its
  segment. A file may hold segments of both versions: an employer that writes
  0.2 adds its segment after segments of 0.1 and converts nothing.
- **This is not a compatible change in the sense of a minor version after 1.0**:
  fields are renamed and moved, and the employer must now give its country.
  Before 1.0 anything may change from one version to the next
  ([process](../process/README.md), 7), and the number goes from 0.1 to 0.2.
- **Software in service** that reads only the parts 0.1 must be brought to 0.2
  before it meets them. Until then, by section 7 of the process, it reads what
  it knows and says so; but it finds no date of birth in a part of 0.2, and its
  check of one person then holds only through the national number. Every
  implementation in [registry/implementations.json](../registry/implementations.json)
  other than the reference is in that case today.

## Security

No new rule about seals, keys or the chain. The one check of the format that
bears on security, one person per file, is kept and made to hold across the
versions; an example file and a test show a segment of 0.2 about another person
refused after a segment of 0.1. A part of an unknown version is not refused: it
is pointed out, so that a later version cannot be used to make a reader drop a
file silently, nor to slip past the check of one person (the national number
and the name are read where 0.2 keeps them).

## Personal data

The data are those of 0.1, no more: the person's names, date and place of
birth, gender, nationality, numbers and optional contact details; the employer;
the payslips; the leave. What 0.2 adds is structure (an address with its
commune and wilaya instead of a line of text) and two optional fields of the
blocks on an attached document (who issued it, its number), which say nothing
about the person. The parts the holder may withhold are unchanged. Nothing of
section 3 of the format (health, sanctions, criminal record, appraisals) enters.

## Legal basis

None new. The rule that `hr.employment` carries the statements of the work
certificate (loi n° 90-11, art. 67) is unchanged. The wilaya codes of a common
address rest on the texts read for [proposal 0003](0003-common-blocks-and-the-company-card.md)
([sources/company/README.md](../sources/company/README.md)).

## Examples and tests

- The thirteen examples of 0.1 stay as they are, byte for byte, with their
  verdicts: they remain test vectors.
- `amine-benali-2026-parts-0.2.hr`: the segment of 2026 written in 0.2, sealed.
  Each of its parts is the part of 0.1 written again by the mapping, the
  address of the employer aside.
- `amine-benali-2028-parts-0.1-and-0.2.hr`: the sealed segment of 2026 in 0.1,
  followed by a segment of 0.2, sealed. Valid.
- `amine-benali-2028-parts-0.1-and-0.2-another-person.hr`: the same, in which
  the segment of 0.2 is about another person. Refused (`hr-subject`).
- Tests ([impl/js/test/hr-versions.test.mjs](../impl/js/test/hr-versions.test.mjs)):
  the verdicts; every part fits the schema of its version and not that of the
  other; the mapping of 9.1, on the examples and on the fields they do not use;
  what became stricter; one person across the versions; a part of an unknown
  version. Every example, of both versions, is also held to its schema
  ([impl/js/test/examples.test.mjs](../impl/js/test/examples.test.mjs)).

## Who will implement it

The reference implementation does. The other implementations listed in the
registry (Ojoor, AOS Signer, the site's reader) read the parts 0.1 and are to
follow; they have the same author as the reference, and none counts as
independent.

## Other paths set aside

- **Keeping `.hr` on its own definitions.** It would leave the one format in
  production apart from the rule every new format must follow, and its employer
  unmatched with the company card.
- **Putting `gender`, the birth and the contact details into the common
  `person`.** The block holds the least that names a person, on purpose; a
  format that needs more asks for it in its own part and says why (common
  blocks, 2.3). `.hr` needs them, so they are in `.hr`.
- **Writing `from` and `to` beside the other fields of a contract, typed by the
  date of the blocks.** It is shorter, but it does not use the `period` block
  where a span of days is meant, and a program could not read spans in the
  same way across formats. `.firm` first did so for its representatives, and
  was brought to `period` by the revision of 28 November 2026.
- **Giving each amount its currency (`money` objects).** One currency per part
  is what a payslip has, and the design rules ask for decimals in that case.
- **Settling the meaning of `entitledDays` at the same time.** It changes the
  meaning of a field, not its form; it needs its own proposal.

## Objections and answers

None yet.

## Decision

2026-11-28: accepted, **provisional**, by the founder under the start-up rule
of [GOVERNANCE.md](../GOVERNANCE.md), 4. The review period of kind C (21 days)
and the decision of the maintainers of the format have not taken place; this
proposal is to go through them when the format has maintainers other than its
founder.
