# The process

How the standard changes: who proposes, what a proposal must hold, who decides,
and on what conditions a format becomes stable. This process applies to itself:
changing it is a proposal.

The words MUST, MUST NOT, SHOULD, SHOULD NOT and MAY have the meaning of
RFC 2119.

## 1. Five kinds of change

Not every change has the same weight. The kind says which path to follow.

| Kind | Examples | Path | Review | Review period |
| --- | --- | --- | --- | --- |
| **A. Correction** | A typo, an ambiguous sentence, a missing test, without changing what a valid file is | Pull request | 1 maintainer | none |
| **B. Vocabulary** | A pay element code, an identifier scheme, a kind of document | Pull request with reasons | 2 reviewers from two organisations | 7 days |
| **C. Evolution of a format** | A new part, a new field, a new rule; a new or changed common building block | Proposal | Maintainers of the format; for a common block, of every format that uses it | 21 days |
| **D. New format** | `.inv`, `.edu`… | Full proposal | Committee | 30 days |
| **E. Core, seals, trust, process** | The container, the algorithms, the chain, the key directory, this document | Proposal, with a security review | Committee, by a two-thirds majority | 45 days |

When in doubt about the kind, the heavier one applies.

## 2. The path of a proposal

```
idea → draft → review → decision → implementation
```

1. **Idea.** Open a discussion on the repository: the need, whom it concerns,
   what already exists. Nobody writes a specification before the need is
   recognised by at least one organisation other than the one proposing.
2. **Draft.** Copy [proposals/0000-template.md](../proposals/0000-template.md)
   to `proposals/NNNN-short-title.md`, where `NNNN` is the next number, and
   open a pull request. The proposal bears the state `draft`.
3. **Review.** A maintainer moves the proposal to the state `review` when it is
   complete. The period of its kind runs from that day. Every objection
   receives a written answer in the proposal, whether it is upheld or not.
4. **Decision.** At the end of the period, those who decide (section 6)
   accept, refuse or send back to draft. The decision and its reasons are
   written in the proposal. A refused proposal stays in the repository: it
   avoids having the same debate again.
5. **Implementation.** The specification, the schemas, the examples and the
   tests are merged **together**. A rule without a test does not enter.

## 3. The states of a format

A format bears a state in [registry/formats.json](../registry/formats.json).

| State | What can be expected of it | To enter it |
| --- | --- | --- |
| `draft` | May change without notice | The proposal is accepted |
| `candidate` | Frozen, except for defects. Looking for implementations | See 3.1 |
| `stable` | Changes only in a compatible way from now on | See 3.2 |
| `retired` | No longer to be issued; stays readable | A proposal of retirement, with what replaces it |

### 3.1 Becoming a candidate

- the specification no longer holds any "to be made precise";
- each part has its schema, each code its label in English and in Arabic;
- example files exist, sealed and not, with the verdict expected of each and
  the program that builds them to the byte;
- the tests judge the examples and refuse what must be refused;
- the reference implementation passes these tests.

### 3.2 Becoming stable

- **two independent implementations**, written by two different
  organisations, judge all the examples the same way and each read the files
  of the other;
- at least one uses them in production;
- the security review and the personal data review (section 5) are done and
  published;
- each rule that has a legal basis cites the text and the article, read at the
  source.

Two implementations that understand each other are the only proof that a
specification says what it believes it says. This is the condition that is not
negotiable.

## 4. What a new format must show

A proposal of kind D starts from [formats/_template/](../formats/_template/README.md)
and answers each of these points.

1. **The need.** Who exchanges what with whom today, and what does not work.
2. **What exists.** Does a standard already answer the need, in Algeria or
   elsewhere? If one exists, the proposal says why to reuse it as it is,
   connect to it, or depart from it. Inventing is never the first choice.
3. **The roles.** Who issues, who holds, who verifies. Why a file goes through
   several issuers, if it does.
4. **The subject.** Whom or what a file is about, and how a verifier knows that
   all the segments are about the same one.
5. **The parts**, cut according to what the holder may want to withhold.
6. **What the format does not carry**, and why.
7. **The authorities.** Who already receives these data, in what form, and
   whether the format must connect to that.
8. **The legal basis** of each rule that has one.
9. **The examples and the tests.**
10. **Two organisations** ready to implement it.
11. **The common building blocks it uses** ([common/](../common/README.md)), and
    the formats it points to and by what ([the map](../MAP.md)).
12. **The findings of its rules.** Each rule a reader checks has a code that
    bears the name of the format and one level, error or warning, entered in
    [registry/findings.json](../registry/findings.json) with the section that
    states the rule. A code is never reused for another meaning, and what could
    be an error or a warning is two codes.

