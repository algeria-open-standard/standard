# Sources for the format `.books` (accounting books)

The Algerian texts the format `.books` will rest on, read at the source in the
Journal officiel (JORADP). The PDF files are downloaded copies and are not kept in
git (see `.gitignore`); this index says where each one comes from and what was read
in it. Gathered on 2026-11-28. A page number is the page printed in the Journal
officiel, which is also the PDF page for these issues, except where "PDF page" is
written.

Nothing here is a format or a rule of the standard: it is what the law says, with
what could not be read or confirmed said as such.

## Texts

| File | Text | JO | Pages read | SHA-256 |
|---|---|---|---|---|
| `JO-2007-074-loi-07-11-systeme-comptable-financier.pdf` (and `-ar`) | Loi n° 07-11 du 25 novembre 2007 portant système comptable financier | n° 74 of 25 Nov 2007 | 3 to 6 | `c5b0338f…6b436` (ar `fc348917…22c67`) |
| `JO-2008-042-ordonnance-08-02-LFC-2008.pdf` (and `-ar`) | Ordonnance n° 08-02 du 24 juillet 2008 portant LFC 2008, art. 62 | n° 42 of 27 Jul 2008 | 16 | `efcc43b2…7be` (ar `10d55365…2ba`) |
| `JO-2008-027-decret-08-156-application-SCF.pdf` (and `-ar`) | Décret exécutif n° 08-156 du 26 mai 2008 portant application de la loi n° 07-11 | n° 27 of 28 May 2008 | 9 to 14 | `9a2317f1…aff7f` (ar `c0fa3b7c…b0c92`) |
| `JO-2009-019-arrete-26-07-2008-SCF-comptes.pdf` (and `-ar`) | Arrêté du 26 juillet 2008 fixant les règles d'évaluation et de comptabilisation, le contenu et la présentation des états financiers ainsi que la nomenclature et les règles de fonctionnement des comptes; and, in the same issue, the arrêté du 26 juillet 2008 fixant les seuils applicables aux petites entités | n° 19 of 25 Mar 2009 | 39 to 45, 56 to 57, 62 to 63, 76 (ar 45 to 52) | `cba3309e…1aaac` (ar `e14847b2…2ba`) |
| `JO-2009-021-decret-09-110-comptabilite-informatisee.pdf` (and `-ar`) | Décret exécutif n° 09-110 du 7 avril 2009 fixant les conditions et modalités de tenue de la comptabilité au moyen de systèmes informatiques | n° 21 of 8 Apr 2009 | 4 to 6 | `9f8bf2f5…23c30` (ar `b330c416…1732`) |
| `JO-1975-101-ordonnance-75-59-code-de-commerce.pdf` (and `-ar`) | Ordonnance n° 75-59 du 26 septembre 1975 portant code de commerce, art. 9 to 16 | n° 101 of 19 Dec 1975 | 1074 (PDF page 2; a scan, read on the page image) | `c16f4891…bb271` (ar `9cfd01fd…7ab`) |

Full SHA-256 values:

