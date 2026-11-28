# Contributing

Every contribution is welcome: a typo noticed, a question that reveals an
ambiguity, an implementation in another language, a new format.

## Where to start

| You want to | Do this |
| --- | --- |
| Ask a question, report an ambiguity | Open an issue. A rule that two people read differently is a defect. |
| Fix a typo or make a sentence precise | A pull request. One maintainer is enough. |
| Add a vocabulary code | A pull request with reasons: what the code designates, who needs it, its label in English and in Arabic. |
| Evolve a format, propose a new one, touch the core | A proposal: [the process](process/README.md). Start with a discussion. |
| Report a security defect | **Not in public**: [SECURITY.md](SECURITY.md). |
| Announce your implementation | Add it to [registry/implementations.json](registry/implementations.json). |
| Reserve an extension prefix | Add it to [registry/vendors.json](registry/vendors.json). |

## The rules of a pull request

1. **The specification, the schemas, the examples and the tests change
   together.** A rule without a test does not enter; neither does a test
   without a rule.
2. **The examples rebuild to the byte**, with the version of Node of the
   continuous integration (24). After a change:

   ```sh
   cd impl/js
   pnpm install
   node ../../formats/hr/examples/build.mjs
   pnpm test
   ```

   If an example file changes, say why in the pull request.
3. **Each rule that rests on the law cites the text and the article**, read at
   the source and not in a summary. What could not be checked is said.
4. **No real data.** The people, the companies and the numbers of the examples
   are invented.
5. **No private key**, except the test keys of the examples, named
   `*.test-key.json`.
6. **Each commit bears a line `Signed-off-by`** (`git commit -s`): you certify
   that you have the right to bring what you bring
   ([GOVERNANCE.md](GOVERNANCE.md), section 6).

## Language

The specification is written in English. Identifiers (field names, codes,
types) are in English, in ASCII, so that they are the same in every programming
language. Vocabulary labels are in English and in Arabic.

An Arabic translation of the documents is welcome. Where the two differ, the
English text prevails.

## Tone

We discuss texts, not people. We answer objections in writing. We say what we
did not check.