A format MUST build its data from the common building blocks and follow their
design rules ([common/](../common/README.md), 1): a company is a `party`, an
address an `address`, a day a `date` of the types, and so on. It does not
define its own version of a block, nor declare a field of a block under
another name; what it needs beyond a block sits beside the block. A list of
codes that the law closes is an enum in the schema; a list that may grow is a
vocabulary file, and its field takes any code, a reader pointing out the ones
it does not know without refusing the file. When a format needs something the
blocks lack, that is proposed to the shared layer **first**, as a change of
kind C, before the format uses it; a block or a field enters when two formats
need it. A format names a company or a document that another file holds by a
`party` or a `reference`, never by copying it. The proposal that adds a format
updates the map.

Every format publishes its **test vectors**: example files built by a program,
the same bytes every time, and beside them `examples/vectors.json`, which says
what a conforming reader gives on each (the answers, the state of each segment,
the findings by code, level and segment). The table of the README is written
from that file. An implementation is held to the vectors, not to the wording of
the reference.

A format identifier has two to eight lowercase letters, does not reuse a file
extension already in wide use, and is reserved in the registry upon
acceptance. Its media type, `application/vnd.aos.<format>+zip`, is in the
vendor tree, whose names are registered with IANA: the registration is to be
requested before version 1.0 of the format.

## 5. The two reviews

### 5.1 Security

Required for kind E, and for any format before the stable state. It answers in
writing: what can a malicious holder, a malicious issuer and a third party who
intercepts attempt, and what stops them? The threat table of
[spec/seal.md](../spec/seal.md) is kept up to date with it.

A change that touches the algorithms, the container or the chain is reviewed by
at least one person who took no part in writing it.

### 5.2 Personal data

Required for any format that carries data about people. It answers: which
data, for which use, which ones are sensitive within the meaning of loi
n° 18-07, what the holder can withhold, what the existence of a part reveals,
and what remains the responsibility of the one who issues and of the one who
receives.

## 6. Who decides

The roles are in [GOVERNANCE.md](../GOVERNANCE.md).

| Kind | Decides | How |
| --- | --- | --- |
| A | A maintainer | Alone |
| B | The maintainers of the format | Consensus; failing that, majority |
| C | The maintainers of the format | Consensus; failing that, referral to the committee |
| D | The committee | Consensus; failing that, simple majority |
| E | The committee | Two-thirds majority |

Consensus is the absence of a maintained and reasoned objection, not unanimity.
An objection that does not say what would lift it does not block.

## 7. Versions and compatibility

- A version is written `major.minor`. The core, the seals and trust (two
  documents under one number), and each format have their own. The version a
  header declares is that of the core.
- **Minor**: something is added without breaking. A new optional field, a new
  optional part, a new code. A file that was valid before stays valid.
- **Major**: everything else. A field that becomes required, a meaning that
  changes, a rule that becomes stricter.
- A reader reads a part with the schema of the version the part declares. If it
  does not know that minor version, it reads what it knows, keeps the rest as
  it is, and says so.
- Nobody converts another's segment: converting it would break its seal. A file
  may therefore carry segments of different versions, for ever.
- A vocabulary code is never removed nor reused for another meaning. It may be
  marked as deprecated, with the one that replaces it.
- Before version 1.0 of a format, anything may change from one version to the
  next.

## 8. Extensions

A vendor does not have to wait for the standard to carry what it needs.

1. **The prefix.** A vendor reserves its prefix in
   [registry/vendors.json](../registry/vendors.json) by a pull request of kind
   A: `x-<prefix>`. First come, first served.
2. **What it may extend.** A part type (`x-<prefix>.<name>`), a vocabulary code
   (`x-<prefix>-<name>`), an identifier scheme (`x-<prefix>:<name>`).
3. **What an extension may not do.** Change the meaning of a field of the
   standard; be necessary to read the file; touch the container, the digests
   or the seals; carry data that the format excludes.
4. **What a reader does.** It keeps what it does not know, as it is, and points
   it out. It does not delete it and does not refuse it.
5. **Promotion.** An extension that two vendors use for the same need is meant
   to enter the standard: that is a proposal of kind B or C, which gives it its
   final name. The name in `x-` stays readable.

## 9. Implementations

An implementation that passes the examples of a format is entered in
[registry/implementations.json](../registry/implementations.json): its name,
its vendor, its language, the version of the core and its level of adoption
([spec/core.md](../spec/core.md), 8: 1 for the format alone, 2 with the seals),
the version of the seals it follows when its level is 2,
the formats and the versions it reads and writes, and the date it last passed
the examples. This list is what says whether a format
has its two independent implementations.

## 10. Security defects

A defect is not written in public: see [SECURITY.md](../SECURITY.md). Its
correction follows the kind of change it represents, in private until the
adopters have been able to update, and is then published with its history.
