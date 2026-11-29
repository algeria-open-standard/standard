# Governance

Who does what in Algeria Open Standard, and how each role is entered. This
document describes the way of working that is aimed at, and the start-up period
that leads to it. Changing it follows [the process](process/README.md), kind E.

## 1. The roles

| Role | What it does | How it is entered |
| --- | --- | --- |
| **Contributor** | Proposes, reviews, discusses | By contributing. No membership is asked |
| **Maintainer** | Reviews and merges in their area; conducts the reviews; keeps the examples and the tests up to date | Proposed by a maintainer after sustained contributions, confirmed by the committee |
| **Adopter** | An organisation that implements a format, or has committed to it in writing | By entering itself in `registry/implementations.json` or by signing a proposal |
| **Committee** | Decides on new formats and on everything that touches the core, the seals, trust and the process; names the maintainers; arbitrates | One seat per adopting organisation |

The areas of the maintainers: the core and the seals; trust; each format; the
reference implementation.

## 2. The committee

- **One seat, one vote per organisation**, whatever its size. Two
  organisations linked by capital count as one.
- It decides by consensus. Failing that: by simple majority, or by two thirds
  for what the process places in kind E.
- Its decisions are written and public, with their reasons. A deliberation
  that left no trace in the repository did not take place.
- A member that has a direct interest in a decision says so, and does not
  vote.
- A seat is lost after one year without an implementation kept up to date and
  without participation.

## 3. The standard and the key directory

The organisation also runs the directory of public keys
([spec/trust.md](spec/trust.md), section 5). The two activities are separate:

- those who validate the accounts of the directory do not decide on the
  formats, and the reverse;
- the directory has its own published policy: who is validated, on which
  documents, by whom, and how a decision is contested;
- each act of the directory (validation, refusal, withdrawal) is recorded, and
  a report of them is published at regular intervals;
- the committee receives this report and may ask for an audit.

The standard favours no adopter in the directory, and the directory does not
condition the use of the standard: a file can be verified without it.

## 4. The start-up period

As long as the committee does not count three organisations:

- the founder of the project holds the roles of maintainer and of committee;
- the founder's decisions are marked **provisional** in the proposals;
- no format moves to the stable state, since two independent implementations
  are needed for that;
- when the third organisation enters, the committee is formed, confirms or
  reopens the provisional decisions, and names the maintainers.

## 5. What the project is not

Algeria Open Standard is an initiative of software publishers. It is not a
public body nor a standardisation body, and does not present itself as one. A
stable format is meant to be proposed to the competent bodies when its adopters
judge it mature.

## 6. Rights

- Contributions to the specification are published under CC BY 4.0, those to
  the code under Apache 2.0. Whoever contributes accepts these licences for
  what they bring, and certifies that they have the right to bring it (a line
  `Signed-off-by` in each commit, under the Developer Certificate of Origin).
- Whoever contributes to the specification undertakes not to assert a patent
  against those who implement it, for what their contribution makes necessary.
  The wording of this undertaking is provisional, and is to be reviewed
  before the committee is formed.
- The name "Algeria Open Standard" designates this project. An implementation
  may say that it follows it if it passes the examples; it may not say that it
  is approved by the project.
