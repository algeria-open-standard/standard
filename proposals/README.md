# The proposals

Every change of kind B to E goes through a proposal ([the
process](../process/README.md)). They all stay here, accepted or not: this is
the memory of the decisions of the standard.

| No. | Title | Kind | State |
| --- | --- | --- | --- |
| 0000 | [Proposal template](0000-template.md) | | |
| 0001 | [Sealing apart from the format](0001-sealing-apart-from-the-format.md) | E | accepted, provisional |
| 0002 | [The time of a seal, witnessed by the key directory](0002-the-time-of-a-seal.md) | E | accepted, provisional |
| 0003 | [The common building blocks, the map, and the company card `.firm`](0003-common-blocks-and-the-company-card.md) | C and D | accepted, provisional |
| 0004 | [The parts of `.hr` on the common building blocks](0004-hr-parts-on-the-common-blocks.md) | C | accepted, provisional |
| 0005 | [The accounting books `.books`](0005-the-books.md) | D | accepted, provisional |
| 0006 | [The invoice `.invoice`, and the common block `contact`](0006-the-invoice.md) | D and C | accepted, provisional (the block: proposed) |

What came before the process, core 0.1, seals 0.1, trust 0.1 and the `.hr`
format 0.1, entered as the first state of the repository, in the draft state.
Their move to the candidate state will follow the process.

Proposal 0001 took the core, the seals and trust to 0.2. Proposal 0002 took the seals
and trust to 0.3, and left the core at 0.2: from there on the two are numbered
apart.

Proposal 0003 added the common building blocks 0.1, the map of the formats and
the format `.firm` 0.1; it left the core and the seals as they were.

Proposal 0004 took the parts of `.hr` to 0.2, built on the common blocks; the
parts 0.1 stay readable, and the core and the seals did not change.

Proposal 0005 added the format `.books` 0.1, the accounting entries of one
entity for one financial year in the accounts of the SCF; its identifier,
written first as `ledger`, became `books` on 2026-11-28, since the extension
`.ledger` is already used by plain-text accounting tools.

Proposal 0006 added the format `.invoice` 0.1, one commercial document of décret
exécutif n° 05-468 or a credit note per file, and proposed the common block
`contact`, which is not applied yet.
