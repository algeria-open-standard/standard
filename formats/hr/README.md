# Format `.hr` 0.2: human resources and payroll

Status: draft. The words MUST, MUST NOT, SHOULD, SHOULD NOT and MAY have the
meaning of RFC 2119.

| | |
| --- | --- |
| Identifier | `hr` |
| Extension | `.hr` |
| Media type | `application/vnd.aos.hr+zip` |
| Profile defined | `employee-file`: the file of an employee |
| Core required | AOS core 0.2 ([core](../../spec/core.md)), with seals and trust 0.3 ([seals](../../spec/seal.md), [trust](../../spec/trust.md)) |
| Common building blocks | 0.1 ([common](../../common/README.md)): the employer is a `party`, the person a `person`, every address an `address`, the contact of the person a `contact`, every span of days a `period`, every attached document a `document`, every day, figure, rate and code a form of `types` |
| Versions of the parts | 0.2 is written; 0.1 is still read, for ever ([section 9](#9-the-versions-of-the-parts)) |

## 1. What it is for

An employee leaves a company. The company gives them their file as a `.hr`
file, which it seals. The employee gives it to their new employer, who verifies
the seal and reads the file in its own software, whatever that is. When the
employee leaves again, this second employer adds its share to the same file and
seals it in turn. The file thus grows by one segment per employer, each
answering for what it wrote.

The same file serves to move from one payroll program to another: exported from
one, imported into the other.

These two uses do not ask the same of a seal:

| Use | Seal |
| --- | --- |
| Moving data between two programs of the same company | Not needed. An unsealed file is enough: it is an exchange of data, which proves nothing |
| The file handed to a departing employee, which the next employer will rely on | **Expected.** Only the seal of the company says that the file comes from it and was not changed |
| The file a person in post asks for, to give a third party some months of salary: a bank, a landlord ([section 10](#10-a-copy-to-share)) | **Expected**, and witnessed. The third party has nothing else to go by |

An unsealed `.hr` file is a conforming file: the absence of a seal is not an
error of the format ([core](../../spec/core.md), 3.5). What it is worth to
whoever receives it is another matter, and the reader says so.

A `.hr` file of profile `employee-file` is about **one person only**.

## 2. The parts

Each segment is what an employer says of the person for the period they worked
there.

| Type | Recommended file | Required | Content | Schema |
| --- | --- | --- | --- | --- |
| `hr.identity` | `parts/identity.json` | yes | Who the person is | [0.2](schema/0.2/identity.schema.json), [0.1](schema/0.1/identity.schema.json) |
| `hr.employment` | `parts/employment.json` | yes | The employer, the entry, the exit, the contracts, the positions | [0.2](schema/0.2/employment.schema.json), [0.1](schema/0.1/employment.schema.json) |
| `hr.payroll` | `parts/payroll/<year>-<month>.json`, or `parts/payroll/<year>.json` | no | The payslips of one month, or of one year | [0.2](schema/0.2/payroll.schema.json), [0.1](schema/0.1/payroll.schema.json) |
| `hr.leave` | `parts/leave.json` | no | The annual leave at a date | [0.2](schema/0.2/leave.schema.json), [0.1](schema/0.1/leave.schema.json) |
| `hr.documents` | `parts/documents.json` | no | What the attached documents are | [0.2](schema/0.2/documents.schema.json), [0.1](schema/0.1/documents.schema.json) |
| `file` | `files/…` | no | An attached document: PDF, image | |

Each JSON part bears its `type`, equal to the one the header of the segment
declares for it, and its own `version`. A writer writes `"0.2"`, and declares
`"0.2"` as the `format.version` of the header of its segment. The schemas of
each version are in [schema/](schema/), one folder per version; those of 0.2
refer to the common building blocks by their names (`urn:aos:common:0.1:…`).
What follows describes the parts in 0.2; section 9 says where each field of 0.1
went.

A segment may hold several `hr.payroll` parts. The person gives or withholds a
part whole ([core](../../spec/core.md), 3.4): how the payslips are spread over
the parts is therefore what the person will be able to share. Written one part
per month, they can be given month by month; written one part per year, only
year by year (2.3).

### 2.1 `hr.identity`

`person` is a common `person`: the family name and the given names in Latin
characters, as on the identity document, and in Arabic if they are known; the
date of birth (`birthDate`), which `.hr` requires; the nationality; the
identifiers of the person (`dz:nin`, `dz:nss`).

Beside it, what `.hr` needs and the block does not hold:

- `gender`, `M` or `F`;
- `birth`, the birth beyond its date: `place` as the civil register writes it,
  `country`, and `presumed`, true when the civil register gives only the year
  of birth (the day and the month of `birthDate` are then `01-01`);
- `contact`, a common `contact` (an e-mail address, a phone number), and
  `address`, a common `address`: where the person lives. Both are optional
  and SHOULD be left out if nothing calls for them.

### 2.2 `hr.employment`

The employer as it was during the period, as a common `party` (name, legal
form, country, numbers, address, activity in words); the employee number; the `period` of employment, whose
`from` is the date of entry and `to` the date of exit (`null` while the person
is in post); the successive contracts and the positions held, each with its own
`period`.

The end of a contract (`period.to`) is the date on which it ended, or its agreed
term if it is a fixed-term contract still running; `null` for an open-ended
contract that is running.

These four statements (entry, exit, positions, periods) are those of the work
certificate that the law has delivered at the end of the employment
relationship (loi n° 90-11, art. 67). A sealed `hr.employment` part therefore
carries, in a form a machine can read, what that certificate says.

`leavingReason` is optional and SHOULD be filled in only if the person asks for
it: the reason for leaving is not among the statements of the work certificate.

### 2.3 `hr.payroll`

For each month (`month`, `YYYY-MM`), the lines of the payslip and its totals.

A part holds the payslips of one year (`year`), or of one month of that year
when it says which (`month`, beside `year`: every payslip of the part is then
of that month). A writer SHOULD write one part per month, named
`parts/payroll/<year>-<month>.json` (`parts/payroll/2032-06.json`), whenever
the file is given to the person: they can then give a third party the months
it asks for and withhold the others (section 10). A writer MAY write one part
per year, `parts/payroll/<year>.json`, when the file only moves data between
two programs. The parts 0.1 are by year. In a segment, a month has one
payslip.

A part written by month SHOULD bear a `salt` (2.6). Payslips resemble each
other from one month to the next, and whoever holds one month could otherwise
write out what another month probably says and compare its digest with the one
of the withheld part. With a salt, that digest tells nothing.

A line has a `code`, which says what it is from one program to another, and a
`label`, which is the wording printed on the payslip. The common codes are in
[vocab/pay-elements.json](vocab/pay-elements.json), a vocabulary that may grow;
a pay element of a vendor's own is written `x-<vendor>-<name>`. Software that
imports MUST keep the lines whose code it does not know, with their label, and
a reader points out a code that is neither in the vocabulary nor a vendor's
own (`code-unknown`, a remark).

The format describes payslips **as they were drawn up**. It carries no rule of
computation and no rate in force: those come from the law and change with it.
Software that imports MUST NOT recompute a payslip it received.

A figure of a payslip is a common decimal string (`types`, `decimal`) with
exactly two digits after the point (`"45000.00"`), never a floating-point
number. The currency is stated once per part (`currency`, ISO 4217): a part
that has one currency gives it once ([design rules](../../common/README.md#1-design-rules),
3). A rate is a common `percent` (`"9"` for 9 %) and a quantity a common
decimal. The days and the hours worked are stated, not computed with, and are
JSON numbers (rule 4).

### 2.4 `hr.leave`

The entitlement, the days taken and the balance of paid annual leave at a date,
with the reference period, and the leaves taken, each with its `period`. These
periods have ended: their `to` is a day, never `null`.

Still open in 0.2: is `entitledDays` the entitlement of the reference period,
or the entitlement accrued to date? Neither 0.1 nor 0.2 says, and two programs
may understand it differently: only `balanceDays` reads without ambiguity.
Settling it changes the meaning of a field, and is left to its own proposal.

### 2.5 `hr.documents` and the attached files

An attached document is a file of `files/`, listed in the header of the segment
with its digest, like any part. `hr.documents` says what each one is, as a
common `document` whose kind is a code of
[vocab/document-kinds.json](vocab/document-kinds.json): work certificate,
contract, amendment, payslip, diploma, training certificate, other, and what a
person in post asks for a third party: salary statement, work attestation. The
vocabulary may grow (the parts 0.1 hold a closed list, its first seven codes). The block also
allows who issued the document (`issuedBy`, an issuing body: a name, and its
numbers when it has some) and the number it bears (`number`).

### 2.6 The salt of a part

The header of a segment keeps the digest of every part, withheld or not, and
a right guess of what a withheld part holds is confirmed by that digest
([core](../../spec/core.md), 3.4). Every part of a `.hr` is about a person,
and the person may withhold any of them but the identity they choose to give.
Each part 0.2 therefore accepts the member `salt`
([common](../../common/README.md), 1, rule 8): a random value of the writer,
128 bits at least, drawn anew for each part, which states nothing.

| Part | A writer gives it a salt | What a guess would otherwise confirm |
| --- | --- | --- |
| `hr.identity` | SHOULD, whenever the file is handed to the person | A name and a date of birth that the receiver already knows or supposes |
| `hr.employment` | SHOULD, whenever the file is handed to the person | An employer, a position and dates that are often known to a colleague or a recruiter |
| `hr.payroll` | SHOULD, whenever the file is handed to the person; one per part when it writes by month (2.3) | The pay of a month, from the pay of another |
| `hr.leave` | SHOULD, whenever the file is handed to the person | A balance, which takes few values |
| `hr.documents` | SHOULD, whenever the file is handed to the person | The list of papers attached |
| `file` | cannot: its bytes are not written by the format | A paper that a program prints the same from the same data. A scan or a signed PDF is not guessed |

A writer MAY leave the salts out of a file that only moves data between two
programs of the same company. The parts 0.1 have no `salt`: a writer that
wants one writes parts 0.2. A reader does nothing with a salt.

## 3. What the format does not carry

No version of the parts defines a part for:

- health data: sick leave, medical examinations, disability;
- sanctions and discipline;
- the criminal record;
- appraisals and evaluations.

These are data that a later employer has no need to receive, or that the law on
personal data surrounds with conditions that a file in circulation cannot
guarantee. An issuer MUST NOT slip them into an existing part or into an
attached file.

## 4. The rules of the format

In addition to the verification of the core, a verifier of `.hr` MUST check:

1. **The required parts.** Each segment lists a part `hr.identity` and a part
   `hr.employment` (`hr-part-missing`). An identity part that is not JSON makes
   the file invalid (`hr-identity`).
2. **One person only.** Two segments are about the same person if they give
   the same `dz:nin` when both give one; failing that, the same family name,
   the same given names and the same date of birth. Names are compared by
   their letters and their digits, in the script in which they are given,
   without accents or diacritical marks, without case, without spaces or
   punctuation (Unicode NFKD form). A segment that is about someone else makes
   the file invalid (`hr-subject`). The check reads each identity part by the
   version it declares (the date of birth is `person.birth.date` in 0.1 and
   `person.birthDate` in 0.2), so that it holds across segments of different
   versions.
3. **Identity withheld.** If the holder withheld `hr.identity` from a segment,
   the verifier points it out (`hr-identity-withheld`, a remark): it cannot say
   whom that segment is about.
4. **The version of each part.** Each part is read with the schema of the
   version it declares (section 9). A part that declares a version the verifier
   does not know is kept as it is, read only for what is recognised, and
   pointed out (`hr-version-unknown`, a remark): it is not refused.
5. **The codes.** The code of a line of a payslip, and in the parts 0.2 the
   kind of an attached document, that is neither a code of its vocabulary nor
   an `x-…` code of the writer's own is pointed out (`code-unknown`, a remark,
   the rule of the common blocks): it is not refused.
6. **The month of a part.** In the parts 0.2, every payslip of an `hr.payroll`
   part is of the year the part states, and of its month when it states one;
   that month is of that year. A payslip that is not makes the file invalid
   (`hr-payroll-month`).
7. **One payslip per month.** In the parts 0.2, a month has at most one payslip
   in a segment, whether the two are in one part or in two
   (`hr-payslip-duplicate`: the file is invalid). The check reads the parts
   that are there: of a withheld part nothing is known, and nothing is
   supposed. Across segments nothing is checked: each segment is what its
   issuer said at its date, and when a month is in two segments of the same
   employer a reader shows both, as two statements.

Rules 6 and 7 do not apply to the parts 0.1, which are read as they always
were.

The codes of these rules, with their level, are listed with those of the core and of the other formats in [registry/findings.json](../../registry/findings.json) (layer `hr`).

A verifier SHOULD also point out, without refusing them, overlaps and gaps
between the employment periods of the segments: that is what shows that an
employer is missing from the chain. The reference implementation does not do
so yet.

## 5. Issuing

Software that issues a `.hr`:

1. puts in it only the data of the person and of their employment relationship
   with the issuer;
2. writes one segment per handover: if it gives a new file to the same person
   later, it adds a segment to the file the person presents, or starts a new
   one. A file given to a person in post is written like any other, its
   employment still running (section 10);
3. writes the payslips one part per month whenever the file is given to the
   person: they will then be able to give some months and withhold the others
   (2.3); and gives every part of such a file a `salt` of its own, so that
   what the person withholds cannot be guessed from its digest (2.6);
4. when the file is handed to the person, has the segment sealed
   with the key of the company, itself or by a sealing tool that the company
   runs on the file it wrote ([seals](../../spec/seal.md), 2.1 and 8). Software
   that does not seal SHOULD tell the user that the file is not sealed yet,
   and what the person who receives it will be told;
5. when it seals, has the seal witnessed by the key directory at once
   ([seals](../../spec/seal.md), 6.6). A career file is read for decades, and
   a key may be revoked in the meantime: on that day a seal without a receipt
   stops being believed, and the file of every former employee with it. The
   directory receives the fingerprint of the seal, never the file;
6. gives the file to the person, by a protected means: the file is in clear.

## 6. Receiving

Software that receives a `.hr`:

1. verifies it before reading its content, and shows the user how much of it
   is sealed, the three answers (integrity, chain, origin), for each seal
   whether its time is proven or declared, and the withheld parts
   ([core](../../spec/core.md), 5); of the payslips, it says which months are
   there, and of a withheld part only that it was withheld (section 10);
2. does not refuse a file whose origin is unknown, nor one that is not sealed:
   it says what each is. For each unsealed segment it says that nothing proves
   who wrote it or that it was not changed, and it SHOULD keep, with what it
   imports from such a segment, that the data came unsealed: they are what
   someone declared, to be checked against the documents of the person;
3. keeps the received file as it is, byte for byte, receipts included: it is
   the one that will have to be given back, with one more segment;
4. imports only what it has a use for, and says so.

## 7. The examples

[examples/](examples/) holds the file of a fictitious employee, Amine Benali:

| File | What it shows |
| --- | --- |
| `amine-benali-2026.hr` | One segment, sealed by SARL Atlas Conseil |
| `amine-benali-2028.hr` | The same, followed by a segment sealed by EURL Numidia Tech |
| `amine-benali-2028-without-payroll.hr` | The same, given without the payslips |
| `amine-benali-2030.hr` | The same as 2028, followed by a segment sealed by SPA Tassili Energie |
| `amine-benali-2026-unsealed.hr` | The segment of 2026 as software that does not seal writes it |
| `amine-benali-2030-mixed.hr` | Atlas Conseil sealed, Numidia Tech did not, Tassili Energie sealed after them |
| `amine-benali-2030-sealed-late.hr` | The same, after Numidia Tech sealed its segment at last |
| `amine-benali-2030-seal-removed.hr` | **A forgery**: the file of 2030 from which the seal of Numidia Tech was removed |
| `amine-benali-2026-witnessed.hr` | The file of 2026 with, beside its seal, the receipt of the directory that witnessed it seven seconds after |
| `amine-benali-2031-revoked-key-witnessed.hr` | One segment sealed in June 2031 by SARL Hoggar Transport, whose key was revoked from 1 March 2032, with the receipt that places the seal before |
| `amine-benali-2031-revoked-key.hr` | The same file without its receipt: what whoever copied the key could also have made, with the date they liked |
| `amine-benali-2026-witness-of-another-seal.hr` | **A forgery**: the file of 2026 bearing the receipt of another seal |
| `amine-benali-2026-witness-unknown-directory.hr` | The file of 2026 with a receipt of a directory that the reader does not know |
| `amine-benali-2026-parts-0.2.hr` | The segment of 2026 written in the parts 0.2, built on the common blocks, sealed by Atlas Conseil |
| `amine-benali-2028-parts-0.1-and-0.2.hr` | The sealed segment of 2026 in the parts 0.1, followed by a segment of Numidia Tech in the parts 0.2, sealed |
| `amine-benali-2028-parts-0.1-and-0.2-another-person.hr` | **A file to refuse**: the same, in which the segment of 0.2 is about another person |
| `amine-benali-2032-by-month.hr` | The file of a person in post: back at Atlas Conseil since 2031, he asks for it in July 2032. Six months of payslips, one part per month, sealed and witnessed |
| `amine-benali-2032-by-month-last-three.hr` | The copy he gives a bank: the payslips of the last three months, the three others and his leave withheld |
| `amine-benali-2032-by-month-twice.hr` | **A file to refuse**: the same segment, in which June has a second payslip, in a part of its own |
| `trust.json` | The keys of the four companies, to verify the origin, that of Hoggar Transport with its revocation, and the test directory whose receipts the reader believes |
| `test-directory-log.json` | The public log of the test directory: six entries, three of them witnessed seals |
| `keys/` | **Test keys**, published on purpose so that anyone can remake the files: four companies, the test directory, and a directory that is in no trust store |
| `build.mjs` | The program that builds them, to the byte |

Everything in them is invented: the people, the companies, the numbers, and the
amounts, which are not an example of a payroll computation. What an Algerian
document would print (pay-line labels, positions) is in Arabic.

Every implementation MUST judge these files as this table says.
The expected answers are in [examples/vectors.json](examples/vectors.json),
which an implementation reads in its tests; the table is written from that file
by the build of the examples, and the reference is held to it.
With `trust.json`, a verifier (level 2) that also applies the checks of the
format (section 4) reaches:

<!-- vectors: written by examples/build.mjs from examples/vectors.json; do not edit by hand -->

| File | Valid | Sealed | Integrity | Chain | Origin | Segments | Time of the seals | Findings (segment) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `amine-benali-2026.hr` | yes | all | intact | complete | known | sealed | declared | none |
| `amine-benali-2028.hr` | yes | all | intact | complete | known | sealed, sealed | declared | none |
| `amine-benali-2028-without-payroll.hr` | yes | all | intact | complete | known | sealed, sealed | declared | none |
| `amine-benali-2030.hr` | yes | all | intact | complete | known | sealed, sealed, sealed | declared | none |
| `amine-benali-2026-unsealed.hr` | yes | none | unproven | complete | unknown | unsealed | no seal | `unsealed` (1) |
| `amine-benali-2030-mixed.hr` | yes | some | intact | complete | unknown | sealed, unsealed, sealed | declared | `unsealed` (2) |
| `amine-benali-2030-sealed-late.hr` | yes | all | intact | complete | known | sealed, sealed, sealed | declared | `sealed-later` (2) |
| `amine-benali-2030-seal-removed.hr` | **no** | some | broken | complete | unknown | sealed, unsealed, sealed | declared | error `seal-removed` (2), `unsealed` (2) |
| `amine-benali-2026-witnessed.hr` | yes | all | intact | complete | known | sealed | proven 2026-06-30T15:00:07Z | none |
| `amine-benali-2031-revoked-key-witnessed.hr` | yes | all | intact | complete | known | sealed | proven 2031-06-30T10:00:05Z | `origin-note` (1) |
| `amine-benali-2031-revoked-key.hr` | **no** | all | intact | complete | refused | sealed | declared | error `origin-revoked` (1) |
| `amine-benali-2026-witness-of-another-seal.hr` | **no** | all | broken | complete | known | sealed | declared | error `witness-invalid` (1) |
| `amine-benali-2026-witness-unknown-directory.hr` | yes | all | intact | complete | known | sealed | declared | `witness-unknown` (1) |
| `amine-benali-2026-parts-0.2.hr` | yes | all | intact | complete | known | sealed | declared | none |
| `amine-benali-2028-parts-0.1-and-0.2.hr` | yes | all | intact | complete | known | sealed, sealed | declared | none |
| `amine-benali-2028-parts-0.1-and-0.2-another-person.hr` | **no** | all | intact | complete | known | sealed, sealed | declared | error `hr-subject` (2) |
| `amine-benali-2032-by-month.hr` | yes | all | intact | complete | known | sealed | proven 2032-07-05T09:00:06Z | none |
| `amine-benali-2032-by-month-last-three.hr` | yes | all | intact | complete | known | sealed | proven 2032-07-05T09:00:06Z | none |
| `amine-benali-2032-by-month-twice.hr` | **no** | all | intact | complete | known | sealed | declared | error `hr-payslip-duplicate` (1) |

<!-- /vectors -->

Of `amine-benali-2028-without-payroll.hr` a reader also says that two parts
were withheld. The three files named `parts-0.2` and `parts-0.1-and-0.2`, and
the three named `by-month`, hold segments whose parts are in version 0.2; the
others are in the parts 0.1.

Of `amine-benali-2032-by-month-last-three.hr` a reader says, beside the same
answers as of the whole file, that the payslips of 2032-04, 2032-05 and 2032-06
are there, and that four parts were withheld, which it names by their paths
(`parts/payroll/2032-01.json`, `parts/payroll/2032-02.json`,
`parts/payroll/2032-03.json`, `parts/leave.json`). Its `segment.json` and its
`seals.json` are those of `amine-benali-2032-by-month.hr`, byte for byte: the
seal and its receipt are of the whole file. With the reference tool:
`aos withhold amine-benali-2032-by-month.hr --keep-months 2032-04,2032-05,2032-06 --drop 1:parts/leave.json --out copy.hr`
gives that file, to the byte. Each payroll part of these files bears a `salt`;
in a real file it is drawn at random, here it is derived from the month so
that the files can be built again.

Every segment of an example declares in its header the `format.version` of
its parts. The first segment of `amine-benali-2028-parts-0.1-and-0.2.hr` is the
segment of `amine-benali-2026.hr`, byte for byte: Numidia Tech wrote its own
segment in 0.2 and converted nothing. Every part of `amine-benali-2026-parts-0.2.hr`
is the corresponding part of `amine-benali-2026.hr` written again by the mapping
of section 9, the address of the employer aside: it was a line of text in 0.1,
and is a common address in 0.2.

The proven times are witnessed by "AOS test directory", in entries 2, 4 and 6
of its log ([examples/test-directory-log.json](examples/test-directory-log.json));
the two `by-month` files that are witnessed bear the same receipt, that of
entry 6. Every other seal of the examples has only the time its segment
declares.

The seal of `amine-benali-2031-revoked-key.hr` verifies and its segment says
June 2031, nine months before the revocation. It is refused all the same:
nothing but its own header says when it was made
([trust](../../spec/trust.md), 3.1).

Without `trust.json` the origin of every sealed file is unknown, and nothing
else changes. With the keys of `trust.json` and without its `directories`, no
receipt is counted: the two witnessed files report `witness-unknown`, their
times are declared, and `amine-benali-2031-revoked-key-witnessed.hr` is then
refused like the file without a receipt.

Software that does not verify seals (level 1) reads the same files. It says of
every segment that bears seals that they were not checked, finds the files
valid except `amine-benali-2030-seal-removed.hr`, in which it reports the same
error, and never answers "sealed". It says nothing of the receipts: the five
files of the time of a seal are for it valid files whose seals were not
checked, the two forgeries among them included.

`amine-benali-2026-unsealed.hr`, sealed afterwards with the test key of Atlas
Conseil, MUST keep its `segment.json` byte for byte, and MUST then be judged as
`amine-benali-2026.hr` is. With the reference tool it is the same file, to the
byte: `aos seal amine-benali-2026-unsealed.hr --key keys/atlas-conseil.test-key.json --out sealed.hr`.

`amine-benali-2026-witnessed.hr` differs from `amine-benali-2026.hr` by
`seals.json` alone, in which the seal gained a `header`; its `protected` and
its `signature` are the same strings. The fingerprint of that seal is
`sha-256:f805d629d9ab45fa9fe39fabf3d7ad8a4c31c352580888bf9e87b0c0dd4900bf`
([seals](../../spec/seal.md), 6.2): an implementation that asks a directory to
witness it MUST send that value. The receipts of the two witnessed files MUST
be found in `test-directory-log.json`, at the entries they name, with the
hashes they give ([trust](../../spec/trust.md), 5.8.3).

## 8. What will come

- A profile for exporting the whole staff of a company from one program to
  another.
- Training, contract amendments, variable pay elements.
- Checks on the form of the numbers (NIN, social security number).
- What `entitledDays` of `hr.leave` means (section 2.4).

## 9. The versions of the parts

### 9.1 From 0.1 to 0.2

The parts 0.2 ([proposal 0004](../../proposals/0004-hr-parts-on-the-common-blocks.md))
carry the same facts as the parts 0.1, built from the common building blocks
instead of definitions of their own. **No field of 0.1 is lost and none changes
meaning.** Every field of 0.1, and where it is in 0.2:

`hr.identity`

| 0.1 | 0.2 | What changed |
| --- | --- | --- |
| `person.familyName`, `person.givenNames` | the same | `person` is a common `person` |
| `person.familyNameAr`, `person.givenNamesAr` | the same | may no longer be an empty string |
| `person.birth.date` | `person.birthDate` | renamed; still required |
| `person.birth.presumed` | `birth.presumed` | moved beside `person` |
| `person.birth.place` | `birth.place` | moved beside `person`; may no longer be empty |
| `person.birth.country` | `birth.country` | moved beside `person` |
| `person.gender` | `gender` | moved beside `person` |
| `person.nationality` | `person.nationality` | none |
| `person.identifiers` | `person.identifiers` | common `identifier`: the scheme has the form of the registry (`dz:nin`, `domain`, `x-<vendor>:<name>`) |
| `person.contact.email`, `person.contact.phone` | `contact.email`, `contact.phone` | moved beside `person`; a common `contact`; may no longer be empty |
| `person.contact.address`, a line of text | `address` | moved beside `person`; a common `address`, apart from the contact |

`hr.employment`

| 0.1 | 0.2 | What changed |
| --- | --- | --- |
| `employer.name`, `employer.identifiers` | the same | `employer` is a common `party`; identifiers as above |
| `employer.legalForm` | the same | may no longer be empty |
| (none) | `employer.country` | **new and required**: the block requires it; it is the country of the employer, `DZ` in Algeria, as the issuer of the segment already says |
| (none) | `employer.nameAr` | new, optional, from the block |
| `employer.address`, a line of text | `employer.address` | a common `address`: in Algeria, with its commune and its wilaya |
| `employer.activity` | the same | the activity in words is a field of the common `party`; may no longer be empty |
| (none) | `employer.activityAr`, `employer.contact` | new, optional, from the block |
| `employeeNumber` | the same | may no longer be empty |
| `hiredOn` | `period.from` | the span of the employment is a common `period` |
| `leftOn` | `period.to` | `null` while the person is in post, as before |
| `leavingReason` | the same | none |
| `contracts[].from`, `contracts[].to` | `contracts[].period.from`, `contracts[].period.to` | a common `period`; `to` means what it meant (2.2) |
| `contracts[].kind`, `position`, `workingTime`, `trialPeriodDays` | the same | none |
| `contracts[].department` | the same | may no longer be empty |
| `positions[].from`, `positions[].to` | `positions[].period.from`, `positions[].period.to` | a common `period` |
| `positions[].title` | the same | none |
| `positions[].department`, `positions[].classification` | the same | may no longer be empty |

`hr.payroll`

| 0.1 | 0.2 | What changed |
| --- | --- | --- |
| `year`, `currency` | the same | `currency` is the common currency, of the same form |
| `payslips[].period` | `payslips[].month` | renamed: in 0.2 a `period` is the common block, a span of days, and this field is a month |
| `payslips[].paidOn`, `daysWorked`, `hoursWorked` | the same | none |
| `lines[].code`, `label`, `kind`, `contributory`, `taxable` | the same | none |
| `lines[].amount`, `lines[].base`, every field of `totals` | the same | a common decimal with exactly two digits after the point: no leading zero (`"0123.00"` is no longer written) |
| `lines[].rate` | the same | a common `percent`: not negative, no leading zero, at most four digits after the point |
| `lines[].quantity` | the same | a common decimal: no leading zero, at most six digits after the point |
| (none) | `month` | new, optional: a part may hold one month only, and says which (2.3). A part of 0.1, which is by year, maps to a part without it |
| (none) | `salt` | new, optional, in every part 0.2 and not in this one alone: a random value that states nothing (2.6) |

`hr.leave`

| 0.1 | 0.2 | What changed |
| --- | --- | --- |
| `asOf` | the same | none |
| `annual.referencePeriod` | the same | a common closed `period`: its `to` is a day |
| `annual.entitledDays`, `takenDays`, `balanceDays` | the same | none (the meaning of `entitledDays` is still open, 2.4) |
| `taken[].from`, `taken[].to` | `taken[].period.from`, `taken[].period.to` | a common closed `period` |
| `taken[].days` | the same | none |

`hr.documents`

| 0.1 | 0.2 | What changed |
| --- | --- | --- |
| `documents[].kind`, `title`, `path`, `issuedOn`, `language` | the same | each entry is a common `document`; the kinds are those of 0.1, now a vocabulary that may grow |
| (none) | `documents[].issuedBy`, `documents[].number` | new, optional, from the block |

Three fields cannot be moved by a program: the addresses (`employer.address`,
and the address of the person, `person.contact.address` in 0.1 and `address` in
0.2) were lines of text and are structured in 0.2, and
`employer.country` did not exist. The software that writes 0.2 fills them from
what it knows of the company and of the person. Nobody converts a segment that
is already written (9.2).

### 9.2 Reading and writing

- A writer writes the parts in 0.2, and declares `"0.2"` as the `format.version`
  of the header of its segment. All the parts of a segment it writes have the
  same version.
- A reader reads parts that declare `"0.1"` and parts that declare `"0.2"`, each
  with the schemas of its version ([schema/0.1/](schema/0.1/),
  [schema/0.2/](schema/0.2/)). It decides by the `version` of the part, not by
  the `format.version` of the header.
- One file may hold segments of both versions, for ever: a segment written in
  0.1 is followed by one written in 0.2, and nobody converts the earlier one,
  which would break its seal ([core](../../spec/core.md), 6). A writer that
  adds a segment to a file holding segments of 0.1 writes its own in 0.2.
- The rules of section 4 hold across the versions: the check of one person
  finds the date of birth where each version keeps it.
- A part of a version the reader does not know is kept as it is, read for what
  is recognised, and pointed out (section 4, rule 4).
- The core and the seals do not change: core 0.2, seals and trust 0.3.

Before version 1.0 of a format anything may change from one version to the next
([process](../../process/README.md), 7): fields are renamed here, which after 1.0
would be a major change. A reader that knows only the parts 0.1 must therefore
be brought to 0.2 before it meets them: by section 7 of the process it reads
what it knows and says so, but a reader of 0.1 that looks for
`person.birth.date` in a part of 0.2 finds none, and its check of one person
then holds only through the national number.

## 10. A copy to share

A bank asks a person for their last three months of salary. A landlord asks
for proof of a job. The person does not have to hand over a whole career: the
holder of a file MAY withhold parts of it before giving it
([core](../../spec/core.md), 3.4), and the seals stay valid. Withholding needs
no key and does not involve the employer.

**What the employer writes.** A person in post asks their employer for their
file. The employer writes a segment in which the employment is still running
(`period.to` is `null`, as is the end of the running contract), with the
payslips one part per month, each with its `salt` (2.3), seals it and has the
seal witnessed (section 5). It MAY attach what it would have printed: the
payslips as documents of kind `payslip`, a `salary-statement`, a
`work-attestation` ([vocab/document-kinds.json](vocab/document-kinds.json)).

**What the person keeps in the copy.** For a proof of salary: `hr.identity`,
without which the receiver cannot tell whose file it is (section 4, rule 3);
`hr.employment`, which names the employer and says the person is in post; the
`hr.payroll` parts of the months asked for. Everything else MAY be withheld:
the other months, the leave, the other attached documents. An attached
document says what it says whatever is withheld beside it: a salary statement
of six months gives six months. The person withholds it too, or asks for one
of the months they mean to give.

**What the receiver is told.** A reader of the copy:

1. gives the same answers as of the whole file: how much is sealed, integrity,
   chain, origin, and for each seal whether its time is proven. The seal covers
   the header, which lists every part with its digest; the receipt of the
   directory is of the seal. Neither changes when a part is withheld;
2. lists, for each segment, the months whose payslips are there;
3. names the parts that were withheld, by their path and their type, as the
   header gives them, and says that the holder withheld them. It MAY show the
   path as it is (`parts/payroll/2032-01.json`): the path is the name the
   writer gave the part, and the header that keeps it is sealed. It MUST NOT
   say what a withheld part holds, nor present a month read in a path as a
   month of salary that exists: only the content of a part says what it is,
   and that content is not there;
4. MUST NOT take the months that are there for all the months there are, nor
   suppose anything of a month that is not there.

**What the receiver can conclude.** That the employer named by the seal wrote
these payslips, as they are, for this person, and that the seal existed at the
time the directory witnessed. That the person was in post on the day the
segment was written. It cannot conclude that the person is still in post on
the day it reads the file, that these are the only months paid, nor what the
withheld parts hold. A file is a statement at its date: a receiver that needs
a fresh one asks for a file written recently, and reads its date.

**What withholding does not hide.** That a part exists, with its path and its
type, always shows: a copy with three payroll parts withheld says that there
are three more. With a `salt` in each part, their digests tell nothing more.
Without one, a digest can confirm a guess (2.6).

A tool that prepares the copy for the person works on the parts: it shows the
months that are there, lets the person choose, and withholds the parts of the
others. A part by year that holds a month to keep together with others cannot
be cut, since a part is given whole: the tool says so, and the person asks the
employer for a file written by month.
