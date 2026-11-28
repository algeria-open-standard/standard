# Format `.xx` 0.1: title of the sector

Copy this folder to `formats/<identifier>/` to propose a format. A format
defines only its data: the container, the segments, the digests and the seals
are those of the [core](../../spec/core.md) and are not redefined.

| | |
| --- | --- |
| Identifier | lowercase letters, digits and hyphens: `inv`, `acc`, `edu`… |
| Extension | `.<identifier>` |
| Media type | `application/vnd.aos.<identifier>+zip` |
| Profiles | one profile per use: what the file is and what it is about |
| Core required | AOS 0.2 |
| Common blocks | the version of [common/](../../common/README.md) it uses: 0.1 |

## What a proposal holds

1. **What it is for.** Who issues the file, who holds it, who receives it, and
   why it goes through several issuers, if it does.
2. **The parts.** For each type `<identifier>.<name>`: what it holds, whether
   it is required, and its JSON Schema in `schema/`, built from the common
   blocks (`urn:aos:common:0.1:party`, `address`, `money`…) and the forms of
   `types`, by the design rules of [common/](../../common/README.md), 1. Say which blocks
   it uses and which formats it points to, and update [the map](../../MAP.md).
3. **What the format does not carry**, and why. This matters as much as the
   rest: say which personal or sensitive data stay outside. Say also whether
   a holder is expected to withhold parts and, part by part, whether a writer
   gives it a `salt` ([core](../../spec/core.md), 3.4; design rule 8): every
   part accepts one.
4. **The rules of the format**: what a verifier checks in addition to the core
   (for example, that all the segments are about the same subject). Each rule
   has a finding code that bears the name of the format (`<format>-…`) and one
   level, error or warning; the codes are entered in
   [registry/findings.json](../../registry/findings.json) by the proposal.
5. **The vocabularies** in `vocab/`: one file per list of codes that may
   grow, in the shape of the common blocks (`codes`, each with its `code` and
   its `label` in English and in Arabic), without a rule or a rate that would
   change with the law. A list the law closes is an enum of the schema.
6. **Examples** in `examples/`: files sealed with test keys, at least one
   file that is not sealed, at least one that a reader must refuse, the program
   that builds them, and `vectors.json`, which that program writes: what a
   conforming reader says of each file. The table of the README is written from
   it, between two marks. A format may say which of its uses expects a seal; it
   does not make the absence of a seal an error.
7. **Tests** that judge the examples and refuse what must be refused.
8. **The legal basis** of each rule that has one, with the text and the
   article, read at the source.

## Questions to settle before writing

- Whom or what is a file about? A person, a company, an operation?
- Who is its holder, and what may they want to withhold? Cut the parts
  accordingly.
- Does a format already exist for this need, in Algeria or elsewhere? If one
  exists, reusing it or connecting to it is better than inventing one.
- Which authorities already receive these data, and in what form?

## Once accepted

The format is entered in [registry/formats.json](../../registry/formats.json)
in the state `draft`.