```
c5b0338fdbb505df3aebb0eefea5f1118c46b64b96378832f8d2332b5056b436  JO-2007-074-loi-07-11-systeme-comptable-financier.pdf
fc348917d15120e62124915ce0bff09593ea5005dc6c1a27ae12bb9e44e22c67  JO-2007-074-loi-07-11-systeme-comptable-financier-ar.pdf
efcc43b2d80bf3671db26e339a4ae49612b30c3b9be8e606de23afc267a0f7be  JO-2008-042-ordonnance-08-02-LFC-2008.pdf
10d553653ffda32ec64aac8da518be96a9300aa672a6c7cf9708b24cb3a8f2b9  JO-2008-042-ordonnance-08-02-LFC-2008-ar.pdf
9a2317f1c423198eec17c1f3a39a341df8384efc05a043e56ad91ec2973aff7f  JO-2008-027-decret-08-156-application-SCF.pdf
c0fa3b7cac52fdd4a3622f021e1f6d604c466432e93256d9b7b0c545294b0c92  JO-2008-027-decret-08-156-application-SCF-ar.pdf
cba3309e8731b9a5812106a33470bf22e7d5e74a86e4d8fea9ed7b60ede1aaac  JO-2009-019-arrete-26-07-2008-SCF-comptes.pdf
e14847b21a80d65d9a412943a116c9925a4cce458913677bf63a01180bbac2ba  JO-2009-019-arrete-26-07-2008-SCF-comptes-ar.pdf
9f8bf2f5341167042e04a1a60da98d49b76a64455ce1ab9955850d0109a23c30  JO-2009-021-decret-09-110-comptabilite-informatisee.pdf
b330c4166eccea80b112acc30135804d73410b444f5aa6c7979e5ac103841732  JO-2009-021-decret-09-110-comptabilite-informatisee-ar.pdf
c16f48912a422ffb27c4b1ab80288c02c85b2cd2ab77f424fb44452c1b6bb271  JO-1975-101-ordonnance-75-59-code-de-commerce.pdf
9cfd01fdbdedb027b5ac1cc535b98ef5e280262ebc484b9285f45ece311fe7ab  JO-1975-101-ordonnance-75-59-code-de-commerce-ar.pdf
```

URLs follow the pattern `https://www.joradp.dz/FTP/jo-francais/<year>/F<year><issue>.pdf`
and `https://www.joradp.dz/FTP/jo-arabe/<year>/A<year><issue>.pdf` (for example
`https://www.joradp.dz/FTP/jo-francais/2009/F2009019.pdf`).

The tax texts that bear on accounting files (code des procédures fiscales 2026, loi
de finances 2026) are in `../invoicing/`, where they are indexed.

## The chart of accounts: `accounts.json`

336 accounts (two, three and four digits) of the nomenclature printed in the
arrêté du 26 juillet 2008, JO n° 19/2009, French pages 40 to 45, Arabic pages 45 to
52, and the seven class headings. Each entry: `number`, `class`, `parent` (the
longest shorter number that exists), `title.fr`, `title.ar`, `available` (the
numbers printed "(disponible)"), and the page each title was read on.

How it was made and checked (scripts in `extract/`):

- French: from the text layer of the French edition (`extract/scf.mjs`), which this
  issue has (it was typeset, not scanned). Checked line by line against the page
  images of pages 41, 42, 43 and 44 (276 of the 336 accounts, 18 to 74);
  pages 40 and 45 were checked against the layout text only. Two titles lost a
  printed hyphen at a line break and were restored as printed (274 "location -
  financement", 665 "financiers - moins-values").
- Arabic: the Arabic edition's text layer uses presentation glyphs and a few
  mis-encoded ligatures; `extract/ar.mjs` folds and repairs it. Every Arabic page
  (45 to 52) was then read on its image and compared with the decoded titles; 67
  titles that decoding had broken, cut or lost were replaced by what is printed
  (marked `"read": "page image"` in the file). The Arabic edition prints account
  262 under the number 261 (261 appears twice on page 47); the file gives it as 262
  with a note.
- What is printed is kept as printed, including spelling variants (for example
  "أوالأموال" in 101).

Rules of the nomenclature itself (page 39 to 40):

- 312-1: the two-digit accounts form the "cadre comptable", mandatory for every
  entity whatever its activity and size; entities may open any subdivision inside
  it. The list with three digits or more is "proposée".
- 311-1: "Le compte est la plus petite unité retenue pour le classement et
  l'enregistrement des mouvements comptables"; accounts are numbered decimally,
  two digits or more.
- 312.3: classes 0, 8 and 9 are not part of the cadre and are used freely
  (management accounting, off-balance-sheet commitments).

### The accounts payroll uses

From the functioning of the accounts in the same arrêté (pages 56 to 57 and 62 to
63):

| Account | Use, as the text says |
|---|---|
| 631 Rémunérations du personnel | debited with gross pay (also pay of company officers and benefits in kind) |
| 635 Cotisations aux organismes sociaux | employer contributions (63: "les cotisations des caisses sociales et de prévoyance, liées à ces rémunérations") |
| 637 Autres charges sociales, 638 Autres charges de personnel | other social charges (œuvres sociales); benefits in kind are debited to 638 |
| 641 Impôts, taxes et versements assimilés sur rémunérations | taxes on payroll borne by the employer |
| 421 Personnel, rémunérations dues | credited with gross pay; debited with advances (425), garnishments (427), the employee share of social contributions (to 43), taxes withheld (to 442) and payments. Variant: 421 holds the net only, 631 being credited directly to each third party |
| 425 Personnel, avances et acomptes accordés; 427 Personnel, oppositions sur salaires; 428 Personnel, charges à payer | as named; 428 at closing (holiday pay, bonuses) |
| 422 Fonds des œuvres sociales | sums due to the œuvres sociales |
| 431 Sécurité sociale, 432 Autres organismes sociaux, 438 Organismes sociaux, charges à payer | credited with employer contributions and with the employee share withheld; debited when paid |
| 442 Etat, impôts et taxes recouvrables sur des tiers | "des impôts retenus sur salaires par le crédit du compte 442" (page 56): the IRG withheld |

The text names "sécurité sociale" (431) generally; it does not name the CNAS, nor
say how to split 431 between bodies. Sub-accounts below these are the entity's
choice.

## Rules on the books

- **Double entry** (loi 07-11, art. 16, page 4): each entry affects at least two
  accounts, one debited, one credited, in chronological order; debit equals credit.
- **Content of an entry** (art. 17): "l'origine, le contenu et l'imputation de
  chaque donnée, ainsi que la référence de la pièce justificative qui l'appuie".
  Art. 18: each entry rests on a dated supporting document, on paper or "sur un
  support assurant la fiabilité, la conservation et la restitution sur papier";
  operations of the same nature, same place, same day may be summarised on one
  document.
- **Closing** (art. 19): a closing procedure "destinée à figer la chronologie et à
  garantir l'intangibilité des enregistrements".
- **Books** (art. 20 to 23): livre journal, grand livre, livre d'inventaire; the
  journal and the inventory book are numbered and initialled by the president of
  the court; kept "sans blanc ni altération d'aucune sorte, ni transport en marge".
  Code de commerce, art. 9 to 11 (1975, page 1074): the journal records the
  operations day by day or summarises them at least monthly if the documents that
  allow checking them day by day are kept.
- **Currency** (art. 12): national currency; foreign-currency operations are
  translated (art. 13).
- **Financial year** (art. 30, page 6): twelve months, the calendar year, unless
  authorised otherwise.
- **Small entities** (art. 22; arrêté of 26 July 2008 on thresholds, page 76):
  receipts and expenses journals; thresholds over two successive years: trade 10
  million DA, production and crafts 6 million DA, services 3 million DA, and 9
  full-time employees.
- **Retention**: code de commerce art. 12: books and documents of art. 9 and 10
  kept ten years; loi 07-11 art. 22: supporting documents of simplified
  accounting kept ten years from the closing of each year; code des procédures
  fiscales art. 64 (see `../invoicing/`): ten years "prévu par l'article 12 du code
  du commerce", from the last entry for books, and kept in electronic form when
  held in electronic form.
- **Entry into force**: art. 41 set 1 January 2009; ordonnance 08-02 (LFC 2008),
  art. 62, page 16, changed it to 1 January 2010.

## Electronic accounting

Allowed: loi 07-11 art. 24 (page 5): "La comptabilité est tenue manuellement ou au
moyen de systèmes informatiques", with requirements of "conservation,
d'identification, de sécurité, de fiabilité et de restitution des données".

Décret exécutif 09-110 (pages 4 to 6) sets the conditions. What matters for a file
format:

- art. 5: every entry states origin, content, imputation and the reference of its
  supporting document; printouts "identifiées, numérotées et datées".
- art. 6 and 13: validation of a period forbids any change or deletion of a
  validated entry; after closing, consultation and printing only.
- art. 12: the software checks the balances (each entry, each journal, the trial
  balance, the general ledger, auxiliary against collective accounts, class totals)
  and produces at least monthly a "journal centralisateur".
- art. 14: automatic reopening of balance-sheet accounts from the previous closing.
- **art. 15: "Le logiciel de comptabilité doit proposer une fonctionnalité
  d'exportation du fichier des écritures comptables au bénéfice de tiers, dans un
  format aisément exploitable indépendamment du logiciel de comptabilité."** No
  format is named.
- art. 9: the user must hold an undertaking of the software publisher on
  conformity and on giving the technical documentation to tax auditors.
- art. 17 to 22: user identification and rights, an electronic log of events
  (author, workstation, date and time, operation, data), archiving to removable
  media without possible change (and restoration, also across versions), backups.
- art. 24: from the supporting documents one finds the accounts, and back.

## Is there an Algerian file format for handing accounts to the tax administration?

**Not yet published, but now required by law.** Loi de finances 2026 (loi n°
25-17, JO n° 88 of 31 Dec 2025), art. 74, pages 50 to 51, creates article 20 ter
of the code des procédures fiscales. Its point 3-B: a taxpayer audited whose
accounts are kept by computer "doit remettre, sous forme dématérialisée, à la date
de la première intervention sur place, une copie des fichiers des écritures
comptables tenues conformément à la législation et à la réglementation comptables
en vigueur, et présentés suivant les spécifications techniques fixées par arrêté du
ministre chargé des finances". Point 1 requires an undertaking of the accounting
software publisher on "inaltérabilité, de sécurisation, de conservation et
d'archivage des données"; point 3-C provides for two sealed copies of the files.
Art. 109 (page 61) makes article 20 ter apply from **1 January 2027**. The 2026
code des procédures fiscales of the DGI carries it on PDF page 18, under that
date.

The arrêté that fixes the technical specifications was **not found**: neither among
the application texts of loi 25-17 listed by the JO index on 2026-11-28, nor in the
DGI's list of 2026 texts. Until it exists there is no official layout to follow;
whatever `.books` defines should be able to produce it once published.

Also from loi de finances 2026: art. 81 (page 53) creates article 51 sexies of the
code des procédures fiscales (publishers of accounting, management or till software
must hand the administration, on request, "tous codes, données, traitements ou
documentation"), from 1 January 2027.

## Amendments

The JO index (search of joradp.dz, 2026-11-28) lists, for these texts:

- loi 07-11: amended by ordonnance 08-02 (LFC 2008) art. 62 only (date of entry
  into force). The other finance laws the index shows under that line amend
  ordonnance 08-02 itself, not loi 07-11.
- décret 08-156, both arrêtés of 26 July 2008, décret 09-110: no amendment listed.
- A title search for "comptable" over texts published since 2009 found no
  amendment of these texts (it lists texts on the accounting profession and on
  public accounting).

## Not read or not confirmed

- The rest of the arrêté of 26 July 2008 (valuation rules, financial statements,
  the functioning of accounts other than 42, 43, 44, 63, 64) was not read.
- Amendments to code de commerce art. 9 to 16 since 1975 were not checked; the
  original text was read.
- No text was found that defines the numbering of entries or of journals, or the
  list of journals; décret 09-110 speaks of journals and auxiliary journals without
  listing them.
- The French titles on pages 40 and 45 were checked against the layout text only,
  not against the page image.
- The JO index searches only titles; a provision inside a longer text (a finance
  law in particular) is found only by reading that text. Finance laws 2019 to 2026
  were searched for electronic invoices (see `../invoicing/README.md`), not for
  every accounting provision.
